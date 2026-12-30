// The browser tests of the teacher side of class mode. scripts/smoke.mjs runs them.
import fs from 'node:fs';
import AS from '../lib/engine/index.js';

const lesson = AS.lessons[1],
  ownCircuit = AS.cleanProject({ ...AS.examples[0].make(), name: 'My lights' }),
  tasks = {
    lesson: AS.classTask.clean({ title: 'Two LEDs', group: '7B', start: { type: 'lesson', id: lesson.id } }),
    free: AS.classTask.clean({ title: 'Free work', group: '7B', start: { type: 'free' }, project: ownCircuit })
  },
  solution = () => (lesson.solution ?? lesson.steps.findLast(s => s.sol).sol)();

const copyOf = student => 'copy-' + Buffer.from(student.toLowerCase()).toString('hex').slice(0, 30);

/** The file of a student. The time makes one file newer than a different one. */
function handIn(student, { task = tasks.lesson, project = solution(), minute = 0, code, copy = copyOf(student) } = {}) {
  const work = { ...project, ...(code && { code }) },
    file = JSON.parse(AS.handIn.write({ task, student, copy, project: work, cur: task.start }));
  file.handIn.at = new Date(Date.UTC(2027, 0, 11, 9, minute)).toISOString();
  return {
    name: AS.handIn.name(task, student),
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file))
  };
}
const plain = (name, text) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
const drop = (page, files) =>
  page.evaluate(
    list => {
      const dataTransfer = new DataTransfer();
      for (const { name, text } of list) dataTransfer.items.add(new File([text], name));
      for (const type of ['dragover', 'drop'])
        window.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
    },
    files.map(f => ({ name: f.name, text: f.buffer.toString() }))
  );

/** The table is there after the browser reads its saved works. */
const tableReady = page => page.locator('button:enabled', { hasText: 'Select files' }).waitFor();

export const classTests = ({ open, load, ok, student: { named, handIn: handInWork, setCode } }) => {
  const fits = async page =>
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is too wide');
  const review = async options => {
    const t = await open('/class/review', options);
    await tableReady(t.page);
    return {
      ...t,
      files: t.page.getByLabel('Files of your students'),
      row: name =>
        t.page.getByRole('row').filter({ has: t.page.getByRole('button', { name: `Open the work: ${name}` }) }),
      checked: () => t.page.getByText(/^All \d+ files are checked$/).waitFor({ timeout: 60000 })
    };
  };
  const result = row => row.locator('[data-label="Result"]').innerText();
  const makeLink = async page => {
    await page.getByRole('button', { name: 'Make the link' }).click();
    const link = await page.getByLabel('Link for your class').inputValue();
    return AS.classTask.unpack(link.split('/class/task#t=')[1]);
  };

  return {
    async 'class: a link for each kind of start'() {
      const t = await open('/', { viewport: { width: 1280, height: 860 } }),
        { page } = t;
      await page.evaluate(project => {
        localStorage.setItem('as.mine', JSON.stringify([{ id: 'free-1', name: project.name, t: 1 }]));
        localStorage.setItem('as.p.free-1', JSON.stringify(project));
      }, ownCircuit);
      await page.getByRole('link', { name: 'Make a class task' }).click();
      await page.getByRole('heading', { name: 'Give your class an Arduino task' }).waitFor();
      await page.getByLabel('Instructions').fill('Use two pins.');
      await page.getByLabel('Class', { exact: false }).last().fill('7B');
      const ids = [];
      for (const [name, type] of [
        ['Lesson', 'lesson'],
        ['Project', 'build'],
        ['Robot challenge', 'challenge'],
        ['Example', 'example'],
        ['My own circuit', 'free']
      ]) {
        await page.getByRole('radio', { name, exact: true }).check();
        const task = await makeLink(page);
        ok(task?.start.type === type, `the link of "${name}" is not correct`);
        ok(task.text === 'Use two pins.' && task.group === '7B', 'the instructions are not in the link');
        ok(type !== 'free' || task.project.parts.length === ownCircuit.parts.length, 'the circuit is not in the link');
        ids.push(task.id);
      }
      await page.evaluate(project => {
        localStorage.setItem('as.p.free-1', JSON.stringify({ ...project, code: '// A new start' }));
      }, ownCircuit);
      await page.getByLabel('Instructions').fill('Use three pins.');
      const changed = await makeLink(page);
      ok(changed.project.code === '// A new start', 'the link has the old circuit');
      ids.push(changed.id);
      await page.getByRole('radio', { name: 'Lesson' }).check();
      await page.getByRole('combobox').selectOption({ index: 4 });
      ids.push((await makeLink(page)).id);
      ok(new Set(ids).size === 7, 'a different start has the id of an old task');
      await page.getByLabel('Title').fill('A different title');
      ok(!(await page.getByLabel('Link for your class').count()), 'the old link stays after a change');
      ok((await makeLink(page)).title === 'A different title', 'the title is not in the link');
      await page.getByRole('link', { name: 'Open the link as a student' }).waitFor();
      return t;
    },
    async 'class: a circuit that is too large for a link'() {
      const t = await open('/class', { viewport: { width: 390, height: 844 } }),
        { page } = t;
      await page.evaluate(project => {
        let code = '';
        while (code.length < 150000) code += `// ${crypto.randomUUID()}\n`;
        localStorage.setItem('as.mine', JSON.stringify([{ id: 'free-1', name: 'Large', t: 1 }]));
        localStorage.setItem('as.p.free-1', JSON.stringify({ ...project, code }));
      }, ownCircuit);
      await page.getByRole('radio', { name: 'My own circuit' }).check();
      await page.getByRole('button', { name: 'Make the link' }).click();
      await page.getByText('This circuit is too large for a link.').waitFor();
      await fits(page);
      return t;
    },
    async 'class: 30 files, wrong files and a sketch that does not end'() {
      const t = await review({ viewport: { width: 1280, height: 860 } }),
        { page, files, row, checked } = t,
        names = Array.from({ length: 26 }, (_, i) => `Student ${i + 1}`);
      await files.setInputFiles([
        ...names.map(name => handIn(name)),
        handIn('Zoë', { project: lesson.start() }),
        handIn('Ravi', { code: 'void setup() { while (true) {} }\nvoid loop() {}' }),
        handIn('Mia', { minute: 1, project: lesson.start() }),
        handIn('mia', { minute: 5 }),
        plain('photo.json', 'not a file of the app'),
        plain('own.json', AS.file.write({ project: ownCircuit, cur: { type: 'free' } })),
        plain('class.zip', 'PK')
      ]);
      await page.getByText('3 files did not open').waitFor();
      await page.getByLabel('Mark: Student 1, Two LEDs').fill('8', { timeout: 2000 });
      const slow = await page.evaluate(async () => {
        let last = performance.now(),
          most = 0;
        for (let i = 0; i < 60; i++) {
          await new Promise(requestAnimationFrame);
          most = Math.max(most, performance.now() - last);
          last = performance.now();
        }
        return most;
      });
      ok(slow < 500, `the page stopped for ${Math.round(slow)} ms`);
      await checked();
      ok((await page.locator('tbody tr').count()) === 29, 'the table does not have 29 rows');
      ok((await result(row('Student 7,'))) === 'Checks passed', 'a correct work is not complete');
      for (const name of ['Zoë', 'Ravi'])
        ok((await result(row(name))) !== 'Checks passed', `the work of ${name} is complete`);
      ok((await result(row('mia'))) === 'Checks passed', 'the newest work is not in the row');
      await row('mia').getByText('1 older file').click();
      await row('mia').getByText('Not complete').waitFor();

      await drop(page, [handIn('Late', { task: tasks.free }), handIn('Student 1')]);
      await page.getByText('This file is already in the table.').waitFor();
      await checked();
      await row('Late').getByText('Look at it').waitFor();
      await page.getByLabel('Task', { exact: true }).selectOption({ label: 'Free work (7B)' });
      ok((await page.locator('tbody tr').count()) === 1, 'the list of tasks does not work');
      await page.getByText('The checks can miss an error.').waitFor();
      return t;
    },
    async 'class: marks stay, a copy opens, CSV and delete'() {
      const t = await review({ viewport: { width: 1280, height: 860 }, acceptDownloads: true }),
        { page, files, row, checked } = t;
      await files.setInputFiles([handIn('Zoë'), handIn('=1+1', { minute: 2 }), handIn('李雷')]);
      await checked();
      await page.getByLabel('Mark: Zoë, Two LEDs').fill('9');
      await page.getByLabel('Note: Zoë, Two LEDs').fill('Good work');
      await load(page);
      await row('Zoë').waitFor();
      ok((await page.getByLabel('Mark: Zoë, Two LEDs').inputValue()) === '9', 'the mark did not stay');
      ok((await page.getByLabel('Note: Zoë, Two LEDs').inputValue()) === 'Good work', 'the note did not stay');

      const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('button', { name: 'Save as CSV' }).click()
        ]),
        bytes = fs.readFileSync(await download.path()),
        csv = bytes.toString('utf8');
      ok(bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), 'a spreadsheet does not see UTF-8');
      ok(
        ['Zoë', '李雷', 'Good work', 'Checks passed'].every(text => csv.includes(text)),
        'the CSV is not complete'
      );
      ok(!/(^|,|\n)"?=1/.test(csv), 'a name is a formula');

      await page.getByRole('button', { name: 'Open the work: Zoë' }).click();
      await page.waitForURL('**/project/free-class_*');
      await page.waitForFunction(() => window.AS?.app?.project.name === 'Class work: Two LEDs');
      ok(
        await page.evaluate(() => window.AS.app.cur.type === 'free' && !window.AS.store.get('progress')?.L02),
        'the work changed the lesson of the teacher'
      );
      ok((await page.evaluate(() => window.AS.app.mine().length)) === 1, 'one work gives more than one project');
      const sent = await page.evaluate(() => {
        localStorage.setItem('as.p.free-own', localStorage.getItem('as.p.' + window.AS.app.cur.id));
        window.AS.sync.push('p.free-own');
        window.AS.app.codeChanged();
        window.AS.app.flush();
        return window.sent;
      });
      ok(sent['p.free-own'] && sent.mine, 'the test server got nothing');
      ok(!Object.keys(sent).some(key => key.includes('class_')), 'the work of the student goes to the server');
      ok(!JSON.stringify(sent).includes('Zoë'), 'the name of the student goes to the server');
      await page.goBack();
      await row('Zoë').waitFor();
      await page.waitForFunction(() => document.activeElement?.textContent === 'Zoë');

      await page.getByRole('button', { name: 'Delete the work: Zoë' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      ok(await row('Zoë').isVisible(), 'Cancel deletes the work');
      await page.getByRole('button', { name: 'Delete all' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Delete all' }).click();
      await load(page);
      await tableReady(page);
      ok(!(await page.locator('tbody tr').count()), 'the works stay after Delete all');
      return t;
    },
    async 'class: two tabs keep all marks and notes'() {
      const t = await review({ viewport: { width: 1280, height: 860 } }),
        { page, files, checked } = t,
        other = await page.context().newPage(),
        cell = (tab, name, kind) => tab.getByLabel(`${kind}: ${name}, Two LEDs`),
        holds = (tab, name, kind, text) =>
          tab.waitForFunction(
            ([label, text]) => document.querySelector(`[aria-label="${label}"]`)?.value === text,
            [`${kind}: ${name}, Two LEDs`, text]
          );
      other.setDefaultTimeout(8000);
      await files.setInputFiles([handIn('Asha'), handIn('Ravi')]);
      await checked();
      await load(other, '/class/review');
      await cell(other, 'Asha', 'Mark').waitFor();
      await cell(page, 'Asha', 'Mark').fill('9');
      await cell(other, 'Asha', 'Note').fill('Good');
      await holds(other, 'Asha', 'Mark', '9');
      await holds(page, 'Asha', 'Note', 'Good');
      await cell(page, 'Ravi', 'Mark').fill('5');
      await other.getByRole('button', { name: 'Check all again' }).click();
      await other.getByText('All 2 files are checked').waitFor();
      await load(page);
      await holds(page, 'Asha', 'Mark', '9');
      await holds(page, 'Asha', 'Note', 'Good');
      await holds(page, 'Ravi', 'Mark', '5');
      await page.getByRole('button', { name: 'Delete all' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Delete all' }).click();
      await cell(other, 'Asha', 'Mark').waitFor({ state: 'detached' });
      return t;
    },
    async 'class: a deleted work does not come back from a tab with old data'() {
      const t = await review({ viewport: { width: 1280, height: 860 } }),
        { page, files, checked } = t,
        other = await page.context().newPage();
      await other.addInitScript(() => {
        window.BroadcastChannel = class extends EventTarget {
          postMessage() {}
        };
      });
      await files.setInputFiles([handIn('Asha'), handIn('Ravi')]);
      await checked();
      await load(other, '/class/review');
      await other.getByLabel('Mark: Asha, Two LEDs').waitFor();
      await page.getByLabel('Mark: Asha, Two LEDs').fill('9');
      await page.getByRole('button', { name: 'Delete the work: Ravi' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
      await other.getByLabel('Note: Asha, Two LEDs').fill('Good');
      await other.getByLabel('Note: Ravi, Two LEDs').fill('Lost');
      await other.waitForTimeout(200);
      await load(page);
      await page.getByLabel('Mark: Asha, Two LEDs').waitFor();
      ok((await page.getByLabel('Mark: Asha, Two LEDs').inputValue()) === '9', 'the old tab removed the mark');
      ok((await page.getByLabel('Note: Asha, Two LEDs').inputValue()) === 'Good', 'the note did not stay');
      ok((await page.locator('tbody tr').count()) === 1, 'the deleted work is back');
      return t;
    },
    async 'class: a tab checks the files of a tab that closes'() {
      const t = await review({ viewport: { width: 1280, height: 860 } }),
        { page, files } = t,
        other = await page.context().newPage(),
        endless = n => `void setup() { while (true) {} } // ${n}\nvoid loop() {}`;
      other.setDefaultTimeout(30000);
      await load(other, '/class/review');
      await tableReady(other);
      await files.setInputFiles(['Asha', 'Ben', 'Ravi', 'Zoë'].map((name, n) => handIn(name, { code: endless(n) })));
      await other.getByText(/^Checked \d of 4 files$/).waitFor();
      ok(await page.getByText(/^Checked \d of 4 files$/).isVisible(), 'the first tab was too fast for this test');
      await page.close();
      await other.getByText('All 4 files are checked').waitFor();
      return { ...t, page: other };
    },
    async 'class: from the link of the teacher to the table, with two students of one name'() {
      const size = { viewport: { width: 1280, height: 860 }, acceptDownloads: true },
        t = await review(size),
        { page, files, checked } = t;
      await page.getByRole('link', { name: 'Make a task' }).click();
      await page.getByRole('combobox').selectOption({ index: 1 });
      await page.getByLabel('Title').fill('Our first circuit');
      await page.getByRole('button', { name: 'Make the link' }).click();
      await page.waitForFunction(() => document.activeElement?.textContent === 'Copy the link');
      const link = new URL(await page.getByLabel('Link for your class').inputValue()),
        saved = [];
      for (const [n, code] of ['// one\n', '// two\n'].entries()) {
        const s = await open(link.pathname + link.hash, size);
        await named(s.page, 'Sam');
        await setCode(s.page, code);
        saved.push(await handInWork(s.page));
        if (n === 0) {
          await setCode(s.page, '// one, better\n');
          saved.push(await handInWork(s.page));
        }
        ok(!s.errors.length, s.errors.join());
        await s.page.context().close();
      }
      await page.getByRole('link', { name: 'Check the work', exact: true }).click();
      await files.setInputFiles(saved.map(({ file, text }) => plain(file, text)));
      await checked();
      const rows = page.locator('tbody tr');
      ok((await rows.count()) === 2, 'two students with one name do not have two rows');
      ok((await page.getByText('2 rows have this name.').count()) === 2, 'the page does not tell about the name');
      ok((await page.getByText('1 older file').count()) === 1, 'two versions of one student are not together');
      await rows
        .filter({ hasText: '1 older file' })
        .getByRole('button', { name: /^Open the work: Sam/ })
        .click();
      await page.waitForFunction(() => window.AS?.app?.editor?.code === '// one, better\n');
      return t;
    },
    async 'class: a change while the page makes the link'() {
      const t = await open('/class', { viewport: { width: 1280, height: 860 } }),
        { page } = t;
      await page.evaluate(() => {
        const read = Blob.prototype.arrayBuffer;
        Blob.prototype.arrayBuffer = async function () {
          await new Promise(done => setTimeout(done, 700));
          return read.call(this);
        };
      });
      await page.getByRole('button', { name: 'Make the link' }).click();
      await page.getByRole('button', { name: 'One moment…' }).waitFor();
      await page.getByLabel('Title').fill('A new title');
      await page.waitForTimeout(1200);
      ok(!(await page.getByLabel('Link for your class').count()), 'the page shows the link of the old title');
      ok((await makeLink(page)).title === 'A new title', 'the link is not correct');
      await page.getByRole('combobox').selectOption({ index: 2 });
      ok((await page.getByLabel('Title').inputValue()) !== 'A new title', 'a new start has the old title');
      return t;
    },
    async 'class: the table with a finger'() {
      const t = await review({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
        { page, files, checked } = t;
      await files.setInputFiles([
        handIn('Asha'),
        handIn('A-very-long-name-with-no-space-at-all'),
        plain('x.json', '{}')
      ]);
      await checked();
      await fits(page);
      const robots = await page.locator('meta[name="robots"]').getAttribute('content');
      ok(robots.includes('noindex'), 'the page is in the search index');
      await page.getByRole('button', { name: 'Delete the work: A-very-long' }).tap();
      await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).tap();
      await page.getByText('1 file is checked').waitFor();
      await page.getByRole('button', { name: 'Open the work: Asha' }).tap();
      await page.waitForFunction(() => window.AS?.app?.project.name === 'Class work: Two LEDs');
      return t;
    }
  };
};
