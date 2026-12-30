// The pictures that a chat shows for a link (1200 x 630), and the pictures of the examples on the home page.
// scripts/media.mjs starts this file: node scripts/media.mjs cards, or node scripts/media.mjs drawings
import fs from 'node:fs';

/** Opens a project in the app and runs it. Returns the drawing as SVG text and its size. */
const drawing = (page, kind, id) =>
  page.evaluate(
    async ([kind, id]) => {
      const AS = window.AS,
        A = AS.app,
        item = AS[kind].find(x => x.id === id),
        project =
          kind === 'projects'
            ? item.steps.at(-1).sol()
            : kind === 'examples'
              ? item.make()
              : kind === 'challenges'
                ? item.start()
                : (item.solution ?? item.steps.findLast(s => s.sol).sol)();
      A.replace(project);
      const bot = project.parts.find(p => p.kind === 'robot');
      if (kind !== 'challenges') A.run();
      // The orders and the long way of a robot: the picture shows the path.
      if (bot && kind === 'projects') {
        A.sim.speed = 8;
        A.sim.serialSend('GO 3\n');
        for (const t of ['F 500\n', 'R 90\n', 'F 400\n', 'R 90\n', 'F 300\n']) A.sim.serialSend(t);
      }
      await new Promise(r => setTimeout(r, bot ? 4200 : 1500));
      if (bot) {
        const s = document.querySelector('.arena svg:not(.ico)').cloneNode(true);
        return { html: s.innerHTML, box: [-2, -2, 204, 154], bot: true };
      }
      const svg = A.ws.svg.cloneNode(true),
        world = svg.querySelector('g[transform]'),
        b = A.ws.bounds(A.project.parts);
      world.removeAttribute('transform');
      for (const e of [...svg.children]) if (e !== world && e.tagName !== 'defs') e.remove();
      return { html: svg.innerHTML, box: [b.x, b.y, b.w, b.h].map(n => n * 10), bot: false };
    },
    [kind, id]
  );

const CSS = `html,body{margin:0;overflow:hidden;background:#f2f0e8;height:auto}
  #card{position:relative;overflow:hidden;color:#1c2326;font-family:var(--ui);--wo:rgb(15 22 25/.38);
    background:linear-gradient(#e4e0d3 1.5px,transparent 1.5px) 0 0/64px 64px,linear-gradient(90deg,#e4e0d3 1.5px,transparent 1.5px) 0 0/64px 64px,#f2f0e8}
  #card>*{position:absolute;margin:0}
  #card h1{left:60px;top:176px;width:560px;font:800 96px/.98 var(--display);letter-spacing:-.03em;text-wrap:balance}
  #card .kind{left:62px;top:120px;font:700 38px/1.1 var(--display);color:#075b62}
  #card .fact{left:62px;top:452px;font-size:38px;color:#3d484d;white-space:nowrap}
  #card .brand{left:60px;top:40px;display:flex;gap:14px;align-items:center;font-size:29px;font-weight:650}
  #card .box{fill:#b98a58;stroke:#7d5a33;stroke-width:.6}
  #card circle[data-k]:not([class],[fill]){fill:#fff}
  #card .floorbox{border-radius:12px;box-shadow:0 14px 40px rgb(20 30 34/.25)}`;

/** Shows the card in the page and takes a picture. */
async function shot(page, file, w, h, body) {
  await page.evaluate(
    ([css, w, h, body]) => {
      document.getElementById('card-root')?.remove();
      const d = document.createElement('div');
      d.id = 'card-root';
      d.style.cssText = 'position:fixed;inset:0;z-index:99999';
      d.innerHTML = `<style>${css}</style><div id="card" style="width:${w}px;height:${h}px">${body}</div>`;
      document.body.append(d);
      // The title gets the largest size that has three lines or less.
      const t = d.querySelector('h1');
      for (let s = 96; t && s > 50 && (t.offsetHeight > 268 || t.scrollWidth > 560); s -= 2)
        t.style.fontSize = s + 'px';
    },
    [CSS, w, h, body]
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: w, height: h } });
  await page.evaluate(() => document.getElementById('card-root').remove());
}
const fit = (d, x, y, w, h) =>
  `<svg class="${d.bot ? 'floorbox' : ''}" style="left:${x}px;top:${y}px" width="${w}" height="${h}" viewBox="${d.box.join(' ')}" overflow="visible">${d.html}</svg>`;
const mark =
  '<div class="brand"><svg viewBox="0 0 32 32" width="42" height="42"><rect width="32" height="32" rx="7" fill="#0b7a83"/><path d="M12 20v-7a4 4 0 0 1 8 0v7z" fill="#f2b705"/><path d="M13.500 20v5M18.500 20v5" stroke="#fff" stroke-width="2"/></svg>Arduino Uno simulator</div>';
/** The black cable at the bottom, and the robot on it. */
const cable = (car, at) =>
  `<svg style="left:0;top:530px" width="1200" height="100" viewBox="0 0 1200 100"><path d="M0 50H1200" stroke="#1b2023" stroke-width="14"/><g transform="translate(${at} 50) scale(4.6)">${car}</g></svg>`;

/** Runs the jobs on three pages at the same time. */
async function pool(open, jobs) {
  await Promise.all(
    [0, 1, 2].map(async () => {
      const page = await open('/project/new', { width: 1200, height: 800 });
      for (let j = jobs.shift(); j; j = jobs.shift()) await j(page);
      await page.context().close();
    })
  );
}
const lists = async open => {
  const page = await open('/project/new'),
    v = await page.evaluate(() => {
      const AS = window.AS;
      return {
        car: AS.world.car,
        lessons: AS.lessons.map((l, i) => ({ id: l.id, n: i + 1, title: l.title, minutes: l.minutes })),
        examples: AS.examples.map(x => ({ id: x.id, title: x.title })),
        builds: AS.projects.map(p => ({
          id: p.id,
          title: p.title,
          level: AS.PROJECT_LEVELS[p.level],
          hours: p.hours,
          stages: p.steps.length
        })),
        challenges: AS.challenges.map(c => ({ id: c.id, title: c.title, unit: c.unit, best: c.stars[1] }))
      };
    });
  await page.context().close();
  return v;
};

export async function cards(open) {
  fs.mkdirSync('public/og', { recursive: true });
  const v = await lists(open),
    make = (kind, id, file, text, at) => async page => {
      const d = await drawing(page, kind, id),
        [, , bw, bh] = d.box,
        k = d.bot ? 520 / bw : Math.min(540 / bw, 500 / bh),
        w = bw * k,
        h = bh * k;
      await shot(
        page,
        `public/og/${file}.png`,
        1200,
        630,
        fit(d, 640 + (524 - w) / 2, 28 + (500 - h) / 2, w, h) +
          mark +
          `<p class="kind">${text[0]}</p><h1>${text[1]}</h1><p class="fact">${text[2]}</p>` +
          cable(v.car, at)
      );
    };
  await pool(open, [
    make('lessons', 'L03', 'class', ['Class mode', 'One link for your class', 'Free. No accounts.'], 330),
    make(
      'examples',
      'oled',
      'how-it-was-built',
      ['Inside the simulator', 'How it was built', 'Five parts, one story.'],
      330
    ),
    ...v.lessons.map(l =>
      make(
        'lessons',
        l.id,
        `lesson-${l.n}`,
        [`Lesson ${l.n} of ${v.lessons.length}`, l.title, `${l.minutes} minutes. Free.`],
        70 + (l.n / v.lessons.length) * 1060
      )
    ),
    ...v.challenges.map(c =>
      make(
        'challenges',
        c.id,
        `challenge-${c.id.slice(2)}`,
        [
          'Robot challenge',
          c.title,
          c.unit === '%' ? `Three stars: ${c.best} % or more` : `Three stars: ${c.best} s or less`
        ],
        330
      )
    ),
    ...v.builds.map((p, i) =>
      make(
        'projects',
        p.id,
        `build-${p.id.slice(2)}`,
        [`${p.level} project`, p.title, `${p.stages} stages, about ${p.hours} ${p.hours === 1 ? 'hour' : 'hours'}.`],
        150 + (i / v.builds.length) * 960
      )
    ),
    ...v.examples.map(x =>
      make('examples', x.id, `example-${x.id}`, ['Example project', x.title, 'Open it. Run it. Change it.'], 330)
    )
  ]);
  const size = fs.readdirSync('public/og').map(f => fs.statSync('public/og/' + f).size);
  console.log(size.length, 'cards, largest', Math.round(Math.max(...size) / 1024) + ' kB');
}

export async function drawings(open) {
  fs.mkdirSync('public/cards', { recursive: true });
  const v = await lists(open);
  await pool(
    open,
    [
      ...v.examples.map(x => ['examples', x.id, 'example-' + x.id]),
      ...v.builds.map(p => ['projects', p.id, 'build-' + p.id.slice(2)])
    ].map(([kind, id, file]) => async page => {
      const d = await drawing(page, kind, id),
        [, , bw, bh] = d.box,
        k = Math.min(900 / bw, (d.bot ? 600 : 550) / bh);
      await shot(
        page,
        `public/cards/${file}.png`,
        960,
        600,
        fit(d, (960 - bw * k) / 2, (600 - bh * k) / 2, bw * k, bh * k)
      );
    })
  );
  console.log(v.examples.length + v.builds.length, 'drawings');
}
