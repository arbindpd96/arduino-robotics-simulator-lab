// Debug only: repeats a drag and a tap, and prints each lost tap.
import { chromium } from '@playwright/test';
const URL0 = process.env.APP_URL || 'http://localhost:3000',
  SECONDS = +(process.env.SECONDS_ || 240),
  only = process.env.ONLY,
  PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
console.log('browser', browser.version(), process.platform);
const BLINK = 'void setup() {\n  // This code runs one time.\n  pinMode(13, OUTPUT);\n\n}\n\nvoid loop() {\n  // This code runs again and again.\n  digitalWrite(13, HIGH);\n  delay(250);\n  digitalWrite(13, LOW);\n  delay(1000);\n\n}\n';

const watch = () => {
  window.log = [];
  const name = e => (e?.closest ? e.closest('button')?.id || e.closest('button')?.ariaLabel || `${e.tagName}.${e.className?.baseVal ?? e.className}`.slice(0, 40) : String(e?.nodeName));
  const say = (...a) => window.log.push([Math.round(performance.now()), ...a].join(' '));
  window.say = say;
  for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'gotpointercapture', 'lostpointercapture', 'touchstart', 'touchend', 'touchcancel', 'mousedown', 'mouseup', 'mousemove', 'click', 'contextmenu', 'scroll', 'resize', 'blur', 'focus'])
    window.addEventListener(t, e => {
      const b = window.button?.()?.getBoundingClientRect(), p = e.changedTouches?.[0] || e;
      say(t, name(e.target), e.isConnected === false ? 'gone' : '', `at${Math.round(e.timeStamp)}`, p.clientX !== undefined ? `${Math.round(p.clientX)},${Math.round(p.clientY)}` : '', b ? `btn${Math.round(b.x)},${Math.round(b.y)}` : '', /start|end|down|up/.test(t) && p.clientX !== undefined ? `top=${name(document.elementFromPoint(p.clientX, p.clientY))}` : '');
    }, { capture: true, passive: true });
  for (const [o, k] of [[Event.prototype, 'preventDefault'], [Element.prototype, 'setPointerCapture'], [Element.prototype, 'releasePointerCapture']]) {
    const old = o[k];
    o[k] = function (...a) { say(k, this.type || name(this)); return old.apply(this, a); };
  }
};
const bare = `<meta name=viewport content="width=device-width, initial-scale=1"><div id=box style="height:560px;overflow:auto;position:relative"><div id=h style="height:60px;width:200px;touch-action:none;background:#c33">drag</div><div style="height:900px"></div></div><button id=Undo style="width:42px;height:42px">u</button>`;

const make = {
  async app() {
    const c = await browser.newContext(PHONE), p = await c.newPage();
    await c.route('**/api/store/**', r => r.fulfill({ json: {} }));
    await p.goto(URL0 + '/project/new?view=blocks');
    await p.waitForFunction(() => window.AS?.app);
    await p.evaluate(watch);
    await p.evaluate(() => { window.button = () => document.querySelector('.bfoot > .btn'); });
    return p;
  },
  async bare() {
    const c = await browser.newContext(PHONE), p = await c.newPage();
    await p.setContent(bare);
    await p.evaluate(watch);
    await p.evaluate(() => {
      window.button = () => document.getElementById('Undo');
      window.mode = '';
      const box = document.getElementById('box');
      box.addEventListener('pointerup', () => {
        if (window.mode === 'replace') { const t = performance.now(); while (performance.now() - t < 60); box.replaceChildren(...[...box.children].map(n => n.cloneNode(true))); }
      });
    });
    return p;
  }
};
/** One try. v: { page, drag, gap, tap, mode } */
async function once(p, cdp, v) {
  const app = v.page === 'app';
  if (app)
    await p.evaluate(t => { const A = window.AS.app; A.editor.setCode(t); A.undoL = []; A.blocks.sync(); A.push(A.step('x')); document.querySelector('.bcanvas').scrollTop = 0; }, BLINK);
  else await p.evaluate(([m, a]) => { window.mode = m; document.getElementById('h').style.touchAction = a; document.getElementById('box').scrollTop = 0; }, [v.mode || '', v.action || 'none']);
  await p.waitForTimeout(500);
  await p.evaluate(() => { window.log.length = 0; });
  const mid = async s => { const r = await p.locator(s).first().boundingBox(); return [r.x + Math.min(20, r.width / 2), r.y + r.height / 2]; };
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const [x, y] = await mid(app ? '.blk[data-key="top/1/body/4"] > .bline > .bicon' : '#h'), [tx, ty] = app ? await mid('.blk[data-key="top/1/body/2"]') : [x + 60, y + 90];
  const at = i => ({ x: x + ((tx - x) * i) / 8, y: y + ((ty + 14 - y) * i) / 8 });
  if (v.drag === 'cdp') {
    await send('touchStart', [{ x, y }]);
    for (let i = 1; i <= 8; i++) { await send('touchMove', [at(i)]); if (v.step) await p.waitForTimeout(v.step); }
    if (v.rest) { await p.waitForTimeout(v.rest); if (v.still) await send('touchMove', [{ x: at(8).x + 1, y: at(8).y }]); }
    await send('touchEnd', []);
  } else if (v.drag === 'mouse') {
    await p.mouse.move(x, y); await p.mouse.down();
    for (let i = 1; i <= 8; i++) await p.mouse.move(at(i).x, at(i).y);
    await p.mouse.up();
  }
  if (v.gap) await p.waitForTimeout(v.gap);
  const button = p.locator(app ? '.bfoot > .btn' : '#Undo').first();
  await p.evaluate(() => window.say('--- tap'));
  if (v.tap === 'locator') await button.tap({ timeout: 5000 });
  else {
    const r = await button.boundingBox(), q = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    if (v.tap === 'screen') await p.touchscreen.tap(q.x, q.y);
    else { await send('touchStart', [q]); if (v.hold) await p.waitForTimeout(v.hold); await send('touchEnd', []); }
  }
  const seen = () => p.evaluate(() => { const i = window.log.findIndex(l => l.includes('--- tap')); return window.log.slice(i).some(l => / click Undo/.test(l)); });
  const early = await seen();
  if (!early) await p.waitForTimeout(1200);
  return { early: !early, lost: !early && !(await seen()), log: early ? null : await p.evaluate(() => [...window.log]) };
}
const base = { page: 'app', drag: 'cdp', gap: 0, tap: 'locator' },
  bareBase = { ...base, page: 'bare' },
  variants = {
    'bare flick': bareBase,
    'bare rest 50': { ...bareBase, rest: 50 },
    'bare rest 150': { ...bareBase, rest: 150 },
    'bare rest 150, then 1 px': { ...bareBase, rest: 150, still: true },
    'bare slow, 100 ms for each move': { ...bareBase, step: 100 },
    'bare touch-action auto': { ...bareBase, action: 'auto' },
    'bare gap 100': { ...bareBase, gap: 100 },
    'bare gap 150': { ...bareBase, gap: 150 },
    'bare gap 200': { ...bareBase, gap: 200 },
    'bare gap 250': { ...bareBase, gap: 250 },
    'app flick': base,
    'app rest 150': { ...base, rest: 150 },
    'app rest 150, tap by cdp 60 ms': { ...base, rest: 150, tap: 'cdp', hold: 60 }
  },
  names = Object.keys(variants).filter(n => !only || only.split('|').includes(n)),
  sum = Object.fromEntries(names.map(n => [n, { tries: 0, early: 0, lost: 0, error: 0 }])),
  shown = {},
  end = Date.now() + SECONDS * 1000;
let turn = 0;
await Promise.all(
  Array.from({ length: +(process.env.WORKERS || 4) }, async () => {
    while (Date.now() < end) {
      const pages = {};
      for (let i = 0; i < names.length * 2 && Date.now() < end; i++) {
        const n = names[turn++ % names.length], v = variants[n], s = sum[n];
        try {
          const p = (pages[v.page] ??= await make[v.page]());
          p.cdp ??= await p.context().newCDPSession(p);
          const r = await once(p, p.cdp, v);
          s.tries++; s.early += r.early; s.lost += r.lost;
          if (r.early && (shown[n] = (shown[n] || 0) + 1) <= 0) console.log(`\n${r.lost ? 'LOST' : 'LATE'} ${n}\n  ${r.log.slice(-45).join('\n  ')}`);
        } catch (e) { s.error++; if (s.error < 3) console.log('error', n, String(e).split('\n')[0]); }
      }
      for (const p of Object.values(pages)) await p.context().close();
    }
  })
);
console.log('\nRESULT'); console.table(sum);
await browser.close();
