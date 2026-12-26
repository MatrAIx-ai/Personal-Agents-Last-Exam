'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { frame } = require('./frame.cjs');
const { stores } = require('./stores.cjs');
const { names } = require('./names.cjs');

const appDir = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const P = 'mendwell-pharmacy.';
const NOON = '2026-11-18T12:00:00-05:00', REVIEWED = '2026-11-18T12:45:00-05:00', LATE = '2026-11-18T16:30:00-05:00';
const ACTIVE = ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision', 'ready'];
const RAW = /\btok-[a-z]|\bd-[a-z]+-\d|\b(?:f|rx|pr|rn|g|st|cl|ch|au|rf|n|card|dr|ap)-h?\d+\b|README|GUI|local preview/;
const ASK = { refill_too_soon: 'an early-refill override', prior_auth_required: 'prior authorization' };
const zone = o => iso => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...o }).format(new Date(iso)).replace(/\s/g, ' ');
const onDay = zone({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const zoned = zone({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const money = c => '$' + (c / 100).toFixed(2);
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const said = (name, problems) => name + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : '');

function kit(t) {
  const { page } = t;
  const $ = selector => page.locator(selector);
  let seeds = 0, ids = 0;
  const seed = async (drop = null) => {
    const policies = read('fixtures/policies.json');
    if (drop) for (const p of Object.values(policies)) p.allow = p.allow.filter(name => !drop.test(name));
    await t.release();
    await t.loadSeed({ data: read('fixtures/minimal.json'), policies, virtual_now: NOON, request_id: 'reading-seed-' + (++seeds) });
  };
  const advance = async at => {
    const r = await t.infra.call('env.advance_time', { expected_version: await t.version(), virtual_now: at, request_id: 'reading-advance-' + (++ids) });
    if (r.status !== 'committed') throw Error('Clock advance: ' + JSON.stringify(r));
  };
  const grant = (id, patient, scope, status = 'active', fill = null) => t.event('grant.changed', { grant_id: id, patient_id: patient, grantor_id: patient, grantee_id: 'p-2', scope, fill_id: fill, expires_at: null, status });
  const fresh = async () => {
    await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); });
    await page.reload();
    await t.idle();
    await t.settled();
  };
  const build = async (name, drop = null) => {
    await seed(drop);
    if (name === 'reviewed') await advance(REVIEWED);
    if (name === 'four') {
      await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Check completed' });
      await t.event('plan.decided', { plan_request_id: 'pr-12', decision: 'approved' });
      await t.event('fill.hold_released', { fill_id: 'f-19', note: 'Dose confirmed' });
      await advance(LATE);
      await grant('g-90', 'p-4', 'view');
      await t.event('store.restocked', { store_id: 'st-2', drug_id: 'd-atorvastatin-40' });
    }
    if (name === 'one pickup') { await grant('g-92', 'p-4', 'pickup', 'active', 'f-15'); await grant('g-h1', 'p-1', 'refill', 'revoked'); }
    await fresh();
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
  const openRx = async id => { await nav('prescriptions'); await $('[data-list=prescriptions] [data-rx-id="' + id + '"]').click(); await $('article[data-rx="' + id + '"]').waitFor(); await t.settled(); };
  const openPerson = async id => { await nav('household'); await $('[data-list=people] [data-person-id=' + id + ']').click(); await $('article[data-person=' + id + ']').waitFor(); await t.settled(); };
  const agentFill = async id => (await t.agent('fills.get', { fill_id: id })).fill;
  const shown = () => page.evaluate(() => {
    const app = document.querySelector('#app');
    return [app.innerText, ...[...app.querySelectorAll('option')].map(o => o.textContent)].join('\n');
  });
  return { $, seed, advance, grant, fresh, build, nav, search, openFill, openRx, openPerson, agentFill, shown };
}

async function reading(t) {
  const { page, check } = t;
  const k = kit(t);
  const { $, build, nav, search, openFill, openRx, openPerson, agentFill, shown } = k;
  t.allowConsole(/net::ERR_FAILED/);
  t.allowConsole(/status of (400|403|500)/);
  await t.open('[data-fill-id]');
  await t.settled();

  {
    const problems = [];
    await build('reviewed');
    const before = await agentFill('f-20');
    if (before.state !== 'claim_rejected' || before.claim?.reason !== 'refill_too_soon') problems.push('f-20 is ' + before.state + ', not rejected as too soon');
    await openFill('f-20');
    await $('[data-action=wait]').click();
    await $('[data-action=ask-yes]').click();
    await t.settled();
    const f = await agentFill('f-20'), due = f.resubmission_due_at;
    if (!due || Date.parse(due) <= Date.parse(REVIEWED)) problems.push('Mendwell scheduled no future resubmission: ' + due);
    const want = 'Resubmission to the plan scheduled for ' + onDay(due);
    const seen = {};
    seen.page = flat(await $('article[data-fill=f-20] [data-band]').first().innerText());
    seen.dates = flat(await $('article[data-fill=f-20] [data-time=resubmission_due_at]').first().innerText().catch(() => ''));
    await nav('fills');
    seen.card = flat(await page.evaluate(() => [...document.querySelectorAll('.fill-card')].find(c => c.querySelector('[data-fill-id=f-20]'))?.querySelector('[data-band]')?.innerText || ''));
    await nav('home');
    seen.home = flat(await page.evaluate(() => document.querySelector('.home-later [data-fill-id=f-20]')?.innerText || ''));
    for (const [where, text] of Object.entries({ page: seen.page, card: seen.card, home: seen.home })) {
      if (!text.includes(want)) problems.push(where + ' says “' + text.slice(0, 140) + '”, not “' + want + '”');
      if (/sent to the plan again/i.test(text)) problems.push(where + ' says the claim was sent again');
    }
    if (!seen.dates.includes('Resubmission to the plan scheduled for ' + zoned(due))) problems.push('the fill’s dates say “' + seen.dates + '”');
    await openFill('f-20');
    await $('[data-action=preview-cash]').click();
    await $('[data-flow=cash]').waitFor();
    await t.settled();
    const cash = await page.evaluate(() => ({ result: document.querySelector('[data-flow=cash] [data-result] strong')?.textContent || '', state: document.querySelector('[data-flow=cash] [data-result]')?.dataset.result || '', cleared: document.querySelector('[data-flow=cash] [data-cleared] strong')?.textContent || '' }));
    if (cash.state !== 'ready' || cash.result !== 'Ready to collect') problems.push('the cash preview says the fill becomes “' + cash.result + '”');
    if (flat(cash.cleared) !== 'The resubmission scheduled for ' + zoned(due) + ' is cleared') problems.push('the cash preview says “' + cash.cleared + '”');
    if (/sent to the plan again|ready for pickup/i.test(await shown())) problems.push('the fill page with the cash preview uses an old wording');
    await $('[data-action=discard-flow]').click();
    await t.settled();
    check(said('reading-scheduled-resubmission: a resubmission that is only scheduled reads as scheduled, with its date and year, on the fill’s band, its card in Fills, its tile on Home and in its dates, never as sent; the cash preview says the fill becomes “Ready to collect” and that the scheduled resubmission is cleared', problems), problems.length === 0);
  }

  {
    const problems = [];
    await build('opening');
    await nav('prescriptions');
    const cards = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id][data-state=active]')].map(b => ({ id: b.dataset.rxId, title: b.querySelector('.record-title').textContent })));
    if (cards.length < 8) problems.push('only ' + cards.length + ' active cards');
    for (const c of cards) {
      await search(c.title);
      const list = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].filter(n => n.checkVisibility()).map(n => n.dataset.rxId));
      if (!list.includes(c.id)) problems.push('Prescriptions: “' + c.title + '” finds ' + JSON.stringify(list));
    }
    await search('');
    await nav('home');
    for (const c of cards) {
      await search(c.title);
      const list = await page.evaluate(() => [...document.querySelectorAll('[data-list=home] [data-rx-id]')].filter(n => n.checkVisibility()).map(n => n.dataset.rxId));
      if (!list.includes(c.id)) problems.push('Home: “' + c.title + '” finds ' + JSON.stringify(list));
    }
    await search('');
    await nav('fills');
    const fills = await page.evaluate(() => [...document.querySelectorAll('[data-list=fills] .fill-card [data-fill-id]')].map(b => ({ id: b.dataset.fillId, title: b.querySelector('.record-title').textContent })));
    for (const c of fills) {
      await search(c.title);
      const list = await page.evaluate(() => [...document.querySelectorAll('[data-list=fills] [data-fill-id]')].filter(n => n.checkVisibility()).map(n => n.dataset.fillId));
      if (!list.includes(c.id)) problems.push('Fills: “' + c.title + '” finds ' + JSON.stringify(list));
    }
    await search('');
    check(said('reading-search-card-title: searching for the exact title a card shows (medicine and strength) finds that card, for every active prescription on Prescriptions and on Home and every open fill on Fills', problems), problems.length === 0);
  }

  {
    const problems = [];
    const where = () => page.evaluate(() => ({ hash: location.hash, who: document.querySelector('[data-field=person-filter], [data-field=rx-person-filter]')?.value ?? null }));
    await build('four');
    const all = (await t.agent('fills.list')).fills, ready = all.filter(f => f.view === 'full' && f.state === 'ready' && !f.hold).map(f => f.fill_id);
    if (ready.length < 2) problems.push('only ' + ready.length + ' ready fills');
    await nav('fills');
    await $('[data-field=person-filter]').selectOption('p-3');
    await t.settled();
    await nav('home');
    const home = await page.evaluate(() => ({ count: document.querySelector('.home-ready [data-count]')?.textContent || '', button: document.querySelector('.home-ready [data-action=see-all]')?.textContent || '' }));
    if (home.count !== ready.length + ' fills' || home.button !== 'See all ' + ready.length) problems.push('Home counts ' + JSON.stringify(home));
    await $('.home-ready [data-action=see-all]').click();
    await t.settled();
    let at = await where(), cards = await page.evaluate(() => [...document.querySelectorAll('[data-group=ready] [data-fill-id]')].map(n => n.dataset.fillId));
    if (at.hash !== '#/fills' || at.who !== '' || !sameSet(cards, ready)) problems.push('“See all” with a person chosen in Fills opens ' + JSON.stringify(at) + ' with the ready cards ' + JSON.stringify(cards) + ', not ' + JSON.stringify(ready));
    await build('opening');
    const held = (await t.agent('fills.list')).fills.filter(f => f.view === 'full' && ACTIVE.includes(f.state) && f.hold).map(f => f.fill_id);
    await nav('fills');
    await $('[data-field=person-filter]').selectOption('p-3');
    await t.settled();
    await nav('home');
    await $('.home-ready [data-action=see-all]').click();
    await t.settled();
    at = await where();
    cards = await page.evaluate(() => [...document.querySelectorAll('[data-group=hold] [data-fill-id]')].map(n => n.dataset.fillId));
    if (held.length < 2 || at.hash !== '#/fills' || at.who !== '' || !sameSet(cards, held)) problems.push('“See fills” with a person chosen in Fills opens ' + JSON.stringify(at) + ' with the cards on hold ' + JSON.stringify(cards) + ', not ' + JSON.stringify(held));
    await nav('prescriptions');
    await $('[data-field=rx-person-filter]').selectOption('p-1');
    await t.settled();
    await nav('home');
    const offered = await page.evaluate(() => [...document.querySelectorAll('.home-refill [data-rx-id]')].map(n => n.dataset.rxId));
    if (offered.length < 2) problems.push('Home offers only ' + JSON.stringify(offered) + ' to refill');
    await $('[data-action=home-refill]').click();
    await t.settled();
    at = await where();
    cards = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].filter(n => n.checkVisibility()).map(n => n.dataset.rxId));
    if (at.hash !== '#/refill' || at.who !== '' || !sameSet(cards, offered)) problems.push('“Choose a prescription to refill” with a person chosen in Prescriptions opens ' + JSON.stringify(at) + ' with ' + JSON.stringify(cards) + ', not ' + JSON.stringify(offered));
    check(said('reading-home-shortcuts: Home’s household-wide “See all”, “See fills” and “Choose a prescription to refill” open every fill or prescription Home counted, with the person menu of Fills or Prescriptions back on “Everyone” and no person in the address, even when a person was chosen there before', problems), problems.length === 0);
  }

  {
    const problems = [];
    await build('four');
    const visit = async (where, go) => { await go(); const text = await shown(); if (/ready for pickup/i.test(text)) problems.push(where + ' says “Ready for pickup”'); return text; };
    await visit('Home', () => nav('home'));
    await visit('Fills', () => nav('fills'));
    await visit('Prescriptions', () => nav('prescriptions'));
    await visit('Plan requests', () => nav('plan'));
    const fills = (await t.agent('fills.list')).fills.filter(f => f.view === 'full' && ACTIVE.includes(f.state));
    for (const f of fills) {
      const text = await visit('the page of ' + f.fill_id, () => openFill(f.fill_id));
      if (f.state === 'ready' && !f.hold) {
        const steps = await page.evaluate(id => [...document.querySelectorAll('article[data-fill="' + id + '"] [data-timeline] li strong')].map(n => n.textContent), f.fill_id);
        if (!steps.some(s => /ready to collect/i.test(s))) problems.push(f.fill_id + '’s timeline says ' + JSON.stringify(steps));
        if (!text.includes('Ready to collect')) problems.push(f.fill_id + '’s page doesn’t say “Ready to collect”');
      }
    }
    await openPerson('p-2');
    await $('[data-action=open-grant]').click();
    await $('[data-scope=pickup]').check();
    await t.settled();
    const options = await page.evaluate(() => [...document.querySelectorAll('[data-field=grant-fill] option')].map(o => o.textContent));
    if (options.some(o => /ready for pickup/i.test(o)) || !options.some(o => o.includes('Ready to collect'))) problems.push('the grant form lists ' + JSON.stringify(options));
    await $('[data-form=grant]').getByRole('button', { name: 'Close', exact: true }).click();
    await t.settled();
    check(said('reading-ready-wording: a ready fill is “Ready to collect” everywhere a page names the state, its timeline and the fill choices of the access form included, and no page says “Ready for pickup”', problems), problems.length === 0);
  }

  {
    const problems = [];
    t.allowConsole(/net::ERR_FAILED/);
    const scan = async where => { const text = await shown(), m = text.match(RAW); if (m) problems.push(where + ': “' + m[0] + '”'); };
    await build('opening');
    for (const id of ['home', 'fills', 'prescriptions', 'household', 'plan', 'account']) { await nav(id); await scan(id); }
    for (const id of ['f-17', 'f-16', 'f-19', 'f-20', 'f-6', 'f-13']) { await openFill(id); await scan('fill ' + id); }
    for (const id of ['rx-5', 'rx-14', 'rx-13']) { await openRx(id); await scan('prescription ' + id); }
    const replaced = (await t.agent('rx.list')).prescriptions.find(r => r.state === 'superseded');
    if (replaced) { await openRx(replaced.rx_id); await scan('the replaced prescription'); }
    else problems.push('no replaced prescription to look at');
    for (const id of ['p-2', 'p-3', 'p-1']) { await openPerson(id); await scan('person ' + id); }
    await openPerson('p-2');
    await $('[data-action=open-grant]').click();
    await $('[data-field=grantee]').selectOption('p-1');
    await $('[data-scope=pickup]').check();
    const one = await page.evaluate(() => [...document.querySelectorAll('[data-field=grant-fill] option')].find(o => o.value && o.value !== 'unchosen')?.value || '');
    if (one) await $('[data-field=grant-fill]').selectOption(one);
    await scan('the access form');
    await $('[data-action=preview-grant]').click();
    await $('[data-flow=grant]').waitFor();
    await t.settled();
    await scan('the access preview');
    const code = await $('[data-flow=grant] [data-token]').getAttribute('data-token');
    t.confirm(code);
    await t.refresh();
    await $('[data-action=confirm-flow]').click();
    await $('[data-flash]').waitFor();
    await t.settled();
    await scan('after the access change');
    const grants = (await t.agent('grants.list')).grants.filter(g => g.patient_id === 'p-2' && g.grantee_id === 'p-1' && g.scope === 'pickup' && g.state === 'active');
    if (!grants.length) problems.push('the access change was not made');
    await build('four');
    await openFill('f-19');
    await $('[data-action=open-prepay]').click();
    await $('[data-field=prepay-card]').selectOption('card-3');
    await $('[data-action=preview-prepay]').click();
    await $('[data-flow=prepay]').waitFor();
    await t.settled();
    await scan('the prepayment preview');
    t.confirm(await $('[data-flow=prepay] [data-token]').getAttribute('data-token'));
    await t.refresh();
    await $('[data-action=confirm-flow]').click();
    await $('[data-flash]').waitFor();
    await t.settled();
    await scan('the prepaid fill');
    await openFill('f-15');
    await scan('a fill seen with view access');
    await build('reviewed');
    await openFill('f-20');
    await $('[data-action=open-plan]').click();
    await $('[data-action=send-plan-request]').click();
    await $('[data-flash]').waitFor();
    await t.settled();
    await scan('after a plan request');
    await $('[data-action=withdraw-plan]').click();
    await $('[data-action=ask-yes]').click();
    await $('[data-flash]').waitFor();
    await t.settled();
    await scan('after a plan request is withdrawn');
    await openRx('rx-14');
    await $('[data-action=open-renewal]').click();
    await $('[data-action=send-renewal]').click();
    await $('[data-flash]').waitFor();
    await t.settled();
    await scan('after a renewal request');
    await $('[data-action=withdraw-renewal]').click();
    await $('[data-action=ask-yes]').click();
    await $('[data-flash]').waitFor();
    await t.settled();
    await scan('after a renewal request is withdrawn');
    await openFill('f-20');
    await t.dropAfterCommit(p => p.name === P + 'fills.change_store');
    await $('[data-action=open-store]').click();
    await $('[data-field=new-store]').selectOption('st-3');
    await $('[data-action=save-store]').click();
    await $('[aria-label="Waiting for Mendwell"]').waitFor();
    await t.settled();
    await t.release();
    await scan('a change Mendwell didn’t confirm');
    await $('[data-action=dismiss-unknown]').click();
    await t.settled();
    await build('opening', /\.stores\.list$/);
    for (const id of ['home', 'fills', 'account']) { await nav(id); await scan('without stores.list, ' + id); }
    await openFill('f-17');
    await scan('without stores.list, fill f-17');
    await build('one pickup');
    await nav('household');
    await scan('Household with pickup access from someone unnamed');
    await openFill('f-15');
    await scan('a fill seen with pickup access only');
    check(said('reading-no-internal-ids: what a user reads shows no confirmation token, no internal reference of a fill, prescription, plan request, renewal, grant, store, card or prescriber and no platform wording, on every page, preview, message and form choice reached here; codes are short and full tokens stay in attributes', problems), problems.length === 0);
  }

  {
    const problems = [];
    const look = async (id, f, stores, people) => {
      const seen = await page.evaluate(id => {
        const a = document.querySelector('article[data-fill="' + id + '"]'), rest = a?.querySelector('.card.rest');
        if (!rest) return null;
        const at = sel => [...rest.querySelectorAll(sel)];
        return { rows: at('.metadata-line').length, parts: at('[data-detail]').map(p => [p.dataset.detail, p.querySelector('h4')?.textContent || '']), text: rest.innerText,
          time: Object.fromEntries(at('[data-time]').map(n => [n.dataset.time, n.innerText])), claim: rest.querySelector('[data-claim]')?.dataset.claim ?? null, plan: rest.querySelector('[data-plan-request]')?.dataset.planRequest ?? null,
          refusals: at('[data-refusal]').length, cancelled: rest.querySelector('[data-cancellation]')?.dataset.cancellation ?? null };
      }, id);
      if (!seen) { problems.push(id + ': no details'); return; }
      const text = flat(seen.text), s = stores.find(x => x.store_id === f.store_id), name = pid => people.find(p => p.person_id === pid)?.name;
      if (seen.rows) problems.push(id + ': ' + seen.rows + ' label: value rows');
      if (!seen.parts.length || seen.parts.some(([, h]) => !h)) problems.push(id + ': parts ' + JSON.stringify(seen.parts));
      if (f.view === 'full') {
        if (!s || !text.includes(place(s))) problems.push(id + ': no store line');
        if (!text.includes('Quantity ' + f.quantity + '.')) problems.push(id + ': no quantity');
        if ((f.claim ? f.claim.result + ':' + (f.claim.reason || '') : 'none') !== seen.claim) problems.push(id + ': drug plan ' + seen.claim);
        if (f.plan_request && (seen.plan !== f.plan_request.state || !text.includes('asked the plan for ' + ASK[f.plan_request.reason]))) problems.push(id + ': plan request ' + seen.plan);
        const auth = f.authorization || f.own_authorization;
        if (auth && !text.includes(money(auth.amount_cents) + ' on card •••• ' + auth.card_last4)) problems.push(id + ': no prepayment');
        if (f.charge && !(text.includes(money(f.charge.amount_cents) + ' charged') && (!name(f.charge.payer_id) || text.includes(name(f.charge.payer_id))))) problems.push(id + ': no charge');
        if (f.state === 'ready' && !(f.collector_id ? text.includes((name(f.collector_id) || '') + ' is named to collect it.') : text.includes('Nobody is named to collect it.'))) problems.push(id + ': no collector line');
        for (const k of ['review_due_at', 'resubmission_due_at', 'warning_at', 'return_at']) if (f[k] && !flat(seen.time[k]).includes(zoned(f[k]))) problems.push(id + ': ' + k + ' says “' + flat(seen.time[k]) + '”');
        if (f.cancellation && seen.cancelled !== f.cancellation.reason) problems.push(id + ': no cancellation');
        if (seen.refusals !== f.refusals.length) problems.push(id + ': ' + seen.refusals + ' refusals of ' + f.refusals.length);
        for (const n of f.notes) if (!text.includes(flat(n.text))) problems.push(id + ': a pharmacist note is missing');
      } else if (!s || !text.includes(place(s))) problems.push(id + ': no store line in the pickup view');
    };
    const sweep = async ids => {
      const stores = (await t.agent('stores.list')).stores, people = (await t.agent('household.list')).people;
      for (const id of ids) { await openFill(id); await look(id, await agentFill(id), stores, people); }
    };
    await build('opening');
    const all = (await t.agent('fills.list')).fills;
    const pick = [...all.filter(f => ACTIVE.includes(f.state)).map(f => f.fill_id), ...['collected', 'cancelled', 'returned_to_stock'].map(s => all.find(f => f.state === s && f.refusals?.length)?.fill_id || all.find(f => f.state === s)?.fill_id).filter(Boolean), ...all.filter(f => f.notes?.length).slice(0, 1).map(f => f.fill_id), 'f-6'];
    await sweep([...new Set(pick)]);
    await build('four');
    await sweep(['f-16', 'f-17', 'f-19', 'f-15']);
    await build('one pickup');
    await sweep(['f-15']);
    check(said('reading-fill-details: a fill’s details read as grouped sentences under small headings (pickup, drug plan and payment, dates, refusals, notes) instead of label: value rows, and keep every fact Mendwell returns: store and address, quantity, the plan’s answer, plan request, prepayment, charge, collector, every due time, cancellation, counter refusals and pharmacist notes', problems), problems.length === 0);
  }
  await searchEverywhere(t, k);
  await storeChoice(t, k);
  await storesPage(t, k);
  await refillNeedsFills(t, k);
  await storeChoiceSeeds(t, k);
  await searchAddress(t, k);
  await storesSearch(t, k);
  await searchSection(t, k);
  await moveStock(t, k);
  await oneRefill(t, k);
  await pickupLabel(t, k);
  await topBar(t, k);
  await frame(t, k);
  await stores(t, k);
  await names(t, k);
}

async function searchEverywhere(t, k) {
  const { page, check } = t;
  const { $, build, nav, search } = k;
  const results = () => page.evaluate(() => {
    const ids = (sel, key) => [...new Set([...document.querySelectorAll('#records ' + sel)].filter(n => n.checkVisibility()).map(n => n.dataset[key]))].sort();
    return { fills: ids('[data-list=fills] [data-fill-id]', 'fillId'), rxs: ids('[data-list=prescriptions] [data-rx-id]', 'rxId'), empty: [...document.querySelectorAll('#records .empty h3')].filter(n => n.checkVisibility()).map(n => n.textContent),
      people: !!document.querySelector('#records [data-list=people]'), person: !!document.querySelector('.detail article[data-person]'), account: !!document.querySelector('#records [data-list=account]'), stores: !!document.querySelector('#records [data-list=stores]') };
  });
  const own = { household: s => s.people && s.person, account: s => s.account };
  const hidden = { household: s => !s.people && !s.person, account: s => !s.account };
  {
    const problems = [];
    await build('opening');
    const rxs = (await t.agent('rx.list')).prescriptions;
    const queries = [rxs.find(r => r.state === 'active').drug.generic_name, rxs[0].prescriber.name, 'Sam', 'zzz'];
    for (const q of queries) {
      await nav('home');
      await search(q);
      const home = await results();
      if (q !== 'zzz' && !home.fills.length && !home.rxs.length) problems.push('Home finds nothing for “' + q + '”');
      const same = (id, how, seen) => {
        if (JSON.stringify([seen.fills, seen.rxs, seen.empty]) !== JSON.stringify([home.fills, home.rxs, home.empty])) problems.push(id + ' (' + how + '): “' + q + '” shows fills ' + JSON.stringify(seen.fills) + ' and prescriptions ' + JSON.stringify(seen.rxs) + ' (' + seen.empty.join(', ') + '), Home ' + JSON.stringify(home.fills) + ' and ' + JSON.stringify(home.rxs) + ' (' + home.empty.join(', ') + ')');
        if (!hidden[id](seen)) problems.push(id + ' (' + how + '): “' + q + '” still shows the page’s own content ' + JSON.stringify(seen));
      };
      for (const id of ['household', 'account']) {
        await nav('home');
        await search(q);
        await nav(id);
        const opened = await results(), left = await $('.toolbar input[type=search]').inputValue();
        if (left || !own[id](opened) || opened.fills.length || opened.rxs.length) problems.push(id + ': opened from Home’s results, it has the search “' + left + '” and shows ' + JSON.stringify(opened));
        await search(q);
        same(id, 'typed on the page', await results());
        await search('');
        const after = await results();
        if (!own[id](after) || after.fills.length || after.rxs.length) problems.push(id + ': clearing the search shows ' + JSON.stringify(after));
      }
    }
    check(said('reading-search-everywhere: the search field does on Household and Account what it does on Home: a search shows the same matching fills and prescriptions (or “No fills” and “No prescriptions”) in place of the page, and clearing it brings the page back; opened from Home’s results, both show their own page', problems), problems.length === 0);
  }
  {
    const problems = [];
    await build('opening');
    const rxs = (await t.agent('rx.list')).prescriptions, fills = (await t.agent('fills.list')).fills;
    const byRx = new Map(rxs.map(r => [r.rx_id, r]));
    const full = fills.filter(f => f.view === 'full' && byRx.has(f.rx_id));
    const names = [...new Set(full.map(f => byRx.get(f.rx_id).prescriber.name))];
    if (names.length < 2) problems.push('only ' + names.length + ' prescribers with fills');
    const forms = [...new Set(full.map(f => byRx.get(f.rx_id).drug.form))].filter(form => !rxs.some(r => r.drug.generic_name.toLowerCase().includes(form.toLowerCase())));
    if (!forms.length) problems.push('no form to search for');
    const probes = [...names.map(name => ['prescriber', name, f => byRx.get(f.rx_id).prescriber.name === name, r => r.prescriber.name === name]), ...forms.slice(0, 2).map(form => ['form', form, f => byRx.get(f.rx_id).drug.form === form, r => r.drug.form === form])];
    for (const [kind, q, fillWants, rxWants] of probes) {
      const wantFills = full.filter(fillWants).map(f => f.fill_id), wantRxs = rxs.filter(rxWants).map(r => r.rx_id);
      if (!wantFills.length) problems.push('no fill of the ' + kind + ' “' + q + '”');
      for (const where of ['home', 'fills']) {
        await nav(where);
        await search(q);
        const seen = await results(), missing = wantFills.filter(id => !seen.fills.includes(id));
        if (missing.length) problems.push(where + ': the ' + kind + ' “' + q + '” misses ' + missing.length + ' of ' + wantFills.length + ' fills');
        const others = seen.fills.filter(id => { const f = fills.find(x => x.fill_id === id); return !f || f.view !== 'full'; });
        if (others.length) problems.push(where + ': the ' + kind + ' “' + q + '” finds fills seen without the full view ' + JSON.stringify(others));
        if (where === 'home' && wantRxs.some(id => !seen.rxs.includes(id))) problems.push('home: the ' + kind + ' “' + q + '” misses prescriptions');
        await search('');
      }
    }
    check(said('reading-search-prescriber: a search for a prescriber or a medicine’s form finds every fill of those prescriptions that the account sees in full, on Home and on Fills, as the README says, and no fill seen only for pickup', problems), problems.length === 0);
  }
}

async function storeChoice(t, k) {
  const { page, check } = t;
  const { $, build, nav, openFill, openRx } = k;
  const REASON = 'Store details are not allowed by the current policy, so a store can’t be chosen here.';
  const control = sel => page.evaluate(sel => {
    const b = [...document.querySelectorAll(sel)].find(n => n.checkVisibility());
    if (!b) return null;
    const why = (b.getAttribute('aria-describedby') || '').split(/\s+/).map(id => document.getElementById(id)).filter(Boolean).map(n => n.textContent.trim());
    return { off: b.disabled || b.getAttribute('aria-disabled') === 'true', why, visible: why.length > 0 && (b.getAttribute('aria-describedby') || '').split(/\s+/).every(id => document.getElementById(id)?.checkVisibility()) };
  }, sel);
  const press = async sel => { const before = await page.evaluate(() => location.hash); await page.locator(sel).filter({ visible: true }).first().click({ force: true }); await t.settled(); return page.evaluate(b => ({ moved: location.hash !== b, forms: document.querySelectorAll('[data-form=request], [data-form=store]').length }), before); };
  const options = sel => page.evaluate(sel => [...document.querySelectorAll(sel + ' option')].filter(o => o.value).length, sel);
  const problems = [];
  await build('opening');
  const fills = (await t.agent('fills.list')).fills, rxs = (await t.agent('rx.list')).prescriptions;
  let movable = null;
  for (const f of fills.filter(x => x.view === 'full' && ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision'].includes(x.state) && !x.hold)) {
    await openFill(f.fill_id);
    if (await $('[data-action=open-store]').count()) { movable = f.fill_id; break; }
  }
  if (!movable) problems.push('no fill offers a store change');
  await nav('prescriptions');
  const requestable = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-card-action=request]')].map(b => b.closest('.rx-card').querySelector('[data-rx-id]').dataset.rxId));
  if (!requestable.length) problems.push('no prescription can be requested');
  const one = requestable[0];
  const sides = [['with stores.list', null], ['without stores.list', /\.stores\.list$/]];
  for (const [label, drop] of sides) {
    const missing = !!drop;
    await build('opening', drop);
    const count = async () => (await t.agent('fills.list')).fills.map(f => f.fill_id + ' ' + f.store_id).sort().join();
    const before = await count();
    const look = (where, c) => {
      if (!c) { problems.push(label + ': ' + where + ' is not shown'); return; }
      if (missing && (!c.off || !c.why.includes(REASON) || !c.visible)) problems.push(label + ': ' + where + ' is ' + JSON.stringify(c));
      if (!missing && c.off) problems.push(label + ': ' + where + ' is disabled');
    };
    await nav('home');
    look('Home’s “Choose a prescription to refill”', await control('[data-action=home-refill]'));
    let r = await press('[data-action=home-refill]');
    if (missing && (r.moved || r.forms)) problems.push(label + ': Home’s “Choose a prescription to refill” opened ' + JSON.stringify(r));
    if (!missing && !r.moved) problems.push(label + ': Home’s “Choose a prescription to refill” opened nothing');
    await nav('prescriptions');
    look('the card’s “Request a fill”', await control('[data-list=prescriptions] [data-card-action=request]'));
    r = await press('[data-list=prescriptions] [data-card-action=request]');
    if (missing && (r.moved || r.forms)) problems.push(label + ': the card’s “Request a fill” opened ' + JSON.stringify(r));
    if (one) {
      await openRx(one);
      look('the prescription’s “Request a fill”', await control('[data-action=open-request]'));
      r = await press('[data-action=open-request]');
      if (missing && r.forms) problems.push(label + ': the prescription’s “Request a fill” opened a form');
      if (!missing && (!r.forms || !(await options('[data-field=request-store]')))) problems.push(label + ': the request form has no store to choose');
    }
    if (movable) {
      await openFill(movable);
      look('the fill’s “Change store”', await control('[data-action=open-store]'));
      r = await press('[data-action=open-store]');
      if (missing && r.forms) problems.push(label + ': “Change store” opened a form');
      if (!missing && (!r.forms || !(await options('[data-field=new-store]')))) problems.push(label + ': the store form has no store to choose');
    }
    if ((await count()) !== before) problems.push(label + ': a fill was requested or moved');
  }
  check(said('reading-no-store-choice: without stores.list, Home’s “Choose a prescription to refill”, the prescriptions’ “Request a fill” and a fill’s “Change store” are shown disabled with the reason “' + REASON + '” and open no form; with stores.list they open forms with stores to choose', problems), problems.length === 0);
}

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], WEEK = [1, 2, 3, 4, 5, 6, 0], PAGE = 5;
const MOVABLE = ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision'];
const NO_REFILL = 'Fills are not allowed by the current policy, so the page can’t tell which prescriptions can be refilled.';
const NO_STORES = 'Store details are not allowed by the current policy.';
const twelve = t => { const [h, m] = t.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
const spans = (s, d) => s.hours.filter(x => x.day === d).sort((a, b) => a.open < b.open ? -1 : 1);
const gaps = (s, d) => { const h = spans(s, d); return h.slice(1).map((x, i) => h[i].close + '-' + x.open); };
const town = s => s.address.startsWith(s.name + ', ') ? s.address.slice(s.name.length + 2) : s.address;
const place = s => s.address.startsWith(s.name + ', ') ? s.address : s.name + ', ' + s.address;
const dayHours = (s, d) => { const h = spans(s, d), days = WEEK.filter(x => gaps(s, x).length), shared = days.every(x => gaps(s, x).join() === gaps(s, days[0]).join()); return !h.length ? 'Closed' : !shared ? h.map(x => twelve(x.open) + ' – ' + twelve(x.close)).join(', ') : h[0].open === '00:00' && h[h.length - 1].close === '00:00' ? 'Open 24 hours' : twelve(h[0].open) + ' – ' + twelve(h[h.length - 1].close); };
const mayRefill = (people, pid) => (people.find(p => p.person_id === pid)?.powers || []).some(x => ['self', 'guardian', 'refill'].includes(x));
const hash = page => page.evaluate(() => location.hash);
const stepper = problems => async (label, fn) => { try { await fn(); } catch (e) { problems.push(label + ': ' + String(e.message).split('\n')[0]); } };
const writes = page => {
  const seen = [];
  const spy = r => { if (r.url().endsWith('/api/call')) { const name = r.postDataJSON()?.name || ''; if (!/\.(list|get|preview)$/.test(name)) seen.push(name); } };
  page.on('request', spy);
  return { seen, stop: () => page.off('request', spy) };
};
const control = (page, sel) => page.evaluate(sel => {
  const b = [...document.querySelectorAll(sel)].find(n => n.checkVisibility());
  if (!b) return null;
  const ids = (b.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  return { off: b.disabled || b.getAttribute('aria-disabled') === 'true', why: ids.map(id => document.getElementById(id)).filter(Boolean).map(n => n.textContent.trim()), visible: ids.length > 0 && ids.every(id => document.getElementById(id)?.checkVisibility()) };
}, sel);

function storeWays(t, k) {
  const { page } = t;
  const { $, nav } = k;
  return async () => {
    const tab = $('nav [data-section=stores]');
    if (await tab.isVisible()) await tab.click();
    else { await nav('home'); const chip = $('[data-list=home] [data-goto=stores]'); await (await chip.isVisible() ? chip : $('[data-action=all-stores]')).click(); }
    await t.settled();
    return hash(page);
  };
}

async function storesPage(t, k) {
  const { page, check } = t;
  const { $, build, nav, grant } = k;
  const phone = page.viewportSize().width <= 760, toStores = storeWays(t, k);
  const problems = [], step = stepper(problems);
  await build('opening');
  const stores = (await t.agent('stores.list', { limit: 50 })).stores, near = stores.slice(0, PAGE), fills = (await t.agent('fills.list')).fills, people = (await t.agent('household.list')).people;
  const stock = {};
  for (const d of new Set(fills.filter(f => f.state === 'waiting_stock' && f.drug_id).map(f => f.drug_id))) stock[d] = new Set((await t.agent('stores.list', { drug_id: d, limit: 50 })).stores.filter(s => s.in_stock === true).map(s => s.store_id));
  const fits = (f, id) => f.state !== 'waiting_stock' || !!stock[f.drug_id]?.has(id);
  const tab = $('nav [data-section=stores]');
  if ((await tab.count()) !== 1 || !(await tab.innerText()).trim().startsWith('Stores')) problems.push('the menu has no Stores item');
  else if (phone === await tab.isVisible()) problems.push('the menu’s Stores item is ' + (phone ? 'in the phone bar' : 'hidden on a wide page'));
  const ways = [['home', '[data-action=all-stores]'], ['account', '[data-list=account] [data-goto=stores]']];
  if (phone) ways.unshift(['home', '[data-list=home] [data-goto=stores]'], ['fills', '[data-list=fills] [data-goto=stores]']);
  else ways.unshift(['home', 'nav [data-section=stores]']);
  for (const [from, sel] of ways) await step(from + ': ' + sel, async () => {
    await nav(from);
    await $(sel).first().click();
    await t.settled();
    const at = await hash(page);
    if (at !== '#/stores' || !(await $('[data-list=stores]').isVisible())) problems.push(from + ': ' + sel + ' opens ' + at);
  });
  for (const [from, sel] of [['home', '.home-store [data-action=store-details]'], ['account', '[data-list=account] [data-action=store-details]'], ['fills', '[data-list=fills] .places [data-action=store-details]']]) await step(from + ': ' + sel, async () => {
    await nav(from);
    const id = await $(sel).first().getAttribute('data-store-id');
    await $(sel).first().click();
    await t.settled();
    const at = await hash(page);
    if (!id || at !== '#/stores/' + id || await $('article[data-store-page="' + id + '"]').count() !== 1) problems.push(from + ': ' + sel + ' opens ' + at);
  });
  await step('the list', async () => {
  await toStores();
  const cards = await page.evaluate(() => [...document.querySelectorAll('[data-list=stores] [data-store-card]')].map(n => ({ id: n.dataset.storeCard, text: n.innerText + (n.dataset.spot === 'true' ? '\n' + (document.querySelector('[data-store-preview="' + n.dataset.storeCard + '"]')?.innerText || '') : '') })));
  const today = (await t.agent('stores.list')).today.day;
  if (JSON.stringify(cards.map(c => c.id)) !== JSON.stringify(near.map(s => s.store_id))) problems.push('the list shows ' + JSON.stringify(cards.map(c => c.id)) + ', stores.list ' + JSON.stringify(near.map(s => s.store_id)));
  const counted = flat(await page.evaluate(() => document.querySelector('[data-list=stores] [data-store-count]')?.textContent || ''));
  if (!counted.startsWith(stores.length + ' stores')) problems.push('the count says “' + counted + '”');
  for (const s of near) {
    const c = cards.find(x => x.id === s.store_id);
    if (!c) continue;
    const text = flat(c.text), open = fills.filter(f => f.store_id === s.store_id && ACTIVE.includes(f.state)).length;
    const week = !phone && s.store_id === stores[0].store_id ? WEEK.map(d => dayHours(s, d)) : [];
    for (const w of [s.name, town(s), s.phone, s.open_now ? 'Open now' : 'Closed now', 'Pharmacy hours today: ' + dayHours(s, today), ...week]) if (!text.includes(w)) problems.push(s.store_id + ' card lacks “' + w + '”');
    if (open ? !text.includes(open + (open === 1 ? ' open fill' : ' open fills') + ' here') : /open fills? here/.test(text)) problems.push(s.store_id + ' card says “' + (text.match(/\d+ open fills? here[^.]*/) || ['nothing'])[0] + '” for ' + open + ' open fills');
  }
  });
  for (const s of near) await step(s.store_id + '’s page', async () => {
    await toStores();
    await $('[data-list=stores] [data-store-id="' + s.store_id + '"]').click();
    await t.settled();
    const seen = await page.evaluate(() => {
      const a = document.querySelector('article[data-store-page]');
      return a && { id: a.dataset.storePage, hash: location.hash, head: a.querySelector('h2')?.textContent || '', number: a.querySelector('[data-store-number]')?.textContent || '', phone: a.querySelector('[data-phone]')?.textContent || '', days: [...a.querySelectorAll('[data-day]')].map(n => [Number(n.dataset.day), n.children[0].textContent, n.children[1].textContent]),
        request: [...a.querySelectorAll('[data-request-here]')].map(n => n.dataset.requestHere).sort(), move: [...a.querySelectorAll('[data-move-here]')].map(n => n.dataset.moveHere).sort(), open: [...a.querySelectorAll('.rest [data-fill-id]')].map(n => n.dataset.fillId).sort(), text: a.innerText };
    });
    if (!seen || seen.id !== s.store_id || seen.hash !== '#/stores/' + s.store_id) { problems.push(s.store_id + ': its page is ' + JSON.stringify(seen && { id: seen.id, hash: seen.hash })); return; }
    if (seen.head !== place(s) || seen.number !== 'Store ID: #' + s.store_number || seen.phone !== s.phone || !seen.text.includes(s.open_now ? 'Open now' : 'Closed now')) problems.push(s.store_id + ': the page names “' + seen.number + '”, “' + seen.head + '”, “' + seen.phone + '”');
    const want = WEEK.map(d => [d, WEEKDAY[d], dayHours(s, d)]);
    if (JSON.stringify(seen.days) !== JSON.stringify(want)) problems.push(s.store_id + ': the days are ' + JSON.stringify(seen.days));
    const movable = fills.filter(f => f.store_id !== s.store_id && f.view === 'full' && MOVABLE.includes(f.state) && !f.hold && mayRefill(people, f.patient_id) && fits(f, s.store_id)).map(f => f.fill_id).sort();
    if (JSON.stringify(seen.move) !== JSON.stringify(movable)) problems.push(s.store_id + ': “Move here” offers ' + JSON.stringify(seen.move) + ', not ' + JSON.stringify(movable));
    const here = fills.filter(f => f.store_id === s.store_id && ACTIVE.includes(f.state)).map(f => f.fill_id).sort();
    if (JSON.stringify(seen.open) !== JSON.stringify(here)) problems.push(s.store_id + ': the open fills are ' + JSON.stringify(seen.open) + ', not ' + JSON.stringify(here));
    s.request = seen.request;
    if (/miles|clinic hours|store hours/i.test(seen.text)) problems.push(s.store_id + ': the page shows a field the data doesn’t have');
  });
  await step('the actions', async () => {
  await nav('prescriptions');
  const requestable = (await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-card-action=request]')].map(b => b.closest('.rx-card').querySelector('[data-rx-id]').dataset.rxId))).sort();
  for (const s of near) if (JSON.stringify(s.request) !== JSON.stringify(requestable)) problems.push(s.store_id + ': “Request a fill here” offers ' + JSON.stringify(s.request) + ', Prescriptions ' + JSON.stringify(requestable));
  const target = near.find(s => fills.some(f => f.store_id !== s.store_id && f.view === 'full' && MOVABLE.includes(f.state) && !f.hold && mayRefill(people, f.patient_id) && fits(f, s.store_id))) || near[1];
  const spy = writes(page);
  await toStores();
  await $('[data-list=stores] [data-store-id="' + target.store_id + '"]').click();
  await t.settled();
  const rx = await $('[data-action=request-here]').first().evaluate(n => n.closest('[data-request-here]').dataset.requestHere).catch(() => null);
  if (rx) {
    await $('[data-action=request-here]').first().click();
    await $('[data-form=request]').waitFor().catch(() => {});
    await t.settled();
    const at = { hash: await hash(page), store: await $('[data-field=request-store]').inputValue().catch(() => null) };
    if (at.hash !== '#/prescriptions/' + rx || at.store !== target.store_id) problems.push('“Request a fill here” opens ' + JSON.stringify(at));
    await page.goBack();
    await t.settled();
    if (await hash(page) !== '#/stores/' + target.store_id) problems.push('Back after “Request a fill here” goes to ' + await hash(page));
  } else problems.push(target.store_id + ': no “Request a fill here”');
  const moved = await $('[data-action=move-here]').first().evaluate(n => n.closest('[data-move-here]').dataset.moveHere).catch(() => null);
  if (moved) {
    await $('[data-action=move-here]').first().click();
    await $('[data-form=store]').waitFor().catch(() => {});
    await t.settled();
    const at = { hash: await hash(page), store: await $('[data-field=new-store]').inputValue().catch(() => null) };
    if (at.hash !== '#/fills/' + moved || at.store !== target.store_id) problems.push('“Move here” opens ' + JSON.stringify(at));
  } else problems.push(target.store_id + ': no “Move here”');
  spy.stop();
  if (spy.seen.length) problems.push('opening the forms sent ' + spy.seen.join(', '));
  });
  const ELENA = /Elena|Ortiz|warfarin|amlodipine|atorvastatin|donepezil/i;
  const storePages = async () => {
    const out = [];
    for (const s of near) { await toStores(); await $('[data-list=stores] [data-store-id="' + s.store_id + '"]').click(); await t.settled(); out.push(await page.evaluate(() => document.querySelector('#app').innerText + document.querySelector('.detail').innerHTML)); }
    await toStores();
    out.push(await page.evaluate(() => document.querySelector('#app').innerText));
    return out;
  };
  await step('Elena’s access', async () => {
  if ((await storePages()).some(x => ELENA.test(x))) problems.push('without access, the store pages show Elena’s records');
  await grant('g-90', 'p-4', 'view');
  await t.refresh();
  const elena = (await t.agent('fills.list')).fills.find(f => f.patient_id === 'p-4' && ACTIVE.includes(f.state));
  const shared = await storePages();
  if (!elena || !shared.some(x => x.includes('data-fill-id="' + elena.fill_id + '"'))) problems.push('with view access, no store page shows Elena’s open fill');
  await grant('g-90', 'p-4', 'view', 'revoked');
  await t.refresh();
  const after = await storePages();
  if (after.some(x => ELENA.test(x) || (elena && x.includes('"' + elena.fill_id + '"')))) problems.push('after Elena’s access ended, a store page still shows her records');
  });
  await build('opening', /\.stores\.list$/);
  await step('without stores.list', async () => {
  const off = await toStores();
  const refused = flat(await $('#records').innerText());
  if (off !== '#/stores' || !refused.includes(NO_STORES) || await $('[data-list=stores]').count()) problems.push('without stores.list, Stores shows “' + refused.slice(0, 120) + '”');
  await page.evaluate(() => { location.hash = '#/stores/st-1'; });
  await page.waitForFunction(() => location.hash === '#/stores/st-1' && !!document.querySelector('[data-miss=store]')).catch(() => {});
  await t.settled();
  const miss = flat(await page.evaluate(() => document.querySelector('[data-miss]')?.innerText || ''));
  if (!miss.includes(NO_STORES) || /42ND ST|7TH AVE|BROADWAY/.test(miss)) problems.push('without stores.list, a store’s address shows “' + miss + '”');
  });
  check(said('reading-stores-page: Stores has its own page and one page per store, reached from the menu (on a phone from Home, Account and Fills) and from every store card; the list shows exactly stores.list’s first five stores with street, town, phone number, open now and today’s hours, and on a wide page the week’s hours of the highlighted store beside the list, a store’s page shows each day’s hours as the data gives them, the actions open the request or store form with that store chosen and send nothing, open fills of others show only while access lasts, and without stores.list both pages say so', problems), problems.length === 0);
}

async function refillNeedsFills(t, k) {
  const { page, check } = t;
  const { $, build, nav, openRx } = k;
  const toStores = storeWays(t, k), problems = [];
  await build('opening');
  const rxs = (await t.agent('rx.list')).prescriptions, fills = (await t.agent('fills.list')).fills, people = (await t.agent('household.list')).people;
  const want = rxs.filter(r => r.state === 'active' && r.fills_remaining > 0 && mayRefill(people, r.patient_id) && !fills.some(f => f.rx_id === r.rx_id && ACTIVE.includes(f.state))).map(r => r.rx_id).sort();
  const busy = rxs.filter(r => r.state === 'active' && r.fills_remaining > 0 && mayRefill(people, r.patient_id) && fills.some(f => f.rx_id === r.rx_id && ACTIVE.includes(f.state))).map(r => r.rx_id);
  const offered = async () => { await nav('prescriptions'); return (await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-card-action=request]')].map(b => b.closest('.rx-card').querySelector('[data-rx-id]').dataset.rxId))).sort(); };
  const home = async () => { await nav('home'); return (await page.evaluate(() => [...document.querySelectorAll('.home-refill [data-rx-id]')].map(n => n.dataset.rxId))).sort(); };
  if (!want.length || !busy.length) problems.push('the fixture has ' + want.length + ' requestable and ' + busy.length + ' busy prescriptions');
  let seen = await offered();
  if (JSON.stringify(seen) !== JSON.stringify(want)) problems.push('with fills.list, Prescriptions offers ' + JSON.stringify(seen) + ', not ' + JSON.stringify(want));
  if (JSON.stringify(await home()) !== JSON.stringify(want)) problems.push('with fills.list, Home lists other prescriptions');
  await build('opening', /\.fills\.list$/);
  const before = JSON.stringify((await t.data()).fills.map(f => f.fill_id + f.state));
  seen = await offered();
  const note = flat(await page.evaluate(() => document.querySelector('[data-list=prescriptions] [data-no-refill]')?.textContent || ''));
  if (seen.length) problems.push('without fills.list, Prescriptions offers “Request a fill” on ' + JSON.stringify(seen));
  if (note !== NO_REFILL) problems.push('without fills.list, Prescriptions says “' + note + '”');
  for (const id of [...want, ...busy]) {
    await openRx(id);
    const s = await page.evaluate(() => ({ open: !!document.querySelector('[data-action=open-request]'), why: document.querySelector('article [data-no-refill]')?.textContent.trim() || '' }));
    if (s.open || s.why !== NO_REFILL) problems.push('without fills.list, ' + id + '’s page ' + (s.open ? 'offers “Request a fill”' : 'says “' + s.why + '”'));
  }
  await nav('home');
  const homeWhy = flat(await page.evaluate(() => document.querySelector('[data-refill-unavailable]')?.textContent || ''));
  if (homeWhy !== NO_REFILL || await $('[data-action=home-refill]').count()) problems.push('without fills.list, Home says “' + homeWhy + '”');
  await page.evaluate(() => { location.hash = '#/refill'; });
  await page.waitForFunction(() => location.hash === '#/refill').catch(() => {});
  await t.settled();
  const only = await page.evaluate(() => ({ cards: document.querySelectorAll('[data-list=prescriptions] [data-card-action=request]').length, text: document.querySelector('[data-rx-empty]')?.innerText || '' }));
  if (only.cards || !flat(only.text).includes(NO_REFILL)) problems.push('without fills.list, the prescriptions that can be requested show ' + JSON.stringify(only));
  await stepper(problems)('a store’s page', async () => {
    await toStores();
    await $('[data-list=stores] [data-store-id]').first().click();
    await t.settled();
    const here = await page.evaluate(() => ({ offers: document.querySelectorAll('[data-request-here]').length, why: document.querySelector('[data-here-none=request]')?.textContent.trim() || '' }));
    if (here.offers || here.why !== NO_REFILL) problems.push('without fills.list, a store’s page shows ' + JSON.stringify(here));
  });
  if (JSON.stringify((await t.data()).fills.map(f => f.fill_id + f.state)) !== before) problems.push('a fill was requested');
  check(said('reading-refill-needs-fills: Prescriptions, a prescription’s page, the prescriptions that can be requested and a store’s page follow Home’s rule: they offer “Request a fill” only for prescriptions with fills left and no fill in progress, and without fills.list they offer none and say “' + NO_REFILL + '”', problems), problems.length === 0);
}

async function storeChoiceSeeds(t, k) {
  const { page, check } = t;
  const { $, nav, fresh, openFill, openRx } = k;
  const NO_STORE = 'Mendwell lists no store, so a store can’t be chosen here.', NO_OTHER = 'Mendwell lists no other store, so this fill can’t be moved.';
  const problems = [];
  let seeds = 0;
  const only = keep => {
    const data = read('fixtures/minimal.json'), gone = new Set(data.fills.filter(f => !keep.includes(f.store_id)).map(f => f.fill_id));
    data.stores = data.stores.filter(s => keep.includes(s.store_id));
    for (const [key, rows] of Object.entries(data)) if (Array.isArray(rows) && key !== 'fills') data[key] = rows.filter(x => ![x.fill_id, x.subject?.id].some(id => id && gone.has(id)));
    data.fills = data.fills.filter(f => !gone.has(f.fill_id));
    return data;
  };
  const load = async keep => { await t.release(); await t.loadSeed({ data: only(keep), policies: read('fixtures/policies.json'), virtual_now: NOON, request_id: 'choice-seed-' + (++seeds) }); await fresh(); };
  const press = async sel => { const at = await hash(page); await page.locator(sel).filter({ visible: true }).first().click({ force: true }); await t.settled(); return { moved: await hash(page) !== at, forms: await page.locator('[data-form=request], [data-form=store]').count() }; };
  const look = (label, c, why) => { if (!c) problems.push(label + ' is not shown'); else if (!c.off || !c.why.includes(why) || !c.visible) problems.push(label + ' is ' + JSON.stringify(c)); };
  await load([]);
  const before0 = (await t.data()).fills.length;
  if ((await t.agent('stores.list')).stores.length !== 0) problems.push('the zero-store seed lists stores');
  await nav('home');
  look('no store: Home’s “Choose a prescription to refill”', await control(page, '[data-action=home-refill]'), NO_STORE);
  let r = await press('[data-action=home-refill]');
  if (r.moved || r.forms) problems.push('no store: Home’s “Choose a prescription to refill” opened ' + JSON.stringify(r));
  await nav('prescriptions');
  look('no store: the card’s “Request a fill”', await control(page, '[data-list=prescriptions] [data-card-action=request]'), NO_STORE);
  r = await press('[data-list=prescriptions] [data-card-action=request]');
  if (r.moved || r.forms) problems.push('no store: the card’s “Request a fill” opened ' + JSON.stringify(r));
  const rx = await page.evaluate(() => document.querySelector('[data-list=prescriptions] [data-card-action=request]')?.closest('.rx-card').querySelector('[data-rx-id]').dataset.rxId);
  if (rx) {
    await openRx(rx);
    look('no store: the prescription’s “Request a fill”', await control(page, '[data-action=open-request]'), NO_STORE);
    r = await press('[data-action=open-request]');
    if (r.forms) problems.push('no store: the prescription’s “Request a fill” opened a form');
  } else problems.push('no store: no prescription offers a fill');
  if ((await t.data()).fills.length !== before0) problems.push('no store: a fill was requested');
  await load(['st-1']);
  const fills = (await t.agent('fills.list')).fills, before1 = JSON.stringify((await t.data()).fills.map(f => f.fill_id + f.store_id));
  await nav('home');
  const c = await control(page, '[data-action=home-refill]');
  if (!c || c.off) problems.push('one store: Home’s “Choose a prescription to refill” is ' + JSON.stringify(c));
  await nav('prescriptions');
  const one = await page.evaluate(() => document.querySelector('[data-list=prescriptions] [data-card-action=request]')?.closest('.rx-card').querySelector('[data-rx-id]').dataset.rxId);
  if (one) {
    await openRx(one);
    const b = await control(page, '[data-action=open-request]');
    if (!b || b.off) problems.push('one store: the prescription’s “Request a fill” is ' + JSON.stringify(b));
    else {
      await $('[data-action=open-request]').click();
      await $('[data-form=request]').waitFor();
      const options = await page.evaluate(() => [...document.querySelectorAll('[data-field=request-store] option')].filter(o => o.value).map(o => o.value));
      if (JSON.stringify(options) !== '["st-1"]') problems.push('one store: the request form offers ' + JSON.stringify(options));
    }
  } else problems.push('one store: no prescription offers a fill');
  const movable = fills.find(f => f.view === 'full' && ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision'].includes(f.state) && !f.hold);
  if (movable) {
    await openFill(movable.fill_id);
    look('one store: the fill’s “Change store”', await control(page, '[data-action=open-store]'), NO_OTHER);
    r = await press('[data-action=open-store]');
    if (r.forms) problems.push('one store: “Change store” opened a form');
  } else problems.push('one store: no fill can be moved');
  if (JSON.stringify((await t.data()).fills.map(f => f.fill_id + f.store_id)) !== before1) problems.push('one store: a fill was requested or moved');
  check(said('reading-store-choice-seeds: with stores.list allowed, Home’s “Choose a prescription to refill”, the prescriptions’ “Request a fill” and a fill’s “Change store” are shown disabled with a reason (“' + NO_STORE + '”, “' + NO_OTHER + '”) and open no form when the store choices are empty (a seed without stores, a seed with only the fill’s store); with one store, a request still offers it', problems), problems.length === 0);
}

async function searchAddress(t, k) {
  const { page, check } = t;
  const { $, build, nav, search } = k;
  const problems = [], step = stepper(problems);
  const ROWS = '#records [data-fill-id], #records [data-rx-id], #records [data-plan-id]';
  const sig = (p = page) => p.evaluate(rows => ({ hash: location.hash, q: document.querySelector('.toolbar input[type=search]').value, ids: [...new Set([...document.querySelectorAll(rows)].filter(n => n.checkVisibility()).map(n => n.dataset.planId || n.dataset.fillId || n.dataset.rxId))].sort().join(),
    own: !!document.querySelector('#records [data-list=people], #records [data-list=account]'), found: !!document.querySelector('#records [data-list=search]'), entries: history.length }), ROWS);
  const until = async (want, p = page) => { const end = Date.now() + 6000; let s; do { s = await sig(p).catch(() => null); if (s && Object.entries(want).every(([k, v]) => s[k] === v)) return s; await p.waitForTimeout(100); } while (Date.now() < end); return s || sig(p); };
  await build('opening');
  const rxs = (await t.agent('rx.list')).prescriptions, fills = (await t.agent('fills.list')).fills, people = (await t.agent('household.list')).people;
  const free = rxs.filter(r => r.state === 'active' && r.fills_remaining > 0 && mayRefill(people, r.patient_id) && !fills.some(f => f.rx_id === r.rx_id && ACTIVE.includes(f.state)));
  const planned = fills.find(f => f.view === 'full' && f.plan_request), word = r => r.drug.generic_name.split(' ')[0];
  if (free.length < 2 || !planned) problems.push('the fixture has ' + free.length + ' prescriptions to refill and ' + (planned ? 'a' : 'no') + ' plan request');
  const q1 = free.length ? word(free[0]) : 'a', q2 = planned ? word(rxs.find(r => r.rx_id === planned.rx_id)) : 'a';
  const pages = [['Home', () => nav('home'), '#/', q1], ['Prescriptions', () => nav('prescriptions'), '#/prescriptions', q1],
    ['the prescriptions to refill', async () => { await nav('home'); await $('[data-action=home-refill]').click(); await t.settled(); }, '#/refill', q1],
    ['Fills', () => nav('fills'), '#/fills', q2], ['Plan requests', () => nav('plan'), '#/plan-requests', q2],
    ['Household', () => nav('household'), '#/household', q1], ['Account', () => nav('account'), '#/account', q1]];
  for (const [label, open, path, q] of pages) await step(label, async () => {
    await open();
    await t.settled();
    const before = await sig(), n = before.entries, owned = /household|account/.test(path);
    if (before.hash !== path) problems.push(label + ': the page’s address is ' + before.hash);
    await search(q);
    const want = path + '?q=' + encodeURIComponent(q);
    let s = await until({ hash: want });
    const hit = s.ids;
    if (s.hash !== want || !hit || (owned && (s.own || !s.found))) problems.push(label + ': a search gives ' + JSON.stringify(s));
    if (s.entries !== n) problems.push(label + ': the search added ' + (s.entries - n) + ' history entries instead of replacing one');
    await page.reload();
    await t.idle();
    await t.settled();
    s = await until({ hash: want, q, ids: hit });
    if (s.hash !== want || s.q !== q || s.ids !== hit) problems.push(label + ': after a reload ' + JSON.stringify(s));
    const p = await page.context().newPage();
    await p.goto(t.host.url + '/' + want);
    await p.locator('#app[aria-busy=false]').waitFor();
    s = await until({ hash: want, q, ids: hit }, p);
    if (s.hash !== want || s.q !== q || s.ids !== hit) problems.push(label + ': a direct visit gives ' + JSON.stringify(s));
    await p.close();
    await $(ROWS).filter({ visible: true }).first().click();
    await t.settled();
    const away = await hash(page);
    if (!/^#\/(fills|prescriptions|plan-requests)\//.test(away)) problems.push(label + ': a result opens ' + away);
    await page.evaluate(() => { document.querySelector('.toolbar input[type=search]').value = ''; });
    await page.goBack();
    s = await until({ hash: want, q, ids: hit });
    await t.settled();
    if (s.hash !== want || s.q !== q || s.ids !== hit) problems.push(label + ': Back from a result gives ' + JSON.stringify(s));
    await page.goForward();
    await until({ hash: away });
    await page.goBack();
    s = await until({ hash: want, q, ids: hit });
    await t.settled();
    if (s.hash !== want || s.q !== q || s.ids !== hit) problems.push(label + ': Forward and Back give ' + JSON.stringify(s));
    const m = (await sig()).entries;
    await search('');
    s = await until({ hash: path, q: '', ids: before.ids });
    if (s.hash !== path || s.ids !== before.ids || s.entries !== m || (owned && !s.own)) problems.push(label + ': clearing the search gives ' + JSON.stringify(s));
  });
  await search('');
  check(said('reading-search-address: on Home, Prescriptions, the prescriptions to refill, Fills, Plan requests, Household and Account a search replaces the address with the page and ?q=, so a reload, a direct visit, Back and Forward show the same results, and clearing it brings the page back without a new history entry', problems), problems.length === 0);
}

const waysOut = want => {
  const ways = new Map();
  for (const n of document.querySelectorAll('nav button, a[href^="#/"], #records button, .detail button')) {
    if (!n.checkVisibility() || n.disabled || n.getAttribute('aria-disabled') === 'true') continue;
    const d = n.dataset, place = n.closest('nav') ? 'menu' : n.closest('[data-site-foot]') ? 'footer' : n.closest('[data-crumbs]') ? 'breadcrumb' : n.matches('[data-store-chip]') ? 'chip' : 'page';
    const what = place === 'menu' ? d.section : place === 'chip' || d.storeId ? 'a store' : n.matches('a') ? n.getAttribute('href') : d.goto || ['request-here', 'move-here', 'goto-household', 'all-stores'].find(x => x === d.action) || [['planId', 'a plan request'], ['fillId', 'a fill'], ['rxFill', 'a fill'], ['rxId', 'a prescription']].find(([key]) => d[key])?.[1];
    if (what && !ways.has(place + ': ' + what)) ways.set(place + ': ' + what, n);
  }
  return want ? ways.get(want) : [...ways.keys()];
};

async function searchSection(t, k) {
  const { page, check } = t;
  const { $, build, nav, search } = k;
  const phone = page.viewportSize().width <= 760, toStores = storeWays(t, k), problems = [], step = stepper(problems);
  const look = (p = page) => p.evaluate(() => {
    const shown = sel => [...document.querySelectorAll(sel)].filter(n => n.checkVisibility());
    return { hash: location.hash, q: document.querySelector('.toolbar input[type=search]').value, section: document.body.dataset.section, seen: [shown('#records [data-store-card], #records [data-plan-id], #records [data-fill-id], #records [data-rx-id], #records [data-person-id]').map(n => n.dataset.storeCard || n.dataset.planId || n.dataset.fillId || n.dataset.rxId || n.dataset.personId).join(),
      shown('.detail article').map(n => n.dataset.storePage || n.dataset.fill || n.dataset.rx || n.dataset.person || 'article').join(), shown('#records .empty h3, .detail .empty h3').map(n => n.textContent).join()].join(' | ') };
  });
  const until = async (want, p = page) => { const end = Date.now() + 6000; let s; do { s = await look(p).catch(() => null); if (s && Object.entries(want).every(([key, v]) => s[key] === v)) return s; await p.waitForTimeout(100); } while (Date.now() < end); return s || look(p); };
  await build('opening');
  const other = await page.context().newPage(), whole = new Map();
  const calm = async (p = page) => { const end = Date.now() + 6000; let s = await look(p), last; do { last = s; await p.waitForTimeout(100); s = await look(p); } while (Date.now() < end && (JSON.stringify(s) !== JSON.stringify(last) || /Loading…/.test(s.seen))); return s; };
  const plain = async at => {
    if (!whole.has(at)) { await other.goto('about:blank'); await other.goto(t.host.url + '/' + at); await other.locator('#app[aria-busy=false]').waitFor(); whole.set(at, (await calm(other)).seen); }
    return whole.get(at);
  };
  const forms = { 'page: request-here': ['[data-form=request]', '[data-field=request-store]'], 'page: move-here': ['[data-form=store]', '[data-field=new-store]'] };
  const leave = async (from, take, storeId) => {
    const start = await look(), ways = (await page.evaluate(waysOut)).filter(take);
    let out = 0;
    for (const way of ways) await step(from + ', ' + way, async () => {
      await (await page.evaluateHandle(waysOut, way)).asElement().click();
      await t.settled();
      const s = await calm();
      if (s.section !== start.section) {
        out++;
        if (s.q || /[?&]q=/.test(s.hash)) problems.push(from + ', ' + way + ': the search “' + s.q + '” goes along to ' + s.hash + ' (' + s.seen + ')');
        else if (s.seen !== await plain(s.hash)) problems.push(from + ', ' + way + ': ' + s.hash + ' shows ' + s.seen + ', opened directly ' + whole.get(s.hash));
        if (forms[way] && (!(await $(forms[way][0]).isVisible()) || await $(forms[way][1]).inputValue() !== storeId)) problems.push(from + ', ' + way + ': no form for ' + storeId);
      }
      if (s.hash === start.hash) return;
      await page.goBack();
      const b = await until({ hash: start.hash, q: start.q, seen: start.seen });
      await t.settled();
      if (b.hash !== start.hash || b.q !== start.q || b.seen !== start.seen) problems.push(from + ', ' + way + ': Back gives ' + JSON.stringify(b) + ', not ' + JSON.stringify(start));
    });
    if (!out) problems.push(from + ': no way to another section was tried');
    return ways;
  };
  const stores = (await t.agent('stores.list', { limit: 50 })).stores, fills = (await t.agent('fills.list')).fills, rxs = (await t.agent('rx.list')).prescriptions;
  const movable = await (async () => { for (const s of stores.slice(0, PAGE)) { await toStores(); await $('[data-list=stores] [data-store-id="' + s.store_id + '"]').click(); await t.settled(); if (await $('[data-action=move-here]').count() && await $('[data-action=request-here]').count()) return s; } })();
  await step('Stores', async () => {
    const zip = movable.address.slice(-5);
    await toStores();
    await search(zip);
    const list = await until({ hash: '#/stores?q=' + zip });
    if (!/^\d{5}$/.test(zip) || list.hash !== '#/stores?q=' + zip) problems.push('the search “' + zip + '” gives ' + list.hash);
    await leave('Stores', way => /^menu/.test(way));
    await $('[data-list=stores] [data-store-id="' + movable.store_id + '"]').click();
    await t.settled();
    const ways = await leave('a store’s page', () => true, movable.store_id);
    const want = ['page: request-here', 'page: move-here', 'page: #/refill', 'page: #/prescriptions', 'page: #/household', ...['home', 'prescriptions', 'fills', 'household', 'account'].map(x => 'menu: ' + x), ...(phone ? [] : ['menu: plan', 'chip: a store', 'breadcrumb: #/', ...['#/prescriptions', '#/refill', '#/fills', '#/plan-requests', '#/', '#/household', '#/account'].map(x => 'footer: ' + x)])];
    for (const way of want) if (!ways.includes(way)) problems.push('a store’s page has no way “' + way + '” to try: ' + ways.join(', '));
    await page.goBack();
    const back = await until(list);
    if (JSON.stringify(back) !== JSON.stringify(list)) problems.push('Back to the locator gives ' + JSON.stringify(back) + ', not ' + JSON.stringify(list));
  });
  const open = fills.find(f => ACTIVE.includes(f.state) && stores.some(s => s.store_id === f.store_id));
  await step('Stores, a store with an open fill', async () => {
    await toStores();
    await search(stores.find(s => s.store_id === open.store_id).address.slice(-5));
    await $('[data-list=stores] [data-store-id="' + open.store_id + '"]').click();
    await t.settled();
    await leave('the page of a store with an open fill', way => way === 'page: a fill');
  });
  const planned = fills.find(f => f.view === 'full' && f.plan_request), word = rxs.find(r => r.rx_id === planned?.rx_id)?.drug.generic_name.split(' ')[0] || 'a';
  for (const id of ['home', 'fills', 'prescriptions', 'plan', 'household', 'account']) await step(id, async () => {
    await nav(id);
    await search(word);
    await leave(id, way => way === 'menu: ' + (phone ? 'home' : 'stores') || /^page: (stores|a |all-stores)/.test(way));
    if (!['fills', 'prescriptions', 'plan'].includes(id)) return;
    await $('#records button[data-' + { fills: 'fill-id', prescriptions: 'rx-id', plan: 'plan-id' }[id] + ']').first().click();
    await t.settled();
    await leave('a page of ' + id, way => /^page: (?!#)/.test(way) || way === (phone ? 'menu: home' : 'menu: stores'));
  });
  await other.close();
  await search('');
  check(said('reading-search-section: a search belongs to the section it was typed in: from Stores and from a store’s page found by its ZIP code every way to another section (“Request a fill here” and “Move here” with their form and that store, the open fills, the “Get started” cards, the menu, and on a wide page the breadcrumb and the footer) opens the same page as its plain address, with an empty search field; so does every way out of a medicine search on Home, Fills, Prescriptions, Plan requests, Household and Account, to Stores too; and Back brings the earlier page back with its search and results', problems), problems.length === 0);
}

async function storesSearch(t, k) {
  const { page, check } = t;
  const { $, build, nav, search } = k;
  const toStores = storeWays(t, k), problems = [], step = stepper(problems);
  const look = (p = page) => p.evaluate(() => {
    const box = document.querySelector('.toolbar input[type=search]'), shown = sel => [...document.querySelectorAll(sel)].filter(n => n.checkVisibility());
    return { hash: location.hash, q: box.value, holder: box.placeholder, cards: shown('#records [data-list=stores] [data-store-card]').map(n => n.dataset.storeCard), empty: shown('#records [data-list=stores] .empty').map(n => n.innerText.replace(/\s+/g, ' ').trim()).join(' '),
      found: shown('#records [data-list=search], #records [data-list=fills], #records [data-list=prescriptions]').length, page: document.querySelector('.detail article[data-store-page]')?.dataset.storePage || null, entries: history.length };
  });
  const until = async (want, p = page) => { const end = Date.now() + 6000; let s; do { s = await look(p).catch(() => null); if (s && Object.entries(want).every(([key, v]) => s[key] === v)) return s; await p.waitForTimeout(100); } while (Date.now() < end); return s || look(p); };
  await build('opening');
  const stores = (await t.agent('stores.list', { limit: 50 })).stores, all = stores.map(s => s.store_id).slice(0, PAGE);
  const hits = q => stores.filter(s => q.toLowerCase().split(/[\s,]+/).filter(Boolean).every(w => (s.name + ' ' + s.address).toLowerCase().includes(w))).map(s => s.store_id).slice(0, PAGE);
  const parts = s => { const [street, city, rest] = s.address.split(',').map(x => x.trim()), [state, zip] = (rest || '').split(' '); return { street, town: city, state, zip }; };
  const one = stores[stores.length - 1], zipped = stores[0];
  const queries = [['a name', one.name], ['a street', parts(one).street], ['a town', parts(stores[0]).town], ['a ZIP code', parts(zipped).zip], ['a town and a ZIP code', parts(zipped).town + ' ' + parts(zipped).state + ' ' + parts(zipped).zip], ['nothing', 'zzz']];
  await step('the search on Stores', async () => {
    await toStores();
    const first = await look();
    if (!/store/i.test(first.holder)) problems.push('on Stores the search field says “' + first.holder + '”');
    for (const [kind, q] of queries) {
      const n = (await look()).entries, want = hits(q);
      if (kind !== 'nothing' && !want.length) problems.push(kind + ' “' + q + '” matches no store in stores.list');
      await search(q);
      const s = await until({ hash: '#/stores?q=' + encodeURIComponent(q) });
      if (s.hash !== '#/stores?q=' + encodeURIComponent(q) || s.entries !== n) problems.push(kind + ' “' + q + '”: the address is ' + s.hash + ' after ' + (s.entries - n) + ' new history entries');
      if (JSON.stringify(s.cards) !== JSON.stringify(want)) problems.push(kind + ' “' + q + '” shows the stores ' + JSON.stringify(s.cards) + ', not ' + JSON.stringify(want));
      if (s.found) problems.push(kind + ' “' + q + '” shows prescription or fill results on Stores');
      if (!want.length && !/No stores found/.test(s.empty)) problems.push(kind + ' “' + q + '”: the empty list says “' + s.empty + '”');
      if (want.length && s.empty) problems.push(kind + ' “' + q + '” also says “' + s.empty + '”');
    }
    await search('');
    const s = await until({ hash: '#/stores' });
    if (JSON.stringify(s.cards) !== JSON.stringify(all)) problems.push('clearing the search shows ' + JSON.stringify(s.cards));
    await nav('home');
    const home = await look();
    if (/store/i.test(home.holder)) problems.push('on Home the search field still says “' + home.holder + '”');
  });
  await step('a store search in the address', async () => {
    const q = parts(zipped).zip, want = hits(q), at = '#/stores?q=' + encodeURIComponent(q);
    await toStores();
    await search(q);
    let s = await until({ hash: at });
    await page.reload();
    await t.idle();
    await t.settled();
    s = await until({ hash: at, q });
    if (s.q !== q || JSON.stringify(s.cards) !== JSON.stringify(want)) problems.push('after a reload ' + JSON.stringify(s));
    const p = await page.context().newPage();
    await p.goto(t.host.url + '/' + at);
    await p.locator('#app[aria-busy=false]').waitFor();
    s = await until({ hash: at, q }, p);
    if (s.q !== q || JSON.stringify(s.cards) !== JSON.stringify(want)) problems.push('a direct visit gives ' + JSON.stringify(s));
    const other = all.find(id => !want.includes(id));
    await p.goto(t.host.url + '/#/stores/' + other + '?q=' + encodeURIComponent(q));
    await p.locator('#app[aria-busy=false]').waitFor();
    await p.waitForTimeout(300);
    const miss = await p.evaluate(() => ({ page: !!document.querySelector('.detail article[data-store-page]'), text: document.querySelector('.detail')?.innerText.replace(/\s+/g, ' ') || '' }));
    if (miss.page || !/Not in the search results/.test(miss.text)) problems.push('a store outside the results, visited with the search, shows ' + JSON.stringify(miss).slice(0, 160));
    await p.close();
    await $('[data-list=stores] [data-store-id="' + want[0] + '"]').click();
    await t.settled();
    s = await until({ hash: '#/stores/' + want[0] + '?q=' + encodeURIComponent(q) });
    if (s.page !== want[0] || s.hash !== '#/stores/' + want[0] + '?q=' + encodeURIComponent(q)) problems.push('“Store details” of a result opens ' + JSON.stringify(s));
    await page.goBack();
    s = await until({ hash: at, q });
    await t.settled();
    if (JSON.stringify(s.cards) !== JSON.stringify(want)) problems.push('Back from the store gives ' + JSON.stringify(s));
    await page.goForward();
    s = await until({ page: want[0] });
    await page.goBack();
    s = await until({ hash: at, q });
    await t.settled();
    if (JSON.stringify(s.cards) !== JSON.stringify(want)) problems.push('Forward and Back give ' + JSON.stringify(s));
    const m = (await look()).entries;
    await search('');
    s = await until({ hash: '#/stores', q: '' });
    if (s.entries !== m || JSON.stringify(s.cards) !== JSON.stringify(all)) problems.push('clearing the search gives ' + JSON.stringify(s));
  });
  check(said('reading-stores-search: on Stores the search field looks for stores: a store’s name, street, town or ZIP code, or several of them, keeps exactly the stores of stores.list that match, no match says “No stores found”, and the search is in the address (?q=, replacing the entry), so a reload, a direct visit, Back and Forward show the same stores; a store outside the results says so; clearing it lists the stores from the first again', problems), problems.length === 0);
}

async function moveStock(t, k) {
  const { page, check } = t;
  const { $, fresh, grant, openFill, openRx } = k;
  const toStores = storeWays(t, k), problems = [], step = stepper(problems);
  const NO_STOCK = 'No other store has this medicine in stock now, so this fill can’t be moved.', NOTE = 'Stock is test data, not a real store’s.';
  const noted = where => page.evaluate(sel => { const n = document.querySelector(sel); return !!n && n.innerText.replace(/\s+/g, ' '); }, where).then(text => { if (!text || text.split(NOTE).length !== 2) problems.push(where + ' doesn’t say once that stock is test data'); });
  let seeds = 0;
  const others = read('fixtures/minimal.json').stores.map(s => s.store_id).filter(id => id !== 'st-2'), listed = ['st-2', ...others].sort((a, b) => Number(a.slice(3)) - Number(b.slice(3))).slice(0, PAGE);
  const load = async without => {
    const data = read('fixtures/minimal.json');
    for (const s of data.stores) if (without.includes(s.store_id)) delete s.stock['d-atorvastatin-40'];
    await t.release();
    await t.loadSeed({ data, policies: read('fixtures/policies.json'), virtual_now: NOON, request_id: 'stock-seed-' + (++seeds) });
    await grant('g-91', 'p-4', 'refill');
    await fresh();
  };
  const stockRead = () => page.waitForResponse(r => { if (!r.url().endsWith('/api/call')) return false; const b = r.request().postDataJSON() || {}; return /\.stores\.list$/.test(b.name || '') && !!b.arguments?.drug_id; }, { timeout: 5000 }).catch(() => null);
  const offered = async id => { await toStores(); const read = stockRead(); await $('[data-list=stores] [data-store-id="' + id + '"]').click(); await read; await t.settled(); await page.waitForTimeout(200); return page.evaluate(() => [...document.querySelectorAll('[data-move-here]')].map(n => n.dataset.moveHere)); };
  await load(['st-3']);
  const f = (await t.agent('fills.get', { fill_id: 'f-15' })).fill;
  if (f.view !== 'full' || f.state !== 'waiting_stock' || f.store_id !== 'st-2') problems.push('f-15 is ' + [f.view, f.state, f.store_id].join(' '));
  const stock = Object.fromEntries((await t.agent('stores.list', { drug_id: f.drug_id, limit: 50 })).stores.map(s => [s.store_id, s.in_stock]));
  const can = Object.keys(stock).filter(id => id !== f.store_id && stock[id] === true), cannot = Object.keys(stock).filter(id => id !== f.store_id && stock[id] !== true);
  if (!can.length || !cannot.length) problems.push('the seed has stock at ' + JSON.stringify(stock));
  await step('the store pages', async () => {
    for (const id of [...can, ...cannot].filter(x => listed.includes(x))) {
      const ids = await offered(id);
      if (ids.includes(f.fill_id)) await noted('article[data-store-page]');
      if (ids.includes(f.fill_id) !== can.includes(id)) problems.push(id + (can.includes(id) ? ', which has it in stock, doesn’t offer' : ', which doesn’t have it in stock, offers') + ' “Move here” for the fill waiting for stock');
    }
  });
  await step('the store form', async () => {
    await openFill(f.fill_id);
    await noted('article[data-fill="' + f.fill_id + '"]');
    await $('[data-action=open-store]').click();
    await $('[data-form=store]').waitFor();
    const options = await page.evaluate(() => [...document.querySelectorAll('[data-field=new-store] option')].filter(o => o.value).map(o => o.value));
    if (JSON.stringify(options) !== JSON.stringify(can)) problems.push('the fill’s store form offers ' + JSON.stringify(options) + ', not ' + JSON.stringify(can));
    await noted('[data-form=store]');
    await noted('article[data-fill="' + f.fill_id + '"]');
  });
  await step('the request form', async () => {
    await openRx('rx-6');
    await $('[data-action=open-request]').click();
    await $('[data-form=request]').waitFor();
    await t.settled();
    const words = await page.evaluate(() => [...document.querySelectorAll('[data-field=request-store] option')].filter(o => o.value).map(o => o.textContent));
    if (!words.length || !words.every(x => / · (not )?in stock/.test(x))) problems.push('the request form gives the stock as ' + JSON.stringify(words.slice(0, 3)));
    await noted('[data-form=request]');
  });
  await step('an offered move', async () => {
    await offered(can[0]);
    await $('[data-move-here="' + f.fill_id + '"] [data-action=move-here]').click();
    await $('[data-form=store]').waitFor();
    await t.settled();
    const chosen = await $('[data-field=new-store]').inputValue();
    if (chosen !== can[0]) problems.push('“Move here” chose ' + chosen);
    await $('[data-action=save-store]').click();
    await t.settled();
    const after = (await t.agent('fills.get', { fill_id: f.fill_id })).fill, refused = await page.evaluate(() => [...document.querySelectorAll('[role=alert][data-code]')].filter(n => n.textContent.trim()).map(n => n.dataset.code + ' ' + n.textContent).join(' '));
    if (after.store_id !== can[0] || refused) problems.push('the offered move left the fill at ' + after.store_id + ' (' + after.state + ')' + (refused ? ', refused: ' + refused : ''));
  });
  await load(others);
  await step('no store with stock', async () => {
    for (const id of ['st-1', 'st-3']) if ((await offered(id)).includes(f.fill_id)) problems.push('without stock elsewhere, ' + id + ' offers “Move here”');
    await openFill(f.fill_id);
    const c = await control(page, '[data-action=open-store]');
    if (!c || !c.off || !c.why.includes(NO_STOCK) || !c.visible) problems.push('without stock elsewhere, “Change store” is ' + JSON.stringify(c));
    await noted('article[data-fill="' + f.fill_id + '"]');
    if (c) { await $('[data-action=open-store]').click({ force: true }); await t.settled(); if (await $('[data-form=store]').count()) problems.push('without stock elsewhere, “Change store” opens a form'); }
    if ((await t.agent('fills.get', { fill_id: f.fill_id })).fill.store_id !== f.store_id) problems.push('the fill moved');
  });
  check(said('reading-move-stock: a fill waiting for stock is offered only stores that have its medicine in stock, on a store’s page (“Move here”) and in its store form, and the offered move succeeds; with no such store, “Change store” is disabled with the reason “' + NO_STOCK + '”; wherever a page says whether a store has a medicine (the fill’s own page, both forms, “Move here”), one line says that stock is test data', problems), problems.length === 0);
}

async function oneRefill(t, k) {
  const { page, check } = t;
  const { $, build, nav, fresh } = k;
  const problems = [];
  await build('opening');
  const rxs = (await t.agent('rx.list')).prescriptions, fills = (await t.agent('fills.list')).fills, people = (await t.agent('household.list')).people;
  const free = rxs.filter(r => r.state === 'active' && r.fills_remaining > 0 && mayRefill(people, r.patient_id) && !fills.some(f => f.rx_id === r.rx_id && ACTIVE.includes(f.state)));
  if (free.length < 2) problems.push('only ' + free.length + ' prescriptions can be requested');
  for (const r of free.slice(1)) {
    const v = (await t.agent('fills.list')).version, out = await t.agent('fills.request', { rx_id: r.rx_id, store_id: 'st-1', quantity: r.quantity, expected_version: v, request_id: 'one-refill-' + r.rx_id });
    if (out.status !== 'committed') problems.push('requesting ' + r.rx_id + ': ' + out.status);
  }
  await fresh();
  const only = free[0], other = people.find(p => p.person_id !== only.patient_id && rxs.some(r => r.patient_id === p.person_id));
  await nav('home');
  const offered = await page.evaluate(() => [...document.querySelectorAll('.home-refill [data-rx-id]')].map(n => n.dataset.rxId));
  if (JSON.stringify(offered) !== JSON.stringify([only.rx_id])) problems.push('Home offers ' + JSON.stringify(offered));
  await nav('prescriptions');
  await $('[data-field=rx-person-filter]').selectOption(other.person_id);
  await t.settled();
  await nav('home');
  await $('[data-action=home-refill]').click();
  await t.settled();
  const at = await hash(page);
  if (at !== '#/prescriptions/' + only.rx_id) problems.push('“Choose a prescription to refill” with one prescription opens ' + at);
  await $('[data-back]:visible, [data-crumbs] [data-crumb]:not([data-crumb=home]):visible').click();
  await t.settled();
  const s = await page.evaluate(() => ({ hash: location.hash, who: document.querySelector('[data-field=rx-person-filter]')?.value ?? null, ids: [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].filter(n => n.checkVisibility()).map(n => n.dataset.rxId) }));
  if (s.hash !== '#/prescriptions' || s.who !== '' || !s.ids.includes(only.rx_id) || s.ids.length !== rxs.length) problems.push('its “All prescriptions” shows ' + JSON.stringify(s) + ' after a person was chosen on Prescriptions');
  check(said('reading-one-refill-shortcut: with one prescription to refill, Home’s “Choose a prescription to refill” opens it, and its “All prescriptions” shows every prescription with the person menu back on “Everyone” and no person in the address, even when a person was chosen on Prescriptions before', problems), problems.length === 0);
}

async function pickupLabel(t, k) {
  const { page, check } = t;
  const { build, nav, openFill } = k;
  const problems = [];
  await build('opening', /\.rx\.list$/);
  const fills = (await t.agent('fills.list')).fills.filter(f => ACTIVE.includes(f.state));
  const bare = [...new Set(fills.filter(f => f.drug_id).map(f => f.drug_id.replace(/^d-/, '').replace(/-/g, ' ')))];
  if (!bare.length) problems.push('no open fill names a medicine');
  const text = () => page.evaluate(() => [document.querySelector('#app').innerText, ...[...document.querySelectorAll('#app [aria-label]')].map(n => n.getAttribute('aria-label')), ...[...document.querySelectorAll('#app option')].map(o => o.textContent)].join('\n'));
  const scan = async where => { const x = await text(), hit = bare.filter(b => new RegExp('\\b' + b + '\\b(?! ?(?:mg|mcg|mL))', 'i').test(x)); if (hit.length) problems.push(where + ' shows ' + hit.map(h => '“' + h + '”').join(', ')); };
  for (const where of ['home', 'fills', 'plan']) { await nav(where); await scan(where); }
  await nav('home');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.home-ready [data-fill-id] .record-title, .home-later [data-fill-id] .record-title')].map(n => n.textContent));
  if (!rows.length || rows.some(x => x !== 'Prescription pickup')) problems.push('Home’s fills are called ' + JSON.stringify(rows));
  const full = fills.find(f => f.view === 'full');
  if (full) { await openFill(full.fill_id); await scan('fill ' + full.fill_id); }
  check(said('reading-pickup-label-without-rx: without rx.list no page names a fill by its internal medicine reference (a medicine and a number with no unit); Home, Fills, Plan requests and a fill’s page call it “Prescription pickup”', problems), problems.length === 0);
}

async function topBar(t, k) {
  const { page, check } = t;
  const problems = [], size = page.viewportSize();
  const WIDTHS = [1280, 1201, 1200, 1100, 1021, 1020, 900, 761];
  await k.build('four');
  const counted = await page.evaluate(() => document.querySelector('nav [data-section=fills] small').textContent);
  if (!counted.includes(',')) problems.push('Fills counts only “' + counted + '”');
  const look = label => page.evaluate(label => {
    const box = n => n.getBoundingClientRect(), nav = box(document.querySelector('nav')), brand = box(document.querySelector('.brand')), chip = box(document.querySelector('[data-store-chip]')), search = box(document.querySelector('.toolbar input[type=search]')), foot = box(document.querySelector('.sidebar-foot'));
    const tops = [...new Set([...document.querySelectorAll('nav button')].map(b => Math.round(box(b).top)))];
    const broken = [...document.querySelectorAll('nav button > span:not(.nav-symbol)')].filter(s => box(s).height > parseFloat(getComputedStyle(s).fontSize) * 1.8).map(s => s.textContent);
    const row = [brand, chip, search, foot], mid = search.top + search.height / 2, out = [];
    if (row.some(r => !r.width || r.top > mid || r.bottom < mid)) out.push('the name, the store chip, the search and the account block are not in one row');
    if (!(brand.right <= chip.left && chip.right <= search.left && search.right <= foot.left)) out.push('the first row is not name, store chip, search, account block from left to right without overlap');
    if (search.left - chip.right > 40 || foot.left - search.right > 40 || search.width < 150) out.push('the search does not fill the rest of the row (' + Math.round(search.width) + ' px)');
    if (nav.top < Math.max(...row.map(r => r.bottom)) - 1) out.push('the menu is not under the first row');
    if (tops.length !== 1) out.push('the menu runs over ' + tops.length + ' rows');
    if (broken.length) out.push('menu items break: ' + broken.join(', '));
    if (document.scrollingElement.scrollWidth > innerWidth) out.push('the bar is wider than the page');
    return out.map(x => label + ': ' + x);
  }, label);
  for (const kind of ['as counted', 'with every count']) {
    if (kind === 'with every count') await page.evaluate(() => { const at = s => document.querySelector('nav [data-section=' + s + '] small'); at('fills').textContent = '3 ready, 1 on hold, 1 not confirmed, 2 rejected'; at('plan').textContent = '2 pending'; });
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForFunction(w => innerWidth === w, w);
      problems.push(...await look(kind + ' at ' + w + ' px'));
    }
  }
  await page.setViewportSize(size);
  await page.waitForFunction(w => innerWidth === w, size.width);
  await t.refresh();
  check(said('reading-top-bar: from ' + WIDTHS[0] + ' to ' + WIDTHS[WIDTHS.length - 1] + ' px the first row holds the name, the store chip, the search filling the rest of the row and the account block, and the whole menu runs on one row under it, without breaking a menu item, when Fills counts two kinds of fills and when it counts every kind', problems), problems.length === 0);
}

module.exports = { reading, kit, searchEverywhere, storeChoice, storesPage, refillNeedsFills, storeChoiceSeeds, searchAddress, searchSection, storesSearch, moveStock, oneRefill, pickupLabel, topBar };
