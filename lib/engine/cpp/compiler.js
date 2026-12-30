// Checks types and writes JavaScript generator functions.
// The result keeps the number sizes of a real Uno: int has 16 bits, long has 32 bits, float has 32 bits.
//
// Shape of the output:
//   G = global variables, F = variables of one function call, C = text constants, R = runtime.
//   A pointer is {o, k}: the object that holds the value, and the key in that object.
//   Each statement adds its time to R.us and gives control back when R.lim is reached.
import AS from '../../as.js';

const FULL_STACK = /call stack|recursion/i;
const INTERNAL = [
  'the compiler of the simulator has an internal error',
  'This is a fault of the simulator. Change your last lines, and try again.'
];
AS.cpp.compile = function (source) {
  try {
    return compile(source);
  } catch (e) {
    console.error(e);
    const [message, hint] = FULL_STACK.test(e?.message) ? AS.cpp.TOO_DEEP : INTERNAL;
    return {
      ok: false,
      diagnostics: [{ severity: 'error', line: 1, col: 0, endCol: 0, message, hint }],
      program: null
    };
  }
};

function compile(source) {
  const T = AS.cpp.T,
    Err = AS.cpp.CompileError,
    B = AS.cpp.builtins;
  const diags = [];
  const seen = new Set();
  let mute = 0;
  function report(severity, at, message, hint) {
    if (mute) return;
    const key = at.line + message;
    if (seen.has(key)) return;
    seen.add(key);
    diags.push({ severity, line: at.line || 1, col: at.col || 0, endCol: at.end || 0, message, hint: hint || '' });
  }
  const bad = (at, message, hint) => {
    const e = new Err(at.line, at.col, message, hint);
    e.end = at.end;
    throw e;
  };
  const warn = (at, m, h) => report('warning', at, m, h);

  let lexed, tree;
  try {
    lexed = AS.cpp.lex(source);
    tree = AS.cpp.parse(lexed.tokens, B.libs, lexed.includes);
  } catch (e) {
    if (!(e instanceof Err)) throw e;
    report('error', e, e.message, e.hint);
    return { ok: false, diagnostics: diags, program: null };
  }

  // The most similar name in a list, as a hint text.
  function didYouMean(name, list) {
    const l = name.toLowerCase();
    let best = null,
      d = Math.min(2, Math.floor(name.length / 3)) + 0.5;
    for (const n of list) {
      const q = n.toLowerCase() === l ? -1 : AS.util.editDistance(n.toLowerCase(), l);
      if (q < d) {
        d = q;
        best = n;
      }
    }
    return best ? `Did you mean '${best}'?${d < 0 ? ' Capital letters are important.' : ''}` : '';
  }

  // --- Libraries ---
  const libByHeader = Object.create(null);
  for (const l of Object.values(B.libs))
    if (l.header) for (const h of [l.header, ...l.otherHeaders]) libByHeader[h.toLowerCase()] = l;
  const FREE_HEADERS = [
    'arduino.h',
    'avr/pgmspace.h',
    'math.h',
    'stdint.h',
    'stdlib.h',
    'string.h',
    'stdio.h',
    'ctype.h',
    'avr/io.h',
    'avr/interrupt.h',
    'spi.h' // Many OLED sketches include it, but a display on the I2C bus does not use it.
  ];
  const included = new Set(),
    libraries = [];
  for (const inc of lexed.includes) {
    const h = inc.name.toLowerCase(),
      l = libByHeader[h];
    if (l) {
      included.add(l.header);
      for (const more of l.includes) included.add(more);
      if (l.header !== inc.name && !l.otherHeaders.includes(inc.name))
        report(
          'error',
          inc,
          `${inc.name}: No such file or directory`,
          `Write #include <${l.header}>. Capital letters are important.`
        );
      if (l.install && !libraries.some(x => x.header === l.header))
        libraries.push({ header: l.header, name: l.install, builtin: false });
      else if (!l.install && !libraries.some(x => x.header === l.header))
        libraries.push({ header: l.header, name: l.header.replace('.h', ''), builtin: true });
    } else if (!FREE_HEADERS.includes(h) && h !== 'adafruit_sensor.h')
      report(
        'error',
        inc,
        `The library ${inc.name} is not in this simulator.`,
        'Available: ' +
          Object.values(B.libs)
            .filter(x => x.header)
            .map(x => x.header)
            .join(', ') +
          '.'
      );
  }
  function needLib(at, l) {
    if (l.header && !included.has(l.header))
      bad(
        at,
        `'${l.global || l.name}' was not declared in this scope`,
        `Add this line at the top: #include <${l.header}>`
      );
  }

  // --- Program state ---
  const globals = new Map(),
    funcs = new Map(),
    classes = new Map();
  const meta = {
    functions: Object.create(null),
    globals: [],
    ramBytes: 0,
    stmtLines: [],
    libraries,
    usesSerial: false,
    serialBaud: 0,
    calls: Object.create(null),
    classes: [],
    isrs: [],
    uses: {},
    declares: { function: [], class: [], enum: [], array: [], struct: [] },
    defines: [...lexed.macros.keys()]
  };
  const stmtLines = new Set();
  const lits = [],
    litIx = new Map();
  let litBytes = 0;
  const access = new Map(); // global name -> {isrWrite, mainRead, line, volatile}
  let fn = null; // the function that we compile now

  // --- Number helpers ---
  function wrap(c, t) {
    if (t.f) return `Math.fround(${c})`;
    if (t.b) return `(${c}?1:0)`;
    if (t.w === 8) return t.s ? `(${c}<<24>>24)` : `(${c}&255)`;
    if (t.w === 16) return t.s ? `(${c}<<16>>16)` : `(${c}&65535)`;
    return t.s ? `(${c}|0)` : `(${c}>>>0)`;
  }
  function wrapVal(v, t) {
    if (t.f) return Math.fround(v);
    if (t.b) return v ? 1 : 0;
    v = Math.trunc(v);
    if (t.w === 8) return t.s ? (v << 24) >> 24 : v & 255;
    if (t.w === 16) return t.s ? (v << 16) >> 16 : v & 65535;
    return t.s ? v | 0 : v >>> 0;
  }
  const isNum = t => t.k === 'num' || (t.k === 'enum' && !t.scoped);
  const asNum = t => (t.k === 'enum' ? T.int : t);
  const promote = t => {
    t = asNum(t);
    return t.f || t.w > 16 || (t.w === 16 && !t.s) ? T.plain(t) : T.int;
  };
  function common(a, b) {
    a = promote(a);
    b = promote(b);
    if (a.f || b.f) return T.float;
    if (a.w === 32 || b.w === 32) return (a.w === 32 && !a.s) || (b.w === 32 && !b.s) ? T.ulong : T.long;
    return !a.s || !b.s ? T.uint : T.int;
  }
  const numCode = v => (Number.isNaN(v) ? 'NaN' : v < 0 || Object.is(v, -0) ? `(${v})` : String(v));
  const konst = (v, t) => ({ c: numCode(v), t, kv: v, pure: true });
  // True when every value of type a fits in type b.
  function fits(a, b) {
    if (b.f) return a.f || a.w <= 16;
    if (a.f || b.b) return a.b && b.b;
    if (a.b) return true;
    if (a.s === b.s) return a.w <= b.w;
    return !a.s && a.w < b.w;
  }
  function numTo(e, to) {
    const from = asNum(e.t);
    to = T.plain(to);
    if (e.kv !== undefined) return konst(wrapVal(e.kv, to), to);
    if (from.f !== to.f && !to.b) cost(5);
    if (fits(from, to)) return { c: e.c, t: to, pure: e.pure };
    if (to.b) return { c: `(${cnd(e)}?1:0)`, t: to, pure: e.pure, cnd: cnd(e) };
    return { c: wrap(e.c, to), t: to, pure: e.pure };
  }
  let costs = 0;
  const cost = c => {
    costs += c;
  };
  const cnd = e => e.cnd || (e.t.k === 'str' ? `(${e.c},true)` : e.c);

  function textLit(v) {
    if (!litIx.has(v)) {
      litIx.set(v, lits.length);
      lits.push(v);
      litBytes += v.length + 1;
    }
    return `C[${litIx.get(v)}]`;
  }

  // --- Constant values (array sizes, case labels) ---
  function constInt(e, what) {
    const r = expr(e);
    if (r.kv === undefined || !isNum(r.t) || asNum(r.t).f)
      bad(e, `${what} is not a constant number`, 'Use a number or a const int.');
    return r.kv;
  }
  function withDims(ty, dims, init) {
    for (let i = dims.length - 1; i >= 0; i--) {
      let n = null;
      if (dims[i]) {
        n = constInt(dims[i], 'the array size');
        if (n < 1) bad(dims[i], 'the array size must be 1 or more');
      } else if (i === 0 && init) {
        if (init.t === 'init') n = init.items.length;
        else if (init.t === 'str') n = init.v.length + 1;
      }
      if (n === null)
        bad(
          dims[i] || init || { line: 1 },
          'the array size is missing',
          'Write the size, for example: int values[10];'
        );
      ty = T.arr(ty, n);
    }
    return ty;
  }

  // --- Default values and arrays ---
  const ARR = t =>
    t.f
      ? 'Float32Array'
      : t.w === 8
        ? t.s
          ? 'Int8Array'
          : 'Uint8Array'
        : t.w === 16
          ? t.s
            ? 'Int16Array'
            : 'Uint16Array'
          : t.s
            ? 'Int32Array'
            : 'Uint32Array';
  function zero(t) {
    switch (t.k) {
      case 'num':
      case 'enum':
        return '0';
      case 'str':
        return '""';
      case 'ptr':
      case 'null':
        return 'null';
      case 'cls':
        return `${t.def.js}$new()`;
      case 'arr':
        return isNum(t.of) || t.of.k === 'enum'
          ? `new ${ARR(asNum(t.of))}(${t.len})`
          : `R.mk(${t.len},()=>${zero(t.of)})`;
    }
    return 'null';
  }

  // --- Conversions ---
  const kinds = t => T.name(t);
  function decay(e) {
    return e.t.k === 'arr'
      ? { c: e.lit !== undefined ? e.c : `{o:${e.c},k:0}`, t: T.ptr(e.t.of), lit: e.lit, pure: e.pure }
      : e;
  }
  const isCstr = t => (t.k === 'ptr' && !!t.to.ch) || (t.k === 'arr' && !!t.of.ch);
  function toText(e, at) {
    // to a JS byte string
    if (e.t.k === 'str') return e.c;
    if (e.lit !== undefined) return JSON.stringify(e.lit);
    if (isCstr(e.t)) return `R.cs(${decay(e).c})`;
    if (isNum(e.t)) {
      const t = asNum(e.t);
      if (t.ch) return `String.fromCharCode(${e.c}&255)`;
      if (t.f) return `R.fl(${e.c},2)`;
      return `String(${e.c})`;
    }
    bad(at, `cannot convert '${kinds(e.t)}' to 'String'`);
  }
  function convert(e, to, at, what) {
    if (to.k === 'any') return e;
    const from = e.t;
    if (from.k === 'void') bad(at, 'void value not ignored as it ought to be', 'This function does not give a value.');
    if (isNum(to) && isNum(from)) return numTo(e, asNum(to));
    if (to.k === 'enum') {
      if (from.k === 'enum' && from.n === to.n) return e;
      if (isNum(from)) {
        if (to.scoped)
          bad(
            at,
            `cannot convert '${kinds(from)}' to '${kinds(to)}'`,
            `Use a name from the enum, for example ${to.n}::NAME.`
          );
        warn(at, `invalid conversion from '${kinds(from)}' to '${kinds(to)}'`, 'Use a name from the enum.');
        return e;
      }
    }
    if (to.k === 'str') {
      if (from.k === 'str') return e;
      if (isCstr(from)) {
        cost(10);
        return { c: toText(e, at), t: T.String };
      }
      if (isNum(from) && asNum(from).ch) return { c: toText(e, at), t: T.String };
      if (isNum(from))
        bad(
          at,
          `conversion from '${kinds(from)}' to 'String' requested`,
          'Write String(value) to change a number to text.'
        );
    }
    if (to.k === 'ptr') {
      if (from.k === 'null' || (isNum(from) && e.kv === 0)) return { c: 'null', t: to, pure: true };
      if (from.k === 'str')
        bad(at, `cannot convert 'String' to '${kinds(to)}'`, 'Use .c_str() to get the text as a char array.');
      const d = decay(e);
      if (d.t.k === 'ptr') {
        if (
          to.to.k === 'void' ||
          d.t.to.k === 'void' ||
          T.same(d.t.to, to.to) ||
          (isNum(d.t.to) && isNum(to.to) && T.size(d.t.to) === T.size(to.to))
        ) {
          if (d.t.to.c && !to.to.c && d.lit !== undefined)
            warn(
              at,
              `ISO C++ forbids converting a string constant to '${kinds(to)}'`,
              'Write const char* for this variable.'
            );
          return { c: d.c, t: to, lit: e.lit, pure: d.pure };
        }
        bad(at, `cannot convert '${kinds(d.t)}' to '${kinds(to)}'`);
      }
      if (isNum(from))
        bad(
          at,
          `invalid conversion from '${kinds(from)}' to '${kinds(to)}'`,
          'This place needs an address or an array, not a number.'
        );
    }
    if (to.k === 'cls' && from.k === 'cls' && to.def === from.def)
      return e.lv ? { c: `${to.def.js}$clone(${e.c})`, t: to } : e;
    if (to.k === 'lib' && from.k === 'lib' && to.n === from.n) return e;
    if (isNum(to) && from.k === 'str')
      bad(at, `cannot convert 'String' to '${kinds(to)}'`, 'Use .toInt() or .toFloat() to change text to a number.');
    if (isNum(to) && (from.k === 'arr' || from.k === 'ptr')) {
      if (asNum(to).b) return { c: `(${decay(e).c}?1:0)`, t: to };
      const one = e.lit !== undefined && e.lit.length === 1;
      bad(
        at,
        `invalid conversion from '${kinds(from)}' to '${kinds(to)}'`,
        one
          ? `Use single quotes for one character: '${e.lit}'.`
          : from.k === 'arr'
            ? 'This is a full array. Use [ ] to get one value.'
            : ''
      );
    }
    bad(at, `cannot convert '${kinds(from)}' to '${kinds(to)}'${what ? ' ' + what : ''}`);
  }

  // Initial value for a variable. Handles { } lists.
  function initValue(node, ty, at) {
    if (node.t === 'init') {
      if (ty.k === 'arr') {
        if (node.items.length > ty.len)
          bad(
            node,
            `too many initializers for '${kinds(ty)}'`,
            `The array has ${ty.len} places, but the list has ${node.items.length} values.`
          );
        const flat2d = ty.of.k === 'arr' && node.items.length && node.items.every(i => i.t !== 'init' && i.t !== 'str');
        if (flat2d) bad(node, 'this list needs { } around each row', 'Write the rows like this: {{1, 2}, {3, 4}}');
        const items = node.items.map(i => initValue(i, ty.of, i));
        if (isNum(ty.of) || ty.of.k === 'enum')
          return { c: `R.fill(new ${ARR(asNum(ty.of))}(${ty.len}),[${items.map(i => i.c).join(',')}])`, t: ty };
        while (items.length < ty.len) items.push({ c: zero(ty.of) });
        return { c: `[${items.map(i => i.c).join(',')}]`, t: ty };
      }
      if (ty.k === 'cls') {
        if (ty.def.ctors.length) return makeObject(ty, node.items, at);
        const fs = ty.def.fields;
        if (node.items.length > fs.length)
          bad(node, `too many initializers for '${ty.n}'`, `'${ty.n}' has ${fs.length} fields.`);
        return {
          c: `Object.assign(${zero(ty)},{${node.items.map((i, x) => `${key(fs[x].name)}:${initValue(i, fs[x].ty, i).c}`).join(',')}})`,
          t: ty
        };
      }
      if (ty.k === 'lib') return makeLib(ty, node.items, at);
      if (!node.items.length) return { c: zero(ty), t: ty, kv: isNum(ty) ? 0 : undefined };
      if (node.items.length === 1) return initValue(node.items[0], ty, at);
      bad(node, `a list cannot start a variable of type '${kinds(ty)}'`, 'Add [ ] after the name to make an array.');
    }
    if (ty.k === 'arr') {
      if (node.t === 'str' && isCstr(ty)) {
        if (node.v.length + 1 > ty.len)
          bad(
            node,
            'initializer-string for array of chars is too long',
            `The text needs ${node.v.length + 1} places. One place is for the end mark.`
          );
        return { c: `R.chars(${JSON.stringify(node.v)},${ty.len})`, t: ty };
      }
      bad(node, 'array must be initialized with a brace-enclosed initializer', 'Write the values between { and }.');
    }
    return convert(expr(node), ty, node, 'in initialization');
  }
  const key = n => (/^[A-Za-z_]\w*$/.test(n) ? n : JSON.stringify(n));

  function makeObject(ty, args, at) {
    const def = ty.def;
    const ctor = pickCtor(def, args, at);
    if (!ctor && !def.needInit) return { c: `${def.js}$new()`, t: ty };
    return {
      c: `(yield* ${def.js}$make${ctor ? ctor.ix : ''}(${ctor ? argList(ctor, args, at).join(',') : ''}))`,
      t: ty
    };
  }
  function pickCtor(def, args, at) {
    if (!def.ctors.length) {
      if (args.length === 1) {
        const e = expr(args[0]);
        if (e.t.k === 'cls' && e.t.def === def) return null;
      }
      if (args.length)
        bad(
          at,
          `no matching function for call to '${def.name}::${def.name}(...)'`,
          `'${def.name}' has no constructor with ${args.length} values.`
        );
      return null;
    }
    const c = def.ctors.find(f => args.length <= f.params.length && args.length >= f.minArgs);
    if (!c)
      bad(
        at,
        `no matching function for call to '${def.name}::${def.name}' with ${args.length} values`,
        `The constructor needs ${def.ctors.map(f => f.params.length).join(' or ')} values: ${def.name}(${def.ctors[0].params.map(p => T.name(p.ty) + ' ' + (p.name || '')).join(', ')})`
      );
    return c;
  }
  function makeLib(ty, args, at) {
    needLib(at, ty.lib);
    // One value can be a copy, a text or a number.
    const one = ty.lib.copyable && args.length === 1 ? value(args[0]) : null;
    if (one && one.t.k === 'lib' && one.t.n === ty.n) return { c: one.c, t: ty };
    const all = [ty.lib.ctor, ...ty.lib.otherCtors],
      fit = all.filter(c => args.length <= c.length && args.length >= c.filter(q => q.def === undefined).length),
      need = (one && fit.find(c => (c[0].ty.k === 'ptr') === isCstr(one.t))) || fit[0] || all.at(-1),
      min = need.filter(q => q.def === undefined).length;
    // The third value is a pin and not &Wire: the display is on the SPI bus.
    if (ty.n === 'Adafruit_SSD1306' && args.length > 2) {
      const bus = expr(args[2]);
      if (isNum(bus.t) && bus.kv !== 0) bad(at, ...AS.cpp.NO_SPI);
    }
    if (args.length < min || args.length > need.length)
      bad(
        at,
        `no matching function for call to '${ty.n}::${ty.n}' with ${args.length} values`,
        need.length
          ? `Write it like this: ${ty.n} name(${need
              .filter(q => q.def === undefined)
              .map(q => q.name)
              .join(', ')});`
          : `Write it like this: ${ty.n} name;`
      );
    return {
      c: `new R.lib.${ty.n}(${need.map((q, i) => (args[i] ? convert(one || expr(args[i]), q.ty, args[i]).c : q.def)).join(',')})`,
      t: ty
    };
  }

  // --- Names ---
  function lookup(name) {
    if (fn)
      for (let i = fn.scopes.length - 1; i >= 0; i--) {
        const s = fn.scopes[i].get(name);
        if (s) return s;
      }
    if (fn && fn.cls) {
      const f = fn.cls.fields.find(x => x.name === name);
      if (f) return { name, ty: f.ty, ref: f.ref, o: 'self', k: name, field: true, init: true };
    }
    return globals.get(name);
  }
  function suggest(name) {
    const all = [...globals.keys(), ...funcs.keys(), ...Object.keys(B.fns), ...Object.keys(B.consts), 'Serial', 'Wire'];
    if (fn) for (const s of fn.scopes) all.push(...s.keys());
    return didYouMean(name, all);
  }
  function undeclared(at, name, isCall) {
    const s = suggest(name);
    if (/^(PORT|DDR|PIN)[BCD]$|^(TCCR|OCR|TIMSK|TCNT|ADCSR|ADMUX|SREG|EIMSK|EICRA|PCICR|PCMSK)/.test(name))
      bad(
        at,
        `'${name}' is a chip register. This simulator has no registers.`,
        'Use digitalWrite(), millis() or tone().'
      );
    if (/^SPI(Settings|Class|_\w+)?$/.test(name)) bad(at, ...AS.cpp.NO_SPI);
    bad(
      at,
      `'${name}' was not declared in this scope`,
      s ||
        (isCall
          ? `Write the function ${name}() outside setup() and loop().`
          : `Make this variable before you use it, for example: int ${name} = 0;`)
    );
  }
  function note(sym, write) {
    if (!sym.global || !fn) return;
    let a = access.get(sym.name);
    if (!a) access.set(sym.name, (a = { sym, w: new Set(), r: new Set() }));
    (write ? a.w : a.r).add(fn.name);
  }

  // --- Places that hold a value ---
  function place(o, k, t, pure, extra) {
    return Object.assign(
      { c: `${o}${/^[A-Za-z_$][\w$]*$/.test(k) && k !== '0' ? '.' + k : `[${k}]`}`, t, lv: { o, k, pure }, pure },
      extra
    );
  }
  const keyCode = k => (/^[A-Za-z_$][\w$]*$/.test(k) ? `"${k}"` : k);
  function deref(e, at) {
    // e has a pointer type
    if (e.t.to.k === 'void') bad(at, "'void*' is not a pointer-to-object type");
    cost(0.2);
    if (e.pure) return place(`${e.c}.o`, `${e.c}.k`, e.t.to, true, { dyn: true });
    const v = temp();
    return place(`(${v}=${e.c}).o`, `${v}.k`, e.t.to, false, { dyn: true });
  }
  const temp = () => {
    const v = '$' + ++fn.temps;
    return v;
  };
  function addrOf(e, at) {
    if (!e.lv) bad(at, "lvalue required as unary '&' operand", 'You can only take the address of a variable.');
    return { c: `{o:${e.lv.o},k:${e.dyn || e.ix ? e.lv.k : keyCode(e.lv.k)}}`, t: T.ptr(e.t) };
  }
  function needPlace(e, at) {
    if (e.t.k === 'str' && e.charAt) return;
    if (!e.lv) bad(at, 'lvalue required as left operand of assignment', 'The left side of = must be a variable.');
    if (e.t.c || e.ro)
      bad(
        at,
        `assignment of read-only variable '${e.name || 'value'}'`,
        'The word const blocks all changes. Remove const, or use a different variable.'
      );
  }
  const cKey = e => (e.dyn || e.ix ? e.lv.k : keyCode(e.lv.k));
  // Changes a place. make(oldValueCode) gives the new value.
  function update(l, make, wantOld) {
    if (l.lv.pure) {
      if (!wantOld) return `(${l.c}=${make(l.c)})`;
      const v = temp();
      return `(${v}=${l.c},${l.c}=${make(v)},${v})`;
    }
    const o = temp(),
      k = temp(),
      v = temp(),
      at = `${o}[${k}]`;
    return wantOld
      ? `(${o}=${l.lv.o},${k}=${cKey(l)},${v}=${at},${at}=${make(v)},${v})`
      : `(${o}=${l.lv.o},${k}=${cKey(l)},${at}=${make(at)})`;
  }

  // --- Expressions ---
  function expr(n) {
    const f = X[n.t];
    if (!f) bad(n, `this expression is not supported (${n.t})`);
    return f(n);
  }
  function value(n) {
    // an expression that must give a value
    const e = expr(n);
    if (e.t.k === 'void') bad(n, 'void value not ignored as it ought to be', 'This function does not give a value.');
    if (e.t.k === 'fn') bad(n, `'${e.name}' is a function`, `Add () to call it: ${e.name}()`);
    return e;
  }
  function numeric(n, op) {
    const e = value(n);
    if (!isNum(e.t)) {
      if (e.t.k === 'enum')
        bad(
          n,
          `invalid operands: '${kinds(e.t)}' is an enum class`,
          `Write (int) before the value to change it to a number.`
        );
      bad(
        n,
        `invalid operand of type '${kinds(e.t)}' to '${op}'`,
        e.t.k === 'str'
          ? 'Use .toInt() to change text to a number.'
          : e.t.k === 'arr'
            ? 'This is a full array. Use [ ] to get one value.'
            : ''
      );
    }
    return e;
  }

  const X = {
    num(n) {
      return konst(n.v, T[n.ty]);
    },
    str(n) {
      return { c: textLit(n.v), t: T.arr(T.konst(T.char), n.v.length + 1), lit: n.v, pure: true };
    },
    null() {
      return { c: 'null', t: T.null, kv: 0, pure: true };
    },
    paren(n) {
      const e = expr(n.e);
      return e.t.k === 'void' ? e : Object.assign({}, e, { paren: true });
    },
    comma(n) {
      const l = expr(n.l),
        r = expr(n.r);
      return { c: `(${l.c},${r.c})`, t: r.t };
    },
    this(n) {
      if (!fn || !fn.cls) bad(n, "invalid use of 'this' in non-member function");
      return { c: '{o:[self],k:0}', t: T.ptr(fn.cls.ty), self: true, pure: true };
    },
    scope(n) {
      const ty = tree.types.get(n.cls);
      if (ty && ty.k === 'enum') {
        const c = ty.values && ty.values.get(n.name);
        if (c === undefined) bad(n, `'${n.name}' is not a member of '${n.cls}'`);
        return { c: numCode(c), t: ty, kv: c, pure: true };
      }
      if (ty && ty.k === 'cls') {
        const g = globals.get(n.name);
        if (g && g.kv !== undefined) return konst(g.kv, g.ty);
      }
      if (ty && ty.k === 'lib' && n.name in ty.lib.names) {
        needLib(n, ty.lib);
        return konst(ty.lib.names[n.name], T.int);
      }
      if (ty && ty.k === 'lib') return { t: T.void, c: '', libScope: ty, name: n.name };
      bad(n, `'${n.cls}' has not been declared`);
    },
    id(n) {
      const s = lookup(n.name);
      if (!s) {
        if (B.consts[n.name]) {
          const c = B.consts[n.name];
          if (c.header && !included.has(c.header))
            bad(n, `'${n.name}' was not declared in this scope`, `Add this line at the top: #include <${c.header}>`);
          return konst(c.ty === T.float ? Math.fround(c.v) : c.v, c.ty);
        }
        if (funcs.has(n.name) || B.fns[n.name]) return { c: n.name, t: { k: 'fn' }, name: n.name, pure: true };
        const l = Object.values(B.libs).find(x => x.global === n.name);
        if (l) {
          needLib(n, l);
          if (n.name === 'Serial') meta.usesSerial = true;
          return { c: `R.lib.${l.global}`, t: { k: 'lib', n: l.name, lib: l }, name: n.name, pure: true, cnd: 'true' };
        }
        undeclared(n, n.name);
      }
      note(s, false);
      if (s.kv !== undefined) return konst(s.kv, s.ty);
      if (!s.init && isNum(s.ty) && !inStore) {
        warn(
          n,
          `'${n.name}' is used before it has a value`,
          `Give it a start value, for example: ${T.name(s.ty)} ${n.name} = 0;`
        );
      }
      if (s.ref)
        return Object.assign(place(`${s.o}.${s.k}.o`, `${s.o}.${s.k}.k`, s.ty, true, { dyn: true }), { name: n.name });
      return place(s.o, s.k, s.ty, true, { name: n.name, sym: s });
    },
    idx(n) {
      const o = value(n.o),
        i = numeric(n.i, '[]');
      cost(0.2);
      if (asNum(i.t).f)
        bad(
          n.i,
          'invalid types for array subscript',
          'An array index must be a whole number. Use int for this variable.'
        );
      if (o.t.k === 'arr') {
        const len = o.t.len;
        if (i.kv !== undefined && (i.kv < 0 || i.kv >= len))
          warn(
            n.i,
            `the index ${i.kv} is outside the array '${o.name || ''}' (size ${len})`,
            `The last index is ${len - 1}. The first index is 0.`
          );
        const inRange = i.kv !== undefined && i.kv >= 0 && i.kv < len;
        return place(
          o.lit !== undefined ? o.c + '.o' : o.c,
          inRange ? String(i.kv) : `R.ix(${i.c},${len},${JSON.stringify(o.name || 'array')})`,
          o.t.of,
          o.pure && i.pure,
          { ix: true, name: o.name, ro: o.ro || o.t.c }
        );
      }
      if (o.t.k === 'ptr') {
        let c = o.c,
          pre = '';
        if (!o.pure) {
          const v = temp();
          pre = `(${v}=${o.c}).o`;
          c = v;
        }
        return place(
          pre || `${c}.o`,
          `R.px(${c},${i.c},${JSON.stringify(o.name || 'pointer')})`,
          o.t.to,
          o.pure && i.pure,
          { ix: true, name: o.name }
        );
      }
      if (o.t.k === 'str') return { c: `R.f.charAt(${o.c},${i.c})`, t: T.char, charAt: { o, i }, pure: false };
      bad(n, `invalid types '${kinds(o.t)}[int]' for array subscript`, `'${o.name || 'This value'}' is not an array.`);
    },
    mem(n) {
      let o = value(n.o),
        self = false;
      if (o.t.k === 'ptr') {
        if (!n.arrow) bad(n, `request for member '${n.name}' in a pointer`, 'Use -> with a pointer.');
        if (o.self) {
          o = { c: 'self', t: o.t.to, pure: true };
          self = true;
        } else o = deref(o, n);
      } else if (n.arrow)
        bad(n, `base operand of '->' has non-pointer type '${kinds(o.t)}'`, 'Use a . character here.');
      if (o.t.k === 'cls') {
        const f = o.t.def.fields.find(x => x.name === n.name);
        if (f) {
          if (f.priv && !(fn && fn.cls === o.t.def))
            bad(
              n,
              `'${kinds(f.ty)} ${o.t.n}::${f.name}' is private within this context`,
              `Only functions of '${o.t.n}' can use this field. Add a public function.`
            );
          if (f.ref)
            return place(`${o.c}.${f.name}.o`, `${o.c}.${f.name}.k`, f.ty, o.pure, { dyn: true, name: n.name });
          return place(o.c, f.name, f.ty, o.pure, { name: n.name, ro: o.t.c });
        }
        if (o.t.def.methods.some(m => m.name === n.name))
          return { c: '', t: { k: 'fn' }, method: { o, name: n.name }, name: n.name };
        bad(
          n,
          `'${o.t.n}' has no member named '${n.name}'`,
          didYouMean(
            n.name,
            [...o.t.def.fields, ...o.t.def.methods].map(x => x.name)
          )
        );
      }
      if (o.t.k === 'lib' && o.t.lib.fields[n.name])
        return place(o.c, n.name, o.t.lib.fields[n.name], o.pure, { name: n.name });
      if (o.t.k === 'lib' || o.t.k === 'str')
        return { c: '', t: { k: 'fn' }, method: { o, name: n.name }, name: n.name, self };
      bad(
        n,
        `request for member '${n.name}' in '${o.name || 'value'}', which is of non-class type '${kinds(o.t)}'`,
        `A variable of type ${kinds(o.t)} has no functions or fields.`
      );
    },
    un(n) {
      if (n.op === '&') {
        const e = expr(n.e);
        if (e.t.k === 'fn') return e;
        if (e.sym) e.sym.init = true;
        if (e.t.k === 'lib' && e.t.lib.global === e.name) return { c: e.c, t: T.ptr(e.t), pure: true }; // &Serial
        return addrOf(e, n);
      }
      if (n.op === '*') {
        const e = decay(value(n.e));
        if (e.t.k !== 'ptr') bad(n, `invalid type argument of unary '*' (have '${kinds(e.t)}')`);
        if (e.self) return { c: 'self', t: e.t.to, lv: { o: '[self]', k: '0' } };
        return deref(e, n);
      }
      if (n.op === '!') {
        const e = value(n.e);
        const c = cond(e, n.e);
        return e.kv !== undefined
          ? konst(e.kv ? 0 : 1, T.bool)
          : { c: `(${c}?0:1)`, t: T.bool, cnd: `!(${c})`, pure: e.pure };
      }
      const e = numeric(n.e, n.op),
        t = promote(e.t);
      if (n.op === '~' && t.f) bad(n, 'wrong type argument to bit-complement', '~ works with whole numbers only.');
      cost(t.f ? 1 : 0.2);
      if (e.kv !== undefined) return konst(wrapVal(n.op === '-' ? -e.kv : n.op === '~' ? ~e.kv : e.kv, t), t);
      if (n.op === '+') return { c: e.c, t, pure: e.pure };
      return { c: wrap(`${n.op}${e.c.startsWith('-') ? ' ' : ''}${e.c}`, t), t, pure: e.pure };
    },
    pre(n) {
      return step(n, false);
    },
    post(n) {
      return step(n, true);
    },
    bin(n) {
      const op = n.op;
      if (op === '&&' || op === '||') {
        const a = value(n.l),
          ac = cond(a, n.l),
          b = value(n.r),
          bc = cond(b, n.r);
        cost(0.2);
        if (a.kv !== undefined && b.kv !== undefined)
          return konst((op === '&&' ? a.kv && b.kv : a.kv || b.kv) ? 1 : 0, T.bool);
        const c = `(${ac}${op}${bc})`;
        return { c: `(${c}?1:0)`, t: T.bool, cnd: c, pure: a.pure && b.pure };
      }
      const a = value(n.l),
        b = value(n.r);
      const cmp = ['==', '!=', '<', '>', '<=', '>='].includes(op);
      // Text
      if (a.t.k === 'str' || b.t.k === 'str') {
        if (op === '+') {
          cost(15);
          return { c: `(${toText(a, n.l)}+${toText(b, n.r)})`, t: T.String };
        }
        if (cmp && (a.t.k === 'str' || isCstr(a.t)) && (b.t.k === 'str' || isCstr(b.t))) {
          cost(5);
          const c = `(${toText(a, n.l)}${op === '==' ? '===' : op === '!=' ? '!==' : op}${toText(b, n.r)})`;
          return { c: `(${c}?1:0)`, t: T.bool, cnd: c };
        }
        bad(
          n,
          `no match for 'operator${op}' (operand types are '${kinds(a.t)}' and '${kinds(b.t)}')`,
          cmp ? 'Use .toInt() to change the text to a number first.' : 'Text works with + only.'
        );
      }
      // Pointers
      const pa = decay(a),
        pb = decay(b);
      if (pa.t.k === 'ptr' || pb.t.k === 'ptr') {
        if (cmp) {
          if (isCstr(pa.t) && isCstr(pb.t) && (op === '==' || op === '!='))
            warn(
              n,
              'comparison with string literal gives an unknown result',
              'This compares two addresses. Use strcmp(a, b) == 0, or use String.'
            );
          const nul = e => e.t.k === 'null' || (isNum(e.t) && e.kv === 0);
          if ((pa.t.k !== 'ptr' && !nul(a)) || (pb.t.k !== 'ptr' && !nul(b)))
            bad(
              n,
              `ISO C++ forbids comparison between pointer and integer`,
              isCstr(pa.t) || isCstr(pb.t) ? 'Use single quotes for one character.' : ''
            );
          const pc = e => (e.t.k === 'ptr' ? e.c : 'null');
          const c = `(R.pc(${pc(pa)},${pc(pb)})${op}0)`;
          return { c: `(${c}?1:0)`, t: T.bool, cnd: c };
        }
        cost(0.2);
        if (op === '+' && isNum(pb.t)) return { c: `R.pa(${pa.c},${b.c})`, t: pa.t, pure: pa.pure && b.pure };
        if (op === '+' && isNum(pa.t)) return { c: `R.pa(${pb.c},${a.c})`, t: pb.t, pure: a.pure && pb.pure };
        if (op === '-' && isNum(pb.t)) return { c: `R.pa(${pa.c},-${b.c})`, t: pa.t, pure: pa.pure && b.pure };
        if (op === '-' && pb.t.k === 'ptr') return { c: `R.pd(${pa.c},${pb.c})`, t: T.int };
        bad(
          n,
          `invalid operands of types '${kinds(a.t)}' and '${kinds(b.t)}' to binary 'operator${op}'`,
          a.lit !== undefined || b.lit !== undefined ? 'Write String("text") + value to join text and a number.' : ''
        );
      }
      if (cmp && a.t.k === 'enum' && b.t.k === 'enum' && a.t.n === b.t.n)
        return arith(n, op, { ...a, t: T.int }, { ...b, t: T.int });
      for (const [e, m] of [
        [a, n.l],
        [b, n.r]
      ])
        if (!isNum(e.t))
          bad(
            m,
            `no match for 'operator${op}' (operand types are '${kinds(a.t)}' and '${kinds(b.t)}')`,
            e.t.k === 'enum'
              ? `'${e.t.n}' is an enum class. Compare it with ${e.t.n}::NAME.`
              : e.t.n === 'DateTime'
                ? 'Use .unixtime() to calculate with a time or to compare it.'
                : ''
          );
      return arith(n, op, a, b);
    },
    cond(n) {
      const c = value(n.c),
        a = value(n.a),
        b = value(n.b);
      let t;
      if (isNum(a.t) && isNum(b.t)) t = T.same(asNum(a.t), asNum(b.t)) ? a.t : common(a.t, b.t);
      else if (a.t.k === 'str' || b.t.k === 'str') t = T.String;
      else if (a.t.k === 'null') t = decay(b).t;
      else t = decay(a).t;
      const ac = convert(a, t, n.a),
        bc = convert(b, t, n.b);
      if (c.kv !== undefined && ac.kv !== undefined && bc.kv !== undefined) return c.kv ? ac : bc;
      return { c: `(${cond(c, n.c)}?${ac.c}:${bc.c})`, t, pure: c.pure && a.pure && b.pure };
    },
    as(n) {
      let l;
      if (n.op === '=') {
        inStore = true;
        try {
          l = expr(n.l);
        } finally {
          inStore = false;
        }
      } else l = expr(n.l);
      if (l.t.k === 'fn') bad(n.l, `'${l.name}' is a function`, 'You cannot give a value to a function.');
      if (l.charAt && l.charAt.o.lv) {
        // text[i] = 'x'
        const v = convert(expr(n.r), T.char, n.r),
          s = l.charAt.o;
        if (n.op !== '=') bad(n, 'use = to change one character of a String');
        return { c: update(s, old => `R.f.setCharAt(${old},${l.charAt.i.c},${v.c})`), t: T.void };
      }
      if (l.kv !== undefined && !l.lv) {
        const s = n.l.t === 'id' && lookup(n.l.name);
        if (s)
          bad(
            n,
            `assignment of read-only variable '${n.l.name}'`,
            'The word const blocks all changes. Remove const, or use a different variable.'
          );
        if (n.l.t === 'id')
          bad(n, `'${n.l.name}' is a fixed value of the Arduino language`, 'Use a different name for your variable.');
      }
      needPlace(l, n);
      if (l.t.k === 'arr') bad(n, `invalid array assignment`, 'Copy the values one by one in a for loop.');
      if (l.sym) {
        l.sym.init = true;
        note(l.sym, true);
      }
      if (n.op === '=') {
        const r = n.r.t === 'init' ? initValue(n.r, l.t, n.r) : convert(expr(n.r), l.t, n.r, 'in assignment');
        cost(T.size(l.t) > 2 ? 0.4 : 0.2);
        return { c: `(${l.lv.pure || !l.dyn ? l.c : l.c}=${r.c})`, t: l.t, asg: true };
      }
      const op = n.op.slice(0, -1);
      if (l.t.k === 'str') {
        if (op !== '+') bad(n, `no match for 'operator${n.op}' with a String`);
        const r = value(n.r);
        cost(10);
        return { c: update(l, old => `${old}+${toText(r, n.r)}`), t: T.String };
      }
      if (l.t.k === 'ptr') {
        const r = numeric(n.r, n.op);
        return { c: update(l, old => `R.pa(${old},${op === '-' ? '-' : ''}${r.c})`), t: l.t };
      }
      if (!isNum(l.t)) bad(n, `no match for 'operator${n.op}' (operand type is '${kinds(l.t)}')`);
      const r = numeric(n.r, n.op);
      return { c: update(l, old => numTo(arith(n, op, { c: old, t: l.t }, r), asNum(l.t)).c), t: l.t };
    },
    cast(n) {
      return castTo(value(n.e), n.ty, n);
    },
    make(n) {
      // int(x), String(x), Point(1, 2)
      const ty = n.ty;
      if (ty.k === 'str') {
        if (!n.args.length) return { c: '""', t: ty };
        const e = value(n.args[0]);
        cost(20);
        if (n.args.length === 2) {
          const d = numeric(n.args[1], 'String()');
          if (!isNum(e.t))
            bad(n, "no matching function for call to 'String(...)'", 'The second value works with numbers only.');
          return { c: asNum(e.t).f ? `R.fl(${e.c},${d.c})` : `R.base(${e.c},${d.c})`, t: ty };
        }
        return { c: toText(e, n), t: ty };
      }
      if (ty.k === 'cls') return makeObject(ty, n.args, n);
      if (ty.k === 'lib') return makeLib(ty, n.args, n);
      if (n.args.length !== 1) {
        if (!n.args.length) return konst(0, ty);
        bad(n, `'${kinds(ty)}( )' needs one value`);
      }
      return castTo(value(n.args[0]), ty, n);
    },
    sizeof(n) {
      if (n.ty) return konst(T.size(n.ty), T.uint);
      const save = costs,
        e = expr(n.e);
      costs = save;
      if (e.t.k === 'ptr' && e.sym && e.sym.wasArr)
        warn(
          n,
          `'sizeof' on array function parameter '${e.name}' returns the size of a pointer (2)`,
          'Give the array size to the function as one more parameter.'
        );
      return konst(T.size(e.t), T.uint);
    },
    init(n) {
      bad(n, 'a { } list is not possible here');
    },
    call(n) {
      return call(n);
    }
  };
  let inStore = false;

  function castTo(e, ty, at) {
    if (isNum(ty) && isNum(e.t)) return numTo(e, asNum(ty));
    if (isNum(ty) && e.t.k === 'enum') return numTo({ ...e, t: T.int }, asNum(ty));
    if (ty.k === 'enum' && (isNum(e.t) || e.t.k === 'enum')) return { c: e.c, t: ty, kv: e.kv, pure: e.pure };
    if (ty.k === 'ptr' && (e.t.k === 'ptr' || e.t.k === 'arr')) return { ...decay(e), t: ty };
    if (ty.k === 'void') return { c: e.c, t: T.void };
    return convert(e, ty, at);
  }
  function cond(e, at) {
    if (e.t.k === 'void') bad(at, 'void value not ignored as it ought to be', 'This function does not give a value.');
    if (e.t.k === 'cls' || e.t.k === 'str')
      bad(
        at,
        `could not convert '${kinds(e.t)}' to 'bool'`,
        e.t.k === 'str' ? 'Compare the text, for example: if (text == "on")' : ''
      );
    if (e.t.k === 'enum' && e.t.scoped) bad(at, `could not convert '${kinds(e.t)}' to 'bool'`);
    return cnd(e);
  }
  function step(n, post) {
    const e = expr(n.e);
    needPlace(e, n);
    if (e.sym) note(e.sym, true);
    cost(0.2);
    const d = n.op === '++' ? 1 : -1;
    if (e.t.k === 'ptr') return { c: update(e, old => `R.pa(${old},${d})`, post && !n.drop), t: e.t };
    if (!isNum(e.t)) bad(n, `no '${n.op}' for type '${kinds(e.t)}'`);
    const t = asNum(e.t);
    return { c: update(e, old => wrap(`${old}${d > 0 ? '+' : '-'}1`, t), post && !n.drop), t: T.plain(e.t) };
  }
  const EXACT = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b };
  function arith(n, op, a, b) {
    const shift = op === '<<' || op === '>>',
      cmp = ['==', '!=', '<', '>', '<=', '>='].includes(op),
      bits = ['&', '|', '^', '%'].includes(op) || shift;
    const t = shift ? promote(a.t) : common(a.t, b.t);
    if (bits && (asNum(a.t).f || asNum(b.t).f))
      bad(
        n,
        `invalid operands of types '${kinds(a.t)}' and '${kinds(b.t)}' to binary 'operator${op}'`,
        op === '%'
          ? '% works with whole numbers only. Use fmod() for float.'
          : 'This operator works with whole numbers only.'
      );
    const x = numTo(a, t),
      y = shift ? numTo(b, T.int) : numTo(b, t);
    if (t.f) cost(op === '/' ? 29 : op === '*' ? 9 : cmp ? 3 : 7);
    else if (op === '/' || op === '%') cost(t.w === 32 ? 38 : 13);
    else if (op === '*') cost(t.w === 32 ? 1.9 : 0.4);
    else cost(t.w === 32 ? 0.4 : 0.2);
    const pure = x.pure && y.pure,
      both = x.kv !== undefined && y.kv !== undefined;
    if (cmp) {
      if (
        (op === '==' || op === '!=') &&
        t.f &&
        !both &&
        (x.kv !== undefined ? x.kv % 1 : y.kv !== undefined ? y.kv % 1 : 0)
      )
        warn(
          n,
          'comparing floating point with == or != is unsafe',
          'A float is not exact. Use < or > with a small limit.'
        );
      const c = `(${x.c}${op === '==' ? '===' : op === '!=' ? '!==' : op}${y.c})`;
      if (both) return konst(Function('return ' + c)() ? 1 : 0, T.bool);
      return { c: `(${c}?1:0)`, t: T.bool, cnd: c, pure };
    }
    if (both && !t.f && EXACT[op]) {
      const exact = EXACT[op](x.kv, y.kv),
        w = wrapVal(exact % 4294967296, t);
      if (exact !== w && t.s) {
        const l = n.l && n.l.t === 'num' ? n.l.v : x.kv,
          r = n.r && n.r.t === 'num' ? n.r.v : y.kv;
        warn(
          n,
          `integer overflow in expression: ${l} ${op} ${r} gives ${w}, not ${exact}`,
          t.w === 16 ? `An int holds -32768 to 32767. Write ${l}L ${op} ${r}.` : 'The result does not fit in a long.'
        );
      }
    }
    let c;
    switch (op) {
      case '+':
      case '-':
        c = wrap(`(${x.c}${op}${y.c})`, t);
        break;
      case '*':
        c = t.f
          ? wrap(`${x.c}*${y.c}`, t)
          : t.w === 32
            ? t.s
              ? `Math.imul(${x.c},${y.c})`
              : `(Math.imul(${x.c},${y.c})>>>0)`
            : wrap(`Math.imul(${x.c},${y.c})`, t);
        break;
      case '/':
      case '%':
        if (t.f) c = wrap(`${x.c}/${y.c}`, t);
        else if (y.kv === 0) {
          warn(n, 'division by zero', 'A number cannot be divided by 0.');
          return konst(op === '%' ? x.kv || 0 : wrapVal(-1, t), t);
        } else if (y.kv !== undefined) c = op === '/' ? wrap(`(${x.c}/${y.c})`, t) : `(${x.c}%${y.c})`;
        else c = op === '/' ? wrap(`R.div(${x.c},${y.c})`, t) : `R.mod(${x.c},${y.c})`;
        if (op === '%' && t.s && !t.f) c = `(${c}|0)`;
        break;
      case '&':
      case '|':
      case '^':
        c = t.w === 32 && !t.s ? `((${x.c}${op}${y.c})>>>0)` : `(${x.c}${op}${y.c})`;
        break;
      case '<<':
        if (both && !t.f && t.w === 16 && x.kv * 2 ** y.kv > (t.s ? 32767 : 65535))
          warn(n, `the result of ${x.kv} << ${y.kv} does not fit in an int`, `Write ${x.kv}UL << ${y.kv}.`);
        c = wrap(`(${x.c}<<${y.c})`, t);
        break;
      case '>>':
        c = t.s ? `(${x.c}>>${y.c})` : `(${x.c}>>>${y.c})`;
        break;
    }
    if (both) {
      const v = Function('return ' + c)();
      return konst(v, t);
    }
    return { c, t, pure };
  }

  // --- Calls ---
  function argList(f, args, at) {
    // f is a function of the sketch
    return f.params.map((q, i) => {
      if (i >= args.length) return q.dflt;
      if (q.ref) {
        const e = expr(args[i]);
        if (e.sym) e.sym.init = true;
        if (e.lv && T.same(T.plain(e.t), T.plain(q.ty))) {
          if (!q.ty.c && (e.t.c || e.ro))
            bad(args[i], `the parameter '${q.name}' can change its value, but '${e.name}' is const`);
          if (e.sym) note(e.sym, true);
          return addrOf(e, args[i]).c;
        }
        if (!q.ty.c)
          bad(
            args[i],
            `invalid initialization of non-const reference of type '${kinds(q.ty)}&'`,
            `The parameter '${q.name}' needs a variable of type ${kinds(q.ty)}.`
          );
        return `{o:[${convert(e, q.ty, args[i]).c}],k:0}`;
      }
      return convert(expr(args[i]), q.ty, args[i], `for argument '${i + 1}'`).c;
    });
  }
  function checkCount(at, name, args, min, max, show) {
    if (args.length < min) bad(at, `too few arguments to function '${name}'`, `Write it like this: ${show}`);
    if (args.length > max) bad(at, `too many arguments to function '${name}'`, `Write it like this: ${show}`);
  }
  function builtinArgs(f, args) {
    return f.params.map((q, i) => {
      if (i >= args.length) return String(q.def);
      const e = expr(args[i]);
      if (e.t.k === 'fn') bad(args[i], `'${e.name}' is a function`, `Add () to call it: ${e.name}()`);
      if (q.ty === T.String && isNum(e.t))
        bad(
          args[i],
          `no matching function for call to '${f.name}(${kinds(e.t)})'`,
          'Use double quotes for text, or write String(value).'
        );
      if (q.ty === T.String || (q.ty.k === 'any' && (e.t.k === 'str' || isCstr(e.t)))) return toText(e, args[i]);
      return convert(e, q.ty, args[i], `for argument '${i + 1}' to '${f.name}'`).c;
    });
  }
  const showSig = f => f.sig.replace(/^.*?\b(\w+\()/, '$1');
  function record(name, n, args) {
    if (mute) return;
    const save = costs;
    mute++;
    const vals = args.map(a => {
      try {
        const e = expr(a);
        return e.kv !== undefined ? e.kv : e.name || null;
      } catch (x) {
        return null;
      }
    });
    costs = save;
    mute--;
    (meta.calls[name] || (meta.calls[name] = [])).push({ line: n.line, args: vals, fn: fn && fn.name });
  }

  function call(n) {
    const target = n.fn;
    if (target.t === 'id') {
      const name = target.name,
        s = lookup(name);
      if (s) bad(target, `'${name}' cannot be used as a function`, `'${name}' is a variable of type ${kinds(s.ty)}.`);
      if (fn && fn.cls && fn.cls.methods.some(m => m.name === name))
        return methodCall(n, { c: 'self', t: fn.cls.ty, pure: true }, name);
      if (funcs.has(name)) {
        const list = funcs.get(name);
        const f = list.find(q => n.args.length <= q.params.length && n.args.length >= q.minArgs);
        if (!f) {
          const q = list[0];
          checkCount(
            n,
            name,
            n.args,
            q.minArgs,
            q.params.length,
            `${name}(${q.params.map(a => T.name(a.ty) + ' ' + (a.name || '')).join(', ')})`
          );
        }
        cost(1 + 0.1 * n.args.length);
        record(name, n, n.args);
        fn && fn.calls.add(f.js);
        return { c: `(yield* ${f.js}(${argList(f, n.args, n).join(',')}))`, t: f.ret };
      }
      if (name === 'F' || name === 'PSTR') {
        if (n.args.length !== 1 || n.args[0].t !== 'str')
          bad(n, 'F() needs a text in quotes', 'Write it like this: F("text")');
        const v = n.args[0].v;
        if (!litIx.has(v)) {
          litIx.set(v, lits.length);
          lits.push(v);
        }
        return { c: `C[${litIx.get(v)}]`, t: T.arr(T.konst(T.char), v.length + 1), lit: v, pure: true };
      }
      const b = B.fns[name];
      if (!b) undeclared(target, name, true);
      record(name, n, n.args);
      return builtin(n, b);
    }
    if (target.t === 'mem') {
      const m = X.mem(target);
      if (!m.method)
        bad(n, `'${target.name}' cannot be used as a function`, 'This is a field, not a function. Remove the ().');
      return methodCall(n, m.method.o, m.method.name);
    }
    if (target.t === 'scope') {
      const s = X.scope(target);
      if (s.libScope && s.libScope.lib.statics.includes(s.name))
        return methodCall(n, { c: `R.lib.${s.libScope.n}`, t: s.libScope, pure: true }, s.name);
      bad(n, `'${target.cls}::${target.name}' cannot be used as a function`);
    }
    bad(n, 'this expression cannot be used as a function', 'Look for a missing operator, for example * before (.');
  }

  function methodCall(n, o, name) {
    if (o.t.k === 'cls') {
      const def = o.t.def,
        list = def.methods.filter(m => m.name === name);
      const f = list.find(q => n.args.length <= q.params.length && n.args.length >= q.minArgs);
      if (!f)
        checkCount(
          n,
          `${def.name}::${name}`,
          n.args,
          list[0].minArgs,
          list[0].params.length,
          `${name}(${list[0].params.map(a => T.name(a.ty) + ' ' + (a.name || '')).join(', ')})`
        );
      if (f.priv && !(fn && fn.cls === def))
        bad(
          n,
          `'${def.name}::${name}()' is private within this context`,
          'Put this function below public: in the class.'
        );
      cost(1.2 + 0.1 * n.args.length);
      record(name, n, n.args);
      return { c: `(yield* ${f.js}(${[o.c, ...argList(f, n.args, n)].join(',')}))`, t: f.ret };
    }
    if (o.t.k === 'str') {
      const f = B.str[name];
      if (!f) bad(n.fn, `'String' has no member named '${name}'`, didYouMean(name, Object.keys(B.str)));
      checkCount(
        n,
        'String::' + name,
        n.args,
        f.params.filter(q => q.def === undefined).length,
        f.params.length,
        showSig(f)
      );
      cost(f.cost);
      const a = name === 'concat' ? [toText(value(n.args[0]), n.args[0])] : builtinArgs(f, n.args);
      if (f.mut) {
        if (!o.lv) bad(n, `'${name}' changes the text, so it needs a variable`);
        return { c: update(o, old => `R.f.${name}(${[old, ...a].join(',')})`), t: f.ret.k === 'num' ? T.void : f.ret };
      }
      if (name === 'c_str') return { c: `R.ptr(${o.c})`, t: f.ret };
      return { c: `R.f.s_${name}(${[o.c, ...a].join(',')})`, t: f.ret };
    }
    const lib = o.t.lib;
    if (lib.print && (name === 'print' || name === 'println' || name === 'write')) return printCall(n, o, name);
    const f = lib.m[name];
    if (!f) {
      const all = [...Object.keys(lib.m), ...(lib.print ? ['print', 'println', 'write'] : [])];
      bad(
        n.fn,
        `'${lib.global ? 'class ' + lib.name : lib.name}' has no member named '${name}'`,
        didYouMean(name, all) || `Available functions: ${all.slice(0, 8).join(', ')}.`
      );
    }
    checkCount(
      n,
      `${lib.global || lib.name}.${name}`,
      n.args,
      f.params.filter(q => q.def === undefined).length,
      f.params.length,
      showSig(f)
    );
    cost(f.cost);
    record((lib.global || lib.name) + '.' + name, n, n.args);
    const a = builtinArgs(f, n.args);
    if (lib.global === 'Serial' && name === 'begin') {
      const v = +a[0];
      if (v) meta.serialBaud = v;
    }
    const c = `${o.c}.${name}(${a.join(',')})`;
    return { c: f.y ? `(yield* ${c})` : c, t: f.ret };
  }

  function printCall(n, o, name) {
    const args = n.args;
    record((o.t.lib.global || o.t.n) + '.' + name, n, args);
    let c = '""';
    if (args.length > 2)
      bad(
        n,
        `no matching function for call to '${name}' with ${args.length} values`,
        'print() sends one value. Use one print() for each value.'
      );
    if (!args.length && name !== 'println')
      bad(n, `no matching function for call to '${name}()'`, `Put a value between ( and ).`);
    if (args.length) {
      const e = value(args[0]);
      if (name === 'write' && isNum(e.t)) c = `String.fromCharCode(${numTo(e, T.byte).c})`;
      else if (args.length === 2 && name !== 'write') {
        const f = numeric(args[1], name);
        if (!isNum(e.t))
          bad(
            args[1],
            `no matching function for call to '${name}(${kinds(e.t)}, int)'`,
            'The second value works with numbers only. Use two print() lines.'
          );
        c = asNum(e.t).f ? `R.fl(${e.c},${f.c})` : `R.base(${e.c},${f.c})`;
      } else if (
        e.t.k === 'cls' ||
        e.t.k === 'lib' ||
        (e.t.k === 'arr' && !isCstr(e.t)) ||
        (e.t.k === 'ptr' && !isCstr(e.t))
      )
        bad(
          args[0],
          `no matching function for call to '${name}(${kinds(e.t)})'`,
          e.t.k === 'arr' ? 'print() cannot send a full array. Use a for loop.' : 'Print one field at a time.'
        );
      else if (e.t.k === 'enum' && e.t.scoped)
        bad(args[0], `no matching function for call to '${name}(${kinds(e.t)})'`, 'Write (int) before the value.');
      else {
        c = toText(e, args[0]);
        if (isNum(e.t) && asNum(e.t).f) cost(200);
      }
    }
    if (name === 'println') c = c === '""' ? '"\\r\\n"' : `${c}+"\\r\\n"`;
    cost(5);
    return { c: `(yield* ${o.c}.w$(${c}))`, t: T.uint };
  }

  function builtin(n, f) {
    const args = n.args,
      name = f.name;
    if (f.special && SPECIAL[name]) {
      cost(f.cost);
      return SPECIAL[name](n, args, f);
    }
    checkCount(n, name, args, f.params.filter(q => q.def === undefined).length, f.params.length, showSig(f));
    cost(f.cost);
    if (fn && (name === 'delay' || name === 'delayMicroseconds')) fn.delays.push(n);
    const c = `R.f.${name}(${builtinArgs(f, args).join(',')})`;
    return { c: f.y ? `(yield* ${c})` : c, t: f.ret };
  }
  function fixed(n, args, f, k) {
    checkCount(n, f.name, args, k, k, showSig(f));
  }
  const once = e => {
    if (e.pure) return [e.c, ''];
    const v = temp();
    return [v, `${v}=${e.c},`];
  };
  const SPECIAL = {
    min: (n, a, f) => pick(n, a, f, '<'),
    max: (n, a, f) => pick(n, a, f, '>'),
    constrain(n, a, f) {
      fixed(n, a, f, 3);
      const [x, lo, hi] = a.map(q => numeric(q, 'constrain'));
      const t = common(common(x.t, lo.t), hi.t);
      const [xc, p] = once(numTo(x, t));
      const l = numTo(lo, t).c,
        h = numTo(hi, t).c;
      return { c: `(${p}${xc}<${l}?${l}:${xc}>${h}?${h}:${xc})`, t };
    },
    abs(n, a, f) {
      fixed(n, a, f, 1);
      const e = numeric(a[0], 'abs'),
        t = promote(e.t);
      if (e.kv !== undefined) return konst(wrapVal(Math.abs(e.kv), t), t);
      return { c: wrap(`Math.abs(${e.c})`, t), t, pure: e.pure };
    },
    sq(n, a, f) {
      fixed(n, a, f, 1);
      const e = numeric(a[0], 'sq'),
        [c, p] = once(e);
      const r = arith(n, '*', { c, t: e.t }, { c, t: e.t });
      return { c: `(${p}${r.c})`, t: r.t };
    },
    round(n, a, f) {
      fixed(n, a, f, 1);
      const e = numeric(a[0], 'round');
      return { c: `R.f.round(${e.c})`, t: T.long, pure: e.pure };
    },
    random(n, a, f) {
      if (a.length < 1 || a.length > 2) checkCount(n, 'random', a, 1, 2, 'random(max) or random(min, max)');
      const v = a.map(q => numTo(numeric(q, 'random'), T.long).c);
      return { c: `R.f.random(${v.length === 1 ? '0,' + v[0] : v.join(',')})`, t: T.long };
    },
    makeKeymap(n, a, f) {
      fixed(n, a, f, 1);
      needLib(n, B.libs.Keypad);
      return castTo(expr(a[0]), f.ret, a[0]);
    },
    attachInterrupt(n, a, f) {
      fixed(n, a, f, 3);
      const pin = numeric(a[0], 'attachInterrupt'),
        h = expr(a[1]),
        mode = numeric(a[2], 'attachInterrupt');
      if (h.t.k !== 'fn' || !funcs.has(h.name))
        bad(
          a[1],
          'invalid interrupt function',
          a[1].t === 'call'
            ? 'Give the name only. Remove the () after the function name.'
            : 'Give the name of a function with no parameters.'
        );
      const q = funcs.get(h.name)[0];
      if (q.params.length) bad(a[1], `the interrupt function '${h.name}' must have no parameters`);
      if (!meta.isrs.includes(h.name)) meta.isrs.push(h.name);
      if (a[0].t !== 'call' && pin.kv > 1)
        warn(
          a[0],
          `interrupt number ${pin.kv} does not exist on the Uno`,
          `Write digitalPinToInterrupt(${pin.kv}) for pin ${pin.kv}.`
        );
      return { c: `R.f.attachInterrupt(${pin.c},${q.js},${mode.c})`, t: T.void };
    },
    bitWrite: (n, a, f) => bitOp(n, a, f, 3),
    bitSet: (n, a, f) => bitOp(n, a, f, 2),
    bitClear: (n, a, f) => bitOp(n, a, f, 2),
    bitToggle: (n, a, f) => bitOp(n, a, f, 2),
    sprintf: (n, a, f) => format(n, a, f, 1),
    snprintf: (n, a, f) => format(n, a, f, 2)
  };
  function pick(n, a, f, op) {
    fixed(n, a, f, 2);
    const x = numeric(a[0], f.name),
      y = numeric(a[1], f.name),
      t = common(x.t, y.t);
    const p = numTo(x, t),
      q = numTo(y, t);
    if (p.kv !== undefined && q.kv !== undefined)
      return konst(op === '<' ? Math.min(p.kv, q.kv) : Math.max(p.kv, q.kv), t);
    const [pc, pp] = once(p),
      [qc, qp] = once(q);
    return { c: `(${pp}${qp}${pc}${op}${qc}?${pc}:${qc})`, t };
  }
  function bitOp(n, a, f, k) {
    fixed(n, a, f, k);
    const l = expr(a[0]);
    needPlace(l, a[0]);
    if (!isNum(l.t)) bad(a[0], `${f.name}() needs a whole number variable`);
    if (l.sym) note(l.sym, true);
    const b = numeric(a[1], f.name).c,
      t = asNum(l.t),
      v = k === 3 ? cnd(numeric(a[2], f.name)) : '';
    const set = o => `(${o}|1<<${b})`,
      clr = o => `(${o}&~(1<<${b}))`;
    return {
      c: update(l, o =>
        wrap(
          f.name === 'bitSet'
            ? set(o)
            : f.name === 'bitClear'
              ? clr(o)
              : f.name === 'bitToggle'
                ? `(${o}^1<<${b})`
                : `(${v}?${set(o)}:${clr(o)})`,
          t
        )
      ),
      t: T.void
    };
  }
  function format(n, a, f, at) {
    if (a.length < at + 1) checkCount(n, f.name, a, at + 1, 99, showSig(f));
    const buf = convert(expr(a[0]), T.ptr(T.char), a[0]),
      size = at === 2 ? numeric(a[1], f.name).c : '65535';
    const fm = expr(a[at]),
      rest = a.slice(at + 1).map(q => value(q));
    if (fm.lit !== undefined) {
      const spec = [...fm.lit.matchAll(/%[-+ 0#]*[\d*]*(?:\.\d+)?(l?)([a-zA-Z%])/g)].filter(m => m[2] !== '%');
      if (spec.length > rest.length) warn(n, `the format needs ${spec.length} values, but there are ${rest.length}`);
      spec.forEach((m, i) => {
        if ('feg'.includes(m[2]))
          warn(a[at], `%${m[2]} prints ? on a real Uno`, 'Use dtostrf() or Serial.print(value, digits) for a float.');
        else if (rest[i] && isNum(rest[i].t) && 'dux'.includes(m[2]) && asNum(rest[i].t).w === 32 && !m[1])
          warn(
            a[at + 1 + i],
            `the format %${m[2]} needs an int, but this value is ${kinds(rest[i].t)}`,
            `Use %l${m[2]} for a long.`
          );
        else if (rest[i] && rest[i].t.k === 'str')
          bad(a[at + 1 + i], `cannot give a 'String' to ${f.name}`, 'Use .c_str() after the String.');
      });
    }
    return {
      c: `R.f.sprintf(${buf.c},${size},${fm.lit !== undefined ? JSON.stringify(fm.lit) : `R.cs(${decay(fm).c})`},[${rest.map(e => (isCstr(e.t) ? toText(e, n) : e.c)).join(',')}])`,
      t: T.int
    };
  }

  // --- Statements ---
  let noStop = false; // The first part of a for loop is on the same line as its test, so the debugger stops one time only.
  function chk(line) {
    const c = Math.round((costs + 0.25) * 100) / 100;
    costs = 0;
    stmtLines.add(line);
    fn.lines.add(line);
    return `F.$l=${line};if((R.us+=${c})>=R.lim)yield ${noStop ? 0 : line};`;
  }
  // Compiles one part. An error stops this statement only, so that we can report more than one error.
  function guard(f, dflt) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Err)) throw e;
      report('error', e, e.message, e.hint);
      costs = 0;
      inStore = false;
      return dflt;
    }
  }
  function declare(v, ty, extra) {
    const scope = fn.scopes[fn.scopes.length - 1];
    if (scope.has(v.name))
      bad(
        v,
        `redeclaration of '${kinds(ty)} ${v.name}'`,
        'This name exists already. Use a different name, or remove the type to change the value.'
      );
    let k = v.name,
      i = 2;
    while (fn.keys.has(k) || k === 'o' || k === 'k') k = v.name + '$' + i++;
    fn.keys.set(k, ty);
    const s = Object.assign({ name: v.name, ty, o: 'F', k, ref: !!v.ref, init: true }, extra);
    scope.set(v.name, s);
    fn.meta.locals.push({
      key: k,
      name: v.name,
      type: T.name(ty) + (v.ref ? '&' : ''),
      ty,
      ref: !!v.ref,
      line: v.line,
      endLine: 1e9,
      scope
    });
    return s;
  }
  const S = {
    empty() {
      return '';
    },
    block(n) {
      const scope = new Map();
      fn.scopes.push(scope);
      const out = n.body.map(stmt).join('\n');
      fn.scopes.pop();
      for (const l of fn.meta.locals) if (l.scope === scope) l.endLine = n.endLine;
      return `{${out}}`;
    },
    expr(n) {
      const e = n.e;
      if (e.t === 'post' || e.t === 'pre') e.drop = true;
      const r = expr(e);
      if (r.t.k === 'fn' && !r.method) warn(n, `statement has no effect`, `Add () to call the function: ${r.name}();`);
      else if (r.t.k === 'fn') warn(n, 'statement has no effect', `Add () to call the function: ${r.name}();`);
      else if (['id', 'num', 'str', 'idx', 'mem'].includes(e.t) || e.t === 'bin')
        warn(
          n,
          'statement has no effect',
          e.t === 'bin' && e.op === '==' ? 'Use one = to give a value to a variable.' : 'This line does nothing.'
        );
      return `${chk(n.line)}${r.c};`;
    },
    decl(n) {
      let out = '';
      for (const v of n.vars) out += guard(() => localVar(v), '') + '\n';
      return out;
    },
    enum() {
      return '';
    },
    class() {
      return '';
    },
    if(n) {
      const c = guard(() => testCond(n.c), '0');
      const k = chk(n.line);
      const a = scoped(n.a),
        b = n.b ? scoped(n.b) : null;
      return `${k}if(${c}){${a}}${b !== null ? `else{${b}}` : ''}`;
    },
    while(n) {
      use('while', n);
      const c = guard(() => testCond(n.c), '0'),
        k = chk(n.line);
      return `for(;;){${k}if(!(${c}))break;${loopBody(n.body)}}`;
    },
    do(n) {
      use('do', n);
      use('while', n);
      const b = loopBody(n.body);
      const c = guard(() => testCond(n.c), '0'),
        k = chk(n.c.line);
      const v = temp();
      return `${v}=0;for(;;){if(${v}){${k}if(!(${c}))break;}${v}=1;${b}}`;
    },
    for(n) {
      use('for', n);
      fn.scopes.push(new Map());
      noStop = true;
      const init = n.init
        ? guard(() => (n.init.t === 'decl' ? S.decl(n.init) : ((n.init.e.drop = true), S.expr(n.init))), '')
        : '';
      noStop = false;
      const c = n.c ? guard(() => testCond(n.c), '0') : 'true';
      const cc = costs;
      costs = 0;
      const inc = n.inc
        ? guard(() => {
            if (n.inc.t === 'post' || n.inc.t === 'pre') n.inc.drop = true;
            return expr(n.inc).c;
          }, '')
        : '';
      costs += cc;
      const k = chk(n.line),
        body = loopBody(n.body);
      fn.scopes.pop();
      return `${init}for(;;${inc}){${k}if(!(${c}))break;${body}}`;
    },
    rfor(n) {
      use('for', n);
      return guard(() => {
        const a = value(n.e);
        if (a.t.k !== 'arr') bad(n, `cannot loop over '${kinds(a.t)}'`, 'This for loop needs an array.');
        fn.scopes.push(new Map());
        const i = temp(),
          arr = temp(),
          ty = n.v.ty.k === 'auto' ? T.plain(a.t.of) : n.v.ty;
        const s = declare({ ...n.v }, ty);
        const set = n.v.ref
          ? `F.${s.k}={o:${arr},k:${i}};`
          : `F.${s.k}=${convert({ c: `${arr}[${i}]`, t: a.t.of, lv: { o: arr, k: i, pure: true } }, ty, n).c};`;
        const k = chk(n.line),
          body = loopBody(n.body);
        fn.scopes.pop();
        return `${arr}=${a.c};for(${i}=0;;${i}++){${k}if(${i}>=${a.t.len})break;${set}${body}}`;
      }, '');
    },
    switch(n) {
      use('switch', n);
      const e = guard(() => {
        const v = value(n.e);
        if (!isNum(v.t) && v.t.k !== 'enum')
          bad(
            n.e,
            'switch quantity not an integer',
            v.t.k === 'str' ? 'switch works with whole numbers only. Use if and else if for text.' : ''
          );
        if (asNum(v.t).f) bad(n.e, 'switch quantity not an integer', 'switch works with whole numbers only.');
        return v;
      }, null);
      const k = chk(n.line);
      const used = new Map();
      fn.scopes.push(new Map());
      fn.breakable++;
      const cs = n.cases.map(c => {
        const label = c.v
          ? guard(() => {
              const v = expr(c.v);
              if (v.kv === undefined)
                bad(c, 'the case value is not a constant', 'Use a number, a character, a const int or an enum name.');
              if (e && e.t.k === 'enum' && e.t.scoped && v.t !== e.t && !(v.t.k === 'enum' && v.t.n === e.t.n))
                bad(c, `the case value must be a '${e.t.n}' name`);
              if (used.has(v.kv)) bad(c, 'duplicate case value', `Line ${used.get(v.kv)} has the same value.`);
              used.set(v.kv, c.line);
              return `case ${v.c}:`;
            }, '')
          : 'default:';
        costs = 0;
        return `${label}{${c.body.map(stmt).join('\n')}}`;
      });
      fn.scopes.pop();
      fn.breakable--;
      return `${k}switch(${e ? e.c : 0}){${cs.join('\n')}}`;
    },
    break(n) {
      if (!fn.breakable && !fn.loops)
        return guard(() => bad(n, 'break statement not within loop or switch', 'Remove this line.'), '');
      return chk(n.line) + 'break;';
    },
    continue(n) {
      if (!fn.loops) return guard(() => bad(n, 'continue statement not within a loop', 'Remove this line.'), '');
      return chk(n.line) + 'continue;';
    },
    return(n) {
      if (!n.e) {
        if (fn.ret.k !== 'void')
          warn(
            n,
            'return-statement with no value',
            `The function '${fn.name}' must give a value of type ${kinds(fn.ret)}.`
          );
        return `${chk(n.line)}${POP()}return ${zero(fn.ret)};`;
      }
      if (fn.ret.k === 'void') {
        const e = expr(n.e);
        if (e.t.k !== 'void')
          bad(
            n,
            "return-statement with a value, in function returning 'void'",
            `Change void to ${kinds(T.plain(e.t))} at the start of '${fn.name}'.`
          );
        return `${chk(n.line)}${e.c};${POP()}return;`;
      }
      const e = convert(expr(n.e), fn.ret, n, 'in return');
      return `${chk(n.line)}$r=${e.c};${POP()}return $r;`;
    }
  };
  const POP = () => `R.sp-=${fn.js}$b;R.stack.pop();`;
  function use(k, n) {
    (meta.uses[k] || (meta.uses[k] = [])).push(n.line);
  }
  function stmt(n) {
    return guard(() => S[n.t](n), '');
  }
  function scoped(n) {
    return n.t === 'block' ? S.block(n) : S.block({ body: [n], endLine: n.line });
  }
  function loopBody(n) {
    fn.loops++;
    const r = scoped(n);
    fn.loops--;
    return r;
  }
  function testCond(n) {
    let q = n;
    while (q.t === 'paren') q = q.e;
    if (q.t === 'as' && q.op === '=' && n.t !== 'paren')
      warn(
        q,
        'suggest parentheses around assignment used as truth value',
        'One = gives a value to the variable. Use == to compare.'
      );
    const e = value(n);
    return cond(e, n);
  }
  function localVar(v) {
    let ty = v.ty;
    if (ty.k === 'void') bad(v, `variable or field '${v.name}' declared void`, 'Use a type such as int.');
    if (ty.k === 'auto') {
      if (!v.init) bad(v, `declaration of 'auto ${v.name}' has no initializer`);
      const save = costs;
      ty = T.plain(decay(value(v.init)).t);
      costs = save;
      if (ty.k === 'null') bad(v, 'auto needs a value with a type');
    }
    if (v.dims.length) {
      ty = withDims(ty, v.dims, v.init);
      meta.declares.array.push(v.name);
    }
    if (v.ref) {
      if (!v.init) bad(v, `'${v.name}' declared as reference but not initialized`);
      const e = expr(v.init);
      if (!e.lv) bad(v, 'a reference needs a variable');
      const c = addrOf(e, v).c;
      const s = declare(v, ty);
      return `${chk(v.line)}F.${s.k}=${c};`;
    }
    if (v.static) {
      const gk = `${v.name}$${fn.js}`;
      let k = gk,
        i = 2;
      while (staticKeys.has(k)) k = gk + i++;
      staticKeys.add(k);
      const init = v.init
        ? initValue(v.init, ty, v)
        : v.args || ty.k === 'cls' || ty.k === 'lib'
          ? objectFor(ty, v.args || [], v)
          : { c: zero(ty) };
      fn.scopes[fn.scopes.length - 1].set(v.name, { name: v.name, ty, o: 'G', k, init: true, kv: undefined });
      gInit.push(`${k}:${ty.k === 'cls' || ty.k === 'lib' ? 'null' : zero(ty)}`);
      meta.globals.push({ key: k, name: v.name, fn: fn.name, type: T.name(ty), ty, line: v.line, bytes: T.size(ty) });
      if (!baseOf(ty).flash) ram += T.size(ty);
      return `${chk(v.line)}if(!R.st.has("${k}")){R.st.add("${k}");G.${k}=${init.c};}`;
    }
    let init = null;
    if (v.init) init = initValue(v.init, ty, v);
    else if (v.args)
      init =
        isNum(ty) || ty.k === 'str' || ty.k === 'ptr'
          ? v.args.length === 1
            ? convert(expr(v.args[0]), ty, v)
            : bad(v, `'${v.name}' needs one start value`)
          : objectFor(ty, v.args, v);
    else if (ty.k === 'cls' || ty.k === 'lib') init = objectFor(ty, [], v);
    else if (ty.k === 'arr' && baseOf(ty).k === 'cls' && (baseOf(ty).def.ctors.length || baseOf(ty).def.needInit))
      init = arrayOfObjects(ty, v);
    if (ty.c && !init) bad(v, `uninitialized const '${v.name}'`, 'A const variable needs a start value.');
    const s = declare(v, ty, { init: !!init || !isNum(ty) });
    if (ty.c && init && init.kv !== undefined && isNum(ty)) s.kv = init.kv;
    return `${chk(v.line)}F.${s.k}=${init ? init.c : zero(ty)};`;
  }
  const staticKeys = new Set();
  const baseOf = t => {
    while (t.k === 'arr') t = t.of;
    return t;
  };
  function objectFor(ty, args, at) {
    if (ty.k === 'lib') return makeLib(ty, args, at);
    if (ty.k === 'cls') return makeObject(ty, args, at);
    bad(at, `cannot make '${kinds(ty)}' from these values`);
  }
  function arrayOfObjects(ty, at) {
    const one = () => (ty.of.k === 'arr' ? arrayOfObjects(ty.of, at) : makeObject(ty.of, [], at)).c;
    return { c: `[${Array.from({ length: ty.len }, one).join(',')}]`, t: ty };
  }

  // --- Functions ---
  function newFn(f, cls) {
    return {
      name: f.name,
      js: f.js,
      ret: f.ret,
      cls,
      scopes: [new Map()],
      keys: new Map(),
      temps: 0,
      loops: 0,
      breakable: 0,
      lines: new Set(),
      calls: new Set(),
      delays: [],
      meta: {
        line: f.line,
        endLine: f.endLine,
        ret: T.name(f.ret),
        name: f.name,
        cls: cls ? cls.name : null,
        params: f.params.map(q => ({ name: q.name, type: T.name(q.ty) })),
        locals: [],
        frameBytes: 0
      }
    };
  }
  function compileFn(f, cls) {
    fn = newFn(f, cls);
    costs = 0;
    const args = [];
    let out = '',
      pre = '';
    f.params.forEach((q, i) => {
      if (!q.name) {
        args.push('_' + i);
        return;
      }
      const s = guard(
        () => declare({ name: q.name, ref: q.ref, line: q.line || f.line, col: q.col }, q.ty, { wasArr: q.ty.wasArr }),
        null
      );
      args.push('_' + i);
      if (s) pre += `F.${s.k}=_${i};`;
    });
    if (f.ctor) {
      for (const q of cls.fields) {
        const at = f.inits.find(x => x.name === q.name);
        const c = guard(() => {
          if (at) {
            const ty = q.ty;
            if (ty.k === 'cls' || ty.k === 'lib') return objectFor(ty, at.args, at).c;
            if (at.args.length !== 1) bad(at, `the field '${q.name}' needs one value`);
            if (q.ref) return addrOf(expr(at.args[0]), at).c;
            return initValue(at.args[0], ty, at).c;
          }
          return fieldDefault(q);
        }, null);
        if (c) pre += `self.${q.name}=${c};`;
      }
      for (const x of f.inits)
        if (!cls.fields.some(q => q.name === x.name))
          guard(() => bad(x, `class '${cls.name}' does not have any field named '${x.name}'`), 0);
    }
    out = S.block(f.body);
    if (f.ret.k !== 'void' && !/return \$r;/.test(out))
      warn(
        { line: f.line, col: f.col },
        `no return statement in function returning non-void`,
        `Add a return line to '${f.name}'.`
      );
    let bytes = 4;
    for (const [, ty] of fn.keys) bytes += T.size(ty);
    fn.meta.frameBytes = bytes;
    const tm = Array.from({ length: fn.temps }, (_, i) => '$' + (i + 1));
    const frame = [...fn.keys].map(([k, ty]) => `${k}:${isNum(ty) ? 0 : ty.k === 'str' ? '""' : 'null'}`);
    const id = cls ? `${cls.name}::${f.name}` : f.name;
    let mk = id,
      i = 2;
    while (meta.functions[mk]) mk = id + '#' + i++;
    meta.functions[mk] = fn.meta;
    fnInfo.set(f.js, { delays: fn.delays, calls: fn.calls, name: f.name });
    const res = `const ${f.js}$b=${bytes};\nfunction* ${f.js}(${(cls ? ['self'] : []).concat(args).join(',')}){let $r${tm.length ? ',' + tm.join(',') : ''};const F={$fn:${JSON.stringify(mk)},$l:${f.line}${frame.length ? ',' + frame.join(',') : ''}${cls ? ',$self:self' : ''}};R.stack.push(F);if((R.sp+=${bytes})>R.ram)R.fail("E_STACK",${JSON.stringify(f.name)});${pre}\n${out}\n${POP()}${f.ret.k !== 'void' ? `return ${zero(f.ret)};` : ''}}`;
    fn = null;
    return res;
  }
  const fnInfo = new Map();
  function fieldDefault(q) {
    if (q.init) return initValue(q.init, q.ty, q).c;
    if (q.ty.k === 'cls' && (q.ty.def.ctors.length || q.ty.def.needInit)) return makeObject(q.ty, [], q).c;
    if (q.ty.k === 'lib') return makeLib(q.ty, [], q).c;
    return null;
  }

  // --- Pass 1: collect all names ---
  const gInit = [];
  let ram = 0,
    code = '',
    init = '';
  const jsName = n => 'u$' + n;
  function prepParams(f, at) {
    for (const q of f.params) {
      if (q.ty.k === 'auto') bad(q, 'a parameter needs a real type');
      if (q.ty.dims) {
        let t = q.ty.to;
        for (let i = q.ty.dims.length - 1; i >= 0; i--) t = T.arr(t, constInt(q.ty.dims[i], 'the array size'));
        q.ty = { k: 'ptr', to: t, wasArr: true };
      }
      if (q.def) q.dflt = convert(expr(q.def), q.ty, q.def).c;
    }
    f.minArgs = f.params.filter(q => !q.def).length;
  }
  const bodies = [];
  guard(() => {
    for (const it of tree.items) {
      if (it.t === 'enum')
        guard(() => {
          let v = 0;
          it.ty.values = new Map();
          for (const e of it.items) {
            if (e.e) v = constInt(e.e, 'the enum value');
            it.ty.values.set(e.name, v);
            if (!it.ty.scoped) {
              if (globals.has(e.name)) bad(e, `redeclaration of '${e.name}'`);
              globals.set(e.name, { name: e.name, ty: it.ty, kv: v, init: true });
            }
            v++;
          }
          meta.declares.enum.push(it.name || 'enum');
        });
      else if (it.t === 'class') {
        const d = it.def;
        d.js = 'c$' + d.name;
        d.ty = it.ty;
        classes.set(d.name, d);
        meta.declares.class.push(d.name);
        meta.classes.push({
          name: d.name,
          methods: d.methods.map(m => m.name),
          fields: d.fields.map(f => f.name),
          ctors: d.ctors.length
        });
        const names = new Set();
        for (const f of d.fields)
          guard(() => {
            if (names.has(f.name)) bad(f, `redeclaration of '${f.name}'`);
            names.add(f.name);
            if (f.dims.length) f.ty = withDims(f.ty, f.dims, f.init);
            if (f.ty.k === 'cls' && !f.ty.def.js)
              bad(f, `field '${f.name}' has incomplete type '${f.ty.n}'`, `Put '${f.ty.n}' above '${d.name}'.`);
          });
        d.needInit = d.fields.some(
          f => f.init || f.ty.k === 'lib' || (f.ty.k === 'cls' && (f.ty.def.ctors.length || f.ty.def.needInit))
        );
        d.ctors.forEach((c, i) => {
          c.ix = i;
          c.js = `${d.js}$ctor${i}`;
          guard(() => prepParams(c));
        });
        d.methods.forEach((m, i) => {
          m.js = `${d.js}$${m.name}${i}`;
          guard(() => prepParams(m));
        });
      } else if (it.t === 'func')
        guard(() => {
          prepParams(it);
          if (it.cls) {
            const d = it.clsDef,
              list = it.ctor ? d.ctors : d.methods.filter(m => m.name === it.name);
            const m = list.find(q => q.params.length === it.params.length && !q.body);
            if (!m)
              bad(it, `no declaration matches '${it.cls}::${it.name}'`, `Add this function to the class '${it.cls}'.`);
            m.body = it.body;
            m.inits = it.inits;
            m.endLine = it.endLine;
            m.line = it.line;
            m.params.forEach((q, i) => {
              q.name = it.params[i].name;
            });
            return;
          }
          if (B.fns[it.name] && it.body) {
            /* The sketch replaces a built-in function. This is legal. */
          }
          const list = funcs.get(it.name) || [];
          const same = list.find(q => q.params.length === it.params.length);
          if (same) {
            if (same.body && it.body)
              bad(
                it,
                `redefinition of '${it.name}'`,
                `The function '${it.name}' exists already on line ${same.line}. Remove one of them.`
              );
            if (it.body)
              Object.assign(same, {
                body: it.body,
                line: it.line,
                col: it.col,
                endLine: it.endLine,
                params: it.params.map((q, i) => ({ ...q, dflt: q.dflt ?? same.params[i].dflt })),
                minArgs: Math.min(same.minArgs, it.minArgs)
              });
            return;
          }
          it.js = jsName(it.name) + (list.length ? '$' + list.length : '');
          list.push(it);
          funcs.set(it.name, list);
        });
      else if (it.t === 'decl')
        for (const v of it.vars)
          guard(() => {
            // Constants are needed for array sizes, so we read their value now.
            if (globals.has(v.name)) {
              if (globals.get(v.name).extern || v.extern) return;
              bad(v, `redefinition of '${kinds(v.ty)} ${v.name}'`, 'This name exists already. Use a different name.');
            }
            if (funcs.has(v.name))
              bad(v, `'${v.name}' is a function already`, 'Use a different name for this variable.');
            if (v.ty.k === 'void') bad(v, `variable or field '${v.name}' declared void`, 'Use a type such as int.');
            fn = newFn({ name: '$init', js: '$init', ret: T.void, params: [], line: v.line }, null);
            try {
              let ty = v.ty;
              if (ty.k === 'auto') ty = T.plain(decay(value(v.init)).t);
              if (v.dims.length) {
                ty = withDims(ty, v.dims, v.init);
                meta.declares.array.push(v.name);
              }
              const s = {
                name: v.name,
                ty,
                o: 'G',
                k: v.name,
                global: true,
                init: true,
                volatile: v.volatile,
                line: v.line,
                extern: v.extern
              };
              if (ty.c && !v.init && !v.args && isNum(ty))
                bad(v, `uninitialized const '${v.name}'`, 'A const variable needs a start value.');
              if (ty.c && isNum(ty) && v.init) {
                const r = initValue(v.init, ty, v);
                if (r.kv !== undefined) s.kv = r.kv;
              }
              globals.set(v.name, s);
              if (v.volatile) use('volatile', v);
              v.sym = s;
              bodies.push({ v, s });
            } finally {
              fn = null;
              costs = 0;
            }
          });
    }
  });
  if (!funcs.has('setup') || !funcs.get('setup')[0].body)
    report('error', { line: 1 }, "undefined reference to 'setup'", 'Each sketch needs a function: void setup() { }');
  if (!funcs.has('loop') || !funcs.get('loop')[0].body)
    report('error', { line: 1 }, "undefined reference to 'loop'", 'Each sketch needs a function: void loop() { }');

  // --- Pass 2: write the code ---
  const initFn = newFn({ name: '$init', js: '$init', ret: T.void, params: [], line: 1 }, null);
  for (const { v, s } of bodies) {
    fn = initFn;
    guard(() => {
      const ty = s.ty;
      gInit.push(`${v.name}:${ty.k === 'cls' || ty.k === 'lib' ? 'null' : zero(ty)}`);
      const bytes = T.size(ty);
      if (s.kv === undefined && !baseOf(ty).flash) ram += bytes;
      meta.globals.push({ key: v.name, name: v.name, type: T.name(ty), ty, line: v.line, bytes, kv: s.kv });
      let c = null;
      if (v.ref) bad(v, 'This simulator does not support global references.', 'Use the variable name.');
      if (v.init) c = initValue(v.init, ty, v).c;
      else if (v.args) c = isNum(ty) || ty.k === 'str' ? convert(expr(v.args[0]), ty, v).c : objectFor(ty, v.args, v).c;
      else if (ty.k === 'cls' || ty.k === 'lib') c = objectFor(ty, [], v).c;
      else if (ty.k === 'arr' && baseOf(ty).k === 'cls') c = arrayOfObjects(ty, v).c;
      else if (ty.k === 'arr' && baseOf(ty).k === 'lib')
        c = `[${Array.from({ length: ty.len }, () => makeLib(ty.of, [], v).c).join(',')}]`;
      if (c) init += `G.${v.name}=${c};\n`;
    });
    fn = null;
  }
  for (const d of classes.values()) {
    fn = newFn({ name: d.name, js: d.js, ret: T.void, params: [], line: d.line }, d);
    code += `function ${d.js}$new(){return {${d.fields.map(f => `${f.name}:${f.ty.k === 'lib' || f.ref ? 'null' : zero(f.ty)}`).join(',')}};}\n`;
    code += `function ${d.js}$clone(s){return {${d.fields.map(f => `${f.name}:${f.ty.k === 'cls' ? `${f.ty.def.js}$clone(s.${f.name})` : f.ty.k === 'arr' ? `R.copy(s.${f.name}${baseOf(f.ty).k === 'cls' ? `,${baseOf(f.ty).def.js}$clone` : ''})` : 's.' + f.name}`).join(',')}};}\n`;
    if (!d.ctors.length && d.needInit) {
      const parts = d.fields.map(f => [f.name, guard(() => fieldDefault(f), null)]).filter(x => x[1]);
      code += `function* ${d.js}$make(){const self=${d.js}$new();${parts.map(([k, c]) => `self.${k}=${c};`).join('')}return self;}\n`;
    }
    fn = null;
    for (const c of d.ctors) {
      if (!c.body) {
        report(
          'error',
          c,
          `undefined reference to '${d.name}::${d.name}'`,
          'Write the code of the constructor between { and }.'
        );
        continue;
      }
      code += compileFn(c, d) + '\n';
      const a = c.params.map((_, i) => 'a' + i).join(',');
      code += `function* ${d.js}$make${c.ix}(${a}){const self=${d.js}$new();yield* ${c.js}(self${a ? ',' + a : ''});return self;}\n`;
    }
    for (const m of d.methods) {
      if (!m.body) {
        report(
          'error',
          m,
          `undefined reference to '${d.name}::${m.name}()'`,
          `Write the code of this function: ${kinds(m.ret)} ${d.name}::${m.name}() { }`
        );
        continue;
      }
      code += compileFn(m, d) + '\n';
    }
  }
  for (const list of funcs.values())
    for (const f of list) {
      if (!f.body) {
        report('error', f, `undefined reference to '${f.name}'`, `Write the code of the function ${f.name}().`);
        continue;
      }
      meta.declares.function.push({ name: f.name, params: f.params.length, line: f.line });
      code += compileFn(f, null) + '\n';
    }

  // --- Checks for the full sketch ---
  const isrSet = new Set(meta.isrs);
  for (const a of access.values()) {
    if (a.sym.volatile || a.sym.kv !== undefined || a.sym.ty.k === 'lib') continue;
    if ([...a.w].some(f => isrSet.has(f)) && [...a.r].some(f => !isrSet.has(f) && f !== '$init'))
      warn(
        { line: a.sym.line },
        `'${a.sym.name}' changes in an interrupt function but is not volatile`,
        `Write volatile before the type: volatile ${T.name(a.sym.ty)} ${a.sym.name}`
      );
  }
  for (const name of meta.isrs) {
    const f = funcs.get(name)[0],
      info = fnInfo.get(f.js);
    if (info && info.delays.length)
      warn(
        info.delays[0],
        `delay() does not work in the interrupt function '${name}'`,
        'Set a variable here. Do the slow work in loop().'
      );
    for (const k of ['Serial.print', 'Serial.println'])
      for (const c of meta.calls[k] || [])
        if (c.fn === name)
          warn(
            c,
            `Serial.print() in the interrupt function '${name}' can stop the sketch`,
            'Set a variable here. Print in loop().'
          );
  }
  ram += litBytes;
  if (meta.usesSerial) ram += 157;
  for (const l of Object.values(B.libs)) if (included.has(l.header)) ram += l.ramBytes;
  meta.ramBytes = ram + 9;
  if (ram > 2039)
    report(
      'error',
      { line: 1 },
      `the variables need ${meta.ramBytes} bytes, but the Uno has 2048 bytes`,
      'Make the arrays smaller. Use F("text") for long texts.'
    );
  else if (ram > 1500)
    warn(
      { line: 1 },
      `Low memory available: the variables use ${meta.ramBytes} of 2048 bytes`,
      'Use F("text") for long texts.'
    );
  meta.stmtLines = [...stmtLines].sort((a, b) => a - b);
  for (const f of Object.values(meta.functions)) for (const l of f.locals) delete l.scope;

  diags.sort((a, b) => (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1) || a.line - b.line);
  const ok = !diags.some(d => d.severity === 'error');
  if (!ok) return { ok, diagnostics: diags, program: null, meta };

  const tm = Array.from({ length: initFn.temps }, (_, i) => '$' + (i + 1));
  const js = `"use strict";const C=[${lits.map(s => `R.ptr(${JSON.stringify(s)})`).join(',')}];
const G={${gInit.join(',')}};
${code}
function* $init(){${tm.length ? 'let ' + tm.join(',') + ';' : ''}const F={$fn:"$init",$l:1};${init}}
return {G,init:$init,setup:u$setup,loop:u$loop${funcs.has('serialEvent') ? ',serialEvent:u$serialEvent' : ''}};`;
  let make;
  try {
    make = new Function('R', js);
  } catch (e) {
    e.js = js;
    throw e;
  }
  return { ok, diagnostics: diags, program: { create: R => make(R), meta, js }, meta };
}
