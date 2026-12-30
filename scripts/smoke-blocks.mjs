// The browser tests of the block view. scripts/smoke.mjs runs them.
import AS from '../lib/engine/index.js';
import { fair } from './speed.mjs';

const DESKTOP = { viewport: { width: 1500, height: 900 } },
  PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

// The time in ms of the reference work of the speed test on a normal processor.
const NORMAL_WORK = 8;

/** Gives the first difference between the drawn blocks and the blocks of the present text. */
const difference = () =>
  new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))).then(() => {
    const { app, blocks, BlockTree } = window.AS;
    if (!app.blocks.open) return '';
    const { ok, tops } = blocks.read(app.editor.code),
      tree = new BlockTree(ok ? tops : [], app.editor.code),
      drawn = [...document.querySelectorAll('.bcanvas .blk')].map(n =>
        [n.dataset.key, n.getAttribute('aria-label'), n.querySelector(':scope > .bline > .bcode')?.innerText].join()
      ),
      real = tree.all.map(({ block: b }, i) =>
        [
          b.key,
          `${tree.say(b)}, ${tree.where(tree.all[i])}`,
          b.kind === 'code' ? app.editor.code.slice(b.from, b.to) : undefined
        ].join()
      ),
      fields = [...document.querySelectorAll('.bcanvas .bslot > :is(input, select)')].filter(
        f => f !== document.activeElement && !f.closest('.bremark')
      ),
      wrong = fields.find(f => {
        const key = f.parentElement.dataset.slot;
        return tree.slots.get(key)?.block.slots.find(q => q.key === key)?.text !== f.value;
      });
    if (!ok !== !!document.querySelector('.bbroken')) return 'the message of a wrong sketch';
    const i = Math.max(real.length, drawn.length) - 1;
    for (let k = 0; k <= i; k++) if (real[k] !== drawn[k]) return `drawn "${drawn[k]}", in the code "${real[k]}"`;
    return wrong ? `a field shows ${wrong.value}` : '';
  });

export const blockTests = ({ open, load, ok, named, taskLink, handIn }) => {
  const drawn = async (page, when = '') => {
      const d = await page.evaluate(difference);
      ok(!d, `the blocks are old ${when}: ${d}`);
    },
    code = async page => {
      await drawn(page);
      return page.evaluate(() => window.AS.app.editor.code);
    },
    same = async (page, text, why) => {
      const now = await code(page);
      ok(now === text, `${why}: ${JSON.stringify(now)}`);
    },
    has = async (page, text) =>
      ok((await code(page)).includes(text), `the sketch has no "${text}": ${await code(page)}`),
    blocks = async (path, options = DESKTOP) => {
      const t = await open(path + '?view=blocks', options);
      await t.page.locator('.bcanvas .blk').first().waitFor();
      return t;
    },
    /** A sketch with n variables and n blocks. */
    variables = n =>
      `${Array.from({ length: n }, (_, i) => `int v${i} = ${i};\n`).join('')}\nvoid setup() {\n}\n\nvoid loop() {\n${'  delay(v1);\n'.repeat(n)}}\n`,
    card = (page, name) => page.locator('.bpal').getByRole('button', { name, exact: true }).first(),
    place = (page, name) => page.locator('.bcanvas').getByRole('button', { name, exact: true }),
    block = (page, name) => page.locator('.bcanvas').getByRole('group', { name }).first(),
    choose = async (field, value) => {
      await field.focus();
      await field.selectOption(value);
    },
    /** Types a value as a person does: a click or a tap, then the keys. No Enter. */
    type = async (field, value) => {
      const page = field.page();
      await ((await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) ? field.tap() : field.click());
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type(value);
    },
    enter = async (field, value) => {
      await type(field, value);
      await field.page().keyboard.press('Enter');
    },
    middle = async e => {
      const b = await e.boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    },
    /** Moves a finger on the screen. It rests before it lifts, as when a person puts a block down. After a flick, Chrome on Linux gives no click for a tap in the next 250 ms, also on a page without this app. */
    swipe = async (page, [x, y], [tx, ty], { step = 0, rest = 150, held } = {}) => {
      const cdp = await page.context().newCDPSession(page),
        send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [{ x, y }]);
      for (let i = 1; i <= 8; i++) {
        await send('touchMove', [{ x: x + ((tx - x) * i) / 8, y: y + ((ty - y) * i) / 8 }]);
        if (step) await page.waitForTimeout(step);
      }
      await page.waitForTimeout(rest);
      await held?.();
      await send('touchEnd', []);
    },
    /** The three ways to work: each one can add a block and change a field. */
    mouse = page => ({
      async add(name, where) {
        await page.getByLabel('Search blocks').fill(name.split(' ').slice(0, 2).join(' '));
        await card(page, name).click();
        // The left end is the field itself, also if a block is in it.
        await place(page, where).click({ position: { x: 8, y: 10 } });
        await drawn(page, `after "${name}"`);
      },
      async set(name, value) {
        const f = page.locator('.bcanvas').getByLabel(name, { exact: true });
        if ((await f.evaluate(e => e.tagName)) === 'SELECT') await choose(f, value);
        else {
          await type(f, value);
          await page.locator('.bwhat').click();
        }
        await drawn(page, `after ${name} = ${value}`);
      }
    }),
    touch = page => ({
      async add(name, where, group) {
        await page.locator('.bchips').getByRole('button', { name: group, exact: true }).tap();
        await card(page, name).tap();
        await place(page, where).tap();
        await drawn(page, `after "${name}"`);
      },
      set: mouse(page).set
    }),
    keyboard = page => {
      const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') || ''),
        until = async (key, name) => {
          for (let i = 0; i < 60 && (await focused()) !== name; i++) await page.keyboard.press(key);
          ok((await focused()) === name, `the keyboard does not find "${name}", but "${await focused()}"`);
        };
      return {
        until,
        focused,
        async add(name, where) {
          await card(page, name).focus();
          await page.keyboard.press('Enter');
          await until('ArrowUp', where);
          await page.keyboard.press('Enter');
          await drawn(page, `after "${name}"`);
        },
        async set(name, value) {
          await page.keyboard.press('Enter');
          await until('Tab', name);
          const list = await page.evaluate(() => document.activeElement.tagName === 'SELECT');
          if (list) await page.keyboard.type(value);
          else {
            await page.keyboard.press('ControlOrMeta+a');
            await page.keyboard.type(value);
            await page.keyboard.press('Enter');
          }
          await drawn(page, `after ${name} = ${value}`);
        }
      };
    };
  const NOTE = 'note: This code runs again and again.',
    BLINK =
      'void setup() {\n  // This code runs one time.\n  pinMode(13, OUTPUT);\n\n}\n\nvoid loop() {\n  // This code runs again and again.\n  digitalWrite(13, HIGH);\n  delay(250);\n  digitalWrite(13, LOW);\n  delay(1000);\n\n}\n',
    /** Builds a sketch that blinks, from the empty project. */
    blink = async (page, ui) => {
      await ui.add('set pin 13 as OUTPUT', 'in setup, after note: This code runs one time.', 'Pins');
      await ui.add('set pin 13 to HIGH', `in loop, after ${NOTE}`, 'Pins');
      await ui.add('wait 1000 milliseconds', 'in loop, after set pin 13 to HIGH', 'Time');
      await ui.set('time in wait 1000 milliseconds', '250');
      await ui.add('set pin 13 to HIGH', 'in loop, after wait 250 milliseconds', 'Pins');
      await choose(page.locator('.bcanvas').getByLabel('value in set pin 13 to HIGH', { exact: true }).last(), 'LOW');
      await ui.add('wait 1000 milliseconds', 'in loop, after set pin 13 to LOW', 'Time');
      await same(page, BLINK, 'the sketch is different');
    },
    /** Runs the sketch until pin 13 was high and low. */
    seesBlink = async (page, start) => {
      await start();
      for (const level of [true, false, true])
        await page.waitForFunction(on => window.AS.app.sim.circuit.pins[13].net.v > 2.5 === on, level);
    },
    /** Puts the parts and the wires of the answer of this step on the bench. The sketch stays. */
    circuit = page =>
      page.evaluate(() => {
        const A = window.AS.app,
          before = A.snapshot(),
          s = A.coach.planOf(A.learn.lesson, A.learn.step);
        A.project.parts = s.parts;
        A.project.wires = s.wires;
        A.commit(before);
      }),
    /** Runs the sketch, and does the actions of the step until it passes. */
    pass = async (page, id) => {
      await page.waitForFunction(() => window.AS.app.codeOk);
      await page.waitForTimeout(500);
      await page.evaluate(() => {
        const A = window.AS.app;
        A.run();
        A.sim.speed = 5;
        const acts = [...(A.learn.step?.do || [])],
          go = () => {
            while (acts.length && A.sim.ms >= acts[0][0]) {
              const [, act, part, prop, value] = acts.shift();
              if (act === 'set') A.setProp(part, prop, value);
              else A.press(part, act === 'press');
            }
            if (acts.length) setTimeout(go, 10);
          };
        go();
      });
      await page
        .waitForFunction(q => window.AS.app.learn.run.done.has(q), id, { timeout: 25000 })
        .catch(async () => ok(false, `step ${id} does not pass: ${await code(page)}`));
      await page.evaluate(() => {
        window.AS.app.sim.stop();
        window.AS.app.learn.next();
      });
      await drawn(page, `after step ${id}`);
    };

  /** After a typed value, the next click must have its effect one time, and the value must be in its own field. */
  const afterTyping = async (page, press, wide) => {
    const sketch = (note, wait, more = '') =>
        `void setup() {\n}\n\nvoid loop() {\n  tone(8, ${note}, 500);\n  delay(${wait});\n${more}  digitalWrite(13, HIGH);\n}\n`,
      field = name => page.locator('.bcanvas').getByLabel(name),
      wait = field(/^time in wait/),
      note = field(/^note in play/),
      level = field(/^value in set pin/),
      tool = name => page.locator('.btools').getByRole('button', { name }),
      focus = async (e, why) =>
        ok(await e.evaluate(n => n === document.activeElement), `${why}: the focus is not there`),
      wrong = [];
    const one = async (name, text, work) => {
      await page.keyboard.press('Escape');
      await page.evaluate(q => window.AS.app.editor.replaceAll(q), text);
      await drawn(page, name);
      await page.locator('.bcanvas').evaluate(e => (e.scrollTop = 0));
      await work().catch(e => wrong.push(`${name}: ${e.message.split('\n')[0]}`));
    };
    page.setDefaultTimeout(4000 * (+process.env.SLOW || 1));
    await one('a second field', sketch(440, 1000), async () => {
      await type(wait, '250');
      await press(note);
      await focus(note, 'the note');
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('880');
      await page.keyboard.press('Enter');
      await focus(note, 'after Enter');
      await same(page, sketch(880, 250), 'two values');
    });
    await one('a second field with its letters', sketch(440, 1000), async () => {
      await type(wait, '250');
      await (wide ? note.dblclick() : note.selectText());
      ok((await page.evaluate(() => String(getSelection()))) === '440', 'the letters are not selected');
    });
    await one('Tab', sketch(440, 1000), async () => {
      await type(note, '880');
      await page.keyboard.press('Tab');
      await focus(field(/^pin in play/), 'after Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('70');
      await page.keyboard.press('Shift+Tab');
      await focus(field(/^pin in play/), 'after Shift+Tab');
      await same(page, sketch(880, 1000).replace('500', '70'), 'the values');
    });
    await one('a different block', sketch(440, 1000), async () => {
      await type(wait, '250');
      await press(block(page, /^play note/).getByText('play note', { exact: true }));
      ok(
        (await page.locator('.blk.sel').getAttribute('aria-label')).startsWith('play note'),
        'the block is not selected'
      );
      await same(page, sketch(440, 250), 'the value');
    });
    for (const [name, done] of [
      ['Copy', sketch(440, 250, '  delay(250);\n')],
      ['Delete', sketch(440, 250).replace('  delay(250);\n', '')]
    ])
      await one(name, sketch(440, 1000), async () => {
        await type(wait, '250');
        await press(tool(name));
        await same(page, done, 'the button');
      });
    await one('Move', sketch(440, 1000), async () => {
      await type(wait, '250');
      await press(tool('Move'));
      await page.locator('.hole').first().waitFor();
      ok((await page.locator('.bwhat').innerText()).startsWith('wait 250 '), 'the block in the hand has old words');
      await press(tool('Cancel'));
    });
    await one('a list', sketch(440, 1000), async () => {
      await type(wait, '250');
      await level.focus();
      ok((await level.locator('option').count()) > 1, 'the list is empty');
      await level.selectOption('LOW');
      await focus(level, 'after a choice');
      ok((await level.locator('option').count()) > 1, 'the list is empty after a choice');
      await same(page, sketch(440, 250).replace('HIGH', 'LOW'), 'the choice');
    });
    await one('a wrong value', sketch(440, 1000), async () => {
      await type(note, '12);');
      await press(wait);
      await focus(wait, 'after a wrong value');
      await page.locator('.bwhy.field').waitFor();
      ok((await note.inputValue()) === '440', 'the wrong value stays');
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('300');
      await press(tool('Copy'));
      await same(page, sketch(440, 300, '  delay(300);\n'), 'Copy after a reason');
      ok(!(await page.locator('.bwhy').count()), 'the old reason stays');
    });
    await one('a wrong value, then Delete', sketch(440, 1000), async () => {
      await type(wait, 'nothing');
      await press(tool('Delete'));
      await same(page, sketch(440, 250).replace('  delay(250);\n', ''), 'Delete');
    });
    await one('a wrong value, then a block below', sketch(440, 1000), async () => {
      await type(wait, 'nothing');
      await press(block(page, /^set pin 13/).getByText('set pin', { exact: true }));
      ok(
        (await page.locator('.blk.sel').getAttribute('aria-label')).startsWith('set pin 13'),
        'the block is not selected'
      );
      await page.locator('.bwhy.field').waitFor();
    });
    const loop = (to, type, wait) =>
      `void setup() {\n}\n\nvoid loop() {\n  for (${type} i = 0; i < ${to}; i++) {\n    delay(${wait});\n  }\n}\n`;
    await one('a loop that changes its kind', loop(10, 'int', 5), async () => {
      const times = field(/^(times|to) in (repeat|count)/).first(),
        before = await times.getAttribute('aria-label');
      await type(times, '5 + 5');
      await press(wait);
      await focus(wait, 'after the loop');
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('7');
      await page.keyboard.press('Enter');
      await same(page, loop('5 + 5', 'int', 7), before);
    });
    await one('a value with its own blocks', sketch(440, 1000), async () => {
      await type(wait, '5 * 5');
      await press(note);
      await focus(note, 'after a calculation');
      await same(page, sketch(440, '5 * 5'), 'the calculation');
    });
    if (wide)
      for (const [name, other] of [
        ['the search', page.getByLabel('Search blocks')],
        ['the project name', page.getByLabel('Project name')]
      ])
        await one(name, sketch(440, 1000), async () => {
          await type(wait, '250');
          await press(other);
          await focus(other, name);
          await same(page, sketch(440, 250), 'the value');
        });
    await one('a new block', sketch(440, 1000), async () => {
      await type(wait, '250');
      await press(card(page, wide ? 'set pin 13 as OUTPUT' : 'set pin 13 to HIGH'));
      await page.locator('.hole').first().waitFor();
      await same(page, sketch(440, 250), 'the value');
    });
    ok(!wrong.length, wrong.join(' | '));
  };

  return {
    async 'blocks: a blinking LED with the mouse'() {
      const t = await blocks('/project/new'),
        { page } = t;
      await blink(page, mouse(page));
      await seesBlink(page, () => page.locator('.run').click());
      ok((await page.locator('.run').innerText()).includes('Stop'), 'the button does not show Stop');
      await mouse(page).set('time in wait 250 milliseconds', '300');
      await page.getByRole('button', { name: 'Run again' }).waitFor();
      await same(page, BLINK.replace('250', '300'), 'the delay');
      return t;
    },
    async 'blocks: a blinking LED with a finger at 390 px'() {
      const t = await blocks('/project/new', PHONE),
        { page } = t;
      ok(!(await page.locator('.ed').isVisible()), 'the code takes space from the blocks');
      ok((await page.locator('.bcanvas').boundingBox()).width === 390, 'the blocks do not have the full width');
      await blink(page, touch(page));
      const icon = block(page, /^wait 1000 milliseconds/).locator('.bicon'),
        [x, y] = await middle(block(page, /^wait 250 milliseconds/));
      await swipe(page, await middle(icon), [x, y + 14]);
      ok(
        /delay\(250\);\n {2}delay\(1000\);/.test(await code(page)),
        `the drag did not move the block: ${await code(page)}`
      );
      await page.locator('.bfoot').getByRole('button', { name: 'Undo' }).tap();
      await same(page, BLINK, 'undo of the drag');
      await seesBlink(page, () => page.locator('.run').tap());
      await page.locator('#tabs').getByRole('button', { name: 'Blocks' }).tap();
      await page.locator('.views').getByRole('button', { name: 'Code' }).tap();
      ok(await page.locator('.ed').isVisible(), 'one tap does not show the code');
      return t;
    },
    async 'blocks: a blinking LED with the keyboard only'() {
      const t = await blocks('/project/new'),
        { page } = t,
        keys = keyboard(page);
      await blink(page, keys);
      await keys.until('ArrowUp', 'wait 250 milliseconds, in loop, after set pin 13 to HIGH');
      await page.keyboard.press('c');
      ok((await code(page)).match(/delay\(250\)/g).length === 2, 'C does not copy');
      await page.keyboard.press('m');
      await keys.until('ArrowUp', 'in setup, at the start');
      await page.keyboard.press('Enter');
      ok(/setup\(\) \{\n {2}delay\(250\);/.test(await code(page)), 'M does not move the block');
      ok(
        (await keys.focused()) === 'wait 250 milliseconds, in setup, at the start',
        'the focus is not on the moved block'
      );
      ok(
        (await page.locator('.blive').innerText()).includes('in setup, at the start'),
        'a screen reader does not hear the place'
      );
      await page.keyboard.press('Delete');
      await same(page, BLINK, 'Delete');
      await page.keyboard.press('ControlOrMeta+z');
      ok((await code(page)).match(/delay\(250\)/g).length === 2, 'the keyboard does not undo');
      await page.keyboard.press('ControlOrMeta+Shift+z');
      await seesBlink(page, () => page.keyboard.press('ControlOrMeta+Enter'));
      return t;
    },
    async 'blocks: an if with a sensor, a drag, a copy and a removal'() {
      const t = await blocks('/project/new'),
        { page } = t,
        ui = mouse(page),
        drag = async (from, to, dy = 0) => {
          await page.mouse.move(...from);
          await page.mouse.down();
          await page.mouse.move(from[0] + 12, from[1] + 4);
          await page.mouse.move(to[0], to[1] + dy, { steps: 10 });
          await page.mouse.up();
        };
      await ui.add('if read pin 2 == LOW', `in loop, after ${NOTE}`);
      await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
      await ui.add('measure pin A0', 'a in 0 < 10');
      await ui.set('b in measure pin A0 < 10', '500');
      await has(page, 'if (analogRead(A0) < 500) {');
      const empty = page.locator('.bempty').first();
      await page.getByLabel('Search blocks').fill('set pin');
      await drag(await middle(card(page, 'set pin 13 to HIGH')), await middle(empty));
      await has(page, 'if (analogRead(A0) < 500) {\n    digitalWrite(13, HIGH);\n  }');
      await block(page, /^set pin 13 to HIGH/)
        .locator('.bicon')
        .click();
      const lines = await page.evaluate(() => window.AS.app.editor.picked.join());
      ok(lines === '9,9', `the code marks the lines ${lines}`);
      await page.getByRole('button', { name: 'Copy', exact: true }).click();
      ok((await code(page)).match(/digitalWrite/g).length === 2, 'no copy');
      const grip = await middle(block(page, /^set pin 13 to HIGH/).locator('.bicon'));
      await drag(grip, await middle(page.locator('.bpal')));
      ok((await code(page)).match(/digitalWrite/g).length === 1, 'a drag to the list does not remove the block');
      await page.locator('.ta').evaluate(e => {
        e.focus();
        e.setSelectionRange(e.value.indexOf('analogRead'), e.value.indexOf('analogRead'));
        e.click();
      });
      ok(
        (await page.locator('.blk.sel').getAttribute('aria-label')).startsWith('measure pin A0'),
        'a click on the code selects no block'
      );
      return t;
    },
    async 'blocks: undo and redo in one order with wires, text and stop lines'() {
      const t = await blocks('/example/alarm'),
        { page } = t,
        ui = mouse(page),
        state = async () => {
          await drawn(page);
          return page.evaluate(() => {
            const A = window.AS.app;
            return JSON.stringify([A.editor.code, A.project.wires.length, [...A.editor.bps]]);
          });
        },
        undo = page.getByRole('button', { name: 'Undo', exact: true }),
        redo = page.getByRole('button', { name: 'Redo', exact: true }),
        seen = [];
      await page.evaluate(() => window.AS.app.editor.setStops([8]));
      seen.push(await state());
      await ui.add('wait 1000 milliseconds', 'in setup, at the start');
      ok((await page.evaluate(() => [...window.AS.app.editor.bps].join())) === '9', 'the stop line does not move');
      seen.push(await state());
      await page.evaluate(() => {
        const { ws, project } = window.AS.app;
        ws.select({ wire: project.wires[0].id });
        ws.remove();
      });
      seen.push(await state());
      await page.locator('.ta').press('ControlOrMeta+End');
      await page.keyboard.type('//end');
      seen.push(await state());
      await page.evaluate(() => window.AS.app.look.put(window.AS.lookup.find('millis')[0]));
      seen.push(await state());
      await page.locator('.views').getByRole('button', { name: 'Code' }).click();
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      await ui.set('time in wait 1000 milliseconds', '40');
      seen.push(await state());
      await page.evaluate(() => window.AS.app.ws.select({ wire: window.AS.app.project.wires[0].id }));
      await page.locator('.bfoot').getByRole('button', { name: 'Delete', exact: true }).focus();
      await page.keyboard.press('Backspace');
      ok((await state()) === seen.at(-1), 'a key in the block view removes a wire');
      ok(new Set(seen).size === 6, 'an edit has no effect');
      for (const s of seen.slice(0, -1).reverse()) {
        await undo.click();
        ok((await state()) === s, `undo: ${await state()} is not ${s}`);
      }
      ok(await undo.isDisabled(), 'there are too many undo steps');
      for (const s of seen.slice(1)) {
        await redo.click();
        ok((await state()) === s, `redo: ${await state()} is not ${s}`);
      }
      return t;
    },
    async 'blocks: Undo of typed text for a person who uses only the code'() {
      const start = 'void setup() {\n}\n\nvoid loop() {\n\n}\n',
        t = await open('/project/new', DESKTOP),
        { page } = t,
        state = () =>
          page.evaluate(() =>
            (({ value, selectionStart: a, selectionEnd: b }) => [value, a, b])(window.AS.app.editor.ta)
          ),
        /** Does this work at a line, then gives the text after each Undo. The last one must be the start, with its cursor. */
        steps = async (line, work) => {
          await page.evaluate(
            ([text, line]) => {
              const { app } = window.AS;
              app.undoL = [];
              app.editor.setCode(text);
              app.editor.goto(line);
            },
            [start, line]
          );
          const before = JSON.stringify(await state()),
            out = [];
          await work(page.keyboard);
          const end = (await state())[0];
          for (let i = 0; i < 40 && JSON.stringify(await state()) !== before; i++) {
            await page.keyboard.press('ControlOrMeta+z');
            out.push((await state())[0]);
          }
          ok(JSON.stringify(await state()) === before, `Undo gives ${JSON.stringify(await state())}`);
          for (const text of [...out.slice(0, -1).reverse(), end]) {
            await page.keyboard.press('ControlOrMeta+Shift+z');
            ok((await state())[0] === text, `Redo gives ${JSON.stringify((await state())[0])}`);
          }
          return out.map(q => q.split('\n')[line - 1]).join('|');
        },
        is = (now, right, why) => ok(now === right, `${why}: ${now}`);
      is(await steps(5, k => k.type('int abc = 5;')), 'int abc = |int abc |int |', 'words');
      is(
        await steps(5, async k => {
          await k.type('x1');
          await k.press('Enter');
          await k.type('y2');
        }),
        'x1|x1|',
        'two lines'
      );
      is(
        await steps(5, async k => {
          await k.type('x1');
          await k.press('ArrowLeft');
          await k.press('ArrowLeft');
          await k.type('y2');
        }),
        'x1|',
        'a different place'
      );
      is(
        await steps(5, async k => {
          await k.type('x1');
          await k.press('Backspace');
        }),
        'x1|',
        'typed and removed'
      );
      is(
        await steps(1, async k => {
          for (let i = 0; i < 5; i++) await k.press('Delete');
        }),
        'void setup() {',
        'removed letters'
      );
      await page.evaluate(text => {
        const { editor } = window.AS.app;
        editor.setCode(text);
        editor.ta.focus();
        editor.ta.setSelectionRange(0, 14);
      }, start);
      await page.keyboard.type('Q');
      await page.keyboard.press('ControlOrMeta+z');
      is(JSON.stringify(await state()), JSON.stringify([start, 0, 14]), 'Undo of a replaced selection');
      const kept = await page.evaluate(() => {
        const { app } = window.AS,
          { editor } = app;
        app.undoL = [];
        for (let i = 0; i < 300; i++) {
          editor.ta.focus();
          editor.ins('x', i % 2 ? 0 : editor.code.length, i % 2 ? 0 : editor.code.length);
        }
        return app.undoL.length;
      });
      ok(kept === 300, `only ${kept} of 300 steps stay`);
      return t;
    },
    async 'blocks: the blocks follow each change of the text'() {
      const t = await blocks('/lesson/9'),
        { page } = t,
        run = async (when, fn, arg) => {
          const before = await page.evaluate(() => window.AS.app.editor.code);
          await page.evaluate(fn, arg);
          await drawn(page, `after ${when}`);
          ok((await page.evaluate(() => window.AS.app.editor.code)) !== before, `${when} does not change the text`);
        };
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      const undo = page.getByRole('button', { name: 'Undo', exact: true }),
        redo = page.getByRole('button', { name: 'Redo', exact: true }),
        step = async (when, button) => {
          await button.click();
          await drawn(page, `after ${when}`);
        };
      await run('Show the answer', () => {
        const { app } = window.AS;
        app.showAnswer(app.learn.lesson, app.learn.lesson.steps.at(-1));
      });
      await step('Undo of the answer', undo);
      await step('Redo of the answer', redo);
      await page.getByRole('button', { name: 'Start this lesson again' }).click();
      await drawn(page, 'after a new start');
      await run('an .ino file', () =>
        window.AS.app.files.openText('void setup() {\n}\n\nvoid loop() {\n  delay(7);\n}\n', 'a.ino')
      );
      await step('Undo of the file', undo);
      await step('Redo of the file', redo);
      await run('typed text', () => window.AS.app.editor.replaceAll('void setup() {\ndelay(1);\n}\nvoid loop() {}\n'));
      await run('the indents button', () => window.AS.app.editor.tidy());
      await run('the code guide', () => window.AS.app.look.put(window.AS.lookup.find('millis')[0]));
      await run('a missing brace', () => window.AS.app.editor.replaceAll('void setup() {\n'));
      await step('Undo of the missing brace', undo);
      await run('a different project', () => window.AS.app.openExample(window.AS.examples.find(x => x.id === 'alarm')));
      await run('a .json file', () => {
        const { app, file, examples } = window.AS,
          project = { ...examples.find(x => x.id === 'scanner').make(), name: 'From a file' };
        return app.files.openText(file.write({ project, cur: { type: 'free', id: 'file-1' } }), 'a.json');
      });
      return t;
    },
    async 'blocks: a key after Undo changes the correct block'() {
      const t = await blocks('/project/new'),
        { page } = t,
        text = 'void setup() {\n}\n\nvoid loop() {\n  delay(1);\n  delay(2);\n}\n';
      await page.evaluate(q => window.AS.app.editor.replaceAll(q), text);
      await mouse(page).add('wait 1000 milliseconds', 'in loop, at the start');
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      await same(page, text, 'Undo');
      await block(page, /^wait 1 milliseconds/)
        .locator('.bicon')
        .click();
      await page.keyboard.press('Delete');
      await same(page, text.replace('  delay(1);\n', ''), 'Delete after Undo');
      // The text changes, and the key comes before the next picture.
      const stale = await page.evaluate(() => {
        const { app } = window.AS;
        app.blocks.select('top/1/body/0');
        app.editor.setCode('void setup() {\n}\n\nvoid loop() {\n  tone(8, 1);\n  delay(2);\n}\n');
        const before = app.editor.code;
        app.blocks.remove('top/1/body/0');
        const node = document.querySelector('.bcanvas .blk.sel');
        node?.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }));
        return [before === app.editor.code, document.querySelectorAll('.bcanvas .blk').length];
      });
      ok(stale[0], 'an old block changes the new text');
      return t;
    },
    async 'blocks: a change of the view adds no undo step and keeps Redo'() {
      const t = await open('/example/alarm', DESKTOP),
        { page } = t,
        view = name => page.locator('.views').getByRole('button', { name }).click(),
        undo = page.getByRole('button', { name: 'Undo', exact: true }).first(),
        redo = page.getByRole('button', { name: 'Redo', exact: true }).first(),
        state = () =>
          page.evaluate(() => {
            const { editor, project } = window.AS.app;
            return JSON.stringify([editor.code, project.wires.length]);
          }),
        type = async () => {
          await page.locator('.ta').press('ControlOrMeta+End');
          await page.keyboard.type('//a');
        },
        wire = () =>
          page.evaluate(() => {
            const { ws, project } = window.AS.app;
            ws.select({ wire: project.wires[0].id });
            ws.remove();
          }),
        again = async () => {
          await view('Code');
          await load(page, '/example/alarm');
        },
        back = async (list, why) => {
          for (const s of list) {
            await undo.click();
            ok((await state()) === s, `${why}: Undo gives a wrong state`);
          }
          ok(await undo.isDisabled(), `${why}: there are too many steps`);
        };
      let start = await state();
      await type();
      const typed = await state();
      await wire();
      await view('Blocks');
      await back([typed, start], 'text, then a wire');

      await again();
      start = await state();
      await page.evaluate(() => window.AS.app.look.put(window.AS.lookup.find('millis')[0]));
      await view('Blocks');
      await back([start], 'the code guide');

      await again();
      await type();
      await wire();
      const last = await state();
      await undo.click();
      await view('Blocks');
      ok(!(await redo.isDisabled()), 'the change of the view removes Redo');
      await redo.click();
      ok((await state()) === last, 'Redo gives a wrong state');
      return t;
    },
    async 'blocks: a random mix of edits, and Undo to the start'() {
      const t = await open('/example/alarm', DESKTOP),
        { page } = t,
        undo = page.getByRole('button', { name: 'Undo', exact: true }).first(),
        redo = page.getByRole('button', { name: 'Redo', exact: true }).first(),
        state = async when => {
          await drawn(page, when);
          return page.evaluate(() => window.AS.app.full());
        },
        first = await state();
      let seed = 7;
      const random = n => (seed = (seed * 16807) % 2147483647) % n,
        act = (kind, n) =>
          page.evaluate(
            ([kind, n]) => {
              const { app } = window.AS,
                { blocks, editor, ws, project } = app,
                simple = blocks.tree.all.filter(e => e.body && !e.block.fixed && e.block.shape === 'statement'),
                e = simple[n % simple.length];
              if (kind === 'text') {
                editor.ta.focus();
                const at = editor.code.indexOf('\n', n % editor.code.length);
                editor.ta.setSelectionRange(at, at);
                document.execCommand('insertText', false, ` // ${n}`);
              } else if (kind === 'erase') {
                editor.ta.focus();
                editor.ta.setSelectionRange(editor.code.length, editor.code.length);
                document.execCommand('insertText', false, 'x');
                document.execCommand('delete');
              } else if (kind === 'wire' && project.wires.length) {
                ws.select({ wire: project.wires[n % project.wires.length].id });
                ws.remove();
              } else if (kind === 'copy' && blocks.open && e) {
                blocks.select(e.block.key);
                blocks.copy();
              } else if (kind === 'remove' && blocks.open && e) blocks.remove(e.block.key);
            },
            [kind, n]
          ),
        kinds = ['text', 'wire', 'copy', 'remove', 'view', 'copy', 'erase', 'undo', 'redo', 'pause', 'view'];
      for (let i = 0; i < 70; i++) {
        const kind = kinds[random(kinds.length)];
        if (kind === 'view') await page.locator('.views [aria-pressed="false"]').click();
        else if (kind === 'pause') await page.waitForTimeout(1050);
        else if (kind === 'undo' || kind === 'redo') {
          const b = kind === 'undo' ? undo : redo;
          if (await b.isEnabled()) await b.click();
        } else await act(kind, random(1000));
        await drawn(page, `after ${kind}`);
      }
      while (await redo.isEnabled()) await redo.click();
      const last = await state(),
        seen = [last];
      while (await undo.isEnabled()) {
        await undo.click();
        const s = await state('after Undo');
        ok(s !== seen.at(-1), 'an Undo step does nothing');
        seen.push(s);
      }
      ok(seen.length > 10, `only ${seen.length} steps`);
      ok(seen.at(-1) === first, 'Undo does not give the start');
      for (const s of seen.reverse().slice(1)) {
        await redo.click();
        ok((await state('after Redo')) === s, 'Redo gives a different state');
      }
      ok(await redo.isDisabled(), 'there are too many Redo steps');
      return t;
    },
    async 'blocks: Escape cancels in each state'() {
      const t = await blocks('/project/new'),
        { page } = t,
        before = await code(page),
        free = async when => {
          await page.keyboard.press('Escape');
          ok(!(await page.locator('.placing, .aimed, .bghost').count()), `Escape does not cancel ${when}`);
        };
      await card(page, 'wait 1000 milliseconds').click();
      await page.locator('.hole').first().waitFor();
      await free('after a click on a new block');
      await block(page, /^note: This code runs again/)
        .locator('.bicon')
        .click();
      await page.getByRole('button', { name: 'Move', exact: true }).click();
      await page.locator('.hole').first().waitFor();
      await free('after a click on Move');
      await card(page, 'wait 1000 milliseconds').focus();
      await page.keyboard.press('Enter');
      await page.locator('.hole').first().waitFor();
      await free('after the keyboard');
      const [x, y] = await middle(card(page, 'wait 1000 milliseconds')),
        to = await middle(page.locator('.bcanvas'));
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(...to, { steps: 5 });
      await page.locator('.bghost').waitFor();
      await free('a drag');
      await page.mouse.move(to[0] + 20, to[1]);
      await page.mouse.up();
      await same(page, before, 'a cancelled action changes the sketch');
      await mouse(page).add('if read pin 2 == LOW', `in loop, after ${NOTE}`);
      await page.locator('.bempty').first().click();
      await page.locator('.aimed').waitFor();
      await free('after a click on an empty place');
      return t;
    },
    async 'blocks: a finger on a wide screen drags and scrolls'() {
      const t = await blocks('/example/alarm', {
          viewport: { width: 1180, height: 820 },
          hasTouch: true,
          isMobile: true
        }),
        { page } = t,
        top = q => page.locator(q).evaluate(e => e.scrollTop),
        before = await code(page),
        [x, y] = await middle(card(page, 'set pin 13 to HIGH')),
        first = block(page, /^set pin 2 as INPUT/);
      await swipe(page, [x, y], [x, y - 60]);
      await page.waitForTimeout(400);
      ok((await top('.blist')) > 20, 'the list does not scroll');
      await same(page, before, 'a scroll of the list changes the sketch');
      await page.locator('.blist').evaluate(e => (e.scrollTop = 0));
      const words = await first.locator('span', { hasText: 'set pin' }).last().boundingBox();
      await swipe(page, [words.x + 4, words.y + 90], [words.x + 4, words.y - 60]);
      await page.waitForTimeout(400);
      ok((await top('.bcanvas')) > 20, 'the sketch does not scroll');
      await same(page, before, 'a scroll of the sketch changes it');
      await page.locator('.bcanvas').evaluate(e => (e.scrollTop = 0));
      const [fx, fy] = await middle(first);
      await swipe(page, await middle(card(page, 'set pin 13 to HIGH')), [fx, fy + 16]);
      await has(page, 'pinMode(2, INPUT);\n  digitalWrite(13, HIGH);');
      await swipe(page, await middle(first.locator('.bicon')), [fx, fy + 56]);
      await has(page, 'digitalWrite(13, HIGH);\n  pinMode(2, INPUT);');
      return t;
    },
    async 'blocks: a slow drag scrolls only at the edge that the finger moves to'() {
      const t = await blocks('/example/alarm', PHONE),
        { page } = t,
        top = () => page.locator('.bcanvas').evaluate(e => e.scrollTop),
        view = await page.locator('.bcanvas').boundingBox(),
        icons = await page
          .locator('.bcanvas .blk:not(.fixed, .val) > .bline > .bicon')
          .evaluateAll(l => l.map(e => e.getBoundingClientRect()).map(r => [r.x + r.width / 2, r.y + r.height / 2])),
        bottom = view.y + view.height,
        low = icons.findLast(([, y]) => y < bottom - 6);
      await page.locator('.bcanvas').evaluate((e, d) => (e.scrollTop = d), Math.max(0, low[1] - bottom + 20));
      const start = await top(),
        from = [low[0], low[1] - start];
      let now;
      const held = async () => (now = await top());
      await swipe(page, from, [from[0], from[1] - 24], { step: 60, held });
      ok(now === start, `the sketch scrolls ${now - start} px when the finger moves away from the edge`);
      await page.waitForTimeout(400);
      await page.locator('.bcanvas').evaluate(e => (e.scrollTop = 0));
      await swipe(page, icons[0], [icons[0][0], bottom - 8], { rest: 400, held });
      ok(now > 30, 'the sketch does not scroll at the edge');
      return t;
    },
    async 'blocks: a loop that changes its kind keeps the focus'() {
      const t = await blocks('/project/new'),
        { page } = t,
        loop = to =>
          `void setup() {\n}\n\nvoid loop() {\n  int n = 3;\n  for (int i = 0; i < ${to}; i++) {\n    n = 4;\n  }\n}\n`,
        focused = () =>
          page.evaluate(() => [document.activeElement.value, document.activeElement.parentElement.dataset.slot]);
      await page.evaluate(q => window.AS.app.editor.replaceAll(q), loop(5));
      await drawn(page);
      const field = page.locator('.bcanvas [data-slot$="/times"] > input');
      await enter(field, 'n');
      await same(page, loop('n'), 'the loop');
      const [value, slot] = await focused();
      ok(value === 'n' && slot.endsWith('/to'), `the focus is at ${value} ${slot}`);
      await page.keyboard.press('ControlOrMeta+z');
      await same(page, loop(5), 'Undo of the loop');
      await enter(field, '40000');
      ok(await page.locator('.bwhy').isVisible(), 'no reason for a loop that is too long');
      await same(page, loop(5), 'a wrong number changes the loop');
      return t;
    },
    async 'blocks: a reader that throws does not stop the app'() {
      const t = await open('/example/alarm?view=blocks', { ...DESKTOP, init: 'scripts/faulty-reader.js' }),
        { page, errors } = t,
        panel = page.locator('.bbroken'),
        faulty = on => page.evaluate(v => (window.faulty = v), on),
        works = async when => {
          await panel.waitFor();
          ok((await panel.innerText()).includes('The blocks cannot show this sketch.'), `${when}: no message`);
          ok((await page.locator('#stage [data-id], #stage svg g').count()) > 5, `${when}: no circuit`);
          await page.evaluate(() => window.AS.app.run());
          await page.waitForFunction(() => window.AS.app.sim.state === 'running' && window.AS.app.sim.ms > 5);
          await page.evaluate(() => window.AS.app.sim.stop());
          const saved = await page.evaluate(() => {
            const { app, store, slotOf } = window.AS;
            app.saveNow();
            return store.get('p.' + slotOf(app.cur))?.code === app.editor.code;
          });
          ok(saved, `${when}: the project is not saved`);
        };
      await works('at the start');
      ok((await page.locator('.bcard').count()) > 40, 'the list of new blocks is empty');
      await faulty(false);
      await page.evaluate(() => window.AS.app.editor.replaceAll(window.AS.app.editor.code + '// a\n'));
      await page.locator('.bcanvas .blk').first().waitFor();
      await drawn(page, 'after the fault');

      await faulty(true);
      await block(page, /^set pin 2 as INPUT/)
        .locator('.bicon')
        .click();
      await page.getByRole('button', { name: 'Copy', exact: true }).click();
      await works('after an edit');
      await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
      await works('after Undo');
      await panel.getByRole('button', { name: 'Show the code' }).click();
      ok(await page.locator('.ed').isVisible(), 'the button does not show the code');
      await faulty(false);
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      await drawn(page, 'after a new start of the view');

      const before = await code(page);
      await page.evaluate(() => {
        window.AS.blocks.copy =
          window.AS.blocks.set =
          window.AS.blocks.places =
            () => {
              throw new Error('A fault of an edit.');
            };
      });
      await block(page, /^set pin 2 as INPUT/)
        .locator('.bicon')
        .click();
      await page.getByRole('button', { name: 'Copy', exact: true }).click();
      await page.getByText('This change is not possible. Your sketch stays the same.').first().waitFor();
      await page.getByRole('button', { name: 'Move', exact: true }).click();
      await mouse(page).set('note in play note 900 on pin 7', '950');
      await same(page, before, 'a fault of an edit changes the sketch');
      const told = errors.splice(0);
      for (const text of ['A fault of the reader.', 'A fault of an edit.'])
        ok(
          told.filter(q => q.includes(text)).length === 1,
          `the console has not one time "${text}": ${told.join(' | ')}`
        );
      ok(told.length === 2, `other errors: ${told.join(' | ')}`);
      return t;
    },
    async 'blocks: a hostile sketch from each source'() {
      const evil = '<img src=x onerror="window.hit=1"><svg onload="window.hit=1">',
        names = ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf'],
        text = `// ${evil}\n#define A ${'/*\n*/'.repeat(8000)}\nchar s[] = "</script>${evil.replaceAll('"', "'")}";\n\nvoid setup() {\n  Serial.println("${evil.replaceAll('"', "'")}");\n}\n\nvoid loop() {\n${names.map(n => `  ${n}();\n`).join('')}  delay(5);\n}\n`,
        project = { ...AS.examples.find(x => x.id === 'alarm').make(), name: evil, code: text },
        t = await blocks('/project/new'),
        { page, errors } = t,
        look = async why => {
          await page
            .waitForFunction(q => window.AS?.app?.editor.code === q, text, { timeout: 15000 })
            .catch(() => {
              throw new Error(`${why}: the sketch does not open`);
            });
          if (!(await page.locator('.blocks').isVisible()))
            await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
          await page.locator('.bcanvas .blk, .bbroken').first().waitFor();
          const r = await page.evaluate(() => ({
            hit: window.hit,
            made: document.querySelectorAll('img[src="x"], svg[onload]').length,
            parts: window.AS.app.project.parts.length,
            views: window.AS.app.ws.views.size
          }));
          ok(!r.hit && !r.made, `${why}: the text of the sketch makes an element`);
          ok(r.parts && r.views === r.parts, `${why}: the circuit is empty`);
          errors.splice(0).forEach(q => ok(/RangeError|TypeError/.test(q), `${why}: ${q}`));
        },
        go = async path => {
          await page.goto('about:blank');
          await load(page, path);
        },
        json = AS.file.write({ project, cur: { type: 'free', id: 'file-1' } }),
        task = AS.classTask.clean({ title: 'Free work', group: '7B', start: { type: 'free' }, project }),
        work = AS.handIn.write({ task, student: 'Sam', copy: 'copy-sam-1', project, cur: task.start }),
        link = await AS.share.pack(project);
      await go(`/project/new#p=${link}`);
      await look('a share link');
      await go(`/project/new?view=blocks#p=${link}`);
      await look('a share link with ?view=blocks');
      await go('/class/task?view=blocks#t=' + (await AS.classTask.pack(task)));
      await named(page, 'Sam');
      await look('a class task');
      await go('/example/alarm?view=blocks');
      await page.evaluate(q => window.AS.app.files.openText(q, 'a.ino'), text);
      await look('an .ino file');
      await go('/project/new?view=blocks');
      await page.evaluate(q => window.AS.app.files.openText(q, 'a.json'), json);
      await look('a .json file');
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      await go('/class/review');
      const files = page.getByLabel('Files of your students');
      await page.locator('button:enabled', { hasText: 'Select files' }).waitFor();
      await files.setInputFiles({ name: 'sam.json', mimeType: 'application/json', buffer: Buffer.from(work) });
      await page.getByRole('button', { name: /^Open the work: Sam/ }).click();
      await look('a hand-in');
      return t;
    },
    async 'blocks: no large sketch blocks the page'() {
      const call = (names, calls) =>
          `void f(${names.map(n => 'int ' + n).join(', ')}) {\n}\n\nvoid setup() {\n}\n\nvoid loop() {\n${`  f(${names.map(() => 1).join(', ')});\n`.repeat(calls)}}\n`,
        names = n => Array.from({ length: n }, (_, i) => 'p' + i),
        long = 'a'.repeat(50000),
        // The name, the sketch, and true if the view must show its blocks.
        cases = [
          ['1400 variables', variables(1400), true],
          ['4000 variables', variables(4000), false],
          ['300 parameters', call(names(300), 1), true],
          ['1000 parameters', call(names(1000), 1), true],
          ['2900 parameters', call(names(2900), 1), true],
          ['2900 calls with 2 parameters', call(names(2), 2900), true],
          ['15000 parameters', call(names(15000), 1), false],
          ['a long name, 20 calls', call([long], 20), true],
          ['a long name, 2900 calls', call([long], 2900), false],
          ['a long name, 5900 calls', call([long], 5900), false],
          ['4000 variables after the largest sketch', variables(4000), false]
        ],
        // The largest sketches are longer than the limit of the local server.
        t = await blocks('/project/new', {
          ...DESKTOP,
          answers: { '**/api/check': { status: 'unavailable', diagnostics: [] } }
        }),
        { page } = t;
      await page.evaluate(() => {
        window.time = work => {
          const start = performance.now();
          work();
          document.body.getBoundingClientRect();
          return performance.now() - start;
        };
        window.selectLast = () => {
          const { blocks } = window.AS.app,
            last = blocks.tree.all.findLast(q => q.body && !q.block.fixed);
          if (last) blocks.select(last.block.key);
          return !!last;
        };
      });
      const answer = async (name, work, value) => {
          const limit = new Promise(done => setTimeout(done, 20000 * (+process.env.SLOW || 1))),
            r = await Promise.race([fair(page, work, value), limit]);
          ok(r, `${name}: the page does not answer`);
          return { ...r, fair: r.ms / r.slower };
        },
        show = r => `${Math.round(r.ms)} ms (slowness ${r.slower.toFixed(1)}, fair ${Math.round(r.fair)})`,
        open = text => {
          const { app } = window.AS;
          app.editor.setCode(text);
          const ms = window.time(() => app.blocks.sync());
          return { ms, shows: window.selectLast(), elements: document.querySelectorAll('.blocks *').length };
        },
        copy = () => ({ ms: window.time(() => window.AS.app.blocks.copy()) }),
        removeCopy = () => {
          const { blocks } = window.AS.app;
          blocks.remove(blocks.selected);
          window.selectLast();
        };
      for (const [name, text, shows] of cases) {
        const r = await answer(name, open, text),
          edits = [];
        while (r.shows && edits.length < 3) {
          edits.push(await answer(name, copy));
          await page.evaluate(removeCopy);
        }
        console.log(
          `     ${name}: open ${show(r)}, edits ${edits.map(show).join(', ') || 'none'}, ${r.elements} elements`
        );
        const edit = edits.sort((a, b) => a.fair - b.fair)[1];
        ok(r.fair < 2000, `${name} opens too slowly: ${show(r)}`);
        ok(!edit || edit.fair < 2000, `${name}: an edit is too slow: ${edits.map(show).join(', ')}`);
        ok(r.shows === shows, `${name}: the view shows ${r.shows ? 'blocks' : 'no blocks'}`);
        if (shows) await drawn(page, name);
        else await page.getByText('This sketch is too large for the blocks.').waitFor({ timeout: 8000 * r.slower });
      }
      await page.locator('.bbroken').getByRole('button', { name: 'Show the code' }).click();
      ok(await page.locator('.ed').isVisible(), 'the button does not show the code');
      return t;
    },
    async 'blocks: a change of the view stays fast for a long sketch'() {
      let t;
      for (const options of [DESKTOP, PHONE]) {
        if (t) {
          ok(!t.errors.length, t.errors.join());
          await t.page.context().close();
        }
        t = await blocks('/project/new', {
          ...options,
          answers: { '**/api/check': { status: 'unavailable', diagnostics: [] } }
        });
        const { times, slower } = await fair(
          t.page,
          text => {
            const { app } = window.AS;
            app.editor.setCode(text);
            app.blocks.sync();
            document.body.getBoundingClientRect();
            const times = [false, true, false, true, false, true].map(open => {
              const start = performance.now();
              app.blocks.set(open);
              document.body.getBoundingClientRect();
              return Math.round(performance.now() - start);
            });
            return { times };
          },
          variables(4000)
        );
        console.log(
          `     ${options.viewport.width} pixels wide: ${times.join(', ')} ms, slowness ${slower.toFixed(1)}`
        );
        ok(Math.max(...times) < 1000 * slower, `a change of the view is too slow: ${times.join(', ')} ms`);
      }
      return t;
    },
    async 'blocks: the list of a field with the keyboard and a finger'() {
      const text =
          'int light = 1;\nint water = 2;\n\nvoid setup() {\n}\n\nvoid loop() {\n  light = 3;\n  delay(light);\n}\n',
        sketch = page => page.evaluate(q => window.AS.app.editor.replaceAll(q), text),
        t = await blocks('/project/new'),
        { page } = t,
        keys = keyboard(page),
        name = 'name in set light to 3',
        list = (page, q) => page.locator('.bcanvas').getByLabel(q, { exact: true });
      await sketch(page);
      await drawn(page);
      await block(page, /^set light to 3/)
        .locator('.bicon')
        .click();
      await keys.set(name, 'water');
      await same(page, text.replace('light = 3', 'water = 3'), 'the list with the keyboard');
      ok(
        (await list(page, 'name in set water to 3').locator('option').allInnerTexts()).join() === 'light,water',
        'the list does not have the two variables'
      );
      await list(page, 'time in wait light milliseconds').focus();
      const words = await page.evaluate(() => [...document.activeElement.list.options].map(o => o.value));
      ok(words.includes('light') && words.includes('water'), `the words of the field: ${words}`);

      const phone = await blocks('/project/new', PHONE);
      await sketch(phone.page);
      await drawn(phone.page);
      const field = list(phone.page, name);
      ok((await field.evaluate(e => e.tagName)) === 'SELECT', 'a phone does not show its own list');
      await field.tap();
      ok((await field.locator('option').count()) === 2, 'a tap does not fill the list');
      await field.selectOption('water');
      await same(phone.page, text.replace('light = 3', 'water = 3'), 'the list with a finger');
      ok(!phone.errors.length, phone.errors.join());
      await phone.page.context().close();
      return t;
    },
    async 'blocks: a typed value, and then a click without Enter'() {
      const t = await blocks('/project/new'),
        { page } = t;
      await afterTyping(page, e => e.click(), true);
      return t;
    },
    async 'blocks: a typed value, and then a tap at 390 px'() {
      const t = await blocks('/project/new', PHONE),
        { page } = t;
      await afterTyping(page, e => e.tap(), false);
      return t;
    },
    async 'blocks: the comment of a block, also beside a parameter with the name note'() {
      const t = await blocks('/project/new'),
        { page } = t,
        text = (value, remark) =>
          `void f(int note) {\n}\n\nvoid setup() {\n}\n\nvoid loop() {\n  f(${value});  // ${remark}\n}\n`,
        row = page.locator('.bcanvas .blk.g-functions:not(.holds) > .bline'),
        change = async (field, value) => {
          await enter(field, value);
        };
      await page.evaluate(q => window.AS.app.editor.replaceAll(q), text(5, 'hello'));
      await drawn(page);
      await change(row.locator('.bremark > input'), 'good morning');
      await same(page, text(5, 'good morning'), 'the comment');
      ok(await page.evaluate(() => !!document.activeElement.closest('.bremark')), 'the focus is not in the comment');
      await change(row.locator('.bslot:not(.bremark) > input'), '7');
      await same(page, text(7, 'good morning'), 'the parameter');
      await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
      await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
      await same(page, text(5, 'hello'), 'Undo of the comment');
      return t;
    },
    async 'blocks: only the person changes the saved view'() {
      const t = await blocks('/project/new', PHONE),
        { page } = t,
        saved = () => page.evaluate(() => window.AS.store.get('view'));
      ok((await saved()) !== 'blocks', 'the address changes the saved view');
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).tap();
      await page.evaluate(() => window.AS.app.editor.setCode('void setup() {\n'));
      await page.getByRole('button', { name: 'Show the line' }).first().tap();
      ok(await page.locator('.ed').isVisible(), 'the button does not show the code');
      ok((await saved()) === 'blocks', 'the button changes the saved view');
      return t;
    },
    async 'blocks: the contrast of all text on blocks'() {
      const text =
          '#include <Servo.h>\nServo arm;\nint n = 1;\n\nvoid beep() {\n  tone(8, 440);\n}\n\nvoid setup() {\n  Serial.begin(9600);\n  // A note.\n  pinMode(8, OUTPUT);  // A remark.\n  arm.attach(9);\n  arm.write(90);\n  if (n < 2) {\n  }\n}\n\nvoid loop() {\n  beep();  // A remark.\n  PORTB |= 1;\n  Serial.println(n);  // A remark.\n  n = 2;  // A remark.\n  if (n > 3) {  // A remark.\n    delay(5);  // A remark.\n  }\n}\n',
        pages = await Promise.all(
          ['light', 'dark'].map(async colorScheme => {
            const t = await blocks('/project/new', { ...DESKTOP, colorScheme }),
              { page } = t;
            await page.evaluate(q => window.AS.app.editor.replaceAll(q), text);
            await drawn(page);
            const r = await page.evaluate(() => {
              const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
                  willReadFrequently: true
                }),
                over = colors => {
                  c.fillStyle = '#fff';
                  c.fillRect(0, 0, 1, 1);
                  for (const q of colors) {
                    c.fillStyle = q;
                    c.fillRect(0, 0, 1, 1);
                  }
                  const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map(v =>
                    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4
                  );
                  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
                },
                layers = n => (n ? [...layers(n.parentElement), getComputedStyle(n).backgroundColor] : []),
                ratio = (color, back) => {
                  const a = over([...back, color]),
                    b = over(back);
                  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
                },
                own = n =>
                  /^(INPUT|SELECT)$/.test(n.tagName) || [...n.childNodes].some(q => q.nodeType === 3 && q.data.trim()),
                bad = [],
                view = document.querySelector('.blocks');
              const [a, b, d] = document.querySelectorAll('.bcanvas .bbody .bbody > .blk');
              a.classList.add('stop');
              b.classList.add('ex');
              d.classList.add('coachhere');
              d.querySelector('.bline').after(window.AS.app.blocks.why('A reason.'));
              let n = 0;
              const check = (color, back, what) => {
                n++;
                const r = ratio(color, back);
                if (r < 4.5) bad.push(`${what} ${r.toFixed(2)}`);
              };
              for (const e of view.querySelectorAll('.bcard, .bcard *, .bcanvas *')) {
                if (!e.checkVisibility()) continue;
                const what = `${e.closest('[class*="g-"]')?.className} ${e.className || e.tagName}`;
                if (own(e) && !e.closest('datalist, option')) check(getComputedStyle(e).color, layers(e), what);
                const p = getComputedStyle(e, '::before');
                if (!['none', 'normal', '""'].includes(p.content))
                  check(p.color, [...layers(e), p.backgroundColor], what + ' ::before');
              }
              const groups = q => new Set([...view.querySelectorAll(q)].map(e => /g-\w+/.exec(e.className)[0]));
              return { bad: [...new Set(bad)], n, cards: groups('.bcard').size, drawn: groups('.bcanvas .blk').size };
            });
            return { t, r, colorScheme };
          })
        );
      for (const { r, colorScheme } of pages) {
        ok(!r.bad.length, `${colorScheme}: ${r.bad.join(', ')}`);
        ok(r.n > 100 && r.cards === 10 && r.drawn >= 10, `${colorScheme}: ${JSON.stringify(r)}`);
      }
      await pages[1].t.page.context().close();
      return pages[0].t;
    },
    async 'blocks: edits during a run and a pause'() {
      const t = await blocks('/example/alarm'),
        { page } = t,
        ui = mouse(page),
        state = () => page.evaluate(() => window.AS.app.sim.state),
        again = page.getByRole('button', { name: 'Run again' });
      await page.evaluate(() => {
        window.AS.app.editor.setStops([3]);
        window.AS.app.run();
      });
      await page.locator('.blk.ex').waitFor();
      await ui.add('wait 1000 milliseconds', 'in setup, at the start');
      await again.waitFor();
      ok(!(await page.locator('.blk.ex').count()), 'a different block has the mark of the pause');
      ok((await page.locator('.blk.stop').getAttribute('aria-label')).startsWith('set pin 8'), 'the stop line');
      ok(
        (await page.evaluate(() => [...window.AS.app.sim.sched.breakpoints].join())) === '3',
        'the older sketch gets a stop line of the new text'
      );
      await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
      await drawn(page, 'after Undo in a pause');
      await page.getByRole('button', { name: 'Redo', exact: true }).first().click();
      await drawn(page, 'after Redo in a pause');
      await ui.set('time in wait 1000 milliseconds', '5');
      await again.click();
      await page.locator('.blk.ex').waitFor();
      ok(
        (await page.locator('.blk.ex').getAttribute('aria-label')).startsWith('set pin 8'),
        'the block of the new pause'
      );
      await page.evaluate(() => {
        window.AS.app.editor.setStops([]);
        window.AS.app.resume();
      });
      await page.waitForFunction(() => window.AS.app.sim.state === 'running');
      await ui.add('set pin 13 to HIGH', 'in setup, at the start');
      ok((await state()) === 'running', 'an edit stops the sketch');
      await again.click();
      await page.waitForFunction(() => window.AS.app.sim.circuit?.pins[13].net.v > 2.5);
      return t;
    },
    async 'blocks: a class task, a challenge and a shared link'() {
      const t = await blocks('/challenge/maze'),
        { page } = t,
        ui = mouse(page),
        edit = async why => {
          const before = await code(page);
          await ui.add('wait 1000 milliseconds', 'in setup, at the start');
          ok((await code(page)) !== before, `${why}: no new block`);
          await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
          await same(page, before, `${why}: Undo`);
        };
      await edit('a challenge');
      await page.evaluate(() => {
        const { app } = window.AS;
        app.showAnswer(app.learn.game.c);
      });
      await edit('the answer of a challenge');
      await page.locator('.run').click();
      await page.waitForFunction(() => window.AS.app.sim.state === 'running');
      await ui.add('wait 1000 milliseconds', 'in setup, at the start');
      await page.getByRole('button', { name: 'Run again' }).click();
      await page.waitForFunction(() => window.AS.app.sim.state === 'running');
      await page.locator('.run').click();
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      const link = await page.evaluate(async () => {
        const { share, examples } = window.AS;
        return (
          '/project/new#p=' + (await share.pack({ ...examples.find(x => x.id === 'alarm').make(), name: 'Shared' }))
        );
      });
      await page.goto('about:blank');
      await load(page, link);
      await has(page, 'tone(7, 900)');
      await edit('a shared link');
      await page.goto('about:blank');
      await load(page, await taskLink());
      await named(page, 'Sam');
      await page.locator('.bcanvas .blk').first().waitFor();
      await edit('a class task');
      return t;
    },
    async 'blocks: the sizes 1280 and 1024x640'() {
      const t = await blocks('/example/alarm', { viewport: { width: 1280, height: 800 } }),
        { page } = t,
        before = await code(page);
      for (const [width, height] of [
        [1280, 800],
        [1024, 640]
      ])
        for (const layout of ['learn', 'build']) {
          const why = `${width}x${height} ${layout}`;
          await page.setViewportSize({ width, height });
          await page.evaluate(k => window.AS.app.layout.set(k), layout);
          await page.waitForTimeout(400);
          const box = await page.locator('.bcanvas').boundingBox();
          ok(box.width >= 200 && box.height >= 200, `${why}: the sketch has ${box.width} x ${box.height} px`);
          ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            `${why}: the page is too wide`
          );
          await mouse(page).add('wait 1000 milliseconds', 'in setup, at the start');
          for (const name of ['Move', 'Copy', 'Delete']) {
            const b = await page.locator('.bfoot').getByRole('button', { name, exact: true }).boundingBox();
            ok(b && b.x + b.width <= width && b.y + b.height <= height, `${why}: ${name} is outside`);
          }
          await page.locator('.bfoot').getByRole('button', { name: 'Delete', exact: true }).click();
          await same(page, before, why);
        }
      return t;
    },
    async 'blocks: the block of an own function has the start value of the present parameter type'() {
      const t = await blocks('/project/new'),
        { page } = t,
        write = async type => {
          await page.evaluate(
            q => window.AS.app.editor.replaceAll(q),
            `void show(${type} level) {\n}\n\nvoid setup() {\n}\n\nvoid loop() {\n}\n`
          );
          await drawn(page, `with ${type}`);
          await card(page, 'show level level').waitFor({ state: 'attached' });
        };
      await write('int');
      await write('float');
      await mouse(page).add('show level level', 'in loop');
      const code = await page.evaluate(() => window.AS.app.editor.code);
      ok(code.includes('show(0.0);'), `the call has an old start value: ${code}`);
      return t;
    },
    async 'blocks: the home page starts lesson 1 with blocks, and the browser keeps this choice'() {
      const t = await open('/lesson/1', DESKTOP),
        { page } = t;
      await page.goto(new URL('/', page.url()).href);
      await page.getByRole('link', { name: 'Start with blocks' }).first().click();
      await page.locator('.bcanvas .blk').first().waitFor();
      ok(new URL(page.url()).pathname === '/lesson/1', page.url());
      await load(page, '/lesson/2');
      await page.locator('.bcanvas .blk').first().waitFor();
      return t;
    },
    async 'blocks: a class task from the link to the page of the teacher'() {
      const t = await open('/lesson/1', DESKTOP),
        { page } = t;
      await load(page, await taskLink({ start: { type: 'lesson', id: 'L01' } }));
      await named(page, 'Sam');
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      for (let i = 0; i < 2; i++) {
        const field = page.locator('.bcanvas').getByLabel('time in wait 1000 milliseconds', { exact: true }).first();
        await field.fill('200');
        await field.press('Enter');
      }
      await drawn(page);
      const work = await handIn(page);
      ok(work.project.code.match(/delay\(200\);/g)?.length === 2, work.project.code);
      await page.goto(new URL('/class/review', page.url()).href);
      await page
        .locator('input[type=file]')
        .first()
        .setInputFiles({ name: work.file, mimeType: 'application/json', buffer: Buffer.from(work.text) });
      await page.getByRole('row', { name: /Sam/ }).getByText('2 of 2').first().waitFor();
      return t;
    },
    async 'blocks: the choice of the view stays, and the first view is the code'() {
      const t = await open('/example/alarm', DESKTOP),
        { page } = t;
      ok(!(await page.locator('.blocks').isVisible()), 'the first view is not the code');
      const before = await code(page);
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      await mouse(page).set('note in play note 900 on pin 7', '950');
      await page.waitForTimeout(800);
      await load(page);
      await page.locator('.bcanvas .blk').first().waitFor();
      await same(page, before.replace('900', '950'), 'after the reload');
      await page.locator('.views').getByRole('button', { name: 'Code' }).click();
      await load(page);
      ok(!(await page.locator('.blocks').isVisible()), 'the choice does not stay');
      return t;
    },
    async 'blocks: a missing brace, a wrong value and a code block'() {
      const t = await blocks('/project/new'),
        { page } = t,
        text = 'void setup() {\n}\n\nvoid loop() {\n  PORTB  |=  (1<<5) ;   /* keep */\n  delay(1000);\n}\n',
        type = s => page.evaluate(q => window.AS.app.editor.replaceAll(q), s);
      await type(text);
      const own = page.locator('.blk.g-code', { hasText: 'PORTB' });
      ok(
        (await own.locator('.bcode').innerText()) === 'PORTB  |=  (1<<5) ;' &&
          (await block(page, /^note: keep/).isVisible()),
        'the text of the code block'
      );
      const field = page.locator('.bcanvas').getByLabel('time in wait 1000 milliseconds', { exact: true });
      await enter(field, '12);');
      const reason = page.locator('.bcanvas .blk.g-time > .bwhy');
      ok(await reason.isVisible(), 'no reason for the wrong value');
      await own.locator('.bwhy').waitFor();
      ok((await reason.count()) === 1, 'the message of the compiler removes the reason of the field');
      await same(page, text, 'a wrong value changes the sketch');
      await mouse(page).set('time in wait 1000 milliseconds', '20');
      await own.locator('.bicon').click();
      await page.getByRole('button', { name: 'Move', exact: true }).click();
      await place(page, 'in loop, after wait 20 milliseconds').click();
      await has(page, '  delay(20);\n  PORTB  |=  (1<<5) ;');
      await own.getByRole('button', { name: 'Open in the code' }).click();
      ok((await page.evaluate(() => window.AS.app.editor.caret().line)) === 7, 'the button opens a different line');
      await type(text.replace('loop() {', 'loop() '));
      await page.locator('.bbroken').waitFor();
      ok((await page.locator('.bcanvas .blk').count()) === 0, 'the view guesses the blocks');
      await page.getByRole('button', { name: 'Show the line' }).first().click();
      await type(text);
      await own.waitFor();
      return t;
    },
    async 'blocks: a pause, an error and a stop line show at the block'() {
      const t = await blocks('/example/alarm'),
        { page } = t;
      await page.evaluate(() => {
        window.AS.app.editor.setStops([3]);
        window.AS.app.run();
      });
      await page.locator('.blk.ex').waitFor();
      ok(
        (await page.locator('.blk.ex').getAttribute('aria-label')).startsWith('set pin 8 as OUTPUT'),
        'the present block'
      );
      await page.evaluate(() => {
        const A = window.AS.app;
        A.sim.stop();
        A.editor.replaceAll(A.editor.code.replace('900', 'nine'));
      });
      await page.locator('.blk.bad > .bwhy').waitFor();
      ok(
        (await page.locator('.blk.bad').first().getAttribute('aria-label')).includes('nine'),
        'the error is at a different block'
      );
      return t;
    },
    async 'blocks: lesson 1 with blocks only'() {
      const t = await blocks('/lesson/1'),
        { page } = t;
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await pass(page, 'run');
      const marked = page.locator('.blk.coachhere');
      await marked.first().waitFor();
      ok((await marked.count()) === 2, `the coach marks ${await marked.count()} blocks`);
      ok(
        (await marked.first().getAttribute('aria-label')).startsWith('wait 1000'),
        'the coach marks a different block'
      );
      for (let i = 0; i < 2; i++) {
        const f = marked.first().locator('input').first();
        await enter(f, '200');
        await page.waitForTimeout(100);
      }
      await pass(page, 'fast');
      return t;
    },
    async 'blocks: lesson 9 with a light sensor and blocks only'() {
      const t = await blocks('/lesson/9'),
        { page } = t,
        ui = mouse(page);
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await circuit(page);
      for (let i = 0; i < 2; i++) await page.evaluate(() => window.AS.app.learn.next());
      await pass(page, 'read');
      await ui.add('if read pin 2 == LOW , else', 'in loop, after show light and start a new line');
      await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
      await ui.set('a in 0 < 10', 'light');
      await ui.set('b in light < 10', '700');
      await ui.add('set pin 13 to HIGH', 'in if light < 700');
      await ui.set('pin in set pin 13 to HIGH', '8');
      await ui.add('set pin 13 to HIGH', 'in if light < 700, else');
      await ui.set('pin in set pin 13 to HIGH', '8');
      await choose(page.locator('.bcanvas').getByLabel('value in set pin 8 to HIGH', { exact: true }).last(), 'LOW');
      await pass(page, 'code');
      return t;
    },
    async 'blocks: the project Plant guard with blocks only'() {
      const t = await blocks('/build/plant'),
        { page } = t,
        ui = mouse(page),
        field = (name, value, nth) => {
          const f = page.locator('.bcanvas').getByLabel(name, { exact: true });
          return enter(nth === 'last' ? f.last() : f.first(), value);
        };
      await page.getByRole('button', { name: 'Start stage 1' }).click();

      await circuit(page);
      await ui.add('start the Serial Monitor at speed 9600', 'in setup');
      await ui.add('show Hello and start a new line', 'in loop');
      await ui.add('measure pin A0', 'value in show Hello and start a new line');
      await ui.add('wait 1000 milliseconds', 'in loop, after show measure pin A0 and start a new line');
      await ui.set('time in wait 1000 milliseconds', '500');
      await pass(page, 'measure');

      await circuit(page);
      await ui.add('LCD lcd : start', 'in setup, at the start');
      await ui.add('LCD lcd : light on', 'in setup, after LCD lcd : start');
      await ui.add('make int number = 0', 'in loop, at the start');
      await ui.set('name in make int number = 0', 'water');
      await ui.add('keep 0 between 0 and 255', 'value in make int water = 0');
      await ui.set('high in keep 0 between 0 and 255', '100');
      await ui.add('change 0 from 0 - 1023 to 0 - 255', 'value in keep 0 between 0 and 100');
      await ui.add('measure pin A0', 'value in change 0 from 0 - 1023 to 0 - 255');
      await ui.set('low in change measure pin A0 from 0 - 1023 to 0 - 255', '614');
      await ui.set('high in change measure pin A0 from 614 - 1023 to 0 - 255', '266');
      await ui.set('newHigh in change measure pin A0 from 614 - 266 to 0 - 255', '100');
      const water = 'make int water = keep change measure pin A0 from 614 - 266 to 0 - 100 between 0 and 100';
      await ui.add('LCD lcd : go to column 0 , row 0', `in loop, after ${water}`);
      await ui.add('LCD lcd : show Hello', 'in loop, after LCD lcd : go to column 0 , row 0');
      await field('value in LCD lcd : show Hello', 'Water: ');
      await ui.add('LCD lcd : show Hello', 'in loop, after LCD lcd : show Water: ');
      await ui.add('variable', 'value in LCD lcd : show Hello');
      await ui.add('LCD lcd : show Hello', 'in loop, after LCD lcd : show water');
      await field('value in LCD lcd : show Hello', ' %   ');
      await pass(page, 'percent');

      await circuit(page);
      await ui.add('make bool flag = false', 'at the top of the sketch, at the start');
      await ui.set('name in make bool flag = false', 'dry');
      await ui.add('set pin 13 as OUTPUT', 'in setup, at the start');
      await ui.set('pin in set pin 13 as OUTPUT', '8');
      await ui.add('set pin 13 as OUTPUT', 'in setup, at the start');
      await ui.set('pin in set pin 13 as OUTPUT', '9');
      const when = async (sign, limit, value) => {
        await ui.add('if read pin 2 == LOW', `in loop, after ${water}`);
        await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
        await ui.set('a in 0 < 10', 'water');
        await ui.set('op in water < 10', sign);
        await ui.set(`b in water ${sign} 10`, limit);
        await ui.add('set number to 0', `in if water ${sign} ${limit}`);
        await ui.set('name in set water to 0', 'dry');
        await ui.set('value in set dry to 0', value);
      };
      await when('<', '30', 'true');
      await when('>', '35', 'false');
      for (const [pin, sign] of [
        ['9', '=='],
        ['8', '!=']
      ]) {
        await ui.add('set pin 13 to HIGH', 'in loop, after if water < 30');
        await ui.set('pin in set pin 13 to HIGH', pin);
        await ui.add('0 < 10', `value in set pin ${pin} to HIGH`);
        await ui.set('a in 0 < 10', 'dry');
        await ui.set('op in dry < 10', sign);
        await ui.set(`b in dry ${sign} 10`, 'true');
      }
      await pass(page, 'lights');

      await circuit(page);
      await ui.add('make long bigNumber = 0', 'at the top of the sketch, at the start');
      await ui.set('name in make long bigNumber = 0', 'last');
      await ui.add('if read pin 2 == LOW', 'in loop, after if water < 30');
      await ui.add('true and true', 'condition in if read pin 2 == LOW');
      await ui.set('a in true and true', 'dry');
      await ui.add('0 < 10', 'b in dry and true');
      await ui.set('op in 0 < 10', '>');
      await ui.set('b in 0 > 10', '2000');
      await ui.add('1 - 1', 'a in 0 > 2000');
      await ui.add('milliseconds since the start', 'a in 1 - 1');
      await ui.set('b in milliseconds since the start - 1', 'last');
      const beep = 'if dry and milliseconds since the start - last > 2000';
      await ui.add('set number to 0', `in ${beep}`);
      await ui.add('milliseconds since the start', 'value in set last to 0');
      await ui.add('play note 440 on pin 8 for 500 milliseconds', `in ${beep}, at the start`);
      await ui.set('pin in play note 440 on pin 8 for 500 milliseconds', '6');
      await ui.set('time in play note 440 on pin 6 for 500 milliseconds', '100');
      await ui.add('if read pin 2 == LOW , else', `in loop, after ${beep}`);
      await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
      await ui.set('a in 0 < 10', 'dry');
      await ui.set('op in dry < 10', '==');
      await ui.set('b in dry == 10', 'true');
      await ui.add('LCD lcd : show Hello', 'in if dry == true');
      await field('value in LCD lcd : show Hello', 'Give me water ');
      await ui.add('LCD lcd : show Hello', 'in if dry == true, else');
      await field('value in LCD lcd : show Hello', ' '.repeat(14));
      await ui.add('LCD lcd : go to column 0 , row 0', `in loop, after ${beep}`);
      await enter(
        page.locator('.bcanvas').getByLabel('row in LCD lcd : go to column 0 , row 0', { exact: true }).first(),
        '1'
      );
      await ui.set('time in wait 500 milliseconds', '200');
      await pass(page, 'call');
      ok(!(await page.locator('.blk.g-code').count()), 'the sketch has a code block');
      return t;
    },
    async 'blocks: each sketch opens and stays the same'() {
      const t = await blocks('/project/new'),
        { page } = t;
      const bad = await page.evaluate(async () => {
        const AS = window.AS,
          A = AS.app,
          list = [
            ...AS.lessons.map(l => () => A.openLesson(l)),
            ...AS.projects.map(l => () => A.openBuild(l)),
            ...AS.challenges.map(c => () => A.openChallenge(c)),
            ...AS.examples.map(x => () => A.openExample(x))
          ],
          out = [];
        const look = name => {
          const before = A.editor.code;
          A.blocks.set(true);
          const n = document.querySelectorAll('.bcanvas .blk').length;
          A.blocks.set(false);
          if (A.editor.code !== before) out.push(name + ' changed');
          if (n < 2) out.push(`${name} has ${n} blocks`);
        };
        for (const go of list) {
          go();
          look(A.cur.id);
          const l = A.learn.lesson || A.learn.game?.c,
            answers = l ? [...(l.steps || []).map(s => s.sol?.()), l.solution?.()].filter(Boolean) : [];
          for (const [i, s] of answers.entries()) {
            A.editor.setCode(s.code);
            look(`${A.cur.id} answer ${i + 1}`);
          }
          await new Promise(r => setTimeout(r));
        }
        return { out, n: list.length };
      });
      ok(bad.n > 60, `only ${bad.n} sketches`);
      ok(!bad.out.length, bad.out.join(', '));
      return t;
    },
    async 'blocks: an edit in the largest sketch shows in 100 ms'() {
      const t = await blocks('/build/square'),
        { page } = t;
      const r = await page.evaluate(async () => {
        const { app, lessons, projects, challenges, examples } = window.AS,
          sketches = [
            ...[...lessons, ...projects].flatMap(l => [...l.steps.map(s => s.sol?.()), l.solution?.()]),
            ...challenges.map(c => c.solution()),
            ...examples.map(x => x.make())
          ].flatMap(p => p?.code ?? []),
          largest = sketches.sort((a, b) => b.length - a.length)[0],
          middle = list => list.sort((a, b) => a - b)[list.length >> 1],
          // Work that does not use the app. It shows the speed of the processor.
          work = () => {
            const start = performance.now(),
              d = document.createElement('div');
            let n = 0;
            for (let i = 0; i < 2e6; i++) n += Math.sqrt(i);
            d.innerHTML = '<p><b>a</b> b</p>'.repeat(1500) + n;
            document.body.append(d);
            d.getBoundingClientRect();
            d.remove();
            return performance.now() - start;
          },
          edits = [],
          works = [];
        app.editor.setCode(largest);
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        for (let i = 0; i < 15; i++) {
          works.push(work());
          const e = app.blocks.tree.all.find(q => q.block.kind === 'delay' || q.block.kind === 'digitalWrite'),
            size = app.editor.code.length,
            start = performance.now();
          app.blocks.select(e.block.key);
          app.blocks.copy();
          document.body.getBoundingClientRect();
          edits.push(performance.now() - start);
          if (app.editor.code.length <= size) return { error: 'the copy adds nothing' };
        }
        return { edit: middle(edits), most: edits.at(-1), work: middle(works), size: largest.length };
      });
      ok(!r.error, r.error);
      const slower = Math.max(1, r.work / NORMAL_WORK),
        ms = Math.round(r.edit);
      console.log(
        `     an edit in ${r.size} letters: ${ms} ms, the slowest ${Math.round(r.most)} ms. The work of the processor: ${r.work.toFixed(1)} ms`
      );
      ok(ms < 100 * slower, `an edit takes ${ms} ms on a processor that is ${slower.toFixed(1)} times slower`);
      return t;
    }
  };
};
