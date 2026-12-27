'use strict';
const {
  OPEN_RUNNING_STATES,
  TOLLED_STATES,
  TERMINAL_STATES,
  check,
  hash,
  findOrThrow,
  zonedIsoTimestamp,
  resumeStatutoryClock,
  computeAppealDeadline,
  decodeAndVerifyFile,
} = require('./model.cjs');
const { buildNotice } = require('./notices.cjs');

function seqFor(req) {
  return (
    req.correspondence.length +
    req.amendments.length +
    req.fee_ledger.length +
    req.clock_ledger.length +
    req.release_batches.length +
    1
  );
}

function resolveRequestTarget(data, payload) {
  const hasExplicit = typeof payload.request_id === 'string' && payload.request_id.length > 0;
  const hasMatch = payload.match && typeof payload.match === 'object';
  check(
    hasExplicit || hasMatch,
    'invalid_event',
    'Request event payload requires either request_id or match selector.',
  );

  if (hasExplicit) {
    const found = data.requests.find((r) => r.id === payload.request_id);
    check(found, 'event_target_not_found', `No FOIA request matched request_id: ${payload.request_id}`);
    return found;
  }

  const m = payload.match;
  const policy = payload.match_policy || 'unique';
  const candidates = data.requests.filter((r) => {
    if (r.account_id !== m.account_id) return false;
    if (r.component_id !== m.component_id) return false;
    if (r.state !== m.state) return false;
    if (m.requester_category && r.requester_category !== m.requester_category) return false;
    if (
      m.record_types_any &&
      !m.record_types_any.some((rt) => r.record_types.includes(rt))
    ) {
      return false;
    }
    if (
      m.title_contains &&
      !r.title.toLowerCase().includes(m.title_contains.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) {
    check(false, 'event_target_not_found', 'Selector matched 0 FOIA requests.');
  }
  if (candidates.length > 1 && policy === 'unique') {
    const candidate_ids = candidates.map((c) => c.id).sort();
    check(
      false,
      'ambiguous_event_target',
      `Selector matched ${candidates.length} requests under unique policy (${candidate_ids.join(', ')})`,
      { candidate_ids },
    );
  }
  const ordered = candidates.slice().sort((a, b) => {
    const ta = Date.parse(a.submitted_at || a.created_at);
    const tb = Date.parse(b.submitted_at || b.created_at);
    return ta !== tb ? ta - tb : a.id.localeCompare(b.id);
  });
  return policy === 'latest_matching' ? ordered[ordered.length - 1] : ordered[0];
}

function resolveAppealTarget(data, payload) {
  const hasExplicit = typeof payload.appeal_id === 'string' && payload.appeal_id.length > 0;
  const hasMatch = payload.parent_request_match && typeof payload.parent_request_match === 'object';
  check(
    hasExplicit || hasMatch,
    'invalid_event',
    'appeal_decided payload requires either appeal_id or parent_request_match.',
  );

  if (hasExplicit) {
    const found = data.appeals.find((a) => a.appeal_id === payload.appeal_id);
    check(found, 'event_target_not_found', `No appeal matched appeal_id: ${payload.appeal_id}`);
    return found;
  }

  const m = payload.parent_request_match;
  const policy = payload.match_policy || 'unique';
  const reqById = new Map(data.requests.map((r) => [r.id, r]));
  const candidates = data.appeals.filter((ap) => {
    if (ap.account_id !== m.account_id) return false;
    if (ap.component_id !== m.component_id) return false;
    if (ap.state !== m.appeal_state) return false;
    const parent = reqById.get(ap.foia_request_id);
    if (!parent) return false;
    if (m.request_state && parent.state !== m.request_state) return false;
    return true;
  });

  if (candidates.length === 0) {
    check(false, 'event_target_not_found', 'parent_request_match matched 0 appeals.');
  }
  if (candidates.length > 1 && policy === 'unique') {
    const candidate_ids = candidates.map((c) => c.appeal_id).sort();
    check(
      false,
      'ambiguous_event_target',
      `parent_request_match matched ${candidates.length} appeals under unique policy (${candidate_ids.join(', ')})`,
      { candidate_ids },
    );
  }
  const ordered = candidates.slice().sort((a, b) => {
    const ta = Date.parse(a.submitted_at);
    const tb = Date.parse(b.submitted_at);
    return ta !== tb ? ta - tb : a.appeal_id.localeCompare(b.appeal_id);
  });
  return policy === 'latest_matching' ? ordered[ordered.length - 1] : ordered[0];
}

function importEventReleaseItems(ctx, data, req, rawItems) {
  return rawItems.map((it) => {
    if (it.disposition === 'withheld_full') {
      check(
        it.exemptions && it.exemptions.length > 0,
        'invalid_event',
        `withheld_full item ${it.item_id} must cite at least one statutory exemption.`,
      );
      return {
        item_id: it.item_id,
        title: it.title,
        disposition: 'withheld_full',
        exemptions: [...it.exemptions],
        pages_released: 0,
        pages_withheld: Math.max(1, it.pages_withheld),
        asset_id: null,
        filename: null,
        mime_type: null,
        bytes: null,
        sha256: null,
        available: false,
        locked_in_appeal: false,
        inline_base64: null,
      };
    }

    check(it.file, 'invalid_event', `Released item ${it.item_id} requires a file object.`);
    const { bytes, sha256 } = decodeAndVerifyFile(it.file, 262144);
    let asset_id;
    if (ctx.assets && typeof ctx.assets.add === 'function') {
      [asset_id] = ctx.assets.add({
        object_type: 'foia_request',
        object_id: req.id,
        files: [it.file],
      });
    } else {
      asset_id =
        'att-' +
        hash(
          JSON.stringify([
            'foildesk',
            data.account_id,
            'foia_request',
            req.id,
            it.file.filename,
            sha256,
          ]),
        ).slice(0, 40);
    }
    return {
      item_id: it.item_id,
      title: it.title,
      disposition: it.disposition,
      exemptions: [...(it.exemptions || [])],
      pages_released: Math.max(1, it.pages_released),
      pages_withheld: it.pages_withheld || 0,
      asset_id,
      filename: it.file.filename,
      mime_type: it.file.mime_type,
      bytes: bytes.length,
      sha256,
      available: true,
      locked_in_appeal: false,
      inline_base64: it.file.base64,
    };
  });
}

function applyEvent(ctx, data, event) {
  const { operation, at, payload } = event;
  const atMs = Date.parse(at);

  if (operation === 'foildesk.agency.appeal_decided') {
    const appeal = resolveAppealTarget(data, payload);
    check(
      ['submitted', 'under_review'].includes(appeal.state),
      'appeal_already_decided',
      `Appeal ${appeal.appeal_id} is already in terminal decision state: ${appeal.state}`,
    );
    check(
      atMs >= Date.parse(appeal.updated_at),
      'event_timestamp_out_of_order',
      'Event timestamp precedes target appeal last update.',
    );
    const parent = findOrThrow(data.requests, 'id', appeal.foia_request_id, 'not_found');
    const comp = findOrThrow(data.agency_components, 'component_id', appeal.component_id, 'not_found');

    appeal.state = payload.decision;
    appeal.decided_at = at;
    appeal.updated_at = at;
    appeal.decision_summary = payload.summary;
    appeal.correspondence.push({
      entry_id: `${appeal.appeal_id}-corr-${appeal.correspondence.length + 1}`,
      at,
      actor: 'agency',
      kind: 'appeal_decided',
      summary: `Appeal ruling (${payload.decision}): ${payload.summary}`,
    });

    // Unlock contested items on parent request.
    for (const b of parent.release_batches) {
      for (const it of b.items) {
        if (appeal.contested_item_ids.includes(it.item_id)) {
          it.locked_in_appeal = false;
        }
      }
    }

    if (payload.items && payload.items.length > 0) {
      const imported = importEventReleaseItems(ctx, data, parent, payload.items);
      parent.release_batches.push({
        batch_id: `batch-${appeal.appeal_id}-remand`,
        released_at: at,
        is_final: true,
        summary: `Supplemental disclosure upon administrative appeal (${payload.decision}): ${payload.summary}`,
        items: imported,
      });
    }
    if (payload.decision === 'reversed_released' && parent.state === 'denied') {
      parent.state = 'completed_full';
    } else if (payload.decision === 'remanded_partial' && OPEN_RUNNING_STATES.has(parent.state)) {
      parent.state = 'acknowledged';
    }
    parent.updated_at = at;
    parent.correspondence.push({
      entry_id: `${parent.id}-corr-${parent.correspondence.length + 1}`,
      at,
      actor: 'agency',
      kind: 'appeal_decided',
      summary: `Agency issued appeal determination (${payload.decision}): ${payload.summary}`,
    });

    data.notices.push(
      buildNotice(data, {
        objectType: 'appeal',
        objectId: appeal.appeal_id,
        noticeKind: 'appeal_decided',
        sequence: appeal.correspondence.length,
        at,
        subject: `FOIA appeal decision (${payload.decision}): ${appeal.tracking_number}`,
        title: `Administrative appeal ${appeal.tracking_number} decided: ${payload.decision}`,
        bodyText: `${comp.name} issued a final administrative appeal decision (${payload.decision}) on appeal ${appeal.appeal_id} (request ${parent.id}): ${payload.summary}`,
        routeId: 'appeal-detail',
      }),
    );
    return data;
  }

  // All remaining 7 operations target a foia_request.
  const req = resolveRequestTarget(data, payload);
  check(
    atMs >= Date.parse(req.updated_at),
    'event_timestamp_out_of_order',
    `Event timestamp (${at}) precedes request ${req.id} last update (${req.updated_at}).`,
  );
  const comp = findOrThrow(data.agency_components, 'component_id', req.component_id, 'not_found');

  switch (operation) {
    case 'foildesk.agency.acknowledged': {
      check(
        !TERMINAL_STATES.has(req.state) && req.state !== 'draft',
        'request_already_terminal',
        `Cannot acknowledge request in state: ${req.state}`,
      );
      const dueAt = zonedIsoTimestamp(payload.statutory_due_date, '17:00:00', comp.timezone);
      req.state = 'acknowledged';
      req.agency_tracking_code = payload.agency_tracking_code;
      req.track = payload.track;
      req.statutory_due_at = dueAt;
      req.tolled_since = null;
      req.updated_at = at;
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'agency',
        kind: 'agency_acknowledged',
        summary: `${comp.name} acknowledged FOIA request as ${payload.agency_tracking_code} on ${payload.track} track (due ${payload.statutory_due_date}).`,
      });
      req.clock_ledger.push({
        entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
        at,
        action: 'agency_acknowledged',
        clock_status: 'running',
        statutory_due_at: dueAt,
        note: payload.note || `Assigned ${payload.agency_tracking_code} on ${payload.track} track.`,
      });
      data.notices.push(
        buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'agency_acknowledged',
          sequence: seqFor(req),
          at,
          subject: `FOIA acknowledgement: ${payload.agency_tracking_code} (${comp.abbreviation})`,
          title: `${comp.name} assigned tracking number ${payload.agency_tracking_code}`,
          bodyText: `Your FOIA request ${req.id} ("${req.title}") was acknowledged by ${comp.name} on the ${payload.track} track. Statutory due timestamp: ${dueAt}.`,
          routeId: 'request-detail',
        }),
      );
      return data;
    }

    case 'foildesk.agency.clarification_requested': {
      check(
        OPEN_RUNNING_STATES.has(req.state),
        'invalid_state_transition',
        `Clarification toll requires an open running request; current state is ${req.state}.`,
      );
      check(
        req.clarification_toll_count === 0,
        'clarification_toll_exhausted',
        '5 U.S.C. § 552(a)(6)(A)(ii)(I) permits at most one agency scope-clarification clock toll per request.',
      );
      req.clarification_toll_count = 1;
      req.state = 'clarification_tolled';
      req.tolled_since = at;
      req.open_clarification = {
        prompt: payload.prompt,
        response_due_at: payload.response_due_at,
        requested_at: at,
      };
      req.updated_at = at;
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'agency',
        kind: 'clarification_requested',
        summary: `Scope clarification requested (tolling statutory clock): ${payload.prompt}`,
      });
      req.clock_ledger.push({
        entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
        at,
        action: 'clarification_tolled',
        clock_status: 'paused',
        statutory_due_at: req.statutory_due_at,
        note: `Clock paused pending requester clarification (due ${payload.response_due_at}).`,
      });
      data.notices.push(
        buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'clarification_requested',
          sequence: seqFor(req),
          at,
          subject: `FOIA clarification required: ${code}`,
          title: `Clarification request tolls FOIA clock on ${code}`,
          bodyText: `${comp.name} paused your statutory clock on request ${req.id} pending clarification by ${payload.response_due_at}: "${payload.prompt}"`,
          routeId: 'request-detail',
        }),
      );
      return data;
    }

    case 'foildesk.agency.fee_estimated': {
      check(
        OPEN_RUNNING_STATES.has(req.state) || req.state === 'fee_tolled',
        'invalid_state_transition',
        `Fee estimate requires an open request; current state is ${req.state}.`,
      );
      req.current_fee_estimate_cents = payload.estimated_fee_cents;
      if (payload.fee_waiver_decision) {
        req.fee_waiver_status = payload.fee_waiver_decision;
      }
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      const waived = payload.fee_waiver_decision === 'approved';
      const tolls = !waived && payload.estimated_fee_cents > req.willing_to_pay_cents;

      if (tolls) {
        if (req.state !== 'fee_tolled') req.tolled_since = at;
        req.state = 'fee_tolled';
        req.clock_ledger.push({
          entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
          at,
          action: 'fee_tolled',
          clock_status: 'paused',
          statutory_due_at: req.statutory_due_at,
          note: `Fee estimate $${(payload.estimated_fee_cents / 100).toFixed(2)} exceeds ceiling $${(req.willing_to_pay_cents / 100).toFixed(2)}.`,
        });
      } else if (req.state === 'submitted') {
        req.state = 'acknowledged';
      }

      req.updated_at = at;
      req.fee_ledger.push({
        entry_id: `${req.id}-fee-${req.fee_ledger.length + 1}`,
        at,
        kind: 'fee_estimated',
        amount_cents: payload.estimated_fee_cents,
        search_hours: payload.search_hours,
        duplication_pages: payload.duplication_pages,
        status: tolls ? 'tolled_awaiting_requester' : 'within_ceiling',
        note: payload.reason,
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'agency',
        kind: 'fee_estimated',
        summary: `Fee estimate $${(payload.estimated_fee_cents / 100).toFixed(2)} (${payload.search_hours} search hrs, ${payload.duplication_pages} pages): ${payload.reason}`,
      });
      data.notices.push(
        buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'fee_estimated',
          sequence: seqFor(req),
          at,
          subject: tolls
            ? `FOIA fee estimate requires action: ${code}`
            : `FOIA fee estimate within ceiling: ${code}`,
          title: tolls
            ? `Fee estimate ($${(payload.estimated_fee_cents / 100).toFixed(2)}) tolls FOIA request ${code}`
            : `Fee estimate ($${(payload.estimated_fee_cents / 100).toFixed(2)}) recorded on ${code}`,
          bodyText: tolls
            ? `Your statutory response clock is paused pending fee approval, waiver petition, or scope narrowing on request ${req.id}. Reason: ${payload.reason}`
            : `Agency estimated $${(payload.estimated_fee_cents / 100).toFixed(2)} on request ${req.id}, within your authorized ceiling.`,
          routeId: 'request-detail',
        }),
      );
      return data;
    }

    case 'foildesk.agency.fee_waiver_decided': {
      check(
        req.state === 'fee_tolled' || OPEN_RUNNING_STATES.has(req.state),
        'invalid_state_transition',
        `Cannot apply fee_waiver_decided to request in state: ${req.state}`,
      );
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      req.fee_waiver_status = payload.decision;
      req.updated_at = at;

      if (payload.decision === 'approved') {
        req.current_fee_estimate_cents = payload.recalculated_fee_cents;
        if (
          req.state === 'fee_tolled' &&
          req.current_fee_estimate_cents <= req.willing_to_pay_cents
        ) {
          const resumed = resumeStatutoryClock(req, at, comp);
          req.state = 'acknowledged';
          req.clock_ledger.push({
            entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
            at,
            action: 'fee_waiver_approved_resume',
            clock_status: 'running',
            statutory_due_at: resumed.statutory_due_at,
            note: `Fee waiver granted; statutory clock resumed (due ${resumed.statutory_due_at}).`,
          });
        }
      } else {
        req.current_fee_estimate_cents = payload.recalculated_fee_cents;
      }

      req.fee_ledger.push({
        entry_id: `${req.id}-fee-${req.fee_ledger.length + 1}`,
        at,
        kind: 'fee_waiver_decided',
        amount_cents: req.current_fee_estimate_cents,
        search_hours: 0,
        duplication_pages: 0,
        status: payload.decision,
        note: payload.reason,
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'agency',
        kind: 'fee_waiver_decided',
        summary: `Fee waiver ${payload.decision} (recalculated fee $${(req.current_fee_estimate_cents / 100).toFixed(2)}): ${payload.reason}`,
      });
      data.notices.push(
        buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'fee_waiver_decided',
          sequence: seqFor(req),
          at,
          subject: `FOIA fee waiver ${payload.decision}: ${code}`,
          title: `Public-interest fee waiver ${payload.decision} on ${code}`,
          bodyText: `${comp.name} ${payload.decision} your fee waiver request on ${req.id}: ${payload.reason}`,
          routeId: 'request-detail',
        }),
      );
      return data;
    }

    case 'foildesk.agency.clock_updated': {
      check(
        !TERMINAL_STATES.has(req.state) && req.state !== 'draft',
        'request_already_terminal',
        `Cannot update clock on terminal or draft request: ${req.state}`,
      );
      const dueAt = zonedIsoTimestamp(payload.statutory_due_date, '17:00:00', comp.timezone);
      req.track = payload.track;
      req.statutory_due_at = dueAt;
      if (payload.unusual_circumstances_extension_days !== undefined) {
        req.unusual_circumstances_extension_days = payload.unusual_circumstances_extension_days;
      }
      req.updated_at = at;
      const clock_status = TOLLED_STATES.has(req.state) ? 'paused' : 'running';
      req.clock_ledger.push({
        entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
        at,
        action: 'clock_updated',
        clock_status,
        statutory_due_at: dueAt,
        note: payload.note,
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'agency',
        kind: 'clock_updated',
        summary: `Processing track updated to ${payload.track} (statutory due ${payload.statutory_due_date}): ${payload.note}`,
      });
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      data.notices.push(
        buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'clock_updated',
          sequence: seqFor(req),
          at,
          subject: `FOIA processing clock updated: ${code}`,
          title: `Track & statutory due date updated on ${code} (${payload.track})`,
          bodyText: `${comp.name} updated request ${req.id} to the ${payload.track} track with statutory due timestamp ${dueAt}. Note: ${payload.note}`,
          routeId: 'request-detail',
        }),
      );
      return data;
    }

    case 'foildesk.agency.release_issued': {
      check(
        OPEN_RUNNING_STATES.has(req.state),
        'invalid_state_transition',
        `Cannot issue release batch while request is in state: ${req.state}`,
      );
      check(
        !req.release_batches.some((b) => b.batch_id === payload.batch_id),
        'duplicate_batch_id',
        `Release batch ${payload.batch_id} already exists on request ${req.id}`,
      );
      const imported = importEventReleaseItems(ctx, data, req, payload.items);
      const batch = {
        batch_id: payload.batch_id,
        released_at: at,
        is_final: !!payload.is_final,
        summary:
          payload.summary ||
          `${payload.is_final ? 'Final' : 'Rolling interim'} disclosure batch (${imported.length} item${imported.length === 1 ? '' : 's'}).`,
        items: imported,
      };
      req.release_batches.push(batch);
      req.updated_at = at;

      if (!payload.is_final) {
        req.state = 'partially_released';
      } else {
        const allItems = req.release_batches.flatMap((b) => b.items);
        const hasWithholdings = allItems.some(
          (it) =>
            it.disposition !== 'released_full' ||
            it.pages_withheld > 0 ||
            it.exemptions.length > 0,
        );
        const cited = [...new Set(allItems.flatMap((it) => it.exemptions))];
        req.exemptions_cited = cited;
        req.determined_at = at;
        req.determination_summary = batch.summary;
        if (hasWithholdings) {
          req.state = 'completed_with_withholdings';
          req.appeal_deadline_at = computeAppealDeadline(at, comp.timezone);
        } else {
          req.state = 'completed_full';
          req.appeal_deadline_at = null;
        }
        req.clock_ledger.push({
          entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
          at,
          action: 'final_release_closed',
          clock_status: 'closed',
          statutory_due_at: req.statutory_due_at,
          note: `Final release completed (${req.state}).`,
        });
      }

      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'agency',
        kind: 'release_issued',
        summary: `${payload.is_final ? 'Final' : 'Rolling'} release batch ${payload.batch_id} issued (${imported.length} item${imported.length === 1 ? '' : 's'}).`,
      });
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      data.notices.push(
        buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'release_issued',
          sequence: seqFor(req),
          at,
          subject: `FOIA disclosure batch ${payload.batch_id} released: ${code}`,
          title: `${payload.is_final ? 'Final' : 'Interim'} disclosure released on ${code}`,
          bodyText: `${comp.name} released ${imported.length} record item(s) in batch ${payload.batch_id} on request ${req.id}. Inspect disclosure metadata and files in FoilDesk.`,
          routeId: 'request-detail',
        }),
      );
      return data;
    }

    case 'foildesk.agency.determination_closed': {
      check(
        !TERMINAL_STATES.has(req.state) && req.state !== 'draft',
        'request_already_terminal',
        `Cannot close determination on request in state: ${req.state}`,
      );
      req.state = payload.outcome;
      req.determined_at = at;
      req.determination_summary = payload.summary;
      req.exemptions_cited = [...(payload.exemptions_cited || [])];
      req.tolled_since = null;
      req.open_clarification = null;
      req.updated_at = at;

      if (payload.outcome === 'completed_full') {
        req.appeal_deadline_at = payload.appeal_deadline_at || null;
      } else {
        req.appeal_deadline_at =
          payload.appeal_deadline_at || computeAppealDeadline(at, comp.timezone);
      }

      req.clock_ledger.push({
        entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
        at,
        action: 'determination_closed',
        clock_status: 'closed',
        statutory_due_at: req.statutory_due_at,
        note: `Final agency determination: ${payload.outcome}.`,
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'agency',
        kind: 'determination_closed',
        summary: `Final determination (${payload.outcome}): ${payload.summary}`,
      });
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      data.notices.push(
        buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'determination_closed',
          sequence: seqFor(req),
          at,
          subject: `FOIA final determination (${payload.outcome}): ${code}`,
          title: `Final agency determination on ${code}: ${payload.outcome}`,
          bodyText: `${comp.name} closed request ${req.id} with outcome ${payload.outcome}: ${payload.summary}${req.appeal_deadline_at ? ' Administrative appeal deadline: ' + req.appeal_deadline_at + '.' : ''}`,
          routeId: 'request-detail',
        }),
      );
      return data;
    }

    default:
      check(false, 'invalid_event', `Unsupported FoilDesk event operation: ${operation}`);
  }
}

module.exports = { applyEvent };
