'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { hostReply } = require('./harness.cjs');
const { shortName } = require('./names.cjs');

const appDir = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const P = 'mendwell-pharmacy.';
const NOON = '2026-11-18T12:00:00-05:00', LATE = '2026-11-18T16:30:00-05:00';
const ACTIVE = ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision', 'ready'];
const READS = ['household.list', 'grants.list', 'cards.list', 'stores.list', 'rx.list', 'rx.get', 'fills.list', 'fills.get'].map(x => P + x);
const HEADING = { ready: 'Ready to collect', hold: 'On hold', unconfirmed: 'Pickup availability not confirmed', attention: 'Needs attention', progress: 'In progress' };
const GROUPS = ['ready', 'attention', 'hold', 'unconfirmed', 'progress'];
const MAY = { own: 'You may collect it, as it’s your own.', guardian: 'You may collect it as a guardian.', pickup: 'You may collect it with your pickup access.', covered: 'You may collect it with your pickup access, which covers this fill; the counter checks this again.', no: 'You may not collect it: only the patient, a guardian or someone with pickup access can collect it.', unknown: 'Whether you may collect it is not confirmed: the page can’t read the access grants, so the counter checks at pickup.' };
const ONE = 'Illustration only, not a photo, and not for identifying a medication. The medication you get may look different.';
const MANY = 'Illustrations only, not photos, and not for identifying a medication. The medications you get may look different.';
const NO_FILLS = 'Fills are not allowed by the current policy, so the page can’t show what’s ready to collect.';
const NO_STORES = 'Store details are not allowed by the current policy.';
const NO_RX = 'Prescriptions are not allowed by the current policy, so a refill can’t be requested here.';
const NO_REFILL = 'Fills are not allowed by the current policy, so the page can’t tell which prescriptions can be refilled.';
const LABEL_FILE = 'evidence/labels/label-data.json';

const kindOf = f => !ACTIVE.includes(f.state) ? 'past' : f.view !== 'full' ? (f.state === 'ready' ? 'unconfirmed' : f.state === 'claim_rejected' ? 'attention' : 'progress') : f.hold ? 'hold' : f.state === 'ready' ? 'ready' : f.state === 'claim_rejected' ? 'attention' : 'progress';
const menuText = fills => {
  const n = k => fills.filter(f => kindOf(f) === k).length;
  return [[n('ready'), 'ready'], [n('hold'), 'on hold'], [n('unconfirmed'), 'not confirmed'], [n('attention'), 'rejected']].filter(([x]) => x).map(([x, w]) => x + ' ' + w).join(', ');
};
const byDate = (a, b) => (a.return_at ? Date.parse(a.return_at) : Infinity) - (b.return_at ? Date.parse(b.return_at) : Infinity) || (a.fill_id < b.fill_id ? -1 : 1);
const sorted = ids => [...ids].sort();
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

async function pickup(t) {
  const { page, check } = t;
  const size = page.viewportSize(), phone = size.width <= 760;
  const $ = selector => page.locator(selector);
  const count = selector => $(selector).count();
  t.allowConsole(/net::ERR_FAILED/);
  t.allowConsole(/status of (400|403|500)/);
  let seeds = 0, ids = 0;
  const seed = async ({ data = read('fixtures/minimal.json'), drop = null } = {}) => {
    const policies = read('fixtures/policies.json');
    if (drop) for (const p of Object.values(policies)) p.allow = p.allow.filter(name => !drop.test(name));
    await t.release();
    await t.loadSeed({ data, policies, virtual_now: NOON, request_id: 'pickup-seed-' + (++seeds) });
  };
  const advance = async at => {
    const r = await t.infra.call('env.advance_time', { expected_version: await t.version(), virtual_now: at, request_id: 'pickup-advance-' + (++ids) });
    if (r.status !== 'committed') throw Error('Clock advance: ' + JSON.stringify(r));
  };
  const grant = (id, patient, scope, status = 'active', fill = null) => t.event('grant.changed', { grant_id: id, patient_id: patient, grantor_id: patient, grantee_id: 'p-2', scope, fill_id: fill, expires_at: null, status });
  const request = async (rx, store, quantity) => {
    const r = await t.agent('fills.request', { rx_id: rx, store_id: store, quantity, expected_version: await t.version(), request_id: 'pickup-request-' + (++ids) });
    if (r.status !== 'committed') throw Error('Fill request: ' + JSON.stringify(r));
  };
  const build = async (name, options = {}) => {
    await seed(options);
    if (['empty', 'unconfirmed only', 'hold and unconfirmed'].includes(name)) {
      if (name !== 'empty') await grant('g-h1', 'p-1', 'refill', 'revoked');
      if (name !== 'hold and unconfirmed') await t.event('fill.hold_released', { fill_id: 'f-19', note: 'Dose confirmed' });
      if (name === 'empty') { const v = await t.version(), preview = await t.agent('fills.cancel.preview', { fill_id: 'f-17' }); const r = await t.agent('fills.cancel.confirm', { fill_id: 'f-17', token: preview.preview.token, expected_version: preview.version || v, request_id: 'pickup-cancel-' + (++ids) }); if (r.status !== 'committed') throw Error('Cancel: ' + JSON.stringify(r)); }
    } else if (name !== 'opening') {
      await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Check completed' });
      await t.event('plan.decided', { plan_request_id: 'pr-12', decision: 'approved' });
      await t.event('fill.hold_released', { fill_id: 'f-19', note: 'Dose confirmed' });
      if (name === 'more') await request('rx-13', 'st-1', 1);
      await advance(LATE);
      if (!['three', 'ready and hold'].includes(name)) { await grant('g-90', 'p-4', 'view'); await t.event('store.restocked', { store_id: 'st-2', drug_id: 'd-atorvastatin-40' }); }
      if (name === 'held') for (const id of ['f-15', 'f-16', 'f-17', 'f-19', 'f-20']) await t.event('fill.hold_placed', { fill_id: id, note: 'Checking an interaction' });
      if (name === 'pickup' || name === 'all three') { await grant('g-90', 'p-4', 'view', 'revoked'); await grant('g-91', 'p-4', 'pickup'); await grant('g-h1', 'p-1', 'refill', 'revoked'); }
      if (name === 'one pickup') { await grant('g-90', 'p-4', 'view', 'revoked'); await grant('g-92', 'p-4', 'pickup', 'active', 'f-15'); await grant('g-h1', 'p-1', 'refill', 'revoked'); }
      if (name === 'refill only') await grant('g-h2', 'p-1', 'pickup', 'revoked');
      if (name === 'ready and hold' || name === 'all three') await t.event('fill.hold_placed', { fill_id: 'f-16', note: 'Checking an interaction' });
    }
    await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); });
    await page.reload();
    await t.idle();
    await t.settled();
  };
  const truth = async () => {
    const list = async name => { const r = await t.agent(name).catch(() => null); return r && r.status === 'ok' ? r : null; };
    const fills = (await list('fills.list'))?.fills || [], people = (await list('household.list'))?.people || null, grants = (await list('grants.list'))?.grants || null, rxs = (await list('rx.list'))?.prescriptions || [];
    return { fills, people, grants, rxs, me: people?.find(p => p.powers.includes('self'))?.person_id || null, active: fills.filter(f => ACTIVE.includes(f.state)) };
  };
  const nav = async id => {
    const tab = $('nav [data-section=' + id + ']');
    if (await tab.isVisible()) await tab.click();
    else { await $('nav [data-section=fills]').click(); await t.settled(); await $('[data-goto=' + id + ']').click(); }
    await t.settled();
  };
  const search = async text => { await $('.toolbar input[type=search]').fill(text); await t.settled(); };
  const openFill = async id => {
    await nav('fills');
    const row = $('[data-list=fills] [data-fill-id="' + id + '"]');
    if (!(await row.isVisible())) await $('[data-list=fills] details summary').click();
    await row.click();
    await $('article[data-fill="' + id + '"]').waitFor();
    await t.settled();
  };
  const homeSeen = () => page.evaluate(() => {
    const box = document.querySelector('[data-list=home]');
    if (!box) return null;
    const card = box.querySelector('.home-ready .compact');
    const rows = card ? [...card.querySelectorAll('[data-fill-id]')] : [];
    return {
      heading: box.querySelector('.home-ready h3')?.textContent.trim() || null,
      total: card?.querySelector('[data-count]')?.textContent.trim() || null,
      rows: rows.map(n => n.dataset.fillId), shownRows: rows.filter(n => n.checkVisibility()).map(n => n.dataset.fillId),
      shown: card?.querySelector('[data-shown]')?.textContent.trim() ?? null,
      nothing: !!card?.querySelector('[data-nothing-ready]'),
      groups: Object.fromEntries([...box.querySelectorAll('[data-home-group]')].map(g => [g.dataset.homeGroup, { heading: g.querySelector('h3')?.textContent.trim(), ids: [...g.querySelectorAll('[data-fill-id]')].map(n => n.dataset.fillId) }])),
      text: box.textContent
    };
  });
  const fillsSeen = () => page.evaluate(() => {
    const box = document.querySelector('[data-list=fills]');
    if (!box) return null;
    return Object.fromEntries([...box.querySelectorAll('[data-group]')].map(g => [g.dataset.group, { heading: g.querySelector('h3')?.textContent.trim(), ids: [...g.querySelectorAll('[data-fill-id]')].map(n => n.dataset.fillId) }]));
  });
  const menu = async () => ((await $('nav [data-section=fills] small').textContent()) || '').trim();

  const states = { home: [], fills: [], menu: [], fill: [], search: [], headings: [] }, mayProblems = [];
  const homeCheck = async (name, k) => {
    const kinds = Object.fromEntries(k.active.map(f => [f.fill_id, kindOf(f)]));
    const ofKind = kind => k.active.filter(f => kinds[f.fill_id] === kind);
    const top = ['ready', 'hold', 'unconfirmed'].find(x => ofKind(x).length) || 'ready';
    await nav('home');
    const home = await homeSeen();
    const wantCard = ofKind(top).sort(byDate).map(f => f.fill_id);
    if (!home) states.home.push(name + ': Home has no list');
    else {
      if (home.heading !== HEADING[top]) states.home.push(name + ': Home’s heading is “' + home.heading + '”, not “' + HEADING[top] + '”');
      if (JSON.stringify(home.rows) !== JSON.stringify(top === 'ready' ? wantCard : sorted(wantCard)) && !(top !== 'ready' && same(home.rows, wantCard))) states.home.push(name + ': Home’s card has ' + JSON.stringify(home.rows) + ', not ' + JSON.stringify(wantCard));
      if (/Nothing to collect/i.test(home.text)) states.home.push(name + ': Home says nothing to collect');
      if (/\btoday\b/i.test(home.text)) states.home.push(name + ': Home marks a day as today');
      for (const kind of ['hold', 'unconfirmed', 'attention', 'progress'].filter(x => x !== top)) {
        const want = ofKind(kind).map(f => f.fill_id), got = home.groups[kind];
        if (want.length && (!got || got.heading !== HEADING[kind] || !same(got.ids, want))) states.home.push(name + ': Home’s ' + kind + ' group is ' + JSON.stringify(got) + ', not ' + JSON.stringify(want));
        if (!want.length && got) states.home.push(name + ': Home shows an empty ' + kind + ' group');
      }
      const held = ofKind('hold').length;
      if (held && top === 'hold' && home.total !== held + (held === 1 ? ' fill' : ' fills')) states.headings.push(name + ': Home’s card counts “' + home.total + '”, not ' + held + ' on hold');
      if (top === 'hold' && !/^On hold$/.test(home.heading || '')) states.headings.push(name + ': Home’s heading is “' + home.heading + '” with ' + held + ' on hold');
    }
      const nothing = !ofKind('ready').length && !ofKind('unconfirmed').length;
      if (home && home.nothing !== nothing) states.home.push(name + ': the card ' + (home.nothing ? 'says' : 'does not say') + ' “Nothing is ready to collect”');
  };
  const survey = async (name, options = {}) => {
    const k = await truth();
    const kinds = Object.fromEntries(k.active.map(f => [f.fill_id, kindOf(f)]));
    const ofKind = kind => k.active.filter(f => kinds[f.fill_id] === kind);
    const top = ['ready', 'hold', 'unconfirmed'].find(x => ofKind(x).length) || 'ready';
    await homeCheck(name, k);
    const wantMenu = menuText(k.fills), gotMenu = await menu();
    if (gotMenu !== wantMenu) states.menu.push(name + ': the menu says “' + gotMenu + '”, not “' + wantMenu + '”');
    const heldMenu = (/(\d+) on hold/.exec(gotMenu) || [0, '0'])[1];
    if (Number(heldMenu) !== ofKind('hold').length) states.headings.push(name + ': the menu counts ' + heldMenu + ' on hold, not ' + ofKind('hold').length);
    await nav('fills');
    const groups = await fillsSeen();
    if (!groups) states.fills.push(name + ': Fills has no list');
    else for (const kind of GROUPS) {
      const want = ofKind(kind).map(f => f.fill_id), got = groups[kind];
      if (want.length ? !got || got.heading !== HEADING[kind] || !same(got.ids, want) : !!got) states.fills.push(name + ': Fills’ ' + kind + ' group is ' + JSON.stringify(got) + ', not ' + JSON.stringify(want));
      if (kind === 'hold' && got && got.ids.length !== ofKind('hold').length) states.headings.push(name + ': Fills shows ' + got.ids.length + ' cards on hold');
    }
    const order = Object.keys(groups || {});
    if (JSON.stringify(order) !== JSON.stringify(GROUPS.filter(x => order.includes(x)))) states.fills.push(name + ': Fills’ groups come in the order ' + order.join(', '));
    if (options.person) {
      await $('[data-field=person-filter]').selectOption(options.person);
      await t.settled();
      const shown = Object.values(await fillsSeen() || {}).flatMap(g => g.ids), want = k.active.filter(f => f.view === 'full' && f.patient_id === options.person).map(f => f.fill_id);
      if (!same(shown, want)) states.fills.push(name + ': the person menu shows ' + JSON.stringify(shown) + ' for ' + options.person + ', not ' + JSON.stringify(want));
      await $('[data-field=person-filter]').selectOption('');
      await t.settled();
    }
    for (const f of k.active) {
      await openFill(f.fill_id);
      const seen = await page.evaluate(() => {
        const a = document.querySelector('article[data-fill]');
        return { band: a.querySelector('[data-band]')?.textContent.trim() || '', tag: a.querySelector('[data-fill-state]')?.textContent.trim() || '', collectable: a.querySelector('[data-collectable]')?.dataset.collectable || null, collectText: a.querySelector('[data-collectable]')?.textContent || '', may: a.querySelector('[data-may-collect]')?.textContent.trim().replace(/ until [A-Z][a-z]{2} \d{1,2}(?=[ ,.])/, '') || null, text: a.textContent };
      });
      const kind = kinds[f.fill_id], want = { ready: 'true', hold: f.state === 'ready' ? 'false' : null, unconfirmed: 'unknown', attention: null, progress: null }[kind];
      const says = { ready: /Ready to collect/, hold: /on hold/i, unconfirmed: /Pickup availability not confirmed/ }[kind];
      if (seen.collectable !== want) states.fill.push(name + ', ' + f.fill_id + ': “Ready to collect” is ' + seen.collectable + ', not ' + want);
      if (says && !(says.test(seen.band) && says.test(seen.tag))) states.fill.push(name + ', ' + f.fill_id + ': the band says “' + seen.band.slice(0, 80) + '” and the tag “' + seen.tag + '”');
      if (kind !== 'ready' && (/Ready to collect/.test(seen.band + seen.tag) || /Yes, at/.test(seen.collectText))) states.fill.push(name + ', ' + f.fill_id + ': a ' + kind + ' fill says it is ready to collect');
      if (/Ready for pickup|Can be collected|Reported ready|eligible on/i.test(seen.text.replace(/Timeline[\s\S]*$/, ''))) states.fill.push(name + ', ' + f.fill_id + ': an old text is on the fill page');
      if (f.state === 'ready') {
        const mine = g => g.grantee_id === k.me && g.scope === 'pickup' && g.state === 'active';
        const wantMay = !k.me ? null : f.view !== 'full' ? (!k.grants ? MAY.unknown : k.grants.some(g => mine(g) && (g.fill_id === f.fill_id || g.fill_id === null)) ? MAY.covered : MAY.no)
          : f.patient_id === k.me ? MAY.own : k.people.find(p => p.person_id === f.patient_id)?.powers.includes('guardian') ? MAY.guardian
          : !k.grants ? MAY.unknown : k.grants.some(g => mine(g) && g.patient_id === f.patient_id && (g.fill_id === null || g.fill_id === f.fill_id)) ? MAY.pickup : MAY.no;
        if (seen.may !== wantMay) mayProblems.push(name + ', ' + f.fill_id + ': “You may collect it” says “' + seen.may + '”, not “' + wantMay + '”');
      }
    }
    await nav('home');
    for (const [text, kind] of [['ready to collect', 'ready'], ['on hold', 'hold'], ['not confirmed', 'unconfirmed']]) {
      await search(text);
      const shown = await page.evaluate(() => [...document.querySelectorAll('[data-list=home] [data-fill-id]')].map(n => n.dataset.fillId));
      const want = ofKind(kind).map(f => f.fill_id);
      if (!same([...new Set(shown)], want)) states.search.push(name + ': a search for “' + text + '” shows ' + JSON.stringify(shown) + ', not ' + JSON.stringify(want));
    }
    await search('');
    await nav('prescriptions');
    const rows = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].map(n => [n.dataset.rxId, n.textContent])));
    for (const f of k.active.filter(x => x.view === 'full' && rows[x.rx_id] !== undefined)) {
      const kind = kinds[f.fill_id], badge = { ready: 'Fill ready to collect', hold: 'Fill on hold' }[kind];
      if (/ready for pickup/i.test(rows[f.rx_id]) || (badge && !rows[f.rx_id].includes(badge))) states.headings.push(name + ': the prescription ' + f.rx_id + ' says “' + rows[f.rx_id] + '” for a ' + kind + ' fill');
    }
    await nav('plan');
    const plans = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-list=plan] [data-fill-id]')].map(n => [n.dataset.fillId, n.textContent])));
    for (const f of k.active.filter(x => plans[x.fill_id] !== undefined)) {
      const kind = kinds[f.fill_id];
      if (/ready for pickup/i.test(plans[f.fill_id]) || (kind === 'ready' && !/ready to collect/i.test(plans[f.fill_id])) || (kind === 'hold' && !/on hold/i.test(plans[f.fill_id]))) states.headings.push(name + ': the plan request of ' + f.fill_id + ' says “' + plans[f.fill_id] + '” for a ' + kind + ' fill');
    }
    await nav('home');
  };

  const viewport = { width: size.width, height: phone ? 844 : 800 };
  await page.setViewportSize(viewport);
  await t.open('[data-fill-id]');
  await t.settled();

  const labelFile = path.join(appDir, LABEL_FILE);
  const fileData = fs.existsSync(labelFile) ? JSON.parse(fs.readFileSync(labelFile, 'utf8')) : null;
  const source = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8');
  const embedded = (() => { const m = /\nconst LABELS=(\{.*\});\n/.exec(source); try { return m ? JSON.parse(m[1]) : null; } catch { return null; } })();
  const labels = Object.fromEntries((fileData?.medications || []).map(m => [m.drug_id, m]));

  await survey('the opening state');
  const opening = await truth();
  const PAST = { collected: 'Picked up', returned_to_stock: 'Returned to stock', cancelled: 'Cancelled' };
  for (const [state, says] of Object.entries(PAST)) {
    const f = opening.fills.find(x => x.view === 'full' && x.state === state);
    if (!f) { states.fill.push('no ' + state + ' fill to open'); continue; }
    await openFill(f.fill_id);
    const seen = await page.evaluate(() => { const a = document.querySelector('article[data-fill]'); return { band: a.querySelector('[data-band]')?.textContent || '', tag: a.querySelector('[data-fill-state]')?.textContent.trim() || '', collectable: a.querySelectorAll('[data-collectable],[data-may-collect]').length, pickup: a.dataset.pickup }; });
    if (!seen.band.startsWith(says) || seen.tag !== says || seen.collectable || /In progress|Ready to collect|On hold|not confirmed|Needs attention/i.test(seen.band + seen.tag)) states.fill.push('the ' + state + ' fill ' + f.fill_id + ' says “' + seen.band.slice(0, 60) + '” and “' + seen.tag + '”');
  }
  for (const name of ['empty', 'unconfirmed only', 'hold and unconfirmed', 'ready and hold', 'all three']) {
    await build(name);
    await homeCheck('the combination “' + name + '”', await truth());
  }
  await build('three');
  await survey('three ready fills', { person: 'p-3' });
  await build('four');
  await survey('four ready fills at two stores', { person: 'p-2' });
  await nav('fills');
  const sent = [];
  const watchCalls = r => { if (r.url().endsWith('/api/call') && !READS.includes(r.postDataJSON()?.name)) sent.push(r.postDataJSON().name); };
  page.on('request', watchCalls);
  for (const [id, action, form] of [['f-16', 'collector', 'collector'], ['f-15', 'prepay', 'prepay']]) {
    await nav('fills');
    await $('[data-list=fills] [data-fill-id="' + id + '"]').locator('xpath=ancestor::*[@data-card][1]').locator('[data-card-action=' + action + ']').click();
    const opened = await $('article[data-fill="' + id + '"] [data-form=' + form + ']').waitFor().then(() => true, () => false);
    await t.settled();
    if (!opened || await count('[data-form]') !== 1) states.fills.push('the card’s ' + action + ' button did not open that form on the page of ' + id);
  }
  page.off('request', watchCalls);
  if (sent.length) states.fills.push('the cards’ buttons sent ' + JSON.stringify(sent));
  await build('held');
  await survey('five fills on hold');
  await build('pickup');
  await survey('pickup-only access');
  await build('refill only');
  await survey('refill access without pickup access');
  await build('four', { drop: /\.grants\.list$/ });
  await survey('no access grants');
  await build('pickup', { drop: /\.grants\.list$/ });
  await survey('pickup-only access without the access grants');

  await build('opening');
  await page.route('**/api/call', async route => {
    const name = route.request().postDataJSON().name;
    if (name !== P + 'fills.list' && name !== P + 'fills.get') return route.fallback();
    const response = await hostReply(route), body = await response.json();
    const mark = f => f && f.fill_id === 'f-3' ? { ...f, hold: { note: 'Checking an interaction', placed_at: '2026-03-09T12:00:00-04:00' } } : f;
    await route.fulfill({ response, json: body.fills ? { ...body, fills: body.fills.map(mark) } : body.fill ? { ...body, fill: mark(body.fill) } : body });
  });
  await t.refresh();
  const closedHome = await homeSeen(), closedMenu = await menu();
  await nav('fills');
  const closedFills = await fillsSeen();
  await t.release();
  if (closedMenu !== '2 on hold' || closedHome?.total !== '2 fills' || !same(closedFills?.hold?.ids || [], ['f-17', 'f-19'])) states.headings.push('a closed fill that keeps a hold: the menu says “' + closedMenu + '”, Home counts “' + closedHome?.total + '” and Fills holds ' + JSON.stringify(closedFills?.hold?.ids));

  const restricted = [];
  await build('three', { drop: /\.fills\.list$/ });
  await nav('home');
  const noFills = await homeSeen();
  const refillNoFills = await page.evaluate(() => ({ note: document.querySelector('.home-refill [data-refill-unavailable]')?.textContent.trim(), button: document.querySelectorAll('[data-action=home-refill]').length, rows: document.querySelectorAll('.home-refill [data-rx-id]').length, text: document.querySelector('.home-refill')?.textContent || '' }));
  if (refillNoFills.note !== NO_REFILL || refillNoFills.button || refillNoFills.rows || /in progress/i.test(refillNoFills.text)) restricted.push('without fills.list the refill card says “' + refillNoFills.text.slice(0, 100) + '” with ' + refillNoFills.button + ' buttons and ' + refillNoFills.rows + ' prescriptions');
  if (!noFills || (await $('[data-list=home] [data-fills-unavailable]').textContent().catch(() => '')).trim() !== NO_FILLS || /nothing (is )?(ready )?to collect/i.test(noFills.text)) restricted.push('without fills.list Home says “' + (noFills?.text || '').slice(0, 120) + '”');
  await build('three', { drop: /\.stores\.list$/ });
  await nav('home');
  const noStores = await page.evaluate(() => ({ note: document.querySelector('[data-list=home] [data-store-unavailable]')?.textContent.trim(), text: document.querySelector('[data-list=home]')?.textContent || '', card: !!document.querySelector('[data-list=home] [data-store-card="st-1"]') }));
  if (noStores.note !== NO_STORES || !noStores.card || /\bst-\d/.test(noStores.text) || /500 W\. 42ND ST/.test(noStores.text)) restricted.push('without stores.list Home says “' + noStores.note + '”');
  await build('three', { drop: /\.rx\./ });
  await nav('home');
  const noRx = await page.evaluate(() => ({ note: document.querySelector('[data-list=home] [data-refill-unavailable]')?.textContent.trim(), drawings: document.querySelectorAll('[data-drawing]').length, button: document.querySelectorAll('[data-action=home-refill]').length }));
  if (noRx.note !== NO_RX || noRx.drawings || noRx.button) restricted.push('without the rx tools Home shows ' + JSON.stringify(noRx));
  states.home.push(...restricted);

  const report = (name, text, list) => check(name + ': ' + text + (list.length ? ' (' + list.length + ' problems: ' + list.slice(0, 4).join('; ') + ')' : ''), list.length === 0);
  report('pickup-state-home', 'Home’s heading, card and later groups follow the one rule for what can be collected, for own, guardian, refill, view-only and pickup-only access; without fills.list, stores.list or the rx tools Home says so', states.home);
  report('pickup-state-fills', 'Fills puts every open fill in its group (ready to collect, needs attention, on hold, not confirmed, in progress) for each kind of access, and the person menu only filters', states.fills);
  report('pickup-state-menu', 'the menu counts ready, on hold, not confirmed and rejected fills by the same rule', states.menu);
  report('pickup-state-fill', 'each fill’s own page says ready to collect, on hold or not confirmed by the same rule, and no old text', states.fill);
  report('pickup-state-search', 'a search for ready to collect, on hold or not confirmed finds exactly those fills', states.search);
  report('pickup-state-headings', 'the menu, Home’s heading and the cards give the same On hold count, also with a hold in pharmacist review; prescription badges and plan requests use the same words; a closed fill that keeps a hold is past', states.headings);
  report('may-collect', '“You may collect it” is true for own, guardian, refill, view-only and pickup-only access, with and without pickup access and the access grants', mayProblems);

  const nobody = [];
  await build('one pickup');
  const pickupTruth = await truth();
  const logistics = pickupTruth.active.filter(f => f.view !== 'full').map(f => f.fill_id), pastPickups = pickupTruth.fills.filter(f => f.view !== 'full' && !ACTIVE.includes(f.state)).map(f => f.fill_id);
  if (!pastPickups.length) nobody.push('there is no past pickup-only fill to check');
  const names = /Sam|Mia|Elena|Ortiz|family member|someone/;
  await nav('home');
  const rowsText = await page.evaluate(list => list.map(id => [...document.querySelectorAll('[data-list=home] [data-fill-id="' + id + '"]')].map(n => n.textContent).join(' ')), logistics);
  rowsText.forEach((text, i) => { if (!text) nobody.push(logistics[i] + ' is not on Home'); else if (names.test(text)) nobody.push('Home links ' + logistics[i] + ' with “' + text.match(names)[0] + '”'); });
  await nav('fills');
  const cards = await page.evaluate(list => list.map(id => document.querySelector('[data-list=fills] [data-fill-id="' + id + '"]')?.closest('[data-card]')?.textContent || ''), logistics);
  cards.forEach((text, i) => { if (!text || names.test(text)) nobody.push('Fills’ card for ' + logistics[i] + ' says “' + text.slice(0, 80) + '”'); });
  await $('[data-list=fills] details summary').click();
  const pastRows = await page.evaluate(list => list.map(id => document.querySelector('[data-list=fills] details [data-fill-id="' + id + '"]')?.textContent || ''), pastPickups);
  pastRows.forEach((text, i) => { if (!text || names.test(text)) nobody.push('the past row of ' + pastPickups[i] + ' says “' + text.slice(0, 80) + '”'); });
  await $('[data-list=fills] details summary').click();
  const people = await $('[data-field=person-filter] option').evaluateAll(options => options.map(o => o.value).filter(Boolean));
  if (!people.length) nobody.push('the person menu has nobody to choose');
  for (const id of people) {
    await $('[data-field=person-filter]').selectOption(id);
    await t.settled();
    const filtered = Object.values(await fillsSeen() || {}).flatMap(g => g.ids);
    if (logistics.some(x => filtered.includes(x))) nobody.push('the person menu shows a pickup-only fill for ' + id);
  }
  await $('[data-field=person-filter]').selectOption('');
  await t.settled();
  for (const id of [...logistics, ...pastPickups.slice(0, 1)]) {
    await openFill(id);
    const text = await $('article[data-fill="' + id + '"]').textContent();
    if (names.test(text)) nobody.push('the page of ' + id + ' says “' + text.match(names)[0] + '”');
  }
  for (const word of ['Sam', 'Rivera', 'Elena', 'family', 'someone', 'access']) {
    await nav('home');
    await search(word);
    const found = await page.evaluate(() => [...document.querySelectorAll('[data-fill-id]')].map(n => n.dataset.fillId));
    if ([...logistics, ...pastPickups].some(id => found.includes(id))) nobody.push('a search for “' + word + '” finds a pickup-only fill');
  }
  await search('');
  await openFill('f-15');
  await $('[data-action=open-prepay]').click();
  await $('[data-field=prepay-card]').selectOption('card-3');
  await $('[data-action=preview-prepay]').click();
  await $('[data-flow=prepay]').waitFor();
  await t.settled();
  const previewText = await $('[data-flow=prepay]').textContent();
  if (names.test(previewText)) nobody.push('the prepayment preview says “' + previewText.match(names)[0] + '”');
  t.confirm(await $('[data-token]').getAttribute('data-token'));
  await t.refresh();
  await t.dropAfterCommit(p => p.name === P + 'fills.prepay.confirm');
  await $('[data-action=confirm-flow]').click();
  await $('[data-action=retry-unknown]').waitFor();
  await t.settled();
  await t.release();
  const banner = await $('.messages').textContent();
  if (names.test(banner) || !/prepay a pickup/.test(banner)) nobody.push('the Retry banner says “' + banner.slice(0, 120) + '”');
  await $('[data-action=retry-unknown]').click();
  await t.settled();
  const retried = await $('.messages').textContent();
  if (names.test(retried)) nobody.push('the Retry result says “' + retried.match(names)[0] + '”');
  check('pickup-only-no-person: a pickup-only fill is linked with nobody on Home, in Fills, its page, search, the person menu, its prepayment preview and the Retry texts' + (nobody.length ? ' (' + nobody.length + ' problems: ' + nobody.slice(0, 4).join('; ') + ')' : ''), nobody.length === 0);

  const late = [];
  const ELENA = /Elena|Ortiz|[Aa]torvastatin|[Ww]arfarin|\bf-1[58]\b|500 7TH AVE/;
  const watch = () => page.evaluate(source => {
    window.shownLate = [];
    window.lateWatch?.disconnect();
    const re = new RegExp(source);
    const page = () => { const c = document.querySelector('#app').cloneNode(true); c.querySelector('[data-site-foot]')?.remove(); return c.innerHTML; };
    window.lateWatch = new MutationObserver(() => { const m = page().match(re); if (m) window.shownLate.push(m[0]); });
    window.lateWatch.observe(document.querySelector('#app'), { childList: true, subtree: true, characterData: true, attributes: true });
  }, ELENA.source);
  const everywhere = async label => {
    for (const id of ['home', 'fills', 'prescriptions', 'plan', 'account']) {
      await nav(id);
      const html = await page.evaluate(() => { const c = document.querySelector('#app').cloneNode(true); c.querySelector('[data-site-foot]')?.remove(); return c.innerHTML; });
      const m = html.match(ELENA);
      if (m && !(id === 'account' && m[0] === '500 7TH AVE')) late.push(label + ', ' + id + ': “' + m[0] + '” is there');
    }
    const counted = await menu();
    if (counted !== menuText((await truth()).fills)) late.push(label + ': the menu says “' + counted + '”');
  };
  await build('four');
  await nav('home');
  const before = await homeSeen();
  if (!before || !before.rows.includes('f-15')) late.push('before the access ended, Home’s card did not show f-15');
  const held = await t.holdReply(p => p.name === P + 'fills.list');
  await $('.toolbar input[type=search]').fill('a');
  await held.arrived;
  await grant('g-90', 'p-4', 'view', 'revoked');
  await search('');
  await watch();
  await held.release();
  await page.waitForTimeout(400);
  await t.settled();
  await t.release();
  const flashed = await page.evaluate(() => window.shownLate);
  if (flashed.length) late.push('the older list showed “' + flashed[0] + '” for a moment');
  await everywhere('an older list read');
  await build('four');
  await nav('fills');
  const slow = await t.holdReply(p => p.name === P + 'fills.get' && p.arguments.fill_id === 'f-15');
  await $('[data-list=fills] [data-fill-id="f-15"]').click();
  await slow.arrived;
  await grant('g-90', 'p-4', 'view', 'revoked');
  await page.getByRole('button', { name: 'Refresh', exact: true }).click().catch(() => {});
  await page.waitForTimeout(300);
  await watch();
  await slow.release();
  await page.waitForTimeout(400);
  await t.idle();
  await t.release();
  await t.refresh();
  const flashed2 = await page.evaluate(() => window.shownLate);
  if (flashed2.length) late.push('the older fill read showed “' + flashed2[0] + '” for a moment');
  await everywhere('an older fill read');
  await build('four');
  await grant('g-90', 'p-4', 'view', 'revoked');
  await t.refresh();
  await everywhere('access that ended');
  const leaveOut = name => page.route('**/api/tools', async route => {
    const response = await hostReply(route), body = await response.json();
    await route.fulfill({ response, json: { ...body, tools: body.tools.filter(x => x.name !== P + name) } });
  });
  const deny = name => page.route('**/api/call', route => route.request().postDataJSON().name === P + name ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'permission_denied', message: 'This operation is not allowed for the current identity or task.' }) }) : route.fallback());
  const STORES = /500 W\. 42ND ST|500 7TH AVE|1619 BROADWAY/;
  for (const [tool, how] of [['rx.list', leaveOut], ['stores.list', leaveOut], ['fills.list', leaveOut], ['fills.list', deny], ['stores.list', deny]]) {
    const name = tool + (how === deny ? ' refused by Mendwell' : ' left out of the tool list');
    await build('four');
    await openFill('f-17');
    await how(tool);
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false');
    await page.waitForTimeout(300);
    const seen = [];
    for (const id of ['home', 'fills']) { await nav(id); seen.push(await page.evaluate(() => document.querySelector('#app').innerHTML)); }
    const text = seen.join(' '), counted = await menu();
    if (tool === 'rx.list' && (/data-drawing=|data-appearance=|data-rx-id=/.test(text) || !text.includes(NO_RX))) late.push(name + ': a drawing, label part or prescription is still there');
    if (tool === 'stores.list' && (STORES.test(text) || !text.includes(NO_STORES))) late.push(name + ': a store’s name or address is still there');
    if (tool === 'fills.list' && (/data-fill-id=|data-drawing=|data-store-card=/.test(text) || counted || !text.includes(NO_FILLS))) late.push(name + ': a fill, a drawing, a store or the count “' + counted + '” is still there');
    await t.release();
  }
  check('late-reply-dropped: when access or a read tool ends, Home’s card, the store block, the drawings and the counts show nothing of it at once, also when a list or fill read that began before answers later' + (late.length ? ' (' + late.length + ' problems: ' + late.slice(0, 4).join('; ') + ')' : ''), late.length === 0);

  const visible = [];
  const measure = async label => {
    await nav('home');
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(150);
    const k = await truth();
    const r = await page.evaluate(() => {
      const b = document.querySelector('[data-action=home-refill]'), card = document.querySelector('.home-ready');
      if (!b || !card) return null;
      const box = b.getBoundingClientRect(), nav = document.querySelector('nav');
      const limit = getComputedStyle(nav).position === 'sticky' ? nav.getBoundingClientRect().top : innerHeight;
      const points = [[box.left + 6, box.top + 6], [box.right - 6, box.top + 6], [box.left + 6, box.bottom - 6], [box.right - 6, box.bottom - 6]];
      const rows = [...card.querySelectorAll('.compact [data-fill-id]')];
      return { bottom: box.bottom, limit, clear: points.every(([x, y]) => document.elementFromPoint(x, y)?.closest('button') === b), after: card.getBoundingClientRect().bottom <= box.top + 0.5,
        total: card.querySelector('[data-count]')?.textContent.trim(), shownText: card.querySelector('[data-shown]')?.textContent.trim(), shown: rows.filter(n => n.checkVisibility()).map(n => n.dataset.fillId), rows: rows.map(n => n.dataset.fillId),
        seeAll: !!card.querySelector('[data-action=see-all]'), hours: !!card.querySelector('[data-action=hours]'), wide: document.documentElement.scrollWidth > innerWidth };
    });
    if (!r) { visible.push(label + ': no card or no “Choose a prescription to refill”'); return; }
    const top = ['ready', 'hold', 'unconfirmed'].find(x => k.active.some(f => kindOf(f) === x)) || 'ready';
    const want = k.active.filter(f => kindOf(f) === top).sort(byDate).map(f => f.fill_id), n = r.shown.length;
    if (r.bottom > r.limit + 0.5 || !r.clear) visible.push(label + ': the button ends at ' + Math.round(r.bottom) + ' px, the limit is ' + Math.round(r.limit) + (r.clear ? '' : ', and something covers it'));
    if (!r.after) visible.push(label + ': the button is not after the card');
    if (r.total !== want.length + (want.length === 1 ? ' fill' : ' fills')) visible.push(label + ': the card counts “' + r.total + '”, not ' + want.length);
    if (r.shownText !== (n === want.length ? '' : n ? n + ' of ' + want.length + ' shown here' : 'Open the list to see ' + (want.length === 1 ? 'it' : 'them'))) visible.push(label + ': the card says “' + r.shownText + '” with ' + n + ' of ' + want.length + ' rows');
    if (top === 'ready' && JSON.stringify(r.shown) !== JSON.stringify(want.slice(0, n))) visible.push(label + ': the rows are ' + JSON.stringify(r.shown) + ', earliest first would be ' + JSON.stringify(want.slice(0, n)));
    if (!r.seeAll || !r.hours) visible.push(label + ': “See all” or “Hours” is missing');
    if (r.wide) visible.push(label + ': the page scrolls sideways');
    return r;
  };
  const writes = [];
  page.on('request', r => { if (r.url().endsWith('/api/call') && !READS.includes(r.postDataJSON()?.name)) writes.push(r.postDataJSON().name); });
  const requestable = k => k.rxs.filter(r => r.state === 'active' && r.fills_remaining > 0 && !k.fills.some(f => f.rx_id === r.rx_id && ACTIVE.includes(f.state)) && k.people?.find(p => p.person_id === r.patient_id)?.powers.some(x => ['self', 'guardian', 'refill'].includes(x))).map(r => r.rx_id);
  for (const name of ['three', 'four', 'more', 'opening', 'pickup']) {
    await build(name);
    await measure(name);
    await openRxAndLose(name);
    await measure(name + ' with the Retry banner');
  }
  await build('more');
  let k = await truth();
  const one = requestable(k);
  writes.length = 0;
  await nav('home');
  await $('[data-action=home-refill]').click();
  await $('article[data-rx="' + one[0] + '"]').waitFor().catch(() => {});
  await t.settled();
  const oneOpen = one.length === 1 && await count('article[data-rx="' + one[0] + '"]') === 1 && await count('[data-form]') === 0;
  if (!oneOpen || writes.length) visible.push('with one prescription to refill (' + one.join(', ') + ') the button opened ' + (await page.evaluate(() => document.body.dataset.section + ' ' + document.body.dataset.page)) + ' and sent ' + JSON.stringify(writes));
  await build('four');
  k = await truth();
  const several = requestable(k);
  writes.length = 0;
  await nav('home');
  const listed = await page.evaluate(() => [...document.querySelectorAll('.home-refill [data-rx-id]')].map(n => n.dataset.rxId));
  await $('[data-action=home-refill]').click();
  await t.settled();
  const list = await page.evaluate(() => ({ section: document.body.dataset.section, page: document.body.dataset.page, rows: [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].filter(n => n.checkVisibility()).map(n => n.dataset.rxId) }));
  if (several.length < 2 || !same(listed, several) || list.section !== 'prescriptions' || list.page !== 'list' || !same(list.rows, several) || writes.length) visible.push('with several prescriptions (' + several.join(', ') + ') Home lists ' + JSON.stringify(listed) + ', and the button opened ' + JSON.stringify(list) + ' and sent ' + JSON.stringify(writes));
  await nav('home');
  await $('[data-action=see-all]').click();
  await t.settled();
  const all = await fillsSeen();
  const ready = k.active.filter(f => kindOf(f) === 'ready').map(f => f.fill_id);
  if ((await page.evaluate(() => document.body.dataset.section)) !== 'fills' || !same(all?.ready?.ids || [], ready)) visible.push('“See all” opened ' + JSON.stringify(all?.ready));
  await nav('home');
  if (phone) {
    await $('[data-action=hours]').click();
    await page.waitForTimeout(300);
    const hours = await page.evaluate(() => { const n = document.activeElement, r = n.getBoundingClientRect(); return { store: n.dataset.storeCard || null, seen: r.top >= 0 && r.top < innerHeight, hours: /Mon/.test(n.textContent) }; });
    if (!hours.store || !hours.seen || !hours.hours) visible.push('“Hours” moved to ' + JSON.stringify(hours));
  } else if (await $('[data-action=hours]').isVisible()) visible.push('“Hours” shows on a wide page');
  check('home-refill-visible: at ' + viewport.width + ' × ' + viewport.height + ' “Choose a prescription to refill” is fully visible, uncovered and after the pickup card with three, four and five fills, two stores, holds and pickup-only access, each also with the Retry banner; the count is complete, the earliest date comes first, “See all” works, “Hours” works on a phone and is not shown on a wide page, and the button only opens a list or one prescription' + (visible.length ? ' (' + visible.length + ' problems: ' + visible.slice(0, 4).join('; ') + ')' : ''), visible.length === 0);
  await t.release();
  await page.evaluate(() => document.querySelector('[data-action=dismiss-unknown]')?.click());
  await t.settled();

  const none = [];
  for (const [label, drop, text] of [['after every requestable prescription was requested', null, 'No prescription can be requested now. A prescription needs fills left and no fill in progress.'], ['without fills.request', /\.fills\.request$/, 'Requesting a fill is not allowed by the current policy.']]) {
    await build('four', { drop });
    if (!drop) {
      k = await truth();
      const asked = requestable(k);
      if (asked.length < 2) none.push(label + ': only ' + JSON.stringify(asked) + ' could be requested to begin with');
      for (const id of asked) await request(id, 'st-1', k.rxs.find(r => r.rx_id === id).quantity);
      if (requestable(await truth()).length) none.push(label + ': the App still has a prescription that can be requested');
      await t.refresh();
    }
    await nav('home');
    const card = await page.evaluate(() => {
      const box = document.querySelector('[data-list=home] .home-refill');
      return box && { lines: box.innerText.split('\n').map(line => line.trim()).filter(Boolean), count: box.querySelector('[data-can-request]')?.dataset.canRequest ?? null, rows: box.querySelectorAll('[data-rx-id]').length, buttons: box.querySelectorAll('button').length, text: box.textContent };
    });
    if (!card || !isDeepStrictEqual(card.lines, [text]) || card.count !== '0' || card.rows || card.buttons || /\b(null|undefined|false)\b/.test(card.text)) none.push(label + ': the refill card is ' + JSON.stringify(card));
  }
  check('home-refill-none: when no prescription can be requested, after every requestable one was requested through the Agent tools and when the policy does not allow requests, Home’s refill card shows only the sentence that says so, with no list, no button and no “null”, “undefined” or “false” text' + (none.length ? ' (' + none.length + ' problems: ' + none.join('; ') + ')' : ''), none.length === 0);

  async function openRxAndLose(name) {
    if (name === 'more') {
      await openFill('f-20');
      await $('[data-action=open-store]').click();
      await $('[data-field=new-store]').selectOption('st-3');
      await t.dropAfterCommit(p => p.name === P + 'fills.change_store');
      await $('[data-action=save-store]').click();
      await $('[data-action=retry-unknown]').waitFor();
      await t.settled();
      await t.release();
      return;
    }
    await nav('prescriptions');
    await $('[data-list=prescriptions] [data-rx-id=rx-6]').click();
    await $('article[data-rx=rx-6]').waitFor();
    await t.settled();
    await $('[data-action=open-request]').click();
    await $('[data-field=request-store]').selectOption('st-1');
    await t.dropAfterCommit(p => p.name === P + 'fills.request');
    await $('[data-action=request-fill]').click();
    await $('[data-action=retry-unknown]').waitFor();
    await t.settled();
    await t.release();
  }

  await build('opening');
  await openFill('f-20');
  await $('[data-action=open-quantity]').click();
  await $('[data-field=new-quantity]').fill('30');
  const slowRead = await t.holdReply(p => p.name === P + 'fills.list');
  await $('[data-action=save-quantity]').click();
  await slowRead.arrived;
  await t.failNextDiscovery();
  await $('.toolbar input[type=search]').fill('sertraline');
  await page.waitForFunction(() => /fetch|network/i.test(document.querySelector('#status').textContent));
  await slowRead.release();
  await $('[data-flash]').first().waitFor({ timeout: 10000 }).catch(() => {});
  await t.idle();
  const result = await page.evaluate(() => [...document.querySelectorAll('[data-flash]')].map(n => n.textContent));
  await t.release();
  await $('.toolbar input[type=search]').fill('');
  await t.settled();
  check('result-after-search: when a search replaces the refresh after a change and its own refresh fails, the change’s result is still drawn', result.length === 1 && /Quantity changed to 30/.test(result[0]));

  const drawn = [];
  const PATHS = { round: ['M32 9a23 23 0 1 0 0 46a23 23 0 1 0 0-46z'], oval: ['M6 32a26 17 0 1 0 52 0a26 17 0 1 0-52 0z'], capsule: ['M18 20h28a12 12 0 0 1 0 24H18a12 12 0 0 1 0-24z'], parts: ['M32 20H18a12 12 0 0 0 0 24h14z', 'M32 20h14a12 12 0 0 1 0 24H32z'] };
  const FILL = { white: 'rgb(255, 255, 255)', 'light yellow': 'rgb(248, 237, 174)', blue: 'rgb(159, 195, 234)', pink: 'rgb(244, 191, 203)', lavender: 'rgb(203, 185, 230)', 'iron grey': 'rgb(140, 147, 154)' };
  const MAKER = 'Mendwell doesn’t record which manufacturer’s product a fill contains. The medication you get may look different. Don’t use this to identify a medication.';
  const single = l => 'Drawn from the cited label, ' + l.link.before + l.link.linked + l.link.after + '. ' + ONE;
  const pictures = async label => {
    const seen = await page.evaluate(() => [...document.querySelectorAll('[data-drawing]')].filter(n => n.checkVisibility()).map(n => {
      const holder = n.closest('[aria-describedby]'), note = holder && document.getElementById(holder.getAttribute('aria-describedby'));
      return { drug: n.dataset.drawing, below: n.nextElementSibling?.textContent.trim() || '', note: note?.textContent || '', paths: [...n.querySelectorAll('path')].map(x => [x.getAttribute('d'), getComputedStyle(x).fill]) };
    }));
    for (const s of seen) {
      const l = labels[s.drug];
      if (!l || !l.drawing) { drawn.push(label + ': a drawing for ' + s.drug + ', which has none in the label data'); continue; }
      if (s.below !== 'Illustration only') drawn.push(label + ': below the drawing of ' + s.drug + ' is “' + s.below + '”');
      const word = shortName(l);
      if (s.note !== single(l) && !((s.note.includes(MANY) || s.note.includes(ONE)) && s.note.includes(word + ' version ' + l.version))) drawn.push(label + ': the drawing of ' + s.drug + ' is described by “' + s.note.slice(0, 100) + '”');
      const want = (l.drawing.parts ? PATHS.parts : PATHS[l.drawing.shape] || []).map((d, i) => [d, FILL[l.drawing.colors[i]]]);
      if (!isDeepStrictEqual(s.paths, want)) drawn.push(label + ': the drawing of ' + s.drug + ' is ' + JSON.stringify(s.paths) + ', not ' + l.drawing.shape + ' ' + l.drawing.colors.join(' and '));
    }
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href*="dailymed"]')].map(a => ({ text: a.textContent, label: a.getAttribute('aria-label') || '', href: a.href })));
    const urls = new Set(Object.values(labels).map(l => l.link.url));
    for (const a of links) if (/version/i.test(a.text + a.label) || !urls.has(a.href)) drawn.push(label + ': the link “' + a.text + '” goes to ' + a.href);
    return seen;
  };
  const appearance = async (id, drug) => {
    await openFill(id);
    const l = labels[drug];
    const seen = await page.evaluate(() => {
      const a = document.querySelector('[data-appearance]'), source = a && [...a.querySelectorAll(':scope > p')].find(p => p.querySelector('a'));
      return a && { drug: a.dataset.appearance, parts: [...a.children].map(n => n.textContent), href: source?.querySelector('a').href || null, drawings: document.querySelectorAll('article [data-drawing]').length, line: document.querySelector('article [data-drawing-note], article [data-no-drawing-line]')?.textContent || null };
    });
    const want = l && { drug, parts: ['Appearance in the cited label', ...(l.no_drawing_reason ? [l.no_drawing_reason] : []), ...l.quotes.map(q => q.text + 'Section ' + q.section), ...(l.note ? [l.note] : []),
      ...l.product_data.map((x, i, all) => Object.entries(x.values).map(([k, v]) => k + ': ' + v).join(' · ') + 'Product data' + (all.length > 1 ? ' ' + (i + 1) + ' of ' + all.length : '')),
      ...(l.drawing ? ['Only in words, not in the drawing:' + l.text_only.map(k => fileData.text_only_reasons[k]).join('')] : []), fileData.publisher + '. Quoted from version ' + l.version + '. See the current label', MAKER],
      href: l.link.url, drawings: l.drawing ? 1 : 0, line: l.drawing ? single(l) : 'No drawing. See “Appearance in the cited label” below.' };
    if (!isDeepStrictEqual(seen, want)) drawn.push(id + ' (' + drug + '): the label part is ' + JSON.stringify(seen).slice(0, 200));
    await pictures('the page of ' + id);
  };
  await build('more');
  await nav('home');
  const onHome = await pictures('Home');
  if (onHome.length < 2) drawn.push('Home shows ' + onHome.length + ' drawings');
  await nav('fills');
  await pictures('Fills');
  const every = (await truth()).fills.filter(f => f.view === 'full');
  for (const drug of Object.keys(labels)) {
    const f = every.find(x => x.drug_id === drug);
    if (!f) drawn.push('no fill of ' + drug + ' to open');
    else await appearance(f.fill_id, drug);
  }
  const other = read('fixtures/minimal.json'), changed = { 'd-omeprazole-20': { form: 'delayed-release tablet' }, 'd-montelukast-4': { generic_name: 'montelukast' }, 'd-metformin-500': { strength: '1000 mg' } };
  for (const [drug, change] of Object.entries(changed)) Object.assign(other.drugs.find(d => d.drug_id === drug), change);
  await build('three', { data: other });
  await nav('home');
  const otherHome = await page.evaluate(() => [...document.querySelectorAll('[data-drawing]')].map(n => n.dataset.drawing));
  await nav('fills');
  const otherFills = await page.evaluate(() => [...document.querySelectorAll('[data-drawing]')].map(n => n.dataset.drawing));
  await openFill('f-17');
  const otherPage = await page.evaluate(() => ({ drawings: document.querySelectorAll('article [data-drawing]').length, appearance: document.querySelectorAll('[data-appearance]').length, quote: /Omeprazole delayed-release capsules/.test(document.body.textContent) }));
  if ([...otherHome, ...otherFills].some(d => changed[d]) || !otherFills.includes('d-sertraline-50') || otherPage.drawings || otherPage.appearance || otherPage.quote) drawn.push('with another seed (changed form, name and strength), the page shows ' + JSON.stringify({ otherHome, otherFills, ...otherPage }));
  check('label-drawings: “Illustration only” is below every drawing, the full text is near it and linked for screen readers, each drawing’s shape and colours and every label text, section, list, version line and the maker sentence on each medication’s page are the label data’s, no link promises a version, text-only medicines have no drawing, and a seed with another name, strength or form shows nothing' + (drawn.length ? ' (' + drawn.length + ' problems: ' + drawn.slice(0, 4).join('; ') + ')' : ''), drawn.length === 0);

  check('label-data: the page’s medication data is the same as ' + LABEL_FILE + (fileData ? '' : ' (the file is missing)'), !!fileData && !!embedded && isDeepStrictEqual(embedded, { publisher: fileData.publisher, text_only_reasons: fileData.text_only_reasons, medications: fileData.medications }));
  await page.setViewportSize(size);
}

module.exports = { pickup };
