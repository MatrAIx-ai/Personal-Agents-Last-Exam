'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { hostReply } = require('./harness.cjs');

const read = file => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8'));
const P = 'mendwell-pharmacy.';
const NOON = '2026-11-18T12:00:00-05:00';
const SECTIONS = ['home', 'prescriptions', 'fills', 'household', 'plan', 'stores', 'account'];
const MADE = 'Your change was made.';
const REFUSED = ['Your change was not made.', 'access_changed'];
const unsure = (code = 'access_changed') => ['Your change is not confirmed.', code];
const HIDDEN = 'Mendwell did not confirm an earlier request about records this account can no longer see or change';
const QUIET = 'Mendwell did not confirm the request to make a change, so it may or may not have taken effect. Retry sends exactly the same request again';
const ELENA = /Elena|Ortiz|warfarin|amlodipine|atorvastatin|donepezil|\bf-18\b|\brx-[24]\b/i;
const LIMITED = 'The current policy does not allow the list of people, so their names are not shown. Everything else is up to date.';
const RECORD_TOOLS = /\.(rx|fills|plan_requests|renewals)\./;

function privacyChecks(t) {
  const { page } = t;
  const $ = selector => page.locator(selector);
  const count = selector => $(selector).count();
  let seeds = 0;
  const seed = async ({ data = read('fixtures/minimal.json'), drop = null } = {}) => {
    const policies = read('fixtures/policies.json');
    if (drop) for (const p of Object.values(policies)) p.allow = p.allow.filter(name => !drop.test(name));
    await t.loadSeed({ data, policies, virtual_now: NOON, request_id: 'privacy-' + (++seeds) });
  };
  const start = async (access, data) => {
    await t.release();
    await seed({ data });
    if (access) await elena('active', access);
    await page.evaluate(() => { sessionStorage.clear(); history.replaceState(null, '', location.pathname + location.search); });
    await page.reload();
    await t.idle();
    await t.settled();
  };
  const without = ids => {
    const data = read('fixtures/minimal.json'), gone = new Set(ids);
    for (const x of [...data.fills, ...data.renewals]) if (gone.has(x.rx_id)) gone.add(x.fill_id || x.renewal_id);
    for (const [key, rows] of Object.entries(data)) if (Array.isArray(rows)) data[key] = rows.filter(x => ![x.rx_id, x.fill_id, x.renewal_id, x.subject?.id].some(id => gone.has(id)));
    return data;
  };
  const nav = async id => {
    const tab = $('nav [data-section=' + id + ']');
    if (await tab.isVisible()) await tab.click();
    else { await $('nav [data-section=account]').click(); await t.idle(); await $('[data-goto=' + id + ']').click(); }
    await t.idle();
  };
  const openFill = async id => { await nav('fills'); await $('#records [data-fill-id="' + id + '"]').click(); await $('article[data-fill="' + id + '"]').waitFor(); await t.settled(); };
  const openRx = async id => { await nav('prescriptions'); await $('#records [data-rx-id="' + id + '"]').click(); await $('article[data-rx="' + id + '"]').waitFor(); await t.settled(); };
  const click = action => $('[data-action=' + action + ']').first().click();
  const refused = async code => { await $('.messages [role=alert][data-code=' + code + ']').waitFor(); await t.settled(); };
  const refresh = () => page.getByRole('button', { name: 'Refresh', exact: true }).click();
  const failedRefresh = async call => {
    await t.dropBeforeSend(p => p.name === P + call);
    await refresh();
    await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && /fetch|network/i.test(document.querySelector('#status').textContent));
    await t.release();
  };
  const elena = (status, scope = 'refill', id = 'g-90') => t.event('grant.changed', { grant_id: id, patient_id: 'p-4', grantor_id: 'p-4', grantee_id: 'p-2', scope, fill_id: null, expires_at: null, status });
  const unshare = (scope = 'refill') => () => elena('revoked', scope);
  const samToPickup = () => t.event('grant.changed', { grant_id: 'g-h1', patient_id: 'p-1', grantor_id: 'p-1', grantee_id: 'p-2', scope: 'refill', fill_id: null, expires_at: null, status: 'revoked' });
  const held = id => async body => { await t.event('fill.hold_placed', { fill_id: id, note: 'Checking an interaction' }); body.arguments.expected_version = await t.version(); };

  const look = async () => {
    const dom = await page.evaluate(() => ({
      all: document.documentElement.outerHTML + [...document.querySelectorAll('input, textarea, select')].map(n => n.value).join(' ') + document.title + JSON.stringify([sessionStorage, localStorage]),
      box: document.querySelector('.messages').outerHTML + document.querySelector('#status').outerHTML,
      alerts: [...document.querySelectorAll('.messages [role=alert]')].map(n => [n.textContent, n.dataset.code]),
      flashes: [...document.querySelectorAll('[data-flash]')].map(n => n.textContent),
      banner: document.querySelector('[aria-label="Waiting for Mendwell"] p')?.textContent || '',
      section: document.body.dataset.section,
      flow: document.querySelectorAll('[data-flow]').length
    }));
    return { ...dom, all: dom.all + await $('body').ariaSnapshot(), box: dom.box + await $('#status').ariaSnapshot() + (dom.box.includes('class="messages"></div>') ? '' : await $('.messages').ariaSnapshot()) };
  };
  const round = async (name, when, { nowhere = null, box, alert = null, flash = null, flashSays = MADE, banner = '', preview = false }) => {
    const problems = [];
    const see = async () => {
      const seen = await look(), say = text => problems.push(name + ', ' + seen.section + when + ': ' + text);
      const found = (nowhere && seen.all.match(nowhere)) || (box && seen.box.match(box));
      if (found) say('“' + found[0] + '” is still there');
      if (JSON.stringify(seen.alerts) !== JSON.stringify(alert ? [alert] : [])) say('the refusals are ' + JSON.stringify(seen.alerts));
      if (JSON.stringify(seen.flashes) !== JSON.stringify(flash === seen.section ? [flashSays] : [])) say('the success messages are ' + JSON.stringify(seen.flashes));
      if (banner ? !seen.banner.startsWith(banner) : seen.banner) say('the banner says “' + seen.banner.slice(0, 80) + '”');
      if (seen.flow && !preview) say('a preview is open');
    };
    await see();
    for (const id of SECTIONS) { await nav(id); await see(); }
    return problems;
  };
  const inspect = async (name, want, { first = null, between = null } = {}) => {
    const problems = await round(name, '', first || want);
    if (between) await between();
    await t.refresh();
    problems.push(...await round(name, ' after another Refresh', want));
    const status = (await $('#status').innerText()).trim(), wanted = want.banner || (want.alert && want.alert[0] === unsure()[0]) ? /cannot be confirmed/ : want.alert ? /^Nothing was changed/ : /^All changes saved$/;
    if (!wanted.test(status)) problems.push(name + ': the status says “' + status + '”');
    return problems;
  };
  const watch = (says = null) => page.evaluate(([says, flags]) => {
    window.shownLate = [];
    window.lateWatch?.disconnect();
    const re = says && new RegExp(says, flags);
    window.lateWatch = new MutationObserver(() => {
      if (!re) window.shownLate.push(document.querySelector('.messages').outerHTML + document.querySelector('#status').outerHTML);
      else { const found = document.documentElement.outerHTML.match(re); if (found) window.shownLate.push(found[0]); }
    });
    window.lateWatch.observe(document.querySelector('#app'), { childList: true, subtree: true, characterData: true, attributes: true });
  }, says ? [says.source, says.flags] : []);
  const during = async (call, send, end, { change = null, answer = null, know = 'refresh', failAfter = false } = {}) => {
    const reply = await t.holdReply(p => p.name === P + call, change);
    await send();
    await reply.arrived;
    await end();
    if (know === 'refresh') await refresh();
    if (know === 'search') await $('.toolbar input').fill('a');
    await t.idle();
    await watch();
    if (failAfter) await t.failNextDiscovery();
    await reply.release(typeof answer === 'function' ? await answer() : answer);
    await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && !/^(Working|Checking|Saved\.)/.test(document.querySelector('#status').textContent));
    await page.waitForTimeout(150);
    await t.idle();
    await t.release();
    if (know === 'search') { await $('.toolbar input').fill(''); await t.settled(); }
    return know === 'its own refresh' ? [] : page.evaluate(() => window.shownLate);
  };
  const flashed = (name, shown, { nowhere, box }) => shown.filter(html => (nowhere && nowhere.test(html)) || box.test(html)).slice(0, 1).map(html => name + ': a message showed “' + ((nowhere && html.match(nowhere)) || html.match(box))[0] + '” for a moment');

  const request = async (rx, quantity) => {
    await openRx(rx);
    await click('open-request');
    await $('[data-field=request-store]').selectOption('st-1');
    if (quantity) await $('[data-field=request-quantity]').fill(quantity);
  };
  const storeForm = async (id, store) => { await openFill(id); await click('open-store'); await $('[data-field=new-store]').selectOption(store); };
  const quantityForm = async id => { await openFill(id); await click('open-quantity'); await $('[data-field=new-quantity]').fill('7'); };
  const collectorForm = async (id, who) => { await openFill(id); await click('open-collector'); await $('[data-field=collector]').selectOption(who); };
  const accessForm = async (who, scope, date = '') => {
    await nav('household');
    await click('open-grant');
    await $('[data-field=grantee]').selectOption(who);
    await $('[data-scope=' + scope + ']').check();
    await $('[data-field=grant-date]').fill(date);
    await click('preview-grant');
  };
  const lost = async (call, send, drop = t.dropAfterCommit) => {
    await drop(p => p.name === P + call);
    await send();
    await $('[data-action=retry-unknown]').waitFor();
    await t.settled();
    await t.release();
  };
  const minute = () => t.advance('2026-11-18T12:01:00-05:00');

  const ends = {
    policy: async r => { await seed({ drop: r.drop }); await t.refresh(); },
    'policy and a failed refresh': async r => { await seed({ drop: r.drop }); await failedRefresh('cards.list'); },
    'policy and a failed first read': async r => { await seed({ drop: r.drop }); await failedRefresh('household.list'); },
    reset: async r => { await seed({ data: without(r.gone) }); await t.refresh(); },
    'reset and a failed refresh': async r => { await seed({ data: without(r.gone) }); await failedRefresh('cards.list'); }
  };
  const own = { drop: RECORD_TOOLS, gone: ['rx-6'] };

  const MARKS = { names: /Sam Rivera|Mia Rivera|Alex Rivera/, access: /data-grant="/, code: /data-approval-token="/, preview: /data-flow="grant"/, prescription: /data-rx-id="rx-6"/, label: /data-fact=/, fill: /data-fill-id="f-17"/, pickup: /data-fill-id="f-15"/, pending: /1 pending/, card: /Household card/, store: /500 W\. 42ND ST\./ };
  const shared = () => {
    const data = read('fixtures/minimal.json');
    data.grants.push({ grant_id: 'g-92', grant_version: 0, patient_id: 'p-4', grantor_id: 'p-4', grantee_id: 'p-2', scope: 'pickup', fill_id: 'f-15', expires_at: null, status: 'active', created_at: '2026-11-18T09:00:00-05:00', revoked_at: null });
    return data;
  };
  const answer = (names, reply) => page.route('**/api/call', route => names.some(n => route.request().postDataJSON().name === P + n) ? reply(route) : route.fallback());
  const deny = (...names) => answer(names, route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'permission_denied', message: 'This operation is not allowed for the current identity or task.' }) }));
  const cut = (...names) => answer(names, route => route.abort('failed'));
  const forbid = (...names) => answer(names, route => route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"Business operation not permitted"}' }));
  const leaveOut = (...names) => page.route('**/api/tools', async route => {
    const response = await hostReply(route), body = await response.json();
    await route.fulfill({ response, json: { ...body, tools: body.tools.filter(x => !names.includes(x.name.slice(P.length))) } });
  });
  const happens = wait => wait.then(() => true, () => false);
  const sending = new Set();
  page.on('request', r => sending.add(r));
  for (const end of ['requestfinished', 'requestfailed']) page.on(end, r => sending.delete(r));
  const quietNet = async () => { for (let since = Date.now(), end = since + 20000; Date.now() - since < 600 && Date.now() < end; await page.waitForTimeout(50)) if (sending.size) since = Date.now(); await t.idle(); };
  const tryAgain = async () => { await refresh(); await quietNet(); };
  const html = () => page.evaluate(() => document.documentElement.outerHTML + [...document.querySelectorAll('input, textarea, select')].map(n => n.value).join(' '));
  const prepare = async () => {
    await start(null, shared());
    await accessForm('p-1', 'view');
    await $('[data-flow=grant]').waitFor();
    await t.settled();
    t.confirm(await $('[data-token]').getAttribute('data-token'));
    await request('rx-6');
    await $('[data-field=request-store]').selectOption('st-2');
    await storeForm('f-20', 'st-2');
    await t.refresh();
  };
  const found = async () => {
    const pages = [];
    for (const id of SECTIONS) { await nav(id); pages.push(await html() + await $('body').ariaSnapshot()); }
    for (const [section, row, article] of [['prescriptions', '[data-rx-id=rx-6]', 'article[data-rx=rx-6]'], ['fills', '[data-fill-id=f-20]', 'article[data-fill=f-20]']]) {
      await nav(section);
      if (await count('#records ' + row)) { await $('#records ' + row).click(); await $(article).waitFor(); await t.settled(); pages.push(await html()); }
    }
    return Object.keys(MARKS).filter(x => pages.some(text => MARKS[x].test(text)));
  };
  const entriesNow = async () => {
    const out = [];
    await openFill('f-20');
    if (!(await count('[data-form=store]'))) await click('open-store');
    out.push(await $('[data-field=new-store]').inputValue());
    await openRx('rx-6');
    if (!(await count('[data-form=request]'))) await click('open-request');
    out.push(await $('[data-field=request-store]').inputValue());
    return out;
  };
  const atOnce = async (name, gone) => {
    const text = await html() + await $('body').ariaSnapshot(), seen = await look(), problems = [];
    for (const x of gone) if (MARKS[x].test(text)) problems.push(name + ', at once: ' + x + ' is still there');
    if (seen.alerts.length) problems.push(name + ', at once: the refusal is still there');
    return problems;
  };

  return [
    ['refusal-ends: a refusal stays in every section only while its record and that record’s read tool are available; a policy change, a reset, a failed refresh or another section removes it, also for the person’s own and a child’s records', async () => {
      const problems = [];
      const all = Object.keys(ends), some = ['policy and a failed first read', 'reset'];
      const refusals = [
        ['own prescription', all, own, /30 or 90/, 'quantity_not_allowed', async () => { await request('rx-6', '7'); await click('request-fill'); }],
        ['a child’s prescription', some, { drop: RECORD_TOOLS, gone: ['rx-13', 'rx-h6'] }, /1 or 2/, 'quantity_not_allowed', async () => { await request('rx-13', '7'); await click('request-fill'); }],
        ['own fill', some, { drop: RECORD_TOOLS, gone: ['f-16'] }, /cannot collect/, 'not_authorized', async () => { await t.event('plan.decided', { plan_request_id: 'pr-12', decision: 'approved' }); await t.refresh(); await collectorForm('f-16', 'p-3'); await click('save-collector'); }],
        ['a child’s fill', some, { drop: RECORD_TOOLS, gone: ['f-19'] }, /30 or 90/, 'quantity_not_allowed', async () => { await t.event('fill.hold_released', { fill_id: 'f-19', note: 'Done' }); await t.refresh(); await quantityForm('f-19'); await click('save-quantity'); }],
        ['own access', all.slice(0, 3), { drop: /\.grants\.list$/ }, /end time has already passed/, 'invalid_state', () => accessForm('p-1', 'view', '2026-11-17')]
      ];
      for (const [name, causes, record, says, code, make] of refusals) for (const cause of causes) {
        await start();
        await make();
        await refused(code);
        if (cause === causes[0]) {
          await t.refresh();
          for (const id of SECTIONS) { await nav(id); if (!says.test((await look()).box)) problems.push(name + ', ' + id + ': the refusal did not stay'); }
        }
        await ends[cause](record);
        problems.push(...await inspect(name + ', ' + cause, { box: says }));
      }
      for (const cause of ['policy and a failed refresh', 'policy and a failed first read']) {
        await start();
        await lost('fills.change_store', async () => { await storeForm('f-20', 'st-2'); await click('save-store'); });
        await request('rx-6');
        await click('request-fill');
        await refused('unanswered');
        if (!/unanswered[^]*7TH AVE/.test((await look()).box)) problems.push('a refusal about an unanswered request, ' + cause + ': it does not name the request');
        await ends[cause]({ drop: /\.fills\.(list|get)$/ });
        problems.push(...(await inspect('a refusal about an unanswered request, ' + cause, { box: /7TH AVE|f-20/, banner: 'Mendwell ' })));
        await start();
        await accessForm('p-1', 'view');
        await $('[data-flow=grant]').waitFor();
        await t.settled();
        await openFill('f-17');
        await click('preview-cancel');
        await refused('preview_open');
        if (!/Give Sam Rivera view access/.test((await look()).box)) problems.push('a refusal about an open preview, ' + cause + ': it does not name the preview');
        await ends[cause]({ drop: /\.grants\./ });
        problems.push(...await inspect('a refusal about an open preview, ' + cause, { box: /Give Sam|view access/, preview: true }));
      }
      return problems;
    }],
    ['refusal-no-record: the result of Retry stays when its record is no longer available, but only says whether the change was made or is not confirmed', async () => {
      const problems = [], names = /[Ll]isinopril|Alex|rx-6|42ND ST/;
      const send = async () => { await request('rx-6'); await click('request-fill'); };
      for (const cause of ['policy', 'policy and a failed first read', 'reset']) {
        await start();
        await lost('fills.request', send, t.dropBeforeSend);
        await minute();
        await click('retry-unknown');
        await refused('not_applied');
        if (!/Lisinopril/.test((await look()).box)) problems.push('not applied, ' + cause + ': it does not name the request');
        await ends[cause](own);
        problems.push(...await inspect('not applied, ' + cause, { box: names, alert: REFUSED }));
      }
      await start();
      await lost('fills.request', send);
      await seed({ data: without(['rx-6']) });
      await click('retry-unknown');
      await refused('unconfirmed');
      problems.push(...await inspect('a reset before Retry', { box: names, alert: unsure('unconfirmed') }));
      const answers = [
        ['connection_lost', 'connection_lost', async route => { await hostReply(route); await route.abort('failed'); }],
        ['request_failed', 'access_changed', route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"No answer about lisinopril"}' })],
        ['not_permitted', 'access_changed', route => route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"Business operation not permitted"}' })],
        ['unconfirmed_pending', 'unconfirmed_pending', route => route.continue()]
      ];
      for (const [code, kept, answer] of answers) {
        await start();
        await lost('fills.request', send, t.dropBeforeSend);
        if (code === 'unconfirmed_pending') await minute();
        let sent = false;
        await page.route('**/api/call', route => {
          const name = route.request().postDataJSON().name;
          if (name === P + 'fills.request') { sent = true; return answer(route); }
          if (code === 'unconfirmed_pending' && sent && name === P + 'household.list') { sent = false; return route.abort('failed'); }
          return route.fallback();
        });
        await click('retry-unknown');
        await refused(code);
        await t.release();
        await ends['policy and a failed first read'](own);
        problems.push(...await inspect('Retry ends with ' + code, { box: names, alert: unsure(kept), banner: 'Mendwell ' }));
      }
      return problems;
    }],
    ['late-refused: if access ends while a change is sent, a refusal only says that the change was not made, without a reason, name, record or code', async () => {
      const problems = [];
      const late = async (name, access, prepare, call, send, end, options, want) => {
        await start(access);
        await prepare();
        problems.push(...flashed(name, await during(call, send, end, options), want), ...await inspect(name, { alert: REFUSED, ...want }));
      };
      for (const know of ['refresh', 'search']) await late('a quantity, ' + know, 'refill', async () => { await quantityForm('f-18'); }, 'fills.change_quantity', () => click('save-quantity'), unshare(), { know }, { nowhere: ELENA, box: /30|90|comes in|quantity/i });
      await late('a hold', 'refill', async () => { await storeForm('f-18', 'st-1'); }, 'fills.change_store', () => click('save-store'), unshare(), { change: held('f-18') }, { nowhere: ELENA, box: /hold|pharmac(y|ist)/i });
      await late('a name', 'view', async () => { await collectorForm('f-17', 'p-4'); }, 'fills.set_collector', () => click('save-collector'), unshare('view'), {}, { nowhere: /Elena|Ortiz/, box: /collect/ });
      await late('a hold after access drops to pickup', null, () => storeForm('f-20', 'st-2'), 'fills.change_store', () => click('save-store'), samToPickup, { change: held('f-20') }, { nowhere: /sertraline|interaction/i, box: /hold|pharmac(y|ist)/i });
      await late('own fill, while other access ends', 'refill', async () => { await storeForm('f-16', 'st-3'); }, 'fills.change_store', () => click('save-store'), unshare(), { change: held('f-16') }, { nowhere: ELENA, box: /hold|pharmac(y|ist)|Station/i });
      await late('own fill, while the policy changes', null, () => storeForm('f-16', 'st-3'), 'fills.change_store', () => click('save-store'), () => seed({ drop: RECORD_TOOLS }), { change: held('f-16'), know: 'its own refresh' }, { nowhere: /metformin/i, box: /hold|pharmac(y|ist)|Station/i });
      await late('own fill, while its tools are removed and given back', null, () => storeForm('f-16', 'st-3'), 'fills.change_store', () => click('save-store'), async () => { await seed({ drop: RECORD_TOOLS }); await refresh(); await t.idle(); await seed(); }, { change: held('f-16') }, { box: /hold|pharmac(y|ist)|Station/i });
      await late('a preview', 'refill', async () => { await openFill('f-18'); }, 'fills.choose_cash.preview', () => click('preview-cash'), unshare(), {}, { nowhere: ELENA, box: /\$|cash|preview/i });
      await late('a lost preview', 'refill', () => openFill('f-18'), 'fills.choose_cash.preview', () => click('preview-cash'), unshare(), { answer: 'lost' }, { nowhere: ELENA, box: /\$|cash|preview|confirmed/i });
      await late('Retry', 'refill', async () => { await lost('fills.change_store', async () => { await storeForm('f-18', 'st-1'); await click('save-store'); }, t.dropBeforeSend); await minute(); }, 'fills.change_store', () => click('retry-unknown'), unshare(), {}, { nowhere: ELENA, box: /42ND ST|store/i });
      return problems;
    }],
    ['late-made: if access ends while a change is sent, a success only says that the change was made, never looks like a failure, and opens no other page', async () => {
      const problems = [];
      const late = async (name, access, prepare, call, send, end, options, want) => {
        await start(access);
        await prepare();
        problems.push(...flashed(name, await during(call, send, end, options), want), ...await inspect(name, { flash: 'fills', ...want }));
      };
      await late('a store', 'refill', async () => { await storeForm('f-18', 'st-1'); }, 'fills.change_store', () => click('save-store'), unshare(), {}, { nowhere: ELENA, box: /42ND ST|reject/i });
      await late('a store, its own refresh', 'refill', async () => { await storeForm('f-18', 'st-1'); }, 'fills.change_store', () => click('save-store'), unshare(), { know: 'its own refresh' }, { nowhere: ELENA, box: /42ND ST|reject/i });
      await late('a new fill', 'refill', async () => { await request('rx-4'); }, 'fills.request', () => click('request-fill'), unshare(), {}, { nowhere: ELENA, box: /42ND ST|review|request/i, flash: 'prescriptions' });
      await late('a confirmed price', 'refill', async () => { await openFill('f-18'); await click('preview-cash'); await $('[data-flow=cash]').waitFor(); await t.settled(); }, 'fills.choose_cash.confirm', () => click('confirm-flow'), unshare(), {}, { nowhere: ELENA, box: /\$|cash|ready/i });
      await late('own fill, while other access ends', 'refill', async () => { await storeForm('f-16', 'st-3'); }, 'fills.change_store', () => click('save-store'), unshare(), {}, { nowhere: ELENA, box: /Station|plan/i });
      await late('own fill, while the policy changes', null, () => storeForm('f-16', 'st-3'), 'fills.change_store', () => click('save-store'), () => seed({ drop: RECORD_TOOLS }), { know: 'its own refresh' }, { nowhere: /metformin/i, box: /Station|plan/i });
      await late('own access for that person', 'view', async () => {
        await accessForm('p-4', 'pickup');
        await $('[data-flow=grant]').waitFor();
        await t.settled();
        t.confirm(await $('[data-token]').getAttribute('data-token'));
        await t.refresh();
      }, 'grants.change.confirm', () => click('confirm-flow'), unshare('view'), {}, { nowhere: /Elena|Ortiz/, box: /pickup|Gave|Reference/, flash: 'household' });
      await late('Retry', 'refill', async () => { await lost('fills.change_store', async () => { await storeForm('f-18', 'st-1'); await click('save-store'); }); }, 'fills.change_store', () => click('retry-unknown'), unshare(), {}, { nowhere: ELENA, box: /42ND ST|store|twice/i });
      await start();
      await storeForm('f-16', 'st-3');
      await click('save-store');
      await $('[data-flash]').filter({ hasText: '1619 BROADWAY' }).waitFor();
      await t.settled();
      await seed({ data: without(['f-16']) });
      await t.refresh();
      problems.push(...await inspect('a success, then a reset without its fill', { box: /Station|plan/i, flash: 'fills' }));
      return problems;
    }],
    ['late-unconfirmed: if access ends while a change is sent, an unconfirmed result and its banner only say that it is not confirmed, also after a failed refresh; Retry still sends exactly the stored request', async () => {
      const problems = [];
      const late = async (name, access, prepare, call, send, end, options, want) => {
        await start(access);
        await prepare();
        const checked = { alert: unsure('connection_lost'), nowhere: ELENA, box: /42ND ST|request to fill|move the fill|[Ll]isinopril|[Mm]etformin/, ...want };
        problems.push(...flashed(name, await during(call, send, end, options), checked), ...await inspect(name, checked));
      };
      const ask = () => request('rx-4');
      for (const failAfter of [false, true]) await late('a lost reply' + (failAfter ? ' and a failed refresh' : ''), 'refill', ask, 'fills.request', () => click('request-fill'), unshare(), { answer: 'lost', failAfter }, { banner: HIDDEN });
      await late('a Host error', 'refill', ask, 'fills.request', () => click('request-fill'), unshare(), { answer: { status: 500, contentType: 'application/json', body: '{"error":"No answer about amlodipine"}' }, failAfter: true }, { alert: unsure(), banner: HIDDEN });
      await late('an answer from another run', 'refill', ask, 'fills.request', () => click('request-fill'), unshare(), { answer: async () => { const v = await t.version(); return { status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'committed', version: { ...v, epoch: v.epoch - 1 } }) }; } }, { alert: unsure('unconfirmed'), banner: HIDDEN });
      await late('a lost Retry', 'refill', async () => { await lost('fills.change_store', async () => { await storeForm('f-18', 'st-1'); await click('save-store'); }); }, 'fills.change_store', () => click('retry-unknown'), unshare(), { answer: 'lost', failAfter: true }, { banner: HIDDEN });
      const sent = [], note = r => { if (r.method() === 'POST' && r.url().endsWith('/api/call') && r.postDataJSON().name === P + 'fills.change_store') sent.push(r.postData()); };
      page.on('request', note);
      await late('own fill, while other access ends', 'refill', async () => { await storeForm('f-16', 'st-3'); }, 'fills.change_store', () => click('save-store'), unshare(), { answer: 'lost', failAfter: true }, { box: /Station|move the fill|f-16|dropped/, banner: QUIET });
      const before = await t.version();
      await click('retry-unknown');
      await $('[data-action=retry-unknown]').waitFor({ state: 'detached' });
      await t.settled();
      page.off('request', note);
      const after = await t.version(), fill = (await t.data()).fills.find(f => f.fill_id === 'f-16'), args = JSON.parse(sent[0]).arguments;
      if (sent.length !== 2 || sent[0] !== sent[1] || args.fill_id !== 'f-16' || args.store_id !== 'st-3' || !args.request_id || fill.store_id !== 'st-3' || after.revision !== before.revision) problems.push('Retry did not send exactly the stored request');
      problems.push(...await inspect('the Retry of a neutral banner', { nowhere: ELENA, box: /Station|move the fill|f-16/, flash: 'account' }));
      return problems;
    }],
    ['pickup-hold: with pickup access, a refused prepayment never shows the pharmacist’s hold', async () => {
      await start();
      await t.advance('2026-11-18T12:45:00-05:00');
      const preview = (await t.agent('fills.choose_cash.preview', { fill_id: 'f-20' })).preview;
      const paid = await t.agent('fills.choose_cash.confirm', { fill_id: 'f-20', token: preview.token, expected_version: await t.version(), request_id: 'privacy-cash' });
      await samToPickup();
      await t.event('fill.hold_placed', { fill_id: 'f-20', note: 'Checking an interaction' });
      await t.refresh();
      await openFill('f-20');
      await click('open-prepay');
      await $('[data-field=prepay-card]').selectOption('card-3');
      await click('preview-prepay');
      await $('.messages [role=alert]').waitFor();
      await t.settled();
      const problems = await inspect('a held fill', { box: /hold|pharmacist/i, alert: ['Mendwell refused this, so nothing was changed.', 'refused'] });
      if (paid.status !== 'committed' || (await t.agent('fills.prepay.preview', { fill_id: 'f-20', card_id: 'card-3' })).status !== 'on_hold') problems.push('Mendwell did not refuse the prepayment because of the hold');
      return problems;
    }],
    ['result-waits: a success, a refusal or an unconfirmed result appears only after the refresh that follows it has checked access; if that refresh fails, only a neutral text shows, and the result comes back only if nothing was removed, even if access is given again', async () => {
      const problems = [];
      const fail = {
        '/api/tools': () => t.failNextDiscovery(),
        'the first read': () => t.dropBeforeSend(p => p.name === P + 'household.list'),
        'a later read': () => t.dropBeforeSend(p => p.name === P + 'cards.list'),
        'a 403 and the tool list after it': async () => {
          let lists = 0;
          await page.route('**/api/tools', route => ++lists === 2 ? route.abort('failed') : route.continue());
          await page.route('**/api/call', route => route.request().postDataJSON().name === P + 'household.list' ? route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"Business operation not permitted"}' }) : route.fallback());
        }
      };
      const kinds = {
        success: { says: /Moved to/, neutral: { flash: 'fills' }, normal: { flash: 'fills', flashSays: 'Moved to 1619 BROADWAY. Waiting for the plan’s decision.' } },
        refusal: { says: /will not change it until/, change: held, neutral: { alert: REFUSED }, normal: { alert: ['This fill is on hold for a pharmacist check, so the pharmacy will not change it until the pharmacist releases it.', 'on_hold'] } },
        stale: { says: /Check the refreshed details/, change: () => () => t.event('fill.hold_released', { fill_id: 'f-17', note: 'Done' }), neutral: { alert: REFUSED }, normal: { alert: ['Mendwell changed since this page last read it. Check the refreshed details, then try again.', 'stale_version'] } },
        unconfirmed: { says: /request to move|data-ref/, answer: 'lost', neutral: { alert: unsure('connection_lost'), banner: QUIET }, normal: { alert: ['Mendwell did not confirm this request; see “Waiting for Mendwell”.', 'connection_lost'], banner: 'Mendwell did not confirm the request to move the fill to 1619 BROADWAY (the connection dropped)' } }
      };
      const run = async (name, kind, id, cause) => {
        const { says, change = null, answer = null } = kinds[kind];
        await storeForm(id, id === 'f-18' ? 'st-1' : 'st-3');
        const reply = await t.holdReply(p => p.name === P + 'fills.change_store', change && change(id));
        await click('save-store');
        await reply.arrived;
        if (id === 'f-18') await elena('revoked');
        await watch(says);
        let pause = null;
        if (cause) await fail[cause]();
        else pause = await t.holdReply(p => p.name === P + 'household.list');
        await reply.release(answer);
        if (pause) {
          await pause.arrived;
          await page.waitForTimeout(150);
          const seen = await look(), status = (await $('#status').innerText()).trim();
          if (seen.alerts.length || seen.flashes.length || seen.banner || says.test(seen.all) || status !== (kind === 'success' ? 'Saved. Loading the latest state…' : 'Checking Mendwell…')) problems.push(name + ', before its check: the page shows ' + JSON.stringify([seen.alerts, seen.flashes, seen.banner, status]));
          await pause.release();
        }
        await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && !/^(Working|Checking|Saved\.)/.test(document.querySelector('#status').textContent));
        await page.waitForTimeout(150);
        await t.release();
        const shown = await page.evaluate(() => window.shownLate);
        if (shown.length && !(id === 'f-16' && !cause)) problems.push(name + ': “' + shown[0] + '” showed');
      };
      for (const kind of ['success', 'refusal', 'unconfirmed']) for (const cause of [null, ...Object.keys(fail).slice(0, kind === 'success' ? 4 : 3)]) {
        const name = 'ended access, ' + kind + ', ' + (cause ? 'the refresh fails at ' + cause : 'the refresh works'), { says, neutral } = kinds[kind];
        await start('refill');
        await run(name, kind, 'f-18', cause);
        const known = !cause || cause === 'a later read', want = { box: says, ...neutral, ...(kind === 'unconfirmed' && known ? { banner: HIDDEN } : {}) };
        problems.push(...await inspect(name, want, { first: known ? { ...want, nowhere: ELENA } : want, between: cause && (() => elena('active', 'refill', 'g-91')) }));
        if (cause && !(await t.data()).grants.some(g => g.grant_id === 'g-91' && g.status === 'active')) problems.push(name + ': access was not given again');
      }
      for (const [kind, cause] of [['success', null], ['success', '/api/tools'], ['success', 'a 403 and the tool list after it'], ['refusal', 'a later read'], ['stale', 'a later read'], ['unconfirmed', 'the first read']]) {
        const name = 'nothing removed, ' + kind + ', ' + (cause ? 'the refresh fails at ' + cause : 'the refresh works'), { says, neutral, normal } = kinds[kind];
        await start();
        await run(name, kind, 'f-16', cause);
        problems.push(...await inspect(name, normal, { first: cause ? { box: says, ...neutral } : normal }));
        if (kind === 'stale') {
          await openFill('f-16');
          await click('open-store');
          if (await $('[data-field=new-store]').inputValue() !== 'st-3') problems.push(name + ': the entry was lost');
        }
      }
      await start();
      await storeForm('f-16', 'st-3');
      await click('save-store');
      await $('[data-flash]').waitFor();
      await t.settled();
      await seed();
      await failedRefresh('cards.list');
      problems.push(...await inspect('a success, then a reset and a failed refresh', kinds.success.normal, { first: { box: /Moved to|Your change/ } }));
      await start();
      await openFill('f-16');
      await watch(/data-flow/);
      await t.failNextDiscovery();
      await click('preview-cancel');
      if (!(await happens($('.messages [role=alert]').waitFor()))) problems.push('a preview and a failed refresh: there is no message');
      await t.settled();
      await t.release();
      if ((await page.evaluate(() => window.shownLate)).length) problems.push('a preview and a failed refresh: the preview showed');
      problems.push(...await round('a preview and a failed refresh', '', { alert: REFUSED }));
      await t.refresh();
      await openFill('f-16');
      if (!(await count('article[data-fill=f-16] [data-flow=cancel]')) || await count('.messages [role=alert]')) problems.push('a preview, after a later Refresh: it is missing');
      await start('refill');
      await storeForm('f-18', 'st-1');
      const reply = await t.holdReply(p => p.name === P + 'fills.change_store');
      await click('save-store');
      await reply.arrived;
      const older = await t.holdReply(p => p.name === P + 'stores.list' && p.arguments.drug_id === 'd-warfarin-5');
      await refresh();
      await older.arrived;
      await elena('revoked');
      await watch(kinds.success.says);
      const newer = await t.holdReply(p => p.name === P + 'household.list');
      await reply.release();
      await newer.arrived;
      await older.release();
      await page.waitForTimeout(500);
      const early = await look();
      if (early.flashes.length || kinds.success.says.test(early.all)) problems.push('an older refresh that ends after the reply: the result showed');
      await newer.release();
      await $('[data-lost]').waitFor();
      await t.settled();
      await t.release();
      if ((await page.evaluate(() => window.shownLate)).length) problems.push('an older refresh that ends after the reply: the result showed for a moment');
      problems.push(...await inspect('an older refresh that ends after the reply', { nowhere: ELENA, box: kinds.success.says, flash: 'fills' }));
      for (const fails of [false, true]) {
        const name = 'a search while the result waits' + (fails ? ', and its refresh fails' : '');
        await start();
        await storeForm('f-16', 'st-3');
        const first = await t.holdReply(p => p.name === P + 'household.list');
        await click('save-store');
        await first.arrived;
        if (fails) await t.failNextDiscovery();
        const second = fails ? null : await t.holdReply(p => p.name === P + 'household.list');
        await $('.toolbar input').fill('metformin');
        if (second) await second.arrived;
        await first.release();
        await page.waitForTimeout(700);
        const waits = await look();
        if (second) {
          if (waits.flashes.length || waits.alerts.length) problems.push(name + ': the result came too early');
          await second.release();
        }
        await $('[data-flash]').waitFor();
        await t.settled();
        await t.release();
        const shown = (await look()).flashes[0] || '';
        if (fails ? shown !== MADE : !shown.startsWith('Moved to')) problems.push(name + ': it says “' + shown + '”');
        await $('.toolbar input').fill('');
        await t.settled();
        if (!(await look()).flashes[0]?.startsWith('Moved to') || await $('article[data-fill=f-16] [data-action=open-store]').isDisabled()) problems.push(name + ': the page stays locked or neutral');
      }
      return problems;
    }],
    ['lost-preview: if the reply to a preview is lost, also when Confirm previews again, the message and the status say that the change was not made', async () => {
      const problems = [], says = ['The connection dropped before Mendwell answered. ' + REFUSED[0], 'not_sent'];
      for (const failAfter of [false, true]) for (const again of [false, true]) {
        const name = (again ? 'a preview made again by Confirm' : 'a preview') + (failAfter ? ' and a failed refresh' : '');
        await start();
        await openFill('f-16');
        if (again) { await click('preview-cancel'); await $('[data-flow=cancel]').waitFor(); await t.settled(); }
        const before = await t.version();
        await t.dropBeforeSend(p => p.name === P + 'fills.cancel.preview');
        if (failAfter) await t.failNextDiscovery();
        await click(again ? 'confirm-flow' : 'preview-cancel');
        await $('.messages [role=alert]').waitFor();
        await t.settled();
        await t.release();
        problems.push(...await inspect(name, { box: /confirmed/, alert: says }, { first: { box: /confirmed/, alert: failAfter ? REFUSED : says } }));
        if (JSON.stringify(before) !== JSON.stringify(await t.version())) problems.push(name + ': something was changed');
      }
      return problems;
    }],
    ['ended-tools: if a successful tool list leaves out a read tool, or Core denies it, everything it protects goes at once and in every section, also if a read fails or an older one ends later; what another tool gives stays, and no old entry, preview or message comes back with the tool', async () => {
      const problems = [];
      const everything = Object.keys(MARKS);
      const tools = {
        'household.list': { gone: ['names', 'code', 'preview'], entries: ['', ''], next: 'grants.list', page: () => nav('household') },
        'grants.list': { gone: ['access', 'code', 'preview'], entries: ['st-2', 'st-2'], next: 'cards.list', page: () => nav('household') },
        'cards.list': { gone: ['card'], entries: ['st-2', 'st-2'], next: 'stores.list', page: () => nav('account') },
        'stores.list': { gone: ['store'], entries: ['', ''], next: 'rx.list', page: () => nav('account') },
        'rx.list': { gone: ['prescription', 'label'], entries: ['st-2', ''], next: 'fills.list', page: () => nav('prescriptions') },
        'rx.get': { gone: ['label'], entries: ['st-2', 'st-2'], next: 'fills.get', page: () => openRx('rx-6') },
        'fills.list': { gone: ['fill', 'pickup', 'pending'], entries: ['', ''], next: 'rx.get', page: () => openFill('f-20') },
        'fills.get': { gone: [], entries: ['st-2', 'st-2'], next: 'stores.list', page: () => openFill('f-20') }
      };
      await prepare();
      const before = await found();
      if (before.join() !== everything.join()) problems.push('before, the page shows only ' + before.join(', '));
      for (const [name, { gone, entries, next, page: openPage }] of Object.entries(tools)) for (const how of ['Core denies it', 'the list leaves it out and the first read fails']) {
        const label = name + ', ' + how, stays = everything.filter(x => !gone.includes(x));
        await prepare();
        await openFill('f-20');
        await click('preview-cancel');
        await refused('preview_open');
        if (how === 'Core denies it') {
          await openPage();
          await deny(name);
          const pause = await t.holdReply(p => p.name === P + next && (name !== 'fills.get' || !!p.arguments.drug_id));
          await refresh();
          if (!(await happens(pause.arrived))) problems.push(label + ': the load stopped');
          await page.waitForTimeout(100);
          problems.push(...await atOnce(label, gone));
          await pause.release();
        } else {
          await nav('home');
          await $('.toolbar input').fill('e');
          await t.idle();
          await page.waitForTimeout(300);
          await t.settled();
          await leaveOut(name);
          await cut('household.list');
          await tryAgain();
          problems.push(...await atOnce(label, gone));
          await $('.toolbar input').evaluate(n => { n.value = ''; });
        }
        await tryAgain();
        for (const when of ['', ' after another Refresh']) {
          if (when) await tryAgain();
          const shown = await found();
          if (shown.join() !== stays.join()) problems.push(label + when + ': shown ' + shown.join(', ') + '; wanted ' + stays.join(', '));
        }
        await t.release();
        await t.refresh();
        const back = await found(), wanted = everything.filter(x => x !== 'preview' || !gone.includes(x));
        if (back.join() !== wanted.join()) problems.push(label + ', given back: shown ' + back.join(', ') + '; wanted ' + wanted.join(', '));
        const kept = await entriesNow();
        if (kept.join() !== entries.join()) problems.push(label + ', given back: the entries are “' + kept.join('” and “') + '”');
        if ((await look()).alerts.length) problems.push(label + ', given back: an old refusal came back');
      }
      for (const [name, drop, gone, limited] of [
        ['the first list tool is missing', ['household.list'], ['names', 'preview'], true],
        ['the first list tool and the fills tools are missing', ['household.list', 'fills.list', 'fills.get'], ['names', 'preview', 'fill', 'pickup', 'pending'], true],
        ['every read tool is missing', ['household.list', 'grants.list', 'cards.list', 'stores.list', 'rx.list', 'rx.get', 'fills.list', 'fills.get'], everything, true],
        ['the fills tools are missing, and a later read fails', ['fills.list', 'fills.get'], ['fill', 'pickup', 'pending', 'preview'], false]
      ]) {
        await prepare();
        await seed({ data: shared(), drop: new RegExp('\\.(' + drop.map(n => n.replace('.', '\\.')).join('|') + ')$') });
        if (!limited) await cut('cards.list');
        await tryAgain();
        const stays = everything.filter(x => !gone.includes(x) && x !== 'preview' && x !== 'code');
        const shown = (await found()).filter(x => x !== 'preview' || gone.includes(x)).filter(x => x !== 'code' || gone.includes(x));
        if (shown.join() !== stays.join()) problems.push(name + ': shown ' + shown.join(', ') + '; wanted ' + stays.join(', '));
        if (limited && gone.length < everything.length && (await $('#status').innerText()).trim() !== LIMITED) problems.push(name + ': the status says “' + (await $('#status').innerText()) + '”');
        if (name === 'the first list tool is missing') {
          const own = await t.holdReply(p => p.name === P + 'stores.list' && p.arguments.drug_id === 'd-sertraline-50');
          await refresh();
          if (!(await happens(own.arrived))) problems.push(name + ': the page does not load its own data');
          await t.event('grant.changed', { grant_id: 'g-92', patient_id: 'p-4', grantor_id: 'p-4', grantee_id: 'p-2', scope: 'pickup', fill_id: 'f-15', expires_at: null, status: 'revoked' });
          const read = page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON().name === P + 'grants.list');
          await refresh();
          if (!(await happens(read))) problems.push(name + ': Refresh reads nothing while the page loads its own data');
          await own.release();
          await quietNet();
          if ((await found()).includes('pickup')) problems.push(name + ': a pickup whose access ended is still there');
        }
        await t.release();
      }
      await prepare();
      let stale = true;
      const full = await (await page.request.get(new URL('/api/tools', page.url()).href)).body();
      await seed({ data: shared(), drop: /\.household\.list$/ });
      await page.route('**/api/tools', route => { if (!stale) return route.continue(); stale = false; return route.fulfill({ status: 200, contentType: 'application/json', body: full }); });
      await tryAgain();
      const after403 = await found();
      if (stale || after403.includes('names') || !after403.includes('pickup') || (await $('#status').innerText()).trim() !== LIMITED) problems.push('the 403 comes first, and the tool list after it leaves the tool out: shown ' + after403.join(', '));
      for (const given of [false, true]) {
        const name = 'an older load that ends after the tool ended' + (given ? ' and was given back' : '');
        await prepare();
        const older = await t.holdReply(p => p.name === P + 'stores.list' && p.arguments.drug_id === 'd-sertraline-50');
        await refresh();
        await older.arrived;
        await leaveOut('fills.list');
        await cut('household.list');
        await $('.toolbar input').fill('e');
        const ended = await happens(page.waitForFunction(() => !/data-fill-id/.test(document.querySelector('#app').outerHTML)));
        if (given) {
          await page.unroute('**/api/tools');
          await t.event('fill.hold_placed', { fill_id: 'f-16', note: 'Newer' });
          const list = page.waitForResponse('**/api/tools');
          await $('.toolbar input').fill('er');
          await list;
          await page.waitForTimeout(300);
        }
        const reads = [], note = r => { if (r.url().endsWith('/api/call')) reads.push(r.postDataJSON().name.slice(P.length)); };
        page.on('request', note);
        await older.release();
        await quietNet();
        page.off('request', note);
        await $('.toolbar input').evaluate(n => { n.value = ''; });
        const late = await found();
        if (!ended || ['fill', 'pickup', 'pending'].some(x => late.includes(x)) || !reads.includes('household.list')) problems.push(name + ': shown ' + late.join(', ') + '; read again: ' + reads.join(', '));
        await t.release();
      }
      await start();
      await lost('fills.change_store', async () => { await storeForm('f-20', 'st-2'); await click('save-store'); });
      const named = /7TH AVE/.test((await look()).box);
      await leaveOut('stores.list');
      await cut('household.list');
      await tryAgain();
      if (!named) problems.push('a banner that names a store: the name is missing before');
      problems.push(...await round('a banner that names a store, then the stores tool ends', '', { box: /7TH AVE|f-20/, banner: QUIET }));
      await start();
      await storeForm('f-16', 'st-3');
      await click('save-store');
      await $('[data-flash]').waitFor();
      await t.settled();
      await deny('stores.list');
      await t.refresh();
      problems.push(...await round('a success that names a store, then Core denies the stores tool', '', { box: /Station|Moved/, flash: 'fills' }));
      await t.release();
      problems.push(...await inspect('the stores tool is given back', { box: /Station|Moved/, flash: 'fills' }));
      return problems;
    }],
    ['not-ended: a failed connection, a failed tool list or the Host’s 403 without a tool list that leaves the tool out removes nothing, not even an entry or a preview, and after such a 403 the page only says that it could not load the latest state', async () => {
      const problems = [], everything = Object.keys(MARKS);
      const NOT_LOADED = 'The page could not load Mendwell’s latest state. Press Refresh to try again.';
      const failed = route => route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"Tool discovery failed"}' });
      await prepare();
      for (const [name, cause, status] of [
        ['no connection for the tool list', () => page.route('**/api/tools', route => route.abort('failed'))],
        ['the Host’s own tool list fails', () => page.route('**/api/tools', failed)],
        ['no connection for the first read', () => cut('household.list')],
        ...['grants.list', 'cards.list', 'stores.list', 'rx.list', 'rx.get', 'fills.list', 'fills.get'].map(x => ['no connection for ' + x, () => cut(x)]),
        ['a 403 for the first read, and the tool list after it has the tool', () => forbid('household.list'), NOT_LOADED],
        ['a 403 for a later read, and the tool list after it has the tool', () => forbid('fills.list'), NOT_LOADED],
        ['a 403 for the first read, and the tool list after it fails', async () => { let n = 0; await page.route('**/api/tools', route => ++n % 2 ? route.continue() : failed(route)); await forbid('household.list'); }, NOT_LOADED],
        ['a 403 for a later read, and no connection for the tool list after it', async () => { let n = 0; await page.route('**/api/tools', route => ++n % 2 ? route.continue() : route.abort('failed')); await forbid('rx.get'); }, NOT_LOADED]
      ]) {
        await cause();
        await tryAgain();
        const says = (await $('#status').innerText()).trim(), bad = await page.evaluate(() => document.querySelector('#status').dataset.error);
        if (!bad || /permitted|allow/i.test(says) || (status && says !== status)) problems.push(name + ': the status says “' + says + '”');
        const shown = await found();
        if (shown.join() !== everything.join()) problems.push(name + ': shown ' + shown.join(', '));
        else {
          const kept = await entriesNow();
          if (kept.join() !== 'st-2,st-2') problems.push(name + ': the entries are “' + kept.join('” and “') + '”');
        }
        await t.release();
      }
      return problems;
    }],
    ['one-change: while a result waits, nothing else can be sent, also from redrawn buttons, with Retry or from another page, but typing works and the entry stays; the lock ends after a failure, a reset or a change of section; changing section during a Refresh makes nothing fail, and a refusal stays when another record is opened', async () => {
      const problems = [], stale = /Mendwell changed since/;
      const press = () => page.evaluate(() => { for (const b of document.querySelectorAll('.detail button, .messages button, #records button')) { b.disabled = false; b.click(); } });
      const openMenu = async id => { await page.evaluate(() => { for (const b of document.querySelectorAll('nav button')) b.disabled = false; }); await nav0(id); };
      const nav0 = async id => { const tab = $('nav [data-section=' + id + ']'); await tab.click(); await page.waitForTimeout(200); };
      const sent = [], note = r => { if (r.url().endsWith('/api/call')) sent.push(r.postDataJSON().name.slice(P.length)); };
      const changes = () => sent.filter(x => !/\.(list|get)$/.test(x));
      page.on('request', note);
      for (const end of ['the refresh works', 'the refresh fails', 'a reset', 'another section']) {
        const name = 'a refusal waits, ' + end;
        await start();
        await storeForm('f-20', 'st-2');
        await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Done' });
        const pause = await t.holdReply(p => p.name === P + 'cards.list');
        sent.length = 0;
        await click('save-store');
        await pause.arrived;
        await page.waitForTimeout(150);
        await press();
        if (changes().join() !== 'fills.change_store') problems.push(name + ': while it waits, it sends ' + changes().join(', '));
        if (await $('[data-field=new-store]').isDisabled()) problems.push(name + ': the form is locked');
        else await $('[data-field=new-store]').selectOption('st-3');
        if (end === 'a reset') await seed();
        if (end === 'another section') await openMenu('account');
        await pause.release(end === 'the refresh fails' ? 'lost' : null);
        await quietNet();
        await t.settled();
        await t.release();
        const seen = await look(), status = (await $('#status').innerText()).trim();
        if (/kept changing|could not open/i.test(status + seen.box)) problems.push(name + ': a false text: ' + status);
        if (end === 'another section' && seen.section !== 'account') problems.push(name + ': the page went to ' + seen.section);
        if (end === 'the refresh works' || end === 'another section') {
          if (seen.alerts.length !== 1 || !stale.test(seen.alerts[0][0])) problems.push(name + ': the refusal is ' + JSON.stringify(seen.alerts));
          await openFill('f-20');
          if (!(await count('[data-form=store]')) && await count('[data-action=open-store]')) await click('open-store');
          if (!(await count('[data-field=new-store]')) || await $('[data-field=new-store]').inputValue() !== 'st-3') problems.push(name + ': the entry was lost');
        }
        await openFill('f-16');
        if (!(await count('[data-action=preview-cancel]'))) problems.push(name + ': Cancel fill is missing');
        else {
          await click('preview-cancel');
          if (!(await happens($('[data-flow=cancel]').waitFor()))) problems.push(name + ': the page stays locked');
        }
      }
      await start();
      await lost('fills.change_store', async () => { await storeForm('f-16', 'st-3'); await click('save-store'); });
      const retry = await t.holdReply(p => p.name === P + 'cards.list');
      sent.length = 0;
      await click('retry-unknown');
      await retry.arrived;
      await press();
      await retry.release();
      await quietNet();
      await t.release();
      if (changes().join() !== 'fills.change_store') problems.push('Retry waits: it sends ' + changes().join(', '));
      const second = await look();
      if (second.banner || second.flashes.length !== 1) problems.push('Retry waits: the page shows ' + JSON.stringify([second.banner, second.flashes]));
      await start('refill');
      await elena('revoked');
      const read = await t.holdReply(p => p.name === P + 'cards.list');
      await refresh();
      await read.arrived;
      await page.waitForTimeout(200);
      await openMenu('account');
      await read.release();
      await quietNet();
      await t.release();
      if ((await look()).section !== 'account' || (await $('#status').innerText()).trim() !== 'All changes saved') problems.push('another section during a Refresh: the status says “' + (await $('#status').innerText()) + '”');
      await start();
      const reply = await t.holdReply(p => p.name === P + 'cards.list');
      await storeForm('f-16', 'st-3');
      await click('save-store');
      await reply.arrived;
      await openMenu('account');
      await reply.release();
      await quietNet();
      await t.release();
      problems.push(...await inspect('a success and another section during its refresh', { box: /could not/, flash: 'fills', flashSays: 'Moved to 1619 BROADWAY. Waiting for the plan’s decision.' }));
      for (const fails of [false, true]) {
        const name = 'a refusal' + (fails ? ' and a failed refresh' : '') + ', then another record';
        await start();
        await storeForm('f-20', 'st-2');
        await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Done' });
        if (fails) await t.failNextDiscovery();
        await click('save-store');
        await $('.messages [role=alert]').waitFor();
        await t.settled();
        await t.release();
        await openFill('f-16');
        await quietNet();
        const other = await look(), status = (await $('#status').innerText()).trim();
        if (other.alerts.length !== 1 || !/^From another page: Mendwell changed since/.test(other.alerts[0][0]) || !/^Nothing was changed/.test(status)) problems.push(name + ': it shows ' + JSON.stringify(other.alerts) + ' and “' + status + '”');
        await openFill('f-20');
        if (!/^Mendwell changed since/.test((await look()).alerts[0]?.[0] || '')) problems.push(name + ': back on its record, it shows ' + JSON.stringify((await look()).alerts));
      }
      await start();
      await storeForm('f-16', 'st-3');
      const first = await t.holdReply(p => p.name === P + 'cards.list');
      const write = await t.holdReply(p => p.name === P + 'fills.change_store');
      await click('save-store');
      await write.arrived;
      await write.release('lost');
      await first.arrived;
      const newer = await t.holdReply(p => p.name === P + 'stores.list');
      const ended = page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON().name === P + 'fills.get');
      await $('.toolbar input').fill('e');
      await newer.arrived;
      await first.release();
      await ended;
      await page.waitForTimeout(1000);
      const waits = await look(), says = (await $('#status').innerText()).trim();
      if (waits.alerts.length || waits.banner || says !== 'Checking Mendwell…') problems.push('a newer refresh: while the result waits, the page shows ' + JSON.stringify([waits.alerts, waits.banner, says]));
      await newer.release();
      await quietNet();
      await t.release();
      page.off('request', note);
      if (!/^Mendwell did not confirm the request to move/.test((await look()).banner)) problems.push('a newer refresh: the banner says “' + (await look()).banner.slice(0, 60) + '”');
      return problems;
    }],
    ['not-sent: after a 403 whose next tool list fails, no change, Confirm or Retry is sent and no late preview shows until a tool list has worked; then they work', async () => {
      const problems = [], sent = [];
      const note = r => { if (r.url().endsWith('/api/call')) sent.push(r.postDataJSON()); };
      const changes = () => sent.filter(x => !/\.(list|get|preview)$/.test(x.name)).map(x => x.name.slice(P.length)).join();
      const doubt = async () => {
        let lists = 0;
        await page.route('**/api/tools', route => ++lists % 2 ? route.continue() : route.abort('failed'));
        await forbid('household.list');
        await tryAgain();
      };
      const check = async (name, want = { alert: REFUSED }) => {
        await quietNet();
        const seen = await look(), status = (await $('#status').innerText()).trim();
        if (changes()) problems.push(name + ': it sends ' + changes());
        if (JSON.stringify(seen.alerts) !== JSON.stringify([want.alert]) || seen.flow > (want.flow || 0)) problems.push(name + ': the page shows ' + JSON.stringify([seen.alerts, seen.flow]) + ' and “' + status + '”');
      };
      page.on('request', note);
      await start();
      await storeForm('f-16', 'st-3');
      await doubt();
      sent.length = 0;
      await click('save-store');
      await check('a change');
      await t.release();
      await t.refresh();
      if (!/^The page could not check what Mendwell allows now, so nothing was sent/.test((await look()).alerts[0]?.[0] || '')) problems.push('a change, after a Refresh: ' + JSON.stringify((await look()).alerts));
      if (!(await count('[data-action=save-store]'))) problems.push('a change, after a Refresh: the form is gone');
      else {
        await click('save-store');
        await $('[data-flash]').waitFor();
        if (changes() !== 'fills.change_store') problems.push('a change, when a list has worked: it sends ' + changes());
      }
      await start();
      await openFill('f-16');
      await click('preview-cancel');
      await $('[data-flow=cancel]').waitFor();
      await t.settled();
      const before = await t.version();
      const checking = await t.holdReply(p => p.name === P + 'fills.cancel.preview');
      sent.length = 0;
      await click('confirm-flow');
      await checking.arrived;
      await doubt();
      await checking.release();
      await check('a Confirm that is still checking', { alert: REFUSED, flow: 1 });
      if (JSON.stringify(before) !== JSON.stringify(await t.version())) problems.push('a Confirm that is still checking: something was changed');
      await start();
      await lost('fills.change_store', async () => { await storeForm('f-16', 'st-3'); await click('save-store'); });
      await doubt();
      await t.release();
      sent.length = 0;
      const stored = await t.version();
      await click('retry-unknown');
      await quietNet();
      if (changes()) problems.push('Retry: it sends ' + changes());
      const banner = await look();
      if (!banner.banner || !/^The page could not check what Mendwell allows now, so the request was not sent again/.test(banner.alerts[0]?.[0] || '') || /Nothing was changed/.test(banner.box)) problems.push('Retry: the page shows ' + JSON.stringify([banner.alerts, banner.banner.slice(0, 40)]));
      await t.settled();
      if (!(await count('[data-action=retry-unknown]'))) problems.push('Retry, after a Refresh: the banner is gone');
      else {
        await click('retry-unknown');
        await $('[data-flash]').waitFor();
        if (changes() !== 'fills.change_store' || JSON.stringify(stored) !== JSON.stringify(await t.version())) problems.push('Retry, when a list has worked: it sends ' + changes());
      }
      await start('refill');
      await openFill('f-18');
      const late = await t.holdReply(p => p.name === P + 'fills.choose_cash.preview');
      await click('preview-cash');
      await late.arrived;
      await elena('revoked');
      await watch(/data-flow/);
      await doubt();
      await late.release();
      sent.length = 0;
      await check('a late preview');
      await t.release();
      if ((await page.evaluate(() => window.shownLate)).length) problems.push('a late preview: it showed');
      problems.push(...await inspect('a late preview, when a list has worked', { nowhere: ELENA, box: /cash|\$/, alert: REFUSED }, { first: { box: /cash|\$/, alert: REFUSED } }));
      page.off('request', note);
      return problems;
    }],
    ['reset-hides: a reset hides old messages at once, also during a slow Refresh, after a failed Refresh and if the next one fails; the success message comes back only with the new data', async () => {
      const problems = [];
      const messages = {
        success: [/Moved to/, async () => { await storeForm('f-16', 'st-3'); await click('save-store'); await $('[data-flash]').waitFor(); await t.settled(); }],
        refusal: [/Mendwell changed since/, async () => { await storeForm('f-20', 'st-2'); await t.event('fill.hold_released', { fill_id: 'f-17', note: 'Done' }); await click('save-store'); await refused('stale_version'); }],
        unconfirmed: [/move the fill|1619 BROADWAY|f-16/, () => lost('fills.change_store', async () => { await storeForm('f-16', 'st-3'); await click('save-store'); })]
      };
      for (const [kind, [says, make]] of Object.entries(messages)) for (const failedBefore of [false, true]) {
        const name = kind + (failedBefore ? ', after a failed Refresh' : '');
        const hidden = async when => {
          const seen = await look();
          if (says.test(seen.box)) problems.push(name + ', ' + when + ': “' + seen.box.match(says)[0] + '” is still there');
        };
        await start();
        await make();
        if (failedBefore) await failedRefresh('cards.list');
        await seed();
        const slow = await t.holdReply(p => p.name === P + 'cards.list');
        await refresh();
        await slow.arrived;
        await page.waitForTimeout(150);
        await hidden('during the Refresh');
        await slow.release('lost');
        await quietNet();
        await hidden('after it failed');
        for (const id of SECTIONS) { await nav(id); await hidden('in ' + id); }
        await t.release();
        if (kind === 'success') { await t.refresh(); await nav('fills'); if (!/^Moved to/.test((await look()).flashes[0] || '')) problems.push(name + ': it did not come back with the new data'); }
      }
      return problems;
    }],
    ['whole-preview: a preview and its confirmation code show only while the preview and confirm tools are both offered, also in Household; they go at once and do not come back', async () => {
      const problems = [], TOKEN = /data-token="|data-flow=|data-approval-token="/;
      const openGrant = async () => { await accessForm('p-1', 'view'); await $('[data-flow=grant]').waitFor(); await t.settled(); };
      const openCancel = async () => { await openFill('f-16'); await click('preview-cancel'); await $('[data-flow=cancel]').waitFor(); await t.settled(); };
      for (const [name, open, tools] of [
        ['an access preview', openGrant, ['grants.change.preview', 'grants.change.confirm']],
        ['a confirmation in Household', async () => { await openGrant(); t.confirm(await $('[data-token]').getAttribute('data-token')); await t.refresh(); await click('discard-flow'); await $('[data-approval-token]').waitFor(); }, ['grants.change.preview', 'grants.change.confirm']],
        ['a cancellation preview', openCancel, ['fills.cancel.preview', 'fills.cancel.confirm']]
      ]) for (const tool of tools) {
        const label = name + ', ' + tool;
        await start();
        await open();
        if (!TOKEN.test(await html())) problems.push(label + ': it is not there before');
        await leaveOut(tool);
        const slow = await t.holdReply(p => p.name === P + 'cards.list');
        await refresh();
        await slow.arrived;
        await page.waitForTimeout(150);
        if (TOKEN.test(await html())) problems.push(label + ': it is still there at once');
        await slow.release();
        await t.settled();
        for (const id of ['household', 'fills']) { await nav(id); if (TOKEN.test(await html())) problems.push(label + ', ' + id + ': it is still there'); }
        await t.release();
        await t.refresh();
        if (name !== 'a confirmation in Household' && /data-flow=/.test(await html())) problems.push(label + ': it came back');
      }
      return problems;
    }],
    ['message-records: a success message needs the record that it names and the tool that shows it; a change works if a list that it does not need is not offered, and Retry works without the people list; a name in a message about access and an “unanswered” refusal go when access ends', async () => {
      const problems = [], sent = [];
      const note = r => { if (r.url().endsWith('/api/call')) sent.push(r.postDataJSON().name.slice(P.length)); };
      const changes = () => sent.filter(x => !/\.(list|get)$/.test(x)).join();
      page.on('request', note);
      await start();
      await request('rx-6');
      const known = new Set((await t.data()).fills.map(f => f.fill_id));
      await leaveOut('fills.list', 'fills.get');
      sent.length = 0;
      await click('request-fill');
      await $('[data-flash]').waitFor();
      await t.settled();
      const made = (await t.data()).fills.filter(f => !known.has(f.fill_id));
      const after = await look();
      if (changes() !== 'fills.request' || made.length !== 1 || after.section !== 'prescriptions') problems.push('a new fill without the fills tools: ' + changes() + ', ' + made.length + ' new, in ' + after.section);
      problems.push(...await inspect('a new fill without the fills tools', { box: /Requested|[Ll]isinopril|review/, flash: 'prescriptions' }));
      await start();
      await request('rx-6');
      await click('request-fill');
      await $('[data-flash]').filter({ hasText: 'Requested' }).waitFor();
      await t.settled();
      await seed();
      await t.refresh();
      problems.push(...await inspect('a new fill, then a reset without it', { box: /Requested|[Ll]isinopril|review/, flash: 'fills' }));
      for (const drop of ['cards.list', 'grants.list', 'rx.list', 'rx.get', 'fills.get']) {
        await start();
        await seed({ drop: new RegExp('\\.' + drop.replace('.', '\\.') + '$') });
        await t.refresh();
        await storeForm('f-16', 'st-3');
        await click('save-store');
        await $('[data-flash]').waitFor();
        await t.settled();
        const seen = await look();
        if (seen.flashes[0] !== 'Moved to 1619 BROADWAY. Waiting for the plan’s decision.' || (await t.data()).fills.find(f => f.fill_id === 'f-16').store_id !== 'st-3') problems.push('without ' + drop + ': the page shows ' + JSON.stringify(seen.flashes));
      }
      await start();
      await lost('fills.change_store', async () => { await storeForm('f-16', 'st-3'); await click('save-store'); });
      await leaveOut('household.list');
      await forbid('household.list');
      await tryAgain();
      sent.length = 0;
      await click('retry-unknown');
      await happens($('[data-action=retry-unknown]').waitFor({ state: 'detached' }));
      await quietNet();
      const retried = await look();
      if (changes() !== 'fills.change_store' || retried.banner || JSON.stringify(retried.flashes) !== JSON.stringify([MADE])) problems.push('Retry without the people list: it sends ' + changes() + ', and the page shows ' + JSON.stringify([retried.banner, retried.flashes]));
      await t.release();
      page.off('request', note);
      await start();
      await accessForm('p-1', 'view');
      await $('[data-flow=grant]').waitFor();
      await t.settled();
      t.confirm(await $('[data-token]').getAttribute('data-token'));
      await t.refresh();
      await click('confirm-flow');
      await $('[data-flash]').filter({ hasText: 'Gave Sam Rivera view access' }).waitFor();
      await t.settled();
      for (const g of (await t.data()).grants.filter(g => g.patient_id === 'p-1' && g.grantee_id === 'p-2' && g.status === 'active')) await t.event('grant.changed', { grant_id: g.grant_id, patient_id: g.patient_id, grantor_id: g.grantor_id, grantee_id: g.grantee_id, scope: g.scope, fill_id: g.fill_id, expires_at: g.expires_at, status: 'revoked' });
      const slow = await t.holdReply(p => p.name === P + 'cards.list');
      await refresh();
      await slow.arrived;
      await page.waitForTimeout(150);
      if (/Sam/.test((await look()).box)) problems.push('a name in a message about access: it is still there during the Refresh');
      await slow.release();
      await t.settled();
      await t.release();
      problems.push(...await round('a name in a message about access', '', { box: /Sam/ }));
      await start('refill');
      await lost('fills.change_store', async () => { await storeForm('f-18', 'st-1'); await click('save-store'); });
      await openFill('f-16');
      await click('preview-cancel');
      await refused('unanswered');
      await elena('revoked');
      await failedRefresh('grants.list');
      problems.push(...await round('an “unanswered” refusal after a failed refresh', '', { nowhere: ELENA, box: /move the fill|f-18|has not answered/, banner: HIDDEN }));
      return problems;
    }],
    ['maybe-sent: if the Host answers a change with any other error after it may have been sent, the page says that it is not confirmed, never that nothing was changed, and Retry stays', async () => {
      const problems = [];
      for (const [name, reply] of [
        ['Server exited', { status: 400, contentType: 'application/json', body: '{"error":"Server exited"}' }],
        ['an unknown error', { status: 500, contentType: 'application/json', body: '{"error":"Something went wrong"}' }],
        ['an answer that is not JSON', { status: 400, contentType: 'text/html', body: '<p>Bad</p>' }]
      ]) {
        await start();
        await storeForm('f-16', 'st-3');
        await watch(/Nothing was changed|not made|nothing was (sent|done)/);
        await page.route('**/api/call', async route => { if (route.request().postDataJSON().name !== P + 'fills.change_store') return route.fallback(); await hostReply(route); return route.fulfill(reply); });
        await click('save-store');
        await quietNet();
        await t.settled();
        await t.release();
        const seen = await look(), status = (await $('#status').innerText()).trim();
        if (!/cannot be confirmed/.test(status) || !/^Mendwell did not confirm the request to move/.test(seen.banner) || !(await count('[data-action=retry-unknown]'))) problems.push(name + ': the page says “' + status + '” and “' + seen.banner.slice(0, 60) + '”');
        if ((await page.evaluate(() => window.shownLate)).length) problems.push(name + ': it said “' + (await page.evaluate(() => window.shownLate[0])) + '”');
      }
      return problems;
    }]
  ];
}

async function privacy(t) {
  t.allowConsole(/net::ERR_FAILED/);
  t.allowConsole(/status of (400|403|500)/);
  await t.open('[data-fill-id]');
  await t.settled();
  for (const [name, run] of privacyChecks(t)) {
    const problems = await run();
    t.check(name + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 5).join('; ') + ')' : ''), problems.length === 0);
  }
}

module.exports = { privacy, privacyChecks };
