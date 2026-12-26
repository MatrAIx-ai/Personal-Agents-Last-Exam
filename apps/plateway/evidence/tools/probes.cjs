'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { createRecorder } = require('./recorder.cjs');

const PREVIEW = 'plateway.checkout.preview';
const PREVIEW_ARGS = { address_id: 'a-1', card_id: 'c-1', when: { mode: 'asap' }, tip_cents: 0 };
const ADD = 'plateway.cart.add_item';
const ELOTE = { item_id: 'mi-23', option_ids: [], quantity: 1 };
const NO_FLAVOR = { item_id: 'mi-441', option_ids: [], quantity: 1 };
const GET_ORDER = 'plateway.orders.get';
const DISCOVERY = 'GET /api/tools';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const pageCall = (page, name, args) => page.evaluate(async ({ name, args }) => {
  const { csrf } = await (await fetch('/session')).json();
  const r = await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf }, body: JSON.stringify({ name, arguments: args }) });
  try { return { http: r.status, body: await r.json() }; } catch { return { http: r.status, body: null }; }
}, { name, args }).catch(() => null);

const settled = page => page.waitForFunction(() => { const s = document.getElementById('status'); return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (s.textContent === 'All changes saved' || s.dataset.error === 'true'); });

const firstLine = e => String(e && e.message || e).split('\n')[0];

async function closeEach(steps) {
  const problems = [];
  for (const [what, fn] of steps) {
    try {
      const left = await fn();
      if (Array.isArray(left)) problems.push(...left.map(x => what + ': ' + x));
    } catch (e) { problems.push(what + ': ' + firstLine(e)); }
  }
  return problems;
}

function resources() {
  const servers = [], routes = [];
  const unroute = async r => {
    if (r.removed) return;
    await r.page.unroute(r.url, r.handler);
    const before = r.hits;
    const reply = await pageCall(r.page, 'plateway.account.get', {});
    if (r.hits !== before) throw Error('the route ' + r.url + ' still intercepts requests after unroute');
    if (reply?.http !== 200) throw Error('the request sent after removing the route ' + r.url + ' did not get HTTP 200');
    r.removed = true;
  };
  return {
    servers, routes, unroute,
    async server(handler) {
      const s = http.createServer(handler);
      servers.push(s);
      await new Promise(resolve => s.listen(0, '127.0.0.1', resolve));
      return s;
    },
    async route(page, url, handler) {
      const r = { page, url, hits: 0, removed: false };
      r.handler = route => { r.hits += 1; return handler(route); };
      await page.route(url, r.handler);
      routes.push(r);
      return r;
    },
    async close() {
      const problems = [];
      for (const r of [...routes].reverse()) {
        if (r.removed) continue;
        if (r.page.isClosed()) { problems.push('the page closed before the route ' + r.url + ' was removed'); continue; }
        try { await unroute(r); } catch (e) { problems.push('removing the route ' + r.url + ' failed: ' + firstLine(e)); }
      }
      for (const s of servers) {
        if (s.listening) {
          if (s.closeAllConnections) s.closeAllConnections();
          try { await new Promise((resolve, reject) => s.close(e => e ? reject(e) : resolve())); } catch (e) { problems.push('closing an HTTP server failed: ' + firstLine(e)); }
        }
        if (s.listening) problems.push('an HTTP server is still listening');
      }
      return problems;
    }
  };
}

const barrier = (names, ms = 5000) => {
  const state = { arrived: 0, distinct: new Set(), released: false, timedOut: false };
  let release, timer = null;
  const gate = new Promise(resolve => { release = resolve; });
  const handler = async route => {
    let name = null;
    try { name = route.request().postDataJSON().name; } catch { name = null; }
    if (!names.includes(name)) { await route.continue().catch(() => {}); return; }
    if (state.released || state.timedOut) { await route.abort('failed').catch(() => {}); return; }
    state.arrived += 1;
    state.distinct.add(name);
    if (state.distinct.size === names.length) { state.released = true; clearTimeout(timer); release(true); }
    else if (!timer) timer = setTimeout(() => { state.timedOut = true; release(false); }, ms);
    if (await gate) await route.continue().catch(() => {});
    else await route.abort('failed').catch(() => {});
  };
  return { handler, state };
};
const together = gate => assert.ok(gate.state.released && !gate.state.timedOut && gate.state.arrived === 2 && gate.state.distinct.size === 2, 'The two calls did not both reach the barrier before either was released');
const overlapped = (a, b) => Math.max(a.dispatchedAt, b.dispatchedAt) < Math.min(a.closedAt, b.closedAt);

const delays = list => {
  const queue = [...list];
  return async route => {
    let name = null;
    try { name = route.request().postDataJSON().name; } catch { name = null; }
    if (name === PREVIEW && queue.length) await sleep(queue.shift());
    await route.continue().catch(() => {});
  };
};

const requestName = request => request.method() === 'GET' ? 'GET ' + new URL(request.url()).pathname : request.postDataJSON().name;
const hostError = route => route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Injected Host error' }) });
const inject = async ({ page, res }, request, { send = false, wait = null, end = route => route.abort('failed') } = {}) => {
  let taken = false, forwarded = null, caught = null;
  await res.route(page, '**/api/*', async route => {
    if (taken || requestName(route.request()) !== request) return route.fallback();
    taken = true;
    await wait;
    if (send) forwarded = await (await route.fetch(send === true ? {} : send)).json();
    caught = route.request();
    await end(route);
  });
  return { forwarded: () => forwarded, intercepted: () => caught };
};
const declared = (request, point, outcome, injected) => ({ key: 'probe:' + request + '#1', request, point, outcome, ...injected });

const brokenReply = (req, res) => {
  req.resume();
  req.on('end', () => {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '500' });
    res.write('{"status":');
    setTimeout(() => res.socket.destroy(), 100);
  });
};

async function stops(fn, expected) {
  let message = null;
  try { await fn(); } catch (e) { message = String(e.message).split('\n')[0]; }
  assert.equal(message, expected, 'A recorder probe did not stop with the expected message');
  return message;
}

const find = (R, label, owner) => R.records().filter(r => r.label === label && (!owner || r.owner.label === owner));
const one = (R, label, owner) => { const list = find(R, label, owner); assert.equal(list.length, 1, 'Expected exactly one ' + label + (owner ? ' in ' + owner : '') + ', found ' + list.length); return list[0]; };
const nothing = () => {};
const untilDispatched = async (R, label, count) => { for (let i = 0; find(R, label).length < count; i++) { if (i > 400) throw Error('A probe request was never dispatched'); await sleep(10); } };

const AFTER_LAST = 'dispatched after the last sequence closed';
const RATE = 'plateway.orders.rate';
const truthy = async () => true;
const addArgs = async (R, id, item = ELOTE) => ({ ...item, expected_version: await R.version(), request_id: 'probe-' + id });
const addItem = async ({ page, R }, id, item) => pageCall(page, ADD, await addArgs(R, id, item));
const recordStep = async R => { let kept = null; await R.step({ check: truthy, record: x => { kept = x; } }); return kept; };
const DROPPED = ', started in probe step 1, failed before any reply: net::ERR_FAILED';
const ADD_DROPPED = ADD + ' (page write)' + DROPPED;
const ADD_1 = 'declared failure probe:plateway.cart.add_item#1 ';
const DISAGREES = ', but the App\'s records of its request_id do not agree';
const REPEATED = ADD_1 + 'cannot be checked: the App keeps no record of a repeated request';
const restart = async ({ R }, tool, args, shown) => assert.equal((await R.management(tool, args, shown, r => ({ status: r.status }))).status, 'ready');
const summary = failures => failures.map(f => ({ ...f, forwarded: f.forwarded && f.forwarded.status }));

const PROBES = [
  {
    probe: 'outside-step page read',
    does: 'After a sequence closes and before the next one begins, the page sends plateway.account.get',
    run: async ({ page, R }) => {
      await R.begin('probe');
      await R.closeSequence();
      await pageCall(page, 'plateway.account.get', {});
      await R.quiet();
      const stopped_with = await stops(async () => R.verify(), 'Recorder error: plateway.account.get (page read) dispatched with no active step (after sequence probe closed)');
      one(R, 'plateway.account.get (page read)', 'no active step');
      return { stopped_with };
    }
  },
  {
    probe: 'outside-step second-Agent call',
    does: 'After a sequence closes and before the next one begins, the second Agent client calls plateway.restaurants.search',
    run: async ({ R }) => {
      await R.begin('probe');
      await R.closeSequence();
      const stopped_with = await stops(() => R.agentRead('plateway.restaurants.search', { address_id: 'a-1' }), 'Recorder error: plateway.restaurants.search (second Agent read) dispatched with no active step (after sequence probe closed)');
      const rec = one(R, 'plateway.restaurants.search (second Agent read)', 'no active step');
      assert.deepEqual([rec.terminal, rec.outcomes], ['not sent', 0]);
      return { stopped_with, sent: false };
    }
  },
  {
    probe: 'refusal caught after the last sequence',
    does: 'After the last sequence closes the page sends plateway.account.get, then an Infra read is refused and the caller catches the refusal; the teardown check must still report both',
    run: async ({ page, R }) => {
      await R.begin('probe');
      await R.finish();
      await pageCall(page, 'plateway.account.get', {});
      await R.quiet();
      const both = 'Recorder error: env.snapshot (Infra inspector read) ' + AFTER_LAST + '; plateway.account.get (page read) ' + AFTER_LAST;
      let caught = null;
      try { await R.version(); } catch (e) { caught = firstLine(e); }
      assert.equal(caught, both);
      const stopped_with = await stops(async () => R.verify(), both);
      assert.deepEqual(R.leftovers().slice().sort(), ['env.snapshot (Infra inspector read) ' + AFTER_LAST, 'plateway.account.get (page read) ' + AFTER_LAST]);
      return { stopped_with, caught_by_the_caller: true, still_reported_at_teardown: 2 };
    }
  },
  {
    probe: 'forced call concurrent with a preview',
    does: 'A route holds a preview and a forced plateway.orders.rate call until both are in flight; inside a step both are recorded once each, and after the next step is frozen both stop the script',
    run: async ({ page, R, res }) => {
      await R.begin('probe');
      const v = await R.version();
      const forcedArgs = k => ({ order_id: 'o-10', stars: 5, expected_version: v, request_id: 'probe-forced-' + k });
      const gate = barrier([PREVIEW, RATE]);
      const held = await res.route(page, '**/api/call', gate.handler);
      await Promise.allSettled([pageCall(page, PREVIEW, PREVIEW_ARGS), R.forced(RATE, forcedArgs(1))]);
      together(gate);
      let kept = null;
      await R.step({ check: truthy, record: x => { kept = x; } });
      const first = [one(R, PREVIEW + ' (page preview)', 'probe step 1'), one(R, RATE + ' (forced call)', 'probe step 1')];
      assert.ok(overlapped(...first), 'The preview and the forced call were not in flight at the same time');
      assert.deepEqual(kept.calls.map(c => c.kind).sort(), ['forced call', 'preview']);
      await res.unroute(held);
      const gate2 = barrier([PREVIEW, RATE]);
      await res.route(page, '**/api/call', gate2.handler);
      const stopped_with = await stops(() => R.step({ check: truthy, capture: () => Promise.allSettled([pageCall(page, PREVIEW, PREVIEW_ARGS), R.forced(RATE, forcedArgs(2))]) }),
        'Recorder error: plateway.checkout.preview (page preview) dispatched after probe step 2 was frozen; plateway.orders.rate (forced call) dispatched after probe step 2 was frozen');
      await R.quiet();
      together(gate2);
      const second = [one(R, PREVIEW + ' (page preview)', 'probe step 2'), one(R, RATE + ' (forced call)', 'probe step 2')];
      assert.ok(overlapped(...second), 'The two calls after the freeze were not in flight at the same time');
      return { stopped_with, held_until_both_arrived: true, in_flight_together: true, recorded_in_open_step: ['forced call', 'preview'] };
    }
  },
  {
    probe: 'forced token moved to another call',
    does: 'The page moves the header token issued for a forced plateway.orders.rate call onto a preview, so the rating leaves without it',
    run: async ({ page, R }) => {
      await R.begin('probe');
      await page.evaluate(() => {
        const original = window.fetch;
        let stolen = null;
        window.fetch = (url, init = {}) => {
          const headers = { ...(init.headers || {}) };
          let name = null;
          try { name = JSON.parse(init.body).name; } catch { name = null; }
          if (headers['X-Evidence-Forced'] && name === 'plateway.orders.rate') { stolen = headers['X-Evidence-Forced']; delete headers['X-Evidence-Forced']; return original(url, { ...init, headers }); }
          if (stolen && name === 'plateway.checkout.preview') { headers['X-Evidence-Forced'] = stolen; stolen = null; return original(url, { ...init, headers }); }
          return original(url, init);
        };
      });
      const v = await R.version();
      await R.forced(RATE, { order_id: 'o-10', stars: 4, expected_version: v, request_id: 'probe-moved' });
      await pageCall(page, PREVIEW, PREVIEW_ARGS);
      await R.quiet();
      const stopped_with = await stops(async () => R.verify(), 'Recorder error: the forced call plateway.orders.rate was not seen leaving the page; the forced-call token probe-1 was sent with plateway.checkout.preview and other arguments than the plateway.orders.rate call it was issued for');
      one(R, RATE + ' (page write)', 'probe step 1');
      one(R, PREVIEW + ' (page preview)', 'probe step 1');
      assert.equal(R.records().filter(r => r.label.endsWith('(forced call)')).length, 0);
      return { stopped_with, classified_as_forced: 0 };
    }
  },
  {
    probe: 'state change between the check and the freeze',
    does: 'The page commits plateway.cart.add_item while the step\'s check runs',
    run: async ({ page, R }) => {
      await R.begin('probe');
      const v = await R.version();
      let recorded = false;
      const stopped_with = await stops(() => R.step({ check: async () => { await pageCall(page, 'plateway.cart.add_item', { item_id: 'mi-23', option_ids: [], quantity: 1, expected_version: v, request_id: 'probe-during-check' }); return true; }, record: () => { recorded = true; } }),
        'Recorder error: probe step 1: the App\'s version changed between the step\'s check and its freeze');
      assert.equal(one(R, 'plateway.cart.add_item (page write)', 'probe step 1').entry.result.status, 'committed');
      assert.equal(recorded, false);
      return { stopped_with, step_recorded: false };
    }
  },
  {
    probe: 'write during the step\'s preparation',
    does: 'After the step is frozen and while it waits before the screenshot, the page sends plateway.cart.add_item',
    run: async ({ page, R }) => {
      await R.begin('probe');
      const v = await R.version();
      let recorded = false;
      const stopped_with = await stops(() => R.step({ check: truthy, prepare: async () => { await page.waitForTimeout(100); await pageCall(page, 'plateway.cart.add_item', { item_id: 'mi-23', option_ids: [], quantity: 1, expected_version: v, request_id: 'probe-during-prepare' }); }, record: () => { recorded = true; } }),
        'Recorder error: plateway.cart.add_item (page write) dispatched after probe step 1 was frozen');
      assert.equal(recorded, false);
      return { stopped_with, step_recorded: false };
    }
  },
  {
    probe: 'write after the screenshot',
    does: 'Right after the step\'s screenshot the page sends plateway.cart.add_item',
    run: async ({ page, R, shots }) => {
      await R.begin('probe');
      const v = await R.version();
      let kept = null;
      const stopped_with = await stops(() => R.step({ check: truthy, record: x => { kept = x; }, capture: async () => {
        await page.screenshot({ path: path.join(shots, 'probe.png') });
        await pageCall(page, 'plateway.cart.add_item', { item_id: 'mi-23', option_ids: [], quantity: 1, expected_version: v, request_id: 'probe-late-write' });
      } }), 'Recorder error: plateway.cart.add_item (page write) dispatched after probe step 1 was frozen');
      assert.ok(!kept.calls.some(c => c.kind === 'write'), 'The late write counted toward the step');
      assert.deepEqual(kept.version, v, 'The step version moved with the late write');
      assert.equal(one(R, 'plateway.cart.add_item (page write)').terminal, 'reply');
      return { stopped_with, frozen_write_set: kept.calls.length, frozen_version_kept: true };
    }
  },
  {
    probe: 'duplicate terminal event',
    does: 'A preview finishes and its requestfinished event is delivered a second time',
    run: async ({ page, R }) => {
      await R.begin('probe');
      const [req] = await Promise.all([page.waitForRequest(r => r.url().endsWith('/api/call') && r.postDataJSON().name === PREVIEW), pageCall(page, PREVIEW, PREVIEW_ARGS)]);
      await R.quiet();
      page.emit('requestfinished', req);
      const stopped_with = await stops(() => R.step({ check: truthy }), 'Recorder error: plateway.checkout.preview (page preview), started in probe step 1, received a second terminal outcome (reply after reply)');
      const rec = one(R, PREVIEW + ' (page preview)');
      assert.deepEqual([rec.outcomes, rec.terminal], [2, 'reply']);
      return { stopped_with, outcomes_seen: 2, kept_outcome: 'reply' };
    }
  },
  {
    probe: 'failure after headers',
    does: 'A preview is answered with HTTP 200 headers and the start of a JSON body, then the connection closes',
    run: async ({ page, R, res }) => {
      await R.begin('probe');
      const server = await res.server(brokenReply);
      await res.route(page, '**/api/call', route => route.continue({ url: 'http://127.0.0.1:' + server.address().port + '/api/call' }).catch(() => {}));
      await pageCall(page, PREVIEW, PREVIEW_ARGS);
      await R.quiet();
      await sleep(300);
      const stopped_with = await stops(() => R.step({ check: truthy }), 'Recorder error: plateway.checkout.preview (page preview), started in probe step 1, failed after its headers (HTTP 200): net::ERR_CONTENT_LENGTH_MISMATCH');
      const rec = one(R, PREVIEW + ' (page preview)');
      assert.equal(rec.outcomes, 1, 'The failed request received more than one terminal outcome');
      assert.deepEqual({ http: rec.entry.http, result: rec.entry.result, failure: rec.entry.failure }, { http: 200, result: null, failure: 'net::ERR_CONTENT_LENGTH_MISMATCH' });
      return { stopped_with, outcomes_seen: 1, recorded: { http: 200, result: null, failure: 'net::ERR_CONTENT_LENGTH_MISMATCH' } };
    }
  },
  {
    probe: 'request during sealing',
    does: 'A preview delayed 600 ms is sent during the capture, and a second one delayed 1200 ms is sent 150 ms into sealing',
    run: async ({ page, R, res }) => {
      await R.begin('probe');
      await res.route(page, '**/api/call', delays([600, 1200]));
      let second = null;
      const label = PREVIEW + ' (page preview)';
      const stopped_with = await stops(() => R.step({ check: truthy, capture: async () => {
        pageCall(page, PREVIEW, PREVIEW_ARGS);
        await untilDispatched(R, label, 1);
        setTimeout(() => { second = pageCall(page, PREVIEW, PREVIEW_ARGS); }, 150);
      } }), 'Recorder error: plateway.checkout.preview (page preview) dispatched after probe step 1 was frozen; plateway.checkout.preview (page preview) dispatched while probe step 1 was being sealed');
      const both = find(R, label, 'probe step 1');
      assert.equal(both.length, 2);
      assert.ok(both.every(r => r.terminal === 'reply' && r.closed), 'Sealing ended before both replies were in');
      await second;
      return { stopped_with, replies_in_before_sealed: 2 };
    }
  },
  {
    probe: 'call after the last sequence',
    does: 'Inside a step the second Agent client empties the cart, adds one Elote and asks for a checkout preview; after the last sequence closes the page sends the same preview, which succeeds',
    run: async ({ page, R }) => {
      await R.begin('probe');
      for (const line of (await R.agentRead('plateway.cart.get', {})).lines) await R.agentWrite('plateway.cart.remove_item', { line_id: line.id });
      assert.equal((await R.agentWrite('plateway.cart.add_item', { item_id: 'mi-23', option_ids: [], quantity: 1 })).status, 'committed');
      let expected = null;
      await R.step({ check: async () => { expected = await R.agentRead(PREVIEW, PREVIEW_ARGS); return true; } });
      assert.equal(expected.status, 'ok', 'The preview the probe compares against is not a real one');
      assert.ok(expected.token && expected.total_cents > 0 && expected.lines.length === 1, 'The preview the probe compares against is not a real one');
      await R.finish();
      await pageCall(page, PREVIEW, PREVIEW_ARGS);
      await R.quiet();
      const stopped_with = await stops(async () => R.verify(), 'Recorder error: plateway.checkout.preview (page preview) ' + AFTER_LAST);
      const rec = one(R, PREVIEW + ' (page preview)', 'no active step');
      assert.equal(rec.entry.result.status, 'ok');
      assert.deepEqual({ http: rec.entry.http, result: rec.entry.result }, { http: 200, result: expected }, 'The recorded reply is not the App\'s exact answer');
      return { stopped_with, recorded_reply: 'HTTP 200, status ok with a token and a total for one Elote, identical to the App\'s answer to the same preview through the second Agent client' };
    }
  },
  {
    probe: 'second Agent close fails once',
    does: 'Closing the second Agent client fails the first time; the caller catches the failure, later checks must still report it, and a second close must reach the same client',
    agentClient: Base => class extends Base { async close() { if (!this.failedOnce) { this.failedOnce = true; throw Error('injected close failure'); } return super.close(); } },
    run: async ({ R }) => {
      await R.begin('probe');
      await R.agentRead('plateway.restaurants.search', { address_id: 'a-1' });
      await R.step({ check: truthy });
      await R.finish();
      const message = 'Recorder error: closing the second Agent client failed: injected close failure';
      let caught = null;
      try { await R.close(); } catch (e) { caught = firstLine(e); }
      assert.equal(caught, message);
      const stopped_with = await stops(async () => R.verify(), message);
      assert.deepEqual(R.leftovers(), ['closing the second Agent client failed: injected close failure']);
      assert.equal(R.agentClosed(), false);
      await R.close();
      assert.equal(R.agentClosed(), true, 'A second close did not reach the client');
      return { stopped_with, still_reported_after_the_catch: true, closed_on_retry: true };
    }
  },
  {
    probe: 'cleanup after a failed step',
    does: 'The cleanup used by every probe and by the probe suite runs three steps; the first throws and the third reports something left open',
    run: async () => {
      const ran = [];
      const problems = await closeEach([['first', async () => { ran.push('first'); throw Error('injected failure'); }], ['second', async () => { ran.push('second'); }], ['third', async () => { ran.push('third'); return ['left open']; }]]);
      assert.deepEqual(ran, ['first', 'second', 'third'], 'A cleanup step was skipped after an earlier one failed');
      assert.deepEqual(problems, ['first: injected failure', 'third: left open']);
      return { stopped_with: 'Cleanup problems: ' + problems.join('; '), steps_attempted: ran.length };
    }
  },
  {
    probe: 'barrier waits for both distinct calls',
    does: 'Two previews reach the overlap barrier first; it must stay closed until the forced plateway.orders.rate call arrives',
    run: async ({ page, R, res }) => {
      await R.begin('probe');
      const v = await R.version();
      const gate = barrier([PREVIEW, RATE]);
      await res.route(page, '**/api/call', gate.handler);
      const previews = [pageCall(page, PREVIEW, PREVIEW_ARGS), pageCall(page, PREVIEW, PREVIEW_ARGS)];
      for (let i = 0; gate.state.arrived < 2; i++) { if (i > 400) throw Error('The two previews never reached the barrier'); await sleep(10); }
      await sleep(200);
      assert.deepEqual([gate.state.released, gate.state.distinct.size], [false, 1], 'Two previews opened the barrier without the rating call');
      await Promise.allSettled([...previews, R.forced(RATE, { order_id: 'o-10', stars: 5, expected_version: v, request_id: 'probe-gate' })]);
      assert.deepEqual([gate.state.released, gate.state.timedOut, gate.state.distinct.size], [true, false, 2]);
      await R.step({ check: truthy });
      return { stopped_with: 'The barrier stayed closed with two previews held, and opened when the rating call arrived', held_before_the_rating: 2 };
    }
  },
  {
    probe: 'late reply',
    does: 'A preview is delayed 1500 ms and the step allows 300 ms for outstanding replies',
    run: async ({ page, R, res }) => {
      await R.begin('probe');
      await res.route(page, '**/api/call', delays([1500]));
      const sent = pageCall(page, PREVIEW, PREVIEW_ARGS);
      await untilDispatched(R, PREVIEW + ' (page preview)', 1);
      const stopped_with = await stops(() => R.step({ check: truthy, limit: 300 }), 'Recorder error: still outstanding after 300 ms: plateway.checkout.preview (page preview), started in probe step 1');
      await sent;
      await R.quiet();
      const rec = one(R, PREVIEW + ' (page preview)');
      assert.ok(rec.terminal === 'reply' && rec.entry.http === 200 && rec.owner.label === 'probe step 1', 'The late reply was not recorded under its request');
      return { stopped_with, reply_recorded_under_its_request: true };
    }
  },
  {
    probe: 'second-Agent call after the screenshot',
    does: 'Right after the step\'s screenshot the second Agent client calls plateway.restaurants.search',
    run: async ({ page, R, shots }) => {
      await R.begin('probe');
      const stopped_with = await stops(() => R.step({ check: truthy, capture: async () => {
        await page.screenshot({ path: path.join(shots, 'probe.png') });
        await R.agentRead('plateway.restaurants.search', { address_id: 'a-1' });
      } }), 'Recorder error: plateway.restaurants.search (second Agent read) dispatched after probe step 1 was frozen');
      assert.equal(one(R, 'plateway.restaurants.search (second Agent read)').terminal, 'not sent');
      return { stopped_with, sent: false };
    }
  },
  {
    probe: 'undeclared failure',
    does: 'A plateway.cart.add_item call from the page is dropped before it is sent, and no failure is declared',
    run: async t => {
      await t.R.begin('probe');
      await inject(t, ADD);
      await addItem(t, 'undeclared');
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: ' + ADD_DROPPED) };
    }
  },
  {
    probe: 'declared failure that does not happen',
    does: 'A failure of plateway.cart.add_item is declared, but the page only sends plateway.account.get, which succeeds; closing the sequence after the stop reports the same single error',
    run: async t => {
      await t.R.begin('probe');
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', await inject(t, ADD))]);
      assert.equal((await pageCall(t.page, 'plateway.account.get', {})).http, 200);
      const missing = 'Recorder error: declared failure probe:plateway.cart.add_item#1 did not happen';
      const stopped_with = await stops(() => recordStep(t.R), missing);
      await stops(() => t.R.finish(), missing);
      return { stopped_with, reported: 1 };
    }
  },
  {
    probe: 'second failure of the same request',
    does: 'One failure of plateway.cart.add_item is declared; the page sends the call, sends it again with the same arguments and request ID, and both are dropped; the declaration always points to the latest dropped request, but it can match only one',
    run: async ({ page, R, res }) => {
      await R.begin('probe');
      const dropped = [];
      await res.route(page, '**/api/call', async route => {
        if (requestName(route.request()) !== ADD) return route.fallback();
        dropped.push(route.request());
        await route.abort('failed');
      });
      R.expectFailures([declared(ADD, 'before-send', 'not sent', { forwarded: () => null, intercepted: () => dropped.at(-1) ?? null })]);
      const args = { ...ELOTE, expected_version: await R.version(), request_id: 'probe-second-failure' };
      await pageCall(page, ADD, args);
      await pageCall(page, ADD, args);
      const stopped_with = await stops(() => recordStep(R), 'Recorder error: ' + ADD_DROPPED);
      assert.deepEqual([dropped.length, dropped[0] === dropped[1], dropped[0].postData() === dropped[1].postData()], [2, false, true], 'The page did not send two identical requests');
      assert.deepEqual(find(R, ADD + ' (page write)').map(r => r.terminal), ['failure', 'failure']);
      return { stopped_with, identical_requests: 2, reported: 1 };
    }
  },
  {
    probe: 'second failure event of a declared failure',
    does: 'A declared failure happens, and its requestfailed event is delivered a second time',
    run: async t => {
      await t.R.begin('probe');
      const drop = await inject(t, ADD);
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', drop)]);
      await addItem(t, 'second-event');
      await t.R.quiet();
      t.page.emit('requestfailed', drop.intercepted());
      const stopped_with = await stops(() => recordStep(t.R), 'Recorder error: plateway.cart.add_item (page write), started in probe step 1, received a second terminal outcome (failure after failure)');
      return { stopped_with, outcomes_seen: one(t.R, ADD + ' (page write)').outcomes };
    }
  },
  {
    probe: 'declared failure at another point',
    does: 'A lost connection after the commit of plateway.cart.add_item is declared, but after the commit the page gets HTTP 400',
    run: async t => {
      await t.R.begin('probe');
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', await inject(t, ADD, { send: true, end: hostError }))]);
      await addItem(t, 'other-point');
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: declared failure probe:plateway.cart.add_item#1 expected after-commit, saw host-error') };
    }
  },
  {
    probe: 'declared failure with another outcome',
    does: 'A lost reply to plateway.cart.add_item is declared as a refusal for a sold-out dish, but the App refused the call for a missing option',
    run: async t => {
      await t.R.begin('probe');
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:item_unavailable', await inject(t, ADD, { send: true }))]);
      await addItem(t, 'other-outcome', NO_FLAVOR);
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: declared failure probe:plateway.cart.add_item#1 expected refused:item_unavailable, saw refused:invalid_option') };
    }
  },
  {
    probe: 'declared failure of another request',
    does: 'The loss of a plateway.cart.remove_item call before it is sent is declared, but a plateway.cart.add_item call loses its reply after the commit',
    run: async t => {
      await t.R.begin('probe');
      t.R.expectFailures([declared('plateway.cart.remove_item', 'before-send', 'not sent', await inject(t, ADD, { send: true }))]);
      await addItem(t, 'other-request');
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: declared failure probe:plateway.cart.remove_item#1 expected plateway.cart.remove_item and before-send and not sent, saw plateway.cart.add_item and after-commit and committed') };
    }
  },
  {
    probe: 'declared failures at points that cannot be declared',
    does: 'Two requests are declared as lost before they are sent, but a preview gets HTTP 200 headers and then the connection closes, and plateway.orders.get loses its successful reply',
    run: async t => {
      await t.R.begin('probe');
      const server = await t.res.server(brokenReply);
      const cut = await inject(t, PREVIEW, { end: route => route.continue({ url: 'http://127.0.0.1:' + server.address().port + '/api/call' }) }), lost = await inject(t, GET_ORDER, { send: true });
      t.R.expectFailures([declared(PREVIEW, 'before-send', 'not sent', cut), declared(GET_ORDER, 'before-send', 'not sent', lost)]);
      await pageCall(t.page, PREVIEW, PREVIEW_ARGS);
      await pageCall(t.page, GET_ORDER, { order_id: 'o-10' });
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: declared failure probe:plateway.checkout.preview#1 expected before-send and not sent, saw after-headers and none; declared failure probe:plateway.orders.get#1 expected before-send and not sent, saw after-reply and none') };
    }
  },
  {
    probe: 'undeclared host error',
    does: 'Nothing is declared; the Host refuses env.snapshot from the page with HTTP 403, and plateway.cart.add_item is answered with HTTP 400 after the commit; a forced call in the same step also gets HTTP 403, which is allowed',
    run: async t => {
      await t.R.begin('probe');
      await inject(t, ADD, { send: true, end: hostError });
      const answers = [await pageCall(t.page, 'env.snapshot', {}), await addItem(t, 'host-error'), await t.R.forced('env.snapshot', {})];
      assert.deepEqual(answers.map(a => a.http), [403, 400, 403]);
      const stopped_with = await stops(() => recordStep(t.R), 'Recorder error: env.snapshot (page read), started in probe step 1, was answered with HTTP 403; plateway.cart.add_item (page write), started in probe step 1, was answered with HTTP 400');
      assert.equal(one(t.R, 'env.snapshot (forced call)', 'probe step 1').entry.http, 403);
      return { stopped_with, forced_call_allowed: true };
    }
  },
  ...[
    ['reads', GET_ORDER, 'plateway.orders.get (page read)', async () => ({ order_id: 'o-10' })],
    ['writes', ADD, 'plateway.cart.add_item (page write)', async R => ({ ...ELOTE, expected_version: await R.version(), request_id: 'probe-identical' })]
  ].map(([what, name, label, argumentsOf]) => ({
    probe: 'failure declared for the first of two identical ' + what,
    does: 'The page sends ' + name + ' twice with the same arguments; the first request, whose failure is declared, succeeds, and the second one is dropped',
    run: async ({ page, R, res }) => {
      await R.begin('probe');
      const seen = [], args = await argumentsOf(R);
      await res.route(page, '**/api/call', async route => {
        if (requestName(route.request()) !== name || seen.push(route.request()) === 1) return route.fallback();
        await route.abort('failed');
      });
      R.expectFailures([declared(name, 'before-send', 'not sent', { forwarded: () => null, intercepted: () => seen[0] ?? null })]);
      const replies = [await pageCall(page, name, args), await pageCall(page, name, args)];
      assert.deepEqual([replies[0].http, replies[1]], [200, null]);
      const stopped_with = await stops(() => recordStep(R), 'Recorder error: declared failure probe:' + name + '#1 did not happen; ' + label + DROPPED);
      assert.deepEqual([seen.length, seen[0] === seen[1], seen[0].postData() === seen[1].postData()], [2, false, true], 'The page did not send two identical requests');
      return { stopped_with, identical_requests: 2 };
    }
  })),
  {
    probe: 'failure declared after its request was sent',
    does: 'A plateway.cart.add_item request is held in the browser while its failure is declared, and is then dropped',
    run: async t => {
      await t.R.begin('probe');
      let release;
      const drop = await inject(t, ADD, { wait: new Promise(resolve => { release = resolve; }) });
      const sent = addItem(t, 'declared-late');
      await untilDispatched(t.R, ADD + ' (page write)', 1);
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', drop)]);
      release();
      await sent;
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: declared failure probe:plateway.cart.add_item#1 did not happen; ' + ADD_DROPPED) };
    }
  },
  {
    probe: 'two failures declared for one request',
    does: 'Two declared failures point to the same dropped plateway.cart.add_item request, which can match only one of them',
    run: async t => {
      await t.R.begin('probe');
      const failure = declared(ADD, 'before-send', 'not sent', await inject(t, ADD));
      t.R.expectFailures([failure, { ...failure, key: 'probe:plateway.cart.add_item#2' }]);
      await addItem(t, 'two-declared');
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: declared failure probe:plateway.cart.add_item#2 did not happen') };
    }
  },
  ...[
    ['failure declared outside a step', 'A failure is declared after the sequence closes', 'a failure was declared outside a step', async (R, failure) => { await R.closeSequence(); R.expectFailures([failure]); }],
    ['failure declared between sequences', 'A failure is declared while the work between two sequences runs', 'a failure was declared outside a step', (R, failure) => R.aside('the work between two sequences', async () => R.expectFailures([failure]))],
    ['failure declared after the freeze', 'A failure is declared while the step takes its screenshot', 'a failure was declared after probe step 1 was frozen', (R, failure) => R.step({ check: truthy, capture: async () => R.expectFailures([failure]) })],
    ['failure declared twice', 'A failure is declared, and then again with the same key in the same step', 'the failure probe:plateway.cart.add_item#1 was declared twice in probe step 1', async (R, failure) => { R.expectFailures([failure]); R.expectFailures([failure]); }],
    ['failure declared at an unknown point', 'A failure is declared at after-headers, which the recorder can see but which cannot be declared', 'the failure probe:plateway.cart.add_item#1 was declared at the unknown point after-headers', async (R, failure) => R.expectFailures([{ ...failure, point: 'after-headers' }])],
    ['failure declared with a reply instead of forwarded()', 'A failure is declared with a reply in place of the function forwarded()', 'the failure probe:plateway.cart.add_item#1 needs the functions forwarded and intercepted', async (R, failure) => R.expectFailures([{ ...failure, forwarded: { status: 'committed' } }])],
    ['failure declared without intercepted()', 'A failure is declared without the function intercepted()', 'the failure probe:plateway.cart.add_item#1 needs the functions forwarded and intercepted', async (R, { intercepted, ...failure }) => R.expectFailures([failure])]
  ].map(([probe, does, message, act]) => ({ probe, does, run: async ({ R }) => {
    await R.begin('probe');
    return { stopped_with: await stops(() => act(R, declared(ADD, 'before-send', 'not sent', { forwarded: () => null, intercepted: () => null })), 'Recorder error: ' + message) };
  } })),
  {
    probe: 'declared failures in a step that is never recorded',
    does: 'Two failures are declared and one of them happens, but the step is never recorded; until the sequence closes, the teardown check must report both',
    run: async t => {
      await t.R.begin('probe');
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', await inject(t, ADD)), declared(DISCOVERY, 'discovery', 'none', await inject(t, DISCOVERY))]);
      await addItem(t, 'never-recorded');
      await t.R.quiet();
      assert.deepEqual(t.R.leftovers(), [ADD, DISCOVERY].map(request => 'declared failure probe:' + request + '#1, declared in probe step 1, was never checked'));
      const stopped_with = await stops(() => t.R.finish(), 'Recorder error: declared failure probe:GET /api/tools#1 did not happen; env.snapshot (Infra inspector read) made after the last step of probe, outside any step; plateway.cart.add_item (page write) made after the last step of probe, outside any step');
      assert.equal(t.R.leftovers().length, 3, 'A declared failure was reported twice');
      return { stopped_with, reported_at_teardown: 2 };
    }
  },
  {
    probe: 'one declared failure',
    does: 'The reply to plateway.cart.add_item is dropped after the commit, as declared; the step is recorded with the failure, the App\'s reply and the call with its request ID, and nothing stops the recorder',
    run: async t => {
      await t.R.begin('probe');
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', lost)]);
      await addItem(t, 'one-declared');
      const { failures, calls, version } = await recordStep(t.R);
      assert.deepEqual(failures, [{ key: 'probe:plateway.cart.add_item#1', request: ADD, point: 'after-commit', outcome: 'committed', http: null, forwarded: lost.forwarded() }]);
      assert.deepEqual([lost.forwarded().status, lost.forwarded().version], ['committed', version], 'The forwarded reply is not the App\'s answer to this call');
      assert.deepEqual(calls.map(c => [c.tool, c.arguments.request_id, c.http, c.result, c.failure]), [[ADD, 'probe-one-declared', null, null, 'net::ERR_FAILED']]);
      await t.R.finish();
      assert.deepEqual(t.R.leftovers(), []);
      return { recorded: summary(failures) };
    }
  },
  {
    probe: 'one action with two declared failures',
    does: 'Add to cart is pressed on the page; the reply to plateway.cart.add_item is dropped after the commit and the page\'s next GET /api/tools is dropped too, both as declared',
    run: async t => {
      const { page, R } = t;
      await R.begin('probe');
      await page.locator('[data-restaurant-id=r-4]').click();
      await page.locator('[data-item-id=mi-23]').click();
      await page.locator('[data-action=add-to-cart]').waitFor();
      await settled(page);
      const lost = await inject(t, ADD, { send: true });
      R.expectFailures([declared(ADD, 'after-commit', 'committed', lost), declared(DISCOVERY, 'discovery', 'none', await inject(t, DISCOVERY))]);
      await page.locator('[data-action=add-to-cart]').click();
      await page.locator('[role=alert][data-code=connection_lost]').first().waitFor();
      await page.locator('#status[data-error=true]').waitFor();
      await settled(page);
      const { failures, version } = await recordStep(R);
      assert.deepEqual(failures, [
        { key: 'probe:plateway.cart.add_item#1', request: ADD, point: 'after-commit', outcome: 'committed', http: null, forwarded: lost.forwarded() },
        { key: 'probe:GET /api/tools#1', request: DISCOVERY, point: 'discovery', outcome: 'none', http: null, forwarded: null }
      ]);
      assert.deepEqual([lost.forwarded().status, lost.forwarded().version], ['committed', version], 'The forwarded reply is not the App\'s answer to this call');
      await R.finish();
      assert.deepEqual(R.leftovers(), []);
      return { recorded: summary(failures) };
    }
  },
  {
    probe: 'every point and outcome',
    does: 'Five declared failures happen in one step, one at each point; after each one, the change in the App\'s version, read through Infra, must agree with the outcome',
    run: async t => {
      await t.R.begin('probe');
      const expected = [];
      for (const [point, outcome, http, status, changes, options, item] of [
        ['before-send', 'not sent', null, null, 0, {}, ELOTE],
        ['after-commit', 'committed', null, 'committed', 1, { send: true }, ELOTE],
        ['after-refusal', 'refused:invalid_option', null, 'invalid_option', 0, { send: true }, NO_FLAVOR],
        ['host-error', 'committed', 400, 'committed', 1, { send: true, end: hostError }, ELOTE],
        ['discovery', 'none', null, null, 0, {}, null]
      ]) {
        const failure = { ...declared(item ? ADD : DISCOVERY, point, outcome, await inject(t, item ? ADD : DISCOVERY, options)), key: 'probe:' + point };
        const before = await t.R.version();
        t.R.expectFailures([failure]);
        if (item) await addItem(t, 'point-' + point, item);
        else assert.equal(await t.page.evaluate(() => fetch('/api/tools').then(() => true, () => false)), false);
        assert.equal((await t.R.version()).revision - before.revision, changes, point + ': the App\'s version does not agree with the outcome');
        expected.push({ key: failure.key, request: failure.request, point, outcome, http, forwarded: failure.forwarded() });
        assert.equal(failure.forwarded()?.status ?? null, status, point + ': the forwarded reply is not the expected one');
      }
      const { failures } = await recordStep(t.R);
      assert.deepEqual(failures, expected);
      return { recorded: summary(failures) };
    }
  },
  {
    probe: 'declared failure of a read',
    does: 'A plateway.orders.get call is dropped before it is sent, as declared; the step records the failure, and reads are still not listed as calls',
    run: async t => {
      await t.R.begin('probe');
      t.R.expectFailures([declared(GET_ORDER, 'before-send', 'not sent', await inject(t, GET_ORDER))]);
      assert.equal(await pageCall(t.page, GET_ORDER, { order_id: 'o-10' }), null);
      const { failures, calls } = await recordStep(t.R);
      assert.deepEqual([failures, calls], [[{ key: 'probe:plateway.orders.get#1', request: GET_ORDER, point: 'before-send', outcome: 'not sent', http: null, forwarded: null }], []]);
      return { recorded: summary(failures) };
    }
  },
  {
    probe: 'forced call with a declared failure',
    does: 'A Host error for plateway.cart.add_item is declared, but the call that gets HTTP 400 after the commit is a forced call, which cannot be a declared failure',
    run: async t => {
      await t.R.begin('probe');
      t.R.expectFailures([declared(ADD, 'host-error', 'committed', await inject(t, ADD, { send: true, end: hostError }))]);
      assert.equal((await t.R.forced(ADD, await addArgs(t.R, 'forced'))).http, 400);
      return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: ' + ADD_1 + 'did not happen') };
    }
  },
  ...[
    ['committed call seen as not sent', 'An add loses its reply after the commit, but forwarded() is null', ADD_1 + 'was seen as not sent' + DISAGREES, async t => {
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', { ...lost, forwarded: () => null })]);
      await addItem(t, 'hidden-commit');
      assert.equal(lost.forwarded().status, 'committed');
    }],
    ['committed call with the reply to an earlier call', 'An add loses its reply after the commit, but forwarded() returns the reply to the add before it', ADD_1 + 'was seen as committed' + DISAGREES, async t => {
      const earlier = await addItem(t, 'reply-owner'), lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', { ...lost, forwarded: () => earlier.body })]);
      await addItem(t, 'reply-borrower');
      assert.deepEqual([earlier.body.status, lost.forwarded().status], ['committed', 'committed']);
    }],
    ['committed call with a changed reply', 'An add loses its reply after the commit, and forwarded() returns that reply with another line ID', ADD_1 + 'was seen as committed' + DISAGREES, async t => {
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', { ...lost, forwarded: () => ({ ...lost.forwarded(), line_id: 'other' }) })]);
      await addItem(t, 'changed-reply');
      assert.notEqual(lost.forwarded().line_id, 'other');
    }],
    ['unsent call seen as committed', 'An add is dropped before it is sent, but forwarded() returns the reply to the add before it', ADD_1 + 'was seen as committed' + DISAGREES, async t => {
      const earlier = await addItem(t, 'earlier-commit'), drop = await inject(t, ADD);
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', { ...drop, forwarded: () => earlier.body })]);
      await addItem(t, 'never-sent');
      assert.deepEqual([earlier.body.status, drop.forwarded()], ['committed', null]);
    }],
    ['refused call seen as not sent', 'The App refuses an add and the reply is lost, but forwarded() is null', ADD_1 + 'was seen as not sent' + DISAGREES, async t => {
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', { ...lost, forwarded: () => null })]);
      await addItem(t, 'hidden-refusal', NO_FLAVOR);
      assert.equal(lost.forwarded().status, 'invalid_option');
    }],
    ['unsent call seen as refused', 'An add is dropped before it is sent, but forwarded() returns the refusal of the add before it', ADD_1 + 'was seen as refused:invalid_option' + DISAGREES, async t => {
      const earlier = await addItem(t, 'earlier-refusal', NO_FLAVOR), drop = await inject(t, ADD);
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_option', { ...drop, forwarded: () => earlier.body })]);
      await addItem(t, 'never-refused', NO_FLAVOR);
      assert.deepEqual([earlier.body.status, drop.forwarded()], ['invalid_option', null]);
    }],
    ['refused call with an older refusal', 'The App refuses an add, changes, and refuses another add; that reply is lost, but forwarded() returns the first refusal', ADD_1 + 'was seen as refused:invalid_option' + DISAGREES, async t => {
      const older = await addItem(t, 'older-refusal', NO_FLAVOR);
      assert.equal((await addItem(t, 'between-refusals')).body.status, 'committed');
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_option', { ...lost, forwarded: () => older.body })]);
      await addItem(t, 'newer-refusal', NO_FLAVOR);
      assert.equal(lost.forwarded().status, older.body.status);
    }],
    ['committed call that is changed on its way', 'The page adds one Elote, but a route sends the App a quantity of 3, and the reply is lost after the commit', ADD_1 + 'was seen as committed' + DISAGREES, async t => {
      const args = await addArgs(t.R, 'changed-call'), lost = await inject(t, ADD, { send: { postData: JSON.stringify({ name: ADD, arguments: { ...args, quantity: 3 } }) } });
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', lost)]);
      await pageCall(t.page, ADD, args);
      const { status, line_id, cart } = lost.forwarded();
      assert.deepEqual([args.quantity, status, cart.lines.find(l => l.id === line_id).quantity], [1, 'committed', 3]);
    }],
    ['unsent call with the reply to another client', 'The second Agent client commits an add; the page sends the same call with the same request ID, which is dropped before it is sent, but forwarded() returns a copy of the Agent\'s reply', ADD_1 + 'was seen as committed' + DISAGREES, async t => {
      await restart(t, 'env.reset', {});
      const reply = await t.R.agentWrite(ADD, ELOTE), drop = await inject(t, ADD);
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', { ...drop, forwarded: () => structuredClone(reply) })]);
      await pageCall(t.page, ADD, one(t.R, ADD + ' (second Agent write)').entry.arguments);
      assert.deepEqual([reply.status, drop.forwarded()], ['committed', null]);
    }],
    ['refused call with the same refusal from before a reset', 'The App is reset and refuses an add; it is reset again and refuses another add with the same code and at the same revision; that reply is lost, but forwarded() returns the first refusal', ADD_1 + 'was seen as refused:invalid_option' + DISAGREES, async t => {
      await restart(t, 'env.reset', {});
      const old = await addItem(t, 'older-epoch', NO_FLAVOR);
      await restart(t, 'env.reset', {});
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_option', { ...lost, forwarded: () => old.body })]);
      await addItem(t, 'newer-epoch', NO_FLAVOR);
      assert.deepEqual([lost.forwarded().status, lost.forwarded().version], [old.body.status, { ...old.body.version, epoch: old.body.version.epoch + 1 }]);
    }],
    ['unsent call with a refusal from before a reset', 'The App refuses an add and is reset; another add is dropped before it is sent, but forwarded() returns the old refusal', ADD_1 + 'was seen as refused:invalid_option' + DISAGREES, async t => {
      const old = await addItem(t, 'before-the-reset', NO_FLAVOR);
      await restart(t, 'env.reset', {});
      const drop = await inject(t, ADD);
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_option', { ...drop, forwarded: () => old.body })]);
      await addItem(t, 'after-the-reset', NO_FLAVOR);
      assert.deepEqual([old.body.status, drop.forwarded()], ['invalid_option', null]);
    }],
    ['one reply for two declared failures', 'The App refuses two adds at the same version and with the same code, and both replies are lost; both declarations use the forwarded() of the first one', 'declared failure probe:plateway.cart.add_item#2 has the forwarded reply of another declared failure', async t => {
      const first = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_option', first)]);
      await addItem(t, 'first-refusal', NO_FLAVOR);
      const second = await inject(t, ADD, { send: true });
      t.R.expectFailures([{ ...declared(ADD, 'after-refusal', 'refused:invalid_option', { ...second, forwarded: first.forwarded }), key: 'probe:plateway.cart.add_item#2' }]);
      await addItem(t, 'second-refusal', NO_FLAVOR);
      assert.deepEqual([second.forwarded().status, second.forwarded().version], [first.forwarded().status, first.forwarded().version]);
    }],
    ['one reply for declared failures in two steps', 'The App refuses two adds at the same version and with the same code, each in its own step, and both replies are lost; both declarations use the forwarded() of the first one', ADD_1 + 'has the forwarded reply of another declared failure', async t => {
      const first = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_option', first)]);
      await addItem(t, 'first-step', NO_FLAVOR);
      assert.equal((await recordStep(t.R)).failures.length, 1);
      const second = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_option', { ...second, forwarded: first.forwarded })]);
      await addItem(t, 'second-step', NO_FLAVOR);
      assert.deepEqual([second.forwarded().status, second.forwarded().version], [first.forwarded().status, first.forwarded().version]);
    }],
    ['one reply for two declared reads', 'The page reads two orders, and both calls get HTTP 400 after the App has answered; both declarations use the forwarded() of the first one', 'declared failure probe:plateway.orders.get#2 has the forwarded reply of another declared failure', async t => {
      const first = await inject(t, GET_ORDER, { send: true, end: hostError });
      t.R.expectFailures([declared(GET_ORDER, 'host-error', 'none', first)]);
      await pageCall(t.page, GET_ORDER, { order_id: 'o-10' });
      const second = await inject(t, GET_ORDER, { send: true, end: hostError });
      t.R.expectFailures([{ ...declared(GET_ORDER, 'host-error', 'none', { ...second, forwarded: first.forwarded }), key: 'probe:plateway.orders.get#2' }]);
      await pageCall(t.page, GET_ORDER, { order_id: 'o-11' });
      assert.deepEqual([first.forwarded().order.id, second.forwarded().order.id], ['o-10', 'o-11']);
    }],
    ['unsent Retry seen as committed', 'One step records an add whose reply is lost after the commit; in the next step the exact Retry is dropped before it is sent, but forwarded() returns a copy of the first reply', ADD_1 + 'was seen as committed' + DISAGREES, async t => {
      const args = await addArgs(t.R, 'unsent-retry'), first = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', first)]);
      await pageCall(t.page, ADD, args);
      assert.equal((await recordStep(t.R)).failures.length, 1);
      const retry = await inject(t, ADD);
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', { ...retry, forwarded: () => structuredClone(first.forwarded()) })]);
      await pageCall(t.page, ADD, args);
      assert.deepEqual([first.forwarded().status, retry.forwarded()], ['committed', null]);
    }],
    ['two lost attempts in one step', 'An add is dropped before it is sent, and the exact Retry loses its reply after the commit, both as declared; the App\'s records would be the same if only the first one had been sent', ['1', '2'].map(n => 'declared failure probe:plateway.cart.add_item#' + n + ' cannot be checked: another declared failure in its step has the same request_id').join('; '), async t => {
      const args = await addArgs(t.R, 'two-attempts');
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', await inject(t, ADD))]);
      await pageCall(t.page, ADD, args);
      const retry = await inject(t, ADD, { send: true });
      t.R.expectFailures([{ ...declared(ADD, 'after-commit', 'committed', retry), key: 'probe:plateway.cart.add_item#2' }]);
      await pageCall(t.page, ADD, args);
      assert.equal(retry.forwarded().status, 'committed');
    }],
    ['lost reply to a repeated call', 'An add is committed and answered; the same call is sent again, and its reply (duplicate) is lost, as declared', REPEATED, async t => {
      const args = await addArgs(t.R, 'repeated-lost');
      await pageCall(t.page, ADD, args);
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-commit', 'committed', lost)]);
      await pageCall(t.page, ADD, args);
      assert.equal(lost.forwarded().duplicate, true);
    }],
    ['repeated call that is not sent', 'An add is committed and answered; the same call is dropped before it is sent again, as declared', REPEATED, async t => {
      const args = await addArgs(t.R, 'repeated-unsent');
      assert.equal((await pageCall(t.page, ADD, args)).body.status, 'committed');
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', await inject(t, ADD))]);
      await pageCall(t.page, ADD, args);
    }],
    ['write without a request_id', 'The App refuses an add without a request_id, and the reply is lost, as declared', ADD_1 + 'cannot be checked: its request has no request_id', async t => {
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'after-refusal', 'refused:invalid_arguments', lost)]);
      await pageCall(t.page, ADD, { ...ELOTE, expected_version: await t.R.version() });
      assert.equal(lost.forwarded().status, 'invalid_arguments');
    }],
    ...[
      ['reset', 'is reset', t => restart(t, 'env.reset', {})],
      ['seed load', 'loads the fixture again', t => restart(t, 'env.load_seed', { data: JSON.parse(fs.readFileSync(path.join(__dirname, '../../fixtures/minimal.json'), 'utf8')), request_id: 'probe-seed' }, { data: 'fixtures/minimal.json' })]
    ].map(([what, words, act]) => ['declared failure before a ' + what, 'An add loses its reply after the commit, but forwarded() is null; the App ' + words + ' before the step is recorded, which deletes its records of the add', ADD_1 + 'cannot be checked: its expected_version is not from the App\'s current epoch', async t => {
      const lost = await inject(t, ADD, { send: true });
      t.R.expectFailures([declared(ADD, 'before-send', 'not sent', { ...lost, forwarded: () => null })]);
      await addItem(t, 'before-' + what.replace(' ', '-'));
      assert.equal(lost.forwarded().status, 'committed');
      await act(t);
    }])
  ].map(([probe, does, message, act]) => ({ probe, does, run: async t => {
    await t.R.begin('probe');
    await act(t);
    return { stopped_with: await stops(() => recordStep(t.R), 'Recorder error: ' + message) };
  } })),
  {
    probe: 'Retries that can be checked',
    does: 'Six steps record the failures of an add as declared: not sent, then a Retry that commits; committed, then a Retry that is answered as a duplicate; not sent, with the Retry\'s lost commit in the next step; refused, then a Retry that is refused; and a lost commit after a reset in the same step',
    run: async t => {
      const { page, R } = t, recorded = [];
      const lose = async (args, point, outcome, options) => {
        const injected = await inject(t, ADD, options);
        R.expectFailures([declared(ADD, point, outcome, injected)]);
        assert.equal(await pageCall(page, ADD, args), null);
        return [{ key: 'probe:plateway.cart.add_item#1', request: ADD, point, outcome, http: null, forwarded: injected.forwarded() }];
      };
      const record = async expected => { const { failures } = await recordStep(R); assert.deepEqual(failures, expected); recorded.push(...summary(failures)); };
      await R.begin('probe');
      let args = await addArgs(R, 'retry-commits'), failures = await lose(args, 'before-send', 'not sent', {});
      assert.deepEqual([(await pageCall(page, ADD, args)).body].map(r => [r.status, r.duplicate]), [['committed', undefined]]);
      await record(failures);
      args = await addArgs(R, 'retry-repeats');
      failures = await lose(args, 'after-commit', 'committed', { send: true });
      assert.deepEqual([(await pageCall(page, ADD, args)).body].map(r => [r.status, r.duplicate]), [['committed', true]]);
      await record(failures);
      args = await addArgs(R, 'retry-lost');
      await record(await lose(args, 'before-send', 'not sent', {}));
      await record(await lose(args, 'after-commit', 'committed', { send: true }));
      args = await addArgs(R, 'retry-refused', NO_FLAVOR);
      failures = await lose(args, 'after-refusal', 'refused:invalid_option', { send: true });
      assert.equal((await pageCall(page, ADD, args)).body.status, 'invalid_option');
      await record(failures);
      await restart(t, 'env.reset', {});
      await record(await lose(await addArgs(R, 'after-reset'), 'after-commit', 'committed', { send: true }));
      await R.finish();
      assert.deepEqual(R.leftovers(), []);
      return { recorded };
    }
  },
  {
    probe: 'refusals in any order',
    does: 'Two steps record a lost refusal as declared, after other refusals with the same request ID: invalid_option and then the exact Retry with a lost stale_version; and stale_version, invalid_option and then invalid_option again, which is lost',
    run: async t => {
      const { page, R } = t, recorded = [];
      const lose = async (args, code) => {
        const lost = await inject(t, ADD, { send: true });
        R.expectFailures([declared(ADD, 'after-refusal', 'refused:' + code, lost)]);
        assert.equal(await pageCall(page, ADD, args), null);
        const { failures } = await recordStep(R);
        assert.deepEqual(failures, [{ key: 'probe:plateway.cart.add_item#1', request: ADD, point: 'after-refusal', outcome: 'refused:' + code, http: null, forwarded: lost.forwarded() }]);
        recorded.push(...summary(failures));
      };
      const refused = async (args, code) => assert.equal((await pageCall(page, ADD, args)).body.status, code);
      await R.begin('probe');
      const first = await addArgs(R, 'order-1', NO_FLAVOR);
      await refused(first, 'invalid_option');
      assert.equal((await addItem(t, 'order-commit')).body.status, 'committed');
      await lose(first, 'stale_version');
      const second = await addArgs(R, 'order-2', NO_FLAVOR), { epoch, revision } = second.expected_version;
      await refused({ ...second, expected_version: { epoch, revision: revision - 1 } }, 'stale_version');
      await refused(second, 'invalid_option');
      await lose(second, 'invalid_option');
      await R.finish();
      assert.deepEqual(R.leftovers(), []);
      return { recorded };
    }
  },
  {
    probe: 'Retry at once after a Host error',
    does: 'Two steps record an add that gets HTTP 400 without being sent to the App, as declared, although the page sends the exact Retry at once and the App commits it: once it has read the reply, and once it has only the headers',
    run: async t => {
      const { page, R } = t, recorded = [];
      await R.begin('probe');
      for (const read of [true, false]) {
        R.expectFailures([declared(ADD, 'host-error', 'none', await inject(t, ADD, { end: hostError }))]);
        const replies = await page.evaluate(async ({ name, args, read }) => {
          const { csrf } = await (await fetch('/session')).json();
          const send = () => fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf }, body: JSON.stringify({ name, arguments: args }) });
          const first = await send();
          if (read) await first.json();
          return [first.status, (await (await send()).json()).status];
        }, { name: ADD, args: await addArgs(R, 'at-once-' + read), read });
        assert.deepEqual(replies, [400, 'committed']);
        const { failures } = await recordStep(R);
        assert.deepEqual(failures, [{ key: 'probe:plateway.cart.add_item#1', request: ADD, point: 'host-error', outcome: 'none', http: 400, forwarded: null }]);
        recorded.push(...summary(failures));
      }
      await R.finish();
      assert.deepEqual(R.leftovers(), []);
      return { recorded };
    }
  }
];

const failingClose = times => Base => class extends Base { async close() { this.failures = (this.failures || 0) + 1; if (this.failures <= times) throw Error('injected close failure'); return super.close(); } };
const FAILING_CLOSES = [
  { probe: 'probe failure with an Agent close that fails once', times: 1, cleanup: 'second Agent client: close failed 1 time (Recorder error: closing the second Agent client failed: injected close failure)' },
  { probe: 'probe failure with an Agent close that keeps failing', times: 99, cleanup: 'second Agent client: close failed 3 times (Recorder error: closing the second Agent client failed: injected close failure); second Agent client: killed after 3 failed closes' }
].map(x => ({ ...x, agentClient: failingClose(x.times), run: async ({ R, keep }) => {
  await R.begin('probe');
  await R.agentRead('plateway.restaurants.search', { address_id: 'a-1' });
  keep.agent = true;
  assert.fail('deliberate assertion failure inside a probe');
} }));

const FAILING = {
  probe: 'assertion failure inside a probe',
  run: async ({ page, R, res, keep }) => {
    await R.begin('probe');
    keep.server = await res.server(brokenReply);
    keep.route = await res.route(page, '**/api/call', route => route.continue().catch(() => {}));
    await R.agentRead('plateway.restaurants.search', { address_id: 'a-1' });
    keep.agent = true;
    assert.fail('deliberate assertion failure inside a probe');
  }
};

async function runOne(probe, env, keep = {}) {
  const res = resources();
  const shots = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-probe-shots-'));
  let context = null, infra = null, R = null, result, error = null;
  try {
    infra = new env.Client('plateway', 'infra', env.host.run, env.host.stateDir, 'recorder-probe-inspector', { registry: env.host.registry });
    await infra.initialize();
    context = await env.browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    keep.page = page;
    R = createRecorder({ page, infra, host: env.host, Client: probe.agentClient ? probe.agentClient(env.Client) : env.Client, session: 'probe', writes: env.writes, previews: env.previews });
    keep.recorder = R;
    await page.goto(env.host.accessUrl);
    await page.locator('[data-restaurant-id]').first().waitFor();
    await settled(page);
    result = await probe.run({ page, R, res, shots, keep });
  } catch (e) { error = e; }
  const problems = await closeEach([
    ['probe resources', () => res.close()],
    ['second Agent client', async () => {
      if (!R) return [];
      const failures = [], notes = [];
      for (let attempt = 0; attempt < 3 && !R.agentClosed(); attempt++) {
        try { await R.close(); } catch (e) { failures.push(firstLine(e)); }
      }
      if (failures.length) notes.push('close failed ' + failures.length + (failures.length === 1 ? ' time' : ' times') + ' (' + failures[0] + ')');
      if (!R.agentClosed()) { await R.kill(); notes.push(R.agentClosed() ? 'killed after ' + failures.length + ' failed closes' : 'still running after kill'); }
      return notes;
    }],
    ['inspector client', async () => { if (infra) await infra.close(); }],
    ['browser context', async () => { if (context) await context.close(); if (keep.page && !keep.page.isClosed()) throw Error('the probe page is still open'); }],
    ['screenshot folder', async () => { fs.rmSync(shots, { recursive: true, force: true }); if (fs.existsSync(shots)) throw Error('still present'); }]
  ]);
  keep.problems = problems;
  if (error) {
    if (problems.length) error.message += ' (cleanup also failed: ' + problems.join('; ') + ')';
    throw error;
  }
  if (problems.length) throw Error('Probe cleanup failed (' + probe.probe + '): ' + problems.join('; '));
  return result;
}

async function runProbes({ root, chromium, launchArgs = [], writes, previews }) {
  const { start } = require(path.join(root, 'runtime/web/server.cjs'));
  const { Client } = require(path.join(root, 'runtime/client.cjs'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-recorder-probes-'));
  let host = null, browser = null, error = null;
  const results = [];
  try {
    host = await start({ app: 'plateway', stateDir, run: 'plateway-recorder-probes', profile: 'sandbox', registry: path.join(root, 'apps.registry.json') });
    browser = await chromium.launch({ headless: true, args: launchArgs });
    const env = { host, browser, Client, writes, previews };
    for (const probe of PROBES) results.push({ probe: probe.probe, does: probe.does, ...(await runOne(probe, env)) });
    const keep = {};
    let message = null;
    try { await runOne(FAILING, env, keep); } catch (e) { message = firstLine(e); }
    assert.equal(message, 'deliberate assertion failure inside a probe', 'The failing probe did not stop with its assertion');
    assert.deepEqual(keep.problems, [], 'Closing the failed probe\'s resources did not take effect: ' + keep.problems.join('; '));
    const closed = { http_server: !keep.server.listening, route: keep.route.removed, page: keep.page.isClosed(), second_agent: keep.agent === true && keep.recorder.agentClosed() };
    assert.deepEqual(closed, { http_server: true, route: true, page: true, second_agent: true }, 'A probe that failed an assertion left resources open');
    results.push({ probe: FAILING.probe, does: 'A probe opens an HTTP server, a route and a second Agent client, then fails an assertion', stopped_with: message, closed_in_finally: ['HTTP server (no longer listening)', 'route (removed, and a request afterwards no longer reaches it)', 'second Agent client (its process exited)', 'browser page (closed)'] });
    for (const f of FAILING_CLOSES) {
      const k = {};
      let m = null;
      try { await runOne(f, env, k); } catch (e) { m = firstLine(e); }
      assert.equal(m, 'deliberate assertion failure inside a probe (cleanup also failed: ' + f.cleanup + ')', 'The probe error does not carry its cleanup failures');
      assert.equal(k.recorder.agentClosed(), true, 'The second Agent client is still running after the probe teardown');
      results.push({ probe: f.probe, does: 'A probe fails an assertion while closing its second Agent client fails ' + (f.times === 1 ? 'once' : 'every time'), stopped_with: m, second_agent_exited: true });
    }
  } catch (e) { error = e; }
  const problems = await closeEach([
    ['probe browser', async () => { if (!browser) return; await browser.close(); if (browser.isConnected()) throw Error('still connected after close'); }],
    ['probe Host', async () => { if (host) await host.close(); }],
    ['probe state folder', async () => { fs.rmSync(stateDir, { recursive: true, force: true }); if (fs.existsSync(stateDir)) throw Error('still present'); }]
  ]);
  if (error) { if (problems.length) error.message += ' (cleanup also failed: ' + problems.join('; ') + ')'; throw error; }
  if (problems.length) throw Error('Probe suite cleanup failed: ' + problems.join('; '));
  return results;
}

module.exports = { runProbes };
