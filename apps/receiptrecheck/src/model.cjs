'use strict';

function fail(code, message) {
  throw Object.assign(new Error(message), {code});
}

function find(rows, id) {
  const row = rows.find(item => item.id === id);
  if (!row) fail('not_found', 'This item is unavailable in the current account.');
  return row;
}

function unique(rows, key = 'id') {
  if (new Set(rows.map(row => row[key])).size !== rows.length) {
    fail('invalid_seed', 'Duplicate ' + key);
  }
}

function validateSeed(ctx, data) {
  const bound = ctx.binding.accounts.some(account => account.app_id === 'receiptrecheck' &&
    account.account_id === data.account_id && account.owner_person_id === data.owner_person_id);
  if (!bound || !ctx.binding.people.some(p => p.person_id === data.owner_person_id)) {
    fail('invalid_seed', 'The active shopper needs a matching person and account.');
  }
  const {purchases, captures, claims, ledger, offers, products, stores, decisions} = data;
  unique(products, 'sku');
  unique(stores);
  unique(offers);
  unique([...purchases, ...captures, ...claims, ...ledger, ...decisions]);
  unique(decisions, 'awardId');
  unique(purchases.flatMap(p => p.awards));
  unique(ledger, 'awardId');
  unique(purchases.filter(p => p.identity), 'identity');
  const skus = new Set(products.map(p => p.sku));
  for (const o of offers) {
    find(stores, o.storeId);
    const versions = [...(o.priorTerms || []), o];
    for (const [i, v] of versions.entries()) {
      if (v.id !== o.id || v.storeId !== o.storeId || !v.skus.length || v.skus.some(s => !skus.has(s)) ||
          v.startsOn > v.endsOn || !positive(v.revision) || !positive(v.cap) || !positive(v.unitCents) ||
          (i && (versions[i-1].endsOn >= v.startsOn || versions[i-1].revision >= v.revision))) {
        fail('invalid_seed', 'Invalid offer terms.');
      }
    }
  }
  for (const c of captures) {
    if (c.totalCents == null && c.unreadable !== 'total') fail('invalid_seed', 'Missing receipt total.');
    if (c.clearerId) {
      const full = find(captures, c.clearerId);
      if (!c.unreadable || full.unreadable ||
          ['storeId', 'terminalId', 'transactionId', 'purchasedAt'].some(k => c[k] !== full[k])) {
        fail('invalid_seed', 'A clearer photo must show the same purchase.');
      }
    }
  }
  for (const id of data.active) find(offers, id);
  for (const row of [...purchases, ...captures, ...claims, ...ledger, ...decisions]) {
    if (row.accountId !== data.account_id) fail('invalid_seed', 'A record belongs to another shopper.');
  }
  for (const item of [...purchases, ...captures]) {
    find(stores, item.storeId);
    unique(item.lines);
    if (!Number.isFinite(Date.parse(item.purchasedAt)) || !item.lines.length ||
        item.lines.some(line => !positive(line.quantity) || !skus.has(line.sku) ||
          !Number.isSafeInteger(line.priceCents) || line.priceCents < 0)) {
      fail('invalid_seed', 'Invalid receipt date, product, quantity or unit price.');
    }
    const allocated = new Map();
    const redeemed = new Map();
    for (const award of item.awards || []) {
      const line = find(item.lines, award.lineId);
      const offer = find(item.terms || [], award.offerId);
      allocated.set(line.id, (allocated.get(line.id) || 0) + award.eligibleUnits);
      redeemed.set(offer.id, (redeemed.get(offer.id) || 0) + award.eligibleUnits);
      if (allocated.get(line.id) > line.quantity || redeemed.get(offer.id) > offer.cap ||
          !offer.skus.includes(line.sku) || offer.unitCents !== award.unitCents || offer.storeId !== item.storeId) {
        fail('invalid_seed', 'Line allocation conflicts with frozen offer terms.');
      }
      if (!Number.isInteger(award.eligibleUnits) || award.eligibleUnits < 0 ||
          award.eligibleUnits > line.quantity || !Number.isInteger(award.creditedUnits) ||
          award.creditedUnits < 0 || award.creditedUnits > award.eligibleUnits || !positive(award.unitCents)) {
        fail('invalid_seed', 'Award exceeds the frozen line or has an invalid rate.');
      }
    }
  }
  const pending = new Set();
  for (const claim of claims) {
    const receipt = find(purchases, claim.purchaseId);
    const award = receipt.awards.find(a => a.lineId === claim.lineId && a.offerId === claim.offerId);
    if (!award || claim.quantity > award.eligibleUnits || claim.requestedCents !== claim.quantity * award.unitCents) {
      fail('invalid_seed', 'Correction does not match the original award.');
    }
    if (['submitted', 'evidence_requested'].includes(claim.status)) {
      const key = receipt.id + '/' + claim.offerId;
      if (pending.has(key)) fail('invalid_seed', 'Only one open correction is allowed per purchase and offer.');
      pending.add(key);
    }
    if (!positive(claim.quantity) || !positive(claim.requestedCents) ||
        (claim.approvedCents != null && (claim.approvedCents < 0 || claim.approvedCents > claim.requestedCents))) {
      fail('invalid_seed', 'Invalid correction amount.');
    }
  }
  for (const entry of ledger) {
    const purchase = find(purchases, entry.purchaseId);
    if (entry.claimId) {
      const claim = find(claims, entry.claimId);
      if (claim.purchaseId !== purchase.id || claim.offerId !== entry.offerId ||
          claim.status !== 'posted' || claim.approvedCents !== entry.amountCents) {
        fail('invalid_seed', 'The posted credit does not match its approved correction.');
      }
    } else {
      const award = find(purchase.awards, entry.awardId);
      if (award.offerId !== entry.offerId || entry.amountCents !== award.unitCents * award.creditedUnits) {
        fail('invalid_seed', 'Initial credit does not match the processed award.');
      }
    }
    if (!positive(entry.amountCents) || !Number.isFinite(Date.parse(entry.postedAt))) {
      fail('invalid_seed', 'Invalid posting.');
    }
  }
}

function positive(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function records(data) {
  return [...data.captures, ...data.purchases, ...data.claims, ...data.ledger];
}

module.exports = {
  validateSeed, records,
  objects: data => records(data).map(row => row.id),
  references: () => [],
  assetReferences: data => data.captures.filter(c => c.assetId).map(c => ({
    asset_id: c.assetId, object_type: 'capture', object_id: c.id
  })),
  find, fail, positive
};
