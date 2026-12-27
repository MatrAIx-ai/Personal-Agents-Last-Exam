'use strict';
const {
  OPEN_RUNNING_STATES,
  TOLLED_STATES,
  TERMINAL_STATES,
  ADVERSE_DETERMINATION_STATES,
  check,
  hash,
  findOrThrow,
  addFederalBusinessDays,
  resumeStatutoryClock,
  calculateFeeAndTrack,
  decodeAndVerifyFile,
  resolveAssetBytes,
  isEmbargoActive,
  isRequestPublicInReadingRoom,
  projectRequest,
} = require('./model.cjs');
const { buildNotice } = require('./notices.cjs');

function nextLedgerSeq(req) {
  return (
    req.correspondence.length +
    req.amendments.length +
    req.fee_ledger.length +
    req.clock_ledger.length +
    req.release_batches.length +
    1
  );
}

function visibleRequests(data, nowMs) {
  return data.requests.filter((r) => Date.parse(r.created_at) <= nowMs);
}

function findVisibleRequest(data, id, nowMs) {
  check(typeof id === 'string' && id.length > 0, 'invalid_arguments', 'Missing FOIA request id');
  const req = data.requests.find((r) => r.id === id && Date.parse(r.created_at) <= nowMs);
  check(req, 'not_found', `No FOIA request found for id: ${id}`);
  return req;
}

const READ_ONLY_OPS = new Set([
  'agencies.search',
  'agency.get',
  'stats.query',
  'requests.list',
  'request.get',
  'release.asset_get',
  'reading_room.search',
  'appeals.list',
  'appeal.get',
  'outbound',
]);

function handleTool(ctx, data, name, args) {
  const at = ctx.virtual_now;
  const nowMs = Date.parse(at);
  const op = name.slice('foildesk.'.length);
  const isReadOnly = READ_ONLY_OPS.has(op);
  const mcpRequestId = isReadOnly ? undefined : args.request_id;
  const { expected_version, ...rawArgs } = args;
  const a = isReadOnly
    ? rawArgs
    : (() => {
        const { request_id: _rid, ...rest } = rawArgs;
        return rest;
      })();
  const receipt =
    !isReadOnly && mcpRequestId
      ? { receipt: { request_id: mcpRequestId, operation: name, at } }
      : {};
  const out = (payload) => ({ data, result: { ...payload, ...receipt } });

  if (typeof ctx.log === 'function') {
    try {
      ctx.log('tool.start', { operation: op, read_only: !expected_version });
    } catch {
      // Optional diagnostics never block business behavior.
    }
  }

  switch (op) {
    case 'agencies.search': {
      const q = (a.query || '').trim().toLowerCase();
      const parent = (a.parent_agency_id || '').trim().toLowerCase();
      const jur = (a.jurisdiction || '').trim().toLowerCase();
      const rtype = (a.record_type || '').trim().toLowerCase();
      const agencies = data.agency_components.filter((c) => {
        if (parent && c.parent_agency_id.toLowerCase() !== parent) return false;
        if (jur && !c.jurisdiction.toLowerCase().includes(jur)) return false;
        if (
          typeof a.accepts_direct_requests === 'boolean' &&
          c.accepts_direct_requests !== a.accepts_direct_requests
        ) {
          return false;
        }
        if (
          rtype &&
          !c.commonly_requested_categories.some((cat) => cat.toLowerCase().includes(rtype)) &&
          !c.routing_notes.toLowerCase().includes(rtype)
        ) {
          return false;
        }
        if (!q) return true;
        const hay = [
          c.component_id,
          c.abbreviation,
          c.name,
          c.parent_agency_id,
          c.parent_agency_name,
          c.jurisdiction,
          c.routing_notes,
          ...c.commonly_requested_categories,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
      return out({ agencies });
    }

    case 'agency.get': {
      const comp = findOrThrow(data.agency_components, 'component_id', a.component_id, 'not_found');
      const sibling_components = data.agency_components
        .filter(
          (c) =>
            c.parent_agency_id === comp.parent_agency_id &&
            c.component_id !== comp.component_id,
        )
        .map((c) => ({
          component_id: c.component_id,
          abbreviation: c.abbreviation,
          name: c.name,
          accepts_direct_requests: c.accepts_direct_requests,
          jurisdiction: c.jurisdiction,
          routing_notes: c.routing_notes,
        }));
      return out({ component: { ...comp, sibling_components } });
    }

    case 'stats.query': {
      if (a.component_id) {
        findOrThrow(data.agency_components, 'component_id', a.component_id, 'not_found');
      }
      const rows = data.quarterly_stats
        .filter((s) => {
          // Only expose completed quarters up to virtual_now.
          if (Date.parse(s.period_end + 'T23:59:59-05:00') > nowMs) return false;
          if (a.component_id && s.component_id !== a.component_id) return false;
          if (
            a.parent_agency_id &&
            s.parent_agency_id.toLowerCase() !== a.parent_agency_id.toLowerCase()
          ) {
            return false;
          }
          if (a.period && s.period !== a.period) return false;
          if (a.fiscal_year && s.fiscal_year !== a.fiscal_year) return false;
          if (a.provenance && s.provenance !== a.provenance) return false;
          return true;
        })
        .sort((x, y) => x.period.localeCompare(y.period) || x.component_id.localeCompare(y.component_id));

      const exemptions_totals = {
        b1_national_security: 0,
        b2_internal_personnel: 0,
        b3_statutory: 0,
        b4_trade_secrets: 0,
        b5_deliberative: 0,
        b6_personal_privacy: 0,
        b7c_law_enforcement: 0,
        b7e_techniques: 0,
        other: 0,
      };
      let total_received = 0;
      let total_processed = 0;
      let latest_backlog = 0;
      let fee_waivers_granted = 0;
      let fee_waivers_denied = 0;
      const latestByComp = new Map();
      for (const r of rows) {
        total_received += r.received;
        total_processed += r.processed;
        fee_waivers_granted += r.fee_waivers_granted;
        fee_waivers_denied += r.fee_waivers_denied;
        latestByComp.set(r.component_id, r.ending_backlog);
        for (const k of Object.keys(exemptions_totals)) {
          exemptions_totals[k] += r.exemptions_count[k] || 0;
        }
      }
      for (const b of latestByComp.values()) latest_backlog += b;
      return out({
        rows,
        summary: {
          row_count: rows.length,
          total_received,
          total_processed,
          latest_ending_backlog: latest_backlog,
          fee_waivers_granted,
          fee_waivers_denied,
          exemptions_totals,
        },
      });
    }

    case 'requests.list': {
      const q = (a.query || '').trim().toLowerCase();
      const includeDrafts = a.include_drafts !== false;
      const requests = visibleRequests(data, nowMs)
        .filter((r) => {
          if (!includeDrafts && r.state === 'draft') return false;
          if (a.state && r.state !== a.state) return false;
          if (a.component_id && r.component_id !== a.component_id) return false;
          if (!q) return true;
          const hay = [
            r.id,
            r.tracking_number || '',
            r.agency_tracking_code || '',
            r.component_id,
            r.title,
            r.description,
            r.state,
            ...r.record_types,
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
        .sort((x, y) => Date.parse(y.updated_at) - Date.parse(x.updated_at))
        .map((r) => projectRequest(ctx, data, r));
      const active_profile =
        data.profiles.find((p) => p.profile_id === data.active_profile_id) || data.profiles[0];
      return out({
        account: data.accounts[0],
        active_profile,
        requests,
      });
    }

    case 'request.get': {
      const targetId = args.id || args.request_id;
      const req = findVisibleRequest(data, targetId, nowMs);
      return out({ request: projectRequest(ctx, data, req) });
    }

    case 'request.draft_create': {
      const comp = findOrThrow(data.agency_components, 'component_id', a.component_id, 'not_found');
      check(
        a.date_range.start <= a.date_range.end,
        'invalid_date_range',
        'date_range.start must not be after date_range.end',
      );
      const acct = data.accounts[0];
      const profile =
        data.profiles.find((p) => p.profile_id === data.active_profile_id) || data.profiles[0];
      const embargo_mode = a.embargo_mode || acct.default_embargo_mode || 'public_on_release';
      const embargo_until = a.embargo_until ?? null;
      if (embargo_mode === 'timed') {
        check(
          embargo_until && Number.isFinite(Date.parse(embargo_until)) && Date.parse(embargo_until) > nowMs,
          'invalid_embargo',
          'Timed embargo requires a future embargo_until timestamp',
        );
      }
      const requester_category =
        a.requester_category || profile.default_requester_category || acct.default_requester_category;
      const willing_to_pay_cents =
        a.willing_to_pay_cents ?? profile.budget_ceiling_cents ?? acct.default_willing_to_pay_cents;
      const est = calculateFeeAndTrack(
        comp,
        a.date_range,
        a.record_types,
        requester_category,
        !!a.exclude_duplicate_attachments,
      );
      const mintedId = 'req-' + hash(mcpRequestId).slice(0, 12);
      check(!data.requests.some((r) => r.id === mintedId), 'duplicate_request_id');
      const draft = {
        id: mintedId,
        request_id: mintedId,
        account_id: data.account_id,
        profile_id: profile.profile_id,
        component_id: comp.component_id,
        tracking_number: null,
        agency_tracking_code: null,
        state: 'draft',
        track: 'unassigned',
        title: a.title.trim(),
        description: a.description.trim(),
        date_range: { start: a.date_range.start, end: a.date_range.end },
        record_types: [...a.record_types],
        exclude_duplicate_attachments: !!a.exclude_duplicate_attachments,
        requester_category,
        willing_to_pay_cents,
        current_fee_estimate_cents: est.estimated_fee_cents,
        authorized_fee_cents: 0,
        fee_waiver_requested: !!a.fee_waiver_requested,
        fee_waiver_justification: (a.fee_waiver_justification || '').trim(),
        fee_waiver_status: a.fee_waiver_requested ? 'requested' : 'none',
        expedited_requested: !!a.expedited_requested,
        expedited_justification: (a.expedited_justification || '').trim(),
        first_party_subject: !!a.first_party_subject,
        embargo_mode,
        embargo_until: embargo_mode === 'timed' ? embargo_until : null,
        created_at: at,
        updated_at: at,
        submitted_at: null,
        statutory_due_at: null,
        tolled_since: null,
        tolled_days_total: 0,
        clarification_toll_count: 0,
        unusual_circumstances_extension_days: 0,
        open_clarification: null,
        determined_at: null,
        determination_summary: null,
        exemptions_cited: [],
        appeal_deadline_at: null,
        withdrawn_at: null,
        withdraw_reason: null,
        initial_scope_snapshot: null,
        attachments: [],
        correspondence: [
          {
            entry_id: mintedId + '-corr-1',
            at,
            actor: 'requester',
            kind: 'draft_created',
            summary: `Created FOIA draft targeting ${comp.abbreviation} (${comp.name}).`,
          },
        ],
        amendments: [],
        fee_ledger: [],
        clock_ledger: [
          {
            entry_id: mintedId + '-clk-1',
            at,
            action: 'draft_created',
            clock_status: 'not_started',
            statutory_due_at: null,
            note: 'Draft saved prior to statutory submission.',
          },
        ],
        release_batches: [],
        provenance: 'synthetic',
      };
      data.requests.push(draft);
      return out({ request: projectRequest(ctx, data, draft) });
    }

    case 'request.draft_update': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(req.state === 'draft', 'immutable_after_submit', 'Submitted FOIA requests cannot be edited via draft_update; use clarify, narrow_scope, embargo_update, or withdraw.');
      const patch = a.patch || {};
      const keys = Object.keys(patch);
      check(keys.length > 0, 'empty_patch', 'Patch must include at least one field');
      if (patch.component_id !== undefined) {
        findOrThrow(data.agency_components, 'component_id', patch.component_id, 'not_found');
      }
      const nextRange = patch.date_range || req.date_range;
      check(
        nextRange.start <= nextRange.end,
        'invalid_date_range',
        'date_range.start must not be after date_range.end',
      );
      const nextEmbargoMode = patch.embargo_mode ?? req.embargo_mode;
      const nextEmbargoUntil =
        patch.embargo_until !== undefined ? patch.embargo_until : req.embargo_until;
      if (nextEmbargoMode === 'timed') {
        check(
          nextEmbargoUntil &&
            Number.isFinite(Date.parse(nextEmbargoUntil)) &&
            Date.parse(nextEmbargoUntil) > nowMs,
          'invalid_embargo',
          'Timed embargo requires a future embargo_until timestamp',
        );
      }
      Object.assign(req, patch);
      if (req.embargo_mode !== 'timed') req.embargo_until = null;
      if (patch.fee_waiver_requested !== undefined) {
        req.fee_waiver_status = req.fee_waiver_requested ? 'requested' : 'none';
      }
      const comp = findOrThrow(data.agency_components, 'component_id', req.component_id, 'not_found');
      const est = calculateFeeAndTrack(
        comp,
        req.date_range,
        req.record_types,
        req.requester_category,
        req.exclude_duplicate_attachments,
      );
      req.current_fee_estimate_cents = est.estimated_fee_cents;
      req.updated_at = at;
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'draft_updated',
        summary: `Updated draft fields: ${keys.join(', ')}.`,
      });
      return out({ request: projectRequest(ctx, data, req) });
    }

    case 'request.attachment_add': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(
        req.state === 'draft',
        'immutable_after_submit',
        'Attachments can only be added while the request is in draft state.',
      );
      check(
        req.attachments.length < 4,
        'attachment_limit_exceeded',
        'A maximum of 4 attachments may be attached to a FOIA request draft.',
      );
      const { bytes, sha256 } = decodeAndVerifyFile(a.file, 32768);
      let asset_id;
      if (ctx.assets && typeof ctx.assets.add === 'function') {
        [asset_id] = ctx.assets.add({
          object_type: 'foia_request',
          object_id: req.id,
          files: [a.file],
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
              a.file.filename,
              sha256,
            ]),
          ).slice(0, 40);
      }
      check(
        !req.attachments.some((x) => x.asset_id === asset_id),
        'duplicate_attachment',
        'Identical file is already attached to this draft.',
      );
      const attachment = {
        asset_id,
        filename: a.file.filename,
        mime_type: a.file.mime_type,
        bytes: bytes.length,
        sha256,
        attachment_kind: a.attachment_kind,
        label: (a.label || a.file.filename).trim(),
        added_at: at,
        available: true,
        inline_base64: a.file.base64,
      };
      req.attachments.push(attachment);
      req.updated_at = at;
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'attachment_added',
        summary: `Attached ${a.attachment_kind} (${a.file.filename}, ${bytes.length} bytes).`,
      });
      const { inline_base64, ...publicAttachment } = attachment;
      return out({ attachment: publicAttachment, request: projectRequest(ctx, data, req) });
    }

    case 'request.submit': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(req.state === 'draft', 'immutable_after_submit', 'Only a draft FOIA request can be submitted.');
      const comp = findOrThrow(data.agency_components, 'component_id', req.component_id, 'not_found');
      check(
        comp.accepts_direct_requests,
        'component_routing_required',
        `${comp.name} does not accept direct FOIA filings; route to a record-holding component (${comp.routing_notes})`,
      );
      if (req.first_party_subject && comp.requires_first_party_waiver) {
        const hasWaiver = req.attachments.some((att) => att.attachment_kind === 'privacy_waiver');
        check(
          hasWaiver,
          'waiver_attachment_required',
          'First-party personal-file FOIA requests require an attached signed privacy_waiver authorization.',
        );
      }
      if (req.fee_waiver_requested) {
        check(
          req.fee_waiver_justification.trim().length >= 15,
          'fee_waiver_justification_required',
          'Fee waiver requests require a public-interest justification under 5 U.S.C. § 552(a)(4)(A)(iii).',
        );
      }
      if (req.expedited_requested) {
        check(
          req.expedited_justification.trim().length >= 15,
          'expedited_justification_required',
          'Expedited processing requests require a compelling-need justification.',
        );
      }
      const est = calculateFeeAndTrack(
        comp,
        req.date_range,
        req.record_types,
        req.requester_category,
        req.exclude_duplicate_attachments,
      );
      const dueAt = addFederalBusinessDays(at, comp.statutory_business_days, comp.timezone);
      const year = at.slice(0, 4);
      const tracking =
        'FD-' + comp.abbreviation.replace(/[^A-Z0-9]/gi, '').toUpperCase() + '-' + year + '-' + hash(req.id).slice(0, 6).toUpperCase();
      req.state = 'submitted';
      req.track = req.expedited_requested ? 'expedited' : est.track;
      req.tracking_number = tracking;
      req.submitted_at = at;
      req.updated_at = at;
      req.statutory_due_at = dueAt;
      req.current_fee_estimate_cents = est.estimated_fee_cents;
      req.initial_scope_snapshot = {
        component_id: req.component_id,
        title: req.title,
        description: req.description,
        date_range: { ...req.date_range },
        record_types: [...req.record_types],
        exclude_duplicate_attachments: req.exclude_duplicate_attachments,
        requester_category: req.requester_category,
        willing_to_pay_cents: req.willing_to_pay_cents,
        fee_waiver_requested: req.fee_waiver_requested,
        expedited_requested: req.expedited_requested,
        first_party_subject: req.first_party_subject,
      };
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'request_submitted',
        summary: `Submitted FOIA request ${tracking} to ${comp.name}; initial ${comp.statutory_business_days}-business-day statutory due date ${dueAt.slice(0, 10)}.`,
      });
      req.clock_ledger.push({
        entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
        at,
        action: 'submitted',
        clock_status: 'running',
        statutory_due_at: dueAt,
        note: `Statutory ${comp.statutory_business_days}-business-day response clock started in ${comp.timezone}.`,
      });
      const notice = buildNotice(data, {
        objectType: 'foia_request',
        objectId: req.id,
        noticeKind: 'request_submitted',
        sequence: nextLedgerSeq(req),
        at,
        subject: `FOIA request submitted: ${tracking} (${comp.abbreviation})`,
        title: `FOIA request ${tracking} filed with ${comp.name}`,
        bodyText: `Your statutory FOIA request "${req.title}" (${req.id}) was submitted to ${comp.name} under fee category ${req.requester_category} with ceiling $${(req.willing_to_pay_cents / 100).toFixed(2)}. Initial statutory response due: ${dueAt}.`,
        routeId: 'request-detail',
      });
      data.notices.push(notice);
      return out({ request: projectRequest(ctx, data, req), notice });
    }

    case 'request.clarify': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(
        req.state === 'clarification_tolled',
        'not_clarification_tolled',
        'Request is not awaiting a scope clarification response.',
      );
      const comp = findOrThrow(data.agency_components, 'component_id', req.component_id, 'not_found');
      const before = {
        date_range: { ...req.date_range },
        record_types: [...req.record_types],
      };
      if (a.updated_date_range) {
        check(
          a.updated_date_range.start <= a.updated_date_range.end,
          'invalid_date_range',
          'updated_date_range.start must not exceed updated_date_range.end',
        );
        req.date_range = { ...a.updated_date_range };
      }
      if (a.updated_record_types) {
        req.record_types = [...a.updated_record_types];
      }
      const resumed = resumeStatutoryClock(req, at, comp);
      req.state = 'acknowledged';
      req.updated_at = at;
      req.amendments.push({
        amendment_id: `${req.id}-amd-${req.amendments.length + 1}`,
        at,
        kind: 'clarification_response',
        before,
        after: {
          date_range: { ...req.date_range },
          record_types: [...req.record_types],
        },
        note: a.response_text.trim(),
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'clarification_answered',
        summary: `Requester answered clarification prompt: ${a.response_text.trim()}`,
      });
      req.clock_ledger.push({
        entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
        at,
        action: 'clarification_resolved',
        clock_status: 'running',
        statutory_due_at: resumed.statutory_due_at,
        note: `Statutory clock resumed after clarification toll (${resumed.shiftBusinessDays} business days shifted).`,
      });
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      const notice = buildNotice(data, {
        objectType: 'foia_request',
        objectId: req.id,
        noticeKind: 'clarification_resolved',
        sequence: nextLedgerSeq(req),
        at,
        subject: `Clarification submitted; FOIA clock resumed: ${code}`,
        title: `Statutory clock resumed on FOIA request ${code}`,
        bodyText: `Your clarification response on request ${req.id} resumed the statutory response clock. Updated statutory due timestamp: ${resumed.statutory_due_at}.`,
        routeId: 'request-detail',
      });
      data.notices.push(notice);
      return out({ request: projectRequest(ctx, data, req) });
    }

    case 'request.fee_decide': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(
        req.state === 'fee_tolled',
        'not_fee_tolled',
        'Request is not currently tolled for a fee estimate.',
      );
      const comp = findOrThrow(data.agency_components, 'component_id', req.component_id, 'not_found');
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      if (a.action === 'approve_fee') {
        check(
          Number.isInteger(a.max_approved_cents) && a.max_approved_cents >= 0,
          'invalid_arguments',
          'approve_fee requires max_approved_cents',
        );
        check(
          a.max_approved_cents >= req.current_fee_estimate_cents,
          'fee_exceeds_authorization',
          `Current fee estimate (${req.current_fee_estimate_cents} cents) exceeds max_approved_cents (${a.max_approved_cents} cents).`,
        );
        req.willing_to_pay_cents = a.max_approved_cents;
        req.authorized_fee_cents = req.current_fee_estimate_cents;
        const resumed = resumeStatutoryClock(req, at, comp);
        req.state = 'acknowledged';
        req.updated_at = at;
        req.fee_ledger.push({
          entry_id: `${req.id}-fee-${req.fee_ledger.length + 1}`,
          at,
          kind: 'fee_approved',
          amount_cents: req.current_fee_estimate_cents,
          search_hours: 0,
          duplication_pages: 0,
          status: 'authorized',
          note: `Requester authorized up to $${(a.max_approved_cents / 100).toFixed(2)} covering $${(req.current_fee_estimate_cents / 100).toFixed(2)} estimate.`,
        });
        req.correspondence.push({
          entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
          at,
          actor: 'requester',
          kind: 'fee_approved',
          summary: `Authorized $${(req.current_fee_estimate_cents / 100).toFixed(2)} fee estimate (ceiling $${(a.max_approved_cents / 100).toFixed(2)}).`,
        });
        req.clock_ledger.push({
          entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
          at,
          action: 'fee_approved_resume',
          clock_status: 'running',
          statutory_due_at: resumed.statutory_due_at,
          note: `Statutory clock resumed following fee authorization.`,
        });
        const notice = buildNotice(data, {
          objectType: 'foia_request',
          objectId: req.id,
          noticeKind: 'fee_approved',
          sequence: nextLedgerSeq(req),
          at,
          subject: `FOIA fee approved; clock resumed: ${code}`,
          title: `Fee commitment ($${(req.current_fee_estimate_cents / 100).toFixed(2)}) recorded on ${code}`,
          bodyText: `Your fee approval on request ${req.id} resumed processing. Updated statutory response due timestamp: ${resumed.statutory_due_at}.`,
          routeId: 'request-detail',
        });
        data.notices.push(notice);
        return out({ request: projectRequest(ctx, data, req) });
      }

      // petition_fee_waiver
      const just = (a.justification || '').trim();
      check(
        just.length >= 20,
        'fee_waiver_justification_required',
        'Fee waiver petitions require substantive public-interest justification text (>= 20 chars).',
      );
      req.fee_waiver_requested = true;
      req.fee_waiver_justification = just;
      req.fee_waiver_status = 'petition_pending';
      req.updated_at = at;
      req.fee_ledger.push({
        entry_id: `${req.id}-fee-${req.fee_ledger.length + 1}`,
        at,
        kind: 'fee_waiver_petitioned',
        amount_cents: req.current_fee_estimate_cents,
        search_hours: 0,
        duplication_pages: 0,
        status: 'petition_pending',
        note: just,
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'fee_waiver_petitioned',
        summary: `Submitted public-interest fee waiver petition under 5 U.S.C. § 552(a)(4)(A)(iii): ${just}`,
      });
      const notice = buildNotice(data, {
        objectType: 'foia_request',
        objectId: req.id,
        noticeKind: 'fee_waiver_petitioned',
        sequence: nextLedgerSeq(req),
        at,
        subject: `FOIA fee waiver petition filed: ${code}`,
        title: `Public-interest fee waiver petition pending agency ruling on ${code}`,
        bodyText: `Your fee waiver petition on request ${req.id} was submitted to ${comp.name}. The statutory clock remains paused pending agency fee_waiver_decided determination.`,
        routeId: 'request-detail',
      });
      data.notices.push(notice);
      return out({ request: projectRequest(ctx, data, req) });
    }

    case 'request.narrow_scope': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(
        OPEN_RUNNING_STATES.has(req.state) || TOLLED_STATES.has(req.state),
        'invalid_state_transition',
        'Scope narrowing is only permitted on open or tolled submitted FOIA requests.',
      );
      check(
        a.date_range.start <= a.date_range.end,
        'invalid_date_range',
        'date_range.start must not exceed date_range.end',
      );
      check(
        a.date_range.start >= req.date_range.start && a.date_range.end <= req.date_range.end,
        'scope_not_narrowed',
        'Narrowed date_range must lie within the request current date_range.',
      );
      check(
        a.record_types.every((rt) => req.record_types.includes(rt)),
        'scope_not_narrowed',
        'Narrowed record_types must be a subset of the request current record_types.',
      );
      const strictlySmaller =
        a.date_range.start > req.date_range.start ||
        a.date_range.end < req.date_range.end ||
        a.record_types.length < req.record_types.length ||
        (a.exclude_duplicate_attachments === true && !req.exclude_duplicate_attachments);
      check(
        strictlySmaller,
        'scope_not_narrowed',
        'Narrowing must reduce the date window, reduce record_types, or exclude duplicate attachments.',
      );

      const comp = findOrThrow(data.agency_components, 'component_id', req.component_id, 'not_found');
      const before = {
        date_range: { ...req.date_range },
        record_types: [...req.record_types],
        exclude_duplicate_attachments: req.exclude_duplicate_attachments,
        fee_estimate_cents: req.current_fee_estimate_cents,
        track: req.track,
      };
      req.date_range = { ...a.date_range };
      req.record_types = [...a.record_types];
      if (a.exclude_duplicate_attachments !== undefined) {
        req.exclude_duplicate_attachments = a.exclude_duplicate_attachments;
      }
      const calc = calculateFeeAndTrack(
        comp,
        req.date_range,
        req.record_types,
        req.requester_category,
        req.exclude_duplicate_attachments,
      );
      req.current_fee_estimate_cents = calc.estimated_fee_cents;
      if (req.track !== 'expedited') req.track = calc.track;
      req.updated_at = at;

      let clockResumed = false;
      if (req.state === 'fee_tolled' && calc.estimated_fee_cents <= req.willing_to_pay_cents) {
        const resumed = resumeStatutoryClock(req, at, comp);
        req.state = 'acknowledged';
        clockResumed = true;
        req.clock_ledger.push({
          entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
          at,
          action: 'scope_narrowed_resume',
          clock_status: 'running',
          statutory_due_at: resumed.statutory_due_at,
          note: `Scope narrowing reduced fee to $${(calc.estimated_fee_cents / 100).toFixed(2)} (<= ceiling $${(req.willing_to_pay_cents / 100).toFixed(2)}); clock resumed on ${req.track} track.`,
        });
      }

      req.amendments.push({
        amendment_id: `${req.id}-amd-${req.amendments.length + 1}`,
        at,
        kind: 'scope_narrowed',
        before,
        after: {
          date_range: { ...req.date_range },
          record_types: [...req.record_types],
          exclude_duplicate_attachments: req.exclude_duplicate_attachments,
          fee_estimate_cents: calc.estimated_fee_cents,
          track: req.track,
        },
        note: a.scope_note.trim(),
      });
      req.fee_ledger.push({
        entry_id: `${req.id}-fee-${req.fee_ledger.length + 1}`,
        at,
        kind: 'scope_narrowed_recalculation',
        amount_cents: calc.estimated_fee_cents,
        search_hours: calc.search_hours,
        duplication_pages: calc.duplication_pages,
        status: calc.estimated_fee_cents <= req.willing_to_pay_cents ? 'within_ceiling' : 'exceeds_ceiling',
        note: a.scope_note.trim(),
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'scope_narrowed',
        summary: `Narrowed scope to ${req.date_range.start}..${req.date_range.end} (${req.record_types.join(', ')}); recalculated fee $${(calc.estimated_fee_cents / 100).toFixed(2)} (${req.track} track).`,
      });
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      const notice = buildNotice(data, {
        objectType: 'foia_request',
        objectId: req.id,
        noticeKind: 'scope_narrowed',
        sequence: nextLedgerSeq(req),
        at,
        subject: `FOIA scope narrowed ($${(calc.estimated_fee_cents / 100).toFixed(2)}): ${code}`,
        title: `Narrowed scope recorded on ${code} (${clockResumed ? 'clock resumed' : req.state})`,
        bodyText: `Your scope amendment on request ${req.id} recalculated estimated fees to $${(calc.estimated_fee_cents / 100).toFixed(2)} on the ${req.track} track.${clockResumed ? ' Statutory response clock resumed.' : ''}`,
        routeId: 'request-detail',
      });
      data.notices.push(notice);
      return out({
        recalculated_fee_cents: calc.estimated_fee_cents,
        recalculated_track: req.track,
        request: projectRequest(ctx, data, req),
      });
    }

    case 'request.embargo_update': {
      const req = findVisibleRequest(data, a.id, nowMs);
      const alreadyPublic = isRequestPublicInReadingRoom(req, nowMs);
      const wantsHold = a.embargo_mode === 'requester_hold' || a.embargo_mode === 'timed';
      if (alreadyPublic && wantsHold) {
        check(
          false,
          'already_public',
          'Disclosures on this request have already entered the public reading room; embargo cannot be re-imposed or extended.',
        );
      }
      if (a.embargo_mode === 'timed') {
        check(
          a.embargo_until &&
            Number.isFinite(Date.parse(a.embargo_until)) &&
            Date.parse(a.embargo_until) > nowMs,
          'invalid_embargo',
          'Timed embargo requires a future embargo_until timestamp.',
        );
      }
      const before = { embargo_mode: req.embargo_mode, embargo_until: req.embargo_until };
      req.embargo_mode = a.embargo_mode;
      req.embargo_until = a.embargo_mode === 'timed' ? a.embargo_until : null;
      req.updated_at = at;
      req.amendments.push({
        amendment_id: `${req.id}-amd-${req.amendments.length + 1}`,
        at,
        kind: 'embargo_updated',
        before,
        after: { embargo_mode: req.embargo_mode, embargo_until: req.embargo_until },
        note: `Embargo updated to ${req.embargo_mode}${req.embargo_until ? ' until ' + req.embargo_until : ''}.`,
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'embargo_updated',
        summary: `Updated reading-room embargo to ${req.embargo_mode}${req.embargo_until ? ' (' + req.embargo_until + ')' : ''}.`,
      });
      return out({ request: projectRequest(ctx, data, req) });
    }

    case 'request.withdraw': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(
        !TERMINAL_STATES.has(req.state),
        'already_terminal',
        `Cannot withdraw request in terminal state: ${req.state}`,
      );
      req.state = 'withdrawn';
      req.withdrawn_at = at;
      req.withdraw_reason = a.reason.trim();
      req.tolled_since = null;
      req.open_clarification = null;
      req.appeal_deadline_at = null;
      req.current_fee_estimate_cents = req.authorized_fee_cents;
      req.updated_at = at;
      req.clock_ledger.push({
        entry_id: `${req.id}-clk-${req.clock_ledger.length + 1}`,
        at,
        action: 'withdrawn',
        clock_status: 'closed',
        statutory_due_at: req.statutory_due_at,
        note: `Withdrawn by requester: ${req.withdraw_reason}`,
      });
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'request_withdrawn',
        summary: `Requester withdrew FOIA request: ${req.withdraw_reason}`,
      });
      const code = req.agency_tracking_code || req.tracking_number || req.id;
      const notice = buildNotice(data, {
        objectType: 'foia_request',
        objectId: req.id,
        noticeKind: 'request_withdrawn',
        sequence: nextLedgerSeq(req),
        at,
        subject: `FOIA request withdrawn: ${code}`,
        title: `FOIA request ${code} withdrawn and closed`,
        bodyText: `Your withdrawal of request ${req.id} ("${req.withdraw_reason}") has halted pending fee liabilities and permanently closed administrative appeal eligibility.`,
        routeId: 'request-detail',
      });
      data.notices.push(notice);
      return out({ request: projectRequest(ctx, data, req) });
    }

    case 'release.asset_get': {
      // Search account's visible requests first, then public reading room.
      let foundItem = null;
      let parentId = null;
      let sourceKind = null;

      for (const req of visibleRequests(data, nowMs)) {
        if (a.request_id && req.id !== a.request_id) continue;
        for (const batch of req.release_batches) {
          if (Date.parse(batch.released_at) > nowMs) continue;
          const item = batch.items.find((it) => it.item_id === a.item_id);
          if (item) {
            foundItem = item;
            parentId = req.id;
            sourceKind = 'account_release';
            break;
          }
        }
        if (foundItem) break;
      }

      if (!foundItem && !a.request_id) {
        const rr = data.reading_room.find(
          (r) => r.item_id === a.item_id && Date.parse(r.released_at) <= nowMs,
        );
        if (rr) {
          foundItem = rr;
          parentId = rr.item_id;
          sourceKind = 'reading_room';
        }
      }

      check(foundItem, 'not_found', `No visible release item found for item_id: ${a.item_id}`);
      check(
        foundItem.disposition !== 'withheld_full',
        'asset_withheld',
        `Item ${foundItem.item_id} was withheld in full (${(foundItem.exemptions || []).join(', ')}) and has no releasable file.`,
      );
      const resolved = resolveAssetBytes(ctx, data, {
        asset_id: foundItem.asset_id,
        filename: foundItem.filename,
        mime_type: foundItem.mime_type,
        sha256: foundItem.sha256,
        available: foundItem.available,
        inline_base64: foundItem.inline_base64,
        parentId,
      });
      return out({
        asset: {
          ...resolved,
          item_id: foundItem.item_id,
          parent_id: parentId,
          source_kind: sourceKind,
          title: foundItem.title,
          disposition: foundItem.disposition,
          exemptions: foundItem.exemptions || [],
          pages_released: foundItem.pages_released,
          pages_withheld: foundItem.pages_withheld,
        },
      });
    }

    case 'reading_room.search': {
      check(!a.from || !a.to || a.from <= a.to, 'invalid_date_range', 'from must not exceed to');
      const q = (a.query || '').trim().toLowerCase();
      const sourceFilter = a.source_kind || 'all';
      const compMap = new Map(data.agency_components.map((c) => [c.component_id, c]));
      const combined = [];

      if (sourceFilter === 'all' || sourceFilter === 'agency_reading_room') {
        for (const rr of data.reading_room) {
          if (Date.parse(rr.released_at) > nowMs) continue;
          const comp = compMap.get(rr.component_id);
          combined.push({
            item_id: rr.item_id,
            source_kind: 'agency_reading_room',
            request_id: null,
            component_id: rr.component_id,
            component_abbreviation: comp?.abbreviation || rr.component_id.toUpperCase(),
            component_name: comp?.name || rr.component_id,
            parent_agency_id: rr.parent_agency_id,
            agency_tracking_code: rr.agency_tracking_code,
            title: rr.title,
            summary: rr.summary,
            released_at: rr.released_at,
            released_date: rr.released_at.slice(0, 10),
            record_type: rr.record_type,
            disposition: rr.disposition,
            exemptions: rr.exemptions,
            pages_released: rr.pages_released,
            pages_withheld: rr.pages_withheld,
            has_bundled_asset: !!rr.asset_id && rr.available !== false,
            asset_id: rr.asset_id,
            available: rr.available,
            source_url: rr.source_url,
          });
        }
      }

      if (sourceFilter === 'all' || sourceFilter === 'account_released') {
        for (const req of visibleRequests(data, nowMs)) {
          if (isEmbargoActive(req, nowMs)) continue;
          const comp = compMap.get(req.component_id);
          for (const batch of req.release_batches) {
            if (Date.parse(batch.released_at) > nowMs) continue;
            for (const item of batch.items) {
              if (item.disposition === 'withheld_full') continue;
              combined.push({
                item_id: item.item_id,
                source_kind: 'account_released',
                request_id: req.id,
                batch_id: batch.batch_id,
                component_id: req.component_id,
                component_abbreviation: comp?.abbreviation || req.component_id.toUpperCase(),
                component_name: comp?.name || req.component_id,
                parent_agency_id: comp?.parent_agency_id || '',
                agency_tracking_code: req.agency_tracking_code || req.tracking_number || req.id,
                title: item.title,
                summary: batch.summary || `Released under FOIA request ${req.title}.`,
                released_at: batch.released_at,
                released_date: batch.released_at.slice(0, 10),
                record_type: req.record_types[0] || 'disclosure',
                disposition: item.disposition,
                exemptions: item.exemptions,
                pages_released: item.pages_released,
                pages_withheld: item.pages_withheld,
                has_bundled_asset: !!item.asset_id && item.available !== false,
                asset_id: item.asset_id,
                available: item.available !== false,
                source_url: null,
              });
            }
          }
        }
      }

      const items = combined
        .filter((item) => {
          if (a.component_id && item.component_id !== a.component_id) return false;
          if (
            a.parent_agency_id &&
            item.parent_agency_id.toLowerCase() !== a.parent_agency_id.toLowerCase()
          ) {
            return false;
          }
          if (a.exemption && !item.exemptions.includes(a.exemption)) return false;
          if (a.record_type && item.record_type.toLowerCase() !== a.record_type.toLowerCase()) {
            return false;
          }
          if (a.from && item.released_date < a.from) return false;
          if (a.to && item.released_date > a.to) return false;
          if (!q) return true;
          const hay = [
            item.item_id,
            item.agency_tracking_code,
            item.component_id,
            item.component_abbreviation,
            item.component_name,
            item.title,
            item.summary,
            item.record_type,
            ...item.exemptions,
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
        .sort((x, y) => Date.parse(y.released_at) - Date.parse(x.released_at));

      return out({ total_count: items.length, items });
    }

    case 'appeals.list': {
      const compMap = new Map(data.agency_components.map((c) => [c.component_id, c]));
      const appeals = data.appeals
        .filter((ap) => {
          if (Date.parse(ap.submitted_at) > nowMs) return false;
          if (a.state && ap.state !== a.state) return false;
          if (a.component_id && ap.component_id !== a.component_id) return false;
          if (a.foia_request_id && ap.foia_request_id !== a.foia_request_id) return false;
          return true;
        })
        .sort((x, y) => Date.parse(y.submitted_at) - Date.parse(x.submitted_at))
        .map((ap) => {
          const parent = data.requests.find((r) => r.id === ap.foia_request_id);
          const comp = compMap.get(ap.component_id);
          return {
            ...ap,
            request_title: parent?.title || ap.foia_request_id,
            request_state: parent?.state || 'unknown',
            component_name: comp?.name || ap.component_id,
            component_abbreviation: comp?.abbreviation || ap.component_id.toUpperCase(),
          };
        });
      return out({ appeals });
    }

    case 'appeal.get': {
      const ap = data.appeals.find(
        (x) => x.appeal_id === a.appeal_id && Date.parse(x.submitted_at) <= nowMs,
      );
      check(ap, 'not_found', `No administrative appeal found for appeal_id: ${a.appeal_id}`);
      const parent = data.requests.find((r) => r.id === ap.foia_request_id);
      const comp = data.agency_components.find((c) => c.component_id === ap.component_id);
      return out({
        appeal: {
          ...ap,
          component_name: comp?.name || ap.component_id,
          component_abbreviation: comp?.abbreviation || ap.component_id.toUpperCase(),
          parent_request: parent ? projectRequest(ctx, data, parent) : null,
        },
      });
    }

    case 'appeal.submit': {
      const req = findVisibleRequest(data, a.id, nowMs);
      check(
        req.state !== 'withdrawn',
        'request_withdrawn_no_appeal',
        'Withdrawn FOIA requests permanently waive administrative appeal rights.',
      );
      const existingOpen = data.appeals.some(
        (ap) =>
          ap.foia_request_id === req.id &&
          ['submitted', 'under_review'].includes(ap.state),
      );
      check(!existingOpen, 'appeal_already_open', 'An open administrative appeal already exists for this request.');
      const comp = findOrThrow(data.agency_components, 'component_id', req.component_id, 'not_found');

      const contestedIds = a.contested_item_ids || [];
      if (a.grounds === 'constructive_denial') {
        check(
          !ADVERSE_DETERMINATION_STATES.has(req.state) && req.state !== 'completed_full',
          'determination_already_issued',
          'A final determination has already been issued; file an adverse_determination appeal instead.',
        );
        check(
          OPEN_RUNNING_STATES.has(req.state) &&
            req.statutory_due_at &&
            nowMs > Date.parse(req.statutory_due_at),
          'not_overdue_for_constructive_appeal',
          'Constructive-denial appeal requires an open, non-tolled request whose statutory_due_at has passed.',
        );
      } else {
        check(
          req.state !== 'completed_full',
          'no_adverse_determination',
          'Request was granted in full without withholdings; no adverse determination to appeal.',
        );
        check(
          ADVERSE_DETERMINATION_STATES.has(req.state),
          'determination_not_issued',
          'Adverse-determination appeal requires a closed determination (completed_with_withholdings, denied, or no_records).',
        );
        check(
          req.appeal_deadline_at && nowMs <= Date.parse(req.appeal_deadline_at),
          'appeal_deadline_passed',
          `The 90-day administrative appeal deadline (${req.appeal_deadline_at}) has passed.`,
        );
        if (req.state === 'completed_with_withholdings') {
          const validContested = new Map();
          for (const b of req.release_batches) {
            for (const it of b.items) {
              if (it.disposition !== 'released_full' || it.pages_withheld > 0 || it.exemptions.length > 0) {
                validContested.set(it.item_id, it);
              }
            }
          }
          if (validContested.size > 0) {
            check(
              contestedIds.length > 0 && contestedIds.every((cid) => validContested.has(cid)),
              'invalid_contested_items',
              'Contested item IDs must cite one or more withheld or redacted items on the request.',
            );
            for (const cid of contestedIds) {
              validContested.get(cid).locked_in_appeal = true;
            }
          }
        }
      }

      const appeal_id = 'app-' + hash(mcpRequestId).slice(0, 12);
      const tracking =
        'AP-' +
        comp.abbreviation.replace(/[^A-Z0-9]/gi, '').toUpperCase() +
        '-' +
        at.slice(0, 4) +
        '-' +
        hash(appeal_id).slice(0, 6).toUpperCase();
      const appeal = {
        appeal_id,
        account_id: data.account_id,
        profile_id: req.profile_id,
        foia_request_id: req.id,
        component_id: req.component_id,
        tracking_number: tracking,
        grounds: a.grounds,
        state: 'submitted',
        contested_item_ids: [...contestedIds],
        argument: a.argument.trim(),
        requested_remedy: (a.requested_remedy || 'Release segregable records or issue Vaughn-style itemization.').trim(),
        submitted_at: at,
        updated_at: at,
        decided_at: null,
        decision_summary: null,
        correspondence: [
          {
            entry_id: `${appeal_id}-corr-1`,
            at,
            actor: 'requester',
            kind: 'appeal_submitted',
            summary: `Filed administrative appeal (${a.grounds}) against ${comp.name}: ${a.argument.trim()}`,
          },
        ],
        provenance: 'synthetic',
      };
      data.appeals.push(appeal);
      req.updated_at = at;
      req.correspondence.push({
        entry_id: `${req.id}-corr-${req.correspondence.length + 1}`,
        at,
        actor: 'requester',
        kind: 'appeal_submitted',
        summary: `Administrative appeal ${tracking} (${a.grounds}) filed.`,
      });
      const notice = buildNotice(data, {
        objectType: 'appeal',
        objectId: appeal_id,
        noticeKind: 'appeal_submitted',
        sequence: 1,
        at,
        subject: `FOIA administrative appeal filed: ${tracking}`,
        title: `Administrative appeal ${tracking} (${a.grounds}) submitted to ${comp.name}`,
        bodyText: `Your administrative appeal ${appeal_id} on FOIA request ${req.id} (${a.grounds}) was filed with ${comp.name}.`,
        routeId: 'appeal-detail',
      });
      data.notices.push(notice);
      return out({
        appeal: {
          ...appeal,
          component_name: comp.name,
          component_abbreviation: comp.abbreviation,
        },
        notice,
      });
    }

    case 'outbound': {
      const sinceMs = a.since ? Date.parse(a.since) : null;
      const notices = data.notices.filter((n) => {
        const t = Date.parse(n.time);
        if (t > nowMs) return false;
        if (sinceMs !== null && t < sinceMs) return false;
        if (a.object_id && n.data.source_object.object_id !== a.object_id) return false;
        return true;
      });
      return out({ notices });
    }

    default:
      check(false, 'unknown_tool', `Unknown FoilDesk operation: ${name}`);
  }
}

module.exports = { handleTool };
