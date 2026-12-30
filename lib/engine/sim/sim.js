// One simulation: compiles the sketch, builds the circuit and runs both on the same clock.
import AS from '../../as.js';

// Keeps the last voltage changes of a pin, for the scope and for the lesson checks.
AS.Trace = class {
  constructor(n = 8192) {
    this.n = n;
    this.t = new Float64Array(n);
    this.v = new Float32Array(n);
    this.i = 0;
    this.last = NaN;
  }
  push(t, v) {
    if (Math.abs(v - this.last) < 0.02) return;
    this.last = v;
    const k = this.i++ % this.n;
    this.t[k] = t;
    this.v[k] = v;
  }
  // Calls fn(t, v) for each change after "from", oldest first. The first call gives the value at "from".
  each(from, fn) {
    const lo = Math.max(0, this.i - this.n);
    let a = this.i;
    while (a > lo && this.t[(a - 1) % this.n] > from) a--;
    if (a > lo) a--;
    for (; a < this.i; a++) fn(this.t[a % this.n], this.v[a % this.n]);
  }
};

AS.Sim = class extends AS.util.Emitter {
  constructor(project, opts = {}) {
    super();
    this.project = project;
    this.seed = opts.seed || 1;
    this.speed = 1;
    this.sched = new AS.Scheduler();
    this.state = 'idle';
    this.runProblems = new Map();
    this.serial = '';
    this.sent = [];
    this.compiled = null;
    this.eeprom = new Uint8Array(1024).fill(255);
    this.monitorBaud = 9600;
    this.sinceT = 0;
    this.held = new Set(); // The push buttons that a person holds down.
    this.meter = null; // A multimeter of the user. Lesson checks do not see it.
    this.refresh();
  }
  get us() {
    return this.R ? this.R.us : 0;
  }
  get ms() {
    return this.us / 1000;
  }

  // ---------- Compile and check ----------
  compile() {
    this.compiled = AS.cpp.compile(this.project.code);
    this.refresh();
    return this.compiled;
  }
  refresh() {
    this.staticProblems = AS.lintCircuit(this.project, this.compiled && this.compiled.ok ? this.compiled.meta : null);
    this.emit('problems');
  }
  problems() {
    const code = this.compiled
      ? this.compiled.diagnostics.map(d => ({
          code: 'C',
          severity: d.severity === 'warning' ? 'warn' : d.severity,
          source: 'code',
          message: d.message,
          fix: d.hint,
          refs: [{ line: d.line, col: d.col }]
        }))
      : [];
    const run = [...this.runProblems.values()],
      burned = new Set(run.filter(p => p.code === 'P_LED_BURNED').map(p => p.refs[0] && p.refs[0].part));
    const st = this.staticProblems.filter(
      p =>
        !(p.code === 'P_LED_NO_RESISTOR' && burned.has(p.refs[0].part)) &&
        !run.some(r => r.code === p.code && JSON.stringify(r.refs) === JSON.stringify(p.refs))
    );
    const rank = { error: 0, warn: 1, info: 2 };
    return [
      ...code,
      ...run.filter(p => !(p.code === 'P_LED_HOT' && p.refs[0] && burned.has(p.refs[0].part))),
      ...st
    ].sort((a, b) => rank[a.severity] - rank[b.severity]);
  }
  addProblem(code, x) {
    const key = code + (x.part || '') + (x.pin ?? '') + (x.pinName || '') + (code === 'P_DIV_ZERO' ? x.line : '');
    const old = this.runProblems.get(key);
    if (old) {
      old.t = this.us;
      return;
    }
    const name = x.part || '',
      p = AS.problemText(code, Object.assign({ name }, x));
    p.t = this.us;
    p.refs = [];
    if (x.part) p.refs.push({ part: x.part });
    else if (x.pin !== undefined && x.pin >= 0 && x.pin < 20) p.refs.push({ uno: x.pin });
    if (x.line && !x.part) p.refs.push({ line: x.line });
    this.runProblems.set(key, p);
    this.emit('problems');
  }

  // ---------- Run control ----------
  start() {
    this.stop(true);
    const c = this.compile();
    if (!c.ok) {
      this.setState('idle');
      return false;
    }
    if (this.staticProblems.some(p => p.code === 'P_RAIL_SHORT')) {
      this.setState('idle');
      return false;
    }
    this.runProblems.clear();
    this.held.clear();
    this.serial = '';
    this.sent = []; // The texts that the user sent in this run. A check can read them.
    this.sinceT = 0;
    this.rate = 1;
    const s = this.sched;
    s.heap.clear();
    s.state = 'idle';
    const kept = new Map(),
      end = s.now();
    for (const P of this.circuit ? this.circuit.P.values() : []) if (P.def.keep) kept.set(P.id, P.def.keep(P, end));
    this.R = AS.createRuntime(this.makeIo(), c.meta);
    s.R = this.R;
    this.circuit = new AS.Circuit(this.project, {
      at: (t, f) => s.at(t, f),
      now: () => s.now(),
      problem: (code, x) => this.addProblem(code, x),
      seed: this.seed,
      meter: this.meter,
      kept
    });
    for (const p of this.circuit.pins) p.trace = new AS.Trace();
    for (const i of this.circuit.islands) if (i.sol) this.circuit.publish(i, i.sol, 0);
    s.onError = e => {
      this.addProblem(e.code, Object.assign({ line: e.line }, e.detail));
      this.errorLine = e.line;
    };
    s.load(c.program.create(this.R), this.R);
    this.rxBusy = 0;
    this.txT = this.rxT = undefined;
    this.toneT = null;
    this.ir = null;
    this.servoPins = new Set();
    this.setState('running');
    this.emit('serial', '', true);
    return true;
  }
  stop(quiet) {
    this.sched.state = 'idle';
    if (this.state !== 'idle') {
      this.setState('idle');
    }
    if (!quiet) this.emit('stopped');
  }
  pause() {
    this.sched.pause();
    this.sync();
  }
  resume() {
    this.sched.resume(null);
    this.sync();
  }
  step(mode) {
    this.sched.resume(mode);
    this.sync();
  }
  setBreakpoints(lines) {
    this.sched.breakpoints = new Set(lines);
  }
  setState(s) {
    if (s !== this.state) {
      this.state = s;
      this.emit('state', s);
    }
  }
  sync() {
    const s = this.sched.state;
    if (this.state !== s && this.state !== 'idle') this.setState(s);
  }

  // Runs without a real-time limit (tests and lesson checks).
  runFor(ms, onStep) {
    const end = this.us + ms * 1000;
    while (this.us < end - 1e-6 && this.state === 'running') {
      this.sched.run(Math.min(end, this.us + 20000));
      this.sync();
      if (onStep) onStep();
    }
  }
  // One screen frame. wallMs is the real time since the last frame. each() runs after each 20 ms of simulated time or less.
  frame(wallMs, each) {
    if (this.state !== 'running') return;
    const want = Math.min(wallMs, 50) * 1000 * this.speed,
      t0 = this.us;
    const end = t0 + want,
      stop = performance.now() + 14;
    for (;;) {
      const left = stop - performance.now();
      if (left <= 0) break;
      const at = Math.min(end, this.us + 20000);
      this.sched.run(at, left);
      this.sync();
      if (each) each();
      if (this.state !== 'running' || this.us >= end - 1e-6 || this.us < at - 1e-6) break;
    }
    if (want > 0) this.rate += ((this.us - t0) / want - this.rate) * 0.08;
    this.emit('frame');
  }
  // The circuit changed during a run.
  update(project) {
    this.project = project;
    for (const id of this.held) if (!project.parts.some(p => p.id === id)) this.held.delete(id);
    if (this.state !== 'idle' && this.circuit) {
      const short = AS.netlist(project).shorts.length > 0;
      for (const [k, p] of this.runProblems) if (p.source === 'circuit') this.runProblems.delete(k);
      if (short) {
        this.refresh();
        this.stop();
        return;
      }
      this.circuit.build(project, this.sched.now());
    }
    this.refresh();
  }

  /** Connects a multimeter. Call it again after each change of the meter. null removes it. */
  connect(meter) {
    this.meter = meter;
    if (this.state !== 'idle' && this.circuit) this.circuit.connect(meter, this.sched.now());
  }

  // ---------- Connection between the sketch and the pins ----------
  makeIo() {
    const sim = this,
      s = this.sched,
      now = () => sim.R.us;
    const PWM = { 3: 2040, 5: 1024, 6: 1024, 9: 2040, 10: 2040, 11: 2040 };
    const pinOf = i => sim.circuit.pins[i];
    const stopWave = p => {
      p.wave = null;
    };
    function wave(p, kind, hi, per, phase) {
      const w = (p.wave = { kind, hi, per });
      const rise = at => {
        if (p.wave !== w) return;
        sim.circuit.setPin(p.i, 1, at);
        s.at(at + w.hi, fall);
        s.at(at + w.per, rise);
      };
      const fall = at => {
        if (p.wave === w) sim.circuit.setPin(p.i, 0, at);
      };
      const t = now();
      s.at(phase ? Math.ceil(t / per + 1e-9) * per : t, rise);
      return w;
    }
    return {
      eeprom: sim.eeprom,
      problem: (code, x) => sim.addProblem(code, x),
      pinMode(i, m) {
        const p = pinOf(i);
        if (p.wave && p.wave.kind !== 'servo') stopWave(p);
        p.used = true;
        sim.circuit.setMode(i, m === 1 ? 1 : m === 2 ? 2 : 0, now());
      },
      digitalWrite(i, v) {
        const p = pinOf(i);
        if (p.wave) stopWave(p);
        p.used = true;
        if (p.mode !== 1) {
          sim.addProblem('P_NO_PINMODE', { pin: i, line: sim.R.curLine() });
          sim.circuit.setMode(i, v ? 2 : 0, now());
          return;
        }
        sim.circuit.setPin(i, v, now());
      },
      digitalRead(i) {
        return sim.circuit.readDigital(i, now());
      },
      analogRead(i) {
        const p = pinOf(i);
        p.used = true;
        const v = sim.circuit.readVolts(i, now());
        let n = Math.floor((v / 5) * 1024 + 1e-6);
        if (n > 2 && n < 1021) {
          const r = sim.circuit.rng();
          if (r < 0.12) n--;
          else if (r > 0.88) n++;
        }
        return AS.util.clamp(n, 0, 1023);
      },
      analogWrite(i, v) {
        const p = pinOf(i),
          per = PWM[i];
        p.used = true;
        sim.circuit.setMode(i, 1, now());
        const line = sim.R.curLine();
        let clash = null;
        if (!per) clash = 'P_NOT_PWM';
        else if ((i === 9 || i === 10) && sim.servoPins.size) clash = 'P_TIMER_SERVO';
        else if ((i === 3 || i === 11) && sim.toneT) clash = 'P_TIMER_TONE';
        else if ((i === 3 || i === 11) && sim.ir && sim.ir.on) clash = 'P_IR_PWM';
        if (clash && v > 0 && v < 255) sim.addProblem(clash, { pin: i, line });
        if (v <= 0 || v >= 255 || clash) {
          stopWave(p);
          sim.circuit.setPin(i, clash ? (v >= 128 ? 1 : 0) : v > 0 ? 1 : 0, now());
          return;
        }
        const hi = (per * v) / 255;
        if (p.wave && p.wave.kind === 'pwm') p.wave.hi = hi;
        else {
          stopWave(p);
          sim.circuit.setPin(i, 0, now());
          wave(p, 'pwm', hi, per, true);
        }
      },
      tone(i, hz, ms) {
        const p = pinOf(i),
          T = sim.toneT;
        p.used = true;
        if (hz < 31) hz = 31;
        if (T && T.p !== p) return; // The real board also plays one tone at a time.
        sim.circuit.setMode(i, 1, now());
        for (const k of [3, 11]) {
          const q = pinOf(k);
          if (q.wave && q.wave.kind === 'pwm') {
            stopWave(q);
            sim.circuit.setPin(k, 0, now());
            sim.addProblem('P_TIMER_TONE', { pin: k });
          }
        }
        if (sim.ir && sim.ir.on) Object.assign(sim.ir, { on: false, tone: now() }); // Both use timer 2.
        const per = 1e6 / hz;
        if (!(p.wave && p.wave.kind === 'tone' && Math.abs(p.wave.per - per) < 0.01)) {
          stopWave(p);
          wave(p, 'tone', per / 2, per, false);
        }
        const tok = (sim.toneT = { p });
        if (ms > 0)
          s.at(now() + ms * 1000, at => {
            if (sim.toneT === tok) {
              stopWave(p);
              sim.toneT = null;
              sim.circuit.setPin(i, 0, at);
            }
          });
      },
      noTone(i) {
        const T = sim.toneT;
        if (T && T.p.i === i) {
          stopWave(T.p);
          sim.toneT = null;
        }
        sim.circuit.setPin(i, 0, now());
      },
      servo(i, us) {
        const p = pinOf(i);
        p.used = true;
        if (!us) {
          stopWave(p);
          sim.servoPins.delete(i);
          sim.circuit.setPin(i, 0, now());
          return;
        }
        sim.servoPins.add(i);
        sim.circuit.setMode(i, 1, now());
        if (p.wave && p.wave.kind === 'servo') p.wave.hi = us;
        else {
          sim.circuit.setPin(i, 0, now());
          wave(p, 'servo', us, 20000, false);
        }
      },
      attachInterrupt(n, fn, mode) {
        const pin = 2 + n,
          low = mode === 0;
        s.level(n, low ? fn : null, () => !sim.circuit.readDigital(pin, now()));
        pinOf(pin).cb = fn
          ? lv => {
              // The Uno keeps an edge for later, but not a low level.
              if (low ? !lv && s.free : mode === 1 || (mode === 3 && lv) || (mode === 2 && !lv)) s.interrupt(fn);
            }
          : null;
      },
      irStart(i, onChange) {
        for (const p of sim.circuit.pins) p.ir = null;
        sim.ir = onChange ? { on: true } : null;
        if (!onChange) return;
        for (const k of [3, 11]) {
          const q = pinOf(k);
          if (!q.wave || q.wave.kind !== 'pwm') continue;
          stopWave(q);
          sim.circuit.setPin(k, 0, now());
          sim.addProblem('P_IR_PWM', { pin: k });
        }
        const own = sim.ir;
        pinOf(i).ir = (lv, t) => own.on && onChange(lv, t);
      },
      irState(i) {
        const P = sim.circuit.partOnPin('ir-receiver', 'OUT', i);
        if (!P || !P.def.hasPower(P.api)) return 'none';
        return sim.ir && !sim.ir.on && (!sim.toneT || now() - sim.ir.tone > 2e6) ? 'tone' : '';
      },
      i2c: a => sim.circuit.i2c(a),
      neopixel(i, colors) {
        const P = sim.circuit.partOnPin('neopixel', 'DIN', i);
        if (!P || !P.api.powered()) return false;
        P.def.show(P, colors);
        return true;
      },
      dht(i) {
        const P = sim.circuit.partOnPin('dht11', 'OUT', i);
        return P && P.api.powered() ? { t: Math.round(P.props.temp), h: Math.round(P.props.hum) } : null;
      },
      serialBegin() {
        sim.checkBaud();
      },
      serialOut(str) {
        sim.txT = now();
        sim.serial += str;
        if (sim.serial.length > 200000) sim.serial = sim.serial.slice(-150000);
        sim.emit('serial', str);
      }
    };
  }
  checkBaud() {
    const b = this.R && this.R.serial.baud;
    for (const [k, p] of this.runProblems) if (p.code === 'P_BAUD') this.runProblems.delete(k);
    if (b && this.state !== 'idle' && b !== this.monitorBaud)
      this.addProblem('P_BAUD', { baud: b, monitor: this.monitorBaud });
    else this.emit('problems');
  }
  serialSend(text) {
    if (!this.R || this.state === 'idle') return;
    this.sent.push({ t: this.ms, text });
    const R = this.R,
      b = AS.util.toBytes(text),
      bt = 1e7 / (R.serial.baud || 9600);
    let t = Math.max(R.us, this.rxBusy);
    for (let i = 0; i < b.length; i++) {
      t += bt;
      const c = b.charCodeAt(i);
      this.sched.at(t, at => {
        this.rxT = at;
        if (R.serial.baud && R.serial.rx.length < 64) R.serial.rx.push(c);
      });
    }
    this.rxBusy = t;
  }

  // ---------- The user does something with a part ----------
  part(id) {
    return this.circuit && this.circuit.P.get(id);
  }
  press(id, down, key) {
    const P = this.part(id);
    if (!key) {
      this.held[down ? 'add' : 'delete'](id);
      if (P && this.state === 'idle') {
        P.st.down = down; // Without a run, only the picture and the multimeter use this state.
        return;
      }
    }
    if (P && P.def.press) P.def.press(P, P.api, down, this.sched.now(), key);
  }
  setProp(id, prop, value) {
    const e = this.project.parts.find(p => p.id === id);
    if (e) e.props[prop] = value;
    const P = this.part(id);
    if (P && P.def.set) P.def.set(P, prop);
    if (P && this.state !== 'idle') {
      P.props[prop] = value;
      if (P.def.apply) P.def.apply(P, P.api, this.sched.now());
    }
  }
  act(id, name) {
    const P = this.part(id);
    if (P && P.def.act) P.def.act(P, P.api, name, this.sched.now());
  }

  // ---------- Debugger ----------
  debugInfo() {
    if (!this.R || this.state === 'idle') return null;
    const meta = this.compiled.meta,
      G = this.sched.prog.G,
      stack = [];
    for (let i = this.R.stack.length - 1; i >= 0; i--) {
      const F = this.R.stack[i],
        m = meta.functions[F.$fn];
      if (!m) continue;
      const vars = m.locals
        .filter(l => l.line <= F.$l && F.$l <= l.endLine)
        .map(l => ({
          name: l.name,
          type: l.type,
          text: AS.showValue(l.ref ? (F[l.key] ? F[l.key].o[F[l.key].k] : null) : F[l.key], l.ty)
        }));
      if (F.$self) {
        const c = this.compiled.meta.classes.find(q => q.name === m.cls);
        if (c)
          for (const f of c.fields)
            if (!vars.some(v => v.name === f))
              vars.push({ name: 'this.' + f, type: '', text: AS.showValue(F.$self[f]) });
      }
      stack.push({ fn: F.$fn.replace(/#\d+$/, ''), line: F.$l, vars });
    }
    const globals = meta.globals
      .filter(g => g.kv === undefined)
      .map(g => ({
        name: g.fn ? `${g.name} (static in ${g.fn})` : g.name,
        type: g.type,
        text: AS.showValue(G[g.key], g.ty)
      }));
    return {
      line: this.sched.state === 'paused' && this.sched.pausedAt ? this.sched.pausedAt.line : this.R.curLine(),
      stack,
      globals
    };
  }
};

AS.showValue = function show(v, ty, depth = 0) {
  if (v === null || v === undefined) return ty && ty.k === 'ptr' ? 'NULL' : '-';
  if (!ty)
    return typeof v === 'string' ? JSON.stringify(AS.util.fromBytes(v)) : typeof v === 'object' ? '{...}' : String(v);
  switch (ty.k) {
    case 'num':
      if (ty.b) return v ? 'true' : 'false';
      if (ty.ch) return v >= 32 && v < 127 ? `'${String.fromCharCode(v)}' (${v})` : String(v);
      return ty.f ? String(+v.toPrecision(7)) : String(v);
    case 'enum': {
      if (ty.values) for (const [n, x] of ty.values) if (x === v) return n;
      return String(v);
    }
    case 'str':
      return JSON.stringify(AS.util.fromBytes(v));
    case 'arr': {
      if (ty.of.ch) {
        let s = '';
        for (const c of v) {
          if (!c) break;
          s += String.fromCharCode(c & 255);
        }
        return JSON.stringify(AS.util.fromBytes(s));
      }
      const a = Array.from(v)
        .slice(0, 24)
        .map(x => show(x, ty.of, depth + 1));
      return `{${a.join(', ')}${v.length > 24 ? ', ...' : ''}}`;
    }
    case 'ptr': {
      if (ty.to.ch) {
        let s = '',
          k = v.k;
        while (k < v.o.length && v.o[k]) s += String.fromCharCode(v.o[k++] & 255);
        return JSON.stringify(AS.util.fromBytes(s));
      }
      return depth < 2 ? '→ ' + show(v.o[v.k], ty.to, depth + 1) : '→';
    }
    case 'cls':
      return depth > 2
        ? '{...}'
        : `{${ty.def.fields.map(f => `${f.name}: ${show(v[f.name], f.ref ? null : f.ty, depth + 1)}`).join(', ')}}`;
    case 'lib':
      return v.show$ ? v.show$() : '(object)';
  }
  return String(v);
};
