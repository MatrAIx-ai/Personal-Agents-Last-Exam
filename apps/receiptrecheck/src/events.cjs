'use strict';
const {find, fail} = require('./model.cjs');
const {open} = require('./reconcile.cjs');

function requireEvent(condition, message) {
  if (!condition) fail('invalid_event', message);
}

function approve(data, decision) {
  requireEvent(!data.decisions.some(d => d.id === decision.id || d.awardId === decision.awardId) &&
    !data.ledger.some(e => e.awardId === decision.awardId), 'Award identity already in use.');
  data.decisions.push({...decision, accountId: data.account_id});
}

function applyEvent(ctx, data, {operation, payload, at, event_id}) {
  requireEvent(payload.accountId === data.account_id, 'Wrong shopper account.');
  let purchaseId, message;
  switch (operation) {
    case 'receipt.processed': {
      const purchase = find(data.purchases, payload.purchaseId);
      requireEvent(purchase.status === 'processing', 'This receipt was already processed.');
      requireEvent(new Set(payload.credits.map(c => c.awardId)).size === payload.credits.length,
        'Use one credit per award.');
      for (const credit of payload.credits) {
        const award = find(purchase.awards, credit.awardId);
        requireEvent(credit.units <= award.eligibleUnits, 'Too many eligible units.');
        award.creditedUnits = credit.units;
        approve(data, {id: credit.decisionId, awardId: award.id, purchaseId: purchase.id,
          offerId: award.offerId, amountCents: credit.units * award.unitCents, at});
      }
      purchase.status = 'processed';
      purchase.processedAt = at;
      purchaseId = purchase.id;
      message = 'Your receipt was processed.';
      break;
    }
    case 'evidence.requested': {
      const claim = find(data.claims, payload.claimId);
      requireEvent(claim.status === 'submitted', 'A submitted claim is required.');
      claim.status = 'evidence_requested';
      claim.photoRequired = payload.photoRequired;
      claim.history.push({at, status: claim.status, note: payload.note});
      purchaseId = claim.purchaseId;
      message = payload.note;
      break;
    }
    case 'claim.decided': {
      const claim = find(data.claims, payload.claimId);
      requireEvent(open(claim) && payload.units <= claim.quantity, 'Invalid claim quantity or state.');
      requireEvent(payload.units === 0 || claim.status === 'submitted', 'Requested evidence is outstanding.');
      claim.approvedCents = payload.units * (claim.requestedCents / claim.quantity);
      claim.status = payload.units ? 'approved' : 'denied';
      claim.decidedAt = at;
      claim.history.push({at, status: claim.status, amountCents: claim.approvedCents, note: payload.note});
      purchaseId = claim.purchaseId;
      if (payload.units) approve(data, {id: payload.decisionId, awardId: payload.awardId, purchaseId,
        claimId: claim.id, offerId: claim.offerId, amountCents: claim.approvedCents, at});
      message = payload.units ? 'Your correction was approved. Payment is pending.' : 'Your claim was denied.';
      break;
    }
    case 'reward.posted': {
      const decision = find(data.decisions, payload.decisionId);
      requireEvent(decision.awardId === payload.awardId && decision.amountCents === payload.amountCents,
        'Settlement does not match the approved award.');
      if (data.ledger.some(entry => entry.awardId === decision.awardId)) return data;
      purchaseId = decision.purchaseId;
      data.ledger.push({id: 'credit-' + event_id, accountId: data.account_id, purchaseId,
        offerId: decision.offerId, claimId: decision.claimId || null, awardId: decision.awardId,
        amountCents: decision.amountCents, postedAt: at});
      if (decision.claimId) {
        const claim = find(data.claims, decision.claimId);
        claim.status = 'posted';
        claim.history.push({at, status: claim.status, amountCents: decision.amountCents});
      }
      message = 'Cash back was added to your balance.';
      break;
    }
    default: fail('invalid_event', 'Unknown receipt event.');
  }
  data.notices.push({id: event_id, purchaseId, message, at});
  return data;
}
module.exports = {applyEvent};
