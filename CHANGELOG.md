# Changes

Each version has a tag on the `main` branch and a release on GitHub.

## 2.7.0

**Easier to find**

- **A page for each part.** 34 parts have their own page, for example the HC-SR04 distance sensor. A page shows what the part does, how you connect it and the pages that use it. 30 pages also show the connections in a lesson or an example. Open one from the list of parts on the home page.
- **A lesson shows its sketch and its circuit.** The text below the workbench has the reason of each step and the complete sketch. A lesson with wires also has the connections and the circuit diagram. Lessons 1 and 4 have no wires. An example now has the connections and the diagram too.
- A project and a robot challenge still show no solution.
- Each page shows the author and the date of its last change. The sitemap has the same dates.
- The home page says in one sentence what the website is. It answers two more questions.
- `/llms.txt` gives AI assistants a short list of all pages, and says what the simulator cannot do.
- The search data has the name of the website, the version and the dates.

**Faster**

- The public home page is a file now. Before, the server made it again for each visit.
- The workbench does not jump when the app starts on a wide screen.

**Corrections**

- The drawings of the servo motor and the remote control are complete. Before, the arm and the lamp were cut.
- The list of libraries on the home page shows `RTClib` one time.

## 2.6.0

**How it was built**

- **A new page:** [How it was built](https://arduino-robotics-simulator-lab.vercel.app/how-it-was-built) shows the parts of the simulator and the story of its versions. A link is at the end of the home page.
- The end of the home page names the author and has a link to the page about this project.

**Corrections**

- `String.replace()` works with characters, for example `text.replace(',', ';')`. Before, it replaced the numbers of the characters. Thanks to @AndreLBGit.
- `String.concat()` works with a character.
- `startsWith()`, `endsWith()`, `equals()`, `equalsIgnoreCase()` and `compareTo()` need a text. With a number or one character, such as `','`, they give a clear error. The hint tells you to use double quotes or `String(value)`.
- Two pins with a wire to each other do not give a false warning.

## 2.5.1

**Corrections**

- `attachInterrupt()` now works with `LOW`. The function repeats while the pin is low, as on the Uno. Before, the app did not call it and gave no message.
- The home page and the README say that the picture of the panel "Send to my Uno" shows a simulated board.
- The function for a real Uno has the tag **Beta**, because it has no test with a real board yet.
- The home page says what the wire test does. It names a part that gives no signal, and you check its wires.
- The questions on the home page give the correct name of the button for a real Uno.
- The README says that a slow computer can fall behind the real time. The app then shows the speed in percent.

## 2.5.0

**Block coding**

- **Build your sketch with blocks.** Click **Blocks** above the sketch. The C++ code changes with each block. It is beside the blocks. On a phone, tap **Code** to see it.
- Drag a block to its place, or click the block and then click a place. A finger and the keyboard work too.
- There are blocks for pins, time, control, values, variables, text, sound, parts and your own functions. Search finds a block by its words.
- Click a block to see its lines in the code. Click a line to see its block.
- Change numbers, pins and names in the fields of a block. A wrong value shows a short reason and does not change your sketch.
- Type a value and click the next field, block or button. **Enter** is not necessary.
- A block changes only its own place in the code. Your comments, blank lines and indents stay.
- Code with no block, for example `switch`, shows as a code block. It stays letter for letter the same.
- A new block brings the lines that it needs at the top, for example `#include <Servo.h>`.
- If you change the numbers of a loop, the app refuses most loops that never come to their end. It does not find all of them, for example with variables and sensors.
- A pause, an error, a stop line and the next action of a lesson show at their block.
- A sketch with more than 3000 blocks or 6000 fields shows a message and a button to the code. An error of the blocks does not stop the app.
- **Start with blocks:** the home page has a button. You can also add `?view=blocks` to the address of a lesson, a project, a challenge or an example.
- Students can use blocks in a class task. The teacher gets the same C++ sketch.

**Undo in the code**

- **Undo** now goes back one word or one action. This is new for all users, also without blocks.
- Typed text, blocks and wires have one order. **Undo** and **Redo** go through all of them, in the two views.
- The cursor goes back to its place.
- The app keeps 1000 steps, and fewer for a very long sketch.
- Undo of a full replacement, for example "Show the answer", also brings the stop lines back.

**Corrections**

- Very deep code, for example hundreds of brackets in brackets, gives a clear error at its line. Before, the page did not open such a sketch.
- A struct that contains itself gives an error at the field, with the hint to use a pointer.
- If you change the sketch during a pause, the mark of the present line goes away until you click **Run again**.
- A click on a function in the code now shows the button that opens its help text.
- The card "Start here" of an empty project is easy to read in a narrow work area.

## 2.4.0

**Circuit diagram**

- **The app draws the circuit diagram of your breadboard.** Click **Circuit diagram** in the tools of the work area. It has the symbols of books and data sheets, and it changes with each edit.
- Click a symbol to select the same part on the breadboard. Click a line to mark the full connection in both views.
- During a run, the diagram shows the light of each LED, a pressed button and the voltage of the marked line.
- A leg with no connection has an open end. It is red if the part needs this connection. A short circuit between the supplies has a warning.
- Use the multimeter and the diagram at the same time. The diagram shows your circuit without the meter.
- If the fuse is open, the diagram shows the voltage on each side of the multimeter.
- Save the diagram as SVG or PNG for a report or a worksheet.
- The list of connections has the same information as text, for example for a screen reader.

**Multimeter with two probes**

- The multimeter replaces the voltmeter. It has a red probe and a black probe (COM). Click two points, drag a probe, or type the points.
- **Voltage:** V DC shows the mean of 300 ms. V AC shows the RMS value without the DC part. The meter is a load of 10 MΩ, as a real meter.
- **Current:** click a wire. The wire opens, and its current flows through the meter. A current input across a supply blows its fuse. The panel says why.
- **Resistance, continuity and diode:** stop the sketch first. The meter then uses its own small source. Continuity makes a sound below 50 Ω.
- The panel shows each circuit error while the meter is open. No card covers the wire that you must click.
- Hold a push button to measure its contact. This works during a run and when the sketch is stopped.
- The meter does not go into your project, your file or your link.

**Corrections**

- A transistor with an open emitter does not give the message that the simulator cannot calculate the circuit.
- **Make a wire with the keyboard:** `d9` and `a5` are now holes. `D9` and `A5` are pins.

## 2.3.0

**Class mode for teachers**

- **One link for a task.** On the page **Class mode** you select a lesson, a project, a challenge, an example or your own circuit. You can add instructions, a class and a last day.
- **One page for all the work.** Select all files of your students at the same time. The page runs the checks again and does not trust the result in the file.
- The table shows the steps and the problems of each student. You can open each work, give a mark, write a note and save the table as CSV.
- Two students with the same name have two rows. A new file of the same student keeps the older files.
- The files, the marks and the notes stay in your browser.
- The checks can miss an error. Open the work when a result is important.

**Class tasks for students**

- Open the link of your teacher, write a first name or a nickname, and work. **Class task** at the top shows the task again.
- **Hand in** saves one file for the teacher. You can correct your work and hand in again.
- A class task has its own place. It does not change your own lessons and projects. **My work** shows your class tasks.

**Better checks**

- A step now looks at the LEDs, the wires and the sound, not only at the pins of the Uno. This changes the lessons 2, 3, 5, 7, 8, 11, 17, 19, 21, 23 and 25 and seven projects. Your finished steps stay finished.
- A buzzer without a way to GND makes no sound, as on a real board.

**Corrections**

- A change from a started lesson to a new lesson does not stop the guide.
- File names keep all letters of languages such as Hindi.
- A project file with wrong values gives a message.
- A sketch with a very large macro does not stop the page.

## 2.2.2

- The website has a file that lets Google Search Console confirm its owner. The app does not change.

## 2.2.1

- **A text for each lesson, project, challenge and example.** It is below the workbench, with the parts, the steps and related pages. Lessons and projects also have a list of words. Scroll down, or click **File**, then **About this page**.
- Each example page shows its sketch as text.
- Search engines can read each page without JavaScript. Titles use the words that a student types.
- The HTML of the home page is 44 % smaller. The drawings of the parts are now separate files, and the pictures have fewer sizes.

## 2.2.0

**Seven new parts, each with an example**

- **Joystick:** move the stick with the mouse or a finger, and push it to close its switch. The example moves a servo arm.
- **Relay module:** a small signal opens and closes a real contact. The example switches a fan.
- **Keypad 4x4:** press its 16 keys with the mouse, a finger or the keyboard. The example is a door lock with a code.
- **Stepper motor with its driver board:** one turn has 2048 steps. The example moves a pointer to the angle of a knob.
- **OLED display 128x64:** a small screen for text and shapes. The picture shows each pixel. The example draws a graph.
- **Clock DS3231:** it keeps the time with its own battery. You set the date and the time in its panel. The example is a clock with an alarm.
- **IR receiver with remote control:** press its 17 keys with the mouse, a finger or the keyboard. The example moves a robot arm.

**New libraries**

- `Keypad` for the keypad and `Stepper` for the stepper motor
- `Adafruit_SSD1306` and `Adafruit_GFX` for the OLED display, with the same pixels as the real libraries
- `RTClib` for the clock
- `IRremote` 4 for the IR receiver

**More help**

- **Test my wires** can test the new parts. Each new leg has a hover text.
- **Look it up** has 70 entries. Five of them are new and show the new libraries.
- The app tells you when a stepper motor loses steps. It also gives the reason.
- **A new README** with a moving picture, a gallery of all parts and a separate [install guide](https://github.com/arbindpd96/arduino-robotics-simulator-lab/blob/main/docs/INSTALL.md)

**Corrections**

- Data with `PROGMEM` uses no RAM, as on a real Uno.
- `__DATE__` and `__TIME__` work in each sketch.
- An unknown function name such as `toString` gives a clear message. Before, it could stop the compiler.
- `#include <SPI.h>` compiles. A sketch that uses the SPI bus gets a clear message, because the simulator does not have this bus.

## 2.1.1

- Rules for a friendly project, a private form for security problems and a guide for the maintainer
- The guide for contributors shows what happens after you open a pull request

## 2.1.0

- **New example:** a parking distance sensor. The buzzer beeps faster when an object comes nearer. Thanks to @TaichungLester.
- **Windows:** text files keep the same line endings, so the format check passes. Thanks to @Mohamedajab.

## 2.0.0

- **A new design for each screen.** One step, one yellow mark, one proof. Each step says what to do, what you see and why it works.
- New texts for all 26 lessons. A click on a marked word explains it.
- **A new layout for phones**, with tabs for the lesson, the circuit and the sketch
- **16 projects in four levels**, with 73 stages: from a reaction game to a warehouse robot
- **Save and open:** a file keeps the circuit, the wires, the sketch and your place in the lesson. Continue on any computer.
- **Look it up:** a code guide with 65 entries, a search and examples that go into your sketch
- **Send to my Uno:** connect a real Uno, check the circuit, send the sketch and compare the two texts. The website uses the Arduino IDE for the send step. Your own copy sends with one click.
- **Test my wires:** a small sketch tries each real part
- Soil moisture sensor, wheel encoders for the robot, and a warehouse and a second maze for the robot

## 1.2.1

- The public website counts page visits without cookies. It never sends a project. A copy on your own computer counts nothing.

## 1.2.0

- A new home page. A robot runs a real sketch at the top, and the visitor changes its speed and its turn.
- A circuit that builds itself with the scroll. The visitor can remove the resistor and burn the LED.
- Films of the debugger, the pin cards and the plotter, in the light and the dark theme
- A list of all parts, a data sheet, the limits, and the places to get help
- A picture for each link to a lesson, a challenge or an example

## 1.1.1

- The simulator is online: https://arduino-robotics-simulator-lab.vercel.app
- A wide picture in the README, and a picture for each link to the website
- Titles, descriptions, a page list and structured data for search engines
- Questions and answers on the home page

## 1.1.0

- Four layouts: Learn, Build, Code and Canvas
- Selection of many items with a frame, copy, paste, duplicate and move
- Notes on the canvas and a small map
- The list of parts is at the left side in the layouts Build and Canvas
- Five robot challenges with a result and three stars: parking, line race, race track, maze and room cleaner
- A share link that has the full project in it
- LM35 temperature sensor
- The app works on a public website. Then the browser saves the projects.
- A guide for contributors

## 1.0.0

The first stable version.

- An Arduino Uno in the browser: circuit solver, compiler and time in microseconds
- 26 lessons with drag and drop, and 8 complete projects
- A debugger with breakpoints, a variable view and slow motion
- Serial Monitor, plotter, pin scope and voltmeter
- A robot car that drives in a small area
- Hover cards that explain each port, hole and part
- A parts list and a connection list to build the circuit with a real Uno
