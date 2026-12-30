# Decisions

One short record for each decision.

## 1. Heading font from an npm package (26 Dec 2026)

- **Decision:** the home page and the link cards use Bricolage Grotesque from `@fontsource-variable/bricolage-grotesque`.
- **Reason:** `next/font/google` downloads the font at each build. The npm package has a fixed version, so a build needs no other download.
- **Licence:** SIL Open Font License 1.1.

## 2. Link cards from Chrome, not from `next/og` (26 Dec 2026)

- **Decision:** `scripts/cards.mjs` makes a PNG file for each lesson, challenge and example. Git has the files.
- **Reason:** the drawings use SVG text, gradients and filters. Chrome shows them exactly as the app does.
- **Result:** run `node scripts/media.mjs cards` after a change to a title or a circuit. A unit test finds a missing card.

## 3. The home page runs the real engine (26 Dec 2026)

- **Decision:** the race and the circuit on the home page use `lib/engine`, not a film.
- **Reason:** the visitor sees what the product does. `tests/home.test.js` checks each result that the page describes.

## 4. Visit counter from `@vercel/analytics` (26 Dec 2026)

- **Decision:** the public website uses Vercel Web Analytics. The layout adds it only in a build on Vercel.
- **Reason:** the author wants to know which pages people use and where they come from. This tool needs no cookies and no server of our own.
- **Privacy:** `lib/visits.js` removes the text after `#` and `?`, and the project name. A shared link has the full project there.

## 5. Projects are a separate list (26 Dec 2026)

- **Decision:** `AS.projects` is beside `AS.lessons`. The two lists use the same step shape and the same `AS.LessonRun`.
- **Reason:** a project gives a goal and no wiring marks. The 26 lessons, their numbers and the saved progress do not change.
- **Rule:** each stage has one answer, and the test runs it. The start of a stage must not pass its own check.

## 6. The browser sends the program to the Uno (26 Dec 2026)

- **Decision:** `lib/board/` speaks the STK500 protocol of the Uno through Web Serial. The server only builds the program.
- **Reason:** the browser asks the person to select the port. The server needs no access to USB, and the same code can work on a website later.
- **Limit:** Chrome and Edge on a computer have Web Serial. Other browsers get the file for the Arduino IDE.

## 7. No compiler for the Uno in the browser (26 Dec 2026)

- **Decision:** the public website does not build a sketch for a real Uno. A local copy uses arduino-cli.
- **Reason:** the available WebAssembly build of avr-gcc has the GPLv3 licence, and its package does not include the matching source.
- **Result:** the website gives the `.ino` file. It can still read the text of the real Uno.

## 8. The wire test uses no library (26 Dec 2026)

- **Decision:** `AS.wireTest()` writes a sketch that controls the servo and the LCD directly.
- **Reason:** a beginner can run the test before the installation of a library. A failed test then shows a wire problem and not a library problem.

## 9. A project file and not an account (26 Dec 2026)

- **Decision:** a person continues on a different computer with a `.json` file.
- **Reason:** the website has no server storage, and children need no account. The file has the project and the place in the lesson, but no personal data.

## 10. The OLED display uses its own copy of the shapes and the font (28 Dec 2026)

- **Decision:** `lib/engine/rt/gfx.js` draws with the same steps as Adafruit_GFX. `lib/engine/rt/glcdfont.js` has its font and its BSD licence.
- **Reason:** each pixel must be at the same place as on a real display. The app needs no new npm package.
- **Result:** the part receives the real I2C bytes of the chip SSD1306. A sketch can also use only the `Wire` library.

## 11. The text of a page is below the workbench (28 Dec 2026)

- **Decision:** each public page has a text below the workbench. `lib/pages.js` makes it from the data of the lesson, project, challenge or example.
- **Reason:** a search engine reads the first HTML. A person can read the same text, so nothing is hidden.
- **Rule:** the text of a project or a challenge never shows a solution. `tests/pages.test.js` checks this.
- **Result:** the workbench still fills the first screen. A scroll inside its panels does not move the page.

## 12. The drawings of the parts are files (28 Dec 2026)

- **Decision:** the home page shows the parts as images from `/drawings/<kind>.svg`.
- **Reason:** Next.js sends a drawing in the page two times: as HTML and as data for React. The page had 474 kB and now has 265 kB.
- **Since 2.7.0:** the files of the servo and the remote control have room for the arm and the lamp (`lib/home/box.js`). All drawings are files.

## 13. The multimeter is a tool and a real load (29 Dec 2026)

- **Decision:** the meter is not a part of the project. During a run it adds one element to the live circuit. Without power it measures a separate circuit with its own source.
- **Reason:** a learner sees the same load, fuse and OL as on a real meter. The checks of a lesson use the project, so they do not see the meter.
- **Limit:** without power, a battery is not in the circuit and each pin of the Uno is open. A real chip can show a value there.

## 14. The circuit diagram has tags, and no general wire router (29 Dec 2026)

- **Decision:** `AS.diagram` starts at each pin of the Uno and draws the parts as a tree. A net with more than one piece gets a tag with its name at each piece.
- **Reason:** each block has its own frame, so lines and symbols cannot overlap. Real diagrams use tags for supplies and long connections too.
- **Symbols:** the resistor is the rectangle of IEC 60617. The app uses it everywhere in the diagram.
- **Proof:** `tests/diagram-reader.js` reads the connections from the lines, dots and tags only. They must be equal to `AS.netlist`.
- **Limit:** a net can have tags at two places that are near each other. A note and the remote control have no legs, so they are not in the diagram.

## 15. Blocks are a view of the sketch, with our own reader (29 Dec 2026)

- **Decision:** the text of the sketch is the only truth. `AS.blocks` in `lib/engine/blocks/` reads it as blocks. Each block edit is one replacement in the text.
- **Reason:** the code, the lessons, the checks and the files always agree. No block data goes into a project.
- **Not Blockly:** Blockly keeps its own workspace and does not read C++. We need a reader in each case, and two truths can become different.
- **Code with no block:** it shows as a code block with its real text. It can move, but it never changes.
- **Damaged text:** the reader gives the line and the reason. It does not guess, and it refuses each edit.
- **Limit:** a body without `{ }` gets them when a block goes in or out. They stay after the block goes back.
- **Limit:** a block that shares its line with a different block goes to its own line, and it stays there.
- **Proof:** each edit compares all words, signs and comments with the old sketch. A difference outside the changed block stops the edit. Only new `{ }`, `( )` and lines at the top can come.
- **Loop counters:** a new block never selects a counter by itself. The counter of a repeat block is not in the lists, because the block does not show it. A count block shows its counter, so its value is in the lists.
- **Repeat or count:** "repeat 10 times" shows only if the loop really turns 10 times. Each other `for` shows as a count block.
- **Start values:** a value that leaves the control part of a loop leaves a value that ends the loop, if the engine can calculate it (`lib/engine/blocks/start.js`). The step gets 1.
- **Endless loops:** an edit cannot make a count block endless if its start, limit and step are numbers (`lib/engine/blocks/turns.js`). A counter that is too large for its type is also endless.
- **Limit:** the engine does not know the numbers in variables and sensors. After an edit, `while (0 + b < goal)` or a step of `digitalRead(2)` can be endless.
- **Text from a stranger:** no word of a sketch is the key of a plain object. Very deep text gives an error or a code block.

## 16. A lesson page shows its sketch and its circuit (30 Dec 2026)

- **Decision:** the text of a lesson has the connections, the circuit diagram, the reason of each step and the complete sketch. An example gets the connections and the diagram. It had its sketch before.
- **Reason:** a person who searches for a circuit wants the wires and the code. Before, a lesson page had 178 to 346 words, no wires and no code.
- **Not a new answer:** the help of each lesson step already shows the answer in the workbench.
- **Rule:** a project and a robot challenge are tasks. Their text shows no sketch, no connections, no diagram and no reason. `tests/pages.test.js` checks this.
- **One source:** the page uses `AS.connections` and `AS.diagram`, as the workbench does. The diagram is a file from `/diagrams/<page>.svg`.
- **Limit:** lessons 1 and 4 have no wires, so they have no diagram.

## 17. A part has a page if a page uses it (30 Dec 2026)

- **Decision:** `lib/part-pages.js` makes one page for each part that a lesson, a project, a challenge or an example uses. Now 34 of 37 parts have a page.
- **Reason:** people search for a part by its name or number, for example HC-SR04. The page says what the part does and how you connect it. 30 pages show the connections in a lesson or an example.
- **No empty pages:** a part that no page uses gets no page. Its page could not show connections or links.
- **One source:** the texts are the hover texts of `AS.info` and the fields `about`, `real` and `bom` of the part. The page has no second copy of a text.
- **No workbench:** the page is plain text in `components/TextFrame.tsx`. It loads no app code, so it is fast on a phone.
- **Heading:** the heading has the number of the real part, for example "Distance sensor (HC-SR04)". It comes from the text of the real part, if this text is the name and the number only. Now 11 parts have it.
- **Words:** the word list gives "output", "input" and "row" the meaning of one part. They show only on the page of the Uno or the breadboard.
- **A new part:** it gets its page when a lesson or an example uses it. Add a search title to `PARTS` in `lib/titles.js`.

## 18. The date of a page comes from its text (30 Dec 2026)

- **Decision:** `node scripts/dates.mjs` writes `lib/page-dates.js`. Each page has a short number of its text and the date of its last change.
- **Reason:** Google uses the date of a sitemap only if it is always true. The date of the build is not the date of the text.
- **Use:** the text of the page, the sitemap and the search data show the same date.
- **Proof:** `tests/pages.test.js` fails if a text is newer than its date. The message gives the command.
- **Date:** the command writes the date at the place of the person who runs it.
- **Limit:** the home page, the class page and the story page use their source files and the lists of `lib/catalog.ts`. A change of their code also gives a new date.
- **Version:** a new version number alone gives no new date. The text is the same.

## 19. The public home page is a file (30 Dec 2026)

- **Decision:** the home page reads the data folder only on your own computer. On Vercel, Next.js makes the page one time, at the build.
- **Reason:** the public website has no data folder. The server made the same page again for each visit, and no cache kept it.
- **How:** `app/page.tsx` calls `connection()` if `VERCEL` is not set. The progress of a learner on the website comes from the browser, as before.

## 20. A map for AI assistants, and no promise (30 Dec 2026)

- **Decision:** `/llms.txt` lists each public page with one sentence, and says what the simulator cannot do.
- **Reason:** it costs one small route, and some AI tools read it. It uses the texts of `lib/pages.js`.
- **No promise:** no large search engine says that it uses this file. Google says that its search does not need it.
- **Not done:** a second file with the full text of all pages. The pages are plain HTML already.
- **Search data:** the FAQ data stays, but Google shows no FAQ result since 2026. A rating or a review is not in the data, because the project has none.
