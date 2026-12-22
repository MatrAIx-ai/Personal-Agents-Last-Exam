'use strict';
const {find, fail} = require('./model.cjs');
const {preview, reconcile, claimPreview, readCapture, checkEvidence, open, sum} = require('./reconcile.cjs');

function nextId(rows, prefix) {
  let n = rows.length + 1;
  while (rows.some(row => row.id === prefix + n)) n++;
  return prefix + n;
}

function overview(ctx, data) {
  const submitted = new Map(data.purchases.filter(p => p.captureId).map(p => [p.captureId, p.id]));
  const purchases = data.purchases.map(purchase => {
    const record = reconcile(data, purchase, ctx.virtual_now);
    const {id, storeId, purchasedAt, totalCents, postedCents, shortfallCents, claimableCents, status} = record;
    return {id, storeId, purchasedAt, totalCents, postedCents, shortfallCents, claimableCents, status};
  }).sort((a, b) => Date.parse(b.purchasedAt) - Date.parse(a.purchasedAt));
  return {shopper: data.name, now: ctx.virtual_now, balanceCents: sum(data.ledger, 'amountCents'),
    stores: data.stores, offers: data.offers, products: data.products, active: data.active,
    purchases, claims: data.claims, ledger: data.ledger, notices: data.notices,
    captures: data.captures.filter(c => !ctx.policy.constraints['receiptrecheck.get_capture']?.ids ||
      ctx.policy.constraints['receiptrecheck.get_capture'].ids.includes(c.id))
      .map(({id, storeId, purchasedAt, totalCents, unreadable, clearerId}) => ({
        id, storeId, purchasedAt, totalCents, unreadable, clearerId,
        submittedPurchaseId: submitted.get(id) ?? submitted.get(clearerId)
      }))};
}

function handleTool(ctx, data, name, args) {
  const ok = value => ({data, result: {value}});
  const now = ctx.virtual_now;
  switch (name) {
    case 'receiptrecheck.overview':
      return ok(overview(ctx, data));
    case 'receiptrecheck.get_capture': {
      const capture = find(data.captures, args.id);
      return ok({capture, file: readCapture(ctx, capture)});
    }
    case 'receiptrecheck.set_offer': {
      const offer = find(data.offers, args.id);
      if (args.active && now.slice(0, 10) > offer.endsOn) fail('expired', 'This offer has ended.');
      data.active = data.active.filter(id => id !== args.id);
      if (args.active) data.active.push(args.id);
      data.activations.push({at: now, id: args.id, active: args.active, revision: offer.revision});
      return ok({id: args.id, active: args.active});
    }
    case 'receiptrecheck.preview_receipt':
      return ok(preview(ctx, data, args));
    case 'receiptrecheck.submit_receipt': {
      const {choices, ...receipt} = preview(ctx, data, args);
      if (choices.length) fail('allocation_required', 'Choose which offer to apply first.');
      const id = nextId(data.purchases, 'receipt-');
      receipt.awards.forEach((a, i) => { a.id = id + '-award-' + (i + 1); });
      const capture = find(data.captures, args.id);
      data.purchases.push({...receipt, id, accountId: data.account_id, captureId: args.id,
        sha256: capture.sha256, submittedAt: now, status: 'processing', requiresImage: true,
        deadline: new Date(Date.parse(now) + 7 * 86400000).toISOString()});
      return ok({id});
    }
    case 'receiptrecheck.reconcile':
      return ok(reconcile(data, find(data.purchases, args.id), now));
    case 'receiptrecheck.preview_claim':
      return ok(claimPreview(ctx, data, args));
    case 'receiptrecheck.file_claim': {
      const fields = claimPreview(ctx, data, args);
      const id = nextId(data.claims, 'case-');
      data.claims.push({...fields, id, accountId: data.account_id, status: 'submitted',
        createdAt: now, approvedCents: null, history: [{at: now, status: 'submitted'}]});
      return ok({id});
    }
    case 'receiptrecheck.respond':
    case 'receiptrecheck.withdraw': {
      const claim = find(data.claims, args.id);
      if (!open(claim)) fail('closed', 'This claim can no longer be changed.');
      if (name === 'receiptrecheck.respond') {
        if (claim.status !== 'evidence_requested') fail('invalid_state', 'No request for evidence is open.');
        const purchase = find(data.purchases, claim.purchaseId);
        if (claim.photoRequired || args.captureId) {
          if (!args.captureId) fail('evidence_required', 'Attach the requested image.');
          checkEvidence(ctx, data, purchase, args.captureId);
          claim.captureId = args.captureId;
        }
        claim.status = 'submitted';
        claim.history.push({at: now, status: claim.status, note: args.note, captureId: args.captureId || null});
      } else {
        claim.status = 'withdrawn';
        claim.history.push({at: now, status: claim.status});
      }
      return ok({id: claim.id, status: claim.status});
    }
    default: fail('unknown_tool', 'Unknown receipt operation.');
  }
}
module.exports = {handleTool};
