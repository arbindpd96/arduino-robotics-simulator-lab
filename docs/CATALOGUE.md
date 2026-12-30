# Part catalogue

## Model classes

| Class | Electrical model |
|---|---|
| PAS | Resistor, capacitor, diode, zener |
| SW | Contact, open or closed |
| LED | Diode that gives light |
| RS | Resistance that follows the environment |
| AO | Output voltage that follows the environment |
| DO | Digital output module with a threshold |
| TIM | Timed one-wire protocol. The library reads the part directly (`io` in `sim.js`) |
| I2C, SPI, UART | Bus device with the byte-level interface |
| BJT, MOS | Transistor element |
| RLY | Coil resistance and contacts |
| OPA | Op-amp or comparator with supply limits |
| REG | Regulator with dropout |
| LOG | Logic chip with thresholds |
| MOT | Motor: resistance, back voltage, speed state |
| DSP | Display with a pixel or segment state |
| SRC | Source with internal resistance |
| INS | Instrument |

**Present (38):** uno, breadboard-half, breadboard-full, resistor, capacitor, diode, npn, led, rgb, seg7, button, switch, pot, ldr, tmp36, pir, dht11, sonar, buzzer, servo, motor, battery, lm35, note, 74hc595, l293d, lcd, neopixel, robot, soil, joystick, relay-module, keypad, stepper, oled, ds3231, ir-receiver, remote.

## New parts

| Kind | Legs | Class | Control or environment | P |
|---|---|---|---|---|
| breadboard-mini | 170 holes | board | | 1 |
| nano | 30 | board | | 3 |
| sensor-shield | Uno shape | board | | 3 |
| power-module | VIN, 5V, 3V3, GND | REG | switch | 2 |
| inductor | A, B | PAS | value | 3 |
| zener | A, K | PAS | voltage | 2 |
| schottky | A, K | PAS | | 3 |
| trimmer | A, W, B | PAS | position | 2 |
| led-ir, led-uv | A, K | LED | | 2 |
| led-bar10 | 20 | LED | | 2 |
| laser | S, VCC, GND | LED | | 3 |
| lamp12 | A, B | PAS | gives heat and light | 2 |
| thermistor | A, B | RS | tempC | 1 |
| photodiode | A, K | RS | lux | 2 |
| fsr | A, B | RS | force slider | 2 |
| flex | A, B | RS | bend slider | 3 |
| slide-pot | A, W, B | PAS | position | 3 |
| tilt | A, B | SW | tilt | 2 |
| reed | A, B | SW | magnetMt | 2 |
| limit-switch | C, NO, NC | SW | push | 2 |
| dip4 | 8 | SW | 4 switches | 2 |
| encoder | CLK, DT, SW, +, GND | DO | turn, push | 1 |
| touch | SIG, VCC, GND | DO | touch | 2 |
| pnp | E, B, C | BJT | | 2 |
| nmos | G, D, S | MOS | | 1 |
| pmos | G, D, S | MOS | | 3 |
| darlington | B, C, E | BJT | | 3 |
| relay | C1, C2, COM, NO, NC | RLY | | 2 |
| optocoupler | A, K, C, E | BJT | | 3 |
| reg7805, reg3v3 | IN, GND, OUT | REG | | 2 |
| buck | IN+, IN-, OUT+, OUT- | REG | set voltage | 3 |
| battery-4aa, battery-9v | +, - | SRC | charge | 1 |
| lipo | +, - | SRC | charge | 3 |
| solar | +, - | SRC | lux | 3 |
| opamp | 8 | OPA | | 2 |
| comparator | 8 | OPA | | 3 |
| timer555 | 8 | LOG | | 2 |
| 74hc165 | 16 | LOG | | 2 |
| 74hc-gates (00, 04, 08, 32, 86) | 14 | LOG | type | 2 |
| 74hc138, cd4017, cd4051 | 16 | LOG | | 3 |
| uln2003 | 16 | LOG | | 1 |
| pcf8574 | 16 | I2C | address | 2 |
| mcp23017, ads1115, mcp4725, at24c256, pca9685 | module | I2C | address | 3 |
| ds18b20 | GND, DQ, VDD | TIM | tempC | 1 |
| dht22 | VCC, OUT, GND | TIM | tempC, humidity | 1 |
| bmp280 | VCC, GND, SCL, SDA | I2C | tempC, pressureHpa | 2 |
| bme280 | VCC, GND, SCL, SDA | I2C | plus humidity | 3 |
| mq2 | VCC, GND, DO, AO | AO | gasPpm, smoke | 1 |
| flame | VCC, GND, DO, AO | AO | flame | 2 |
| sound | VCC, GND, DO, AO | AO | soundDb | 1 |
| rain | VCC, GND, DO, AO | AO | rain | 2 |
| water-level | S, VCC, GND | AO | waterPct | 2 |
| hall | VCC, GND, OUT | DO | magnetMt | 2 |
| hall-analog | VCC, GND, OUT | AO | magnetMt | 3 |
| ir-obstacle | OUT, GND, VCC | DO | distance | 1 |
| line-sensor | VCC, GND, DO, AO | AO | surface | 1 |
| vl53l0x | VIN, GND, SCL, SDA | I2C | distance | 3 |
| mpu6050 | VCC, GND, SCL, SDA, INT | I2C | tilt, accel | 1 |
| adxl335 | VCC, X, Y, Z, GND | AO | accel | 3 |
| compass | VCC, GND, SCL, SDA | I2C | heading | 3 |
| hx711 | DT, SCK, VCC, GND | TIM | weight slider | 2 |
| acs712 | VCC, OUT, GND, IP+, IP- | AO | measured current | 2 |
| ina219 | VCC, GND, SCL, SDA, VIN+, VIN- | I2C | measured current | 3 |
| pulse | S, VCC, GND | AO | heart rate | 3 |
| color-sensor | VIN, GND, SCL, SDA | I2C | colour | 3 |
| mic-amp | OUT, VCC, GND | AO | soundDb | 3 |
| rc522 | SDA, SCK, MOSI, MISO, RST, 3V3, GND | SPI | virtual cards | 2 |
| gps | VCC, GND, TX, RX | UART | position | 3 |
| buzzer-active | +, - | PAS | | 1 |
| speaker | +, - | PAS | | 3 |
| vibration | +, - | MOT | | 3 |
| fan5 | +, - | MOT | cools the world | 1 |
| heater | A, B | PAS | heats the world | 2 |
| pump | +, - | MOT | changes soilPct, waterPct | 2 |
| solenoid | +, - | MOT | | 3 |
| seg7x4 (TM1637) | CLK, DIO, VCC, GND | DSP | | 1 |
| max7219 (8x8) | VCC, GND, DIN, CS, CLK | SPI | | 1 |
| matrix8x8 | 16 | LED | | 3 |
| lcd-parallel | 16 | DSP | | 2 |
| lcd2004 | GND, VCC, SDA, SCL | I2C | | 2 |
| tft | 8 | SPI | | 3 |
| neo-ring, neo-matrix | GND, DIN, VCC | TIM | | 2 |
| nema17, a4988 | 4 wires, 16 | MOT | | 3 |
| l298n | 13 terminals | MOT | | 1 |
| tb6612 | 16 | MOT | | 3 |
| servo-cont | GND, VCC, SIG | MOT | | 2 |
| gear-motor-enc | M+, M-, VCC, GND, A, B | MOT | load | 2 |
| robot-arm | 4 servo plugs | MOT | | 3 |
| hc05 | VCC, GND, TXD, RXD | UART | virtual phone panel | 2 |
| ir-sender | S, VCC, GND | LED | | 2 |
| nrf24 | 8 | SPI | virtual partner | 3 |
| esp01 | 8 | UART | small AT command set | 3 |
| sd-card | CS, SCK, MOSI, MISO, VCC, GND | SPI | virtual files | 3 |
| scope, psu | probes | INS | dial, knobs | 1 |
| fgen, logic8 | probes | INS | knobs | 2 |

## Engine additions
- **Solver:** MOSFET, zener, op-amp limit, regulator, relay contact, current limit.
- **Buses:** byte-level I2C (extend the present one), SPI, UART, one-wire.
- **Libraries, both engines:** see M2. For P2 and P3 add: MFRC522, HX711, Adafruit_BMP280, PCF8574, LiquidCrystal, AccelStepper, SD, TinyGPS++, Adafruit_PWMServoDriver.
- **U8g2:** not in the JS engine, because it is too large. Adafruit_SSD1306 is the supported choice. U8g2 works in "Real chip" mode.
