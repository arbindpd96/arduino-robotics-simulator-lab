// The object R that a compiled sketch uses: time, pins, math, text and Serial.
// "io" connects R to the circuit. Tests can give a simple io object.
import AS from '../../as.js';

AS.RunError = class extends Error {
  constructor(code, detail) {
    super(code);
    this.code = code;
    this.detail = detail || {};
  }
};

AS.createRuntime = function (io, meta) {
  const RAM = 2048;
  const R = {
    us: 0,
    lim: 0,
    next: Infinity,
    stack: [],
    sp: 0,
    ram: Math.max(200, RAM - (meta ? meta.ramBytes : 0)),
    st: new Set(),
    isrTime: null,
    ien: true
  };
  const problem = (code, x) => io.problem(code, Object.assign({ line: curLine() }, x));
  function curLine() {
    const f = R.stack[R.stack.length - 1];
    return f ? f.$l : 0;
  }
  R.curLine = curLine;
  R.fail = (code, detail) => {
    throw new AS.RunError(code, detail);
  };

  // --- Memory helpers ---
  R.ix = (i, n, name) => {
    if (i >= 0 && i < n) return i;
    R.fail('E_INDEX', { i, n, name });
  };
  R.px = (p, i, name) => {
    if (p === null) R.fail('E_NULL', { name });
    if (typeof p.k !== 'number') {
      if (i === 0) return p.k;
      R.fail('E_INDEX', { i, n: 1, name });
    }
    const k = p.k + i,
      n = p.o.length;
    if (k >= 0 && k < n) return k;
    R.fail('E_INDEX', { i, n: n - p.k, name });
  };
  R.pa = (p, d) => {
    if (p === null) R.fail('E_NULL', {});
    return typeof p.k === 'number' ? { o: p.o, k: p.k + d } : d ? { o: [], k: d } : p;
  };
  R.pd = (p, q) => p.k - q.k;
  R.pc = (p, q) => {
    if (p === null || q === null) return p === q ? 0 : p === null ? -1 : 1;
    if (p.o === q.o) return p.k === q.k ? 0 : p.k < q.k ? -1 : 1;
    return p.o[p.k] === q.o[q.k] && typeof p.o[p.k] === 'object' && p.o[p.k] !== null ? 0 : 1;
  };
  R.mk = (n, f) => Array.from({ length: n }, f);
  R.fill = (a, v) => {
    a.set(v);
    return a;
  };
  R.copy = (a, clone) =>
    clone
      ? a.map(x => (Array.isArray(x) ? R.copy(x, clone) : clone(x)))
      : ArrayBuffer.isView(a)
        ? a.slice()
        : a.map(x => (Array.isArray(x) || ArrayBuffer.isView(x) ? R.copy(x) : x));
  R.chars = (s, n) => {
    const a = new Int8Array(n);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  };
  R.ptr = s => ({ o: R.chars(s, s.length + 1), k: 0 });
  R.cs = p => {
    if (p === null) return '';
    let s = '',
      k = p.k;
    const o = p.o;
    for (;;) {
      if (k < 0 || k >= o.length) R.fail('E_TEXT_END', {});
      const c = o[k++];
      if (c === 0) return s;
      s += String.fromCharCode(c & 255);
    }
  };
  function put(p, s) {
    if (p === null) R.fail('E_NULL', {});
    if (p.k + s.length + 1 > p.o.length) R.fail('E_TEXT_SIZE', { need: s.length + 1, n: p.o.length - p.k });
    for (let i = 0; i < s.length; i++) p.o[p.k + i] = s.charCodeAt(i);
    p.o[p.k + s.length] = 0;
    return p;
  }

  // --- Numbers ---
  R.div = (a, b) => {
    if (b === 0) {
      problem('P_DIV_ZERO');
      return -1;
    }
    return a / b;
  };
  R.mod = (a, b) => {
    if (b === 0) {
      problem('P_DIV_ZERO');
      return a;
    }
    return a % b;
  };
  R.base = (v, b) => {
    if (b === 10 || b < 2) return String(v);
    return (v >>> 0).toString(Math.min(36, b)).toUpperCase();
  };
  R.fl = (v, d) => {
    if (Number.isNaN(v)) return 'nan';
    if (!Number.isFinite(v)) return v < 0 ? '-inf' : 'inf';
    if (v > 4294967040 || v < -4294967040) return 'ovf';
    d = AS.util.clamp(d, 0, 20);
    // The same steps as Print::printFloat in the Arduino core, with 32-bit floats.
    const f = Math.fround;
    let s = '';
    if (v < 0) {
      s = '-';
      v = f(-v);
    }
    let r = f(0.5);
    for (let i = 0; i < d; i++) r = f(r / 10);
    v = f(v + r);
    let n = Math.floor(v),
      rem = f(v - n);
    s += n;
    if (d > 0) {
      s += '.';
      while (d-- > 0) {
        rem = f(rem * 10);
        const q = Math.floor(rem);
        s += q;
        rem = f(rem - q);
      }
    }
    return s;
  };

  // --- Time ---
  // A function that waits jumps from event to event. It does not use computer time.
  function* until(end) {
    while (R.us < end) {
      R.us = Math.min(end, Math.max(R.next, R.us));
      yield 0;
    }
  }
  R.until = until;
  const now = () => (R.isrTime === null ? R.us : R.isrTime);
  const f = (R.f = {});
  f.millis = () => Math.floor(now() / 1000) >>> 0;
  f.micros = () => (Math.floor(now() / 4) * 4) >>> 0;
  f.delay = function* (ms) {
    yield* until(R.us + ms * 1000);
  };
  f.delayMicroseconds = function* (us) {
    yield* until(R.us + us);
  };

  // --- Pins ---
  const pinOk = (pin, what) => {
    if (pin >= 0 && pin < 20) return true;
    problem('P_BAD_PIN', { pin, what });
    return false;
  };
  f.pinMode = (p, m) => {
    if (pinOk(p, 'pinMode')) io.pinMode(p, m);
  };
  f.digitalWrite = (p, v) => {
    if (pinOk(p, 'digitalWrite')) io.digitalWrite(p, v ? 1 : 0);
  };
  f.digitalRead = p => (pinOk(p, 'digitalRead') ? io.digitalRead(p) : 0);
  f.analogRead = p => {
    if (p < 6 && p >= 0) p += 14;
    if (p < 14 || p > 19) {
      problem('P_BAD_ANALOG', { pin: p });
      return 0;
    }
    return io.analogRead(p);
  };
  f.analogWrite = (p, v) => {
    if (pinOk(p, 'analogWrite')) io.analogWrite(p, v);
  };
  f.analogReference = () => {};
  f.tone = (p, hz, ms) => {
    if (pinOk(p, 'tone')) io.tone(p, hz, ms);
  };
  f.noTone = p => {
    if (pinOk(p, 'noTone')) io.noTone(p);
  };
  f.pulseIn = function* (pin, val, timeout) {
    if (!pinOk(pin, 'pulseIn')) return 0;
    const end = R.us + timeout,
      lv = val ? 1 : 0;
    const wait = function* (level) {
      // waits until the pin has this level
      while (io.digitalRead(pin) !== level) {
        if (R.us >= end) return false;
        R.us = Math.min(end, Math.max(R.next, R.us + 0.5));
        yield 0;
      }
      return true;
    };
    if (!(yield* wait(1 - lv)) || !(yield* wait(lv))) return 0;
    const t0 = R.us;
    if (!(yield* wait(1 - lv))) return 0;
    return Math.round(R.us - t0) >>> 0;
  };
  f.shiftOut = function* (d, c, order, v) {
    if (!pinOk(d, 'shiftOut') || !pinOk(c, 'shiftOut')) return;
    for (let i = 0; i < 8; i++) {
      io.digitalWrite(d, order === 0 ? (v >> i) & 1 : (v >> (7 - i)) & 1);
      yield* until(R.us + 5);
      io.digitalWrite(c, 1);
      yield* until(R.us + 4);
      io.digitalWrite(c, 0);
      yield* until(R.us + 4);
    }
  };
  f.shiftIn = function* (d, c, order) {
    if (!pinOk(d, 'shiftIn') || !pinOk(c, 'shiftIn')) return 0;
    let v = 0;
    for (let i = 0; i < 8; i++) {
      io.digitalWrite(c, 1);
      yield* until(R.us + 4);
      if (io.digitalRead(d)) v |= order === 0 ? 1 << i : 128 >> i;
      io.digitalWrite(c, 0);
      yield* until(R.us + 4);
    }
    return v;
  };
  f.digitalPinToInterrupt = p => (p === 2 ? 0 : p === 3 ? 1 : -1);
  f.attachInterrupt = (n, fn, mode) => {
    if (n !== 0 && n !== 1) {
      problem('P_BAD_INT');
      return;
    }
    io.attachInterrupt(n, fn, mode);
  };
  f.detachInterrupt = n => io.attachInterrupt(n, null, 0);
  f.interrupts = f.sei = () => {
    R.ien = true;
    R.lim = R.us;
  };
  f.noInterrupts = f.cli = () => {
    R.ien = false;
  };

  // --- Math ---
  let seed = 1;
  function rnd() {
    let x = seed || 123459876;
    const hi = Math.trunc(x / 127773),
      lo = x % 127773;
    x = 16807 * lo - 2836 * hi;
    if (x < 0) x += 2147483647;
    seed = x;
    return x;
  }
  f.randomSeed = s => {
    if (s) seed = s % 2147483647;
  };
  f.random = (a, b) => (b <= a ? a : a + (rnd() % (b - a)));
  f.map = (x, a, b, c, d) => {
    const w = (b - a) | 0;
    if (w === 0) {
      problem('P_DIV_ZERO');
      return -1;
    }
    return ((Math.trunc(Math.imul(x - a, (d - c) | 0) / w) | 0) + c) | 0;
  };
  f.round = x => (x >= 0 ? Math.floor(x + 0.5) : Math.ceil(x - 0.5)) | 0;
  const m1 = k => x => Math.fround(Math[k](x));
  for (const k of ['sqrt', 'sin', 'cos', 'tan', 'atan', 'asin', 'acos', 'exp', 'log', 'log10', 'floor', 'ceil'])
    f[k] = m1(k);
  f.fabs = m1('abs');
  f.pow = (a, b) => Math.fround(Math.pow(a, b));
  f.atan2 = (a, b) => Math.fround(Math.atan2(a, b));
  f.fmod = (a, b) => Math.fround(a % b);
  f.radians = x => Math.fround((x * Math.PI) / 180);
  f.degrees = x => Math.fround((x * 180) / Math.PI);
  f.isnan = x => (Number.isNaN(x) ? 1 : 0);
  f.isinf = x => (x === Infinity || x === -Infinity ? 1 : 0);
  f.bitRead = (x, n) => (x >>> n) & 1;
  f.bit = n => (1 << n) >>> 0;
  f.lowByte = x => x & 255;
  f.highByte = x => (x >>> 8) & 255;
  const is = re => c => (c >= 0 && re.test(String.fromCharCode(c)) ? 1 : 0);
  f.isDigit = is(/\d/);
  f.isAlpha = is(/[A-Za-z]/);
  f.isAlphaNumeric = is(/[A-Za-z0-9]/);
  f.isSpace = is(/\s/);
  f.isWhitespace = is(/[ \t]/);
  f.isUpperCase = is(/[A-Z]/);
  f.isLowerCase = is(/[a-z]/);
  f.isPunct = is(/[!-\/:-@[-`{-~]/);
  f.toupper = c => (c >= 97 && c <= 122 ? c - 32 : c);
  f.tolower = c => (c >= 65 && c <= 90 ? c + 32 : c);

  // --- char arrays ---
  f.strlen = p => R.cs(p).length;
  f.strcmp = (a, b) => {
    a = R.cs(a);
    b = R.cs(b);
    return a === b ? 0 : a < b ? -1 : 1;
  };
  f.strncmp = (a, b, n) => {
    a = R.cs(a).slice(0, n);
    b = R.cs(b).slice(0, n);
    return a === b ? 0 : a < b ? -1 : 1;
  };
  f.strcpy = (d, s) => put(d, R.cs(s));
  f.strncpy = (d, s, n) => {
    const t = R.cs(s).slice(0, n);
    for (let i = 0; i < n; i++) {
      if (d.k + i >= d.o.length) R.fail('E_TEXT_SIZE', { need: n, n: d.o.length - d.k });
      d.o[d.k + i] = i < t.length ? t.charCodeAt(i) : 0;
    }
    return d;
  };
  f.strcat = (d, s) => {
    const a = R.cs(d);
    return put(d, a + R.cs(s));
  };
  const toI = s => {
    const m = /^\s*([-+]?\d+)/.exec(s);
    return m ? parseInt(m[1], 10) : 0;
  };
  const toF = s => {
    const m = /^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/.exec(s);
    return m ? Math.fround(parseFloat(m[0])) : 0;
  };
  f.atoi = p => (toI(R.cs(p)) << 16) >> 16;
  f.atol = p => toI(R.cs(p)) | 0;
  f.atof = p => toF(R.cs(p));
  f.itoa = (v, p, b) => put(p, b === 10 ? String(v) : (v & 65535).toString(b));
  f.dtostrf = (v, w, d, p) => {
    let s = R.fl(v, d);
    s = w >= 0 ? s.padStart(w) : s.padEnd(-w);
    return put(p, s);
  };
  f.sprintf = (p, size, fm, args) => {
    let i = 0;
    const s = fm.replace(/%([-+ 0#]*)(\*|\d+)?(?:\.(\d+))?(l{0,2}|h{0,2})([a-zA-Z%])/g, (all, fl, w, pr, len, t) => {
      if (t === '%') return '%';
      if (w === '*') w = args[i++];
      const v = args[i++];
      let o;
      if (v === undefined) o = '?';
      else if (t === 'd' || t === 'i') {
        const x = len === 'l' ? v | 0 : (v << 16) >> 16;
        o = String(x);
        if (fl.includes('+') && x >= 0) o = '+' + o;
      } else if (t === 'u') o = String(len === 'l' ? v >>> 0 : v & 65535);
      else if (t === 'x' || t === 'X' || t === 'o') {
        o = (len === 'l' ? v >>> 0 : v & 65535).toString(t === 'o' ? 8 : 16);
        if (t === 'X') o = o.toUpperCase();
      } else if (t === 'c') o = String.fromCharCode(v & 255);
      else if (t === 's') {
        o = String(v);
        if (pr !== undefined) o = o.slice(0, +pr);
      } else o = '?';
      const n = +w || 0;
      if (fl.includes('-')) return o.padEnd(n);
      if (fl.includes('0') && t !== 's' && t !== 'c') {
        const neg = /^[-+]/.test(o) ? o[0] : '';
        return neg + o.slice(neg.length).padStart(n - neg.length, '0');
      }
      return o.padStart(n);
    });
    put(p, s.slice(0, size - 1));
    return s.length;
  };

  // --- String class. A String is a JS byte string. ---
  f.charAt = (s, i) => (i >= 0 && i < s.length ? (s.charCodeAt(i) << 24) >> 24 : 0);
  f.setCharAt = (s, i, c) =>
    i >= 0 && i < s.length ? s.slice(0, i) + String.fromCharCode(c & 255) + s.slice(i + 1) : s;
  f.toUpperCase = s => s.replace(/[a-z]/g, c => c.toUpperCase());
  f.toLowerCase = s => s.replace(/[A-Z]/g, c => c.toLowerCase());
  f.trim = s => s.replace(/^\s+|\s+$/g, '');
  f.remove = (s, i, n) => s.slice(0, i) + s.slice(i + n);
  f.concat = (s, a) => s + a;
  const chr = x => (typeof x === 'number' ? String.fromCharCode(x & 255) : x);
  f.replace = (s, a, b) => (a === '' ? s : s.split(chr(a)).join(chr(b)));
  Object.assign(f, {
    s_length: s => s.length,
    s_charAt: f.charAt,
    s_indexOf: (s, a, i) => s.indexOf(chr(a), i),
    s_lastIndexOf: (s, a) => s.lastIndexOf(chr(a)),
    s_substring: (s, a, b) => s.substring(a, b),
    s_toInt: s => toI(s) | 0,
    s_toFloat: toF,
    s_equals: (s, a) => (s === a ? 1 : 0),
    s_equalsIgnoreCase: (s, a) => (s.toLowerCase() === a.toLowerCase() ? 1 : 0),
    s_startsWith: (s, a) => (s.startsWith(a) ? 1 : 0),
    s_endsWith: (s, a) => (s.endsWith(a) ? 1 : 0),
    s_compareTo: (s, a) => (s === a ? 0 : s < a ? -1 : 1),
    s_reserve: () => 1,
    s_isEmpty: s => (s === '' ? 1 : 0),
    s_toCharArray: (s, p, n) => {
      put(p, s.slice(0, Math.max(0, n - 1)));
    }
  });

  // --- Serial ---
  const rx = [];
  let baud = 0,
    busy = 0,
    timeout = 1000;
  const byteTime = () => 1e7 / baud;
  const Serial = {
    rx,
    get baud() {
      return baud;
    },
    get sending() {
      return busy > R.us;
    },
    begin(b) {
      if (b < 300) b = 300;
      baud = b;
      busy = R.us;
      io.serialBegin(b);
    },
    end() {
      baud = 0;
    },
    *w$(s) {
      if (!baud) {
        problem('P_NO_SERIAL_BEGIN');
        return s.length;
      }
      for (let i = 0; i < s.length;) {
        const bt = byteTime(),
          queued = Math.max(0, Math.ceil((busy - R.us) / bt - 1e-6)),
          free = 64 - queued;
        if (free <= 0) {
          yield* until(busy - 63 * bt);
          continue;
        }
        const part = s.substr(i, free);
        i += part.length;
        busy = Math.max(busy, R.us) + part.length * bt;
        R.us += part.length * 4;
        io.serialOut(part);
      }
      return s.length;
    },
    *flush() {
      yield* until(busy);
    },
    available: () => rx.length,
    read: () => (rx.length ? rx.shift() : -1),
    peek: () => (rx.length ? rx[0] : -1),
    availableForWrite: () => (baud ? Math.max(0, 63 - Math.ceil(Math.max(0, busy - R.us) / byteTime())) : 63),
    setTimeout(ms) {
      timeout = ms;
    },
    *next$() {
      const end = R.us + timeout * 1000;
      while (!rx.length) {
        if (R.us >= end) return -1;
        R.us = Math.min(end, Math.max(R.next, R.us));
        yield 0;
      }
      return rx.shift();
    },
    *peek$() {
      const end = R.us + timeout * 1000;
      while (!rx.length) {
        if (R.us >= end) return -1;
        R.us = Math.min(end, Math.max(R.next, R.us));
        yield 0;
      }
      return rx[0];
    },
    *readString() {
      let s = '';
      for (;;) {
        const c = yield* Serial.next$();
        if (c < 0) return s;
        s += String.fromCharCode(c);
      }
    },
    *readStringUntil(e) {
      let s = '';
      for (;;) {
        const c = yield* Serial.next$();
        if (c < 0 || c === (e & 255)) return s;
        s += String.fromCharCode(c);
      }
    },
    *num$(float) {
      let s = '';
      for (;;) {
        const c = yield* Serial.peek$();
        if (c < 0) return 0;
        if (c === 45 || (c >= 48 && c <= 57) || (float && c === 46)) break;
        rx.shift();
      }
      for (;;) {
        const c = yield* Serial.peek$();
        if (!((c >= 48 && c <= 57) || (c === 45 && s === '') || (float && c === 46 && !s.includes('.')))) break;
        s += String.fromCharCode(rx.shift());
      }
      return float ? Math.fround(parseFloat(s) || 0) : parseInt(s, 10) | 0;
    },
    *parseInt() {
      return yield* Serial.num$(false);
    },
    *parseFloat() {
      return yield* Serial.num$(true);
    }
  };
  R.serial = Serial;
  R.lib = { Serial };
  AS.addLibraries(R, io, problem);
  AS.addScreen(R, io, problem);
  AS.addKeypad(R);
  AS.addStepper(R, io, problem);
  AS.addInfrared(R, io, problem);
  AS.addClock(R);
  return R;
};
