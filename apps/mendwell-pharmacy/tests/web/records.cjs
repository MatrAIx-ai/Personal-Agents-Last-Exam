'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');

const appDir = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const P = 'mendwell-pharmacy.';
const NOON = '2026-11-18T12:00:00-05:00', LATE = '2026-11-18T16:30:00-05:00';
const ACTIVE = ['requested', 'waiting_stock', 'claim_rejected', 'pending_plan_decision', 'ready'];
const READS = ['household.list', 'grants.list', 'cards.list', 'stores.list', 'rx.list', 'rx.get', 'fills.list', 'fills.get'].map(x => P + x);
const STATE = { requested: 'In pharmacist review', waiting_stock: 'Waiting for stock', claim_rejected: 'Rejected by the drug plan', pending_plan_decision: 'Waiting for the plan’s decision', ready: 'Ready to collect', collected: 'Picked up', returned_to_stock: 'Returned to stock', cancelled: 'Cancelled' };
const WRITE = ['self', 'guardian', 'refill'];
const ONE = 'Illustration only, not a photo, and not for identifying a medication. The medication you get may look different.';
const MANY = 'Illustrations only, not photos, and not for identifying a medication. The medications you get may look different.';
const MAKER = 'Mendwell doesn’t record which manufacturer’s product a fill contains. The medication you get may look different. Don’t use this to identify a medication.';
const NO_DRAWING = 'No drawing. See “Appearance in the cited label” below.';
const PATHS = { round: ['M32 9a23 23 0 1 0 0 46a23 23 0 1 0 0-46z'], oval: ['M6 32a26 17 0 1 0 52 0a26 17 0 1 0-52 0z'], capsule: ['M18 20h28a12 12 0 0 1 0 24H18a12 12 0 0 1 0-24z'], parts: ['M32 20H18a12 12 0 0 0 0 24h14z', 'M32 20h14a12 12 0 0 1 0 24H32z'] };
const FILL = { white: 'rgb(255, 255, 255)', 'light yellow': 'rgb(248, 237, 174)', blue: 'rgb(159, 195, 234)', pink: 'rgb(244, 191, 203)', lavender: 'rgb(203, 185, 230)', 'iron grey': 'rgb(140, 147, 154)' };
const LABEL_FILE = 'evidence/labels/label-data.json';
const BANNER = label => 'Mendwell did not confirm the request to ' + label + ' (the connection dropped), so it may or may not have taken effect. Retry sends exactly the same request again: it takes effect at most once, and the result stays unconfirmed if Mendwell still can’t verify it. Other changes wait until this is settled.';
const UNANSWERED = (label, retry) => 'Mendwell has not answered the earlier request to ' + label + (retry ? '. Retry or dismiss it first.' : '. Dismiss it first.');
const HIDDEN_LABEL = 'make a change to records this account can no longer see or change';
const RELOAD = what => 'After a reload, preview the same change again. You get the same code, and its confirmation still works, only if the details and ' + what + ' haven’t changed and the code is still valid and unused.';
const ELENA = /Elena|Ortiz|warfarin|amlodipine|atorvastatin|donepezil|\bf-1[58]\b|\brx-[1-4]\b|p-4/i;

const kindOf = f => !ACTIVE.includes(f.state) ? 'past' : f.view !== 'full' ? (f.state === 'ready' ? 'unconfirmed' : f.state === 'claim_rejected' ? 'attention' : 'progress') : f.hold ? 'hold' : f.state === 'ready' ? 'ready' : f.state === 'claim_rejected' ? 'attention' : 'progress';
const stateText = f => { const k = kindOf(f); return k === 'ready' ? 'Ready to collect' : k === 'unconfirmed' ? 'Pickup availability not confirmed' : k === 'hold' ? (f.state === 'ready' ? 'On hold' : STATE[f.state] + ' · on hold') : STATE[f.state]; };
const badge = f => 'Fill ' + (kindOf(f) === 'hold' ? 'on hold' : stateText(f).toLowerCase());
const BAND = { ready: /Ready to collect/, hold: /On hold for a pharmacist check/, attention: /Rejected by the drug plan/, progress: /In progress/ };
const day = d => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));
const shortDay = iso => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
const money = c => '$' + (c / 100).toFixed(2);
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

async function records(t) {
  const { page, check } = t;
  const $ = selector => page.locator(selector);
  const count = selector => $(selector).count();
  t.allowConsole(/net::ERR_FAILED/);
  t.allowConsole(/status of (400|403|500)/);
  let seeds = 0, ids = 0;
  const seed = async ({ data = read('fixtures/minimal.json'), drop = null } = {}) => {
    const policies = read('fixtures/policies.json');
    if (drop) for (const p of Object.values(policies)) p.allow = p.allow.filter(name => !drop.test(name));
    await t.release();
    await t.loadSeed({ data, policies, virtual_now: NOON, request_id: 'records-seed-' + (++seeds) });
  };
  const advance = async at => {
    const r = await t.infra.call('env.advance_time', { expected_version: await t.version(), virtual_now: at, request_id: 'records-advance-' + (++ids) });
    if (r.status !== 'committed') throw Error('Clock advance: ' + JSON.stringify(r));
  };
  const grant = (id, patient, scope, status = 'active', fill = null) => t.event('grant.changed', { grant_id: id, patient_id: patient, grantor_id: patient, grantee_id: 'p-2', scope, fill_id: fill, expires_at: null, status });
  const reload = async () => { await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); }); await page.reload(); await t.idle(); await t.settled(); };
  const build = async (name, drop = null) => {
    await seed({ drop });
    if (['view', 'pending hold'].includes(name)) await grant('g-90', 'p-4', 'view');
    if (name === 'pending hold') await t.event('fill.hold_placed', { fill_id: 'f-16', note: 'Checking an interaction' });
    if (['four', 'held', 'pickup', 'one pickup'].includes(name)) {
      await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Check completed' });
      await t.event('plan.decided', { plan_request_id: 'pr-12', decision: 'approved' });
      await t.event('fill.hold_released', { fill_id: 'f-19', note: 'Dose confirmed' });
      await advance(LATE);
      await grant('g-90', 'p-4', 'view');
      await t.event('store.restocked', { store_id: 'st-2', drug_id: 'd-atorvastatin-40' });
      if (name === 'held') for (const id of ['f-15', 'f-16', 'f-17', 'f-19', 'f-20']) await t.event('fill.hold_placed', { fill_id: id, note: 'Checking an interaction' });
      if (name === 'pickup') { await grant('g-90', 'p-4', 'view', 'revoked'); await grant('g-91', 'p-4', 'pickup'); await grant('g-h1', 'p-1', 'refill', 'revoked'); }
      if (name === 'one pickup') { await grant('g-90', 'p-4', 'view', 'revoked'); await grant('g-92', 'p-4', 'pickup', 'active', 'f-15'); await grant('g-h1', 'p-1', 'refill', 'revoked'); }
    }
    await reload();
  };
  const truth = async () => {
    const list = async name => { const r = await t.agent(name).catch(() => null); return r && r.status === 'ok' ? r : null; };
    const fills = (await list('fills.list'))?.fills || [], people = (await list('household.list'))?.people || [], rxs = (await list('rx.list'))?.prescriptions || [], stores = (await list('stores.list'))?.stores || [];
    const name = id => people.find(p => p.person_id === id)?.name;
    const write = id => !!people.find(p => p.person_id === id)?.powers.some(x => WRITE.includes(x));
    const activeOf = r => fills.find(f => f.view === 'full' && f.rx_id === r.rx_id && ACTIVE.includes(f.state));
    const requestable = r => r.state === 'active' && r.fills_remaining > 0 && !activeOf(r) && write(r.patient_id);
    const renewable = r => r.state !== 'superseded' && (r.fills_remaining === 0 || r.state === 'expired') && !r.renewals.some(x => x.state === 'pending') && write(r.patient_id);
    return { fills, people, rxs, stores, name, write, activeOf, requestable, renewable, storeName: id => stores.find(s => s.store_id === id)?.name || id, logistics: fills.filter(f => f.view !== 'full').map(f => f.fill_id) };
  };
  const nav = async id => {
    const tab = $('nav [data-section=' + id + ']');
    if (await tab.isVisible()) await tab.click();
    else { await $('nav [data-section=fills]').click(); await t.settled(); await $('[data-goto=' + id + ']').click(); }
    await t.settled();
  };
  const openRx = async id => { await nav('prescriptions'); await $('[data-list=prescriptions] [data-rx-id="' + id + '"]').click(); await $('article[data-rx="' + id + '"]').waitFor(); await t.settled(); };
  const openFill = async id => {
    await nav('fills');
    const row = $('[data-list=fills] [data-fill-id="' + id + '"]');
    if (!(await row.isVisible())) await $('[data-list=fills] details summary').click();
    await row.click();
    await $('article[data-fill="' + id + '"]').waitFor();
    await t.settled();
  };
  const openPerson = async id => { await nav('household'); await $('[data-list=people] [data-person-id=' + id + ']').click(); await $('article[data-person=' + id + ']').waitFor(); await t.settled(); };
  const logisticsIn = (k, html) => k.logistics.filter(id => new RegExp('\\b' + id + '\\b').test(html));

  const rxProblems = [], pageProblems = [], planProblems = [], formProblems = [];
  const writes = [];
  page.on('request', r => { if (r.url().endsWith('/api/call') && !READS.includes(r.postDataJSON()?.name)) writes.push(r.postDataJSON().name); });

  const listSeen = () => page.evaluate(() => {
    const box = document.querySelector('[data-list=prescriptions]');
    if (!box) return null;
    let old = false;
    const cards = [];
    for (const n of box.children) {
      if (n.matches('h3') && n.textContent === 'Expired or replaced') old = true;
      const b = n.querySelector(':scope > [data-rx-id]');
      if (!b) continue;
      cards.push({ id: b.dataset.rxId, old, title: b.querySelector('.record-title')?.textContent, lines: [...b.querySelectorAll('.med-text > .record-subtitle')].map(x => x.textContent), tags: [...b.querySelectorAll('.tag')].map(x => x.textContent), actions: [...n.querySelectorAll('[data-card-action]')].map(x => x.dataset.cardAction + ':' + x.textContent) });
    }
    return { cards, count: box.querySelector(':scope > .count')?.textContent || null, html: box.innerHTML, menu: [...box.querySelectorAll('[data-field=rx-person-filter] option')].map(o => [o.value, o.textContent]) };
  });
  const surveyList = async (name, k) => {
    await nav('prescriptions');
    const seen = await listSeen();
    if (!seen) { rxProblems.push(name + ': no list'); return; }
    if (!same(seen.cards.map(c => c.id), k.rxs.map(r => r.rx_id))) rxProblems.push(name + ': the list shows ' + JSON.stringify(seen.cards.map(c => c.id)) + ', not rx.list ' + JSON.stringify(k.rxs.map(r => r.rx_id)));
    const active = k.rxs.filter(r => r.state === 'active').length;
    if (k.rxs.length && seen.count !== active + ' active prescription' + (active === 1 ? '' : 's')) rxProblems.push(name + ': the count says “' + seen.count + '” for ' + active);
    for (const c of seen.cards) {
      const r = k.rxs.find(x => x.rx_id === c.id);
      if (!r) continue;
      const f = k.activeOf(r), pending = r.renewals.some(x => x.state === 'pending');
      const got = k.fills.filter(x => x.view === 'full' && x.rx_id === r.rx_id && x.state === 'collected').map(x => x.timeline.at(-1).at).sort((a, b) => Date.parse(b) - Date.parse(a))[0];
      const lines = [k.name(r.patient_id), r.state === 'active' ? r.fills_remaining + ' of ' + r.fills_authorized + ' fills left · valid until ' + day(r.expires_at.slice(0, 10)) : r.state === 'superseded' ? 'Replaced by a newer prescription' : 'Expired ' + day(r.expires_at.slice(0, 10)), ...(got ? ['Last picked up ' + shortDay(got)] : [])];
      const tags = [...(f ? [badge(f)] : []), ...(pending ? ['Renewal requested'] : [])];
      const actions = k.requestable(r) ? ['request:Request a fill'] : k.renewable(r) && r.state === 'active' ? ['renew:Ask for a renewal'] : [];
      const want = { title: r.drug.generic_name + ' ' + r.drug.strength, old: r.state !== 'active', lines, tags, actions };
      const have = { title: c.title, old: c.old, lines: c.lines, tags: c.tags, actions: c.actions };
      if (!isDeepStrictEqual(have, want)) rxProblems.push(name + ', ' + r.rx_id + ': the card shows ' + JSON.stringify(have) + ', not ' + JSON.stringify(want));
    }
    const leaked = logisticsIn(k, seen.html);
    if (leaked.length) rxProblems.push(name + ': the list names the pickup-only fills ' + leaked.join(', '));
    const menu = seen.menu.filter(([v]) => v);
    if (!isDeepStrictEqual(menu.map(([v]) => v), k.people.map(p => p.person_id)) || menu.some(([v, text]) => !text.startsWith(k.name(v)))) rxProblems.push(name + ': the person menu offers ' + JSON.stringify(seen.menu));
    for (const [id] of menu) {
      await $('[data-field=rx-person-filter]').selectOption(id);
      await t.settled();
      const shown = (await listSeen()).cards.map(c => c.id), want = k.rxs.filter(r => r.patient_id === id).map(r => r.rx_id);
      if (!same(shown, want)) rxProblems.push(name + ': for ' + id + ' the menu shows ' + JSON.stringify(shown) + ', not ' + JSON.stringify(want));
    }
    if (menu.length) { await $('[data-field=rx-person-filter]').selectOption(''); await t.settled(); }
  };
  const pageSeen = id => page.evaluate(id => {
    const a = document.querySelector('article[data-rx="' + id + '"]');
    if (!a) return null;
    return { kicker: a.querySelector('.kicker')?.textContent, title: a.querySelector('h2')?.textContent, tags: [...a.querySelectorAll('.top .tags .tag')].map(n => n.textContent),
      rows: Object.fromEntries([...a.querySelectorAll('[data-rx-fill]')].map(n => [n.dataset.rxFill, n.querySelector('.record-title').textContent])),
      request: a.querySelectorAll('[data-action=open-request]').length, renew: a.querySelectorAll('[data-action=open-renewal]').length, viewOnly: /You can see this prescription but not request or change fills for it\./.test(a.textContent),
      noFills: a.querySelectorAll('[data-no-fills]').length, left: a.querySelector('[data-fills-left]')?.dataset.fillsLeft ?? null, html: a.innerHTML };
  }, id);
  const surveyPages = async (name, k) => {
    const pick = [...k.rxs.filter(r => k.activeOf(r)), k.rxs.find(k.requestable), k.rxs.find(r => k.renewable(r) && r.state === 'active'), k.rxs.find(r => r.state !== 'active'), k.rxs.find(r => !k.write(r.patient_id))].filter(Boolean);
    for (const r of [...new Set(pick)]) {
      await openRx(r.rx_id);
      const seen = await pageSeen(r.rx_id), f = k.activeOf(r), pending = r.renewals.some(x => x.state === 'pending');
      if (!seen) { pageProblems.push(name + ', ' + r.rx_id + ': no page'); continue; }
      const rows = Object.fromEntries(k.fills.filter(x => x.view === 'full' && x.rx_id === r.rx_id).map(x => [x.fill_id, stateText(x) + ' · ' + k.storeName(x.store_id)]));
      const newer = k.rxs.find(x => x.rx_id === r.superseded_by), status = r.state === 'active' ? 'Active' : r.state === 'expired' ? 'Expired' : 'Replaced by a newer ' + (newer ? newer.drug.generic_name + ' ' : '') + 'prescription';
      const want = { kicker: 'Prescription for ' + k.name(r.patient_id), title: r.drug.generic_name + ' ' + r.drug.strength, tags: [status, ...(pending ? ['Renewal requested'] : []), ...(f ? [badge(f)] : [])], rows,
        request: k.requestable(r) ? 1 : 0, renew: k.renewable(r) ? 1 : 0, viewOnly: !k.write(r.patient_id), noFills: k.write(r.patient_id) && r.state === 'active' && r.fills_remaining === 0 ? 1 : 0, left: String(r.fills_remaining) };
      const have = { ...seen, html: undefined };
      delete have.html;
      if (!isDeepStrictEqual(have, want)) pageProblems.push(name + ', ' + r.rx_id + ': the page shows ' + JSON.stringify(have).slice(0, 400) + ', not ' + JSON.stringify(want).slice(0, 400));
      const leaked = logisticsIn(k, seen.html);
      if (leaked.length) pageProblems.push(name + ', ' + r.rx_id + ': the page names the pickup-only fills ' + leaked.join(', '));
    }
    const one = k.rxs.find(k.requestable);
    if (one) {
      await openRx(one.rx_id);
      writes.length = 0;
      await $('[data-action=open-request]').click();
      await $('[data-form=request]').waitFor();
      await t.settled();
      if (writes.length) pageProblems.push(name + ': opening the request form sent ' + JSON.stringify(writes));
      await $('[data-form=request]').getByRole('button', { name: 'Close', exact: true }).click();
      await t.settled();
    }
  };
  const planSeen = () => page.evaluate(() => {
    const box = document.querySelector('[data-list=plan]');
    if (!box) return null;
    let group = null;
    const rows = [];
    for (const n of box.children) {
      if (n.matches('h3')) group = n.textContent;
      const b = n.querySelector(':scope > [data-plan-id]');
      if (b) rows.push({ id: b.dataset.planId, fill: b.dataset.fillId, group, title: b.querySelector('.record-title')?.textContent, lines: [...b.querySelectorAll('.record-subtitle')].map(x => x.textContent), band: n.querySelector(':scope > [data-band]')?.textContent || null });
    }
    return { rows, html: box.innerHTML };
  });
  const surveyPlans = async (name, k) => {
    await nav('plan');
    const seen = await planSeen();
    if (!seen) { planProblems.push(name + ': no list'); return; }
    const items = k.fills.filter(f => f.view === 'full' && f.plan_request);
    if (!same(seen.rows.map(r => r.fill), items.map(f => f.fill_id))) planProblems.push(name + ': Plan requests shows ' + JSON.stringify(seen.rows.map(r => r.fill)) + ', not ' + JSON.stringify(items.map(f => f.fill_id)));
    const firstDone = seen.rows.findIndex(r => r.group !== 'Pending');
    if (seen.rows.slice(firstDone < 0 ? seen.rows.length : firstDone).some(r => items.find(f => f.fill_id === r.fill)?.plan_request.state === 'pending')) planProblems.push(name + ': a pending request comes after a decided one');
    for (const row of seen.rows) {
      const f = items.find(x => x.fill_id === row.fill);
      if (!f) continue;
      const rx = k.rxs.find(r => r.rx_id === f.rx_id), pending = f.plan_request.state === 'pending', kind = kindOf(f);
      const want = { id: f.plan_request.plan_request_id, group: pending ? 'Pending' : 'Decided or withdrawn', title: rx ? rx.drug.generic_name + ' ' + rx.drug.strength : row.title, who: k.name(f.patient_id), line: (f.plan_request.reason === 'prior_auth_required' ? 'Prior authorization' : 'Early-refill override') + ' · ' + f.plan_request.state + ' · ' + stateText(f).toLowerCase() };
      const have = { id: row.id, group: row.group, title: row.title, who: row.lines[0], line: row.lines[1] };
      if (!isDeepStrictEqual(have, want)) planProblems.push(name + ', ' + f.fill_id + ': the row shows ' + JSON.stringify(have) + ', not ' + JSON.stringify(want));
      if (pending ? !row.band || !BAND[kind]?.test(row.band) || (kind !== 'ready' && /Ready to collect/.test(row.band)) || (kind !== 'hold' && /On hold/.test(row.band)) : row.band !== null) planProblems.push(name + ', ' + f.fill_id + ': the ' + kind + ' request’s band is “' + row.band + '”');
    }
    const leaked = logisticsIn(k, seen.html);
    if (leaked.length) planProblems.push(name + ': Plan requests names the pickup-only fills ' + leaked.join(', '));
    const open = [...items.filter(f => f.plan_request.state === 'pending'), items.find(f => f.plan_request.state !== 'pending' && ACTIVE.includes(f.state)), items.find(f => f.plan_request.state !== 'pending' && f.patient_id !== 'p-2')].filter(Boolean);
    for (const f of [...new Set(open)]) {
      await nav('plan');
      await $('[data-list=plan] [data-plan-id="' + f.plan_request.plan_request_id + '"]').click();
      await $('article[data-fill="' + f.fill_id + '"]').waitFor();
      await t.settled();
      const shown = await page.evaluate(() => { const a = document.querySelector('article[data-fill]'); return { band: a.querySelector('[data-band]')?.textContent || '', tag: a.querySelector('[data-fill-state]')?.textContent || '', kicker: a.querySelector('.kicker')?.textContent || '', request: a.querySelector('[data-plan-request]')?.dataset.planRequest || null }; });
      const kind = kindOf(f), says = { ready: /Ready to collect/, hold: /on hold/i }[kind];
      if (shown.tag !== stateText(f) || (says && !says.test(shown.band)) || (kind !== 'ready' && /Ready to collect/.test(shown.band)) || shown.kicker !== 'Fill for ' + k.name(f.patient_id) || shown.request !== f.plan_request.state) planProblems.push(name + ', the plan request of ' + f.fill_id + ' opens a page with ' + JSON.stringify(shown));
    }
  };
  const cardForm = async (id, kind) => {
    await nav('prescriptions');
    const action = $('.rx-card:has(> [data-rx-id="' + id + '"]) [data-card-action=' + kind + ']');
    if (!(await action.count())) return { rx: null, forms: [], focus: null, store: null, quantity: null, missing: kind + ' on ' + id };
    await action.click();
    await $('article[data-rx="' + id + '"] [data-form=' + (kind === 'request' ? 'request' : 'renewal') + ']').waitFor({ timeout: 10000 }).catch(() => {});
    await t.settled();
    await page.waitForFunction(() => document.activeElement?.closest('[data-form]'), null, { timeout: 5000 }).catch(() => {});
    return page.evaluate(() => {
      const a = document.querySelector('article[data-rx]'), f = document.activeElement?.closest('[data-form]'), r = a?.querySelector('[data-form=request]');
      return { rx: a?.dataset.rx || null, forms: a ? [...a.querySelectorAll('[data-form]')].map(n => n.dataset.form) : [], focus: f ? f.dataset.form + '@' + f.closest('article[data-rx]')?.dataset.rx : null, store: r ? r.querySelector('[data-field=request-store]').value : null, quantity: r ? r.querySelector('[data-field=request-quantity]').value : null };
    });
  };
  const cardForms = async (name, k) => {
    await nav('prescriptions');
    const cards = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-card-action]')].map(b => ({ kind: b.dataset.cardAction, id: b.closest('.rx-card')?.querySelector(':scope > [data-rx-id]')?.dataset.rxId })));
    const want = k.rxs.filter(r => k.requestable(r) || (r.state === 'active' && k.renewable(r))).map(r => r.rx_id);
    if (!same(cards.map(c => c.id), want)) formProblems.push(name + ': the cards offer forms for ' + JSON.stringify(cards) + ', not ' + JSON.stringify(want));
    for (const c of cards) {
      writes.length = 0;
      const form = c.kind === 'request' ? 'request' : 'renewal', seen = await cardForm(c.id, c.kind);
      const opened = { rx: seen.rx, forms: seen.forms, focus: seen.focus };
      if (!isDeepStrictEqual(opened, { rx: c.id, forms: [form], focus: form + '@' + c.id }) || writes.length) formProblems.push(name + ': the card’s “' + c.kind + '” of ' + c.id + ' opened ' + JSON.stringify(opened) + ' and sent ' + JSON.stringify(writes));
      if (await count('article [data-form=' + form + ']')) { await $('article [data-form=' + form + ']').getByRole('button', { name: 'Close', exact: true }).click(); await t.settled(); }
    }
  };
  const survey = async name => {
    const k = await truth();
    await surveyList(name, k);
    await surveyPages(name, k);
    await surveyPlans(name, k);
    await cardForms(name, k);
  };

  const viewport = page.viewportSize();
  await t.open('[data-fill-id]');
  await t.settled();
  for (const name of ['view', 'pending hold', 'four', 'held', 'pickup', 'one pickup']) {
    await build(name);
    await survey('“' + name + '”');
  }
  const say = (id, text, list) => check(id + ': ' + text + (list.length ? ' (' + list.length + ' problems: ' + list.slice(0, 4).join('; ') + ')' : ''), list.length === 0);
  say('pickup-state-prescriptions', 'each prescription card shows its patient as rx.list and household.list name them, its fills left, its last pickup, the fill in progress by the one rule for what can be collected (ready to collect, on hold, in progress, rejected), and only the request or renewal that its access allows, for own, guardian, refill, view-only and pickup-only access; the person menu only filters; no pickup-only fill is linked', rxProblems);
  say('pickup-state-prescription', 'each prescription’s page names its patient, tags its fill in progress and lists its fills by the same rule, and offers a fill request, a renewal, the view-only note and the no-fills note exactly as its access and state allow; opening the request form sends nothing', pageProblems);
  say('pickup-state-plan-requests', 'Plan requests lists every fill’s latest request, pending first, with its patient from the full view only and its fill’s state by the same rule, a band only on pending requests, and each request opens a fill page that says the same', planProblems);

  await build('opening');
  let kd = await truth();
  const before = kd.fills.map(f => f.fill_id), draftRx6 = kd.rxs.find(r => r.rx_id === 'rx-6'), draftRx13 = kd.rxs.find(r => r.rx_id === 'rx-13');
  writes.length = 0;
  const first = await cardForm('rx-6', 'request');
  if (first.rx === 'rx-6' && first.store !== null) { await $('article[data-rx=rx-6] [data-field=request-store]').selectOption('st-2'); await t.settled(); }
  const fresh = await cardForm('rx-13', 'request');
  if (!isDeepStrictEqual({ rx: fresh.rx, store: fresh.store, quantity: fresh.quantity }, { rx: 'rx-13', store: '', quantity: String(draftRx13.quantity) })) formProblems.push('after a store was chosen for rx-6, rx-13’s form shows ' + JSON.stringify(fresh));
  if (writes.length) formProblems.push('opening two forms and choosing a store sent ' + JSON.stringify(writes));
  if (fresh.rx === 'rx-13' && fresh.store !== null) {
    await $('article[data-rx=rx-13] [data-field=request-store]').selectOption('st-1');
    await $('article[data-rx=rx-13] [data-action=request-fill]').click();
    await $('[data-flash]').first().waitFor({ timeout: 15000 }).catch(() => {});
    await t.settled();
  }
  kd = await truth();
  const added = kd.fills.filter(f => !before.includes(f.fill_id)).map(f => ({ rx: f.rx_id, store: f.store_id, quantity: f.quantity }));
  if (!isDeepStrictEqual(added, [{ rx: 'rx-13', store: 'st-1', quantity: draftRx13.quantity }]) || writes.filter(x => x === P + 'fills.request').length !== 1) formProblems.push('sending rx-13’s form made ' + JSON.stringify(added) + ' with ' + JSON.stringify(writes));
  const kept = await cardForm('rx-6', 'request');
  if (!isDeepStrictEqual({ rx: kept.rx, store: kept.store, quantity: kept.quantity }, { rx: 'rx-6', store: 'st-2', quantity: String(draftRx6.quantity) })) formProblems.push('rx-6’s draft came back as ' + JSON.stringify(kept));
  if (await count('article [data-form=request]')) { await $('article [data-form=request]').getByRole('button', { name: 'Close', exact: true }).click(); await t.settled(); }
  say('prescription-forms', 'a prescription card’s “Request a fill” and “Ask for a renewal” open that prescription’s own form with the focus in it, in each kind of access, and send nothing; a request draft stays with its own prescription, and sending one prescription’s form makes exactly that fill', formProblems);

  const texts = [];
  const labelFile = path.join(appDir, LABEL_FILE);
  const fileData = fs.existsSync(labelFile) ? JSON.parse(fs.readFileSync(labelFile, 'utf8')) : null;
  if (!fileData) texts.push('the label data file ' + LABEL_FILE + ' is missing');
  const labels = Object.fromEntries((fileData?.medications || []).map(m => [m.drug_id, m]));
  const single = l => 'Drawn from the cited label, ' + l.link.before + l.link.linked + l.link.after + '. ' + ONE;
  await build('view');
  let k = await truth();
  for (const l of Object.values(labels)) {
    const r = k.rxs.find(x => x.drug.drug_id === l.drug_id && x.state === 'active');
    if (!r) { texts.push('no active prescription of ' + l.drug_id); continue; }
    await nav('prescriptions');
    const card = await page.evaluate(id => {
      const b = document.querySelector('[data-list=prescriptions] [data-rx-id="' + id + '"]'), d = b?.querySelector('[data-drawing]'), note = b?.getAttribute('aria-describedby') && document.getElementById(b.getAttribute('aria-describedby'));
      return { drug: d?.dataset.drawing || null, below: d?.nextElementSibling?.textContent || null, note: note?.textContent || null, paths: d ? [...d.querySelectorAll('path')].map(x => [x.getAttribute('d'), getComputedStyle(x).fill]) : [] };
    }, r.rx_id);
    const shape = l.drawing ? (l.drawing.parts ? PATHS.parts : PATHS[l.drawing.shape]).map((d, i) => [d, FILL[l.drawing.colors[i]]]) : [];
    const word = l.name.split(' ')[0];
    if (card.note !== null) card.note = (card.note.includes(ONE) || card.note.includes(MANY)) && card.note.includes(word + ' version ' + l.version);
    const wantCard = l.drawing ? { drug: l.drug_id, below: 'Illustration only', note: true, paths: shape } : { drug: null, below: null, note: null, paths: [] };
    if (!isDeepStrictEqual(card, wantCard)) texts.push('the card of ' + r.rx_id + ' (' + l.drug_id + ') shows ' + JSON.stringify(card).slice(0, 200));
    await openRx(r.rx_id);
    const seen = await page.evaluate(id => {
      const art = document.querySelector('article[data-rx="' + id + '"]'), a = art.querySelector('[data-appearance]'), d = art.querySelector('[data-drawing]'), holder = d?.closest('[aria-describedby]');
      return a && { drug: a.dataset.appearance, parts: [...a.children].map(n => n.textContent), href: [...a.querySelectorAll(':scope > p a')].map(x => x.href)[0] || null, drawings: art.querySelectorAll('[data-drawing]').length,
        line: art.querySelector('[data-drawing-note], [data-no-drawing-line]')?.textContent || null, below: d?.nextElementSibling?.textContent || null, described: holder ? document.getElementById(holder.getAttribute('aria-describedby'))?.textContent || null : null,
        paths: d ? [...d.querySelectorAll('path')].map(x => [x.getAttribute('d'), getComputedStyle(x).fill]) : [] };
    }, r.rx_id);
    const want = { drug: l.drug_id, parts: ['Appearance in the cited label', ...(l.no_drawing_reason ? [l.no_drawing_reason] : []), ...l.quotes.map(q => q.text + 'Section ' + q.section), ...(l.note ? [l.note] : []),
      ...l.product_data.map((x, i, all) => Object.entries(x.values).map(([key, v]) => key + ': ' + v).join(' · ') + 'Product data' + (all.length > 1 ? ' ' + (i + 1) + ' of ' + all.length : '')),
      ...(l.drawing ? ['Only in words, not in the drawing:' + l.text_only.map(x => fileData.text_only_reasons[x]).join('')] : []), fileData.publisher + '. Quoted from version ' + l.version + '. See the current label', MAKER],
      href: l.link.url, drawings: l.drawing ? 1 : 0, line: l.drawing ? single(l) : NO_DRAWING, below: l.drawing ? 'Illustration only' : null, described: l.drawing ? single(l) : null, paths: shape };
    if (!isDeepStrictEqual(seen, want)) texts.push('the page of ' + r.rx_id + ' (' + l.drug_id + ') shows ' + JSON.stringify(seen).slice(0, 240));
  }
  const versioned = await page.evaluate(() => [...document.querySelectorAll('a[href*="dailymed"]')].filter(a => /version/i.test(a.textContent + (a.getAttribute('aria-label') || ''))).map(a => a.textContent));
  if (versioned.length) texts.push('a link promises a version: ' + versioned[0]);

  await build('opening');
  k = await truth();
  const banner = async () => (await $('.messages [aria-label="Waiting for Mendwell"] > p').first().textContent().catch(() => '')).trim();
  const lose = async (tool, act, label, name) => {
    writes.length = 0;
    await t.dropBeforeSend(p => p.name === P + tool);
    await act();
    await $('[data-action=dismiss-unknown]').waitFor({ timeout: 15000 }).catch(() => {});
    await t.settled();
    await t.release();
    const text = await banner();
    if (text !== BANNER(label)) texts.push(name + ': the banner says “' + text + '”, not “' + BANNER(label) + '”');
    return text;
  };
  const dismiss = async () => { if (await count('[data-action=dismiss-unknown]')) { await $('[data-action=dismiss-unknown]').click(); await t.settled(); } };
  const refusal = async () => (await $('[role=alert][data-code=unanswered]').first().textContent().catch(() => '')).trim();
  const tryWithdrawRenewal = async () => { await openRx('rx-5'); await $('[data-action=withdraw-renewal]').click(); await $('[data-action=ask-yes]').click(); await $('[role=alert][data-code=unanswered]').first().waitFor({ timeout: 15000 }).catch(() => {}); await t.settled(); };
  const confirmed = async tool => {
    await $('[data-action=confirm-flow]').click();
    await $('[data-waiting]').waitFor();
    await t.settled();
    t.confirm(await $('[data-token]').getAttribute('data-token'));
    await t.refresh();
    await $('[data-approval-state=active]').waitFor();
    await t.settled();
  };
  const rx6 = k.rxs.find(r => r.rx_id === 'rx-6'), drugOf = id => { const f = k.fills.find(x => x.fill_id === id), r = k.rxs.find(x => x.rx_id === f.rx_id); return r.drug.generic_name + ' ' + r.drug.strength; };
  const requestLabel = r => 'fill ' + r.drug.generic_name + ' for ' + k.name(r.patient_id);
  const request = async id => { await openRx(id); await $('[data-action=open-request]').click(); await $('[data-field=request-store]').selectOption('st-1'); await $('[data-action=request-fill]').click(); };
  await lose('fills.request', () => request('rx-6'), requestLabel(rx6), 'a fill request');
  await tryWithdrawRenewal();
  if (await refusal() !== UNANSWERED(requestLabel(rx6), true)) texts.push('with Retry offered, the refusal says “' + await refusal() + '”');
  await dismiss();
  const rx14 = k.rxs.find(r => r.rx_id === 'rx-14');
  await lose('renewals.create', async () => { await openRx('rx-14'); await $('[data-action=open-renewal]').click(); await $('[data-action=send-renewal]').click(); }, 'ask for a renewal of ' + rx14.drug.generic_name, 'a renewal');
  await dismiss();
  await lose('renewals.withdraw', async () => { await openRx('rx-5'); await $('[data-action=withdraw-renewal]').click(); await $('[data-action=ask-yes]').click(); }, 'withdraw the renewal request', 'withdrawing a renewal');
  await dismiss();
  await lose('fills.change_quantity', async () => { await openFill('f-20'); await $('[data-action=open-quantity]').click(); await $('[data-field=new-quantity]').fill('30'); await $('[data-action=save-quantity]').click(); }, 'change the quantity to 30', 'a quantity');
  await dismiss();
  await lose('fills.change_store', async () => { await openFill('f-20'); if (await count('[data-form=quantity]')) await $('[data-form=quantity]').getByRole('button', { name: 'Close', exact: true }).click(); await $('[data-action=open-store]').click(); await $('[data-field=new-store]').selectOption('st-2'); await $('[data-action=save-store]').click(); }, 'move the fill to ' + k.storeName('st-2'), 'a store move');
  await dismiss();
  await lose('plan_requests.withdraw', async () => { await openFill('f-16'); await $('[data-action=withdraw-plan]').click(); await $('[data-action=ask-yes]').click(); }, 'withdraw the plan request', 'withdrawing a plan request');
  await dismiss();
  await lose('fills.set_collector', async () => { await openFill('f-17'); await $('[data-action=open-collector]').click(); await $('[data-field=collector]').selectOption('p-2'); await $('[data-action=save-collector]').click(); }, 'name ' + k.name('p-2') + ' as collector', 'naming a collector');
  await dismiss();
  await lose('fills.set_collector', async () => { await openFill('f-17'); if (!(await count('[data-form=collector]'))) await $('[data-action=open-collector]').click(); await $('[data-field=collector]').selectOption(''); await $('[data-action=save-collector]').click(); }, 'clear the collector', 'clearing the collector');
  await dismiss();
  await openPerson('p-2');
  await $('[data-action=open-grant]').click();
  await $('[data-field=grantee]').selectOption('p-1');
  await $('[data-scope=pickup]').check();
  await $('[data-action=preview-grant]').click();
  await $('[data-flow=grant]').waitFor();
  await t.settled();
  const accessReload = (await $('[data-reload-help]').textContent()).trim();
  if (accessReload !== RELOAD('the access records')) texts.push('the access preview says “' + accessReload + '”');
  await confirmed();
  await lose('grants.change.confirm', () => $('[data-action=confirm-flow]').click(), 'give ' + k.name('p-1') + ' pickup access', 'giving access');
  await dismiss();
  if (await count('[data-action=discard-flow]')) { await $('[data-action=discard-flow]').click(); await t.settled(); }
  await openPerson('p-3');
  await $('[data-action=revoke][data-grant-id=g-2]').click();
  await $('[data-flow=revoke]').waitFor();
  await t.settled();
  await confirmed();
  await lose('grants.change.confirm', () => $('[data-action=confirm-flow]').click(), 'revoke pickup access for a family member you do not have access to', 'revoking access');
  await dismiss();
  if (await count('[data-action=discard-flow]')) { await $('[data-action=discard-flow]').click(); await t.settled(); }
  await t.event('fill.hold_released', { fill_id: 'f-19', note: 'Dose confirmed' });
  await advance(LATE);
  await t.refresh();
  await openFill('f-19');
  await $('[data-action=open-prepay]').click();
  await $('[data-field=prepay-card]').selectOption('card-3');
  await $('[data-action=preview-prepay]').click();
  await $('[data-flow=prepay]').waitFor();
  await t.settled();
  const due = (await t.agent('fills.get', { fill_id: 'f-19' })).fill.amount_due_cents;
  const preview = { amount: (await $('[data-flow=prepay] [data-amount] strong').textContent()).trim(), reload: (await $('[data-reload-help]').textContent()).trim() };
  if (!isDeepStrictEqual(preview, { amount: money(due) + ' will be authorized, and charged at pickup', reload: RELOAD('the fill’s version') })) texts.push('the payment preview says ' + JSON.stringify(preview));
  await confirmed();
  await lose('fills.prepay.confirm', () => $('[data-action=confirm-flow]').click(), 'prepay the ' + drugOf('f-19') + ' fill', 'a prepayment');
  await $('[data-action=retry-unknown]').click();
  await t.settled();
  const auth = (await t.agent('fills.get', { fill_id: 'f-19' })).fill.authorization;
  const paid = await page.evaluate(() => { const a = document.querySelector('article[data-fill=f-19]'); return { due: a.querySelector('[data-due]')?.textContent, prepayment: a.querySelector('[data-authorization] strong')?.textContent, text: a.textContent }; });
  if (!auth || paid.due !== 'Your prepayment of ' + money(auth.amount_cents) + ' is authorized, and charged at pickup.' || paid.prepayment !== money(auth.amount_cents) + ' on card •••• ' + auth.card_last4 + ', authorized, and charged at pickup' || /prepaid|held on the card|Nothing more/i.test(paid.text)) texts.push('after the prepayment the fill says ' + JSON.stringify({ due: paid.due, prepayment: paid.prepayment }));
  await openFill('f-20');
  const claim = (await t.agent('fills.get', { fill_id: 'f-20' })).fill.claim;
  const rejected = await page.evaluate(() => {
    const a = document.querySelector('article[data-fill=f-20]'), wait = a.querySelector('[data-action=wait]');
    return { band: a.querySelector('[data-band]')?.textContent || '', plan: a.querySelector('[data-claim] strong')?.textContent || '', wait: wait?.textContent || null, beside: wait?.parentElement.matches('.with-hint') ? [...wait.parentElement.children].filter(n => n !== wait).map(n => n.textContent) : null };
  });
  const earliest = claim && claim.eligible_on ? 'Earliest date to resubmit: ' + day(claim.eligible_on) : null;
  if (!earliest || claim.reason !== 'refill_too_soon' || !rejected.band.includes('Too soon to refill. ' + earliest) || rejected.plan !== 'Rejected: too soon to refill. ' + earliest || rejected.wait !== 'Resubmit to the plan on ' + day(claim.eligible_on) || !isDeepStrictEqual(rejected.beside, ['The plan checks again.'])) texts.push('the rejected fill says ' + JSON.stringify(rejected));
  for (const id of ['home', 'fills', 'prescriptions', 'plan']) {
    await nav(id);
    const html = await page.evaluate(() => document.querySelector('#app').innerHTML);
    if (/eligible/i.test(html)) texts.push(id + ' says “eligible”');
    if (id === 'home') { const refill = await page.evaluate(() => document.querySelector('.home-refill')?.textContent || ''); if (/eligible|approv|\bdue\b/i.test(refill)) texts.push('“Choose a prescription to refill” says “' + refill.slice(0, 120) + '”'); }
  }
  const sertraline = drugOf('f-20');
  await lose('fills.wait', async () => { await openFill('f-20'); await $('[data-action=wait]').click(); await $('[data-action=ask-yes]').click(); }, 'schedule the resubmission', 'a resubmission');
  await dismiss();
  await lose('plan_requests.create', async () => { await openFill('f-20'); await $('[data-action=open-plan]').click(); await $('[data-action=send-plan-request]').click(); }, 'ask the plan for an early-refill override', 'a plan request');
  await dismiss();
  await openFill('f-20');
  await $('[data-action=preview-cash]').click();
  await $('[data-flow=cash]').waitFor();
  await t.settled();
  await lose('fills.choose_cash.confirm', () => $('[data-action=confirm-flow]').click(), 'switch the ' + sertraline + ' fill to the cash price', 'the cash price');
  await dismiss();
  if (await count('[data-action=discard-flow]')) { await $('[data-action=discard-flow]').click(); await t.settled(); }
  await $('[data-action=preview-cancel]').click();
  await $('[data-flow=cancel]').waitFor();
  await t.settled();
  await lose('fills.cancel.confirm', () => $('[data-action=confirm-flow]').click(), 'cancel the ' + sertraline + ' fill', 'a cancellation');
  await dismiss();
  if (await count('[data-action=discard-flow]')) { await $('[data-action=discard-flow]').click(); await t.settled(); }
  const rx13 = k.rxs.find(r => r.rx_id === 'rx-13');
  await t.dropAfterCommit(p => p.name === P + 'fills.request');
  await request('rx-13');
  await $('[data-action=retry-unknown]').waitFor();
  await t.settled();
  await t.release();
  if (await banner() !== BANNER(requestLabel(rx13))) texts.push('a lost reply: the banner says “' + await banner() + '”');
  await $('[data-action=retry-unknown]').click();
  await $('[data-flash]').first().waitFor({ timeout: 15000 }).catch(() => {});
  await t.settled();
  const again = (await $('[data-flash]').first().textContent().catch(() => '')).trim();
  if (again !== 'Your earlier request to ' + requestLabel(rx13) + ' had already gone through; it was not applied twice.') texts.push('Retry after a lost reply says “' + again + '”');

  await lose('fills.request', () => request('rx-6'), requestLabel(rx6), 'a request before the policy ends it');
  await page.route('**/api/tools', async route => { const response = await route.fetch(), body = await response.json(); await route.fulfill({ response, json: { ...body, tools: body.tools.filter(x => x.name !== P + 'fills.request') } }); });
  await t.refresh();
  const noRetry = await count('[data-action=retry-unknown]');
  await tryWithdrawRenewal();
  if (noRetry || await refusal() !== UNANSWERED(requestLabel(rx6), false)) texts.push('when the policy no longer allows the request, Retry is ' + (noRetry ? 'offered' : 'gone') + ' and the refusal says “' + await refusal() + '”');
  await t.release();
  await t.refresh();
  await dismiss();
  await lose('fills.request', () => request('rx-6'), requestLabel(rx6), 'a request before a reset');
  await seed();
  await t.refresh();
  const resetBanner = await count('[data-unknown=reset]');
  await tryWithdrawRenewal();
  if (!resetBanner || await count('[data-action=retry-unknown]') || await refusal() !== UNANSWERED(requestLabel(rx6), false)) texts.push('after a reset, the banner is ' + (resetBanner ? 'shown' : 'missing') + ' and the refusal says “' + await refusal() + '”');
  await dismiss();
  await grant('g-20', 'p-4', 'refill');
  await t.refresh();
  k = await truth();
  const rx4 = k.rxs.find(r => r.rx_id === 'rx-4');
  await lose('fills.request', () => request('rx-4'), requestLabel(rx4), 'a request about records that become hidden');
  await grant('g-20', 'p-4', 'refill', 'revoked');
  await t.refresh();
  const hidden = await count('[data-unknown=hidden]');
  await tryWithdrawRenewal();
  const neutral = await refusal(), messages = await page.evaluate(() => document.querySelector('.messages').innerHTML);
  if (!hidden || neutral !== UNANSWERED(HIDDEN_LABEL, false) || ELENA.test(messages)) texts.push('for records that became hidden, the refusal says “' + neutral + '”' + (ELENA.test(messages) ? ' and the messages name ' + messages.match(ELENA)[0] : ''));
  await dismiss();
  const refused = async (where, drop, open, want) => {
    await build('opening', drop);
    await open();
    const shown = await page.evaluate(() => [...document.querySelectorAll('[data-unavailable] p')].filter(n => n.checkVisibility()).map(n => n.textContent));
    if (!isDeepStrictEqual(shown, [want])) texts.push(where + ' says ' + JSON.stringify(shown) + ', not “' + want + '”');
  };
  await refused('Fills without fills.list', /\.fills\.list$/, () => nav('fills'), 'Fills are not allowed by the current policy.');
  await refused('Plan requests without fills.list', /\.fills\.list$/, async () => { if (await $('nav [data-section=plan]').isVisible()) await nav('plan'); else { await nav('account'); await $('[data-goto=plan]').click(); await t.settled(); } }, 'Fills are not allowed by the current policy, so the page can’t show plan requests.');
  await refused('Prescriptions without the rx tools', /\.rx\./, () => nav('prescriptions'), 'Prescriptions are not allowed by the current policy.');
  await refused('Household without grants.list', /\.grants\.list$/, () => nav('household'), 'Access grants are not allowed by the current policy.');
  await refused('Stores without stores.list', /\.stores\.list$/, () => nav('stores'), 'Store details are not allowed by the current policy.');
  await build('opening', /\.fills\.list$/);
  await openRx('rx-8');
  const noFills = await page.evaluate(() => { const a = document.querySelector('article[data-rx=rx-8]'); return { line: a?.querySelector('[data-rx-fills-unavailable]')?.textContent || null, empty: /No fills yet/.test(a?.textContent || '') }; });
  if (noFills.line !== 'Fills are not allowed by the current policy.' || noFills.empty) texts.push('a prescription without fills.list says ' + JSON.stringify(noFills));
  await build('opening');
  k = await truth();
  const requestable = k.rxs.filter(k.requestable).map(r => r.rx_id);
  await nav('home');
  await $('[data-action=home-refill]').click();
  await t.settled();
  const only = async who => { await $('[data-field=rx-person-filter]').selectOption(who); await t.settled(); return page.evaluate(() => ({ rows: [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].map(n => n.dataset.rxId), empty: [...document.querySelectorAll('[data-rx-empty] h3, [data-rx-empty] p')].map(n => n.textContent) })); };
  if (requestable.length < 2 || !k.people.some(p => !requestable.some(id => k.rxs.find(r => r.rx_id === id).patient_id === p.person_id))) texts.push('the requestable list has no person without a prescription to request');
  for (const p of k.people) {
    const seen = await only(p.person_id), want = requestable.filter(id => k.rxs.find(r => r.rx_id === id).patient_id === p.person_id);
    if (!same(seen.rows, want) || !isDeepStrictEqual(seen.empty, want.length ? [] : ['No prescription of this person can be requested now', 'A prescription needs fills left and no fill in progress.'])) texts.push('the requestable list for ' + p.person_id + ' shows ' + JSON.stringify(seen));
  }
  await only('');
  say('exact-texts', 'the study’s texts are exact: “Earliest date to resubmit” with “The plan checks again.” beside the action and nothing about “eligible” or an approval, a prepayment “authorized, and charged at pickup” in its preview and on the fill, both reload sentences, the “not allowed” texts of Fills, Plan requests, Prescriptions, access grants and stores, a prescription’s fills without fills.list, the requestable list for a person with nothing to request, every label text, section, drawing and note on each medication’s prescription page and card, and each of the 16 Retry labels after “the request to”, with “Retry or dismiss it first.” only where Retry is offered and no name for hidden records', texts);
  await page.setViewportSize(viewport);
}

module.exports = { records };
