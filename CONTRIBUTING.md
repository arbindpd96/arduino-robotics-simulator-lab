# Help to build the simulator

Thank you for your help. Students use this project to learn robotics with no hardware, so each small change counts.

You do not need to know Arduino. You need some JavaScript. For some tasks you need no code.

## Find a task

- **Small tasks:** the label [good first issue](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
- **New parts:** the [list of parts](docs/CATALOGUE.md)
- **New lessons:** the [list of lessons](docs/COURSE.md)

Write a comment in the issue before you start. Then two people do not do the same work.

## Start

You need [Node.js 24](https://nodejs.org) and Git.

1. Make a fork of the project on GitHub.
2. Get your fork and make a branch from `staging`:

   ```bash
   git clone https://github.com/YOUR-NAME/arduino-robotics-simulator-lab.git
   cd arduino-robotics-simulator-lab
   git switch staging
   git switch -c my-change
   npm ci
   ```

3. Start the app with `npm run dev`. Open <http://localhost:3000>.
4. Make your change. The page shows it immediately.
5. Run all checks with `npm run verify`.
6. Push your branch. Then open a pull request to `staging`, not to `main`.

`main` has only stable versions.

## Add a part

This example is the LM35 temperature sensor. Search for `lm35` in the code to see each place.

| Step | File | What you add |
|---|---|---|
| 1 | `lib/engine/parts/basic.js` | The part: its legs, its settings and its electrical model |
| 2 | `lib/ui/views.js` | Its picture, as SVG. One hole of the breadboard is 10 units. |
| 3 | `lib/engine/learn/info.js` | A text for each leg. The app shows it when you point at the leg. |
| 4 | `lib/engine/sim/problems.js` | For a part with power legs: the names of these legs in the list `POWER` |
| 5 | `lib/ui/app.js` | Optional: the live value in the panel of the part (function `live`) |
| 6 | `tests/circuit.test.js` | A test that measures the correct voltage or current |
| 7 | `docs/CATALOGUE.md` | Move the part to the list "Present" |

A part with its own logic gets its own files:

- `lib/engine/parts/<kind>.js` has the part. The stepper motor in `stepper.js` is an example.
- `lib/engine/rt/<library>.js` has its library, if the part needs one. Call it at the end of `lib/engine/rt/runtime.js`.
- `lib/ui/module-views.js` has its picture.
- `tests/<kind>.test.js` has its tests. Use the functions of `tests/helpers.js`.

Add each new file of the engine to `lib/engine/index.js`.

The electrical model has these elements:

| Element | Function |
|---|---|
| `t: 'R'` | A resistor between the legs `a` and `b` |
| `t: 'V'` | A voltage source with the voltage `v` and the internal resistance `r` |
| `t: 'SW'` | A contact that is open or closed |

Use the values of the data sheet. Put a link to the data sheet in your pull request.

## Add a project

Add it to `lib/engine/learn/projects-1.js` (easy) to `projects-4.js` (difficult). Each stage has a goal, a check, two hints and one answer. The check reads the electrical result, so a student can use a different solution. Run `node tests/run.mjs projects`.

## Add an example project

Add it at the end of `lib/engine/learn/lessons-3.js` with the function `ex`. The present examples show you how. Then add a check to `tests/examples.test.js`.

Add a title for search engines to `lib/titles.js`. A new lesson or project needs one too. Use the words that a student types, for example "Arduino servo motor".

A part that a lesson or an example uses gets its own page. Add its title to `PARTS` in `lib/titles.js`.

Then run `node scripts/dates.mjs`. It writes the date of the last change of each page with a new text.

Make the picture for the link and for the home page. Start the app, then run `node scripts/media.mjs cards` and `node scripts/media.mjs drawings`. You need Google Chrome.

## Add a robot challenge

Add the area to `MAPS` in `lib/engine/parts/robot.js`. Add the goal, the rules and one answer to `lib/engine/learn/challenges.js`. The answer must give two stars, so a student can do better. The tests check this.

## Write simple text

Many students do not have English as their first language. Use this for all text in the app and in the documents:

- Keep a sentence to 20 words or fewer.
- Write one idea in each sentence.
- Use the active voice: "Connect the wire", not "The wire should be connected".
- Use the same word for the same thing each time.

## Rules for a pull request

- One pull request has one change.
- For a change that you can see, add a picture.
- `npm run verify` must pass.
- Ask before you add an npm package.
- Be friendly. Beginners are welcome here. The [rules for a friendly project](CODE_OF_CONDUCT.md) apply to each person.

## After you open a pull request

1. The maintainer reads your change and starts the checks. For your first pull request, the checks wait for this.
2. You get a review. If it asks for a change, push a new commit to the same branch.
3. The maintainer merges it into `staging`. It gets to `main` and the website with the next version.
4. The [list of changes](CHANGELOG.md) shows your name.

The maintainer uses [these steps](docs/MAINTAINING.md).

## Report a security problem

Do not open a public issue. Read [SECURITY.md](SECURITY.md).

## Report an error

Open an [issue](https://github.com/arbindpd96/arduino-robotics-simulator-lab/issues/new/choose). Add a share link of your project (**File**, then **Share with a link**). Then we can see the same circuit and the same sketch.
