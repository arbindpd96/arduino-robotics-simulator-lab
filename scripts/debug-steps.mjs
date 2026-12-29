import { chromium } from '@playwright/test';
import { noStore } from './no-store.mjs';

const URL0 = process.env.APP_URL || 'http://localhost:3000',
  browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' }),
  end = Date.now() + (+process.env.SECONDS || 60) * 1000,
  vars = n =>
    `${Array.from({ length: n }, (_, i) => `int v${i} = ${i};\n`).join('')}\nvoid setup() {\n}\n\nvoid loop() {\n${'  delay(v1);\n'.repeat(n)}}\n`,
  calls = (name, n) => `void f(int ${name}) {\n}\n\nvoid setup() {\n}\n\nvoid loop() {\n${'  f(1);\n'.repeat(n)}}\n`,
  long = 'a'.repeat(50000),
  V = vars(4000),
  cases = {
    'v4000 only': [V],
    'v4000 two times': [V, V.replace('v1 =', 'w1 =')],
    'long name, v4000': [calls(long, 5900), V],
    'short name, v4000': [calls('level', 5900), V],
    'one long word, v4000': [calls(long, 1), V],
    'long name, no blocks, v4000': [calls(long, 5900), V, 'code']
  };
console.log(browser.version());

function trees(trace) {
  const list = trace.traceEvents.filter(e => e.name === 'UpdateLayoutTree' && e.dur > 20000);
  for (const e of list)
    console.log(`      UpdateLayoutTree ${Math.round(e.dur / 1000)} ms, ${JSON.stringify(e.args).slice(0, 120)}`);
  const stats = new Map();
  for (const e of trace.traceEvents.filter(e => e.name === 'SelectorStats'))
    for (const s of e.args.selector_stats?.selector_timings ?? []) {
      const t = stats.get(s.selector) ?? [0, 0];
      t[0] += s['elapsed (us)'] ?? 0;
      t[1] += s.match_attempts ?? 0;
      stats.set(s.selector, t);
    }
  const total = [...stats.values()].reduce((n, t) => n + t[0], 0);
  console.log(
    `      selectors ${Math.round(total / 1000)} ms: ` +
      [...stats]
        .sort((a, b) => b[1][0] - a[1][0])
        .slice(0, 8)
        .map(([k, t]) => `${k} ${Math.round(t[0] / 1000)} ms/${t[1]}`)
        .join(' | ')
  );
}

/** Each step of the click with its own time. */
async function app(name, [first, second, view]) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  await noStore(context);
  await context.route('**/api/check', r => r.fulfill({ json: { status: 'unavailable', diagnostics: [] } }));
  const page = await context.newPage();
  await page.goto(URL0 + '/project/new?view=blocks');
  await page.locator('.bcanvas .blk').first().waitFor({ timeout: 60000 });
  if (view) await page.evaluate(() => window.AS.app.blocks.set(false));
  for (const text of [first, second].filter(Boolean))
    await page.evaluate(q => {
      const { app } = window.AS;
      app.editor.setCode(q);
      if (app.blocks.open) app.blocks.sync();
      document.body.getBoundingClientRect();
    }, text);
  if (view) await page.evaluate(() => window.AS.app.blocks.set(true));
  await page.waitForTimeout(700);
  const traced = process.env.TRACE === '1';
  if (traced)
    await browser.startTracing(page, { categories: ['devtools.timeline', 'blink', 'disabled-by-default-blink.debug'] });
  const r = await page.evaluate(() => {
    const { blocks, editor } = window.AS.app,
      out = [],
      step = (what, work) => {
        const s = performance.now();
        work();
        document.body.getBoundingClientRect();
        out.push(`${what} ${Math.round(performance.now() - s)}`);
      };
    step('nothing', () => {});
    step('hide blocks', () => (blocks.el.hidden = true));
    step('data-view', () => (document.body.dataset.view = 'code'));
    step('measure', () => editor.measure());
    step('--lh', () => editor.page.style.setProperty('--lh', '21px'));
    step('refresh', () => editor.refresh());
    step('data-view back', () => (document.body.dataset.view = 'blocks'));
    return out.join(', ');
  });
  console.log(`${name}: ${r}`);
  if (traced) trees(JSON.parse((await browser.stopTracing()).toString()));
  await context.close();
}

/** The same without the app: lines, then other lines, then one change of an attribute. */
async function plain(name, { old, word = 5, container, vars }) {
  const page = await browser.newPage();
  await page.setContent(
    `<style>${container ? '.x #c{container: code / inline-size}' : ''}.x #c{border-top:1px solid}${vars ? '#c{--lh:20px}.x #c{--lh:21px}' : ''}#p i{color:red}</style><body class=x><div id=c><div id=p style="font:13px/20px monospace;white-space:pre"></div></div>`
  );
  const ms = await page.evaluate(
    ([old, word]) => {
      const p = document.getElementById('p'),
        rect = () => document.body.getBoundingClientRect();
      if (old) {
        p.innerHTML = `<i>${'a'.repeat(word)}</i>` + '<div title="Click"><i>f</i>(<i>1</i>)</div>'.repeat(20000);
        rect();
      }
      p.innerHTML = '<div title="Click"><i>int</i> v <i>1</i></div>'.repeat(20000);
      rect();
      const s = performance.now();
      document.body.className = '';
      rect();
      return Math.round(performance.now() - s);
    },
    [old, word]
  );
  console.log(`plain, ${name}: ${ms}`);
  await page.close();
}

do {
  for (const [name, list] of Object.entries(cases)) await app(name, list);
  await plain('no old lines', {});
  await plain('old lines', { old: true });
  await plain('old lines, long word', { old: true, word: 50000 });
  await plain('container, no old lines', { container: true });
  await plain('container, old lines', { container: true, old: true });
  await plain('container, old lines, long word', { container: true, old: true, word: 50000 });
  await plain('variable, no old lines', { vars: true });
  await plain('variable, old lines, long word', { vars: true, old: true, word: 50000 });
} while (Date.now() < end);
await browser.close();
