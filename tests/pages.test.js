import { dateOf, longDate } from '../lib/dates.js';
import { diagramFile } from '../lib/home/draw.js';
import { diagrams, linksOf, pageAt, pages, pagesOf, projectOf } from '../lib/pages.js';
import { partPath } from '../lib/part-pages.js';
import { stale } from '../scripts/dates.mjs';

const WORK = ['lesson', 'build', 'challenge', 'example'];

export default ({ AS, test, eq, ok }) => {
  const work = WORK.flatMap(pagesOf),
    used = new Set(work.flatMap(p => p.parts.map(q => q.kind)));

  test('Pages: each lesson, project, challenge and example has a page', () => {
    eq(
      WORK.map(k => pagesOf(k).length),
      [AS.lessons, AS.projects, AS.challenges, AS.examples].map(l => l.length)
    );
  });
  test('Pages: titles and descriptions are different and short', () => {
    for (const p of pages) {
      ok(p.title.length <= 60 && !p.title.includes('undefined'), `${p.path}: ${p.title}`);
      ok(p.description.length >= 70 && p.description.length <= 155, `${p.path}: ${p.description}`);
    }
    for (const k of ['title', 'description', 'heading']) eq(new Set(pages.map(p => p[k])).size, pages.length, k);
  });
  test('Pages: the text has an introduction, parts, steps and related pages', () => {
    for (const p of work) {
      ok(p.intro.length && p.parts.length && p.steps.items.length > 1, p.path);
      for (const q of p.parts) ok(pageAt(q.path)?.name === q.name, `${p.path}: ${q.kind} has no page`);
      for (const h of p.helps) ok(pageAt(h.path), h.path);
    }
    for (const p of pages) {
      const { previous, next, related } = linksOf(p);
      ok((previous || next) && related.length === 4 && !related.includes(p), p.path);
      ok(
        related.every(r => (r.kind === 'part') === (p.kind === 'part')),
        `${p.path}: a related page is of a different type`
      );
    }
  });
  test('Pages: a project or a challenge does not show its solution', () => {
    for (const p of [...pagesOf('build'), ...pagesOf('challenge')]) {
      ok(!p.sketch && !p.wires && !p.picture, p.path);
      const text = JSON.stringify(p);
      ok(!/[;{]\\n/.test(text) && !text.includes('void loop'), p.path);
    }
    AS.projects.forEach((q, i) => {
      const text = JSON.stringify(pagesOf('build')[i]);
      for (const s of q.steps) {
        if (s.hint) ok(!text.includes(JSON.stringify(s.hint).slice(1, -1)), `${q.id} ${s.id}`);
        ok(!text.includes(JSON.stringify(s.because).slice(1, -1)), `${q.id} ${s.id}: the reason is in the text`);
      }
    });
    AS.challenges.forEach((c, i) => ok(!JSON.stringify(pagesOf('challenge')[i]).includes(c.tip), c.id));
    for (const p of pagesOf('part')) ok(!JSON.stringify(p).includes('void loop'), p.path);
  });
  test('Pages: a lesson and an example show the sketch, the connections and the circuit diagram', () => {
    for (const p of [...pagesOf('lesson'), ...pagesOf('example')]) {
      ok(p.sketch.includes('void setup()') && p.sketch.includes('void loop()'), `${p.path}: no sketch`);
      eq(!!p.wires, !!p.picture, p.path);
      eq(!!p.wires, diagrams.includes(p.card), p.path);
      for (const w of p.wires ?? []) ok(/ (is connected to|connects) /.test(w), `${p.path}: ${w}`);
    }
    ok(diagrams.length >= 38, `only ${diagrams.length} diagrams`);
    for (const card of diagrams) {
      const svg = diagramFile(projectOf(card)),
        { width, height } = pages.find(p => p.card === card).picture;
      ok(svg.includes(`viewBox="0 0 ${width} ${height}"`) && svg.includes('Arduino Uno'), card);
      ok(!svg.includes('NaN') && !svg.includes('undefined'), card);
    }
    eq(projectOf('lesson-99'), null);
    for (const l of pagesOf('lesson'))
      ok(
        l.steps.items.every(s => s.why),
        `${l.path}: a step has no reason`
      );
  });
  test('Pages: each part that a page uses has its own page', () => {
    const parts = pagesOf('part');
    eq(parts.map(p => p.id).sort(), [...used].sort());
    for (const p of parts) {
      const d = AS.parts.get(p.id),
        users = work.filter(q => q.parts.some(x => x.kind === p.id)),
        links = p.links.flatMap(l => l.to);
      eq(p.path, partPath(p.id));
      ok(p.intro[0] === d.about && p.facts.includes(`Group: ${d.category}.`), p.path);
      ok(p.picture.width > 20 && p.picture.width <= 420 && p.picture.height > 20, `${p.path}: the size of the drawing`);
      ok(p.terms.length + p.lists.length > 0, `${p.path}: no legs, settings or hints`);
      ok(links.length > 0 && links.every(l => users.includes(pageAt(l.path))), `${p.path}: the links are not correct`);
      if (links.length < users.length) ok(users.length > work.length / 2, `${p.path}: a link is missing`);
      for (const t of p.terms) eq(new Set(t.items.map(i => i.word)).size, t.items.length, `${p.path}: ${t.title}`);
      for (const q of d.pins ?? [])
        ok(
          p.terms[0].items.some(i => i.word.includes(q.label ?? q.name)),
          `${p.path}: no leg ${q.name}`
        );
    }
    const uno = pageAt(partPath('uno'));
    ok(uno.intro[1].includes('14 digital pins and 6 analog pins') && uno.intro[1].includes('PWM: 3, 5, 6, 9, 10, 11.'));
    ok(uno.lists[0].items.includes('I2C: A4, A5') && uno.lists[0].items.includes('Interrupt: 2, 3'));
    eq(
      uno.terms.map(t => [t.title, t.items.length]),
      [
        ['Digital pins', 14],
        ['Analog pins', 6],
        ['Power and other ports', 9],
        ['Areas of the board', AS.info.areas.length],
        ['Words', 6]
      ]
    );
    const sonar = pageAt(partPath('sonar'));
    ok(sonar.lists[0].title === 'Connections in the lesson Measure a distance' && sonar.lists[0].items.length === 4);
    ok(sonar.lists[0].items.every(t => t.includes('SONAR1')));
  });
  test('Pages: a part heading has the number of the real part, and a word has the meaning of the page', () => {
    const heading = id => pageAt(partPath(id)).heading,
      words = p => p.terms.find(t => t.title === 'Words')?.items.map(i => i.word) ?? [];
    eq(heading('sonar'), 'Arduino part: Distance sensor (HC-SR04)');
    eq(heading('servo'), 'Arduino part: Servo motor (SG90)');
    eq(heading('74hc595'), 'Arduino part: Shift register (74HC595)');
    eq(
      ['robot', 'dht11', 'relay-module', 'breadboard-half', 'resistor'].map(heading),
      ['Robot car', 'DHT11 sensor', 'Relay module', 'Breadboard', 'Resistor'].map(name => `Arduino part: ${name}`)
    );
    for (const p of pagesOf('part')) {
      const start = `Arduino part: ${p.name}`,
        number = p.heading.slice(start.length + 2, -1);
      ok(p.heading.startsWith(start) && p.heading.length <= 45, p.heading);
      if (p.heading !== start)
        ok(
          p.heading === `${start} (${number})` && p.facts.includes(`, ${number}`) && !p.name.includes(number),
          `${p.heading}: the number is not the number of the real part`
        );
      if (p.id !== 'uno')
        ok(!words(p).some(w => w === 'output' || w === 'input'), `${p.path}: a word means a pin of the Uno`);
      if (!p.id.startsWith('breadboard')) ok(!words(p).includes('row'), `${p.path}: a word means the breadboard`);
    }
    ok(['output', 'input'].every(w => words(pageAt(partPath('uno'))).includes(w)));
    ok(words(pageAt(partPath('breadboard-half'))).includes('row'));
  });
  test('Pages: each page has the date of its last change', () => {
    eq(stale(), [], 'The text of these pages is newer than their date. Run: node scripts/dates.mjs');
    for (const p of pages) ok(/^20\d\d-[01]\d-[0-3]\d$/.test(p.date) && p.date === dateOf(p.path), p.path);
    for (const path of ['/', '/class', '/how-it-was-built']) ok(dateOf(path), path);
    eq(longDate('2026-12-05'), '5 December 2026');
    eq(dateOf('/nothing'), undefined);
  });
};
