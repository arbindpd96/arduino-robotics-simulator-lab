// The problem list: all messages, and the checks that need no running sketch.
import AS from '../../as.js';

AS.problemText = (function () {
  const ma = x => Math.round(x.ma) + ' mA',
    part = x => x.name || 'A part',
    pin = x => AS.pinName(x.pin);
  // code: [severity, message, fix]
  const T = {
    P_RAIL_SHORT: [
      'error',
      x =>
        x.which === '5V-3V3'
          ? '5V and 3.3V touch.'
          : `${x.which === '3V3' ? '3.3V' : '5V'} and GND touch. This is a short circuit.`,
      () => 'Remove the wire that connects them.'
    ],
    P_LED_NO_RESISTOR: [
      'error',
      x => `${part(x)} has no resistor.`,
      () => 'Put a 220 Ω resistor in series with the LED.'
    ],
    P_LED_HOT: [
      'warn',
      x => `${part(x)} gets ${ma(x)}. The limit is 20 mA.`,
      () => 'Use a larger resistor, for example 220 Ω.'
    ],
    P_LED_BURNED: [
      'error',
      x => `${part(x)} is burned. It got ${ma(x)}. The limit is 20 mA.`,
      () => 'Add a 220 Ω resistor in series. Then click Run to get a new LED.'
    ],
    P_LED_REVERSED: [
      'warn',
      x => `${part(x)} is the wrong way around.`,
      () => 'Turn the LED. The long leg (+) goes to the pin side.'
    ],
    P_SAME_ROW: [
      'warn',
      x => `Both legs of ${part(x)} are in the same row.`,
      () => 'Move one leg to a different row. The holes of one short row are connected.'
    ],
    P_TWO_IN_HOLE: [
      'warn',
      x => `Two leads are in the same hole: ${x.hole}.`,
      () => 'Move one of them. A real hole holds one lead.'
    ],
    P_NOT_CONNECTED: [
      'info',
      x => `${x.pins} of ${part(x)} ${x.many ? 'are' : 'is'} not connected.`,
      () => 'Add a wire, or move the part.'
    ],
    P_NO_POWER: ['warn', x => `${part(x)} has no power.`, x => `Connect ${x.vcc} to 5V and ${x.gnd} to GND.`],
    P_PIN_OVER: [
      'error',
      x => `Pin ${pin(x)} supplies ${ma(x)}. The limit is 40 mA. A real pin breaks.`,
      () => 'Add a resistor. For a motor, use a transistor or a motor driver.'
    ],
    P_PIN_FIGHT: [
      'error',
      x => `Pin ${pin(x)} is an output, but it connects directly to ${x.net || 'power'}.`,
      () => 'Remove this wire, or add a resistor.'
    ],
    P_PIN_HIGH: ['warn', x => `Pin ${pin(x)} supplies ${ma(x)}. Keep it below 20 mA.`, () => 'Use a larger resistor.'],
    P_PIN_SUM: [
      'error',
      x => `All pins together supply ${ma(x)}. The limit is 200 mA.`,
      () => 'Use fewer parts, or larger resistors.'
    ],
    P_USB_POWER: [
      'error',
      x => `The parts use ${ma(x)} from the 5V pin. USB supplies about 450 mA.`,
      () => 'Use a separate battery for motors and servos.'
    ],
    P_3V3_POWER: [
      'error',
      x => `The parts use ${ma(x)} from the 3.3V pin. The limit is 50 mA.`,
      () => 'Use the 5V pin for these parts.'
    ],
    P_FLOATING: [
      'warn',
      x => `Pin ${pin(x)} has no known voltage. Its value is random.`,
      () => 'Use INPUT_PULLUP, or add a 10 kΩ resistor to GND.'
    ],
    P_NO_PINMODE: [
      'warn',
      x => `The sketch writes to pin ${pin(x)}, but this pin is an input.`,
      x => `Add pinMode(${pin(x)}, OUTPUT); to setup().`
    ],
    P_NOT_PWM: [
      'warn',
      x => `Pin ${pin(x)} cannot do analogWrite. It is only on or off.`,
      () => 'Use pin 3, 5, 6, 9, 10 or 11.'
    ],
    P_TIMER_SERVO: [
      'warn',
      x => `The Servo library stops analogWrite on pin ${pin(x)}.`,
      () => 'Use pin 3, 5, 6 or 11 for analogWrite.'
    ],
    P_TIMER_TONE: [
      'warn',
      x => `tone() stops analogWrite on pin ${pin(x)}.`,
      () => 'Use pin 5, 6, 9 or 10 for analogWrite.'
    ],
    P_BAD_PIN: [
      'error',
      x => `${x.what}() uses pin ${x.pin}. The Uno has no pin ${x.pin}.`,
      () => 'Use a pin from 0 to 13, or A0 to A5.'
    ],
    P_BAD_ANALOG: ['error', x => `analogRead() uses pin ${x.pin}. This is not an analog pin.`, () => 'Use A0 to A5.'],
    P_BAD_INT: ['error', () => 'This pin has no interrupt.', () => 'Use pin 2 or pin 3: digitalPinToInterrupt(2)'],
    P_NO_SERIAL_BEGIN: [
      'warn',
      () => 'The sketch prints, but Serial.begin() is missing.',
      () => 'Add Serial.begin(9600); to setup().'
    ],
    P_BAUD: [
      'warn',
      x => `The sketch uses ${x.baud} baud, but the monitor uses ${x.monitor} baud.`,
      x => `Set the monitor to ${x.baud} baud.`
    ],
    P_SERIAL_PINS: [
      'warn',
      () => 'Something is connected to pin 0 or pin 1. Serial uses these pins.',
      () => 'Move the wire to a different pin.'
    ],
    P_PIN_EMPTY: [
      'info',
      x => `The sketch uses pin ${pin(x)}, but nothing is connected to it.`,
      () => 'Add a wire to this pin, or change the pin number in the sketch.'
    ],
    P_PIN_NO_CODE: [
      'info',
      x => `Something is connected to pin ${pin(x)}, but the sketch does not use this pin.`,
      () => 'Change the pin number in the sketch, or move the wire.'
    ],
    P_NO_FLYBACK: [
      'warn',
      x => `${part(x)} has no protection diode.`,
      () => 'Put a diode across the motor. The stripe goes to the battery + side.'
    ],
    P_NO_COMMON_GND: [
      'error',
      x => `${part(x)} and the Uno do not share GND.`,
      () => 'Connect the − side of the battery to GND of the Uno.'
    ],
    P_BAT_SHORT: ['error', x => `${part(x)} has a short circuit.`, () => 'Remove the wire between + and −.'],
    P_SERVO_POWER: [
      'warn',
      x => `${part(x)} gets a signal, but it has no power.`,
      () => 'Connect the red wire to 5V and the brown wire to GND.'
    ],
    P_SERVO_NOT_ATTACHED: [
      'warn',
      () => 'The sketch moves a servo that has no pin.',
      () => 'Call attach(pin) in setup().'
    ],
    P_I2C_NONE: [
      'error',
      x => `No device answers at I2C address 0x${(x.addr || 0).toString(16).toUpperCase()}.`,
      () => 'Connect SDA to A4 and SCL to A5. Check the power and the address.'
    ],
    P_STEP_ORDER: [
      'warn',
      x => `${part(x)} does not turn. Two opposite coils are on.`,
      () => 'Write the pins in this order: Stepper motor(2048, IN1, IN3, IN2, IN4);'
    ],
    P_STEP_SPEED: [
      'error',
      x => `setSpeed() gets ${x.rpm}. The speed must be more than 0, so the motor does not turn.`,
      () => 'Write setSpeed(10). To turn the motor back, use a negative number in step().'
    ],
    P_STEP_FAST: [
      'warn',
      x => `${part(x)} loses steps because ${x.off ? 'its coils go off too early' : 'the steps are too fast'}.`,
      x =>
        x.off
          ? 'Write delay(5); after step(). Then set the pins to LOW.'
          : 'Use setSpeed(10). The limit is approximately 15 turns per minute.'
    ],
    P_LCD_DARK: ['info', x => `The backlight of ${part(x)} is off.`, () => 'Call lcd.backlight(); in setup().'],
    P_OLED_BEGIN: [
      'warn',
      () => 'The sketch draws, but the screen did not start.',
      () => 'Call display.begin(SSD1306_SWITCHCAPVCC, 0x3C); in setup().'
    ],
    P_OLED_RAM: [
      'error',
      x => `There is too little RAM for the screen. It needs ${x.need} bytes.`,
      () => 'Make the arrays smaller. Use F("text") for long texts.'
    ],
    P_OLED_DISPLAY: [
      'warn',
      () => 'The sketch draws, but it never sends the pixels to the screen.',
      () => 'Call display.display(); after you draw.'
    ],
    P_OLED_COLOR: [
      'warn',
      () => 'The text on the screen has no color, so it does not show.',
      () => 'Call display.setTextColor(SSD1306_WHITE); before you print.'
    ],
    P_NEO_BEGIN: ['warn', () => 'The strip does not start.', () => 'Call begin() on the strip in setup().'],
    P_NEO_NONE: [
      'warn',
      x => `No NeoPixel strip is connected to pin ${pin(x)}.`,
      () => 'Connect DIN to this pin. Connect the strip to 5V and GND.'
    ],
    P_DHT_NONE: [
      'warn',
      x => `No DHT11 sensor answers on pin ${pin(x)}.`,
      () => 'Connect the data pin of the sensor. Connect it to 5V and GND. Call begin() in setup().'
    ],
    P_IR_NONE: [
      'warn',
      x => `No IR receiver answers on pin ${pin(x)}.`,
      () => 'Connect the leg OUT to this pin. Connect the receiver to 5V and GND.'
    ],
    P_IR_BEGIN: ['warn', () => 'The IR receiver does not start.', () => 'Call IrReceiver.begin(pin); in setup().'],
    P_IR_RESUME: [
      'warn',
      () => 'The sketch reads only one key of the remote control.',
      () => 'Call IrReceiver.resume(); after you use the command.'
    ],
    P_IR_TONE: [
      'warn',
      () => 'tone() stops the IR receiver, because both use timer 2.',
      () => 'Call noTone(), then IrReceiver.start();'
    ],
    P_IR_PWM: [
      'warn',
      x => `The IR receiver stops analogWrite on pin ${pin(x)}.`,
      () => 'Use pin 5, 6, 9 or 10 for analogWrite.'
    ],
    P_RES_HOT: [
      'warn',
      x => `${part(x)} gets too hot: ${x.w.toFixed(2)} W. The limit is 0.25 W.`,
      () => 'Use a larger resistance.'
    ],
    P_NPN_HOT: ['warn', x => `${part(x)} switches ${ma(x)}. The limit is 600 mA.`, () => 'Use a stronger transistor.'],
    P_CAP_REVERSED: [
      'error',
      x => `${part(x)} is the wrong way around. A real one can break.`,
      () => 'Turn the capacitor. The stripe marks the − leg.'
    ],
    P_TMP_REVERSED: [
      'error',
      x => `${part(x)} is the wrong way around. A real one gets very hot.`,
      () => 'Turn the sensor.'
    ],
    P_IC_PIN: [
      'warn',
      x => `Pin ${x.pinName} of ${part(x)} is not connected.`,
      x => `Connect ${x.pinName} to ${x.to}.`
    ],
    P_DIV_ZERO: ['warn', () => 'The sketch divides by zero.', () => 'Check the value with an if before you divide.'],
    P_SOLVER: [
      'warn',
      () => 'The simulator cannot calculate this circuit exactly.',
      () => 'Remove the last part that you added.'
    ],
    E_INDEX: [
      'error',
      x => `The index ${x.i} is outside ${x.name === 'pointer' ? 'the array' : `'${x.name}'`} (size ${x.n}).`,
      x => `Use an index from 0 to ${x.n - 1}. Check the limit of the loop.`
    ],
    E_NULL: [
      'error',
      () => 'The sketch uses a pointer that has no address.',
      () => 'Give the pointer an address before you use it.'
    ],
    E_STACK: [
      'error',
      () => 'The memory is full. A function calls itself too many times.',
      () => 'Add a condition that stops the function, or use a loop.'
    ],
    E_TEXT_END: ['error', () => 'A text has no end mark.', () => 'Make the char array one place larger than the text.'],
    E_TEXT_SIZE: [
      'error',
      x => `The text needs ${x.need} places, but the char array has ${x.n}.`,
      () => 'Make the char array larger.'
    ],
    E_INTERNAL: [
      'error',
      x => 'The simulator has an internal error: ' + x.text,
      () => 'Change the last line that you edited. Then click Run again.'
    ]
  };
  return function (code, x) {
    const t = T[code] || ['error', () => code, () => ''];
    return {
      code,
      severity: t[0],
      message: t[1](x || {}),
      fix: t[2](x || {}),
      source: code[0] === 'E' ? 'run' : 'circuit'
    };
  };
})();
AS.pinName = p => (p >= 14 ? 'A' + (p - 14) : String(p));

// Checks the wiring without a run. meta comes from the compiler and can be missing.
AS.lintCircuit = function (project, meta) {
  const out = [],
    nl = AS.netlist(project),
    G = AS.geom;
  const add = (code, x, refs) => out.push(Object.assign(AS.problemText(code, x), { refs: refs || [] }));
  const parts = project.parts.filter(p => !G.isSocket(p.kind));
  const net = (p, pin) => nl.netOf(p.id, pin);
  for (const which of nl.shorts) add('P_RAIL_SHORT', { which }, [{ net: nl.gnd }]);

  // What is on each net
  const on = new Map();
  const put = (n, x) => {
    if (!on.has(n)) on.set(n, []);
    on.get(n).push(x);
  };
  for (const p of parts) for (const q of AS.parts.get(p.kind).pins) put(net(p, q.name), { p, pin: q.name });
  const unoPins = new Map();
  if (nl.uno) for (let i = 0; i < 20; i++) unoPins.set(nl.netOf(nl.uno.id, AS.pinName(i)), i);
  const isSource = n =>
    unoPins.has(n) ||
    n === nl.v5 ||
    n === nl.v3 ||
    (on.get(n) || []).some(
      x =>
        (x.p.kind === '74hc595' && /^Q/.test(x.pin)) ||
        (x.p.kind === 'l293d' && /^OUT/.test(x.pin)) ||
        (x.p.kind === 'battery' && x.pin === 'P')
    );
  // Nets that we reach through resistors
  const through = start => {
    const seen = new Set([start]),
      q = [start];
    while (q.length) {
      const n = q.pop();
      if (nl.railOf(n) && n !== start) continue;
      for (const x of on.get(n) || [])
        if (x.p.kind === 'resistor') {
          const m = net(x.p, x.pin === 'A' ? 'B' : 'A');
          if (!seen.has(m)) {
            seen.add(m);
            q.push(m);
          }
        }
    }
    return seen;
  };

  // Two leads in one hole
  const used = new Map(),
    uno = nl.uno;
  const hole = (h, ref) => {
    const k = h.part + '.' + h.pin;
    if (used.has(k))
      add('P_TWO_IN_HOLE', { hole: (uno && h.part === uno.id ? 'pin ' : '') + h.pin }, [ref, used.get(k)]);
    else used.set(k, ref);
  };
  for (const l of nl.leads) hole(l.hole, { part: l.part, pin: l.pin });
  for (const w of project.wires)
    for (const e of [w.a, w.b]) {
      const p = nl.byId.get(e.part);
      if (p && G.isSocket(p.kind)) hole(e, { wire: w.id });
    }

  const POWER = {
    servo: ['VCC', 'GND'],
    sonar: ['VCC', 'GND'],
    pir: ['VCC', 'GND'],
    dht11: ['VCC', 'GND'],
    tmp36: ['VCC', 'GND'],
    lm35: ['VCC', 'GND'],
    soil: ['VCC', 'GND'],
    joystick: ['VCC', 'GND'],
    stepper: ['VCC', 'GND'],
    ds3231: ['VCC', 'GND'],
    'relay-module': ['VCC', 'GND'],
    'ir-receiver': ['VCC', 'GND'],
    lcd: ['VCC', 'GND'],
    oled: ['VCC', 'GND'],
    neopixel: ['VCC', 'GND'],
    '74hc595': ['VCC', 'GND'],
    l293d: ['VCC', 'GND'],
    robot: ['5V', 'GND']
  };
  for (const p of parts) {
    const d = AS.parts.get(p.kind),
      refs = [{ part: p.id }],
      x = { name: p.id };
    if (!d.pins.length) continue; // a note
    const lone = d.pins.filter(q => {
      const n = net(p, q.name);
      return (on.get(n) || []).length < 2 && !nl.railOf(n) && !unoPins.has(n);
    });
    const all = lone.length === d.pins.length;
    if (d.pins.length <= 4 && !all && p.kind !== 'button') {
      const n0 = net(p, d.pins[0].name);
      if (d.pins.length === 2 && net(p, d.pins[1].name) === n0) add('P_SAME_ROW', x, refs);
      else if (lone.length && !POWER[p.kind] && p.kind !== 'switch' && p.kind !== 'pot')
        add(
          'P_NOT_CONNECTED',
          { ...x, pins: lone.map(q => 'Leg ' + q.name).join(' and '), many: lone.length > 1 },
          refs
        );
    }
    if (p.kind === 'button' && net(p, '1a') === net(p, '2a')) add('P_SAME_ROW', x, refs);
    if (POWER[p.kind] && !all) {
      const [v, g] = POWER[p.kind],
        nv = net(p, v),
        ng = net(p, g);
      const okV =
        nv === nl.v5 ||
        (on.get(nv) || []).some(q => q.p.kind === 'battery') ||
        (['tmp36', 'oled', 'ir-receiver'].includes(p.kind) && nv === nl.v3) ||
        unoPins.has(nv);
      if (nv === nl.gnd && ng === nl.v5 && p.kind === 'tmp36') add('P_TMP_REVERSED', x, refs);
      else if (!okV || (ng !== nl.gnd && !(on.get(ng) || []).some(q => q.p.kind === 'battery')))
        add('P_NO_POWER', { ...x, vcc: v, gnd: g }, refs);
    }
    if (p.kind === 'led') {
      const a = net(p, 'A'),
        k = net(p, 'K');
      if (a !== k) {
        const src = n => isSource(n),
          sink = n => n === nl.gnd || unoPins.has(n);
        if (src(a) && sink(k)) add('P_LED_NO_RESISTOR', x, refs);
        else if (!src(a) || !sink(k)) {
          const ra = [...through(a)],
            rk = [...through(k)];
          if (rk.some(n => unoPins.has(n) || n === nl.v5) && ra.includes(nl.gnd) && !ra.some(n => isSource(n)))
            add('P_LED_REVERSED', x, refs);
        } else if (src(k) && a === nl.gnd) add('P_LED_REVERSED', x, refs);
      }
    }
    if (p.kind === 'motor') {
      const a = net(p, 'A'),
        b = net(p, 'B');
      const npn = [a, b].some(n => (on.get(n) || []).some(q => q.p.kind === 'npn' && q.pin === 'C'));
      const diode = parts.some(
        q =>
          q.kind === 'diode' && ((net(q, 'A') === a && net(q, 'K') === b) || (net(q, 'A') === b && net(q, 'K') === a))
      );
      if (npn && !diode) add('P_NO_FLYBACK', x, refs);
    }
    if (p.kind === 'battery' && !all) {
      const n = net(p, 'N'),
        q = net(p, 'P');
      if (n === q) add('P_BAT_SHORT', x, refs);
      else if (
        n !== nl.gnd &&
        (on.get(n) || []).length + (on.get(q) || []).length > 2 &&
        parts.some(r => ['npn', 'l293d'].includes(r.kind))
      )
        add('P_NO_COMMON_GND', x, refs);
    }
  }

  // A sketch that draws on the OLED display but never calls display()
  if (meta) {
    const O = 'Adafruit_SSD1306.',
      drawn = Object.keys(meta.calls).filter(f => f.startsWith(O) && /\.(draw|fill|print|write)/.test(f));
    if (drawn.length && !meta.calls[O + 'display'])
      add('P_OLED_DISPLAY', {}, [{ line: Math.min(...drawn.map(f => meta.calls[f][0].line)) }]);
    const text = drawn.filter(f => /\.(print|write)/.test(f));
    if (text.length && !meta.calls[O + 'setTextColor'])
      add('P_OLED_COLOR', {}, [{ line: Math.min(...text.map(f => meta.calls[f][0].line)) }]);
  }

  // Pins in the sketch compared with pins in the circuit
  if (meta && uno) {
    const usedPins = new Map();
    const IO = {
      digitalWrite: 1,
      digitalRead: 1,
      analogRead: 1,
      analogWrite: 1,
      tone: 1,
      pulseIn: 1,
      pinMode: 1,
      attach: 0
    };
    for (const f in meta.calls)
      if (IO[f] || f === 'Servo.attach')
        for (const c of meta.calls[f]) {
          let v = c.args[0];
          if (f === 'analogRead' && typeof v === 'number' && v < 6) v += 14;
          usedPins.set(typeof v === 'number' ? v : 'x', c.line);
        }
    const nameOnly = usedPins.has('x') || meta.libraries.length || meta.classes.length;
    const touched = new Set();
    const wired = i => {
      const pin = AS.pinName(i),
        n = nl.netOf(uno.id, pin);
      return (
        (on.get(n) || []).length > 0 ||
        nl.railOf(n) ||
        project.wires.some(w =>
          [w.a, w.b].some(e => nl.netOf(e.part, e.pin) === n && !(e.part === uno.id && G.strip('uno', e.pin) === pin))
        )
      );
    };
    for (let i = 0; i < 20; i++) if (wired(i)) touched.add(i);
    for (const [p, line] of usedPins)
      if (typeof p === 'number' && p !== 13 && p < 20 && !touched.has(p))
        add('P_PIN_EMPTY', { pin: p }, [{ line, uno: p }]);
    if (!nameOnly)
      for (const i of touched)
        if (!usedPins.has(i) && !(meta.usesSerial && i < 2)) add('P_PIN_NO_CODE', { pin: i }, [{ uno: i }]);
    if (meta.usesSerial && (touched.has(0) || touched.has(1)))
      add('P_SERIAL_PINS', {}, [{ uno: touched.has(0) ? 0 : 1 }]);
  }
  return out;
};
