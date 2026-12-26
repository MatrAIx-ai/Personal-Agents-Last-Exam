'use strict';
// Browser helpers for the Visitwise GUI tests: a page that records its console errors and its /api/call traffic,
// a wait for "the GUI is idle" (no call in flight, the router finished rendering) that also checks the page for
// stray "null", "undefined" and "NaN" text, and an ordered screenshot sequence writer
// (evidence/sequences/<workflow>/NN-<step>.png plus steps.md with the action, the MCP call and its arguments, the
// record id and version, and the receipt or error of each step). Screenshots are re-encoded losslessly
// (support/png.cjs) before writing. Copied from Morselog's tests/browser/support/browser.cjs and adapted.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {optimize} = require('./png.cjs');

// VISITWISE_SEQUENCES_DIR writes the sequences elsewhere, for a run that must leave the committed evidence alone.
const EVIDENCE = process.env.VISITWISE_SEQUENCES_DIR ? path.resolve(process.env.VISITWISE_SEQUENCES_DIR)
  : path.resolve(__dirname, '..', '..', '..', 'evidence', 'sequences');
const VIEWPORT = {width: 1600, height: 1000};

async function launch() {
  return chromium.launch({headless: true});
}

// A page with bookkeeping. `calls` lists every /api/call as {name, args, result, http}; `errors` every console error
// and page error. Expected denials (a test that sends a forbidden request on purpose, or cuts a connection) are
// allowed while page.visitwise.allow holds a pattern that matches the console text; they are kept in `allowed`.
// `strays` lists every stray "null", "undefined" or "NaN" text seen when the GUI settled (see strayText).
async function openPage(context, url) {
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const state = {inflight: 0, last: Date.now(), calls: [], errors: [], allowed: [], strays: [], allow: null};
  page.visitwise = state;
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const text = 'console: ' + m.text() + (m.location() && m.location().url ? ' (' + m.location().url + ')' : '');
    if (state.allow && state.allow.test(text)) state.allowed.push(text); else state.errors.push(text);
  });
  page.on('pageerror', e => state.errors.push('pageerror: ' + e.message));
  const isCall = r => r.url().endsWith('/api/call') && r.method() === 'POST';
  page.on('request', r => { if (isCall(r)) { state.inflight++; state.last = Date.now(); } });
  const done = async (r, failed) => {
    if (!isCall(r)) return;
    let body = null;
    try { body = r.postDataJSON(); } catch { body = null; }
    let result = null, http = null;
    if (!failed) {
      try { const res = await r.response(); http = res ? res.status() : null; result = res ? await res.json() : null; } catch { result = null; }
    }
    state.calls.push({name: body && body.name, args: body && body.arguments, result, http, failed: !!failed});
    state.inflight = Math.max(0, state.inflight - 1);
    state.last = Date.now();
  };
  page.on('requestfinished', r => done(r, false));
  page.on('requestfailed', r => done(r, true));
  if (url) { await page.goto(url); await idle(page); }
  return page;
}

// Text no page or dialog may show: a null or undefined child that the DOM turned into the word ("null"), a missing
// field joined into a sentence ("from undefined"), or a number that went wrong ("NaN mi"). Checked: every text node
// that is drawn (it has a layout box, or it is an <option> label) in the page and in every open dialog, the values
// of the inputs, and the accessible names (aria-label) of drawn elements. Returns one line per finding.
function strayText(page) {
  return page.evaluate(() => {
    const bad = t => /\b(null|undefined)\b/.test(t) || /\bNaN\b/.test(t);
    const where = el => {
      const d = el.closest('dialog');
      const title = d && (d.getAttribute('aria-label') || '');
      const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '';
      return location.pathname + location.search + ' ' + (d ? 'dialog “' + title + '”' : 'page') + ' <' + el.tagName.toLowerCase() + cls + '>';
    };
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const t = n.nodeValue.trim(), el = n.parentElement;
      if (!t || !el || !bad(t) || el.closest('script, style, template')) continue;
      if (el.closest('option') || el.getClientRects().length) out.push(where(el) + ': ' + JSON.stringify(t.slice(0, 120)));
    }
    for (const el of document.querySelectorAll('input, textarea')) {
      if (el.type !== 'hidden' && bad(el.value)) out.push(where(el) + ' value: ' + JSON.stringify(el.value.slice(0, 120)));
    }
    for (const el of document.querySelectorAll('[aria-label]')) {
      const t = el.getAttribute('aria-label');
      if (bad(t) && el.getClientRects().length) out.push(where(el) + ' aria-label: ' + JSON.stringify(t.slice(0, 120)));
    }
    if (bad(document.title)) out.push(location.pathname + ' title: ' + JSON.stringify(document.title));
    return out;
  }).catch(() => []);
}

// The GUI is idle when the router has finished rendering (body[data-ready=true], #page aria-busy=false, no dialog
// busy), and no /api/call has been in flight for a short quiet period. The settled page is then checked for stray
// text; findings are kept on page.visitwise.strays.
async function idle(page, quiet = 300) {
  const s = page.visitwise;
  const t0 = Date.now();
  for (;;) {
    if (Date.now() - t0 > 90000) throw new Error('GUI did not settle (in flight: ' + s.inflight + ')');
    const ready = await page.evaluate(() => {
      const main = document.getElementById('page');
      if (document.querySelector('.fatal')) return true;
      return document.body.dataset.ready === 'true' && !!main && main.getAttribute('aria-busy') === 'false' &&
        !document.querySelector('dialog[data-busy], [data-busy]');
    }).catch(() => false);
    if (ready && s.inflight === 0 && Date.now() - s.last >= quiet) {
      for (const x of await strayText(page)) if (!s.strays.includes(x)) s.strays.push(x);
      return;
    }
    await page.waitForTimeout(80);
  }
}

// Go to a path of the GUI and wait for it to render.
async function visit(page, base, p) {
  await page.goto(new URL(p, base).href);
  await idle(page);
}

// Calls since a mark: const m = mark(page); ...; callsSince(page, m)
const mark = page => page.visitwise.calls.length;
const callsSince = (page, m) => page.visitwise.calls.slice(m);
const isWrite = c => c.args && Object.hasOwn(c.args, 'request_id');
const writesSince = (page, m) => callsSince(page, m).filter(isWrite);

const vtext = v => v && typeof v === 'object' ? v.epoch + '.' + v.revision : '?';

// The record a call wrote or read, with its id (and version where the record has one).
function recordOf(call) {
  const r = call.result || {};
  if (r.appointment && r.appointment.id) return 'appointment ' + r.appointment.id + ' (' + r.appointment.status + ')' + (r.notice_ids && r.notice_ids.length ? ', notice ' + r.notice_ids.join(', ') : '');
  if (r.hold && r.hold.hold_id) return 'hold ' + r.hold.hold_id + ' on ' + r.hold.slot_id + (r.released ? ' (released)' : r.hold.status && r.hold.status !== 'active' ? ' (' + r.hold.status + (r.hold.appointment_id ? ', ' + r.hold.appointment_id : '') + ')' : r.hold.expires_at ? ' until ' + r.hold.expires_at : '');
  if (r.provider_id && Array.isArray(r.saved_provider_ids)) return 'saved ' + r.provider_id + ' = ' + r.saved + ' (' + r.saved_provider_ids.length + ' saved)';
  if (Array.isArray(r.results)) return r.total + ' results, page ' + r.page + ' of ' + (r.page_count || 1) + (r.results.length ? ': ' + r.results.map(x => x.provider.id).join(', ') : '');
  if (Array.isArray(r.days) && r.provider_id) return r.provider_id + ' ' + r.date_from + '..' + r.date_to + ': ' + r.days.reduce((a, d) => a + d.slots.filter(s => s.state === 'open').length, 0) + ' open';
  if (Array.isArray(r.appointments)) return r.appointments.length + ' appointments (' + r.when + ')';
  if (Array.isArray(r.notices)) return r.notices.length + ' notices' + (r.notices.length ? ': ' + r.notices.map(n => n.id).join(', ') : '');
  if (r.provider && r.provider.id) return 'provider ' + r.provider.id + (r.saved !== undefined ? ', saved ' + r.saved : '');
  const a = call.args || {};
  for (const k of ['hold_id', 'appointment_id', 'provider_id', 'slot_id', 'notice_id', 'practice_id', 'specialty_id']) if (a[k]) return k.replace('_id', '') + ' ' + a[k];
  return '';
}

// Arguments as one short line, without the request_id and expected_version (shown in the receipt column).
function argsText(call) {
  const a = {...(call.args || {})};
  delete a.request_id; delete a.expected_version;
  const s = JSON.stringify(a);
  return s.length > 260 ? s.slice(0, 257) + '…' : s;
}

// A reply the test made up with page.route carries `injected_by_test: true`; its receipt says so. A step can also
// say that the test cut the connection (`cut`) or sent the call itself through the page's own bridge module
// (`viaBridge`), so the steps table never passes a staged reply off as the App's.
function describe(call, {cut = false, viaBridge = false} = {}) {
  const r = call.result || {};
  viaBridge = viaBridge || !!call.viaBridge;
  // The App's message in full (a slot_unavailable message lists its alternatives); only a very long one is cut, visibly.
  const text = r.message ? String(r.message) : '';
  const msg = text ? ': “' + (text.length > 600 ? text.slice(0, 599) + '…' : text) + '”' : '';
  let receipt = call.failed ? (cut ? 'no reply: connection cut by the test' : 'no reply (connection lost)') :
    call.http && call.http !== 200 ? 'HTTP ' + call.http + ' ' + (r.error || '') + ', nothing applied' :
      r.injected_by_test ? 'response injected by the test: ' + (r.status || '?') + '; the request never reached the App' :
        r.status === 'committed' ? 'committed, version ' + vtext(r.version) + (r.duplicate ? ' (duplicate: the earlier receipt returned)' : '') + ', request_id ' + (call.args && call.args.request_id) :
          r.status === 'ok' ? 'ok (read), version ' + vtext(r.version) :
            (r.status || r.error || '?') + msg + (call.args && call.args.request_id ? ', request_id ' + call.args.request_id + ', expected ' + vtext(call.args.expected_version) : '') + ', nothing applied';
  if (viaBridge && !call.failed && !r.injected_by_test) receipt = 'the App’s reply: ' + receipt + ' (sent by the test through the page’s bridge)';
  return {name: call.name || '(unknown)', args: argsText(call), record: recordOf(call), receipt,
    injected: !!r.injected_by_test, cut: !!(call.failed && cut), viaBridge: !!(viaBridge && !r.injected_by_test)};
}

// An ordered screenshot sequence for one workflow.
class Sequence {
  constructor(workflow, title, {intro = '', viewport = VIEWPORT} = {}) {
    this.workflow = workflow;
    this.title = title;
    this.intro = intro;
    this.viewport = viewport;
    this.dir = path.join(EVIDENCE, workflow);
    fs.rmSync(this.dir, {recursive: true, force: true});
    fs.mkdirSync(this.dir, {recursive: true});
    this.rows = [];
    this.n = 0;
    this.notes = [];
  }

  // Take the screenshot of a step and note the calls the GUI made since `since` (a mark()). `all: true` lists every
  // call (reads too); otherwise the writes, or the last two reads when there was no write, and a count of the rest.
  // settle: false for a page that is not the Visitwise GUI (Mail's GUI has no ready signal to wait for).
  async step(page, slug, action, {since, readback, target, cut, viaBridge, all = false, calls: given, fullPage = false, settle = true} = {}) {
    if (settle) await idle(page).catch(() => {});
    this.n++;
    const file = String(this.n).padStart(2, '0') + '-' + slug + '.png';
    const png = await (target ? target.screenshot() : page.screenshot({fullPage}));
    fs.writeFileSync(path.join(this.dir, file), optimize(png));
    const calls = given || (since === undefined ? [] : callsSince(page, since));
    const writes = calls.filter(isWrite);
    const shown = all ? calls : writes.length ? writes : calls.slice(-2);
    const described = shown.map(c => describe(c, {cut, viaBridge}));
    this.rows.push({file, action, calls: described, readback: readback || '', tracked: !!given || since !== undefined, more: calls.length - shown.length});
    return file;
  }

  // A row with no screenshot (an Infra step, a read-back through MCP).
  note(action, {name = '—', args = '', record = '', receipt = '', readback = ''} = {}) {
    this.rows.push({file: '', action, calls: [{name, args, record, receipt}], readback});
  }

  write(extra = '') {
    const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const calls = this.rows.flatMap(r => r.calls);
    const staged = [
      calls.some(c => c.injected) ? 'A receipt that reads “response injected by the test” is not the App’s: the test answered `/api/call` itself with ' +
        '`page.route`, to show how the page displays that reply, and the request never reached the App.' : '',
      calls.some(c => c.cut) ? '“Connection cut by the test”: the test aborted the request with `page.route`.' : '',
      calls.some(c => c.viaBridge) ? '“Sent by the test through the page’s bridge”: no control can send that request, so the test sent it with ' +
        '`page.evaluate` through the GUI’s own `gui/src/bridge.js`; the reply is the App’s.' : ''].filter(Boolean);
    const lines = ['# ' + this.title, '',
      'Workflow `' + this.workflow + '`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `' +
        (process.env.VISITWISE_SEED_LABEL || 'the seed') + '` through Infra `env.load_seed`; the virtual clock starts at ' + (process.env.VISITWISE_CLOCK_LABEL || 'the seed’s virtual_now') + ' (America/Los_Angeles); the viewport is ' +
        this.viewport.width + '×' + this.viewport.height + '.', '',
      '- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step ' +
        'taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.',
      '- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists ' +
        'every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.',
      '- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the ' +
        'expected_version it sent, and “nothing applied” means the App changed nothing.',
      '- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.'];
    if (staged.length) lines.push(...staged.map(x => '- ' + x));
    lines.push('');
    if (this.intro) lines.push(this.intro, '');
    lines.push('| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |', '|---|---|---|---|---|---|---|---|');
    this.rows.forEach((r, i) => {
      const cs = r.calls.length ? [...r.calls] : [{name: r.tracked ? '' : '—', none: !!r.tracked, args: '', record: '', receipt: ''}];
      if (r.more > 0) cs.push({name: '', extra: r.more + ' more read' + (r.more === 1 ? '' : 's') + ', not listed', args: '', record: '', receipt: ''});
      const callCell = c => c.none ? 'No App call' : c.extra ? c.extra : '`' + esc(c.name) + '`';
      cs.forEach((c, j) => lines.push('| ' + (j ? '' : i + 1) + ' | ' + (j || !r.file ? '' : '[' + r.file + '](' + r.file + ')') + ' | ' + (j ? '' : esc(r.action)) +
        ' | ' + callCell(c) + ' | ' + (c.args ? '`' + esc(c.args) + '`' : '') + ' | ' + esc(c.record) + ' | ' + esc(c.receipt) + ' | ' + (j ? '' : esc(r.readback)) + ' |'));
    });
    for (const n of this.notes) lines.push('', n);
    if (extra) lines.push('', extra);
    fs.writeFileSync(path.join(this.dir, 'steps.md'), lines.join('\n') + '\n');
  }
}

module.exports = {launch, openPage, idle, visit, mark, callsSince, writesSince, isWrite, strayText, describe, Sequence, VIEWPORT, EVIDENCE, vtext};
