// The search title of each public page: the words that a student types. A title has 60 characters at most.
// A description has 155 characters at most.
const LESSONS = [
  'Arduino blink LED: first sketch',
  'LED and resistor on a breadboard',
  'Arduino traffic light with 3 LEDs',
  'Arduino Serial Monitor and variables',
  'Arduino push button with INPUT_PULLUP',
  'Arduino potentiometer and analogRead',
  'Fade an LED with PWM and analogWrite',
  'LED brightness with a potentiometer',
  'Arduino night light with an LDR',
  'Arduino thermometer with a TMP36',
  'Arduino RGB LED color mixer',
  'Play a melody with a buzzer and tone()',
  'Arduino servo motor control',
  'DC motor with a transistor',
  'Arduino ultrasonic distance sensor',
  'Arduino I2C LCD display',
  'Arduino millis() without delay()',
  'Count button presses with debounce',
  'Arduino state machine with switch',
  'Arduino interrupts: attachInterrupt()',
  'Arduino 74HC595 shift register',
  'Arduino 7-segment display counter',
  'Write a C++ class for Arduino',
  'Arduino robot car with two motors',
  'Arduino obstacle avoiding robot',
  'Arduino line follower robot'
];
const BUILDS = {
  reaction: 'Reaction game for two players',
  mood: 'Mood lamp with an RGB LED',
  memory: 'Memory game with LEDs and buttons',
  plant: 'Plant monitor with a soil moisture sensor',
  parking: 'Parking sensor with NeoPixels',
  safe: 'Safe with a secret code and a servo',
  clock: 'Alarm clock with an LCD',
  fan: 'Temperature controlled fan',
  radar: 'Ultrasonic radar with a servo',
  racer: 'Line follower robot with PD control',
  maze: 'Maze solving robot',
  lift: 'Lift with three floors',
  logger: 'Data logger with serial commands',
  square: 'Robot car with wheel encoders',
  arm: 'Robot arm that repeats movements',
  store: 'Warehouse robot'
};
const EXAMPLES = {
  rainbow: 'NeoPixel rainbow',
  alarm: 'PIR motion sensor alarm',
  weather: 'Weather station with DHT11 and LCD',
  reaction: 'Reaction timer with a button',
  charge: 'Capacitor charge curve',
  scanner: 'I2C scanner: find an address',
  hbridge: 'L293D motor driver, two directions',
  remote: 'Robot car with serial control',
  'parking-sensor': 'HC-SR04 parking sensor with a buzzer',
  joystick: 'Joystick controls a servo motor',
  'relay-fan': 'Relay module switches a fan',
  keypad: 'Keypad door lock with a servo',
  stepper: 'Stepper motor 28BYJ-48 with a knob',
  clock: 'DS3231 clock with an alarm',
  oled: 'OLED display SSD1306 graph',
  'ir-remote': 'IR remote control for a servo'
};
const PARTS = {
  uno: 'Arduino Uno pinout: each pin explained',
  'breadboard-half': 'Breadboard: how its holes connect',
  resistor: 'Resistor: limit the current of an LED',
  capacitor: 'Capacitor: polarity and charge',
  diode: 'Diode 1N4007: anode and cathode',
  npn: 'NPN transistor PN2222A as a switch',
  led: 'LED: long leg, short leg and resistor',
  rgb: 'RGB LED with a common cathode: pins',
  seg7: '7-segment display 5161AS: pins a to g',
  button: 'Push button with 4 legs on a breadboard',
  pot: 'Potentiometer 10 kΩ: the three pins',
  ldr: 'LDR light sensor GL5528 with 10 kΩ',
  tmp36: 'TMP36 temperature sensor: pins, voltage',
  soil: 'Capacitive soil moisture sensor: pins',
  pir: 'PIR motion sensor HC-SR501: pins',
  dht11: 'DHT11 temperature and humidity sensor',
  sonar: 'HC-SR04 distance sensor: TRIG and ECHO',
  buzzer: 'Passive buzzer (piezo) with tone()',
  servo: 'Servo motor SG90: the three wires',
  motor: 'DC motor: why it needs a transistor',
  battery: 'Battery for motors: connect − to GND',
  '74hc595': '74HC595 shift register: pinout',
  l293d: 'L293D motor driver: pinout',
  lcd: 'LCD 16x2 with I2C: SDA, SCL, address',
  neopixel: 'NeoPixel strip WS2812B: the three wires',
  joystick: 'Joystick module KY-023: pins',
  'relay-module': 'Relay module 5 V: NO, NC and COM',
  keypad: 'Keypad 4x4: rows, columns and 8 wires',
  stepper: 'Stepper motor 28BYJ-48 with ULN2003',
  ds3231: 'DS3231 real time clock module: pins',
  'ir-receiver': 'IR receiver VS1838B: pins',
  remote: 'IR remote control with the NEC protocol',
  oled: 'OLED display SSD1306 128x64: pins',
  robot: 'Robot car: motors, sensors and pins'
};

const searchTitle = {
  lesson: id => `${LESSONS[id - 1]} | Arduino lesson ${id}`,
  build: id => `${BUILDS[id]} | Arduino project`,
  example: id => `${EXAMPLES[id]} | Arduino example`,
  challenge: (id, name) => `Robot challenge: ${name} | Arduino simulator`,
  part: (id, name) => `${PARTS[id] ?? name} | Arduino part`
};
const DESCRIPTION = 155;

/** The title of a public page. Other pages have none. */
export function titleOf(path, name) {
  const [, kind, id] = path.split('/');
  return searchTitle[kind]?.(id, name);
}

/** Joins the sentences that fit in a search result. */
export const describe = sentences =>
  sentences.reduce((text, s) => (text.length + s.length < DESCRIPTION ? `${text} ${s}`.trim() : text), '');
