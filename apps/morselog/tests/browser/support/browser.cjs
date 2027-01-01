'use strict';
// Browser helpers for the Morselog GUI tests: a page that records its console errors and its /api/call traffic,
// a wait for "the GUI is idle" (no call in flight, page rendered) that also checks the page for stray "null",
// "undefined" and "NaN" text, and an ordered screenshot sequence writer
// (evidence/sequences/<workflow>/NN-<step>.png plus steps.md with the action, the MCP call, the record id and
// version, and the receipt of each step). Screenshots are re-encoded losslessly (support/png.cjs) before writing.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {optimize} = require('./png.cjs');

// MORSELOG_SEQUENCES_DIR writes the sequences elsewhere, for a run that must leave the committed evidence alone.
const EVIDENCE = process.env.MORSELOG_SEQUENCES_DIR ? path.resolve(process.env.MORSELOG_SEQUENCES_DIR)
  : path.resolve(__dirname, '..', '..', '..', 'evidence', 'sequences');
const VIEWPORT = {width: 1600, height: 1000};

async function launch() {
  return chromium.launch({headless: true});
}

// A page with bookkeeping. `calls` lists every /api/call as {name, args, result}; `errors` every console error and
// page error (allowed ones are those raised while page.expectNetworkErrors is set, by tests that cut a connection);
// `strays` every stray "null", "undefined" or "NaN" text seen when the GUI settled (see strayText).
async function openPage(context, url) {
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const state = {inflight: 0, last: Date.now(), calls: [], errors: [], strays: [], allowNet: false};
  page.morselog = state;
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (state.allowNet && /Failed to load resource|net::ERR_/.test(m.text())) return;
    state.errors.push('console: ' + m.text());
  });
  page.on('pageerror', e => state.errors.push('pageerror: ' + e.message));
  const isCall = r => r.url().endsWith('/api/call') && r.method() === 'POST';
  page.on('request', r => { if (isCall(r)) { state.inflight++; state.last = Date.now(); } });
  const done = async (r, failed) => {
    if (!isCall(r)) return;
    let body = null;
    try { body = r.postDataJSON(); } catch { body = null; }
    let result = null;
    if (!failed) {
      try { const res = await r.response(); result = res ? await res.json() : null; } catch { result = null; }
    }
    state.calls.push({name: body && body.name, args: body && body.arguments, result, failed: !!failed});
    state.inflight = Math.max(0, state.inflight - 1);
    state.last = Date.now();
  };
  page.on('requestfinished', r => done(r, false));
  page.on('requestfailed', r => done(r, true));
  if (url) { await page.goto(url); await idle(page); }
  return page;
}

// Text no page or dialog may show: a null or undefined child that the DOM turned into the word ("null"), a missing
// field joined into a sentence ("from undefined"), or a number that went wrong ("NaN kcal"). Checked: every text
// node that is drawn (it has a layout box, or it is an <option> label) in the page and in every open dialog, and the
// values of the inputs. Returns one line per finding, naming the dialog or page and the element.
function strayText(page) {
  return page.evaluate(() => {
    const bad = t => /\b(null|undefined)\b/.test(t) || t.includes('NaN');
    const where = el => {
      const d = el.closest('dialog'), title = d && d.querySelector('.modal-title');
      const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '';
      return location.pathname + location.search + ' ' + (title ? 'dialog “' + title.textContent + '”' : 'page') + ' <' + el.tagName.toLowerCase() + cls + '>';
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
    return out;
  }).catch(() => []);
}

// The GUI is idle when no call is in flight for a short quiet period and the router has finished rendering. The
// settled page is then checked for stray text; findings are kept on page.morselog.strays.
async function idle(page, quiet = 350) {
  const s = page.morselog;
  const t0 = Date.now();
  for (;;) {
    if (Date.now() - t0 > 60000) throw new Error('GUI did not settle (in flight: ' + s.inflight + (s.errors.length ? '; last error: ' + s.errors.at(-1) : '') + ')');
    const ready = await page.evaluate(() => document.body.dataset.ready === 'true' &&
      document.getElementById('page') && document.getElementById('page').getAttribute('aria-busy') === 'false' &&
      !document.querySelector('dialog[aria-busy="true"], dialog[data-busy], [data-busy-lock]')).catch(() => false);   // the last two: a form is sending
    if (ready && s.inflight === 0 && Date.now() - s.last >= quiet) {
      for (const x of await strayText(page)) if (!s.strays.includes(x)) s.strays.push(x);
      return;
    }
    await page.waitForTimeout(100);
  }
}

// Go to a path of the GUI and wait for it to render.
async function visit(page, base, p) {
  await page.goto(new URL(p, base).href);
  await idle(page);
}

// Calls since a mark: const m = mark(page); ...; callsSince(page, m)
const mark = page => page.morselog.calls.length;
const callsSince = (page, m) => page.morselog.calls.slice(m);
const writesSince = (page, m) => callsSince(page, m).filter(c => c.args && Object.hasOwn(c.args, 'request_id'));

function recordOf(call) {
  const r = call.result || {};
  for (const k of ['entry', 'reading', 'food', 'exercise', 'fast', 'goal', 'template', 'share', 'proposal', 'repeat', 'meal', 'added', 'target_version', 'day', 'recipe']) {
    if (r[k] && typeof r[k] === 'object') return k + ' ' + (r[k].id || r[k].date || '') + (r[k].version !== undefined && typeof r[k].version !== 'object' ? ' v' + r[k].version : '') + (r[k].rev !== undefined ? ' rev ' + r[k].rev : '');
  }
  if (Array.isArray(r.entries) && r.entries.length) return 'entries ' + r.entries.map(e => e.id).join(', ');
  const a = call.args || {};
  for (const k of ['entry_id', 'reading_id', 'food_id', 'recipe_id', 'date']) if (a[k]) return k.replace('_id', '') + ' ' + a[k];
  return '';
}

// A reply the test made up with page.route carries `injected_by_test: true` (the GUI ignores the field); its receipt
// says so. A step can also say that the test cut the connection (`cut`) or sent the call itself through the page's
// own bridge module (`viaBridge`), so the steps table never passes a staged reply off as the App's.
function describe(call, {cut = false, viaBridge = false} = {}) {
  const r = call.result || {};
  const short = call.name ? call.name : '(unknown)';
  let receipt = call.failed ? (cut ? 'no reply: connection cut by the test' : 'no reply (connection cut)') :
    r.injected_by_test ? 'response injected by the test: ' + (r.status || '?') + '; the request never reached the App' :
      r.status === 'committed' ? 'committed, version ' + (r.version ? r.version.epoch + '.' + r.version.revision : '?') + (r.duplicate ? ' (duplicate: earlier receipt returned)' : '') + ', request_id ' + (call.args && call.args.request_id) :
        r.status === 'ok' ? 'ok (read), version ' + (r.version ? r.version.epoch + '.' + r.version.revision : '?') :
          (r.status || r.error || '?') + (call.args && call.args.request_id ? ', request_id ' + call.args.request_id : '') + ', nothing applied';
  if (viaBridge && !call.failed && !r.injected_by_test) receipt = 'the App’s reply: ' + receipt + ' (sent by the test through the page’s bridge)';
  return {name: short, record: recordOf(call), receipt, injected: !!r.injected_by_test, cut: !!(call.failed && cut), viaBridge: !!(viaBridge && !r.injected_by_test)};
}

// An ordered screenshot sequence for one workflow.
class Sequence {
  constructor(workflow, title, test = 'gui.test.cjs') {
    this.test = test;
    this.workflow = workflow;
    this.title = title;
    this.dir = path.join(EVIDENCE, workflow);
    fs.rmSync(this.dir, {recursive: true, force: true});
    fs.mkdirSync(this.dir, {recursive: true});
    this.rows = [];
    this.n = 0;
  }

  // Take the screenshot of a step and note the calls the GUI made since `since` (a mark()).
  async step(page, slug, action, {since, readback, target, cut, viaBridge} = {}) {
    await idle(page).catch(() => {});
    this.n++;
    const file = String(this.n).padStart(2, '0') + '-' + slug + '.png';
    const png = await (target ? target.screenshot() : page.screenshot());
    fs.writeFileSync(path.join(this.dir, file), optimize(png));
    const calls = since === undefined ? [] : callsSince(page, since);
    const writes = calls.filter(c => c.args && Object.hasOwn(c.args, 'request_id'));
    const shown = writes.length ? writes : calls.slice(-2);
    const described = shown.map(c => describe(c, {cut, viaBridge}));
    this.rows.push({file, action, calls: described, readback: readback || ''});
    return file;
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
    const lines = ['# ' + this.title, '', 'Workflow `' + this.workflow + '`, written by `apps/morselog/tests/browser/' + this.test + '` against the PALE Web Host',
      '(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row',
      'says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through',
      '`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)',
      'returned afterwards.' + (staged.length ? ' ' + staged.join(' ') : ''), '',
      '| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |', '|---|---|---|---|---|---|---|'];
    this.rows.forEach((r, i) => {
      const calls = r.calls.length ? r.calls : [{name: '—', record: '', receipt: ''}];
      calls.forEach((c, j) => lines.push('| ' + (j ? '' : i + 1) + ' | ' + (j ? '' : '[' + r.file + '](' + r.file + ')') + ' | ' + (j ? '' : esc(r.action)) + ' | `' + esc(c.name) + '` | ' + esc(c.record) + ' | ' + esc(c.receipt) + ' | ' + (j ? '' : esc(r.readback)) + ' |'));
    });
    if (extra) lines.push('', extra);
    fs.writeFileSync(path.join(this.dir, 'steps.md'), lines.join('\n') + '\n');
  }
}

module.exports = {launch, openPage, idle, visit, mark, callsSince, writesSince, strayText, Sequence, VIEWPORT, EVIDENCE};
