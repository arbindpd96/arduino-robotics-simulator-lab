# Status

Read this file first. Do the first open task. Change this file in the same commit as the work.

## M0. Foundation
- [x] Next.js 16, ES modules, server routes, projects in the `data` folder
- [x] arduino-cli and AVR core on the laptop
- [x] Git author and credential helper for `arbindpd96`
- [x] Prettier and ESLint, one format pass
- [x] `cppCheck.ts` works with `clang++` and `g++`
- [x] Home page, 404 page, error page
- [x] README with pictures, animations (`scripts/media.mjs`) and install steps for students
- [ ] `app/global-error.tsx`, no line longer than 160 characters
- [x] Browser smoke test (`scripts/smoke.mjs`), also in CI
- [ ] API tests for the server routes
- [x] CI file and licence
- [ ] Skills `add-part` and `add-lesson`
- [x] `docs/DECISIONS.md`
- [ ] `docs/ARCHITECTURE.md`

## M1. Workbench
- [x] Hover cards for each pin, board area, hole and part, Explain tool, key I, list of ports
- [x] Layouts: learn, build, code, canvas (`lib/ui/layout.js`)
- [x] Selection of many items, copy, paste, duplicate, notes, mini map (`lib/ui/group.js`, `lib/ui/minimap.js`, `lib/engine/circuit/clip.js`)

- [x] Robot challenges (`lib/engine/learn/challenges.js`, `lib/ui/challenge.js`) and share links (`lib/engine/learn/share.js`, `lib/ui/share.js`)
- [x] Public website: the server refuses its API, and the browser saves (`lib/ui/sync.js`)
- [x] `CONTRIBUTING.md`, issue forms, first tasks on GitHub
- [x] Home page as a lab bench (`app/page.tsx`, `components/home/`, `lib/home/`), link cards (`scripts/cards.mjs`)
- [x] Visit counter of the public website (`components/Visits.tsx`, `lib/visits.js`)
- [x] New design and new lesson texts (`app/lab.css`, `lib/ui/`, `lib/engine/learn/words.js`), layout for phones
- [x] Project file: save, open, continue (`lib/engine/learn/file.js`, `lib/ui/files.js`, `components/home/OpenFile.tsx`)
- [x] Code guide (`lib/engine/learn/lookup.js`, `lib/ui/lookup.js`)
- [x] 16 projects in four levels (`lib/engine/learn/projects-1.js` to `projects-4.js`, `app/(lab)/build/`)
- [x] Website on Vercel, search data (`lib/site.ts`, `app/sitemap.ts`, `app/robots.ts`, `components/Questions.tsx`)
- [x] Text for each public page, for people and search engines (`lib/pages.js`, `lib/titles.js`, `components/About.tsx`, `scripts/pages.mjs`)
- [x] Class mode, part A: the task link, the hand-in file, the new check and the table (`lib/engine/learn/class.js`, `lib/engine/learn/recheck.js`)
- [x] Class mode, part B: the task link, the own place and the hand-in (`app/(lab)/class/task/`, `lib/ui/class.js`)
- [x] Class mode, part C: the pages of the teacher (`app/class/`, `components/class/`, `lib/class/`)
- [ ] An extra button or potentiometer that the sketch does not use can make a correct lesson fail (L05, L06, L08, L12, L13, L17 to L20, L22)
- [ ] Some incomplete works pass the checks: L16 without the text "Temp: ", L18 without the change of the LED, L19 without `request = false`, and some turn or stop commands of the robot in L24 to L26
- [ ] The project `b-reaction` can give a wrong reason for an unusual score text, or for two real players when the sketch sends the winner late

## M2. Part platform and P1 catalogue
- [ ] One file for each part, contract test, demos
- [ ] New solver elements
- [ ] Bus decoders and libraries
- [ ] All P1 parts

### Version 2.2.0: seven common parts (milestone complete)
- [x] Joystick (#13) and relay module (#14): `joystick.js` and `relay-module.js` in `lib/engine/parts/`
- [x] Keypad (#15) and stepper motor (#16): `keypad.js` and `stepper.js` in `lib/engine/parts/`, libraries with the same file names in `lib/engine/rt/`
- [x] The examples of these four parts compile for the Uno with arduino-cli
- [x] OLED display (#19): `lib/engine/parts/oled.js`, libraries in `lib/engine/rt/gfx.js`. Its example compiles with arduino-cli.
- [x] Clock DS3231 (#17): `lib/engine/parts/ds3231.js`, the library `lib/engine/rt/rtclib.js`, the example `clock`, `tests/clock.test.js`. Its example compiles with arduino-cli.
- [x] IR receiver with remote control (#18): `ir-receiver.js` and `remote.js` in `lib/engine/parts/`, library `lib/engine/rt/irremote.js`. The example compiles for the Uno with arduino-cli.
- [x] One file for each of these parts and libraries. `lib/ui/module-views.js` has their pictures.
- [x] New README design, `docs/INSTALL.md`, moving banner and part pictures (`node scripts/media.mjs hero,parts`)
- [x] Version 2.2.0 in `package.json`, and the full list of changes in `CHANGELOG.md`

### Version 2.2.1: text for each public page
- [x] Version 2.2.1 in `package.json`, and the list of changes in `CHANGELOG.md`

### Version 2.2.2: Google Search Console
- [x] `public/google13eac73856c3a438.html` confirms the owner of the website. Do not remove or change this file. Google reads it again at intervals.
- [x] Version 2.2.2 in `package.json`, and the list of changes in `CHANGELOG.md`

### Version 2.3.0: class mode
- [x] Teacher side: the pages `/class` and `/class/review` (`app/class/`, `components/class/`, `lib/class/`), with the tests `tests/class-review.test.js` and `scripts/smoke-class.mjs`
- [x] Corrections after the reviews: a name of invisible letters, the checks of a closed tab, the reason in L05, and the text about the limits of the checks
- [x] README section for teachers. Its picture comes from `node scripts/media.mjs classes` (`scripts/class-media.mjs`).
- [ ] Open the CSV file in a full spreadsheet program. The test used only the preview of macOS.
- [x] Version 2.3.0 in `package.json`, and the list of changes in `CHANGELOG.md`

### Version 2.4.0: multimeter and circuit diagram
- [x] Circuit diagram: `symbols.js`, `diagram.js` and `diagram-svg.js` in `lib/engine/circuit/`, `lib/ui/diagram.js`, with the tests `tests/diagram.test.js` and `scripts/smoke-diagram.mjs`. `scripts/smoke-together.mjs` tests it with the multimeter
- [x] The panel of the multimeter shows the circuit errors, and it leaves the tools of the breadboard free
- [x] README section with a picture of both tools (`node scripts/media.mjs instruments`), and the texts of the home page
- [x] Version 2.4.0 in `package.json`, and the list of changes in `CHANGELOG.md`
- [ ] The layout of the diagram moves after an edit of a wire. Possible corrections: a short transition, or a fixed column for each block.
- [ ] Some tag names in the diagram are not clear, for example `M1.wire B`
- [ ] Test both tools with a real screen reader and on a real phone. The present tests use Chrome with touch mode.

### Version 2.5.0: block coding
- [x] Engine: `AS.blocks` in `lib/engine/blocks/` reads a sketch as blocks and changes it as text, with the tests `tests/blocks*.test.js`. `EACH=1` tries each move that the blocks offer
- [x] Block view: `lib/ui/blocks.js` with `blocks-draw.js`, `blocks-places.js`, `blocks-palette.js` and `blocks-drag.js`, styles in `app/blocks.css`, tests in `scripts/smoke-blocks.mjs` and `tests/stops.test.js`. The editor sends one `change` event for each change of its text, and typed text is always in the undo list of the app
- [ ] Blocks for `switch`, `do` and lists of values. Now they are code blocks.
- [x] Loops: the engine calculates if a count block comes to its end (`lib/engine/blocks/turns.js`)
- [x] README section with a picture (`node scripts/media.mjs blocks`), a start with blocks on the home page, and the texts for teachers
- [x] Version 2.5.0 in `package.json`, and the list of changes in `CHANGELOG.md`
- [ ] Loops, `!=`: a limit outside the range of the type is accepted, for example `i != 256` with a `byte`. The loop never ends (`turns.js`)
- [ ] Loops, sign in a part of the step: the check must use the text after the edit, with its new `( )`. Now `2 - 1 * 1` can become `2 - (1 + 1)`, which is 0 (`edit.js`, `start.js`)
- [ ] Loops, `==`: a new step of 0 is accepted in `i == 0` (`turns.js`)
- [ ] `if (x) { LOG(5) }` on one line locks the blocks if the macro `LOG` can be empty (`read.js`)
- [ ] Loops: the check does not know the number of a constant, for example `const int MAX = 300;` as the limit of a `byte`
- [ ] Tests: no test changes a loop that is endless already (`stopsNever()` in `start.js`)
- [ ] Loops: a step such as `i -= 0.5` with an `int` ends on a real board, but the engine refuses it
- [ ] A code block with a long line keeps its scroll position after a different block moves to its place
- [ ] Text by composition, for example Japanese or accents, can give an extra Undo step
- [ ] A middle click on "Start with blocks" on the home page does not save the view (`BlocksLink.tsx`)
- [x] A change of the view keeps the boxes of the text field (`app/blocks.css`). Chromium 161 makes them slowly for a long sketch, and more slowly each time.
- [ ] A phone tab and the layout with no code hide `#code` with `display: none`. In Chromium 161, a sketch of 3000 lines then needs more than 1 second to show again.
- [ ] Chromium 161 keeps the old lines of the text field, so a block edit in a very long sketch can need more than 1 second. With 2900 calls, the same edit took 470 to 1722 ms on a fast Mac. The change of the text field alone took 90 to 1069 ms, and about 15 ms in Chrome 159 (`splice()` in `lib/ui/editor.js`). The speed test clears the memory first, so it does not show this (`scripts/speed.mjs`).
- [ ] Test the blocks with a real screen reader, on a real phone, and in Firefox and Safari. The present tests use Chrome with touch mode.

### Version 2.5.1: exact texts
- [x] The home page, the README and `CLAUDE.md` say only what is true
- [x] `attachInterrupt()` with `LOW` repeats while the pin is low (`lib/engine/rt/scheduler.js`)

### Version 2.6.0: how it was built
- [x] The page `/how-it-was-built` (`app/how-it-was-built/`), the author at the end of the home page and in the search data (`AUTHOR` in `lib/site.ts`), with checks in `scripts/pages.mjs` and `scripts/smoke.mjs`
- [x] Version 2.6.0 in `package.json`, and the list of changes in `CHANGELOG.md`

### Version 2.7.0: easier to find
- [x] A page for each part that a page uses (`lib/part-pages.js`, `app/part/`, `components/TextFrame.tsx`, `lib/home/box.js`)
- [x] A lesson and an example show the sketch. With wires, they also show the connections and the circuit diagram (`lib/pages.js`, `app/diagrams/`, `components/About.tsx`)
- [x] The date of the last change of each page, in the text, the sitemap and the search data (`scripts/dates.mjs`, `lib/page-dates.js`, `lib/dates.js`)
- [x] `/llms.txt` (`app/llms.txt/`), and the name of the website and the version in the search data (`components/Questions.tsx`)
- [x] The public home page is a file (`app/page.tsx`), and the workbench does not move when the app starts (`app/lab.css`)
- [x] Checks in `tests/pages.test.js` and `scripts/pages.mjs`
- [x] Corrections after the review: the frame of a picture on a phone, the number in a part heading, the words of a part page, the local date and the list of libraries
- [x] Version 2.7.0 in `package.json`, and the list of changes in `CHANGELOG.md`
- [ ] The owner sends the sitemap again in Google Search Console, and adds the website to Bing Webmaster Tools
- [ ] On a slow phone, a page with a workbench shows its largest text after about 4 seconds. The app code is large.

## M3. Instruments
- [x] Multimeter with probes and fuses: `lib/engine/circuit/meter.js`, `lib/ui/meter.js`, `tests/meter.test.js`, `scripts/smoke-meter.mjs`
- [ ] Oscilloscope, supply, function generator, logic analyser

## M4. Environment
- [ ] World model, scenes, panel, feedback

## M5. Real compiler and real board
- [x] The compiler of the simulator gives a clear error for very deep nesting: `lib/engine/cpp/parser.js`, `tests/cpp.test.js`
- [x] String functions keep the type of a character, and a comparison with a number gives an error: `lib/engine/cpp/compiler.js`, `tests/cpp.test.js`
- [x] A wire between two Uno pins connects both pins: `lib/engine/sim/problems.js`, `tests/circuit.test.js`
- [x] Server build with arduino-cli (`lib/server/build.ts`, `app/api/build`)
- [x] Send to a real Uno with Web Serial (`lib/board/`, `lib/ui/uno.js`), wire test (`lib/engine/learn/wiretest.js`)
- [ ] Test with a real board. The present tests use `scripts/pretend-uno.js`.
- [ ] Install the Arduino libraries for Servo, LCD, DHT and NeoPixel. Ask the user first.
- [ ] avr8js core, fixtures

## M6. 3D bench
- [ ] Bench, models, live state, fallback

## M7. Course
- [ ] Lessons 27 to 72

## M8. Release
- [ ] P3 parts, README media, final review

## Later
- [ ] Raspberry Pi

## Last green run
30 Dec 2026: format, lint, typecheck, 1791 unit tests, 123 sketches and the build. 100 browser tests.
