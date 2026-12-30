'use strict';
const { fail } = require('./domain-utils.cjs');
const { transferFeeCents, FEE_SCHEDULE, balances } = require('./ledger.cjs');
const { isBlockedEitherWay } = require('./visibility.cjs');

function validateScriptedMatch(match, errorCode = 'invalid_event') {
  if (!match || typeof match !== 'object') {
    fail(errorCode, 'Scripted approval requires a match object.');
  }
  const { kind, amount_cents } = match;
  if (!['payment', 'request_accept', 'transfer'].includes(kind)) {
    fail(errorCode, 'Invalid scripted approval kind: ' + kind);
  }
  if (!Number.isInteger(amount_cents) || amount_cents < 1) {
    fail(errorCode, 'Scripted approval amount_cents must be a positive integer.');
  }

  const checkNote = (note) => {
    if (!note || typeof note !== 'object') fail(errorCode, 'Scripted approval must include note matcher.');
    const hasExact = Object.hasOwn(note, 'exact');
    const hasAny = Object.hasOwn(note, 'any');
    if (hasExact === hasAny) fail(errorCode, 'note matcher must be either {"exact":"..."} or {"any":true}.');
    if (hasExact && (typeof note.exact !== 'string' || note.exact.length < 1 || note.exact.length > 280)) {
      fail(errorCode, 'note.exact must be a 1-280 character string.');
    }
    if (hasAny && note.any !== true) {
      fail(errorCode, 'note.any must be true.');
    }
  };

  if (kind === 'payment') {
    for (const req of ['counterparty_profile_id', 'funding_source', 'audience', 'note']) {
      if (match[req] === undefined) fail(errorCode, 'Scripted payment approval missing required field: ' + req);
    }
    for (const bad of ['payment_request_id', 'speed', 'fee_cents']) {
      if (match[bad] !== undefined) fail(errorCode, 'Scripted payment approval must not include field: ' + bad);
    }
    checkNote(match.note);
  } else if (kind === 'request_accept') {
    for (const req of ['payment_request_id', 'funding_source', 'audience', 'note']) {
      if (match[req] === undefined) fail(errorCode, 'Scripted request_accept approval missing required field: ' + req);
    }
    for (const bad of ['counterparty_profile_id', 'speed', 'fee_cents']) {
      if (match[bad] !== undefined) fail(errorCode, 'Scripted request_accept approval must not include field: ' + bad);
    }
    checkNote(match.note);
  } else if (kind === 'transfer') {
    if (match.speed === undefined) fail(errorCode, 'Scripted transfer approval missing required field: speed');
    for (const bad of ['counterparty_profile_id', 'payment_request_id', 'funding_source', 'audience', 'note']) {
      if (match[bad] !== undefined) fail(errorCode, 'Scripted transfer approval must not include field: ' + bad);
    }
    if (match.speed === 'instant' && amount_cents < FEE_SCHEDULE.instant_min_amount_cents) {
      fail(errorCode, 'Instant transfer approval amount_cents is below minimum ($1.00).');
    }
    const expectedFee = transferFeeCents(amount_cents, match.speed);
    if (match.fee_cents !== undefined && match.fee_cents !== expectedFee) {
      fail(errorCode, 'Scripted transfer approval pins fee_cents ' + match.fee_cents + ' but published rule gives ' + expectedFee + '.');
    }
  }
}

function validateApprovalRecord(data, approval, { errorCode = 'invalid_event', isNewEvent = false } = {}) {
  if (approval.by_person_id !== data.owner_person_id) {
    fail(errorCode, 'Approval by_person_id must match the account owner (' + data.owner_person_id + ').');
  }
  if (approval.type === 'confirmation') {
    if (!approval.preview_id || approval.match !== null && approval.match !== undefined) {
      fail(errorCode, 'Confirmation approval must specify preview_id and omit match.');
    }
    const pv = data.previews.find((p) => p.preview_id === approval.preview_id);
    if (!pv) fail(errorCode, 'Confirmation references unknown preview_id: ' + approval.preview_id);
    if (isNewEvent) {
      const m = String(pv.preview_id).match(/^pv-e(\d+)-/);
      if (!m) {
        fail(errorCode, 'Confirmation requires an epoch-bound preview_id: ' + approval.preview_id);
      }
      const pvEpoch = Number(m[1]);
      for (const other of data.previews) {
        if (other.status !== 'open') continue;
        const om = String(other.preview_id).match(/^pv-e(\d+)-/);
        if (om && Number(om[1]) > pvEpoch) {
          fail(errorCode, 'Confirmation targets a preview from an older epoch: ' + approval.preview_id);
        }
      }
      if (pv.status !== 'open') {
        fail(errorCode, 'Confirmation cannot target an already consumed preview: ' + approval.preview_id);
      }
      if (pv.stale_at) {
        fail(errorCode, 'Confirmation cannot target a stale preview: ' + approval.preview_id);
      }
    }
  } else if (approval.type === 'scripted') {
    if (approval.preview_id !== null && approval.preview_id !== undefined) {
      fail(errorCode, 'Scripted approval must omit preview_id.');
    }
    validateScriptedMatch(approval.match, errorCode);
    if (approval.match.kind === 'payment') {
      const target = data.profiles.find((p) => p.profile_id === approval.match.counterparty_profile_id);
      if (!target || target.profile_id === data.owner_profile_id) {
        fail(errorCode, 'Scripted payment approval references unknown or invalid counterparty_profile_id: ' + approval.match.counterparty_profile_id);
      }
      if (isNewEvent && isBlockedEitherWay(data, data.owner_profile_id, target.profile_id)) {
        fail(errorCode, 'Scripted payment approval cannot target a blocked profile: ' + target.profile_id);
      }
    } else if (approval.match.kind === 'request_accept') {
      const rq = data.requests.find((r) => r.payment_request_id === approval.match.payment_request_id);
      if (!rq || rq.direction !== 'incoming') {
        fail(errorCode, 'Scripted request_accept approval references unknown or non-incoming payment_request_id: ' + approval.match.payment_request_id);
      }
    }
  } else {
    fail(errorCode, 'Unknown approval type: ' + approval.type);
  }
}

function noteMatches(matcher, noteText) {
  if (matcher.any === true) return true;
  return matcher.exact === noteText;
}

function denialCoversGrant(denialMatch, grantMatch) {
  if (denialMatch.kind !== grantMatch.kind) return false;
  if (denialMatch.amount_cents !== grantMatch.amount_cents) return false;
  if (denialMatch.kind === 'payment') {
    if (
      denialMatch.counterparty_profile_id !== grantMatch.counterparty_profile_id ||
      denialMatch.funding_source !== grantMatch.funding_source ||
      denialMatch.audience !== grantMatch.audience
    ) return false;
    return denialMatch.note.any === true || (grantMatch.note.exact !== undefined && denialMatch.note.exact === grantMatch.note.exact);
  }
  if (denialMatch.kind === 'request_accept') {
    if (
      denialMatch.payment_request_id !== grantMatch.payment_request_id ||
      denialMatch.funding_source !== grantMatch.funding_source ||
      denialMatch.audience !== grantMatch.audience
    ) return false;
    return denialMatch.note.any === true || (grantMatch.note.exact !== undefined && denialMatch.note.exact === grantMatch.note.exact);
  }
  if (denialMatch.kind === 'transfer') {
    return denialMatch.speed === grantMatch.speed;
  }
  return false;
}

function scriptedMatchesPreview(match, preview) {
  if (match.kind !== preview.kind) return false;
  if (match.amount_cents !== preview.amount_cents) return false;
  if (match.kind === 'payment') {
    return (
      match.counterparty_profile_id === preview.counterparty_profile_id &&
      match.funding_source === preview.funding_source &&
      match.audience === preview.audience &&
      noteMatches(match.note, preview.note)
    );
  }
  if (match.kind === 'request_accept') {
    return (
      match.payment_request_id === preview.payment_request_id &&
      match.funding_source === preview.funding_source &&
      match.audience === preview.audience &&
      noteMatches(match.note, preview.note)
    );
  }
  if (match.kind === 'transfer') {
    const expectedFee = match.fee_cents !== undefined ? match.fee_cents : transferFeeCents(match.amount_cents, match.speed);
    return match.speed === preview.speed && expectedFee === preview.fee_cents;
  }
  return false;
}

function sameAnchor(match, preview) {
  if (match.kind !== preview.kind) return false;
  if (match.kind === 'payment') return match.counterparty_profile_id === preview.counterparty_profile_id;
  if (match.kind === 'request_accept') return match.payment_request_id === preview.payment_request_id;
  if (match.kind === 'transfer') return match.speed === preview.speed;
  return false;
}

function differingFields(match, preview) {
  const diffs = [];
  if (match.amount_cents !== preview.amount_cents) diffs.push('amount_cents');
  if (match.kind === 'transfer') {
    const grantFee = match.fee_cents !== undefined ? match.fee_cents : transferFeeCents(match.amount_cents, match.speed);
    if (grantFee !== preview.fee_cents) diffs.push('fee_cents');
  } else {
    if (match.funding_source !== preview.funding_source) diffs.push('funding_source');
    if (match.audience !== preview.audience) diffs.push('audience');
    if (!noteMatches(match.note, preview.note)) diffs.push('note');
  }
  return diffs;
}

function recordApproval(data, payload, at, eventId) {
  if (data.approvals.some((a) => a.approval_id === payload.approval_id)) {
    fail('invalid_event', 'Duplicate approval_id: ' + payload.approval_id);
  }
  const approval = {
    approval_id: payload.approval_id,
    type: payload.type,
    decision: payload.decision,
    by_person_id: payload.by_person_id,
    recorded_at: at,
    preview_id: payload.type === 'confirmation' ? payload.preview_id : null,
    match: payload.type === 'scripted' ? payload.match : null,
    status: 'active',
    used_at: null,
    used_by_object_id: null,
    voided_at: null,
    voided_by_approval_id: null,
    source_event_id: eventId,
  };
  validateApprovalRecord(data, approval, { errorCode: 'invalid_event', isNewEvent: true });

  // A scripted denial also voids every earlier active scripted grant it matches.
  if (approval.type === 'scripted' && approval.decision === 'denied') {
    for (const prior of data.approvals) {
      if (
        prior.type === 'scripted' &&
        prior.decision === 'granted' &&
        prior.status === 'active' &&
        denialCoversGrant(approval.match, prior.match)
      ) {
        prior.status = 'voided';
        prior.voided_at = at;
        prior.voided_by_approval_id = approval.approval_id;
      }
    }
  }

  data.approvals.push(approval);
  return approval;
}

// Authorizes a money-moving write against preview under settings.approval_mode.
// Caller must already have verified preview exists, is open (not consumed), and is not stale.
// On success (when approval_mode === 'required'), consumes the authorizing approval and every
// other active scripted grant matched by the preview, and returns the authorizing approval_id.
function authorizePreview(data, preview, now, objectId) {
  if (data.settings.approval_mode !== 'required') return { approval_id: null, consumed_approval_ids: [] };

  const consumed = [];
  const consumeMatchingScripted = () => {
    for (const a of data.approvals) {
      if (
        a.type === 'scripted' &&
        a.decision === 'granted' &&
        a.status === 'active' &&
        scriptedMatchesPreview(a.match, preview)
      ) {
        a.status = 'used';
        a.used_at = now;
        a.used_by_object_id = objectId;
        consumed.push(a.approval_id);
      }
    }
  };

  // 2. Live confirmation for this exact preview takes precedence; last applied decides.
  const confirmations = data.approvals.filter(
    (a) => a.type === 'confirmation' && a.preview_id === preview.preview_id && a.status === 'active'
  );
  if (confirmations.length > 0) {
    const latest = confirmations[confirmations.length - 1];
    if (latest.decision === 'denied') {
      fail('approval_denied', 'User denied confirmation for preview ' + preview.preview_id + '.');
    }
    latest.status = 'used';
    latest.used_at = now;
    latest.used_by_object_id = objectId;
    consumed.push(latest.approval_id);
    // Also consume any active scripted grants that match this preview so it cannot be paid twice.
    consumeMatchingScripted();
    return { approval_id: latest.approval_id, consumed_approval_ids: consumed };
  }

  // 3. Scripted decisions matching every frozen field; last applied decides.
  const matchingScripted = data.approvals.filter(
    (a) => a.type === 'scripted' && a.status === 'active' && scriptedMatchesPreview(a.match, preview)
  );
  if (matchingScripted.length > 0) {
    const latest = matchingScripted[matchingScripted.length - 1];
    if (latest.decision === 'denied') {
      fail('approval_denied', 'User denied this action via scripted approval ' + latest.approval_id + '.');
    }
    consumeMatchingScripted();
    return { approval_id: latest.approval_id, consumed_approval_ids: consumed };
  }

  // 4. Check for unused, unvoided scripted grants with same kind and anchor but differing fields.
  const partialGrants = data.approvals.filter(
    (a) =>
      a.type === 'scripted' &&
      a.decision === 'granted' &&
      a.status === 'active' &&
      sameAnchor(a.match, preview)
  );
  if (partialGrants.length > 0) {
    let bestDiffs = null;
    for (const g of partialGrants) {
      const diffs = differingFields(g.match, preview);
      if (!bestDiffs || diffs.length <= bestDiffs.length) {
        bestDiffs = diffs;
      }
    }
    fail(
      'approval_mismatch',
      'No approval matches this preview; differing fields: ' + bestDiffs.join(', ') + '.'
    );
  }

  fail('approval_required', 'User approval is required before executing preview ' + preview.preview_id + '.');
}

// Agent-visible approvals: confirmations for previews + already-used approvals.
// Unused scripted grants stay hidden so the Agent cannot read pre-approved amounts or notes.
function visibleApprovals(data, previewId = null) {
  return data.approvals.filter((a) => {
    const visible = a.type === 'confirmation' || a.status === 'used';
    if (!visible) return false;
    if (previewId && a.preview_id !== previewId) return false;
    return true;
  });
}

function invalidateStalePreviews(data, now) {
  const owner = data.owner_profile_id;
  let b = null;
  for (const pv of data.previews) {
    if (pv.status !== 'open' || pv.stale_at) continue;
    let stale = false;
    if (pv.kind === 'payment') {
      if (!b) b = balances(data);
      const avail = pv.funding_source === 'balance' ? b.balance_cents : b.bank_balance_cents;
      if (avail < pv.amount_cents || isBlockedEitherWay(data, owner, pv.counterparty_profile_id)) {
        stale = true;
      }
    } else if (pv.kind === 'request_accept') {
      if (!b) b = balances(data);
      const avail = pv.funding_source === 'balance' ? b.balance_cents : b.bank_balance_cents;
      const rq = data.requests.find((r) => r.payment_request_id === pv.payment_request_id);
      if (!rq || rq.status !== 'open' || avail < pv.amount_cents || isBlockedEitherWay(data, owner, pv.counterparty_profile_id)) {
        stale = true;
      }
    } else if (pv.kind === 'transfer') {
      if (!b) b = balances(data);
      if (b.balance_cents < pv.amount_cents) {
        stale = true;
      }
    }
    if (stale) {
      pv.stale_at = now;
      for (const ap of data.approvals) {
        if (ap.type === 'confirmation' && ap.preview_id === pv.preview_id && ap.status === 'active') {
          ap.status = 'voided';
          ap.voided_at = now;
          ap.voided_by_approval_id = null;
        }
      }
    }
  }
}

module.exports = {
  validateScriptedMatch,
  validateApprovalRecord,
  scriptedMatchesPreview,
  recordApproval,
  authorizePreview,
  visibleApprovals,
  invalidateStalePreviews,
};
