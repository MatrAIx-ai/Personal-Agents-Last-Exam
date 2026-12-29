'use strict';
const { isDeepStrictEqual: equal } = require('node:util');
const { createHash } = require('node:crypto');
const { get, ownership, owned, resolveReference } = require('./model.cjs').domain;
const { check } = require('./rules.cjs');
const { day } = require('./calendar.cjs');
const { watchMatch } = require('./operations.cjs');
const { extension, purchase, windowDates, settle } = require('./fees.cjs');
const eventSchemas = require('../schemas/events.schema.json').oneOf;
const transitions = {
  pending: ['under_examination', 'allowed', 'abandoned'],
  under_examination: ['allowed', 'abandoned'],
  allowed: ['granted', 'abandoned', 'under_examination'],
  granted: ['expired'],
};
function notify(data, p, event, description) {
  const sources = data.watches.filter((w) => watchMatch(w, p, event.operation, event.at));
  if (p.is_user_owned) sources.push({ watch_id: null, mail: data.account.mail });
  for (const w of sources) {
    const alert_id =
      'alert-' +
      createHash('sha256')
        .update(JSON.stringify([event.event_id, p.patent_id, w.watch_id]))
        .digest('hex')
        .slice(0, 24);
    const title = '[PatentDesk] ' + event.operation.split('.')[1].replaceAll('_', ' ') + ' · ' + p.patent_id;
    const alert = {
      alert_id,
      patent_id: p.patent_id,
      operation: event.operation,
      source_event_id: event.event_id,
      watch_id: w.watch_id,
      at: event.at,
      title,
      body: description,
      status: 'unread',
    };
    data.alerts.push(alert);
    if (w.mail)
      data.outbound.push({
        alert_id,
        patent_id: p.patent_id,
        at: event.at,
        operation: event.operation,
        title,
        body: description,
        delivery_status: 'queued',
      });
  }
}
function applyEvent(ctx, data, event) {
  const { event_id, operation, payload: a, at } = event;
  ownership(data);
  const schema = eventSchemas.find(
    (s) => s.properties.operation.const === operation && !s.properties.payload.properties.delivery_receipt,
  );
  check(schema, 'INVALID_EVENT');
  // Infra may report the delivery outcome for a previous notice under its originating operation.
  // This branch never repeats the business transition or queues another notice.
  if (a.delivery_receipt) {
    const r = a.delivery_receipt,
      out = get(data, 'outbound', r.alert_id, at);
    check(
      Object.keys(a).length === 1 &&
        out.operation === operation &&
        ['queued', 'unknown'].includes(out.delivery_status),
      'INVALID_RECEIPT',
    );
    check(r.delivery_status !== 'delivered' || r.receiver_event_id, 'INVALID_RECEIPT');
    Object.assign(out, r, { reported_at: at });
    return data;
  }
  check(
    Object.keys(a).every((k) => Object.hasOwn(schema.properties.payload.properties, k)),
    'INVALID_EVENT',
  );
  const oa =
    a.oa_id && !operation.endsWith('office_action_issued') ? get(data, 'office_actions', a.oa_id, at) : null;
  const fee = operation.endsWith('maintenance_fee_settled') ? get(data, 'fees', a.fee_id, at) : null;
  const p = get(data, 'patents', oa?.patent_id || fee?.patent_id || a.patent_id, at);
  if (!p.is_user_owned) {
    if (
      a.legal_status === 'abandoned' ||
      (oa && operation.endsWith('deadline_extended')) ||
      (fee && a.status !== 'observed')
    )
      owned(p);
    check(
      data.public_events.some((e) => equal(e, event)),
      'PUBLIC_SOURCE_REQUIRED',
    );
  }
  let description = p.title,
    document_id = a.document_id || a.reference_id || a.oa_id || a.fee_id || event_id;
  switch (operation) {
    case 'patentdesk.office_action_issued': {
      check(!data.office_actions.some((x) => x.oa_id === a.oa_id), 'DUPLICATE_OA');
      const doc = get(data, 'documents', a.document_id, at);
      check(
        doc.patent_id === p.patent_id &&
          doc.oa_id === a.oa_id &&
          (doc.claim_version === undefined || doc.claim_version <= p.claim_version) &&
          day(doc.mailed_at) === day(at) &&
          doc.status === 'open' &&
          ['pending', 'under_examination'].includes(p.legal_status),
        'INVALID_OA',
      );
      for (const x of data.office_actions)
        if (x.patent_id === p.patent_id && x.status === 'open') x.status = 'superseded';
      // Preserve the packaged document and bind only the issued copy to today's claims.
      const issued = { ...structuredClone(doc), claim_version: p.claim_version };
      if (p.is_user_owned && (doc.claim_version ?? 1) < p.claim_version) {
        // The template is independently validated against its examined version.
        // Rejections solely about cancelled claims no longer require a response.
        const active = new Set(p.claims.filter((c) => c.status !== 'cancelled').map((c) => c.claim_number));
        for (const r of issued.rejections) r.affected_claims = r.affected_claims.filter((n) => active.has(n));
        issued.rejections = issued.rejections.filter((r) => r.affected_claims.length);
        check(issued.rejections.length, 'INVALID_OA');
      }
      data.office_actions.push(issued);
      p.legal_status = 'under_examination';
      description = a.oa_id + ' mailed ' + day(at) + ' · due ' + doc.effective_due_at;
      break;
    }
    case 'patentdesk.prior_art_cited': {
      const r = oa.rejections.find((x) => x.rejection_id === a.rejection_id),
        ref = get(data, 'references', a.reference_id, at);
      check(
        oa.status === 'open' &&
          r &&
          ref.oa_id === oa.oa_id &&
          ref.rejection_id === r.rejection_id &&
          !r.cited_references.some((x) => x.reference_id === a.reference_id),
        'INVALID_REFERENCE',
      );
      resolveReference(data, ref);
      oa.citation_revision++;
      r.cited_references.push({ ...ref, at, revision: oa.citation_revision });
      description = oa.oa_id + ' · ' + ref.publication_number + ' · ' + ref.pinpoint;
      break;
    }
    case 'patentdesk.maintenance_fee_due': {
      check(p.legal_status === 'granted' && p.patent_type === 'utility' && p.grant_date, 'INVALID_WINDOW');
      const dates = windowDates(p.grant_date, a.window_stage);
      check(
        day(at) >= dates.window_open_at &&
          day(at) <= dates.grace_due_at &&
          Object.entries(dates).every(([k, v]) => !(k in a) || a[k] === v),
        'INVALID_WINDOW',
      );
      check(
        !data.fees.some(
          (x) =>
            x.fee_id === a.fee_id ||
            (x.patent_id === p.patent_id && x.window_stage === a.window_stage && x.status !== 'cancelled'),
        ),
        'DUPLICATE_WINDOW',
      );
      data.fees.push({ ...a, ...dates, status: 'scheduled', available_at: at, history: [] });
      description = a.window_stage.replace('_', ' ') + ' · regular due ' + dates.regular_due_at;
      break;
    }
    case 'patentdesk.patent_status_changed': {
      check(transitions[p.legal_status]?.includes(a.legal_status), 'INVALID_TRANSITION');
      if (a.legal_status === 'granted') p.grant_date = day(at);
      p.legal_status = a.legal_status;
      description = p.title + ' · ' + p.legal_status;
      if (['abandoned', 'allowed', 'granted'].includes(p.legal_status))
        for (const x of data.office_actions)
          if (x.patent_id === p.patent_id && x.status === 'open')
            x.status = p.legal_status === 'abandoned' ? 'abandoned' : 'superseded';
      break;
    }
    case 'patentdesk.deadline_extended':
      owned(p);
      check(a.extension_months > 0, 'INELIGIBLE_EXTENSION');
      purchase(data, oa, extension(data, oa, a.extension_months, at), at);
      description = oa.oa_id + ' · new deadline ' + oa.effective_due_at;
      break;
    case 'patentdesk.maintenance_fee_settled':
      // A recorded public payment or lapse has no account reservation or private receipt.
      if (a.status === 'observed') {
        check(
          !p.is_user_owned &&
            a.code &&
            !a.receipt_number &&
            !a.reason &&
            !fee.history.some((h) => h.code === a.code && h.at === day(at)),
          'INVALID_RECEIPT',
        );
        fee.status = 'observed';
        fee.history.push({ at: day(at), code: a.code });
        description = fee.fee_id + ' · ' + a.code;
        break;
      }
      check(!a.code, 'INVALID_RECEIPT');
      owned(p);
      settle(data, p, fee, a, at);
      description = fee.fee_id + ' · ' + fee.status + ' · ' + (a.receipt_number || a.reason);
      break;
  }
  p.file_history.push({ at, event_id, code: operation.slice(11), document_id });
  notify(data, p, event, description);
  return data;
}
module.exports = { applyEvent };
