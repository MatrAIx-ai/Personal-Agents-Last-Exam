'use strict';
// The control sweep and the accessibility checks of the Visitwise GUI tests.
//
// sweep(ctx) visits every page (and the not-found pages and an empty result) and exercises every control there: each
// visible link, button, select, text field, checkbox, radio, option and menu item, found with getByRole. A control
// that opens a menu, a popover or a dialog is opened again for each control inside it. A control family that repeats
// (provider rows, day cells, A–Z links, pins, open times, radios in a group; more than eight links or buttons of one look
// side by side) is sampled: all of it when the family has up to 5 members, otherwise the first, the middle and the last;
// cases/site.cjs checks the address of every link on every page. Each action must get a response (the address,
// the page, a dialog, a form value or a call changes), must not fail, and must log no console error.
// An entry point to something this site does not have (data-nothere: the phone app, joining as a practice) opens a dialog that
// says so. A control the run's policy does not allow is aria-disabled and must do nothing. Each page starts from the loaded
// seed; after Sign out the sweep logs in again.
// Two pages are swept again at a phone's width (390 x 844), for the header and footer controls only a narrow window
// shows (the menu button the header's links fold into).
//
// accessibility(ctx, report) checks every page for one h1, an accessible name on every control (from the
// accessibility tree, as Playwright computes it), a visible focus indicator on the first tab stops, the document
// language and title. It also books a visit with the keyboard only. Both write
// evidence/sequences/control-sweep/report.md.
const NOT_IN_VERSION = 'nothing happens: not allowed in this run';   // row text, also counted in the report's totals
const fs = require('node:fs');
const {fork} = require('node:child_process');
const path = require('node:path');
const {idle, visit, mark, callsSince, EVIDENCE, VIEWPORT} = require('./browser.cjs');

const ROLES = ['link', 'button', 'combobox', 'textbox', 'searchbox', 'checkbox', 'radio', 'switch', 'option', 'menuitem', 'tab', 'slider', 'spinbutton'];
const REPEATING = new Set(['article', 'listitem', 'list', 'img', 'listbox', 'menu', 'radiogroup']);
const OUT = () => path.join(EVIDENCE, 'control-sweep');
const PHONE = {width: 390, height: 844};
const ACTION_TIMEOUT = 15000;

// In the page: every visible control of one role, with a short name, its family and its state. The family is the
// role, the chain of named landmarks and grouping roles around it, and its name (with digits folded), or "*" inside
// a repeating container, so the rows of one list form one family.
function describeAll(els) {
  const implicit = a => {
    const t = a.tagName;
    if (t === 'ARTICLE') return 'article';
    if (t === 'NAV') return 'navigation';
    if (t === 'ASIDE') return 'complementary';
    if (t === 'MAIN') return 'main';
    if (t === 'HEADER' && !a.parentElement.closest('article, aside, main, nav, section')) return 'banner';
    if (t === 'FOOTER' && !a.parentElement.closest('article, aside, main, nav, section')) return 'contentinfo';
    if (t === 'DIALOG') return 'dialog';
    if (t === 'UL' || t === 'OL') return 'list';
    if (t === 'LI') return 'listitem';
    if (t === 'FORM' && a.getAttribute('role')) return a.getAttribute('role');
    if (t === 'SECTION' && (a.getAttribute('aria-label') || a.getAttribute('aria-labelledby'))) return 'region';
    return '';
  };
  const label = a => {
    const l = a.getAttribute('aria-label');
    if (l) return l;
    const by = a.getAttribute('aria-labelledby');
    return by ? by.split(/\s+/).map(id => (document.getElementById(id) || {}).textContent || '').join(' ').replace(/\s+/g, ' ').trim() : '';
  };
  const nameOf = el => {
    const l = label(el);
    if (l) return l.trim();
    if (el.labels && el.labels.length) return [...el.labels].map(x => x.innerText).join(' ').replace(/\s+/g, ' ').trim();
    const t = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    return t || el.getAttribute('title') || el.getAttribute('placeholder') || '';
  };
  return els.map((el, i) => {
    const parts = [];
    let repeating = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const role = a.getAttribute('role') || implicit(a);
      if (!role || role === 'presentation' || role === 'none') continue;
      // Rows and cells repeat, so their labels (a provider's name) stay out of the family; a menu, listbox or radio
      // group keeps its own label ("Sort", "Carriers"), so the items of two menus are two families.
      if (['article', 'listitem', 'list', 'img'].includes(role)) { repeating = true; parts.push(role); continue; }
      if (['listbox', 'menu', 'radiogroup'].includes(role)) { repeating = true; const n = label(a); parts.push(role + (n ? '[' + n.slice(0, 48) + ']' : '')); continue; }
      const n = label(a);
      parts.push(role + (n ? '[' + n.slice(0, 48) + ']' : ''));
    }
    const name = nameOf(el);
    return {i, tag: el.tagName, look: typeof el.className === 'string' ? el.className.replace(/\s*\bis-[\w-]+/g, '') + '<' + (el.parentElement ? el.parentElement.className : '') : '', type: el.type || '', name: name.slice(0, 160), chain: parts.reverse().join(' > '), repeating,
      inert: !!el.closest('[inert]'), disabled: !!el.disabled, ariaDisabled: !!el.closest('[aria-disabled="true"]'),
      later: el.getAttribute('data-why') || '', title: el.getAttribute('title') || '',
      why: el.getAttribute('aria-describedby') ? el.getAttribute('aria-describedby').split(/\s+/).map(id => (document.getElementById(id) || {}).textContent || '').join(' ').trim() : '',
      href: el.getAttribute('href') || '', expanded: el.getAttribute('aria-expanded'), popup: el.getAttribute('aria-haspopup'),
      readOnly: !!el.readOnly, checked: !!el.checked, selected: el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current') === 'page', value: 'value' in el ? String(el.value) : '', seen: !!el.__vwSeen,
      options: el.tagName === 'SELECT' ? [...el.options].map(o => ({value: o.value, label: o.textContent.trim(), disabled: o.disabled})) : null};
  });
}

async function enumerate(p, roles = ROLES) {
  const out = [];
  for (const role of roles) {
    const list = await p.getByRole(role).evaluateAll(describeAll).catch(() => []);
    for (const x of list) {
      if (x.tag === 'OPTION') continue;              // options of a <select> are exercised through the select
      const key = role + ' | ' + x.chain + ' | ' + (x.repeating ? '*' : x.name.replace(/\d+/g, '#'));
      out.push({...x, role, key});
    }
  }
  const looks = new Map(), look = x => x.role + ' | ' + x.chain + ' | ' + x.look;
  for (const x of out) if (!x.repeating && (x.role === 'link' || x.role === 'button') && x.look.length > 1) looks.set(look(x), (looks.get(look(x)) || 0) + 1);
  for (const x of out) if (!x.repeating && looks.get(look(x)) > 8) x.key = look(x) + ' *';
  const seen = new Map();
  for (const x of out) { const k = seen.get(x.key) || 0; x.k = k; seen.set(x.key, k + 1); }
  for (const x of out) x.size = seen.get(x.key);
  return out;
}
const markSeen = p => Promise.all(ROLES.map(role => p.getByRole(role).evaluateAll(els => { for (const e of els) e.__vwSeen = 1; }).catch(() => null)));
const sampled = x => x.size <= 5 || x.k === 0 || x.k === x.size - 1 || x.k === Math.floor(x.size / 2);
// A control's place in its family, for recognising it again in another page or another opening of the same dialog:
// its index in a small family, or first / middle / last in a sampled one.
const placeOf = x => x.key + ' @' + (x.size <= 5 ? x.k : x.k === 0 ? 'first' : x.k === x.size - 1 ? 'last' : 'middle');
const shared = x => /^(banner|contentinfo)\b/.test(x.chain);

// A fingerprint of what the person sees: the address, the h1, open dialogs and popovers, the page's markup and form
// values, and the scroll position.
function fingerprint(p) {
  return p.evaluate(() => {
    const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
    const vals = [...document.querySelectorAll('input, select, textarea')].map(e => (e.type === 'checkbox' || e.type === 'radio') ? (e.checked ? '1' : '0') : e.value).join('\u0001');
    const scrolled = [...document.querySelectorAll('.pcards, .sheet-wrap, .sheet, .page *')].filter(e => e.scrollLeft || e.scrollTop).map(e => Math.round(e.scrollLeft) + ':' + Math.round(e.scrollTop)).join(',');
    return {url: location.pathname + location.search + location.hash,
      h1: [...document.querySelectorAll('h1')].filter(x => !x.closest('[aria-hidden="true"]')).map(x => x.innerText.replace(/\s+/g, ' ').trim()).join(' | '),
      dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.getAttribute('aria-label') || 'dialog'),
      expanded: document.querySelectorAll('[aria-expanded="true"]').length,
      html: hash(document.body.innerHTML), vals: hash(vals), scroll: Math.round(scrollY) + '/' + scrolled,
      status: [...document.querySelectorAll('[role="status"], [role="alert"]')].filter(e => !e.hidden && e.getClientRects().length).map(e => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 3)};
  });
}

function outcome(before, after, calls, x) {
  const out = [];
  if (after.url !== before.url) {
    const a = new URL(after.url, 'http://x'), b = new URL(before.url, 'http://x');
    out.push(a.pathname !== b.pathname ? 'opens ' + a.pathname + (after.h1 ? ' (“' + after.h1 + '”)' : '') : 'address becomes ' + a.pathname + a.search + a.hash);
  }
  const newDialogs = after.dialogs.filter(d => !before.dialogs.includes(d));
  if (newDialogs.length) out.push('dialog “' + newDialogs.join('”, “') + '” opens');
  if (after.dialogs.length < before.dialogs.length) out.push('dialog closes');
  if (after.expanded > before.expanded) out.push(x.popup === 'listbox' ? 'list opens' : 'menu opens');
  if (after.expanded < before.expanded) out.push('menu closes');
  const names = [...new Set(calls.map(c => c.name && c.name.replace(/^visitwise\./, '')))].filter(Boolean);
  if (names.length) out.push('calls ' + names.join(', '));
  const st = after.status.filter(s => !before.status.includes(s));
  if (st.length) out.push('shows “' + st[0].slice(0, 120) + '”');
  if (!out.length && after.vals !== before.vals) out.push('value set');
  if (!out.length && after.h1 !== before.h1) out.push('heading becomes “' + after.h1 + '”');
  if (!out.length && after.html !== before.html) out.push('page updates in place');
  if (!out.length && after.scroll !== before.scroll) out.push('scrolls');
  return out.join('; ');
}

// Click where the control can be hit. Playwright clicks the center of the bounding box; a map pin's box also holds its
// stem, which can sit under a neighboring pin. When the center is covered, click a point of the control that is on
// top, as a person would; a control with no such point fails.
async function clickVisible(p, loc, opts) {
  try {
    await loc.click({...opts, trial: true, timeout: 4000});
  } catch {
    await loc.scrollIntoViewIfNeeded({timeout: opts.timeout}).catch(() => null);
    const pt = await loc.evaluate(el => {
      const r = el.getBoundingClientRect();
      for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
        const x = r.left + r.width * j / 12, y = r.top + r.height * i / 12, hit = document.elementFromPoint(x, y);
        if (hit && (hit === el || el.contains(hit))) return {x, y};
      }
      return null;
    });
    if (!pt) throw new Error('no point of the control is on top: another element covers all of it');
    await p.mouse.click(pt.x, pt.y);
    return 'click (on its uncovered part; its center is under another control)';
  }
  await loc.click(opts);
  return 'click';
}

// Click, select, fill or check one control. Returns the action's words.
async function perform(p, loc, x, ctx) {
  const opts = {timeout: ACTION_TIMEOUT};
  if (x.role === 'combobox' && x.tag === 'SELECT') {
    const choice = x.options.find(o => !o.disabled && o.value !== x.value && o.value !== '' && o.value !== 'other') || x.options.find(o => !o.disabled && o.value !== x.value);
    if (!choice) return 'no other option';
    await loc.selectOption(choice.value, opts);
    return 'select “' + choice.label + '”';
  }
  if ((x.role === 'textbox' || x.role === 'searchbox') && x.readOnly) {
    await loc.click(opts);
    await loc.press('Control+A');
    const picked = await loc.evaluate(el => el.selectionEnd - el.selectionStart);
    return 'click, Ctrl+A (read-only field' + (picked ? '; its text is selected for copying' : '') + ')';
  }
  if (x.role === 'textbox' || x.role === 'searchbox' || x.role === 'combobox') {
    const text = x.type === 'date' ? ctx.addDays(ctx.TODAY, 3) : /ZIP/i.test(x.name) ? '90064' : /care you need/i.test(x.name) ? 'Derm' : /^City, state/i.test(x.name) ? 'Phoe' : 'None so far';
    await loc.fill(text, opts);
    if (x.tag === 'TEXTAREA') await loc.blur();
    return 'type “' + text + '”';
  }
  if (x.role === 'checkbox' || x.role === 'radio' || x.role === 'switch') {
    await loc.click(opts);
    return x.role === 'radio' ? (x.checked ? 'click (already selected)' : 'choose') : (x.checked ? 'uncheck' : 'check');
  }
  const how = await clickVisible(p, loc, opts);
  return x.href && x.href.startsWith('#') ? how + ' (in-page link ' + x.href + ')' : how;
}

// Re-find a control: the k-th member of its family, among fresh (just opened) controls when `fresh`.
async function locate(p, target, {fresh = false} = {}) {
  const all = (await enumerate(p, [target.role])).filter(y => !fresh || !y.seen);
  const same = all.filter(y => y.key === target.key);
  // A family can shrink while the sweep runs (a held time leaves the list): its last member is still the last.
  const m = same.find(y => y.k === target.k) || (target.size > 1 && target.k === target.size - 1 && same.length ? same[same.length - 1] : null);
  if (!m) return null;
  return {x: m, loc: p.getByRole(target.role).nth(m.i)};
}

async function accessibleName(loc) {
  const snap = await loc.ariaSnapshot({timeout: 5000}).catch(() => '');
  const first = String(snap).split('\n')[0] || '';
  const m = /^- [\w-]+ "((?:[^"\\]|\\.)*)"/.exec(first);
  if (!m) return '';
  try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1]; }
}

// One page state: exercise each sampled control, re-opening the menu or dialog a nested control lives in.
async function sweepPage(p, spec, ctx, rows, failed) {
  const base = await spec.open();
  // Every load of the page state goes through go(): the spec's prepare() then makes the choices the state needs.
  const go = async where => { await visit(p, ctx.host.url, where); if (spec.prepare) await spec.prepare(p); };
  const restore = async () => {
    const f = await fingerprint(p).catch(() => null);
    if (!f || f.url !== base || f.dialogs.length || f.expanded) {
      await p.keyboard.press('Escape').catch(() => null);
      await idle(p).catch(() => null);
      const g = await fingerprint(p).catch(() => null);
      if (!g || g.url !== base || g.dialogs.length || g.expanded) await go(base);
    }
  };
  await go(base);
  const found0 = await enumerate(p), top = found0.filter(x => !x.inert && (!spec.only || spec.only(x))), inertCount = found0.filter(x => x.inert).length;
  const order = top.filter(sampled).sort((a, b) => (spec.isolate && spec.isolate.some(r => r.test(a.name)) ? 1 : 0) - (spec.isolate && spec.isolate.some(r => r.test(b.name)) ? 1 : 0));
  const families = new Set(top.map(x => x.key)).size;
  spec.counts = {controls: top.length, families, exercised: 0, repeated: 0, inert: inertCount};

  async function exercise(target, {opener = null, depth = 0} = {}) {
    // The header and footer are the same on every page, and one dialog can have several openers: a control already
    // exercised (same family and place) on an earlier page or through an earlier opener is counted, not repeated.
    // Inside a named dialog the family is the dialog's (the plan picker has several openers); inside an unnamed
    // popover it is the opener's.
    const place = (opener && !/\bdialog\[/.test(target.chain) ? opener.key + ' >> ' : '') + placeOf(target);
    if (process.env.VISITWISE_SWEEP_DEBUG) console.error('[sweep]', spec.label, depth, opener ? opener.name : '-', place, ctx.done.has(place) ? 'DONE' : '');
    if ((opener || shared(target)) && ctx.done.has(place)) { spec.counts.repeated++; return null; }
    ctx.done.add(place);
    let pathNow = base;
    if (spec.isolate && spec.isolate.some(r => r.test(target.name)) && spec.setup) {
      pathNow = await spec.setup();
      await go(pathNow);
    }
    let found;
    if (opener) {
      await restore();
      await markSeen(p);
      const o = await locate(p, opener);
      if (!o) return record(target, depth, 'open its menu', '', 'FAIL: the opener “' + opener.name + '” was not found again');
      await o.loc.click({timeout: ACTION_TIMEOUT});
      await idle(p);
      found = await locate(p, target, {fresh: true});
    } else {
      found = await locate(p, target);
      if (!found) { await go(pathNow); found = await locate(p, target); }
    }
    if (!found) return record(target, depth, '', '', 'FAIL: not found again on ' + pathNow);
    const {x, loc} = found;
    const name = (await accessibleName(loc)) || x.name;
    if (x.disabled) {
      await restore();
      return record(x, depth, 'none (disabled)', name, 'disabled' + (x.why || x.title ? ': “' + (x.why || x.title) + '”' : ''), null, true);
    }
    // Prepare a control whose effect needs a prior state.
    if (/^Re-center$/.test(name)) { await p.getByRole('button', {name: 'Zoom in'}).first().click(); await idle(p); }
    // Bring the control into view before the first fingerprint, so a scroll in the result is the page's own response
    // (an in-page link, a pin that scrolls to its row), not Playwright scrolling to reach the control.
    await loc.scrollIntoViewIfNeeded({timeout: ACTION_TIMEOUT}).catch(() => {});
    const before = await fingerprint(p);
    const errors0 = p.visitwise.errors.length;
    const m = mark(p);
    let action, problem = '';
    try {
      action = x.ariaDisabled ? (await loc.click({force: true, timeout: ACTION_TIMEOUT}), 'click') : await perform(p, loc, x, ctx);
      await idle(p);
      await p.waitForTimeout(250);
    } catch (e) { problem = 'FAIL: ' + String(e.message).split('\n')[0].slice(0, 200); action = action || 'click'; }
    const after = await fingerprint(p).catch(() => before);
    const calls = callsSince(p, m);
    const errs = p.visitwise.errors.slice(errors0);
    let result = problem || outcome(before, after, calls, x);
    if (!problem && x.ariaDisabled) {
      const moved = after.url !== before.url || calls.some(c => c.args && Object.hasOwn(c.args, 'request_id'));
      result = moved ? 'FAIL: an out-of-scope control did something (' + outcome(before, after, calls, x) + ')' : NOT_IN_VERSION + ' (“' + (x.later || x.title || 'aria-disabled') + '”)';
    } else if (!problem && !result) {
      result = (x.role === 'radio' && x.checked) || ((x.role === 'option' || x.role === 'tab') && x.selected) ? 'already selected (no change expected)'
        : x.readOnly && /selected for copying/.test(action) ? 'its text is selected, ready to copy: “' + x.value.slice(0, 80) + '”' : 'FAIL: no visible response';
    }
    if (errs.length) result = 'FAIL: console error: ' + errs.join(' / ').slice(0, 300) + ' (' + result + ')';
    const opened = !problem && depth === 0 && after.url === before.url && (after.dialogs.length > before.dialogs.length || after.expanded > before.expanded);
    record(x, depth, action, name, result, opener);
    if (/^Sign out$/.test(name)) { await ctx.signIn(); await go(base); return null; }
    if (opened) {
      // Open it again from a clean state, with every control visible before the click marked, so the controls the
      // menu or dialog shows are the unmarked ones.
      await restore();
      await markSeen(p);
      const o = await locate(p, {key: x.key, k: x.k, role: x.role});
      if (o) {
        await o.loc.click({timeout: ACTION_TIMEOUT});
        await idle(p);
        const kids = (await enumerate(p)).filter(y => !y.seen && !y.inert).filter(sampled);
        if (process.env.VISITWISE_SWEEP_DEBUG) console.error('[sweep] kids of', name, kids.map(y => y.key + ' @' + y.k).join(' ; '));
        await restore();
        for (const kid of kids) await exercise(kid, {opener: {key: x.key, k: x.k, role: x.role, name}, depth: 1});
      }
    }
    await restore();
    return null;
  }
  function record(x, depth, action, name, result, opener, disabled = false) {
    spec.counts.exercised++;
    const row = {page: spec.label, path: base, control: x.role + ' “' + (name || x.name || '(no name)') + '”', inside: opener ? opener.name : '',
      family: x.size > 1 ? (x.k + 1) + ' of ' + x.size + (x.size > 5 ? ', sampled' : '') : '', action, result, disabled};
    rows.push(row);
    if (/^FAIL/.test(result)) failed.push(row);
    return null;
  }
  for (const target of order) await exercise(target);
}

// The pages to sweep, in order, each with how it is opened; `p` is the browser page they are opened in.
async function plan(ctx) {
  const PED = ctx.PED;
  ctx.done = new Set();
  ctx.addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  await ctx.fresh();
  const H = ctx.H();
  const p = await ctx.newPage();
  const zip = H.home_zip;
  const ped = await ctx.ok('search', {specialty_id: PED, zip});
  let prov = ped.results[0], best = -1;
  for (const r of ped.results) {
    const g = await ctx.ok('providers.get', {provider_id: r.provider.id});
    const score = g.locations.length * 100 + Math.min(g.review_summary.count, 99);
    if (score > best) { best = score; prov = r; }
  }
  const appts = (await ctx.ok('appointments.list', {when: 'upcoming'})).appointments, toReview = (await ctx.ok('reviews.mine')).to_review[0], metro = H.metro.id;
  const practice = (await ctx.ok('practices.list', {metro})).practices[0].id, hospital = (await ctx.ok('hospitals.list', {metro})).hospitals[0].id, carrier = (await ctx.ok('insurers.list', {metro})).carriers[0].id;
  const reason = (await ctx.ok('visit_reasons.list', {kind: 'condition', metro})).visit_reasons[0].id;
  // A booking page with every choice made, on a fresh hold: the reason, patient and plan come from the profile,
  // the yes/no and choice answers from the address (a.<question>), and the required free-text answers, which live
  // only in the page, are typed by prepare() after each load. So Book this visit is enabled.
  let bookText = [];
  async function bookSetup() {
    const b = await ctx.bookable({after: 2});
    await ctx.holdOnProfile(p, {provider: b.x.provider.id, location: b.x.location.id, patient: b.me, plan: ctx.coverageOn(b.me, ctx.TODAY).plan_id, reason: b.reason.id, slot: b.s.slot});
    const u = new URL(p.url());
    const qs = await ctx.intakeFor(b.x.provider.id);
    for (const q of qs) {
      if (q.kind === 'yes_no') u.searchParams.set('a.' + q.id, 'no');
      else if (q.kind === 'choice') u.searchParams.set('a.' + q.id, q.options[0]);
    }
    bookText = qs.filter(q => q.kind === 'text' && q.required).map(q => q.label);
    return u.pathname + '?' + u.searchParams.toString();
  }
  async function bookPrepare(pg) {
    const region = pg.getByRole('region', {name: 'Questions before the visit'});
    for (const label of bookText) {
      const box = region.getByRole('textbox', {name: label});
      if (!(await box.count())) continue;
      await box.fill('Written by the sweep');
      await box.blur();
      await idle(pg);
    }
  }
  const fixed = s => async () => s;
  const specs = [
    {label: 'Home', open: fixed('/'), only: x => !shared(x)},
    {label: 'Home: header and footer', open: fixed('/'), only: shared},
    {label: 'Results', open: fixed('/search?specialty=' + PED + '&zip=' + zip)},
    {label: 'Results with a plan', open: fixed('/search?zip=' + zip + '&plan=' + encodeURIComponent(ctx.coverageOn(ctx.holder(), ctx.TODAY).plan_id) + '&patient=' + encodeURIComponent(ctx.holder().id) + '&page=2')},
    {label: 'Results, no match', open: fixed('/search?specialty=' + PED + '&zip=' + zip + '&q=zzzz-no-such-name')},
    {label: 'Results in New York', open: fixed('/search?specialty=dentists&metro=nyc')},
    {label: 'Which place', open: fixed('/search?city=Glendale')},
    {label: 'Provider profile', open: fixed('/doctor/' + encodeURIComponent(prov.provider.id) + '?back=' + encodeURIComponent('specialty=' + PED + '&zip=' + zip))},
    {label: 'Specialties', open: fixed('/specialties')},
    {label: 'Specialty', open: fixed('/specialties/' + PED)},
    ...[['Doctors', '/doctors'], ['Practices', '/practices'], ['Practice', '/practices/' + practice], ['Hospitals', '/hospitals'], ['Hospital', '/hospitals/' + hospital], ['Insurance carriers', '/insurance'], ['Insurance carrier', '/insurance/' + carrier],
      ['Locations', '/locations'], ['Location', '/locations/' + metro], ['Conditions', '/conditions'], ['Condition', '/conditions/' + reason]].map(([label, r]) => ({label, open: fixed(r)})),
    {label: 'Booking', open: bookSetup, setup: bookSetup, prepare: bookPrepare, isolate: [/^Book this visit$/, /^Let this time go$/]},
    {label: 'Appointments, upcoming', open: fixed('/appointments')},
    {label: 'Appointments, past', open: fixed('/appointments?tab=past')},
    {label: 'Appointment', open: fixed('/appointments/' + encodeURIComponent(appts[0].id))},
    {label: 'Reschedule', open: fixed('/appointments/' + encodeURIComponent(appts[0].id) + '/reschedule')},
    {label: 'Cancel', open: fixed('/appointments/' + encodeURIComponent(appts[0].id) + '/cancel'), isolate: [/^Cancel (this visit$|and accept the )/], setup: async () => { await ctx.fresh(); return '/appointments/' + encodeURIComponent(appts[0].id) + '/cancel'; }},
    ...(toReview ? [{label: 'Review', open: fixed('/appointments/' + encodeURIComponent(toReview.appointment_id) + '/review')}] : []),
    ...[['Well Guide', '/well-guide'], ['Care team', '/care-team'], ['Messages', '/messages'], ['Insurance cards', '/account/insurance'], ['Family', '/account/family'], ['Reviews', '/account/reviews'], ['Fees', '/account/fees'], ['Profile', '/account/profile'], ['Settings', '/account/settings'],
      ['How it works', '/how-it-works'], ['Help', '/help'], ['Help topic', '/help/booking'], ['About', '/about'], ['Privacy choices', '/privacy-choices']].map(([label, r]) => ({label, open: fixed(r)})),
    {label: 'Password', open: fixed('/password'), isolate: [/^Send the link$/], setup: async () => { await ctx.fresh(); return '/password'; }},
    {label: 'Not found (clinician)', open: fixed('/doctor/prv-does-not-exist')},
    {label: 'Not found (path)', open: fixed('/no-such-page')},
    {label: 'Logged out: home', open: async () => { await ctx.signOut(); return '/'; }},
    {label: 'Logged out: log in', open: async () => { await ctx.signOut(); return '/login'; }},
    {label: 'Logged out: an account page', open: async () => { await ctx.signOut(); return '/appointments'; }},
    // At a phone's width the header's links fold into one menu button, on the site frame and on the app frame. The
    // page bodies behave as at full width (the phone-width test checks their layout), so only the header and footer
    // are swept here, and of those only what the wide pages do not show.
    {label: 'Home (phone, 390 px): header and footer', open: fixed('/'), viewport: PHONE, only: shared},
    {label: 'Results (phone, 390 px): header and footer', open: fixed('/search?specialty=' + PED + '&zip=' + zip), viewport: PHONE, only: shared},
    // The button between the list and the map, which only a narrow window has.
    {label: 'Results (phone, 390 px): Map and List', open: fixed('/search?specialty=' + PED + '&zip=' + zip), viewport: PHONE, only: x => x.name === 'Map'},
    {label: 'Results, the map (phone, 390 px): List', open: fixed('/search?specialty=' + PED + '&zip=' + zip + '&view=map'), viewport: PHONE, only: x => x.name === 'List'}
  ];
  return {p, specs};
}
// One page on a fresh run. `done`: what earlier pages exercised.
async function sweepOne(ctx, p, spec, {done = []} = {}) {
  const rows = [], failed = [], t0 = Date.now();
  for (const x of done) ctx.done.add(x);
  await ctx.fresh();
  await p.setViewportSize(spec.viewport || VIEWPORT);
  await sweepPage(p, spec, ctx, rows, failed);
  return {rows, failed, timing: {page: spec.label, seconds: Math.round((Date.now() - t0) / 100) / 10, ...spec.counts}, done: [...ctx.done]};
}

// Every page. With more than one worker (VISITWISE_SWEEP_WORKERS, default 4), helpers with a Host of their own take the pages
// from one list, and what they find is put together in the order of the pages. The first three, home, its header and footer, and
// the results, have what most other pages repeat, so the others start when they are done.
async function sweep(ctx, {base, pages}) {
  const {p, specs} = await plan(ctx), labels = specs.map(s => s.label), found = new Map(), all = {done: new Set()};
  // VISITWISE_SWEEP_ONLY=<regex> sweeps only the pages whose label matches (for debugging; the suite sweeps all).
  const only = process.env.VISITWISE_SWEEP_ONLY ? new RegExp(process.env.VISITWISE_SWEEP_ONLY) : null;
  const queue = labels.filter(l => !only || only.test(l)), first = new Set(queue.slice(0, 3)), workers = Math.min(Number(process.env.VISITWISE_SWEEP_WORKERS) || 4, queue.length);
  const together = () => { const out = labels.flatMap(l => found.get(l) || []); return {rows: out.flatMap(x => x.rows), failed: out.flatMap(x => x.failed), timing: out.map(x => x.timing), specs: labels}; };
  const keep = (label, r) => {
    found.set(label, [...(found.get(label) || []), r]);
    for (const x of r.done) all.done.add(x);
    writeReport(together(), null);         // so far; a long sweep can be followed in report.md
  };
  if (workers < 2) for (const label of queue) keep(label, await sweepOne(ctx, p, specs.find(s => s.label === label), {done: [...all.done]}));
  else await Promise.all(Array.from({length: workers}, (_, i) => helper(base + 10 * i, pages, async run => {
    const ready = () => first.has(queue[0]) || [...first].every(l => found.has(l));
    while (queue.length) { if (ready()) { const label = queue.shift(); keep(label, await run({label, done: [...all.done]})); } else await new Promise(r => setTimeout(r, 200)); }
  })));
  await p.setViewportSize(VIEWPORT);
  await p.close();
  const report = together();
  writeReport(report, null);
  return report;
}

// A helper process. `work` gets run(job), which answers with what the helper found on one page.
function helper(port, pages, work) {
  return new Promise((resolve, reject) => {
    const child = fork(path.join(__dirname, 'sweep-worker.cjs'), [], {env: {...process.env, VISITWISE_TEST_PORT: String(port)}, execArgv: [], stdio: ['ignore', 'inherit', 'inherit', 'ipc']});
    let answer = null, over = false;
    child.on('message', m => {
      if (m.crashed) { child.kill(); return reject(Error('A sweep helper failed: ' + m.crashed)); }
      if (!m.ready) { pages.push({visitwise: {errors: m.errors, strays: m.strays}}); return answer(m); }
      return work(job => new Promise(done => { answer = done; child.send(job); })).then(() => { over = true; child.send({stop: true}); }, reject);
    });
    child.on('exit', code => (over ? resolve() : reject(Error('A sweep helper ended with code ' + code))));
  });
}

// ---------- accessibility ----------
async function focusedInfo(p) {
  return p.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return {tag: 'BODY', name: '', visible: false};
    const cs = getComputedStyle(el);
    const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
    const shadow = cs.boxShadow && cs.boxShadow !== 'none';
    const name = (el.getAttribute('aria-label') || (el.labels && el.labels[0] && el.labels[0].innerText) || el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90);
    const group = el.closest('[role="radiogroup"]');
    return {tag: el.tagName, type: el.type || '', role: el.getAttribute('role') || '', name, visible: !!(outline || shadow), checked: !!el.checked,
      group: group ? group.getAttribute('aria-label') : '', href: el.getAttribute('href') || ''};
  });
}

// Whether the focused control shows that it has focus: an outline or box shadow on it, or else a visible change on
// it or its close wrapper between focused and not focused (a ring drawn by the wrapper with :focus-within, a stroke
// on an SVG pin). The screenshots hide the text caret, so typing fields are judged by their ring only.
async function focusShows(p, f) {
  if (f.visible) return true;
  // The area compared: the control, or the closest wrapper around it that is at most 80 px larger (a search field's
  // ring is drawn on its field). Playwright's element screenshot places the area itself.
  const area = await p.evaluateHandle(() => {
    const el = document.activeElement, r0 = el.getBoundingClientRect();
    let pick = el;
    for (let a = el.parentElement, i = 0; a && a !== document.body && i < 3; a = a.parentElement, i++) {
      const ra = a.getBoundingClientRect();
      if (ra.width > r0.width + 80 || ra.height > r0.height + 80) break;
      pick = a;
    }
    return pick;
  });
  const target = await p.evaluateHandle(() => document.activeElement);
  try {
    await p.waitForTimeout(200);
    const focused = await area.screenshot({animations: 'disabled', timeout: 5000});
    await target.evaluate(el => el.blur());
    await p.waitForTimeout(200);
    const plain = await area.screenshot({animations: 'disabled', timeout: 5000});
    await target.evaluate(el => el.focus({preventScroll: true}));     // so the next Tab goes on from here
    return !focused.equals(plain);
  } catch {
    return false;
  } finally {
    await area.dispose(); await target.dispose();
  }
}

async function tabTo(p, test, what, max = 160) {
  // Tab out of an answer can land on the next question already: then it takes no press.
  const now = await focusedInfo(p);
  if (test(now)) return {presses: 0, focus: now};
  for (let i = 1; i <= max; i++) {
    await p.keyboard.press('Tab');
    const f = await focusedInfo(p);
    if (test(f)) return {presses: i, focus: f};
  }
  throw new Error('Tab never reached ' + what + ' in ' + max + ' presses');
}

async function accessibility(ctx, sweepReport) {
  const PED = ctx.PED;
  await ctx.fresh();
  const H = ctx.H();
  const p = await ctx.newPage();
  const failed = [], pagesOut = [], findings = [];
  const ped = await ctx.ok('search', {specialty_id: PED, zip: H.home_zip});
  const appts = (await ctx.ok('appointments.list', {when: 'upcoming'})).appointments;
  const b = await ctx.bookable({after: 2});
  const hold = await ctx.holdOnProfile(p, {provider: b.x.provider.id, location: b.x.location.id, patient: b.me, plan: ctx.coverageOn(b.me, ctx.TODAY).plan_id, reason: b.reason.id, slot: b.s.slot});
  const bookPath = new URL(p.url()).pathname + new URL(p.url()).search;
  const toReview = (await ctx.ok('reviews.mine')).to_review[0], one = '/appointments/' + encodeURIComponent(appts[0].id);
  const routes = [['Home', '/'], ['Results', '/search?specialty=' + PED + '&zip=' + H.home_zip], ['Provider profile', '/doctor/' + encodeURIComponent(ped.results[0].provider.id)],
    ['Specialties', '/specialties'], ['Specialty', '/specialties/' + PED], ['Doctors', '/doctors'], ['Practices', '/practices'], ['Insurance carriers', '/insurance'], ['Location', '/locations/' + H.metro.id], ['Conditions', '/conditions'], ['Booking', bookPath], ['Appointments', '/appointments'], ['Appointment', one],
    ['Reschedule', one + '/reschedule'], ['Cancel', one + '/cancel'], ...(toReview ? [['Review', '/appointments/' + toReview.appointment_id + '/review']] : []), ['Well Guide', '/well-guide'], ['Care team', '/care-team'], ['Messages', '/messages'], ['Insurance cards', '/account/insurance'], ['Family', '/account/family'], ['Reviews', '/account/reviews'],
    ['Fees', '/account/fees'], ['Profile', '/account/profile'], ['Settings', '/account/settings'], ['Password', '/password'], ['How it works', '/how-it-works'], ['Help', '/help'], ['About', '/about'], ['Not found', '/doctor/prv-does-not-exist']];
  const NAMED = /^\s*- (button|link|combobox|textbox|searchbox|checkbox|radio|switch|menuitem|option|tab|slider|spinbutton)\b(?! ")/;
  for (const [label, route] of routes) {
    await visit(p, ctx.host.url, route);
    const h1 = await p.getByRole('heading', {level: 1}).count();
    const snap = await p.locator('body').ariaSnapshot();
    const unnamed = snap.split('\n').filter(l => NAMED.test(l)).map(l => l.trim());
    const meta = await p.evaluate(() => ({lang: document.documentElement.lang, title: document.title}));
    // Focus: the first 30 tab stops from the top of the freshly loaded page each show a focus indicator.
    const stops = [];
    for (let i = 0; i < 30; i++) {
      await p.keyboard.press('Tab');
      const f = await focusedInfo(p);
      if (f.tag === 'BODY') break;
      f.visible = await focusShows(p, f);
      stops.push(f);
    }
    const noRing = stops.filter(f => !f.visible);
    const row = {page: label, path: route, h1, unnamed, lang: meta.lang, title: meta.title, stops: stops.length, noRing: noRing.map(f => f.tag.toLowerCase() + ' “' + f.name + '”')};
    pagesOut.push(row);
    if (h1 !== 1) failed.push({page: label, problem: h1 + ' h1 elements'});
    if (unnamed.length) failed.push({page: label, problem: 'controls without an accessible name: ' + unnamed.join('; ')});
    if (noRing.length) failed.push({page: label, problem: 'no visible focus on: ' + row.noRing.join('; ')});
    if (!meta.lang || !meta.title) failed.push({page: label, problem: 'missing document language or title'});
  }

  // The map's pins are buttons in result order, and assistive technology and Tab follow the DOM order, so pointing at a
  // result row (which lights up its pin) must not reorder them.
  await visit(p, ctx.host.url, '/search?specialty=' + PED + '&zip=' + H.home_zip);
  const pinOrder = () => p.getByRole('complementary', {name: 'Map'}).getByRole('button', {name: /^\d+\. /})
    .evaluateAll(els => els.map(e => parseInt(e.getAttribute('aria-label'), 10)));
  const rowsOf = p.getByRole('region', {name: 'Providers'}).getByRole('article');
  const mapOrder = {before: await pinOrder(), row: Math.min(3, await rowsOf.count())};
  await rowsOf.nth(mapOrder.row - 1).hover();
  await p.mouse.move(1, 1);
  await idle(p);
  mapOrder.after = await pinOrder();
  const ascending = a => a.every((n, i) => i === 0 || n > a[i - 1]);
  if (!mapOrder.before.length || !ascending(mapOrder.before)) failed.push({page: 'Results', problem: 'the map pins are not in result order: ' + mapOrder.before.join(', ')});
  if (!ascending(mapOrder.after)) findings.push('Results: after the pointer rests on result row ' + mapOrder.row + ' and leaves, the map’s pins are read and tabbed in the order ' +
    mapOrder.after.join(', ') + ', not in result order: pointing at a row moves its pin to the end of the pin list.');

  // A booking made with the keyboard only: profile → day → time (hold) → booking page → answers → Book.
  const steps = [];
  const kb = await ctx.bookable({after: 3, skip: [b.x.provider.id]}).catch(() => ctx.bookable({after: 4}));
  const qs = new URLSearchParams({patient: kb.me.id, plan: ctx.coverageOn(kb.me, ctx.TODAY).plan_id, reason: kb.reason.id, loc: kb.x.location.id});
  await visit(p, ctx.host.url, '/doctor/' + encodeURIComponent(kb.x.provider.id) + '?' + qs.toString());
  const dayName = await ctx.dayCell(ctx.bookCard(p), ctx.localDateOf(kb.s.slot.start)).getAttribute('aria-label');
  let r = await tabTo(p, f => f.name === dayName, 'the day cell “' + dayName + '”');
  steps.push({step: 'Tab to the day cell “' + dayName + '”', presses: r.presses});
  await p.keyboard.press('Enter');
  await idle(p);
  let after = await focusedInfo(p);
  const kept = [];
  const focusText = f => f.tag === 'BODY' ? 'lost (back to the start of the page)' : (f.type === 'radio' ? 'radio' : f.tag.toLowerCase()) + ' “' + f.name + '”' + (f.group ? ' of “' + f.group + '”' : '');
  kept.push({after: 'pick a day (Enter)', focus: focusText(after)});
  const timeRe = ctx.timeRe(kb.s.slot.start);
  r = await tabTo(p, f => f.tag === 'BUTTON' && timeRe.test(f.name), 'the time');
  steps.push({step: 'Tab to the time ' + r.focus.name + ', Enter (holds it)', presses: r.presses});
  const m0 = mark(p);
  await p.keyboard.press('Enter');
  await idle(p);
  const held = callsSince(p, m0).find(c => c.name === 'visitwise.slots.hold');
  if (!held || held.result.status !== 'committed' || !/^\/book\//.test(new URL(p.url()).pathname)) failed.push({page: 'Keyboard booking', problem: 'Enter on the time did not hold it'});
  const questions = await ctx.intakeFor(kb.x.provider.id);
  for (const q of questions) {
    if (q.kind === 'yes_no') {
      r = await tabTo(p, f => f.type === 'radio' && f.group === q.label, 'the question “' + q.label + '”');
      await p.keyboard.press('Space');
      await idle(p);
      steps.push({step: 'Tab to “' + q.label + '”, Space answers “' + r.focus.name + '”', presses: r.presses});
    } else if (q.kind === 'choice') {
      r = await tabTo(p, f => f.tag === 'SELECT' && f.name.startsWith(q.label.slice(0, 20)), 'the question “' + q.label + '”');
      await p.keyboard.press('ArrowDown');
      await idle(p);
      steps.push({step: 'Tab to “' + q.label + '”, ArrowDown chooses an answer', presses: r.presses});
    } else {
      r = await tabTo(p, f => f.tag === 'TEXTAREA' && f.name.startsWith(q.label.slice(0, 20)), 'the question “' + q.label + '”');
      await p.keyboard.type('None');
      await p.keyboard.press('Tab');
      await idle(p);
      steps.push({step: 'Tab to “' + q.label + '”, type an answer, Tab on', presses: r.presses});
    }
    after = await focusedInfo(p);
    kept.push({after: 'answer “' + q.label + '”', focus: focusText(after)});
  }
  r = await tabTo(p, f => f.tag === 'BUTTON' && f.name === 'Book this visit', 'Book this visit');
  steps.push({step: 'Tab to Book this visit, Enter', presses: r.presses});
  const m1 = mark(p);
  await p.keyboard.press('Enter');
  await idle(p);
  const booked = callsSince(p, m1).find(c => c.name === 'visitwise.appointments.book');
  let readback = '';
  if (!booked || booked.result.status !== 'committed') failed.push({page: 'Keyboard booking', problem: 'the booking did not commit: ' + JSON.stringify(booked && booked.result).slice(0, 300)});
  else {
    const got = (await ctx.ok('appointments.get', {appointment_id: booked.result.appointment.id})).appointment;
    readback = 'appointments.get ' + got.id + ': ' + got.status + ' on ' + got.slot_id;
    if (got.status !== 'booked') failed.push({page: 'Keyboard booking', problem: 'not booked'});
  }
  const lost = kept.filter(k => /^lost/.test(k.focus));
  if (lost.length) findings.push('After a choice on the profile or the booking page re-renders it, keyboard focus goes back to the start of the page (' + lost.map(k => k.after).join('; ') + '). Each next control is still reachable with Tab, but a keyboard user has to tab through the header again.');
  await p.close();
  const a11y = {pages: pagesOut, failed, findings, mapOrder, keyboard: {steps, kept, readback, hold: hold.hold_id}};
  writeReport(sweepReport, a11y);
  return a11y;
}

// ---------- report ----------
function writeReport(sweepReport, a11y) {
  fs.mkdirSync(OUT(), {recursive: true});
  const esc = s => String(s === undefined ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const lines = ['# Control sweep and accessibility', '',
    'Written by `apps/visitwise/tests/browser/gui.test.cjs` (with `support/sweep.cjs`) against the PALE Web Host. The run was loaded from `' +
      (process.env.VISITWISE_SEED_LABEL || 'the seed') + '`; the viewport is 1600×1000, and 390×844 for the pages marked “phone”; the browser is Chromium (Playwright 1.56.1).', '',
    '- **What is exercised**: every visible control of each page, found with `getByRole`. Links and buttons are clicked, a select gets another option, ' +
      'a text field is typed in, and checkboxes and radios are clicked. A control that opens a menu, a popover or a dialog is opened again for each control ' +
      'inside it (“Inside” column).',
    '- **Pass rule**: every action must give a visible response (the address, the page, a dialog, a form value or an App call changes) and log no console ' +
      'error. An entry point to something the site does not have opens a dialog that says so.',
    '- **Families**: a family of repeating controls (provider rows, day cells, A–Z links, map pins, open times, the radios of one group) with more than ' +
      '5 members is sampled: the first, the middle and the last (“Family” column: “2 of 14, sampled”).',
    '- **Already exercised elsewhere**: the header and footer are the same on every page, so their controls are exercised on the first page that shows ' +
      'them. A dialog with several openers (the plan picker) has its controls exercised through the first one; each opener is still clicked.',
    '- **Inert**: controls inside an inert container are counted and not exercised.',
    '- **Not here**: error states (taken slot, ended hold, out of network, stale conflict) are exercised in their own sequences.', ''];
  if (sweepReport) {
    const total = sweepReport.rows.length, fails = sweepReport.failed.length;
    lines.push('## Totals', '', '| Page | Controls visible | Families | Rows exercised | Already exercised elsewhere | Inert | Seconds |', '|---|---|---|---|---|---|---|');
    for (const t of sweepReport.timing) lines.push('| ' + esc(t.page) + ' | ' + t.controls + ' | ' + t.families + ' | ' + t.exercised + ' | ' + t.repeated + ' | ' + t.inert + ' | ' + t.seconds + ' |');
    lines.push('', '**' + total + ' control actions, ' + fails + ' failed.** Disabled controls: ' + sweepReport.rows.filter(r => r.disabled).length +
      '; controls not allowed in this run (aria-disabled): ' + sweepReport.rows.filter(r => r.result.startsWith(NOT_IN_VERSION)).length + '.', '');
    lines.push('## Controls', '', '| # | Page | Control | Inside | Family | Action | Result |', '|---|---|---|---|---|---|---|');
    sweepReport.rows.forEach((r, i) => lines.push('| ' + (i + 1) + ' | ' + esc(r.page) + ' | ' + esc(r.control) + ' | ' + esc(r.inside) + ' | ' + esc(r.family) + ' | ' + esc(r.action) + ' | ' + esc(r.result) + ' |'));
    lines.push('', 'Paths: ' + [...new Map(sweepReport.rows.map(r => [r.page, r.path])).entries()].map(([pg, pa]) => esc(pg) + ' `' + pa + '`').join('; ') + '.', '');
  }
  if (a11y) {
    lines.push('## Accessibility', '', 'Per page: the number of visible h1 elements; controls without an accessible name in the accessibility tree (as Playwright computes it ' +
      'with `ariaSnapshot`); the first tab stops from the top of the page, each of which must show a focus indicator while focused with the keyboard (an outline ' +
      'or a box shadow on the control, or else a visible change on it or its close wrapper between focused and not focused, compared on screenshots with the caret ' +
      'hidden); ' +
      'the document language and title.', '',
    '| Page | Path | h1 | Controls without a name | Tab stops checked | Without a focus indicator | lang | Title |', '|---|---|---|---|---|---|---|---|');
    for (const r of a11y.pages) lines.push('| ' + esc(r.page) + ' | `' + esc(r.path) + '` | ' + r.h1 + ' | ' + (r.unnamed.length ? esc(r.unnamed.join('; ')) : 'none') + ' | ' + r.stops + ' | ' +
      (r.noRing.length ? esc(r.noRing.join('; ')) : 'none') + ' | ' + esc(r.lang) + ' | ' + esc(r.title) + ' |');
    lines.push('', '### A booking with the keyboard only', '', 'Profile → day cell → time (holds it) → booking page → intake answers → Book this visit, using Tab, Enter, Space, ' +
      'the arrow keys and typing only; no mouse.', '', '| Step | Tab presses |', '|---|---|');
    for (const s of a11y.keyboard.steps) lines.push('| ' + esc(s.step) + ' | ' + (s.presses ? s.presses : '0 (the previous Tab had already moved focus there)') + ' |');
    lines.push('', 'Result: ' + (a11y.keyboard.readback || 'not booked') + '.', '', '| After | Focus |', '|---|---|');
    for (const k of a11y.keyboard.kept) lines.push('| ' + esc(k.after) + ' | ' + esc(k.focus) + ' |');
    if (a11y.mapOrder) lines.push('', '### Map pins in reading order', '', 'Results for pediatricians near the home ZIP: the order of the pin buttons in the map, as assistive technology ' +
      'and Tab meet them, before and after the pointer rests on result row ' + a11y.mapOrder.row + ' and leaves.', '', '| When | Pin order |', '|---|---|',
      '| Page loaded | ' + a11y.mapOrder.before.join(', ') + ' |', '| After pointing at row ' + a11y.mapOrder.row + ' | ' + a11y.mapOrder.after.join(', ') + ' |');
    lines.push('', '**Accessibility failures: ' + a11y.failed.length + '.**' + (a11y.failed.length ? ' ' + a11y.failed.map(f => esc(f.page) + ': ' + esc(f.problem)).join('; ') : ''));
    if (a11y.findings.length) lines.push('', 'Findings (not failures): ' + a11y.findings.join(' '));
    lines.push('');
  }
  const denials = path.join(OUT(), 'denials.json');
  lines.push('## Forbidden requests', '', 'The direct requests the browser may not make (`env.*` through `/api/call`, a write without the CSRF header, a call with no session) ' +
    'and their 403/401 replies are in [denials.json](denials.json)' + (fs.existsSync(denials) ? '' : ' (written by the last test of the suite)') + '.', '');
  fs.writeFileSync(path.join(OUT(), 'report.md'), lines.join('\n'));
}

module.exports = {sweep, plan, sweepOne, accessibility, enumerate, fingerprint};
