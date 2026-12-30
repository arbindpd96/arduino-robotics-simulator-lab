// Uses the app in a real browser with a mouse, a keyboard and a finger. Start the app first, then: node scripts/smoke.mjs
// node scripts/smoke.mjs Uno runs only the tests with this word in the name. CHANNEL=chromium selects the browser of Playwright. The default is Google Chrome. SLOW=6 makes the processor 6 times slower, as on a slow phone.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { checkPages } from './pages.mjs';
import { blockTests } from './smoke-blocks.mjs';
import { classTests } from './smoke-class.mjs';
import { diagramTests } from './smoke-diagram.mjs';
import { meterTests } from './smoke-meter.mjs';
import { togetherTests } from './smoke-together.mjs';
import { noStore } from './no-store.mjs';
import AS from '../lib/engine/index.js';
import { pages } from '../lib/pages.js';

const URL0 = process.env.APP_URL || 'http://localhost:3000';
const online = !/\/\/(localhost|127\.0\.0\.1)/.test(URL0); // The server of a public website refuses its API.
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
const ok = (v, m) => {
  if (!v) throw new Error(m);
};

/** Opens a path, or loads the present page again. Then waits until the page can answer a click. */
async function load(page, path) {
  if (path === undefined) await page.reload();
  else await page.goto(URL0 + path);
  await page.waitForFunction(() =>
    document.getElementById('lab')
      ? window.AS?.app
      : Object.keys(document.querySelector('main') ?? {}).some(key => key.startsWith('__react'))
  );
}

/** Opens a page with an empty store, so the test does not change your projects. */
async function open(url, { init, items, answers = {}, ...options }) {
  const context = await browser.newContext(options),
    errors = [];
  await noStore(context, items);
  if (init) await context.addInitScript({ path: init });
  for (const [path, json] of Object.entries(answers)) await context.route(path, r => r.fulfill({ json }));
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  if (process.env.SLOW) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  }
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error' && !(online && m.text().includes('403') && m.location().url.includes('/api/')))
      errors.push(`${m.text()} ${m.location().url}`);
  });
  await load(page, url);
  await page.waitForTimeout(300);
  const at = (x, y) =>
    page.evaluate(
      ([gx, gy]) => {
        const w = window.AS.app.ws,
          s = w.screen(gx, gy),
          r = w.svg.getBoundingClientRect();
        return [s.x + r.left, s.y + r.top];
      },
      [x, y]
    );
  const uno = () =>
    page.evaluate(() => window.AS.app.project.parts.filter(p => p.kind === 'uno').map(p => [p.x, p.y])[0]);
  const card = () =>
    page
      .locator('.infocard:visible')
      .innerText({ timeout: 2000 })
      .catch(() => '');
  return { page, at, uno, card, errors };
}

/** Waits until the card of a part rests, and a click at its center hits it. Gives its center. */
const restingCard = async (page, key) => {
  const place = await page.waitForFunction(key => {
    const e = document.querySelector(`#tray [data-card="${key}"]`);
    if (!e) return false;
    const { x, y, width, height } = e.getBoundingClientRect(),
      center = [x + width / 2, y + height / 2],
      last = window.lastCard,
      rests = last?.e === e && last.center.join() === center.join() && e.contains(document.elementFromPoint(...center));
    window.lastCard = { e, center };
    return rests && center;
  }, key);
  return place.jsonValue();
};
/** Drags the next marked part or wire of the lesson to its place. It opens the next step if this step is complete. */
async function dragNext({ page, at }) {
  const go = page.locator('.stepcard .go');
  await page.waitForFunction(
    () => window.AS.app.coach.list.length || document.querySelector('.stepcard .go')?.offsetParent
  );
  if (await go.isVisible()) {
    await go.click();
    await page.waitForFunction(() => window.AS.app.coach.list.length);
  }
  const a = await page.evaluate(() => {
    const m = window.AS.app.coach.list[0];
    if (m.type === 'wire') return { from: [m.a.x, m.a.y], to: [m.b.x, m.b.y] };
    const P = window.AS.parts.get(m.kind).pins,
      mid = k => P.reduce((n, q) => n + q[k], 0) / P.length;
    return { card: m.key, to: [m.x + mid('x'), m.y + mid('y')] };
  });
  const from = a.card ? await restingCard(page, a.card) : await at(...a.from);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...(await at(...a.to)), { steps: 12 });
  await page.waitForTimeout(120);
  const mark = () => {
      const m = window.AS.app.coach.list[0];
      return m ? m.key : '';
    },
    old = await page.evaluate(mark);
  await page.mouse.up();
  await page.waitForFunction(`(${mark})() !== ${JSON.stringify(old)}`);
}

const serial = (page, text) => page.waitForFunction(q => window.AS.app.sim.serial.includes(q), text);
/** Waits until the OLED display shows the text in size 2, and compares the picture with the pixels of the part. */
async function oledShows(page, text) {
  await page.waitForFunction(q => {
    const P = window.AS.app.sim.part('OLED1');
    return P && P.def.text(P.st, 0, 2).startsWith(q);
  }, text);
  const [drawn, lit, nodes] = await page.evaluate(() => {
    const A = window.AS.app,
      P = A.sim.part('OLED1'),
      v = A.ws.views.get('OLED1');
    v.update(P, A.sim);
    const paths = [...v.g.querySelectorAll('[data-k="px"] path')],
      d = paths.map(q => q.getAttribute('d') || '').join('');
    return [[...d.matchAll(/h(\d+)v1/g)].reduce((n, m) => n + +m[1], 0), P.def.count(P.st), paths.length];
  });
  ok(lit > 300 && drawn === lit, `the picture has ${drawn} pixels, the display has ${lit}`);
  ok(nodes === 8, nodes + ' paths');
}
const keyOf = async ({ page, at }, id, kind = 'keypad') =>
  at(
    ...(await page.evaluate(
      ([id, kind]) => {
        const p = window.AS.app.project.parts.find(q => q.kind === kind),
          k = window.AS.parts.get(kind).keys.find(q => q.id === id);
        return [p.x + k.x + k.w / 2, p.y + k.y + k.h / 2];
      },
      [id, kind]
    ))
  );
/** Gives a function that presses a place for 80 ms. A tap of Playwright has no length. */
async function finger(page) {
  const cdp = await page.context().newCDPSession(page),
    touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  return async (x, y) => {
    await touch('touchStart', [{ x, y }]);
    await page.waitForTimeout(80);
    await touch('touchEnd', []);
    await page.waitForTimeout(120);
  };
}
/** Presses each key of the remote control and reads its command in the Serial text. */
const remote = async (t, press) => {
  const { page } = t,
    keys = await page.evaluate(() => window.AS.parts.get('remote').keys.map(k => [k.id, k.cmd]));
  ok(keys.length === 17, 'the remote control does not have 17 keys');
  for (const [id, cmd] of keys) {
    await press(...(await keyOf(t, id, 'remote')));
    await serial(page, `Key 0x${cmd.toString(16).toUpperCase()}\r`);
  }
};

const TASK = {
  v: 1,
  id: 'smoketask1',
  title: 'Read a button',
  text: 'Do all steps.\nThen write <b>one</b> comment.',
  group: '7B',
  due: '2030-05-20',
  start: { type: 'lesson', id: 'L05' }
};
const taskLink = async task => '/class/task#t=' + (await AS.classTask.pack({ ...TASK, ...task }));
const named = async (page, name) => {
  await page.getByLabel('Your first name or a nickname').fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Start', exact: true }).click();
};
const setCode = (page, code) =>
  page.evaluate(code => {
    window.AS.app.editor.setCode(code);
    window.AS.app.codeChanged();
    window.AS.app.saveNow();
  }, code);
/** Finishes the first n steps of the open lesson. */
const finish = (page, n) =>
  page.evaluate(n => {
    const L = window.AS.app.learn;
    L.begin();
    for (const s of L.lesson.steps.slice(0, n)) L.run.done.add(s.id);
    L.save();
    L.show();
    window.AS.app.coach.sync();
  }, n);
const stepsOf = page => page.evaluate(() => window.AS.app.learn.run.done.size);
const focusOn = (page, text) => page.waitForFunction(text => document.activeElement.textContent.trim() === text, text);
const codeOf = page => page.evaluate(() => window.AS.app.editor.code);
/** Clicks "Hand in" in the class task and reads the file. */
async function handIn(page) {
  await page.getByRole('button', { name: 'Class task', exact: true }).click();
  const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('dialog').getByRole('button', { name: 'Hand in', exact: true }).click()
    ]),
    work = AS.handIn.read(await readFile(await file.path(), 'utf8'));
  await page.getByRole('heading', { name: 'Send the file to your teacher' }).waitFor();
  await focusOn(page, 'Back to my work');
  await page.getByRole('button', { name: 'Back to my work' }).click();
  ok(work, 'the file is not a class file');
  return { ...work, file: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') };
}

const tests = {
  async 'class task: name, reload, own place, hand in two times'() {
    const t = await open('/lesson/5', { viewport: { width: 1280, height: 800 } }),
      { page } = t,
      sent = [],
      own = '// my own work\nvoid setup() {}\nvoid loop() {}\n',
      mine = '// class work\nvoid setup() {}\nvoid loop() {}\n';
    page.on('request', r => sent.push(r.url() + (r.postData() || '')));
    await setCode(page, own);
    await page.evaluate(() => {
      const L = window.AS.app.learn;
      L.run.done.add(L.lesson.steps[0].id);
      L.save();
    });
    await load(page, await taskLink());
    for (const text of ['Then write <b>one</b> comment.', '7B', '20 May 2030', '5. Read a push button'])
      await page.getByRole('dialog').getByText(text).waitFor();
    await page.getByRole('dialog').getByRole('button', { name: 'Start', exact: true }).click();
    await page.getByText('Write a name first.').waitFor();
    await named(page, '\u200b\u2800');
    await page.getByText('Write a name first.').waitFor();
    await named(page, ' Zephyrine ');
    ok(!(await codeOf(page)).includes('my own work'), 'the task opened the own work of the student');
    ok(await page.evaluate(() => !window.AS.app.learn.run.done.size), 'the task has the steps of the own work');
    await page.locator('#learn').getByRole('button', { name: 'Start', exact: true }).click();
    await page.evaluate(() => {
      const L = window.AS.app.learn;
      L.run.done.add(L.lesson.steps[0].id);
      L.run.done.add(L.lesson.steps[1].id);
      L.save();
    });
    await setCode(page, mine);
    await load(page);
    await page.getByText('Welcome back, Zephyrine.').waitFor();
    ok((await codeOf(page)) === mine, 'the reload lost the work');
    const first = await handIn(page);
    ok(first.file.startsWith('Zephyrine - Read a button'), first.file);
    ok(first.student === 'Zephyrine' && first.task.id === TASK.id, 'the file has the wrong student or task');
    ok(first.project.code === mine && first.place.done.length === 2, 'the file has the wrong work');
    await setCode(page, mine + '// corrected\n');
    ok((await handIn(page)).project.code.includes('corrected'), 'the second file has the old work');
    await page.evaluate(text => void window.AS.app.files.openText(text), first.text);
    await page.getByRole('button', { name: /^Open the file/ }).click();
    await page.waitForFunction(code => window.AS.app.editor.code === code, mine);
    ok(await page.evaluate(() => window.AS.app.cur.task === 'smoketask1'), 'the file left the class task');
    await page.evaluate(() => window.AS.app.openLesson(window.AS.lessons[4]));
    ok((await codeOf(page)) === own, 'the class task changed the own work');
    ok(await page.evaluate(() => window.AS.app.learn.run.done.size === 1), 'the class task changed the own steps');
    ok(new URL(page.url()).pathname === '/lesson/5', page.url());
    await page.goBack();
    await page.waitForFunction(code => window.AS.app.editor.code.startsWith(code), mine);
    ok(!sent.some(s => s.includes('Zephyrine')), 'the name went to a server');
    return t;
  },
  async 'class task: two students and two tasks in a started lesson'() {
    const second = await taskLink({ id: 'smoketask5', title: 'The second task' }),
      t = await open(await taskLink(), { viewport: { width: 1280, height: 800 } }),
      { page } = t,
      work = '// Asha\nvoid setup() {}\nvoid loop() {}\n',
      task = () => page.evaluate(() => window.AS.app.cur.task);
    await named(page, 'Asha');
    await focusOn(page, 'Class task');
    await finish(page, 1);
    await setCode(page, work);
    const file = await handIn(page);
    await page.getByRole('button', { name: 'Class task', exact: true }).click();
    await page.getByRole('button', { name: 'I am not Asha' }).click();
    await page.keyboard.press('Escape');
    ok((await task()) === TASK.id && (await codeOf(page)) === work, 'Escape did not keep the work of Asha');
    await page.getByRole('button', { name: 'Class task', exact: true }).click();
    await page.getByRole('button', { name: 'I am not Asha' }).click();
    await named(page, 'Ben');
    ok((await codeOf(page)) !== work && !(await stepsOf(page)), 'Ben got the work of Asha');
    await finish(page, 2);
    await page.evaluate(text => void window.AS.app.files.openText(text), file.text);
    await page.getByText('This file is the work of Asha. Your name is Ben.').waitFor();
    await page.getByRole('button', { name: /^Keep my present work/ }).click();
    ok((await stepsOf(page)) === 2, 'Ben lost his steps');
    await page.evaluate(hash => (location.hash = hash), second.split('#')[1]);
    await page.getByRole('dialog').getByRole('heading', { name: 'The second task' }).waitFor();
    await named(page, 'Ben');
    await finish(page, 1);
    await page.goBack();
    await page.waitForFunction(() => window.AS.app.cur.task.startsWith('smoketask1'));
    ok((await stepsOf(page)) === 2, 'Back lost the steps');
    await page.goForward();
    await page.waitForFunction(() => window.AS.app.cur.task === 'smoketask5');
    ok((await stepsOf(page)) === 1, 'Forward lost the steps');
    await page.evaluate(() => window.AS.app.openLesson(window.AS.lessons[0]));
    await finish(page, 1);
    await page.evaluate(() => window.AS.app.openLesson(window.AS.lessons[1]));
    await page.locator('#learn').getByRole('heading', { name: AS.lessons[1].title }).waitFor();
    return t;
  },
  async 'class task: each student has one copy id'() {
    const size = { viewport: { width: 1280, height: 800 } },
      link = await taskLink(),
      t = await open(link, size),
      { page } = t;
    await named(page, 'Asha');
    const first = await handIn(page);
    ok(/^[0-9a-f]{24}$/.test(first.copy), `the copy id is "${first.copy}"`);
    await load(page);
    await setCode(page, '// new version\n');
    ok((await handIn(page)).copy === first.copy, 'the second file of a student has a different copy id');
    await page.getByRole('button', { name: 'Class task', exact: true }).click();
    await page.getByRole('button', { name: 'I am not Asha' }).click();
    await named(page, 'Asha');
    const other = await handIn(page);
    ok(other.copy && other.copy !== first.copy, 'two students with one name have the same copy id');
    const home = await open(link, size);
    await named(home.page, 'Asha');
    await setCode(home.page, '// at home\n');
    await home.page.evaluate(text => void window.AS.app.files.openText(text), first.text);
    await home.page.getByRole('button', { name: /^Open the file/ }).click();
    await home.page.waitForFunction(code => window.AS.app.editor.code === code, first.project.code);
    ok((await handIn(home.page)).copy === first.copy, 'a different browser lost the copy id');
    ok(!home.errors.length, home.errors.join());
    await home.page.context().close();
    return t;
  },
  async 'class task: an older file asks before it removes steps'() {
    const t = await open(await taskLink(), { viewport: { width: 1280, height: 800 } }),
      { page } = t;
    await named(page, 'Asha');
    await finish(page, 1);
    const old = await handIn(page);
    await finish(page, 3);
    await page.evaluate(text => void window.AS.app.files.openText(text), old.text);
    await page.getByText(/In the file: .*step 2 of/).waitFor();
    await page.getByRole('button', { name: /^Keep my present work/ }).click();
    ok((await stepsOf(page)) === 3, 'the old file removed steps');
    return t;
  },
  async 'class task: the work of a student does not go to a second browser'() {
    const size = { viewport: { width: 1280, height: 800 } },
      one = await open('/lesson/5', size),
      sent = () =>
        one.page.evaluate(() => {
          window.AS.app.flush();
          return window.sent;
        });
    await finish(one.page, 1);
    await setCode(one.page, '// own\n');
    const own = await sent();
    ok(own['p.L05'] && own.progress.v.L05.done.length === 1, 'the test server got no work');
    await load(one.page, await taskLink());
    await named(one.page, 'Asha');
    await finish(one.page, 2);
    await setCode(one.page, '// Asha\n');
    const items = { ...own, ...(await sent()) };
    ok(!JSON.stringify(items).includes('smoketask1'), 'the class task went to the server');
    ok(!one.errors.length, one.errors.join());
    await one.page.context().close();
    const two = await open(await taskLink(), { ...size, items });
    await named(two.page, 'Ben');
    ok(!(await codeOf(two.page)).includes('Asha') && !(await stepsOf(two.page)), 'Ben got the work of Asha');
    await two.page.evaluate(() => window.AS.app.openLesson(window.AS.lessons[4]));
    ok((await codeOf(two.page)) === '// own\n', 'the test server gave no work');
    return two;
  },
  async 'class task: a browser with a full storage'() {
    const t = await open('/', { viewport: { width: 1280, height: 800 } }),
      { page } = t;
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (/^as\.(class|p)\./.test(k)) throw new DOMException('full', 'QuotaExceededError');
        set.call(this, k, v);
      };
    });
    await load(page, await taskLink());
    await named(page, 'Asha');
    await page.getByText('Not saved. Click Save to keep a file.').waitFor();
    ok((await handIn(page)).student === 'Asha', 'the student cannot hand in');
    return t;
  },
  async 'class task: a damaged link and a page that is not in the search index'() {
    const link = await taskLink(),
      t = await open(link.slice(0, -20), { viewport: { width: 1280, height: 800 } }),
      { page } = t,
      get = async path => (await page.request.get(URL0 + path)).text();
    await page.getByRole('heading', { name: 'This task link does not work' }).waitFor();
    await page.getByRole('button', { name: 'Go to the lessons' }).click();
    await page.getByRole('button', { name: 'Start with lesson 1' }).waitFor();
    await load(page, link);
    await named(page, 'Asha');
    await page.evaluate(() => (location.hash = '#t=damaged'));
    await page.getByRole('heading', { name: 'This task link does not work' }).waitFor();
    await page.getByRole('button', { name: 'Close this message' }).click();
    ok(await page.evaluate(() => window.AS.app.cur.task === 'smoketask1'), 'a damaged link closed the task');
    ok(/<meta name="robots" content="noindex/.test(await get('/class/task')), 'the page has no noindex');
    ok(!(await get('/sitemap.xml')).includes('/class/task'), 'the page is in the sitemap');
    return t;
  },
  async 'class task: a teacher project and two students on one phone'() {
    const project = { ...AS.examples.find(x => x.id === 'charge').make(), name: 'Charge it' },
      t = await open(
        await taskLink({ id: 'smoketask2', title: 'Look at the curve', start: { type: 'free' }, project }),
        {
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true
        }
      ),
      { page } = t,
      parts = () => page.evaluate(() => window.AS.app.project.parts.length);
    await named(page, 'Asha');
    ok((await parts()) === project.parts.length, 'the project of the teacher is not open');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is too wide');
    await setCode(page, '// Asha\n');
    await page.getByRole('button', { name: 'Class task', exact: true }).tap();
    await page.getByRole('button', { name: 'I am not Asha' }).tap();
    await named(page, 'Ben');
    ok((await codeOf(page)) === project.code, 'the second student got the work of the first student');
    ok((await handIn(page)).student === 'Ben', 'the file has the wrong student');
    await page.getByRole('button', { name: 'Lessons', exact: true }).first().tap();
    await page.getByRole('tab', { name: 'My work' }).tap();
    ok(await page.evaluate(() => !window.AS.app.mine().length), 'the task is in the list of own projects');
    await page.getByRole('button', { name: /^Look at the curve ?Asha/ }).tap();
    await page.waitForFunction(() => window.AS.app.editor.code === '// Asha\n');
    await load(page);
    await page.getByText('Welcome back, Asha.').waitFor();
    await page.getByRole('button', { name: 'Lessons', exact: true }).first().tap();
    await page.getByRole('tab', { name: 'My work' }).tap();
    await page.getByRole('button', { name: 'Delete Look at the curve' }).first().tap();
    await page.getByRole('button', { name: 'Delete', exact: true }).tap();
    ok(
      await page.evaluate(
        () => window.AS.classWork.all().map(r => r.name) + '' === 'Ben' && !localStorage.getItem('as.p.task-smoketask2')
      ),
      'the delete button did not remove only the work of Asha'
    );
    return t;
  },
  async 'class task: a robot challenge keeps its own stars'() {
    const t = await open(await taskLink({ id: 'smoketask3', start: { type: 'challenge', id: AS.challenges[0].id } }), {
        viewport: { width: 1280, height: 800 }
      }),
      { page } = t,
      id = AS.challenges[0].id;
    await named(page, 'Asha');
    await page.evaluate(() => {
      const g = window.AS.app.learn.game;
      g.keep({ score: g.c.stars[0], stars: 2 });
      g.draw();
    });
    ok((await handIn(page)).place.stars === 2, 'the file has no stars');
    ok(await page.evaluate(id => !window.AS.app.learn.prog[id], id), 'the task changed the own result');
    await page.locator('#learn').getByRole('button', { name: 'Hand in', exact: true }).waitFor();
    return t;
  },
  async 'server HTML of each public page'() {
    const t = await open('/', {});
    await checkPages(URL0);
    return t;
  },
  // The page cuts all that is too wide, so its width does not show a picture that leaves its column.
  async 'text of each public page: a picture stays in its column on a phone'() {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }),
      page = await context.newPage();
    for (const { path } of pages.filter(p => p.picture)) {
      await page.goto(URL0 + path);
      const over = await page
        .locator('#about img')
        .evaluateAll(all =>
          all.map(e => Math.round(e.getBoundingClientRect().right - e.parentElement.getBoundingClientRect().right))
        );
      ok(over.length && Math.max(...over) <= 0, `${path}: a picture is ${Math.max(...over)} px wider than its column`);
    }
    return { page, errors: [] };
  },
  async 'about: the text follows the workbench'() {
    const t = await open('/', { viewport: { width: 1280, height: 860 } }),
      { page } = t,
      title = n => page.locator('#about h1').filter({ hasText: `Arduino lesson ${n}:` }),
      atTop = () => page.waitForFunction(() => scrollY === 0 && window.AS?.app),
      tab = async end => {
        await page.waitForTimeout(200);
        ok((await page.title()).endsWith(end), `the title of ${page.url()} is "${await page.title()}"`);
      };
    await page.locator('#lessons a[href="/lesson/2"]').click();
    await title(2).waitFor();
    await atTop();
    const lab = await page.locator('#lab').boundingBox();
    ok(lab.y === 0 && lab.height === 860, 'the workbench does not fill the screen');
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'About this page' }).click();
    await page.waitForFunction(() => scrollY > 800);
    await page.locator('#about a[rel="next"]').click();
    await title(3).waitFor();
    await atTop();
    await page.waitForFunction(() => window.AS.app.cur.id === 'L03');
    await tab('| Arduino lesson 3');
    await page.evaluate(() => window.AS.app.openLesson(window.AS.lessons[4]));
    await title(5).waitFor();
    ok(page.url().endsWith('/lesson/5'), 'the address is not correct');
    await tab('| Arduino lesson 5');
    await page.goBack();
    await title(3).waitFor();
    await tab('| Arduino lesson 3');
    await page.evaluate(() => window.AS.app.newProject());
    await page.waitForURL('**/project/**');
    await tab('| Arduino Uno simulator');
    await load(page, '/project/new');
    ok(!(await page.locator('#about').count()), 'a free project shows a text');
    await load(page, '/lesson/2#about');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => scrollY > 800), 'a link to the text opens the workbench');
    return t;
  },
  async 'lesson 2 with a mouse'() {
    const t = await open('/lesson/2', { viewport: { width: 1280, height: 800 } });
    await t.page.getByRole('button', { name: 'Start', exact: true }).click();
    for (let n = 0; n < 4; n++) await dragNext(t);
    ok(await t.page.evaluate(() => !window.AS.app.coach.list.length), 'more than 4 drags are necessary');
    await t.page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await t.page.waitForFunction(() => (window.AS.store.get('progress')?.L02?.done || []).length >= 4);
    return t;
  },
  async 'hover card with a mouse'() {
    const t = await open('/example/weather', { viewport: { width: 1280, height: 800 } }),
      [x, y] = await t.uno(),
      rest = async (dx, dy) => {
        const s = await t.at(x + dx, y + dy);
        await t.page.mouse.move(s[0] - 3, s[1]);
        await t.page.mouse.move(...s);
        await t.page.waitForTimeout(650);
        return t.card();
      };
    ok((await rest(23, 1)).includes('Digital pin 3'), 'pin 3 has no card');
    ok((await rest(17, 14)).includes('ATmega328P'), 'the chip has no card');
    ok((await rest(-1, 5)).includes('USB port'), 'the USB port has no card');
    await t.page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await t.page.waitForTimeout(500);
    ok(/Now: 5\.00 V/.test(await rest(15, 20)), 'the 5V card shows no voltage');
    await t.page.getByRole('button', { name: 'File', exact: true }).click();
    await t.page.getByRole('menuitem', { name: 'Ports of the Uno' }).click();
    ok((await t.page.locator('.ports li').count()) === 40, 'the port list is not complete');
    return t;
  },
  async 'explain tool with a finger'() {
    const t = await open('/lesson/2', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
      [x, y] = await t.uno();
    await t.page.getByRole('button', { name: 'Circuit', exact: true }).tap();
    await t.page.getByRole('button', { name: /^Explain/ }).tap();
    await t.page.touchscreen.tap(...(await t.at(x + 14, y + 20)));
    await t.page.waitForTimeout(250);
    ok((await t.card()).includes('3.3 V'), 'the 3.3V port has no card');
    ok((await t.page.evaluate(() => window.AS.app.project.wires.length)) === 0, 'the tap made a wire');
    return t;
  },
  async 'canvas: frame, duplicate, drag and note'() {
    const t = await open('/project/new', { viewport: { width: 1440, height: 860 } }),
      { page } = t,
      mod = process.platform === 'darwin' ? 'Meta' : 'Control',
      state = () =>
        page.evaluate(() => {
          const { project: P, ws } = window.AS.app,
            legs = window.AS.geom.leads(P).map(l => l.hole.part + l.hole.pin);
          return {
            parts: P.parts.length,
            sel: ws.group.sel,
            box: window.AS.clip.around(
              P.parts.filter(p => ws.group.sel.parts.includes(p.id) || /^(LED|R)1$/.test(p.id))
            ),
            double: legs.length - new Set(legs).size,
            legs: legs.length,
            note: P.parts.find(p => p.kind === 'note')?.props.text
          };
        }),
      drag = async (a, b) => {
        await page.mouse.move(...(await t.at(...a)));
        await page.mouse.down();
        await page.mouse.move(...(await t.at(...b)), { steps: 8 });
        await page.mouse.up();
        await page.waitForTimeout(80);
      };
    await page.evaluate(() => window.AS.app.replace(window.AS.lessons[1].solution()));
    await page.waitForTimeout(150);
    let s = await state();
    const n = s.parts,
      { x, y, w, h } = s.box;
    await page.keyboard.down('Shift');
    await drag([x - 0.6, y - 0.6], [x + w + 0.3, y + h + 0.3]);
    await page.keyboard.up('Shift');
    s = await state();
    ok(s.sel.parts.length === 2, `the frame selects 2 parts, not ${s.sel.parts.length}`);
    await page.keyboard.press(mod + '+d');
    s = await state();
    ok(s.parts === n + 2 && s.sel.parts.length === 2 && !s.double, 'the copy is not correct');
    const led = await page.evaluate(() => {
      const { project: P, ws } = window.AS.app,
        b = window.AS.clip.box(P.parts.find(p => p.kind === 'led' && ws.group.sel.parts.includes(p.id)));
      return [b.x + b.w / 2, b.y + 1];
    });
    await drag(led, [led[0] - 12, led[1]]);
    const m = await state();
    ok(m.legs === s.legs && !m.double, 'the group is not in free holes');
    const moved = await page.evaluate(() => {
      const { project: P, ws } = window.AS.app;
      return P.parts.filter(p => ws.group.sel.parts.includes(p.id)).map(p => p.x);
    });
    ok(moved.length === 2, 'the group lost its selection');
    await page.keyboard.press(mod + '+z');
    await page.keyboard.press(mod + '+z');
    ok((await state()).parts === n, 'Undo does not remove the copy');
    await page.getByRole('button', { name: 'Canvas' }).click();
    ok(!(await page.locator('#code').isVisible()), 'the layout Canvas shows the code');
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: 'Add a note' }).click();
    const [ux, uy] = await t.uno();
    await page.mouse.move(...(await t.at(ux + 34, uy + 4)));
    await page.mouse.down();
    await page.mouse.up();
    await page.locator('.insp textarea:focus').waitFor();
    await page.keyboard.type('Pin 13 gives 5 V.');
    ok((await state()).note === 'Pin 13 gives 5 V.', 'the note has no text');
    ok((await page.locator('.k-note text').first().textContent()) === 'Pin 13 gives 5 V.', 'the canvas shows no text');
    await page.mouse.click(...(await t.at(ux + 34, uy + 16)));
    await page.keyboard.press('Delete');
    ok((await state()).parts === n + 1, 'Delete removed an item that is not selected');
    ok(!(await page.locator('.minimap').isVisible()), 'the map shows but all items are visible');
    for (let i = 0; i < 5; i++) await page.keyboard.press('+');
    await page.waitForTimeout(100);
    ok(await page.locator('.minimap').isVisible(), 'the map does not show');
    await page.keyboard.press(mod + '+a');
    await page.keyboard.press('Delete');
    ok((await state()).parts === 1, 'only the Uno must stay');
    return t;
  },
  async 'challenge: run, stars and a share link'() {
    const t = await open('/challenge/race', { viewport: { width: 1280, height: 860 } }),
      { page } = t;
    ok((await page.locator('.result').innerText()).includes('Ready'), 'the challenge is not ready');
    await page.getByRole('button', { name: 'Show me one answer' }).click();
    await page.evaluate(() => {
      const A = window.AS.app;
      A.editor.setCode(A.editor.code + '\n// my own code\n');
      A.syncCode();
      A.sim.speed = 5;
    });
    await page.locator('.run').click();
    await page.locator('.result.won').waitFor({ timeout: 25000 });
    ok((await page.locator('.result .stars').getAttribute('aria-label')) === '2 stars', 'the result is not 2 stars');
    ok(await page.getByText('Your best result:').isVisible(), 'the best result does not show');
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const link = await page.getByLabel('Link to this project').inputValue();
    const u = await open(link.replace(/^https?:\/\/[^/]+/, ''), { viewport: { width: 1280, height: 860 } });
    ok(await u.page.evaluate(() => window.AS.app.editor.code.includes('// my own code')), 'the copy has no sketch');
    ok(!u.page.url().includes('#'), 'the address still has the project');
    t.errors.push(...u.errors);
    return t;
  },
  async 'a project: brief, one stage and the next stage'() {
    const t = await open('/build/reaction', { viewport: { width: 1360, height: 860 } }),
      { page } = t;
    ok(
      await page.locator('#learn').getByRole('heading', { name: 'Reaction game' }).isVisible(),
      'the start card is not there'
    );
    await page.getByRole('button', { name: 'Start stage 1' }).click();
    ok((await page.evaluate(() => window.AS.app.coach.list.length)) === 0, 'a project shows marks at the start');
    await page.evaluate(() => {
      const A = window.AS.app;
      A.showAnswer(A.learn.lesson, A.learn.step);
      A.sim.speed = 5;
    });
    await page.locator('.run').click();
    await page.getByRole('button', { name: 'Next stage' }).first().click({ timeout: 20000 });
    ok(
      await page
        .getByText(/stage 2 of 5/i)
        .first()
        .isVisible(),
      'the second stage does not show'
    );
    return t;
  },
  async 'a file: save on one computer and continue on a different one'() {
    const view = { viewport: { width: 1360, height: 860 } },
      t = await open('/lesson/2', view),
      { page } = t;
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await dragNext(t);
    await page.evaluate(() => window.AS.app.editor.setCode(window.AS.app.editor.code + '\n// from home\n'));
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control',
      [file] = await Promise.all([page.waitForEvent('download'), page.keyboard.press(mod + '+s')]),
      state = p =>
        p.evaluate(() => {
          const A = window.AS.app;
          return JSON.stringify([A.project.parts, A.project.wires, A.editor.code, A.learn.run.current().id]);
        }),
      before = await state(page),
      u = await open('/', view);
    await u.page.getByLabel('Project file').setInputFiles(
      await file
        .path()
        .then(p => ({ p }))
        .then(async ({ p }) => ({
          name: file.suggestedFilename(),
          mimeType: 'application/json',
          buffer: (await import('node:fs')).readFileSync(p)
        }))
    );
    await u.page.waitForURL('**/lesson/2');
    await u.page.waitForFunction(() => window.AS?.app?.editor.code.includes('// from home'));
    ok((await state(u.page)) === before, 'the circuit, the sketch or the step is different');
    t.errors.push(...u.errors);
    return t;
  },
  async 'look it up'() {
    const t = await open('/project/new', { viewport: { width: 1360, height: 860 } }),
      { page } = t;
    await page.getByRole('button', { name: 'Look it up', exact: true }).first().click();
    await page.keyboard.type('blink');
    ok(await page.locator('#pane-look').getByText('digitalWrite', { exact: false }).first().isVisible(), 'no result');
    return t;
  },
  async 'a real Uno: connect, check, send and compare'() {
    const t = await open('/build/reaction', {
        viewport: { width: 1440, height: 900 },
        init: 'scripts/pretend-uno.js',
        // A program of 4 bytes. The compiler is not necessary for this test.
        answers: {
          '**/api/health': { ok: true, board: true },
          '**/api/build': { status: 'ok', hex: ':0400000001020304F2\n:00000001FF\n', size: 4, max: 32256 }
        }
      }),
      { page } = t;
    await page.waitForFunction(() => window.AS?.app?.uno.maker);
    await page.evaluate(() => {
      const A = window.AS.app;
      A.learn.begin();
      A.replace({
        ...A.learn.lesson.steps[0].sol(),
        code: 'int n = 0;\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(8, OUTPUT);\n}\nvoid loop() {\n  Serial.println(n++);\n  digitalWrite(8, n % 2);\n  delay(200);\n}\n'
      });
    });
    await page.getByRole('button', { name: 'Send to my Uno' }).click();
    const panel = page.locator('.uno');
    await panel.getByRole('button', { name: 'Choose my Uno' }).click();
    ok(
      await panel
        .getByRole('button', { name: 'Send to my Uno' })
        .isDisabled()
        .catch(() => true),
      'send is too early'
    );
    await panel.getByRole('checkbox').check();
    await panel.getByRole('button', { name: 'Send to my Uno' }).click();
    await page.getByRole('button', { name: /^Send/ }).last().click();
    await panel.getByText('Your sketch runs on your Uno.').waitFor({ timeout: 15000 });
    ok(
      (await page.evaluate(() => [...window.UNO.flash.slice(0, 4)].join())) === '1,2,3,4',
      'the program is not on the board'
    );
    await panel.getByRole('button', { name: 'Compare with the simulator' }).click();
    await page.locator('.run').click();
    await page.getByText(/^The first \d+ lines are the same\.$/).waitFor();
    return t;
  },
  async 'the panel for a real Uno has the tag Beta'() {
    const kinds = { 'Send to my Uno': [true, true], 'Use my Uno': [true, false], 'Use a real Uno': [false, false] };
    let t;
    for (const width of [1280, 390]) {
      if (t) {
        ok(!t.errors.length, t.errors.join());
        await t.page.context().close();
      }
      t = await open('/project/new', { viewport: { width, height: 844 } });
      const { page } = t,
        panel = page.locator('.uno');
      await page.evaluate(() => window.AS.app.uno.ready);
      for (const [title, how] of Object.entries(kinds)) {
        await page.evaluate(([web, maker]) => {
          const { uno } = window.AS.app;
          Object.assign(uno, { web, maker });
          uno.open();
          uno.show();
        }, how);
        await panel.getByRole('heading', { name: title, exact: true }).waitFor();
        await panel.getByText('This function has no test with a real board yet.').waitFor();
        const [tag, close] = await Promise.all(
          [panel.getByText('Beta', { exact: true }), panel.getByRole('button', { name: 'Close' })].map(q =>
            q.boundingBox()
          )
        );
        ok(tag && tag.x + tag.width <= close.x && close.x + close.width <= width, `${title}: no place at ${width} px`);
        ok(
          (await page.evaluate(() => window.AS.app.bReal.getAttribute('aria-label'))) === title,
          'the button has a different name'
        );
      }
    }
    return t;
  },
  async 'keypad with a mouse and the keyboard'() {
    const t = await open('/example/keypad', { viewport: { width: 1280, height: 860 } }),
      { page } = t;
    await page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await serial(page, 'Type the code');
    const all = '123A456B789C*0#D';
    for (const k of all) {
      await page.mouse.click(...(await keyOf(t, k)));
      await page.waitForTimeout(150);
    }
    for (const k of all.replace('*', '').replace('#', '')) await serial(page, `\n${k}\r`);
    await page.locator('.k-keypad').focus();
    for (const k of '*2580#') {
      await page.keyboard.press(k, { delay: 60 });
      await page.waitForTimeout(100);
    }
    await serial(page, 'Open');
    return t;
  },
  async 'keypad with a finger'() {
    const t = await open('/example/keypad', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
      { page } = t;
    await page.getByRole('button', { name: 'Circuit', exact: true }).tap();
    await page.evaluate(() => window.AS.app.run());
    await serial(page, 'Type the code');
    const press = await finger(page);
    for (const k of '2580#') await press(...(await keyOf(t, k)));
    await serial(page, 'Open');
    return t;
  },
  async 'OLED display with a mouse'() {
    const t = await open('/example/oled', { viewport: { width: 1280, height: 860 } });
    await t.page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await oledShows(t.page, '2.5');
    // The knob goes to the right end.
    const [x, y] = await t.page.evaluate(() => {
      const p = window.AS.app.project.parts.find(q => q.kind === 'pot');
      return [p.x + 2, p.y - 2.9];
    });
    await t.page.mouse.move(...(await t.at(x, y)));
    await t.page.mouse.down();
    await t.page.mouse.move(...(await t.at(x + 12, y)), { steps: 12 });
    await t.page.mouse.up();
    await t.page.waitForFunction(() => window.AS.app.project.parts.find(q => q.kind === 'pot').props.pos !== 0.5);
    await t.page.waitForFunction(() => {
      const P = window.AS.app.sim.part('OLED1');
      return !P.def.text(P.st, 0, 2).startsWith('2.5');
    });
    return t;
  },
  async 'OLED display with a finger'() {
    const t = await open('/example/oled', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await t.page.getByRole('button', { name: 'Circuit', exact: true }).tap();
    await t.page.evaluate(() => window.AS.app.run());
    await oledShows(t.page, '2.5');
    await t.page.touchscreen.tap(...(await t.at(46, 29)));
    await t.page
      .getByText(/Pixels on: \d+/)
      .first()
      .waitFor();
    return t;
  },
  async 'remote control with a mouse and the keyboard'() {
    const t = await open('/example/ir-remote', { viewport: { width: 1280, height: 860 } }),
      { page } = t,
      angle = () => page.evaluate(() => window.AS.app.sim.part('SERVO1').st.angle);
    await page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await page.waitForFunction(() => window.AS.app.sim.us > 100000);
    await remote(t, async (x, y) => {
      await page.mouse.click(x, y);
      await page.waitForTimeout(150);
    });
    await page.locator('.k-remote').focus();
    const from = await angle();
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowLeft');
    ok((await angle()) > from + 20, 'the arm does not follow a key that stays down');
    return t;
  },
  async 'remote control with a finger'() {
    const t = await open('/example/ir-remote', {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true
      }),
      { page } = t;
    await page.getByRole('button', { name: 'Circuit', exact: true }).tap();
    await page.evaluate(() => window.AS.app.run());
    await page.waitForFunction(() => window.AS.app.sim.us > 100000);
    await remote(t, await finger(page));
    return t;
  },
  async 'home page'() {
    const t = await open('/', { viewport: { width: 390, height: 844 } });
    ok((await t.page.locator('#lessons li').count()) === 26, 'the home page does not show 26 lessons');
    ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is too wide');
    const head = await t.page.evaluate(() => ({
      url: document.querySelector('link[rel=canonical]')?.href,
      image: document.querySelector('meta[property="og:image"]')?.content,
      card: document.querySelector('meta[name="twitter:card"]')?.content,
      data: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].length
    }));
    ok(
      head.url && head.image && head.card === 'summary_large_image' && head.data === 3,
      'the search data is not complete'
    );
    if (!online)
      ok(
        !(await t.page.locator('script[src*="insights"], script[src*="vercel-scripts"]').count()),
        'a local copy counts visits'
      );
    for (const [path, text] of [
      ['/robots.txt', 'Sitemap: https://'],
      ['/sitemap.xml', '/challenge/maze']
    ])
      ok((await (await t.page.request.get(URL0 + path)).text()).includes(text), `${path} is not correct`);
    // The text depends on the saved progress.
    await t.page
      .locator('#race')
      .getByRole('link', { name: /^(Start lesson 1|Continue: )/ })
      .click();
    await t.page.waitForURL('**/lesson/*');
    return t;
  },
  async 'how it was built: the links, two widths, two themes and the keyboard'() {
    const t = await open('/', { viewport: { width: 1280, height: 800 } }),
      { page } = t,
      foot = page.locator('footer');
    ok(await foot.getByRole('link', { name: 'Built by Arbind Prasad' }).isVisible(), 'no author on the home page');
    ok(await foot.getByRole('link', { name: 'About this project' }).isVisible(), 'no link about the project');
    await foot.getByRole('link', { name: 'How it was built' }).click();
    await page.getByRole('heading', { level: 1, name: 'How it was built' }).waitFor();
    const colors = new Set();
    for (const colorScheme of ['light', 'dark'])
      for (const width of [1280, 390]) {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width, height: 844 });
        ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `too wide at ${width}`);
        colors.add(await page.locator('main').evaluate(e => getComputedStyle(e).color));
      }
    ok(colors.size === 2, 'the dark theme has the same text color');
    // Tab goes through each link in its order, and each link shows its focus.
    await load(page);
    const links = await page.locator('a').count();
    for (let i = 0; i < links; i++) {
      await page.keyboard.press('Tab');
      const at = await page.evaluate(() => {
        const e = document.activeElement;
        return [[...document.querySelectorAll('a')].indexOf(e), getComputedStyle(e).outlineStyle];
      });
      ok(at[0] === i && at[1] !== 'none', `Tab ${i + 1} is at link ${at[0] + 1} with outline ${at[1]}`);
    }
    return t;
  },
  async 'home page: the race and the burned LED'() {
    const t = await open('/', { viewport: { width: 1360, height: 860 } }),
      set = (name, v) =>
        t.page.getByRole('slider', { name }).evaluate((e, v) => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v);
          e.dispatchEvent(new Event('input', { bubbles: true }));
        }, v);
    await t.page.locator('#race button:enabled').first().waitFor({ timeout: 15000 });
    await set('Speed of the robot', 255);
    await set('Turn of the robot', 20);
    await t.page.getByText('The robot lost the line.').waitFor({ timeout: 20000 });
    ok(await t.page.getByText('Make turn larger').isVisible(), 'the tip is not correct');
    await t.page.locator('#faults').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await t.page.getByRole('button', { name: 'Remove the resistor' }).click();
    await t.page.getByText('LED1 is burned.').waitFor({ timeout: 15000 });
    await t.page.getByRole('button', { name: 'Put the resistor back' }).click();
    await t.page.getByText('LED1 is burned.').waitFor({ state: 'detached' });
    return t;
  },
  ...blockTests({ open, load, ok, finger, named, taskLink, handIn }),
  ...classTests({ open, load, ok, student: { named, handIn, setCode } }),
  ...diagramTests({ open, ok }),
  ...meterTests({ open, ok, finger }),
  ...togetherTests({ open, ok })
};

let bad = 0;
const jobs = Object.entries(tests).filter(([name]) => name.includes(process.argv[2] || ''));
async function run([name, fn]) {
  try {
    const { page, errors } = await fn();
    ok(!errors.length, 'errors in the page: ' + errors.join(' | ').slice(0, 400));
    console.log('ok   ' + name);
    await page.context().close();
  } catch (e) {
    bad++;
    console.log(`FAIL ${name}: ${String(e.message || e).split('\n')[0]}`);
  }
}
// Four tests at the same time. With more, a page needs too long to load.
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    while (jobs.length) await run(jobs.shift());
  })
);
await browser.close();
process.exit(bad ? 1 : 0);
