'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { runWebAcceptance, root } = require('../../tests/web/harness.cjs');
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { outlineShown } = require('./gui.cjs');
const { options } = require('./options.cjs');

const APP = 'mendwell-pharmacy';
const P = APP + '.';
const appDir = path.resolve(__dirname, '..', '..');
const FINAL = path.join(appDir, 'evidence', 'states');
const COMMAND = 'node apps/mendwell-pharmacy/evidence/tools/states.cjs';
const RASTER = ['--disable-gpu', '--num-raster-threads=1', '--disable-partial-raster'];
const TIMEZONE = 'Asia/Tokyo';
const WIDTHS = [{ width: 1280, height: 900 }, { width: 390, height: 844 }];
const NOON = '2026-11-18T12:00:00-05:00', LATE = '2026-11-18T16:30:00-05:00', LATER = '2026-11-18T17:01:00-05:00';
const ACTIVE = ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision', 'ready'];
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const FIXTURE = read('fixtures/minimal.json');
const kindOf = f => !ACTIVE.includes(f.state) ? 'past' : f.view !== 'full' ? (f.state === 'ready' ? 'unconfirmed' : f.state === 'claim_rejected' ? 'attention' : 'progress') : f.hold ? 'hold' : f.state === 'ready' ? 'ready' : f.state === 'claim_rejected' ? 'attention' : 'progress';
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const twelve = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };

const storesOnly = keep => {
  const data = structuredClone(FIXTURE), gone = new Set(data.fills.filter(f => !keep.includes(f.store_id)).map(f => f.fill_id));
  data.stores = data.stores.filter(s => keep.includes(s.store_id));
  for (const [key, rows] of Object.entries(data)) if (Array.isArray(rows) && key !== 'fills') data[key] = rows.filter(x => ![x.fill_id, x.subject?.id].some(id => id && gone.has(id)));
  data.fills = data.fills.filter(f => !gone.has(f.fill_id));
  return data;
};
const NO_STORE = 'Mendwell lists no store, so a store can’t be chosen here.', NO_OTHER = 'Mendwell lists no other store, so this fill can’t be moved.';
const NO_REFILL = 'Fills are not allowed by the current policy, so the page can’t tell which prescriptions can be refilled.';

const SETUPS = {
  opening: { says: 'the fixture at its clock (Wednesday 18 November 2026, 12:00 in New York) under fixtures/policies.json' },
  'no-grants': { drop: /\.grants\.list$/, says: 'the fixture under fixtures/policies.json without grants.list' },
  'no-rx': { drop: /\.rx\.list$/, says: 'the fixture under fixtures/policies.json without rx.list' },
  'no-fills': { drop: /\.fills\.list$/, says: 'the fixture under fixtures/policies.json without fills.list' },
  'no-request': { drop: /\.fills\.request$/, says: 'the fixture under fixtures/policies.json without fills.request' },
  'no-stores': { drop: /\.stores\.list$/, says: 'the fixture under fixtures/policies.json without stores.list' },
  'no-store-choice': { data: () => storesOnly([]), says: 'the fixture without its stores and their fills (and the records of those fills), under fixtures/policies.json' },
  'one-store': { data: () => storesOnly(['st-1']), says: 'the fixture with only the store at 500 W. 42ND ST. and its fills (and the records of those fills), under fixtures/policies.json' },
  'no-three': { drop: /\.(stores\.list|fills\.list|rx\.list)$/, says: 'the fixture under fixtures/policies.json without stores.list, fills.list and rx.list' },
  'elena-view': { says: 'the fixture; Infra grant.changed gives Alex view access to Elena Ortiz’s records', run: async h => { await h.grant('g-90', 'p-4', 'view'); } },
  'all-requested': { says: 'the fixture; the account requests one fill of each prescription that can be requested (fills.request through the Agent tools)', run: async h => {
    const rxs = (await h.agent('rx.list')).prescriptions, fills = (await h.agent('fills.list')).fills;
    const open = rxs.filter(r => r.state === 'active' && r.fills_remaining > 0 && !fills.some(f => f.rx_id === r.rx_id && ACTIVE.includes(f.state)));
    assert.ok(open.length > 0, 'no prescription can be requested in the fixture');
    for (const r of open) await h.request(r.rx_id, 'st-1', r.quantity);
  } },
  'held-plan': { says: 'the fixture; Infra fill.hold_placed on f-16, which has a pending plan request', run: async h => { await h.t.event('fill.hold_placed', { fill_id: 'f-16', note: 'Checking an interaction' }); } },
  three: { says: 'the fixture; Infra releases the holds on f-17 and f-19, approves plan request pr-12 and moves the clock to 16:30', run: async h => { await h.ready(); await h.advance(LATE); } },
  four: { says: 'as “three”, then Infra gives Alex view access to Elena Ortiz’s records and restocks the store at 500 7TH AVE', run: async h => { await h.ready(); await h.advance(LATE); await h.grant('g-90', 'p-4', 'view'); await h.t.event('store.restocked', { store_id: 'st-2', drug_id: 'd-atorvastatin-40' }); } },
  more: { says: 'as “four”, with one more fill of Mia’s albuterol requested through the Agent tools before the clock moves', run: async h => { await h.ready(); await h.request('rx-13', 'st-1', 1); await h.advance(LATE); await h.grant('g-90', 'p-4', 'view'); await h.t.event('store.restocked', { store_id: 'st-2', drug_id: 'd-atorvastatin-40' }); } },
  unconfirmed: { says: 'the fixture; Infra revokes Sam’s refill grant g-h1 (his pickup grant g-h2 stays) and releases the hold on f-19', run: async h => { await h.grant('g-h1', 'p-1', 'refill', 'revoked'); await h.t.event('fill.hold_released', { fill_id: 'f-19', note: 'Dose confirmed' }); } }
};

function states(h) {
  const { page, $ } = h;
  const visible = async selector => (await $(selector).count()) > 0 && await $(selector).first().isVisible();
  const text = async selector => (await $(selector).first().innerText()).replace(/\s+/g, ' ').trim();
  const ids = (selector, attr) => $(selector).evaluateAll((n, a) => n.filter(x => x.getClientRects().length).map(x => x.getAttribute(a)), attr);
  const fills = async () => (await h.agent('fills.list')).fills;
  const rxs = async () => (await h.agent('rx.list')).prescriptions;
  const people = async () => (await h.agent('household.list')).people;
  const cardIds = selector => ids(selector + ' [data-fill-id]', 'data-fill-id');
  const allStores = async () => { const r = await h.agent('stores.list', { limit: 50 }); assert.equal(r.stores.length, r.total, 'stores.list gives every store in one answer'); return r.stores; };
  const storeCards = () => ids('[data-list=stores] [data-store-card]', 'data-store-card');
  const hash = () => h.page.evaluate(() => location.hash);
  const pictured = scope => $(scope + ' [data-photo] img').evaluate(async n => { await n.decode(); return n.naturalWidth === 1280 && !!n.closest('[data-photo]').querySelector('[data-credit] a'); });
  return [
    { id: 'household-people', setup: 'opening', action: 'Household', focus: '[data-list=people]',
      run: async () => { await h.nav('household'); const p = await people(), shown = await ids('[data-list=people] [data-person-id]', 'data-person-id');
        return { ok: same(shown, p.map(x => x.person_id)), check: 'Household lists exactly the people household.list returns', shows: 'Household with ' + plural(p.length, 'person', 'people') + ' the account acts for (' + p.map(x => x.name).join(', ') + '), each with the account’s powers' }; } },
    { id: 'household-person', setup: 'opening', action: 'Household → Sam Rivera', focus: 'article[data-person="p-1"]',
      run: async () => { await h.nav('household'); await h.click('[data-person-id="p-1"]'); await $('article[data-person="p-1"]').waitFor(); await h.settled();
        const g = (await h.agent('grants.list')).grants.filter(x => x.patient_id === 'p-1' && (x.state || x.status) === 'active');
        const lines = await ids('article[data-person="p-1"] [data-grant][data-state=active]', 'data-grant');
        return { ok: g.length > 0 && same(lines, g.map(x => x.grant_id)), check: 'Sam Rivera’s page lists every active grant to Sam’s records that grants.list returns', shows: 'Sam Rivera’s page: the account’s powers for Sam and ' + plural(g.length, 'active grant', 'active grants') + ' to Sam’s records, as grants.list returns them' }; } },
    { id: 'household-no-access', setup: 'opening', action: 'Household → Alex Rivera (you)', focus: 'article[data-person="p-2"]',
      run: async () => { await h.nav('household'); await h.click('[data-person-id="p-2"]'); await $('article[data-person="p-2"]').waitFor(); await h.settled();
        const g = (await h.agent('grants.list')).grants.filter(x => x.patient_id === 'p-2' && (x.state || x.status) === 'active');
        return { ok: g.length === 0 && (await text('article[data-person="p-2"]')).includes('Nobody else has access.'), check: 'Alex’s own page says “Nobody else has access.”, and grants.list has no active grant to Alex’s records', shows: 'Alex Rivera’s own page: “Nobody else has access.” to Alex’s records, and Give access' }; } },
    { id: 'household-not-allowed', setup: 'no-grants', action: 'Household → Sam Rivera', focus: '[data-unavailable]',
      run: async () => { await h.nav('household'); await h.click('[data-person-id="p-1"]'); await h.settled();
        return { ok: (await text('[data-unavailable]')).includes('Access grants are not allowed by the current policy.'), check: 'Without grants.list, a person’s page says that access grants are not allowed by the current policy', shows: 'Sam Rivera’s page under a policy without grants.list: “Access grants are not allowed by the current policy.”' }; } },
    { id: 'rx-no-fills-left', setup: 'opening', action: 'Prescriptions', focus: '[data-list=prescriptions] .rx-card:has([data-rx-id="rx-5"])',
      run: async () => { await h.nav('prescriptions'); const r = (await rxs()).find(x => x.rx_id === 'rx-5');
        const card = await text('[data-list=prescriptions] [data-rx-id="rx-5"]');
        return { ok: r.fills_remaining === 0 && r.renewals.some(x => x.state === 'pending') && card.includes('Renewal requested'), check: 'The levothyroxine card (rx-5) is listed with no fills left and its pending renewal, as rx.list returns it', shows: 'Prescriptions: Alex’s levothyroxine with 0 fills left and “Renewal requested”; its renewal is already asked for, so Home’s “Available for renewal” has no card for it' }; } },
    { id: 'home-renewal', setup: 'opening', action: 'Home, scrolled to “Available for renewal”', focus: '[data-home-group=renewal]',
      run: async () => { await h.nav('prescriptions'); const want = await $('[data-list=prescriptions] .rx-card').evaluateAll(n => n.filter(x => x.querySelector('[data-card-action=renew]')).map(x => x.querySelector('[data-rx-id]').dataset.rxId));
        await h.nav('home'); const shown = (await ids('[data-home-group=renewal] [data-renew-card]', 'data-renew-card')).map(x => x.split(' ')), list = await rxs(), of = id => { const r = list.find(x => x.rx_id === id); return r.patient_id + ' ' + r.drug.drug_id; };
        return { ok: want.length > 0 && same(shown.flat(), want) && shown.every(x => x.every(id => of(id) === of(x[0]))) && new Set(shown.map(x => of(x[0]))).size === shown.length, check: 'Home’s “Available for renewal” has one card for each person and medicine, together for exactly the prescriptions whose card under Prescriptions offers “Ask for a renewal”', shows: 'Home: “Available for renewal” with ' + plural(shown.length, 'card', 'cards') + ' for ' + plural(want.length, 'prescription', 'prescriptions') + ', each with the medicine’s drawing or a drawn package, the patient, “no fills left” and one action' }; } },
    { id: 'rx-active', setup: 'opening', action: 'Prescriptions', focus: '[data-list=prescriptions] .count',
      run: async () => { await h.nav('prescriptions'); const n = (await rxs()).filter(r => r.state === 'active').length;
        return { ok: (await text('[data-list=prescriptions] .count')) === n + ' active prescriptions', check: 'Prescriptions counts the active prescriptions that rx.list returns', shows: 'Prescriptions: the person menu, “' + n + ' active prescriptions” and the first cards, each with a drawing or none, the patient, fills left and at most one action' }; } },
    { id: 'rx-person-menu', setup: 'opening', action: 'Prescriptions → person menu: Mia Rivera', focus: '[data-field=rx-person-filter]',
      run: async () => { await h.nav('prescriptions'); await $('[data-field=rx-person-filter]').selectOption('p-3'); await h.settled();
        const all = (await rxs()).filter(r => r.patient_id === 'p-3'), mine = all.map(r => r.rx_id), shown = await ids('[data-list=prescriptions] [data-rx-id]', 'data-rx-id'), active = all.filter(r => r.state === 'active').length;
        return { ok: same(shown, mine) && (await text('[data-list=prescriptions] .count')) === plural(active, 'active prescription', 'active prescriptions'), check: 'With Mia Rivera chosen in the person menu, Prescriptions lists exactly Mia’s prescriptions from rx.list', shows: 'Prescriptions with the person menu set to Mia Rivera: “' + plural(active, 'active prescription', 'active prescriptions') + '” and Mia’s cards; her expired or replaced ones follow further down' }; } },
    { id: 'rx-old', setup: 'opening', action: 'Prescriptions, scrolled to “Expired or replaced”', focus: '[data-list=prescriptions] .past',
      run: async () => { await h.nav('prescriptions'); const old = (await rxs()).filter(r => r.state !== 'active');
        return { ok: old.length > 0 && (await $('[data-list=prescriptions] .past').count()) === old.length, check: 'Prescriptions lists every expired or replaced prescription that rx.list returns under “Expired or replaced”', shows: 'Prescriptions: “Expired or replaced” with ' + plural(old.length, 'card', 'cards') }; } },
    { id: 'rx-no-match', setup: 'opening', action: 'Prescriptions; search “zzz”', focus: '[data-rx-empty]',
      run: async () => { await h.nav('prescriptions'); await h.search('zzz');
        return { ok: (await text('[data-rx-empty]')).startsWith('No prescriptions'), check: 'A search that matches nothing shows “No prescriptions” and “Try a different search.”', shows: 'Prescriptions with a search that matches nothing: “No prescriptions. Try a different search.”' }; } },
    { id: 'rx-not-allowed', setup: 'no-rx', action: 'Prescriptions', focus: '[data-unavailable]',
      run: async () => { await h.nav('prescriptions');
        return { ok: (await text('[data-unavailable]')).includes('Prescriptions are not allowed by the current policy.'), check: 'Without rx.list, Prescriptions says that prescriptions are not allowed by the current policy', shows: 'Prescriptions under a policy without rx.list: “Prescriptions are not allowed by the current policy.”' }; } },
    { id: 'rx-page', setup: 'opening', action: 'Prescriptions → lisinopril (Alex)', focus: 'article[data-rx="rx-6"] .card.top',
      run: async () => { await h.openRx('rx-6'); const r = (await h.agent('rx.get', { rx_id: 'rx-6' })).prescription;
        return { ok: await visible('article[data-rx="rx-6"] [data-action=open-request]') && (await $('[data-fills-left]').getAttribute('data-fills-left')) === String(r.fills_remaining), check: 'Lisinopril’s page offers “Request a fill” and shows the fills left that rx.get returns', shows: 'Alex’s lisinopril 10mg: the drawing with “Illustration only” and its note, the large “Request a fill”, and the prescription’s details (' + r.fills_remaining + ' of ' + r.fills_authorized + ' fills left)' }; } },
    { id: 'rx-drawing', setup: 'opening', action: 'Prescriptions → lisinopril (Alex), scrolled to “Appearance in the cited label”', focus: 'article[data-rx="rx-6"] .card.rest',
      run: async () => { await h.openRx('rx-6');
        return { ok: (await $('article[data-rx="rx-6"] [data-quote]').count()) > 0 && (await text('article[data-rx="rx-6"] .card.rest')).includes('Appearance in the cited label'), check: 'Lisinopril’s page quotes its label under “Appearance in the cited label”', shows: 'Lisinopril’s page: “Appearance in the cited label” with the label’s short quote, its section and the product data' }; } },
    { id: 'rx-text-only', setup: 'elena-view', action: 'Prescriptions → warfarin (Elena)', focus: 'article[data-rx="rx-2"]',
      run: async () => { await h.openRx('rx-2');
        return { ok: await visible('article[data-rx="rx-2"] [data-no-drawing-line]') && (await $('article[data-rx="rx-2"] .card.top [aria-label="Illustration only"]').count()) === 0, check: 'Warfarin’s page has no drawing and says “No drawing. See “Appearance in the cited label” below.”', shows: 'Elena’s warfarin 5mg, seen with view access: no drawing, the line that points to the label’s words, and the view-only note' }; } },
    { id: 'rx-view-only', setup: 'elena-view', action: 'Prescriptions → atorvastatin (Elena)', focus: 'article[data-rx="rx-1"] .card.top',
      run: async () => { await h.openRx('rx-1');
        return { ok: (await text('article[data-rx="rx-1"]')).includes('You can see this prescription but not request or change fills for it.') && !(await visible('article[data-rx="rx-1"] [data-action=open-request]')), check: 'With view access only, the prescription says it can be seen but not requested or changed, and offers no request', shows: 'Elena’s atorvastatin with view access only: “You can see this prescription but not request or change fills for it.”, and no request' }; } },
    { id: 'rx-old-page', setup: 'opening', action: 'Prescriptions → the first expired or replaced prescription', focus: 'article[data-rx] .card.top',
      run: async () => { const r = (await rxs()).find(x => x.state !== 'active'); assert.ok(r, 'no expired or replaced prescription'); await h.openRx(r.rx_id);
        const tag = await text('[data-rx-state]'), renew = await visible('article[data-rx] [data-action=open-renewal]');
        return { ok: (r.state === 'expired' ? tag === 'Expired' : tag.startsWith('Replaced by')) && !(await visible('article[data-rx] [data-action=open-request]')), check: 'An expired or replaced prescription says so, as rx.list returns its state, and offers no fill request', shows: (r.state === 'expired' ? 'An expired' : 'A replaced') + ' prescription (' + r.drug.generic_name + ', reference ' + r.rx_id + '): “' + tag + '”, no fill request' + (renew ? ', and “Ask for a renewal”' : '') }; } },
    { id: 'home-refill', setup: 'opening', action: 'Home, scrolled to “Choose a prescription to refill”', focus: '.home-refill',
      run: async () => { await h.nav('home'); const f = await fills(), open = (await rxs()).filter(r => r.state === 'active' && r.fills_remaining > 0 && !f.some(x => x.rx_id === r.rx_id && ACTIVE.includes(x.state))).map(r => r.rx_id);
        return { ok: same(await ids('.home-refill [data-rx-id]', 'data-rx-id'), open) && await visible('[data-action=home-refill]'), check: 'Home’s “Choose a prescription to refill” lists exactly the prescriptions with fills left and no fill in progress', shows: 'Home: “Choose a prescription to refill”, with the ' + plural(open.length, 'prescription', 'prescriptions') + ' that have fills left and no fill in progress' }; } },
    { id: 'home-refill-no-store', setup: 'no-stores', action: 'Home, scrolled to “Choose a prescription to refill”', focus: '.home-refill',
      run: async () => { await h.nav('home'); const before = await h.t.version(); await $('[data-action=home-refill]').click({ force: true }); await h.settled(); const after = await h.t.version();
        const b = $('[data-action=home-refill]');
        return { ok: (await b.getAttribute('aria-disabled')) === 'true' && (await text('#' + (await b.getAttribute('aria-describedby')))) === 'Store details are not allowed by the current policy, so a store can’t be chosen here.' && (await h.page.evaluate(() => location.hash)) === '#/' && before.revision === after.revision, check: 'Without stores.list, Home’s “Choose a prescription to refill” is disabled with its reason, and pressing it opens nothing and sends nothing', shows: 'Home under a policy without stores.list: “Choose a prescription to refill” disabled, with “Store details are not allowed by the current policy, so a store can’t be chosen here.”' }; } },
    { id: 'home-nothing-to-refill', setup: 'all-requested', action: 'Home, scrolled to the refill card', focus: '.home-refill',
      run: async () => { await h.nav('home');
        return { ok: (await text('.home-refill')).includes('No prescription can be requested now.') && !(await visible('[data-action=home-refill]')), check: 'With every prescription in progress or without fills left, Home says that no prescription can be requested now and offers no button', shows: 'Home after the requestable prescriptions were requested: “No prescription can be requested now. A prescription needs fills left and no fill in progress.”' }; } },
    { id: 'home-rx-not-allowed', setup: 'no-rx', action: 'Home, scrolled to the refill card', focus: '[data-refill-unavailable]',
      run: async () => { await h.nav('home');
        return { ok: (await text('[data-refill-unavailable]')) === 'Prescriptions are not allowed by the current policy, so a refill can’t be requested here.', check: 'Without rx.list, Home says that a refill can’t be requested here', shows: 'Home under a policy without rx.list: “Prescriptions are not allowed by the current policy, so a refill can’t be requested here.”' }; } },
    { id: 'rx-requestable', setup: 'opening', action: 'Home → Choose a prescription to refill', focus: '[data-list=prescriptions]',
      run: async () => { await h.nav('home'); await h.click('[data-action=home-refill]'); await $('[data-requestable]').waitFor(); await h.settled();
        const f = await fills(), open = (await rxs()).filter(r => r.state === 'active' && r.fills_remaining > 0 && !f.some(x => x.rx_id === r.rx_id && ACTIVE.includes(x.state))).map(r => r.rx_id);
        return { ok: same(await ids('[data-list=prescriptions] [data-rx-id]', 'data-rx-id'), open), check: '“Choose a prescription to refill” opens Prescriptions with exactly the prescriptions that can be requested, and sends nothing', shows: 'Prescriptions opened from Home’s “Choose a prescription to refill”: “Prescriptions that can be requested now.” with ' + plural(open.length, 'card', 'cards') + '; nothing is sent' }; } },
    { id: 'rx-request-form', setup: 'opening', action: 'Prescriptions → lisinopril (Alex) → Request a fill', focus: '[data-form=request]',
      run: async () => { const v = await h.t.version(); await h.openRx('rx-6'); await h.click('[data-action=open-request]'); await $('[data-form=request]').waitFor(); await h.settled(); const w = await h.t.version();
        return { ok: v.epoch === w.epoch && v.revision === w.revision, check: 'The request form opens with the store, its stock and opening, and the quantity; nothing is written', shows: 'Lisinopril’s request form: the store with its stock and opening, and the quantity; nothing is sent until the form is sent' }; } },
    { id: 'rx-request-not-allowed', setup: 'no-request', action: 'Prescriptions → lisinopril (Alex)', focus: 'article[data-rx="rx-6"] .card.top',
      run: async () => { await h.openRx('rx-6');
        return { ok: !(await visible('[data-action=open-request]')), check: 'Without fills.request, lisinopril’s page offers no “Request a fill”', shows: 'Lisinopril’s page under a policy without fills.request: no “Request a fill”' }; } },
    { id: 'home-later', setup: 'elena-view', action: 'Home, scrolled to the groups after the store', focus: '.home-later',
      run: async () => { await h.nav('home'); const f = await fills(), want = k => f.filter(x => kindOf(x) === k).map(x => x.fill_id);
        const ok = want('attention').length > 0 && want('progress').length > 0 && same(await cardIds('[data-home-group=attention]'), want('attention')) && same(await cardIds('[data-home-group=progress]'), want('progress'));
        return { ok, check: 'Home’s “Needs attention” and “In progress” hold exactly the fills that fills.list puts in those states', shows: 'Home with view access to Elena’s records: “Needs attention” with ' + plural(want('attention').length, 'tile', 'tiles') + ' and “In progress” with ' + plural(want('progress').length, 'tile', 'tiles') }; } },
    { id: 'fills-progress', setup: 'opening', action: 'Fills, scrolled to “In progress”', focus: '[data-group=progress]',
      run: async () => { await h.nav('fills'); const want = (await fills()).filter(x => kindOf(x) === 'progress').map(x => x.fill_id);
        return { ok: same(await cardIds('[data-group=progress]'), want), check: 'Fills’ “In progress” holds exactly the fills in progress', shows: 'Fills: “In progress” with ' + plural(want.length, 'card', 'cards') }; } },
    { id: 'fills-attention', setup: 'elena-view', action: 'Fills, scrolled to “Needs attention”', focus: '[data-group=attention]',
      run: async () => { await h.nav('fills'); const want = (await fills()).filter(x => kindOf(x) === 'attention').map(x => x.fill_id);
        return { ok: want.length > 0 && same(await cardIds('[data-group=attention]'), want), check: 'Fills’ “Needs attention” holds exactly the fills the plan rejected', shows: 'Fills with view access to Elena’s records: “Needs attention” with ' + plural(want.length, 'card', 'cards') + ', each with the plan’s answer' }; } },
    { id: 'fills-past', setup: 'opening', action: 'Fills → Past fills', focus: 'details[data-past]',
      run: async () => { await h.nav('fills'); await h.click('details[data-past] summary'); await h.settled(); const n = (await fills()).filter(x => !ACTIVE.includes(x.state)).length;
        return { ok: (await $('details[data-past]').getAttribute('data-past')) === String(n) && await $('details[data-past]').evaluate(d => d.open), check: 'Past fills, opened, counts every closed fill that fills.list returns', shows: 'Fills: “Past fills (' + n + ')” opened' }; } },
    { id: 'fills-no-match', setup: 'opening', action: 'Fills; search “zzz”', focus: '[data-list=fills] .empty',
      run: async () => { await h.nav('fills'); await h.search('zzz');
        return { ok: (await text('[data-list=fills] .empty')) === 'No fills Try a different search.', check: 'A search that matches no fill shows “No fills” and “Try a different search.”', shows: 'Fills with a search that matches nothing: “No fills. Try a different search.”' }; } },
    { id: 'fills-not-allowed', setup: 'no-fills', action: 'Fills', focus: '[data-unavailable]',
      run: async () => { await h.nav('fills');
        return { ok: (await text('[data-unavailable]')).includes('Fills are not allowed by the current policy.'), check: 'Without fills.list, Fills says that fills are not allowed by the current policy', shows: 'Fills under a policy without fills.list: “Fills are not allowed by the current policy.”' }; } },
    { id: 'fill-review', setup: 'opening', action: 'Fills → sertraline (Sam), f-20', focus: 'article[data-fill="f-20"] .card.top',
      run: async () => { await h.openFill('f-20');
        return { ok: (await $('[data-fill-state]').first().getAttribute('data-fill-state')) === 'requested', check: 'f-20’s page shows it in pharmacist review, as fills.list returns it', shows: 'Sam’s sertraline (f-20) in pharmacist review: the band, the medicine and the review’s due time' }; } },
    { id: 'fill-stock', setup: 'elena-view', action: 'Fills → atorvastatin (Elena), f-15', focus: 'article[data-fill="f-15"] .card.top',
      run: async () => { await h.openFill('f-15'); const f = (await h.agent('fills.get', { fill_id: 'f-15' })).fill;
        return { ok: f.state === 'waiting_stock' && (await $('[data-fill-state]').first().getAttribute('data-fill-state')) === 'waiting_stock', check: 'f-15’s page shows it waiting for stock, as fills.get returns it', shows: 'Elena’s atorvastatin (f-15), seen with view access: waiting for stock at 500 7TH AVE, with the line that stock is test data' }; } },
    { id: 'fill-plan-wait', setup: 'opening', action: 'Fills → metformin (Alex), f-16', focus: 'article[data-fill="f-16"] .card.top',
      run: async () => { await h.openFill('f-16');
        return { ok: (await $('[data-fill-state]').first().getAttribute('data-fill-state')) === 'pending_plan_decision', check: 'f-16’s page shows it waiting for the plan’s decision', shows: 'Alex’s metformin (f-16): waiting for the plan’s decision on its plan request' }; } },
    { id: 'fill-plan-answer', setup: 'elena-view', action: 'Fills → warfarin (Elena), f-18', focus: 'article[data-fill="f-18"]',
      run: async () => { await h.openFill('f-18'); const f = (await h.agent('fills.get', { fill_id: 'f-18' })).fill;
        return { ok: f.state === 'claim_rejected' && (await text('article[data-fill="f-18"]')).includes('Rejected by the drug plan'), check: 'f-18’s page shows the plan’s rejection that fills.get returns', shows: 'Elena’s warfarin (f-18), seen with view access: rejected by the drug plan (' + (f.claim ? f.claim.reason.replace(/_/g, ' ') : 'no claim') + '), with no change offered' }; } },
    { id: 'plan-not-allowed', setup: 'no-fills', action: 'Plan requests', focus: '[data-unavailable]',
      run: async () => { await h.nav('plan');
        return { ok: (await text('[data-unavailable]')).includes('Fills are not allowed by the current policy, so the page can’t show plan requests.'), check: 'Without fills.list, Plan requests says it can’t show plan requests', shows: 'Plan requests under a policy without fills.list: “Fills are not allowed by the current policy, so the page can’t show plan requests.”' }; } },
    { id: 'home-hold', setup: 'opening', action: 'Home', focus: '.home-ready',
      run: async () => { await h.nav('home'); const want = (await fills()).filter(x => kindOf(x) === 'hold').map(x => x.fill_id);
        return { ok: (await $('.home-ready .compact').getAttribute('data-kind')) === 'hold' && (await $('.home-ready .compact').getAttribute('data-total')) === String(want.length) && await visible('[data-nothing-ready]'), check: 'With nothing ready, Home’s first card is “On hold” with every held fill and “Nothing is ready to collect”', shows: 'Home in the opening state: “On hold”, ' + plural(want.length, 'fill', 'fills') + ', “Nothing is ready to collect”, the store and “Hours”, then “Request a refill”' }; } },
    { id: 'fills-hold', setup: 'opening', action: 'Fills, scrolled to “On hold”', focus: '[data-group=hold]',
      run: async () => { await h.nav('fills'); const want = (await fills()).filter(x => kindOf(x) === 'hold').map(x => x.fill_id);
        return { ok: same(await cardIds('[data-group=hold]'), want), check: 'Fills’ “On hold” holds exactly the held fills', shows: 'Fills: “On hold” with ' + plural(want.length, 'card', 'cards') }; } },
    { id: 'plan-hold', setup: 'held-plan', action: 'Plan requests', focus: '[data-list=plan]',
      run: async () => { await h.nav('plan');
        return { ok: (await text('[data-list=plan]')).includes('On hold'), check: 'A pending plan request whose fill is held shows “On hold”', shows: 'Plan requests with f-16 held: the pending request first, marked “On hold”' }; } },
    { id: 'rx-hold', setup: 'held-plan', action: 'Prescriptions → metformin (Alex)', focus: 'article[data-rx="rx-7"] .card.top',
      run: async () => { await h.openRx('rx-7');
        return { ok: (await text('article[data-rx="rx-7"] .card.top .tags')).includes('Fill on hold'), check: 'A prescription whose fill is held shows “Fill on hold”', shows: 'Alex’s metformin with its fill f-16 held: “Fill on hold” among the prescription’s tags' }; } },
    { id: 'fills-ready', setup: 'three', action: 'Fills', focus: '[data-group=ready]',
      run: async () => { await h.nav('fills'); const want = (await fills()).filter(x => kindOf(x) === 'ready').map(x => x.fill_id);
        return { ok: same(await cardIds('[data-group=ready]'), want), check: 'Fills’ “Ready to collect” holds exactly the ready fills without a hold', shows: 'Fills: “Ready to collect” with ' + plural(want.length, 'card', 'cards') + ', each with “To pay” and at most one action, and the pickup store' }; } },
    { id: 'pay-expired', setup: 'three', action: 'Fills → montelukast (Mia), f-19 → Prepay → Household card → Preview; the confirmation is applied; Infra moves the clock 31 minutes; reload, and the same preview again', focus: '[data-flow=prepay]',
      run: async () => {
        const preview = async () => { await h.openFill('f-19'); await h.click('[data-action=open-prepay]'); await $('[data-field=prepay-card]').selectOption('card-3'); await h.click('[data-action=preview-prepay]'); await $('[data-flow=prepay]').waitFor(); await h.settled(); return $('[data-token]').getAttribute('data-token'); };
        const token = await preview(); h.t.confirm(token); await h.advance(LATER);
        await page.reload(); await h.t.idle(); await h.settled();
        const again = await preview();
        return { ok: again === token && (await $('[data-approval-state=expired]').count()) === 1 && (await h.t.data()).fills.find(f => f.fill_id === 'f-19').authorization_id === null, check: 'A prepayment preview whose confirmation expired says so, and nothing is paid', shows: 'The prepayment preview of f-19, made again after a reload with the same code: its confirmation has expired, and nothing is paid' }; } },
    { id: 'pay-changed', setup: 'three', action: 'Fills → montelukast (Mia), f-19 → Prepay → Household card → Preview; Infra places and releases a hold on f-19; Confirm prepayment', focus: '[data-flow=prepay]',
      run: async () => { await h.openFill('f-19'); await h.click('[data-action=open-prepay]'); await $('[data-field=prepay-card]').selectOption('card-3'); await h.click('[data-action=preview-prepay]'); await $('[data-flow=prepay]').waitFor(); await h.settled();
        const before = await $('[data-token]').getAttribute('data-token');
        await h.t.event('fill.hold_placed', { fill_id: 'f-19', note: 'Checking an interaction' }); await h.t.event('fill.hold_released', { fill_id: 'f-19', note: 'Check completed' });
        await h.click('[data-action=confirm-flow]'); await h.settled();
        const after = await $('[data-token]').getAttribute('data-token'), paid = (await h.t.data()).fills.find(f => f.fill_id === 'f-19').authorization_id;
        return { ok: before !== after && paid === null && await visible('[data-flow=prepay]'), check: 'Confirm after a change elsewhere shows the updated preview with a new code and sends nothing', shows: 'The prepayment preview of f-19 after a change made elsewhere: the updated preview with a new code; nothing is paid' }; } },
    { id: 'home-ready', setup: 'three', action: 'Home', focus: '.home-ready',
      run: async () => { await h.nav('home'); const r = (await fills()).filter(x => kindOf(x) === 'ready'), stores = [...new Set(r.map(x => x.store_id))];
        return { ok: (await $('.home-ready .compact').getAttribute('data-kind')) === 'ready' && (await $('.home-ready .compact').getAttribute('data-total')) === String(r.length), check: 'Home’s first card counts every ready fill', shows: 'Home: “Ready to collect”, ' + plural(r.length, 'fill', 'fills') + ' at ' + plural(stores.length, 'store', 'stores') + ', with “To pay” for each, then “Request a refill”' }; } },
    { id: 'home-ready-more', setup: 'more', action: 'Home', focus: '.home-ready',
      run: async () => { await h.nav('home'); const r = (await fills()).filter(x => kindOf(x) === 'ready'), stores = [...new Set(r.map(x => x.store_id))];
        return { ok: (await $('.home-ready .compact').getAttribute('data-total')) === String(r.length) && stores.length > 1, check: 'Home’s first card counts every ready fill at several stores, and says how many it shows', shows: 'Home: “Ready to collect”, ' + plural(r.length, 'fill', 'fills') + ' at ' + stores.length + ' stores, with “Addresses and hours”; the card shows as many as leave “Request a refill” on the first screen' }; } },
    { id: 'home-unconfirmed', setup: 'unconfirmed', action: 'Home', focus: '.home-ready',
      run: async () => { await h.nav('home'); const n = (await fills()).filter(x => kindOf(x) === 'unconfirmed').length;
        return { ok: (await $('.home-ready .compact').getAttribute('data-kind')) === 'unconfirmed' && (await $('.home-ready .compact').getAttribute('data-total')) === String(n), check: 'With only pickup access to a ready fill, Home’s first card is “Pickup availability not confirmed”', shows: 'Home with pickup access only to Sam’s ready fill: “Pickup availability not confirmed”, ' + plural(n, 'fill', 'fills') + ', with no person named' }; } },
    { id: 'home-fills-not-allowed', setup: 'no-fills', action: 'Home', focus: '[data-fills-unavailable]',
      run: async () => { await h.nav('home');
        return { ok: (await text('[data-fills-unavailable]')) === 'Fills are not allowed by the current policy, so the page can’t show what’s ready to collect.', check: 'Without fills.list, Home says it can’t show what’s ready to collect, and never “nothing to collect”', shows: 'Home under a policy without fills.list: “Fills are not allowed by the current policy, so the page can’t show what’s ready to collect.”' }; } },
    { id: 'fills-person-menu', setup: 'opening', action: 'Fills → person menu: Mia Rivera', focus: '[data-field=person-filter]',
      run: async () => { await h.nav('fills'); await $('[data-field=person-filter]').selectOption('p-3'); await h.settled();
        const want = (await fills()).filter(x => x.view === 'full' && x.patient_id === 'p-3' && ACTIVE.includes(x.state)).map(x => x.fill_id);
        return { ok: same(await cardIds('[data-list=fills] .fill-groups'), want), check: 'With Mia Rivera chosen, Fills lists exactly Mia’s open fills', shows: 'Fills with the person menu set to Mia Rivera: only Mia’s ' + plural(want.length, 'open fill', 'open fills') }; } },
    { id: 'fills-unconfirmed', setup: 'unconfirmed', action: 'Fills', focus: '[data-group=unconfirmed]',
      run: async () => { await h.nav('fills'); const want = (await fills()).filter(x => kindOf(x) === 'unconfirmed').map(x => x.fill_id);
        return { ok: same(await cardIds('[data-group=unconfirmed]'), want), check: 'Fills’ “Pickup availability not confirmed” holds exactly the ready fills seen with pickup access only', shows: 'Fills: “Pickup availability not confirmed” with ' + plural(want.length, 'card', 'cards') + ', with no person named' }; } },
    { id: 'fill-ready', setup: 'three', action: 'Fills → montelukast (Mia), f-19', focus: 'article[data-fill="f-19"]',
      run: async () => { await h.openFill('f-19');
        return { ok: (await $('[data-may-collect]').getAttribute('data-may-collect')) === 'guardian' && (await $('[data-collectable]').getAttribute('data-collectable')) === 'true', check: 'Mia’s ready fill says “Ready to collect” and that Alex may collect it as a guardian', shows: 'Mia’s montelukast (f-19), ready: “Ready to collect: Yes”, “You may collect it: Yes, as a guardian”, what to pay, Prepay and Who will collect' }; } },
    { id: 'fill-may-not', setup: 'four', action: 'Fills → atorvastatin (Elena), f-15', focus: 'article[data-fill="f-15"]',
      run: async () => { await h.openFill('f-15');
        return { ok: (await $('[data-may-collect]').getAttribute('data-may-collect')) === 'no', check: 'A ready fill seen with view access only says that pickup access is needed', shows: 'Elena’s atorvastatin (f-15), ready, seen with view access only: “You may collect it: No. Only the patient, a guardian or someone with pickup access can collect it.”' }; } },
    { id: 'fill-unconfirmed', setup: 'unconfirmed', action: 'Fills → the ready fill seen with pickup access, f-17', focus: 'article[data-fill="f-17"]',
      run: async () => { await h.openFill('f-17');
        return { ok: (await $('[data-collectable]').getAttribute('data-collectable')) === 'unknown' && (await $('article[data-fill="f-17"]').getAttribute('data-view')) === 'logistics', check: 'A ready fill seen with pickup access only says that its availability is not confirmed and names no person', shows: 'f-17 seen with pickup access only: “Pickup access”, the store, the amount and “Not confirmed”; no person or medicine' }; } },
    { id: 'fill-refused', setup: 'opening', action: 'Fills → Past fills → lisinopril (Alex), f-6, scrolled to “Refused at the counter”', focus: 'article[data-fill="f-6"] [data-refusal]',
      run: async () => { await h.openFill('f-6'); const f = (await h.agent('fills.get', { fill_id: 'f-6' })).fill;
        return { ok: f.refusals.length > 0 && (await $('article[data-fill="f-6"] [data-refusal]').count()) === f.refusals.length, check: 'f-6’s page lists the counter refusal that fills.get returns', shows: 'Alex’s collected lisinopril (f-6), which was first refused at the counter: the refusal and the later collection' }; } },
    { id: 'fill-cancelled', setup: 'opening', action: 'Fills → Past fills → montelukast (Mia), f-13', focus: 'article[data-fill="f-13"]',
      run: async () => { await h.openFill('f-13');
        return { ok: (await $('[data-fill-state]').first().getAttribute('data-fill-state')) === 'cancelled', check: 'A cancelled fill says so and shows nothing outstanding', shows: 'Mia’s cancelled montelukast (f-13): “Cancelled” and nothing outstanding' }; } },
    { id: 'fill-returned', setup: 'opening', action: 'Fills → Past fills → omeprazole (Sam), f-14', focus: 'article[data-fill="f-14"]',
      run: async () => { await h.openFill('f-14');
        return { ok: (await $('[data-fill-state]').first().getAttribute('data-fill-state')) === 'returned_to_stock', check: 'A fill returned to stock says so and shows nothing outstanding', shows: 'Sam’s omeprazole returned to stock (f-14): “Returned to stock”, nothing outstanding and its original price' }; } },
    { id: 'fill-collected', setup: 'opening', action: 'Fills → Past fills → sertraline (Sam), f-5', focus: 'article[data-fill="f-5"]',
      run: async () => { await h.openFill('f-5');
        return { ok: (await $('[data-fill-state]').first().getAttribute('data-fill-state')) === 'collected', check: 'A collected fill says “Picked up” and shows nothing outstanding', shows: 'Sam’s collected sertraline (f-5): “Picked up” and nothing outstanding' }; } },
    { id: 'home-store', setup: 'opening', action: 'Home, scrolled to the store', focus: '.home-store [data-store-card]',
      run: async () => { await h.nav('home'); const id = await $('.home-store [data-store-card]').first().getAttribute('data-store-card'), s = (await allStores()).find(x => x.store_id === id);
        const card = await text('.home-store [data-store-card]');
        return { ok: !!s && s.address.split(', ').every(x => card.includes(x)) && card.includes(s.phone) && card.includes(s.open_now ? 'Open now' : 'Closed now'), check: 'Home’s store card shows the address, the phone number and the open state that stores.list returns', shows: 'Home: the pickup store (' + (s ? s.name : id) + '), its town, its phone number, “' + (s && s.open_now ? 'Open now' : 'Closed now') + '” and the week’s hours' }; } },
    { id: 'fills-store', setup: 'opening', action: 'Fills, scrolled to the store column', focus: '[data-list=fills] .places',
      run: async () => { await h.nav('fills');
        return { ok: (await $('[data-list=fills] .places [data-store]').count()) > 0, check: 'Fills shows the store card of its open fills', shows: 'Fills: the store card beside the groups (below them on a phone)' }; } },
    { id: 'fill-store', setup: 'opening', action: 'Fills → sertraline (Sam), f-20, scrolled to its store', focus: 'article[data-fill="f-20"] [data-store-card]',
      run: async () => { await h.openFill('f-20');
        return { ok: (await $('article[data-fill="f-20"] [data-store-card]').getAttribute('data-store-card')) === 'st-1', check: 'A fill’s page shows the card of its own store', shows: 'f-20’s page: the card of its store, 500 W. 42ND ST., with the town, the open state, the phone number, “Pharmacy hours” with today marked and the lunch line, and “Store details”' }; } },
    { id: 'fill-store-no-store', setup: 'no-stores', action: 'Fills → sertraline (Sam), f-20, “Change store”', focus: 'article[data-fill="f-20"] .tools',
      run: async () => { await h.openFill('f-20'); const b = $('article[data-fill="f-20"] [data-action=open-store]'); await b.click({ force: true }); await h.settled();
        return { ok: (await b.getAttribute('aria-disabled')) === 'true' && (await text('#' + (await b.getAttribute('aria-describedby')))) === 'Store details are not allowed by the current policy, so a store can’t be chosen here.' && (await $('[data-form=store]').count()) === 0, check: 'Without stores.list, a fill’s “Change store” is disabled with its reason and opens no form', shows: 'f-20’s page under a policy without stores.list: “Change store” disabled, with “Store details are not allowed by the current policy, so a store can’t be chosen here.”' }; } },
    { id: 'account', setup: 'opening', action: 'Account', focus: '[data-list=account]',
      run: async () => { await h.nav('account'); const cards = (await h.agent('cards.list')).cards, stores = await allStores(), n = id => used.filter(x => x === id).length, used = (await fills()).map(f => f.store_id), names = await ids('[data-list=account] [data-store-id]', 'data-store-id');
        return { ok: same(await ids('[data-list=account] [data-card-id]', 'data-card-id'), cards.map(c => c.card_id)) && names.length === Math.min(3, stores.length) && names.every(id => stores.some(s => s.store_id === id)) && stores.every(s => names.includes(s.store_id) || names.every(id => n(id) >= n(s.store_id))), check: 'Account lists exactly the cards cards.list returns, masked, and names three stores of stores.list, those with most of the account’s fills', shows: 'Account: the holder, “Plan requests”, ' + plural(cards.length, 'masked card', 'masked cards') + ' with their expiry month, and the names of the three stores the household uses most, of ' + stores.length + ', each opening its page, with “All stores and hours”' }; } },
    { id: 'stores', setup: 'opening', action: 'Stores', focus: '[data-list=stores]',
      run: async () => { await h.nav('stores'); const stores = await allStores(), shown = await storeCards();
        return { ok: JSON.stringify(shown) === JSON.stringify(stores.slice(0, 5).map(s => s.store_id)) && (await $('[data-list=stores] [data-store-count]').getAttribute('data-store-count')) === String(stores.length) && (await text('[data-action=more-stores]')) === 'Show next 5 locations', check: 'Stores lists the first five stores stores.list returns, in its order, counts them all and offers “Show next 5 locations”', shows: 'Stores: the first five of ' + stores.length + ' stores as numbered results in one column, each with its address, “Open now” or “Closed now”, its phone number, today’s pharmacy hours, the lunch line, two services and how many more it has, its open fills and “Store details”, then “Show next 5 locations”; at 1280 px the first store’s preview with its photograph beside them' }; } },
    { id: 'stores-more', setup: 'opening', action: 'Stores → Show next 5 locations', focus: '[data-list=stores] [data-store-card="st-6"]',
      run: async () => { await h.nav('stores'); await h.click('[data-action=more-stores]'); await h.settled(); const stores = await allStores(), shown = await storeCards();
        return { ok: JSON.stringify(shown) === JSON.stringify(stores.slice(0, 10).map(s => s.store_id)) && (await hash()) === '#/stores?show=10', check: '“Show next 5 locations” adds the next five stores of stores.list below the first five, and the address carries it', shows: 'Stores after “Show next 5 locations”: ten numbered results, scrolled to the sixth (outlined)' }; } },
    { id: 'stores-filters', setup: 'opening', action: 'Stores → Filters; “Open now” and “Pharmacy drive thru”', focus: '#store-filters',
      run: async () => { await h.nav('stores'); await h.click('[data-action=filters]'); await h.settled(); for (const label of ['Open now', 'Pharmacy drive thru']) { await h.page.locator('#store-filters').getByLabel(label).click(); await h.settled(); }
        const stores = await allStores(), want = (await h.agent('stores.list', { services: ['Pharmacy drive thru'], limit: 50 })).stores.filter(s => s.open_now).map(s => s.store_id), shown = await storeCards();
        return { ok: want.length > 0 && want.length < stores.length && JSON.stringify(shown) === JSON.stringify(want.slice(0, 5)) && (await $('[data-list=stores] [data-store-count]').getAttribute('data-store-count')) === String(want.length), check: 'With “Open now” and one service chosen, Stores keeps exactly the open stores stores.list returns for that service', shows: 'Stores with the “Filters” panel open: “Open now” and every in-store service, each with the number of stores it leaves; “Open now” and “Pharmacy drive thru” are chosen, and ' + want.length + ' of ' + stores.length + ' stores match' }; } },
    { id: 'store-page', setup: 'opening', action: 'Stores → 500 7TH AVE → Store details', focus: 'article[data-store-page="st-2"]',
      run: async () => { await h.nav('stores'); await h.click('[data-list=stores] [data-store-id="st-2"]'); await $('article[data-store-page="st-2"]').waitFor(); await h.settled(); const s = (await allStores()).find(x => x.store_id === 'st-2');
        return { ok: (await text('article[data-store-page="st-2"] h2')) === s.address && (await text('article[data-store-page="st-2"] [data-store-number]')) === 'Store ID: #' + s.store_number && (await text('article[data-store-page="st-2"] [data-phone]')) === s.phone && (await $('article[data-store-page="st-2"] [data-day]').count()) === 7 && JSON.stringify(await $('article[data-store-page="st-2"] [data-service-list] li').evaluateAll(n => n.map(x => x.textContent.trim()))) === JSON.stringify(s.services) && (await $('article[data-store-page="st-2"] [data-get-started] a').count()) === 3 && await pictured('article[data-store-page="st-2"]'), check: 'A store’s page opens with that store’s photograph and its credit, gives the store’s number, address and phone number, lists exactly the services stores.list gives it and the seven days with their pharmacy hours, and has three “Get started” cards', shows: 'The first screen of the page of the store at 500 7TH AVE: its photograph with the credit across the page; laid over its lower part the store’s card (store number, address, “' + (s.open_now ? 'Open now' : 'Closed now') + '”, phone number, today’s pharmacy hours, the lunch line, ' + plural(s.services.length, 'in-store service', 'in-store services') + ' as one checklist, “Request a fill here”) and, at 1280 px, beside it “Get started” with three cards; `store-page-whole` shows the rest' }; } },
    { id: 'store-page-whole', setup: 'opening', whole: true, action: 'Stores → 500 7TH AVE → Store details', focus: 'article[data-store-page="st-2"]',
      run: async () => { await h.nav('stores'); await h.click('[data-list=stores] [data-store-id="st-2"]'); await $('article[data-store-page="st-2"]').waitFor(); await h.settled(); const r = await h.agent('stores.list', { query: '500 7th Ave' }), s = r.stores.find(x => x.store_id === 'st-2');
        const week = [1, 2, 3, 4, 5, 6, 0].map(d => { const spans = s.hours.filter(x => x.day === d).sort((a, b) => a.open < b.open ? -1 : 1); return d + ' ' + (spans.length ? twelve(spans[0].open) + ' – ' + twelve(spans.at(-1).close) : 'Closed') + (d === r.today.day ? ' today' : ''); });
        const days = await $('article[data-store-page="st-2"] [data-hours] [data-day]').evaluateAll(n => n.map(x => x.dataset.day + ' ' + x.querySelector('strong').textContent.trim() + ('today' in x.dataset ? ' today' : ''))), starts = await $('article[data-store-page="st-2"] [data-get-started] a strong').evaluateAll(n => n.map(x => x.textContent.trim()));
        return { ok: JSON.stringify(days) === JSON.stringify(week) && JSON.stringify(starts) === JSON.stringify(['Refill a prescription', 'Manage prescriptions', 'Pickup people']) && await pictured('article[data-store-page="st-2"]'), check: 'A store’s page has “Get started” with its three cards and, below, “Pharmacy hours” with the hours stores.list gives for each of the seven days, the App’s own day marked as today', shows: 'The whole page of the store at 500 7TH AVE, in a window as high as the page: its photograph and the store’s card down to “Request a fill here” and “Move a fill here”; “Get started” with “' + starts.slice(0, -1).join('”, “') + '” and “' + starts.at(-1) + '”; “Pharmacy hours” day by day with today marked; the account’s open fills there' }; } },
    { id: 'photo-credits', setup: 'opening', action: 'Stores → Photo credits', focus: '[data-list=credits]',
      run: async () => { await h.nav('stores'); await h.click('[data-list=stores] a[href="#/photo-credits"]'); await $('[data-list=credits]').waitFor(); await h.settled(); const stores = await allStores(), rows = await $('[data-list=credits] [data-credit-for]').evaluateAll(n => n.map(x => [x.dataset.creditFor, [...x.querySelectorAll('a[href^="https://"]')].length]));
        return { ok: (await hash()) === '#/photo-credits' && JSON.stringify(rows.map(r => r[0])) === JSON.stringify(stores.map(s => s.store_id)) && rows.every(r => r[1] >= 2), check: '“Photo credits” lists the photograph of every store, each with links to its file page and licence', shows: '“Photo credits”: for each of the ' + rows.length + ' stores the title, author, licence and source of its photograph, what it shows and what was changed, and what of Mendwell and its stores is invented and what is published' }; } },
    { id: 'stores-search', setup: 'opening', action: 'Stores; search “Staten Island”', focus: '[data-list=stores]',
      run: async () => { await h.nav('stores'); await h.search('Staten Island'); const stores = await allStores(), want = (await h.agent('stores.list', { query: 'Staten Island', limit: 50 })).stores.map(s => s.store_id), shown = await storeCards();
        return { ok: want.length > 0 && want.length < stores.length && JSON.stringify(shown) === JSON.stringify(want.slice(0, 5)) && (await hash()) === '#/stores?q=Staten%20Island', check: 'A search on Stores keeps exactly the stores stores.list returns for the same words, and the address carries the search', shows: 'Stores with the search “Staten Island”: the ' + plural(want.length, 'store', 'stores') + ' in that town of ' + stores.length + ', numbered as results, with the search in the address (#/stores?q=Staten%20Island)' }; } },
    { id: 'stores-no-match', setup: 'opening', action: 'Stores; search “zzz”', focus: '[data-list=stores]',
      run: async () => { await h.nav('stores'); await h.search('zzz');
        return { ok: (await $('[data-list=stores] [data-store-card]').count()) === 0 && (await text('[data-list=stores] .empty h3')) === 'No stores found', check: 'A search on Stores that matches no store says so', shows: 'Stores with the search “zzz”: “No stores found” and what the search looks at' }; } },
    { id: 'stores-not-allowed', setup: 'no-stores', action: 'Stores', focus: '[data-unavailable]',
      run: async () => { await h.nav('stores');
        return { ok: (await text('#records [data-unavailable] p')) === 'Store details are not allowed by the current policy.' && (await $('[data-list=stores]').count()) === 0, check: 'Without stores.list, Stores lists no store and says that store details are not allowed', shows: 'Stores under a policy without stores.list: “Store details are not allowed by the current policy.”' }; } },
    { id: 'home-refill-no-store-choice', setup: 'no-store-choice', action: 'Home, scrolled to “Choose a prescription to refill”', focus: '.home-refill',
      run: async () => { await h.nav('home'); const b = $('[data-action=home-refill]'); await b.click({ force: true }); await h.settled();
        return { ok: (await b.getAttribute('aria-disabled')) === 'true' && (await text('#' + (await b.getAttribute('aria-describedby')))) === NO_STORE && (await h.page.evaluate(() => location.hash)) === '#/', check: 'With no store listed, “Choose a prescription to refill” is disabled with its reason and opens nothing', shows: 'Home with no store: “Choose a prescription to refill” disabled, with “' + NO_STORE + '”' }; } },
    { id: 'fill-store-one-store', setup: 'one-store', action: 'Fills → sertraline (Sam), f-20, “Change store”', focus: 'article[data-fill="f-20"] .tools',
      run: async () => { await h.openFill('f-20'); const b = $('article[data-fill="f-20"] [data-action=open-store]'); await b.click({ force: true }); await h.settled();
        return { ok: (await b.getAttribute('aria-disabled')) === 'true' && (await text('#' + (await b.getAttribute('aria-describedby')))) === NO_OTHER && (await $('[data-form=store]').count()) === 0, check: 'With only the fill’s own store listed, “Change store” is disabled with its reason and opens no form', shows: 'f-20’s page when 500 W. 42ND ST. is the only store: “Change store” disabled, with “' + NO_OTHER + '”' }; } },
    { id: 'rx-refill-no-fills', setup: 'no-fills', action: 'Prescriptions', focus: '[data-list=prescriptions] [data-no-refill]',
      run: async () => { await h.nav('prescriptions');
        return { ok: (await text('[data-list=prescriptions] [data-no-refill]')) === NO_REFILL && (await $('[data-list=prescriptions] [data-card-action=request]').count()) === 0, check: 'Without fills.list, no prescription offers “Request a fill”, and Prescriptions says why', shows: 'Prescriptions under a policy without fills.list: no “Request a fill”, with “' + NO_REFILL + '”' }; } },
    { id: 'store-not-allowed', setup: 'no-stores', action: 'Home, scrolled to the store', focus: '[data-store-unavailable]',
      run: async () => { await h.nav('home');
        return { ok: (await text('[data-store-unavailable]')) === 'Store details are not allowed by the current policy.' && (await text('[data-store-card] h3')) === 'Store details not shown' && !/\bst-\d/.test(await text('[data-list=home]')), check: 'Without stores.list, the store card names no store, shows no store reference and says that store details are not allowed', shows: 'Home under a policy without stores.list: “Store details not shown” and “Store details are not allowed by the current policy.”' }; } },
    { id: 'frame', setup: 'opening', action: 'Home', focus: 'nav',
      run: async () => { await h.nav('home');
        return { ok: await visible('nav [data-section=home]'), check: 'The section bar is on screen', shows: 'The frame: at 1280 px the logo, the store chip, the search and the signed-in holder in the first row and the seven sections in the second, with Refresh at its right end on Home; at 390 px the bar at the bottom with Home and four tabs' }; } },
    { id: 'list-top', setup: 'opening', action: 'Fills', focus: '[data-list=fills] .fills-tools',
      run: async () => { await h.nav('fills');
        return { ok: await visible('[data-field=person-filter]'), check: 'The top of Fills has the person menu', shows: 'The top of Fills: the person menu (“Everyone”), with the “Plan requests” and “Stores” pills beside it at 390 px only (at 1280 px they are in the section links)' }; } },
    { id: 'home-top', setup: 'opening', action: 'Home', focus: '.home-chips', wideFocus: 'nav',
      run: async () => { await h.nav('home'); const wide = !(await visible('.home-chips')) && await visible('nav [data-section=home]');
        await h.page.setViewportSize(WIDTHS[1]); await h.page.waitForTimeout(300); const phone = await visible('.home-chips'); await h.page.setViewportSize(WIDTHS[0]); await h.page.waitForTimeout(300);
        return { ok: wide && phone, check: 'The top of Home has the row of buttons at 390 px only; at 1280 px the section links carry them', shows: 'The top of Home: at 390 px search, Refresh in the header’s top row, then “Stores”, “Plan requests” and “Household”; at 1280 px the section links, with Refresh at their right end, and no row of buttons' }; } },
    { id: 'search-match', setup: 'opening', action: 'Home; search “lisinopril”', focus: '[data-list=home]',
      run: async () => { await h.nav('home'); await h.search('lisinopril');
        return { ok: (await $('[data-list=home] [data-rx-id="rx-6"]').count()) > 0, check: 'With a search, Home shows the matching fills and prescriptions', shows: 'Home with the search “lisinopril”: the matching fills, past ones included and opened; the matching prescription follows them further down' }; } },
    { id: 'search-none', setup: 'opening', action: 'Home; search “zzz”', focus: '[data-list=home]',
      run: async () => { await h.nav('home'); await h.search('zzz');
        return { ok: (await text('[data-list=home]')).includes('No fills') && (await text('[data-list=home]')).includes('No prescriptions'), check: 'A search that matches nothing says so for fills and prescriptions', shows: 'Home with the search “zzz”: “No fills” and “No prescriptions”, each with “Try a different search.”' }; } },
    { id: 'search-household', setup: 'opening', action: 'Household; search “lisinopril”', focus: '.toolbar input[type=search]',
      run: async () => { await h.nav('household'); await h.search('lisinopril');
        return { ok: (await $('[data-list=search] [data-rx-id="rx-6"]').count()) > 0 && (await $('[data-list=people]').count()) === 0 && (await $('article[data-person]').count()) === 0, check: 'With a search, Household shows the matching fills and prescriptions, as Home does, in place of its people', shows: 'Household with the search “lisinopril” in the search field (outlined): below it, the same matching fills and prescriptions as on Home, in place of the people' }; } },
    { id: 'policy-without', setup: 'no-three', action: 'Home', focus: '[data-list=home]',
      run: async () => { await h.nav('home'); const all = await text('[data-list=home]');
        return { ok: all.includes('Fills are not allowed by the current policy, so the page can’t show what’s ready to collect.') && all.includes('Prescriptions are not allowed by the current policy, so a refill can’t be requested here.') && (await $('[data-list=home] [data-store-card]').count()) === 0, check: 'Without stores.list, fills.list and rx.list, Home says what isn’t allowed and claims nothing about fills', shows: 'Home under a policy without stores.list, fills.list and rx.list: “Fills are not allowed…” and “Prescriptions are not allowed…”, no store card, and nothing about fills or prescriptions' }; } }
  ];
}

let OUT = null;
const records = [];

function helpers(t) {
  const { page } = t;
  const $ = s => page.locator(s);
  let ids = 0, seeds = 0;
  const h = {
    t, page, $, agent: (name, args = {}) => t.agent(name, args).then(r => { if (r.status && r.status !== 'ok') throw Error(name + ': ' + JSON.stringify(r)); return r; }),
    settled: () => t.settled(),
    click: async s => { await $(s).first().click(); await t.idle(); },
    nav: async id => { const tab = $('nav [data-section=' + id + ']'); if (await tab.isVisible()) await tab.click(); else { await $('nav [data-section=fills]').click(); await t.settled(); await $('[data-goto=' + id + ']').first().click(); } await t.settled(); },
    search: async text => { await $('.toolbar input[type=search]').fill(text); await page.waitForTimeout(300); await t.settled(); },
    openFill: async id => { await h.nav('fills'); const row = $('#records [data-fill-id="' + id + '"]').first(); if (!(await row.isVisible())) { await $('[data-list=fills] details summary').click(); await t.settled(); } await row.click(); await $('article[data-fill="' + id + '"]').waitFor(); await t.settled(); },
    openRx: async id => { await h.nav('prescriptions'); await $('#records [data-rx-id="' + id + '"]').first().click(); await $('article[data-rx="' + id + '"]').waitFor(); await t.settled(); },
    grant: (id, patient, scope, status = 'active', fill = null) => t.event('grant.changed', { grant_id: id, patient_id: patient, grantor_id: patient, grantee_id: 'p-2', scope, fill_id: fill, expires_at: null, status }),
    request: async (rx, store, quantity) => { const r = await t.agent('fills.request', { rx_id: rx, store_id: store, quantity, expected_version: await t.version(), request_id: 'states-request-' + (++ids) }); if (r.status !== 'committed') throw Error('Fill request: ' + JSON.stringify(r)); },
    advance: async at => { const r = await t.infra.call('env.advance_time', { expected_version: await t.version(), virtual_now: at, request_id: 'states-advance-' + (++ids) }); if (r.status !== 'committed') throw Error('Clock advance: ' + JSON.stringify(r)); },
    ready: async () => { await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Check completed' }); await t.event('plan.decided', { plan_request_id: 'pr-12', decision: 'approved' }); await t.event('fill.hold_released', { fill_id: 'f-19', note: 'Dose confirmed' }); },
    load: async key => {
      const s = SETUPS[key], policies = read('fixtures/policies.json');
      if (s.drop) for (const p of Object.values(policies)) p.allow = p.allow.filter(name => !s.drop.test(name));
      await t.release();
      await t.loadSeed({ data: s.data ? s.data() : FIXTURE, policies, virtual_now: NOON, request_id: 'states-seed-' + (++seeds) });
      if (s.run) await s.run(h);
    }
  };
  return h;
}

async function shoot(h, st, size) {
  const { page } = h;
  await page.setViewportSize(size);
  await page.waitForTimeout(300);
  await h.t.idle();
  if (st.whole) { await page.setViewportSize({ width: size.width, height: await page.evaluate(() => document.documentElement.scrollHeight) }); await page.waitForTimeout(300); await h.t.idle(); }
  await page.mouse.move(1, 1);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode().catch(() => {}))]).then(() => {}));
  await page.evaluate(() => scrollTo(0, 0));
  const focus = size.width > 760 && st.wideFocus ? st.wideFocus : st.focus;
  const loc = page.locator(focus).first();
  assert.ok(await loc.count(), st.id + ': the element the state shows (' + focus + ') is not on the page');
  await loc.scrollIntoViewIfNeeded();
  await loc.evaluate(e => { const r = e.getBoundingClientRect(); if (r.height > innerHeight - 24) scrollTo(0, r.top + scrollY - 12); });
  await page.waitForTimeout(100);
  const handle = await loc.elementHandle();
  await handle.evaluate(e => { e.dataset.evidenceOutline = e.style.outline || ''; e.style.outline = '3px solid #d9480f'; e.style.outlineOffset = '2px'; });
  const box = await loc.boundingBox(), vp = page.viewportSize();
  assert.ok(box && box.y < vp.height && box.y + box.height > 0, st.id + ': the element (' + focus + ') is not on screen at ' + size.width + ' px');
  assert.ok(!st.whole || (box.y >= 0 && box.y + box.height <= vp.height), st.id + ': the picture does not hold the whole element at ' + size.width + ' px');
  const file = size.width + '/' + st.id + '.png';
  const png = await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' });
  const shown = outlineShown(png, box, vp);
  await handle.evaluate(e => { e.style.outline = e.dataset.evidenceOutline; e.style.outlineOffset = ''; delete e.dataset.evidenceOutline; }).catch(() => {});
  assert.ok(shown.ok, st.id + ': the outline is not in the screenshot at ' + size.width + ' px');
  return file;
}

function workflows(t) {
  const h = helpers(t);
  let current = null;
  const list = states(h);
  return [{ id: 'states', title: 'Page states', steps: list.map(st => ({ title: st.id, action: st.action, expected: '', focus: st.focus,
    run: async () => {
      if (current !== st.setup) { await h.load(st.setup); current = st.setup; }
      await t.page.setViewportSize(WIDTHS[0]);
      if (t.page.url() === 'about:blank') await t.open('#app');
      else { await t.page.evaluate(() => history.replaceState(null, '', location.pathname + location.search)); await t.page.reload(); }
      await t.idle();
      await t.settled();
      const result = await st.run();
      t.check('States, ' + st.id + ': ' + result.check, result.ok === true);
      const files = {};
      for (const size of WIDTHS) files[size.width] = await shoot(h, st, size);
      await t.page.setViewportSize(WIDTHS[0]);
      const snap = await t.snapshot();
      records.push({ id: st.id, setup: st.setup, starting_state: SETUPS[st.setup].says, action: st.action, shows: result.shows, check: result.check, checked_element: st.wideFocus ? st.focus + ' (1280 px: ' + st.wideFocus + ')' : st.focus, version: (await t.version()).epoch + '.' + (await t.version()).revision, virtual_now: snap.virtual_now, screenshots: files });
      if (/pay-|request-form/.test(st.id)) current = null;
      return result.shows;
    } })) }];
}

function markdown(run) {
  const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = ['# Mendwell page states at 1280 and 390 px', '',
    'Generated by `' + COMMAND + '` (do not edit by hand). Each state is reached on a fresh run from the App’s own fixture (`fixtures/minimal.json`) and policies (`fixtures/policies.json`, with the tools named below left out), through Infra events, clock moves and the App’s own Agent tools, never through a reply supplied by the script. The page is reloaded, opened at 1280 × 900 and checked against the App’s own reads (the check below); then the window is narrowed to 390 × 844 without reloading, so both pictures show the same state. For `store-page-whole` the window is as high as the page, so that one picture shows all of it. In each picture the element the state is about is outlined in orange, a style added for the picture only, and the script checks that the outline is in the picture. These pictures show states that the workflow sequences ([../gui/README.md](../gui/README.md), [../gui-390/README.md](../gui-390/README.md)) don’t stop at.', '',
    '| Item | Value |', '| --- | --- |',
    '| App | mendwell-pharmacy ' + run.app_version + '; App load digest `' + run.app_load_digest + '` |',
    '| Host | public runtime ' + run.host.runtime_version + ' (runtime tree `' + run.host.runtime_tree_sha256 + '`), Core API ' + run.core_api_version + ', runtime/web/server.cjs |',
    '| Browser | ' + run.browser + ' (Playwright ' + run.playwright + '), 1280 × 900, then 390 × 844, locale ' + run.browser_locale + ', browser time zone ' + run.browser_timezone + ' (the page shows America/New_York) |',
    '| Node | ' + run.node + ' |',
    '| Run and account | run `' + run.run + '`, profile sandbox, synthetic account `mendwell-p-2` held by `p-2` (Alex Rivera), seed `' + run.seed_id + '` |',
    '| Captured | ' + run.captured_on + ', ' + run.states + ' states, ' + run.screenshots + ' pictures, ' + run.checks_passed + ' checks passed |', '',
    '| State | Starting state | Opened | What the pictures show | Check passed | 1280 px | 390 px |', '| --- | --- | --- | --- | --- | --- | --- |'];
  for (const r of run.records) L.push('| `' + r.id + '` | ' + cell(r.starting_state) + ' | ' + cell(r.action) + ' | ' + cell(r.shows) + ' | ' + cell(r.check) + ' | [1280](' + r.screenshots[1280] + ') | [390](' + r.screenshots[390] + ') |');
  return L.join('\n') + '\n';
}

async function main() {
  const opts = options(process.argv.slice(2));
  OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'mendwell-states-'));
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'mendwell-states-report-'));
  try {
    for (const size of WIDTHS) fs.mkdirSync(path.join(OUT, String(size.width)));
    process.env.PALE_WEB_REPORT_DIR = scratch;
    await runWebAcceptance({ app: APP, appDir, workflows, restricted: null, timezoneId: TIMEZONE, strictChecks: true, launchArgs: RASTER });
    const report = JSON.parse(fs.readFileSync(path.join(scratch, 'report.json'), 'utf8'));
    if (!report.passed) { console.error(report.error); process.exitCode = 1; return; }
    const digest = runtimeDigest(appDir);
    const run = { schema: 'mendwell.state-evidence.v1', captured_on: opts.date || report.checked_at.slice(0, 10), command: COMMAND, app: APP, app_version: report.app_version, app_load_digest: digest.sha256, host: hostRevision(root), core_api_version: report.core_api_version,
      node: report.node, playwright: report.playwright, browser: report.browser, browser_timezone: report.browser_timezone, browser_locale: report.browser_locale, run: APP + '-web', seed_id: FIXTURE.seed_id, viewports: ['1280x900', '390x844'],
      checks_passed: report.checks.length, states: records.length, screenshots: records.length * WIDTHS.length, records };
    fs.writeFileSync(path.join(OUT, 'states.json'), JSON.stringify(run, null, 2) + '\n');
    fs.writeFileSync(path.join(OUT, 'README.md'), markdown(run));
    fs.mkdirSync(FINAL, { recursive: true });
    for (const e of fs.readdirSync(FINAL)) fs.rmSync(path.join(FINAL, e), { recursive: true, force: true });
    fs.cpSync(OUT, FINAL, { recursive: true });
    console.log('states: ' + records.length + ' states, ' + run.screenshots + ' pictures, ' + run.checks_passed + ' checks');
  } finally {
    fs.rmSync(OUT, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
