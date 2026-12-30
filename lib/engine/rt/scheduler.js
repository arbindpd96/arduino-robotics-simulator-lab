// Runs the sketch in small time slices. Holds the event queue, the interrupts and the debugger control.
import AS from '../../as.js';

AS.Scheduler = class {
  constructor() {
    this.heap = new AS.util.Heap();
    this.R = null;
    this.tasks = [];
    this.state = 'idle';
    this.breakpoints = new Set();
    this.step = null;
    this.pausedAt = null;
    this.pending = [];
    this.levels = [];
    this.onError = null;
    this.et = -1;
  }
  load(prog, R) {
    this.R = R;
    this.prog = prog;
    this.tasks = [{ gen: prog.init(), kind: 'init' }];
    this.phase = 0;
    this.pending = [];
    this.levels = [];
    this.turn = true;
    this.step = null;
    this.pausedAt = null;
    this.state = 'running';
  }
  // Adds an event at a time in microseconds.
  at(t, fn) {
    const e = this.heap.push(t, fn),
      R = this.R;
    if (R) {
      if (t < R.next) R.next = t;
      if (t < R.lim) R.lim = t;
    }
    return e;
  }
  cancel(e) {
    if (e) e.dead = true;
  }
  interrupt(fn) {
    if (this.pending.length < 8 && !this.pending.includes(fn)) this.pending.push(fn);
    if (this.R) this.R.lim = -1;
  }
  /** True if an interrupt can start now. */
  get free() {
    return this.R.ien && this.R.isrTime === null && this.phase > 0;
  }
  /** An interrupt that repeats while active() is true. The sketch has one turn between two calls. fn null removes it. */
  level(n, fn, active) {
    this.levels[n] = fn && { fn, active };
    this.R.lim = -1;
  }

  // The time now. During an event, this is the time of the event.
  now() {
    return this.et >= 0 ? this.et : this.R ? this.R.us : 0;
  }

  get trap() {
    return this.step !== null || this.breakpoints.size > 0;
  }
  get depth() {
    return this.R.stack.length;
  }

  wantStop(line) {
    const s = this.step,
      d = this.depth;
    if (s) {
      if (s.mode === 'into') return line !== s.line || d !== s.depth || s.loops++ > 0;
      if (s.mode === 'over') {
        if (d < s.depth || (d === s.depth && (line !== s.line || s.loops++ > 0))) return true;
      }
      if (s.mode === 'out' && d < s.depth) return true;
    }
    if (this.breakpoints.has(line)) {
      const p = this.pausedAt;
      if (p && p.line === line && p.depth === d && p.us === this.R.us) return false;
      return true;
    }
    return false;
  }

  runEvents() {
    const h = this.heap,
      R = this.R;
    while (h.peekTime() <= R.us) {
      const e = h.pop();
      if (!e.dead) {
        this.et = e.t;
        e.fn(e.t);
      }
    }
    this.et = -1;
  }

  // Runs until the simulated time "end". wall gives the limit in real milliseconds.
  run(end, wall) {
    const R = this.R,
      h = this.heap;
    const stop = wall ? performance.now() + wall : Infinity;
    let n = 0;
    while (this.state === 'running') {
      this.runEvents();
      if (R.us >= end) break;
      if (wall && (++n & 15) === 0 && performance.now() > stop) return false;
      const { free } = this,
        held = free && this.levels.find(q => q?.active()),
        fn = free && (this.pending.shift() || (this.turn && held?.fn));
      if (fn) {
        R.isrTime = R.us;
        R.us += 3;
        this.tasks.push({ gen: fn(), kind: 'isr' });
      }
      R.next = Math.min(end, h.peekTime(), held ? R.us + 4 : Infinity);
      R.lim = this.trap ? -1 : Math.max(R.us, Math.min(R.next, R.us + 2000));
      const task = this.tasks[this.tasks.length - 1];
      this.turn = task.kind !== 'isr';
      let r;
      try {
        r = task.gen.next();
      } catch (e) {
        this.fail(e);
        return true;
      }
      if (r.done) {
        this.tasks.pop();
        if (task.kind === 'isr') {
          R.isrTime = null;
          R.us += 2;
          continue;
        }
        if (this.phase === 0) {
          this.phase = 1;
          this.tasks.push({ gen: this.prog.setup(), kind: 'setup' });
          continue;
        }
        this.phase = 2;
        R.us += 1.2; // the time that the Arduino core uses between two loop() calls
        if (task.kind === 'loop' && this.prog.serialEvent && R.serial.rx.length)
          this.tasks.push({ gen: this.prog.serialEvent(), kind: 'event' });
        else this.tasks.push({ gen: this.prog.loop(), kind: 'loop' });
        this.loops = (this.loops || 0) + 1;
        continue;
      }
      if (r.value > 0 && this.trap && this.wantStop(r.value)) {
        this.state = 'paused';
        this.pausedAt = { line: r.value, depth: this.depth, us: R.us };
        this.step = null;
        return true;
      }
    }
    return true;
  }
  resume(mode) {
    if (this.state !== 'paused') return;
    const p = this.pausedAt;
    this.step = mode ? { mode, line: p.line, depth: p.depth, loops: 0 } : null;
    this.state = 'running';
  }
  pause() {
    if (this.state === 'running') {
      this.state = 'paused';
      this.pausedAt = { line: this.R.curLine(), depth: this.depth, us: this.R.us };
    }
  }
  fail(e) {
    if (!(e instanceof AS.RunError)) {
      if (e instanceof TypeError && /null/.test(e.message)) e = new AS.RunError('E_NULL', {});
      else if (e instanceof RangeError) e = new AS.RunError('E_STACK', {});
      else {
        this.state = 'error';
        if (this.onError)
          this.onError({ code: 'E_INTERNAL', detail: { text: e.message, stack: e.stack }, line: this.R.curLine() });
        return;
      }
    }
    this.state = 'error';
    if (this.onError) this.onError({ code: e.code, detail: e.detail, line: this.R.curLine() });
  }
};
