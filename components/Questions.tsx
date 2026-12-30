// The questions at the end of the home page. Search engines read the same text as structured data.
import JsonLd from '@/components/JsonLd';
import { SUMMARY } from '@/lib/catalog';
import { dateOf } from '@/lib/dates.js';
import { AUTHOR, BRAND, NAME, REPO, SITE } from '@/lib/site';
import styles from '@/app/home.module.css';
import pkg from '@/package.json';

const QUESTIONS: [string, string][] = [
  [`What is ${NAME}?`, `${SUMMARY} You need no board and no account.`],
  [
    'Do I need an Arduino board?',
    'No. The simulator has an Arduino Uno, a breadboard, sensors, motors and a robot car. When your project works, you can build it with a real Uno.'
  ],
  [
    'How do I send my sketch to a real Uno?',
    'Click Use my Uno. In some browsers, the button is Use a real Uno. The app checks your circuit and gives you the file for the Arduino IDE. A copy of the app on your own computer sends the sketch with one click. This function is in beta: it has no test with a real board yet.'
  ],
  [
    'Is the Arduino simulator free?',
    'Yes. It is free and open source, and you need no account. You can also run it on your own computer without internet.'
  ],
  [
    'I am new to code. Where do I start?',
    'Start with lesson 1. You turn on one LED in five minutes. Each lesson adds one new idea, and lesson 26 is a robot that follows a line.'
  ],
  [
    'Can I use blocks and not text?',
    'Yes. Click Blocks above the sketch and drag blocks to their places. The C++ code is beside them. On a phone, tap Code to see it. Blocks and code are the same sketch, so you can change between them at any time.'
  ],
  [
    'Is it real Arduino code?',
    'Yes. You write C++ sketches with setup() and loop(), as in the Arduino IDE. It includes libraries for servo motors, displays, NeoPixels and sensors. Some libraries are not available yet.'
  ],
  [
    'Does it run the machine code of the Uno?',
    'No. The simulator changes your C++ sketch into JavaScript in your browser. The time of each line is an estimate. Many parts are simpler than real parts.'
  ],
  [
    'Can I measure my circuit and see its diagram?',
    'Yes. The multimeter measures voltage, current, resistance, continuity and diodes. The app also draws the circuit diagram of your breadboard. You can save it as SVG or PNG.'
  ],
  [
    'Can I learn robotics without a robot kit?',
    'Yes. You write the code for a robot car with two motors, a distance sensor and three line sensors. Then you race it, park it or find the way out of a maze.'
  ],
  [
    'Where are my projects?',
    'They are in your browser. Click Save to get a file. Open this file on a different computer, and you continue at the same step.'
  ],
  [
    'Which browser do I need?',
    'Tests run in Google Chrome on a computer. Other new browsers can work, but there is no test for them yet.'
  ],
  [
    'Can I use it on a phone?',
    'Yes. You can read the lessons, run a sketch and change code. To connect wires, a computer with a mouse is easier.'
  ]
];

const data = [
  { '@type': 'WebSite', name: NAME, alternateName: BRAND, url: `${SITE}/` },
  {
    '@type': 'WebApplication',
    name: NAME,
    url: SITE,
    image: `${SITE}/og/home.png`,
    description:
      'A free Arduino Uno simulator for students. Build circuits, use blocks or C++ code and drive a robot in the browser.',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    softwareVersion: pkg.version,
    dateModified: dateOf('/'),
    author: AUTHOR,
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    license: `${REPO}/blob/main/LICENSE`,
    sameAs: REPO
  },
  {
    '@type': 'FAQPage',
    mainEntity: QUESTIONS.map(([name, text]) => ({
      '@type': 'Question',
      name,
      acceptedAnswer: { '@type': 'Answer', text }
    }))
  }
];

export default function Questions() {
  return (
    <section id="questions" className={styles.block}>
      <h2>Questions</h2>
      <dl className={styles.questions}>
        {QUESTIONS.map(([q, a]) => (
          <div key={q}>
            <dt>{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
      <JsonLd data={data} />
    </section>
  );
}
