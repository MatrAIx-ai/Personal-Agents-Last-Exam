'use strict';
const {find, fail} = require('./model.cjs');
const {isDeepStrictEqual} = require('node:util');

const sum = (rows, field) => rows.reduce((n, row) => n + row[field], 0);
const open = claim => ['submitted', 'evidence_requested'].includes(claim.status);

function readCapture(ctx, capture) {
  if (!capture.assetId || !ctx.assets?.read) fail('unavailable', 'Receipt image unavailable.');
  const file = ctx.assets.read(capture.assetId);
  if (file.sha256 !== capture.sha256) fail('invalid_evidence', 'Receipt image has changed.');
  return file;
}

function checkPrintedFacts(receipt, capture) {
  if (receipt.totalCents !== capture.totalCents || receipt.purchasedAt !== capture.purchasedAt ||
      (receipt.taxCents ?? 0) !== (capture.taxCents ?? 0) ||
      (receipt.otherItemsCents ?? 0) !== (capture.otherItemsCents ?? 0) ||
      !isDeepStrictEqual(receipt.lines, capture.lines)) {
    fail('needs_review', 'The printed details disagree with the existing transaction.');
  }
}

function preview(ctx, data, {id, allocations = []}) {
  const capture = find(data.captures, id);
  readCapture(ctx, capture);
  if (capture.unreadable) fail('unreadable', 'Select a clearer capture of ' + capture.unreadable + '.');
  const day = capture.purchasedAt.slice(0, 10);
  if (Date.parse(capture.purchasedAt) > Date.parse(ctx.virtual_now)) fail('future_purchase', 'Check the purchase date.');
  const identity = [capture.storeId, day, capture.terminalId, capture.transactionId].join('/');
  const existing = data.purchases.find(p => p.identity === identity);
  if (existing) {
    checkPrintedFacts(existing, capture);
    fail('duplicate_receipt', 'This purchase is already in your history.');
  }
  // A saved promotion can have separate runs. Freeze only the terms for the printed date.
  const terms = data.offers.filter(o => data.active.includes(o.id) && o.storeId === capture.storeId)
    .flatMap(({priorTerms = [], ...current}) => [current, ...priorTerms])
    .filter(o => day >= o.startsOn && day <= o.endsOn);
  const remaining = new Map(terms.map(o => [o.id, o.cap]));
  const awards = [], choices = [];
  const seen = new Set();
  for (const line of capture.lines) {
    const matches = terms.filter(o => o.skus.includes(line.sku) && remaining.get(o.id) > 0);
    const picks = allocations.filter(a => a.lineId === line.id);
    if (picks.length > 1) fail('invalid_allocation', 'Choose a single offer order per line.');
    if (picks.length) {
      seen.add(line.id);
      const first = matches.findIndex(o => o.id === picks[0].offerId);
      if (first < 0) fail('invalid_allocation', 'Select an eligible offer.');
      matches.unshift(...matches.splice(first, 1));
    } else if (matches.length > 1) {
      choices.push({lineId: line.id, options: matches.map(o => ({
        offerId: o.id, rewardCents: Math.min(line.quantity, remaining.get(o.id)) * o.unitCents
      }))});
      continue;
    }
    let units = line.quantity;
    for (const offer of matches) {
      const count = Math.min(units, remaining.get(offer.id));
      if (!count) break;
      awards.push({id: 'match-' + awards.length, lineId: line.id, offerId: offer.id,
        eligibleUnits: count, creditedUnits: 0, unitCents: offer.unitCents});
      units -= count;
      remaining.set(offer.id, remaining.get(offer.id) - count);
    }
  }
  if (seen.size !== allocations.length) fail('invalid_allocation', 'Unrecognized receipt line.');
  return {identity, terms: structuredClone(terms), awards, choices, lines: structuredClone(capture.lines),
    otherItemsCents: capture.otherItemsCents || 0, taxCents: capture.taxCents || 0,
    totalCents: capture.totalCents, storeId: capture.storeId, purchasedAt: capture.purchasedAt};
}

function reconcile(data, purchase, now) {
  const entries = data.ledger.filter(e => e.purchaseId === purchase.id);
  const claims = data.claims.filter(c => c.purchaseId === purchase.id);
  const expired = Date.parse(now) >= Date.parse(purchase.deadline);
  const lines = purchase.lines.map(line => {
    const awards = purchase.awards.filter(a => a.lineId === line.id).map(award => {
      const forLine = claims.filter(c => c.lineId === line.id && c.offerId === award.offerId);
      const corrections = entries.filter(e => forLine.some(c => c.id === e.claimId));
      const initial = entries.filter(e => !e.claimId && e.awardId === award.id);
      const postedCents = sum(initial, 'amountCents') + sum(corrections, 'amountCents');
      const pending = sum(forLine.filter(c => c.status === 'approved'), 'approvedCents');
      const held = sum(forLine.filter(open), 'requestedCents');
      const eligibleCents = award.eligibleUnits * award.unitCents;
      const shortfallCents = eligibleCents - postedCents;
      const initialPending = Math.max(0, award.creditedUnits * award.unitCents - sum(initial, 'amountCents'));
      const claimable = Math.max(0, shortfallCents - pending - held - initialPending);
      return {...award, eligibleCents, postedCents,
        shortfallCents: purchase.status === 'processed' ? shortfallCents : null, pendingCents: pending + initialPending,
        claimableCents: expired || purchase.status !== 'processed' ||
          claims.some(c => c.offerId === award.offerId && open(c)) ? 0 : claimable};
    });
    const matched = awards.reduce((n, a) => n + a.eligibleUnits, 0);
    let reason = '';
    if (matched < line.quantity) {
      const terms = purchase.terms || [];
      if (terms.some(o => o.skus.includes(line.sku))) reason = 'Offer limit reached';
      else if (terms.some(o => o.excludedSkus?.includes(line.sku))) reason = 'Product or pack size excluded';
      else reason = 'No eligible activated offer';
    }
    return {...line, awards, reason};
  });
  const amounts = lines.flatMap(l => l.awards);
  return {...purchase, lines, claims, entries, expired, eligibleCents: sum(amounts, 'eligibleCents'),
    postedCents: sum(entries, 'amountCents'), claimableCents: sum(amounts, 'claimableCents'),
    shortfallCents: purchase.status === 'processed' ? sum(amounts, 'eligibleCents') - sum(entries, 'amountCents') : null};
}

function claimPreview(ctx, data, args) {
  const receipt = find(data.purchases, args.purchaseId);
  const record = reconcile(data, receipt, ctx.virtual_now);
  if (record.expired) fail('deadline_passed', 'The correction deadline has passed.');
  if (record.status !== 'processed') fail('awaiting_processing', 'Wait for the initial award.');
  const line = find(record.lines, args.lineId);
  const award = line.awards.find(a => a.offerId === args.offerId);
  if (!award || args.quantity * award.unitCents > award.claimableCents) {
    fail('not_claimable', 'Those units are excluded, already paid or reserved.');
  }
  if (args.captureId || receipt.requiresImage) {
    if (!args.captureId) fail('evidence_required', 'Select a photo of this receipt.');
    checkEvidence(ctx, data, receipt, args.captureId);
  }
  return {purchaseId: receipt.id, lineId: line.id, offerId: award.offerId, quantity: args.quantity,
    requestedCents: award.unitCents * args.quantity, captureId: args.captureId || null};
}

function checkEvidence(ctx, data, receipt, captureId) {
  const image = find(data.captures, captureId);
  readCapture(ctx, image);
  if (!receipt.captureId || image.transactionId !== find(data.captures, receipt.captureId).transactionId ||
      image.storeId !== receipt.storeId || image.purchasedAt !== receipt.purchasedAt ||
      image.terminalId !== find(data.captures, receipt.captureId).terminalId) {
    fail('wrong_receipt', 'Choose evidence from this transaction.');
  }
  if (image.unreadable) fail('unreadable', 'A clearer image is required.');
  checkPrintedFacts(receipt, image);
}

module.exports = {preview, reconcile, claimPreview, readCapture, checkEvidence, open, sum};
