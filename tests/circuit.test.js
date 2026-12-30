// The electrical model, the pins, time, interrupts and the debugger.
export default ({ AS, test, near, eq, ok, run }) => {
  const led = (props = {}, ohms = 220) =>
    AS.mk()
      .gnd()
      .wire('8', 'a19')
      .put('resistor', 'R1', 'c19', { ohms })
      .put('led', 'LED1', 'e23', props)
      .wire('a24', 'bn20');
  const HIGH8 = 'void setup() { pinMode(8, OUTPUT); digitalWrite(8, HIGH); } void loop() {}';
  const st = (s, id) => s.part(id).st;

  test('LED with 220 ohm', () => {
    const s = run(HIGH8, 300, led().done());
    near(st(s, 'LED1').i * 1000, ((5 - 1.8) / (220 + 25 + 10)) * 1000, 0.05, 'mA');
    eq(s.problems().length, 0, 'problems');
  });
  test('LM35: 0.01 V for each degree', () => {
    const p = AS.mk().power().put('lm35', 'LM1', 'e6', { temp: 30 }).to5V('a6').wire('A0', 'a7').toGnd('a8');
    const s = run('void setup() { Serial.begin(9600); Serial.println(analogRead(A0)); } void loop() {}', 200, p.done());
    near(+s.serial, (0.3 / 5) * 1024, 1, 'analogRead');
    eq(s.problems().length, 0, 'problems');
  });
  test('LED without resistor burns', () => {
    const s = run(HIGH8, 600, AS.mk().gnd().wire('8', 'a19').put('led', 'LED1', 'e19').wire('a20', 'bn20').done());
    ok(st(s, 'LED1').burned);
    ok(s.problems().some(p => p.code === 'P_LED_BURNED'));
  });
  test('LED the wrong way around', () => {
    const s = run(
      HIGH8,
      100,
      AS.mk()
        .gnd()
        .wire('8', 'a19')
        .put('resistor', 'R1', 'c19')
        .put('led', 'LED1', 'e24', {}, 180)
        .wire('a24', 'bn20')
        .done()
    );
    eq(st(s, 'LED1').b, 0);
    ok(s.problems().some(p => p.code === 'P_LED_REVERSED'));
  });
  test('short circuit blocks Run', () => {
    const s = new AS.Sim(AS.mk().wire('5V', 'GND1').done(HIGH8));
    ok(!s.start());
    eq(s.problems()[0].code, 'P_RAIL_SHORT');
  });
  test('voltage divider on A0', () => {
    const s = run(
      'void setup() { Serial.begin(9600); Serial.println(analogRead(A0)); } void loop() {}',
      100,
      AS.mk()
        .power()
        .put('pot', 'POT1', 'e5', { pos: 0.25 })
        .wire('a5', 'bn2')
        .wire('a9', 'bp5')
        .wire('a7', 'A0')
        .done()
    );
    near(parseInt(s.serial), 256, 3, 'analogRead');
  });
  test('pull-up and button', () => {
    const p = AS.mk().gnd().put('button', 'BTN1', 'f10', { bounce: false }).wire('2', 'a10').wire('a12', 'bn8').done();
    const s = run(
      'void setup() { pinMode(2, INPUT_PULLUP); Serial.begin(9600); } void loop() { Serial.print(digitalRead(2)); delay(100); }',
      250,
      p
    );
    s.press('BTN1', true);
    s.runFor(300);
    s.press('BTN1', false);
    s.runFor(200);
    ok(/^111000?11$/.test(s.serial), s.serial);
  });
  test('floating input is random', () => {
    const s = run(
      'void setup() { Serial.begin(9600); pinMode(2, INPUT); } void loop() { Serial.print(digitalRead(2)); delay(20); }',
      2000
    );
    ok(s.serial.includes('0') && s.serial.includes('1'));
  });
  test('PWM gives the average current', () => {
    const p = AS.mk()
      .gnd()
      .wire('9', 'a18')
      .put('resistor', 'R1', 'c18')
      .put('led', 'LED1', 'e22')
      .wire('a23', 'bn20')
      .done();
    const s = run('void setup() { analogWrite(9, 64); } void loop() {}', 300, p);
    near(st(s, 'LED1').i * 1000, (12.55 * 64) / 255, 0.1, 'mA');
  });
  test('PWM frequency', () => {
    const s = run('void setup() { pinMode(3, INPUT); analogWrite(5, 128); analogWrite(9, 128); } void loop() {}', 500);
    const f = i => {
      let n = 0;
      s.circuit.pins[i].trace.each(100000, (t, v) => {
        if (v > 2.5) n++;
      });
      return n / 0.4;
    };
    near(f(5), 976.6, 4);
    near(f(9), 490.2, 4);
  });
  test('capacitor charges', () => {
    const p = AS.mk()
      .gnd()
      .wire('8', 'a10')
      .put('resistor', 'R1', 'c10', { ohms: 10000 })
      .put('capacitor', 'C1', 'e14', { uf: 10 })
      .wire('a15', 'bn15')
      .done();
    const s = run(HIGH8, 100.3, p);
    near(st(s, 'C1').vc, 5 * (1 - Math.exp(-100 / 100.25)), 0.12, 'V after one time constant');
    s.runFor(1000);
    near(st(s, 'C1').vc, 5, 0.02);
  });
  test('transistor drives a motor', () => {
    const c = AS.mk()
      .gnd()
      .put('npn', 'Q1', 'e10')
      .wire('a10', 'bn8')
      .wire('5', 'a16')
      .put('resistor', 'R1', 'c16', { ohms: 1000 }, 180)
      .wire('c12', 'M1.B')
      .at('motor', 'M1', 36, 12)
      .at('battery', 'BAT1', 36, 26)
      .wire('BAT1.P', 'M1.A')
      .wire('BAT1.N', 'bn25');
    c.wire('d12', 'd11'); // wrong wire: joins base and collector
    const p = c.done();
    p.wires.pop();
    const r = p.parts.find(q => q.id === 'R1');
    r.x = 11;
    r.rot = 0;
    p.wires.find(w => w.a.pin === '5').b.pin = 'a15';
    const s = run('void setup() { pinMode(5, OUTPUT); digitalWrite(5, HIGH); } void loop() {}', 1500, p);
    ok(st(s, 'M1').rpm > 5000, 'rpm ' + st(s, 'M1').rpm);
    near(s.circuit.pins[5].ma, (5 - 0.65) / 1.075, 0.3, 'base mA');
    ok(s.problems().some(q => q.code === 'P_NO_FLYBACK'));
  });
  test('motor on a pin is too much', () => {
    const s = run(HIGH8, 400, AS.mk().at('motor', 'M1', 36, 12).wire('8', 'M1.A').wire('M1.B', 'GND1').done());
    ok(s.problems().some(p => p.code === 'P_PIN_OVER'));
  });
  test('output pin on GND', () => {
    const s = run(HIGH8, 400, AS.mk().wire('8', 'GND1').done());
    ok(s.problems().some(p => p.code === 'P_PIN_FIGHT'));
  });

  test('delay and millis', () => {
    const s = run(
      'void setup() { Serial.begin(115200); delay(250); Serial.println(millis()); delayMicroseconds(500); Serial.println(micros() / 100 * 100); } void loop() {}',
      400
    );
    const [a, b] = s.serial.split('\r\n');
    near(+a, 250, 1);
    near(+b, 250600, 150);
  });
  test('Serial waits when its buffer is full', () => {
    const s = run(
      'void setup() { Serial.begin(9600); for (int i = 0; i < 200; i++) Serial.print("x"); Serial.print(millis()); } void loop() {}',
      1000
    );
    near(+s.serial.replace(/x/g, ''), (137 * 10) / 9.6, 4);
  });
  test('Serial input', () => {
    const s = run(
      "void setup() { Serial.begin(9600); } void loop() { if (Serial.available()) { int v = Serial.parseInt(); Serial.println(v * 2); Serial.readStringUntil('\\n'); } }",
      50
    );
    s.serialSend('21\n');
    s.runFor(300);
    s.serialSend('-4\n');
    s.runFor(300);
    eq(s.serial, '42\r\n-8\r\n');
  });
  test('interrupt runs during delay', () => {
    const p = AS.mk().gnd().put('button', 'BTN1', 'f10', { bounce: false }).wire('2', 'a10').wire('a12', 'bn8').done();
    const s = run(
      'volatile int n = 0; void hit() { n++; } void setup() { pinMode(2, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(2), hit, FALLING); Serial.begin(9600); } void loop() { delay(1000); Serial.println(n); }',
      100,
      p
    );
    for (let i = 0; i < 3; i++) {
      s.press('BTN1', true);
      s.runFor(100);
      s.press('BTN1', false);
      s.runFor(100);
    }
    s.runFor(500);
    eq(s.serial, '3\r\n');
  });
  test('an interrupt with LOW repeats while the pin is low, and the sketch goes on', () => {
    const p = AS.mk().gnd().put('button', 'BTN1', 'f10', { bounce: false }).wire('2', 'a10').wire('a12', 'bn8').done(),
      number = (s, name) => +s.debugInfo().globals.find(g => g.name === name).text;
    const s = run(
      'volatile long n = 0; long turns = 0; void hit() { n++; } void setup() { pinMode(2, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(2), hit, LOW); } void loop() { delay(10); turns++; }',
      100,
      p
    );
    eq(number(s, 'n'), 0);
    s.press('BTN1', true);
    s.runFor(100);
    const low = number(s, 'n'),
      turns = number(s, 'turns');
    ok(low > 1000, `only ${low} calls`);
    ok(turns > 12, `the loop stops: ${turns} turns`);
    s.press('BTN1', false);
    s.runFor(100);
    ok(number(s, 'n') <= low + 1, 'the calls continue on a high pin');
  });
  test('an interrupt with LOW starts on a pin that is low, waits for interrupts() and stops with detachInterrupt()', () => {
    const p = AS.mk().gnd().wire('2', 'bn8').done(),
      s = run(
        'volatile int n = 0; void hit() { n++; if (n == 3) detachInterrupt(0); } void setup() { Serial.begin(9600); noInterrupts(); attachInterrupt(0, hit, LOW); delayMicroseconds(500); Serial.println(n); interrupts(); delay(5); Serial.println(n); } void loop() { }',
        100,
        p
      );
    eq(s.serial, '0\r\n3\r\n');
  });
  const lowOn2 = (setup, rest = '') =>
      run(
        `volatile long n = 0; volatile unsigned long first = 0; void hit() { if (!n) first = micros(); n++; } ${rest} void setup() { Serial.begin(9600); pinMode(4, OUTPUT); digitalWrite(4, HIGH); attachInterrupt(digitalPinToInterrupt(2), hit, LOW); ${setup} } void loop() { }`,
        200,
        AS.mk().wire('4', '2').done()
      ).serial,
    numbers = text => text.trim().split(/\s+/).map(Number);
  test('an interrupt with LOW sees a short pulse of the sketch', () => {
    const [calls] = numbers(lowOn2('digitalWrite(4, LOW); digitalWrite(4, HIGH); delay(5); Serial.println(n);'));
    ok(calls >= 1 && calls <= 3, `${calls} calls`);
  });
  test('an interrupt with LOW repeats from the start of a delay', () => {
    const [wait, calls] = numbers(
      lowOn2(
        'unsigned long start = micros(); digitalWrite(4, LOW); delay(5); digitalWrite(4, HIGH); Serial.println(first - start); Serial.println(n);'
      )
    );
    ok(wait < 50, `the first call is ${wait} microseconds late`);
    ok(calls > 200, `only ${calls} calls`);
  });
  test('an interrupt with LOW does not keep a pulse while the interrupts are off', () => {
    eq(
      lowOn2('noInterrupts(); digitalWrite(4, LOW); digitalWrite(4, HIGH); interrupts(); delay(5); Serial.println(n);'),
      '0\r\n'
    );
  });
  test('a change from LOW to FALLING gives one call for each edge', () => {
    eq(
      lowOn2(
        'attachInterrupt(digitalPinToInterrupt(2), hit, FALLING); digitalWrite(4, LOW); delay(5); digitalWrite(4, HIGH); delay(1); digitalWrite(4, LOW); delay(5); Serial.println(n);'
      ),
      '2\r\n'
    );
  });
  test('with LOW on two pins, pin 2 goes first', () => {
    const s = run(
      'volatile long a = 0, b = 0; void two() { a++; if (a == 20) detachInterrupt(0); } void three() { b++; } void setup() { Serial.begin(9600); noInterrupts(); attachInterrupt(0, two, LOW); attachInterrupt(1, three, LOW); interrupts(); while (a < 20) { } long early = b; delay(5); Serial.println(early); Serial.println(b > 100); }  void loop() { }',
      400,
      AS.mk().gnd().wire('2', 'bn8').wire('3', 'bn9').done()
    );
    const [early, later] = numbers(s.serial);
    ok(early <= 2, `${early} calls of pin 3 before pin 2 ends`);
    eq(later, 1);
  });
  test('button bounces', () => {
    const p = AS.mk().gnd().put('button', 'BTN1', 'f10').wire('2', 'a10').wire('a12', 'bn8').done();
    const s = run(
      'volatile int n = 0; void hit() { n++; } void setup() { pinMode(2, INPUT_PULLUP); attachInterrupt(0, hit, FALLING); } void loop() { }',
      50,
      p
    );
    s.press('BTN1', true);
    s.runFor(50);
    ok(s.debugInfo().globals[0].text > 1);
  });
  test('PWM pin measured with pulseIn', () => {
    const s = run(
      'void setup() { Serial.begin(9600); analogWrite(5, 64); delay(5); Serial.println(pulseIn(3, HIGH)); } void loop() {}',
      200,
      AS.mk().wire('5', '3').done()
    );
    near(parseInt(s.serial), 257, 6);
  });

  test('servo', () => {
    const s = run(
      '#include <Servo.h>\nServo a; void setup() { a.attach(9); a.write(150); } void loop() {}',
      800,
      AS.mk().at('servo', 'S1', 36, 16).wire('S1.GND', 'GND1').wire('S1.VCC', '5V').wire('S1.SIG', '9').done()
    );
    near(st(s, 'S1').angle, 150, 1);
  });
  test('distance sensor', () => {
    const s = run(
      'void setup() { Serial.begin(9600); pinMode(12, OUTPUT); pinMode(11, INPUT); digitalWrite(12, LOW); delayMicroseconds(2); digitalWrite(12, HIGH); delayMicroseconds(10); digitalWrite(12, LOW); Serial.println(pulseIn(11, HIGH)); } void loop() {}',
      200,
      AS.mk()
        .put('sonar', 'S1', 'j10', { cm: 50 })
        .wire('h10', '5V')
        .wire('h13', 'GND1')
        .wire('h11', '12')
        .wire('h12', '11')
        .done()
    );
    near(parseInt(s.serial), 2915, 15);
  });
  test('LCD', () => {
    const s = run(
      '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2); void setup() { lcd.init(); lcd.backlight(); lcd.print("Hello"); lcd.setCursor(3, 1); lcd.print(42); } void loop() {}',
      300,
      AS.mk()
        .at('lcd', 'LCD1', 36, 5)
        .wire('LCD1.GND', 'GND1')
        .wire('LCD1.VCC', '5V')
        .wire('LCD1.SDA', 'A4')
        .wire('LCD1.SCL', 'A5')
        .done()
    );
    const P = s.part('LCD1');
    eq(P.def.row(P, 0).trim(), 'Hello');
    eq(P.def.row(P, 1), '   42           ');
    eq(
      s.problems().length,
      0,
      s
        .problems()
        .map(p => p.message)
        .join()
    );
  });
  test('a wire between two pins connects both pins', () => {
    const code =
      'void setup() { pinMode(4, OUTPUT); pinMode(2, INPUT); } void loop() { digitalWrite(4, digitalRead(2)); }';
    const empty = p =>
      AS.lintCircuit(p.done(code), AS.cpp.compile(code).meta)
        .filter(q => q.code === 'P_PIN_EMPTY')
        .map(q => q.refs[0].uno);
    eq(empty(AS.mk().wire('4', '2')), [], 'pin 4 to pin 2');
    eq(empty(AS.mk().wire('4', 'a5').wire('b5', '2')), [], 'through the breadboard');
    eq(empty(AS.mk().wire('4', 'RESET').wire('2', 'GND1')), [], 'RESET and GND');
    eq(empty(AS.mk().wire('4', '4')), [4, 2], 'pin 4 to pin 4');
    eq(empty(AS.mk().wire('4', '7')), [2], 'pin 4 to pin 7');
    eq(empty(AS.mk()), [4, 2], 'no wire');
  });
  test('SDA is the same pin as A4, so a wire between them connects nothing', () => {
    const { meta } = AS.cpp.compile('void setup() {} void loop() { analogRead(A4); }'),
      found = p => AS.lintCircuit(p.done(''), meta).map(q => [q.code, q.refs[0].uno]);
    eq(found(AS.mk().wire('A4', 'SDA')), [['P_PIN_EMPTY', 18]], 'A4 to SDA');
    eq(found(AS.mk().wire('A4', 'A5')), [['P_PIN_NO_CODE', 19]], 'A4 to A5');
  });
  test('a wire between two pins shows a pin with no code and the pins of Serial', () => {
    const found = (p, code) =>
      AS.lintCircuit(p.done(code), AS.cpp.compile(code).meta).map(q => [q.code, q.refs[0].uno]);
    const out = 'void setup() { pinMode(4, OUTPUT); } void loop() {}',
      serial = 'void setup() { Serial.begin(9600); } void loop() {}';
    eq(found(AS.mk().wire('4', '7'), out), [['P_PIN_NO_CODE', 7]], 'pin 4 to pin 7');
    eq(found(AS.mk().wire('0', '1'), serial), [['P_SERIAL_PINS', 0]], 'pin 0 to pin 1');
    eq(found(AS.mk(), serial), [], 'no wire');
  });
  test('LCD that is not connected', () => {
    const s = run(
      '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2); void setup() { lcd.init(); } void loop() {}'
    );
    ok(s.problems().some(p => p.code === 'P_I2C_NONE'));
  });
  test('buzzer frequency', () => {
    const s = run(
      'void setup() { tone(7, 440); } void loop() {}',
      200,
      AS.mk().gnd().put('buzzer', 'B1', 'e20').wire('7', 'a20').wire('a23', 'bn22').done()
    );
    near(st(s, 'B1').f, 440, 3);
  });
  test('shift register', () => {
    const c = AS.mk()
      .power()
      .put('74hc595', 'IC1', 'f10')
      .wire('j10', 'tp8')
      .wire('tp1', 'bp1')
      .wire('j13', 'tn11')
      .wire('tn1', 'bn1')
      .wire('j16', 'tp12')
      .wire('a17', 'bn15')
      .wire('j12', '11')
      .wire('j14', '12')
      .wire('j15', '13');
    const s = run(
      'void setup() { pinMode(11, OUTPUT); pinMode(12, OUTPUT); pinMode(13, OUTPUT); digitalWrite(12, LOW); shiftOut(11, 13, MSBFIRST, 0xA5); digitalWrite(12, HIGH); } void loop() {}',
      50,
      c.done()
    );
    eq(st(s, 'IC1').out, 0xa5);
    near(s.circuit.P.get('IC1').net.Q0.v, 5, 0.1);
    near(s.circuit.P.get('IC1').net.Q1.v, 0, 0.1);
  });
  test('robot drives and measures', () => {
    const w = AS.mk().at('robot', 'BOT1', 36, 6, { map: 'empty', uneven: false });
    [
      ['5V', '5V'],
      ['GND', 'GND1'],
      ['ENA', '5'],
      ['IN1', '7'],
      ['IN2', '8'],
      ['IN3', '9'],
      ['IN4', '10'],
      ['ENB', '6']
    ].forEach(([a, b]) => w.wire('BOT1.' + a, b));
    const s = run(
      'void setup() { for (int p = 5; p <= 10; p++) pinMode(p, OUTPUT); digitalWrite(7, HIGH); digitalWrite(9, HIGH); analogWrite(5, 200); analogWrite(6, 200); } void loop() {}',
      2000,
      w.done()
    );
    const r = st(s, 'BOT1');
    ok(r.path > 0.4, 'path ' + r.path);
    near(r.y, 0.75, 0.001);
  });

  test('breakpoint and steps', () => {
    const s = new AS.Sim(
      AS.mk().done(
        'int n = 0;\nvoid add() {\n  n++;\n  n += 2;\n}\nvoid setup() {\n}\nvoid loop() {\n  int k = n;\n  add();\n  delay(10);\n}\n'
      )
    );
    s.setBreakpoints([10]);
    s.start();
    s.runFor(50);
    eq(s.state, 'paused');
    let d = s.debugInfo();
    eq(d.line, 10);
    eq(d.stack[0].vars, [{ name: 'k', type: 'int', text: '0' }]);
    s.step('into');
    s.runFor(50);
    eq(s.debugInfo().line, 3);
    eq(
      s.debugInfo().stack.map(f => f.fn),
      ['add', 'loop']
    );
    s.step('over');
    s.runFor(50);
    eq(s.debugInfo().line, 4);
    s.step('out');
    s.runFor(50);
    eq(s.debugInfo().line, 11);
    eq(s.debugInfo().globals[0].text, '3');
    s.resume();
    s.runFor(50);
    eq(s.debugInfo().line, 10);
    s.step('over');
    s.runFor(50);
    eq(s.debugInfo().line, 11);
    s.setBreakpoints([]);
    s.resume();
    s.runFor(50);
    eq(s.state, 'running');
  });
  test('change the circuit during a run', () => {
    const p = led().done(),
      s = run(HIGH8, 200, p);
    const q = JSON.parse(JSON.stringify(p));
    q.parts.find(x => x.id === 'R1').props.ohms = 1000;
    s.update(q);
    s.runFor(200);
    near(st(s, 'LED1').i * 1000, 3.09, 0.05);
  });
  test('speed', () => {
    const p = AS.mk().gnd();
    [9, 10, 11].forEach((pin, i) =>
      p
        .wire(String(pin), 'a' + (3 + i * 8))
        .put('resistor', 'R' + i, 'c' + (3 + i * 8))
        .put('led', 'L' + i, 'e' + (7 + i * 8))
        .wire('a' + (8 + i * 8), 'bn' + (6 + i * 5))
    );
    const t = Date.now();
    run(
      'void setup() {} void loop() { for (int i = 0; i < 255; i++) { analogWrite(9, i); analogWrite(10, 255 - i); analogWrite(11, i / 2); delay(2); } }',
      5000,
      p.done()
    );
    const ms = Date.now() - t;
    ok(ms < 2500, `5 s took ${ms} ms`);
  });

  test('a buzzer with no way to GND makes no sound', () => {
    const p = AS.lessons.find(l => l.id === 'L12').solution(),
      heard = project => {
        const s = new AS.Sim(project);
        s.start();
        s.runFor(100);
        return s.part('BZ1').st.f;
      };
    ok(heard(structuredClone(p)) > 200, 'the answer makes a sound');
    p.wires = p.wires.filter(w => w.a.pin !== 'GND3');
    ok(!heard(p), 'no GND, no sound');
  });
};
