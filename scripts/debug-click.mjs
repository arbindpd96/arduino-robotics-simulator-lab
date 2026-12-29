import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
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
    small: { list: ['v4000'] },
    largest: { list: ['l5900', 'v4000'] },
    'largest, then gc': { list: ['l5900', 'v4000'], gc: true },
    'largest, then 3 s': { list: ['l5900', 'v4000'], wait: 3000 },
    'only garbage': { list: ['v4000'], garbage: true },
    'garbage, gc': { list: ['v4000'], garbage: true, gc: true },
    'plain page': { plain: true },
    'plain page, garbage': { plain: true, garbage: true }
  };
const litter = () => {
  const name = 'a'.repeat(50000),
    keep = new Map();
  for (let i = 0; i < 18000; i++) keep.set([name, i].join(' '), i);
  return keep.size;
};
const root = {};
async function usage() {
  const { processInfo } = await root.cdp.send('SystemInfo.getProcessInfo'),
    out = new Map();
  for (const { id, type } of processInfo.filter(p => p.type === 'renderer')) {
    try {
      const f = (await readFile(`/proc/${id}/stat`, 'utf8')).split(') ')[1].split(' ');
      out.set(id, [+f[11] * 10, +f[12] * 10, +f[7], +f[9]]);
    } catch {}
  }
  return out;
}
async function used(before) {
  const now = await usage();
  return [...now]
    .map(([id, v]) => v.map((x, i) => x - (before.get(id)?.[i] ?? 0)))
    .filter(v => v[0] + v[1] > 100)
    .map(v => `user ${v[0]} ms, system ${v[1]} ms, page faults ${v[2]}, from disk ${v[3]}`)
    .join(' + ');
}
function inside(trace) {
  const main = trace.traceEvents
    .filter(e => e.ph === 'X' && e.name === 'UpdateLayoutTree')
    .sort((a, b) => b.dur - a.dur)[0];
  if (!main) return '';
  const rest = new Map();
  for (const e of trace.traceEvents) {
    if (e.ph !== 'X' || e.pid !== main.pid || e.ts < main.ts || e.ts > main.ts + main.dur || e === main) continue;
    const k = `${e.tid === main.tid ? 'main' : 'other'} ${e.name}`,
      t = rest.get(k) ?? { n: 0, ms: 0 };
    t.n++;
    t.ms += (e.dur ?? 0) / 1000;
    rest.set(k, t);
  }
  const list = [...rest].sort((a, b) => b[1].ms - a[1].ms).slice(0, 14);
  return `      longest UpdateLayoutTree: ${Math.round(main.dur / 1000)} ms, processor ${Math.round((main.tdur ?? 0) / 1000)} ms\n      inside: ${list.map(([k, t]) => `${k} ${Math.round(t.ms)} ms/${t.n}`).join(' | ')}`;
}
/** The same work with no code of the app: many elements get a new style after much garbage. */
async function plainPage(name, page, garbage) {
  await page.setContent('<style>.x #p{color:red}#p.off{display:none}</style><div id=p class=off></div>');
  await page.evaluate(() => {
    document.getElementById('p').innerHTML =
      '<div title="Click"><i class="t">int</i> v <i class="n">1</i></div>'.repeat(20000);
  });
  if (garbage) await page.evaluate(litter);
  const use = await usage(),
    ms = await page.evaluate(() => {
      const s = performance.now();
      document.getElementById('p').className = '';
      document.body.className = 'x';
      document.body.getBoundingClientRect();
      return Math.round(performance.now() - s);
    });
  console.log(`ok   ${name}: ${ms} ms | ${await used(use)}`);
  await page.context().close();
}

const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
console.log(browser.version());
root.cdp = await browser.newBrowserCDPSession();

function summary(trace) {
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

async function once(name, { list = [], gc, wait, garbage, plain }) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
  await noStore(context);
  await context.route('**/api/check', r => r.fulfill({ json: { status: 'unavailable', diagnostics: [] } }));
  const page = await context.newPage(),
    cdp = await context.newCDPSession(page);
  if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  if (plain) return plainPage(name, page, garbage);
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
  if (garbage) await page.evaluate(litter);
  if (wait) await page.waitForTimeout(wait);
  if (gc) await cdp.send('HeapProfiler.collectGarbage');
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
        'loading',
        'v8',
        'v8.gc',
        'devtools.timeline,v8',
        'disabled-by-default-v8.gc',
        'blink_gc',
        'cppgc',
        'blink',
        'blink.style'
      ]
    });
  }
  console.log('      before: ' + (await metrics()));
  const use = await usage(),
    start = Date.now();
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
  const cost = await used(use);
  const visible = Date.now() - start,
    late = ms > +(process.env.SHOW ?? 4000) || error;
  console.log(
    `${late ? 'LATE' : 'ok  '} ${name}: click ${ms} ms, the code shows after ${visible} ms ${seen} | ${cost}`
  );
  if (traced) {
    const trace = JSON.parse((await browser.stopTracing()).toString()),
      { profile } = await cdp.send('Profiler.stop');
    if (late) console.log(hot(profile) + '\n' + inside(trace) + '\n' + summary(trace));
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
