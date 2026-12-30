// The content of each public page. The texts come from the lessons, projects, challenges, examples and parts.
import AS from './engine/index.js';
import { dateOf } from './dates.js';
import { partPages, partPath } from './part-pages.js';
import { describe, titleOf } from './titles.js';

/**
 * @typedef {{ path: string, name: string, label?: string }} Target
 * @typedef {{
 *   kind: string, id: string, path: string, name: string, label: string, heading: string, group: Target,
 *   title: string, description: string, alt?: string, card?: string, facts: string, intro: string[], date?: string,
 *   lists: { title: string, items: string[] }[],
 *   steps?: { title: string, items: { title: string, text?: string, why?: string }[] },
 *   parts: { kind: string, name: string, count: number, path: string }[],
 *   wires?: string[],
 *   terms: { title: string, items: { word: string, say: string }[] }[],
 *   links: { title: string, to: Target[] }[],
 *   picture?: { title: string, src: string, width: number, height: number, alt: string, first?: boolean },
 *   helps: Target[], tags: string[], teaches?: string[], minutes?: number, sketch?: string
 * }} Page
 */

const steps = (item, why) =>
  item.steps.map(s => ({ title: s.title, text: s.see, ...(why && s.because && { why: s.because }) }));
const lessonLink = id => {
  const n = AS.lessons.findIndex(l => l.id === id);
  return { path: `/lesson/${n + 1}`, name: AS.lessons[n].title };
};
const list = (title, items) => ({ title, items });
const lists = (...all) => all.filter(l => l.items?.length);
const hours = n => `about ${n} ${n === 1 ? 'hour' : 'hours'}`;
const REAL = 'With a real board';

const KINDS = {
  lesson: {
    items: AS.lessons,
    group: 'Lessons',
    anchor: 'lessons',
    label: (l, i) => `Arduino lesson ${i + 1}`,
    id: (l, i) => String(i + 1),
    project: l => (l.solution ?? l.steps.findLast(s => s.sol)?.sol ?? l.start)(),
    page: (l, i) => ({
      facts: `Lesson ${i + 1} of ${AS.lessons.length}. ${l.minutes} minutes. Free.`,
      intro: [l.make, ...l.intro],
      about: [l.make, 'A free Arduino lesson, with blocks or C++ code.', `You learn: ${l.learn.join(', ')}.`],
      lists: lists(
        list('What you learn', l.learn),
        list('Remember', l.wrap),
        list('For the curious', l.more),
        list(REAL, l.real)
      ),
      steps: { title: 'Steps', items: steps(l, true) },
      words: l.words,
      teaches: l.learn,
      minutes: l.minutes,
      circuit: true,
      sketch: (l.solution ?? l.start)().code.trimEnd(),
      alt: `Lesson ${i + 1} of ${AS.lessons.length}: ${l.title}. A circuit on an Arduino Uno.`
    })
  },
  build: {
    items: AS.projects,
    group: 'Projects',
    anchor: 'projects',
    label: () => 'Arduino project',
    id: p => p.id.slice(2),
    project: p => p.steps.at(-1).sol(),
    page: p => ({
      facts: `Level ${p.level}: ${AS.PROJECT_LEVELS[p.level]}. ${p.steps.length} stages, ${hours(p.hours)}. Free.`,
      intro: [p.make],
      about: [p.make, `Build it in ${p.steps.length} stages, with Arduino code, in your browser.`],
      lists: lists(list('What you learn', [p.idea]), list(REAL, p.real)),
      steps: { title: 'Stages', items: steps(p) },
      words: p.words,
      helps: p.needs.map(lessonLink),
      alt: `Arduino project: ${p.title}. The finished circuit.`
    })
  },
  challenge: {
    items: AS.challenges,
    group: 'Challenges',
    anchor: 'challenges',
    label: () => 'Robot challenge',
    id: c => c.id.slice(2),
    project: c => c.start(),
    page: c => ({
      facts: `Three stars: ${c.stars[1]} ${c.unit === '%' ? '% or more' : 's or less'}. Free.`,
      intro: [c.about, ...c.goal],
      about: [c.about, 'Write the Arduino code and drive the robot in your browser.'],
      lists: [list('Rules', c.rules)],
      helps: AS.lessons.filter(l => l.start().parts.some(p => p.kind === 'robot')).map(l => lessonLink(l.id)),
      steps: { title: 'How to start', items: c.first.split(/(?<=\.) /).map(title => ({ title })) },
      alt: `Robot challenge: ${c.title}. A robot area from above.`
    })
  },
  example: {
    items: AS.examples,
    group: 'Examples',
    anchor: 'examples',
    label: () => 'Arduino example',
    id: x => x.id,
    project: x => x.make(),
    page: (x, i, project) => ({
      facts: 'A complete circuit with its sketch. Free.',
      intro: [x.about],
      about: [x.about, 'Open this Arduino example in your browser, run it and change it.'],
      lists: [],
      steps: {
        title: 'How to use this example',
        items: [
          { title: 'Click Run', text: 'The sketch starts on the virtual Uno.' },
          {
            title: 'Change the sketch',
            text: 'Change one number in the code or in the blocks. Then click Run again and compare.'
          },
          { title: 'Save your copy', text: 'Click Save to get a file or a link.' }
        ]
      },
      circuit: true,
      sketch: project.code.trimEnd(),
      alt: `Example project: ${x.title}. A circuit on an Arduino Uno.`
    })
  }
};

/** The connections and the circuit diagram of a complete project. A project with no wires has none. */
function circuitOf(project, file, heading, parts) {
  const wires = AS.connections(project)
      .filter(c => !c.open)
      .map(c => c.text),
    { w, h } = AS.diagram(project),
    shown = parts.filter(p => !p.kind.startsWith('breadboard')).map(p => `${p.count} × ${p.name}`);
  if (!wires.length) return null;
  return {
    wires,
    picture: {
      title: 'Circuit diagram',
      src: `/diagrams/${file}.svg`,
      width: w,
      height: h,
      alt: `Circuit diagram of ${heading}. It shows ${shown.join(', ')}.`
    }
  };
}

const make = kind => {
  const k = KINDS[kind];
  return k.items.map((item, i) => {
    const id = k.id(item, i),
      path = `/${kind}/${id}`,
      card = `${kind}-${id}`,
      project = k.project(item),
      heading = `${k.label(item, i)}: ${item.title}`,
      parts = AS.partsOf(project).map(p => ({ ...p, path: partPath(p.kind) })),
      { about, words = [], circuit, ...rest } = k.page(item, i, project),
      terms = words.map(w => AS.words.get(w)).map(w => ({ word: w.word, say: w.say }));
    return {
      kind,
      id,
      path,
      card,
      name: item.title,
      label: k.label(item, i),
      heading,
      group: { name: k.group, path: `/#${k.anchor}` },
      title: titleOf(path, item.title),
      description: describe(about),
      parts,
      tags: parts.map(p => p.kind),
      terms: terms.length ? [{ title: 'Words', items: terms }] : [],
      links: [],
      helps: [],
      ...(circuit && circuitOf(project, card, heading, parts)),
      ...rest
    };
  });
};
const byKind = Object.fromEntries(Object.keys(KINDS).map(kind => [kind, make(kind)]));
byKind.part = partPages(Object.values(byKind).flat());
/** @type {Page[]} */
export const pages = Object.values(byKind).flat();
for (const p of pages) p.date = dateOf(p.path);
/** @type {(kind: string) => Page[]} */
export const pagesOf = kind => byKind[kind];
export const pageAt = path => pages.find(p => p.path === path);
/** The names of the circuit diagram files, for example lesson-3. */
export const diagrams = pages.filter(p => p.wires).map(p => p.card);
/** The project of a circuit diagram file. */
export function projectOf(card) {
  const [kind, ...id] = card.split('-'),
    k = KINDS[kind],
    i = k?.items.findIndex((item, n) => k.id(item, n) === id.join('-')) ?? -1;
  return i < 0 ? null : k.project(k.items[i]);
}

const uses = new Map();
for (const tag of pages.flatMap(p => p.tags)) uses.set(tag, (uses.get(tag) || 0) + 1);
const isPart = p => p.kind === 'part';
/**
 * A tag that few pages have connects two pages more than a tag that all pages have.
 * A part that is on all pages is near to each part, so the number of its pages divides its result.
 */
const near = (a, b) =>
  a.tags.reduce((n, tag) => n + (b.tags.includes(tag) ? 1 / uses.get(tag) : 0), 0) / (isPart(b) ? b.tags.length : 1);

/** @param {Page} page */
export function linksOf(page) {
  const all = byKind[page.kind],
    i = all.indexOf(page),
    previous = all[i - 1],
    next = all[i + 1],
    shown = [page, previous, next, ...page.helps.map(h => pageAt(h.path))];
  const related = pages
    .filter(p => isPart(p) === isPart(page) && !shown.includes(p))
    .map(p => ({ p, n: near(page, p) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 4)
    .map(({ p }) => p);
  return { previous, next, related };
}
