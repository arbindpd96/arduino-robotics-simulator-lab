// The page of each part: what it is, its legs, its settings and the pages that use it.
import AS from './engine/index.js';
import { drawingBox } from './home/box.js';
import { describe, titleOf } from './titles.js';

export const partPath = kind => `/part/${kind}`;

const GROUP = { name: 'Parts', path: '/#support' },
  WIDTH = 420,
  SCALE = 1.5,
  WORDS = 6,
  TAIL = 'See how to use it in the Arduino simulator.',
  USES = [
    ['lesson', 'Lessons with this part'],
    ['build', 'Projects with this part'],
    ['challenge', 'Robot challenges with this part'],
    ['example', 'Examples with this part']
  ];
// The word list gives these words the meaning that they have for one part. A sensor has an output too.
const ONLY = { row: 'breadboard', output: 'uno', input: 'uno' };
// The text of a real part that is its name and its number, for example "Distance sensor, HC-SR04".
const NUMBER = /^[^,]+, (?=\S*[A-Z])(?=\S*\d)([A-Z0-9-]+)(?: \(.+\))?$/;
const alone = kind => ({ parts: [{ id: 'P', kind, x: 0, y: 0, rot: 0, props: {} }], wires: [] });
const infoOf = (kind, target = {}) => AS.info.of(alone(kind), { part: 'P', ...target });
const term = i => ({ word: i.title, say: [...i.lines, ...(i.warn ? [i.warn] : [])].join(' ') });
const block = (title, items) => ({ title, items });
const filled = blocks => blocks.filter(b => b.items.length);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const isNumber = name => /^\d+$/.test(name);

/** The name of a leg as the hover card shows it, with its short name if the label does not have it. */
const legName = ({ name, label }) =>
  !label ? name : label.includes(name) || name.length < 2 ? label : `${name}: ${label}`;

/** One line for each setting that the simulator offers for a part. */
const SETTING = {
  range: p => (p.unit ? `${p.min} to ${p.max} ${p.unit}` : null),
  number: p => `${p.min.toLocaleString('en-US')} to ${p.max.toLocaleString('en-US')} ${p.unit}`,
  enum: p => p.values.map(v => p.names?.[v] ?? v).join(', ') + (p.unit ? ` ${p.unit}` : ''),
  bool: () => 'on or off'
};
const settings = d =>
  Object.values(d.props)
    .map(p => [p.label, SETTING[p.type]?.(p)])
    .filter(([, text]) => text)
    .map(([label, text]) => `${label}: ${text}`);

/** The pins of the Uno that share a function, for example PWM. */
function pinGroups(ports) {
  const groups = new Map();
  for (const { name, tags } of ports)
    for (const tag of tags) groups.set(tag, [...(groups.get(tag) ?? []), isNumber(name) ? +name : name]);
  return [...groups].map(([tag, names]) => `${tag}: ${names.join(', ')}`);
}

/** The texts that only one part has. The other parts have legs with a text for each. */
const OWN = {
  uno() {
    const seen = new Set(),
      ports = AS.geom.SOCKETS.uno
        .map(s => ({ name: s.name, ...AS.info.port(s.name) }))
        .filter(p => !seen.has(p.title) && seen.add(p.title)),
      digital = ports.filter(p => isNumber(p.name)).sort((a, b) => a.name - b.name),
      analog = ports.filter(p => /^A\d$/.test(p.name)),
      other = ports.filter(p => !digital.includes(p) && !analog.includes(p)),
      pwm = digital.filter(p => p.tags.includes('PWM')).map(p => p.name),
      count = `The Arduino Uno has ${digital.length} digital pins and ${analog.length} analog pins.`;
    return {
      intro: [`${count} ${pwm.length} digital pins have PWM: ${pwm.join(', ')}.`],
      about: [count, 'See what each pin and each area of the board does.'],
      lists: [block('Pins by function', pinGroups([...digital, ...analog]))],
      terms: [
        block('Digital pins', digital.map(term)),
        block('Analog pins', analog.map(term)),
        block('Power and other ports', other.map(term)),
        block('Areas of the board', AS.info.areas.map(term))
      ]
    };
  },
  'breadboard-half': () => ({
    lists: [],
    terms: [
      block(
        'Holes',
        ['a1', 'f1', 'tp1', 'tn1'].map(pin => term(infoOf('breadboard-half', { pin })))
      )
    ],
    legs: `${AS.geom.SOCKETS['breadboard-half'].length} holes.`
  })
};
const legsOf = d => ({
  lists: [],
  terms: [
    block(
      'Legs',
      d.pins.map(q => ({ word: legName(q), say: infoOf(d.kind, { pin: q.name }).lines.join(' ') }))
    )
  ],
  legs: d.pins.length ? `${plural(d.pins.length, 'leg')}.` : ''
});

/** The words of the word list that the texts of a part use. */
function wordsOf(kind, texts) {
  const mine = w => !ONLY[w.id] || kind.startsWith(ONLY[w.id]),
    found = AS.words.scan(
      texts.join(' '),
      AS.words.all.filter(mine).map(w => w.id)
    );
  return found.slice(0, WORDS).map(({ word }) => ({ word: word.word, say: word.say }));
}

/** The connections of a part in the first lesson or example that shows its wires. */
function wiresOf({ prefix }, users) {
  const mine = new RegExp(`\\b${prefix}\\d+\\b`);
  for (const p of users) {
    const items = (p.wires ?? []).filter(text => mine.test(text));
    if (items.length) return [block(`Connections in the ${p.group.name.slice(0, -1).toLowerCase()} ${p.name}`, items)];
  }
  return [];
}

function page(d, users, common) {
  const { kind, name } = d,
    path = partPath(kind),
    { lines } = infoOf(kind),
    bom = (typeof d.bom === 'function' ? d.bom(AS.parts.defaults(kind)) : d.bom)?.text,
    number = NUMBER.exec(bom ?? '')?.[1],
    own = (OWN[kind] ?? legsOf)(d),
    real = d.real ?? [],
    legs = own.terms.flatMap(t => t.items.map(i => i.say)),
    [, , w, h] = drawingBox(kind),
    scale = Math.min(SCALE, WIDTH / w),
    link = p => ({ path: p.path, name: p.name, label: p.label }),
    uses = filled(USES.map(([k, title]) => ({ title, items: users.filter(p => p.kind === k).map(link) })));
  return {
    kind: 'part',
    id: kind,
    path,
    name,
    label: 'Arduino part',
    heading: `Arduino part: ${name}${number ? ` (${number})` : ''}`,
    group: GROUP,
    title: titleOf(path, name),
    description: describe(own.about ?? [`${name}${number ? `, ${number}` : ''}:`, ...lines, TAIL]),
    facts: [
      `Group: ${d.category}.`,
      own.legs,
      bom && `Real part: ${bom}.`,
      `${plural(users.length, 'page')} of this website ${users.length === 1 ? 'uses' : 'use'} it.`
    ]
      .filter(Boolean)
      .join(' '),
    intro: [d.about, ...(own.intro ?? [])],
    lists: filled([
      ...own.lists,
      ...(common ? [] : wiresOf(d, users)),
      block('Settings in the simulator', settings(d)),
      block('With a real part', real)
    ]),
    terms: filled([...own.terms, block('Words', wordsOf(kind, [d.about, ...legs, ...real]))]),
    links: (common ? [block('First lessons with this part', uses[0].items.slice(0, 3))] : uses).map(
      ({ title, items }) => ({ title, to: items })
    ),
    picture: {
      src: `/drawings/${kind}.svg`,
      width: Math.round(w * scale),
      height: Math.round(h * scale),
      alt: `Drawing of the part ${name}, as the simulator shows it.`
    },
    parts: [],
    helps: [],
    tags: users.map(p => p.path)
  };
}

/** A part has a page if a lesson, a project, a challenge or an example uses it. */
export function partPages(pages) {
  return AS.parts
    .all()
    .map(d => [d, pages.filter(p => p.parts.some(q => q.kind === d.kind))])
    .filter(([, users]) => users.length)
    .map(([d, users]) => page(d, users, users.length > pages.length / 2));
}
