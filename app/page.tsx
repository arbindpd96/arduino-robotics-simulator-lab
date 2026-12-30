import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import Brand from '@/components/Brand';
import ActionWatch from '@/components/home/ActionWatch';
import Bench from '@/components/home/Bench';
import BlocksLink from '@/components/home/BlocksLink';
import Clip from '@/components/home/Clip';
import OpenFile from '@/components/home/OpenFile';
import Parts, { Part } from '@/components/home/Parts';
import Race from '@/components/home/Race';
import { Best, LessonRows, StartButton, type Saved } from '@/components/Progress';
import Questions from '@/components/Questions';
import {
  BUILD_LEVELS,
  builds,
  carAt,
  challenges,
  examples,
  lessons,
  LEVELS,
  libraries,
  parts,
  SUMMARY
} from '@/lib/catalog';
import AS from '@/lib/engine/index.js';
import { bench, benchHtml } from '@/lib/home/draw.js';
import { raceCode, RANGE, START } from '@/lib/home/race.js';
import { list } from '@/lib/server/store';
import { ABOUT, AUTHOR, NAME, REPO, SITE, STORY } from '@/lib/site';
import '@/lib/ui/editor.js';
import real from '@/docs/media/real-uno.png';
import canvas from '@/docs/media/canvas.png';
import blocks from '@/docs/media/blocks-sensor.png';
import pkg from '@/package.json';
import styles from './home.module.css';

const PATHS = '<path class="old" data-k="old"/><path class="trail" data-k="t"/>';
const track = AS.world.svg('track') + PATHS + carAt('track');
const circuit = bench(true);
const LEVEL_PART: Record<string, string> = { 1: 'led', 2: 'pot', 3: 'servo', 4: 'seg7' };
const BUILD_TEXT: Record<string, string> = {
  1: 'Your first own machines, with lights, sounds and a display',
  2: 'Machines that measure and move',
  3: 'Robots and machines that decide',
  4: 'Work at college level: control, protocols and memory'
};
const FIRST = `${REPO}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`;

/** A jumper wire between two sections. It draws itself with the scroll. from and to are per cent of the width. */
function Wire({ color, from, to }: { color: string; from: number; to: number }) {
  const [a, b] = [from, to].map(n => n * 12.88);
  return (
    <svg className={styles.wire} viewBox="0 0 1288 150" aria-hidden="true">
      <path pathLength="1" d={`M${a} 12C${a} 105 ${b} 45 ${b} 138`} stroke={color} />
      <circle cx={a} cy="12" />
      <circle cx={b} cy="138" />
    </svg>
  );
}

export default async function Home() {
  // The progress comes from the data folder. The public website has no data folder, so its home page is a file.
  if (!process.env.VERCEL) await connection();
  const saved = ((await list()).progress?.v ?? {}) as Saved,
    start = { lessons, saved };
  return (
    <div className={styles.page} data-page="">
      <a className={styles.skip} href="#lessons">
        Go to the lessons
      </a>
      <svg className={styles.defs} width="0" height="0" aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: AS.viewDefs() }} />
      </svg>
      <header className={styles.top}>
        <div className={styles.in}>
          <a className={styles.brand} href="#race">
            <Brand />
          </a>
          <nav aria-label="Page">
            <a href="#build">Features</a>
            <a href="#lessons">Lessons</a>
            <a href="#projects">Projects</a>
            <a href="#challenges">Challenges</a>
            <Link href="/class">Teachers</Link>
            <a href="#support">Support</a>
            <a href={REPO}>GitHub</a>
          </nav>
          <span className={styles.topAction}>
            <StartButton {...start} look="small" />
          </span>
        </div>
      </header>

      <main>
        <section id="race" className={styles.hero}>
          <div className={styles.in}>
            <div className={styles.pitch}>
              <h1>
                <span>Learn robotics.</span> <span>No robot needed.</span>
              </h1>
              <p>
                A free Arduino Uno simulator in your browser. Build circuits, use blocks or real code, and race a robot.
              </p>
              <div className={styles.actions}>
                <StartButton {...start} />
                <BlocksLink />
                <Link className={styles.second} href="/project/new">
                  Build freely
                </Link>
                <OpenFile />
              </div>
              <p className={styles.small}>Free. No account. Nothing to install.</p>
            </div>
            <Race picture={track} sketch={raceCode(START)} start={START} range={RANGE} />
          </div>
        </section>

        <nav className={styles.verbs} aria-label="Features">
          <p className={styles.in}>
            In the lab you <a href="#build">build a circuit</a>, <a href="#blocks">use blocks</a>,{' '}
            <a href="#write">write code</a>, <a href="#faults">find faults</a>, <a href="#inside">measure signals</a>,{' '}
            <a href="#lessons">learn step by step</a>, <a href="#projects">make a large project</a>,{' '}
            <a href="#challenges">race a robot</a>, <a href="#share">share your work</a> and{' '}
            <a href="#real">send it to a real Uno</a>.
          </p>
        </nav>

        <Wire color="#cf2e24" from={14} to={72} />
        <div className={styles.in}>
          <Bench circuit={benchHtml(circuit)} code={AS.highlight(circuit.code.trimEnd()).split('\n')} />
        </div>

        <section id="blocks" className={styles.block}>
          <div className={styles.in}>
            <h2>New to code? Start with blocks.</h2>
            <p className={styles.lead}>
              Drag a block to its place. The C++ code changes at the same time. On a phone, tap Code to see it. When you
              are ready, click Code and type.
            </p>
            <Image
              className={styles.still}
              src={blocks}
              alt="The sketch of a motion alarm as blocks, with the same sketch as C++ code beside it"
              sizes="(max-width: 1288px) 100vw, 1288px"
            />
            <p className={styles.blocksStart}>
              <BlocksLink>Do lesson 1 with blocks</BlocksLink>
            </p>
          </div>
        </section>

        <section className={styles.ask}>
          <div className={styles.in}>
            <h2>You saw how it works. Now make your first LED blink.</h2>
            <div>
              <StartButton {...start} />
              <p className={styles.small}>
                Lesson 1 needs {lessons[0].minutes === 5 ? 'five' : lessons[0].minutes} minutes.
              </p>
            </div>
          </div>
        </section>

        <section id="inside" className={styles.block}>
          <div className={styles.in}>
            <h2>See what happens inside</h2>
            <div className={styles.inside}>
              <div>
                <Clip
                  name="debug"
                  alt="The sketch stops at a line after a button press. The Variables tab shows the values."
                />
                <h3>Stop at any line</h3>
                <p>Click a line number to stop there. Then do one line at a time and read each variable.</p>
              </div>
              <div>
                <Clip name="explain" alt="Cards explain pin 3, the chip, the USB port and the 5V port of the Uno" />
                <h3>Point at a pin to learn what it does</h3>
                <p>A card explains each pin, hole and part. It also shows the voltage at this moment.</p>
              </div>
              <div>
                <Clip
                  name="signal"
                  alt="The plotter draws the voltage of a knob while it turns, and an LED changes its brightness"
                />
                <h3>Look at a signal</h3>
                <p>The plotter and the pin scope draw each signal. Slow the time down to 1/1000 to see one pulse.</p>
              </div>
              <div>
                <Image
                  className={styles.still}
                  src={canvas}
                  alt="The Canvas layout: the parts are at the left, two parts are selected, and a note explains the sensor"
                  sizes="(max-width: 860px) 100vw, 720px"
                />
                <h3>Plan a large circuit</h3>
                <p>The Canvas layout has space for many parts. Select, copy and move them together, and add notes.</p>
              </div>
            </div>
          </div>
        </section>

        <Wire color="#f0c419" from={70} to={24} />
        <section id="lessons" className={styles.block}>
          <div className={styles.in}>
            <h2>{lessons.length} lessons, from one LED to a robot</h2>
            <p className={styles.lead}>
              Each lesson adds one new idea. A step gets a tick when your circuit and your sketch work. Your own
              solution is correct too.
            </p>
            {Object.entries(LEVELS).map(([lv, name]) => {
              const set = lessons.filter(l => l.level === +lv);
              return (
                <div className={styles.level} key={lv}>
                  <div className={styles.levelHead}>
                    {LEVEL_PART[lv] ? (
                      <Part kind={LEVEL_PART[lv]} />
                    ) : (
                      <svg
                        viewBox="-10 -10 20 20"
                        width="110"
                        height="110"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: AS.world.car }}
                      />
                    )}
                    <h3>{name}</h3>
                    <p>
                      {set.length} lessons, {set.reduce((n, l) => n + l.minutes, 0)} minutes
                    </p>
                  </div>
                  <LessonRows saved={saved} lessons={set} />
                </div>
              );
            })}
          </div>
        </section>

        <Wire color="#e06a1b" from={24} to={68} />
        <section id="projects" className={styles.block}>
          <div className={styles.in}>
            <h2>{builds.length} projects, from a game to a warehouse robot</h2>
            <p className={styles.lead}>
              A project has four or five stages. The text says what your machine must do, and you decide how. The
              simulator checks each stage.
            </p>
            {Object.entries(BUILD_LEVELS).map(([lv, name]) => {
              const set = builds.filter(p => p.level === +lv);
              return (
                <div className={styles.builds} key={lv}>
                  <h3>
                    {name} <span>{BUILD_TEXT[lv]}</span>
                  </h3>
                  <ul>
                    {set.map(p => (
                      <li key={p.id}>
                        <Link href={`/build/${p.slug}`}>
                          <Image
                            src={`/cards/build-${p.slug}.png`}
                            alt=""
                            width={960}
                            height={600}
                            sizes="(max-width: 860px) 240px, 300px"
                          />
                          <strong>{p.title}</strong>
                          <span>{p.make}</span>
                          <span className={styles.goal}>
                            {p.stages.length} stages, about {p.hours} {p.hours === 1 ? 'hour' : 'hours'}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <Wire color="#2e9b4a" from={22} to={80} />
        <section id="challenges" className={styles.block}>
          <div className={styles.in}>
            <h2>Five robot challenges</h2>
            <p className={styles.lead}>Write the code, drive to the goal and win up to three stars.</p>
            <ul className={styles.challenges}>
              {challenges.map(c => (
                <li key={c.id}>
                  <Link href={`/challenge/${c.slug}`}>
                    <svg viewBox="-2 -2 204 154" aria-hidden="true" dangerouslySetInnerHTML={{ __html: c.picture }} />
                    <strong>{c.title}</strong>
                    <span>{c.about}</span>
                    <span className={styles.goal}>{c.goal}</span>
                    <Best id={c.id} unit={c.unit} saved={saved} />
                  </Link>
                </li>
              ))}
            </ul>
            <Link className={styles.second} href={`/challenge/${challenges[0].slug}`}>
              Try the first challenge
            </Link>
            <div id="share" className={styles.share}>
              <div>
                <h3>Send a challenge to a friend</h3>
                <p>A link to a challenge shows this card in a chat. Your friend clicks it and starts at once.</p>
                <p>
                  A project link has the full circuit and the sketch in it. Your friend gets a separate copy. No server
                  keeps your project.
                </p>
              </div>
              <Link href="/challenge/maze" className={styles.card}>
                <Image
                  src="/og/challenge-maze.png"
                  alt="The link card of the maze challenge, with the robot at its start"
                  width={1200}
                  height={630}
                  sizes="(max-width: 860px) 100vw, 480px"
                />
                <span>
                  <strong>Robot challenge: Maze</strong>
                  {new URL(SITE).host}
                </span>
              </Link>
            </div>
          </div>
        </section>

        <section id="examples" className={styles.block}>
          <div className={styles.in}>
            <h2>{examples.length === 8 ? 'Eight' : examples.length} small examples to open and change</h2>
            <ul className={styles.examples}>
              {[...examples]
                .sort((a, b) => +(b.id === 'weather') - +(a.id === 'weather'))
                .map(x => (
                  <li key={x.id}>
                    <Link href={`/example/${x.id}`}>
                      <Image
                        src={`/cards/example-${x.id}.png`}
                        alt=""
                        width={960}
                        height={600}
                        sizes={
                          x.id === 'weather' ? '(max-width: 860px) 100vw, 620px' : '(max-width: 860px) 120px, 300px'
                        }
                      />
                      <div>
                        <strong>{x.title}</strong>
                        <span>{x.about}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              <li>
                <div className={styles.empty}>
                  <strong>Or start with an empty board</strong>
                  <Link className={styles.second} href="/project/new">
                    Build freely
                  </Link>
                </div>
              </li>
            </ul>
          </div>
        </section>

        <section id="real" className={styles.real}>
          <div className={styles.in}>
            <div>
              <h2>
                When it works, send it to a real Uno <span className={styles.beta}>Beta</span>
              </h2>
              <ul>
                <li>The app lists the parts and each wire, with a box to mark.</li>
                <li>It checks the circuit for dangerous faults first.</li>
                <li>
                  A wire test tries your real parts. It names a part that gives no signal, so you can check its wires.
                </li>
                <li>You see the text of your real Uno beside the text of the simulator.</li>
              </ul>
              <p>
                This website gives you the .ino file for the Arduino IDE.{' '}
                <a href={`${REPO}#send-your-sketch-to-a-real-uno`}>Your own copy of the app</a> sends the sketch with
                one click. Use Chrome or Edge on a computer. The picture shows a simulated board. This function has no
                test with a real board yet.
              </p>
              <Link className={styles.onTeal} href="/example/weather">
                Open the weather station
              </Link>
            </div>
            <Image
              src={real}
              alt="The panel Send to my Uno with a simulated board: it is connected, the simulator finds no problem in the circuit, and the sketch runs"
              sizes="(max-width: 860px) 100vw, 760px"
            />
          </div>
        </section>

        <section id="support" className={styles.block}>
          <div className={styles.in}>
            <h2>What the simulator supports</h2>
            <p className={styles.lead}>{SUMMARY}</p>
            <h3>{parts.length} parts that work now</h3>
            <Parts>
              <h4>Do you miss a part?</h4>
              <p>Add it. The guide shows each step, and the LM35 sensor is a small example.</p>
              <a className={styles.second} href={`${REPO}/blob/main/CONTRIBUTING.md`}>
                Add a part
              </a>
            </Parts>
            <div className={styles.sheet}>
              <div>
                <h3>Data sheet</h3>
                <dl>
                  <div>
                    <dt>Board</dt>
                    <dd>Arduino Uno R3. The virtual Uno counts time in microseconds.</dd>
                  </div>
                  <div>
                    <dt>Language</dt>
                    <dd>
                      C++ sketches with setup() and loop(). Classes and interrupts work. An int has 16 bits, as on the
                      Uno.
                    </dd>
                  </div>
                  <div>
                    <dt>Libraries</dt>
                    <dd>
                      <code>{libraries.join(', ')}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Tools</dt>
                    <dd>
                      Serial Monitor, plotter, pin scope, multimeter with two probes, circuit diagram, breakpoints, a
                      variable view and slow motion to 1/1000 speed.
                    </dd>
                  </div>
                  <div>
                    <dt>Editor</dt>
                    <dd>
                      Blocks or text, four layouts, undo, copy and paste, notes, a small map, and a light and a dark
                      theme.
                    </dd>
                  </div>
                  <div>
                    <dt>Browser</dt>
                    <dd>Tests run in Google Chrome. Other new browsers can work, but there is no test for them.</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>The lab works with a finger. A computer with a mouse is easier for wires.</dd>
                  </div>
                  <div>
                    <dt>Without internet</dt>
                    <dd>
                      Run it on your own computer with Node.js 24.{' '}
                      <a href={`${REPO}#start-on-your-own-computer`}>Install steps</a>
                    </dd>
                  </div>
                  <div>
                    <dt>Your data</dt>
                    <dd>
                      Your projects stay in your browser. Save a file to continue on a different computer. This website
                      counts page visits without cookies.
                    </dd>
                  </div>
                  <div>
                    <dt>Price and licence</dt>
                    <dd>
                      Free and open source. <a href={`${REPO}/blob/main/LICENSE`}>MIT licence</a>
                    </dd>
                  </div>
                </dl>
              </div>
              <div>
                <h3>Not available yet</h3>
                <ul>
                  <li>Upload to a real board from this website. Your own copy of the app can do it.</li>
                  <li>An oscilloscope</li>
                  <li>
                    Blocks for <code>switch</code>, <code>do</code> and lists of values. They show as code in the
                    sketch.
                  </li>
                  <li>
                    More parts. The <a href={`${REPO}/blob/main/docs/CATALOGUE.md`}>plan</a> has more than 100.
                  </li>
                  <li>
                    C++ templates, lambdas, <code>new</code> and <code>delete</code>, inheritance,{' '}
                    <code>long long</code>, exceptions and registers such as <code>PORTB</code>
                  </li>
                  <li>Raspberry Pi</li>
                </ul>
                <h3>Where to get help</h3>
                <ul>
                  <li>
                    <a href="#questions">Read the questions on this page</a>
                  </li>
                  <li>
                    <a href={`${REPO}/issues/new/choose`}>Report an error or send an idea</a>
                  </li>
                  <li>
                    <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>Read the guide for contributors</a>
                  </li>
                  <li>
                    <a href={FIRST}>Find a small first task</a>
                  </li>
                </ul>
                <p className={styles.small}>
                  This is an open source project without a support team. An answer can take some time.
                </p>
              </div>
            </div>
          </div>
        </section>

        <Wire color="#2a62c9" from={78} to={30} />
        <section id="start" className={styles.block}>
          <div className={styles.in}>
            <h2>Where do you start?</h2>
            <ul className={styles.who}>
              <li>
                <h3>You are a student</h3>
                <p>Start with lesson 1. You need no board and no experience with code.</p>
                <StartButton {...start} />
              </li>
              <li>
                <h3>You are a young beginner</h3>
                <p>Start with blocks. Each block makes real C++ code. You can change to the code at any time.</p>
                <BlocksLink />
              </li>
              <li>
                <h3>You are a teacher</h3>
                <p>
                  Give your class a task with one link. Then check all the work on one page. It is free, and nobody
                  needs an account.
                </p>
                <Link className={styles.second} href="/class">
                  Make a class task
                </Link>
              </li>
              <li>
                <h3>You are a parent</h3>
                <p>Look at the {lessons.length} lessons. All of them are free, and nothing needs an install.</p>
                <a className={styles.second} href="#lessons">
                  See the lessons
                </a>
              </li>
              <li>
                <h3>You write software</h3>
                <p>
                  Add a part, a lesson or a correction. You can also <a href={REPO}>star the project on GitHub</a>.
                </p>
                <a className={styles.second} href={`${REPO}/blob/main/CONTRIBUTING.md`}>
                  Help to build it
                </a>
              </li>
            </ul>
          </div>
        </section>

        <div className={styles.in}>
          <Questions />
        </div>

        <section className={styles.last}>
          <svg className={styles.cable} viewBox="-110 -10 220 20" aria-hidden="true">
            <path d="M-110 0H110" stroke="#1b2023" strokeWidth="2.400" />
            <g dangerouslySetInnerHTML={{ __html: AS.world.car }} />
          </svg>
          <div className={styles.in}>
            <h2>Your first LED blinks in five minutes.</h2>
            <div>
              <StartButton {...start} look="onYellow" />
              <Link href="/project/new">Or build freely</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.foot}>
        <div className={styles.in}>
          <p>
            {NAME} is free and open source under the MIT licence. Your projects stay in your browser.
            <br />
            Arduino is a trademark of Arduino SA. This project is independent and has no connection with Arduino SA.
          </p>
          <nav aria-label="Project">
            <Link href="/class">Class mode for teachers</Link>
            <Link href={STORY}>How it was built</Link>
            <a href={REPO}>GitHub</a>
            <a href={`${REPO}/issues/new/choose`}>Report an error</a>
            <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>Help to build it</a>
            <a href={`${REPO}/blob/main/CHANGELOG.md`}>Version {pkg.version}</a>
          </nav>
          <p className={styles.credit}>
            <a href={AUTHOR.url}>Built by {AUTHOR.name}</a>
            <a href={ABOUT}>About this project</a>
          </p>
        </div>
      </footer>
      <div className={styles.bar}>
        <StartButton {...start} look="small" />
      </div>
      <ActionWatch />
    </div>
  );
}
