// The Arduino functions, constants and library classes that a sketch can use.
// The editor uses the same table for its completion list.
import AS from '../../as.js';

AS.cpp.builtins = (function () {
  const T = AS.cpp.T;
  const TY = {
    void: T.void,
    int: T.int,
    'unsigned int': T.uint,
    long: T.long,
    'unsigned long': T.ulong,
    float: T.float,
    bool: T.bool,
    byte: T.byte,
    char: T.char,
    String: T.String,
    'char*': T.ptr(T.char),
    'const char*': T.ptr(T.konst(T.char)),
    'byte*': T.ptr(T.byte),
    'const byte*': T.ptr(T.konst(T.byte)),
    'int*': T.ptr(T.int),
    'unsigned int*': T.ptr(T.uint),
    'TwoWire*': T.ptr({ k: 'lib', n: 'TwoWire' }),
    'void*': { k: 'ptr', to: T.void },
    any: { k: 'any', n: 'value' }
  };
  function sig(s) {
    const m = /^(.+?)\s*\b(\w+)\((.*)\)$/.exec(s);
    if (!m) throw new Error('bad signature ' + s);
    const params = m[3].trim()
      ? m[3].split(',').map(a => {
          const q = /^\s*(.+?)\s*\b(\w+)(?:\s*=\s*(.+?))?\s*$/.exec(a);
          const ty = TY[q[1].trim()];
          if (!ty) throw new Error('bad type in ' + s);
          return { ty, name: q[2], def: q[3] === undefined ? undefined : +q[3] };
        })
      : [];
    return { name: m[2], ret: TY[m[1].trim()], params, sig: s };
  }

  // These tables have no names of their own, so a sketch can use a name such as toString.
  const table = () => Object.create(null),
    fns = table(),
    consts = table(),
    libs = table();
  // Flags: y = the function takes simulated time (generator), s = the compiler has special code for it.
  function F(s, cost, doc, flags = '') {
    const f = sig(s);
    f.cost = cost;
    f.doc = doc;
    f.y = flags.includes('y');
    f.special = flags.includes('s');
    fns[f.name] = f;
  }
  F('void pinMode(int pin, int mode)', 3, 'Sets a pin to INPUT, OUTPUT or INPUT_PULLUP.');
  F('void digitalWrite(int pin, int value)', 3.4, 'Sets an output pin to HIGH (5 V) or LOW (0 V).');
  F('int digitalRead(int pin)', 3, 'Reads a pin. The result is HIGH or LOW.');
  F('int analogRead(int pin)', 112, 'Measures the voltage on A0 to A5. The result is 0 to 1023.');
  F('void analogWrite(int pin, int value)', 6, 'Sends PWM to pin 3, 5, 6, 9, 10 or 11. The value is 0 to 255.');
  F('void analogReference(int type)', 1, 'Selects the reference voltage. The simulator always uses 5 V.');
  F('void delay(unsigned long ms)', 1, 'Stops the sketch for a number of milliseconds.', 'y');
  F('void delayMicroseconds(unsigned int us)', 0.5, 'Stops the sketch for a number of microseconds.', 'y');
  F('unsigned long millis()', 1.5, 'Gives the milliseconds since the board started.');
  F('unsigned long micros()', 3, 'Gives the microseconds since the board started.');
  F(
    'unsigned long pulseIn(int pin, int value, unsigned long timeout = 1000000)',
    2,
    'Measures the length of a pulse in microseconds.',
    'y'
  );
  F('void tone(int pin, unsigned int frequency, unsigned long duration = 0)', 8, 'Makes a square wave for a buzzer.');
  F('void noTone(int pin)', 4, 'Stops the tone on a pin.');
  F(
    'void shiftOut(int dataPin, int clockPin, int bitOrder, byte value)',
    2,
    'Sends one byte to a shift register, bit by bit.',
    'y'
  );
  F('byte shiftIn(int dataPin, int clockPin, int bitOrder)', 2, 'Reads one byte, bit by bit.', 'y');
  F('int digitalPinToInterrupt(int pin)', 0.1, 'Gives the interrupt number for pin 2 or pin 3.');
  F(
    'void attachInterrupt(int interrupt, any function, int mode)',
    3,
    'Calls a function when a pin changes. Modes: RISING, FALLING, CHANGE. With LOW, it repeats while the pin is low.',
    's'
  );
  F('void detachInterrupt(int interrupt)', 2, 'Stops an interrupt.');
  F('void interrupts()', 0.1, 'Lets interrupts occur again.');
  F('void noInterrupts()', 0.1, 'Blocks interrupts for a short time.');
  F('void sei()', 0.1, 'The same as interrupts().');
  F('void cli()', 0.1, 'The same as noInterrupts().');
  F('long random(long min, long max = 0)', 90, 'Gives a random number. random(6) gives 0 to 5.', 's');
  F('void randomSeed(unsigned long seed)', 2, 'Sets the start point for random().');
  F(
    'long map(long value, long fromLow, long fromHigh, long toLow, long toHigh)',
    45,
    'Changes a number from one range to a different range.'
  );
  F('any constrain(any value, any low, any high)', 1, 'Keeps a number between two limits.', 's');
  F('any min(any a, any b)', 0.5, 'Gives the smaller number.', 's');
  F('any max(any a, any b)', 0.5, 'Gives the larger number.', 's');
  F('any abs(any x)', 0.5, 'Removes the minus sign.', 's');
  F('any sq(any x)', 1, 'Gives x times x.', 's');
  F('long round(any x)', 6, 'Gives the nearest whole number.', 's');
  F('float sqrt(float x)', 30, 'Gives the square root.');
  F('float pow(float base, float exponent)', 250, 'Gives base to the power of exponent.');
  F('float sin(float radians)', 110, 'Gives the sine.');
  F('float cos(float radians)', 110, 'Gives the cosine.');
  F('float tan(float radians)', 130, 'Gives the tangent.');
  F('float atan(float x)', 130, 'Gives the arc tangent.');
  F('float atan2(float y, float x)', 150, 'Gives the angle of a point.');
  F('float asin(float x)', 150, 'Gives the arc sine.');
  F('float acos(float x)', 150, 'Gives the arc cosine.');
  F('float exp(float x)', 150, 'Gives e to the power of x.');
  F('float log(float x)', 150, 'Gives the natural logarithm.');
  F('float log10(float x)', 160, 'Gives the logarithm with base 10.');
  F('float floor(float x)', 8, 'Gives the whole number below x.');
  F('float ceil(float x)', 8, 'Gives the whole number above x.');
  F('float fabs(float x)', 1, 'Removes the minus sign from a float.');
  F('float fmod(float x, float y)', 40, 'Gives the remainder of x / y.');
  F('float radians(float degrees)', 9, 'Changes degrees to radians.');
  F('float degrees(float radians)', 9, 'Changes radians to degrees.');
  F('bool isnan(float x)', 0.5, 'Is true when a float is not a number. A failed DHT read gives this.');
  F('bool isinf(float x)', 0.5, 'Is true when a float is infinite.');
  F('int bitRead(unsigned long x, int n)', 1, 'Reads bit n of a number. Bit 0 is on the right.');
  F('void bitWrite(any x, int n, int b)', 1.5, 'Changes bit n of a variable to b.', 's');
  F('void bitSet(any x, int n)', 1, 'Changes bit n of a variable to 1.', 's');
  F('void bitClear(any x, int n)', 1, 'Changes bit n of a variable to 0.', 's');
  F('void bitToggle(any x, int n)', 1, 'Changes bit n of a variable to the opposite value.', 's');
  F('unsigned long bit(int n)', 1, 'Gives a number with only bit n set.');
  F('byte lowByte(unsigned long x)', 0.2, 'Gives the right 8 bits.');
  F('byte highByte(unsigned long x)', 0.2, 'Gives the next 8 bits.');
  F('bool isDigit(int c)', 0.5, 'Is true for 0 to 9.');
  F('bool isAlpha(int c)', 0.5, 'Is true for letters.');
  F('bool isAlphaNumeric(int c)', 0.5, 'Is true for letters and digits.');
  F('bool isSpace(int c)', 0.5, 'Is true for spaces and new lines.');
  F('bool isWhitespace(int c)', 0.5, 'Is true for spaces and tabs.');
  F('bool isUpperCase(int c)', 0.5, 'Is true for capital letters.');
  F('bool isLowerCase(int c)', 0.5, 'Is true for small letters.');
  F('bool isPunct(int c)', 0.5, 'Is true for punctuation characters.');
  F('int toupper(int c)', 0.5, 'Gives the capital letter.');
  F('int tolower(int c)', 0.5, 'Gives the small letter.');
  F('unsigned int strlen(const char* text)', 3, 'Gives the length of a text.');
  F('int strcmp(const char* a, const char* b)', 4, 'Compares two texts. The result is 0 when they are equal.');
  F('int strncmp(const char* a, const char* b, unsigned int n)', 4, 'Compares the first n characters of two texts.');
  F('char* strcpy(char* to, const char* from)', 4, 'Copies a text.');
  F('char* strncpy(char* to, const char* from, unsigned int n)', 4, 'Copies up to n characters.');
  F('char* strcat(char* to, const char* from)', 4, 'Adds a text to the end of a text.');
  F('int atoi(const char* text)', 10, 'Changes text to an int.');
  F('long atol(const char* text)', 15, 'Changes text to a long.');
  F('float atof(const char* text)', 60, 'Changes text to a float.');
  F('char* itoa(int value, char* buffer, int base)', 40, 'Changes a number to text.');
  F('char* dtostrf(float value, int width, int digits, char* buffer)', 150, 'Changes a float to text.');
  F(
    'int sprintf(char* buffer, const char* format)',
    80,
    'Writes formatted text to a buffer. The Uno does not support %f here.',
    's'
  );
  F(
    'int snprintf(char* buffer, unsigned int size, const char* format)',
    80,
    'Writes formatted text to a buffer with a size limit.',
    's'
  );

  const C = (name, v, ty, doc) => {
    consts[name] = { v, ty: ty || T.int, doc: doc || '' };
  };
  C('HIGH', 1, 0, '5 V on a pin.');
  C('LOW', 0, 0, '0 V on a pin.');
  C('INPUT', 0, 0, 'The pin reads a voltage.');
  C('OUTPUT', 1, 0, 'The pin supplies a voltage.');
  C('INPUT_PULLUP', 2, 0, 'The pin reads a voltage and has an internal resistor to 5 V.');
  C('LED_BUILTIN', 13, 0, 'The LED on the board. It is on pin 13.');
  for (let i = 0; i < 6; i++) C('A' + i, 14 + i, 0, 'Analog input ' + i + '.');
  C('SDA', 18);
  C('SCL', 19);
  C('CHANGE', 1);
  C('FALLING', 2);
  C('RISING', 3);
  C('LSBFIRST', 0);
  C('MSBFIRST', 1);
  C('DEC', 10);
  C('HEX', 16);
  C('OCT', 8);
  C('BIN', 2);
  C('DEFAULT', 1);
  C('INTERNAL', 3);
  C('EXTERNAL', 0);
  C('PI', Math.PI, T.float);
  C('HALF_PI', Math.PI / 2, T.float);
  C('TWO_PI', Math.PI * 2, T.float);
  C('M_PI', Math.PI, T.float);
  C('DEG_TO_RAD', Math.PI / 180, T.float);
  C('RAD_TO_DEG', 180 / Math.PI, T.float);
  C('INT_MAX', 32767);
  C('INT_MIN', -32768);
  C('LONG_MAX', 2147483647, T.long);
  C('ULONG_MAX', 4294967295, T.ulong);
  C('UINT_MAX', 65535, T.uint);
  C('NAN', NaN, T.float);
  const need = (h, names) => {
    for (const [n, v, ty] of names) {
      C(n, v, ty);
      consts[n].header = h;
    }
  };
  need('DHT.h', [
    ['DHT11', 11],
    ['DHT22', 22],
    ['DHT21', 21],
    ['AM2302', 22]
  ]);
  need('Keypad.h', [
    ['NO_KEY', 0, T.char],
    ['IDLE', 0],
    ['PRESSED', 1],
    ['HOLD', 2],
    ['RELEASED', 3]
  ]);
  F('char* makeKeymap(any keys)', 0.5, 'Changes the table of keys for the Keypad library.', 's');
  need('IRremote.hpp', [
    ['ENABLE_LED_FEEDBACK', 1, T.bool],
    ['DISABLE_LED_FEEDBACK', 0, T.bool],
    ['IRDATA_FLAGS_EMPTY', 0],
    ['IRDATA_FLAGS_IS_REPEAT', 1],
    ['UNKNOWN', 0],
    ['NEC', 7]
  ]);
  need('Adafruit_NeoPixel.h', [
    ['NEO_GRB', 82],
    ['NEO_RGB', 6],
    ['NEO_RGBW', 24],
    ['NEO_GRBW', 210],
    ['NEO_KHZ800', 0],
    ['NEO_KHZ400', 256]
  ]);

  need('Adafruit_SSD1306.h', [
    ['SSD1306_BLACK', 0],
    ['SSD1306_WHITE', 1],
    ['SSD1306_INVERSE', 2],
    ['BLACK', 0],
    ['WHITE', 1],
    ['INVERSE', 2],
    ['SSD1306_EXTERNALVCC', 1],
    ['SSD1306_SWITCHCAPVCC', 2]
  ]);

  // Library classes. A leading * marks a method that takes simulated time.
  function L(name, o) {
    const m = table();
    for (const s of o.methods) {
      const y = s[0].startsWith('*');
      const f = sig(y ? s[0].slice(1) : s[0]);
      f.cost = s[1];
      f.doc = s[2];
      f.y = y;
      m[f.name] = f;
    }
    libs[name] = {
      name,
      header: o.header,
      types: o.types,
      otherHeaders: o.otherHeaders || [],
      fields: Object.assign(table(), o.fields),
      install: o.install,
      ctor: o.ctor ? sig('void c(' + o.ctor + ')').params : [],
      m,
      print: !!o.print,
      global: o.global,
      statics: o.statics || [],
      copyable: !!o.copyable,
      names: Object.assign(table(), o.names),
      otherCtors: (o.otherCtors || []).map(a => sig('void c(' + a + ')').params),
      ramBytes: o.ramBytes || 0,
      includes: o.includes || []
    };
    if (o.copyable) TY[name] = { k: 'lib', n: name, lib: libs[name] };
  }
  L('HardwareSerial', {
    global: 'Serial',
    print: true,
    methods: [
      ['void begin(unsigned long baud)', 20, 'Starts the serial connection. Use the same speed in the monitor.'],
      ['void end()', 5, 'Stops the serial connection.'],
      ['int available()', 1, 'Gives the number of characters that wait.'],
      ['int read()', 1, 'Reads one character. The result is -1 when there is none.'],
      ['int peek()', 1, 'Looks at the next character but does not remove it.'],
      ['*void flush()', 1, 'Waits until all text is sent.'],
      ['*long parseInt()', 5, 'Reads the next whole number.'],
      ['*float parseFloat()', 5, 'Reads the next number with a decimal point.'],
      ['*String readString()', 5, 'Reads all text. Waits one second for more.'],
      ['*String readStringUntil(char end)', 5, 'Reads text until a character.'],
      ['void setTimeout(unsigned long ms)', 1, 'Sets the wait time for the read functions.'],
      ['int availableForWrite()', 1, 'Gives the free space in the send buffer.']
    ]
  });
  L('Servo', {
    header: 'Servo.h',
    install: 'Servo',
    methods: [
      ['byte attach(int pin, int min = 544, int max = 2400)', 6, 'Connects the servo object to a pin.'],
      ['void write(int angle)', 6, 'Turns the servo to an angle from 0 to 180.'],
      ['void writeMicroseconds(int us)', 5, 'Sets the pulse length.'],
      ['int read()', 5, 'Gives the last angle.'],
      ['int readMicroseconds()', 3, 'Gives the last pulse length.'],
      ['bool attached()', 1, 'Is true when the servo object has a pin.'],
      ['void detach()', 3, 'Stops the pulses.']
    ]
  });
  L('LiquidCrystal_I2C', {
    header: 'LiquidCrystal_I2C.h',
    install: 'LiquidCrystal I2C (Frank de Brabander)',
    print: true,
    ctor: 'int address, int columns, int rows',
    methods: [
      ['*void init()', 100, 'Starts the display.'],
      ['*void begin()', 100, 'Starts the display.'],
      ['*void clear()', 50, 'Removes all text.'],
      ['*void home()', 50, 'Moves the cursor to the start.'],
      ['*void setCursor(int column, int row)', 20, 'Moves the cursor. The first column and row are 0.'],
      ['*void backlight()', 10, 'Turns on the backlight.'],
      ['*void noBacklight()', 10, 'Turns off the backlight.'],
      ['*void cursor()', 10, 'Shows the cursor.'],
      ['*void noCursor()', 10, 'Hides the cursor.'],
      ['*void blink()', 10, 'Makes the cursor blink.'],
      ['*void noBlink()', 10, 'Stops the cursor blink.'],
      ['*void display()', 10, 'Shows the text.'],
      ['*void noDisplay()', 10, 'Hides the text.'],
      ['*void scrollDisplayLeft()', 10, 'Moves all text left.'],
      ['*void scrollDisplayRight()', 10, 'Moves all text right.'],
      ['*void createChar(int number, byte* pattern)', 20, 'Makes a custom character from 8 bytes.']
    ]
  });
  L('TwoWire', {
    global: 'Wire',
    header: 'Wire.h',
    print: true,
    methods: [
      ['void begin()', 10, 'Starts the I2C bus.'],
      ['void setClock(unsigned long hz)', 1, 'Sets the bus speed.'],
      ['void beginTransmission(int address)', 2, 'Starts a message to a device.'],
      ['*byte endTransmission()', 5, 'Sends the message. The result is 0 when a device answers.'],
      ['*byte requestFrom(int address, int count)', 5, 'Asks a device for bytes.'],
      ['int available()', 1, 'Gives the number of bytes that wait.'],
      ['int read()', 1, 'Reads one byte.']
    ]
  });
  L('Adafruit_NeoPixel', {
    header: 'Adafruit_NeoPixel.h',
    install: 'Adafruit NeoPixel',
    ctor: 'int count, int pin, int type = 82',
    statics: ['Color', 'ColorHSV'],
    methods: [
      ['void begin()', 5, 'Starts the strip.'],
      ['*void show()', 5, 'Sends the colors to the strip.'],
      [
        'void setPixelColor(int index, unsigned long color, int g = -1, int b = -1)',
        4,
        'Sets the color of one pixel. Then call show().'
      ],
      ['unsigned long Color(byte r, byte g, byte b)', 1, 'Makes one color number from red, green and blue.'],
      [
        'unsigned long ColorHSV(unsigned int hue, byte saturation = 255, byte value = 255)',
        20,
        'Makes a color from a hue of 0 to 65535.'
      ],
      ['void setBrightness(byte value)', 4, 'Sets the brightness of the strip, 0 to 255.'],
      ['void clear()', 3, 'Sets all pixels to off.'],
      ['int numPixels()', 0.5, 'Gives the number of pixels.'],
      ['void fill(unsigned long color = 0, int first = 0, int count = 0)', 10, 'Sets many pixels to one color.'],
      ['unsigned long getPixelColor(int index)', 2, 'Gives the color of one pixel.'],
      ['unsigned long gamma32(unsigned long color)', 3, 'Corrects a color for the eye.']
    ]
  });
  L('DHT', {
    header: 'DHT.h',
    install: 'DHT sensor library (Adafruit)',
    ctor: 'int pin, int type',
    methods: [
      ['void begin()', 5, 'Starts the sensor.'],
      ['*float readTemperature(bool fahrenheit = 0)', 20, 'Reads the temperature. The default unit is Celsius.'],
      ['*float readHumidity()', 20, 'Reads the humidity in percent.']
    ]
  });
  L('Keypad', {
    header: 'Keypad.h',
    install: 'Keypad (Mark Stanley, Alexander Brevig)',
    types: { KeyState: T.int },
    ctor: 'char* keymap, byte* rowPins, byte* colPins, byte rows, byte columns',
    methods: [
      ['char getKey()', 60, 'Gives the key that you press now. The result is NO_KEY when there is no new key.'],
      ['*char waitForKey()', 60, 'Waits until you press a key. The sketch stops during this time.'],
      ['bool getKeys()', 60, 'Reads all keys. Is true when a key changes.'],
      ['bool isPressed(char key)', 5, 'Is true when this key is new.'],
      ['int getState()', 1, 'Gives IDLE, PRESSED, HOLD or RELEASED.'],
      ['bool keyStateChanged()', 1, 'Is true when the state of the key changes.'],
      [
        'void setDebounceTime(unsigned int ms)',
        1,
        'Sets the time between two scans of the keys. The default is 10 ms.'
      ],
      ['void setHoldTime(unsigned int ms)', 1, 'Sets the time until a key has the state HOLD.']
    ]
  });
  L('Stepper', {
    header: 'Stepper.h',
    install: 'Stepper',
    ctor: 'int stepsPerTurn, int pin1, int pin2, int pin3 = -1, int pin4 = -1',
    methods: [
      ['void setSpeed(long turnsPerMinute)', 10, 'Sets the speed in turns per minute.'],
      ['*void step(int steps)', 10, 'Turns the motor. A negative number turns it back. The sketch waits for the end.']
    ]
  });
  L('DateTime', {
    header: 'RTClib.h',
    install: 'RTClib (Adafruit)',
    includes: ['Wire.h'],
    copyable: true,
    ctor: 'unsigned long seconds = 946684800',
    names: { TIMESTAMP_FULL: 0, TIMESTAMP_TIME: 1, TIMESTAMP_DATE: 2 },
    otherCtors: [
      'const char* text',
      'const char* date, const char* time',
      'int year, int month, int day, int hour = 0, int minute = 0, int second = 0'
    ],
    methods: [
      ['int year()', 1, 'Gives the year, for example 2026.'],
      ['int month()', 1, 'Gives the month, 1 to 12.'],
      ['int day()', 1, 'Gives the day of the month, 1 to 31.'],
      ['int hour()', 1, 'Gives the hour, 0 to 23.'],
      ['int minute()', 1, 'Gives the minute, 0 to 59.'],
      ['int second()', 1, 'Gives the second, 0 to 59.'],
      ['int dayOfTheWeek()', 40, 'Gives the day of the week. 0 is Sunday and 6 is Saturday.'],
      ['int twelveHour()', 1, 'Gives the hour from 1 to 12. Use it with isPM().'],
      ['bool isPM()', 1, 'Is true from 12:00 to 23:59.'],
      ['bool isValid()', 60, 'Is true when this date exists.'],
      ['unsigned long unixtime()', 60, 'Gives the seconds since 1 January 1970. Use it to compare two times.'],
      [
        'String timestamp(int part = 0)',
        80,
        'Gives the date and the time as text. DateTime::TIMESTAMP_TIME gives only the time.'
      ],
      [
        'char* toString(char* buffer)',
        80,
        'Replaces hh, mm, ss, DD, MM and YYYY in your text with the values. The text must be a char array.'
      ]
    ]
  });
  L('RTC_DS3231', {
    header: 'RTClib.h',
    install: 'RTClib (Adafruit)',
    includes: ['Wire.h'],
    methods: [
      ['*bool begin(TwoWire* wire = 0)', 20, 'Starts the clock. Is false when no clock answers.'],
      ['*DateTime now()', 30, 'Reads the date and the time from the clock.'],
      ['*void adjust(DateTime time)', 30, 'Sets the date and the time of the clock.'],
      ['*bool lostPower()', 10, 'Is true when the clock had no power and lost its time.']
    ]
  });
  const GFX = [
    ['void drawPixel(int x, int y, unsigned int color)', 4, 'Sets one pixel. Then call display().'],
    ['void drawLine(int x0, int y0, int x1, int y1, unsigned int color)', 20, 'Draws a line between two points.'],
    ['void drawFastHLine(int x, int y, int width, unsigned int color)', 10, 'Draws a horizontal line.'],
    ['void drawFastVLine(int x, int y, int height, unsigned int color)', 10, 'Draws a vertical line.'],
    ['void drawRect(int x, int y, int width, int height, unsigned int color)', 15, 'Draws the frame of a rectangle.'],
    ['void fillRect(int x, int y, int width, int height, unsigned int color)', 15, 'Draws a filled rectangle.'],
    [
      'void drawRoundRect(int x, int y, int width, int height, int radius, unsigned int color)',
      30,
      'Draws a frame with round corners.'
    ],
    [
      'void fillRoundRect(int x, int y, int width, int height, int radius, unsigned int color)',
      30,
      'Draws a filled rectangle with round corners.'
    ],
    ['void drawCircle(int x, int y, int radius, unsigned int color)', 20, 'Draws a circle. x and y are its middle.'],
    ['void fillCircle(int x, int y, int radius, unsigned int color)', 20, 'Draws a filled circle.'],
    [
      'void drawTriangle(int x0, int y0, int x1, int y1, int x2, int y2, unsigned int color)',
      30,
      'Draws the frame of a triangle.'
    ],
    [
      'void fillTriangle(int x0, int y0, int x1, int y1, int x2, int y2, unsigned int color)',
      60,
      'Draws a filled triangle.'
    ],
    [
      'void drawBitmap(int x, int y, const byte* bitmap, int width, int height, unsigned int color, int background = -1)',
      20,
      'Draws a picture from an array. Each bit is one pixel.'
    ],
    [
      'void drawChar(int x, int y, byte letter, unsigned int color, unsigned int background, byte size, byte height = 0)',
      10,
      'Draws one character.'
    ],
    ['void fillScreen(unsigned int color)', 10, 'Sets all pixels to one color.'],
    ['void setCursor(int x, int y)', 2, 'Sets the place of the next text in pixels.'],
    ['int getCursorX()', 1, 'Gives the column of the next character.'],
    ['int getCursorY()', 1, 'Gives the row of the next character.'],
    [
      'void setTextSize(byte size, byte height = 0)',
      2,
      'Sets the text size. Size 1 is 6 x 8 pixels for each character.'
    ],
    [
      'void setTextColor(unsigned int color, int background = -1)',
      2,
      'Sets the color of the text and of its background.'
    ],
    ['void setTextWrap(bool on)', 1, 'Continues a long text on the next line.'],
    ['void cp437(bool on = 1)', 1, 'Uses the correct numbers for the special characters above 175.'],
    ['void setFont(void* font = 0)', 1, 'Uses the normal font. The simulator has no other fonts.'],
    [
      'void getTextBounds(String text, int x, int y, int* left, int* top, unsigned int* width, unsigned int* height, int* endX = 0, int* endY = 0)',
      60,
      'Measures a text before you print it. Write & before the variables for the results.'
    ],
    ['void setRotation(byte turns)', 2, 'Turns the picture. 1 is 90 degrees.'],
    ['byte getRotation()', 1, 'Gives the rotation, 0 to 3.'],
    ['int width()', 1, 'Gives the width in pixels.'],
    ['int height()', 1, 'Gives the height in pixels.']
  ];
  L('Adafruit_GFX', {
    header: 'Adafruit_GFX.h',
    install: 'Adafruit GFX Library',
    print: true,
    ctor: 'int width, int height',
    methods: GFX
  });
  L('Adafruit_SSD1306', {
    header: 'Adafruit_SSD1306.h',
    install: 'Adafruit SSD1306',
    includes: ['Wire.h', 'Adafruit_GFX.h'],
    ramBytes: 340, // measured with arduino-cli, with the Wire library
    print: true,
    ctor: 'int width, int height, TwoWire* wire = 0, int resetPin = -1, unsigned long clock = 400000, unsigned long clockAfter = 100000',
    methods: [
      [
        '*bool begin(int supply = 2, int address = 0, bool reset = 1, bool startWire = 1)',
        100,
        'Starts the screen. Its buffer uses 1024 bytes of RAM. The result is false when there is too little RAM.'
      ],
      ['*void display()', 10, 'Sends all pixels to the screen. Nothing shows before this.'],
      ['void clearDisplay()', 5, 'Sets all pixels to off. Then call display().'],
      ['bool getPixel(int x, int y)', 4, 'Is true when a pixel is on in the buffer.'],
      ['*void invertDisplay(bool on)', 5, 'Exchanges light and dark pixels.'],
      ['*void dim(bool on)', 5, 'Makes the screen less bright.'],
      ['*void ssd1306_command(byte command)', 5, 'Sends one command to the chip of the screen.'],
      ...GFX
    ]
  });
  const IRData = {
    k: 'cls',
    n: 'IRData',
    def: {
      name: 'IRData',
      js: 'R.IRData', // a copy calls R.IRData$clone
      methods: [],
      ctors: [],
      fields: [
        ['protocol', T.int],
        ['address', T.uint],
        ['command', T.uint],
        ['decodedRawData', T.ulong],
        ['numberOfBits', T.uint],
        ['flags', T.byte]
      ].map(([name, ty]) => ({ name, ty }))
    }
  };
  L('IRrecv', {
    global: 'IrReceiver',
    header: 'IRremote.hpp',
    otherHeaders: ['IRremote.h'],
    install: 'IRremote (shirriff, z3t0, ArminJo)',
    ctor: 'int pin = -1',
    fields: { decodedIRData: IRData },
    methods: [
      ['void begin(int pin, bool ledFeedback = 0)', 20, 'Starts the IR receiver on a pin.'],
      ['void enableIRIn()', 20, 'Starts the IR receiver on the pin of the object.'],
      ['bool decode()', 10, 'Is true when a message is complete. Then read decodedIRData.command.'],
      ['void resume()', 2, 'Waits for the next message. Call it after each decode().'],
      ['void start()', 10, 'Starts the receiver again, for example after tone().'],
      ['void stop()', 5, 'Stops the receiver.'],
      ['bool isIdle()', 1, 'Is true when no message arrives now.'],
      ['String getProtocolString()', 5, 'Gives the name of the protocol, for example NEC.'],
      ['*void printIRResultShort(any serial)', 20, 'Prints the last message. Write &Serial between ( and ).']
    ]
  });
  L('EEPROMClass', {
    global: 'EEPROM',
    header: 'EEPROM.h',
    methods: [
      ['byte read(int address)', 1, 'Reads one byte from memory that keeps its data without power.'],
      ['*void write(int address, byte value)', 3, 'Writes one byte. It takes 3.3 ms.'],
      ['*void update(int address, byte value)', 3, 'Writes one byte only when it is different.'],
      ['unsigned int length()', 0.5, 'Gives the size: 1024 bytes.']
    ]
  });

  const S = (s, cost, doc, mut) => {
    const f = sig(s);
    f.cost = cost;
    f.doc = doc;
    f.mut = !!mut;
    return f;
  };
  const str = table();
  for (const f of [
    S('unsigned int length()', 0.5, 'Gives the number of characters.'),
    S('char charAt(unsigned int index)', 1, 'Gives one character.'),
    S('void setCharAt(unsigned int index, char c)', 1, 'Changes one character.', 1),
    S('int indexOf(any what, unsigned int from = 0)', 5, 'Finds a text. The result is -1 when it is not there.'),
    S('int lastIndexOf(any what)', 5, 'Finds the last position of a text.'),
    S('String substring(unsigned int from, unsigned int to = 65535)', 10, 'Gives a part of the text.'),
    S('long toInt()', 15, 'Changes the text to a whole number.'),
    S('float toFloat()', 60, 'Changes the text to a float.'),
    S('void toUpperCase()', 5, 'Changes all letters to capital letters.', 1),
    S('void toLowerCase()', 5, 'Changes all letters to small letters.', 1),
    S('void trim()', 5, 'Removes spaces at the start and the end.', 1),
    S('void replace(any find, any replace)', 20, 'Replaces a text.', 1),
    S('void remove(unsigned int index, unsigned int count = 65535)', 10, 'Removes characters.', 1),
    S('bool concat(any text)', 10, 'Adds text at the end.', 1),
    S('bool equals(String text)', 5, 'Is true when two texts are equal.'),
    S('bool equalsIgnoreCase(String text)', 6, 'Compares and ignores capital letters.'),
    S('bool startsWith(String text)', 5, 'Is true when the text starts with this.'),
    S('bool endsWith(String text)', 5, 'Is true when the text ends with this.'),
    S('int compareTo(String text)', 5, 'Compares two texts.'),
    S('bool reserve(unsigned int size)', 5, 'Keeps memory for the text.'),
    S('const char* c_str()', 0.5, 'Gives the text as a char array.'),
    S('void toCharArray(char* buffer, unsigned int size)', 10, 'Copies the text to a char array.'),
    S('bool isEmpty()', 0.5, 'Is true when there is no text.')
  ])
    str[f.name] = f;

  const printDocs = {
    print: 'Sends text or a number.',
    println: 'Sends text or a number, then starts a new line.',
    write: 'Sends one byte.'
  };
  const keywords = [
    'void',
    'int',
    'long',
    'float',
    'double',
    'char',
    'byte',
    'bool',
    'boolean',
    'unsigned',
    'const',
    'static',
    'volatile',
    'struct',
    'class',
    'enum',
    'public',
    'private',
    'if',
    'else',
    'for',
    'while',
    'do',
    'switch',
    'case',
    'default',
    'break',
    'continue',
    'return',
    'true',
    'false',
    'String',
    'sizeof',
    'uint8_t',
    'uint16_t',
    'uint32_t',
    'int8_t',
    'int16_t',
    'int32_t',
    'short',
    'signed',
    'word',
    'size_t',
    'typedef',
    'this',
    'auto',
    'NULL',
    'nullptr'
  ];
  return { fns, consts, libs, str, printDocs, keywords };
})();
