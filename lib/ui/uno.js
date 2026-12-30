// The panel "Send to my Uno": connect a real board, check the circuit, send the sketch, and read its text.
import AS from '../as.js';
import { readHex } from '../board/hex.js';
import { canConnect, SerialPortIO } from '../board/serial.js';
import { Uploader } from '../board/upload.js';

// The USB chips of the Uno and of its copies.
const CHIPS = {
  0x2341: 'Arduino Uno',
  0x2a03: 'Arduino Uno',
  0x1a86: 'Uno (CH340)',
  0x0403: 'Uno (FTDI)',
  0x10c4: 'Uno (CP210x)'
};
const ERRORS = {
  'no-answer': 'Your Uno does not answer. Press its RESET button one time. Then send again.',
  'wrong-chip': 'This board is not an Arduino Uno. The app can send only to an Uno.',
  write: 'The connection stopped. Your Uno is not damaged. Connect the cable and send again.',
  verify: 'The sketch did not arrive completely. Send again.',
  used: 'A different program uses your Uno. Close the Serial Monitor of the Arduino IDE. Then try again.',
  unplugged: 'The cable is not connected. Connect it and choose your Uno again.'
};

AS.Uno = class {
  constructor(app) {
    this.app = app;
    this.web = canConnect(); // The browser can use the USB port.
    this.maker = false; // This computer can build a sketch for a real Uno.
    this.port = null;
    this.io = null;
    this.busy = '';
    this.err = null;
    this.okWires = '';
    this.el = AS.el('aside', { class: 'uno', hidden: true, 'aria-label': 'Send to my Uno', tabindex: '-1' });
    this.el.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      this.close();
    });
    document.body.append(this.el);
    if (this.web) {
      const o = { signal: app.signal };
      navigator.serial.addEventListener('disconnect', e => (!e.target || e.target === this.port) && this.lost(), o);
      navigator.serial.addEventListener('connect', () => this.known(), o);
      this.known();
    }
    this.ready = fetch('/api/health', { signal: AbortSignal.timeout(20000) })
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then(r => {
        this.maker = !!r.board;
        this.show();
      });
    this.show();
  }
  // full: send with one click. watch: the Arduino IDE sends, and the app reads the text. file: only the sketch file.
  get kind() {
    return !this.web ? 'file' : this.maker ? 'full' : 'watch';
  }
  get title() {
    return { full: 'Send to my Uno', watch: 'Use my Uno', file: 'Use a real Uno' }[this.kind];
  }
  get code() {
    return this.app.editor.code;
  }
  get old() {
    return !!this.sent && this.sent !== this.code;
  }
  // The wires and the parts. The person confirms them one time for each circuit.
  get wires() {
    const p = this.app.project;
    return JSON.stringify([p.parts.map(q => [q.id, q.kind]), p.wires.map(w => [w.a, w.b])]);
  }
  // A board that the person selected before connects without a question.
  async known() {
    if (this.port) return;
    const [p] = await navigator.serial.getPorts().catch(() => []);
    if (p && !this.app.signal.aborted) {
      this.port = p;
      this.err = null;
      this.show();
    }
  }
  name() {
    const i = (this.port && this.port.getInfo && this.port.getInfo()) || {};
    return CHIPS[i.usbVendorId] || 'Uno';
  }
  lost() {
    this.port = this.io = null;
    this.live = false;
    this.fail('unplugged');
    this.app.dock.board(false);
  }
  fail(code, text) {
    this.err = { code, text: text || ERRORS[code] };
    this.busy = '';
    this.show();
  }

  // ---------- Actions ----------
  // The button in the header. After the first time it sends at once.
  click() {
    if (this.el.hidden) this.open();
    if (this.kind === 'full' && this.port && this.okWires === this.wires && !this.busy && this.sent) this.send();
  }
  open() {
    this.app.syncCode();
    this.from = document.activeElement;
    this.el.hidden = false;
    document.body.classList.add('unoopen');
    this.show();
    this.el.focus();
  }
  close() {
    this.el.hidden = true;
    document.body.classList.remove('unoopen');
    if (this.from && this.from.isConnected) this.from.focus();
  }
  async choose(all) {
    this.err = null;
    try {
      const port = await navigator.serial.requestPort(
        all ? {} : { filters: Object.keys(CHIPS).map(v => ({ usbVendorId: +v })) }
      );
      await this.stop();
      this.port = port;
      this.show();
      return true;
    } catch (e) {
      if (e.name === 'NotFoundError') this.err = { code: 'none', text: 'You selected no board.' };
      else this.err = { code: 'none', text: ERRORS.used };
      this.show();
      return false;
    }
  }
  async build(code) {
    const r = await fetch('/api/build', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    });
    if (!r.ok) throw new Error('The app cannot build the sketch now. Try again.');
    return r.json();
  }
  // Builds the sketch, sends it, and then reads its text. test: the sketch of the wire test.
  async send(test) {
    if (this.busy) return;
    this.app.syncCode();
    const code = test ? test.code : this.code;
    if (!this.asked) {
      const go = await AS.ask(
        'Send this sketch to your Uno?',
        ['The sketch that is on the Uno now goes away.', 'Remove your hands from the wires before you send.'],
        [
          ['yes', 'Send', this.name() + ' at the USB port'],
          ['', 'Cancel', 'Nothing changes on the Uno']
        ]
      );
      if (go !== 'yes') return;
      this.asked = true;
    }
    this.err = null;
    this.done = '';
    this.progress('Build', 0);
    let r;
    try {
      r = await this.build(code);
    } catch (e) {
      return this.fail('build', e.message);
    }
    if (r.status === 'unavailable') {
      this.maker = false;
      return this.fail('build', 'The Arduino compiler is not on this computer.');
    }
    if (r.status === 'library') {
      this.fail('library', `This sketch needs the library "${r.library}". Your computer does not have it.`);
      this.err.command = r.command;
      return this.show();
    }
    if (r.status === 'errors') {
      const d = r.diagnostics.find(q => q.severity === 'error') || r.diagnostics[0];
      this.fail('code', `Line ${d.line}: ${d.message}`);
      this.err.line = test ? 0 : d.line;
      return this.show();
    }
    await this.stop();
    const io = new SerialPortIO(this.port);
    try {
      const data = readHex(r.hex);
      await new Uploader(io).upload(data, (name, part) =>
        this.progress(
          { connect: 'Connect', write: 'Send', check: 'Check', done: 'Check' }[name],
          { connect: 0.05, write: 0.1 + part * 0.6, check: 0.7 + part * 0.3, done: 1 }[name]
        )
      );
      await io.close();
    } catch (e) {
      await io.close();
      if (!this.port) return; // The cable came out. lost() shows the text.
      return this.fail(
        e.code || (/open/i.test(e.message) ? 'used' : 'write'),
        e.code || /open|cable/i.test(e.message) ? undefined : e.message
      );
    }
    this.busy = '';
    this.sent = test ? this.sent || ' ' : code;
    this.done = test ? 'test' : 'sketch';
    this.size = `${r.size.toLocaleString('en')} of ${r.max.toLocaleString('en')} bytes`;
    this.show();
    void this.watch(test ? 9600 : this.speed()); // This runs until the connection ends.
  }
  progress(name, part) {
    const was = this.busy;
    this.busy = name;
    this.part = part;
    if (was !== name) return this.show();
    const b = this.el.querySelector('.bar i');
    if (b) b.style.width = Math.round(part * 100) + '%';
    this.app.bReal.style.setProperty('--part', Math.round(part * 100) + '%');
  }
  // The speed in Serial.begin(), or 0 if the sketch sends no text.
  speed(code = this.code) {
    const m = /Serial\s*\.\s*begin\s*\(\s*(\d+)/.exec(code);
    return m ? +m[1] : 0;
  }
  // Reads the text of the real board. The board starts its sketch again when the connection opens.
  async watch(baud = this.speed()) {
    await this.stop();
    if (!this.port) return;
    if (!baud) return this.app.dock.board(false);
    const io = new SerialPortIO(this.port),
      text = new TextDecoder();
    try {
      await io.open(baud);
    } catch {
      return this.fail('used');
    }
    this.io = io;
    this.live = true;
    this.app.dock.board(true, this.name());
    this.show();
    try {
      while (this.io === io) {
        const b = await io.read(200);
        if (b.length && this.io === io) this.app.dock.onBoard(text.decode(b, { stream: true }));
      }
    } catch {
      if (this.io === io) this.lost();
    }
  }
  async stop() {
    const io = this.io;
    this.io = null;
    this.live = false;
    if (io) await io.close();
  }
  write(text) {
    if (this.io) this.io.write(new TextEncoder().encode(text)).catch(() => this.lost());
  }
  file(code = this.code, name = this.app.project.name || 'sketch') {
    AS.download((name.replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '') || 'sketch') + '.ino', code, 'text/plain');
  }
  destroy() {
    this.stop();
    this.el.remove();
    document.body.classList.remove('unoopen');
  }

  // ---------- The panel ----------
  show() {
    this.button();
    if (this.el.hidden) return;
    const E = AS.el,
      k = this.kind,
      top = this.el.scrollTop;
    this.el.replaceChildren(
      E(
        'header',
        {},
        E('h2', {}, this.title),
        E('span', { class: 'tag' }, 'Beta'),
        AS.btn({ icon: 'close', label: 'Close', class: 'quiet', on: () => this.close() })
      ),
      E('p', { class: 'beta' }, 'This function has no test with a real board yet.'),
      ...(k === 'full' ? this.full() : k === 'watch' ? this.byIde() : this.onlyFile())
    );
    this.el.scrollTop = top;
  }
  button() {
    const b = this.app.bReal;
    if (!b) return;
    const text = this.busy ? `${this.busy}…` : this.title;
    b.querySelector('span').textContent = text;
    b.setAttribute('aria-label', text);
    b.title =
      this.kind === 'full'
        ? `${this.old ? 'Your Uno has an older sketch. ' : ''}Send the sketch to a real Uno (${AS.mac ? '⌘ U' : 'Ctrl U'})`
        : 'Use your sketch with a real Uno';
    b.classList.toggle('sending', !!this.busy);
    b.classList.toggle('linked', !!this.port && !this.busy);
    b.classList.toggle('older', this.old && !this.busy);
    b.style.setProperty('--part', Math.round((this.part || 0) * 100) + '%');
  }
  // One part of the panel. state: now, done, next or later. The part "next" shows, but it has no yellow mark.
  sect(n, title, state, ...kids) {
    const E = AS.el;
    return E(
      'section',
      { class: state, 'aria-current': state === 'now' ? 'step' : null },
      E('h3', {}, E('i', {}, state === 'done' ? AS.icon('check') : String(n)), title),
      E('div', { class: 'in' }, kids)
    );
  }
  error(...buttons) {
    const E = AS.el;
    return this.err
      ? E('div', { class: 'uerr', role: 'alert' }, AS.icon('warn'), E('p', {}, this.err.text), buttons)
      : null;
  }
  link(text, on) {
    return AS.el('button', { type: 'button', class: 'link', onclick: on }, text);
  }
  real() {
    this.app.syncCode();
    AS.showReal(this.app);
  }
  connectPart(n) {
    const E = AS.el,
      none = this.err && /none|unplugged/.test(this.err.code);
    return this.port
      ? this.sect(
          n,
          'Connect',
          'done',
          E(
            'p',
            {},
            `${this.name()} is connected. `,
            this.link('Change', () => this.choose(true))
          )
        )
      : this.sect(
          n,
          'Connect',
          'now',
          E('p', {}, 'Connect your Uno to this computer with the USB cable.'),
          none ? this.error() : null,
          AS.btn({ icon: 'usb', text: 'Choose my Uno', class: 'primary wide', on: () => this.choose() }),
          E('p', { class: 'dim' }, 'The browser shows a list. Click the name with "Arduino" or "USB Serial".'),
          E(
            'details',
            {},
            E('summary', {}, 'My Uno is not in the list'),
            E('p', {}, 'Some cables only charge. Try a different cable.'),
            E('p', {}, 'A copy of the Uno can need the driver of its USB chip, for example CH340.'),
            this.link('Show all ports', () => this.choose(true))
          )
        );
  }
  checkPart(n) {
    const E = AS.el,
      app = this.app,
      bad = AS.buildGuide(app.project, app.sim).checks.filter(c => !c.ok),
      same = this.okWires === this.wires,
      any = app.project.wires.length > 0;
    return [
      !this.port,
      same || !any,
      this.sect(
        n,
        'Check the circuit',
        !this.port ? 'later' : same || !any ? 'done' : 'now',
        bad.length
          ? E(
              'ul',
              { class: 'checks' },
              bad.map(c =>
                E(
                  'li',
                  { class: 'no' },
                  AS.icon('warn'),
                  E('span', {}, E('strong', {}, c.text), c.fix ? E('span', {}, c.fix) : null)
                )
              )
            )
          : E('p', { class: 'okline' }, AS.icon('check'), 'The simulator finds no problem.'),
        any
          ? E(
              'label',
              { class: 'agree' },
              E('input', {
                type: 'checkbox',
                checked: same,
                onchange: e => {
                  this.okWires = e.target.checked ? this.wires : '';
                  this.show();
                }
              }),
              E(
                'span',
                {},
                bad.length
                  ? 'I read these points. My real wires are the same as in the simulator.'
                  : 'My real wires are the same as in the simulator.'
              )
            )
          : E('p', {}, 'This project needs only the Uno.'),
        any ? AS.btn({ text: 'Show the wire list', icon: 'wire', on: () => this.real() }) : null,
        E('p', { class: 'dim' }, 'Remove the USB cable before you change wires.'),
        E('p', { class: 'dim' }, 'Something is hot or smells? Remove the USB cable immediately.')
      )
    ];
  }
  // The wire test: a small sketch that tries each part.
  testRow(run) {
    const t = AS.wireTest(this.app.project);
    if (!t.items.length) return null;
    return AS.el(
      'div',
      { class: 'wtest' },
      AS.btn({ icon: 'meter', text: 'Test my wires', on: () => run(t) }),
      AS.el('p', { class: 'dim' }, 'A small sketch tries each part. The Serial tab tells you what to do.')
    );
  }
  watchText(done) {
    const E = AS.el,
      dock = this.app.dock;
    return [
      E(
        'p',
        { class: 'okline' },
        AS.icon('check'),
        done === 'test' ? 'The wire test runs on your Uno.' : 'Your sketch runs on your Uno.'
      ),
      this.live
        ? E('p', {}, 'The Serial tab shows the text of your real Uno.')
        : E('p', {}, 'This sketch sends no text. Use Serial.println() to see its values.'),
      this.live && done !== 'test'
        ? AS.btn({ text: 'Compare with the simulator', icon: 'eye', on: () => dock.source('both') })
        : null,
      done === 'test'
        ? E('p', { class: 'dim' }, 'A part gives no signal? Compare its wires with the wire list.')
        : E(
            'p',
            { class: 'dim' },
            'Your Uno does a different thing? Test the wires first. Then print values with Serial.'
          )
    ];
  }
  full() {
    const E = AS.el,
      [, ok, check] = this.checkPart(2),
      go = !!this.port && ok,
      e = this.err && !/none|unplugged/.test(this.err.code) ? this.err : null,
      parts = [this.connectPart(1), check];
    parts.push(
      this.sect(
        3,
        'Send',
        !go ? 'later' : this.done && !this.old && !this.busy && !e ? 'done' : 'now',
        this.busy
          ? E(
              'div',
              { class: 'sendbar', role: 'status' },
              E('p', {}, this.busy === 'Build' ? 'The computer builds your sketch.' : 'Do not remove the cable.'),
              E('div', { class: 'bar' }, E('i', { style: `width:${Math.round(this.part * 100)}%` })),
              E('p', { class: 'dim' }, 'The lights TX and RX on your Uno blink.')
            )
          : [
              e
                ? this.error(
                    e.line
                      ? AS.btn({
                          text: 'Show the line',
                          on: () => {
                            if (AS.small()) this.close();
                            this.app.setTab('code');
                            this.app.editor.goto(e.line, 1);
                          }
                        })
                      : null,
                    e.command
                      ? AS.btn({
                          text: 'Copy the install command',
                          icon: 'copy',
                          on: () =>
                            navigator.clipboard
                              .writeText(e.command)
                              .then(() => AS.toast('Copied. Run it in a terminal. Then send again.', 'good'))
                        })
                      : null
                  )
                : this.old && this.sent !== ' '
                  ? E('p', { class: 'warnline' }, 'Your Uno has an older sketch.')
                  : null,
              AS.btn({
                icon: 'usb',
                text: this.sent ? 'Send again' : 'Send to my Uno',
                class: (this.done && !this.old ? '' : 'primary ') + 'wide',
                on: () => this.send()
              }),
              this.testRow(t => this.send(t))
            ]
      ),
      this.sect(4, 'Watch', this.done && !this.busy ? 'now' : 'later', this.done ? this.watchText(this.done) : null)
    );
    parts[2].querySelectorAll('button').forEach(b => {
      if (!go) b.disabled = true;
    });
    return parts;
  }
  ideSteps(n) {
    const E = AS.el,
      ok = this.okWires === this.wires || !this.app.project.wires.length,
      libs = AS.buildGuide(this.app.project, this.app.sim).libs.filter(l => !l.builtin);
    return this.sect(
      n,
      'Send with the Arduino IDE',
      !ok ? 'next' : this.saved === this.code ? 'done' : 'now',
      E(
        'ol',
        {},
        E(
          'li',
          {},
          E('p', {}, 'Save the sketch file.'),
          AS.btn({
            icon: 'save',
            text: 'Save the sketch',
            class: ok && this.saved !== this.code ? 'primary' : '',
            on: () => {
              this.file();
              this.saved = this.code;
              this.show();
            }
          })
        ),
        E('li', {}, E('p', {}, 'Open the file in the Arduino IDE. The program is free at arduino.cc.')),
        libs.length
          ? E('li', {}, E('p', {}, `Open Tools, Manage Libraries. Install: ${libs.map(l => l.name).join(', ')}.`))
          : null,
        E('li', {}, E('p', {}, 'Select your Uno at the top. Then click the arrow button.'))
      ),
      this.testRow(t => this.file(t.code, 'wire_test'))
    );
  }
  // The website has no compiler. The Arduino IDE sends the sketch, and this page reads the text of the board.
  byIde() {
    const E = AS.el;
    return [
      this.checkOnly(1),
      this.ideSteps(2),
      this.sect(
        3,
        'Watch your Uno here',
        this.live ? 'done' : this.saved === this.code ? 'now' : 'next',
        this.live
          ? this.watchText()
          : [
              E('p', {}, 'Close the Serial Monitor of the Arduino IDE. Only one program can use the USB port.'),
              this.error(),
              AS.btn({
                icon: 'usb',
                text: 'Watch my Uno',
                class: (this.saved === this.code ? 'primary ' : '') + 'wide',
                on: async () => {
                  if (!this.port && !(await this.choose())) return;
                  this.err = null;
                  await this.watch(this.speed() || 9600);
                }
              })
            ]
      ),
      this.install()
    ];
  }
  install() {
    const E = AS.el;
    return E(
      'p',
      { class: 'dim foot' },
      'Do you want to send with one click? Install the app and the Arduino compiler on your computer. ',
      E(
        'a',
        {
          href: 'https://github.com/arbindpd96/arduino-robotics-simulator-lab#readme',
          target: '_blank',
          rel: 'noopener'
        },
        'How to install it'
      )
    );
  }
  checkOnly(n) {
    const port = this.port;
    this.port = port || true; // The check does not need a board here.
    const r = this.checkPart(n)[2];
    this.port = port;
    return r;
  }
  onlyFile() {
    return [
      AS.el(
        'p',
        { class: 'uerr info' },
        AS.icon('info'),
        'This browser cannot use the USB port. Use Chrome or Edge on a computer to read the text of your Uno here.'
      ),
      this.checkOnly(1),
      this.ideSteps(2)
    ];
  }
};
