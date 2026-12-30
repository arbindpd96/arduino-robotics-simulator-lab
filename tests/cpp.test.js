// The sketch language: number sizes, conversions, statements, classes and error messages.
export default ({ AS, test, eq, ok, run, print }) => {
  // expression -> text that a real Uno prints
  const exprs = {
    '1000 * 60': '-5536',
    '1000L * 60': '60000',
    '32767 + 1': '-32768',
    '-32768 - 1': '-32769',
    '-32767 - 2': '32767',
    '300 * 300': '24464',
    '300UL * 300': '90000',
    '7 / 2': '3',
    '-7 / 2': '-3',
    '7 / 2.0': '3.50',
    '-7 % 3': '-1',
    '7 % -3': '1',
    '10 / 4 * 4': '8',
    '1 / 3.0': '0.33',
    '5 / 2 * 2.0': '4.00',
    40000: '40000',
    '40000 + 1': '40001',
    '0xFFFF': '65535',
    '0xFFFF + 1': '0',
    '0x7FFF + 1': '-32768',
    '65535U + 1': '0',
    '4294967295UL + 1': '0',
    '2147483647L + 1': '-2147483648',
    '0 - 1U': '65535',
    '0UL - 1': '4294967295',
    '(unsigned int)-1': '65535',
    '(byte)300': '44',
    '(byte)-1': '255',
    '(char)65': 'A',
    "'A' + 1": '66',
    "(char)('A' + 1)": 'B',
    '(int)3.99': '3',
    '(int)-3.99': '-3',
    '(int)40000L': '-25536',
    '(long)3000000000UL': '-1294967296',
    '(byte)3.7': '3',
    '-1 < 1U': '0',
    '-1 < 1': '1',
    '-1L < 1U': '1',
    '1 == 1.0': '1',
    '1 << 3': '8',
    '1 << 15': '-32768',
    '1UL << 31': '2147483648',
    '1L << 20': '1048576',
    '-8 >> 1': '-4',
    '0x80000000UL >> 4': '134217728',
    '~0': '-1',
    '~5': '-6',
    '(byte)~5': '250',
    '~0U': '65535',
    '~0UL': '4294967295',
    '6 & 3': '2',
    '6 | 3': '7',
    '6 ^ 3': '5',
    '0xF0F0F0F0UL & 0xFF000000UL': '4026531840',
    '!5': '0',
    '!0': '1',
    '5 && 0': '0',
    '5 || 0': '1',
    '1.0f / 3': '0.33',
    '0.1 + 0.2': '0.30',
    '1e3': '1000.00',
    '1.5e-1': '0.15',
    '16777217.0': '16777216.00',
    '3 > 2 ? 10 : 20': '10',
    '3 > 2 ? 1 : 2.5': '1.00',
    B1010: '10',
    '0b1010': '10',
    '017': '15',
    'true + true': '2',
    'sizeof(int)': '2',
    'sizeof(long)': '4',
    'sizeof(float)': '4',
    'sizeof(double)': '4',
    'sizeof(char)': '1',
    'sizeof("abc")': '4',
    'map(512, 0, 1023, 0, 255)': '127',
    'map(5, 0, 10, 0, 100)': '50',
    'map(-5, -10, 10, 0, 100)': '25',
    'constrain(300, 0, 255)': '255',
    'constrain(-5, 0, 255)': '0',
    'min(3, 7)': '3',
    'max(3, 7.5)': '7.50',
    'abs(-5)': '5',
    'abs(-2.5)': '2.50',
    'sq(7)': '49',
    'sqrt(16)': '4.00',
    'pow(2, 10)': '1024.00',
    'round(2.5)': '3',
    'round(-2.5)': '-3',
    'floor(2.7)': '2.00',
    'ceil(2.1)': '3.00',
    'sin(0)': '0.00',
    PI: '3.14',
    'bitRead(5, 0)': '1',
    'bitRead(5, 1)': '0',
    'bit(4)': '16',
    'highByte(0x1234)': '18',
    'lowByte(0x1234)': '52',
    "isDigit('7')": '1',
    "isAlpha('7')": '0',
    'digitalPinToInterrupt(2)': '0',
    A0: '14',
    LED_BUILTIN: '13',
    'String("ab") + 12': 'ab12',
    'String(3.14159, 3)': '3.142',
    'String(255, HEX)': 'FF',
    'String("a") == "a"': '1',
    'String("Hello").length()': '5',
    'String("Hello").substring(1, 3)': 'el',
    'String("a,b").indexOf(\',\')': '1',
    'String("42x").toInt()': '42',
    'String("2.5").toFloat()': '2.50',
    'strlen("hello")': '5',
    'atoi("123")': '123',
    'strcmp("a", "a")': '0',
    '(5, 6)': '6',
    '-(-3)': '3',
    '- -3': '3',
    '+5': '5',
    '10 - 2 - 3': '5',
    '2 + 3 * 4': '14',
    '(2 + 3) * 4': '20',
    '100 / 10 / 5': '2',
    '5 > 3 == 1': '1',
    '1 + 1 == 2 && 3 < 4': '1'
  };
  for (const [e, want] of Object.entries(exprs)) test(e, () => eq(print(`Serial.println(${e});`)[0], want));

  const formats = {
    'println(78, BIN)': '1001110',
    'println(78, OCT)': '116',
    'println(78, HEX)': '4E',
    'println(-1, HEX)': 'FFFFFFFF',
    'println(1.23456, 0)': '1',
    'println(1.23456, 4)': '1.2346',
    'println(1.999)': '2.00',
    'println(-0.5)': '-0.50',
    "println('N')": 'N',
    'println((byte)78)': '78',
    'println(5000000000.0)': 'ovf',
    'println(0.0 / 0.0)': 'nan',
    'println()': '',
    'println(F("flash"))': 'flash',
    'println("25 °C")': AS.util.toBytes('25 °C')
  };
  for (const [e, want] of Object.entries(formats)) test(e, () => eq(print(`Serial.${e};`)[0], want));

  // body, expected lines, global code
  const progs = [
    ['int wraps in a loop', 'int x = 32766; for (int i = 0; i < 3; i++) x++; Serial.println(x);', ['-32767']],
    ['byte wraps', 'byte b = 254; b += 3; Serial.println(b); b--; b--; Serial.println(b);', ['1', '255']],
    ['compound with float', 'int x = 5; x *= 1.5; Serial.println(x); x /= 2; Serial.println(x);', ['7', '3']],
    [
      'pre and post',
      'int i = 5; Serial.println(i++); Serial.println(++i); Serial.println(i--); Serial.println(--i);',
      ['5', '7', '7', '5']
    ],
    ['millis subtraction after overflow', 'unsigned long a = 4294967290UL, b = 5; Serial.println(b - a);', ['11']],
    [
      'array and index side effect',
      'int a[] = {1, 2, 3}; int i = 0; a[i++] += 10; a[i] = 20; Serial.println(a[0]); Serial.println(a[1]); Serial.println(i); Serial.println(sizeof(a) / sizeof(a[0]));',
      ['11', '20', '1', '3']
    ],
    ['byte array converts', 'byte a[2]; a[0] = 257; a[1] = -1; Serial.println(a[0] + a[1]);', ['256']],
    [
      '2D array',
      'int m[2][3] = {{1, 2, 3}, {4, 5, 6}}; m[1][2] = 9; int s = 0; for (int r = 0; r < 2; r++) for (int c = 0; c < 3; c++) s += m[r][c]; Serial.println(s);',
      ['24']
    ],
    [
      'range for',
      'int a[] = {2, 4, 6}; int s = 0; for (int x : a) s += x; for (int &x : a) x = 1; Serial.println(s); Serial.println(a[2]);',
      ['12', '1']
    ],
    [
      'while, break, continue',
      'int i = 0, s = 0; while (true) { i++; if (i == 3) continue; if (i > 5) break; s += i; } Serial.println(s);',
      ['12']
    ],
    [
      'do while with continue',
      'int i = 0; do { i++; if (i < 5) continue; break; } while (i < 10); Serial.println(i);',
      ['5']
    ],
    [
      'switch falls through',
      'for (int i = 0; i < 4; i++) switch (i) { case 0: Serial.println("a"); case 1: Serial.println("b"); break; case 2: { Serial.println("c"); break; } default: Serial.println("d"); }',
      ['a', 'b', 'b', 'c', 'd']
    ],
    [
      'continue in a switch in a loop',
      'int s = 0; for (int i = 0; i < 5; i++) { switch (i) { case 2: continue; } s += i; } Serial.println(s);',
      ['8']
    ],
    ['name in an inner block', 'int x = 1; { int x = 2; Serial.println(x); } Serial.println(x);', ['2', '1']],
    [
      'references',
      'int a = 1, b = 2; swap(a, b); Serial.println(a); Serial.println(b);',
      ['2', '1'],
      'void swap(int &x, int &y) { int t = x; x = y; y = t; }'
    ],
    [
      'pointers',
      'int a[] = {5, 6, 7}; int *p = a; Serial.println(*p++); Serial.println(*p); Serial.println(p[1]); Serial.println(p - a); inc(&a[0]); Serial.println(a[0]);',
      ['5', '6', '7', '1', '6'],
      'void inc(int *v) { (*v)++; }'
    ],
    [
      'array parameter',
      'int a[3] = {1, 2, 3}; Serial.println(sum(a, 3)); Serial.println(a[0]);',
      ['6', '99'],
      'int sum(int v[], int n) { int s = 0; for (int i = 0; i < n; i++) s += v[i]; v[0] = 99; return s; }'
    ],
    [
      'struct is copied',
      'P a = {1, 2}; P b = a; b.x = 9; change(a); P c; c = b; b.x = 5; Serial.println(a.x); Serial.println(c.x); Serial.println(make(4).y);',
      ['1', '9', '8'],
      'struct P { int x; int y; }; void change(P p) { p.x = 100; } P make(int v) { P p; p.x = v; p.y = v * 2; return p; }'
    ],
    [
      'struct array and pointer',
      'l[1].n = 7; L *p = &l[1]; p->n++; p->v[2] = 3; Serial.println(l[1].n); Serial.println(l[1].v[2]);',
      ['8', '3'],
      'struct L { int n; int v[3]; }; L l[2];'
    ],
    [
      'class',
      'C c(3); c.add(4); c.add(); Serial.println(c.get()); Serial.println(d.get());',
      ['8', '50'],
      'class C { public: C(int s) : v(s) {} void add(int n = 1) { v += n; } int get() { return v; } private: int v; }; C d(50);'
    ],
    [
      'class code outside',
      'T t; t.set(4); Serial.println(t.twice()); Serial.println(t.count);',
      ['8', '10'],
      'class T { public: T(); void set(int v); int twice(); int count; private: int v = 0; }; T::T() { count = 10; } void T::set(int v) { this->v = v; } int T::twice() { return v * 2; }'
    ],
    ['static local', 'f(); f(); f(); Serial.println(f());', ['4'], 'int f() { static int n = 0; n++; return n; }'],
    [
      'enum',
      'Mode m = ON; if (m == ON) Serial.println(m); m = AUTO; Serial.println(m); Color c = Color::Blue; Serial.println(c == Color::Blue);',
      ['1', '5', '1'],
      'enum Mode { OFF, ON, AUTO = 5 }; enum class Color { Red, Blue };'
    ],
    [
      'macros',
      'Serial.println(TWICE(3 + 1)); Serial.println(PIN); Serial.println(MSG);',
      ['8', '7', 'debug'],
      '#define TWICE(x) ((x) * 2)\n#define PIN 7\n#define DEBUG\n#ifdef DEBUG\n#define MSG "debug"\n#else\n#define MSG "no"\n#endif'
    ],
    [
      'char arrays',
      'char b[20] = "ab"; strcat(b, "cd"); Serial.println(b); b[1] = \'X\'; Serial.println(b); Serial.println(strlen(b)); sprintf(b, "%02d:%3d|%-3d|%x", 5, 7, 8, 255); Serial.println(b);',
      ['abcd', 'aXcd', '4', '05:  7|8  |ff']
    ],
    [
      'String replace changes separators and keeps sensor values',
      `String readings = "1,44,1"; readings.replace(',', ';'); Serial.println(readings);`,
      ['1;44;1']
    ],
    [
      'String functions',
      'String s = " Abc "; s.trim(); s += 5; s.toUpperCase(); s.replace("B", "--"); Serial.println(s); s[0] = \'z\'; Serial.println(s); Serial.println(s.charAt(1)); s.remove(1, 2); Serial.println(s); if (s == "zC5") Serial.println("same"); Serial.println(s.startsWith("z"));',
      ['A--C5', 'z--C5', '-', 'zC5', 'same', '1']
    ],
    [
      'String concat adds each type as text',
      `String s = "a"; char c = ';'; byte b = 65; char w[] = "hi"; s.concat(','); s.concat(c); s.concat(44); s.concat(b); s.concat(2.5); s.concat(true); s.concat(w); s.concat(String("!")); s.concat(F("?")); Serial.println(s);`,
      ['a,;44652.501hi!?']
    ],
    [
      'String search and print keep the type of a character',
      `String s = "a,44"; Serial.println(s.indexOf(',')); Serial.println(s.indexOf(44)); Serial.println(s.lastIndexOf('4')); Serial.println(s.startsWith("a,")); Serial.println(s.endsWith(String(44))); Serial.println(s.equals("a,44")); Serial.print(','); Serial.println(44);`,
      ['1', '1', '3', '1', '1', '1', ',44']
    ],
    [
      'recursion',
      'Serial.println(fib(12));',
      ['144'],
      'int fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }'
    ],
    ['short circuit', 'int n = 0; if (false && ++n) {} if (true || ++n) {} Serial.println(n);', ['0']],
    [
      'random is the same as on the board',
      'randomSeed(42); long a = random(1000), b = random(1000); Serial.println(a); Serial.println(b); Serial.println(random(5, 6));',
      [
        String(((16807 * 42) % 2147483647) % 1000),
        String(Number((16807n * ((16807n * 42n) % 2147483647n)) % 2147483647n) % 1000),
        '5'
      ]
    ],
    [
      'bit functions',
      'byte b = 0; bitSet(b, 3); bitWrite(b, 0, 1); bitClear(b, 3); b |= 1 << 5; Serial.println(b, BIN);',
      ['100001']
    ],
    [
      'auto and const',
      'auto x = 2.5; const int n = 3; int a[n] = {1}; Serial.println(x); Serial.println(a[2]);',
      ['2.50', '0']
    ],
    [
      'pointer to char',
      'const char *w[] = {"one", "two"}; const char *p = w[1]; while (*p) { Serial.print((char)*p); p++; } Serial.println();',
      ['two']
    ]
  ];
  for (const [name, body, want, top] of progs) test(name, () => eq(print(body, top || '').slice(0, want.length), want));
  test('function that comes later', () => {
    const s = run(
      'void setup() { Serial.begin(9600); later(3); } void loop() {} void later(int x) { Serial.print(x); }'
    );
    eq(s.serial, '3');
  });

  // Sketch with an error -> part of the message, line
  const S = b => `void setup() {\n${b}\n}\nvoid loop() {}\n`;
  const errors = [
    [S('int x = 5\nx++;'), "expected ';'", 2],
    [S('digitalwrite(13, HIGH);'), "'digitalwrite' was not declared", 2, 'digitalWrite'],
    [S('ledPin = 3;'), "'ledPin' was not declared", 2],
    ['void setup() {\n  if (1) {\n}\nvoid loop() {}\n', 'not allowed here|no matching', null],
    [S('}'), 'too many|expected declaration', null],
    ['void setup() {}\n', "undefined reference to 'loop'", 1],
    [S('Servo s;'), "'Servo'", 2, '#include <Servo.h>'],
    [S('digitalWrite(13);'), 'too few arguments', 2],
    [S('int a[3]; a = 5;'), 'invalid array assignment', 2],
    [S('const int x = 1; x = 2;'), 'read-only', 2],
    [S('int x; int x;'), 'redeclaration', 2],
    [S('String s = "a"; int x = s;'), "cannot convert 'String'", 2],
    [S('int x = "abc";'), 'invalid conversion', 2],
    [S('Serial.prinln("a");'), "no member named 'prinln'", 2, 'println'],
    ['#include <Foo.h>\n' + S(''), 'Foo.h is not in this simulator', 1],
    ['digitalWrite(1, 1);\n' + S(''), 'outside a function', 1],
    [S('char c = "a";'), 'invalid conversion', 2, "'a'"],
    [S('PORTB = 5;'), 'chip register', 2],
    [S('for (int i = 0, i < 5, i++) {}'), "expected ';'", 2],
    [S('int x = 5; x();'), 'cannot be used as a function', 2],
    ['#define LED 13;\n' + S(''), 'ends with ;', 1],
    ['template <class T> T f(T x) { return x; }\n' + S(''), 'does not support templates', 1],
    [S('int *p = new int;'), 'does not support new', 2],
    [S('auto f = [](int x) { return x; };'), 'does not support lambda', 2],
    ['class A {}; class B : public A {};\n' + S(''), 'simple classes', 1],
    [S('long long x = 1;'), 'long long', 2],
    [S('goto end;'), 'does not support goto', 2],
    [S('try { } catch (int e) { }'), 'does not support exceptions', 2],
    [S('float f = 1.5; int x = f % 2;'), "binary 'operator%'", 2],
    [S('String s; if (s) {}'), "could not convert 'String'", 2],
    [S('Serial.println("a" + 5 + "b");'), 'invalid operands', 2],
    [S('"abc'), 'missing terminating', 2],
    ['struct P { int x; };\n' + S('P p; p.y = 1;'), "no member named 'y'", 3],
    ['class P { int x; };\n' + S('P p; p.x = 1;'), 'is private', 3],
    [S('break;'), 'not within loop', 2],
    [S('switch (1) { case 1: break; case 1: break; }'), 'duplicate case', 2]
  ];
  for (const [src, msg, line, hint] of errors)
    test('error: ' + msg, () => {
      const r = AS.cpp.compile(src);
      ok(!r.ok, 'the sketch compiled');
      const re = new RegExp(msg.replace(/[.*+?^${}()[\]\\]/g, '\\$&'));
      const d = r.diagnostics.find(q => re.test(q.message));
      ok(d, 'messages: ' + r.diagnostics.map(q => q.message).join(' | '));
      if (line) eq(d.line, line, 'line');
      if (hint) ok(d.hint.includes(hint), 'hint: ' + d.hint);
    });
  test('more than one error', () => ok(AS.cpp.compile(S('foo = 1;\nbar = 2;')).diagnostics.length === 2));

  const warns = [
    [S('int x = 1000 * 60;'), 'overflow'],
    [S('int x = 1; if (x = 2) {}'), 'truth value'],
    [S('int x; int y = x;'), 'before it has a value'],
    ['void f(int a[]) { int n = sizeof(a); }\n' + S(''), 'array function parameter'],
    [
      'int n = 0;\nvoid isr() { n++; }\nvoid setup() { attachInterrupt(0, isr, FALLING); }\nvoid loop() { if (n) {} }',
      'not volatile'
    ],
    [
      'void isr() { delay(5); }\nvoid setup() { attachInterrupt(0, isr, FALLING); }\nvoid loop() { }',
      'delay() does not work'
    ],
    [S('int a[3]; a[3] = 1;'), 'outside the array'],
    [S('int x = 1; x == 2;'), 'no effect']
  ];
  for (const [src, msg] of warns)
    test('warning: ' + msg, () => {
      const r = AS.cpp.compile(src);
      ok(r.ok, r.diagnostics.map(q => q.message).join());
      ok(
        r.diagnostics.some(q => q.message.includes(msg)),
        'messages: ' + r.diagnostics.map(q => q.message).join(' | ')
      );
    });

  test('String comparisons need a text', () => {
    for (const name of ['equals', 'equalsIgnoreCase', 'startsWith', 'endsWith', 'compareTo'])
      for (const value of ["','", '44']) {
        const code = `String s = "44"; Serial.println(s.${name}(${value}));`;
        const d = AS.cpp.compile(S(code)).diagnostics;
        ok(d.length === 1 && d[0].message.includes(`'${name}(`), `${name}(${value}): ${d[0] && d[0].message}`);
      }
  });

  test('String.concat needs one value', () => {
    for (const [args, message] of [
      ['', "too few arguments to function 'String::concat'"],
      ['"a", "b"', "too many arguments to function 'String::concat'"],
      ['f', "'f' is a function"],
      ['f()', 'void value not ignored as it ought to be']
    ]) {
      const code = `void f() {} void setup() { String s = "a"; s.concat(${args}); } void loop() {}`;
      eq(
        AS.cpp.compile(code).diagnostics.map(d => d.message),
        [message],
        `concat(${args})`
      );
    }
  });

  // Errors while the sketch runs
  const stops = [
    ['int a[3]; int i = 5; a[i] = 1;', "The index 5 is outside 'a' (size 3)."],
    ['int *p = NULL; *p = 1;', 'pointer that has no address'],
    ['f(1);', 'memory is full', 'int f(int n) { return f(n + 1) + 1; }'],
    ['char b[4]; strcpy(b, "too long");', 'The text needs 9 places']
  ];
  for (const [body, msg, top] of stops)
    test('run-time stop: ' + msg, () => {
      const s = run(`${top || ''}\n${S(body)}`);
      eq(s.state, 'error');
      ok(s.problems()[0].message.includes(msg), s.problems()[0].message);
      ok(
        s.problems()[0].refs.some(r => r.line === (top ? 1 : 3)),
        'line'
      );
    });

  test('names of JavaScript are not names of the sketch language', () => {
    const top = '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n';
    for (const [name, code] of [
      ['lcd.toString', 'lcd.toString(1);'],
      ['lcd.constructor', 'lcd.constructor();'],
      ['String', 'String t = "a"; t.valueOf();']
    ]) {
      const d = AS.cpp.compile(`${top}void setup() { ${code} } void loop() {}`).diagnostics;
      ok(d.length === 1 && d[0].message.includes('has no member named'), `${name}: ${d[0] && d[0].message}`);
    }
    for (const code of ['toString();', 'int a = valueOf;'])
      ok(AS.cpp.compile(S(code)).diagnostics[0].message.includes('was not declared'), code);
    eq(
      print(
        'Serial.println(toString(4)); Serial.println(valueOf);',
        'int valueOf = 7; int toString(int x) { return x + 1; }'
      ),
      ['5', '7']
    );
  });
  test('endless loop gives control back', () => {
    const s = new AS.Sim(AS.mk().done('void setup() {} void loop() { while (1) {} }'));
    s.start();
    const t = Date.now();
    for (let i = 0; i < 5; i++) s.frame(16);
    ok(Date.now() - t < 400, 'too slow');
    ok(s.us > 0);
  });
  test('empty loop moves time', () => ok(run('void setup() {} void loop() {}', 50).us >= 49999));

  test('a macro that becomes very large gives a message', () => {
    const ten = n => `#define M${n} ${`M${n + 1} `.repeat(10)}\n`,
      code =
        Array.from({ length: 12 }, (_, i) => ten(i)).join('') +
        '#define M12 1\nint x = M0;\nvoid setup() {}\nvoid loop() {}';
    ok(AS.cpp.compile(code).diagnostics[0].message.includes('too large'));
  });

  const many = (text, n) => text.repeat(n),
    line4 = code => `int a;\nint f(int x) { return x; }\nvoid setup() {\n${code}\n}\nvoid loop() {}\n`,
    DEEP = {
      '( )': n => line4(`a = ${many('(', n)}1${many(')', n)};`),
      '{ }': n => line4(many('{', n) + many('}', n)),
      '[ ]': n => 'int b[2];' + line4(`a = ${many('b[', n)}0${many(']', n)};`),
      'if in if': n => line4(many('if (a) {', n) + many('}', n)),
      'else if': n => line4('if (a) {}' + many(' else if (a) {}', n)),
      'do in do': n => line4(many('do ', n) + 'a = 1;' + many(' while (a);', n)),
      'switch in switch': n => line4(many('switch (a) { case 1: ', n) + many('}', n)),
      calls: n => line4(`a = ${many('f(', n)}1${many(')', n)};`),
      casts: n => line4(`a = ${many('(int)', n)}1;`),
      signs: n => line4(`a = ${many('- ', n)}1;`),
      choices: n => line4(`a = ${many('a ? 1 : ', n)}1;`),
      'a long sum': n => line4(`a = 1${many(' + 1', n)};`),
      'brackets with sums': n => line4(`a = ${many('(', n)}1${many(many(' + 1', 10) + ')', n)};`),
      'macros in macros': n => '#define F(x) x\n' + line4(`a = ${many('F(', n)}1${many(')', n)};`)
    };
  test('code with very many levels gives an error at its line', () => {
    for (const [name, make] of Object.entries(DEEP)) {
      ok(AS.cpp.compile(make(8)).ok, name + ' with 8 levels');
      const { ok: good, diagnostics } = AS.cpp.compile(make(name === 'brackets with sums' ? 300 : 10000));
      ok(!good && /too many levels|is too large/.test(diagnostics[0].message), `${name}: ${diagnostics[0]?.message}`);
      eq(diagnostics[0].line, name === 'macros in macros' ? 5 : 4, name);
    }
    const { diagnostics } = AS.cpp.compile(`int${many('*', 10000)} p;\nvoid setup() {}\nvoid loop() {}`);
    ok(diagnostics[0].message.includes('too many levels'), 'pointers');
  });
  // The largest number of levels that compiles, for each kind.
  const mostOf = make => {
    let low = 8,
      high = 1000;
    while (high - low > 1) {
      const n = (low + high) >> 1;
      if (AS.cpp.compile(make(n)).ok) low = n;
      else high = n;
    }
    return low;
  };
  test('code with the most levels also runs', () => {
    const kinds = {
      ...DEEP,
      'a sum of variables': n => line4(`a = 1${many(' + a', n)};`),
      'a product': n => line4(`a = 1${many(' * a', n)};`),
      'a text': n => line4(`String s = String("a")${many(' + "b"', n)};`),
      and: n => line4(`a = 1${many(' && a', n)};`),
      pointers: n => line4(`int *q = &a; a = ${many('*&', n)}a;`),
      'loops in loops': n => line4(many('for (int i = 0; i < 1; i++) ', n) + 'a++;'),
      structs: n => structs(n) + line4(`a = 1; Q${n - 1} q; q.a = 2;`)
    };
    for (const [name, make] of Object.entries(kinds)) {
      const most = mostOf(make),
        sim = run(make(most), 1);
      ok(most >= 40 || name === 'brackets with sums', `${name}: only ${most} levels`);
      ok(most < 340, `${name}: ${most} levels are too many for a browser with a small stack`);
      eq([sim.state, sim.problems().filter(p => p.severity === 'error')], ['running', []], `${name}, ${most} levels`);
      if (process.env.SHOW) console.log(`${name}: ${most}`);
    }
  });
  const structs = (n, more = '') =>
    Array.from({ length: n }, (_, i) => `struct Q${i} { int a; ${i ? `Q${i - 1} s${more};` : ''} };\n`).join('');
  test('structs in structs have a limit', () => {
    for (const [n, more] of [
      [400, ''],
      [400, '[1]'],
      [10000, '']
    ]) {
      const [first] = AS.cpp.compile(structs(n, more) + `Q${n - 1} q;\nvoid setup() {}\nvoid loop() {}`).diagnostics;
      ok(
        first.message.includes('too many levels') && first.line > 40 && first.line < 340,
        `${n}: line ${first.line} ${first.message}`
      );
    }
  });
  test('a fault of the compiler gives a normal message, and the console shows the real error', () => {
    const { parse } = AS.cpp,
      { error } = console,
      deep = () => deep();
    const faults = [
      [deep, 'too many levels'],
      [
        () => {
          throw Object.assign(new Error('too much recursion'), { name: 'InternalError' });
        },
        'too many levels'
      ],
      [() => new Array(-1), 'internal error'],
      [() => (1).toFixed(200), 'internal error'],
      [() => 'a'.repeat(-1), 'internal error'],
      [() => null.x, 'internal error']
    ];
    try {
      for (const [fault, says] of faults) {
        const shown = [];
        console.error = e => shown.push(e);
        AS.cpp.parse = fault;
        const { ok: good, program, diagnostics } = AS.cpp.compile('void setup() {}\nvoid loop() {}');
        ok(!good && !program && diagnostics.length === 1 && diagnostics[0].severity === 'error', 'one error');
        ok(diagnostics[0].message.includes(says), diagnostics[0].message);
        ok(shown.length === 1 && shown[0] instanceof Error && shown[0].stack, 'the console shows the real error');
      }
    } finally {
      AS.cpp.parse = parse;
      console.error = error;
    }
  });
  test('a struct that contains itself gives its own error at the field', () => {
    const code = field => `struct Node {\n  int v;\n  ${field}\n};\nNode n;\nvoid setup() {}\nvoid loop() {}\n`;
    for (const field of ['Node next;', 'Node next[2];', 'int a; Node b, c;']) {
      const [first] = AS.cpp.compile(code(field)).diagnostics;
      eq(
        [first?.line, first?.message, first?.hint],
        [3, "'Node' cannot contain itself", 'Use a pointer: Node* next;'.replace('next', /Node (\w+)/.exec(field)[1])]
      );
    }
    ok(AS.cpp.compile(code('Node* next;')).ok, 'a pointer');
    const [first] = AS.cpp.compile(code('static Node all;')).diagnostics;
    eq([first.line, first.message], [3, 'static fields are not supported']);
  });
  test('the error of too many levels shows at the line of the deepest part', () => {
    const code = n =>
        'int a;\nvoid setup() {\n' +
        many('if (a) {\n', 10) +
        `a = 1${many(' + a', n)};\n` +
        many('}\n', 10) +
        '}\nvoid loop() {}\n',
      lines = new Set();
    for (let n = 100; n < 520; n++) for (const d of AS.cpp.compile(code(n)).diagnostics) lines.add(d.line);
    eq([...lines], [13]);
  });
  test('100 blocks in blocks and a sum of 200 parts still compile', () => {
    ok(AS.cpp.compile(DEEP['{ }'](100)).ok);
    ok(AS.cpp.compile(DEEP['a long sum'](200)).ok);
    ok(AS.cpp.compile(DEEP['else if'](200)).ok);
  });
};
