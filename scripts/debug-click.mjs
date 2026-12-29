import { chromium } from '@playwright/test';
import { noStore } from './no-store.mjs';

const URL0 = process.env.APP_URL || 'http://localhost:3000',
  LIMIT = +process.env.LIMIT || 60000,
  lines = (n, line) => Array.from({ length: n }, (_, i) => line(i)).join(''),
  call = (names, calls) =>
    `void f(${names.map(n => 'int ' + n).join(', ')}) {\n}\n\nvoid setup() {\n}\n\nvoid loop() {\n${`  f(${names.map(() => 1).join(', ')});\n`.repeat(calls)}}\n`,
  names = n => Array.from({ length: n }, (_, i) => 'p' + i),
  long = 'a'.repeat(50000),
  variables = n =>
    `${lines(n, i => `int v${i} = ${i};\n`)}\nvoid setup() {\n}\n\nvoid loop() {\n${'  delay(v1);\n'.repeat(n)}}\n`,
  text = {
    v1400: variables(1400),
    v4000: variables(4000),
    p300: call(names(300), 1),
    p1000: call(names(1000), 1),
    p2900: call(names(2900), 1),
    c2900: call(names(2), 2900),
    p15000: call(names(15000), 1),
    l20: call([long], 20),
    l2900: call([long], 2900),
    l5900: call([long], 5900)
  },
  all = Object.keys(text),
  scenarios = {
    small: ['v4000'],
    largest: ['l5900', 'v4000'],
    all: [...all, 'v4000'],
    wide: ['p15000', 'v4000']
  };

const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
console.log(browser.version());

function summary(trace, from) {
  const names = new Map(),
    total = new Map();
  for (const e of trace.traceEvents) {
    if (e.name === 'thread_name') names.set(e.pid + ':' + e.tid, e.args.name);
    if (e.name === 'process_name') names.set('p' + e.pid, e.args.name);
  }
  for (const e of trace.traceEvents) {
    if (e.ph !== 'X' || !(e.dur > 1000)) continue;
    const k = `${names.get('p' + e.pid)}/${names.get(e.pid + ':' + e.tid)} ${e.name}`,
      t = total.get(k) ?? { n: 0, ms: 0, most: 0 };
    t.n++;
    t.ms += e.dur / 1000;
    t.most = Math.max(t.most, e.dur / 1000);
    total.set(k, t);
  }
  return [...total]
    .sort((a, b) => b[1].ms - a[1].ms)
    .slice(0, 22)
    .map(([k, t]) => `      ${Math.round(t.ms)} ms, ${t.n} times, longest ${Math.round(t.most)}: ${k}`)
    .join('\n');
}
function hot({ nodes, samples, timeDeltas }) {
  const by = new Map(nodes.map(n => [n.id, n])),
    self = new Map(),
    whole = new Map(),
    up = new Map();
  nodes.forEach(n => n.children?.forEach(c => up.set(c, n.id)));
  const name = n =>
    `${n.callFrame.functionName || '(anonymous)'}:${n.callFrame.lineNumber}:${n.callFrame.columnNumber}`;
  samples.forEach((id, i) => {
    const ms = timeDeltas[i] / 1000;
    self.set(name(by.get(id)), (self.get(name(by.get(id))) ?? 0) + ms);
    const seen = new Set();
    for (let q = id; q; q = up.get(q)) seen.add(name(by.get(q)));
    for (const q of seen) whole.set(q, (whole.get(q) ?? 0) + ms);
  });
  const top = m =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([k, v]) => `${k} ${Math.round(v)}`)
      .join(' | ');
  return `      self: ${top(self)}\n      with calls: ${top(whole)}`;
}

async function once(name, list) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  await noStore(context);
  await context.route('**/api/check', r => r.fulfill({ json: { status: 'unavailable', diagnostics: [] } }));
  const page = await context.newPage(),
    cdp = await context.newCDPSession(page);
  if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  await page.goto(URL0 + '/project/new?view=blocks');
  await page.locator('.bcanvas .blk').first().waitFor({ timeout: 60000 });
  await page.evaluate(() => {
    window.rec = [];
    const add = (what, at, more = '') => window.rec.push([Math.round(at + performance.timeOrigin), what, more]);
    new PerformanceObserver(l =>
      l.getEntries().forEach(e => add('longtask', e.startTime, Math.round(e.duration)))
    ).observe({
      type: 'longtask',
      buffered: true
    });
    for (const type of ['pointermove', 'pointerdown', 'pointerup', 'click', 'focusin'])
      document.addEventListener(
        type,
        e =>
          add(
            type,
            e.timeStamp,
            `${e.target.className || e.target.tagName}, handled ${Math.round(performance.now() - e.timeStamp)} ms later`
          ),
        true
      );
    const wrap = (o, k, label) => {
      const real = o[k];
      o[k] = function (...a) {
        const s = performance.now(),
          r = real.apply(this, a);
        add(label, s, Math.round(performance.now() - s));
        return r;
      };
    };
    const { app } = window.AS;
    wrap(app, 'compile', 'compile');
    wrap(app.blocks, 'set', 'blocks.set');
    wrap(app.blocks, 'sync', 'blocks.sync');
    wrap(app.editor, 'refresh', 'editor.refresh');
    wrap(app.editor, 'measure', 'editor.measure');
    wrap(app.editor, 'setMarkers', 'editor.setMarkers');
  });
  for (const k of list)
    await page.evaluate(q => {
      const { app } = window.AS;
      app.editor.setCode(q);
      app.blocks.sync();
      document.body.getBoundingClientRect();
    }, text[k]);
  const metrics = async () => {
      const { metrics: m } = await cdp.send('Performance.getMetrics'),
        get = k => m.find(q => q.name === k)?.value;
      return `heap ${Math.round(get('JSHeapUsedSize') / 1e6)} MB, ${get('Nodes')} nodes, ${get('LayoutObjects') ?? '?'} layout objects, layout ${get('LayoutDuration')?.toFixed(2)} s, style ${get('RecalcStyleDuration')?.toFixed(2)} s, script ${get('ScriptDuration')?.toFixed(2)} s`;
    },
    traced = process.env.TRACE !== '0';
  await cdp.send('Performance.enable');
  if (traced) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.start');
    await browser.startTracing(page, {
      categories: [
        'devtools.timeline',
        'toplevel',
        'cc',
        'viz',
        'gpu',
        'disabled-by-default-devtools.timeline',
        'loading'
      ]
    });
  }
  const start = Date.now();
  let error = '';
  console.error(`--- ${name} click starts`);
  await page
    .locator('.bbroken')
    .getByRole('button', { name: 'Show the code' })
    .click({ timeout: LIMIT })
    .catch(e => (error = e.message));
  const ms = Date.now() - start;
  let seen = true;
  await page
    .locator('.ed')
    .waitFor({ timeout: 60000 })
    .catch(() => (seen = false));
  const visible = Date.now() - start,
    late = ms > +(process.env.SHOW ?? 4000) || error;
  console.log(`${late ? 'LATE' : 'ok  '} ${name}: click ${ms} ms, the code shows after ${visible} ms ${seen}`);
  if (traced) {
    const trace = JSON.parse((await browser.stopTracing()).toString()),
      { profile } = await cdp.send('Profiler.stop');
    if (late) console.log(hot(profile) + '\n' + summary(trace));
  }
  if (late) {
    if (error) console.log(error);
    console.log('      ' + (await metrics()));
    const rec = await page.evaluate(() => window.rec);
    for (const [at, what, more] of rec.filter(r => r[0] > start - 1500).slice(0, 60))
      console.log(`      ${at - start} ms ${what} ${more}`);
  }
  await context.close();
}

const end = Date.now() + (+process.env.SECONDS || 60) * 1000,
  which = (process.env.ONLY || Object.keys(scenarios).join()).split(',');
do for (const name of which) if (Date.now() < end) await once(name, scenarios[name]);
while (Date.now() < end);
await browser.close();
