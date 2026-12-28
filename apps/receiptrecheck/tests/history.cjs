'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(root, '../../runtime');
const {Client} = require(path.resolve(runtime, 'client.cjs'));
const {partition, loadHistory} = require('../examples/history.cjs');
const history = require('../data/history.json');

async function replay(account, dir) {
  const client = role => new Client('receiptrecheck', role, account.id, dir, 'history-verification',
    {registry: path.join(root, 'registry.json')});
  const infra = client('infra'), agent = client('agent');
  try {
    await infra.initialize();
    await agent.initialize();
    const {data} = partition(account.id);
    const loaded = await loadHistory(infra, account.id);
    assert.equal(loaded.status, 'ready', loaded.message);
    const view = await agent.call('receiptrecheck.overview');
    assert.equal(view.status, 'ok', view.message);
    assert.equal(view.value.shopper, data.name);
    const day = view.value.now.slice(0, 10);
    assert.equal(day, '2026-12-31');
    const offers = view.value.offers;
    assert.equal(offers.length, 36);
    assert.ok(offers.every(o => o.startsOn <= day && day <= o.endsOn));
    const live = new Map(offers.map(o => [o.id, o]));
    assert.equal(live.size, 36);
    for (const p of data.purchases) {
      for (const term of p.terms) {
        if (term.endsOn >= day) assert.deepEqual(live.get(term.id), term);
        else assert.ok(live.get(term.id).revision > term.revision);
      }
    }
    assert.equal(view.value.balanceCents, data.ledger.reduce((n, row) => n + row.amountCents, 0));
    assert.deepEqual(view.value.purchases.map(p => p.id).sort(), data.purchases.map(p => p.id).sort());
    assert.deepEqual(view.value.claims, data.claims);
    const other = history.purchases.find(p => p.accountId !== account.id);
    assert.equal((await agent.call('receiptrecheck.reconcile', {id: other.id})).status, 'not_found');
    const sample = [data.purchases[0], data.purchases[Math.floor(data.purchases.length / 2)], data.purchases.at(-1)];
    const crossing = data.purchases.find(p => p.id === 'trip-d848686d');
    if (crossing) sample.push(crossing);
    for (const p of data.purchases) {
      if (['trip-02daa83c', 'trip-1a534cfe', 'trip-cc2f4df7', 'trip-21515278',
        'trip-e9df0d25', 'trip-23ef6cc2'].includes(p.id) && !sample.includes(p)) sample.push(p);
    }
    const examples = [];
    for (const {id} of sample) {
      const response = await agent.call('receiptrecheck.reconcile', {id});
      assert.equal(response.status, 'ok', response.message);
      const receipt = response.value;
      assert.equal(receipt.postedCents, data.ledger.filter(e => e.purchaseId === id).reduce((n, e) => n + e.amountCents, 0));
      assert.equal(receipt.lines.flatMap(l => l.awards).reduce((n, a) => n + a.postedCents, 0), receipt.postedCents);
      const record = {id, purchasedAt: receipt.purchasedAt, postedCents: receipt.postedCents};
      assert.deepEqual(receipt.terms, data.purchases.find(p => p.id === id).terms);
      record.promotions = receipt.terms.map(({id, revision, startsOn, endsOn}) => ({id, revision, startsOn, endsOn}));
      if (receipt.purchasedAt >= '2026-12-21') {
        record.current = receipt.terms.map(term => {
          const {id, revision, startsOn, endsOn} = live.get(term.id);
          return {id, revision, startsOn, endsOn};
        });
      }
      if (crossing?.id === id) {
        const claim = receipt.claims.find(c => c.id === 'correction-d848686d-2');
        const credit = receipt.entries.find(e => e.claimId === claim.id);
        assert.equal(claim.createdAt.slice(0, 7), '2025-12');
        assert.equal(credit.postedAt.slice(0, 7), '2026-01');
        record.crossMonth = {claim: claim.id, filed: claim.createdAt, credit: credit.id, posted: credit.postedAt};
      }
      examples.push(record);
    }
    const reset = await infra.call('env.reset', {expected_version: view.version});
    assert.equal(reset.status, 'ready');
    assert.deepEqual((await agent.call('receiptrecheck.overview')).value, view.value);
    return {account: account.id, clock: view.value.now, liveOffers: live.size,
      purchases: data.purchases.length, claims: data.claims.length,
      ledger: data.ledger.length, balanceCents: view.value.balanceCents, examples, differentShopperDenied: true,
      initialEpoch: loaded.version.epoch, resetEpoch: reset.version.epoch};
  } finally {
    await Promise.all([agent.close(), infra.close()]);
  }
}

async function main() {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-history-'));
  try {
    const results = [];
    for (const account of history.accounts) results.push(await replay(account, state));
    assert.equal(results.reduce((n, r) => n + r.purchases, 0), 216);
    const input = fs.readFileSync(path.join(root, 'data/history.json'), 'utf8').replace(/\r\n/g, '\n');
    const sha256 = crypto.createHash('sha256').update(input).digest('hex');
    const result = JSON.stringify({sha256, accounts: results}, null, 2) + '\n';
    if (process.argv.includes('--write-report')) fs.writeFileSync(path.join(root, 'evidence/history.json'), result);
    console.log('Imported, queried, isolated and reset all four histories, 216 purchases.');
  } finally {
    fs.rmSync(state, {recursive: true, force: true});
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
