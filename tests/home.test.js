// The live parts of the home page. The page tells the visitor what happens, so these results must stay true.
import fs from 'node:fs';
import { libraries } from '../lib/catalog.ts';
import { bench, benchHtml, partSvg } from '../lib/home/draw.js';
import { raceChallenge, raceCode, raceProject, START, tip } from '../lib/home/race.js';

export default ({ AS, test, ok, eq }) => {
  const race = v => {
    const c = raceChallenge(),
      s = new AS.Sim(raceProject(v)),
      r = new AS.ChallengeRun(c, s);
    ok(s.start(), 'the sketch has an error');
    let end = null;
    while (!end && s.ms < c.limit * 1000 + 200) {
      s.runFor(20);
      end = r.poll();
    }
    return end;
  };

  test('Race: the first numbers give two stars and a tip to go faster', () => {
    const end = race(START);
    eq(end.stars, 2, JSON.stringify(end));
    ok(tip(end, START).includes('Make speed larger'));
  });
  test('Race: more speed loses the line, and more turn helps', () => {
    const v = { speed: 200, turn: 40 },
      end = race(v);
    ok(end.lost, JSON.stringify(end));
    ok(tip(end, v).includes('Make turn larger'));
    eq(race({ speed: 225, turn: 60 }).stars, 3);
    eq(race({ speed: 255, turn: 80 }).stars, 3);
  });
  test('Race: too little turn loses the line at each speed', () => {
    for (const speed of [125, 175, 255]) ok(race({ speed, turn: 20 }).lost, 'speed ' + speed);
  });
  test('Race: the two numbers are in the sketch', () => {
    const code = raceCode({ speed: 130, turn: 95 });
    ok(code.includes('int speed = 130;') && code.includes('int turn = 95;'));
  });
  test('Bench: the LED is safe with the resistor and burns without it', () => {
    for (const resistor of [true, false]) {
      const s = new AS.Sim(bench(resistor));
      ok(s.start());
      s.runFor(400);
      eq(!!s.part('LED1').st.burned, !resistor, 'resistor ' + resistor);
      const p = s.problems().find(q => q.code === 'P_LED_BURNED');
      eq(!!p, !resistor);
      if (p) ok(p.message.includes('is burned'), p.message);
    }
  });
  test('Link cards: each page has a picture of 1200 x 630 below 300 kB', () => {
    const names = [
      'home',
      ...AS.lessons.map((l, i) => `lesson-${i + 1}`),
      ...AS.challenges.map(c => `challenge-${c.id.slice(2)}`),
      ...AS.examples.map(x => `example-${x.id}`)
    ];
    for (const n of names) {
      const file = new URL(`../public/og/${n}.png`, import.meta.url);
      ok(fs.existsSync(file), `${n} has no card. Run: node scripts/media.mjs cards`);
      const b = fs.readFileSync(file);
      eq([b.readUInt32BE(16), b.readUInt32BE(20)], [1200, 630], n);
      ok(b.length < 300000, n + ' is too large');
    }
    for (const x of AS.examples)
      ok(fs.existsSync(new URL(`../public/cards/example-${x.id}.png`, import.meta.url)), x.id);
  });
  test('Home page: the list of libraries has each name one time', () => {
    eq(new Set(libraries).size, libraries.length);
    ok(['RTClib', 'Servo', 'Wire'].every(name => libraries.includes(name)));
  });
  test('Drawings: each part and the circuit have SVG text for the server', () => {
    for (const d of AS.parts.all()) {
      const v = partSvg(d.kind);
      ok(v.html.length > 20 && v.box.every(Number.isFinite), d.kind);
    }
    const h = benchHtml(bench(true));
    ok(h.includes('data-part="LED1"') && !h.includes('NaN') && !h.includes('undefined'));
  });
};
