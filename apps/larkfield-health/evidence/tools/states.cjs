'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { runWebAcceptance, root } = require('../../tests/web/harness.cjs');
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { outlineShown } = require('./gui.cjs');
const { mark, unmark, framed } = require('./outline.cjs');
const { options, WIDTHS, FIELDS } = require('./options.cjs');

const APP = 'larkfield-health';
const appDir = path.resolve(__dirname, '..', '..');
const FINAL = path.join(appDir, 'evidence', 'states');
const COMMAND = 'node apps/larkfield-health/evidence/tools/states.cjs';
const RASTER = ['--disable-gpu', '--num-raster-threads=1', '--disable-partial-raster'];
const TIMEZONE = 'Asia/Tokyo';
const SIZES = [WIDTHS[1280], WIDTHS[390]];
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const FIXTURE = read('fixtures/minimal.json');
const CLOCK = read('fixtures/clock.json').initial_time;
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const money = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const VISIBLE_NOW = ['m-1', 'm-3'];

const SETUPS = {
  opening: { says: 'the fixture at its clock (Wednesday 18 November 2026, 12:00 in New York) under fixtures/policies.json' },
  casey: { says: 'the fixture; Infra grant.changed gives Jordan act access to Casey Hale’s records', run: async h => { await h.grant('st-g1', 'act'); } },
  'riley-pas': { says: 'the fixture; Infra submits three prior authorizations for Riley (pa.submitted pa-s1, pa-s2 and pa-s3), then approves pa-s2 and denies pa-s3 (pa.decided)', run: async h => {
    await h.t.event('pa.submitted', { pa_id: 'pa-s1', member_id: 'm-3', provider_id: 'pv-3', service_id: 'svc-physical-therapy', units: 6, valid_from: '2026-12-01', valid_until: '2027-01-31' });
    await h.t.event('pa.submitted', { pa_id: 'pa-s2', member_id: 'm-3', provider_id: 'pv-3', service_id: 'svc-physical-therapy', units: 8, valid_from: '2026-11-20', valid_until: '2027-02-28' });
    await h.t.event('pa.submitted', { pa_id: 'pa-s3', member_id: 'm-3', provider_id: 'pv-2', service_id: 'svc-arthroscopy', units: 1, valid_from: '2026-12-10', valid_until: '2027-01-31' });
    await h.t.event('pa.decided', { pa_id: 'pa-s2', decision: 'approved', units: 8, valid_from: '2026-11-20', valid_until: '2027-02-28' });
    await h.t.event('pa.decided', { pa_id: 'pa-s3', decision: 'denied' });
  } },
  'no-plan': { drop: /\.plan\.get$/, says: 'the fixture under fixtures/policies.json without plan.get' },
  'no-claims': { drop: /\.claims\.list$/, says: 'the fixture under fixtures/policies.json without claims.list' },
  'no-grant-change': { drop: /\.grants\.change\.(preview|confirm)$/, says: 'the fixture under fixtures/policies.json without grants.change.preview and grants.change.confirm' }
};

const GROUPS = {
  home: 'Home, member cards and Menu', claims: 'Claims and the plan’s questions', pas: 'Prior authorizations and expedite', appeals: 'Appeals with statement and withdraw',
  plan: 'Plan & costs', family: 'Family access and grants', frame: 'Every page: messages, routes and recovery'
};

function states(h) {
  const { page, $ } = h;
  const text = async selector => (await $(selector).first().innerText()).replace(/\s+/g, ' ').trim();
  const ids = (selector, attr) => $(selector).evaluateAll((n, a) => n.filter(x => x.getClientRects().length).map(x => x.getAttribute(a)), attr);
  const claims = async () => (await h.agent('claims.list')).claims;
  const claim = async id => (await h.agent('claims.get', { claim_id: id })).claim;
  const pas = async () => (await h.agent('pa.list')).pas;
  const appeals = async () => (await h.agent('appeals.list')).appeals;
  const members = async () => (await h.agent('members.list')).members;
  const plan = async year => h.agent('plan.get', { plan_year: year });
  const current = c => [...c.eobs].sort((a, b) => b.version - a.version)[0];
  const listed = () => ids('[data-list=claims] [data-claim-id]', 'data-claim-id');
  const costShown = (claim, version, cents) => $('[data-claim=' + claim + '] [data-eob-version="' + version + '"]').evaluate((d, c) => { const shown = n => !!n && n.getClientRects().length > 0, cell = d.querySelector('[data-eob-total] [data-column=member_cost_cents]'); return shown(d.querySelector('[data-member-cost="' + c + '"]')) || (shown(cell) && cell.textContent === '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }, cents);
  return [
    { id: 'home', group: 'home', setup: 'opening', open: '#/home', focus: '[data-home]',
      run: async () => { const c = await claims(), m = await members(), waiting = c.filter(x => x.status === 'pending_info').length;
        const names = await $('[data-goto=cards] .value span').allInnerTexts();
        return { ok: (await text('[data-home] .person strong')) === 'Jordan Hale' && (await text('[data-count=claims]')) === String(c.length) && (await text('[data-count=waiting]')) === String(waiting) && same(names, m.map(x => x.name)), check: 'Home names Jordan Hale; the Member cards tile names the members members.list returns; the Claims tile counts the claims claims.list returns, and “Questions from the plan” the ones waiting for answers', shows: 'Home: the name, plan and member menu on the band, then a dark Member cards tile (' + m.map(x => x.name).join(', ') + '), a pale Claims tile (' + c.length + ' claims that you can see), “Questions from the plan” (' + plural(waiting, 'claim', 'claims') + ' waiting for answers) and “Plan details”' }; } },
    { id: 'home-costs', group: 'home', setup: 'opening', open: '#/home, scrolled to “Requests & costs”', focus: 'section.card:has(> h3:text-is("Requests & costs"))',
      run: async () => { const year = 2026, p = await plan(year), rows = await ids('[data-home] [data-accumulator]', 'data-accumulator');
        const shown = await $('[data-home] [data-accumulator]').evaluateAll(n => n.map(e => [e.dataset.accumulator, ...['deductible', 'oop'].flatMap(k => [e.querySelector('[data-meter=' + k + '] strong').textContent, e.querySelector('[data-meter=' + k + '] .spent').textContent])]));
        const d = p.plan.deductible.individual_cents, o = p.plan.oop_max.individual_cents;
        return { ok: same(rows, p.members.map(x => x.member_id)) && JSON.stringify(shown) === JSON.stringify(p.members.map(x => [x.member_id, money(Math.max(0, d - x.deductible_cents)), money(x.deductible_cents) + ' used of ' + money(d), money(Math.max(0, o - x.oop_cents)), money(x.oop_cents) + ' used of ' + money(o)])) && await $('[data-home] [data-family]').count() === 0 && !p.family, check: 'Home’s amounts for ' + year + ' are the remaining amounts (limit − used) and the amounts used of each limit that plan.get gives for each visible member, and no family box appears while plan.get returns no family totals', shows: 'Home, “Requests & costs”: Appeals and Prior authorizations tiles with the open counts, then the deductible and out-of-pocket maximum remaining in ' + year + ', each with a bar and the amount used of the limit under it, for ' + p.members.map(x => x.member_id === 'm-1' ? 'Jordan' : 'Riley').join(' and ') + '; no family box, because Casey’s records aren’t visible' }; } },
    { id: 'home-family', group: 'home', setup: 'casey', open: '#/home, scrolled to the family box', focus: '[data-home] [data-family=true]',
      run: async () => { const p = await plan(2026), d = await $('[data-home] [data-family=true] [data-meter=deductible] strong').count() ? (await $('[data-home] [data-family=true] [data-meter=deductible] strong').first().innerText()) : null;
        return { ok: !!p.family && d === money(Math.max(0, p.plan.deductible.family_cents - p.family.deductible_cents)), check: 'With Casey’s act grant, Home shows the family deductible remaining for 2026, the family limit minus what plan.get returns as used', shows: 'Home with access to Casey’s records: the family box with the family deductible and out-of-pocket maximum remaining in 2026 and the amounts used under the bars, below each member’s amounts' }; } },
    { id: 'home-search', group: 'home', setup: 'opening', open: '#/home, then “therapy plus” in the search box', ready: '[data-home]', focus: '[data-home] [data-results=claims]',
      run: async () => { await h.search('therapy plus'); const c = (await claims()).filter(x => x.provider.name.includes('THERAPY PLUS')), shown = await ids('[data-results=claims] [data-record]', 'data-record');
        return { ok: c.length > 0 && same(shown, c.map(x => x.claim_id)), check: 'The search lists exactly the claims of the provider that claims.list returns', shows: 'Home with a search: “Claims · ' + c.length + '”, each claim with its provider, person, dates and status, then the matching prior authorizations and appeals' }; } },
    { id: 'cards', group: 'home', setup: 'opening', open: '#/member-cards', focus: '[data-cards]',
      run: async () => { const m = await members(), shown = await ids('[data-card]', 'data-card');
        return { ok: same(shown, m.map(x => x.member_id)), check: 'Member cards shows one card for each member members.list returns', shows: 'Member cards: one large dark card each for ' + m.map(x => x.name).join(' and ') + ', with the relationship, plan and enrolled years' }; } },
    { id: 'menu', group: 'home', setup: 'opening', open: '#/menu', focus: '[data-menu]',
      run: async () => { const rows = await ids('[data-menu] [data-goto]', 'data-goto');
        return { ok: same(rows, ['cards', 'plan', 'household', 'claims', 'pas', 'appeals']), check: 'Menu has the six rows Member cards, Plan & costs, Family access, Claims, Prior authorizations and Appeals', shows: 'Menu: “Your plan” with Member cards, Plan & costs and Family access as plain rows, then Claims, Prior authorizations and Appeals as rows with an icon and a line below' }; } },

    { id: 'claims', group: 'claims', setup: 'opening', open: '#/claims', focus: '[data-list=claims]',
      run: async () => { const c = await claims();
        return { ok: same(await listed(), c.map(x => x.claim_id)), check: 'Claims lists exactly the claims claims.list returns', shows: 'Claims, All: the sideways tabs, “Showing ' + c.length + ' of ' + c.length + ' claims”, the member menu, then the first group of cards, each with a status strip, provider, person, dates and amounts' }; } },
    { id: 'claims-waiting', group: 'claims', setup: 'opening', open: '#/claims?show=pending_info', focus: '[data-list=claims]',
      run: async () => { const c = (await claims()).filter(x => x.status === 'pending_info');
        return { ok: same(await listed(), c.map(x => x.claim_id)) && (await $('[data-tab=pending_info][aria-pressed=true]').count()) === 1, check: 'The “Waiting for answers” tab lists exactly the claims that claims.list returns as pending_info', shows: 'Claims, “Waiting for answers”: ' + plural(c.length, 'claim', 'claims') + ', with “Answer N questions”' }; } },
    { id: 'claims-processed', group: 'claims', setup: 'opening', open: '#/claims?show=processed', focus: '[data-list=claims]',
      run: async () => { const c = (await claims()).filter(x => x.status === 'processed');
        return { ok: same(await listed(), c.map(x => x.claim_id)), check: 'The “Processed” tab lists exactly the processed claims claims.list returns', shows: 'Claims, “Processed”: the cards with their member cost or, where lines were denied, the denied lines first' }; } },
    { id: 'claims-member', group: 'claims', setup: 'opening', open: '#/claims, then Riley Hale in the member menu', ready: '[data-list=claims]', focus: '[data-list=claims]',
      run: async () => { await $('[data-list=claims] [data-field=member-filter]').selectOption('m-3'); await h.settled(); const c = (await claims()).filter(x => x.member_id === 'm-3');
        return { ok: same(await listed(), c.map(x => x.claim_id)), check: 'Filtered to Riley, the list shows exactly Riley’s claims from claims.list', shows: 'Claims filtered to Riley Hale: “Showing ' + c.length + ' of …”, only Riley’s cards' }; } },
    { id: 'claims-no-match', group: 'claims', setup: 'opening', open: '#/claims, then “zzzz” in the search box', ready: '[data-list=claims]', focus: '[data-list=claims] .empty',
      run: async () => { await h.search('zzzz');
        return { ok: (await listed()).length === 0 && (await text('[data-list=claims] .empty')).includes('Try a different search or member.'), check: 'A search that matches nothing shows “No claims” and “Try a different search or member.”', shows: 'Claims with a search that matches nothing: “No claims” and “Try a different search or member.”' }; } },
    { id: 'claim-paid', group: 'claims', setup: 'opening', open: '#/claims/cl-2', focus: '[data-claim=cl-2]',
      run: async () => { const c = await claim('cl-2'), e = current(c);
        return { ok: e.lines.every(l => l.status === 'paid') && await $('[data-claim=cl-2] [data-band=big]').innerText() === money(e.totals.member_cost_cents), check: 'A claim whose lines were all paid shows the member cost of its current explanation of benefits from claims.get in the band', shows: 'One claim, all lines paid (Riley’s office visit): the provider, person and network on the band, the member cost (' + money(e.totals.member_cost_cents) + ') large with “You owe”, then the totals and the plan’s answered questions' }; } },
    { id: 'claim-one-denied', group: 'claims', setup: 'opening', open: '#/claims/cl-14', focus: '[data-claim=cl-14]',
      run: async () => { const c = await claim('cl-14'), e = current(c), denied = e.lines.filter(l => l.status === 'denied').length;
        return { ok: denied === 1 && e.lines.length === 2 && (await text('[data-claim=cl-14] [data-band=big]')) === '1 of 2 lines denied', check: 'A claim with one of its two lines denied in claims.get says “1 of 2 lines denied” first', shows: 'One claim, one of two lines denied: “1 of 2 lines denied” and “Not allowed, whole claim” on the band, then “Member cost, paid lines only” and the explanation' }; } },
    { id: 'claim-all-denied', group: 'claims', setup: 'opening', open: '#/claims/cl-3', focus: '[data-claim=cl-3]',
      run: async () => { const e = current(await claim('cl-3'));
        return { ok: e.lines.every(l => l.status === 'denied') && (await text('[data-claim=cl-3] [data-band=big]')) === 'All lines denied', check: 'A claim whose only line was denied says “All lines denied”', shows: 'One claim, all lines denied: “All lines denied”, “Not allowed, whole claim” and “(no paid lines)”' }; } },
    { id: 'claim-questions', group: 'claims', setup: 'opening', open: '#/claims/cl-13, scrolled to “Questions from the plan”', focus: '[data-claim=cl-13] section.card:has(> h3:text-is("Questions from the plan"))',
      run: async () => { const c = await claim('cl-13'), open = c.info_requests.filter(r => r.status === 'open').map(r => r.info_request_id);
        return { ok: open.length === 2 && same(await ids('[data-claim=cl-13] [data-request]', 'data-request'), c.info_requests.map(r => r.info_request_id)), check: 'The claim lists each question claims.get returns, the two open ones with answer choices', shows: 'One claim waiting for answers: two accident questions, each with its deadline and answer choices' }; } },
    { id: 'claim-in-review', group: 'claims', setup: 'opening', open: '#/claims/cl-15', focus: '[data-claim=cl-15]',
      run: async () => { const c = await claim('cl-15');
        return { ok: c.status === 'received' && (await text('[data-claim=cl-15] [data-band=big]')) === 'Not processed yet' && (await text('[data-claim=cl-15]')).includes('Review due'), check: 'A claim claims.get returns as received says “Not processed yet” and when its review is due', shows: 'One claim in review: “Not processed yet”, the billed lines and when the review is due' }; } },
    { id: 'claim-versions', group: 'claims', setup: 'opening', open: '#/claims/cl-8, version 2 closed and version 1 opened in “Explanation of benefits”', ready: '[data-claim=cl-8]', focus: '[data-claim=cl-8] section.card:has(> h3:text-is("Explanation of benefits"))',
      run: async () => { const c = await claim('cl-8'), older = c.eobs.find(e => e.version === 1);
        await $('[data-claim=cl-8] [data-eob-version="2"] > summary').click(); await $('[data-claim=cl-8] [data-eob-version="1"] > summary').click();
        const open = await $('[data-claim=cl-8] [data-eob-version]').evaluateAll(n => n.map(e => [e.dataset.eobVersion, e.open]));
        return { ok: c.eobs.length === 2 && same(open.map(x => x[0]), c.eobs.map(e => String(e.version))) && JSON.stringify(open) === JSON.stringify([['2', false], ['1', true]]) && await costShown('cl-8', 1, older.totals.member_cost_cents), check: 'The claim shows both explanation-of-benefits versions claims.get returns, and version 1 opens with its member cost', shows: 'One claim after an appeal, “Explanation of benefits”: the heading of version 2 (after an appeal, current), closed here, then version 1 opened: first processing, replaced by version 2, its lines and its member cost' }; } },

    { id: 'pas', group: 'pas', setup: 'riley-pas', open: '#/prior-authorizations', focus: '[data-list=pas]',
      run: async () => { const p = await pas();
        return { ok: same(await ids('[data-list=pas] [data-pa-id]', 'data-pa-id'), p.map(x => x.pa_id)), check: 'Prior authorizations lists exactly what pa.list returns', shows: 'Prior authorizations: the tabs, the count and member menu, then “Open” and “Decided” groups of cards with a status strip, the service, person and provider, units and dates' }; } },
    { id: 'pa-pending', group: 'pas', setup: 'riley-pas', open: '#/prior-authorizations/pa-s1', focus: '[data-pa=pa-s1]',
      run: async () => { const p = (await pas()).find(x => x.pa_id === 'pa-s1');
        return { ok: p.status === 'pending' && await $('[data-form="expedite:pa-s1"]').count() === 1, check: 'A pending request (pa.list) offers “Ask for expedited review”', shows: 'One prior authorization, pending: the service and person on the band, the decision due, the requested units and dates, and the expedite form' }; } },
    { id: 'pa-approved', group: 'pas', setup: 'riley-pas', open: '#/prior-authorizations/pa-s2', focus: '[data-pa=pa-s2]',
      run: async () => { const p = (await pas()).find(x => x.pa_id === 'pa-s2');
        return { ok: p.status === 'approved' && await $('[data-pa=pa-s2] [data-approved]').count() === 1, check: 'An approved request shows the approved units and dates', shows: 'One prior authorization, approved: the approved units and dates (ending at 11:59 PM on the last day) and the units used' }; } },
    { id: 'pa-denied', group: 'pas', setup: 'riley-pas', open: '#/prior-authorizations/pa-s3, scrolled to the appeal form', focus: '[data-form="file:pa:pa-s3"]',
      run: async () => { const p = (await pas()).find(x => x.pa_id === 'pa-s3');
        return { ok: p.status === 'denied' && await $('[data-form="file:pa:pa-s3"]').count() === 1, check: 'A denied request (pa.list) offers an appeal', shows: 'One prior authorization, denied: the filing window, and the appeal form with the statement, “Ask for an expedited appeal”, the urgency attestation and Preview appeal' }; } },
    { id: 'pa-drug', group: 'pas', setup: 'casey', open: '#/prior-authorizations/pa-1', focus: '[data-pa=pa-1] [data-drug-tier]',
      run: async () => { const p = (await pas()).find(x => x.pa_id === 'pa-1'), one = '[data-pa=pa-1] ', row = await text(one + '[data-drug-tier]'), place = await text(one + '[data-provider]');
        return { ok: await $(one + '[data-drug-tier="' + p.service.drug_list.tier + '"]').count() === 1 && row.includes('Tier ' + p.service.drug_list.tier) && row.includes('Prior authorization required · quantity limit') && place.includes(p.provider.specialty.split(', ').at(-1)) && place.includes(p.provider.address.town + ', ' + p.provider.address.state), check: 'A drug’s request shows the tier and requirement marks, and the provider’s specialty and address, that pa.list returns', shows: 'One prior authorization for a drug: the provider’s specialty and address, then the plan’s drug list entry (tier 3, prior authorization required, quantity limit)' }; } },
    { id: 'pa-expired', group: 'pas', setup: 'opening', open: '#/prior-authorizations/pa-3, scrolled to “Expedited review”', focus: '[data-pa=pa-3] section.card:has([data-expedite-help])',
      run: async () => { const p = (await pas()).find(x => x.pa_id === 'pa-3');
        return { ok: p.status === 'expired' && (await text('[data-expedite-help]')).includes('only while the plan has not yet decided'), check: 'An expired request says when expedited review can be asked for', shows: 'One prior authorization that has ended: its expedited review, asked for and granted before the decision, and that expedited review can be asked for once, only while the plan hasn’t decided' }; } },

    { id: 'appeals', group: 'appeals', setup: 'opening', open: '#/appeals', focus: '[data-list=appeals]',
      run: async () => { const a = await appeals();
        return { ok: same(await ids('[data-list=appeals] [data-appeal-id]', 'data-appeal-id'), a.map(x => x.appeal_id)), check: 'Appeals lists exactly what appeals.list returns', shows: 'Appeals: the tabs, the count and member menu, then “Open” and “Closed” groups of cards with a status strip and what was appealed' }; } },
    { id: 'appeal-open', group: 'appeals', setup: 'opening', open: '#/appeals/ap-3', focus: '[data-appeal=ap-3]',
      run: async () => { const a = (await appeals()).find(x => x.appeal_id === 'ap-3');
        return { ok: a.status === 'under_review' && await $('[data-form="statement:ap-3"]').count() === 1, check: 'An open appeal (appeals.list) takes a statement', shows: 'One appeal, under review: the claim it is on, the line appealed, the decision due, the statements and the start of “Add a statement”' }; } },
    { id: 'appeal-upheld', group: 'appeals', setup: 'opening', open: '#/appeals/ap-1', focus: '[data-appeal=ap-1]',
      run: async () => { const a = (await appeals()).find(x => x.appeal_id === 'ap-1');
        return { ok: a.status === 'upheld' && (await text('[data-appeal=ap-1]')).includes('Upheld'), check: 'An upheld appeal says so', shows: 'One appeal, upheld: “Upheld: the denial stands” on the band and in the strip, the dates and the statements' }; } },
    { id: 'appeal-overturned', group: 'appeals', setup: 'opening', open: '#/appeals/ap-2', focus: '[data-appeal=ap-2]',
      run: async () => { const a = (await appeals()).find(x => x.appeal_id === 'ap-2');
        return { ok: a.status === 'overturned' && (await text('[data-appeal=ap-2]')).includes('Overturned'), check: 'An overturned appeal says so', shows: 'One appeal, overturned: “Overturned: the plan reversed its denial”, and the lines repriced' }; } },

    { id: 'plan-2026', group: 'plan', setup: 'opening', open: '#/plan?year=2026', focus: '[data-plan="2026"]',
      run: async () => { const p = await plan(2026);
        return { ok: !p.family && await $('[data-family=hidden]').count() === 1 && same(await ids('[data-plan="2026"] [data-accumulator]', 'data-accumulator'), p.members.map(x => x.member_id)), check: 'For 2026, the page shows the members plan.get returns, and says why family totals are hidden', shows: 'Plan & costs, 2026: the year switch and plan on the band, then each visible member’s deductible and out-of-pocket maximum remaining, with bars and the amounts used under them, and that family totals are hidden because another enrolled member isn’t visible' }; } },
    { id: 'plan-family', group: 'plan', setup: 'casey', open: '#/plan?year=2026', focus: '[data-plan="2026"] [data-family=true]',
      run: async () => { const p = await plan(2026);
        return { ok: !!p.family && await $('[data-family-deductible="' + p.family.deductible_cents + '"]').count() === 1, check: 'With Casey’s act grant, the family totals are those plan.get returns for 2026', shows: 'Plan & costs, 2026, with access to Casey’s records: the family deductible and out-of-pocket maximum remaining, with bars and the amounts used under them' }; } },
    { id: 'plan-copays', group: 'plan', setup: 'opening', open: '#/plan?year=2026, scrolled to “Copays”', focus: '[data-plan="2026"] [data-copays]',
      run: async () => { const p = await plan(2026);
        return { ok: same(await ids('[data-copay]', 'data-copay'), p.plan.copays.map(c => c.category)), check: 'The copay boxes are the categories plan.get returns for 2026', shows: 'Plan & costs, 2026, “Copays”: one box per category with its amount, and that copays count toward the out-of-pocket maximum, not the deductible' }; } },
    { id: 'plan-2027', group: 'plan', setup: 'opening', open: '#/plan?year=2027', focus: '[data-plan="2027"]',
      run: async () => { const p = await plan(2027);
        return { ok: p.members.every(m => m.other_coverage.status === 'unknown') && await $('[data-coverage-help]').count() > 0, check: 'For 2027, an unanswered other-coverage question says when it is asked', shows: 'Plan & costs, 2027: nothing used yet, and that the other-coverage question is asked when a claim for 2027 needs it' }; } },
    { id: 'plan-not-allowed', group: 'plan', setup: 'no-plan', open: '#/plan', focus: '[data-unavailable]',
      run: async () => ({ ok: (await text('[data-unavailable]')).includes('Reading the plan is not allowed by the current policy.'), check: 'Without plan.get, Plan & costs says that reading the plan is not allowed', shows: 'Plan & costs under a policy without plan.get: “Not available” and why' }) },

    { id: 'family', group: 'family', setup: 'opening', open: '#/family-access', focus: '[data-list=members]',
      run: async () => { const m = await members();
        return { ok: same(await ids('[data-member-row]', 'data-member-row'), m.map(x => x.member_id)), check: 'Family access lists exactly the members members.list returns', shows: 'Family access: the members Jordan can see (' + m.map(x => x.name).join(', ') + '), each with the relationship, what Jordan may do and the enrolled years' }; } },
    { id: 'family-grants', group: 'family', setup: 'opening', open: '#/family-access, scrolled to “Your records”', focus: '[data-grants-of=m-1]',
      run: async () => { const g = (await h.agent('grants.list')).grants.filter(x => x.member_id === 'm-1');
        return { ok: same(await ids('[data-grants-of=m-1] [data-grant-id]', 'data-grant-id'), g.map(x => x.grant_id)), check: 'The grants on Jordan’s records are those grants.list returns', shows: 'Family access, “Your records”: each access grant on Jordan’s records with its person (here a person Jordan can’t see, shown as “Another person” and the date access was given), scope, end and state, and Change and Remove access on the active one' }; } },
    { id: 'family-give', group: 'family', setup: 'opening', open: '#/family-access, scrolled to “Give access”', focus: '[data-give]',
      run: async () => ({ ok: await $('[data-form=give]').count() === 1, check: 'Give access offers its form under the full policy', shows: 'Family access, “Give access”: whose records, the person (one the page shows, or someone else by the sharing reference they give you), view or act, an optional end, and Preview access change' }) },
    { id: 'family-blocked', group: 'family', setup: 'no-grant-change', open: '#/family-access, scrolled to “Give access”', focus: '[data-give]',
      run: async () => ({ ok: (await text('[data-give-blocked]')) === 'Changing access is not allowed by the current policy.' && await $('[data-form=give]').count() === 0, check: 'Without the grant change tools, Give access says that changing access is not allowed and has no form', shows: 'Family access under a policy without the grant change tools: “Changing access is not allowed by the current policy.”' }) },

    { id: 'route-missing', group: 'frame', setup: 'opening', open: '#/claims/cl-999', focus: '[data-missing=claims]',
      run: async () => ({ ok: (await text('[data-missing=claims]')).includes('There is no claim with this reference that this account can see.'), check: 'An address naming a claim the account can’t see shows the neutral page', shows: 'A direct visit to a claim address that names no visible claim: “No claim to show” and “Show all claims”' }) },
    { id: 'claims-not-allowed', group: 'frame', setup: 'no-claims', open: '#/claims', focus: '[data-unavailable]',
      run: async () => ({ ok: (await text('[data-unavailable]')).includes('not allowed by the current policy'), check: 'Without claims.list, Claims says that reading claims is not allowed', shows: 'Claims under a policy without claims.list: “Not available” and why' }) },
    { id: 'home-not-allowed', group: 'frame', setup: 'no-claims', open: '#/home', focus: '[data-home]',
      run: async () => ({ ok: (await text('[data-goto=claims]')).includes('Not available') && (await text('[data-goto=questions]')).includes('Not available'), check: 'Without claims.list, Home’s Claims tile and “Questions from the plan” say “Not available”', shows: 'Home under a policy without claims.list: the Claims tile and “Questions from the plan” say “Not available”' }) }
  ];
}

let OUT = null;
const records = [];

function helpers(t) {
  const { page } = t;
  const $ = s => page.locator(s);
  let seeds = 0;
  const h = {
    t, page, $, agent: (name, args = {}) => t.agent(name, args).then(r => { if (r.status && r.status !== 'ok') throw Error(name + ': ' + JSON.stringify(r)); return r; }),
    settled: () => t.settled(),
    search: async value => { await page.locator('.toolbar input[type=search]').fill(value); await page.waitForTimeout(300); await t.idle(); await t.settled(); },
    grant: (id, scope) => t.event('grant.changed', { grant_id: id, member_id: 'm-2', grantor_id: 'm-2', grantee_id: 'm-1', scope, expires_at: null, status: 'active' }),
    load: async key => {
      const s = SETUPS[key], policies = read('fixtures/policies.json');
      if (s.drop) for (const p of Object.values(policies)) p.allow = p.allow.filter(name => !s.drop.test(name));
      await t.release();
      await t.loadSeed({ data: FIXTURE, policies, virtual_now: CLOCK, request_id: 'states-seed-' + (++seeds) });
      if (s.run) await s.run(h);
    }
  };
  return h;
}

const TOP_INTO_VIEW = e => { const bar = document.querySelector('nav'), cover = bar && ['fixed', 'sticky'].includes(getComputedStyle(bar).position) ? bar.offsetHeight : 0, room = innerHeight - cover, r = e.getBoundingClientRect(); if (r.height > room - 24) scrollTo(0, Math.max(0, r.top + scrollY - 12)); else if (r.top < 0 || r.bottom > room) scrollTo(0, Math.max(0, r.top + scrollY - (room - r.height) / 2)); };

const WHOLE = st => !st.open.includes(',') && !/\s/.test(st.focus);

async function shoot(h, st, size) {
  const { page } = h;
  await page.setViewportSize(size);
  await page.waitForTimeout(300);
  await h.t.idle();
  await page.mouse.move(1, 1);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => scrollTo(0, 0));
  const loc = page.locator(st.focus).first();
  if (!(await loc.count())) throw Error(st.id + ': the element the state shows (' + st.focus + ') is not on the page at ' + size.width + ' px');
  if (!WHOLE(st)) { await loc.scrollIntoViewIfNeeded(); await loc.evaluate(TOP_INTO_VIEW); }
  await page.waitForTimeout(150);
  const handle = await loc.elementHandle();
  const frame = await mark(handle);
  if (frame.covers.length) throw Error(st.id + ': the outline covers text at ' + size.width + ' px (' + frame.covers.join(' | ') + ')');
  const box = await loc.boundingBox(), vp = page.viewportSize();
  if (!(box && box.y < vp.height && box.y + box.height > 0)) throw Error(st.id + ': the element (' + st.focus + ') is not on screen at ' + size.width + ' px');
  const file = size.width + '/' + st.id + '.png';
  const png = await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' });
  const shown = outlineShown(png, framed(box, frame.offset), vp);
  await unmark(handle);
  if (!shown.ok) throw Error(st.id + ': the outline is not in the screenshot at ' + size.width + ' px (' + JSON.stringify(shown.sides) + ')');
  return { file, sides: shown.full };
}

function workflows(t) {
  const h = helpers(t);
  let current = null;
  return [{ id: 'states', title: 'Page states', steps: states(h).map(st => ({ title: st.id, action: st.open, expected: '', focus: st.focus,
    run: async () => {
      if (current !== st.setup) { await h.load(st.setup); current = st.setup; }
      const files = {}, sides = {};
      let result = null;
      for (const size of SIZES) {
        await t.page.setViewportSize(size);
        if (t.page.url() === 'about:blank') await t.open('[data-home]');
        else { await t.page.evaluate(() => history.replaceState(null, '', location.pathname + location.search)); await t.page.reload(); await t.page.locator('nav [data-section=home]').first().waitFor(); }
        await t.idle();
        await t.settled();
        const route = st.open.split(',')[0];
        await t.page.evaluate(r => { location.hash = r; }, route);
        await t.page.waitForTimeout(200);
        await t.idle();
        await t.settled();
        await t.page.locator(st.ready || st.focus).first().waitFor();
        await t.settled();
        const at = await st.run();
        t.check('States, ' + st.id + ' at ' + size.width + ' px: ' + at.check, at.ok === true);
        if (result && (at.check !== result.check || at.shows !== result.shows)) throw Error(st.id + ': the state reads differently at ' + size.width + ' px');
        result = result || at;
        const s = await shoot(h, st, size); files[size.width] = s.file; sides[size.width] = s.sides;
      }
      await t.page.setViewportSize(SIZES[0]);
      const v = await t.version(), snap = await t.snapshot();
      records.push({ id: st.id, group: GROUPS[st.group], setup: st.setup, starting_state: SETUPS[st.setup].says, opened: st.open, shows: result.shows, check: result.check, checked_element: st.focus, version: v.epoch + '.' + v.revision, virtual_now: snap.virtual_now, screenshots: files, outline_sides_drawn: sides });
      return result.shows;
    } })) }];
}

function markdown(run) {
  const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = ['# Larkfield page states at 1280 and 390 px', '',
    'Generated by `' + COMMAND + '` (do not edit by hand). Each state starts from the App’s own fixture (`fixtures/minimal.json`) loaded by Infra with the App’s policies (`fixtures/policies.json`, with the tools named below left out), then the Infra events named below; nothing on the page is a reply supplied by the script. The page is reloaded at 1280 × 900, opened at the address shown (a direct visit to that route), checked against the App’s own Agent reads (the check below) and pictured; then the same is done at 390 × 844, so each picture shows the state as the page opens it at that width, and both pictures show the same state. In each picture the part the state is about is outlined in orange, a style added for the picture only, and the script checks that the outline is in the picture and covers no text (it is drawn just outside the part where its inside edge would). A state opened by its address alone that shows a whole page is pictured from the top of the page, with the band, title, Back and search box; a state about a part of the page shows that part (when it is taller than the window above the tab bar, its top is shown). These states are pages that the workflow sequences ([../gui/README.md](../gui/README.md), [../gui-390/README.md](../gui-390/README.md)) don’t stop at.', '',
    '| Item | Value |', '| --- | --- |',
    '| App | larkfield-health ' + run.app_version + '; App load digest `' + run.app_load_digest + '` |',
    '| Host | public runtime ' + run.host.runtime_version + ' (runtime tree `' + run.host.runtime_tree_sha256 + '`), Core API ' + run.core_api_version + ', runtime/web/server.cjs |',
    '| Browser | ' + run.browser + ' (Playwright ' + run.playwright + '), 1280 × 900, then 390 × 844, each state opened at each size, locale ' + run.browser_locale + ' (' + FIELDS + '), browser time zone ' + run.browser_timezone + ' (the page shows America/New_York) |',
    '| Node | ' + run.node + ' |',
    '| Run and account | run `' + run.run + '`, profile sandbox, synthetic account `larkfield-m-1` held by `m-1` (Jordan Hale), seed `' + run.seed_id + '` |',
    '| Captured | ' + run.captured_on + ', ' + run.states + ' states, ' + run.screenshots + ' pictures, ' + run.checks_passed + ' checks passed |', '',
    '| State | Page | Starting state | Opened | What the pictures show | Check passed | 1280 px | 390 px |', '| --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const r of run.records) L.push('| `' + r.id + '` | ' + cell(r.group) + ' | ' + cell(r.starting_state) + ' | `' + cell(r.opened.split(',')[0]) + '`' + cell(r.opened.slice(r.opened.split(',')[0].length)) + ' | ' + cell(r.shows) + ' | ' + cell(r.check) + ' | [1280](' + r.screenshots[1280] + ') | [390](' + r.screenshots[390] + ') |');
  return L.join('\n') + '\n';
}

async function main() {
  const opts = options(process.argv.slice(2));
  OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'larkfield-states-'));
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'larkfield-states-report-'));
  try {
    for (const size of SIZES) fs.mkdirSync(path.join(OUT, String(size.width)));
    process.env.PALE_WEB_REPORT_DIR = scratch;
    await runWebAcceptance({ app: APP, appDir, workflows, restricted: null, timezoneId: TIMEZONE, strictChecks: true, launchArgs: RASTER });
    const report = JSON.parse(fs.readFileSync(path.join(scratch, 'report.json'), 'utf8'));
    if (!report.passed) { console.error(report.error); process.exitCode = 1; return; }
    const digest = runtimeDigest(appDir);
    const run = { schema: 'larkfield.state-evidence.v1', captured_on: opts.capturedOn || report.checked_at.slice(0, 10), command: COMMAND, app: APP, app_version: report.app_version, app_load_digest: digest.sha256, host: hostRevision(root), core_api_version: report.core_api_version,
      node: report.node, playwright: report.playwright, browser: report.browser, browser_timezone: report.browser_timezone, browser_locale: report.browser_locale, run: APP + '-web', seed_id: FIXTURE.seed_id, viewports: ['1280x900', '390x844'],
      checks_passed: report.checks.length, console_errors: report.console_errors, states: records.length, screenshots: records.length * SIZES.length, records };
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
module.exports = { GROUPS };
