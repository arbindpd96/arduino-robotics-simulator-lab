import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import home from '@/app/home.module.css';
import Brand from '@/components/Brand';
import frame from '@/components/class/class.module.css';
import JsonLd from '@/components/JsonLd';
import blocks from '@/docs/media/blocks-sensor.png';
import { ABOUT, ARTICLE, AUTHOR, card, REPO, SITE, STORY } from '@/lib/site';
import styles from './story.module.css';

const TITLE = 'How it was built: inside the Arduino simulator',
  DESCRIPTION =
    'See how a C++ sketch moves a virtual robot in your browser: the compiler, the clock, the circuit solver, the parts and the story of each version.';
export const metadata: Metadata = {
  ...card({
    path: STORY,
    file: 'how-it-was-built',
    title: TITLE,
    description: DESCRIPTION,
    alt: 'Inside the simulator: how it was built. An Arduino Uno with an OLED display.'
  }),
  title: { absolute: TITLE }
};

// The boxes of the drawing. "both" is a connection in the two directions.
const FLOW = [
  { name: 'Your sketch', text: 'C++ text or blocks' },
  { name: 'Compiler', text: 'writes JavaScript' },
  { name: 'Virtual Uno', text: 'runs it with a clock' },
  { name: 'Circuit solver', text: 'finds volts and amperes', both: true },
  { name: 'Parts', text: 'LEDs, motors, a robot', both: true }
];
const PARTS = [
  [
    'The compiler',
    'It reads your C++ sketch and writes JavaScript. This happens in your browser, not on a server. An int keeps its 16 bits, as on the Uno.'
  ],
  [
    'The virtual Uno',
    'Its clock counts microseconds. Each statement adds an estimated time. The sketch often gives control back to the page, so an endless loop does not stop your browser.'
  ],
  [
    'The circuit solver',
    'It calculates the voltage and the current in each part of your circuit. It divides the circuit into small groups and keeps results that it can use again.'
  ],
  [
    'The parts',
    'Each part is a small model. A servo reads the length of a pulse. A motor has friction. The robot car moves in small steps of 5 milliseconds.'
  ],
  [
    'The checks',
    'A lesson looks at the lights, the sound and the wires. It does not compare your sketch with one answer. The checks can miss an error.'
  ]
];
// Each step has its source in CHANGELOG.md, docs/DECISIONS.md or the commits.
const STEPS = [
  [
    '26 December 2026',
    'The first version is online',
    'The simulator moved to Next.js. Version 1.0.0 had 26 lessons, a debugger and a robot car. On the same day, it became a public website.'
  ],
  [
    '26 December 2026',
    'The home page runs the real engine',
    'The robot on the home page is not a film. It runs a real sketch, and you can change its speed.'
  ],
  [
    '27 December 2026',
    'Clear steps and larger projects',
    'Version 2.0.0 gave each screen a new design. It added 16 projects, a layout for phones and files to save your work.'
  ],
  [
    '28 December 2026',
    'Other people help',
    'Version 2.1.0 had the first work of two contributors: a parking sensor and a correction for Windows. Then version 2.2.0 added seven parts.'
  ],
  [
    '29 December 2026',
    'A class and a measuring bench',
    'Class mode gives teachers one link for a task. A multimeter and a circuit diagram came next. The meter is a real load in the calculation.'
  ],
  [
    '30 December 2026',
    'Blocks beside the code',
    'Version 2.5.0 added block coding. A block and its line in the code are two views of the same sketch.'
  ]
];
const data = [
  {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'How it was built', item: SITE + STORY }
    ]
  },
  {
    '@type': 'TechArticle',
    headline: TITLE,
    description: DESCRIPTION,
    url: SITE + STORY,
    image: `${SITE}/og/how-it-was-built.png`,
    inLanguage: 'en',
    author: AUTHOR
  }
];

/** An arrow between two boxes. On a phone, the style turns it down. */
const Arrow = ({ both }: { both?: boolean }) => (
  <svg viewBox="0 0 40 24" width="40" height="24">
    <path d={`M${both ? 9 : 2} 12H31`} />
    <path d="M25 5l7 7-7 7" />
    {both && <path d="M15 5l-7 7 7 7" />}
  </svg>
);

export default function StoryPage() {
  return (
    <div className={`${home.page} ${frame.page}`}>
      <header className={home.top}>
        <div className={home.in}>
          <Link className={home.brand} href="/">
            <Brand />
          </Link>
          <nav className={frame.nav} aria-label="Page">
            <Link href="/#lessons">Lessons</Link>
            <a href={REPO}>GitHub</a>
          </nav>
        </div>
      </header>
      <main className={`${home.in} ${frame.main} ${styles.main}`}>
        <header className={frame.head}>
          <nav aria-label="Breadcrumb">
            <Link href="/">Home</Link> / <span aria-current="page">How it was built</span>
          </nav>
          <h1>How it was built</h1>
          <p className={home.lead}>
            You write a sketch, and a robot moves on your screen. There is no Arduino chip behind it. This page shows
            what works inside, and how the project grew.
          </p>
        </header>

        <section>
          <h2>From your sketch to a moving robot</h2>
          <figure className={styles.figure}>
            <div
              className={styles.flow}
              role="img"
              aria-label="Drawing with five boxes. Your sketch goes to the compiler, and then to the virtual Uno. The virtual Uno and the circuit solver exchange data. The circuit solver and the parts exchange data."
            >
              {FLOW.map(({ name, text, both }, i) => (
                <div key={name} className={styles.stop}>
                  {i > 0 && <Arrow both={both} />}
                  <div className={styles.box}>
                    <b>{name}</b>
                    <span>{text}</span>
                  </div>
                </div>
              ))}
            </div>
            <figcaption>
              Data goes in the two directions between the Uno, the circuit and the parts. A button can change a pin, and
              a pin can change an LED.
            </figcaption>
          </figure>
          <dl className={styles.parts}>
            {PARTS.map(([name, text]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2>The story, version by version</h2>
          <ol className={styles.story}>
            {STEPS.map(([day, title, text]) => (
              <li key={title}>
                <span>{day}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p>
            The <a href={`${REPO}/blob/main/CHANGELOG.md`}>list of changes</a> has all versions. The{' '}
            <a href={`${REPO}/blob/main/docs/DECISIONS.md`}>list of decisions</a> gives the reasons.
          </p>
        </section>

        <section className={styles.choice}>
          <div>
            <h2>One decision: blocks are a view of the code</h2>
            <p>
              The C++ text is the only truth. The app reads the text and draws it as blocks. When you move a block, the
              app moves its lines in the text. Your other code and your comments stay.
            </p>
            <p>
              We did not use Blockly, because it keeps its own data and does not read C++. Two copies of one sketch can
              become different. With one text, the lessons, the checks and the files always agree.
            </p>
          </div>
          <Image
            src={blocks}
            alt="A motion alarm in the simulator. The circuit is at the left. The same sketch shows as colored blocks and as C++ code. One block and its line are marked."
            sizes="(max-width: 860px) 100vw, 720px"
          />
        </section>

        <section>
          <h2>What it cannot do</h2>
          <ul className={styles.limits}>
            <li>It does not run the machine code of the Uno. The time of each line is an estimate.</li>
            <li>Many parts are simpler than real parts. A sensor for temperature gets its value from a slider.</li>
            <li>The function for a real Uno (beta) has no test with a real board yet.</li>
          </ul>
        </section>

        <section className={styles.end}>
          <h2>Do you want the details?</h2>
          <p>
            {AUTHOR.name} built this simulator and wrote a longer article about it. You can also read{' '}
            <a href={ABOUT}>about this project</a>.
          </p>
          <a className={home.primary} href={ARTICLE}>
            Read the full article
          </a>
        </section>
        <JsonLd data={data} />
      </main>
      <footer className={home.foot}>
        <div className={home.in}>
          <p>Free and open source under the MIT licence.</p>
          <nav aria-label="Project">
            <Link href="/">Home page</Link>
            <a href={`${REPO}/issues/new/choose`}>Report an error</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
