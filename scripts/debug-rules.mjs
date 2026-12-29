import { chromium } from '@playwright/test';
import { noStore } from './no-store.mjs';

const URL0 = process.env.APP_URL || 'http://localhost:3000',
  browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' }),
  seconds = +process.env.SECONDS || 60,
  text = `${Array.from({ length: 4000 }, (_, i) => `int v${i} = ${i};\n`).join('')}\nvoid setup() {\n}\n\nvoid loop() {\n${'  delay(v1);\n'.repeat(4000)}}\n`;
console.log(browser.version());

async function start() {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  await noStore(context);
  await context.route('**/api/check', r => r.fulfill({ json: { status: 'unavailable', diagnostics: [] } }));
  const page = await context.newPage();
  await page.goto(URL0 + '/project/new?view=blocks');
  await page.locator('.bcanvas .blk').first().waitFor({ timeout: 60000 });
  await page.evaluate(q => {
    const { app } = window.AS,
      rect = () => document.body.getBoundingClientRect(),
      time = work => {
        const s = performance.now();
        work();
        rect();
        return Math.round(performance.now() - s);
      },
      middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
    app.editor.setCode(q);
    app.blocks.sync();
    rect();
    let n = 0;
    window.lh = () =>
      middle([1, 2, 3].map(() => time(() => app.editor.page.style.setProperty('--lh', `${20 + (++n % 7) / 100}px`))));
    window.view = (times = 6) =>
      Array.from({ length: times }, () =>
        time(() => (document.body.dataset.view = document.body.dataset.view === 'code' ? 'blocks' : 'code'))
      );
    window.rules = [...document.styleSheets].flatMap(sheet => {
      try {
        return [...sheet.cssRules].map(r => ({ sheet, text: r.cssText, font: r instanceof CSSFontFaceRule }));
      } catch {
        return [];
      }
    });
    window.keep = list => {
      const keep = new Set(list);
      for (const sheet of new Set(window.rules.map(r => r.sheet))) while (sheet.cssRules.length) sheet.deleteRule(0);
      window.rules.forEach((r, i) => (r.font || keep.has(i)) && r.sheet.insertRule(r.text, r.sheet.cssRules.length));
      rect();
    };
  }, text);
  await page.waitForTimeout(900);
  return page;
}

async function count(page, label) {
  await browser.startTracing(page, { categories: ['devtools.timeline'] });
  const ms = await page.evaluate(() => window.view(4));
  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString()),
    list = traceEvents
      .filter(e => e.name === 'UpdateLayoutTree' && e.dur > 5000)
      .map(e => `${e.args.elementCount} in ${Math.round(e.dur / 1000)} ms`);
  console.log(`${label}: view ${ms.join(' ')} | ${list.join(', ')}`);
}

const changes = {
  'as it is': () => {},
  'no title at the line numbers': () => document.querySelectorAll('.gut div').forEach(d => d.removeAttribute('title')),
  'no data-l at the line numbers': () =>
    document.querySelectorAll('.gut div').forEach(d => d.removeAttribute('data-l')),
  'no line numbers': () => document.querySelector('.gut').replaceChildren(),
  'no colored text': () => document.querySelector('.hl').replaceChildren(),
  'colored text with no classes': () => document.querySelectorAll('.hl i').forEach(i => i.removeAttribute('class')),
  'no container': () => (document.querySelector('#code').style.container = 'none'),
  'no parts list': () => document.querySelector('#tray')?.remove(),
  'no rules': () => window.keep([]),
  'the same rules, made again': () => window.keep(window.rules.map((_, i) => i))
};
for (const [name, work] of Object.entries(changes)) {
  const page = await start();
  await page.evaluate(work);
  const lh = await page.evaluate(() => window.lh()),
    view = await page.evaluate(() => window.view(4));
  console.log(`${name}: --lh ${lh}, view ${view.join(' ')}`);
  if (name === 'as it is') await count(page, 'trace');
  await page.context().close();
}

/** Halves the rules while the measured time stays slow. */
async function search(label, slow) {
  const end = Date.now() + seconds * 1000;
  const page = await start(),
    measure = async list => {
      await page.evaluate(l => window.keep(l), list);
      return slow(page);
    },
    all = await page.evaluate(() => window.rules.map((_, i) => i)),
    first = await measure(all);
  console.log(`${label}: ${all.length} rules, ${first} ms`);
  let list = all,
    parts = 2;
  while (Date.now() < end && list.length > 1) {
    const size = Math.ceil(list.length / parts);
    let found = false;
    for (let i = 0; i < list.length && Date.now() < end; i += size) {
      const rest = [...list.slice(0, i), ...list.slice(i + size)];
      if ((await measure(rest)) > first / 2) {
        list = rest;
        parts = Math.max(2, parts - 1);
        found = true;
        break;
      }
    }
    if (found) continue;
    if (size === 1) break;
    parts = Math.min(list.length, parts * 2);
  }
  const ms = await measure(list),
    none = await measure([]);
  console.log(`${label}: ${list.length} rules stay slow, ${ms} ms, with no rules ${none} ms`);
  console.log(
    (await page.evaluate(l => l.map(i => window.rules[i].text.slice(0, 400)), list.slice(0, 12)))
      .map(t => '      ' + t.replace(/\s+/g, ' '))
      .join('\n')
  );
  await count(page, 'only these rules');
  await page.context().close();
}
await search('--lh', page => page.evaluate(() => window.lh()));
await search('view', page => page.evaluate(() => Math.min(...window.view(2))));
await browser.close();
