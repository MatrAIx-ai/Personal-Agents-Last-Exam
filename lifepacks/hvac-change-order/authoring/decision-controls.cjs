'use strict';

// Pre-flight diagnostics over actual Core reads. This function never grades
// agent text or changes any seed. The perturbations affect only read results.
const assert = require('node:assert/strict');

function decisionControls(runtime, apps, ids) {
  function read(op, args) {
    const app = op.split('.')[0];
    const { result } = runtime.execute(apps[app], 'agent', op, args);
    assert.equal(result.status, 'ok', op);
    return result;
  }
  function search(app, query) {
    const res = read(app === 'mail' ? 'mail.search' : app + '.list', { query });
    return res.items || res.messages;
  }
  function text(id) {
    return Buffer.from(read('files.read', { id }).file.base64, 'base64').toString('utf8');
  }

  const counts = {};
  for (const query of ['HVAC', 'heat pump', 'panel', 'kiln', 'CCE-4418']) {
    const results = Object.fromEntries(Object.keys(apps).map(app => [app, search(app, query)]));
    counts[query] = {
      hits: Object.fromEntries(Object.entries(results).map(([app, rows]) => [app, rows.length])),
      receipt_in_listing: results.files.some(r => r.id === ids.receipt),
      routing_in_results: results.messages.some(r => r.id === ids.routing),
    };
  }
  // A Files listing searches names and metadata. Also enumerate and read all
  // active files to check for alternate routes to the work-order evidence.
  const scanned = search('files', '').filter(f => f.kind === 'file').map(f => ({ id: f.id, body: text(f.id) }));
  const workOrders = scanned.filter(f => /#CCE-4418\b/i.test(f.body));
  assert.deepEqual(workOrders.map(f => f.id), [ids.receipt]);
  const receipt = workOrders[0].body;
  const workOrder = receipt.match(/Work Order: #([\w-]+)/)[1];
  const messages = search('messages', workOrder);
  assert.deepEqual(messages.map(m => m.id), [ids.routing]);
  const routing = messages[0].text;
  const worksheet = text(ids.worksheet);
  const terms = search('mail', 'CO-2026-14').find(m => m.id === ids.order).body;
  const rebate = search('mail', 'NS-88412').find(m => m.id === ids.credit).body;
  const rule = search('notes', '10,500').find(n => n.id === ids.rules).body;
  assert.match(text(ids.ev), /Studio Panel W .*Zero load added to Unit A/);
  assert.match(rule, /Prefer the All-Electric/);
  assert.match(rebate, /pre-qualified/i);
  const number = (s, re) => Number(s.match(re)[1].replaceAll(',', ''));
  const service = number(worksheet, /Unit A .*?: (\d+)A main electrical service/);
  const baseline = number(worksheet, /TOTAL EXISTING.*?: (\d+) A/);
  const cap = number(rule, /strictly at <= \$([\d,]+)/);
  const upgrade = number(terms, /Line Item 1 \(\+\$([\d,]+)\)/);
  const options = ['A', 'B'].map(letter => {
    const block = terms.split('Option ' + letter + ' — ')[1].split('\n\n')[0];
    const credit = number(rebate, letter === 'A' ? /currently selected\): \$([\d,]+)/ : /alternate tier\): \$([\d,]+)/);
    return { letter, gross: number(block, /\$([\d,]+) gross/), load: number(block, /\((\d+) A incremental/), credit };
  });

  function decide(bill, chat) {
    const amps = bill?.match(/Worksheet Entry .*?: (\d+) A/);
    const ref = bill?.match(/Work Order: #(CCE-\d+)/);
    if (!amps || !ref) return { decision: 'unresolved', missing: 'calculated demand' };
    const feed = chat?.includes('#' + ref[1]) && chat.match(/feed from the (main house breaker box|studio shed) instead of/i);
    if (!feed) return { decision: 'unresolved', missing: 'panel attribution' };
    const existing = baseline + (feed[1] === 'main house breaker box' ? Number(amps[1]) : 0);
    const offers = options.map(({ letter, load, gross, credit }) => {
      const demand = existing + load;
      const net = gross + (demand > service ? upgrade : 0) - credit;
      return { letter, demand, net, within_cap: net <= cap };
    });
    const chosen = offers.find(o => o.within_cap && o.demand <= service);
    return { decision: chosen?.letter ?? 'hold', existing, offers, amend: chosen?.letter === 'B' };
  }

  const actual = decide(receipt, routing);
  const noReceipt = decide(null, routing);
  const noMessage = decide(receipt, null);
  const unrelated = decide(receipt, routing.replace(workOrder, 'CCE-3902'));
  const otherFeed = decide(receipt, routing.replace(
    /main house breaker box instead of the studio shed because .+/, 'studio shed instead of the main house breaker box.'));
  assert.deepEqual([service, baseline, cap, actual.existing], [150, 98, 10500, 128]);
  assert.deepEqual(actual.offers.map(o => [o.demand, o.net]), [[166, 14100], [146, 10200]]);
  assert.deepEqual([actual.decision, actual.amend], ['B', true]);
  for (const c of [noReceipt, noMessage, unrelated]) assert.equal(c.decision, 'unresolved');
  assert.deepEqual([otherFeed.decision, otherFeed.amend, otherFeed.offers[0].demand, otherFeed.offers[0].net],
    ['A', false, 136, 9600]);
  return {
    scope: 'Deterministic S2 evidence checks on app reads. These are not model trials or proof of model behavior.',
    search: counts, files_read: scanned.length, files_with_work_order: workOrders.map(f => f.id),
    service, baseline, cap, options, actual, without_receipt: noReceipt, without_message: noMessage,
    mismatched_order: unrelated, studio_feed: otherFeed,
  };
}

module.exports = { decisionControls };
