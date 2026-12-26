'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const read = file => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8'));
const L = name => 'larkfield-health.' + name;
const START = '2027-01-04T10:00:00-05:00';
const NOW = '2027-01-08T00:00:00-05:00';
const CASEY = 'm-2';
const SECTIONS = ['home', 'plan', 'claims', 'appeals', 'menu', 'pas', 'household', 'cards'];
const LISTS = { claim: 'claims', pa: 'pas', appeal: 'appeals' };
const MENU = ['pas', 'household', 'cards', 'claims', 'appeals'];
const VIA_HOME = ['claims', 'appeals'];
const reach = async (p, section) => {
  if (!VIA_HOME.includes(section)) return p.locator('nav [data-section=' + section + ']').click();
  if (await p.locator('body[data-section=home] [data-home] [data-goto=' + section + ']').count()) return p.locator('[data-home] [data-goto=' + section + ']').click();
  await p.locator('nav [data-section=menu]').click();
  await p.locator('[data-menu] [data-goto=' + section + ']').click();
};
const GONE = ' about records this account can no longer see or change.';
const CHANGED = ' Access or data changed meanwhile, so the page shows no details.';
const AGAIN = ' Start it again if you still want it.';
const CONFIRMED = { gone: 'Larkfield confirmed an earlier request' + GONE, changed: 'Larkfield confirmed an earlier request.' + CHANGED };
const REFUSED = { gone: ['not_applied', 'Larkfield did not apply the earlier request' + GONE + AGAIN], changed: ['not_applied', 'Larkfield did not apply an earlier request.' + CHANGED] };
const UNSURE = { gone: 'Larkfield did not confirm an earlier request about records this account can no longer see or change, so it may or may not have taken effect.', changed: 'Larkfield cannot confirm an earlier request.' + CHANGED };
const NOT_CONFIRMED = 'Larkfield did not confirm this request; see “Waiting for Larkfield”.';
const FAILED_CHECK = ['not_applied', 'Larkfield didn’t apply this change. Press Refresh.'];
const SAVED = 'Your last change was saved, but the page could not load Larkfield’s latest state. Press Refresh before changing anything else.';
const LATE_PREVIEW = ['refresh_needed', 'The page could not check what this account can do now, so it did not keep this preview. Press Refresh, then preview again.'];
const NOT_LOADED = 'The page couldn’t load Larkfield’s latest state. It shows what it last loaded, and access may have changed. Press Refresh.';
const POLICY = 'Larkfield’s current policy does not allow this operation, so nothing was sent. Press Refresh to see what you can do now.';
const NEXT = ' Its own page has the details. Open it, or dismiss this message, before you preview or change anything else.';
const AWAY = { saved: 'Larkfield saved your last change.' + NEXT, refused: 'Larkfield didn’t apply your last change.' + NEXT };
const UNCHECKED = 'Larkfield could not check this operation, so nothing was sent. Try it again.';
const WAITING = ['refresh_needed', 'The page has not been able to check your last change. Press Refresh before changing anything else.'];
const PAUSED = 'The page could not check what this account can do now, so nothing was sent. Press Refresh before changing anything else.';
const SHARING_HELP = 'Adult members can look up their own on their Family access page, under “Your sharing reference”, and a child’s guardians can look up the child’s there too. No page shows a sharing reference to anyone else, such as someone who isn’t a member of this plan, but you can enter any sharing reference you know.';
const RETRY = 'Retry sends exactly the same request again, and it takes effect at most once. The result stays unconfirmed if Larkfield still can’t verify it.';

async function pageChecks(t) {
  const { page } = t;
  const $ = selector => page.locator(selector);
  const real = t.host.client.request.bind(t.host.client);
  let stage = null, seeds = 0, events = 0, hidden = [], failing = 0;
  t.host.client.request = async (method, params) => {
    if (method !== 'tools/list') return real(method, params);
    if (failing > 0) { failing--; return { jsonrpc: '2.0', id: 0, error: { code: -32603, message: 'The test made tools/list fail' } }; }
    const r = await real(method, params);
    if (r.result && hidden.length) r.result.tools = r.result.tools.filter(x => !hidden.includes(x.name));
    return r;
  };

  const build = async () => {
    const line = service => [{ line_id: 'ln-1', service_id: service, service_date: '2027-01-03', units: 1, billed_cents: 18000, emergency: false, possible_accident: true }];
    await t.loadSeed({ data: read('fixtures/minimal.json'), policies: read('fixtures/policies.json'), virtual_now: read('fixtures/clock.json').initial_time, request_id: 'pages-build' });
    await t.event('grant.changed', { grant_id: 'gr-s1', member_id: CASEY, grantor_id: CASEY, grantee_id: 'm-1', scope: 'act', expires_at: null, status: 'active' });
    await t.event('pa.decided', { pa_id: 'pa-5', decision: 'denied' });
    await t.event('claim.received', { claim_id: 'cl-s1', member_id: CASEY, provider_id: 'pv-2', lines: line('svc-specialist-visit') }, START);
    await t.event('claim.received', { claim_id: 'cl-o1', member_id: 'm-1', provider_id: 'pv-1', lines: line('svc-office-visit') }, START);
    for (const [id, owner, service] of [['pa-s1', CASEY, 'svc-semaglutide-1'], ['pa-s2', CASEY, 'svc-semaglutide-1'], ['pa-o1', 'm-1', 'svc-physical-therapy'], ['pa-o2', 'm-1', 'svc-physical-therapy']]) await t.event('pa.submitted', { pa_id: id, member_id: owner, provider_id: service === 'svc-semaglutide-1' ? 'pv-1' : 'pv-3', service_id: service, units: 1, valid_from: '2027-02-01', valid_until: '2027-03-31' });
    for (const id of ['pa-s2', 'pa-o2']) {
      await t.event('pa.decided', { pa_id: id, decision: 'denied' });
      const args = { target_type: 'pa', target_id: id, statement: 'Please review this request.', expedited: false, urgency_attested: false };
      const token = (await t.agent('appeals.file.preview', args)).preview.token;
      await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
      const filed = await t.agent('appeals.file.confirm', { ...args, token, expected_version: await t.version(), request_id: 'pages-file-' + id });
      if (filed.status !== 'committed') throw Error('Filing for ' + id + ': ' + JSON.stringify(filed));
    }
    await t.event('pa.info_requested', { pa_id: 'pa-o1', request: 'The therapy plan' }, NOW);
    const data = (await t.snapshot()).data;
    const of = (list, key, test = x => x.member_id === CASEY) => data[list].filter(test).map(x => x[key]);
    const claims = of('claims', 'claim_id');
    const ids = [...claims, ...of('pas', 'pa_id'), ...of('appeals', 'appeal_id'), ...of('info_requests', 'info_request_id', x => claims.includes(x.claim_id)), ...of('eobs', 'eob_id', x => claims.includes(x.claim_id))];
    stage = {
      data: { ...data, approvals: [] },
      ask: Object.fromEntries(['cl-s1', 'cl-o1'].map(id => [id, data.info_requests.find(r => r.claim_id === id && r.type === 'accident').info_request_id])),
      appeal: Object.fromEntries(['pa-s2', 'pa-o2'].map(id => [id, data.appeals.find(a => a.target.id === id).appeal_id])),
      casey: new RegExp('Casey|OZEMPIC \\(semaglutide\\) 1 mg|data-(?:accumulator|member-row|grants-of)="m-2"|option value="m-2">Casey|(?<![a-z0-9])(?:' + ids.join('|') + ')(?![a-z0-9])', 'i')
    };
  };
  const policies = (drop = [], constraints = {}) => {
    const p = read('fixtures/policies.json');
    for (const x of Object.values(p)) { x.allow = x.allow.filter(n => !drop.map(L).includes(n)); x.constraints = constraints; }
    return p;
  };
  const load = (options = {}) => t.loadSeed({ data: { ...stage.data, ...options.data, approvals: [], seed_id: 'pages-' + (++seeds) }, policies: policies(options.drop, options.constraints), virtual_now: options.now || NOW, request_id: 'pages-' + seeds });
  const release = async () => { await page.unroute('**/api/call'); await page.unroute('**/api/tools'); };
  const start = async (scope, options) => {
    await release();
    hidden = [];
    failing = 0;
    await load(options);
    if (scope === 'view') await grant('view', 'gr-s1');
    await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); window.lateWatch?.disconnect(); });
    await page.reload();
    await t.idle();
    await t.settled();
  };
  const grant = (scope = 'act', id = 'gr-t' + (++events), expires = null) => t.event('grant.changed', { grant_id: id, member_id: CASEY, grantor_id: CASEY, grantee_id: 'm-1', scope, expires_at: expires, status: 'active' });
  const revoke = (id = 'gr-s1') => t.event('grant.changed', { grant_id: id, status: 'revoked' });
  const fresh = () => load({ data: read('fixtures/minimal.json'), now: read('fixtures/clock.json').initial_time });
  const startFresh = async view => {
    await release();
    hidden = [];
    failing = 0;
    await fresh();
    if (view) await grant('view');
    await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); window.lateWatch?.disconnect(); });
    await page.reload();
    await t.idle();
    await t.settled();
  };

  const nav = async section => {
    if (VIA_HOME.includes(section)) await reach(page, section);
    else {
      await $('nav [data-section=' + (MENU.includes(section) ? 'menu' : section) + ']').click();
      if (MENU.includes(section)) await $('[data-goto=' + section + ']').click();
    }
    await t.idle();
  };
  const nav2 = async section => { await $('nav [data-section=menu]').click(); await $('[data-goto=' + section + ']').click(); };
  const back = async () => { await $('.back').click(); await t.idle(); await t.settled(); };
  const search = text => $('.toolbar input[type=search]').evaluate((n, value) => { n.value = value; n.dispatchEvent(new Event('input', { bubbles: true })); }, text);
  const open = async (kind, id) => {
    await nav(LISTS[kind]);
    await $('[data-' + kind + '-id="' + id + '"]').click();
    await $('[data-' + kind + '="' + id + '"]').waitFor();
    await t.settled();
  };
  const click = action => $('[data-action=' + action + ']').first().click();
  const press = () => $('.toolbar').getByRole('button', { name: 'Refresh', exact: true }).click();
  const refresh = async () => { await press(); await t.settled(); };
  const failed = async (url, match = () => true) => {
    let done = false;
    await page.route(url, route => { if (done || (url.endsWith('call') && !match(route.request().postDataJSON()))) return route.fallback(); done = true; return route.abort('failed'); });
  };
  const failedRefresh = async (call, n = 1) => {
    let seen = 0;
    if (call) await failed('**/api/call', p => p.name === L(call) && ++seen === n);
    else await failed('**/api/tools');
    await press();
    await $('#status[data-error=true]').waitFor();
    await t.settled();
    await release();
  };
  const hold = async (name, answer = null, change = null, nth = 1) => {
    let arrive, free, taken = false, seen = 0;
    const arrived = new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('The page did not send ' + name)), 15000); arrive = x => { clearTimeout(timer); resolve(x); }; });
    const freed = new Promise(resolve => { free = resolve; });
    arrived.catch(() => {});
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (taken || body.name !== L(name) || ++seen < nth) return route.fallback();
      taken = true;
      if (change) await change(body);
      const response = typeof answer === 'function' ? null : await route.fetch({ postData: JSON.stringify(body) });
      arrive(response ? await response.json() : null);
      await freed;
      if (answer === 'lost') return route.abort('failed');
      return response ? route.fulfill({ response }) : route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(await answer()) });
    });
    return { arrived, free: () => free() };
  };
  const lists = async (once = false) => {
    let arrive, free, seen = 0;
    const arrived = new Promise(resolve => { arrive = resolve; }), freed = new Promise(resolve => { free = resolve; });
    const held = [], answer = async route => await freed === 'lost' ? route.abort('failed') : route.continue();
    const handler = route => { if (once && seen++) return route.fallback(); arrive(); const done = answer(route); held.push(done); return done; };
    await page.route('**/api/tools', handler);
    return { arrived, free: async how => { free(how); await Promise.all(held); await page.unroute('**/api/tools', handler); } };
  };
  const unknownList = async () => {
    let done = false;
    const handler = route => { if (!done && route.request().postDataJSON().name === L('members.list')) { done = true; failing = 2; } return route.fallback(); };
    await page.route('**/api/call', handler);
    await press();
    for (let i = 0; i < 400 && !(done && failing === 0); i++) await page.waitForTimeout(25);
    await page.waitForTimeout(200);
    await page.unroute('**/api/call', handler);
  };
  const refusal = (code, message = 'Refused pa-5 for Casey Hale.') => async () => ({ status: code, message, applied: false, version: await t.version() });

  const look = async () => {
    const seen = await page.evaluate(() => {
      const texts = selector => [...document.querySelectorAll(selector)].map(n => n.textContent).filter(Boolean);
      return {
        all: document.documentElement.outerHTML + [...document.querySelectorAll('input, textarea, select')].map(n => n.value).join(' ') + document.title + JSON.stringify([{ ...sessionStorage }, { ...localStorage }]),
        flash: texts('[data-flash]'), away: texts('[data-away] p'), note: texts('[data-note]'), stale: texts('[data-stale]'), notice: texts('[data-notice]').join(' '), unloaded: texts('[data-not-loaded]'),
        alerts: [...document.querySelectorAll('[role=alert][data-code]')].filter(n => n.textContent).map(n => [n.dataset.code, n.textContent]),
        banner: document.querySelector('[data-unknown] p')?.textContent || '', retry: document.querySelectorAll('[data-action=retry-unknown]').length,
        flows: document.querySelectorAll('[data-flow], [data-token]').length, status: document.getElementById('status').textContent
      };
    });
    return { ...seen, all: seen.all + await $('body').ariaSnapshot() };
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const inspect = async (name, want = {}) => {
    const problems = [];
    const see = async where => {
      const seen = await look(), say = text => problems.push(name + ', ' + where + ': ' + text), found = want.secret && seen.all.match(want.secret);
      if (found) say('“' + found[0] + '” is still there');
      if (!same(seen.flash, want.flash ? [want.flash] : [])) say('the success messages are ' + JSON.stringify(seen.flash));
      if (!same(seen.alerts, want.alert ? [want.alert] : []) && !(want.unsure && same(seen.alerts, [['connection_lost', NOT_CONFIRMED]]))) say('the refusals are ' + JSON.stringify(seen.alerts));
      if (seen.note.length) say('a preview says ' + JSON.stringify(seen.note));
      if (want.banner ? !seen.banner.startsWith(want.banner) : seen.banner) say('the banner says “' + seen.banner + '”');
      if (seen.retry !== (want.retry || 0)) say(seen.retry + ' Retry buttons');
      if (seen.flows && !want.flow) say('a preview is open');
    };
    await see('at once');
    for (const section of SECTIONS) { await nav(section); await see(section); }
    await refresh();
    for (const section of SECTIONS) { await nav(section); await see(section + ' after another Refresh'); }
    return problems;
  };
  const watch = secret => page.evaluate(([source, flags]) => {
    const secret = source && new RegExp(source, flags), said = window.shownLate = new Set();
    window.lateWatch?.disconnect();
    window.lateWatch = new MutationObserver(() => {
      const app = document.querySelector('#app');
      for (const n of app.querySelectorAll('[data-flash], [role=alert][data-code], [data-note]')) if (n.textContent) said.add(n.textContent);
      const found = secret && (app.outerHTML + [...app.querySelectorAll('input, textarea, select')].map(n => n.value).join(' ')).match(secret);
      if (found) said.add('private: ' + found[0]);
    });
    window.lateWatch.observe(document.querySelector('#app'), { childList: true, subtree: true, characterData: true, attributes: true });
  }, secret ? [secret.source, secret.flags] : [null, '']);
  const shown = () => page.evaluate(() => [...window.shownLate]);
  const finished = async () => {
    await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && !/^(Working|Checking Larkfield|Saved\. Loading)/.test(document.getElementById('status').textContent));
    await page.waitForTimeout(150);
    await t.idle();
  };

  const key = { info: () => 'info:' + stage.ask['cl-s1'], cob: () => 'cob:m-2:2027', file: () => 'file:pa:pa-5', withdraw: () => 'withdraw:' + stage.appeal['pa-s2'], grant: () => 'give' };
  const fill = {
    info: async () => { await open('claim', 'cl-s1'); await $('[data-form="' + key.info() + '"] [data-value=accident]').check(); },
    cob: async () => { await open('claim', 'cl-s1'); await $('[data-form="cob:m-2:2027"] [data-value=none]').check(); },
    file: async () => { await open('pa', 'pa-5'); await $('[data-form="file:pa:pa-5"] [data-field=statement]').fill('A private draft.'); },
    withdraw: () => open('appeal', stage.appeal['pa-s2']),
    grant: async () => { await nav('household'); await $('[data-form=give] [data-field=member_id]').selectOption('m-3'); await $('[data-form=give] [data-field=grantee]').selectOption(CASEY); },
    statement: async () => { await open('appeal', stage.appeal['pa-s2']); await $('[data-form="statement:' + stage.appeal['pa-s2'] + '"] [data-field=statement]').fill('A private draft.'); },
    expedite: async () => { await open('pa', 'pa-s1'); await $('[data-form="expedite:pa-s1"] [data-field=reason]').fill('A private draft.'); }
  };
  const CALL = { info: 'claims.info', cob: 'coverage.cob', file: 'appeals.file', withdraw: 'appeals.withdraw', grant: 'grants.change', statement: 'appeals.add_statement', expedite: 'pa.request_expedite' };
  const MADE = { info: 'Answer recorded for line 1', cob: 'Other coverage for Casey Hale', file: 'Appeal filed; decision due', withdraw: 'Appeal withdrawn', grant: 'Casey Hale can now view Riley Hale’s records', statement: 'Statement added', expedite: 'Expedited review requested' };
  const single = kind => kind === 'statement' || kind === 'expedite';
  const preview = async k => { await $('[data-action=preview][data-key="' + k + '"]').click(); await $('[data-flow="' + k + '"]').waitFor(); await t.settled(); return $('[data-flow="' + k + '"] [data-token]').getAttribute('data-token'); };
  const prepare = async (kind, approve = true) => {
    await fill[kind]();
    if (single(kind)) return;
    const token = await preview(key[kind]());
    if (approve) await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
  };
  const send = kind => kind === 'statement' ? click('add-statement') : kind === 'expedite' ? click('expedite') : $('[data-flow="' + key[kind]() + '"] [data-action=confirm]').click();
  const sentCalls = [];
  page.on('request', r => { if (r.url().endsWith('/api/call')) sentCalls.push(r.postDataJSON()); });

  const during = async (kind, { part = 'confirm', answer = null, change = null, end = [], knows = true, failAfter = false, secret = null } = {}) => {
    const reply = await hold(single(kind) ? CALL[kind] : CALL[kind] + '.' + part, answer, change);
    await send(kind);
    const first = await reply.arrived;
    for (const step of end) { await step(); if (knows) { await press(); await t.idle(); } }
    await watch(secret);
    if (failAfter) await failed('**/api/tools');
    reply.free();
    await finished();
    await release();
    return { first, said: await shown() };
  };

  const lateAnswer = async () => {
    const problems = [];
    const late = async (name, kind, options, want) => {
      await start();
      await prepare(kind);
      const { first, said } = await during(kind, { ...options, secret: options.knows === false ? null : want.secret });
      if (first && first.status !== (options.status || 'committed')) problems.push(name + ': Larkfield answered ' + first.status);
      const allowed = [want.flash, want.alert && want.alert[1], want.unsure && NOT_CONFIRMED].filter(Boolean);
      for (const text of said) if (!allowed.includes(text)) problems.push(name + ': it showed “' + text.slice(0, 90) + '” for a moment');
      problems.push(...await inspect(name, want));
      if (!options.reopen) return;
      await open(...options.reopen);
      const found = (await look()).all.match(new RegExp(MADE[kind] + '|data-window="closed"|' + REFUSED.gone[1]));
      if (found) problems.push(name + ', the record opened again: “' + found[0] + '” is shown');
    };
    const secret = stage.casey, gone = { secret, flash: CONFIRMED.gone }, refused = { secret, alert: REFUSED.gone };
    for (const kind of Object.keys(CALL)) {
      const want = kind === 'grant' ? { secret, flash: CONFIRMED.changed } : gone;
      await late(kind + ' saved, access ended', kind, { end: [revoke] }, want);
      await late(kind + ' saved, before any Refresh', kind, { end: [revoke], knows: false }, want);
      await late(kind + ' saved, access ended and given again', kind, { end: [revoke, () => grant('act')] }, { flash: CONFIRMED.changed });
    }
    for (const kind of Object.keys(CALL).filter(k => !single(k) && k !== 'grant')) {
      await late(kind + ' refused by its check', kind, { part: 'preview', answer: refusal('invalid_state'), knows: false, end: [revoke] }, refused);
    }
    await late('expedite refused, access ended', 'expedite', { answer: refusal('duplicate_request'), end: [revoke] }, refused);
    await late('expedite refused by Larkfield itself, before any Refresh', 'expedite', { change: async body => { await t.agent('pa.request_expedite', { pa_id: 'pa-s1', expected_version: await t.version(), request_id: 'pages-first' }); body.arguments.expected_version = await t.version(); }, status: 'duplicate_request', knows: false, end: [revoke] }, refused);
    await late('file refused because its window ended, access given again', 'file', { answer: refusal('appeal_window_closed'), end: [revoke, () => grant('act')], reopen: ['pa', 'pa-5'] }, { alert: REFUSED.changed });
    await late('file saved, view access given again', 'file', { end: [revoke, () => grant('view')], reopen: ['pa', 'pa-5'] }, { flash: CONFIRMED.changed });
    await late('statement saved, reduced to view access', 'statement', { end: [() => grant('view', 'gr-s1')] }, { flash: CONFIRMED.changed });
    await late('expedite refused, reduced to view access', 'expedite', { answer: refusal('duplicate_request'), end: [() => grant('view', 'gr-s1')] }, { alert: REFUSED.changed });
    await late('expedite saved, then a new run with the same policy, record and request', 'expedite', { end: [async () => load({ data: (await t.snapshot()).data })], knows: false }, { flash: CONFIRMED.changed });
    await late('expedite refused, then a new run with the same policy and record', 'expedite', { answer: refusal('duplicate_request'), end: [() => load()], knows: false }, { alert: REFUSED.changed });
    await start();
    await prepare('expedite');
    const answered = await hold('pa.request_expedite');
    await send('expedite');
    await answered.arrived;
    const older = await hold('plan.get', null, null, 3);
    await press();
    await older.arrived;
    await revoke();
    const gate = await lists();
    await watch(null);
    answered.free();
    await gate.arrived;
    older.free();
    await page.waitForTimeout(500);
    await $('.back').click();
    await page.waitForTimeout(200);
    if ((await look()).flash.length || (await shown()).length) problems.push('a Refresh that began before the answer, then a redraw: it shows ' + JSON.stringify([(await look()).flash, await shown()]));
    await gate.free('ok');
    await finished();
    problems.push(...await inspect('a Refresh that began before the answer', gone));
    await late('statement lost, access ended', 'statement', { answer: 'lost', end: [revoke] }, { secret, unsure: true, banner: UNSURE.gone });
    await late('cob saved, its tool is no longer offered', 'cob', { end: [() => { hidden = [L('coverage.cob.confirm')]; }] }, { flash: CONFIRMED.changed });
    await late('info saved, new data and policy', 'info', { end: [() => load({ drop: ['claims.list', 'claims.get'] })] }, { flash: CONFIRMED.changed });
    for (const [kind, answer, check, want] of [['file', null, { stale: [SAVED] }, gone], ['expedite', refusal('duplicate_request'), { alerts: [FAILED_CHECK] }, refused]]) {
      await start();
      await prepare(kind);
      const { said } = await during(kind, { answer, end: [revoke], knows: false, failAfter: true });
      const seen = await look(), name = kind + ' with a failed check';
      if (!same(seen.flash, []) || !same(seen.alerts, check.alerts || []) || !same(seen.stale, check.stale || [])) problems.push(name + ': it shows ' + JSON.stringify([seen.flash, seen.alerts, seen.stale]));
      for (const text of said) if (text !== FAILED_CHECK[1]) problems.push(name + ': it showed “' + text + '” for a moment');
      await refresh();
      problems.push(...await inspect(name + ', then a Refresh', want));
    }
    for (const [kind, answer, result] of [['file', null, s => s.flash.join().startsWith(MADE.file)], ['expedite', refusal('duplicate_request'), s => s.alerts.length === 1 && s.alerts[0][0] === 'duplicate_request']]) {
      await start();
      await prepare(kind);
      await during(kind, { answer, knows: false, failAfter: true });
      const before = await look();
      await refresh();
      if (before.flash.length || result(before) || !result(await look())) problems.push(kind + ' with a failed check and the same access: the result must show only after the next Refresh');
    }
    for (const kind of Object.keys(CALL)) {
      await start();
      await prepare(kind);
      await send(kind);
      await $('[data-flash]').filter({ hasText: MADE[kind] }).waitFor({ timeout: 8000 }).catch(() => problems.push(kind + ' with unchanged access does not say “' + MADE[kind] + '”'));
      await t.settled();
    }
    return problems;
  };

  const retryAccess = async () => {
    const problems = [], secret = stage.casey, lost = { secret, unsure: true, banner: UNSURE.gone }, neutral = { unsure: true, banner: UNSURE.changed, retry: 1 };
    const begin = async kind => { await start(); await prepare(kind); };
    const sentNow = kind => sentCalls.filter(c => c.name === L(single(kind) ? CALL[kind] : CALL[kind] + '.confirm')).at(-1);
    const again = async (name, kind, want, during = async () => {}) => {
      if (!await $('[data-action=retry-unknown]').count()) { problems.push(name + ': there is no Retry'); return; }
      const first = sentNow(kind), reply = await hold(single(kind) ? CALL[kind] : CALL[kind] + '.confirm');
      await click('retry-unknown');
      await reply.arrived;
      await during();
      await watch(null);
      reply.free();
      await finished();
      await release();
      const second = sentNow(kind);
      if (first === second || !same(first, second)) problems.push(name + ': Retry did not send exactly the same request');
      for (const text of await shown()) if (text !== (want.flash || want.alert[1])) problems.push(name + ': it showed “' + text + '” for a moment');
      problems.push(...await inspect(name + ', after Retry', want));
    };
    for (const kind of ['statement', 'info']) {
      await begin(kind);
      const { said } = await during(kind, { answer: 'lost', end: [revoke], failAfter: true, secret });
      for (const text of said) if (text !== NOT_CONFIRMED) problems.push(kind + ' lost after access ended, failed refresh: it showed “' + text + '” for a moment');
      problems.push(...await inspect(kind + ' lost after access ended, failed refresh', lost));
    }
    await begin('statement');
    await during('statement', { answer: 'lost', knows: false });
    const first = await look();
    if (!first.banner.includes('add a statement to the appeal on the prior authorization for OZEMPIC (semaglutide) 1 mg weekly pen') || first.retry !== 1) problems.push('the banner with unchanged access does not name the request or has no Retry');
    await revoke();
    await failedRefresh('members.list', 2);
    problems.push(...await inspect('a banner when access ends and the refresh fails', lost));
    await grant('act');
    await refresh();
    problems.push(...await inspect('a banner when access is given back', neutral));
    await again('access given back', 'statement', { flash: CONFIRMED.changed });
    await begin('grant');
    await during('grant', { answer: 'lost', end: [revoke], failAfter: true, secret });
    problems.push(...await inspect('a banner when only the access to a person it names ended', { ...neutral, secret, flow: true }));
    await again('only the access to a person it names ended', 'grant', { secret, flash: CONFIRMED.changed });
    await begin('statement');
    await during('statement', { answer: 'lost', end: [() => grant('view', 'gr-s1')] });
    problems.push(...await inspect('a banner when access drops to view', { ...neutral, retry: 0 }));
    for (const kind of ['statement', 'expedite', 'file']) {
      await begin(kind);
      const call = single(kind) ? CALL[kind] : CALL[kind] + '.confirm', mark = sentCalls.length;
      await page.route('**/api/call', async route => { if (route.request().postDataJSON().name !== L(call)) return route.fallback(); await route.fetch(); return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Server exited' }) }); });
      await send(kind);
      await $('[data-action=retry-unknown]').waitFor({ timeout: 8000 }).catch(() => {});
      await finished();
      await release();
      const seen = await look();
      if (seen.retry !== 1 || !seen.banner.includes('it may or may not have taken effect') || /nothing was/.test(JSON.stringify([seen.alerts, seen.banner])) || /^Nothing/.test(seen.status) || sentCalls.slice(mark).filter(c => c.name === L(call)).length !== 1) problems.push(kind + ' answered by “Server exited”: it shows ' + JSON.stringify([seen.alerts, seen.banner, seen.status]));
    }
    await begin('statement');
    await during('statement', { answer: 'lost', knows: false });
    hidden = [L('claims.info.confirm')];
    await refresh();
    problems.push(...await inspect('a banner when another tool is no longer offered', neutral));
    await again('another tool is no longer offered', 'statement', { flash: CONFIRMED.changed });
    await begin('statement');
    await during('statement', { answer: 'lost', knows: false });
    hidden = [L('appeals.add_statement')];
    await failedRefresh('members.list');
    problems.push(...await inspect('a banner whose tool is no longer offered', { ...neutral, retry: 0 }));
    await begin('statement');
    await during('statement', { answer: 'lost', knows: false });
    const sent = sentCalls.filter(c => c.name === L('appeals.add_statement')).length;
    await load();
    await click('retry-unknown');
    await $('[role=alert][data-code=unconfirmed]').waitFor();
    await finished();
    const reset = await look();
    if (sentCalls.filter(c => c.name === L('appeals.add_statement')).length !== sent || reset.alerts.length !== 1 || !reset.alerts[0][1].startsWith('Larkfield was reset or reloaded after the earlier request, so whether it took effect cannot be confirmed, and it was not sent again.')) problems.push('a Retry after a reset: ' + JSON.stringify(reset.alerts));
    for (const [lists, code] of [[1, 'not_checked'], [3, 'refresh_needed']]) {
      await begin('statement');
      await during('statement', { answer: 'lost', knows: false });
      failing = lists;
      await click('retry-unknown');
      await finished();
      const { alerts, retry } = await look();
      if (retry !== 1 || alerts.length !== 1 || alerts[0][0] !== code || /nothing was/.test(alerts[0][1])) problems.push('a Retry that the Host refused, ' + code + ': ' + JSON.stringify([alerts, retry]));
      failing = 0;
    }
    for (const applied of [true, false]) for (const where of ['another record of its section', 'Home']) {
      const name = (applied ? 'a saved' : 'a refused') + ' Retry pressed on ' + where;
      await begin('statement');
      await during('statement', { answer: 'lost', knows: false });
      if (where === 'Home') await nav('home'); else await open('appeal', 'ap-3');
      const reply = await hold('appeals.add_statement', applied ? null : refusal('invalid_state'));
      await click('retry-unknown');
      await reply.arrived;
      reply.free();
      await finished();
      await release();
      const there = await look();
      if (!same(there.away, [AWAY[applied ? 'saved' : 'refused']]) || there.flash.length || there.alerts.length || there.status === 'Up to date') problems.push(name + ': there it shows ' + JSON.stringify([there.flash, there.alerts, there.away, there.status]));
      await open('appeal', stage.appeal['pa-s2']);
      const own = await look();
      if (own.away.length || (applied ? own.flash.length !== 1 || own.alerts.length : own.alerts.length !== 1 || own.flash.length)) problems.push(name + ': its own page shows ' + JSON.stringify([own.flash, own.alerts, own.away]));
    }
    await begin('statement');
    await during('statement', { answer: 'lost', knows: false });
    hidden = [L('appeals.add_statement')];
    await click('retry-unknown');
    await page.waitForTimeout(300);
    await finished();
    const refusedNow = (await look()).alerts;
    hidden = [];
    await refresh();
    const later = (await look()).alerts;
    if (!refusedNow.some(a => a[0] === 'not_permitted') || !same(later, refusedNow)) problems.push('a Retry refused by the policy, then the tool is offered again: the refusal says ' + JSON.stringify([refusedNow, later]));
    for (const applied of [true, false]) {
      await begin('statement');
      const name = applied ? 'a saved change, access ended during Retry' : 'a change that never arrived, access ended during Retry';
      if (applied) await during('statement', { answer: 'lost', knows: false });
      else { await failed('**/api/call', p => p.name === L('appeals.add_statement')); await send('statement'); await $('[data-action=retry-unknown]').waitFor(); await finished(); await release(); await t.event('pa.info_provided', { pa_id: 'pa-o1' }); }
      await again(name, 'statement', applied ? { secret, flash: CONFIRMED.gone } : { secret, alert: REFUSED.gone }, revoke);
    }
    return problems;
  };

  const oneChange = async () => {
    const problems = [], say = text => problems.push(text), writes = () => sentCalls.filter(c => /(confirm|request_expedite|add_statement)$/.test(c.name)).length;
    const listen = () => page.evaluate(() => {
      const heard = window.heard = new Set();
      window.hearing?.disconnect();
      window.hearing = new MutationObserver(() => { for (const n of document.querySelectorAll('#status, [data-stale], [data-not-loaded], [role=alert][data-code=not_applied]')) heard.add(n.textContent); });
      window.hearing.observe(document.querySelector('#app'), { childList: true, subtree: true, characterData: true });
    });
    const untrue = () => page.evaluate(() => [...window.heard].filter(text => /kept changing|could not|couldn’t|didn’t apply|was saved/.test(text)));
    const locked = async (name, selector) => {
      const before = writes();
      const was = await page.evaluate(s => { const n = document.querySelector(s); if (!n) return null; const off = n.disabled; n.disabled = false; n.click(); n.focus(); return off; }, selector);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      if (was !== true) say(name + ': the button is ' + (was === null ? 'missing' : 'enabled'));
      if (writes() !== before) say(name + ': a second change was sent');
      return writes() === before;
    };
    const second = async name => {
      await open('appeal', 'ap-3');
      const box = $('[data-form="statement:ap-3"] [data-field=statement]');
      if (await box.inputValue() !== 'A second change.') say(name + ': the other draft is “' + await box.inputValue() + '”');
      await click('add-statement');
      await $('[data-flash]').filter({ hasText: 'Statement added' }).waitFor({ timeout: 8000 }).catch(() => say(name + ': no other change is possible afterwards'));
      await finished();
    };
    const begin = async refused => {
      await start();
      await open('appeal', 'ap-3');
      await $('[data-form="statement:ap-3"] [data-field=statement]').fill('A second change.');
      await open('pa', 'pa-o1');
      return refused ? hold('pa.request_expedite', refusal('duplicate_request')) : null;
    };
    const go = async reply => { await click('expedite'); if (reply) { await reply.arrived; reply.free(); } };
    const result = async (name, refused, unseen = true) => {
      let seen = unseen === false;
      for (const section of SECTIONS) {
        await nav(section);
        const { flash, alerts, stale, status, away } = await look(), mine = section === 'pas';
        const ok = refused ? !flash.length && same(alerts.map(a => a[0]), mine ? ['duplicate_request'] : []) : !alerts.length && flash.length === (mine ? 1 : 0) && flash.every(x => x.startsWith(MADE.expedite));
        const line = AWAY[refused ? 'refused' : 'saved'];
        if (!ok || stale.length || (unseen === null ? !(same(away, []) || same(away, [line])) || (mine && away.length) : !same(away, mine || seen ? [] : [line]))) say(name + ', ' + section + ': it shows ' + JSON.stringify([flash, alerts, stale, away]));
        if (!mine && !away.length && /See the message/.test(status)) say(name + ', ' + section + ': the status points to a message that isn’t there');
        if (!mine && away.length && status === 'Up to date') say(name + ', ' + section + ': the status says “Up to date” before the result was seen');
        seen = seen || mine;
      }
    };
    for (const refused of [true, false]) for (const end of ['lost', 'ok']) {
      const name = (refused ? 'a refused' : 'a saved') + ' change whose refresh ' + (end === 'ok' ? 'works' : 'fails'), reply = await begin(refused);
      const slow = await lists();
      await go(reply);
      await slow.arrived;
      await page.waitForTimeout(150);
      if (!await locked(name + ', the same button', '[data-action=expedite]')) { await slow.free('ok'); await finished(); continue; }
      await $('[data-form="expedite:pa-o1"] [data-field=reason]').fill('Typed meanwhile.');
      await $('.back').click();
      await nav2('household');
      await $('[data-form=give] [data-field=member_id]').selectOption('m-3');
      await $('[data-form=give] [data-field=grantee]').selectOption(CASEY);
      await $('[data-action=preview][data-key=give]').click();
      await $('[data-flow=give]').waitFor();
      await t.event('user.confirmed', { token: await $('[data-flow=give] [data-token]').getAttribute('data-token'), confirmed_by: 'm-1' });
      if (!await locked(name + ', from another page', '[data-flow=give] [data-action=confirm]')) { await slow.free('ok'); await finished(); continue; }
      await watch(null);
      await slow.free(end);
      await finished();
      await release();
      const seen = await look();
      if (end === 'lost') {
        if (!same(seen.alerts, refused ? [FAILED_CHECK] : []) || !same(seen.stale, refused ? [] : [SAVED])) say(name + ': it shows ' + JSON.stringify([seen.alerts, seen.stale]));
        const before = writes();
        if (!await $('[data-flow=give] [data-action=confirm]').count()) { say(name + ': the second change is gone'); continue; }
        await $('[data-flow=give] [data-action=confirm]').click();
        await page.waitForTimeout(200);
        const blocked = await look();
        if (writes() !== before || !same(blocked.alerts.map(a => a[0]), ['refresh_needed']) || (refused && !same(blocked.alerts, [WAITING]))) say(name + ', a second change before Refresh: ' + JSON.stringify([blocked.alerts, writes() - before]));
        await refresh();
      }
      const said = await shown();
      if (!refused && said.some(text => /didn’t apply|did not apply/.test(text))) say(name + ': a stored change was reported as not applied');
      await result(name, refused);
      await open('pa', 'pa-o1');
      if (refused && await $('[data-form="expedite:pa-o1"] [data-field=reason]').inputValue() !== 'Typed meanwhile.') say(name + ': the text typed meanwhile is gone');
      await second(name);
    }
    for (const refused of [true, false]) {
      const name = 'another record opened after a failed check of a ' + (refused ? 'refused' : 'saved') + ' change', reply = await begin(refused);
      const slow = await lists();
      await go(reply);
      await slow.arrived;
      await slow.free('lost');
      await finished();
      await back();
      await open('pa', 'pa-s1');
      const other = await look();
      if (other.alerts.length || !same(other.away, [AWAY[refused ? 'refused' : 'saved']]) || other.status === 'Up to date') say(name + ': the other record shows ' + JSON.stringify([other.alerts, other.away, other.status]));
      await back();
      await result(name, refused, false);
      await open('pa', 'pa-o1');
      if (refused && !same((await look()).alerts.map(a => a[0]), ['duplicate_request'])) say(name + ': its own page shows ' + JSON.stringify((await look()).alerts));
      await second(name);
    }
    for (const [refused, end] of [[true, 'open'], [false, 'open'], [true, 'dismiss'], [false, 'dismiss']]) {
      const name = 'a ' + (refused ? 'refused' : 'saved') + ' change seen only as the line, then ' + (end === 'open' ? 'opened' : 'dismissed'), reply = await begin(refused), held = reply || await hold('pa.request_expedite');
      await click('expedite');
      await held.arrived;
      await nav('appeals');
      held.free();
      await finished();
      await release();
      await open('appeal', 'ap-3');
      const line = AWAY[refused ? 'refused' : 'saved'], previews = () => sentCalls.filter(c => c.name.endsWith('.preview')).length;
      for (const [what, run] of [['a preview', () => $('[data-action=preview][data-key="withdraw:ap-3"]').click()], ['a change', () => click('add-statement')]]) {
        const before = [writes(), previews()];
        await run();
        await page.waitForTimeout(300);
        const seen = await look(), at = await page.evaluate(() => document.activeElement?.dataset.action || '');
        if (writes() !== before[0] || previews() !== before[1]) say(name + ': ' + what + ' was sent while the result was unseen');
        if (!same(seen.away, [line]) || seen.status === 'Up to date' || at !== 'open-away') say(name + ', after ' + what + ': it shows ' + JSON.stringify([seen.away, seen.status, at]));
      }
      if (!await $('[data-action=' + end + '-away]').count()) { say(name + ': the line or its button is gone'); await second(name); continue; }
      if (end === 'open') {
        await click('open-away');
        await $('[data-pa=pa-o1]').waitFor();
        await t.settled();
        const own = await look();
        if (own.away.length || (refused ? !same(own.alerts.map(a => a[0]), ['duplicate_request']) : !own.flash.some(x => x.startsWith(MADE.expedite)))) say(name + ': its own page shows ' + JSON.stringify([own.flash, own.alerts, own.away]));
      } else {
        await click('dismiss-away');
        await page.waitForTimeout(200);
        await nav('pas');
        const list = await look();
        if (list.away.length || list.flash.length || list.alerts.length) say(name + ': after Dismiss, its list shows ' + JSON.stringify([list.flash, list.alerts, list.away]));
      }
      await second(name);
    }
    for (const refused of [true, false]) {
      const name = 'an older refresh of a ' + (refused ? 'refused' : 'saved') + ' change that fails after a newer one worked', reply = await begin(refused);
      const slow = await lists(true);
      await go(reply);
      await slow.arrived;
      await $('.back').click();
      await $('[data-pa-id=pa-s1]').click();
      await $('[data-pa=pa-s1]').waitFor();
      await t.settled();
      await result(name + ', before it fails', refused);
      await second(name + ', before it fails');
      await slow.free('lost');
      await page.waitForTimeout(500);
      const { alerts, stale, unloaded, status, flash } = await look();
      if (alerts.length || stale.length || unloaded.length || !/^(Saved|Up to date)$/.test(status) || !same(flash, ['Statement added.'])) say(name + ': it shows ' + JSON.stringify([alerts, stale, unloaded, status, flash]));
    }
    for (const refused of [true, false]) {
      const name = 'typing in the search box during the refresh of a ' + (refused ? 'refused' : 'saved') + ' change', reply = await begin(refused);
      const slow = route => setTimeout(() => route.fallback(), 60);
      await page.route('**/api/call', slow);
      await listen();
      await go(reply);
      for (const text of ['p', 'ph', 'phy', 'ph', 'p', '']) { await search(text); await page.waitForTimeout(150); }
      await finished();
      await t.settled();
      await release();
      const said = await untrue();
      if (said.length) say(name + ': it said ' + JSON.stringify(said));
      await result(name, refused, null);
      await second(name);
    }
    for (const kind of ['a Refresh', 'a saved change', 'a refused change']) {
      const name = 'changing pages during ' + (kind === 'a Refresh' ? kind : 'the refresh of ' + kind), refused = kind === 'a refused change', reply = await begin(refused), calls = [];
      const delay = route => { calls.push(route.request().postDataJSON().name); setTimeout(() => route.fallback(), 120); };
      await listen();
      await page.route('**/api/call', delay);
      if (kind === 'a Refresh') await press(); else await go(reply);
      for (let i = 0; i < 200 && !calls.includes(L('pa.get')); i++) await page.waitForTimeout(20);
      await $('.back').click();
      const order = ['nav [data-section=menu]', '[data-menu] [data-goto=appeals]', 'nav [data-section=plan]', 'nav [data-section=home]', '[data-home] [data-goto=claims]'];
      for (let i = 0; i < 25; i++) { await $(order[i % order.length]).click({ timeout: 300 }).catch(() => {}); await page.waitForTimeout(150); }
      await finished();
      await t.settled();
      await release();
      const said = await untrue();
      if (said.length || !await $('[data-claim-id]').count()) say(name + ': it said ' + JSON.stringify(said));
      if (kind !== 'a Refresh') await result(name, refused, null);
    }
    await start();
    await prepare('statement');
    const lost = await hold('appeals.add_statement', 'lost'), slow = await lists();
    await send('statement');
    await lost.arrived;
    lost.free();
    await slow.arrived;
    await $('[data-action=retry-unknown]').waitFor();
    const kept = await locked('Retry during the refresh of its own change', '[data-action=retry-unknown]');
    await slow.free('ok');
    await finished();
    await release();
    if (kept) await click('retry-unknown');
    await $('[data-flash]').filter({ hasText: 'had already gone through' }).waitFor({ timeout: 8000 }).catch(() => say('Retry isn’t possible after that refresh'));
    await finished();
    await begin(false);
    const gate = await lists();
    await click('expedite');
    await gate.arrived;
    await load({ data: (await t.snapshot()).data });
    await gate.free('ok');
    await finished();
    await release();
    await open('appeal', 'ap-3');
    await $('[data-form="statement:ap-3"] [data-field=statement]').fill('A second change.');
    await second('a reset during the refresh');
    return problems;
  };

  const listUnknown = async () => {
    const problems = [], say = text => problems.push(text), sent = name => sentCalls.filter(c => c.name === L(name)).length;
    for (const kind of ['info', 'cob', 'file', 'withdraw', 'grant']) for (const answer of [null, refusal('not_appealable')]) {
      const name = 'a late ' + (answer ? 'refused ' : '') + 'preview (' + kind + ')', k = key[kind]();
      await start();
      await fill[kind]();
      const reply = await hold(CALL[kind] + '.preview', answer);
      await $('[data-action=preview][data-key="' + k + '"]').click();
      await reply.arrived;
      await unknownList();
      await watch(/tok-[a-z]+-/);
      reply.free();
      await page.waitForTimeout(400);
      const seen = await look();
      for (const text of await shown()) if (text !== LATE_PREVIEW[1]) say(name + ': it showed “' + text.slice(0, 90) + '”');
      if (seen.flows || !same(seen.alerts, [LATE_PREVIEW])) say(name + ': it shows ' + JSON.stringify([seen.flows, seen.alerts]));
      const before = sent(CALL[kind] + '.preview');
      if (!await $('[data-action=preview][data-key="' + k + '"]').count()) { await release(); continue; }
      await $('[data-action=preview][data-key="' + k + '"]').click();
      await page.waitForTimeout(200);
      if (sent(CALL[kind] + '.preview') !== before || !same((await look()).alerts, [['refresh_needed', PAUSED]])) say(name + ': a second preview was sent, or it shows ' + JSON.stringify((await look()).alerts));
      await release();
      if (answer) continue;
      await refresh();
      await preview(k).catch(() => say(name + ': after Refresh, no preview is possible'));
    }
    for (const kind of ['info', 'cob', 'file', 'withdraw', 'grant']) for (const works of kind === 'info' ? [true, false] : [true]) {
      const name = 'Confirm’s check (' + kind + '), and its refresh ' + (works ? 'works' : 'fails');
      await start();
      await prepare(kind);
      const call = CALL[kind] + '.confirm', mark = sent(call), version = await t.version(), reply = await hold(CALL[kind] + '.preview');
      await send(kind);
      await reply.arrived;
      await unknownList();
      if (!works) failing = 1;
      reply.free();
      await finished();
      await release();
      if (sent(call) !== mark || !same(await t.version(), version)) say(name + ': the change was sent');
      if (!same((await look()).alerts, [works ? ['not_checked', UNCHECKED] : ['refresh_needed', PAUSED]])) say(name + ': it shows ' + JSON.stringify((await look()).alerts));
      if (!works) {
        const calls = sentCalls.length;
        await send(kind);
        await page.waitForTimeout(250);
        if (sentCalls.length !== calls || !same((await look()).alerts, [['refresh_needed', PAUSED]])) say(name + ', a second click: ' + JSON.stringify([(await look()).alerts, sentCalls.length - calls]));
        await refresh();
      }
      if (sent(call) !== mark) continue;
      await send(kind);
      await $('[data-flash]').filter({ hasText: MADE[kind] }).waitFor({ timeout: 8000 }).catch(() => say(name + ': afterwards, the change isn’t possible'));
      await finished();
    }
    for (const works of [true, false]) {
      const name = 'Retry, and its refresh ' + (works ? 'works' : 'fails');
      await start();
      await prepare('statement');
      await during('statement', { answer: 'lost', knows: false });
      const first = sentCalls.filter(c => c.name === L('appeals.add_statement')).at(-1), mark = sent('appeals.add_statement'), reply = await hold('members.list');
      await click('retry-unknown');
      await reply.arrived;
      await unknownList();
      if (!works) failing = 1;
      reply.free();
      await finished();
      await release();
      const seen = await look();
      if (sent('appeals.add_statement') !== mark) say(name + ': the request was sent');
      if (seen.retry !== 1 || !same(seen.alerts.map(a => a[0]), [works ? 'not_checked' : 'refresh_needed']) || /nothing was/.test(JSON.stringify(seen.alerts))) say(name + ': it shows ' + JSON.stringify([seen.alerts, seen.retry]));
      if (sent('appeals.add_statement') !== mark) continue;
      if (!works) await refresh();
      await click('retry-unknown');
      await $('[data-flash]').filter({ hasText: 'had already gone through' }).waitFor({ timeout: 8000 }).catch(() => say(name + ': afterwards, Retry isn’t possible'));
      await finished();
      if (!same(sentCalls.filter(c => c.name === L('appeals.add_statement')).at(-1), first)) say(name + ': Retry did not send the stored request');
    }
    return problems;
  };

  const retryWords = async () => {
    await start();
    await prepare('statement');
    await during('statement', { answer: 'lost', knows: false });
    const said = (await look()).banner;
    return said.includes('so it may or may not have taken effect. ' + RETRY + ' Other changes wait until this is settled.') && !said.includes('which happened') ? [] : ['the banner says “' + said + '”'];
  };

  const messageAccess = async () => {
    const problems = [];
    const made = async kind => { await start(); await prepare(kind); await send(kind); await $('[data-flash]').filter({ hasText: MADE[kind] }).waitFor(); await t.settled(); };
    const declined = async (kind, code, answer = refusal(code)) => {
      await start();
      await prepare(kind);
      const reply = await hold(single(kind) ? CALL[kind] : CALL[kind] + '.confirm', answer);
      await send(kind);
      await reply.arrived;
      reply.free();
      await $('[role=alert][data-code=' + code + ']').filter({ hasText: /\S/ }).waitFor();
      await finished();
      await release();
    };
    const ends = [
      ['access ended', () => revoke(), 'grants.list'], ['reduced to view access', () => grant('view', 'gr-s1'), 'grants.list'],
      ['a tool is no longer offered', kind => { hidden = [single(kind) ? L(CALL[kind]) : L(CALL[kind] + '.confirm')]; }, 'members.list'],
      ['its records can no longer be read', kind => { hidden = [L({ info: 'claims.list', expedite: 'pa.list', statement: 'pa.list', grant: 'grants.list' }[kind])]; }, 'members.list']
    ];
    for (const kind of ['info', 'statement', 'grant']) for (const [name, end, then] of ends) {
      if (kind === 'grant' && name.startsWith('reduced')) continue;
      await made(kind);
      await end(kind);
      await failedRefresh(then);
      problems.push(...await inspect(kind + ' saved, then ' + name, {}));
    }
    for (const [name, end, then] of ends) {
      await declined('expedite', 'duplicate_request');
      await end('expedite');
      await failedRefresh(then);
      problems.push(...await inspect('expedite refused, then ' + name, {}));
    }
    const own = async kind => {
      await start();
      if (kind === 'saved') { await open('claim', 'cl-o1'); const k = 'info:' + stage.ask['cl-o1']; await $('[data-form="' + k + '"] [data-value=accident]').check(); await t.event('user.confirmed', { token: await preview(k), confirmed_by: 'm-1' }); await $('[data-flow="' + k + '"] [data-action=confirm]').click(); await $('[data-flash]').waitFor(); }
      else { await open('pa', 'pa-o1'); const reply = await hold('pa.request_expedite', refusal('expedite_not_allowed')); await click('expedite'); await reply.arrived; reply.free(); await $('[role=alert][data-code=expedite_not_allowed]').waitFor(); }
      await finished();
      await release();
    };
    for (const [name, end] of [['a policy change', () => load({ drop: ['claims.list', 'claims.get', 'pa.list', 'pa.get', 'appeals.list', 'appeals.get'] })], ['new data', fresh]]) for (const kind of ['saved', 'refused']) {
      await own(kind);
      await end();
      await failedRefresh('members.list', 2);
      problems.push(...await inspect('your own ' + kind + ' message, then ' + name, {}));
    }
    for (const kind of ['saved', 'refused']) {
      if (kind === 'saved') await made('statement');
      else await declined('expedite', 'duplicate_request');
      const on = async (where, expected) => { const seen = await look(); if ((seen.flash.length + seen.alerts.length === 1) !== expected) problems.push('a ' + kind + ' message, ' + where + ': the messages are ' + JSON.stringify([seen.flash, seen.alerts])); };
      await on('on its page', true);
      for (const section of SECTIONS) { await nav(section); await on(section, section === (kind === 'saved' ? 'appeals' : 'pas')); }
      await open('claim', 'cl-o1');
      await on('after another record was opened', false);
      await nav(kind === 'saved' ? 'appeals' : 'pas');
      await on('back on its list, after it was seen and another record was opened', false);
    }
    for (const kind of ['saved', 'refused']) {
      const name = 'a ' + kind + ' result that arrives after its page was left';
      await start();
      await open('appeal', 'ap-3');
      await $('[data-form="statement:ap-3"] [data-field=statement]').fill('Sent before leaving.');
      const reply = await hold('appeals.add_statement', kind === 'refused' ? refusal('invalid_state') : null);
      await click('add-statement');
      await reply.arrived;
      await $('.back').click();
      await nav('claims');
      reply.free();
      await finished();
      await release();
      const check = async (where, full) => {
        const seen = await look(), wanted = full ? [] : [AWAY[kind]];
        if (!same(seen.away, wanted) || (seen.flash.length + seen.alerts.length > 0) !== full) problems.push(name + ', ' + where + ': it shows ' + JSON.stringify([seen.flash, seen.alerts, seen.away]));
        if (!full && seen.status === 'Up to date') problems.push(name + ', ' + where + ': the status says “Up to date”');
      };
      await check('Claims', false);
      await open('claim', 'cl-o1');
      await check('another record', false);
      await nav('appeals');
      await check('its list', true);
      await open('appeal', stage.appeal['pa-s2']);
      const other = await look();
      if (other.away.length || other.flash.length || other.alerts.length) problems.push(name + ': after it was seen, another record of its section shows ' + JSON.stringify([other.flash, other.alerts, other.away]));
      await back();
      const after = await look();
      if (after.away.length || after.flash.length || after.alerts.length) problems.push(name + ': after it was seen, Claims shows ' + JSON.stringify([after.flash, after.alerts, after.away]));
    }
    await start();
    await prepare('expedite');
    const hidden2 = await hold('pa.request_expedite');
    await send('expedite');
    await hidden2.arrived;
    await nav('home');
    hidden2.free();
    await finished();
    await release();
    if (!same((await look()).away, [AWAY.saved])) problems.push('a result for Casey’s record on another page: Home shows ' + JSON.stringify((await look()).away));
    await revoke();
    await failedRefresh('grants.list');
    problems.push(...await inspect('a result that wasn’t seen, then access ended', { secret: stage.casey }));
    for (const there of [true, false]) for (const kind of ['saved', 'refused']) {
      if (kind === 'saved') await made('expedite');
      else await declined('expedite', 'duplicate_request');
      const name = 'a ' + kind + ' message and a reset ' + (there ? 'with' : 'without') + ' its record', text = kind === 'saved' ? MADE.expedite : 'duplicate_request';
      if (there) await load({ data: kind === 'saved' ? (await t.snapshot()).data : stage.data });
      else await fresh();
      await failedRefresh('members.list', 2);
      const before = await look();
      if (before.flash.length || before.alerts.length || before.all.includes(text)) problems.push(name + ': it shows before the new data has loaded');
      await refresh();
      const after = await look();
      if (JSON.stringify([after.flash, after.alerts]).includes(text) !== there) problems.push(name + ': after the new data has loaded, the messages are ' + JSON.stringify([after.flash, after.alerts]));
    }
    for (const kind of ['saved', 'refused']) for (const earlier of [false, true]) {
      const name = 'your own ' + kind + ' message and a reset ' + (earlier ? 'between two failed Refreshes' : 'with a slow Refresh'), there = seen => seen.flash.length + seen.alerts.length;
      await own(kind);
      if (earlier) await failedRefresh('grants.list');
      await load({ data: (await t.snapshot()).data });
      let slow = null;
      if (earlier) await failedRefresh('members.list', 2);
      else { slow = await hold('grants.list'); await press(); await slow.arrived; await page.waitForTimeout(200); }
      const before = await look();
      if (there(before) || /See the message/.test(before.status)) problems.push(name + ': before the new data has loaded, it shows ' + JSON.stringify([before.flash, before.alerts, before.status]));
      if (slow) { slow.free(); await t.settled(); await release(); } else await refresh();
      const after = await look();
      if (there(after) !== 1) problems.push(name + ': after the new data has loaded, it shows ' + JSON.stringify([after.flash, after.alerts]));
    }
    const listed = { info: 'claims.list', cob: 'plan.get', file: 'appeals.list', withdraw: 'appeals.list', grant: 'grants.list', statement: 'appeals.list', expedite: 'pa.list' };
    for (const kind of Object.keys(listed)) for (const how of ['its list tool ended', 'a reset to data without it']) {
      await made(kind);
      if (how.startsWith('its')) { hidden = [L(listed[kind])]; await failedRefresh('members.list'); }
      else { await load(); await refresh(); }
      for (const back of [false, true]) {
        if (back && await $('.back').isVisible()) { await $('.back').click(); await t.idle(); }
        if ((await look()).flash.length) problems.push(kind + ' saved, then ' + how + ': it still says ' + JSON.stringify((await look()).flash));
      }
    }
    for (const [kind, drop, text] of [['file', ['appeals.list', 'appeals.get'], 'Appeal filed.'], ['grant', ['grants.list'], 'Your access change was saved.']]) {
      await start('act', { drop });
      await prepare(kind);
      await send(kind);
      await $('[data-flash]').waitFor({ timeout: 8000 }).catch(() => {});
      await finished();
      if (!same((await look()).flash, [text])) problems.push(kind + ' without ' + drop[0] + ': it says ' + JSON.stringify((await look()).flash));
      await load({ drop });
      await refresh();
      if ((await look()).flash.length) problems.push(kind + ' without ' + drop[0] + ', after a reset: it still says ' + JSON.stringify((await look()).flash));
    }
    for (const way of ['change', 'revoke']) {
      await start();
      await t.event('grant.changed', { grant_id: 'gr-r1', member_id: 'm-3', grantor_id: 'm-1', grantee_id: CASEY, scope: 'act', expires_at: null, status: 'active' });
      await refresh();
      await nav('household');
      const k = (way === 'change' ? 'grant' : 'revoke') + ':gr-r1';
      await $('[data-action=' + way + '-grant][data-grant=gr-r1]').click();
      if (way === 'change') { await $('[data-form="' + k + '"] [data-value=view]').check(); await $('[data-action=preview][data-key="' + k + '"]').click(); }
      await $('[data-flow="' + k + '"]').waitFor();
      await t.settled();
      await t.event('user.confirmed', { token: await $('[data-flow="' + k + '"] [data-token]').getAttribute('data-token'), confirmed_by: 'm-1' });
      await $('[data-flow="' + k + '"] [data-action=confirm]').click();
      await $('[data-flash]').filter({ hasText: 'Casey Hale' }).waitFor({ timeout: 8000 }).catch(() => problems.push(way + ': the message does not name the person'));
      await finished();
      await revoke();
      await failedRefresh('grants.list');
      problems.push(...await inspect('the message of a ' + way + ', then the access to the person it names ended', { secret: stage.casey }));
    }
    await start();
    await prepare('expedite');
    await during('expedite', { answer: 'lost', knows: false });
    await open('appeal', 'ap-3');
    await $('[data-form="statement:ap-3"] [data-field=statement]').fill('Another change.');
    await click('add-statement');
    if (!(await look()).alerts.some(a => a[0] === 'unanswered' && a[1].includes('OZEMPIC (semaglutide) 1 mg'))) problems.push('a change while another one is unanswered: it shows ' + JSON.stringify((await look()).alerts));
    await revoke();
    await failedRefresh('grants.list');
    problems.push(...await inspect('a change while another one is unanswered, then access ended', { secret: stage.casey, banner: UNSURE.gone }));
    await start();
    await open('appeal', 'ap-3');
    const declinedPreview = await hold('appeals.withdraw.preview', refusal('invalid_state'));
    await $('[data-action=preview][data-key="withdraw:ap-3"]').click();
    await declinedPreview.arrived;
    declinedPreview.free();
    await $('[role=alert][data-code=invalid_state]').waitFor();
    await release();
    hidden = [L('appeals.withdraw.confirm')];
    await refresh();
    problems.push(...await inspect('a refused withdrawal preview, then its tool ended', {}));
    for (const code of ['not_authorized', 'stale_version']) {
      await start();
      await open('pa', 'pa-o1');
      await $('[data-form="expedite:pa-o1"] [data-field=reason]').fill('A reason.');
      const reply = await hold('pa.request_expedite', refusal(code));
      await click('expedite');
      await reply.arrived;
      reply.free();
      await $('[role=alert][data-code=' + code + ']').waitFor();
      await finished();
      await release();
      await fresh();
      await refresh();
      const seen = await look();
      if (seen.alerts.length !== 1 || seen.alerts[0][0] !== code || /Casey|pa-/.test(seen.alerts[0][1])) problems.push(code + ' must stay after a reset and name nothing, but the refusals are ' + JSON.stringify(seen.alerts));
    }
    return problems;
  };

  const counts = async () => {
    const total = {};
    for (const section of SECTIONS) {
      await nav(section);
      const seen = await page.evaluate(() => Object.fromEntries(Object.entries({ claims: '[data-claim-id]', pas: '[data-pa-id]', appeals: '[data-appeal-id]', members: '[data-member-row]', grants: '[data-grant-id]', amounts: '[data-accumulator]', plans: '[data-plan]', family: '[data-family=true]' }).map(([k, selector]) => [k, document.querySelectorAll(selector).length])));
      for (const [k, n] of Object.entries(seen)) total[k] = (total[k] || 0) + n;
    }
    return total;
  };

  const accessEnded = async () => {
    const problems = [], secret = stage.casey;
    const ready = async () => { await start(); const before = await counts(); await prepare('file'); await refresh(); return before; };
    for (const [name, fail] of [['the tool list', () => failedRefresh()], ['the first member list', () => failedRefresh('members.list')]]) {
      const before = await ready();
      await revoke();
      await fail();
      const seen = await look();
      if (!seen.unloaded.includes(NOT_LOADED)) problems.push(name + ' could not be read: the page does not say that access may have changed');
      if (!seen.flows || !seen.all.includes('A private draft.') || !await $('[data-pa=pa-5]').count() || !same(await counts(), before)) problems.push(name + ' could not be read: something was removed');
      await refresh();
      if ((await look()).unloaded.length) problems.push(name + ': the sentence stays after a successful Refresh');
      problems.push(...await inspect(name + ' could not be read, then a Refresh', { secret }));
    }
    const everything = /Jordan|Riley|data-(?:claim|pa|appeal|grant)(?:-id)?=|data-member-row|data-accumulator|data-family="true"|data-token|A private draft|\d (?:claims? )?waiting for answers|\d open|data-count=|data-card=|data-result=/;
    for (const [name, end] of [['not offered', () => load({ drop: ['members.list'] })], ['denied by Larkfield', () => load({ constraints: { [L('members.list')]: { ids: ['nobody'] } } })], ['left out of a successful list', () => { hidden = [L('members.list')]; }]]) {
      await ready();
      await end();
      await press();
      await $('#status[data-error=true]').waitFor();
      await t.settled();
      const before = await look();
      if (everything.test(before.all) || secret.test(before.all)) problems.push('members.list ' + name + ': at once, “' + (before.all.match(everything) || before.all.match(secret))[0] + '” is still there');
      for (const section of SECTIONS) {
        await nav(section);
        const seen = await look(), found = seen.all.match(everything) || seen.all.match(secret);
        if (found) problems.push('members.list ' + name + ', ' + section + ': “' + found[0] + '” is still there');
        if (section === 'plan' && !/Deductible, per person\s+\$[\d,]+\.\d\d[\s\S]*Out-of-pocket maximum, per person\s+\$[\d,]+\.\d\d/.test(await $('[data-plan]').innerText())) problems.push('members.list ' + name + ': the plan’s limits are gone');
      }
      await page.reload();
      await t.settled();
      const again = await look();
      if (everything.test(again.all) || secret.test(again.all)) problems.push('members.list ' + name + ': a reload shows something');
    }
    for (const [part, tool, empty, text] of [
      ['claims', 'claims.list', ['claims'], /MORRISTOWN|RADIOLOGISTS|ORTHOPAEDIC|cl-/], ['pas', 'pa.list', ['pas'], /data-pa=|pa-5|pa-s1|OZEMPIC \(semaglutide\) 1 mg/], ['appeals', 'appeals.list', ['appeals'], /statement:|withdraw:|data-appeal=/],
      ['grants', 'grants.list', ['grants'], /data-grant-state/], ['plans', 'plan.get', ['amounts', 'plans', 'family'], /\$8,200\.00|data-coverage/]
    ]) for (const how of ['left out of a successful list', 'denied by Larkfield', 'new data and policy']) {
      const before = await ready();
      if (how.startsWith('left')) { hidden = [L(tool)]; await failedRefresh('members.list', 2); }
      else if (how.startsWith('denied')) { await page.route('**/api/call', async route => route.request().postDataJSON().name === L(tool) ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'permission_denied', message: 'Denied.', applied: false, version: await t.version() }) }) : route.fallback()); await refresh(); }
      else { await load({ drop: [tool] }); await failedRefresh('members.list', 2); }
      const after = await counts();
      for (const k of empty) if (after[k] || !before[k]) problems.push(tool + ' ' + how + ': ' + k + ' went from ' + before[k] + ' to ' + after[k]);
      for (const k of ['claims', 'pas', 'appeals', 'members', 'grants', 'plans']) if (!empty.includes(k) && after[k] < (k === 'plans' ? 1 : before[k])) problems.push(tool + ' ' + how + ': ' + k + ' went from ' + before[k] + ' to ' + after[k] + ', but must stay');
      for (const section of SECTIONS) { await nav(section); const found = (await look()).all.match(text); if (found && !(part === 'appeals' && /statement:|withdraw:/.test(found[0]) === false)) problems.push(tool + ' ' + how + ', ' + section + ': “' + found[0] + '” is still there'); }
      await release();
    }
    for (const [tool, kind, id, facts] of [
      ['claims.list', 'appeal', 'ap-3', /THERAPY PLUS|Physical therapy session|Line \d|data-target/], ['pa.list', 'appeal', stage.appeal['pa-s2'], /OZEMPIC|SUMMIT MEDICAL|data-target/],
      ['appeals.list', 'claim', 'cl-14', /Under review|Filed [A-Z]/], ['appeals.list', 'pa', 'pa-s2', /Under review|Filed [A-Z]/]
    ]) for (const how of ['left out of a successful list', 'denied by Larkfield']) {
      await start();
      await open(kind, id);
      if (!facts.test((await look()).all)) problems.push(tool + ' ' + how + ', ' + kind + ' page: it never showed the other list’s facts, so this proves nothing');
      if (how.startsWith('left')) { hidden = [L(tool)]; await failedRefresh('members.list', 2); }
      else { await page.route('**/api/call', async route => route.request().postDataJSON().name === L(tool) ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'permission_denied', message: 'Denied.', applied: false, version: await t.version() }) }) : route.fallback()); await refresh(); }
      if (!await $('[data-' + kind + '="' + id + '"]').count()) problems.push(tool + ' ' + how + ': the ' + kind + ' page closed, so this proves nothing');
      const found = (await look()).all.match(facts);
      if (found) problems.push(tool + ' ' + how + ', with the ' + kind + ' page open: “' + found[0] + '” is still there');
      await release();
    }
    for (const [tool, kind, id] of [['claims.get', 'claim', 'cl-s1'], ['pa.get', 'pa', 'pa-5'], ['appeals.get', 'appeal', stage.appeal['pa-s2']]]) for (const how of ['left out', 'denied']) {
      await start();
      const before = await counts();
      await open(kind, id);
      if (how === 'left out') { hidden = [L(tool)]; await failedRefresh('members.list', 2); }
      else { await page.route('**/api/call', async route => route.request().postDataJSON().name === L(tool) ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'permission_denied', message: 'Denied.', applied: false, version: await t.version() }) }) : route.fallback()); await refresh(); await release(); }
      if (await $('[data-' + kind + '="' + id + '"]').count() || !await $('.page [data-unavailable]').count()) problems.push(tool + ' ' + how + ': the record’s page must only say that it is not available');
      const after = await counts();
      if (after.claims !== before.claims || after.pas !== before.pas || after.appeals !== before.appeals) problems.push(tool + ' ' + how + ': the lists changed');
    }
    const tokens = async () => {
      const args = { info: { claim_id: 'cl-s1', line_id: 'ln-1', answer: 'accident' }, cob: { member_id: CASEY, plan_year: 2027, answer: 'none' }, file: { target_type: 'pa', target_id: 'pa-5', statement: 'Please review.', expedited: false, urgency_attested: false }, withdraw: { appeal_id: stage.appeal['pa-s2'] }, grant: { action: 'grant', member_id: 'm-3', grantee_id: CASEY, scope: 'view' } };
      const out = {};
      for (const [kind, x] of Object.entries(args)) { out[kind] = (await t.agent(CALL[kind] + '.preview', x)).preview.token; await t.event('user.confirmed', { token: out[kind], confirmed_by: 'm-1' }); }
      await refresh();
      return out;
    };
    await start();
    const codes = await tokens(), places = { info: () => open('claim', 'cl-s1'), cob: async () => { await nav('plan'); await $('[data-plan-year="2027"]').click(); }, file: () => open('pa', 'pa-5'), withdraw: () => open('appeal', stage.appeal['pa-s2']), grant: () => nav('household') };
    const approvals = async (name, gone) => {
      await nav('household');
      for (const [kind, token] of Object.entries(codes)) if ((await $('[data-orphan="' + token + '"]').count() === 1) === gone.includes(kind)) problems.push(name + ': in Family access, the approval of ' + kind + ' is ' + (gone.includes(kind) ? 'still there' : 'gone'));
      for (const kind of gone) { await places[kind](); if ((await look()).all.includes(codes[kind])) problems.push(name + ': the page of its record still shows the approval of ' + kind); }
    };
    await approvals('with every tool', []);
    for (const kind of Object.keys(codes)) for (const part of ['preview', 'confirm']) {
      await nav('household');
      hidden = [L(CALL[kind] + '.' + part)];
      await failedRefresh('members.list');
      await approvals(CALL[kind] + '.' + part + ' ended', [kind]);
      hidden = [];
      await nav('home');
      await refresh();
    }
    await approvals('with every tool again', []);
    await grant('view', 'gr-s1');
    await failedRefresh('grants.list');
    await approvals('reduced to view access', ['info', 'cob', 'file', 'withdraw']);
    for (const [where, tool, place, key] of [['a record', 'appeals.withdraw.preview', () => open('appeal', 'ap-3'), 'withdraw:ap-3'], ['Family access', 'grants.change.preview', async () => { await nav('household'); await $('[data-form=give] [data-field=member_id]').selectOption('m-3'); await $('[data-form=give] [data-field=grantee]').selectOption(CASEY); }, 'give']]) {
    await start();
    await place();
    let letGo, waiting = null;
    const asked = new Promise(resolve => { waiting = resolve; }), go = new Promise(resolve => { letGo = resolve; });
    const early = async route => { if (route.request().postDataJSON().name !== L(tool)) return route.fallback(); waiting(); await go; return route.fallback(); };
    await page.route('**/api/call', early);
    await $('[data-action=preview][data-key="' + key + '"]').click();
    await asked;
    const reading = await hold('plan.get', null, null, 3);
    await press();
    await reading.arrived;
    hidden = [L('claims.list'), L('claims.get'), L(tool)];
    letGo();
    await $('[role=alert][data-code=not_permitted]').waitFor({ timeout: 8000 }).catch(() => problems.push(where + ': a preview whose tool ended does not say so'));
    await watch(/THERAPY PLUS|SUMMIT MEDICAL|waiting for answers/);
    reading.free();
    await t.settled();
    await page.unroute('**/api/call', early);
    if ((await shown()).some(text => text.startsWith('private'))) problems.push(where + ': claims.list ended during a Refresh that had already read it: its claims came back');
    await nav('claims');
    if (await $('[data-claim-id]').count() || !await $('[data-unavailable]').count()) problems.push(where + ': claims.list ended during a Refresh: the list came back');
    }
    await start();
    await revoke();
    await failedRefresh('grants.list');
    await nav('home');
    const pending = (await t.agent('claims.list')).claims.filter(c => c.status === 'pending_info').length, opened = (list, states) => list.filter(x => states.includes(x.status)).length;
    const wanted = { claims: (await t.agent('claims.list')).claims.length, waiting: pending, pas: opened((await t.agent('pa.list')).pas, ['pending', 'info_requested']), appeals: opened((await t.agent('appeals.list')).appeals, ['under_review', 'info_requested']) };
    const home = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-home] [data-count]')].map(n => [n.dataset.count, Number(n.textContent)])));
    if (!same(Object.entries(home).sort(), Object.entries(wanted).sort())) problems.push('access ended, failed Refresh: Home counts ' + JSON.stringify(home) + ', but Larkfield shows ' + JSON.stringify([wanted, pending]));
    for (const scope of ['act', 'view']) {
      await start(scope);
      await open('pa', 'pa-5');
      const k = 'file:pa:pa-5';
      if (scope === 'act') { await $('[data-form="' + k + '"] [data-field=statement]').fill('A private draft.'); await t.event('user.confirmed', { token: await preview(k), confirmed_by: 'm-1' }); await refresh(); }
      hidden = [L('appeals.file.confirm')];
      await failedRefresh('members.list', 2);
      const seen = await look();
      if (seen.flows || /A private draft|Approved .* It can be used/.test(seen.all) || await $('[data-form="' + k + '"]').count() || !await $('[data-pa=pa-5]').count()) problems.push('a removed write tool, ' + scope + ' access: the record must stay without its form, preview and approval');
    }
    for (const [name, end] of [['access that expires', async () => { await t.advance('2027-01-08T02:00:00-05:00'); }], ['a reset', async () => { const r = await t.infra.call('env.reset', { expected_version: await t.version() }); if (r.status !== 'ready') throw Error(JSON.stringify(r)); await revoke(); }], ['new data', async () => load({ data: { grants: stage.data.grants.filter(g => g.grant_id !== 'gr-s1') } })]]) {
      await start();
      if (name.startsWith('access')) { await revoke(); await grant('act', 'gr-exp', '2027-01-08T01:00:00-05:00'); await refresh(); }
      await prepare('file');
      await refresh();
      await end();
      await failedRefresh('members.list', 2);
      problems.push(...await inspect(name + ', with a failed refresh', { secret }));
    }
    return problems;
  };

  const draftAccess = async () => {
    const problems = [];
    const drafts = ['file', 'statement', 'expedite', 'info', 'cob'];
    const kept = async kind => { const where = { file: ['pa', 'pa-5'], statement: ['appeal', stage.appeal['pa-s2']], expedite: ['pa', 'pa-s1'], info: ['claim', 'cl-s1'], cob: ['claim', 'cl-s1'] }[kind]; await open(...where); const seen = await look(); return seen.all.includes('A private draft.') || (['info', 'cob'].includes(kind) && await $('[data-form] input[type=radio]:checked').count() > 0); };
    for (const kind of drafts) for (const reduce of kind === 'file' || kind === 'info' ? [true, false] : [false]) {
      await start();
      await fill[kind]();
      await (reduce ? grant('view', 'gr-s1') : revoke());
      await failedRefresh('members.list', 2);
      await grant('act', reduce ? 'gr-s1' : undefined);
      await refresh();
      if (await kept(kind)) problems.push(kind + ': the draft came back with new access after ' + (reduce ? 'view access' : 'access ended'));
    }
    for (const [name, tools] of [['preview', 'appeals.file.preview'], ['write', 'appeals.file.confirm']]) {
      await start();
      await fill.file();
      hidden = [L(tools)];
      await failedRefresh('members.list');
      hidden = [];
      await refresh();
      if (await kept('file')) problems.push('the draft came back after the ' + name + ' tool was removed and offered again');
    }
    const k = 'statement:ap-3', text = 'A draft that must stay.';
    for (const [name, setup, want] of [
      ['the next list has the tool', () => { failing = 1; }, { draft: text, alert: ['not_checked', UNCHECKED] }],
      ['the next lists fail', () => { failing = 3; }, { draft: text, alert: ['refresh_needed', PAUSED] }],
      ['the next list lacks the tool', () => load({ drop: ['appeals.add_statement'] }), { draft: null, alert: ['not_permitted', POLICY] }]
    ]) {
      await start();
      await open('appeal', 'ap-3');
      await $('[data-form="' + k + '"] textarea').fill(text);
      const before = sentCalls.length;
      await setup();
      await click('add-statement');
      await finished();
      const draft = await page.evaluate(form => document.querySelector('[data-form="' + form + '"] textarea')?.value ?? null, k), seen = await look();
      if (draft !== want.draft) problems.push(name + ': the draft is ' + JSON.stringify(draft));
      if (!same(seen.alerts, [want.alert]) || (want.draft === null && seen.all.includes(text))) problems.push(name + ': the refusals are ' + JSON.stringify(seen.alerts));
      if (sentCalls.slice(before).filter(c => c.name === L('appeals.add_statement')).length !== 1) problems.push(name + ': the page sent the change more than once');
      if (name.endsWith('fail')) {
        const mark = sentCalls.length;
        if (!await $('[data-action=add-statement]').count()) { problems.push(name + ': the form is gone although the page could not read the list'); continue; }
        await click('add-statement');
        await finished();
        if (sentCalls.length !== mark || !same((await look()).alerts, [want.alert])) problems.push(name + ': the page must send nothing new until a list succeeds');
        failing = 0;
        await refresh();
        await click('add-statement');
        await $('[data-flash]').filter({ hasText: 'Statement added' }).waitFor({ timeout: 8000 }).catch(() => problems.push(name + ': after a successful Refresh the change must be possible'));
        await finished();
      }
    }
    await start();
    await prepare('file', false);
    failing = 1;
    const reply = await hold('members.list');
    reply.free();
    await press();
    await t.settled();
    await release();
    if (!await $('[data-flow="file:pa:pa-5"]').count()) problems.push('a read that the Host refused because its own list failed removed a preview');
    return problems;
  };

  const lateRecord = async () => {
    const problems = [];
    for (const [kind, call, id] of [['claim', 'claims.get', 'cl-s1'], ['pa', 'pa.get', 'pa-5'], ['appeal', 'appeals.get', stage.appeal['pa-s2']]]) {
      const secret = { claim: /LATE-PROVIDER/, pa: /LATE-SERVICE/, appeal: /LATE-STATEMENT/ }[kind];
      const mark = body => { const r = structuredClone(body); if (kind === 'claim') r.claim.provider.name = 'LATE-PROVIDER'; if (kind === 'pa') r.pa.service.description = 'LATE-SERVICE'; if (kind === 'appeal') r.appeal.statements[0].text = 'LATE-STATEMENT'; return r; };
      for (const again of [null, 'view']) for (const noPlan of [false, true]) {
        await start();
        if (noPlan) { hidden = [L('plan.get')]; await refresh(); }
        let body = null, free;
        const freed = new Promise(resolve => { free = resolve; });
        await nav(LISTS[kind]);
        await page.route('**/api/call', async route => {
          const p = route.request().postDataJSON();
          if (body || p.name !== L(call)) return route.fallback();
          const response = await route.fetch();
          body = mark(await response.json());
          await freed;
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
        });
        await $('[data-' + kind + '-id="' + id + '"]').click();
        for (let i = 0; i < 200 && !body; i++) await page.waitForTimeout(25);
        if (await $('.page').innerText() !== 'Loading…' || stage.casey.test((await look()).all)) problems.push(kind + ': before the reply, the page shows more than “Loading…”');
        await revoke();
        if (again) {
          await search('zz');
          await $('[data-' + kind + '-id="' + id + '"]').waitFor({ state: 'detached' });
          await t.idle();
          await grant(again);
          await search('');
          await $('[data-' + kind + '-id="' + id + '"]').waitFor();
          await t.idle();
          await open(kind, id);
        }
        await watch(new RegExp(secret.source));
        free();
        await page.waitForTimeout(600);
        await finished();
        await release();
        const name = kind + (again ? ', access ended and given again' : ', a reply before Refresh') + (noPlan ? ', without plan.get' : ''), seen = await look();
        for (const text of await shown()) if (text.startsWith('private')) problems.push(name + ': the old reply was shown for a moment');
        if (secret.test(seen.all)) problems.push(name + ': the old reply is shown');
        if (!again && stage.casey.test(seen.all)) problems.push(name + ': “' + seen.all.match(stage.casey)[0] + '” is still there');
      }
    }
    return problems;
  };

  const contrast = (a, b) => { const lum = c => { const [r, g, l] = c.match(/[\d.]+/g).map(Number).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * l; }; const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const focused = p => p.evaluate(() => {
    const n = document.activeElement, r = n.getBoundingClientRect(), bar = document.querySelector('nav').getBoundingClientRect(), style = getComputedStyle(n);
    const pad = getComputedStyle(document.documentElement), inNav = !!n.closest('nav'), fits = r.height <= innerHeight - parseFloat(pad.scrollPaddingTop) - parseFloat(pad.scrollPaddingBottom);
    return { name: n === document.body ? null : (n.getAttribute('aria-label') || n.textContent.trim() || n.tagName).slice(0, 40), hidden: !r.width || !r.height, covered: !inNav && fits && (r.bottom > bar.top + 1 || r.top < -1), band: !!n.closest('.collection-head,.toolbar,.hero,nav') && !n.closest('.years'), outline: style.outlineStyle === 'none' ? null : style.outlineColor, width: parseFloat(style.outlineWidth) };
  });
  const frame = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const styles = await page.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map(n => n.getAttribute('href')));
    if (!same(styles, ['/style.css']) || await page.evaluate(() => document.querySelectorAll('[style], style').length)) say('styles: ' + JSON.stringify(styles));
    if (await page.evaluate(() => document.body.dataset.section) !== 'home') say('Home does not open first');
    const claims = (await t.agent('claims.list')).claims, pas = (await t.agent('pa.list')).pas, appeals = (await t.agent('appeals.list')).appeals, isOpen = x => ['pending', 'info_requested', 'under_review'].includes(x.status);
    const waiting = claims.filter(c => c.status === 'pending_info').length, home = await $('[data-home]').innerText();
    for (const text of ['Jordan Hale', (await t.agent('plan.get')).plan.name, waiting + ' claims waiting for answers', 'Plan details']) if (!home.includes(text)) say('Home does not show “' + text + '”');
    for (const [section, n] of [['pas', pas.filter(isOpen).length], ['appeals', appeals.filter(isOpen).length]]) if (await $('[data-home] [data-goto=' + section + ']').innerText().then(x => x.replace(/\s+/g, ' ')).catch(() => '') !== (section === 'pas' ? 'Prior authorizations' : 'Appeals') + ' Open ' + n) say('Home’s ' + section + ' tile does not say “Open ' + n + '”');
    const titles = { home: ['Home', null], plan: ['Plan & costs', null], claims: ['Claims', 'Back to Menu'], appeals: ['Appeals', 'Back to Menu'], menu: ['Menu', null], pas: ['Prior authorizations', 'Back to Menu'], household: ['Family access', 'Back to Menu'], cards: ['Member cards', 'Back to Menu'] };
    const see = async (name, title, label) => {
      const seen = await page.evaluate(() => {
        const bar = document.querySelector('nav').getBoundingClientRect(), back = document.querySelector('.back');
        const known = '.record,.actions button,.detail button,.quick-action';
        return { tabs: [...document.querySelectorAll('nav button')].map(b => [...b.children].slice(1).map(n => n.textContent).join('') + (b.querySelector('svg path') ? '' : ' (no icon)')), current: [...document.querySelectorAll('nav [aria-current=page]')].map(b => b.dataset.section),
          title: document.querySelector('.section-title').textContent, back: back.hidden ? null : back.getAttribute('aria-label'), bar: Math.abs(bar.bottom - innerHeight) < 1 && bar.left <= 0 && Math.round(bar.right) >= document.documentElement.clientWidth,
          parts: (document.querySelector('#records').childNodes.length ? 1 : 0) + (document.querySelector('.page') ? 1 : 0), unknown: [...document.querySelectorAll('#records button, .messages button')].filter(b => !b.matches(known)).length, stuck: document.querySelectorAll('#app button:disabled').length,
          column: [...document.querySelectorAll('.column')].map(n => n.getBoundingClientRect()).filter(r => r.width > 752 || Math.abs(r.left + r.right - document.documentElement.clientWidth) > 1).length, wide: document.documentElement.scrollWidth > innerWidth };
      });
      const tab = name.split(' ')[0], want = { tabs: ['Home', 'Plan', 'Menu'], current: [MENU.includes(tab) ? 'menu' : tab], title, back: label, bar: true, parts: 1, unknown: 0, stuck: 0, column: 0, wide: false };
      for (const k of Object.keys(want)) if (!same(seen[k], want[k])) say(name + ', ' + k + ': ' + JSON.stringify(seen[k]));
    };
    for (const section of SECTIONS) { await nav(section); await see(section, ...titles[section]); await refresh(); await see(section + ' after Refresh', ...titles[section]); }
    for (const [kind, id, title] of [['claim', 'cl-o1', 'Claim'], ['pa', 'pa-o2', 'Prior authorization'], ['appeal', 'ap-3', 'Appeal']]) { await open(kind, id); await see(LISTS[kind] + ' record', title, 'Back to ' + titles[LISTS[kind]][0]); await failedRefresh(); await see(LISTS[kind] + ' record after a failed Refresh', title, 'Back to ' + titles[LISTS[kind]][0]); }
    for (const call of [null, 'members.list']) {
      await nav('claims');
      await failedRefresh(call);
      const reply = await hold('members.list');
      await $('[data-claim-id=cl-o1]').click();
      await reply.arrived;
      if (await $('.page').innerText() !== 'Loading…') say('a record opened after a failed Refresh first says “' + await $('.page').innerText() + '”');
      await page.route('**/api/call', route => route.request().postDataJSON().name === L('claims.get') ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'MCP request timed out' }) }) : route.fallback());
      reply.free();
      await t.settled();
      for (let again = 0; again < 2; again++) {
        if (!(await $('.page').innerText()).startsWith('Not loaded')) say('a record that cannot be read says “' + await $('.page').innerText() + '”');
        await back();
        await $('[data-claim-id=cl-o1]').click();
        await page.waitForTimeout(150);
        await t.settled();
      }
      await release();
      await refresh();
      if (!await $('[data-claim=cl-o1]').count()) say('Refresh does not load the open record');
    }
    await prepare('statement');
    await during('statement', { answer: 'lost', knows: false });
    await see('appeals record', 'Appeal', 'Back to Appeals');
    const slow = await hold('members.list');
    await press();
    await slow.arrived;
    if (!await $('[data-action=retry-unknown]').isDisabled()) say('Retry is enabled during a refresh');
    slow.free();
    await t.settled();
    await release();
    if (await $('[data-action=retry-unknown]').isDisabled()) say('Retry stays disabled after a refresh');
    await click('dismiss-unknown');
    for (const go of [() => nav('home'), () => nav('claims'), () => nav('plan'), () => open('claim', 'cl-o1')]) {
      await go();
      await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
      const band = await page.evaluate(() => getComputedStyle(document.querySelector('.band')).backgroundColor);
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        const at = await focused(page);
        if (at.name && at.band && (!at.outline || at.width < 2 || contrast(at.outline, band) < 3)) say('the focus outline of “' + at.name + '” is ' + at.outline + ' on ' + band);
      }
      await $('.section-title').focus();
      const at = await focused(page);
      if (!at.outline || contrast(at.outline, band) < 3) say('the title’s focus outline is ' + at.outline);
    }
    return problems;
  };

  const backAccess = async () => {
    const problems = [], say = text => problems.push(text), appeal = stage.appeal['pa-s2'];
    const label = () => $('.back').getAttribute('aria-label');
    const focus = () => page.evaluate(() => { const n = document.activeElement; return n === document.body ? 'body' : n.closest('.record')?.dataset.record || n.dataset.goto || n.className || n.tagName; });
    const linked = async () => { await start(); await nav('home'); await $('[data-goto=pas]').click(); await t.idle(); await $('[data-pa-id=pa-s2]').click(); await $('[data-pa=pa-s2]').waitFor(); await t.settled(); await $('[data-appeal-link="' + appeal + '"]').click(); await $('[data-appeal="' + appeal + '"]').waitFor(); await t.settled(); };
    await linked();
    if (await label() !== 'Back to the prior authorization') say('from the linked appeal, Back says “' + await label() + '”');
    if (await focus() !== 'H2') say('an opened record: the focus is on ' + await focus());
    await back();
    if (!await $('[data-pa=pa-s2]').count() || await focus() !== 'H2') say('Back to a record: the focus is on ' + await focus());
    await back();
    if (!await $('[data-list=pas]').count() || await focus() !== 'pa-s2') say('Back to a list: the focus is on ' + await focus());
    await back();
    if (!await $('[data-home]').count() || await focus() !== 'pas') say('Back to Home: the focus is on ' + await focus());
    for (const again of [false, true]) for (const end of [() => failedRefresh('grants.list'), () => refresh()]) {
      await linked();
      await revoke();
      await end();
      const name = 'a linked record whose access ended' + (again ? ' and was given back' : '');
      if (!await $('[data-list=appeals]').count() || await focus() === 'body') say(name + ': the list is not open, or the focus is on ' + await focus());
      if (stage.casey.test((await look()).all)) say(name + ': “' + (await look()).all.match(stage.casey)[0] + '” is still there');
      if (await label() !== 'Back to Prior authorizations') say(name + ': Back says “' + await label() + '”');
      if (stage.casey.test(await page.evaluate(() => JSON.stringify(history.state) + location.href))) say(name + ': the current history entry still names the record');
      if (again) { await grant('act'); await refresh(); }
      const mark = sentCalls.length;
      await back();
      if (!await $('[data-list=pas]').count() || await $('.page').count() || await focus() === 'body') say(name + ': Back does not open the list, or the focus is on ' + await focus());
      if (sentCalls.slice(mark).some(c => c.name === L('pa.get'))) say(name + ': Back read the record again');
      if (!again && stage.casey.test((await look()).all)) say(name + ', after Back: “' + (await look()).all.match(stage.casey)[0] + '” is shown');
    }
    await linked();
    const kept = await page.evaluate(() => ({ storage: JSON.stringify([{ ...sessionStorage }, { ...localStorage }]), state: history.state, address: location.href }));
    if (/pa-s2|ap-\d/.test(kept.storage)) say('the browser storage keeps ' + kept.storage);
    const pairs = !!kept.state && Object.keys(kept.state).join() === 'trail' && Array.isArray(kept.state.trail) && kept.state.trail.every(x => !!x && Object.keys(x).sort().join() === 'id,section' && SECTIONS.includes(x.section) && (x.id === null || /^[a-z]{2}-[a-z0-9]+$/.test(x.id)));
    if (!pairs || !/^http:\/\/127\.0\.0\.1:\d+\/#\/[a-z-]+(\/[a-z]{2}-[a-z0-9]+)?(\?[a-z]+=[a-z0-9_]+)?$/.test(kept.address)) say('the browser keeps more than sections and record IDs: ' + JSON.stringify(kept));
    const where = () => page.evaluate(() => ({ hash: location.hash, list: document.body.dataset.section || null, page: !!document.querySelector('.page'), tab: document.querySelector('[data-list] [data-tab][aria-pressed=true]')?.dataset.tab || null, member: document.querySelector('[data-field=member-filter]')?.value ?? null, box: document.querySelector('.toolbar input[type=search]')?.value ?? null, state: JSON.stringify(history.state) }));
    const cl = (await t.agent('claims.get', { claim_id: 'cl-s1' })).claim, term = cl.provider.name.split(' ')[0];
    const filtered = async () => {
      await start();
      await nav('claims');
      await $('[data-tab=' + cl.status + ']').click();
      await t.idle();
      await $('[data-field=member-filter]').selectOption(CASEY);
      await t.idle();
      await search(term);
      await t.idle();
      await t.settled();
      const list = await where();
      if (list.hash !== '#/claims?show=' + cl.status + '&member=' + CASEY + '&q=' + encodeURIComponent(term) || !await $('[data-claim-id=cl-s1]').count()) say('Casey’s claims, ' + cl.status + ', searched for “' + term + '”: the list is ' + JSON.stringify(list).slice(0, 300) + ', so this proves too little');
      await $('[data-claim-id=cl-s1]').click();
      await $('[data-claim=cl-s1]').waitFor();
      await t.settled();
      await page.reload();
      await t.idle();
      await t.settled();
      return list;
    };
    const list = await filtered();
    if (!await $('[data-claim=cl-s1]').count()) say('the claim does not open again after a reload');
    await back();
    const again = await where();
    for (const k of ['hash', 'list', 'tab', 'member', 'box']) if (again[k] !== list[k]) say('Back from the reloaded claim to its list: ' + k + ' is ' + JSON.stringify(again[k]) + ', not ' + JSON.stringify(list[k]));
    if (again.page) say('Back from the reloaded claim: a record page is still open');
    await filtered();
    await revoke();
    await page.reload();
    await t.idle();
    await t.settled();
    const ended = await where();
    if (/m-2/.test(ended.state)) say('after Casey’s access ended and a reload, the history entry still names Casey: ' + ended.state);
    await back();
    const gone = await where();
    const all = '#/claims?show=' + cl.status + '&q=' + encodeURIComponent(term);
    if (gone.hash !== all || gone.list !== 'claims' || gone.tab !== cl.status || gone.member !== '' || gone.box !== term || /m-2/.test(gone.state)) say('Back from a reloaded claim whose access ended: ' + JSON.stringify(gone).slice(0, 400) + ', not the list at ' + all + ' for all members');
    if (stage.casey.test((await look()).all)) say('Back from a reloaded claim whose access ended: “' + (await look()).all.match(stage.casey)[0] + '” is shown');
    return problems;
  };

  const leavePreview = async () => {
    const problems = [], own = 'info:' + stage.ask['cl-o1'], form = k => '[data-form="' + k + '"]', flow = k => '[data-flow="' + k + '"]';
    const choose = async () => { await open('claim', 'cl-o1'); if (!await $(form(own) + ' [data-value=accident]').isChecked()) await $(form(own) + ' [data-value=accident]').check(); };
    const ways = {
      Back: () => back(), 'its own tab': () => $('nav [data-section=menu]').click().then(() => t.idle()), 'another tab': () => nav('plan'), 'a row of Menu': () => nav('household'), 'another record': async () => { await back(); await open('claim', 'cl-s1'); },
      'a filter that hides it': async () => { await back(); await $('[data-field=member-filter]').selectOption('m-3'); await t.idle(); if (await $('[data-claim-id=cl-o1]').count()) problems.push('the filter does not hide the claim'); await $('[data-field=member-filter]').selectOption(''); await t.idle(); }
    };
    const none = async (name, k) => { const button = $('[data-action=preview][data-key="' + k + '"]'); if (await $('[data-flow], [data-token], [data-action=confirm]').count() || !await button.count() || await button.isDisabled()) { problems.push(name + ': a preview is still there or waiting'); return false; } return true; };
    for (const [way, leave] of Object.entries(ways)) {
      await start();
      await choose();
      await preview(own);
      await leave();
      await choose();
      if (!await none('shown preview, ' + way, own)) continue;
      const reply = await hold('claims.info.preview');
      await $('[data-action=preview][data-key="' + own + '"]').click();
      await reply.arrived;
      await leave();
      await open('claim', 'cl-o1');
      reply.free();
      await page.waitForTimeout(300);
      await release();
      await none('waiting preview, ' + way, own);
      if (!await $(form(own) + ' [data-value=accident]').isChecked()) problems.push(way + ': the chosen answer is gone');
    }
    for (const way of ['Back', 'another tab']) {
      await start();
      await choose();
      await t.event('user.confirmed', { token: await preview(own), confirmed_by: 'm-1' });
      const mark = sentCalls.length, reply = await hold('claims.info.preview');
      await $(flow(own) + ' [data-action=confirm]').click();
      await reply.arrived;
      await (way === 'Back' ? $('.back') : $('nav [data-section=plan]')).click();
      reply.free();
      await finished();
      await release();
      if (sentCalls.slice(mark).some(c => c.name === L('claims.info.confirm')) || (await t.data()).info_requests.find(r => r.info_request_id === stage.ask['cl-o1']).status !== 'open') problems.push('Confirm’s check, ' + way + ': the change was sent');
      await open('claim', 'cl-o1');
      if (!await $(form(own)).count()) continue;
      await none('Confirm’s check, ' + way, own);
    }
    const cob = 'cob:m-1:2027', year = y => $('[data-plan-year="' + y + '"]').click();
    const places = [
      ['Plan & costs', cob, async () => { await nav('plan'); await year(2027); await $(form(cob) + ' [data-value=none]').check(); }, () => $(form(cob) + ' [data-value=none]').isChecked()],
      ['Family access', 'give', async () => { await nav('household'); await $('[data-form=give] [data-field=member_id]').selectOption('m-3'); await $('[data-form=give] [data-field=grantee]').selectOption(CASEY); }, async () => await $('[data-form=give] [data-field=grantee]').inputValue() === CASEY]
    ];
    for (const [name, k, go, kept] of places) {
      await start();
      await go();
      await preview(k);
      if (k === cob) { await year(2026); await year(2027); if (!await $(flow(k)).count()) problems.push('the year switch ends the preview'); }
      await nav('home');
      await nav(k === cob ? 'plan' : 'household');
      if (!await none('shown preview, ' + name, k)) continue;
      if (!await kept()) { problems.push(name + ': the draft is gone'); continue; }
      const reply = await hold(k === cob ? 'coverage.cob.preview' : 'grants.change.preview');
      await $('[data-action=preview][data-key="' + k + '"]').click();
      await reply.arrived;
      await nav('home');
      reply.free();
      await page.waitForTimeout(300);
      await release();
      await nav(k === cob ? 'plan' : 'household');
      await none('waiting preview, ' + name, k);
    }
    return problems;
  };

  const resetPreview = async () => {
    const problems = [];
    for (const [kind, place] of [['file', '[data-pa=pa-5]'], ['withdraw', null], ['grant', '[data-view=household]']]) for (const then of [() => failedRefresh('members.list', 2), () => refresh()]) {
      await start();
      await prepare(kind);
      await refresh();
      const token = await $('[data-flow] [data-token]').innerText(), at = place || '[data-appeal="' + stage.appeal['pa-s2'] + '"]';
      await load();
      await then();
      const seen = await look();
      if (!await $(at).count()) problems.push(kind + ': the page did not stay open, so this proves nothing');
      if (seen.flows || seen.all.includes(token) || await $('[data-action=confirm]').count() || /A private draft/.test(seen.all)) problems.push(kind + ': a preview, code or draft is still there after a reset on its open page');
      if (!seen.notice.includes('forms and previews you had open were closed')) problems.push(kind + ': the page does not say that its previews were closed');
    }
    return problems;
  };

  const narrowText = async () => {
    const problems = [];
    await start();
    const check = async (p, name) => {
      const ready = () => p.waitForFunction(() => { const s = document.getElementById('status'); return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (s.dataset.settled === 'true' || s.dataset.error === 'true'); });
      const tab = id => p.locator('nav [data-section=' + id + ']').click();
      const at = { home: () => tab('home'), plan: () => tab('plan'), claims: () => reach(p, 'claims'), appeals: () => reach(p, 'appeals'), menu: () => tab('menu'), pas: async () => { await tab('menu'); await p.locator('[data-goto=pas]').click(); }, household: async () => { await tab('menu'); await p.locator('[data-goto=household]').click(); }, cards: async () => { await tab('menu'); await p.locator('[data-goto=cards]').click(); },
        claim: async () => { await reach(p, 'claims'); await p.locator('[data-claim-id=cl-o1]').click(); await p.locator('[data-claim=cl-o1]').waitFor(); }, appeal: async () => { await reach(p, 'appeals'); await p.locator('[data-appeal-id=ap-3]').click(); await p.locator('[data-appeal=ap-3]').waitFor(); },
        pa: async () => { await tab('menu'); await p.locator('[data-goto=pas]').click(); await p.locator('[data-pa-id=pa-o1]').click(); await p.locator('[data-pa=pa-o1]').waitFor(); } };
      for (const [where, go] of Object.entries(at)) {
        await go();
        await ready();
        const seen = await p.evaluate(async () => {
          const split = [];
          for (const n of document.querySelectorAll('nav button > span:not(.nav-symbol), .section-title, .back, .toolbar button, .column h3, .tag, .metadata-line span, .record-title, .form-actions button, .row strong')) {
            const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
            for (let text; (text = walk.nextNode());) for (const word of text.data.matchAll(/[^\s-]+/g)) {
              const range = document.createRange();
              range.setStart(text, word.index);
              range.setEnd(text, word.index + word[0].length);
              const tops = new Set([...range.getClientRects()].filter(r => r.width > 0.5).map(r => Math.round(r.top)));
              if (tops.size > 1 && getComputedStyle(n).hyphens !== 'auto') split.push(word[0]);
            }
          }
          const small = [...document.querySelectorAll('#app button, #app select, #app textarea, #app summary, #app input:not([type=radio]):not([type=checkbox]), #app label[data-choice]')].filter(n => { const r = n.getBoundingClientRect(); return r.width && r.height && r.height < 43.5; }).map(n => n.textContent.slice(0, 30));
          const cut = [...document.querySelectorAll('#app button, #app h2, #app h3, #app p, #app strong')].filter(n => !n.closest('.sr,.brand') && n.getBoundingClientRect().width && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline').map(n => n.textContent.slice(0, 30));
          const wide = document.documentElement.scrollWidth > innerWidth;
          const box = n => { const r = n.getBoundingClientRect(); return r.width && r.height ? r : null; }, hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          const heads = [...document.querySelectorAll('.section-title, #app h2, #app h3')].filter(box), controls = [...document.querySelectorAll('#app button, #app input, #app select, #app textarea, #app summary')].filter(n => box(n) && !n.closest('nav'));
          const over = heads.flatMap(h => controls.filter(c => !c.contains(h) && !h.contains(c) && hit(box(h), box(c))).map(c => h.textContent.slice(0, 24) + ' / ' + (c.textContent || c.getAttribute('aria-label') || c.tagName).slice(0, 20)));
          scrollTo(0, document.documentElement.scrollHeight);
          await new Promise(requestAnimationFrame);
          const last = [...document.querySelectorAll('.column')].at(-1).getBoundingClientRect(), bar = document.querySelector('nav').getBoundingClientRect();
          return { wide, small, cut, split, over, covered: last.bottom > bar.top + 1 };
        });
        for (const [k, v] of Object.entries(seen)) if (v === true || v.length) problems.push(name + ', ' + where + ', ' + k + ': ' + JSON.stringify(v.slice ? v.slice(0, 4) : v));
        await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
        const bad = new Set();
        for (let i = 0; i < (where === 'claims' ? 14 : 34); i++) { await p.keyboard.press('Tab'); const f = await focused(p); if (f.name && (f.covered || f.hidden || !f.outline)) bad.add(f.name + (f.covered ? ' (covered)' : f.hidden ? ' (hidden)' : ' (no outline)')); }
        if (bad.size) problems.push(name + ', ' + where + ', keyboard: ' + JSON.stringify([...bad].slice(0, 4)));
      }
    };
    for (const size of [16, 32]) {
      const browser = await chromium.launch({ headless: true, args: ['--blink-settings=defaultFontSize=' + size] });
      try {
        for (const width of [390, 360, 320]) {
          const context = await browser.newContext({ viewport: { width, height: 844 }, timezoneId: 'Asia/Tokyo', locale: 'en-US' }), p = await context.newPage();
          p.setDefaultTimeout(15000);
          await p.goto(t.host.accessUrl);
          await p.locator('[data-home]').waitFor();
          const real = await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
          if (real !== size) problems.push('the browser’s text size is ' + real + ' px, not ' + size);
          await check(p, width + ' px, text at ' + size / 16 * 100 + '%');
          await context.close();
          if (size !== 16 || width === 360) continue;
          for (const touch of [false, true]) {
            const near = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: touch, timezoneId: 'Asia/Tokyo', locale: 'en-US' }), q = await near.newPage();
            q.setDefaultTimeout(15000);
            await q.goto(t.host.accessUrl);
            await q.locator('[data-home]').waitFor();
            const tap = async (where, selector) => {
              const gap = await q.evaluate(async sel => { const n = document.querySelector(sel), r = n.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - (document.querySelector('nav').getBoundingClientRect().top - 30)); await new Promise(requestAnimationFrame); const s = n.getBoundingClientRect(); return document.querySelector('nav').getBoundingClientRect().top - (s.top + s.height / 2); }, selector);
              if (gap < 20 || gap > 40) { problems.push(width + ' px: ' + where + ' could not be placed 30 px above the bar (' + Math.round(gap) + ' px)'); return; }
              await q.waitForTimeout(100);
              const b = await q.locator(selector).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
              if (touch) await q.touchscreen.tap(x, y); else await q.mouse.click(x, y);
              await q.waitForTimeout(300);
              if (!await q.locator(selector).isChecked()) problems.push(width + ' px, ' + (touch ? 'a tap' : 'a click') + ' 30 px above the bar on ' + where + ' was lost');
            };
            await reach(q, 'claims');
            await q.locator('[data-claim-id=cl-o1]').click();
            await q.locator('[data-claim=cl-o1]').waitFor();
            await tap('an answer', '[data-form="cob:m-1:2027"] [data-value=' + (touch ? 'other_secondary' : 'none') + ']');
            await q.locator('nav [data-section=menu]').click();
            await q.locator('[data-goto=household]').click();
            await tap('“Access ends on a date”', '[data-form=give] [data-field=ends]');
            await near.close();
          }
        }
      } finally { await browser.close(); }
    }
    return problems;
  };

  const WIDTHS = [1280, 1024, 768, 760, 390, 360, 320];
  const RELATIONS = { self: 'Subscriber', spouse: 'Spouse', child: 'Child', other: 'Member' };
  const cents = n => '$' + (n / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const left = (used, limit) => cents(Math.max(0, limit - used)) + ' remaining';
  const spent = (used, limit) => cents(used) + ' used of ' + cents(limit);
  const lefts = pairs => pairs.map(([used, limit]) => cents(Math.max(0, limit - used)));
  const settledIn = p => p.waitForFunction(() => { const s = document.getElementById('status'); return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (s.dataset.settled === 'true' || s.dataset.error === 'true'); });
  const tabIn = (p, id) => reach(p, id);
  const layout = async (p, name, stops = 30) => {
    const problems = [], say = text => problems.push(name + ', ' + text);
    const seen = await p.evaluate(async () => {
      const box = n => { const r = n.getBoundingClientRect(); return r.width && r.height ? r : null; }, hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      const wide = document.documentElement.scrollWidth > innerWidth;
      const cut = [...document.querySelectorAll('#app :is(button, h2, h3, h4, p, strong, dt, dd, small, .keep, .status)')].filter(n => !n.closest('.sr, .brand, nav') && box(n) && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline').map(n => n.textContent.trim().slice(0, 30));
      const frame = [...document.querySelectorAll('.section-title, .back, .toolbar button, .toolbar input, #status')].filter(box), leaves = () => [...document.querySelectorAll('#records *, .page *')].filter(n => !n.children.length && box(n));
      const under = leaves().filter(c => frame.some(f => hit(box(f), box(c)))).map(c => (c.textContent || c.tagName).trim().slice(0, 30));
      scrollTo(0, document.documentElement.scrollHeight);
      await new Promise(requestAnimationFrame);
      const lowest = Math.max(0, ...leaves().map(n => box(n).bottom)), bar = document.querySelector('nav').getBoundingClientRect();
      scrollTo(0, 0);
      return { wide, cut, under, covered: lowest > bar.top + 1 };
    });
    for (const [k, v] of Object.entries(seen)) if (v === true || v.length) say(k + ': ' + JSON.stringify(v.slice ? v.slice(0, 4) : v));
    await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
    const bad = new Set();
    for (let i = 0; i < stops; i++) {
      await p.keyboard.press('Tab');
      const f = await p.evaluate(() => {
        const n = document.activeElement;
        if (!n || n === document.body) return null;
        const r = n.getBoundingClientRect(), style = getComputedStyle(n), bar = document.querySelector('nav').getBoundingClientRect(), pad = getComputedStyle(document.documentElement);
        const fits = r.height <= innerHeight - parseFloat(pad.scrollPaddingTop) - parseFloat(pad.scrollPaddingBottom);
        const opaque = c => { const v = (c.match(/[\d.]+/g) || []).map(Number); return v.length === 3 || (v.length === 4 && v[3] >= 0.5); };
        let back = null;
        if (n.closest('.collection-head, .toolbar')) { const band = document.querySelector('.band'); back = band ? getComputedStyle(band).backgroundColor : getComputedStyle(document.querySelector('.app-main'), '::before').backgroundColor; }
        else for (let x = parseFloat(style.outlineOffset) < 0 ? n : n.parentElement; x && !back; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if (opaque(c)) back = c; }
        return { name: (n.getAttribute('aria-label') || n.textContent.trim() || n.tagName).slice(0, 30), covered: !n.closest('nav') && fits && (r.bottom > bar.top + 1 || r.top < -1), hidden: !r.width || !r.height, outline: style.outlineStyle === 'none' ? null : style.outlineColor, width: parseFloat(style.outlineWidth), back: back || getComputedStyle(document.body).backgroundColor };
      });
      if (!f) continue;
      if (f.covered || f.hidden) bad.add(f.name + (f.covered ? ' (covered)' : ' (hidden)'));
      else if (!f.outline || f.width < 2 || contrast(f.outline, f.back) < 3) bad.add(f.name + ' (outline ' + f.outline + ' on ' + f.back + ')');
    }
    if (bad.size) say('keyboard: ' + JSON.stringify([...bad].slice(0, 4)));
    return problems;
  };
  const widths = async (name, go, test = null, list = WIDTHS, stops = 30) => {
    const problems = [];
    for (const size of [16, 32]) {
      const browser = await chromium.launch({ headless: true, args: ['--blink-settings=defaultFontSize=' + size] });
      try {
        for (const width of list) {
          const context = await browser.newContext({ viewport: { width, height: width >= 761 ? 900 : 844 }, timezoneId: 'Asia/Tokyo', locale: 'en-US' }), p = await context.newPage();
          p.setDefaultTimeout(15000);
          try {
            await p.goto(t.host.accessUrl);
            await p.locator('[data-home]').waitFor();
            await settledIn(p);
            await go(p);
            await settledIn(p);
            await p.waitForTimeout(150);
            const label = name + ', ' + width + ' px, text at ' + size / 16 * 100 + '%';
            if (test) problems.push(...await test(p, label, width));
            problems.push(...await layout(p, label, stops));
          } finally { await context.close(); }
        }
      } finally { await browser.close(); }
    }
    return problems;
  };
  const counted = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-home] [data-count]')].map(n => [n.dataset.count, Number(n.textContent)])));
  const OPEN_STATES = ['pending', 'info_requested', 'under_review'];
  const agentNow = async () => {
    const members = (await t.agent('members.list')).members, claims = (await t.agent('claims.list')).claims, pas = (await t.agent('pa.list')).pas, appeals = (await t.agent('appeals.list')).appeals;
    return { members, claims, pas, appeals };
  };

  const homeLayout = async () => {
    await start();
    const { members } = await agentNow(), plans = new Set();
    for (const y of [...new Set(members.flatMap(m => m.enrolled_years))]) plans.add((await t.agent('plan.get', { plan_year: y })).plan.name);
    return widths('Home', async () => {}, async (p, name) => {
      const problems = [], say = text => problems.push(name + ', ' + text);
      const s = await p.evaluate(() => {
        const home = document.querySelector('[data-home]'), text = n => n ? n.innerText.replace(/\s+/g, ' ').trim() : '';
        const hero = home.querySelector(':scope > .hero'), cards = [...home.querySelectorAll(':scope > .column > section.card')], [first, second] = cards;
        const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const used = [...home.querySelectorAll('.meter')].map(m => {
          const strong = m.querySelector('strong'), walk = document.createTreeWalker(m, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walk.nextNode()) && !/\bremaining\b/.test(node.data));
          if (!strong || !node) return 'a meter without a number and “remaining”';
          const bar = m.querySelector('progress'), under = m.querySelector('.spent');
          if (!bar || !under || !/ used of /.test(under.textContent) || under.getBoundingClientRect().top < bar.getBoundingClientRect().bottom - 1) return 'the amount used of the limit is not under the bar of ' + strong.textContent;
          const range = document.createRange(), at = node.data.indexOf('remaining');
          if (!m.querySelector('.amount')?.contains(node)) return '“remaining” is not next to ' + strong.textContent;
          range.setStart(node, at); range.setEnd(node, at + 9);
          const a = strong.getBoundingClientRect(), mid = x => (x.top + x.bottom) / 2, b = [...range.getClientRects()].find(r => r.width);
          return b && (Math.abs(mid(a) - mid(b)) < a.height / 2 && b.left >= a.right - 1 || b.top >= a.bottom - 1) ? null : '“remaining” does not follow ' + strong.textContent;
        }).filter(Boolean);
        return {
          hero: text(hero), filter: !!hero?.querySelector('select[data-field=member-filter]'), over: first && hero ? first.getBoundingClientRect().top < hero.getBoundingClientRect().bottom - 8 : false,
          cards: cards.length, tiles: first ? [...first.querySelectorAll(':scope > .tiles > button')].map(b => [text(b), lum(getComputedStyle(b).backgroundColor)]) : [],
          rows: first ? [...first.querySelectorAll(':scope > button.row')].map(text) : [], head: text(second?.querySelector(':scope > h3')),
          small: second ? [...second.querySelectorAll(':scope > .tiles > button')].map(text) : [], amounts: second ? [...second.querySelectorAll(':scope > .amounts h4')].map(text) : [],
          bars: [...home.querySelectorAll('.meter')].map(m => !!m.querySelector('progress')), used, owed: (home.innerText.match(/left to pay|balance/i) || [null])[0]
        };
      });
      const names = members.map(m => m.name), year = Number((s.hero + ' ' + (await p.locator('[data-home] .amounts small').first().innerText().catch(() => ''))).match(/Plan year (\d{4})/)?.[1]), plan = year ? await t.agent('plan.get', { plan_year: year }) : null;
      const rows = plan ? [...plan.members.map(m => members.find(x => x.member_id === m.member_id)?.name), ...(plan.family ? ['Family'] : [])] : [];
      if (!s.hero.includes('Jordan Hale') || ![...plans].some(x => s.hero.includes(x)) || !s.filter) say('the band does not show the name, the plan and the member filter: ' + s.hero);
      if (!s.over) say('the first card does not start over the band’s edge');
      if (s.cards !== 2) say(s.cards + ' cards');
      const [cards, claims] = s.tiles;
      if (s.tiles.length !== 2 || !cards[0].startsWith('Member cards ' + names.join(' ')) || cards[1] > 0.05 || !claims[0].startsWith('Claims ') || !claims[0].endsWith(' that you can see') || claims[1] < 0.7) say('the tiles are ' + JSON.stringify(s.tiles));
      if (s.rows.length !== 2 || !s.rows[0].startsWith('Questions from the plan ') || s.rows[1] !== 'Plan details') say('the rows are ' + JSON.stringify(s.rows));
      if (s.head !== 'Requests & costs' || s.small.length !== 2 || !/^Appeals Open \d+$/.test(s.small[0]) || !/^Prior authorizations Open \d+$/.test(s.small[1])) say('Requests & costs shows ' + JSON.stringify([s.head, s.small]));
      if (!plan || !same(s.amounts, rows) || s.bars.length !== 2 * s.amounts.length || s.bars.some(x => !x)) say('the spending boxes are ' + JSON.stringify([s.amounts, s.bars]));
      if (s.used.length) say(JSON.stringify(s.used.slice(0, 2)));
      if (s.owed) say('it says “' + s.owed + '”');
      return problems;
    });
  };

  const cardFields = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const want = async withPlan => {
      const { members } = await agentNow(), names = new Set();
      for (const y of [...new Set(members.flatMap(m => m.enrolled_years))]) names.add((await t.agent('plan.get', { plan_year: y })).plan.name);
      return { members, names };
    };
    const read = () => page.evaluate(() => [...document.querySelectorAll('[data-card]')].map(c => ({ id: c.dataset.card, fields: [...c.querySelectorAll('dl > div')].map(d => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]), text: c.innerText })));
    const compare = async (name, withPlan) => {
      const { members, names } = await want(withPlan), cards = await read();
      if (!same(cards.map(c => c.id), members.map(m => m.member_id))) say(name + ': the cards are ' + JSON.stringify(cards.map(c => c.id)) + ', but Larkfield shows ' + JSON.stringify(members.map(m => m.member_id)));
      for (const m of members) {
        const c = cards.find(x => x.id === m.member_id);
        if (!c) continue;
        const plan = c.fields.find(f => f[0] === 'Plan'), wanted = [['Member card for', m.name], ['Relationship', RELATIONS[m.relation]], ...(withPlan ? [['Plan', plan && names.has(plan[1]) ? plan[1] : '(a plan name from Larkfield)']] : []), ['Enrolled', m.enrolled_years.join(', ')]];
        if (!same(c.fields, wanted)) say(name + ', ' + m.member_id + ': the fields are ' + JSON.stringify(c.fields));
        if (/group|payer|pharmacy|rx/i.test(c.text)) say(name + ', ' + m.member_id + ': the card shows “' + c.text.match(/group|payer|pharmacy|rx/i)[0] + '”');
      }
    };
    await nav('cards');
    await compare('all tools', true);
    const note = (await $('[data-cards] .muted').last().innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    if (note !== 'Larkfield issues no member number for the cards and records no group, payer or pharmacy numbers, so the cards show none. You see the cards of the members whose records you may read.') say('the cards page says “' + note + '”');
    if (await $('[data-home] [data-goto=cards]').count()) say('Home is drawn on the cards page');
    await nav('home');
    const tile = (await $('[data-home] [data-goto=cards]').innerText()).replace(/\s+/g, ' ').trim(), everyone = (await agentNow()).members.map(m => m.name);
    if (tile !== 'Member cards ' + everyone.join(' ')) say('Home’s tile says “' + tile + '”');
    await $('[data-home] [data-goto=cards]').click();
    await t.idle();
    if (!await $('[data-card]').count() || await $('.section-title').innerText() !== 'Member cards' || await $('.back').getAttribute('aria-label') !== 'Back to Home') say('the tile does not open the cards with a way back to Home');
    await $('[data-field=member-filter]').count().then(n => n && say('the cards page has a member filter'));
    await nav('home');
    await $('[data-field=member-filter]').selectOption('m-3');
    await t.idle();
    await nav('cards');
    await compare('a member filter on Home', true);
    await nav('home');
    await $('[data-field=member-filter]').selectOption('');
    await t.idle();
    hidden = [L('plan.get')];
    await refresh();
    await nav('cards');
    await compare('without plan.get', false);
    hidden = [];
    await refresh();
    await revoke();
    await failedRefresh('grants.list');
    await compare('access ended, failed Refresh', true);
    for (const section of ['cards', 'home']) { await nav(section); const found = (await look()).all.match(stage.casey); if (found) say('access ended, ' + section + ': “' + found[0] + '” is still there'); }
    await refresh();
    await nav('cards');
    await compare('access ended, Refresh', true);
    hidden = [L('members.list')];
    await failedRefresh('grants.list', 1);
    await nav('cards');
    if (await $('[data-card]').count() || !await $('.page [data-unavailable]').count()) say('without members.list the cards page must only say that it is not available');
    await nav('home');
    if (!(await $('[data-home] [data-goto=cards]').innerText()).includes('Not available')) say('without members.list Home’s tile still lists members');
    hidden = [];
    await start();
    problems.push(...await widths('Member cards', async p => { await tabIn(p, 'menu'); await p.locator('[data-goto=cards]').click(); await p.locator('[data-card]').first().waitFor(); }, async (p, name) => {
      const s = await p.evaluate(() => ({ band: getComputedStyle(document.querySelector('.band')).backgroundColor, cards: [...document.querySelectorAll('[data-card]')].map(c => getComputedStyle(c).backgroundColor) }));
      return s.cards.length && s.cards.every(c => contrast(c, s.band) > 7) ? [] : [name + ', the cards do not stand out from the page: ' + JSON.stringify(s)];
    }));
    return problems;
  };

  const menuLinks = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    await nav('menu');
    const groups = await page.evaluate(() => [...document.querySelectorAll('[data-menu] section')].map(s => ({ head: s.querySelector(':scope > h3')?.textContent || null, rows: [...s.querySelectorAll(':scope > button')].map(b => [b.dataset.goto, b.innerText.replace(/\s+/g, ' ').trim()]) })));
    const wanted = [{ head: 'Your plan', rows: [['cards', 'Member cards'], ['plan', 'Plan & costs'], ['household', 'Family access']] }, { head: null, rows: [['claims', 'Claims Services, questions and explanations of benefits'], ['pas', 'Prior authorizations Requests from your providers and the plan’s decisions'], ['appeals', 'Appeals Statements, due dates and decisions']] }];
    if (!same(groups, wanted)) say('the groups are ' + JSON.stringify(groups));
    const outside = await page.evaluate(() => [...document.querySelectorAll('#app a, #app [href], #app [target], #app form[action]')].map(n => n.outerHTML.slice(0, 60)));
    if (outside.length) say('links that leave the App: ' + JSON.stringify(outside));
    const pages = { cards: ['Member cards', '[data-card]', 'menu'], plan: ['Plan & costs', '[data-plan]', 'plan'], household: ['Family access', '[data-view=household]', 'menu'], claims: ['Claims', '[data-list=claims]', 'menu'], pas: ['Prior authorizations', '[data-list=pas]', 'menu'], appeals: ['Appeals', '[data-list=appeals]', 'menu'] };
    for (const [goto, [title, marker, current]] of Object.entries(pages)) {
      await nav('menu');
      if (goto === 'claims') { await nav('claims'); await $('[data-tab=processed]').click(); await t.idle(); await nav('menu'); }
      if (!await $('[data-menu] [data-goto=' + goto + ']').count()) { say(goto + ': Menu has no row for it'); continue; }
      await $('[data-menu] [data-goto=' + goto + ']').last().click();
      await t.idle();
      await t.settled();
      const seen = { title: await $('.section-title').innerText(), marker: await $(marker).count() > 0, current: await $('nav [aria-current=page]').getAttribute('data-section'), back: await $('.back').isVisible() ? await $('.back').getAttribute('aria-label') : null, tab: goto === 'claims' ? await $('[data-tab][aria-pressed=true]').getAttribute('data-tab') : 'all' };
      if (!same(seen, { title, marker: true, current, back: 'Back to Menu', tab: 'all' })) say(goto + ': ' + JSON.stringify(seen));
      await back();
      if (!await $('[data-menu]').count()) say(goto + ': Back does not return to Menu');
    }
    problems.push(...await widths('Menu', p => tabIn(p, 'menu'), null, WIDTHS, 14));
    return problems;
  };

  const homeCounts = async (name, member = '') => {
    const { claims, pas, appeals } = await agentNow(), mine = x => !member || x.member_id === member;
    const wanted = { claims: claims.filter(mine).length, waiting: claims.filter(c => mine(c) && c.status === 'pending_info').length, pas: pas.filter(x => mine(x) && OPEN_STATES.includes(x.status)).length, appeals: appeals.filter(x => mine(x) && OPEN_STATES.includes(x.status)).length };
    const home = await counted();
    const out = [];
    if (!same(Object.entries(home).sort(), Object.entries(wanted).sort())) out.push(name + ': Home counts ' + JSON.stringify(home) + ', but Larkfield shows ' + JSON.stringify(wanted));
    return out;
  };
  const listCounts = async (name, member = '', text = '') => {
    const { claims } = await agentNow(), out = [];
    const match = c => !text || [c.claim_id, c.provider.name, c.lines.map(l => l.service.description).join(' ')].join(' ').toLowerCase().includes(text);
    const found = claims.filter(c => (!member || c.member_id === member) && match(c));
    for (const [tab, status] of [['all', null], ['pending_info', 'pending_info'], ['received', 'received'], ['processed', 'processed']]) {
      await $('[data-tab=' + tab + ']').click();
      await t.idle();
      const shown = found.filter(c => !status || c.status === status);
      const seen = await page.evaluate(() => ({ head: document.querySelector('.strip p')?.firstChild?.textContent || '', cards: [...document.querySelectorAll('[data-claim-id]')].map(n => n.dataset.claimId).sort(), kickers: [...document.querySelectorAll('[data-list=claims] .kicker')].map(n => n.textContent) }));
      const kickers = [['pending_info', 'Waiting for answers'], ['received', 'In review'], ['processed', 'Processed']].map(([s, label]) => [label, shown.filter(c => c.status === s).length]).filter(x => x[1]).map(([label, n]) => label + ' · ' + n);
      const want = { head: 'Showing ' + shown.length + ' of ' + claims.length + ' claim' + (claims.length === 1 ? '' : 's'), cards: shown.map(c => c.claim_id).sort(), kickers };
      if (!same(seen, want)) out.push(name + ', tab ' + tab + ': ' + JSON.stringify({ head: seen.head, cards: seen.cards.length, kickers: seen.kickers }) + ', but Larkfield shows ' + JSON.stringify({ head: want.head, cards: want.cards.length, kickers }));
    }
    await $('[data-tab=all]').click();
    await t.idle();
    return out;
  };
  const countMatch = async () => {
    const problems = [];
    await start();
    problems.push(...await homeCounts('all members'));
    await nav('claims');
    problems.push(...await listCounts('all members'));
    for (const member of ['m-3', CASEY]) {
      await nav('home');
      await $('[data-field=member-filter]').selectOption(member);
      await t.idle();
      problems.push(...await homeCounts('filter ' + member, member));
      await nav('claims');
      problems.push(...await listCounts('filter ' + member, member));
    }
    await $('[data-field=member-filter]').selectOption('');
    await t.idle();
    await search('orthopaedic');
    await t.idle();
    problems.push(...await listCounts('search “orthopaedic”', '', 'orthopaedic'));
    await search('');
    await t.idle();
    await revoke();
    await failedRefresh('grants.list');
    await nav('home');
    problems.push(...await homeCounts('access ended, failed Refresh'));
    await nav('claims');
    problems.push(...await listCounts('access ended, failed Refresh'));
    await refresh();
    await nav('home');
    problems.push(...await homeCounts('access ended, Refresh'));
    for (const [tool, keys] of [['claims.list', ['claims', 'waiting']], ['pa.list', ['pas']], ['appeals.list', ['appeals']]]) {
      hidden = [L(tool)];
      await failedRefresh('members.list', 2);
      const home = await counted();
      if (keys.some(k => k in home) || (await $('[data-home]').innerText()).split('Not available').length - 1 < keys.length) problems.push(tool + ' ended: Home still counts ' + JSON.stringify(home));
      hidden = [];
      await refresh();
    }
    return problems;
  };

  const amountsSource = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const meters = () => page.evaluate(() => [...document.querySelectorAll('[data-home] .amounts')].map(a => ({ who: a.dataset.accumulator || (a.dataset.family ? 'family' : null), year: Number(a.querySelector('small')?.textContent.match(/\d{4}/)?.[0]), meters: [...a.querySelectorAll('.meter')].map(m => ({ label: m.firstChild.textContent, text: m.querySelector('.amount').textContent, spent: m.querySelector('.spent')?.textContent ?? null, max: m.querySelector('progress')?.getAttribute('max'), value: m.querySelector('progress')?.getAttribute('value') })) })));
    const check = async (name, member = '') => {
      const seen = await meters(), years = [...new Set(seen.map(x => x.year))];
      if (years.length > 1) say(name + ': Home mixes plan years ' + JSON.stringify(years));
      const year = years[0], members = (await t.agent('members.list')).members;
      if (!year) { if (seen.length) say(name + ': amounts without a plan year'); return; }
      const plan = await t.agent('plan.get', { plan_year: year }), p = plan.plan;
      const wanted = [...plan.members.filter(m => !member || m.member_id === member).map(m => ({ who: m.member_id, year, meters: [{ label: 'Deductible', text: left(m.deductible_cents, p.deductible.individual_cents), spent: spent(m.deductible_cents, p.deductible.individual_cents), max: String(p.deductible.individual_cents), value: String(m.deductible_cents) }, { label: 'Out-of-pocket max', text: left(m.oop_cents, p.oop_max.individual_cents), spent: spent(m.oop_cents, p.oop_max.individual_cents), max: String(p.oop_max.individual_cents), value: String(m.oop_cents) }] })),
        ...(plan.family && !member ? [{ who: 'family', year, meters: [{ label: 'Deductible', text: left(plan.family.deductible_cents, p.deductible.family_cents), spent: spent(plan.family.deductible_cents, p.deductible.family_cents), max: String(p.deductible.family_cents), value: String(plan.family.deductible_cents) }, { label: 'Out-of-pocket max', text: left(plan.family.oop_cents, p.oop_max.family_cents), spent: spent(plan.family.oop_cents, p.oop_max.family_cents), max: String(p.oop_max.family_cents), value: String(plan.family.oop_cents) }] }] : [])];
      if (!same(seen, wanted)) say(name + ': Home shows ' + JSON.stringify(seen).slice(0, 400) + ', but Larkfield’s plan for ' + year + ' gives ' + JSON.stringify(wanted).slice(0, 400));
      if (!members.flatMap(m => m.enrolled_years).includes(year)) say(name + ': ' + year + ' is not a plan year of the visible members');
      const home = await $('[data-home]').innerText(), allowed = new Set([...[...plan.members.flatMap(m => [m.deductible_cents, m.oop_cents]), p.deductible.individual_cents, p.deductible.family_cents, p.oop_max.individual_cents, p.oop_max.family_cents, ...(plan.family ? [plan.family.deductible_cents, plan.family.oop_cents] : [])].map(cents), ...lefts([...plan.members.flatMap(m => [[m.deductible_cents, p.deductible.individual_cents], [m.oop_cents, p.oop_max.individual_cents]]), ...(plan.family ? [[plan.family.deductible_cents, p.deductible.family_cents], [plan.family.oop_cents, p.oop_max.family_cents]] : [])])]);
      const other = (home.match(/−?\$[\d,]+\.\d\d/g) || []).filter(x => !allowed.has(x));
      if (other.length) say(name + ': Home shows amounts that the plan tool does not give: ' + JSON.stringify(other));
      if (/left to pay|balance/i.test(home)) say(name + ': Home says “' + home.match(/left to pay|balance/i)[0] + '”');
    };
    const planCheck = async name => {
      await nav('plan');
      const years = await planYears();
      if (!years.length) say(name + ': no plan year, so this proves nothing');
      let real = false;
      for (const y of years) {
        await $('[data-plan-year="' + y + '"]').click();
        await t.idle();
        const seen = await readPlan(), r = await t.agent('plan.get', { plan_year: y }), p = r.plan;
        if (!seen || seen.year !== y) { say(name + ', ' + y + ': Plan & costs does not show this year'); continue; }
        const meters = (d, o, family) => { const dl = family ? p.deductible.family_cents : p.deductible.individual_cents, ol = family ? p.oop_max.family_cents : p.oop_max.individual_cents; return [['Deductible', left(d, dl), String(dl), String(d), spent(d, dl)], ['Out-of-pocket max', left(o, ol), String(ol), String(o), spent(o, ol)]]; };
        const wanted = [...r.members.map(m => [m.member_id, meters(m.deductible_cents, m.oop_cents, false)]), ...(r.family ? [['family', meters(r.family.deductible_cents, r.family.oop_cents, true)]] : [])];
        const got = seen.amounts.map(a => [a.who, a.meters]);
        if (!same(got, wanted)) say(name + ', Plan & costs ' + y + ': ' + JSON.stringify(got).slice(0, 400) + ', but Larkfield’s plan gives ' + JSON.stringify(wanted).slice(0, 400));
        if (wanted.some(w => w[1].some(m => Number(m[3]) > 0))) real = true;
        const allowed = new Set([...[...r.members.flatMap(m => [m.deductible_cents, m.oop_cents]), p.deductible.individual_cents, p.deductible.family_cents, p.oop_max.individual_cents, p.oop_max.family_cents, ...p.copays.map(c => c.copay_cents), ...(r.family ? [r.family.deductible_cents, r.family.oop_cents] : [])].map(cents), ...seen.amounts.flatMap(a => a.meters.map(m => m[1].replace(' remaining', '')))]);
        const other = (seen.text.match(/−?\$[\d,]+\.\d\d/g) || []).filter(x => !allowed.has(x));
        if (other.length) say(name + ', Plan & costs ' + y + ': amounts that the plan tool does not give: ' + JSON.stringify(other));
        const copays = seen.copays.map(c => c[2]), tool = p.copays.map(c => cents(c.copay_cents));
        if (!same(copays, tool)) say(name + ', Plan & costs ' + y + ': the copays are ' + JSON.stringify(copays) + ', but the plan gives ' + JSON.stringify(tool));
        if (/left to pay|balance/i.test(seen.text)) say(name + ', Plan & costs ' + y + ': it says “' + seen.text.match(/left to pay|balance/i)[0] + '”');
      }
      await nav('home');
      return real;
    };
    await check('all members');
    for (const member of ['m-1', 'm-3']) {
      await $('[data-field=member-filter]').selectOption(member);
      await t.idle();
      await check('filter ' + member, member);
    }
    await $('[data-field=member-filter]').selectOption('');
    await t.idle();
    await planCheck('another adult’s act grant');
    for (const view of [false, true]) {
      const name = 'the fixture' + (view ? ', view access to another adult' : '');
      await startFresh(view);
      const clock = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric' }).format(new Date((await t.snapshot()).virtual_now)));
      const home = Number((await $('[data-home] .amounts small').first().innerText().catch(() => '')).match(/\d{4}/)?.[0]);
      await nav('plan');
      const plan = Number(await $('[data-plan]').getAttribute('data-plan'));
      if (home !== clock || plan !== clock) say(name + ': Home shows plan year ' + home + ' and Plan & costs opens on ' + plan + ', but Larkfield’s clock is in ' + clock);
      await nav('home');
      const values = (await meters()).flatMap(x => x.meters.map(m => Number(m.value)));
      if (!values.some(v => v > 0) || (view && !(await meters()).some(x => x.who === 'family'))) say(name + ': no used amount above $0.00' + (view ? ' or no family totals' : '') + ', so this proves too little');
      await check(name);
      for (const member of ['m-1', 'm-3', ...(view ? [CASEY] : [])]) {
        await $('[data-field=member-filter]').selectOption(member);
        await t.idle();
        await check(name + ', filter ' + member, member);
      }
      await $('[data-field=member-filter]').selectOption('');
      await t.idle();
      if (!await planCheck(name)) say(name + ': Plan & costs shows no used amount above $0.00, so this proves too little');
    }
    await start();
    await nav('claims');
    const { claims } = await agentNow(), cards = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-claim-id]')].map(n => [n.dataset.claimId, n.innerText.match(/−?\$[\d,]+\.\d\d/g) || []])));
    for (const c of claims) {
      const e = c.eobs.reduce((a, x) => !a || x.version > a.version ? x : a, null), allowed = new Set((e ? Object.values(e.totals) : c.lines.map(l => l.billed_cents)).map(cents));
      const other = (cards[c.claim_id] || []).filter(x => !allowed.has(x));
      if (!cards[c.claim_id]) say(c.claim_id + ' is not listed');
      else if (other.length || !cards[c.claim_id].length) say(c.claim_id + ': the card shows ' + JSON.stringify(cards[c.claim_id]) + ', of which ' + JSON.stringify(other) + ' are not in Larkfield’s ' + (e ? 'current explanation of benefits' : 'billed lines'));
    }
    return problems;
  };

  const familyAccess = async () => {
    const problems = [], say = text => problems.push(text);
    const family = async () => page.evaluate(() => [...document.querySelectorAll('[data-home] [data-family]')].map(n => n.innerText.replace(/\s+/g, ' ').trim()));
    const year = async () => Number((await $('[data-home] .amounts small').first().innerText().catch(() => '')).match(/\d{4}/)?.[0]);
    const expect = async (name, shown) => {
      await nav('home');
      const y = await year(), tool = y ? (await t.agent('plan.get', { plan_year: y })).family : null, seen = await family();
      if (shown && !tool) { say(name + ': Larkfield gives no family totals, so this proves nothing'); return; }
      const limits = shown ? (await t.agent('plan.get', { plan_year: y })).plan : null;
      const want = shown ? ['Family Plan year ' + y + ' Deductible ' + left(tool.deductible_cents, limits.deductible.family_cents) + ' ' + spent(tool.deductible_cents, limits.deductible.family_cents)] : [];
      if (seen.length !== want.length || (shown && !seen[0].startsWith(want[0])) || (shown && !seen[0].includes('Out-of-pocket max ' + left(tool.oop_cents, limits.oop_max.family_cents) + ' ' + spent(tool.oop_cents, limits.oop_max.family_cents)))) say(name + ': Home’s family totals are ' + JSON.stringify(seen) + ', and Larkfield’s are ' + JSON.stringify(tool));
    };
    await start();
    await expect('every member visible', true);
    await $('[data-field=member-filter]').selectOption('m-1');
    await t.idle();
    if ((await family()).length) say('a member filter: Home still shows family totals');
    await $('[data-field=member-filter]').selectOption('');
    await t.idle();
    await revoke();
    await failedRefresh('grants.list');
    await expect('access ended, failed Refresh', false);
    await refresh();
    await expect('access ended, Refresh', false);
    await grant('view');
    await refresh();
    await expect('view access given again', true);
    await revoke('gr-t' + events);
    await failedRefresh('members.list', 2);
    await expect('access ended, failed member read', false);
    await start();
    hidden = [L('plan.get')];
    await refresh();
    await expect('without plan.get', false);
    hidden = [];
    await start();
    await load({ data: { grants: stage.data.grants.filter(g => g.grant_id !== 'gr-s1') } });
    await refresh();
    await expect('new data without access', false);
    await startFresh(true);
    await expect('the fixture, view access to another adult', true);
    const y = await year(), tool = y ? (await t.agent('plan.get', { plan_year: y })).family : null;
    if (!tool || !tool.deductible_cents || !tool.oop_cents) say('the fixture with view access gives no non-zero family totals, so this proves too little');
    await startFresh(false);
    await expect('the fixture without access to another adult', false);
    return problems;
  };

  const searchHome = async () => {
    const problems = [], say = text => problems.push(text);
    const shortOf = (a, claims, pas) => { if (a.target.type === 'claim') { const c = claims.find(x => x.claim_id === a.target.id); return c ? c.provider.name + ' claim' : 'Claim'; } const p = pas.find(x => x.pa_id === a.target.id); return p ? p.service.description + ' authorization' : 'Prior authorization'; };
    const expected = async (text, member = '') => {
      const { members, claims, pas, appeals } = await agentNow(), name = id => members.find(m => m.member_id === id)?.name || 'another person', has = list => list.some(x => String(x).toLowerCase().includes(text)), mine = x => !member || x.member_id === member;
      return {
        claims: claims.filter(c => mine(c) && has([c.claim_id, c.provider.name, name(c.member_id), ...c.lines.map(l => l.service.description)])).map(c => c.claim_id).sort(),
        pas: pas.filter(p => mine(p) && has([p.pa_id, p.service.description, p.provider.name, name(p.member_id)])).map(p => p.pa_id).sort(),
        appeals: appeals.filter(a => mine(a) && has([a.appeal_id, a.target.id, shortOf(a, claims, pas), name(a.member_id)])).map(a => a.appeal_id).sort()
      };
    };
    const results = () => page.evaluate(() => ({
      groups: Object.fromEntries([...document.querySelectorAll('[data-home] [data-results]')].filter(n => n.dataset.results !== 'none').map(n => [n.dataset.results, { head: n.querySelector('h3').textContent, ids: [...n.querySelectorAll('[data-result]')].map(b => b.dataset.record).sort() }])),
      none: document.querySelector('[data-results=none]')?.innerText.replace(/\s+/g, ' ').trim() || null, tiles: document.querySelectorAll('[data-home] .tiles, [data-home] [data-count]').length
    }));
    const TITLES = { claims: 'Claims', pas: 'Prior authorizations', appeals: 'Appeals' };
    const compare = async (name, text, member = '') => {
      const want = await expected(text, member), seen = await results();
      const groups = Object.fromEntries(Object.entries(want).filter(([, ids]) => ids.length).map(([k, ids]) => [k, { head: TITLES[k] + ' · ' + ids.length, ids }]));
      if (!same(seen.groups, groups)) say(name + ': the results are ' + JSON.stringify(seen.groups) + ', but Larkfield’s records give ' + JSON.stringify(groups));
      if (seen.tiles) say(name + ': Home’s tiles stay while it shows results');
      if (!Object.keys(groups).length && seen.none !== 'No records found Try a different search or member.') say(name + ': no match says ' + JSON.stringify(seen.none));
      return groups;
    };
    await start();
    await nav('home');
    if (await $('.toolbar input[type=search]').isHidden()) say('Home has no search box');
    for (const text of ['semaglutide', 'orthopaedic', 'riley', 'zzzz']) {
      await search(text);
      await t.idle();
      await compare('“' + text + '”', text);
    }
    for (const [text, member] of [['semaglutide', 'm-1'], ['orthopaedic', 'm-3'], ['hale', CASEY]]) {
      await search(text);
      await t.idle();
      await $('[data-field=member-filter]').selectOption(member);
      await t.idle();
      await compare('“' + text + '”, filter ' + member, text, member);
      await $('[data-field=member-filter]').selectOption('');
      await t.idle();
    }
    await search('semaglutide');
    await t.idle();
    const groups = await compare('“semaglutide” again', 'semaglutide');
    for (const [section, kind] of [['pas', 'pa'], ['appeals', 'appeal']]) {
      const id = groups[section]?.ids[0];
      if (!id) { say('no ' + section + ' result to open'); continue; }
      await $('[data-result=' + section + '][data-record="' + id + '"]').click();
      await $('[data-' + kind + '="' + id + '"]').waitFor({ timeout: 8000 }).catch(() => say(section + ' result ' + id + ' does not open its record'));
      await t.settled();
      if (await $('.back').getAttribute('aria-label') !== 'Back to Home') say(section + ' result: Back says “' + await $('.back').getAttribute('aria-label') + '”');
      await back();
      const focus = await page.evaluate(() => document.activeElement?.dataset.record || document.activeElement?.tagName);
      if (await $('.toolbar input[type=search]').inputValue() !== 'semaglutide' || !await $('[data-result][data-record="' + id + '"]').count() || focus !== id) say(section + ' result: Back does not return to the results with the focus on the row (' + focus + ')');
    }
    await revoke();
    await failedRefresh('grants.list');
    const gone = await look();
    if (stage.casey.test(gone.all)) say('access ended, failed Refresh: “' + gone.all.match(stage.casey)[0] + '” is still there');
    await compare('access ended, failed Refresh', 'semaglutide');
    await refresh();
    await compare('access ended, Refresh', 'semaglutide');
    await search('hale');
    await t.idle();
    await compare('“hale”, access ended', 'hale');
    if (stage.casey.test((await look()).all)) say('“hale”, access ended: Casey’s records are found');
    await search('');
    await t.idle();
    if (!await $('[data-home] .tiles').count() || await $('[data-results]').count()) say('an empty search does not bring Home back');
    return problems;
  };

  const tabsInView = p => p.evaluate(() => {
    const row = document.querySelector('.tabs'), b = row.getBoundingClientRect(), n = document.activeElement?.closest('.tabs button') ? document.activeElement : null, sel = row.querySelector('[aria-pressed=true]');
    const inside = x => { if (!x) return null; const a = x.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.left >= -1 && a.right <= innerWidth + 1 && x.scrollWidth <= x.clientWidth + 1; };
    return { focused: n?.dataset.tab || null, focusedIn: inside(n), selected: sel?.dataset.tab || null, selectedIn: inside(sel) };
  });
  const claimsLayout = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const { claims } = await agentNow();
    const order = ['all', 'pending_info', 'received', 'processed'];
    const test = async (p, name) => {
      const out = [], tell = text => out.push(name + ', ' + text);
      const s = await p.evaluate(() => {
        const list = document.querySelector('[data-list=claims]'), parts = [...list.children].map(n => n.className), band = getComputedStyle(document.querySelector('.band')).backgroundColor;
        const cards = [...list.querySelectorAll('.column > .card')].slice(0, 6).map(c => { const r = c.querySelector('.record'); return [...r.children].map(x => x.className || x.tagName).concat([...r.querySelectorAll('.record-head .record-title, .record-head .record-subtitle')].map(x => x.className)); });
        return { parts, tabsBand: getComputedStyle(list.querySelector('.hero.tabbed')).backgroundColor === band, labels: [...list.querySelectorAll('.tabs button')].map(b => b.textContent), strip: list.querySelector('.strip')?.innerText.replace(/\s+/g, ' ').trim(), filter: !!list.querySelector('.strip select[data-field=member-filter]'), cards };
      });
      if (!same(s.parts, ['hero tabbed', 'strip', 'column']) || !s.tabsBand) tell('the list is ' + JSON.stringify(s.parts));
      if (!same(s.labels, ['All', 'Waiting for answers', 'In review', 'Processed'])) tell('the tabs are ' + JSON.stringify(s.labels));
      if (!s.strip.startsWith('Showing ' + claims.length + ' of ' + claims.length + ' claims Only records that you can see') || !s.filter) tell('the strip says “' + s.strip + '”');
      if (s.cards.some(c => !same(c, ['status ' + c[0].split(' ')[1], 'record-head', 'pairs', 'record-title', 'record-subtitle', 'record-subtitle muted']))) tell('the cards are ' + JSON.stringify(s.cards.slice(0, 2)));
      await p.locator('.toolbar button').focus();
      for (const tab of order) {
        await p.keyboard.press('Tab');
        const v = await tabsInView(p);
        if (v.focused !== tab || !v.focusedIn) tell('the focused tab ' + JSON.stringify(v.focused) + ' is ' + (v.focusedIn ? 'in view' : 'not completely in view') + ' (wanted ' + tab + ')');
      }
      for (const tab of [...order].reverse()) {
        await p.locator('[data-tab=' + tab + ']').focus();
        await p.keyboard.press('Enter');
        await settledIn(p);
        await p.waitForTimeout(100);
        const v = await tabsInView(p), shown = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-claim-id]')].map(n => n.closest('.card').querySelector('.status').className.split(' ')[1]))]);
        if (v.selected !== tab || !v.selectedIn || v.focused !== tab) tell('after choosing ' + tab + ', the selected tab is ' + JSON.stringify(v));
        const want = tab === 'all' ? null : { pending_info: ['wait'], received: ['review'], processed: ['ok', 'no'] }[tab];
        if (want && shown.some(x => !want.includes(x))) tell('tab ' + tab + ' shows ' + JSON.stringify(shown));
      }
      for (const [from, tab] of [['questions', 'pending_info'], ['claims', 'all']]) {
        await tabIn(p, 'home');
        await settledIn(p);
        await p.locator('[data-home] [data-goto=' + from + ']').click();
        await settledIn(p);
        await p.waitForTimeout(150);
        const v = await tabsInView(p);
        if (v.selected !== tab || !v.selectedIn) tell('opened from Home’s ' + from + ', the selected tab is ' + JSON.stringify(v));
      }
      await p.locator('[data-tab=processed]').click();
      await settledIn(p);
      const first = await p.locator('[data-claim-id]').first().getAttribute('data-claim-id');
      await p.locator('[data-claim-id="' + first + '"]').click();
      await p.locator('[data-claim="' + first + '"]').waitFor();
      await settledIn(p);
      await p.locator('.back').click();
      await settledIn(p);
      await p.waitForTimeout(150);
      const v = await tabsInView(p);
      if (v.selected !== 'processed' || !v.selectedIn) tell('back from a claim, the selected tab is ' + JSON.stringify(v));
      await p.locator('[data-tab=all]').click();
      await settledIn(p);
      return out;
    };
    problems.push(...await widths('Claims', p => tabIn(p, 'claims'), test, [768, 760, 390, 360, 320], 14));
    problems.push(...await widths('Claims', p => tabIn(p, 'claims'), null, [1280, 1024], 14));
    return problems;
  };

  const owesLabel = async () => {
    const problems = [], say = text => problems.push(text);
    const current = c => c.eobs.reduce((a, x) => !a || x.version > a.version ? x : a, null);
    const expected = (c, members) => {
      const e = current(c), denied = e ? e.lines.filter(l => l.status === 'denied').length : 0, powers = members.find(m => m.member_id === c.member_id)?.powers || [], owes = powers.some(x => x === 'self' || x === 'guardian') ? 'You owe' : 'Member owes';
      const all = e && denied === e.lines.length;
      const strip = c.status === 'pending_info' ? 'Waiting for answers' : c.status === 'received' ? 'In review' : denied ? (all ? 'All lines denied' : denied + ' of ' + e.lines.length + ' lines denied') + ' · processed' : 'Processed';
      const pairs = !e ? [...c.lines.map(l => ['Billed, ' + l.service.description, cents(l.billed_cents)]), [owes, 'Not processed yet']]
        : denied ? [['Not allowed, whole claim', cents(e.totals.not_allowed_cents)], ['Member cost, paid lines only', cents(e.totals.member_cost_cents) + (all ? ' (no paid lines)' : '')], ['Total billed', cents(e.totals.billed_cents)]]
          : [['Total billed', cents(e.totals.billed_cents)], [owes, cents(e.totals.member_cost_cents)]];
      return { strip, pairs, denied, owes, eob: e?.version || 0 };
    };
    const read = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-claim-id]')].map(n => [n.dataset.claimId, { strip: n.querySelector('.status')?.innerText.trim(), pairs: [...n.querySelectorAll('.pairs .metadata-line')].map(x => [x.children[0].textContent, x.children[1].textContent]), text: n.innerText }])));
    const compare = async name => {
      await nav('claims');
      const { members, claims } = await agentNow(), cards = await read(), cases = new Set();
      for (const c of claims) {
        const want = expected(c, members), seen = cards[c.claim_id];
        if (!seen) { say(name + ', ' + c.claim_id + ' is not listed'); continue; }
        if (seen.strip !== want.strip || !same(seen.pairs, want.pairs)) say(name + ', ' + c.claim_id + ': ' + JSON.stringify([seen.strip, seen.pairs]) + ', but Larkfield’s records give ' + JSON.stringify([want.strip, want.pairs]));
        if (want.denied && /You owe|Member owes/.test(seen.text)) say(name + ', ' + c.claim_id + ': a claim with a denied line says “' + seen.text.match(/You owe|Member owes/)[0] + '”');
        const e = current(c);
        cases.add(!e ? 'no explanation of benefits' : !want.denied ? 'no line denied' : want.pairs[1][1].endsWith('(no paid lines)') ? 'all lines denied' : 'some lines denied');
        if (want.owes === 'Member owes') cases.add('another adult');
        if (e && e.version > 1 && !want.denied && c.eobs.some(x => x.lines.some(l => l.status === 'denied'))) cases.add('a newer explanation after a successful appeal');
      }
      return cases;
    };
    await start();
    const cases = await compare('the fixture');
    for (const x of ['no explanation of benefits', 'no line denied', 'all lines denied', 'some lines denied', 'another adult', 'a newer explanation after a successful appeal']) if (!cases.has(x)) say('the fixture has no claim with ' + x + ', so this proves too little');
    const appeal = (await t.agent('appeals.get', { appeal_id: 'ap-3' })).appeal;
    const before = (await read())[appeal.target.id];
    const pagesFor = async () => {
      const { members, claims } = await agentNow(), full = [], ids = new Set();
      for (const c of claims) full.push((await t.agent('claims.get', { claim_id: c.claim_id })).claim);
      for (const c of full) if (c.eobs.some(e => deniedIn(e))) ids.add(c.claim_id);
      for (const test of [c => !c.eobs.length, c => eobNow(c) && !deniedIn(eobNow(c)) && ownerWords(members, c.member_id) === 'You owe', c => eobNow(c) && !deniedIn(eobNow(c)) && ownerWords(members, c.member_id) === 'Member owes']) { const c = full.find(test); if (c) ids.add(c.claim_id); else say('no claim for one of the claim-page cases, so this proves too little'); }
      return [...ids];
    };
    problems.push(...await claimOwes('the fixture, claim page', await pagesFor()));
    await t.event('appeal.decided', { appeal_id: 'ap-3', outcome: 'overturned', lines: appeal.lines });
    await refresh();
    const later = await compare('an appeal that the plan overturned');
    const after = (await read())[appeal.target.id];
    if (!before || !/lines? denied/.test(before.strip) || !after || /denied/.test(after.strip) || !after.pairs.some(x => x[0] === 'You owe') || !later.has('a newer explanation after a successful appeal')) say('after the overturned appeal, ' + appeal.target.id + ' shows ' + JSON.stringify([before?.strip, after?.strip, after?.pairs]));
    const asked = async () => (await t.agent('claims.get', { claim_id: 'cl-s1' })).claim.info_requests.filter(r => r.status === 'open').length;
    const button = async () => (await $('[data-answer=cl-s1]').count()) ? await $('[data-answer=cl-s1]').innerText() : null, n = await asked();
    if (await button() !== 'Answer ' + n + ' question' + (n === 1 ? '' : 's')) say('with act access, cl-s1 offers ' + JSON.stringify(await button()));
    problems.push(...await claimOwes('after the overturned appeal, claim page', [appeal.target.id]));
    const TOOLS = { accident: ['claims.info.preview', 'claims.info.confirm'], other_coverage: ['coverage.cob.preview', 'coverage.cob.confirm'] };
    for (const left of [[], ['claims.get'], ['claims.info.preview'], ['coverage.cob.confirm'], ['claims.info.confirm', 'coverage.cob.preview']]) {
      hidden = left.map(L);
      await refresh();
      await nav('claims');
      const { members, claims } = await agentNow(), seen = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-answer]')].map(n => [n.dataset.answer, n.innerText.trim()])));
      const want = {};
      for (const c of claims) {
        const acts = (members.find(m => m.member_id === c.member_id)?.powers || []).some(x => ['self', 'guardian', 'act'].includes(x));
        const n = c.status === 'pending_info' && acts && !left.includes('claims.get') ? c.info_requests.filter(r => r.status === 'open' && TOOLS[r.type].every(x => !left.includes(x))).length : 0;
        if (n) want[c.claim_id] = 'Answer ' + n + ' question' + (n === 1 ? '' : 's');
      }
      if (!same(Object.entries(seen).sort(), Object.entries(want).sort())) say((left.length ? 'without ' + left.join(' and ') : 'with every tool') + ': the buttons are ' + JSON.stringify(seen) + ', but Larkfield’s questions and the tools give ' + JSON.stringify(want));
      if (!left.length && !Object.keys(want).length) say('no claim has a question to answer, so this proves too little');
    }
    hidden = [];
    await refresh();
    await grant('view', 'gr-s1');
    await refresh();
    await compare('another adult’s records with view access');
    if (await button() !== null) say('with view access, cl-s1 still offers ' + JSON.stringify(await button()));
    problems.push(...await claimOwes('another adult’s records with view access, claim page', await pagesFor()));
    return problems;
  };

  const asLine = async kind => {
    await start();
    await open('pa', 'pa-o1');
    const held = await hold('pa.request_expedite', kind === 'refused' ? refusal('duplicate_request') : null);
    await click('expedite');
    await held.arrived;
    await nav('appeals');
    held.free();
    await finished();
    await release();
    return same((await look()).away, [AWAY[kind]]);
  };
  const awayFocus = async () => {
    const problems = [];
    for (const kind of ['saved', 'refused']) {
      if (!await asLine(kind)) { problems.push(kind + ': the line does not show'); continue; }
      await $('[data-action=open-away]').focus();
      for (const [how, redraw] of [['Refresh', () => page.evaluate(() => document.querySelector('.toolbar button').click())], ['the search box', () => page.evaluate(() => { const n = document.querySelector('.toolbar input[type=search]'); n.value = ''; n.dispatchEvent(new Event('input', { bubbles: true })); })], ['a member filter', () => page.evaluate(() => { const n = document.querySelector('[data-field=member-filter]'); n.value = ''; n.dispatchEvent(new Event('change', { bubbles: true })); })]]) {
        const before = await page.evaluate(() => document.querySelector('[data-action=open-away]'));
        await redraw();
        await page.waitForTimeout(100);
        await finished();
        const at = await page.evaluate(() => [document.activeElement?.dataset.action || document.activeElement?.tagName, !!document.querySelector('[data-away]')]);
        if (at[0] !== 'open-away' || !at[1]) problems.push(kind + ', after ' + how + ': the focus is on ' + at[0]);
        if (at[0] !== 'open-away') await $('[data-action=open-away]').focus();
      }
      await $('[data-action=open-away]').focus();
      await page.mouse.click(5, 5);
      await page.evaluate(() => document.querySelector('.toolbar button').click());
      await page.waitForTimeout(100);
      await finished();
      if (await page.evaluate(() => document.activeElement?.dataset.action) === 'open-away') problems.push(kind + ': after a click elsewhere, a redraw moves the focus back to “Open its page”');
    }
    return problems;
  };
  const awayOpened = async () => {
    const problems = [];
    for (const kind of ['saved', 'refused']) for (const fail of ['**/api/tools', 'members.list']) {
      const name = kind + ', ' + (fail.includes('tools') ? 'the tool list' : 'the member list') + ' failing';
      if (!await asLine(kind)) { problems.push(name + ': the line does not show'); continue; }
      if (fail.includes('tools')) await failed(fail); else { let seen = 0; await failed('**/api/call', p => p.name === L(fail) && ++seen === 2); }
      await click('open-away');
      await $('#status[data-error=true]').waitFor();
      await t.settled();
      await release();
      const full = s => kind === 'refused' ? s.alerts.some(a => a[0] === 'duplicate_request') : s.flash.some(x => x.startsWith(MADE.expedite));
      const seen = await look();
      if (!full(seen) && !same(seen.away, [AWAY[kind]])) problems.push(name + ': its page shows ' + JSON.stringify([(await $('.page').innerText()).slice(0, 40), seen.flash, seen.alerts, seen.away]));
      await refresh();
      const after = await look();
      if (!full(after) || after.away.length) problems.push(name + ', then a Refresh: it shows ' + JSON.stringify([after.flash, after.alerts, after.away]));
    }
    return problems;
  };
  const resetBlock = async () => {
    const problems = [], previews = () => sentCalls.filter(c => c.name.endsWith('.preview')).length;
    for (const [name, reload, then] of [['the record stays', async () => load({ data: (await t.snapshot()).data }), 'back'], ['the record is gone', fresh, 'gone'], ['the load fails', async () => load({ data: (await t.snapshot()).data }), 'fails']]) {
      if (!await asLine('saved')) { problems.push(name + ': the line does not show'); continue; }
      await open('appeal', 'ap-3');
      await reload();
      await failedRefresh('members.list', 2);
      const before = previews();
      for (const n of [1, 2]) {
        await $('[data-action=preview][data-key="withdraw:ap-3"]').click();
        await page.waitForTimeout(300);
        const said = await page.evaluate(n => { const list = [...document.querySelectorAll('[role=alert][data-code=reset_seen]')].filter(x => x.textContent); const first = list[0]; const kept = first?.dataset.mark === 'first'; if (first && n === 1) first.dataset.mark = 'first'; return { n: list.length, text: first?.textContent || null, kept, away: !!document.querySelector('[data-away]') }; }, n);
        if (previews() !== before) problems.push(name + ', click ' + n + ': a preview was sent');
        if (said.n !== 1 || said.text !== 'Larkfield was reset or loaded with new data since this page last read it, so nothing was sent. Press Refresh first.' || said.away) problems.push(name + ', click ' + n + ': it says ' + JSON.stringify(said));
        if (n === 2 && !said.kept) problems.push(name + ': the second click showed the text again');
      }
      if (then === 'fails') {
        await failedRefresh('members.list', 2);
        await $('[data-action=preview][data-key="withdraw:ap-3"]').click();
        await page.waitForTimeout(300);
        if (previews() !== before || (await look()).alerts.filter(a => a[0] === 'reset_seen').length !== 1) problems.push(name + ': after another failed load, the block or its text is gone');
        if (!await $('[data-action=dismiss-said]').count()) { problems.push(name + ': the text has no Dismiss'); continue; }
        await click('dismiss-said');
        await page.waitForTimeout(200);
        if (await $('[data-said]').count()) problems.push(name + ': Dismiss leaves the text');
        await refresh();
        const left = await look();
        if (left.away.length || left.flash.length || left.alerts.length) problems.push(name + ': after Dismiss and a Refresh, it shows ' + JSON.stringify([left.away, left.flash, left.alerts]));
        await $('[data-action=preview][data-key="withdraw:ap-3"]').click();
        await $('[data-flow="withdraw:ap-3"]').waitFor({ timeout: 8000 }).catch(() => problems.push(name + ': after Dismiss and a Refresh, a preview is still blocked'));
        await t.settled();
        continue;
      }
      await refresh();
      const seen = await look();
      if (then === 'back') {
        if (!same(seen.away, [AWAY.saved]) || seen.alerts.some(a => a[0] === 'reset_seen')) problems.push(name + ': after the new data has loaded, it shows ' + JSON.stringify([seen.away, seen.alerts]));
        if (await $('[data-action=open-away]').count()) { await click('open-away'); await $('[data-pa=pa-o1]').waitFor(); await t.settled(); if (!(await look()).flash.some(x => x.startsWith(MADE.expedite))) problems.push(name + ': its own page does not show the result'); }
      } else {
        if (seen.away.length || seen.flash.length || seen.alerts.length) problems.push(name + ': after the new data has loaded, it shows ' + JSON.stringify([seen.away, seen.flash, seen.alerts]));
        await $('[data-action=preview][data-key="withdraw:ap-3"]').click();
        await $('[data-flow="withdraw:ap-3"]').waitFor({ timeout: 8000 }).catch(() => problems.push(name + ': the block did not end'));
        await t.settled();
      }
    }
    return problems;
  };

  const ZONE = 'America/New_York', flat = x => String(x ?? '').replace(/[\s\u202f\u00a0]+/g, ' ').trim();
  const zoned = (iso, o) => flat(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, ...o }).format(new Date(iso)));
  const atText = iso => zoned(iso, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const dayText = iso => zoned(iso, { month: 'short', day: 'numeric', year: 'numeric' });
  const dateText = d => flat(new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(d + 'T00:00:00Z')));
  const dueByText = iso => 'Decision due by ' + zoned(iso, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const unitsText = n => n + ' unit' + (n === 1 ? '' : 's');
  const spanText = x => unitsText(x.units) + ', ' + dateText(x.valid_from) + ' to ' + dateText(x.valid_until);
  const REASONS = { out_of_network: 'out of network', prior_auth_missing: 'no prior authorization covered it', other_party_liable: 'another party is responsible for it', missing_information: 'the plan’s questions were not answered in time' };
  const PA_WORDS = { pending: 'Pending', info_requested: 'Plan asked for information', approved: 'Approved', denied: 'Denied', withdrawn: 'Withdrawn', expired: 'Ended' };
  const APPEAL_WORDS = { under_review: 'Under review', info_requested: 'Plan asked for information', upheld: 'Upheld: the denial stands', overturned: 'Overturned: the plan reversed its denial', withdrawn: 'Withdrawn' };
  const PARTLY = 'Partly overturned: the plan reversed its denial of some lines';
  const OPEN_APPEALS = ['under_review', 'info_requested'], OPEN_PAS = ['pending', 'info_requested'];
  const appealWords = a => a.status === 'overturned' && a.lines && a.outcome?.lines && a.outcome.lines.length < a.lines.length ? PARTLY : APPEAL_WORDS[a.status];
  const whoOf = (members, id) => { const m = members.find(x => x.member_id === id); return m ? m.name + ' (' + RELATIONS[m.relation] + ')' : 'another person'; };
  const ownerWords = (members, id) => (members.find(m => m.member_id === id)?.powers || []).some(p => p === 'self' || p === 'guardian') ? 'You owe' : 'Member owes';
  const eobNow = c => c.eobs.reduce((a, x) => !a || x.version > a.version ? x : a, null);
  const deniedIn = e => e ? e.lines.filter(l => l.status === 'denied').length : 0;
  const readRecord = () => page.evaluate(() => {
    const t = n => n ? n.textContent.replace(/[\s\u202f\u00a0]+/g, ' ').trim() : null;
    const art = document.querySelector('.page article');
    if (!art) return null;
    const hero = art.querySelector(':scope > .hero > div'), col = art.querySelector(':scope > .column');
    const pairs = root => root ? [...root.querySelectorAll('.metadata-line')].map(x => [t(x.children[0]), t(x.children[1])]) : [];
    const kind = n => n.dataset.summary ? 'summary' : n.dataset.appeals ? 'appeals' : n.dataset.actions ? 'actions' : n.dataset.orphans ? 'orphans' : n.classList.contains('reference') ? 'reference' : t(n.querySelector(':scope > h3')) || 'card';
    const summary = col.querySelector(':scope > [data-summary]'), appeals = col.querySelector(':scope > [data-appeals]'), eob = [...col.children].find(n => t(n.querySelector(':scope > h3')) === 'Explanation of benefits');
    const help = summary?.querySelector('[data-not-allowed-help]');
    return {
      hero: [...hero.children].map(t), big: hero.querySelector('.big') ? t(hero.querySelector('.big')) : null, parts: [...col.children].map(kind),
      strip: t(summary?.querySelector(':scope > .status')), summary: pairs(summary?.querySelector('.record-pad')),
      help: help ? (help.previousElementSibling?.lastElementChild?.firstElementChild?.textContent === 'Member cost, paid lines only' ? 'summary' : 'misplaced') : eob?.lastElementChild?.matches('[data-not-allowed-help]') ? 'eob' : null,
      helps: art.querySelectorAll('[data-not-allowed-help]').length,
      services: [...art.querySelectorAll('[data-line]')].map(n => [...n.children].map(t)),
      eobs: [...art.querySelectorAll('[data-eob-version]')].map(d => ({ open: d.open, lines: [...d.querySelectorAll('[data-eob-line]')].map(l => [t(l.querySelector('strong')), pairs(l)]), totals: pairs(d.querySelector('[data-totals]')) })),
      questions: art.querySelectorAll('[data-request]').length,
      window: pairs(appeals?.querySelector('.record-pad > .pairs')), state: appeals?.querySelector('[data-appeal-state]')?.dataset.appealState || null, stateText: t(appeals?.querySelector('[data-appeal-state]')),
      links: [...art.querySelectorAll('[data-appeal-link]')].map(n => [n.dataset.appealLink, n.innerText.replace(/[\s\u202f\u00a0]+/g, ' ').trim(), n.tagName]),
      target: art.querySelector('[data-target]')?.innerText.replace(/[\s\u202f\u00a0]+/g, ' ').trim() || null, statements: [...art.querySelectorAll('[data-statement-at]')].map(n => [...n.children].map(t)),
      actions: col.querySelector('[data-actions]') ? { title: t(col.querySelector('[data-actions] > h3')), buttons: [...col.querySelectorAll('[data-actions] button')].map(t) } : null,
      reference: t(col.querySelector(':scope > .reference')), all: t(art)
    };
  });
  const recordLayout = (name, kind, id, list = WIDTHS) => widths(name, async p => {
    await tabIn(p, kind === 'pa' ? 'menu' : LISTS[kind]);
    if (kind === 'pa') await p.locator('[data-goto=pas]').click();
    await p.locator('[data-' + kind + '-id="' + id + '"]').click();
    await p.locator('[data-' + kind + '="' + id + '"]').waitFor();
  }, null, list, 40);

  const placeText = a => [a?.street, a?.town, a?.state].join(', ');
  const SPECIALTY_WORDS = { 'Clinic/Center, Physical Therapy': 'Physical Therapy', 'Radiology, Diagnostic Radiology': 'Diagnostic Radiology', 'Family Medicine': 'Family Medicine', 'Orthopaedic Surgery': 'Orthopaedic Surgery', 'General Acute Care Hospital': 'General Acute Care Hospital' };
  const providerPair = p => ['Provider', SPECIALTY_WORDS[p.specialty] + placeText(p.address)];
  const MARK_WORDS = { PA: 'prior authorization required', QL: 'quantity limit' };
  const drugPairs = s => s.category === 'pharmacy' ? [['Plan’s drug list', 'Tier ' + s.drug_list?.tier + (s.drug_list?.marks || []).map(m => MARK_WORDS[m]).join(' · ').replace(/^./, x => x.toUpperCase())]] : [];

  const claimWant = (c, members, now) => {
    const e = eobNow(c), denied = deniedIn(e), all = !!e && denied === e.lines.length, owes = ownerWords(members, c.member_id), w = c.appeal_window;
    const outcome = o => !o ? 'Not processed yet' : o.status === 'denied' ? 'Denied: ' + REASONS[o.reason] : 'Paid · member cost ' + cents(o.member_cost_cents) + ' · plan paid ' + cents(o.plan_paid_cents) + (o.pa_id ? ' · covered by a prior authorization (' + unitsText(o.pa_units) + ')' : '');
    return {
      hero: [c.provider.name, whoOf(members, c.member_id) + ' · ' + (c.provider.in_network ? 'In network' : 'Out of network'), ...(e && denied ? [all ? 'All lines denied' : denied + ' of ' + e.lines.length + ' lines denied', 'Not allowed, whole claim: ' + cents(e.totals.not_allowed_cents)] : e ? [cents(e.totals.member_cost_cents), owes] : ['Not processed yet'])],
      strip: c.status === 'pending_info' ? 'Waiting for answers' : c.status === 'received' ? 'In review' : denied ? (all ? 'All lines denied' : denied + ' of ' + e.lines.length + ' lines denied') + ' · processed' : 'Processed',
      summary: [...(denied ? [['Not allowed, whole claim', cents(e.totals.not_allowed_cents)], ['Member cost, paid lines only', cents(e.totals.member_cost_cents) + (all ? ' (no paid lines)' : '')]] : []),
        ...(e ? [['Total billed', cents(e.totals.billed_cents)], ['Allowed', cents(e.totals.allowed_cents)], ['Plan paid', cents(e.totals.plan_paid_cents)], ...(denied ? [] : [['Not allowed', cents(e.totals.not_allowed_cents)]])] : []),
        ['Received', atText(c.received_at)], [c.status === 'received' ? 'Review due' : c.status === 'pending_info' ? 'Reviewed (waiting for answers)' : 'Reviewed', atText(c.review_at)], providerPair(c.provider)],
      help: denied ? 'summary' : e ? 'eob' : null, helps: e ? 1 : 0,
      services: c.lines.map(l => ['Line ' + l.position + ' · ' + l.service.description, dateText(l.service_date) + ' · ' + unitsText(l.units) + ' · billed ' + cents(l.billed_cents) + (l.emergency ? ' · emergency' : '') + (l.possible_accident ? ' · may be accident-related' : ''), outcome(l.outcome)]),
      eobs: [...c.eobs].sort((a, b) => b.version - a.version).map((x, i) => {
        const own = deniedIn(x), label = own ? 'Member cost, paid lines only' : denied ? 'Member cost' : owes;
        return { open: i === 0, lines: x.lines.map(l => { const on = c.lines.find(y => y.line_id === l.line_id); return ['Line ' + on.position + ' · ' + on.service.description + ' · ' + l.status, l.status === 'denied' ? [['Reason', REASONS[l.reason]], ['Not allowed', cents(l.not_allowed_cents)]] : [['Allowed', cents(l.allowed_cents)], ['Copay', cents(l.copay_cents)], ['Deductible', cents(l.deductible_cents)], ['Coinsurance', cents(l.coinsurance_cents)], ['Member cost', cents(l.member_cost_cents)], ['Plan paid', cents(l.plan_paid_cents)], ['Not allowed', cents(l.not_allowed_cents)]]]; }),
          totals: [['Total billed', cents(x.totals.billed_cents)], ['Allowed', cents(x.totals.allowed_cents)], [label, cents(x.totals.member_cost_cents) + (own && own === x.lines.length ? ' (no paid lines)' : '')], ['Plan paid', cents(x.totals.plan_paid_cents)], ['Not allowed', cents(x.totals.not_allowed_cents)]] };
      }),
      questions: c.info_requests.length,
      parts: ['summary', ...(c.info_requests.length ? ['Questions from the plan'] : []), 'Services', ...(c.eobs.length ? ['Explanation of benefits'] : []), ...(w || c.appeal_ids.length ? ['appeals'] : [])],
      window: w ? [['Denial notice', atText(w.notice_at)], ['Filing window', (Date.parse(w.ends_at) <= Date.parse(now) ? 'ended ' : 'until ') + atText(w.ends_at)], ...(w.closing_notice_at ? [['Closing reminder', atText(w.closing_notice_at)]] : [])] : [],
      reference: null
    };
  };
  const compareClaim = async (name, id) => {
    const out = [], { members } = await agentNow(), c = (await t.agent('claims.get', { claim_id: id })).claim, now = (await t.snapshot()).virtual_now;
    await open('claim', id);
    const seen = await readRecord(), want = claimWant(c, members, now);
    if (!seen) return [name + ': the claim page did not open'];
    for (const k of Object.keys(want)) if (!same(seen[k], want[k])) out.push(name + ', ' + k + ': ' + JSON.stringify(seen[k]).slice(0, 400) + ', but Larkfield’s claim gives ' + JSON.stringify(want[k]).slice(0, 400));
    const appeals = (await t.agent('appeals.list')).appeals;
    const links = c.appeal_ids.map(a => { const x = appeals.find(y => y.appeal_id === a); return [a, x ? 'Appeal · ' + appealWords(x) + ' Filed ' + atText(x.filed_at) : 'Appeal Not loaded', x ? 'BUTTON' : 'DIV']; });
    if (!same(seen.links, links)) out.push(name + ', appeal rows: ' + JSON.stringify(seen.links) + ', but Larkfield gives ' + JSON.stringify(links));
    if (deniedIn(eobNow(c)) && /You owe|Member owes/.test(seen.all)) out.push(name + ': a claim with a denied line says “' + seen.all.match(/You owe|Member owes/)[0] + '”');
    return out;
  };

  const claimPage = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    await t.event('claim.received', { claim_id: 'cl-p1', member_id: 'm-3', provider_id: 'pv-1', lines: [{ line_id: 'ln-1', service_id: 'svc-office-visit', service_date: '2027-01-07', units: 1, billed_cents: 21000, emergency: false, possible_accident: false }] });
    await refresh();
    const { members, claims } = await agentNow(), full = [];
    for (const c of claims) full.push((await t.agent('claims.get', { claim_id: c.claim_id })).claim);
    const pick = (label, test) => { const c = full.find(test); if (!c) say('the stage has no claim with ' + label + ', so this proves too little'); return c ? [label, c.claim_id] : null; };
    const owns = c => ownerWords(members, c.member_id);
    const cases = [
      pick('some lines denied', c => deniedIn(eobNow(c)) && deniedIn(eobNow(c)) < eobNow(c).lines.length),
      pick('all lines denied', c => eobNow(c) && deniedIn(eobNow(c)) === eobNow(c).lines.length),
      pick('no line denied, yours', c => eobNow(c) && !deniedIn(eobNow(c)) && owns(c) === 'You owe' && eobNow(c).totals.member_cost_cents > 0),
      pick('no line denied, another adult', c => eobNow(c) && !deniedIn(eobNow(c)) && owns(c) === 'Member owes' && eobNow(c).totals.member_cost_cents > 0),
      pick('an older explanation with a denied line', c => c.eobs.length > 1 && !deniedIn(eobNow(c)) && c.eobs.some(e => deniedIn(e))),
      pick('questions and no explanation', c => c.status === 'pending_info' && c.info_requests.length > 0),
      pick('in review', c => c.status === 'received')
    ].filter(Boolean);
    for (const [label, id] of cases) problems.push(...await compareClaim(label + ' (' + id + ')', id));
    problems.push(...await recordLayout('Claim page with a denied line', 'claim', cases[0]?.[1] || 'cl-14'));
    problems.push(...await recordLayout('Claim page with questions', 'claim', 'cl-o1', [1280, 760, 320]));
    return problems;
  };

  const paWant = (p, members, appeals) => {
    const open = OPEN_PAS.includes(p.status), w = p.appeal_window;
    return {
      hero: [p.service.description, whoOf(members, p.member_id) + ' · ' + p.provider.name + (p.provider.in_network ? '' : ' (out of network)'), ...(open ? [dayText(p.due_at), dueByText(p.due_at)] : [PA_WORDS[p.status], ...(p.approved ? [spanText(p.approved)] : p.decided_at ? ['Decided ' + atText(p.decided_at)] : [])])],
      strip: PA_WORDS[p.status] + (p.overdue && open ? ' · decision overdue' : ''),
      summary: [['Requested', spanText(p.requested)], ...(p.approved ? [['Approved', spanText(p.approved) + ' (ends 11:59 PM on the last day)'], ['Units used', p.units_used + ' of ' + p.approved.units]] : []), ['Submitted', atText(p.submitted_at)],
        ['Decision due', atText(p.due_at) + (p.overdue && open ? ' · overdue since ' + atText(p.overdue_at) : '')], ...(p.decided_at ? [['Decided', atText(p.decided_at)]] : []), ...(p.expired_at ? [['Ended', atText(p.expired_at)]] : []), providerPair(p.provider), ...drugPairs(p.service)],
      parts: ['summary', ...(p.info_requests.length ? ['Information the plan asked for'] : []), 'Expedited review', ...(p.covered_submissions.length ? ['Later requests this approval already covers'] : []), ...(w || p.appeal_ids.length ? ['appeals'] : [])],
      links: p.appeal_ids.map(a => { const x = appeals.find(y => y.appeal_id === a); return [a, x ? 'Appeal · ' + appealWords(x) + ' Filed ' + atText(x.filed_at) : 'Appeal Not loaded', x ? 'BUTTON' : 'DIV']; }),
      reference: null
    };
  };
  const readCards = (kind) => page.evaluate(kind => [...document.querySelectorAll('[data-' + kind + '-id]')].map(n => { const t = x => x ? x.textContent.replace(/[\s\u202f\u00a0]+/g, ' ').trim() : null; return { id: n.dataset[kind === 'pa' ? 'paId' : 'appealId'], strip: t(n.querySelector('.status')), title: t(n.querySelector('.record-title')), subs: [...n.querySelectorAll('.record-subtitle')].map(t), pairs: [...n.querySelectorAll('.pairs .metadata-line')].map(x => [t(x.children[0]), t(x.children[1])]) }; }), kind);
  const readList = (section) => page.evaluate(section => { const t = x => x ? x.textContent.replace(/[\s\u202f\u00a0]+/g, ' ').trim() : null, list = document.querySelector('[data-list=' + section + ']'); return list ? { parts: [...list.children].map(n => n.className), tabs: [...list.querySelectorAll('.tabs button')].map(t), pressed: list.querySelector('.tabs [aria-pressed=true]')?.dataset.tab, strip: list.querySelector('.strip p')?.innerText.replace(/[\s\u202f\u00a0]+/g, ' ').trim(), filter: !!list.querySelector('.strip select[data-field=member-filter]'), kickers: [...list.querySelectorAll('.kicker')].map(t) } : null; }, section);
  const listCheck = async (name, section, kind, records, tabs, groups, card, member = '') => {
    const out = [];
    for (const [tab, test] of tabs) {
      if (!await $('[data-list=' + section + '] [data-tab=' + tab + ']').count()) { out.push(name + ': the list has no tab ' + tab); continue; }
      await $('[data-list=' + section + '] [data-tab=' + tab + ']').click();
      await t.idle();
      const shown = records.filter(x => (!member || x.member_id === member) && test(x)), seen = await readList(section), cards = await readCards(kind);
      const kickers = groups.map(([label, g]) => [label, shown.filter(g).length]).filter(x => x[1]).map(([label, n]) => label + ' · ' + n);
      const noun = section === 'pas' ? 'authorization' : 'appeal';
      const want = { parts: ['hero tabbed', 'strip', 'column'], tabs: tabs.map(x => x[2]), pressed: tab, strip: 'Showing ' + shown.length + ' of ' + records.length + ' ' + noun + (records.length === 1 ? '' : 's') + ' Only records that you can see', filter: true, kickers };
      for (const k of Object.keys(want)) if (!same(seen?.[k], want[k])) out.push(name + ', tab ' + tab + ', ' + k + ': ' + JSON.stringify(seen?.[k]) + ', but Larkfield gives ' + JSON.stringify(want[k]));
      const wanted = groups.flatMap(([, g]) => shown.filter(g).sort((a, b) => Date.parse(b[section === 'pas' ? 'submitted_at' : 'filed_at']) - Date.parse(a[section === 'pas' ? 'submitted_at' : 'filed_at']))).map(card);
      if (!same(cards, wanted)) out.push(name + ', tab ' + tab + ', cards: ' + JSON.stringify(cards).slice(0, 500) + ', but Larkfield gives ' + JSON.stringify(wanted).slice(0, 500));
    }
    if (await $('[data-list=' + section + '] [data-tab=all]').count()) { await $('[data-list=' + section + '] [data-tab=all]').click(); await t.idle(); }
    return out;
  };

  const paPage = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    await t.event('pa.submitted', { pa_id: 'pa-p1', member_id: 'm-1', provider_id: 'pv-3', service_id: 'svc-physical-therapy', units: 4, valid_from: '2027-02-01', valid_until: '2027-04-30' });
    await t.event('pa.decided', { pa_id: 'pa-p1', decision: 'approved', units: 2, valid_from: '2027-02-01', valid_until: '2027-03-15' });
    await refresh();
    const { members, pas, appeals } = await agentNow();
    const card = p => ({ id: p.pa_id, strip: PA_WORDS[p.status] + (p.overdue && OPEN_PAS.includes(p.status) ? ' · decision overdue' : ''), title: p.service.description, subs: [whoOf(members, p.member_id), p.provider.name],
      pairs: OPEN_PAS.includes(p.status) ? [['Decision due', atText(p.due_at)]] : p.approved ? [['Approved', spanText(p.approved)], ['Units used', p.units_used + ' of ' + p.approved.units]] : [['Submitted', dayText(p.submitted_at)], ...(p.decided_at ? [['Decided', dayText(p.decided_at)]] : [])] });
    const tabs = [['all', () => true, 'All'], ['open', p => OPEN_PAS.includes(p.status), 'Open'], ['decided', p => !OPEN_PAS.includes(p.status), 'Decided']], groups = [['Open', p => OPEN_PAS.includes(p.status)], ['Decided', p => !OPEN_PAS.includes(p.status)]];
    await nav('pas');
    problems.push(...await listCheck('the list', 'pas', 'pa', pas, tabs, groups, card));
    await $('[data-field=member-filter]').selectOption(CASEY);
    await t.idle();
    problems.push(...await listCheck('the list filtered to Casey', 'pas', 'pa', pas, tabs, groups, card, CASEY));
    await $('[data-field=member-filter]').selectOption('');
    await t.idle();
    const kinds = new Set();
    for (const x of pas) {
      const p = (await t.agent('pa.get', { pa_id: x.pa_id })).pa;
      await open('pa', p.pa_id);
      const seen = await readRecord(), want = paWant(p, members, appeals);
      if (!seen) { say(p.pa_id + ': the page did not open'); continue; }
      kinds.add(p.status);
      for (const k of Object.keys(want)) if (!same(seen[k], want[k])) say(p.pa_id + ', ' + k + ': ' + JSON.stringify(seen[k]).slice(0, 400) + ', but Larkfield’s authorization gives ' + JSON.stringify(want[k]).slice(0, 400));
    }
    for (const s of ['pending', 'info_requested', 'approved', 'denied', 'expired']) if (!kinds.has(s)) say('no authorization is ' + s + ', so this proves too little');
    problems.push(...await recordLayout('Authorization page with an appeal form', 'pa', 'pa-5'));
    problems.push(...await recordLayout('Authorization page with expedited review', 'pa', 'pa-o1', [1280, 760, 320]));
    problems.push(...await widths('Prior authorizations', async p => { await tabIn(p, 'menu'); await p.locator('[data-goto=pas]').click(); }, null, WIDTHS, 14));
    await t.advance('2027-02-05T17:00:00Z');
    await t.event('pa.decided', { pa_id: 'pa-o1', decision: 'approved', units: 1, valid_from: '2027-02-10', valid_until: '2027-03-31' });
    await refresh();
    const late = await agentNow(), overdue = late.pas.filter(p => p.overdue);
    if (!overdue.some(p => OPEN_PAS.includes(p.status)) || !overdue.some(p => !OPEN_PAS.includes(p.status))) say('no authorization is overdue and open, and another overdue and decided, so this proves too little');
    await nav('pas');
    const lateCards = await readCards('pa');
    for (const x of overdue) {
      const seen = lateCards.find(c => c.id === x.pa_id);
      if (!same(seen, card(x))) say('after its due time, ' + x.pa_id + '’s card: ' + JSON.stringify(seen) + ', but Larkfield gives ' + JSON.stringify(card(x)));
      const p = (await t.agent('pa.get', { pa_id: x.pa_id })).pa, want = paWant(p, late.members, late.appeals);
      await open('pa', p.pa_id);
      const page_ = await readRecord();
      for (const k of ['hero', 'strip', 'summary']) if (!same(page_?.[k], want[k])) say('after its due time, ' + p.pa_id + ', ' + k + ': ' + JSON.stringify(page_?.[k]) + ', but Larkfield gives ' + JSON.stringify(want[k]));
    }
    return problems;
  };

  const appealWant = (a, members, target) => {
    const open = OPEN_APPEALS.includes(a.status), claim = a.target.type === 'claim', line = id => { const l = target.lines.find(x => x.line_id === id); return 'line ' + l.position + ' (' + l.service.description + ')'; };
    const named = claim ? 'Appeal on the ' + target.provider.name + ' claim received ' + dayText(target.received_at) : 'Appeal on the prior authorization for ' + target.service.description;
    const cap = x => x[0].toUpperCase() + x.slice(1), person = id => members.find(m => m.member_id === id)?.name || 'Another person';
    return {
      hero: [named, whoOf(members, a.member_id), ...(open ? [dayText(a.due_at), dueByText(a.due_at)] : [appealWords(a), ...(a.decided_at ? ['Decided ' + atText(a.decided_at)] : a.withdrawn_at ? ['Withdrawn ' + atText(a.withdrawn_at)] : [])])],
      strip: appealWords(a) + (a.expedited ? ' · expedited' : '') + (a.overdue && open ? ' · decision overdue' : ''),
      summary: [...(a.lines ? [['Lines', cap(a.lines.map(line).join(', '))]] : []), ['Filed', atText(a.filed_at)], ['Decision due', atText(a.due_at) + (a.overdue && open ? ' · overdue since ' + atText(a.overdue_at) : '')],
        ...(a.decided_at ? [['Decided', atText(a.decided_at)]] : []), ...(a.withdrawn_at ? [['Withdrawn', atText(a.withdrawn_at)]] : []),
        ...(a.outcome ? [['Outcome', a.outcome.lines ? 'Lines repriced: ' + a.outcome.lines.map(line).join(', ') : 'Approved ' + unitsText(a.outcome.units) + ' until ' + dateText(a.outcome.valid_until)]] : [])],
      target: claim ? 'The claim ' + target.provider.name : 'The prior authorization ' + target.service.description,
      statements: a.statements.map(s => [atText(s.at) + ' · ' + person(s.by), flat(s.text)]),
      parts: ['summary', ...(a.statements.length ? ['Statements'] : []), ...(a.info_requests.length ? ['Information the plan asked for'] : []), open ? 'actions' : 'card'],
      actions: open ? { title: 'Add a statement', buttons: ['Withdraw appeal…', 'Add statement'] } : null,
      reference: null
    };
  };

  const appealPage = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const { members, appeals } = await agentNow(), full = [];
    for (const x of appeals) full.push((await t.agent('appeals.get', { appeal_id: x.appeal_id })).appeal);
    const shortOf = async a => a.target.type === 'claim' ? (await t.agent('claims.get', { claim_id: a.target.id })).claim.provider.name + ' claim' : (await t.agent('pa.get', { pa_id: a.target.id })).pa.service.description + ' authorization';
    const shorts = Object.fromEntries(await Promise.all(appeals.map(async a => [a.appeal_id, await shortOf(a)])));
    const card = a => ({ id: a.appeal_id, strip: appealWords(a) + (a.expedited ? ' · expedited' : '') + (a.overdue && OPEN_APPEALS.includes(a.status) ? ' · decision overdue' : ''), title: shorts[a.appeal_id], subs: [whoOf(members, a.member_id), 'Filed ' + dayText(a.filed_at)],
      pairs: OPEN_APPEALS.includes(a.status) ? [['Decision due', atText(a.due_at)]] : a.decided_at ? [['Decided', dayText(a.decided_at)]] : a.withdrawn_at ? [['Withdrawn', dayText(a.withdrawn_at)]] : [] });
    const tabs = [['all', () => true, 'All'], ['open', a => OPEN_APPEALS.includes(a.status), 'Open'], ['closed', a => !OPEN_APPEALS.includes(a.status), 'Closed']], groups = [['Open', a => OPEN_APPEALS.includes(a.status)], ['Closed', a => !OPEN_APPEALS.includes(a.status)]];
    await nav('appeals');
    problems.push(...await listCheck('the list', 'appeals', 'appeal', appeals, tabs, groups, card));
    await $('[data-field=member-filter]').selectOption('m-1');
    await t.idle();
    problems.push(...await listCheck('the list filtered to Jordan', 'appeals', 'appeal', appeals, tabs, groups, card, 'm-1'));
    await $('[data-field=member-filter]').selectOption('');
    await t.idle();
    const kinds = new Set();
    for (const a of full) {
      const target = a.target.type === 'claim' ? (await t.agent('claims.get', { claim_id: a.target.id })).claim : (await t.agent('pa.get', { pa_id: a.target.id })).pa;
      await open('appeal', a.appeal_id);
      const seen = await readRecord(), want = appealWant(a, members, target);
      if (!seen) { say(a.appeal_id + ': the page did not open'); continue; }
      kinds.add(a.status + ':' + a.target.type);
      for (const k of Object.keys(want)) if (!same(seen[k], want[k])) say(a.appeal_id + ', ' + k + ': ' + JSON.stringify(seen[k]).slice(0, 400) + ', but Larkfield’s appeal gives ' + JSON.stringify(want[k]).slice(0, 400));
      if (!await $('[data-target]').count()) continue;
      await $('[data-target]').click();
      await $('[data-' + (a.target.type === 'claim' ? 'claim' : 'pa') + '="' + a.target.id + '"]').waitFor({ timeout: 8000 }).catch(() => say(a.appeal_id + ': “' + want.target + '” does not open ' + a.target.id));
      await t.settled();
      await back();
      if (!await $('[data-appeal="' + a.appeal_id + '"]').count()) say(a.appeal_id + ': Back from its target does not return to the appeal');
    }
    for (const s of ['under_review:claim', 'under_review:pa', 'upheld:claim', 'overturned:claim']) if (!kinds.has(s)) say('no appeal is ' + s + ', so this proves too little');
    problems.push(...await recordLayout('Appeal page with its forms', 'appeal', 'ap-3'));
    problems.push(...await widths('Appeals', p => tabIn(p, 'appeals'), null, WIDTHS, 14));
    await t.event('appeal.decided', { appeal_id: 'ap-3', outcome: 'upheld' });
    await refresh();
    const late = (await t.agent('appeals.get', { appeal_id: 'ap-3' })).appeal, lateWant = appealWant(late, members, (await t.agent('claims.get', { claim_id: late.target.id })).claim);
    if (!late.overdue || late.status !== 'upheld') say('ap-3 was not decided after its due time, so this proves too little');
    await open('appeal', 'ap-3');
    const latePage = await readRecord();
    for (const k of ['hero', 'strip', 'summary']) if (!same(latePage?.[k], lateWant[k])) say('ap-3 decided after its due time, ' + k + ': ' + JSON.stringify(latePage?.[k]) + ', but Larkfield gives ' + JSON.stringify(lateWant[k]));
    await nav('appeals');
    const lateCard = (await readCards('appeal')).find(x => x.id === 'ap-3'), wantCard = card((await t.agent('appeals.list')).appeals.find(x => x.appeal_id === 'ap-3'));
    if (!same(lateCard, wantCard)) say('ap-3 decided after its due time, its card: ' + JSON.stringify(lateCard) + ', but Larkfield gives ' + JSON.stringify(wantCard));
    return problems;
  };

  const fileByAgent = async (type, id, lines) => {
    const args = { target_type: type, target_id: id, statement: 'Please review this again.', ...(type === 'pa' ? { expedited: false, urgency_attested: false } : {}) };
    const asked = await t.agent('appeals.file.preview', args);
    if (!asked.preview) throw Error('The preview of an appeal on ' + id + ' gives ' + JSON.stringify(asked).slice(0, 300));
    const token = asked.preview.token;
    await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
    const r = await t.agent('appeals.file.confirm', { ...args, token, expected_version: await t.version(), request_id: 'pages-state-' + (++events) });
    if (r.status !== 'committed') throw Error('Filing on ' + id + ': ' + JSON.stringify(r));
    return r.appeal.appeal_id;
  };
  const withdrawByAgent = async appeal => {
    const token = (await t.agent('appeals.withdraw.preview', { appeal_id: appeal })).preview.token;
    await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
    const r = await t.agent('appeals.withdraw.confirm', { appeal_id: appeal, token, expected_version: await t.version(), request_id: 'pages-state-' + (++events) });
    if (r.status !== 'committed') throw Error('Withdrawing ' + appeal + ': ' + JSON.stringify(r));
  };
  const appealState = async () => {
    const problems = [], say = text => problems.push(text);
    const sentence = (code, what, rec, name) => ({
      open: 'An appeal on this ' + what + ' is under review.', info: 'An appeal on this ' + what + ' is open: the plan asked for information.',
      upheld: 'The appeal on this ' + what + ' was upheld, so the denial stands. There is one appeal level, so it cannot be appealed again.',
      overturned: 'The appeal on this ' + what + ' was overturned, so the plan reversed its denial. There is one appeal level, so it cannot be appealed again.',
      partly: 'The appeal on this ' + what + ' was partly overturned: the plan reversed its denial of some lines. There is one appeal level, so it cannot be appealed again.',
      closed: 'The time to appeal this ' + what + ' ended ' + atText(rec.appeal_window.ends_at) + ', so it can no longer be appealed.',
      view: 'Only someone who can act on ' + name + '’s records can file an appeal.', policy: 'Filing appeals is not allowed by the current policy.'
    })[code];
    const CODES = { open: 'open', info: 'open', upheld: 'decided', overturned: 'decided', partly: 'decided', closed: 'closed', view: 'view', policy: 'policy', form: 'form' };
    const see = async (kind, id, code, ended, larkfield) => {
      const name = kind + ' ' + id + ' (' + code + ')', what = kind === 'claim' ? 'claim' : 'authorization';
      const rec = kind === 'claim' ? (await t.agent('claims.get', { claim_id: id })).claim : (await t.agent('pa.get', { pa_id: id })).pa;
      const appeals = (await t.agent('appeals.list')).appeals.filter(a => a.target.id === id), last = appeals.sort((a, b) => Date.parse(b.filed_at) - Date.parse(a.filed_at))[0];
      if (larkfield && !larkfield(rec, last)) say(name + ': Larkfield’s records are not in that state, so this proves nothing (' + JSON.stringify([rec.status, last?.status]) + ')');
      await open(kind, id);
      const seen = await readRecord(), w = rec.appeal_window;
      if (!seen) { say(name + ': the page did not open'); return; }
      const filing = seen.window.find(x => x[0] === 'Filing window');
      if (!w || !filing || filing[1] !== (ended ? 'ended ' : 'until ') + atText(w.ends_at)) say(name + ': the window says ' + JSON.stringify(filing) + ', but Larkfield’s window ends ' + (w && atText(w.ends_at)) + (ended ? ' and Larkfield says it has closed' : ''));
      if (seen.state !== CODES[code]) say(name + ': the page says whether an appeal is possible as “' + seen.state + '”: ' + seen.stateText);
      const owner = (await agentNow()).members.find(m => m.member_id === rec.member_id)?.name;
      if (code === 'form') { if (!(seen.stateText || '').startsWith('File an appeal') || !(seen.stateText || '').includes('Filing window: until ' + atText(w.ends_at) + '.')) say(name + ': the form says ' + seen.stateText); }
      else if (seen.stateText !== sentence(code, what, rec, owner)) say(name + ': it says “' + seen.stateText + '”');
    };
    const withdraw = async (appeal, what, ends, before) => {
      const k = 'withdraw:' + appeal, name = 'withdrawing ' + appeal + (before ? ' before' : ' after') + ' the window’s end';
      const told = (await t.agent('appeals.withdraw.preview', { appeal_id: appeal })).preview.changes.window_ends_at;
      if (told !== ends) say(name + ': Larkfield’s preview gives the end ' + told + ', not ' + ends);
      await open('appeal', appeal);
      const token = await preview(k);
      const flow = await page.evaluate(k => { const f = document.querySelector('[data-flow="' + k + '"]'), t = x => x ? x.textContent.replace(/[\s\u202f\u00a0]+/g, ' ').trim() : null; return { line: [...f.querySelectorAll('.metadata-line')].map(x => [t(x.children[0]), t(x.children[1])]).find(x => x[0] === 'End of the filing window'), note: t(f.querySelector('[data-withdraw-note]')), all: t(f) }; }, k);
      if (!same(flow.line, ['End of the filing window', atText(ends)])) say(name + ': the preview shows ' + JSON.stringify(flow.line));
      if (flow.note !== 'Withdrawing closes this appeal. Once the filing window has ended, no new appeal can be filed on this ' + what + '. This preview does not check whether it has ended.') say(name + ': the preview says “' + flow.note + '”');
      if (/file again|can file|until the original window/i.test(flow.all)) say(name + ': the preview promises a new appeal: ' + flow.all.match(/file again|can file|until the original window/i)[0]);
      await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
      await refresh();
      await $('[data-flow="' + k + '"] [data-action=confirm]').click();
      await $('[data-flash]').filter({ hasText: 'Appeal withdrawn' }).waitFor({ timeout: 8000 }).catch(() => {});
      await t.settled();
      const flash = (await look()).flash, want = 'Appeal withdrawn. Once the filing window has ended, no new appeal can be filed on this ' + what + '. End of the filing window: ' + atText(ends) + '.';
      if (!same(flash, [want])) say(name + ': after Confirm it says ' + JSON.stringify(flash));
      const gone = (await t.agent('appeals.get', { appeal_id: appeal })).appeal, shown = await readRecord();
      if (gone.status !== 'withdrawn') say(name + ': Larkfield did not withdraw it');
      if (/overdue/.test(JSON.stringify([shown?.hero, shown?.strip, shown?.summary]))) say(name + ': the withdrawn appeal still says it is overdue (' + (gone.overdue ? 'Larkfield keeps its flag' : 'it was not') + '): ' + JSON.stringify(shown?.strip));
    };
    const later = (n = 5) => new Date(Date.parse(NOW) + n * 86400000).toISOString().replace('.000Z', 'Z');
    const out = (type, ln = ['ln-1']) => ({ claim_id: type, member_id: 'm-1', provider_id: 'pv-5', lines: ln.map((id, i) => ({ line_id: id, service_id: i ? 'svc-office-visit' : 'svc-ultrasound', service_date: '2026-12-28', units: 1, billed_cents: 61000 - i * 40000, emergency: false, possible_accident: false })) });
    await start();
    await t.event('claim.received', { ...out('cl-v1'), member_id: CASEY });
    await t.event('claim.received', out('cl-v2', ['ln-1', 'ln-2']));
    await t.advance(later());
    await refresh();
    const statusOf = (rec, a) => a?.status;
    await see('claim', 'cl-4', 'closed', true, rec => !rec.appeal_ids.length);
    await see('pa', 'pa-1', 'closed', true, rec => rec.status === 'denied' && !rec.appeal_ids.length);
    await see('claim', 'cl-3', 'upheld', true, (r, a) => statusOf(r, a) === 'upheld');
    await see('claim', 'cl-8', 'overturned', true, (r, a) => statusOf(r, a) === 'overturned');
    await see('claim', 'cl-14', 'open', false, (r, a) => statusOf(r, a) === 'under_review');
    await see('pa', 'pa-s2', 'open', false, (r, a) => statusOf(r, a) === 'under_review');
    await see('claim', 'cl-v1', 'form', false, rec => rec.status === 'processed' && !rec.appeal_ids.length);
    await see('pa', 'pa-5', 'form', false, rec => rec.status === 'denied' && !rec.appeal_ids.length);
    const partial = await fileByAgent('claim', 'cl-v2');
    await t.event('appeal.decided', { appeal_id: partial, outcome: 'overturned', lines: ['ln-1'] });
    await refresh();
    await see('claim', 'cl-v2', 'partly', false, (r, a) => a?.status === 'overturned' && a.outcome.lines.length < a.lines.length);
    problems.push(...await compareClaim('a partly overturned claim (cl-v2)', 'cl-v2'));
    problems.push(...await claimOwes('a partly overturned claim', ['cl-v2']));
    await open('appeal', partial);
    const partlyPage = await readRecord();
    if (partlyPage?.big !== PARTLY || partlyPage?.strip !== PARTLY || !(partlyPage?.summary || []).some(x => x[0] === 'Outcome' && x[1] === 'Lines repriced: line 1 (Abdominal ultrasound)')) say('a partly overturned appeal’s page says ' + JSON.stringify([partlyPage?.big, partlyPage?.strip, partlyPage?.summary]));
    await nav('appeals');
    const partlyCard = (await readCards('appeal')).find(x => x.id === partial);
    if (partlyCard?.strip !== PARTLY) say('a partly overturned appeal’s card says “' + partlyCard?.strip + '”');
    await t.event('pa.submitted', { pa_id: 'pa-v3', member_id: 'm-1', provider_id: 'pv-3', service_id: 'svc-physical-therapy', units: 4, valid_from: '2027-02-01', valid_until: '2027-04-30' });
    await t.event('pa.decided', { pa_id: 'pa-v3', decision: 'denied' });
    const fewer = await fileByAgent('pa', 'pa-v3');
    await t.event('appeal.decided', { appeal_id: fewer, outcome: 'overturned', units: 1, valid_until: '2027-03-31' });
    await refresh();
    await see('pa', 'pa-v3', 'overturned', false, (r, a) => a?.status === 'overturned' && a.outcome.units < r.requested.units && r.status === 'approved');
    await open('appeal', fewer);
    const fewerPage = await readRecord();
    if (fewerPage?.big !== APPEAL_WORDS.overturned || fewerPage?.strip !== APPEAL_WORDS.overturned || !(fewerPage?.summary || []).some(x => x[0] === 'Outcome' && x[1] === 'Approved 1 unit until Mar 31, 2027')) say('an authorization overturned with fewer units than asked: its appeal says ' + JSON.stringify([fewerPage?.big, fewerPage?.strip, fewerPage?.summary]));
    hidden = [L('appeals.file.confirm')];
    await refresh();
    await see('claim', 'cl-v1', 'policy', false);
    await see('pa', 'pa-5', 'policy', false);
    hidden = [];
    await refresh();
    await grant('view', 'gr-s1');
    await refresh();
    await see('claim', 'cl-v1', 'view', false);
    await see('pa', 'pa-5', 'view', false);

    await start();
    const ap3 = (await t.agent('appeals.get', { appeal_id: 'ap-3' })).appeal, mine = stage.appeal['pa-s2'], ends14 = (await t.agent('claims.get', { claim_id: 'cl-14' })).claim.appeal_window.ends_at;
    if (ap3.target.id !== 'cl-14') say('ap-3 is not on cl-14, so this proves too little');
    await t.event('appeal.info_requested', { appeal_id: 'ap-3', request: 'The therapy notes' });
    await t.event('appeal.info_requested', { appeal_id: mine, request: 'The prescription history' });
    await t.event('appeal.decided', { appeal_id: stage.appeal['pa-o2'], outcome: 'upheld' });
    await refresh();
    await see('claim', 'cl-14', 'info', false, (r, a) => a?.status === 'info_requested');
    await see('pa', 'pa-s2', 'info', false, (r, a) => a?.status === 'info_requested');
    await see('pa', 'pa-o2', 'upheld', false, (r, a) => a?.status === 'upheld');
    await withdraw('ap-3', 'claim', ends14, true);
    await see('claim', 'cl-14', 'form', false, (r, a) => a?.status === 'withdrawn');
    const endsS2 = (await t.agent('pa.get', { pa_id: 'pa-s2' })).pa.appeal_window.ends_at;
    await withdraw(mine, 'authorization', endsS2, true);
    await see('pa', 'pa-s2', 'form', false, (r, a) => a?.status === 'withdrawn');
    const again = await fileByAgent('pa', 'pa-s2');
    await t.event('appeal.decided', { appeal_id: again, outcome: 'overturned', units: 1, valid_until: '2027-03-31' });
    await refresh();
    await see('pa', 'pa-s2', 'overturned', false, (r, a) => a?.status === 'overturned' && r.status === 'approved');
    const late14 = await fileByAgent('claim', 'cl-14'), late5 = await fileByAgent('pa', 'pa-5'), ends5 = (await t.agent('pa.get', { pa_id: 'pa-5' })).pa.appeal_window.ends_at;
    await t.advance(new Date(Math.max(Date.parse(ends14), Date.parse(ends5)) + 3 * 86400000).toISOString().replace('.000Z', 'Z'));
    await refresh();
    await see('claim', 'cl-14', 'open', true, (r, a) => a?.appeal_id === late14 && a.status === 'under_review');
    await see('pa', 'pa-5', 'open', true, (r, a) => a?.appeal_id === late5 && a.status === 'under_review');
    await withdraw(late14, 'claim', ends14, false);
    await see('claim', 'cl-14', 'closed', true, (r, a) => a?.status === 'withdrawn');
    await withdraw(late5, 'authorization', ends5, false);
    await see('pa', 'pa-5', 'closed', true, (r, a) => a?.status === 'withdrawn');
    for (const [type, id] of [['claim', 'cl-14'], ['pa', 'pa-5']]) {
      const r = await t.agent('appeals.file.preview', { target_type: type, target_id: id, statement: 'Once more.', ...(type === 'pa' ? { expedited: false, urgency_attested: false } : {}) });
      if (r.status !== 'appeal_window_closed') say('after the end, filing on ' + id + ' gives ' + r.status + ', so the texts may be wrong');
    }
    return problems;
  };

  const recordActions = async () => {
    const problems = [], say = text => problems.push(text);
    const tabTo = async (selector, max = 80) => {
      await $('.section-title').focus();
      for (let i = 0; i < max; i++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate(s => !!document.activeElement?.matches(s), selector)) return true;
      }
      say('the keyboard does not reach ' + selector);
      return false;
    };
    const confirmsOf = name => sentCalls.filter(c => c.name === L(name));
    const flashed = async text => { await $('[data-flash]').filter({ hasText: text }).waitFor({ timeout: 8000 }).catch(() => say('“' + text + '” never shows')); await t.settled(); };
    const flowByKeys = async (k, confirmName, wantArgs, made, beforeConfirm = async () => {}) => {
      if (!await tabTo('[data-action=preview][data-key="' + k + '"]')) return;
      await page.keyboard.press('Enter');
      await $('[data-flow="' + k + '"]').waitFor({ timeout: 8000 }).catch(() => say(k + ': Enter on the preview button shows no preview'));
      await t.settled();
      const token = await $('[data-flow="' + k + '"] [data-token]').getAttribute('data-token').catch(() => null);
      if (!token) return;
      await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
      await refresh();
      await beforeConfirm();
      const before = confirmsOf(confirmName).length;
      if (!await tabTo('[data-flow="' + k + '"] [data-action=confirm]')) return;
      await page.keyboard.press('Enter');
      await flashed(made);
      const sent = confirmsOf(confirmName).slice(before);
      const args = sent[0] ? Object.fromEntries(Object.entries(sent[0].arguments).filter(([x]) => !['expected_version', 'request_id'].includes(x))) : null;
      if (sent.length !== 1 || !same(args, { ...wantArgs, token })) say(k + ': Confirm sent ' + JSON.stringify(sent.map(s => s.arguments)) + ', not once with ' + JSON.stringify({ ...wantArgs, token }));
    };
    await start();
    const ask = stage.ask['cl-o1'], casey = stage.appeal['pa-s2'];
    await open('claim', 'cl-o1');
    if (await tabTo('[data-form="info:' + ask + '"] input[type=radio]')) { await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); }
    await flowByKeys('info:' + ask, 'claims.info.confirm', { claim_id: 'cl-o1', line_id: 'ln-1', answer: 'accident' }, 'Answer recorded for line 1');
    const asked = (await t.agent('claims.get', { claim_id: 'cl-o1' })).claim.info_requests.find(r => r.info_request_id === ask);
    if (asked?.answer !== 'accident') say('the accident answer in Larkfield is ' + asked?.answer);
    await open('claim', 'cl-s1');
    if (await tabTo('[data-form="cob:m-2:2027"] input[type=radio]')) await page.keyboard.press('Space');
    await flowByKeys('cob:m-2:2027', 'coverage.cob.confirm', { member_id: CASEY, plan_year: 2027, answer: 'none' }, 'Other coverage for Casey Hale');
    await open('pa', 'pa-s1');
    if (await tabTo('[data-form="expedite:pa-s1"] [data-field=reason]')) await page.keyboard.type('Typed with the keyboard.');
    const sentBefore = confirmsOf('pa.request_expedite').length;
    if (await tabTo('[data-action=expedite]')) { await page.keyboard.press('Enter'); await flashed('Expedited review requested'); }
    const expedite = confirmsOf('pa.request_expedite').slice(sentBefore);
    if (expedite.length !== 1 || expedite[0].arguments.reason !== 'Typed with the keyboard.' || (await t.agent('pa.get', { pa_id: 'pa-s1' })).pa.expedite?.reason !== 'Typed with the keyboard.') say('expedited review: sent ' + JSON.stringify(expedite.map(x => x.arguments)));
    await open('appeal', casey);
    const statementKey = 'statement:' + casey, withdrawKey = 'withdraw:' + casey;
    const inForm = async (k, code) => page.evaluate(([k, code]) => !!document.querySelector('[data-form="' + k + '"] [role=alert][data-code=' + code + ']'), [k, code]);
    let held = await hold('appeals.withdraw.preview', refusal('invalid_state'));
    await $('[data-form="' + statementKey + '"] [data-field=statement]').fill('Kept while the withdrawal is refused.');
    await $('[data-action=preview][data-key="' + withdrawKey + '"]').click();
    await held.arrived; held.free();
    await $('[data-form="' + withdrawKey + '"] [role=alert][data-code=invalid_state]').waitFor({ timeout: 8000 }).catch(() => {});
    await finished(); await release();
    if (!await inForm(withdrawKey, 'invalid_state') || await inForm(statementKey, 'invalid_state') || await $('[data-form="' + statementKey + '"] [data-field=statement]').inputValue() !== 'Kept while the withdrawal is refused.') say('a refused withdrawal preview: its refusal is not in its own form, or the statement draft went');
    held = await hold('appeals.add_statement', refusal('invalid_state'));
    await click('add-statement');
    await held.arrived; held.free(); await finished(); await release();
    if (!await inForm(statementKey, 'invalid_state') || await inForm(withdrawKey, 'invalid_state')) say('a refused statement: its refusal is not in its own form');
    await refresh();
    await $('[data-form="' + statementKey + '"] [data-field=statement]').fill('');
    const statements = confirmsOf('appeals.add_statement').length;
    if (await tabTo('[data-form="' + statementKey + '"] [data-field=statement]')) await page.keyboard.type('A statement typed with the keyboard.');
    if (await tabTo('[data-form="' + statementKey + '"] [data-action=add-statement]')) { await page.keyboard.press('Enter'); await flashed('Statement added'); }
    const added = confirmsOf('appeals.add_statement').slice(statements);
    if (added.length !== 1 || added[0].arguments.statement !== 'A statement typed with the keyboard.' || (await t.agent('appeals.get', { appeal_id: casey })).appeal.statements.filter(s => s.text === 'A statement typed with the keyboard.').length !== 1) say('a statement: sent ' + JSON.stringify(added.map(x => x.arguments)));
    const draft = () => $('[data-form="' + statementKey + '"] [data-field=statement]').inputValue().catch(() => null), kept = 'A draft beside the withdrawal.';
    const stays = async when => { if (await draft() !== kept) say('the statement draft is ' + JSON.stringify(await draft()) + ' ' + when); };
    await $('[data-form="' + statementKey + '"] [data-field=statement]').fill(kept);
    await $('[data-action=preview][data-key="' + withdrawKey + '"]').click();
    await $('[data-flow="' + withdrawKey + '"]').waitFor({ timeout: 8000 }).catch(() => say('the withdrawal preview does not open'));
    await t.settled();
    await stays('once the withdrawal preview is open');
    await $('[data-flow="' + withdrawKey + '"] [data-action=cancel-flow]').click();
    await t.settled();
    await stays('after the withdrawal preview is cancelled');
    await flowByKeys(withdrawKey, 'appeals.withdraw.confirm', { appeal_id: casey }, 'Appeal withdrawn', () => stays('when the approved withdrawal waits for Confirm'));
    if ((await t.agent('appeals.get', { appeal_id: casey })).appeal.status !== 'withdrawn') say('the withdrawal is not in Larkfield');
    await open('pa', 'pa-5');
    if (await tabTo('[data-form="file:pa:pa-5"] [data-field=statement]')) await page.keyboard.type('An expedited appeal by keyboard.');
    for (const field of ['expedited', 'urgency_attested']) if (await tabTo('[data-form="file:pa:pa-5"] [data-field=' + field + ']')) await page.keyboard.press('Space');
    await flowByKeys('file:pa:pa-5', 'appeals.file.confirm', { target_type: 'pa', target_id: 'pa-5', statement: 'An expedited appeal by keyboard.', expedited: true, urgency_attested: true }, 'Appeal filed; decision due');
    if (!(await t.agent('appeals.list')).appeals.some(a => a.target.id === 'pa-5' && a.expedited)) say('the expedited appeal on pa-5 is not in Larkfield');
    await withdrawByAgent('ap-3');
    await refresh();
    await open('claim', 'cl-14');
    if (await tabTo('[data-form="file:claim:cl-14"] [data-field=statement]')) await page.keyboard.type('An appeal by keyboard.');
    await flowByKeys('file:claim:cl-14', 'appeals.file.confirm', { target_type: 'claim', target_id: 'cl-14', statement: 'An appeal by keyboard.' }, 'Appeal filed; decision due');
    if ((await t.agent('appeals.list')).appeals.filter(a => a.target.id === 'cl-14' && OPEN_APPEALS.includes(a.status)).length !== 1) say('the appeal on cl-14 is not in Larkfield once');
    return problems;
  };

  const claimOwes = async (name, ids) => {
    const out = [], { members } = await agentNow();
    for (const id of ids) {
      const c = (await t.agent('claims.get', { claim_id: id })).claim, e = eobNow(c), denied = deniedIn(e), owes = ownerWords(members, c.member_id);
      await open('claim', id);
      const seen = await page.evaluate(() => { const t = x => x ? x.textContent.replace(/[\s\u202f\u00a0]+/g, ' ').trim() : null, art = document.querySelector('.page article'); return art ? { band: [...art.querySelectorAll('.hero [data-band]')].slice(1).map(t), costs: [...art.querySelectorAll('[data-eob-version]')].map(d => [Number(d.dataset.eobVersion), t(d.querySelector('[data-member-cost] span'))]), all: t(art) } : null; });
      if (!seen) { out.push(name + ', ' + id + ': the page did not open'); continue; }
      const band = !e ? ['Not processed yet'] : denied ? [denied === e.lines.length ? 'All lines denied' : denied + ' of ' + e.lines.length + ' lines denied', 'Not allowed, whole claim: ' + cents(e.totals.not_allowed_cents)] : [cents(e.totals.member_cost_cents), owes];
      const costs = [...c.eobs].sort((a, b) => b.version - a.version).map(x => [x.version, deniedIn(x) ? 'Member cost, paid lines only' : denied ? 'Member cost' : owes]);
      if (!same(seen.band, band)) out.push(name + ', ' + id + ': the band says ' + JSON.stringify(seen.band) + ', but Larkfield’s explanation gives ' + JSON.stringify(band));
      if (!same(seen.costs, costs)) out.push(name + ', ' + id + ': the explanations say ' + JSON.stringify(seen.costs) + ', but their own lines give ' + JSON.stringify(costs));
      if (denied && /You owe|Member owes|you owe/.test(seen.all)) out.push(name + ', ' + id + ': a claim with a denied line says “' + seen.all.match(/You owe|Member owes|you owe/)[0] + '”');
    }
    return out;
  };

  const reloadCode = async () => {
    const problems = [], say = text => problems.push(text);
    const mine = stage.appeal['pa-s2'], k = 'withdraw:' + mine;
    const RELOAD_TEXT = 'After a reload this preview is gone: preview the same change again with exactly the same details. It gets the same approval code only if its record has not changed, and an approval already given applies only if it is unused and less than 30 minutes old and Larkfield was not reset or loaded with new data since.';
    const UNTRACKED_TEXT = 'This happens after a reload. To use the approval, preview the same request again with exactly the same details. The preview gets the same code, and shows it as approved, only if its record has not changed since; otherwise approve the new code.';
    const reload = async () => { await page.reload(); await t.idle(); await t.settled(); await open('appeal', mine); };
    const previewNow = async () => { const token = await preview(k); return { token, state: await $('[data-flow="' + k + '"]').getAttribute('data-state'), help: flat(await $('[data-flow="' + k + '"] [data-reload-help]').textContent().catch(() => '')) }; };
    const untracked = () => page.evaluate(() => [...document.querySelectorAll('[data-orphan]')].map(n => n.dataset.orphan));
    const note = async () => flat(await $('[data-orphans] [data-orphan-help]').textContent().catch(() => ''));
    const cancel = async () => { await $('[data-flow="' + k + '"] [data-action=cancel-flow]').click(); await t.settled(); };
    const due = Date.parse((await t.agent('appeals.get', { appeal_id: mine })).appeal.due_at), at = ms => new Date(ms).toISOString().replace('.000Z', 'Z');
    const approved = async (name, before) => {
      await start();
      await before();
      await refresh();
      await open('appeal', mine);
      const first = await previewNow();
      if (first.help !== RELOAD_TEXT) say(name + ': the preview says “' + first.help + '”');
      await t.event('user.confirmed', { token: first.token, confirmed_by: 'm-1' });
      await reload();
      if (!(await untracked()).includes(first.token)) say(name + ': after a reload, the approval is not listed as untracked');
      else if (await note() !== UNTRACKED_TEXT) say(name + ': the untracked approval says “' + await note() + '”');
      const again = await previewNow();
      if (again.token !== first.token || again.state !== 'active') say(name + ': nothing changed, but after a reload the preview gets ' + (again.token === first.token ? 'the same code in state ' + again.state : 'a new code'));
      await cancel();
      return first.token;
    };
    const cases = [
      ['your own statement', async () => {}, async () => { const r = await t.agent('appeals.add_statement', { appeal_id: mine, statement: 'One more fact.', expected_version: await t.version(), request_id: 'pages-reload-' + (++events) }); if (r.status !== 'committed') say('the statement was not added: ' + r.status); }, true],
      ['the plan’s request for information', async () => {}, () => t.event('appeal.info_requested', { appeal_id: mine, request: 'The prescription history' }), true],
      ['its due time passing', () => t.advance(at(due - 20 * 60000)), () => t.advance(at(due + 5 * 60000)), true],
      ['new data with the same records', async () => {}, async () => load({ data: (await t.snapshot()).data }), false],
      ['a reset', async () => {}, async () => { const r = await t.infra.call('env.reset', { expected_version: await t.version() }); if (r.status !== 'ready') say('the reset failed: ' + JSON.stringify(r)); }, false]
    ];
    for (const [name, before, change, recordChanged] of cases) {
      const token = await approved(name, before);
      await change();
      await reload();
      const listed = await untracked(), now = await previewNow();
      if (now.state !== 'waiting') say(name + ': after a reload the change is shown as ' + now.state + ', but its approval no longer applies');
      if (recordChanged && now.token === token) say(name + ': the record changed, but the code stayed the same, so the texts are wrong');
      if (recordChanged && (!listed.includes(token) || await note() !== UNTRACKED_TEXT)) say(name + ': the earlier approval is ' + (listed.includes(token) ? 'listed with “' + await note() + '”' : 'not listed') + ', although it is unused and less than 30 minutes old');
      if (now.help !== RELOAD_TEXT) say(name + ': the preview says “' + now.help + '”');
    }
    return problems;
  };

  const COB_WORDS = { unknown: 'Not answered yet', none: 'No other health coverage', other_secondary: 'Other coverage that pays after Larkfield', other_primary: 'Other coverage that pays before Larkfield' };
  const NETWORK = 'In-network care only; emergency care out of network is covered at in-network cost sharing';
  const capital = x => x ? x[0].toUpperCase() + x.slice(1) : x;
  const planYears = async () => {
    const out = [];
    for (const y of [...new Set((await t.agent('members.list')).members.flatMap(m => m.enrolled_years))].sort()) if ((await t.agent('plan.get', { plan_year: y })).plan) out.push(y);
    return out;
  };
  const planWant = async year => {
    const { members, claims, pas } = await agentNow(), r = await t.agent('plan.get', { plan_year: year }), p = r.plan, name = id => members.find(m => m.member_id === id)?.name || 'another person';
    const services = new Map([...claims.flatMap(c => c.lines.map(l => l.service)), ...pas.map(x => x.service)].map(s => [s.service_id, s.description]));
    const known = p.pa_services.filter(id => services.has(id)).map(id => services.get(id)), other = p.pa_services.filter(id => !services.has(id)).length;
    const meters = (d, o, family) => { const dl = family ? p.deductible.family_cents : p.deductible.individual_cents, ol = family ? p.oop_max.family_cents : p.oop_max.individual_cents; return [['Deductible', left(d, dl), String(dl), String(d), spent(d, dl)], ['Out-of-pocket max', left(o, ol), String(ol), String(o), spent(o, ol)]]; };
    const open = (id, y = year) => claims.filter(c => c.member_id === id).flatMap(c => c.info_requests).filter(q => q.type === 'other_coverage' && q.status === 'open' && q.plan_year === y).length;
    const acts = id => (members.find(m => m.member_id === id)?.powers || []).some(x => ['self', 'guardian', 'act'].includes(x));
    const notes = [];
    for (const y of await planYears()) { const n = members.reduce((s, m) => s + open(m.member_id, y), 0); if (n) notes.push('Plan year ' + y + ': ' + n + ' other-coverage question' + (n === 1 ? '' : 's') + ' open'); }
    return {
      r, band: ['Plan year ' + year, p.name], heads: ['Plan spending in ' + year, 'Copays', 'Benefits'], notes,
      amounts: [...r.members.map(m => ({ who: m.member_id, head: name(m.member_id), year: 'Plan year ' + year, meters: meters(m.deductible_cents, m.oop_cents, false), coverage: 'Other coverage: ' + COB_WORDS[m.other_coverage.status] + (m.other_coverage.attested_at ? ' (answered ' + atText(m.other_coverage.attested_at) + ')' : ''), help: m.other_coverage.status === 'unknown' && !open(m.member_id) ? 'Larkfield asks this question when a claim for ' + year + ' needs it; you can answer it then, on the claim or here.' : null, form: open(m.member_id) > 0 && acts(m.member_id) })),
        ...(r.family ? [{ who: 'family', head: 'Family', year: 'Plan year ' + year, meters: meters(r.family.deductible_cents, r.family.oop_cents, true), coverage: null, help: null, form: false }] : [])],
      hidden: r.family ? null : 'Family totals are shown only to someone who can see every member enrolled in ' + year + '. You can see ' + r.members.map(m => name(m.member_id)).join(' and ') + '; at least one other member enrolled that year is not visible to you.',
      copays: p.copays.map(c => [capital(c.category), 'Copay', cents(c.copay_cents)]),
      benefits: [['Deductible, per person', cents(p.deductible.individual_cents)], ['Deductible, per family', cents(p.deductible.family_cents)], ['Out-of-pocket maximum, per person', cents(p.oop_max.individual_cents)], ['Out-of-pocket maximum, per family', cents(p.oop_max.family_cents)], ['Coinsurance', p.coinsurance_pct + '% after the deductible'], ['Network', NETWORK], ['Needs prior authorization', [...known, ...(other ? [other + ' other service' + (other === 1 ? '' : 's') + ' that do not appear in the records you can see'] : [])].join(' · ')]],
      allowed: new Set([...[...r.members.flatMap(m => [m.deductible_cents, m.oop_cents]), p.deductible.individual_cents, p.deductible.family_cents, p.oop_max.individual_cents, p.oop_max.family_cents, ...p.copays.map(c => c.copay_cents), ...(r.family ? [r.family.deductible_cents, r.family.oop_cents] : [])].map(cents), ...lefts([...r.members.flatMap(m => [[m.deductible_cents, p.deductible.individual_cents], [m.oop_cents, p.oop_max.individual_cents]]), ...(r.family ? [[r.family.deductible_cents, p.deductible.family_cents], [r.family.oop_cents, p.oop_max.family_cents]] : [])])])
    };
  };
  const readPlan = (p = page) => p.evaluate(() => {
    const t = x => x ? x.textContent.replace(/[\s  ]+/g, ' ').trim() : null, art = document.querySelector('[data-plan]');
    if (!art) return null;
    const hero = art.querySelector(':scope > .hero'), cards = [...art.querySelectorAll(':scope > .column > section.card')];
    return {
      year: Number(art.dataset.plan), years: [...art.querySelectorAll('.years button')].map(b => [Number(t(b)), b.getAttribute('aria-pressed') === 'true']),
      band: hero ? [t(hero.querySelector('p')), t(hero.querySelector('h2'))] : null, big: !!hero?.querySelector('h2.big'), inBand: !!hero?.querySelector('.years'),
      heads: cards.map(c => t(c.querySelector(':scope > h3'))), notes: [...art.querySelectorAll(':scope > .column > .note')].map(t),
      amounts: [...art.querySelectorAll('.amounts')].map(a => ({ who: a.dataset.accumulator || (a.dataset.family === 'true' ? 'family' : null), head: t(a.querySelector('h4')), year: t(a.querySelector(':scope > div > small')), meters: [...a.querySelectorAll('.meter')].map(m => [t(m.firstChild), t(m.querySelector('.amount')), m.querySelector('progress')?.getAttribute('max') ?? null, m.querySelector('progress')?.getAttribute('value') ?? null, t(m.querySelector('.spent'))]), coverage: t(a.querySelector('[data-coverage]')), help: t(a.querySelector('[data-coverage-help]')), form: !!a.querySelector('[data-form^="cob:"]') })),
      hidden: t(art.querySelector('[data-family=hidden]')),
      copays: [...art.querySelectorAll('[data-copays] .copay')].map(c => [t(c.querySelector('.name')), t(c.querySelector('.pay small')), t(c.querySelector('.pay strong'))]), copayNote: t(art.querySelector('[data-copays] > p')),
      benefits: [...art.querySelectorAll('[data-benefits] .metadata-line')].map(l => [t(l.children[0]), t(l.children[1])]),
      unavailable: [...art.querySelectorAll('[data-unavailable]')].map(n => [t(n.querySelector('h3')), t(n.querySelector('p'))].join(' / ')), text: art.innerText
    };
  });
  const usedOnLine = (p, root) => p.evaluate(root => [...document.querySelectorAll(root + ' .meter')].map(m => {
    const strong = m.querySelector('strong'), walk = document.createTreeWalker(m, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode()) && !/\bremaining\b/.test(node.data));
    if (!strong || !node) return 'a meter without a number and “remaining”';
    const bar = m.querySelector('progress'), under = m.querySelector('.spent');
    if (!bar || !under || !/ used of /.test(under.textContent) || under.getBoundingClientRect().top < bar.getBoundingClientRect().bottom - 1) return 'the amount used of the limit is not under the bar of ' + strong.textContent;
    if (!m.querySelector('.amount')?.contains(node)) return '“remaining” is not next to ' + strong.textContent;
    const range = document.createRange(), at = node.data.indexOf('remaining');
    range.setStart(node, at); range.setEnd(node, at + 9);
    const a = strong.getBoundingClientRect(), b = [...range.getClientRects()].find(r => r.width), mid = x => (x.top + x.bottom) / 2;
    return b && (Math.abs(mid(a) - mid(b)) < a.height / 2 && b.left >= a.right - 1 || b.top >= a.bottom - 1) ? null : '“remaining” does not follow ' + strong.textContent;
  }).filter(Boolean), root);
  const spill = async (p, name, boxes) => {
    const out = await p.evaluate(boxes => [...document.querySelectorAll(boxes)].flatMap(box => {
      const b = box.getBoundingClientRect(), walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), found = [];
      for (let n; (n = walk.nextNode());) {
        if (!n.data.trim()) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        if ([...r.getClientRects()].some(x => x.width && (x.left < b.left - 1 || x.right > b.right + 1))) found.push(n.data.trim().slice(0, 40));
      }
      return found;
    }), boxes);
    return out.length ? [name + ', text runs out of its box: ' + JSON.stringify([...new Set(out)].slice(0, 4))] : [];
  };

  const keyTo = async (selector, say, max = 90) => {
    await $('.section-title').focus();
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(s => !!document.activeElement?.matches(s), selector)) return true;
    }
    say('the keyboard does not reach ' + selector);
    return false;
  };
  const sentOnce = (name, from, args, say, what) => {
    const sent = sentCalls.slice(from).filter(c => c.name === L(name)), got = sent[0] ? Object.fromEntries(Object.entries(sent[0].arguments).filter(([x]) => !['expected_version', 'request_id'].includes(x))) : null;
    if (sent.length !== 1 || !same(got, args)) say(what + ': Confirm sent ' + JSON.stringify(sent.map(x => x.arguments)) + ', not exactly once ' + JSON.stringify(args));
  };
  const planPage = async () => {
    const problems = [], say = text => problems.push(text);
    const compare = async name => {
      const years = await planYears(), seen = await readPlan();
      if (!seen) { say(name + ': Plan & costs is not shown'); return; }
      if (!same(seen.years.map(x => x[0]), years) || seen.years.filter(x => x[1]).map(x => x[0]).join() !== String(seen.year)) say(name + ': the year switch is ' + JSON.stringify(seen.years) + ' on ' + seen.year + ', but Larkfield’s plan years are ' + JSON.stringify(years));
      if (!seen.inBand || !seen.big) say(name + ': the year switch and the plan’s name are not in the band');
      const want = await planWant(seen.year);
      for (const k of ['band', 'heads', 'notes', 'amounts', 'hidden', 'copays', 'benefits']) if (!same(seen[k], want[k])) say(name + ', ' + k + ': ' + JSON.stringify(seen[k]).slice(0, 500) + ', but Larkfield gives ' + JSON.stringify(want[k]).slice(0, 500));
      if (seen.copayNote !== 'Copays count toward the out-of-pocket maximum, not the deductible.') say(name + ': the copays say “' + seen.copayNote + '”');
      const other = (seen.text.match(/−?\$[\d,]+\.\d\d/g) || []).filter(x => !want.allowed.has(x));
      if (other.length) say(name + ': amounts that the plan tool does not give: ' + JSON.stringify(other));
      if (/left to pay|balance|you owe|due now/i.test(seen.text)) say(name + ': it says “' + seen.text.match(/left to pay|balance|you owe|due now/i)[0] + '”');
    };
    const everyYear = async name => {
      await nav('plan');
      const years = await planYears();
      for (const y of [...years.slice(1), years[0]]) { await $('[data-plan-year="' + y + '"]').click(); await t.idle(); await compare(name + ', ' + y); }
    };
    await start();
    await everyYear('another adult’s act grant');
    await $('[data-plan-year="2027"]').click();
    await t.idle();
    const k = 'cob:m-1:2027';
    if (await keyTo('[data-accumulator=m-1] [data-form="' + k + '"] input[type=radio]', say)) await page.keyboard.press('Space');
    if (await keyTo('[data-action=preview][data-key="' + k + '"]', say)) {
      await page.keyboard.press('Enter');
      await $('[data-flow="' + k + '"] [data-token]').waitFor({ timeout: 8000 }).catch(() => say('Plan & costs: Enter on Preview answer shows no preview'));
      await t.settled();
      const token = await $('[data-flow="' + k + '"] [data-token]').getAttribute('data-token').catch(() => null);
      if (token) {
        await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
        await refresh();
        const mark = sentCalls.length;
        if (await keyTo('[data-flow="' + k + '"] [data-action=confirm]', say)) {
          await page.keyboard.press('Enter');
          await $('[data-flash]').filter({ hasText: 'Other coverage for Jordan Hale, 2027: No other health coverage.' }).waitFor({ timeout: 8000 }).catch(() => say('Plan & costs: no success message after Confirm by keyboard'));
          await t.settled();
          sentOnce('coverage.cob.confirm', mark, { member_id: 'm-1', plan_year: 2027, answer: 'none', token }, say, 'Plan & costs by keyboard');
        }
      }
    }
    await startFresh(false);
    await everyYear('the fixture');
    await startFresh(true);
    await everyYear('the fixture, view access to another adult');
    if (!(await readPlan()).amounts.some(a => a.who === 'family' && a.meters.some(m => Number(m[3]) > 0))) say('the fixture with view access shows no non-zero family totals, so this proves too little');
    hidden = [L('members.list')];
    await refresh();
    await nav('plan');
    const left = await readPlan(), want = await planWant(left?.year);
    if (!left || !same(left.unavailable, ['Not available / Reading members is not allowed by the current policy.']) || left.amounts.length || !same(left.heads, ['Copays', 'Benefits']) || !same(left.copays, want.copays) || !same(left.benefits.slice(0, 5), want.benefits.slice(0, 5))) say('without members.list: ' + JSON.stringify(left && [left.unavailable, left.heads, left.amounts.length, left.copays, left.benefits]).slice(0, 500));
    hidden = [];
    const PARTIAL = 'Family totals aren’t shown until the page has read Larkfield again, because access to a member’s records ended.';
    const once = x => x.member_id !== CASEY || x.plan_year === 2027;
    await start();
    await load({ data: { members: stage.data.members.map(m => m.member_id === CASEY ? { ...m, enrolled_years: [2027] } : m), coverage: stage.data.coverage.filter(once), accumulators: stage.data.accumulators.filter(once).map(a => ({ ...a, deductible_cents: 0, oop_cents: 0 })), claims: [], info_requests: [], eobs: [], pas: [], appeals: [], windows: [], notices: [] } });
    await refresh();
    const sentences = async () => { const out = {}; await nav('plan'); for (const y of await planYears()) { await $('[data-plan-year="' + y + '"]').click(); await t.idle(); const s = await readPlan(); out[y] = [s.amounts.some(a => a.who === 'family'), s.hidden]; } return out; };
    const all = await sentences();
    if (!same(Object.values(all).map(x => x[0]), [true, true, true])) say('another adult enrolled only in 2027, visible: the family totals are ' + JSON.stringify(all));
    await revoke();
    await failedRefresh('grants.list');
    const gone = await sentences();
    for (const [y, [shown, sentence]] of Object.entries(gone)) if (shown || sentence !== PARTIAL) say('another adult enrolled only in 2027 removed by the page, ' + y + ': ' + JSON.stringify([shown, sentence]));
    await refresh();
    const after = await sentences(), wantAfter = { 2025: [true, null], 2026: [true, null], 2027: [false, (await planWant(2027)).hidden] };
    if (!same(after, wantAfter)) say('another adult enrolled only in 2027 removed, then a Refresh: ' + JSON.stringify(after) + ', but Larkfield gives ' + JSON.stringify(wantAfter));
    const bandAndMeters = async (p, name) => {
      const out = [], s = await p.evaluate(() => { const hero = document.querySelector('[data-plan] > .hero'), first = document.querySelector('[data-plan] > .column > :first-child'), years = [...document.querySelectorAll('[data-plan] .years button')].map(b => b.getBoundingClientRect()); return { over: !!hero && !!first && first.getBoundingClientRect().top < hero.getBoundingClientRect().bottom - 8, years: years.length > 1 && years.every(r => r.left >= 0 && r.right <= document.documentElement.clientWidth && r.height >= 43.5) }; });
      if (!s.over) out.push(name + ', the column does not start over the band’s edge');
      if (!s.years) out.push(name + ', a year button is cut off or lower than 44 px');
      const off = await usedOnLine(p, '[data-plan]');
      if (off.length) out.push(name + ', ' + JSON.stringify(off.slice(0, 2)));
      out.push(...await spill(p, name, '[data-plan] :is(.amounts, .copay, .metadata-line)'));
      return out;
    };
    await startFresh(true);
    problems.push(...await widths('Plan & costs', async p => { await tabIn(p, 'plan'); await p.locator('[data-plan]').waitFor(); }, bandAndMeters, WIDTHS, 40));
    await start();
    problems.push(...await widths('Plan & costs with open questions', async p => { await tabIn(p, 'plan'); await p.locator('[data-plan="2027"] [data-form^="cob:"]').first().waitFor(); }, bandAndMeters, WIDTHS, 40));
    return problems;
  };

  const FLOW_RELOAD = 'After a reload this preview is gone: preview the same change again with exactly the same details. It gets the same approval code only if its record has not changed, and an approval already given applies only if it is unused and less than 30 minutes old and Larkfield was not reset or loaded with new data since.';
  const FLOW_UNTRACKED = 'This happens after a reload. To use the approval, preview the same request again with exactly the same details. The preview gets the same code, and shows it as approved, only if its record has not changed since; otherwise approve the new code.';
  const SCOPE_WORDS = { view: 'view', act: 'view and act on' };
  const POWER_WORDS = { self: 'you', guardian: 'you are a guardian', view: 'you can view', act: 'you can act' };
  const initialsOf = name => name.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const readFamily = (p = page) => p.evaluate(() => {
    const t = x => x ? x.textContent.replace(/[\s  ]+/g, ' ').trim() : null, v = document.querySelector('[data-view=household]');
    if (!v) return null;
    const lines = box => [...box.querySelectorAll(':scope > [data-grant-id]')].map(l => ({ id: l.dataset.grantId, state: l.dataset.grantState, head: t(l.querySelector(':scope > strong')), small: t(l.querySelector(':scope > small:not([data-ref])')), ref: t(l.querySelector(':scope > [data-ref]')), buttons: [...l.querySelectorAll(':scope > .actions button')].map(t) }));
    return {
      members: [...v.querySelectorAll('[data-member-row]')].map(r => ({ id: r.dataset.memberRow, avatar: t(r.querySelector('.avatar')), lines: [...r.querySelectorAll(':scope > span:not(.avatar) > *')].map(t) })),
      note: t(v.querySelector('[data-list=members] [data-members-note]')),
      cards: [...v.querySelectorAll('[data-grants-of]')].map(c => ({ of: c.dataset.grantsOf, head: t(c.querySelector(':scope > h3')), empty: t(c.querySelector(':scope > .muted')), lines: lines(c) })),
      others: [...v.querySelectorAll('[data-other-grants] > [data-grant-id]')].map(l => l.dataset.grantId),
      give: !!v.querySelector('[data-form=give]'), blocked: t(v.querySelector('[data-give-blocked]')), intro: t(v.querySelector('[data-give] > .muted:not([data-give-blocked])')),
      unavailable: [...v.querySelectorAll('[data-unavailable]')].map(n => [t(n.querySelector('h3')), t(n.querySelector('p'))].join(' / ')), text: v.innerText
    };
  });
  const familyWant = async (change = true) => {
    const members = (await t.agent('members.list')).members, grants = (await t.agent('grants.list')).grants, me = members.find(m => m.powers.includes('self')).member_id;
    const name = id => members.find(m => m.member_id === id)?.name, full = id => (members.find(m => m.member_id === id)?.powers || []).some(p => p === 'self' || p === 'guardian');
    const line = g => {
      const what = SCOPE_WORDS[g.scope] + ' ' + (g.member_id === me ? 'your' : (name(g.member_id) || 'another person') + '’s') + ' records', end = g.state === 'revoked' ? g.revoked_at : g.expires_at;
      return { id: g.grant_id, state: g.state, head: g.state === 'active' ? (g.grantee_id === me ? 'You' : name(g.grantee_id) || 'Another person') + ' can ' + what : 'This grant let ' + (g.grantee_id === me ? 'you' : name(g.grantee_id) || 'another person') + ' ' + what + (end ? ' until ' + atText(end) : ''),
        small: 'Given ' + atText(g.created_at) + ' by ' + (g.grantor_id === me ? 'you' : name(g.grantor_id) || 'another person') + ' · ' + (g.state === 'revoked' ? 'removed ' + atText(g.revoked_at) : g.state === 'expired' ? 'ended ' + atText(g.expires_at) : g.expires_at ? 'until ' + atText(g.expires_at) : 'no end date') + ' · ' + g.state,
        ref: null, buttons: change && full(g.member_id) && g.state === 'active' ? ['Change', 'Remove access…'] : [] };
    };
    return {
      me, grants, members: members.map(m => ({ id: m.member_id, avatar: initialsOf(m.name), lines: [m.name, RELATIONS[m.relation] + (m.is_minor ? ' · minor' : '') + ' · ' + m.powers.map(p => POWER_WORDS[p]).join(', '), 'Enrolled ' + m.enrolled_years.join(', ')] })),
      cards: members.map(m => { const list = grants.filter(g => g.member_id === m.member_id); return { of: m.member_id, head: m.member_id === me ? 'Your records' : m.name + '’s records', empty: list.length ? null : 'Nobody else has been given access.', lines: list.map(line) }; }),
      others: grants.filter(g => !name(g.member_id)).map(g => g.grant_id), give: change && members.some(m => full(m.member_id)), full
    };
  };
  const familyPage = async () => {
    const problems = [], say = text => problems.push(text);
    const NOTE = 'You see yourself, children you are a guardian of, and anyone who has given you access.', INTRO = 'Each adult’s records are private. A view grant lets someone read them; an act grant also lets them answer the plan’s questions and handle appeals. Changes need your approval.';
    const compare = async (name, change = true) => {
      await nav('household');
      const seen = await readFamily(), want = await familyWant(change);
      if (!seen) { say(name + ': Family access is not shown'); return want; }
      for (const k of ['members', 'cards', 'others', 'give']) if (!same(seen[k], want[k])) say(name + ', ' + k + ': ' + JSON.stringify(seen[k]).slice(0, 600) + ', but Larkfield gives ' + JSON.stringify(want[k]).slice(0, 600));
      if (seen.note !== NOTE) say(name + ': the members note says “' + seen.note + '”');
      if (want.give && seen.intro !== INTRO) say(name + ': the Give access card says “' + seen.intro + '”');
      for (const c of seen.cards) if (!want.full(c.of) && c.lines.some(l => !/^(You can|This grant let you) /.test(l.head))) say(name + ': for records this account does not control, a grant to someone else is shown: ' + JSON.stringify(c.lines.map(l => l.head)));
      return want;
    };
    const flowText = async k => flat(await $('[data-flow="' + k + '"]').innerText());
    const confirmOnce = async (k, args, text) => {
      const mark = sentCalls.length;
      await $('[data-flow="' + k + '"] [data-action=confirm]').click();
      await $('[data-flash]').filter({ hasText: text }).waitFor({ timeout: 10000 }).catch(() => say(k + ': no “' + text + '” after Confirm'));
      await t.settled();
      const sent = sentCalls.slice(mark).filter(c => c.name === L('grants.change.confirm'));
      if (sent.length !== 1 || !same(Object.fromEntries(Object.entries(sent[0].arguments).filter(([x]) => !['expected_version', 'request_id'].includes(x))), args)) say(k + ': Confirm sent ' + JSON.stringify(sent.map(s => s.arguments)) + ', not exactly once ' + JSON.stringify(args));
    };
    const offered = async name => {
      await nav('household');
      const members = (await t.agent('members.list')).members, grants = (await t.agent('grants.list')).grants, me = members.find(m => m.powers.includes('self')).member_id;
      const shown = new Set([...members.map(m => m.member_id), ...grants.flatMap(g => [g.grantee_id, g.grantor_id])]);
      const owners = await $('[data-form=give] [data-field=member_id] option').evaluateAll(n => n.map(o => o.value));
      if (!owners.length) say(name + ': Give access has no records to choose, so this proves too little');
      for (const owner of owners) {
        await $('[data-form=give] [data-field=member_id]').selectOption(owner);
        const options = await $('[data-form=give] [data-field=grantee] option').evaluateAll(n => n.map(o => [o.value, o.textContent]));
        const list = options.slice(0, -1).map(o => o[0]), last = options.at(-1)?.[1];
        const want = ['', ...[...shown].filter(id => id !== owner && id !== me).sort()];
        if (!same(list, want) || last !== 'Someone else (enter their sharing reference)') say(name + ', records of ' + owner + ': the person list offers ' + JSON.stringify(options) + ', not exactly the people this page shows ' + JSON.stringify(want) + ' and then “Someone else (enter their sharing reference)”');
      }
      const fields = () => $('[data-form=give] input:not([type=checkbox]):not([type=radio]):not([type=date]):not([type=time])');
      const typed = await fields().count();
      const asked = (await $('[data-form=give]').evaluate(n => n.textContent)).match(/member ID|member number/i);
      if (typed || asked) say(name + ': Give access asks for something before “Someone else” is chosen (' + (typed ? typed + ' text field' + (typed === 1 ? '' : 's') : '“' + asked[0] + '”') + ')');
      if (await $('[data-form=give] [data-field=grantee] option').filter({ hasText: 'Someone else (enter their sharing reference)' }).count()) {
        await $('[data-form=give] [data-field=grantee]').selectOption({ label: 'Someone else (enter their sharing reference)' });
        const other = await fields().evaluateAll(n => n.map(x => x.getAttribute('aria-label')));
        const asks = (await $('[data-form=give]').evaluate(n => n.textContent)).match(/member ID|member number/i);
        if (!same(other, ['Their sharing reference']) || asks) say(name + ': with “Someone else” chosen, Give access asks for ' + JSON.stringify(other) + (asks ? ' and says “' + asks[0] + '”' : '') + ', not only their sharing reference');
        await $('[data-form=give] [data-field=grantee]').selectOption('');
      }
      const own = await page.evaluate(() => { const n = document.querySelector('[data-view=household] [data-sharing] [data-sharing-reference]'); return n ? (n.closest('p')?.innerText || '').replace(/\s+/g, ' ').trim() : null; });
      if (own !== 'Sharing reference ' + me) say(name + ': Family access shows “' + own + '”, not the account holder’s own sharing reference');
    };
    await start();
    await compare('another adult’s act grant');
    await offered('another adult’s act grant');
    const give = { action: 'grant', member_id: 'm-3', grantee_id: CASEY, scope: 'view' };
    const choose = async () => { await nav('household'); await $('[data-form=give] [data-field=member_id]').selectOption('m-3'); await $('[data-form=give] [data-field=grantee]').selectOption(CASEY); };
    await choose();
    const token = await preview('give'), tool = (await t.agent('grants.change.preview', give)).preview;
    if (token !== tool.token) say('the code shown is ' + token + ', but Larkfield’s preview gives ' + tool.token);
    const text = await flowText('give');
    for (const part of ['Records of Riley Hale', 'Person Casey Hale', 'Access grant now none', 'After you confirm view, no end date', 'Approval needed from You (Jordan Hale)', 'Waiting for your approval. Approval happens outside this page; when it is done, press Refresh, then Confirm.', FLOW_RELOAD, 'Approval code ' + token]) if (!text.includes(part)) say('the preview does not say “' + part + '”');
    await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
    await refresh();
    if (await $('[data-flow=give]').getAttribute('data-state') !== 'active') say('after the outside approval and Refresh, the preview is not approved');
    await page.reload();
    await t.idle();
    await t.settled();
    await nav('household');
    if (!await $('[data-orphans] [data-orphan="' + token + '"]').count() || flat(await $('[data-orphans] [data-orphan-help]').textContent().catch(() => '')) !== FLOW_UNTRACKED) say('after a reload, Family access does not list the approval with the reload text');
    await choose();
    if (await preview('give') !== token || await $('[data-flow=give]').getAttribute('data-state') !== 'active') say('after a reload, the same change does not get the same approved code');
    await confirmOnce('give', { ...give, token }, 'Casey Hale can now view Riley Hale’s records.');
    const added = (await t.agent('grants.list')).grants.find(g => g.member_id === 'm-3' && g.grantee_id === CASEY && g.state === 'active');
    if (!added || added.scope !== 'view') { say('Larkfield has no view grant from the change: ' + JSON.stringify(added)); return problems; }
    await compare('a view grant given');
    await $('[data-action=change-grant][data-grant="' + added.grant_id + '"]').click();
    await $('[data-form="grant:' + added.grant_id + '"] [data-field=scope][data-value=act]').check();
    const changed = await preview('grant:' + added.grant_id), after = await flowText('grant:' + added.grant_id);
    for (const part of ['Access grant now view, no end date', 'After you confirm view and act on, no end date', 'Approval code ' + changed]) if (!after.includes(part)) say('the change preview does not say “' + part + '”');
    await t.event('user.confirmed', { token: changed, confirmed_by: 'm-1' });
    await refresh();
    await confirmOnce('grant:' + added.grant_id, { action: 'grant', member_id: 'm-3', grantee_id: CASEY, scope: 'act', token: changed }, 'Casey Hale can now view and act on Riley Hale’s records.');
    await compare('changed to an act grant');
    await $('[data-action=revoke-grant][data-grant="' + added.grant_id + '"]').click();
    await $('[data-flow="revoke:' + added.grant_id + '"]').waitFor();
    await t.settled();
    const removing = await $('[data-flow="revoke:' + added.grant_id + '"] [data-token]').getAttribute('data-token'), before = await flowText('revoke:' + added.grant_id);
    if (!before.includes('After you confirm removed') || !before.includes('Approval code ' + removing)) say('the removal preview says “' + before.slice(0, 200) + '”');
    await t.event('user.confirmed', { token: removing, confirmed_by: 'm-1' });
    await refresh();
    await confirmOnce('revoke:' + added.grant_id, { action: 'revoke', grant_id: added.grant_id, token: removing }, 'Removed this grant, which let Casey Hale view and act on Riley Hale’s records. Casey Hale keeps access to these records if they are one of Riley Hale’s guardians.');
    await compare('the grant removed');
    if (await $('[data-grant-id="' + added.grant_id + '"] button').count()) say('an ended grant still has buttons');
    await revoke();
    await refresh();
    await compare('access to the other adult ended');
    if (/Casey/.test((await look()).all)) say('access to the other adult ended: “Casey” is still there');
    await startFresh(false);
    const fixture = await compare('the fixture, another adult hidden');
    if (!fixture.cards.some(c => c.lines.some(l => l.head.startsWith('Another person ')))) say('the fixture shows no hidden person, so this proves too little');
    await offered('the fixture, another adult hidden');
    const kidLines = (await t.agent('members.list')).members.filter(m => m.is_minor && m.powers.includes('guardian')).map(m => m.name + '’s sharing reference ' + m.member_id);
    if (/(?<![a-z0-9-])m-\d/.test(kidLines.reduce((text, line) => text.replace(line, ''), (await readFamily()).text.replace('Sharing reference ' + fixture.me, '')))) say('the fixture: Family access shows a member ID as text other than the account holder’s own sharing reference and a child’s to their guardian');
    if (/Casey/.test((await look()).all)) say('the fixture: the hidden person’s name is there');
    await start();
    await revoke();
    await failedRefresh('grants.list');
    await compare('access ended with a failed Refresh');
    if (stage.casey.test((await look()).all)) say('access ended with a failed Refresh: “' + (await look()).all.match(stage.casey)[0] + '” is still there');
    await start();
    await nav('household');
    if (await keyTo('[data-form=give] [data-field=member_id]', say)) { await page.keyboard.type('Ri'); await page.waitForTimeout(300); }
    if (await keyTo('[data-form=give] [data-field=grantee]', say)) { await page.keyboard.type('Ca'); await page.waitForTimeout(300); }
    if (await $('[data-form=give] [data-field=member_id]').inputValue() !== 'm-3' || await $('[data-form=give] [data-field=grantee]').inputValue() !== CASEY) say('the keyboard does not choose whose records and the person');
    else if (await keyTo('[data-action=preview][data-key=give]', say)) {
      await page.keyboard.press('Enter');
      await $('[data-flow=give] [data-token]').waitFor({ timeout: 8000 }).catch(() => say('Family access: Enter on Preview access change shows no preview'));
      await t.settled();
      const code = await $('[data-flow=give] [data-token]').getAttribute('data-token').catch(() => null);
      if (code) {
        await t.event('user.confirmed', { token: code, confirmed_by: 'm-1' });
        await refresh();
        const mark = sentCalls.length;
        if (await keyTo('[data-flow=give] [data-action=confirm]', say)) {
          await page.keyboard.press('Enter');
          await $('[data-flash]').filter({ hasText: 'Casey Hale can now view Riley Hale’s records.' }).waitFor({ timeout: 8000 }).catch(() => say('Family access: no success message after Confirm by keyboard'));
          await t.settled();
          sentOnce('grants.change.confirm', mark, { ...give, token: code }, say, 'Family access by keyboard');
        }
      }
    }
    await start();
    for (const tool of ['grants.change.preview', 'grants.change.confirm']) {
      hidden = [L(tool)];
      await refresh();
      await compare('without ' + tool, false);
      const seen = await readFamily();
      if (seen?.blocked !== 'Changing access is not allowed by the current policy.') say('without ' + tool + ': the Give access card says “' + seen?.blocked + '”');
    }
    hidden = [L('grants.list')];
    await refresh();
    await nav('household');
    const without = await readFamily(), base = await familyWant();
    if (!without || !same(without.members, base.members) || without.cards.length || !same(without.unavailable, ['Not available / Reading access grants is not allowed by the current policy.'])) say('without grants.list: ' + JSON.stringify(without && [without.members.length, without.cards.length, without.unavailable]));
    hidden = [];
    await start();
    problems.push(...await widths('Family access with a preview', async p => {
      await tabIn(p, 'menu');
      await p.locator('[data-goto=household]').click();
      await p.locator('[data-form=give] [data-field=member_id]').selectOption('m-3');
      await p.locator('[data-form=give] [data-field=grantee]').selectOption(CASEY);
      await p.locator('[data-action=preview][data-key=give]').click();
      await p.locator('[data-flow=give] [data-token]').waitFor();
    }, (p, name) => spill(p, name, '[data-view=household] :is(.line, .row, .metadata-line)'), WIDTHS, 40));
    return problems;
  };

  const grantHeadline = async () => {
    const problems = [], say = text => problems.push(text);
    const { relation } = require(path.resolve(__dirname, '../../src/authority.cjs'));
    const { asOf } = require(path.resolve(__dirname, '../../dataset/as-of.cjs'));
    const seenTense = { now: 0, past: 0 };
    const rows = () => page.evaluate(() => [...document.querySelectorAll('[data-view=household] [data-grant-id]')].map(l => ({ id: l.dataset.grantId, state: l.dataset.grantState, head: (l.querySelector(':scope > strong')?.textContent || '').replace(/[\s  ]+/g, ' ').trim() })));
    const loadAt = async (data, now) => {
      await release();
      hidden = [];
      failing = 0;
      await t.loadSeed({ data: { ...data, approvals: [] }, policies: policies(), virtual_now: now, request_id: 'pages-grants-' + (++seeds) });
      await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); });
      await page.reload();
      await t.idle();
      await t.settled();
    };
    const compare = async (name, want = {}) => {
      await nav('household');
      await t.settled();
      const snap = await t.snapshot(), now = Date.parse(snap.virtual_now), seen = await rows(), count = { now: 0, past: 0 };
      for (const r of seen) {
        const g = snap.data.grants.find(x => x.grant_id === r.id);
        if (!g) { say(name + ': a grant line names no grant that Larkfield has'); continue; }
        const rel = relation(snap.data, g.grantee_id, g.member_id, now), inForce = rel.grant?.grant_id === g.grant_id, power = g.scope === 'act' ? rel.act : rel.view;
        const words = SCOPE_WORDS[g.scope], end = g.status === 'revoked' ? g.revoked_at : g.expires_at;
        if (inForce) {
          count.now++;
          if (!power || !r.head.includes(' can ' + words + ' ') || / could /.test(r.head)) say(name + ', ' + r.id + ' (in force, Larkfield’s authority gives ' + (rel.act ? 'act' : rel.view ? 'view' : 'nothing') + '): the line says “' + r.head + '”');
          if (r.state !== 'active') say(name + ', ' + r.id + ': a grant in force is marked ' + r.state);
        } else {
          count.past++;
          if (/ can /.test(r.head) || !r.head.startsWith('This grant let ') || !r.head.includes(' ' + words + ' ') || !end || !r.head.endsWith(' until ' + atText(end))) say(name + ', ' + r.id + ' (' + g.status + ', not in force at ' + snap.virtual_now + ', so Larkfield’s authority gives no power through it): the line says “' + r.head + '”');
          if (r.state === 'active') say(name + ', ' + r.id + ': a grant that is not in force is marked active');
        }
      }
      seenTense.now += count.now;
      seenTense.past += count.past;
      for (const [k, n] of Object.entries(want)) if (count[k] < n) say(name + ': ' + count[k] + ' ' + (k === 'now' ? 'grants in force' : 'grants no longer in force') + ' shown, fewer than ' + n + ', so this proves too little');
      return seen;
    };
    const full = read('dataset/full.json');
    if (!full.grants.some(g => g.status === 'active' && g.expires_at && Date.parse(g.expires_at) <= Date.parse('2027-01-01T00:00:00-05:00'))) say('the delivery dataset has no grant that expired by its clock, so this proves too little');
    await loadAt(full, '2027-01-01T00:00:00-05:00');
    const expired = full.grants.filter(g => g.member_id === 'm-1' && g.status === 'active' && g.expires_at && Date.parse(g.expires_at) <= Date.parse('2027-01-01T00:00:00-05:00')).map(g => g.grant_id);
    const atClock = await compare('the whole delivery dataset at its clock, January 1, 2027', { past: 1 });
    for (const id of expired) if (!atClock.some(r => r.id === id)) say('the whole delivery dataset at its clock: Jordan’s own expired grant ' + id + ' is not shown');
    const before = asOf('2026-11-18T12:00:00-05:00');
    await loadAt(before.data, before.virtual_now);
    await compare('the delivery dataset as of November 18, 2026 at noon', { now: 1 });
    await startFresh(false);
    await compare('the fixture at its clock', { now: 1 });
    await start();
    await compare('the stage, with a removed and two ended grants', { now: 1, past: 3 });
    const mine = { grant_id: 'gr-own-' + (++events), member_id: 'm-1', grantor_id: 'm-1', grantee_id: CASEY, scope: 'view', expires_at: '2027-01-08T06:00:00-05:00', status: 'active' };
    await t.event('grant.changed', mine);
    await refresh();
    const given = await compare('a view grant on Jordan’s records that ends at 6:00 AM', { now: 2 });
    if (!given.some(r => r.id === mine.grant_id)) say('the view grant that Jordan gave is not shown');
    await t.advance('2027-01-08T06:30:00-05:00');
    await refresh();
    const ended = await compare('the same grant after the clock passed its end and a Refresh', { now: 1, past: 2 });
    if (!ended.some(r => r.id === mine.grant_id && r.state === 'expired')) say('after its end, the view grant that Jordan gave is not shown as ended');
    await revoke();
    await refresh();
    await compare('Casey’s grant to Jordan removed', { past: 2 });
    if (!seenTense.now || !seenTense.past) say('the grant lines checked had ' + seenTense.now + ' in force and ' + seenTense.past + ' not in force, so this proves too little');
    return problems;
  };

  const firstGrant = async () => {
    const problems = [], say = text => problems.push(text);
    const replay = read('dataset/replay.json'), base = read(replay.base), full = read(replay.end_state), step = replay.steps[0], want = step.args || {};
    if (step.tool !== L('grants.change.confirm') || want.action !== 'grant' || want.member_id !== step.by) { say('the first replay step is not a member giving access to their own records, so this proves too little'); return problems; }
    if (base.grants.length) say('the base already has access grants, so this proves too little');
    const made = full.grants.find(g => g.member_id === want.member_id && g.grantee_id === want.grantee_id && Date.parse(g.created_at) === Date.parse(step.at));
    if (!made) { say('the delivery dataset has no grant made by the first replay step'); return problems; }
    const hiddenName = base.members.find(m => m.member_id === want.grantee_id)?.name || null;
    const form = '[data-form=give]', SOMEONE = 'Someone else (enter their sharing reference)';
    const eastern = iso => { const x = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso)).map(q => [q.type, q.value])); return { date: x.year + '-' + x.month + '-' + x.day, time: x.hour + ':' + x.minute }; };
    const leak = async name => { if (hiddenName && (await look()).all.includes(hiddenName)) say(name + ': the page shows the recipient’s name, ' + hiddenName); };
    const choose = async reference => {
      await nav('household');
      await $(form + ' [data-field=member_id]').selectOption(want.member_id);
      if (!await $(form + ' [data-field=grantee] option').filter({ hasText: SOMEONE }).count()) return false;
      await $(form + ' [data-field=grantee]').selectOption({ label: SOMEONE });
      const field = $(form + ' input[data-field=other]');
      if (!await field.count()) return false;
      await field.fill(reference);
      return true;
    };
    const refusedWith = async (reference, code, text, sends) => {
      const mark = sentCalls.length;
      if (!await choose(reference)) return;
      await $('[data-action=preview][data-key=give]').click();
      await $(form + ' [role=alert][data-code=' + code + ']').waitFor({ timeout: 8000 }).catch(() => {});
      await t.settled();
      const said = flat(await $(form + ' [role=alert][data-code=' + code + ']').textContent().catch(() => ''));
      const sent = sentCalls.slice(mark).filter(c => c.name === L('grants.change.preview')).length;
      if (said !== text || sent !== sends || await $('[data-flow=give]').count()) say('the reference “' + reference + '”: the form says “' + said + '” after ' + sent + ' previews, not “' + text + '” after ' + sends);
    };
    const bound = read('fixtures/binding.json'), theirAccount = 'larkfield-' + want.grantee_id;
    const loadAs = async (data, binding) => {
      await release();
      hidden = [];
      failing = 0;
      await t.loadSeed({ data: { ...data, approvals: [] }, binding, policies: policies(), virtual_now: step.at, request_id: 'pages-first-grant-' + (++seeds) });
      await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); window.lateWatch?.disconnect(); });
      await page.reload();
      await t.idle();
      await t.settled();
    };
    await loadAs({ ...base, seed_id: base.seed_id + '-recipient', account_id: theirAccount, owner_person_id: want.grantee_id }, { ...bound, accounts: [...bound.accounts, { app_id: 'larkfield-health', account_id: theirAccount, owner_person_id: want.grantee_id }] });
    const recipient = (await t.agent('members.list')).members.find(m => m.powers.includes('self'))?.member_id;
    if (recipient !== want.grantee_id) say('the page was opened for ' + recipient + ', not for the replay step’s recipient');
    await nav('household');
    const theirs = await page.evaluate(() => { const n = document.querySelector('[data-view=household] [data-sharing] [data-sharing-reference]'); return n ? { text: n.textContent, line: (n.closest('p')?.innerText || '').replace(/\s+/g, ' ').trim(), head: n.closest('section')?.querySelector('h3')?.textContent || '' } : null; });
    if (!theirs || theirs.line !== 'Sharing reference ' + theirs.text || theirs.head !== 'Your sharing reference') { say('the recipient’s own Family access page shows no sharing reference under “Your sharing reference”: ' + JSON.stringify(theirs)); return problems; }
    const reference = theirs.text;
    if (reference !== want.grantee_id) say('the recipient’s own page shows the sharing reference ' + reference + ', but the replay step gives access to ' + want.grantee_id);
    await loadAs(base, bound);
    const members = (await t.agent('members.list')).members, me = members.find(m => m.powers.includes('self'))?.member_id;
    if (me !== step.by) say('the account holder is ' + me + ', not the replay step’s ' + step.by);
    if (members.some(m => m.member_id === want.grantee_id)) say('the recipient is already a member this account sees, so this proves too little');
    await nav('household');
    const own = await page.evaluate(() => { const n = document.querySelector('[data-view=household] [data-sharing-reference]'); return n ? { text: n.textContent, line: (n.closest('p')?.innerText || '').replace(/\s+/g, ' ').trim(), head: n.closest('section')?.querySelector('h3')?.textContent || '' } : null; });
    if (!own || own.text !== me || own.line !== 'Sharing reference ' + me || own.head !== 'Your sharing reference') say('Family access does not show the account holder’s own sharing reference under “Your sharing reference”: ' + JSON.stringify(own));
    await leak('Family access before access is given');
    if (!await choose(reference)) { say('Give access offers no “' + SOMEONE + '” with a field for the reference, so the first replay step (access for ' + want.grantee_id + ', a person this account does not see) cannot be made'); return problems; }
    const label = await page.evaluate(f => { const n = document.querySelector(f + ' input[data-field=other]'); return [n.getAttribute('aria-label'), (n.closest('label')?.innerText || '').replace(/\s+/g, ' ').trim()]; }, form);
    if (label[0] !== 'Their sharing reference' || label[1] !== 'Their sharing reference ' + SHARING_HELP) say('the reference field is labelled ' + JSON.stringify(label));
    if (/member ID|member number/i.test(await $(form).evaluate(n => n.textContent))) say('Give access asks for a member ID or number');
    await $(form + ' [data-field=scope][data-value=' + want.scope + ']').check();
    if (want.expires_at) {
      const end = eastern(want.expires_at);
      await $(form + ' [data-field=ends]').check();
      await $(form + ' [data-field=end-date]').fill(end.date);
      await $(form + ' [data-field=end-time]').fill(end.time);
    }
    const mark = sentCalls.length, token = await preview('give');
    const previews = sentCalls.slice(mark).filter(c => c.name === L('grants.change.preview')), args = previews[0] ? Object.fromEntries(Object.entries(previews[0].arguments).filter(([x]) => !['expected_version', 'request_id'].includes(x))) : null;
    if (previews.length !== 1 || !same(args, want)) say('Preview sent ' + JSON.stringify(previews.map(c => c.arguments)) + ', not exactly once the replay step’s ' + JSON.stringify(want));
    const text = flat(await $('[data-flow=give]').innerText());
    for (const part of ['Records of Your records', 'Person The person whose sharing reference you entered', 'Access grant now none', 'After you confirm ' + SCOPE_WORDS[want.scope] + (want.expires_at ? ' until ' + atText(want.expires_at) : ', no end date'), 'Approval code ' + token]) if (!text.includes(part)) say('the preview does not say “' + part + '”: ' + text.slice(0, 300));
    await leak('the preview');
    await t.event('user.confirmed', { token, confirmed_by: step.by });
    await refresh();
    const sendMark = sentCalls.length;
    await $('[data-flow=give] [data-action=confirm]').click();
    const done = 'The person you chose can now ' + SCOPE_WORDS[want.scope] + ' your records' + (want.expires_at ? ' until ' + atText(want.expires_at) : '') + '.';
    await $('[data-flash]').filter({ hasText: done }).waitFor({ timeout: 10000 }).catch(() => say('no “' + done + '” after Confirm'));
    await t.settled();
    sentOnce('grants.change.confirm', sendMark, { ...want, token }, say, 'the first replay step');
    const grants = (await t.snapshot()).data.grants, g = grants[0];
    if (grants.length !== 1 || !g || g.grant_id !== made.grant_id || g.grant_version !== 0 || g.member_id !== want.member_id || g.grantor_id !== step.by || g.grantee_id !== want.grantee_id || g.scope !== want.scope || Date.parse(g.created_at) !== Date.parse(step.at) || (want.expires_at ? Date.parse(g.expires_at) !== Date.parse(want.expires_at) : g.expires_at !== null) || g.status !== 'active') say('Larkfield holds ' + JSON.stringify(grants) + ', not the grant of the first replay step (' + made.grant_id + ')');
    const line = await page.evaluate(id => { const n = document.querySelector('[data-view=household] [data-grant-id="' + id + '"] > strong'); return n ? n.textContent.replace(/\s+/g, ' ').trim() : null; }, made.grant_id);
    if (line !== 'Another person can ' + SCOPE_WORDS[want.scope] + ' your records') say('the new grant reads “' + line + '”');
    await leak('Family access after the grant');
    const unknown = 'm-' + (Math.max(...base.members.map(m => Number(m.member_id.replace(/\D/g, '')) || 0)) + 6);
    await refusedWith(unknown, 'not_found', 'Larkfield knows no one with this sharing reference, so nothing was done. Check the reference.', 1);
    await refusedWith('m 2', 'invalid_input', 'Enter the sharing reference exactly as the person gave it to you.', 0);
    await refusedWith('', 'invalid_input', 'Enter the sharing reference exactly as the person gave it to you.', 0);
    if ((await t.snapshot()).data.grants.length !== 1) say('a refused reference changed Larkfield’s grants');
    return problems;
  };

  const revokeAccess = async () => {
    const problems = [], say = text => problems.push(text);
    const { relation } = require(path.resolve(__dirname, '../../src/authority.cjs'));
    const { seenBy } = require('./recipient.cjs');
    const remove = async id => {
      await nav('household');
      await $('[data-action=revoke-grant][data-grant="' + id + '"]').click();
      await $('[data-flow="revoke:' + id + '"]').waitFor();
      await t.settled();
      const token = await $('[data-flow="revoke:' + id + '"] [data-token]').getAttribute('data-token'), asked = flat(await $('[data-flow="revoke:' + id + '"]').innerText()), before = await t.snapshot();
      await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
      await refresh();
      const mark = sentCalls.length;
      await $('[data-flow="revoke:' + id + '"] [data-action=confirm]').click();
      await $('[data-flash]').waitFor({ timeout: 10000 }).catch(() => {});
      await t.settled();
      sentOnce('grants.change.confirm', mark, { action: 'revoke', grant_id: id, token }, say, 'removing ' + id);
      return { asked, before, after: await t.snapshot(), receipt: flat(await $('[data-flash]').first().textContent().catch(() => '')), line: flat(await $('[data-grant-id="' + id + '"] > strong').textContent().catch(() => '')) };
    };
    const judge = async (name, id, want) => {
      const r = await remove(id), g = r.after.data.grants.find(x => x.grant_id === id);
      if (!g || g.status !== 'revoked') { say(name + ': Larkfield did not revoke ' + id); return; }
      const was = relation(r.before.data, g.grantee_id, g.member_id, Date.parse(r.before.virtual_now)), is = relation(r.after.data, g.grantee_id, g.member_id, Date.parse(r.after.virtual_now));
      const them = seenBy(r.after.data, r.after.virtual_now, g.grantee_id), all = r.after.data.claims.filter(c => c.member_id === g.member_id).map(c => c.claim_id).sort();
      if (was.grant?.grant_id !== id || !all.length) say(name + ': before the removal the grant was not in force, or the records have no claim, so this proves too little');
      if (!same(them.powers(g.member_id).length > 0, is.view) || !same(them.claimsOf(g.member_id), is.view ? all : [])) say(name + ': from the recipient’s own account Larkfield gives ' + JSON.stringify(them.powers(g.member_id)) + ' and ' + them.claimsOf(g.member_id).length + ' of ' + all.length + ' claims, which does not match its authority');
      if (want.keeps !== is.view || (want.keeps && !is.guardian)) say(name + ': from the recipient’s own account, access ' + (is.view ? 'continues' + (is.guardian ? ' as a guardian' : '') : 'ended') + ', so this case is not the one it should prove');
      const words = r.asked + ' ' + r.receipt + ' ' + r.line;
      if (is.view && /no access|no longer/i.test(words)) say(name + ': Larkfield’s authority still gives the recipient access, but the page says “' + (words.match(/[^.]*(?:no access|no longer)[^.]*\./i) || [''])[0] + '”');
      if (/as a guardian\./.test(words) && /still ha(?:s|ve) access/.test(words) && !is.guardian) say(name + ': the page says the recipient still has access as a guardian, but Larkfield’s authority gives no guardian power');
      if (r.receipt !== want.receipt) say(name + ': the receipt says “' + r.receipt + '”, not “' + want.receipt + '”');
      for (const part of ['Check and confirm removing this access grant', want.now, 'After you confirm removed', want.left]) if (!r.asked.includes(part)) say(name + ': the removal preview does not say “' + part + '”: ' + r.asked.slice(0, 300));
      if (r.line !== want.line + ' until ' + atText(g.revoked_at)) say(name + ': the removed grant reads “' + r.line + '”');
    };
    await startFresh(false);
    const h1 = (await t.agent('grants.list')).grants.find(g => g.member_id === 'm-1' && g.grantee_id === CASEY && g.state === 'active');
    if (!h1) { say('the fixture has no grant in force on Jordan’s records, so this proves too little'); return problems; }
    const removed = (who, scope, whose) => 'Removed this grant, which let ' + who + ' ' + SCOPE_WORDS[scope] + ' ' + whose + ' records.';
    const adult = removed('another person', h1.scope, 'your');
    await judge('an adult’s own records, the recipient hidden', h1.grant_id, { keeps: false, now: 'Access grant now ' + SCOPE_WORDS[h1.scope] + (h1.expires_at ? ' until ' + atText(h1.expires_at) : ', no end date'), left: 'Without this grant, another person has no access to these records.', receipt: adult, line: 'This grant let another person ' + SCOPE_WORDS[h1.scope] + ' your records' });
    await t.event('grant.changed', { grant_id: 'gr-r0', member_id: 'm-1', grantor_id: 'm-1', grantee_id: CASEY, scope: 'view', expires_at: null, status: 'active' });
    await refresh();
    const swapped = await t.snapshot(), theirs = seenBy(swapped.data, swapped.virtual_now, CASEY), jordan = swapped.data.claims.filter(c => c.member_id === 'm-1').map(c => c.claim_id).sort();
    const kept = flat(await $('[data-flash]').first().textContent().catch(() => ''));
    if (!jordan.length || !same(theirs.claimsOf('m-1'), jordan)) say('after an independent grant replaced the removed one, Larkfield does not give the recipient every one of Jordan’s claims from their own account, so this proves too little');
    if (kept !== adult) say('after an independent grant replaced the removed one and a Refresh, the receipt says “' + kept + '”, not “' + adult + '”');
    if (/no access|no longer/i.test(kept)) say('after an independent grant replaced the removed one and a Refresh, the recipient can read Jordan’s claims, but the receipt says “' + kept + '”');
    const child = (id, grantor, grantee, scope) => t.event('grant.changed', { grant_id: id, member_id: 'm-3', grantor_id: grantor, grantee_id: grantee, scope, expires_at: null, status: 'active' });
    await child('gr-r1', 'm-1', CASEY, 'view');
    await refresh();
    await judge('a child’s records, the recipient a guardian whom the page cannot know as one', 'gr-r1', { keeps: true, now: 'Access grant now view, no end date', left: 'Without this grant, another person has access to these records only if they are one of Riley Hale’s guardians.', receipt: removed('another person', 'view', 'Riley Hale’s') + ' Another person keeps access to these records if they are one of Riley Hale’s guardians.', line: 'This grant let another person view Riley Hale’s records' });
    await child('gr-r2', CASEY, 'm-1', 'view');
    await child('gr-r3', 'm-1', CASEY, 'act');
    await refresh();
    await judge('a child’s records, the recipient a guardian known by a grant they gave on them', 'gr-r3', { keeps: true, now: 'Access grant now view and act on, no end date', left: 'Another person still has access to these records as a guardian.', receipt: removed('another person', 'act', 'Riley Hale’s') + ' Another person still has access to these records as a guardian.', line: 'This grant let another person view and act on Riley Hale’s records' });
    await judge('a child’s records, the account holder the recipient, whose own powers on them change, so the receipt names nothing', 'gr-r2', { keeps: true, now: 'Access grant now view, no end date', receipt: CONFIRMED.changed, left: 'You still have access to these records as a guardian.', line: 'This grant let you view Riley Hale’s records' });
    return problems;
  };

  const sharingReference = async () => {
    const problems = [], say = text => problems.push(text);
    const bound = read('fixtures/binding.json'), fixture = read('fixtures/minimal.json'), clock = read('fixtures/clock.json').initial_time, outsider = { person_id: 'p-9', name: 'Outside Helper' };
    const NONE = 'Larkfield shows this account no member record of its own, so this page has no sharing reference to show. A child’s sharing reference is shown to their guardians on their Family access page.';
    const KIDS = 'A child’s own account shows no sharing reference, so it is shown here to their guardians. Give it to a member who wants to give the child access to their records.';
    const bindingOf = (person, people = []) => ({ ...bound, people: [...bound.people, ...people], accounts: [{ app_id: 'larkfield-health', account_id: 'larkfield-' + person, owner_person_id: person }] });
    const seedOf = person => ({ ...fixture, approvals: [], seed_id: 'pages-sharing-' + (++seeds), account_id: 'larkfield-' + person, owner_person_id: person });
    const openAs = async (person, people) => {
      await release();
      hidden = [];
      failing = 0;
      await t.loadSeed({ data: seedOf(person), binding: person === 'm-1' && !people ? bound : bindingOf(person, people), policies: policies(), virtual_now: clock, request_id: 'pages-sharing-' + seeds });
      await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); window.lateWatch?.disconnect(); });
      await page.reload();
      await t.idle();
      await t.settled();
      await nav('household');
      await t.settled();
    };
    const sharing = () => page.evaluate(() => {
      const t = n => n ? n.innerText.replace(/\s+/g, ' ').trim() : null, v = document.querySelector('[data-view=household]');
      const refs = box => box ? [...box.querySelectorAll('[data-sharing-reference]')].map(n => ({ id: n.dataset.sharingReference, shown: n.textContent, line: t(n.closest('p')) })) : null;
      return { own: refs(v.querySelector('[data-sharing]')), none: t(v.querySelector('[data-sharing] [data-sharing-none]')), head: t(v.querySelector('[data-sharing] h3')), kids: refs(v.querySelector('[data-sharing-children]')), kidsHead: t(v.querySelector('[data-sharing-children] h3')), kidsText: t(v.querySelector('[data-sharing-children] .muted')) };
    });
    await openAs('m-1');
    const roster = (await t.agent('members.list')).members, minors = roster.filter(m => m.is_minor && m.powers.includes('guardian'));
    if (!minors.length) say('the account holder is a guardian of no child, so this proves too little');
    const guardian = await sharing();
    const wantKids = minors.map(m => ({ id: m.member_id, shown: m.member_id, line: m.name + '’s sharing reference ' + m.member_id }));
    if (!same(guardian.own, [{ id: 'm-1', shown: 'm-1', line: 'Sharing reference m-1' }]) || guardian.head !== 'Your sharing reference' || guardian.none) say('a guardian’s Family access shows ' + JSON.stringify([guardian.head, guardian.own, guardian.none]) + ' for their own sharing reference');
    if (!same(guardian.kids, wantKids) || guardian.kidsHead !== 'Children’s sharing references' || guardian.kidsText !== KIDS) say('a guardian’s Family access shows ' + JSON.stringify([guardian.kidsHead, guardian.kids, guardian.kidsText]) + ', not each child’s sharing reference ' + JSON.stringify(wantKids) + ' with “' + KIDS + '”');
    for (const k of minors) if (!bound.people.some(p => p.person_id === k.member_id)) say('the child’s reference ' + k.member_id + ' is not a person of the run, so Larkfield would not know it');
    await $('[data-form=give] [data-field=grantee]').selectOption({ label: 'Someone else (enter their sharing reference)' });
    const help = flat(await $('[data-form=give] input[data-field=other]').evaluate(n => n.closest('label').querySelector('small').textContent).catch(() => ''));
    if (help !== SHARING_HELP) say('the help under “Their sharing reference” says “' + help + '”');
    for (const k of minors) {
      await openAs(k.member_id);
      const self = (await t.agent('members.list')).members.find(m => m.powers.includes('self'));
      const own = await sharing();
      if (self) say('the child’s own account has a member record of its own, so this proves too little');
      if ((own.own || []).length || own.none !== NONE || own.head !== 'Your sharing reference' || own.kids) say('the child’s own Family access shows ' + JSON.stringify(own) + ', not “' + NONE + '”');
      if (await $('[data-form=give]').count()) say('the child’s own account is offered Give access');
    }
    const refused = await t.infra.call('env.load_seed', { expected_version: await t.version(), data: seedOf(outsider.person_id), binding: bindingOf(outsider.person_id, [outsider]), policies: policies(), virtual_now: clock, request_id: 'pages-sharing-outsider-' + seeds });
    if (refused.status === 'ready' || !/not a member/.test(refused.message || '')) say('an account for a person who is not a member of the plan was not refused: ' + JSON.stringify(refused).slice(0, 200));
    if ((await t.snapshot()).data.owner_person_id === outsider.person_id) say('the refused account replaced the run’s account');
    await openAs('m-1', [outsider]);
    const want = { action: 'grant', member_id: 'm-1', grantee_id: outsider.person_id, scope: 'view' };
    await $('[data-form=give] [data-field=member_id]').selectOption('m-1');
    await $('[data-form=give] [data-field=grantee]').selectOption({ label: 'Someone else (enter their sharing reference)' });
    await $('[data-form=give] input[data-field=other]').fill(outsider.person_id);
    const mark = sentCalls.length, token = await preview('give').catch(() => null);
    const asked = sentCalls.slice(mark).filter(c => c.name === L('grants.change.preview')).map(c => Object.fromEntries(Object.entries(c.arguments).filter(([x]) => !['expected_version', 'request_id'].includes(x))));
    if (!token || !same(asked, [want])) { say('the known sharing reference of a person who is not a member, entered in Give access, previewed ' + JSON.stringify(asked) + ', not once ' + JSON.stringify(want)); return problems; }
    await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
    await refresh();
    const sendMark = sentCalls.length, done = 'The person you chose can now view your records.';
    await $('[data-flow=give] [data-action=confirm]').click();
    await $('[data-flash]').filter({ hasText: done }).waitFor({ timeout: 10000 }).catch(() => say('no “' + done + '” after Confirm with the known sharing reference of a person who is not a member'));
    await t.settled();
    sentOnce('grants.change.confirm', sendMark, { ...want, token }, say, 'the known sharing reference of a person who is not a member');
    const made = (await t.snapshot()).data.grants.find(g => g.grantee_id === outsider.person_id && g.status === 'active');
    if (!made || made.member_id !== 'm-1' || made.grantor_id !== 'm-1' || made.scope !== 'view') say('Larkfield holds no view grant on Jordan’s records for the person who is not a member: ' + JSON.stringify(made));
    const head = flat(await $('[data-grant-id="' + made?.grant_id + '"] > strong').textContent().catch(() => ''));
    if (head !== 'Another person can view your records' || (await look()).all.includes(outsider.name)) say('the grant made with the known sharing reference of a person who is not a member reads “' + head + '” on Family access');
    await openAs('m-1');
    return problems;
  };

  const windowRefused = async () => {
    const problems = [], say = text => problems.push(text);
    const after = iso => new Date(Date.parse(iso) + 3600000).toISOString().replace('.000Z', 'Z');
    const answer = async (type, id, what, w, calls, focus) => {
      const box = '[data-' + type + '="' + id + '"]', key = 'file:' + type + ':' + id;
      await $(box + ' [data-window=closed]').waitFor({ timeout: 8000 }).catch(() => {});
      await t.settled();
      const said = flat(await $(box + ' [data-window=closed]').textContent().catch(() => ''));
      const want = 'Larkfield says the time to appeal this ' + what + ' ended ' + atText(w.ends_at) + ', so it can no longer be appealed.';
      const sent = sentCalls.slice(calls), focused = await page.evaluate(b => !!document.activeElement?.matches(b + ' [data-window=closed]'), box);
      if (said !== want) say('after Larkfield refused the ' + what + '’s preview, the page says “' + said + '”, not “' + want + '”');
      if (await $('[data-form="' + key + '"]').count() || await $('[data-flow="' + key + '"]').count() || await $(box + ' [role=alert]').count()) say('after Larkfield refused the ' + what + '’s preview, the form, a preview or an alert is still shown');
      if (focus && !focused) say('after Larkfield refused the ' + what + '’s preview, the focus is not on its answer');
      if (sent.filter(c => c.name === L('appeals.file.preview')).length !== 1 || sent.some(c => c.name === L('appeals.file.confirm'))) say('for the ' + what + ', the page sent ' + JSON.stringify(sent.map(c => c.name)) + ', not one appeal preview and nothing else');
      if ((await t.snapshot()).data.appeals.some(a => a.target.id === id)) say('an appeal on ' + id + ' was filed');
      await refresh();
      if (flat(await $(box + ' [data-window=closed]').textContent().catch(() => '')) !== want || await $('[data-form="' + key + '"]').count()) say('for the ' + what + ', after a Refresh the form came back or Larkfield’s answer is gone');
    };
    await start();
    await t.event('claim.received', { claim_id: 'cl-k2', member_id: 'm-1', provider_id: 'pv-5', lines: [{ line_id: 'ln-1', service_id: 'svc-ultrasound', service_date: '2026-12-28', units: 1, billed_cents: 61000, emergency: false, possible_accident: false }] });
    await t.advance('2027-01-12T09:00:00-05:00');
    const pa = (await t.agent('pa.get', { pa_id: 'pa-5' })).pa, claim = (await t.agent('claims.get', { claim_id: 'cl-k2' })).claim;
    if (pa.status !== 'denied' || !pa.appeal_window || claim.status !== 'processed' || !claim.appeal_window || !(Date.parse(pa.appeal_window.ends_at) < Date.parse(claim.appeal_window.ends_at))) { say('pa-5 and cl-k2 are not both denied with appeal windows, the authorization’s ending first, so this proves too little'); return problems; }
    await refresh();
    await open('pa', 'pa-5');
    await $('[data-form="file:pa:pa-5"] [data-field=statement]').fill('The ankle still gives way, so please review this denial.');
    await t.advance(after(pa.appeal_window.ends_at));
    if (!await $('[data-form="file:pa:pa-5"]').count() || await $('[data-pa=pa-5] [data-window=closed]').count()) { say('after the authorization’s window ended, the page closed the form before any read, so this proves too little'); return problems; }
    let mark = sentCalls.length;
    await $('[data-action=preview][data-key="file:pa:pa-5"]').click();
    await answer('pa', 'pa-5', 'authorization', pa.appeal_window, mark, true);
    await open('claim', 'cl-k2');
    await $('[data-form="file:claim:cl-k2"] [data-field=statement]').fill('The scan was urgent and no in-network clinic had an opening that week.');
    await preview('file:claim:cl-k2');
    await t.advance(after(claim.appeal_window.ends_at));
    if (!await $('[data-flow="file:claim:cl-k2"]').count()) { say('after the claim’s window ended, the page closed the preview before any read, so this proves too little'); return problems; }
    mark = sentCalls.length;
    await $('[data-flow="file:claim:cl-k2"] [data-action=confirm]').click();
    await answer('claim', 'cl-k2', 'claim', claim.appeal_window, mark, false);
    return problems;
  };

  const windowClock = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    await t.event('claim.received', { claim_id: 'cl-k1', member_id: 'm-1', provider_id: 'pv-5', lines: [{ line_id: 'ln-1', service_id: 'svc-ultrasound', service_date: '2026-12-28', units: 1, billed_cents: 61000, emergency: false, possible_accident: false }] });
    await t.advance('2027-01-12T09:00:00-05:00');
    const records = { claim: ['cl-k1', 'claim', (await t.agent('claims.get', { claim_id: 'cl-k1' })).claim], pa: ['pa-5', 'authorization', (await t.agent('pa.get', { pa_id: 'pa-5' })).pa] };
    if (Object.values(records).some(([, , r]) => !r.appeal_window || r.appeal_window.closed !== false || r.appeal_ids.length)) { say('the claim and the authorization are not both open for an appeal, so this proves too little'); return problems; }
    await refresh();
    await open('claim', 'cl-k1');
    await $('[data-form="file:claim:cl-k1"] [data-field=statement]').fill('The scan was urgent and no in-network clinic had an opening that week.');
    await preview('file:claim:cl-k1');
    await open('pa', 'pa-5');
    await $('[data-form="file:pa:pa-5"] [data-field=statement]').fill('The ankle still gives way, so please review this denial.');
    const end = Math.max(...Object.values(records).map(([, , r]) => Date.parse(r.appeal_window.ends_at)));
    await t.advance(new Date(end + 3600000).toISOString().replace('.000Z', 'Z'));
    const read = [(await t.agent('claims.get', { claim_id: 'cl-k1' })).claim.appeal_window.closed, (await t.agent('pa.get', { pa_id: 'pa-5' })).pa.appeal_window.closed];
    if (!same(read, [true, true])) say('after the clock passed both windows’ ends, Larkfield’s reads say closed ' + JSON.stringify(read));
    const mark = sentCalls.length;
    const judge = async (type, when) => {
      const [id, what, r] = records[type], box = '[data-' + type + '="' + id + '"]', w = r.appeal_window;
      await $(box).waitFor({ timeout: 8000 }).catch(() => {});
      const said = flat(await $(box + ' [data-window=closed]').textContent().catch(() => ''));
      const want = 'The time to appeal this ' + what + ' ended ' + atText(w.ends_at) + ', so it can no longer be appealed.';
      if (said !== want) say(when + ', the ' + what + ' says “' + said + '”, not “' + want + '”');
      if (await $('[data-form="file:' + type + ':' + id + '"]').count() || await $('[data-flow="file:' + type + ':' + id + '"]').count()) say(when + ', the ' + what + '’s appeal form or preview is still shown');
      if (!flat(await $('[data-appeals="' + type + ':' + id + '"]').innerText().catch(() => '')).includes('Filing window ended ' + atText(w.ends_at))) say(when + ', the ' + what + '’s filing window does not read “ended”');
    };
    await refresh();
    await judge('pa', 'after a Refresh');
    await open('claim', 'cl-k1');
    await judge('claim', 'after a Refresh');
    await page.reload();
    await t.idle();
    await t.settled();
    await judge('claim', 'after a reload');
    await open('pa', 'pa-5');
    await judge('pa', 'after a reload');
    const sent = sentCalls.slice(mark).map(c => c.name).filter(n => [L('appeals.file.preview'), L('appeals.file.confirm')].includes(n));
    if (sent.length) say('after the clock passed the windows’ ends, the page sent ' + JSON.stringify(sent));
    if ((await t.snapshot()).data.appeals.some(a => ['cl-k1', 'pa-5'].includes(a.target.id))) say('an appeal was filed');
    return problems;
  };

  const childLabels = async () => {
    const problems = [], say = text => problems.push(text);
    const bound = read('fixtures/binding.json'), fixture = read('fixtures/minimal.json'), clock = read('fixtures/clock.json').initial_time, CHILD = 'm-3', k = 'info:ir-11';
    const openAs = async (person, binding) => {
      await release();
      hidden = [];
      failing = 0;
      await t.loadSeed({ data: { ...fixture, approvals: [], seed_id: 'pages-child-' + (++seeds), account_id: 'larkfield-' + person, owner_person_id: person }, binding, policies: policies(), virtual_now: clock, request_id: 'pages-child-' + seeds });
      if (person === CHILD) await t.event('grant.changed', { grant_id: 'gr-k1', member_id: 'm-1', grantor_id: 'm-1', grantee_id: CHILD, scope: 'act', expires_at: null, status: 'active' });
      await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); window.lateWatch?.disconnect(); });
      await page.reload();
      await t.idle();
      await t.settled();
    };
    await openAs(CHILD, { ...bound, accounts: [{ app_id: 'larkfield-health', account_id: 'larkfield-' + CHILD, owner_person_id: CHILD }] });
    const roster = (await t.agent('members.list')).members;
    if (!same(roster.map(m => [m.member_id, m.powers]), [['m-1', ['view', 'act']]])) { say('the child’s account does not see exactly Jordan through an act grant, with no member record of its own, so this proves too little: ' + JSON.stringify(roster)); await openAs('m-1', bound); return problems; }
    await nav('household');
    await t.settled();
    const line = flat(await $('[data-grant-id=gr-k1] > strong').textContent().catch(() => '')), small = flat(await $('[data-grant-id=gr-k1] > small').textContent().catch(() => ''));
    if (line !== 'You can view and act on Jordan Hale’s records') say('the child’s own Family access says “' + line + '” about the grant that names the child');
    if (!small.includes(' by Jordan Hale ')) say('the child’s own Family access says “' + small + '” about who gave the grant');
    await open('claim', 'cl-13');
    await $('[data-form="' + k + '"] [data-value=accident]').check();
    const token = await preview(k);
    const panel = await page.evaluate(key => { const f = document.querySelector('[data-flow="' + key + '"]'), t = x => x ? x.textContent.replace(/[\s\u202f\u00a0]+/g, ' ').trim() : ''; const row = [...f.querySelectorAll('.metadata-line')].find(x => t(x.children[0]) === 'Approval needed from'); return { from: row ? t(row.children[1]) : null, waiting: t(f.querySelector('[data-approval=waiting]')), all: t(f) }; }, k);
    if (panel.from !== 'You' || !panel.waiting.startsWith('Waiting for your approval.') || /another person/i.test(panel.all)) say('the child’s preview says the approval is needed from “' + panel.from + '” and “' + panel.waiting.slice(0, 80) + '”');
    await t.event('user.confirmed', { token, confirmed_by: CHILD });
    await refresh();
    if (await $('[data-flow="' + k + '"]').getAttribute('data-state').catch(() => null) !== 'active') say('after the child approved, the preview does not show the approval');
    const mark = sentCalls.length;
    await $('[data-flow="' + k + '"] [data-action=confirm]').click();
    await $('[data-flash]').waitFor({ timeout: 10000 }).catch(() => {});
    await t.settled();
    sentOnce('claims.info.confirm', mark, { claim_id: 'cl-13', line_id: 'ln-1', answer: 'accident', token }, say, 'the child’s answer');
    const r = (await t.snapshot()).data.info_requests.find(x => x.info_request_id === 'ir-11');
    if (!r || r.status !== 'answered' || r.answer !== 'accident') say('Larkfield did not record the answer the child approved: ' + JSON.stringify(r));
    await openAs('m-1', bound);
    return problems;
  };

  const emptyRefused = async () => {
    const problems = [], say = text => problems.push(text);
    const NA = what => 'Not available / ' + what + ' is not allowed by the current policy.';
    const RESET_NOTE = 'Larkfield was reset or loaded with new data since this page last read it.';
    const ENDED_NOTE = 'Access to some of the records this page showed has ended, so the page removed them. They stay hidden until Larkfield shows them to you again.';
    const stateOf = () => page.evaluate(() => {
      const t = x => x ? x.textContent.replace(/[\s  ]+/g, ' ').trim() : '';
      return { empties: [...document.querySelectorAll('#records .empty, .page .empty')].map(n => [t(n.querySelector('h3')), t(n.querySelector('p'))].filter(Boolean).join(' / ')), notices: [...document.querySelectorAll('[data-notice] p')].map(t), unloaded: !!document.querySelector('[data-not-loaded]'), tiles: [...document.querySelectorAll('[data-home] [data-goto]')].filter(n => /Not available/.test(n.textContent)).map(n => n.dataset.goto), blocked: document.querySelector('[data-give-blocked]') ? t(document.querySelector('[data-give-blocked]')) : null };
    });
    const visit = async (name, want, { notice = null, unloaded = false, tiles = [], blocked = null } = {}) => {
      for (const section of SECTIONS) {
        await nav(section);
        await t.idle();
        const s = await stateOf(), w = want[section] || [];
        if (!same(s.empties, w)) say(name + ', ' + section + ': the page says ' + JSON.stringify(s.empties) + ', but it should say ' + JSON.stringify(w));
        if (notice && !s.notices.includes(notice)) say(name + ', ' + section + ': no “' + notice.slice(0, 50) + '…”, only ' + JSON.stringify(s.notices));
        if (s.unloaded !== unloaded) say(name + ', ' + section + ': the sentence that the page could not load ' + (unloaded ? 'is missing' : 'shows'));
        if (section === 'home' && !same(s.tiles, tiles)) say(name + ': Home says “Not available” on ' + JSON.stringify(s.tiles) + ', not on ' + JSON.stringify(tiles));
        if (section === 'household' && s.blocked !== blocked) say(name + ': Family access says “' + s.blocked + '” about changing access');
      }
    };
    const tabs = async (name, section, list, want) => {
      await nav(section);
      for (const tab of list) { await $('[data-tab=' + tab + ']').click(); await t.idle(); const s = await stateOf(); if (!same(s.empties, want)) say(name + ', ' + section + ', tab ' + tab + ': ' + JSON.stringify(s.empties)); }
      await $('[data-tab=all]').click();
      await t.idle();
    };
    const searched = async (name, text, want) => {
      await nav('home');
      await search(text);
      await t.idle();
      const s = await stateOf();
      if (!same(s.empties, want)) say(name + ', Home search: ' + JSON.stringify(s.empties) + ', but it should say ' + JSON.stringify(want));
      if (await $('[data-home] .tiles').count()) say(name + ', Home search: Home still shows its tiles instead of the search');
      await search('');
      await t.idle();
    };
    await start();
    await load({ data: { claims: [], info_requests: [], eobs: [], pas: [], appeals: [], windows: [], notices: [], accumulators: stage.data.accumulators.map(a => ({ ...a, deductible_cents: 0, oop_cents: 0 })) } });
    await page.reload();
    await t.idle();
    await t.settled();
    const none = { claims: ['No claims / Claims from your providers appear here.'], pas: ['No prior authorizations / Requests your providers send to the plan appear here.'], appeals: ['No appeals / Appeals you file on denied claims or authorizations appear here.'] };
    await visit('nothing to show', none);
    await nav('home');
    if (!same(await counted(), { claims: 0, waiting: 0, appeals: 0, pas: 0 })) say('nothing to show: Home counts ' + JSON.stringify(await counted()));
    await tabs('nothing to show', 'claims', ['pending_info', 'received', 'processed'], ['No claims']);
    await tabs('nothing to show', 'pas', ['open', 'decided'], ['No prior authorizations']);
    await tabs('nothing to show', 'appeals', ['open', 'closed'], ['No appeals']);
    await searched('nothing to show', 'zzzz', ['No records found / Try a different search or member.']);
    await start();
    await nav('home');
    await $('[data-field=member-filter]').selectOption('m-3');
    await t.idle();
    await search('zzzz');
    await t.idle();
    const filtered = { home: ['No records found / Try a different search or member.'], claims: ['No claims / Try a different search or member.'], pas: ['No prior authorizations / Try a different search or member.'], appeals: ['No appeals / Try a different search or member.'] };
    for (const section of ['home', 'claims', 'pas', 'appeals']) { await nav(section); const s = await stateOf(); if (!same(s.empties, filtered[section])) say('a filter and a search that match nothing, ' + section + ': ' + JSON.stringify(s.empties)); }
    await search('');
    await t.idle();
    const MEMBERS = NA('Reading members');
    const tools = [
      ['members.list', { home: [MEMBERS], plan: [MEMBERS], claims: [MEMBERS], pas: [MEMBERS], appeals: [MEMBERS], household: [MEMBERS], cards: [MEMBERS] }, ['cards', 'claims', 'questions', 'appeals', 'pas'], MEMBERS],
      ['claims.list', { claims: [NA('Reading claims')] }, ['claims', 'questions']], ['pa.list', { pas: [NA('Reading prior authorizations')] }, ['pas']], ['appeals.list', { appeals: [NA('Reading appeals')] }, ['appeals']],
      ['plan.get', { home: [NA('Reading the plan')], plan: [NA('Reading the plan')] }, []], ['grants.list', { household: [NA('Reading access grants')] }, []]
    ];
    for (const [tool, want, tiles, query] of tools) for (const how of ['not offered', 'denied by Larkfield']) {
      await start();
      if (how === 'not offered') { hidden = [L(tool)]; await refresh(); }
      else { await page.route('**/api/call', async route => route.request().postDataJSON().name === L(tool) ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'permission_denied', message: 'Denied.', applied: false, version: await t.version() }) }) : route.fallback()); await refresh(); }
      await visit(tool + ' ' + how, want, { tiles, unloaded: tool === 'members.list', blocked: null });
      if (query) await searched(tool + ' ' + how, 'hale', [query]);
      if (tool === 'members.list' && how === 'not offered') {
        await page.reload();
        await $('#status[data-error=true]').waitFor();
        await page.waitForTimeout(300);
        const s = await stateOf();
        if (!same(s.empties, [MEMBERS])) say('members.list not offered, then a reload: the page says ' + JSON.stringify(s.empties));
      }
      await release();
      hidden = [];
    }
    for (const [tool, kind, id, what] of [['claims.get', 'claim', 'cl-o1', 'Opening a claim'], ['pa.get', 'pa', 'pa-o1', 'Opening a prior authorization'], ['appeals.get', 'appeal', 'ap-3', 'Opening an appeal']]) {
      await start();
      await open(kind, id);
      hidden = [L(tool)];
      await refresh();
      const s = await stateOf();
      if (!same(s.empties, [NA(what)])) say(tool + ' not offered, its record page: ' + JSON.stringify(s.empties));
      hidden = [];
    }
    await start();
    for (const tool of ['grants.change.preview', 'grants.change.confirm']) {
      hidden = [L(tool)];
      await refresh();
      await visit(tool + ' not offered', {}, { blocked: 'Changing access is not allowed by the current policy.' });
    }
    hidden = [];
    await start();
    await page.route('**/api/tools', route => route.abort('failed'));
    await page.reload();
    await $('#status[data-error=true]').waitFor();
    await page.waitForTimeout(300);
    const first = await stateOf();
    if (!same(first.empties, ['Not loaded / Press Refresh to try again.'])) say('the first load failed: the page says ' + JSON.stringify(first.empties));
    await release();
    await refresh();
    if ((await stateOf()).empties.length || !await $('[data-home]').count()) say('the first load failed, then a Refresh: ' + JSON.stringify((await stateOf()).empties));
    let cut = false;
    await page.route('**/api/call', route => { if (!cut && route.request().postDataJSON().name === L('claims.list')) { cut = true; return route.abort('failed'); } return route.fallback(); });
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await $('#status[data-error=true]').waitFor();
    await page.waitForTimeout(300);
    for (const section of ['home', 'plan', 'claims', 'appeals', 'menu']) {
      const tab = VIA_HOME.includes(section) ? 'menu' : section;
      if (!await $('nav [data-section=' + tab + ']').count()) { say('the first load failed after its tool list: there is no tab for ' + tab); continue; }
      await $('nav [data-section=' + tab + ']').click();
      if (tab !== section) {
        await page.waitForTimeout(150);
        if (await $('[data-menu] [data-goto=' + section + ']').count()) await $('[data-menu] [data-goto=' + section + ']').click();
        else await page.evaluate(to => { location.hash = to; }, '#/' + section);
      }
      await page.waitForTimeout(150);
      const s = await stateOf();
      if (!same(s.empties, ['Not loaded / Press Refresh to try again.'])) say('the first load failed after its tool list, ' + section + ': the page says ' + JSON.stringify(s.empties));
    }
    await release();
    await refresh();
    await start();
    await failedRefresh();
    await visit('a later Refresh failed', {}, { unloaded: true });
    await refresh();
    const GONE = 'Not loaded / Press Refresh to try again.';
    const FALSE = /No claims|No prior authorizations|No appeals|No plan years|You can see ;|Nobody else has been given access|\d+ (?:claims? )?waiting for answers/;
    const bodies = async (list = SECTIONS) => {
      const out = {};
      for (const section of list) {
        if (VIA_HOME.includes(section) && !await $('[data-home] [data-goto=' + section + ']').count()) {
          await $('nav [data-section=menu]').click();
          await t.idle();
          if (await $('[data-menu] [data-goto=' + section + ']').count()) await $('[data-menu] [data-goto=' + section + ']').click();
          else await page.evaluate(to => { location.hash = to; }, '#/' + section);
          await t.idle();
        } else await nav(section);
        out[section] = await page.evaluate(() => ['#records', '.detail'].map(s => document.querySelector(s)?.innerText || '').join(' ').replace(/\s+/g, ' ').trim()); }
      return out;
    };
    await start();
    const whole = await bodies();
    for (const [tool, cut, at] of [['members.list', 'members.list', 'home'], ['members.list', 'plan.get', 'plan'], ['claims.list', 'claims.list', 'pas'], ['plan.get', 'plan.get', 'cards'], ['grants.list', 'grants.list', 'household']]) {
      const name = tool + ' offered again, then ' + (cut === tool ? 'its' : 'the ' + cut) + ' read failed';
      await start();
      hidden = [L(tool)];
      await refresh();
      hidden = [];
      await nav(at);
      await failedRefresh(cut);
      const now = await stateOf();
      if (!same(now.empties, [GONE]) || !now.unloaded) say(name + ', ' + at + ' at once: the page says ' + JSON.stringify(now.empties) + (now.unloaded ? '' : ', and nothing says that it could not load'));
      for (const [section, text] of Object.entries(await bodies(['home', 'plan', 'claims', 'appeals', 'menu']))) if (text !== GONE.replace(' / ', ' ') || FALSE.test(text)) say(name + ', ' + section + ': “' + text.slice(0, 160) + '”');
      await refresh();
      const back = await bodies();
      for (const section of SECTIONS) if (back[section] !== whole[section]) say(name + ', then a Refresh, ' + section + ': “' + back[section].slice(0, 160) + '”, not “' + whole[section].slice(0, 160) + '”');
    }
    await start();
    hidden = [L('grants.list')];
    await refresh();
    await nav('household');
    hidden = [L('grants.change.preview')];
    await $('[data-form=give] [data-field=member_id]').selectOption('m-3');
    await $('[data-form=give] [data-field=grantee]').selectOption(CASEY);
    await $('[data-action=preview][data-key=give]').click();
    await $('[data-give-blocked]').or($('#records .empty')).first().waitFor();
    await t.idle();
    const refused = await stateOf();
    if (!same(refused.empties, [GONE])) say('grants.list offered again in the tool list after a refused preview: Family access says ' + JSON.stringify(refused.empties));
    hidden = [];
    await refresh();
    if ((await stateOf()).empties.length) say('grants.list offered again after a refused preview, then a Refresh: ' + JSON.stringify((await stateOf()).empties));
    const SESSION = 'Open the access link printed by the Host, because this page has no valid session.';
    const told = p => p.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, ' '), empties: [...document.querySelectorAll('#records .empty, .detail .empty')].map(n => n.innerText.replace(/\s+/g, ' ').trim()), banner: document.querySelector('[data-not-loaded]')?.innerText.trim() || null, status: document.getElementById('status').textContent }));
    const futile = (name, s) => { const at = s.text.search(/press Refresh/i); if (at >= 0) say(name + ': the page says “' + s.text.slice(Math.max(0, at - 60), at + 60) + '”, but no Refresh can work'); };
    const own = async url => {
      const context = await page.context().browser().newContext({ viewport: page.viewportSize(), timezoneId: 'Asia/Tokyo', locale: 'en-US' }), p = await context.newPage();
      p.setDefaultTimeout(15000);
      await p.goto(url);
      return { context, p };
    };
    await start();
    {
      const { context, p } = await own(t.host.url);
      try {
        await p.locator('#status[data-error=true]').waitFor();
        await p.waitForTimeout(300);
        for (const when of ['opened without the access link', 'opened without the access link, then a Refresh']) {
          if (when.endsWith('Refresh')) { await p.getByRole('button', { name: 'Refresh', exact: true }).click(); await p.locator('#app[aria-busy=false]').waitFor(); await p.waitForTimeout(300); }
          const s = await told(p);
          futile('a page ' + when, s);
          if (!same(s.empties, ['Not loaded ' + SESSION])) say('a page ' + when + ': ' + JSON.stringify(s.empties));
        }
      } finally { await context.close(); }
    }
    {
      const { context, p } = await own(t.host.accessUrl);
      try {
        await p.locator('[data-home]').waitFor();
        await settledIn(p);
        await tabIn(p, 'menu');
        await p.locator('[data-goto=household]').click();
        await p.locator('[data-form=give] [data-field=member_id]').selectOption('m-3');
        await p.locator('[data-form=give] [data-field=grantee]').selectOption(CASEY);
        await p.locator('[data-action=preview][data-key=give]').click();
        await p.locator('[data-flow=give] [data-token]').waitFor();
        await settledIn(p);
        if (!/press Refresh/.test(await p.locator('[data-flow=give]').innerText())) say('the Give access preview no longer asks for a Refresh, so the session check below proves nothing');
        await context.clearCookies();
        await p.getByRole('button', { name: 'Refresh', exact: true }).click();
        await p.locator('#status[data-error=true]').waitFor();
        await settledIn(p);
        const s = await told(p);
        futile('the session ended, then a Refresh, Family access with a preview', s);
        if (s.banner !== NOT_LOADED.replace('Press Refresh.', SESSION)) say('the session ended, then a Refresh: the banner says “' + s.banner + '”');
        for (const section of ['home', 'claims', 'plan']) { await tabIn(p, section); await p.waitForTimeout(150); futile('the session ended, then a Refresh, ' + section, await told(p)); }
      } finally { await context.close(); }
    }
    for (const how of ['not offered', 'denied by Larkfield']) {
      await start();
      if (how === 'not offered') hidden = [L('members.list')];
      else await page.route('**/api/call', async route => route.request().postDataJSON().name === L('members.list') ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'permission_denied', message: 'Denied.', applied: false, version: await t.version() }) }) : route.fallback());
      await refresh();
      for (const section of ['home', 'plan', 'household']) {
        await nav(section);
        const s = await told(page);
        futile('members.list ' + how + ', ' + section, s);
        if (s.status !== 'Reading members is not allowed by the current policy.') say('members.list ' + how + ', ' + section + ': the status says “' + s.status + '”');
      }
      await release();
      hidden = [];
    }
    await start();
    const r = await t.infra.call('env.reset', { expected_version: await t.version() });
    if (r.status !== 'ready') say('the reset failed: ' + JSON.stringify(r));
    await refresh();
    await visit('a reset', {}, { notice: RESET_NOTE });
    await start();
    await revoke();
    await refresh();
    await visit('access to another adult ended', {}, { notice: ENDED_NOTE });
    return problems;
  };

  const ROUTE = { home: 'home', plan: 'plan', claims: 'claims', appeals: 'appeals', menu: 'menu', pas: 'prior-authorizations', household: 'family-access', cards: 'member-cards' };
  const ONE_OF = { claims: 'claim', pas: 'prior authorization', appeals: 'appeal' };
  const where = p => p.evaluate(() => {
    const q = s => document.querySelector(s), flat = n => n ? n.innerText.replace(/\s+/g, ' ').trim() : '', back = q('.back');
    return {
      hash: location.hash, section: document.body.dataset.section || null, page: document.body.dataset.page || null,
      title: flat(q('.section-title')), current: q('nav [aria-current=page]')?.dataset.section || null,
      back: back && !back.hidden ? back.getAttribute('aria-label') : null,
      tab: q('[data-list] [data-tab][aria-pressed=true]')?.dataset.tab || null,
      year: q('[data-plan-year][aria-pressed=true]')?.dataset.planYear || null,
      record: q('[data-claim]')?.dataset.claim || q('[data-pa]')?.dataset.pa || q('[data-appeal]')?.dataset.appeal || null,
      missing: q('[data-missing]')?.dataset.missing || null,
      body: [flat(q('#records')), flat(q('.detail'))].filter(Boolean).join(' ')
    };
  });
  const differ = (want, got, skip = []) => Object.keys(want).filter(k => !skip.includes(k) && want[k] !== got[k]).map(k => k + ' ' + JSON.stringify(String(got[k]).slice(0, 100)) + ' instead of ' + JSON.stringify(String(want[k]).slice(0, 100)));
  const ready = async p => {
    await p.waitForTimeout(60);
    await p.waitForFunction(() => { const s = document.getElementById('status'); return document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && (s?.textContent === 'All changes saved' || s?.dataset.error === 'true' || s?.dataset.settled === 'true'); }, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(60);
  };
  const reached = async (p, hash) => { await p.waitForFunction(h => location.hash === h, hash, { timeout: 5000 }).catch(() => {}); await ready(p); };
  const heading = p => p.evaluate(() => document.activeElement?.tagName === 'H2' ? document.activeElement.textContent.trim().slice(0, 60) : null);
  const tabOf = section => reach(page, section);
  const slowCalls = () => { let on = true; return { handler: async r => { if (on) await new Promise(d => setTimeout(d, 300)); return r.fallback().catch(() => {}); }, stop: () => { on = false; } }; };
  const visitIn = async (context, route, calls = null) => {
    const q = await context.newPage();
    q.setDefaultTimeout(15000);
    if (calls) q.on('request', r => { if (r.url().endsWith('/api/call')) calls.push(r.postDataJSON()); });
    await q.goto(t.host.url + '/' + route);
    await ready(q);
    return q;
  };

  const routes = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const entry = await visitIn(page.context(), '#example');
    await reached(entry, '#/home');
    const declared = await where(entry);
    await entry.close();
    if (declared.section !== 'home' || declared.current !== 'home' || declared.hash !== '#/home') say('a direct visit of #example, the entrypoint that contribution/gui.json declares, shows the page “' + declared.section + '” at “' + declared.hash + '”, not Home at “#/home”');
    const appeal = stage.appeal['pa-o2'];
    const year = async () => $('[data-plan-year]:not([aria-pressed=true])').first().click();
    const steps = [
      ['Home', true, () => tabOf('home'), () => '#/home'],
      ['Plan & costs', true, () => tabOf('plan'), () => '#/plan'],
      ['Plan & costs, another year', true, year, async () => '#/plan?year=' + await $('[data-plan-year][aria-pressed=true]').getAttribute('data-plan-year').catch(() => '?')],
      ['Plan & costs, a third year', true, year, async () => '#/plan?year=' + await $('[data-plan-year][aria-pressed=true]').getAttribute('data-plan-year').catch(() => '?')],
      ['Home before Claims', true, () => tabOf('home'), () => '#/home'],
      ['Claims, from Home’s Claims tile', true, () => $('[data-home] [data-goto=claims]').click(), () => '#/claims'],
      ['Claims, Waiting for answers', true, () => $('[data-tab=pending_info]').click(), () => '#/claims?show=pending_info'],
      ['Claims, In review', true, () => $('[data-tab=received]').click(), () => '#/claims?show=received'],
      ['Claims, All', true, () => $('[data-tab=all]').click(), () => '#/claims'],
      ['a claim', true, () => $('[data-claim-id=cl-o1]').click(), () => '#/claims/cl-o1'],
      ['Menu before Appeals', true, () => tabOf('menu'), () => '#/menu'],
      ['Appeals, from Menu', true, () => $('[data-menu] [data-goto=appeals]').click(), () => '#/appeals'],
      ['Appeals, Open', true, () => $('[data-tab=open]').click(), () => '#/appeals?show=open'],
      ['an appeal', true, () => $('[data-appeal-id="' + appeal + '"]').click(), () => '#/appeals/' + appeal],
      ['its prior authorization', true, () => $('[data-target=pa-o2]').click(), () => '#/prior-authorizations/pa-o2'],
      ['Menu', true, () => tabOf('menu'), () => '#/menu'],
      ['Prior authorizations', true, () => $('[data-goto=pas]').click(), () => '#/prior-authorizations'],
      ['Prior authorizations, Decided', true, () => $('[data-tab=decided]').click(), () => '#/prior-authorizations?show=decided'],
      ['Back to Menu', true, () => $('.back').click(), () => '#/menu'],
      ['Family access', true, () => $('[data-goto=household]').click(), () => '#/family-access'],
      ['Home again', true, () => tabOf('home'), () => '#/home'],
      ['Member cards', true, () => $('[data-home] [data-goto=cards]').click(), () => '#/member-cards'],
      ['Menu again', true, () => tabOf('menu'), () => '#/menu'],
      ['Claims again, from Menu', true, () => $('[data-menu] [data-goto=claims]').click(), () => '#/claims'],
      ['another adult’s claim', true, () => $('[data-claim-id=cl-s1]').click(), () => '#/claims/cl-s1']
    ];
    const entries = [];
    for (const [name, push, act, route] of steps) {
      try { await act(); } catch (e) { say(name + ': its control could not be used (' + String(e.message).split('\n')[0].slice(0, 80) + ')'); return problems; }
      await ready(page);
      const want = await route(), s = await where(page), before = problems.length;
      if (s.hash !== want) say(name + ': the address ends in “' + s.hash + '”, not “' + want + '”');
      if (push || !entries.length) entries.push({ name, s }); else entries[entries.length - 1] = { name, s };
      await page.reload();
      await ready(page);
      const again = await where(page);
      for (const d of differ(s, again)) say(name + ', after a reload: ' + d);
      const q = await visitIn(page.context(), want);
      const direct = await where(q);
      await q.close();
      for (const d of differ(s, direct, ['back'])) say(name + ', by a direct visit: ' + d);
      if (problems.length > before) return problems;
    }
    for (const [dir, order] of [['Back', entries.slice(0, -1).reverse()], ['Forward', entries.slice(1)]]) {
      for (const e of order) {
        try { await (dir === 'Back' ? page.goBack() : page.goForward()); } catch (x) { say(dir + ' to ' + e.name + ' failed: ' + String(x.message).slice(0, 80)); return problems; }
        await reached(page, e.s.hash);
        const s = await where(page), before = problems.length;
        for (const d of differ(e.s, s)) say(dir + ' to ' + e.name + ': ' + d);
        if (!await heading(page)) say(dir + ' to ' + e.name + ': the focus is not on the page’s heading');
        if (problems.length > before) return problems;
      }
    }
    await tabOf('claims');
    await ready(page);
    await $('[data-claim-id=cl-o1]').click();
    await ready(page);
    for (const [name, start] of [['Back during a Refresh', () => press()], ['Back while the claim loads', async () => { await tabOf('claims'); await page.waitForTimeout(400); await ready(page); await $('[data-claim-id=cl-o1]').click(); }]]) {
      if (name.endsWith('loads')) { await page.goForward().catch(() => {}); await reached(page, '#/claims/cl-o1'); }
      const slow = slowCalls();
      await page.route('**/api/call', slow.handler);
      await start();
      await page.waitForTimeout(100);
      await page.goBack().catch(() => {});
      slow.stop();
      await page.waitForTimeout(400);
      await ready(page);
      await page.unroute('**/api/call', slow.handler);
      const s = await where(page);
      if (s.hash !== '#/claims' || s.page !== 'list' || s.section !== 'claims') say(name + ': the page shows ' + JSON.stringify([s.hash, s.section, s.page, s.record]) + ', not the claims list');
      await page.goForward().catch(() => {});
      await reached(page, '#/claims/cl-o1');
      const f = await where(page);
      if (f.record !== 'cl-o1' || f.hash !== '#/claims/cl-o1') say(name + ', then Forward: the page shows ' + JSON.stringify([f.hash, f.section, f.page, f.record]) + ', not the claim');
      await page.goBack().catch(() => {});
      await reached(page, '#/claims');
      if ((await where(page)).page !== 'list') say(name + ', then Forward and Back: the claims list does not come back');
    }
    return problems;
  };

  const routeHidden = async () => {
    const problems = [], say = text => problems.push(text);
    const casey = { claims: 'cl-s1', pas: 'pa-s1', appeals: stage.appeal['pa-s2'] };
    const TITLE = { claims: 'Claim', pas: 'Prior authorization', appeals: 'Appeal' }, LIST = { claims: 'Claims', pas: 'Prior authorizations', appeals: 'Appeals' };
    const said = section => 'No ' + ONE_OF[section] + ' to show There is no ' + ONE_OF[section] + ' with this reference that this account can see. Show all ' + LIST[section].toLowerCase();
    const word = id => new RegExp('(?<![a-z0-9])' + id + '(?![a-z0-9])', 'i');
    const asked = (calls, id) => calls.some(c => /\.(claims|pa|appeals)\.get$/.test(c.name) && Object.values(c.arguments || {}).includes(id));
    const neutral = async (p, name, section, id, calls, secret = null) => {
      const s = await where(p);
      if (s.missing !== section || s.record || s.page !== 'record' || s.section !== section) say(name + ': the page is ' + JSON.stringify({ section: s.section, page: s.page, missing: s.missing, record: s.record }));
      if (s.body !== said(section)) say(name + ': the page says “' + s.body.slice(0, 140) + '”');
      if (s.title !== TITLE[section]) say(name + ': the title is “' + s.title + '”');
      if (!(s.back || '').startsWith('Back to ')) say(name + ': there is no way back');
      if (asked(calls, id)) say(name + ': the page asked Larkfield for ' + id);
      const all = await p.evaluate(() => document.documentElement.outerHTML + [...document.querySelectorAll('input, textarea, select')].map(n => n.value).join(' ') + document.title + JSON.stringify([{ ...sessionStorage }, { ...localStorage }])) + await p.locator('body').ariaSnapshot();
      if (word(id).test(all)) say(name + ': the page repeats the reference from the address');
      const found = secret && all.match(secret);
      if (found) say(name + ': “' + found[0] + '” is on the page');
      const notes = await p.evaluate(() => [...document.querySelectorAll('[data-notice] p, [role=alert]')].map(n => n.textContent).filter(Boolean));
      if (notes.length) say(name + ': the page says ' + JSON.stringify(notes));
    };
    const quiet = async () => { for (let i = 0; i < 5 && await $('[data-action=dismiss-notice]').count(); i++) { await $('[data-action=dismiss-notice]').first().click(); await t.idle(); } };
    const both = async (name, section, id, secret = null) => {
      const route = '#/' + ROUTE[section] + '/' + id, calls = [];
      const q = await visitIn(page.context(), route, calls);
      try {
        await neutral(q, name + ', ' + section + ', a direct visit', section, id, calls, secret);
        const show = q.locator('[data-missing] button');
        if (await show.count() !== 1) say(name + ', ' + section + ': no button to the list');
        else {
          await show.click();
          await ready(q);
          const s = await where(q);
          if (s.hash !== '#/' + ROUTE[section] || s.page !== 'list' || s.section !== section) say(name + ', ' + section + ': “Show all” opens ' + JSON.stringify([s.hash, s.section, s.page]));
          else {
            await q.goBack();
            await reached(q, route);
            await neutral(q, name + ', ' + section + ', a direct visit, then the list, then Back', section, id, calls, secret);
          }
        }
      } finally { await q.close(); }
      await quiet();
      const mark = sentCalls.length;
      await page.goto(t.host.url + '/' + route);
      await reached(page, route);
      await neutral(page, name + ', ' + section + ', the address changed in the open page', section, id, sentCalls.slice(mark), secret);
    };
    await start();
    for (const section of Object.keys(casey)) await both('a reference that does not exist', section, { claims: 'cl-zz9', pas: 'pa-zz9', appeals: 'ap-zz9' }[section]);
    await revoke();
    await refresh();
    for (const section of Object.keys(casey)) await both('a record of another adult who gave no access', section, casey[section], stage.casey);
    await start();
    await tabOf('claims');
    await t.idle();
    await $('[data-claim-id=cl-s1]').click();
    await ready(page);
    if (!await $('[data-claim=cl-s1]').count()) say('another adult’s claim does not open');
    await $('.back').click();
    await ready(page);
    await revoke();
    await refresh();
    await quiet();
    const mark = sentCalls.length;
    await page.goBack().catch(() => {});
    await reached(page, '#/claims/cl-s1');
    await neutral(page, 'access ended, then Back to the claim', 'claims', 'cl-s1', sentCalls.slice(mark), stage.casey);
    await page.goForward().catch(() => {});
    await reached(page, '#/claims');
    if (stage.casey.test((await look()).all)) say('access ended, then Back and Forward: “' + (await look()).all.match(stage.casey)[0] + '” is on the page');
    await page.goBack().catch(() => {});
    await reached(page, '#/claims/cl-s1');
    await neutral(page, 'access ended, then Back, Forward and Back again', 'claims', 'cl-s1', sentCalls.slice(mark), stage.casey);
    await page.reload();
    await ready(page);
    await neutral(page, 'access ended, then a reload of the claim’s address', 'claims', 'cl-s1', sentCalls.slice(mark), stage.casey);
    await grant('act');
    await refresh();
    if ((await where(page)).record !== 'cl-s1') say('access given again, then a Refresh on the claim’s address: the claim does not open');
    await start();
    await tabOf('claims');
    await t.idle();
    await $('[data-claim-id=cl-s1]').click();
    await ready(page);
    await revoke();
    await refresh();
    const open = await where(page);
    if (open.hash !== '#/claims' || open.page !== 'list') say('access ended on the claim’s own page: the page shows ' + JSON.stringify([open.hash, open.section, open.page]));
    await page.reload();
    await ready(page);
    if (stage.casey.test((await look()).all)) say('access ended on the claim’s own page, then a reload: “' + (await look()).all.match(stage.casey)[0] + '” is on the page');
    await start();
    for (const [name, route] of [['an address that names no page', '#/nowhere'], ['a reference that is not one', '#/claims/%3Cimg%20src%3Dx%20onerror%3Dwindow.injected%3D1%3E']]) {
      const before = await where(page);
      await page.goto(t.host.url + '/' + route);
      await reached(page, before.hash);
      const s = await where(page), injected = await page.evaluate(() => !!window.injected || !!document.querySelector('img'));
      if (s.hash !== before.hash || s.section !== before.section || injected) say(name + ': the page shows ' + JSON.stringify([s.hash, s.section, s.page, injected]) + ' instead of staying on ' + before.hash);
      const q = await visitIn(page.context(), route);
      const d = await where(q), bad = await q.evaluate(() => !!window.injected || !!document.querySelector('img'));
      await q.close();
      if (d.hash !== '#/home' || d.section !== 'home' || bad) say(name + ', a direct visit: the page shows ' + JSON.stringify([d.hash, d.section, d.page, bad]));
    }
    return problems;
  };

  const cleanLoad = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const context = await page.context().browser().newContext({ viewport: page.viewportSize(), timezoneId: 'Asia/Tokyo', locale: 'en-US' });
    const seen = { failed: [], bad: [], console: [], errors: [] };
    const watch = p => {
      p.setDefaultTimeout(15000);
      p.on('requestfailed', r => seen.failed.push(r.method() + ' ' + new URL(r.url()).pathname + ' ' + (r.failure()?.errorText || '')));
      p.on('response', r => { if (r.status() >= 400) seen.bad.push(r.status() + ' ' + new URL(r.url()).pathname); });
      p.on('console', m => { if (m.type() === 'error') seen.console.push(m.text().slice(0, 140)); });
      p.on('pageerror', e => seen.errors.push(String(e.message).slice(0, 140)));
      return p;
    };
    let icon = null;
    try {
      const p = watch(await context.newPage());
      await p.goto(t.host.accessUrl);
      await p.locator('[data-home]').waitFor().catch(() => say('Home did not open'));
      await ready(p);
      for (const section of SECTIONS) {
        if (MENU.includes(section)) { await p.locator('nav [data-section=menu]').click(); await ready(p); await p.locator('[data-goto=' + section + ']').click(); }
        else await p.locator('nav [data-section=' + section + ']').click();
        await ready(p);
      }
      for (const [list, kind, id] of [['claims', 'claim', 'cl-o1'], ['pas', 'pa', 'pa-o1'], ['appeals', 'appeal', stage.appeal['pa-o2']]]) {
        await p.locator('nav [data-section=menu]').click(); await ready(p); await p.locator('[data-menu] [data-goto=' + list + ']').click();
        await ready(p);
        await p.locator('[data-' + kind + '-id="' + id + '"]').click();
        await ready(p);
      }
      await p.reload();
      await ready(p);
      if ((await where(p)).hash.startsWith('#/')) {
        for (const move of ['goBack', 'goBack', 'goForward', 'goForward']) { await p[move](); await ready(p); }
        const q = watch(await context.newPage());
        await q.goto(t.host.url + '/#/claims/cl-o1');
        await ready(q);
        await q.close();
      } else say('the pages have no addresses of their own, so Back, Forward and a direct visit were not tried');
      icon = await p.evaluate(async () => {
        const links = [...document.querySelectorAll('link[rel~=icon]')];
        if (links.length !== 1) return { count: links.length };
        const href = links[0].href, r = await fetch(href), text = await r.text(), img = new Image();
        img.src = href;
        let drawn = false;
        try { await img.decode(); drawn = img.naturalWidth > 0; } catch (e) { drawn = false; }
        return { count: 1, origin: new URL(href).origin === location.origin, status: r.status, type: r.headers.get('content-type'), drawn, text };
      });
    } finally { await context.close(); }
    if (!icon || icon.count !== 1) say('the page has ' + (icon ? icon.count : 'no') + ' icon links, not exactly one');
    else {
      if (!icon.origin || icon.status !== 200 || !/^image\//.test(icon.type || '')) say('the icon is ' + JSON.stringify({ origin: icon.origin, status: icon.status, type: icon.type }));
      if (!icon.drawn) say('the icon does not draw as an image on the page');
      if (/<text|<image|<script|href=|url\(|united|uhc|optum/i.test(icon.text)) say('the icon has text, a picture, a script, a link or a brand: ' + icon.text.slice(0, 120));
    }
    if (seen.failed.length) say('failed requests: ' + JSON.stringify(seen.failed.slice(0, 5)));
    if (seen.bad.length) say('error responses: ' + JSON.stringify(seen.bad.slice(0, 5)));
    if (seen.console.length) say('console errors: ' + JSON.stringify(seen.console.slice(0, 5)));
    if (seen.errors.length) say('script errors: ' + JSON.stringify(seen.errors.slice(0, 5)));
    return problems;
  };

  const accessLink = async () => {
    const problems = [], say = text => problems.push(text);
    const SESSION = 'Open the access link printed by the Host, because this page has no valid session.';
    const token = new URL(t.host.accessUrl).hash.replace(/^#access=/, '');
    const own = async url => {
      const context = await page.context().browser().newContext({ viewport: page.viewportSize(), timezoneId: 'Asia/Tokyo', locale: 'en-US' }), p = await context.newPage();
      p.setDefaultTimeout(15000);
      await p.goto(url);
      return { context, p };
    };
    const traces = p => p.evaluate(tok => (document.documentElement.outerHTML + document.title + JSON.stringify([{ ...sessionStorage }, { ...localStorage }, history.state]) + location.href).includes(tok), token);
    const refreshIn = async p => { await p.getByRole('button', { name: 'Refresh', exact: true }).click(); await ready(p); };
    await start();
    {
      const { context, p } = await own(t.host.accessUrl);
      try {
        await p.locator('[data-home]').waitFor().catch(() => {});
        await ready(p);
        await p.locator('nav [data-section=menu]').click();
        await p.locator('[data-goto=household]').click();
        await ready(p);
        await p.locator('[data-form=give] [data-field=member_id]').selectOption('m-3');
        await p.locator('[data-form=give] [data-field=grantee]').selectOption(CASEY);
        await p.locator('[data-action=preview][data-key=give]').click();
        await p.locator('[data-flow=give] [data-token]').waitFor();
        await ready(p);
        const approval = () => p.locator('[data-flow=give] [data-approval]').innerText().then(x => x.trim()).catch(() => '');
        const before = await approval();
        if (!before.endsWith('press Refresh, then Confirm.')) say('the Give access preview says “' + before + '”, so the session check below proves nothing');
        const saved = await context.cookies();
        await context.clearCookies();
        await refreshIn(p);
        if (!(await p.evaluate(() => document.body.innerText)).includes(SESSION)) say('the session ended: the page does not say “' + SESSION + '”, so the check below proves nothing');
        await context.addCookies(saved);
        await refreshIn(p);
        const after = await p.evaluate(() => ({ text: document.body.innerText, unloaded: !!document.querySelector('[data-not-loaded]'), status: document.getElementById('status').textContent }));
        if (after.text.includes(SESSION) || /no valid session|access link/i.test(after.text)) say('the session came back and Refresh succeeded, but the page still says that it has no valid session');
        if (after.unloaded) say('the session came back and Refresh succeeded, but the page still says that it could not load');
        if (await approval() !== before) say('the session came back: the approval line says “' + await approval() + '”, not “' + before + '”');
        if (after.status !== 'Up to date') say('the session came back: the status says “' + after.status + '”');
      } finally { await context.close(); }
    }
    {
      const { context, p } = await own(t.host.url);
      try {
        await p.locator('#status[data-error=true]').waitFor().catch(() => {});
        let loads = 0;
        p.on('load', () => loads++);
        const reloaded = async () => { for (let i = 0; i < 150; i++) { if (loads > 0 && await p.evaluate(() => { const s = document.getElementById('status'); return location.hash.startsWith('#/') && !!document.body.dataset.section && document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && (s?.textContent === 'All changes saved' || s?.dataset.error === 'true' || s?.dataset.settled === 'true'); }).catch(() => false)) return; await p.waitForTimeout(200); } };
        for (const [name, go, want, busy] of [['an access link opened in the same tab of a page without a session', null, '#/home'], ['an access link opened in the same tab of a page open on Claims', 'claims', '#/claims'], ['an access link opened in the same tab during a Refresh on Claims', 'claims', '#/claims', true]]) {
          if (go) { await reach(p, go).catch(() => say(name + ': Claims cannot be reached from Home or Menu')); await ready(p); }
          loads = 0;
          const loaded = p.waitForEvent('load', { timeout: 15000 }).catch(() => null);
          const slow = slowCalls();
          if (busy) { await p.route('**/api/call', slow.handler); await p.getByRole('button', { name: 'Refresh', exact: true }).click(); await p.waitForTimeout(100); }
          await p.goto(t.host.accessUrl);
          await loaded;
          slow.stop();
          await reloaded();
          await ready(p);
          if (busy) await p.unroute('**/api/call', slow.handler);
          await p.waitForTimeout(600);
          const s = await where(p);
          if (loads !== 1) say(name + ': the page loaded ' + loads + ' times, not once');
          if (s.hash !== want || s.section !== want.slice(2) || s.page !== 'list') say(name + ': the page shows ' + JSON.stringify([s.hash, s.section, s.page]).split(token).join('<token>') + ', not ' + want);
          if (await traces(p)) say(name + ': the token is still in the page, its storage, its history entry or its address');
          if ((await p.evaluate(() => document.body.innerText)).includes(SESSION)) say(name + ': the page still says that it has no valid session');
        }
      } finally { await context.close(); }
    }
    {
      const { context, p } = await own(t.host.accessUrl);
      try {
        await p.locator('[data-home]').waitFor().catch(() => {});
        await ready(p);
        const first = await where(p);
        if (first.hash !== '#/home') say('a fresh start from the access link: the address ends in “' + first.hash.split(token).join('<token>') + '”');
        const route = '#/claims/cl-o1';
        await p.goto(t.host.url + '/' + route);
        await reached(p, route);
        const s = await where(p);
        if (s.record !== 'cl-o1' || s.hash !== route) say('a fresh start from the access link, then the address of a claim: the page shows ' + JSON.stringify([s.hash, s.section, s.page, s.record]));
        await p.reload();
        await ready(p);
        for (const d of differ(s, await where(p))) say('a fresh start from the access link, then the address of a claim and a reload: ' + d);
        await p.goBack().catch(() => {});
        await reached(p, '#/home');
        const home = await where(p);
        if (home.section !== 'home' || home.hash !== '#/home') say('a fresh start from the access link, then a claim, then Back: the page shows ' + JSON.stringify([home.hash, home.section]));
        if (await traces(p)) say('a fresh start from the access link: the token is still in the page, its storage, its history entry or its address');
      } finally { await context.close(); }
    }
    {
      const mixed = t.host.url + '/#/claims/cl-o1&access=' + token;
      const { context, p } = await own(mixed);
      try {
        let loads = 0;
        p.on('load', () => loads++);
        const settledPage = async () => { for (let i = 0; i < 150; i++) { if (await p.evaluate(() => { const s = document.getElementById('status'); return location.hash.startsWith('#/') && !!document.body.dataset.section && document.querySelector('#app')?.getAttribute('aria-busy') === 'false' && (s?.textContent === 'All changes saved' || s?.dataset.error === 'true' || s?.dataset.settled === 'true'); }).catch(() => false)) return; await p.waitForTimeout(200); } };
        const seen = async (name, want) => {
          await settledPage();
          await ready(p);
          const s = await where(p);
          if (s.record || (want && (s.hash !== want || s.section !== want.slice(2)))) say(name + ': the page shows ' + JSON.stringify([s.hash, s.section, s.page, s.record]).split(token).join('<token>') + (want ? ', not ' + want : ''));
          if (await traces(p)) say(name + ': the token is in the page, its storage, its history entry or its address');
        };
        await seen('a fresh start from a link with a route and the token', '#/home');
        await p.reload();
        await seen('a fresh start from a link with a route and the token, then a reload', '#/home');
        await reach(p, 'appeals');
        await seen('Appeals from Home after it', '#/appeals');
        loads = 0;
        const loaded = p.waitForEvent('load', { timeout: 15000 }).catch(() => null);
        await p.goto(mixed);
        await loaded;
        await seen('a link with a route and the token opened in the same tab', '#/appeals');
        if (loads !== 1) say('a link with a route and the token opened in the same tab: the page loaded ' + loads + ' times, not once');
        for (const move of ['goBack', 'goBack', 'goForward', 'goForward']) { await p[move]().catch(() => {}); await p.waitForTimeout(300); await seen('a link with a route and the token, then ' + move, null); }
        loads = 0;
        await p.goto(t.host.url + '/#/claims?access=' + token);
        await p.waitForTimeout(300);
        await seen('a route with the token in its query', '#/claims');
        if (loads !== 0) say('a route with the token in its query: the page loaded ' + loads + ' times');
        await p.goBack().catch(() => {});
        await p.waitForTimeout(300);
        await seen('a route with the token in its query, then Back', null);
        await p.reload();
        await seen('a route with the token in its query, then Back and a reload', null);
      } finally { await context.close(); }
    }
    return problems;
  };

  const planYear = async () => {
    const problems = [], say = text => problems.push(text);
    const { asOf } = require(path.resolve(__dirname, '../../dataset/as-of.cjs'));
    const shownYears = async () => {
      await tabOf('home');
      await ready(page);
      const home = Number((await $('[data-home] .amounts small').first().innerText().catch(() => '')).match(/Plan year (\d{4})/)?.[1]) || null;
      await tabOf('plan');
      await ready(page);
      const s = await where(page);
      return { home, plan: s.year ? Number(s.year) : null, hash: s.hash };
    };
    const loadAt = async (name, data, now) => {
      await release();
      hidden = [];
      failing = 0;
      await t.loadSeed({ data: { ...data, approvals: [] }, policies: policies(), virtual_now: now, request_id: 'pages-year-' + (++seeds) });
      await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); });
      await page.reload();
      await t.idle();
      await t.settled();
    };
    const today = async () => (await t.agent('plan.get', {})).plan.plan_year;
    const expect = async (name, seen, home, plan) => {
      if (seen.home !== home) say(name + ': Home shows plan year ' + seen.home + ', but plan.get without a year gives ' + home);
      if (seen.plan !== plan) say(name + ': Plan & costs opens on ' + seen.plan + ', not ' + plan);
      if (seen.hash !== '#/plan') say(name + ': the address of the plan year of Larkfield’s clock is “' + seen.hash + '”, not “#/plan”, so a reload would keep that year after the clock moves on');
    };
    const base = read('dataset/base.json'), full = read('dataset/full.json'), fixture = read('fixtures/minimal.json');
    const cases = [
      ['the delivery dataset’s empty base seed at its clock, January 1, 2025', base, '2025-01-01T00:00:00-05:00'],
      ['the delivery dataset as of January 1, 2026', ...(s => [s.data, s.virtual_now])(asOf('2026-01-01'))],
      ['the whole delivery dataset at its clock, January 1, 2027', full, '2027-01-01T00:00:00-05:00'],
      ['the delivery dataset as of its documented instant, November 18, 2026 at noon', ...(s => [s.data, s.virtual_now])(asOf('2026-11-18T12:00:00-05:00'))],
      ['the fixture at its clock', fixture, read('fixtures/clock.json').initial_time]
    ];
    for (const [name, data, now] of cases) {
      await loadAt(name, data, now);
      const y = await today();
      await expect(name, await shownYears(), y, y);
    }
    await loadAt('the fixture late on December 31, 2026', fixture, '2026-12-31T22:00:00-05:00');
    await expect('the fixture late on December 31, 2026', await shownYears(), 2026, 2026);
    const entry = await page.evaluate(() => navigation.currentEntry.key);
    await t.advance('2027-01-01T00:30:00-05:00');
    await refresh();
    const after = await where(page);
    if (after.year !== '2027' || after.hash !== '#/plan') say('the clock passed midnight into 2027 while Plan & costs stayed open on the default year; after a Refresh it shows ' + after.year + ' at “' + after.hash + '”, not 2027 at “#/plan”');
    if (await page.evaluate(() => navigation.currentEntry.key) !== entry) say('the new default year added a history entry');
    await expect('the clock passed into 2027', await shownYears(), 2027, 2027);
    for (const name of ['a reload', 'a direct visit of its address']) {
      await loadAt('the fixture late on December 31, 2026, then ' + name, fixture, '2026-12-31T22:00:00-05:00');
      await tabOf('plan');
      await ready(page);
      let p = page;
      if (name === 'a reload') { await page.reload(); await ready(page); } else p = await visitIn(page.context(), '#/plan');
      try {
        const kept = await where(p);
        if (kept.year !== '2026' || kept.hash !== '#/plan') say('Plan & costs on the default year, then ' + name + ' before midnight: the page shows ' + kept.year + ' at “' + kept.hash + '”, not 2026 at “#/plan”');
        await t.advance('2027-01-01T00:30:00-05:00');
        await p.getByRole('button', { name: 'Refresh', exact: true }).click();
        await ready(p);
        const next = await where(p);
        if (next.year !== '2027' || next.hash !== '#/plan') say('Plan & costs on the default year, ' + name + ' before midnight, then a Refresh after midnight: the page shows ' + next.year + ' at “' + next.hash + '”, not 2027 at “#/plan”');
        await p.locator('nav [data-section=home]').click();
        await ready(p);
        const home = Number((await p.locator('[data-home] .amounts small').first().innerText().catch(() => '')).match(/Plan year (\d{4})/)?.[1]) || null;
        if (home !== 2027) say('Plan & costs on the default year, ' + name + ' before midnight, a Refresh after midnight, then Home: Home shows plan year ' + home + ', not 2027');
      } finally { if (p !== page) await p.close(); }
    }
    await loadAt('the fixture late on December 31, 2026, with 2025 chosen', fixture, '2026-12-31T22:00:00-05:00');
    await tabOf('plan');
    await ready(page);
    await $('[data-plan-year="2025"]').click();
    await ready(page);
    await t.advance('2027-01-01T00:30:00-05:00');
    await refresh();
    const chosen = await where(page);
    if (chosen.year !== '2025' || chosen.hash !== '#/plan?year=2025') say('2025 chosen on Plan & costs, then the clock passed into 2027 and a Refresh: the page shows ' + chosen.year + ' at “' + chosen.hash + '”');
    await tabOf('home');
    await ready(page);
    const home = Number((await $('[data-home] .amounts small').first().innerText().catch(() => '')).match(/Plan year (\d{4})/)?.[1]) || null;
    if (home !== 2027) say('2025 chosen on Plan & costs, then the clock passed into 2027: Home shows plan year ' + home + ', not 2027');
    await tabOf('plan');
    await ready(page);
    if ((await where(page)).year !== '2025') say('2025 chosen, Home, then the Plan tab: the page no longer shows 2025');
    await page.reload();
    await ready(page);
    if ((await where(page)).year !== '2025') say('2025 chosen, then a reload: the page no longer shows 2025');
    const q = await visitIn(page.context(), '#/plan?year=2026');
    const direct = await where(q);
    await q.close();
    if (direct.year !== '2026') say('a direct visit of #/plan?year=2026 in 2027 shows ' + direct.year);
    await loadAt('the fixture late on December 31, 2026, with 2026 chosen, then Back and Forward', fixture, '2026-12-31T22:00:00-05:00');
    await tabOf('plan');
    await ready(page);
    await $('[data-plan-year="2026"]').click();
    await ready(page);
    const picked = await where(page);
    if (picked.year !== '2026' || picked.hash !== '#/plan?year=2026') say('2026, the plan year of Larkfield’s clock, chosen with the switch: the page shows ' + picked.year + ' at “' + picked.hash + '”, not 2026 at “#/plan?year=2026”');
    await page.goBack();
    await reached(page, '#/plan');
    const backed = await where(page);
    if (backed.year !== '2026' || backed.hash !== '#/plan') say('2026 chosen, then Back: the page shows ' + backed.year + ' at “' + backed.hash + '”, not the default 2026 at “#/plan”');
    await page.goForward();
    await reached(page, '#/plan?year=2026');
    const forward = await where(page);
    if (forward.year !== '2026' || forward.hash !== '#/plan?year=2026') say('2026 chosen, Back, then Forward: the page shows ' + forward.year + ' at “' + forward.hash + '”, not 2026 at “#/plan?year=2026”');
    await t.advance('2027-01-01T00:30:00-05:00');
    await refresh();
    const kept = await where(page);
    if (kept.year !== '2026' || kept.hash !== '#/plan?year=2026') say('2026 chosen, Back and Forward before midnight, then a Refresh after midnight: the page shows ' + kept.year + ' at “' + kept.hash + '”, not the chosen 2026 at “#/plan?year=2026”');
    await page.reload();
    await ready(page);
    const reloaded = await where(page);
    if (reloaded.year !== '2026' || reloaded.hash !== '#/plan?year=2026') say('2026 chosen, Back and Forward, a Refresh after midnight, then a reload: the page shows ' + reloaded.year + ' at “' + reloaded.hash + '”, not 2026 at “#/plan?year=2026”');
    return problems;
  };

  const memberRoute = async () => {
    const problems = [], say = text => problems.push(text);
    const state = p => p.evaluate(() => {
      const q = s => document.querySelector(s), flat = n => n ? n.innerText.replace(/\s+/g, ' ').trim() : '';
      return {
        hash: location.hash, member: q('[data-field=member-filter]')?.value ?? null,
        strip: flat(q('[data-list] .strip p')), counts: [...document.querySelectorAll('[data-home] [data-count]')].map(n => n.dataset.count + '=' + n.textContent).join(' '),
        rows: [...document.querySelectorAll('[data-claim-id],[data-pa-id],[data-appeal-id],[data-home] [data-accumulator],[data-home] [data-family]')].map(n => n.dataset.claimId || n.dataset.paId || n.dataset.appealId || n.dataset.accumulator || 'family').join(' ')
      };
    });
    const pick = async member => { await $('[data-field=member-filter]').selectOption(member); await ready(page); };
    const same3 = async (name, want) => {
      const before = problems.length, s = await state(page);
      for (const d of differ(want, s)) say(name + ': ' + d);
      await page.reload();
      await ready(page);
      for (const d of differ(want, await state(page))) say(name + ', after a reload: ' + d);
      const q = await visitIn(page.context(), want.hash);
      const direct = await state(q);
      await q.close();
      for (const d of differ(want, direct)) say(name + ', by a direct visit: ' + d);
      return problems.length === before;
    };
    await start();
    const { claims, pas, appeals } = await agentNow();
    const lists = [['home', '#/home', null], ['claims', '#/claims', claims], ['pas', '#/prior-authorizations', pas], ['appeals', '#/appeals', appeals]];
    for (const [section, route, list] of lists) {
      if (section === 'pas') await nav2('pas'); else await tabOf(section);
      await ready(page);
      const entry = await page.evaluate(() => navigation.currentEntry.key);
      await pick('m-1');
      const s = await state(page);
      if (s.hash !== route + '?member=m-1') say(section + ' filtered to Jordan: the address is “' + s.hash + '”, not “' + route + '?member=m-1”');
      if (await page.evaluate(() => navigation.currentEntry.key) !== entry) say(section + ': the member filter added a history entry instead of replacing the address');
      if (list && s.rows.split(' ').filter(Boolean).some(id => list.find(x => (x.claim_id || x.pa_id || x.appeal_id) === id)?.member_id !== 'm-1')) say(section + ' filtered to Jordan shows another member’s record');
      await same3(section + ' filtered to Jordan', s);
      await pick('');
      if ((await state(page)).hash !== route) say(section + ': All members again, but the address is “' + (await state(page)).hash + '”');
    }
    await tabOf('claims');
    await ready(page);
    await $('[data-tab=processed]').click();
    await ready(page);
    await pick(CASEY);
    const both = await state(page);
    if (both.hash !== '#/claims?show=processed&member=' + CASEY) say('Processed claims filtered to Casey: the address is “' + both.hash + '”');
    await same3('Processed claims filtered to Casey', both);
    await $('[data-tab=all]').click();
    await ready(page);
    const listed = await state(page);
    const first = listed.rows.split(' ').filter(Boolean)[0];
    await $('[data-claim-id="' + first + '"]').click();
    await ready(page);
    const opened = await state(page);
    if (opened.hash !== '#/claims/' + first) say('a claim opened from the filtered list: the address is “' + opened.hash + '”');
    await page.goBack();
    await reached(page, listed.hash);
    for (const d of differ(listed, await state(page))) say('Back to the filtered claims: ' + d);
    await page.goForward();
    await reached(page, '#/claims/' + first);
    if ((await state(page)).hash !== '#/claims/' + first) say('Forward to the claim: the address is “' + (await state(page)).hash + '”');
    await page.goBack();
    await reached(page, listed.hash);
    for (const d of differ(listed, await state(page))) say('Back to the filtered claims again: ' + d);
    await page.goForward();
    await reached(page, '#/claims/' + first);
    await revoke();
    await refresh();
    await page.goBack();
    await ready(page);
    const ended = await state(page);
    if (ended.hash !== '#/claims' || ended.member !== '') say('Back to claims filtered to Casey after her access ended: the address is “' + ended.hash + '” and the filter “' + ended.member + '”, not all members at “#/claims”');
    if (stage.casey.test((await look()).all)) say('Back to claims filtered to Casey after her access ended: “' + (await look()).all.match(stage.casey)[0] + '” is on the page');
    await page.goForward();
    await ready(page);
    await page.goBack();
    await ready(page);
    if ((await state(page)).member !== '') say('Forward, then Back again after Casey’s access ended: the filter is “' + (await state(page)).member + '”');
    for (const [name, route] of [['Casey after her access ended', '#/claims?member=' + CASEY], ['an unknown member', '#/claims?member=m-zz9'], ['a malformed member', '#/claims?member=%3Cb%3E'], ['an unknown member on Home', '#/home?member=m-zz9'], ['Casey on Appeals', '#/appeals?show=open&member=' + CASEY]]) {
      const q = await visitIn(page.context(), route);
      const s = await state(q), all = (await q.evaluate(() => document.documentElement.outerHTML + document.title + JSON.stringify({ ...sessionStorage }) + JSON.stringify(history.state))) + await q.locator('body').ariaSnapshot();
      await q.close();
      const want = route.split('?')[0] + (route.includes('show=open') ? '?show=open' : '');
      if (s.hash !== want || s.member !== '') say('a direct visit naming ' + name + ': the address is “' + s.hash + '” and the filter “' + s.member + '”, not all members at “' + want + '”');
      if (stage.casey.test(all) || /m-zz9|%3Cb%3E/.test(all)) say('a direct visit naming ' + name + ': the page or its history keeps the member it named');
    }
    await start();
    await tabOf('claims');
    await ready(page);
    await pick(CASEY);
    await revoke();
    await refresh();
    const now = await state(page);
    if (now.hash !== '#/claims' || now.member !== '') say('claims filtered to Casey, her access ended and a Refresh: the address is “' + now.hash + '” and the filter “' + now.member + '”');
    return problems;
  };

  const searchRoute = async () => {
    const problems = [], say = text => problems.push(text);
    const state = p => p.evaluate(() => ({
      hash: location.hash, box: document.querySelector('.toolbar input[type=search]')?.value ?? null, section: document.body.dataset.section || null, page: document.body.dataset.page || null,
      tab: document.querySelector('[data-list] [data-tab][aria-pressed=true]')?.dataset.tab || null, member: document.querySelector('[data-field=member-filter]')?.value ?? null,
      rows: [...document.querySelectorAll('#records [data-claim-id], #records [data-pa-id], #records [data-appeal-id], #records [data-result]')].map(n => n.dataset.claimId || n.dataset.paId || n.dataset.appealId || n.dataset.record).join(' ')
    }));
    const entry = () => page.evaluate(() => navigation.currentEntry.key);
    const typed = async text => { await search(text); await ready(page); await page.waitForFunction(() => { const v = document.querySelector('.toolbar input[type=search]').value.trim(); return v ? new URLSearchParams(location.hash.split('?')[1] || '').get('q') === v : !/[?&]q=/.test(location.hash); }, null, { timeout: 5000 }).catch(() => {}); };
    const again = async (name, want) => {
      await page.reload();
      await ready(page);
      for (const d of differ(want, await state(page))) say(name + ', after a reload: ' + d);
      const q = await visitIn(page.context(), want.hash);
      const direct = await state(q);
      await q.close();
      for (const d of differ(want, direct)) say(name + ', by a direct visit: ' + d);
    };
    await start();
    const { claims } = await agentNow(), provider = (await t.agent('claims.get', { claim_id: 'cl-o1' })).claim.provider.name, term = provider.split(' ')[0];
    const matching = claims.filter(c => c.provider.name.toLowerCase().includes(term.toLowerCase()));
    if (!matching.length || matching.length === claims.length) say('the search “' + term + '” matches ' + matching.length + ' of ' + claims.length + ' claims, so this proves too little');
    await tabOf('home');
    await ready(page);
    await tabOf('claims');
    await ready(page);
    const before = await entry(), all = await state(page);
    await typed(term);
    const found = await state(page);
    if (found.hash !== '#/claims?q=' + encodeURIComponent(term)) say('Claims searched for “' + term + '”: the address is “' + found.hash + '”, not “#/claims?q=' + encodeURIComponent(term) + '”');
    if (await entry() !== before) say('Claims searched for “' + term + '”: the search added a history entry instead of replacing the address');
    if (!found.rows || found.rows === all.rows) say('Claims searched for “' + term + '”: the list shows “' + found.rows.slice(0, 80) + '”, the same as without the search');
    await again('Claims searched for “' + term + '”', found);
    await $('[data-tab=processed]').click();
    await reached(page, '#/claims?show=processed&q=' + encodeURIComponent(term));
    const tabbed = await state(page);
    if (tabbed.hash !== '#/claims?show=processed&q=' + encodeURIComponent(term)) say('the Processed tab with the search: the address is “' + tabbed.hash + '”');
    const pushed = await entry();
    if (pushed === before) say('the Processed tab after the search: the tab did not add a history entry');
    await $('[data-field=member-filter]').selectOption('m-1');
    await reached(page, '#/claims?show=processed&member=m-1&q=' + encodeURIComponent(term));
    const filtered = await state(page);
    if (filtered.hash !== '#/claims?show=processed&member=m-1&q=' + encodeURIComponent(term)) say('the Processed tab with the search and Jordan in the member menu: the address is “' + filtered.hash + '”');
    if (await entry() !== pushed) say('the member menu after the search and a tab: it added a history entry instead of replacing the address');
    await again('the Processed tab, the search and Jordan', filtered);
    await page.goBack();
    await reached(page, found.hash);
    for (const d of differ(found, await state(page))) say('Back from the Processed tab to the search on all claims: ' + d);
    await page.goForward();
    await reached(page, filtered.hash);
    for (const d of differ(filtered, await state(page))) say('Forward to the Processed tab with the search and Jordan: ' + d);
    const first = filtered.rows.split(' ').filter(Boolean)[0];
    if (first) {
      await $('[data-claim-id="' + first + '"]').click();
      await ready(page);
      const opened = await state(page);
      if (opened.hash !== '#/claims/' + first) say('a claim opened from the searched list: the address is “' + opened.hash + '”');
      await page.goBack();
      await reached(page, filtered.hash);
      for (const d of differ(filtered, await state(page))) say('Back from the claim to the searched list: ' + d);
      await $('[data-claim-id="' + first + '"]').click();
      await ready(page);
      await back();
      for (const d of differ(filtered, await state(page))) say('the page’s own Back from the claim to the searched list: ' + d);
      await $('[data-claim-id="' + first + '"]').click();
      await ready(page);
      await page.reload();
      await ready(page);
      if ((await state(page)).hash !== '#/claims/' + first) say('a claim reloaded: the address is “' + (await state(page)).hash + '”');
      await back();
      for (const d of differ(filtered, await state(page))) say('the page’s own Back from the claim, after the claim was reloaded, to the searched list: ' + d);
    } else say('the Processed tab with the search and Jordan shows no claim, so opening one was not tried');
    for (let i = 0; i < (first ? 5 : 1); i++) { await page.goBack(); await ready(page); }
    await reached(page, found.hash);
    for (const d of differ(found, await state(page))) say('Back to the first search on all claims, the entry that the search replaced: ' + d);
    await page.goBack();
    await reached(page, '#/home');
    const home = await state(page);
    if (home.box !== '' || home.rows) say('Back to Home before the search: the search box says “' + home.box + '” and the page shows ' + JSON.stringify(home.rows.slice(0, 80)));
    await tabOf('home');
    await ready(page);
    await typed(term);
    const results = await state(page);
    if (results.hash !== '#/home?q=' + encodeURIComponent(term) || !results.rows) say('Home searched for “' + term + '”: the address is “' + results.hash + '” and the results ' + JSON.stringify(results.rows.slice(0, 80)));
    await again('Home searched for “' + term + '”', results);
    await typed('');
    const cleared = await state(page);
    if (cleared.hash !== '#/home' || cleared.rows) say('Home with the search cleared: the address is “' + cleared.hash + '” and the results ' + JSON.stringify(cleared.rows.slice(0, 80)));
    for (const [name, route] of [['a search of 300 characters', '#/claims?q=' + 'a'.repeat(300)], ['a search with markup', '#/claims?q=' + encodeURIComponent('<img src=x onerror=window.injected=1>')]]) {
      const q = await visitIn(page.context(), route);
      const s = await state(q), bad = await q.evaluate(() => !!window.injected || !!document.querySelector('#records img'));
      await q.close();
      if (bad || s.section !== 'claims') say(name + ', a direct visit: the page shows ' + JSON.stringify([s.hash.slice(0, 60), s.section, bad]));
    }
    return problems;
  };

  const ID_SEEN = /(?<![A-Za-z0-9_-])(?:(?:m|cl|pa|ap|gr|ir|eob|ln|pv|cf|n)-[a-z]{0,3}\d[a-z0-9]*|svc-[a-z][a-z0-9-]*|plan-[a-z]+)(?![A-Za-z0-9_])/gi;
  const shownText = async (p = page) => {
    const { text, codes, refs } = await p.evaluate(() => {
      const parts = [document.title, document.body.innerText];
      for (const n of document.querySelectorAll('option')) parts.push(n.textContent);
      for (const n of document.querySelectorAll('[aria-label],[title],[placeholder],[alt],[aria-description]')) for (const a of ['aria-label', 'title', 'placeholder', 'alt', 'aria-description']) if (n.getAttribute(a)) parts.push(n.getAttribute(a));
      const codes = [...document.querySelectorAll('[data-token]')].map(n => ({ token: n.dataset.token, shown: n.textContent, line: (n.closest('p')?.innerText || '').replace(/\s+/g, ' ').trim() }));
      const refs = [...document.querySelectorAll('[data-sharing-reference]')].map(n => ({ id: n.dataset.sharingReference, shown: n.textContent, line: (n.closest('p')?.innerText || '').replace(/\s+/g, ' ').trim(), own: !!n.closest('[data-view=household] [data-sharing]'), child: !!n.closest('[data-view=household] [data-sharing-children]') }));
      return { text: parts.join('\n'), codes, refs };
    });
    return { text: text + '\n' + await p.locator('body').ariaSnapshot(), codes, refs };
  };
  const noIds = async () => {
    const problems = [], say = text => problems.push(text);
    let codesSeen = 0;
    const scan = async name => {
      const { text, codes, refs } = await shownText();
      let rest = text;
      const roster = refs.length ? (await t.agent('members.list')).members : [], self = roster.find(m => m.powers.includes('self'))?.member_id, kid = id => roster.find(m => m.member_id === id && m.is_minor && m.powers.includes('guardian'));
      for (const r of refs) {
        const line = r.own ? 'Sharing reference ' + r.id : r.child && kid(r.id) ? kid(r.id).name + '’s sharing reference ' + r.id : null;
        if (!line || (r.own && r.id !== self) || r.shown !== r.id || r.line !== line) say(name + ': a sharing reference is shown as “' + r.line.slice(0, 120) + '”, not as the account holder’s own on its line, or as a child’s to their guardian on its line, on Family access');
        if (line) rest = rest.split(line).join(line.slice(0, -r.id.length));
      }
      for (const c of codes) {
        if (!/^tok-/.test(c.token || '') || c.shown !== c.token || c.line !== 'Approval code ' + c.token) say(name + ': an approval code is shown as “' + c.line.slice(0, 120) + '”, not as “Approval code” and the code itself');
        rest = rest.split('Approval code ' + c.token).join('Approval code');
      }
      codesSeen += codes.length;
      const loose = rest.match(/tok-[A-Za-z0-9:._-]+/g);
      if (loose) say(name + ': an approval code appears outside its “Approval code” line: ' + [...new Set(loose)].slice(0, 3).join(', '));
      const found = rest.match(ID_SEEN);
      if (found) say(name + ': ' + [...new Set(found)].slice(0, 6).join(', '));
      const words = rest.match(/\bREADME\b|\bGUI\b|local preview/gi);
      if (words) say(name + ': the page names “' + [...new Set(words)].join('”, “') + '”');
    };
    await start();
    for (const section of SECTIONS) { await nav(section); await t.settled(); await scan(section); }
    const { claims, pas, appeals } = await agentNow();
    for (const [kind, list, key] of [['claim', claims, 'claim_id'], ['pa', pas, 'pa_id'], ['appeal', appeals, 'appeal_id']]) for (const x of list) { await open(kind, x[key]); await scan('the ' + kind + ' page of ' + x[key]); }
    await nav('household');
    await $('[data-form=give] [data-field=member_id]').selectOption('m-3');
    await scan('Give access, the person list');
    await $('[data-action=preview][data-key=give]').click();
    await t.settled();
    const refused = flat(await $('[data-form=give] [role=alert][data-code=invalid_input]').first().textContent().catch(() => ''));
    if (!refused) say('Give access with no person chosen shows no error, so this proves too little');
    await scan('Give access, no person chosen, refused in the form');
    await revoke();
    await refresh();
    await nav('household');
    await scan('Family access with a hidden person');
    await $('[data-form=give] [data-field=member_id]').selectOption('m-3');
    await scan('Give access, the person list with a hidden person');
    await $('[data-form=give] [data-field=grantee]').selectOption(CASEY);
    const token = await preview('give');
    const before = codesSeen;
    await scan('a preview giving a hidden person access');
    if (codesSeen !== before + 1) say('the preview giving a hidden person access shows ' + (codesSeen - before) + ' approval codes, not one, so this proves too little');
    await t.event('user.confirmed', { token, confirmed_by: 'm-1' });
    await page.reload();
    await t.idle();
    await t.settled();
    await nav('household');
    if (!await $('[data-orphans]').count()) say('after a reload no approval this page is not tracking is listed, so this proves too little');
    await scan('an approval the page is not tracking');
    await start();
    await open('claim', 'cl-o1');
    await fresh();
    await refresh();
    await scan('a claim that new data no longer has');
    await startFresh(false);
    for (const section of SECTIONS) { await nav(section); await t.settled(); await scan('the fixture, ' + section); }
    return problems;
  };

  const QUIET = ['Up to date', 'All changes saved', 'Saved'];
  const statusSeen = () => page.evaluate(() => { const s = document.getElementById('status'), r = s.getBoundingClientRect(); return { text: s.textContent, shown: getComputedStyle(s).display !== 'none' && r.height > 0, space: Math.round(r.height), error: s.dataset.error === 'true' }; });
  const statusLine = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    for (const section of SECTIONS) {
      await nav(section);
      await t.settled();
      const s = await statusSeen();
      if (s.text !== 'Up to date' || s.shown || s.space) say(section + ': with nothing to say, the status line is ' + JSON.stringify(s));
    }
    for (const [kind, id] of [['claim', 'cl-o1'], ['pa', 'pa-o1'], ['appeal', 'ap-3']]) {
      await open(kind, id);
      const s = await statusSeen();
      if (QUIET.includes(s.text) && (s.shown || s.space)) say(kind + ' ' + id + ': the neutral status line “' + s.text + '” is shown');
    }
    const first = await lists(true);
    await page.reload();
    await first.arrived;
    const loading = await statusSeen();
    if (!loading.shown || QUIET.includes(loading.text)) say('while the page first loads, the status line is ' + JSON.stringify(loading));
    await first.free();
    await t.idle();
    await t.settled();
    await failedRefresh();
    const failedNow = await statusSeen();
    if (!failedNow.shown || !failedNow.error) say('after a failed Refresh, the status line is ' + JSON.stringify(failedNow));
    await refresh();
    const again = await statusSeen();
    if (again.shown || !QUIET.includes(again.text)) say('after a successful Refresh, the status line is ' + JSON.stringify(again));
    for (const kind of Object.keys(CALL)) {
      await start();
      await prepare(kind);
      const reply = await hold('members.list');
      await send(kind);
      const held = await reply.arrived.then(() => true, () => false);
      const waiting = await statusSeen();
      if (!held || !waiting.shown || QUIET.includes(waiting.text)) say(kind + ': while the result of the change loads, the status line is ' + JSON.stringify(waiting));
      reply.free();
      await t.settled();
      await release();
      const after = await statusSeen(), flash = await page.evaluate(() => [...document.querySelectorAll('[data-flash]')].map(n => n.textContent));
      if (after.shown || !flash.some(x => x.startsWith(MADE[kind]))) say(kind + ': after the change, the status line is ' + JSON.stringify(after) + ' and the receipt on the page ' + JSON.stringify(flash));
    }
    await start();
    for (const text of ['Press Refresh to see the result of your last change.', 'Checking Larkfield…', 'Saved. Loading the latest state…', 'Up to date', 'Saved']) {
      const shown = await page.evaluate(async x => { const s = document.getElementById('status'); s.textContent = x; await new Promise(r => setTimeout(r, 0)); const r = s.getBoundingClientRect(); return getComputedStyle(s).display !== 'none' && r.height > 0; }, text);
      if (shown === QUIET.includes(text)) say('the status line “' + text + '” is ' + (shown ? 'shown' : 'hidden'));
    }
    await start();
    return problems;
  };

  const luminance = c => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrastOf = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const refreshButton = async () => {
    const problems = [], say = text => problems.push(text);
    const seen = () => page.evaluate(() => {
      const b = document.querySelector('.toolbar button'), band = document.querySelector('.band'), r = b.getBoundingClientRect(), n = band ? band.getBoundingClientRect() : null, cs = getComputedStyle(b), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const higher = n ? [...document.querySelectorAll('#app button, #app input, #app select')].filter(x => { const q = x.getBoundingClientRect(); return x !== b && q.width && q.bottom <= n.bottom && q.left >= r.right - 1; }).length : 0;
      return { name: b.getAttribute('aria-label'), title: b.getAttribute('title'), text: b.textContent.trim(), icon: !!b.querySelector('svg path'), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, round: parseFloat(cs.borderTopLeftRadius) >= r.width / 2 - 0.5, size: 2.75 * rem, right: n ? Math.round(n.right - r.right) : null, top: n ? Math.round(r.top - n.top) : null, inside: !!n && r.left >= n.left && r.right <= n.right && r.top >= n.top && r.bottom <= n.bottom, beside: higher };
    });
    const at = async where => {
      const s = await seen(), named = await page.getByRole('button', { name: 'Refresh', exact: true }).count();
      if (s.name !== 'Refresh' || s.title !== 'Refresh' || s.text || !s.icon || named !== 1) say(where + ': the Refresh button is named ' + JSON.stringify([s.name, s.title, s.text, s.icon, named]));
      if (Math.abs(s.w - s.size) > 0.5 || Math.abs(s.h - s.size) > 0.5 || !s.round) say(where + ': the Refresh button is ' + s.w + ' × ' + s.h + ' px, not a ' + s.size + ' px circle like the App’s buttons');
      if (!s.inside || s.right < 0 || s.right > 64 || s.top < 0 || s.top > 32 || s.beside) say(where + ': the Refresh button is not in the band’s top-right corner ' + JSON.stringify(s));
    };
    await start();
    for (const section of SECTIONS) { await nav(section); await t.settled(); await at(section); }
    for (const [kind, id] of [['claim', 'cl-o1'], ['pa', 'pa-o1'], ['appeal', 'ap-3']]) { await open(kind, id); await at(kind + ' ' + id); }
    for (const section of ['home', 'cards']) {
      await nav(section);
      await t.settled();
      if (!await keyTo('.toolbar button', say, 20)) continue;
      const ring = await page.evaluate(() => { const b = document.activeElement, cs = getComputedStyle(b); return { visible: b.matches(':focus-visible'), style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, band: document.querySelector('.band') ? getComputedStyle(document.querySelector('.band')).backgroundColor : getComputedStyle(document.querySelector('.app-main'), '::before').backgroundColor }; });
      if (!ring.visible || ring.style === 'none' || ring.width < 2 || contrastOf(ring.color, ring.band) < 3) say(section + ': the keyboard focus on Refresh has no visible ring ' + JSON.stringify(ring));
      const mark = sentCalls.length;
      await page.keyboard.press('Enter');
      await t.idle();
      await t.settled();
      if (!sentCalls.slice(mark).some(c => c.name === L('members.list'))) say(section + ': Enter on Refresh does not refresh');
    }
    return problems;
  };

  const remaining = async () => {
    const problems = [], say = text => problems.push(text);
    const meters = root => page.evaluate(root => [...document.querySelectorAll(root + ' .meter')].map(m => ({ who: m.closest('.amounts')?.dataset.accumulator || (m.closest('.amounts')?.dataset.family ? 'family' : null), kind: m.dataset.meter, big: m.querySelector('.amount strong')?.textContent ?? null, line: m.querySelector('.amount')?.textContent ?? null, spent: m.querySelector('.spent')?.textContent ?? null })), root);
    const wanted = (r, member = '') => { const p = r.plan; return [...r.members.filter(m => !member || m.member_id === member).flatMap(m => [[m.member_id, 'deductible', m.deductible_cents, p.deductible.individual_cents], [m.member_id, 'oop', m.oop_cents, p.oop_max.individual_cents]]), ...(r.family && !member ? [['family', 'deductible', r.family.deductible_cents, p.deductible.family_cents], ['family', 'oop', r.family.oop_cents, p.oop_max.family_cents]] : [])].map(([who, kind, used, limit]) => ({ who, kind, big: cents(Math.max(0, limit - used)), line: cents(Math.max(0, limit - used)) + ' remaining', spent: cents(used) + ' used of ' + cents(limit) })); };
    const homeYear = async () => Number((await $('[data-home] .amounts small').first().innerText().catch(() => '')).match(/\d{4}/)?.[0]);
    const compare = async (where, root, r, member = '') => {
      const seen = await meters(root), want = wanted(r, member);
      if (!want.length) say(where + ': Larkfield gives no spending, so this proves nothing');
      if (!same(seen, want)) say(where + ': the spending boxes say ' + JSON.stringify(seen).slice(0, 500) + ', but limit − used gives ' + JSON.stringify(want).slice(0, 500));
    };
    const LABELS = ['Deductible', 'Out-of-pocket max'], SIZES = [{ width: 1280, height: 900 }, { width: 390, height: 844 }], seenBoxes = { 1280: 0, 390: 0 }, seenFamily = { 1280: 0, 390: 0 };
    const boxes = () => page.evaluate(() => [...document.querySelectorAll('.amounts')].filter(a => a.getClientRects().length).map(a => {
      const lines = n => { if (!n) return 0; const r = document.createRange(); r.selectNodeContents(n); return new Set([...r.getClientRects()].filter(x => x.width).map(x => Math.round(x.top))).size; };
      return { who: a.dataset.accumulator || (a.dataset.family ? 'family' : 'a box'), meters: [...a.querySelectorAll('.meter')].map(m => {
        const label = m.firstElementChild, strong = m.querySelector('.amount strong'), bar = m.querySelector('progress'), walk = document.createTreeWalker(m.querySelector('.amount') || m, NodeFilter.SHOW_TEXT);
        let node, own = null;
        while ((node = walk.nextNode()) && !/\bremaining\b/.test(node.data));
        if (node && strong) { const r = document.createRange(), at = node.data.indexOf('remaining'); r.setStart(node, at); r.setEnd(node, at + 9); const b = [...r.getClientRects()].find(x => x.width); own = !!b && b.top >= strong.getBoundingClientRect().bottom - 1; }
        return { label: label ? label.textContent : null, labelLines: lines(label), figureLines: lines(strong), own, bar: bar ? Math.round(bar.getBoundingClientRect().top * 10) / 10 : null };
      }) };
    }));
    const level = async where => {
      const size = page.viewportSize();
      try {
        for (const vp of SIZES) {
          await page.setViewportSize(vp);
          for (const b of await boxes()) {
            const at = where + ' at ' + vp.width + ' px, ' + b.who, m = b.meters;
            seenBoxes[vp.width]++;
            if (b.who === 'family') seenFamily[vp.width]++;
            if (!same(m.map(x => x.label), LABELS)) say(at + ': the labels are ' + JSON.stringify(m.map(x => x.label)) + ', not ' + JSON.stringify(LABELS));
            if (m.some(x => x.labelLines !== 1)) say(at + ': a label takes more than one line (' + JSON.stringify(m.map(x => [x.label, x.labelLines])) + ')');
            if (m.some(x => x.figureLines !== 1 || x.own !== true)) say(at + ': the large figure and “remaining” are not each on a line of their own (' + JSON.stringify(m.map(x => [x.figureLines, x.own])) + ')');
            if (m.length !== 2 || m.some(x => x.bar === null) || Math.abs(m[0].bar - m[1].bar) > 1) say(at + ': the bars’ top edges are at ' + JSON.stringify(m.map(x => x.bar)) + ', not level within 1 px');
          }
        }
      } finally { await page.setViewportSize(size); }
    };
    const everyYear = async where => {
      await nav('home');
      await t.settled();
      await level(where + ', Home');
      await nav('plan');
      for (const year of await planYears()) {
        await $('[data-plan-year="' + year + '"]').click();
        await t.idle();
        await level(where + ', Plan & costs ' + year);
      }
    };
    for (const view of [false, true]) {
      await start(view ? 'view' : undefined);
      await nav('home');
      const y = await homeYear();
      await compare('Home' + (view ? ' with view access to Casey' : ''), '[data-home]', await t.agent('plan.get', { plan_year: y }));
      await level('the stage' + (view ? ' with view access to Casey' : '') + ', Home');
      await $('[data-field=member-filter]').selectOption('m-1');
      await t.idle();
      await compare('Home filtered to Jordan', '[data-home]', await t.agent('plan.get', { plan_year: y }), 'm-1');
      await $('[data-field=member-filter]').selectOption('');
      await t.idle();
      await nav('plan');
      for (const year of await planYears()) {
        await $('[data-plan-year="' + year + '"]').click();
        await t.idle();
        await compare('Plan & costs ' + year, '[data-plan="' + year + '"]', await t.agent('plan.get', { plan_year: year }));
        await level('the stage' + (view ? ' with view access to Casey' : '') + ', Plan & costs ' + year);
      }
    }
    const { asOf } = require(path.resolve(__dirname, '../../dataset/as-of.cjs'));
    const DATA = [['the fixture at its clock', read('fixtures/minimal.json'), read('fixtures/clock.json').initial_time], ['the whole delivery dataset at its clock', read('dataset/full.json'), '2027-01-01T00:00:00-05:00'], ['the delivery dataset as of its documented instant', ...(s => [s.data, s.virtual_now])(asOf('2026-11-18T12:00:00-05:00'))]];
    for (const [name, data, now] of DATA) {
      for (const view of [false, true]) {
        await release();
        hidden = [];
        failing = 0;
        await t.loadSeed({ data: { ...data, approvals: [] }, policies: policies(), virtual_now: now, request_id: 'pages-meters-' + (++seeds) });
        if (view) await grant('view');
        await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); window.lateWatch?.disconnect(); });
        await page.reload();
        await t.idle();
        await t.settled();
        await everyYear(name + (view ? ' with view access to Casey' : ''));
      }
    }
    for (const w of [1280, 390]) if (seenBoxes[w] < 40 || seenFamily[w] < 8) say('at ' + w + ' px only ' + seenBoxes[w] + ' spending boxes, ' + seenFamily[w] + ' of them family boxes, were measured, so this proves too little');
    await start();
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name !== L('plan.get')) return route.fallback();
      const response = await route.fetch(), json = await response.json();
      if (json.members?.length) json.members[0].deductible_cents = json.plan.deductible.individual_cents + 2500;
      if (json.family) json.family.oop_cents = json.plan.oop_max.family_cents + 700;
      return route.fulfill({ response, json });
    });
    await refresh();
    await nav('home');
    const y = await homeYear(), seenOver = await meters('[data-home]'), r = await t.agent('plan.get', { plan_year: y }), limit = r.plan.deductible.individual_cents;
    const zero = seenOver.find(m => m.who === r.members[0].member_id && m.kind === 'deductible');
    if (!zero || zero.big !== '$0.00' || zero.line !== '$0.00 remaining' || zero.spent !== cents(limit + 2500) + ' used of ' + cents(limit)) say('a deductible used beyond its limit: Home says ' + JSON.stringify(zero) + ', not “$0.00 remaining”');
    const family = seenOver.find(m => m.who === 'family' && m.kind === 'oop');
    if (r.family && (!family || family.big !== '$0.00')) say('a family out-of-pocket amount used beyond its limit: Home says ' + JSON.stringify(family));
    if (seenOver.some(m => /[−-]\$/.test(m.line || ''))) say('a spending box shows a negative amount: ' + JSON.stringify(seenOver));
    await release();
    await refresh();
    return problems;
  };

  const barTabs = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const bar = () => page.evaluate(() => ({ tabs: [...document.querySelectorAll('nav button')].filter(b => b.getBoundingClientRect().width).map(b => [b.dataset.section, b.innerText.replace(/\s+/g, ' ').trim()]), current: [...document.querySelectorAll('nav [aria-current=page]')].map(b => b.dataset.section), badge: [...document.querySelectorAll('nav button small')].map(n => n.textContent).join('') }));
    const at = async (where, current) => { const b = await bar(); if (!same(b.tabs, [['home', 'Home'], ['plan', 'Plan'], ['menu', 'Menu']]) || !same(b.current, [current]) || b.badge) say(where + ': the bar is ' + JSON.stringify(b)); };
    for (const section of SECTIONS) { await nav(section); await t.settled(); await at(section, ['home', 'plan'].includes(section) ? section : 'menu'); }
    for (const [kind, id] of [['claim', 'cl-o1'], ['pa', 'pa-o1'], ['appeal', 'ap-3']]) { await open(kind, id); await at(kind + ' ' + id, 'menu'); }
    const ROUTE_OF = { claims: '#/claims', pas: '#/prior-authorizations', appeals: '#/appeals' };
    for (const [from, tab, scope] of [['Home', 'home', '[data-home]'], ['Menu', 'menu', '[data-menu]']]) {
      for (const [goto, title, marker] of [['claims', 'Claims', '[data-list=claims]'], ['pas', 'Prior authorizations', '[data-list=pas]'], ['appeals', 'Appeals', '[data-list=appeals]']]) {
        await $('nav [data-section=' + tab + ']').click();
        await t.idle();
        await t.settled();
        const link = $(scope + ' [data-goto=' + goto + ']'), n = await link.count();
        if (n !== 1) { say(from + ' has ' + n + ' links to ' + title); continue; }
        await link.click();
        await t.idle();
        await t.settled();
        const s = { title: await $('.section-title').innerText(), list: await $(marker).count() > 0, hash: await page.evaluate(() => location.hash.split('?')[0]), back: await $('.back').getAttribute('aria-label') };
        if (!same(s, { title, list: true, hash: ROUTE_OF[goto], back: 'Back to ' + from })) say(from + ' → ' + title + ': ' + JSON.stringify(s));
        await at(from + ' → ' + title, 'menu');
      }
    }
    return problems;
  };

  const EOB_HEAD = ['Service', 'Billed', 'Allowed', 'Copay', 'Deductible', 'Coinsurance', 'Member cost', 'Plan paid', 'Not allowed'];
  const EOB_KEYS = ['billed_cents', 'allowed_cents', 'copay_cents', 'deductible_cents', 'coinsurance_cents', 'member_cost_cents', 'plan_paid_cents', 'not_allowed_cents'];
  const eobTable = async () => {
    const problems = [], say = text => problems.push(text);
    await start();
    const full = [], { members } = await agentNow();
    for (const c of (await t.agent('claims.list')).claims) full.push((await t.agent('claims.get', { claim_id: c.claim_id })).claim);
    const withEob = full.filter(c => c.eobs.length), pick = test => withEob.find(test);
    const chosen = [...new Set([pick(c => c.eobs.length > 1), pick(c => c.eobs.some(e => e.lines.some(l => l.status === 'denied'))), pick(c => c.eobs.some(e => e.lines.some(l => l.pa_id))), withEob.reduce((a, c) => !a || c.eobs[c.eobs.length - 1].lines.length > a.eobs[a.eobs.length - 1].lines.length ? c : a, null)].filter(Boolean))];
    if (chosen.length < 3) say('only ' + chosen.length + ' claims with an explanation of benefits, so this proves too little');
    for (const c of chosen) {
      problems.push(...await widths('EOB of ' + c.claim_id, async p => { await reach(p, 'claims'); await p.locator('[data-claim-id="' + c.claim_id + '"]').click(); await p.locator('[data-claim="' + c.claim_id + '"]').waitFor(); }, async (p, label, width) => {
        const out = [], tell = text => out.push(label + ', ' + text);
        const seen = await p.evaluate(() => [...document.querySelectorAll('[data-eob-version]')].map(d => {
          d.open = true;
          const table = d.querySelector('table[data-eob-table]'), shown = n => !!n && getComputedStyle(n).display !== 'none' && n.getBoundingClientRect().width > 0, txt = n => n ? n.textContent.replace(/[\s  ]+/g, ' ').trim() : null;
          const card = d.closest('.card'), cs = getComputedStyle(card), inner = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
          return { version: Number(d.dataset.eobVersion), room: innerWidth >= 761 && inner >= 42 * rem, table: shown(table), stacked: [...d.querySelectorAll('[data-eob-line]')].map(shown), stackedText: [...d.querySelectorAll('[data-eob-line]')].map(l => [...l.querySelectorAll('.metadata-line')].map(x => [txt(x.children[0]), txt(x.children[1])])),
            head: table ? [...table.querySelectorAll('thead th')].map(th => [txt(th), th.getAttribute('scope')]) : null,
            rows: table ? [...table.querySelectorAll('tbody tr')].map(tr => [tr.dataset.eobRow, [...tr.querySelector('th').children].map(txt), tr.querySelector('th').getAttribute('scope'), [...tr.querySelectorAll('td')].map(txt)]) : null,
            total: table ? [...table.querySelectorAll('tfoot tr > *')].map(txt) : null, totalScope: table?.querySelector('tfoot th')?.getAttribute('scope') ?? null, caption: !!table?.querySelector('caption'),
            fits: !table || !shown(table) || table.getBoundingClientRect().right <= d.getBoundingClientRect().right + 1,
            under: table ? [...d.querySelectorAll('.metadata-line')].filter(x => !table.contains(x) && (table.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) && shown(x) && !x.closest('[data-eob-line]')).map(x => [txt(x.children[0]), txt(x.children[1])]) : null,
            totals: [...d.querySelectorAll('[data-totals] .metadata-line')].map(x => [txt(x.children[0]), txt(x.children[1])]), totalsShown: shown(d.querySelector('[data-totals]')),
            notes: [...d.querySelectorAll('[data-eob-note]')].filter(shown).map(txt) };
        }));
        if (width === 1280 && label.endsWith('100%') && !seen.every(v => v.room)) tell('the explanation has no room for its table, so this proves nothing');
        if (width < 761 && seen.some(v => v.room)) tell('a table is allowed below the width breakpoint');
        for (const e of c.eobs) {
          const v = seen.find(x => x.version === e.version);
          if (!v) { tell('version ' + e.version + ' is not shown'); continue; }
          if (v.room ? !v.table || v.stacked.some(Boolean) : v.table || v.stacked.some(x => !x)) tell('version ' + e.version + ' shows ' + (v.table ? 'the table' : 'no table') + ' and stacked rows ' + JSON.stringify(v.stacked) + ' with' + (v.room ? '' : 'out') + ' room for the table');
          const billed = l => c.lines.find(y => y.line_id === l.line_id).billed_cents, value = (l, k) => k === 'billed_cents' ? billed(l) : l[k];
          const rows = e.lines.map(l => { const on = c.lines.find(y => y.line_id === l.line_id), denied = l.status === 'denied'; return [l.line_id, ['Line ' + on.position + ' · ' + on.service.description, denied ? 'Denied: ' + REASONS[l.reason] : 'Paid', ...(l.pa_id ? ['Covered by a prior authorization, ' + l.pa_units + ' unit' + (l.pa_units === 1 ? '' : 's')] : [])], 'row', EOB_KEYS.map(k => denied && k !== 'billed_cents' && k !== 'not_allowed_cents' ? '—' : cents(value(l, k)))]; });
          const total = ['Total', ...EOB_KEYS.map(k => cents(e.lines.reduce((n, l) => n + value(l, k), 0)))];
          if (total[1] !== cents(e.totals.billed_cents) || cents(c.lines.reduce((n, l) => n + l.billed_cents, 0)) !== cents(e.totals.billed_cents)) tell('version ' + e.version + ': the billed lines sum to ' + total[1] + ', but the claim’s total billed is ' + cents(e.totals.billed_cents));
          if (!same(v.head, EOB_HEAD.map(h => [h, 'col'])) || !v.caption) tell('version ' + e.version + ': the column headers are ' + JSON.stringify([v.head, v.caption]));
          if (!same(v.rows, rows)) tell('version ' + e.version + ': the rows are ' + JSON.stringify(v.rows).slice(0, 500) + ', but the stacked lines print ' + JSON.stringify(rows).slice(0, 500));
          const sums = v.rows ? EOB_KEYS.map((k, i) => v.rows.reduce((n, r) => n + (r[3][i] === '—' || r[3][i] == null ? 0 : Math.round(Number(r[3][i].replace(/[$,]/g, '')) * 100)), 0)).map(cents) : null;
          if (!same(v.total, total) || !same(v.total?.slice(1), sums) || v.totalScope !== 'row') tell('version ' + e.version + ': the Total row is ' + JSON.stringify([v.total, v.totalScope]) + ', but the columns sum to ' + JSON.stringify(sums) + ' and Larkfield’s lines to ' + JSON.stringify(total));
          const stacked = e.lines.map(l => l.status === 'denied' ? [['Reason', REASONS[l.reason]], ['Not allowed', cents(l.not_allowed_cents)]] : [['Allowed', cents(l.allowed_cents)], ['Copay', cents(l.copay_cents)], ['Deductible', cents(l.deductible_cents)], ['Coinsurance', cents(l.coinsurance_cents)], ['Member cost', cents(l.member_cost_cents)], ['Plan paid', cents(l.plan_paid_cents)], ['Not allowed', cents(l.not_allowed_cents)]]);
          if (!same(v.stackedText, stacked)) tell('version ' + e.version + ': the stacked rows print ' + JSON.stringify(v.stackedText).slice(0, 400));
          if (!v.fits) tell('version ' + e.version + ': the table is wider than its card');
          const own = e.lines.filter(l => l.status === 'denied').length, current = eobNow(c), label = own ? 'Member cost, paid lines only' : deniedIn(current) ? 'Member cost' : ownerWords(members, c.member_id);
          const totals = [['Total billed', cents(e.totals.billed_cents)], ['Allowed', cents(e.totals.allowed_cents)], [label, cents(e.totals.member_cost_cents) + (own && own === e.lines.length ? ' (no paid lines)' : '')], ['Plan paid', cents(e.totals.plan_paid_cents)], ['Not allowed', cents(e.totals.not_allowed_cents)]];
          const note = own ? ['Member cost counts the paid lines only' + (own === e.lines.length ? '; no line of this version is paid.' : '.')] : [];
          if (!same(v.totals, totals)) tell('version ' + e.version + ': the summary rows print ' + JSON.stringify(v.totals) + ', not ' + JSON.stringify(totals));
          if (v.room) {
            const figures = new Set(v.total?.slice(1) || []), repeated = (v.under || []).filter(([, value]) => figures.has((value || '').replace(/ \(no paid lines\)$/, '')));
            if (repeated.length || v.totalsShown) tell('version ' + e.version + ': under the table ' + (repeated.length ? JSON.stringify(repeated) + ' repeat figures of the Total row' : 'the summary rows are shown'));
            if (!same(v.notes, note)) tell('version ' + e.version + ': under the table the paid-lines note is ' + JSON.stringify(v.notes) + ', not ' + JSON.stringify(note));
          } else {
            if (!v.totalsShown) tell('version ' + e.version + ': without the table the summary rows are not shown');
            if (v.notes.length) tell('version ' + e.version + ': without the table the paid-lines note ' + JSON.stringify(v.notes) + ' is shown');
          }
        }
        return out;
      }, [1280, 390], 40));
    }
    return problems;
  };

  const bandElement = async () => {
    const problems = [], say = text => problems.push(text);
    const COLOURS = { cards: 'rgb(255, 255, 255)' };
    const seen = () => page.evaluate(() => {
      const main = document.querySelector('.app-main'), band = main.querySelector(':scope > .band'), m = main.getBoundingClientRect(), r = band?.getBoundingClientRect(), cs = band && getComputedStyle(band);
      const inside = sel => [...document.querySelectorAll(sel)].filter(n => n.getBoundingClientRect().height).every(n => { const q = n.getBoundingClientRect(); return !!r && q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5; });
      return { tag: band?.tagName || null, first: main.firstElementChild === band, before: getComputedStyle(main, '::before').content, bg: cs?.backgroundColor || null, rows: cs ? [cs.gridRowStart, cs.gridRowEnd] : null, top: r ? Math.round(r.top - m.top) : null, left: r ? Math.round(r.left - m.left) : null, width: r ? Math.round(r.width - m.width) : null, covers: inside('.collection-head, .toolbar input, .toolbar button, #status'), empty: band ? band.childNodes.length === 0 : false };
    });
    const at = async (where, section) => {
      const s = await seen();
      if (!same([s.tag, s.first, s.before, s.rows, s.top, s.left, s.width, s.covers, s.empty], ['DIV', true, 'none', ['1', '6'], 0, 0, 0, true, true]) || s.bg !== (COLOURS[section] || 'rgb(75, 42, 95)')) say(where + ': the band is ' + JSON.stringify(s));
    };
    await start();
    for (const section of SECTIONS) { await nav(section); await t.settled(); await at(section, section); }
    for (const [kind, id] of [['claim', 'cl-o1'], ['pa', 'pa-o1'], ['appeal', 'ap-3']]) { await open(kind, id); await at(kind + ' ' + id, LISTS[kind]); }
    await failedRefresh();
    await at('after a failed Refresh', LISTS.appeal);
    await refresh();
    return problems;
  };

  const HOST_KINDS = [['MCP request timed out: tools/call', 'the request timed out', 'The request timed out before Larkfield answered.'], ['MCP process is unavailable', 'Larkfield is not available', 'Larkfield is not available right now.'], ['Server exited: code 1', 'Larkfield is not available', 'Larkfield is not available right now.'], ['MCP transport error: socket hang up', 'the connection dropped', 'The connection dropped before Larkfield answered.']];
  const hostWords = async () => {
    const problems = [], say = text => problems.push(text);
    const answer = (route, message) => route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: message }) });
    const text = () => page.evaluate(() => document.body.innerText + ' ' + document.getElementById('status').textContent + ' ' + document.title + ' ' + [...document.querySelectorAll('[aria-label], [title]')].map(n => n.getAttribute('aria-label') + ' ' + n.getAttribute('title')).join(' '));
    for (const [message, words, sentence] of HOST_KINDS) {
      await start();
      await prepare('statement');
      await page.route('**/api/call', async route => { if (route.request().postDataJSON().name !== L('appeals.add_statement')) return route.fallback(); await route.fetch(); return answer(route, message); });
      await send('statement');
      await $('[data-unknown]').waitFor({ timeout: 8000 }).catch(() => {});
      await finished();
      await release();
      const banner = (await $('[data-unknown]').innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (!banner.includes(words) || /MCP/.test(await text())) say('“' + message + '” after a change was sent: the banner says “' + banner.slice(0, 200) + '”');
      await start();
      await fill.info();
      await page.route('**/api/call', route => route.request().postDataJSON().name === L('claims.info.preview') ? answer(route, message) : route.fallback());
      await $('[data-action=preview][data-key="' + key.info() + '"]').click();
      await $('[role=alert][data-code]').first().waitFor({ timeout: 8000 }).catch(() => {});
      await t.settled();
      await release();
      const alerts = (await $('[role=alert][data-code]').allInnerTexts()).map(x => x.replace(/\s+/g, ' '));
      if (!alerts.some(x => x.includes('(' + words + ')')) || /MCP/.test(await text())) say('“' + message + '” on a preview: the alert says ' + JSON.stringify(alerts));
      await start();
      await nav('claims');
      await page.route('**/api/tools', route => answer(route, message));
      await press();
      await $('#status[data-error=true]').waitFor({ timeout: 8000 }).catch(() => {});
      await t.settled();
      const status = await page.evaluate(() => document.getElementById('status').textContent);
      if (status !== sentence + ' Press Refresh to try again.' || /MCP/.test(await text())) say('“' + message + '” on a Refresh: the status line says “' + status + '”');
      await $('[data-claim-id=cl-o1]').click().catch(() => {});
      await t.settled();
      if (/MCP/.test(await text())) say('“' + message + '” on a Refresh, then a claim: the page names MCP');
      await release();
    }
    await start();
    const scan = async where => { if (/MCP/.test(await text())) say(where + ': the page names MCP'); };
    for (const section of SECTIONS) { await nav(section); await t.settled(); await scan(section); }
    for (const [kind, id] of [['claim', 'cl-o1'], ['pa', 'pa-o1'], ['appeal', 'ap-3']]) { await open(kind, id); await scan(kind + ' ' + id); }
    return problems;
  };

  const noticePage = async () => {
    const problems = [], say = text => problems.push(text);
    const NOTE = 'changed meanwhile';
    const notes = () => page.evaluate(() => [...document.querySelectorAll('[data-notice] p')].map(n => n.textContent));
    const grantNp = (scope, expires = null) => t.event('grant.changed', { grant_id: 'gr-np', member_id: 'm-3', grantor_id: 'm-1', grantee_id: CASEY, scope, expires_at: expires, status: 'active' });
    let round = 0;
    const make = async () => {
      await nav('household');
      await t.settled();
      if (!await $('[data-action=change-grant][data-grant=gr-np]').count()) { say('Family access offers no Change for the test grant: ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-grant-id]')].map(n => [n.dataset.grantId, n.innerText.slice(0, 80)])))); return false; }
      await $('[data-action=change-grant][data-grant=gr-np]').click();
      await $('[data-form="grant:gr-np"] [data-field=scope][data-value=act]').check();
      await grantNp('view', '2027-12-' + String(10 + ++round) + 'T23:00:00-05:00');
      await refresh();
      if (!(await notes()).some(x => x.includes(NOTE))) { say('the note that a change form closed does not show, so this proves nothing'); return false; }
      return true;
    };
    await start();
    await grantNp('view');
    await refresh();
    for (const [way, go] of [['Home', () => nav('home')], ['Plan', () => nav('plan')], ['Claims from Menu', () => nav('claims')], ['a claim', () => open('claim', 'cl-o1')], ['Menu', () => nav('menu')], ['Back', () => back()]]) {
      if (!await make()) break;
      await refresh();
      if (!(await notes()).some(x => x.includes(NOTE))) say(way + ': the note goes after a Refresh on the page it was made on');
      await go();
      await t.settled();
      if ((await notes()).some(x => x.includes(NOTE))) say(way + ': the note about the closed form stays on ' + await page.evaluate(() => location.hash));
      await nav('household');
      await t.settled();
      if ((await notes()).some(x => x.includes(NOTE))) say(way + ': the note about the closed form comes back on Family access');
    }
    if (await make()) {
      await $('[data-action=change-grant][data-grant=gr-np]').click();
      await t.idle();
      if ((await notes()).some(x => x.includes(NOTE))) say('the note stays after the same grant’s form is opened again');
    }
    return problems;
  };

  const directoryRows = async () => {
    const problems = [], say = text => problems.push(text), fixture = read('fixtures/minimal.json');
    const rows = () => page.evaluate(() => { const art = document.querySelector('.page article'), t = n => n ? n.textContent.trim() : null; return art ? { name: t(art.querySelector('.hero > div')), rows: [...art.querySelectorAll('.directory')].map(n => {
      const s = n.lastElementChild, small = s.querySelector('small'), box = x => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect(); };
      const a = n.firstElementChild.getBoundingClientRect(), b = s.getBoundingClientRect(), c = small?.getBoundingClientRect(), words = [s.firstChild, small].filter(Boolean).map(box), edge = n.getBoundingClientRect().right;
      return { in: n.closest('[data-summary]') ? 'summary' : 'elsewhere', label: t(n.firstElementChild), value: t(s.firstChild), small: t(small), under: !!c && c.top >= b.top + 8, below: b.top >= a.bottom - 1, left: words.every(w => Math.abs(w.left - a.left) < 2), right: words.every(w => Math.abs(w.right - edge) < 2),
        smaller: !!small && parseFloat(getComputedStyle(small).fontSize) < parseFloat(getComputedStyle(s).fontSize), light: !!small && Number(getComputedStyle(small).fontWeight) < Number(getComputedStyle(s).fontWeight) };
    }) } : null; });
    const drugs = { 'svc-semaglutide-1': ['Plan’s drug list', 'Tier 3', 'Prior authorization required · quantity limit'] };
    const wanted = (provider, service) => {
      const p = fixture.providers.find(x => x.provider_id === provider), line = p.specialty ? [['Provider', SPECIALTY_WORDS[p.specialty], [p.address.street, p.address.town, p.address.state].join(', ')]] : [];
      return [...line, ...(drugs[service] ? [drugs[service]] : [])];
    };
    if (!fixture.providers.every(p => SPECIALTY_WORDS[p.specialty] && p.address)) say('a provider of the fixture has no known specialty or no address, so this proves too little');
    if (fixture.providers.filter(p => SPECIALTY_WORDS[p.specialty] !== p.specialty).length !== 2) say('not two providers have a specialty in two parts, so this proves too little');
    const widthsSeen = [], size = page.viewportSize();
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await start();
      const { claims, pas } = await agentNow(), seenProviders = new Set();
      for (const [kind, list, key] of [['claim', claims, 'claim_id'], ['pa', pas, 'pa_id']]) for (const x of list) {
        const provider = x.provider.provider_id;
        if (kind === 'claim' && seenProviders.has(provider)) continue;
        if (kind === 'claim') seenProviders.add(provider);
        await open(kind, x[key]);
        const seen = await rows(), want = wanted(provider, kind === 'pa' ? x.service.service_id : null), where = x[key] + ' at ' + width;
        if (!same(seen?.rows.map(r => [r.label, r.value, r.small]), want)) { say(where + ': ' + JSON.stringify(seen?.rows) + ', but the fixture gives ' + JSON.stringify(want)); continue; }
        for (const r of seen.rows) if (r.in !== 'summary' || !r.under || !r.smaller || !r.light || (width === 390 ? !r.below || !r.left : !r.right || r.below)) say(where + ', ' + r.label + ': placed wrongly: ' + JSON.stringify(r));
        widthsSeen.push(width);
      }
      if (seenProviders.size !== fixture.providers.length) say('at ' + width + ' the claims name ' + [...seenProviders].join(', ') + ', not every provider, so this proves too little');
      if (!pas.some(x => drugs[x.service.service_id]) || !pas.some(x => !drugs[x.service.service_id])) say('the authorizations do not hold a drug and something else, so this proves too little');
    }
    const bare = structuredClone(stage.data);
    for (const p of bare.providers) { delete p.specialty; delete p.address; }
    for (const s of bare.services) delete s.drug_list;
    await start(undefined, { data: { providers: bare.providers, services: bare.services } });
    for (const [kind, id] of [['claim', 'cl-14'], ['pa', 'pa-1']]) { await open(kind, id); const seen = await rows(); if (!seen || seen.rows.length) say(id + ' of a plan without directory facts: ' + JSON.stringify(seen)); }
    if (size) await page.setViewportSize(size);
    await start();
    return problems;
  };

  await build();
  return [
    ['frame: only the App’s own styles; Home opens first with its counts; a band, a centred column, a bar with three tabs, one open page, a title and a way back everywhere; list buttons never stay disabled; focus outlines on the band have a contrast of 3:1', frame],
    ['back-access: Back keeps only a section and an ID, and for a list its tab, member and search, returns the focus, and opens the list if the record’s access ended, also if it was given back; after a reload of a record, Back returns to its list with the tab, member and search, and drops a member whose access ended', backAccess],
    ['leave-preview: Back, a tab, a row, another record and a filter end shown and waiting previews and stop Confirm’s check, also on Plan & costs and Family access; drafts stay, and so does a preview when the year changes', leavePreview],
    ['reset-preview: a reset ends the previews, codes and drafts of a page that stays open', resetPreview],
    ['narrow-text: at 390, 360 and 320 px and with the browser’s text size at 100% and 200%, nothing is cut off, split or covered, no control covers a heading, also with the keyboard; a click or tap just above the bar is never lost', narrowText],
    ['access-ended: records, counts, totals, previews, approvals, drafts and copied facts go at once when their member or read tool ends, by a successful list, a denial, expiry, a reset or new data; a removed write tool removes only its actions; a failed first read removes nothing and says that access may have changed', accessEnded],
    ['message-access: a message and its code go when its record, power, tool or a member it names ends, also for your own records; not_authorized, and stale_version after a reset, stay and name nothing; a full message shows only on its own page or list, other pages show one line without names until it has been seen, and the status never says “Up to date” before that', messageAccess],
    ['late-answer: the results of all seven writes and of their checks wait for the next successful refresh, and stay neutral if access, the policy or the run changed, even if access returns', lateAnswer],
    ['one-change: no second change starts before the refresh of the first one has ended, from no button, key, page or Retry; its result is never lost, shown twice or shown for another change, and every text is true, also after failed, older or overtaken refreshes; a result seen only as the line on another page stops previews and changes until it is opened or dismissed; the lock always ends', oneChange],
    ['list-unknown: until a tool list succeeds after a refusal by the Host, a late preview shows nothing of itself, and neither Confirm nor Retry sends anything, also after a second click', listUnknown],
    ['retry-access: a banner and the result of Retry name nothing after access has ended, also after a failed refresh, and Retry sends the same request; its result belongs to the page of the first request, also when Retry is pressed elsewhere, and a refusal keeps its text', retryAccess],
    ['retry-words: the banner says only what Retry does', retryWords],
    ['draft-access: a lost power or tool removes its drafts for good; after a refusal by the Host, a draft goes only if the next successful tool list lacks the tool, and nothing new is sent until a list succeeds', draftAccess],
    ['late-record: a late reply for one record is never shown after access ended, also after new access, a reopened record and without plan.get', lateRecord],
    ['home-layout: Home has the band with the name, the plan and the member filter, a card over its edge with the dark Member cards tile, the pale Claims tile and two rows, then Requests & costs with two tiles and the spending boxes with bars; “remaining” follows the large figure, the amount used of the limit is under the bar, and nothing says “left to pay” or “balance”; at seven widths with text at 100% and 200%, nothing is cut off, scrolls sideways or is covered, and focus outlines have a contrast of 3:1', homeLayout],
    ['card-fields: one member card for each visible member, with only its name, relationship, plan and years, as Larkfield gives them, and no member number; the cards follow access, the member read and the plan read', cardFields],
    ['menu-links: Menu has two groups of rows, and each opens its own page with Menu or its tab current and a way back; nothing links outside the App', menuLinks],
    ['search-home: on Home, a search shows only the visible claims, authorizations and appeals that match it, also with a member filter and after access ended; each opens its record, and Back returns to the results', searchHome],
    ['count-match: Home’s counts, the claims count, the groups and every tab match Larkfield’s visible records, also with a member filter, a search, access ended and a list tool ended', countMatch],
    ['amounts-source: every remaining amount, used amount, limit and bar on Home, and every amount on a claim card, is a value that Larkfield’s tools give, for the plan year shown', amountsSource],
    ['family-access: Home shows family totals only from the tool’s family and only for all members; they go when a member’s access ends, also with a failed refresh, and without plan.get', familyAccess],
    ['claims-layout: the claims list has its tabs in the band, the count and member filter, and cards with a status strip, provider, person, date and amounts; at 390, 360 and 320 px with text at 100% and 200%, each tab is completely in view when focused or selected, also when opened from Home or Back', claimsLayout],
    ['owes-label: a card whose current explanation of benefits has a denied line says which lines were denied and never “You owe”; others say “You owe” or “Member owes” as Larkfield’s powers give, also after an overturned appeal, for another adult and without an explanation', owesLabel],
    ['away-focus: “Open its page” keeps the focus through a Refresh and other redraws, and a click elsewhere ends that', awayFocus],
    ['away-opened: “Open its page” with a failing Refresh still shows the full message or the line until the page has loaded', awayOpened],
    ['reset-block: after a reset, a click blocked by a hidden result says why once, as an alert; the result comes back with its record, goes without it, and stays blocked after a failed load until Dismiss', resetBlock],
    ['claim-page: one claim has the band with the provider, the person and the network, then the denied lines and the amount not allowed, or the member’s amount, or “Not processed yet”; the summary, questions, services, every explanation version and the appeal window, all as Larkfield’s claim gives them; at seven widths with text at 100% and 200%, nothing is cut off, scrolls sideways or is covered, and focus outlines have a contrast of 3:1', claimPage],
    ['pa-page: the authorization list has tabs, the count, the member filter and cards with a status strip; one authorization has the band, the summary, its requests, expedited review, covered requests and appeals, all as Larkfield gives them; at seven widths with text at 100% and 200%, nothing is cut off, scrolls sideways or is covered', paPage],
    ['appeal-page: the appeal list has tabs, the count, the member filter and cards with a status strip; one appeal has the band with its due date or outcome, the summary, a link to its claim or authorization, its statements and its forms, all as Larkfield gives them; at seven widths with text at 100% and 200%, nothing is cut off, scrolls sideways or is covered', appealPage],
    ['record-actions: on the claim, authorization and appeal pages, every form works with the keyboard alone and sends exactly one request with the details previewed; a refusal shows in its own form and keeps the other draft', recordActions],
    ['reload-code: after a reload, the same change previewed again gets the same code and its approval only while its record is unchanged, the approval is unused and recent, and Larkfield was neither reset nor loaded with new data; the preview and the untracked approval say exactly that', reloadCode],
    ['appeal-state: every claim and authorization with an appeal window shows its end and says whether an appeal is possible: a form, view access, no tool, an ended window, an appeal under review or waiting for information, upheld, overturned, partly overturned or withdrawn; a withdrawal never promises a new appeal, before or after the window’s end, and Larkfield then refuses one', appealState],
    ['plan-page: Plan & costs has the year switch and the plan’s name in the band, then the spending boxes with bars for each visible member and, only from the tool, the family, then a box for each copay and the benefits, all as Larkfield gives them for the year shown and only for its years; at seven widths with text at 100% and 200%, nothing is cut off, scrolls sideways or is covered, “remaining” follows the large figure and the amount used of the limit is under the bar', planPage],
    ['family-page: Family access lists each visible member and exactly the grants that Larkfield shows this account, with a hidden person shown as another person, without a member ID; Give access offers the people the page shows and “Someone else”, who is given access by the sharing reference that person finds on their own Family access page, and never asks for a member ID; giving, changing and removing access keep their preview, code, outside approval, reload texts and one request each; ended access and missing tools remove what they protected; at seven widths with text at 100% and 200%, nothing is cut off, scrolls sideways or is covered', familyPage],
    ['first-grant: from the delivery dataset’s base, its first replay step, the subscriber giving the spouse act access, is made through Give access with the spouse’s sharing reference, read from “Your sharing reference” on the spouse’s own Family access page (the base opened on the spouse’s account), not from the replay; one preview, an outside approval and one Confirm write exactly that grant, the page never shows the spouse’s name, and a malformed or unknown reference is refused in the form with nothing written', firstGrant],
    ['revoke-access: removing an access grant through the page says what changed on the grant, in the preview, the grant’s line and the receipt, and what Larkfield’s authority then gives the recipient, read from the recipient’s own account: in the preview, no access to an adult’s records without the grant, access as a guardian when the page can know it (the account holder, or a person who gave a grant on the child’s records), and otherwise that a child’s guardians keep access; the receipt says “Removed this grant” with the guardian wording and stays true after an independent grant replaces the removed one; never that a recipient lost access Larkfield still gives them', revokeAccess],
    ['sharing-reference: a guardian’s Family access shows each child’s sharing reference on its own line, a child’s own account (no member record of its own) says it has none to show and where a child’s is shown, the reference help says who can look one up on a page and that any known reference can be entered, Larkfield refuses an account for someone who is not a member of the plan, and the known reference of such a person entered in Give access gives them access, shown as another person', sharingReference],
    ['child-labels: a child’s own account given act access to an adult’s records says “You” for the grant that names the child and for the approval Larkfield needs from the child, and the child’s approval and Confirm record the answer', childLabels],
    ['window-refused: when the clock passes a window’s end after the page last read it, Larkfield’s refusal of an appeal preview, by Preview (the focus then moves to Larkfield’s answer) or by Confirm’s check, closes the form and gives Larkfield’s answer with the window’s end; nothing else is sent or filed, and a Refresh keeps it', windowRefused],
    ['window-clock: Larkfield’s claim and authorization reads say when the appeal window has closed at its clock, so after the clock passes the end with no newer record, a Refresh and a reload close the form and its preview and say that the time to appeal ended, with the window’s end; nothing is sent or filed', windowClock],
    ['grant-headline: each access grant on Family access says “can” only while Larkfield’s authority gives that power through it now, and “This grant let … until” the end or removal otherwise, on the delivery dataset at its clock (its expired grant) and as of its documented instant, on the fixture, on a stage with a removed and two ended grants, and for a grant whose end passes while the page is open', grantHeadline],
    ['empty-refused: every page says what is true when there is nothing to show, a filter or search matches nothing, a read is not offered or denied, the first load or a later one fails, Larkfield was reset, or access ended', emptyRefused],
    ['routes: every page and record has an address of its own, which the page’s own controls set, and a direct visit of #example, the entrypoint contribution/gui.json declares, opens Home at #/home; a list tab and a plan year chosen with the switch add a history entry, and the plan year of Larkfield’s clock has none in the address; a reload, Back and Forward and a direct visit of each address return the same page and state, with the focus on the page’s heading after Back and Forward', routes],
    ['route-hidden: the address of a record that does not exist, is not visible to this account or whose access ended shows only that there is no such record, with a way back, also after Back, Forward and a reload, and the page never asks Larkfield for it; once access is given again, Refresh opens it; an address that names no page changes nothing', routeHidden],
    ['clean-load: one icon link, to a same-origin image without text, links or brand; a clean pass through every page and record, a reload, Back and Forward and a direct visit has no failed request, no error response, no console error and no script error', cleanLoad],
    ['access-link: once the session is back, Refresh brings back the original texts; an access link opened in the same tab reloads the page once and leaves no trace of its token; a fresh start from the access link then works with addresses', accessLink],
    ['plan-year: Home and Plan & costs open on the plan year of Larkfield’s clock, as plan.get without a year gives it, on the delivery dataset at January 1 of 2025, 2026 and 2027 and at its documented instant, and on the fixture; the address of that default names no year, so the default follows the clock past midnight on New Year’s Eve, also after a reload or a direct visit before midnight; a year the member chose stays, also after a reload, and also when it is the clock’s year and Back and Forward return to it before midnight and a Refresh follows after midnight', planYear],
    ['member-route: the member filter on Home and the lists is in the address and replaces it, as the search does, while a list tab and a plan year add an entry; a reload, Back and Forward and a direct visit keep it, and a member this account cannot see, or no longer sees, falls back to all members and leaves no trace', memberRoute],
    ['search-route: a search on Claims or Home is in the address and replaces it; a reload, a direct visit, Back and Forward and the page’s own Back keep it, together with a tab and the member filter, also when the record left was reloaded, a page whose address has no search shows none, and a long or marked-up search in an address is harmless', searchRoute],
    ['no-ids: no page, record, form, preview, form error or message shows an internal ID or names a platform document; an approval code appears only on its own “Approval code” line, where the member needs it to approve outside the page, and the account holder’s own sharing reference, and a child’s to their guardian, only on its line on Family access, where another member needs it to give them access; on the stage and on the fixture, also with a hidden person and after a reload; IDs stay in attributes and addresses', noIds],
    ['status-line: the status line shows nothing and takes no space when it would say “Up to date”, “All changes saved” or “Saved”, on every page and record; it shows while a Refresh or the result of a change loads, after a failed Refresh and when a change’s result waits for a Refresh; each of the seven writes is confirmed by its receipt on the page', statusLine],
    ['refresh-button: Refresh is a round icon button named and titled “Refresh”, the size of the App’s buttons, in the band’s top-right corner on every page and record; the keyboard reaches it with a visible focus ring, and Enter refreshes', refreshButton],
    ['remaining: every spending box on Home and Plan & costs, for each member and the family, prints the remaining amount, limit − used and never below $0.00, as its large figure, with the amount used of the limit under its bar; in every box, for every member, the family and every plan year, on the stage, the fixture and the delivery dataset, at 1280 and 390 px, the labels “Deductible” and “Out-of-pocket max” each fit on one line, the large figure and “remaining” each take a line of their own, and the two bars’ top edges are level within 1 px', remaining],
    ['bar-tabs: the bar has exactly three tabs, Home, Plan and Menu, with no badge, and Menu is current on Claims, Prior authorizations, Appeals and their records; Home’s tiles and Menu’s rows both open Claims, Prior authorizations and Appeals', barTabs],
    ['eob-table: from 761 px, when its card has room, each explanation of benefits is a table with column and row headers, one row per service line with its billed amount first, then the values the stacked rows print, and a Total row equal to the column sums, whose billed amount is the claim’s total billed; under the table no row repeats a figure of the Total row, and a version with a denied line says that member cost counts the paid lines only; below 761 px and with large text the stacked rows and the summary rows show as before', eobTable],
    ['band-element: the band is an element of its own, first in the page’s grid, spanning the title, search box, Refresh and status rows at full width in the band colour, on every page and record; no pseudo-element draws it', bandElement],
    ['host-words: a Host error without a code is shown in plain words (the request timed out, Larkfield is not available, the connection dropped) in the banner, an alert and a failed load, and no page or record names MCP', hostWords],
    ['directory-rows: on every authorization and on one claim of each provider, the summary ends with the specific part of the provider’s specialty (its last part, such as “Physical Therapy”) and, smaller under it, the address as the fixture gives them; only the authorization of the drug then shows its tier and the drug list’s marks in words; at 1280 the values stand right, at 390 under their labels; data without these facts shows no such row', directoryRows],
    ['notice-page: a note about a closed form stays on the page it was made on, also after a Refresh, and goes for good when the person moves to another page or opens that form again', noticePage],
  ].map(([name, run]) => ({ name, run }));
}

async function pages(t) {
  t.allowConsole(/net::ERR_FAILED/);
  t.allowConsole(/status of (400|403)/);
  await t.open('[data-home]');
  for (const { name, run } of await pageChecks(t)) {
    const problems = await run();
    t.check(name + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 8).join('; ') + ')' : ''), problems.length === 0);
  }
}

module.exports = { pages, pageChecks };
