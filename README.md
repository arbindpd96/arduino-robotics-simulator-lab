<div align="center">

<a href="https://arduino-robotics-simulator-lab.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/hero-dark.gif">
    <img src="docs/media/hero-light.gif" alt="Learn robotics. No robot needed. A yellow robot follows the USB cable to an Arduino Uno. An LED blinks and a display says: You found me!" width="100%">
  </picture>
</a>

# Arduino robotics simulator lab

**Connect the parts, use blocks or write C++, run it and find the errors. All in your browser.**<br>
When it works, build the same circuit and send the sketch to a real Uno.

<a href="https://arduino-robotics-simulator-lab.vercel.app"><img src="docs/media/open.svg" alt="Open the simulator" height="56"></a>

No install and no account. It is free.

[![Release](https://img.shields.io/github/v/release/arbindpd96/arduino-robotics-simulator-lab?color=0b7a83)](https://github.com/arbindpd96/arduino-robotics-simulator-lab/releases)
[![Checks](https://github.com/arbindpd96/arduino-robotics-simulator-lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/arbindpd96/arduino-robotics-simulator-lab/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/arbindpd96/arduino-robotics-simulator-lab?color=0b7a83)](LICENSE)
[![Stars](https://img.shields.io/github/stars/arbindpd96/arduino-robotics-simulator-lab?style=flat&color=f2b705)](https://github.com/arbindpd96/arduino-robotics-simulator-lab)
[![Pull requests welcome](https://img.shields.io/badge/pull_requests-welcome-0b7a83)](CONTRIBUTING.md)

[Features](#see-it-work) · [New in 2.5](#new-in-version-25-block-coding) · [For teachers](#for-teachers) · [Lessons](#lessons) · [Parts](#parts) · [Install](#start-on-your-own-computer) · [Real Uno](#send-your-sketch-to-a-real-uno) · [Help to build it](#help-to-build-it)

</div>

## New in version 2.5: block coding

**Drag blocks and see real C++ beside them.** On a phone, tap **Code** to see it. A beginner starts with blocks and can change to code at any time.

[![The sketch of a motion alarm two times: as colored blocks, and as C++ code beside them. The circuit is at the left. The block "play note 900 on pin 7" and its line in the code are marked.](docs/media/blocks-sensor.png)](https://arduino-robotics-simulator-lab.vercel.app/lesson/1?view=blocks)

[**Do lesson 1 with blocks**](https://arduino-robotics-simulator-lab.vercel.app/lesson/1?view=blocks) · [Start an empty project with blocks](https://arduino-robotics-simulator-lab.vercel.app/project/new?view=blocks)

- **One sketch, two views:** Each block shows a part of your sketch. Click a block to see its lines, or click a line to see its block.
- **Your code stays:** A change of a block changes only its own place. Your comments, blank lines and indents stay the same.
- **Code with no block stays too:** Such code, for example `switch`, shows as a code block with its text.
- **Mouse, finger or keyboard:** Drag a block, or select it and then select a place.
- **The lessons work with blocks:** The mark "Change this" shows at the block. The simulator checks the same sketch.

To open a lesson, a project, a challenge or an example with blocks, add `?view=blocks` to its address.

## See it work

<p align="center">
<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/media/guided-wiring.png"><img src="docs/media/guided-wiring.gif" width="410" alt="Build with a guide: a mouse drags an LED, a resistor and two wires to their marks. The LED blinks."></picture>
<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/media/debug.png"><img src="docs/media/debug.gif" width="410" alt="Find an error: the sketch stops at line 21. The Variables tab shows the values after each step."></picture>
<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/media/robot.png"><img src="docs/media/robot.gif" width="410" alt="Program a robot: a robot car follows a black line in the robot area"></picture>
<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/media/challenge.png"><img src="docs/media/challenge.gif" width="410" alt="Win a challenge: in the maze, the robot looks for the way with its distance sensor"></picture>
<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/media/hover-cards.png"><img src="docs/media/hover-cards.gif" width="410" alt="Point and learn: cards explain pin 3, the chip, the USB port and the 5V port of the Uno"></picture>
<img src="docs/media/build-for-real.png" width="410" alt="Build it for real: a list of the parts and wires for a weather station">
</p>

- **Build with a guide:** Drag a part near its mark. It moves into the correct holes. Then drag the wires and click **Run**.
- **Find an error:** Click a line number to stop there. Then do one line at a time and read each variable.
- **Program a robot:** The robot car has motors, a distance sensor and three line sensors. Your sketch controls it.
- **Win a challenge:** Park, win a line race, leave a maze or clean a room. The app gives you up to three stars.
- **Point and learn:** Point at a port, a hole or a part. A card shows its function and its voltage. On a phone, use **Explain**.
- **Build it for real:** The app makes a parts list and a list of each connection, with a box to mark.
- **Code guide:** Click **Look it up** and type a function, a sign or a plain word such as `wait`. Each of the 70 entries has a short text and an example. One click puts the example into your sketch.
- **Blocks or code:** Select **Blocks** above the sketch. The C++ code is beside the blocks. On a phone, tap **Code** to see it. [See the picture](#new-in-version-25-block-coding).
- **Large canvas:** Use the layout **Canvas** to move, copy or duplicate many parts together. Add notes to explain your circuit. [See a picture](docs/media/canvas.png).
- **Read about a page:** Scroll down in a lesson, project, challenge or example. You find the parts, the steps and related pages.
- **Share with a link:** Click **File**, then **Share with a link**. The link has the full circuit and the sketch in it.
- **Teach a class:** Make one link for a task, then check the files of all students on one page. [See how](#for-teachers).
- **Multimeter:** Put a red and a black probe on the circuit. Measure voltage, current, resistance, continuity and diodes. [See both tools](#new-in-version-24).
- **Circuit diagram:** Click **Circuit diagram** to see your breadboard as a diagram with standard symbols. It changes with each edit. Save it as SVG or PNG. [See a picture](docs/media/circuit-diagram.png).
- **Measure:** Plotter, pin scope, Serial Monitor, breakpoints and slow motion up to 1/1000 speed.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/workbench-dark.png">
  <img src="docs/media/workbench-light.png" alt="A weather station: a DHT11 sensor and an LCD on an Arduino Uno, with the sketch and the plotter" width="100%">
</picture>

## New in version 2.4

**Measure your circuit and see its diagram, as in a real lab.** Both tools work at the same time, also during a run.

![A red and a green LED on a breadboard. The multimeter is in the wire of pin 8 and shows 12.50 mA. The circuit diagram on the right shows the Uno, two resistors and the two LEDs.](docs/media/instruments.png)

- **Multimeter with two probes:** It measures voltage, current, resistance, continuity and diodes. Click two points, or click a wire to measure its current.
- **It works as a real meter:** It is a part of the circuit calculation. If you put a current input across a supply, its fuse blows and the panel says why.
- **Circuit diagram:** The app draws your breadboard with the symbols of books and data sheets. Click a symbol to find the part. Save the diagram as SVG or PNG for a report.
- **Your work stays the same:** The tools add nothing to your project, your file or your link.

Find both tools below the breadboard. In the first lessons, click **More tools** first.

## For teachers

**New in version 2.3: class mode.** Give a task to your class with one link, and check all the work on one page. It is free, and nobody needs an account.

[**Open class mode**](https://arduino-robotics-simulator-lab.vercel.app/class)

<a href="https://arduino-robotics-simulator-lab.vercel.app/class"><img src="docs/media/class-mode.png" alt="Class mode in three steps. The teacher makes a link for the lesson Read a push button. A student opens it on a phone and writes a name. A table shows the result, the problems, the mark and the note for each student." width="100%"></a>

1. **Make a task.** Select a lesson, a project, a robot challenge, an example or your own circuit. Add instructions and a last day.
2. **Send the link** to your class. Each student writes a first name or a nickname and starts.
3. **Get the files.** A student clicks **Hand in**, gets one file and sends it to you.
4. **Check the work.** Select all files together. The page runs each circuit and each sketch again, and shows the steps and the problems.
5. **Give marks and notes.** Then save the table as a CSV file for your spreadsheet.

- **Your students can use blocks.** A student clicks **Blocks** above the sketch. You get the same C++ sketch in the file.
- **The names and the work stay private.** They are in the browser of the student, in the file and in your browser. The website does not get them.
- **Open the work when a result is important.** The checks can miss an error. An example or your own circuit has no automatic check.

## New in version 2.2

Seven new parts from the usual starter kits, each with an example:

<p>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/joystick"><img src="docs/media/parts/joystick.png" width="100" alt="Joystick"></a>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/relay-fan"><img src="docs/media/parts/relay-module.png" width="100" alt="Relay module"></a>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/keypad"><img src="docs/media/parts/keypad.png" width="100" alt="Keypad 4x4"></a>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/stepper"><img src="docs/media/parts/stepper.png" width="100" alt="Stepper motor"></a>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/oled"><img src="docs/media/parts/oled.png" width="100" alt="OLED display 128x64"></a>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/clock"><img src="docs/media/parts/ds3231.png" width="100" alt="Clock DS3231"></a>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/ir-remote"><img src="docs/media/parts/ir-receiver.png" width="100" alt="IR receiver"></a>
<a href="https://arduino-robotics-simulator-lab.vercel.app/example/ir-remote"><img src="docs/media/parts/remote.png" width="100" alt="Remote control"></a>
</p>

- **Joystick:** Move the stick with the mouse or a finger. Push it to close its switch. [Example: move a servo arm](https://arduino-robotics-simulator-lab.vercel.app/example/joystick).
- **Relay module:** A small signal opens and closes a real contact for a larger load. [Example: switch a fan](https://arduino-robotics-simulator-lab.vercel.app/example/relay-fan).
- **Keypad 4x4:** Press the 16 keys with the mouse, a finger or the keyboard. [Example: open a lock with a code](https://arduino-robotics-simulator-lab.vercel.app/example/keypad).
- **Stepper motor:** It turns in exact steps. One turn has 2048 steps. [Example: move a pointer](https://arduino-robotics-simulator-lab.vercel.app/example/stepper).
- **OLED display 128x64:** A small screen for text and shapes. The picture shows each of its 128 x 64 pixels. [Example: draw a graph](https://arduino-robotics-simulator-lab.vercel.app/example/oled).
- **Clock DS3231:** It keeps the date and the time with its own battery. [Example: sound an alarm](https://arduino-robotics-simulator-lab.vercel.app/example/clock).
- **IR receiver and remote control:** It sees the light of the remote control. Press the 17 keys with the mouse, a finger or the keyboard. [Example: move a robot arm](https://arduino-robotics-simulator-lab.vercel.app/example/ir-remote).

The [list of changes](CHANGELOG.md) has all versions.

## Lessons

**26 lessons, 16 projects, 5 robot challenges and 16 examples.** You start with one LED. You finish with a robot that follows a line.

[**Start lesson 1**](https://arduino-robotics-simulator-lab.vercel.app/lesson/1) · [Projects](https://arduino-robotics-simulator-lab.vercel.app/#projects) · [Robot challenges](https://arduino-robotics-simulator-lab.vercel.app/#challenges)

| Level | You make | You learn |
|---|---|---|
| **1. Start** | Blink, first circuit, traffic light, push button | Breadboard, resistor, `digitalWrite()`, `digitalRead()`, Serial Monitor |
| **2. Signals** | Knob, night light, thermometer, color mixer, melody | `analogRead()`, PWM, voltage divider, `map()`, `tone()` |
| **3. Motion and display** | Servo, motor, distance meter, LCD | Libraries, transistor, diode, I2C |
| **4. Intermediate code** | Button counter, traffic light with states, 8 LEDs on 3 pins | `millis()`, debounce, state machine, interrupts, classes |
| **5. Robots** | Drive, avoid obstacles, follow a line | Motor driver, sensors, control loop |

Each step gets a tick when your circuit and your sketch work. The check reads the electrical result, so you can use your own solution.

Below the workbench, each lesson page shows its complete sketch. A lesson with wires also shows its connections and its circuit diagram.

### Projects

After the lessons you make your own machines. A project has four or five stages. The text says what the machine must do, and you decide how. The simulator checks each stage.

<p align="center">
  <a href="https://arduino-robotics-simulator-lab.vercel.app/build/memory"><img src="public/cards/build-memory.png" width="32%" alt="The circuit of the memory game project"></a>
  <a href="https://arduino-robotics-simulator-lab.vercel.app/build/radar"><img src="public/cards/build-radar.png" width="32%" alt="The circuit of the radar project"></a>
  <a href="https://arduino-robotics-simulator-lab.vercel.app/build/arm"><img src="public/cards/build-arm.png" width="32%" alt="The circuit of the robot arm project"></a>
</p>

| Level | Projects | Time |
|---|---|---|
| **1. Maker** | Reaction game, mood lamp, memory game, plant guard | 1 to 2 hours each |
| **2. Builder** | Parking sensor, safe with a code, alarm clock, smart fan | 2 to 3 hours each |
| **3. Inventor** | Radar, line racer with a PD controller, maze robot, lift with three floors | 3 to 4 hours each |
| **4. Engineer** | Data logger, car with speed control, robot arm that learns, warehouse robot | 5 to 6 hours each |

### Continue on a different computer

The website saves your projects in your browser only. To continue on a different computer, use a file:

1. Click **Save**. You get a file with the circuit, the wires, the sketch and your place in the lesson.
2. Open the website on the other computer and click **Continue from a file**. You can also drag the file onto the page.

You can also send the file to a friend.

The website counts page visits with Vercel Web Analytics, without cookies. It never sends a project. Your own copy counts nothing.

## Parts

37 parts, and [more than 100 in the plan](docs/CATALOGUE.md).

On the website, each part that a lesson, a project or an example uses has its own page. It shows what the part does, how you connect it and the pages that use it. Open one from the list of parts on the home page.

<p align="center">
<img src="docs/media/parts/uno.png" width="100" alt="Arduino Uno">
<img src="docs/media/parts/breadboard-half.png" width="100" alt="Breadboard">
<img src="docs/media/parts/breadboard-full.png" width="100" alt="Large breadboard">
<img src="docs/media/parts/resistor.png" width="100" alt="Resistor">
<img src="docs/media/parts/capacitor.png" width="100" alt="Capacitor">
<img src="docs/media/parts/diode.png" width="100" alt="Diode">
<img src="docs/media/parts/npn.png" width="100" alt="NPN transistor">
<img src="docs/media/parts/battery.png" width="100" alt="Battery">
<img src="docs/media/parts/button.png" width="100" alt="Push button">
<img src="docs/media/parts/switch.png" width="100" alt="Slide switch">
<img src="docs/media/parts/pot.png" width="100" alt="Potentiometer">
<img src="docs/media/parts/ldr.png" width="100" alt="Light sensor">
<img src="docs/media/parts/tmp36.png" width="100" alt="Temperature sensor">
<img src="docs/media/parts/lm35.png" width="100" alt="LM35 sensor">
<img src="docs/media/parts/soil.png" width="100" alt="Soil moisture sensor">
<img src="docs/media/parts/pir.png" width="100" alt="Motion sensor">
<img src="docs/media/parts/dht11.png" width="100" alt="DHT11 sensor">
<img src="docs/media/parts/sonar.png" width="100" alt="Distance sensor">
<img src="docs/media/parts/joystick.png" width="100" alt="Joystick">
<img src="docs/media/parts/keypad.png" width="100" alt="Keypad 4x4">
<img src="docs/media/parts/ds3231.png" width="100" alt="Clock DS3231">
<img src="docs/media/parts/ir-receiver.png" width="100" alt="IR receiver">
<img src="docs/media/parts/remote.png" width="100" alt="Remote control">
<img src="docs/media/parts/led.png" width="100" alt="LED">
<img src="docs/media/parts/rgb.png" width="100" alt="RGB LED">
<img src="docs/media/parts/seg7.png" width="100" alt="7-segment display">
<img src="docs/media/parts/buzzer.png" width="100" alt="Buzzer">
<img src="docs/media/parts/servo.png" width="100" alt="Servo motor">
<img src="docs/media/parts/motor.png" width="100" alt="DC motor">
<img src="docs/media/parts/lcd.png" width="100" alt="LCD 16x2 (I2C)">
<img src="docs/media/parts/neopixel.png" width="100" alt="NeoPixel strip">
<img src="docs/media/parts/relay-module.png" width="100" alt="Relay module">
<img src="docs/media/parts/stepper.png" width="100" alt="Stepper motor">
<img src="docs/media/parts/oled.png" width="100" alt="OLED display 128x64">
<img src="docs/media/parts/74hc595.png" width="100" alt="Shift register">
<img src="docs/media/parts/l293d.png" width="100" alt="Motor driver">
<img src="docs/media/parts/robot.png" width="100" alt="Robot car">
</p>

**Part numbers:** TMP36 and LM35 (temperature), HC-SR04 (distance), L293D (motor driver), 74HC595 (shift register) and ULN2003 (stepper motor driver). The breadboards have 400 and 830 holes.

**Libraries:** `Servo`, `Wire`, `LiquidCrystal_I2C`, `Adafruit_NeoPixel`, `Adafruit_SSD1306`, `Adafruit_GFX`, `DHT`, `Keypad`, `Stepper`, `RTClib`, `IRremote`, `EEPROM`.

## Start on your own computer

You need [Node.js 24](https://nodejs.org) or later, Git and Google Chrome.

```bash
git clone https://github.com/arbindpd96/arduino-robotics-simulator-lab.git
cd arduino-robotics-simulator-lab
npm ci
npm run dev
```

Then open **http://localhost:3000**. Your projects stay in the `data` folder on your computer.

**Is this new for you, or does something not work?** The [install guide](docs/INSTALL.md) shows each step for Windows, macOS and Linux. It also has the answers to usual problems.

## Send your sketch to a real Uno

**(beta)** This function has no test with a real board yet.

![The panel Send to my Uno with a simulated board: it is connected, the simulator finds no problem in the circuit, and the sketch runs](docs/media/real-uno.png)

The picture shows a simulated board.

| Function | Website | Your own copy |
|---|---|---|
| Parts list, wire list and circuit check | Yes | Yes |
| Wire test: a small sketch tries your parts and tells you what to look at | File for the Arduino IDE | One click |
| Send the sketch to the Uno | With the Arduino IDE | One click |
| Text and plot of the real Uno beside the simulator | Yes | Yes |

You need Chrome or Edge on a computer. A phone cannot connect to the Uno.

**To send with one click**, start the app [on your own computer](#start-on-your-own-computer). Then do this one time:

1. Install [arduino-cli](https://arduino.github.io/arduino-cli/latest/installation/), the official Arduino compiler.
2. Install the files for the Uno:

   ```bash
   arduino-cli core update-index
   arduino-cli core install arduino:avr
   ```

3. Start the app again. Connect the Uno with a USB data cable and click **Send to my Uno**.

If a sketch needs a library, the app shows the command that installs it.

> [!NOTE]
> This function is in beta. Its tests use a simulated board and the real Arduino compiler. There is no test with a real board yet. Tell us in an [issue](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues) if it works or not.

## How it works

How it works inside: [There is no Arduino in here](https://arbindprasad.dev/blogs/how-the-arduino-simulator-works), on the compiler, the clock, the circuit solver and the limits. For a short text with the story of the versions, read [How it was built](https://arduino-robotics-simulator-lab.vercel.app/how-it-was-built).

```mermaid
flowchart LR
  A[Your sketch] --> B[C++ compiler for the simulator]
  B --> C[Virtual Uno<br>time in microseconds]
  C <--> D[Circuit solver<br>voltage and current]
  D <--> E[Parts<br>LED, motor, sensor]
  A -.-> F[C++ compiler on your computer<br>second check, optional]
```

- **The circuit is real math.** The solver calculates the voltage and current of each part. An LED without a resistor gets too much current, and the app tells you.
- **The time is real.** The virtual Uno runs at the speed of your clock. A slow computer can fall behind. Then the app shows the speed in percent.
- **The numbers are real.** `int` has 16 bits, so `1000 * 60` gives -5536, as on the Uno.
- **A second compiler checks your sketch.** If your computer has `clang++` or `g++`, the app shows its messages in the Problems tab.

### Different from a real board

The simulator helps you learn. It does not replace the test on a real board.

<details>
<summary><b>See the limits</b></summary>

| Simulator | Real Uno |
|---|---|
| Too much current shows a problem. The pin continues to work. | The pin can break. |
| An array index that is too large stops the sketch. | The sketch continues with wrong data. |
| `analogRead()` is almost ideal. | It has more noise. |
| The time of each line is an estimate. | The time is exact. |
| I2C, NeoPixel and DHT send a complete message at one time. | They send each bit. |

These C++ features do not work yet: templates, lambdas, `new` and `delete`, inheritance, `long long`, exceptions and direct registers such as `PORTB`.

</details>

## What comes next

These functions are not ready. The [plan](docs/PLAN.md) and the [status](docs/STATUS.md) show the progress.

- More than 100 new parts ([list](docs/CATALOGUE.md))
- An oscilloscope and a bench supply
- A 3D view of the bench
- An environment with temperature, light and gas for all parts
- The program of the official Arduino compiler inside the simulator
- More lessons, 72 in total ([list](docs/COURSE.md))
- Raspberry Pi

## Help to build it

**Beginners are welcome.** You do not need to know Arduino, and some tasks need no code.

1. Select a [good first issue](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
2. Read the [guide for contributors](CONTRIBUTING.md). It shows each step.
3. Send your pull request to the branch `staging`.

<a href="https://github.com/arbindpd96/arduino-robotics-simulator-lab/graphs/contributors"><img src="https://contrib.rocks/image?repo=arbindpd96/arduino-robotics-simulator-lab" alt="Pictures of the contributors"></a>

Thank you to all contributors. The first two were [@TaichungLester](https://github.com/TaichungLester) (parking sensor) and [@Mohamedajab](https://github.com/Mohamedajab) (Windows).

<details>
<summary><b>Branches, commands and folders</b></summary>

| Branch | Content |
|---|---|
| `main` | The stable version. Students use this branch. Each version has a [release](https://github.com/arbindpd96/arduino-robotics-simulator-lab/releases). |
| `staging` | New work for the next version. Send your pull request to this branch. |

| Command | Function |
|---|---|
| `npm run dev` | Starts the app |
| `npm run verify` | Does all checks: format, lint, types, tests, sketches and build |
| `npm test` | Runs the unit tests |
| `node scripts/smoke.mjs` | Uses the running app in Google Chrome with a mouse and a finger |
| `node scripts/media.mjs` | Makes the pictures of this page again |
| `node scripts/dates.mjs` | Writes the date of the last change of each public page |

```text
app/          pages and server routes
components/   React parts of the pages
lib/engine/   compiler, virtual Uno, circuit solver, parts, lessons
lib/ui/       canvas, editor, panels
lib/board/    sends a program to a real Uno and reads its text
lib/server/   project storage, the second compiler and the build for a real Uno
tests/        unit tests
```

</details>

## License

[MIT](LICENSE). The heading font, Bricolage Grotesque, has the SIL Open Font License 1.1. Arduino is a trademark of Arduino SA. This project is independent and has no connection with Arduino SA.
