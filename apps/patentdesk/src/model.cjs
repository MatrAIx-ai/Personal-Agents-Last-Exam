'use strict';
const { isDeepStrictEqual: equal } = require('node:util');
const { day, months, roll, visible } = require('./calendar.cjs');
const { check, validRule, nonblank } = require('./rules.cjs');
const { windowDates, extension, schedule } = require('./fees.cjs');
const publicIndex = require('../fixtures/public-index.json');
// Public text is a package resource keyed by publication and one-based claim number.
// Keeping it out of the mutable account snapshot leaves room for Core's request envelope.
const publicClaims = require('../fixtures/public-claims.json');
function claimText(p, c) {
  if (c.text !== undefined) return c.text;
  const text = !p.is_user_owned && publicClaims[p.patent_id]?.[c.claim_number - 1];
  check(nonblank(text), 'INVALID_CLAIM');
  return text;
}
const publishedClaims = (p) => p.claims.map((c) => ({ ...c, text: claimText(p, c) }));
const primary = {
  patents: 'patent_id',
  office_actions: 'oa_id',
  drafts: 'draft_id',
  fees: 'fee_id',
  watches: 'watch_id',
  policies: 'policy_id',
  alerts: 'alert_id',
  outbound: 'alert_id',
  documents: 'document_id',
  references: 'reference_id',
};
const unique = (rows, key) =>
  check(
    rows.every((r) => nonblank(r[key])) && new Set(rows.map((r) => r[key])).size === rows.length,
    'INVALID_SEED',
    'Duplicate or missing ' + key,
  );
function get(data, collection, id, now) {
  const value = data[collection].find((x) => x[primary[collection]] === id && (!now || visible(x, now)));
  check(
    value,
    collection === 'patents' ? 'PATENT_NOT_FOUND' : 'NOT_FOUND',
    collection + ' record unavailable',
  );
  if (now && collection === 'drafts') get(data, 'office_actions', value.oa_id, now);
  if (now && collection !== 'patents' && value.patent_id) get(data, 'patents', value.patent_id, now);
  return value;
}
function owned(p) {
  check(
    p.provenance === 'synthetic_private' && p.is_user_owned === true && p.patent_id.startsWith('SYN-'),
    'NOT_USER_OWNED',
  );
  return p;
}
function ownership(data) {
  const ids = new Map();
  const normalized = (s) =>
    s
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .replace(/^(SYN)+/, '')
      .replace(/^US/, '');
  for (const p of data.patents) {
    const numbers = [p.patent_id, p.application_number, p.publication_number].filter(Boolean);
    check(!('assignee_override' in p || 'owner' in p || 'account_id' in p), 'INVALID_OWNERSHIP');
    if (p.provenance === 'real_public') {
      const source = Object.hasOwn(publicIndex, p.patent_id) && publicIndex[p.patent_id];
      check(
        p.is_user_owned === false &&
          source &&
          ['assignee_name', 'application_number', 'publication_number'].every((k) => source[k] === p[k]) &&
          (source.grant_date === p.grant_date ||
            (p.grant_date === null &&
              p.legal_status !== 'granted' &&
              data.public_events.some(
                (e) =>
                  e.operation === 'patentdesk.patent_status_changed' &&
                  e.payload.patent_id === p.patent_id &&
                  e.payload.legal_status === 'granted' &&
                  day(e.at) === source.grant_date,
              ))),
        'INVALID_OWNERSHIP',
      );
    } else {
      check(
        p.provenance === 'synthetic_private' &&
          p.is_user_owned === true &&
          numbers.every((n) => /^SYN-(?!US\d|\d{6})[A-Za-z0-9_-]+$/.test(n)) &&
          p.assignee_name === data.account.assignee_name,
        'INVALID_OWNERSHIP',
      );
    }
    for (const n of numbers) {
      const key = normalized(n);
      check(key && (!ids.has(key) || ids.get(key) === p.patent_id), 'INVALID_OWNERSHIP');
      ids.set(key, p.patent_id);
    }
  }
}
function resolveReference(data, r) {
  const p =
    data.patents.find((x) => x.patent_id === r.cited_patent_id) ||
    data.cited_documents.find((x) => x.patent_id === r.cited_patent_id);
  check(
    p &&
      p.publication_number === r.publication_number &&
      nonblank(r.excerpt) &&
      nonblank(r.pinpoint) &&
      p.specification_passages.some((s) => s.paragraph_ref === r.pinpoint && s.text.includes(r.excerpt)),
    'INVALID_REFERENCE',
  );
}
function visibleOA(data, o, now) {
  const rejections = o.rejections.map((r) => ({
    ...r,
    cited_references: r.cited_references.filter((ref) => {
      const source =
        data.patents.find((x) => x.patent_id === ref.cited_patent_id) ||
        data.cited_documents.find((x) => x.patent_id === ref.cited_patent_id);
      return (
        visible(ref, now) &&
        visible(source, now) &&
        source.specification_passages.some((s) => s.paragraph_ref === ref.pinpoint && visible(s, now))
      );
    }),
  }));
  const purchases = o.purchases.filter((x) => visible(x, now));
  return {
    ...o,
    rejections,
    purchases,
    effective_due_at: purchases.at(-1)?.deadline || (o.mailed_at && roll(o.shortened_statutory_due_at)),
  };
}
const claimsFor = (p, oa) =>
  p.claim_version === oa.claim_version
    ? p.claims
    : p.claim_versions?.find((v) => v.claim_version === oa.claim_version)?.claims;
function validateOA(data, o) {
  const p = get(data, 'patents', o.patent_id),
    // A versionless template was examined against the original claim set.
    claims =
      data.documents.includes(o) && o.claim_version === undefined
        ? p.claim_versions[0]?.claims || p.claims
        : claimsFor(p, o);
  check(o.claim_version === undefined || o.claim_version <= p.claim_version, 'INVALID_OA');
  // An examiner excerpt alone does not establish a mailing date. Never compute a deadline
  // or allow an actionable document in that case.
  const undated = o.mailed_at === null;
  check(
    undated
      ? p.provenance === 'real_public' &&
          data.office_actions.includes(o) &&
          o.status !== 'open' &&
          !o.extension_eligible &&
          !o.purchases.length &&
          o.available_at &&
          o.shortened_statutory_due_at === null &&
          o.effective_due_at === null &&
          o.max_extended_due_at === null
      : day(o.mailed_at) < o.shortened_statutory_due_at &&
          o.max_extended_due_at === roll(months(o.mailed_at, 6)),
    'INVALID_OA',
  );
  check(claims && o.rejections.length && nonblank(o.examiner_summary), 'INVALID_OA');
  if (data.office_actions.includes(o) && o.status === 'open')
    check(
      p.claim_version === o.claim_version && !['abandoned', 'granted', 'expired'].includes(p.legal_status),
      'INVALID_OA',
    );
  unique(o.rejections, 'rejection_id');
  for (const r of o.rejections) {
    check(
      nonblank(r.examiner_text) &&
        nonblank(r.statutory_ground) &&
        (r.affected_claims.length ||
          (!p.is_user_owned &&
            r.examiner_claims?.length &&
            r.examiner_claims.every(
              (n) => !claims.some((c) => c.claim_number === n && c.status !== 'cancelled'),
            ))) &&
        r.affected_claims.every((n) => claims.some((c) => c.claim_number === n && c.status !== 'cancelled')),
      'INVALID_OA',
    );
    unique(r.cited_references, 'reference_id');
    for (const ref of r.cited_references) resolveReference(data, ref);
  }
  if (undated) return;
  const temp = { ...o, status: 'open', purchases: [], effective_due_at: roll(o.shortened_statutory_due_at) };
  for (const payment of o.purchases) {
    owned(p);
    const q = extension(data, temp, payment.extension_months, payment.at);
    check(equal(payment, { ...q, at: payment.at }), 'INVALID_EXTENSION');
    temp.purchases.push(payment);
    temp.effective_due_at = q.deadline;
  }
  check(
    o.effective_due_at === temp.effective_due_at && o.effective_due_at <= o.max_extended_due_at,
    'INVALID_OA',
  );
}
function validateSeed(ctx, data) {
  check(
    data.account_id === data.account.account_id &&
      ctx.binding.accounts.some(
        (a) =>
          a.app_id === 'patentdesk' &&
          a.account_id === data.account_id &&
          a.owner_person_id === data.owner_person_id,
      ) &&
      ctx.binding.people.some((p) => p.person_id === data.owner_person_id),
    'INVALID_SEED',
    'Account binding mismatch',
  );
  for (const [k, id] of Object.entries(primary)) unique(data[k], id);
  ownership(data);
  for (const p of data.patents) {
    check(
      day(p.filing_date) <= day(p.grant_date || p.publication_date || p.filing_date),
      'INVALID_PATENT_DATE',
    );
    unique(p.specification_passages, 'passage_id');
    for (const c of p.claims) if (c.text === undefined) claimText(p, c);
    check(new Set(p.claims.map((c) => c.claim_number)).size === p.claims.length);
    for (const d of p.drawings)
      check(/^[A-Za-z0-9_-]+$/.test(d.asset_id) && d.crop.length === 4 && d.crop[2] > 0 && d.crop[3] > 0);
  }
  for (const policy of data.policies) validRule(policy);
  for (const ref of data.references) resolveReference(data, ref);
  for (const o of [...data.office_actions, ...data.documents]) validateOA(data, o);
  unique(
    data.office_actions.filter((o) => o.status === 'open'),
    'patent_id',
  );
  for (const d of data.drafts) {
    owned(get(data, 'patents', d.patent_id));
    const oa = get(data, 'office_actions', d.oa_id);
    check(
      oa.patent_id === d.patent_id &&
        (!d.filing || oa.status === 'responded') &&
        (d.status !== 'submitted' || !!d.filing),
      'INVALID_DRAFT',
    );
  }
  const windows = new Set(),
    expected = [];
  for (const f of data.fees) {
    const p = get(data, 'patents', f.patent_id);
    check(
      p.patent_type === 'utility' &&
        p.grant_date &&
        Object.entries(windowDates(p.grant_date, f.window_stage)).every(([k, v]) => f[k] === v),
      'INVALID_WINDOW',
    );
    if (!p.is_user_owned)
      check(['scheduled', 'observed'].includes(f.status) && !f.authorization, 'NOT_USER_OWNED');
    if (f.status !== 'cancelled') {
      const key = p.patent_id + ':' + f.window_stage;
      check(!windows.has(key), 'DUPLICATE_WINDOW');
      windows.add(key);
    }
    if (['authorized', 'paid'].includes(f.status)) {
      const authorization = f.history.findLast((h) => h.status === 'authorized');
      check(authorization?.at, 'MISSING_RESERVATION');
      const priced = schedule(data, p, f, authorization.at);
      check(
        (priced.open || priced.in_grace) &&
          priced.amount_usd === authorization.amount_usd &&
          priced.amount_usd === f.authorization?.amount_usd &&
          equal(priced.base, f.authorization.base),
        'QUOTE_CHANGED',
      );
      const h = f.history.at(-1);
      check(
        h?.status === f.status &&
          f.authorization?.amount_usd > 0 &&
          (f.status !== 'paid' || nonblank(h.receipt_number)),
        'INVALID_RECEIPT',
      );
      expected.push({
        fee_id: f.fee_id,
        at: h.at,
        amount_usd: f.authorization.amount_usd,
        status: f.status === 'authorized' ? 'reserved' : 'paid',
      });
    }
  }
  for (const o of data.office_actions)
    for (const x of o.purchases)
      expected.push({
        at: x.at,
        oa_id: o.oa_id,
        extension_months: x.extension_months,
        amount_usd: x.amount_usd,
        status: 'paid',
      });
  check(
    expected.length === data.ledger.length && expected.every((e) => data.ledger.some((x) => equal(x, e))),
    'INVALID_LEDGER',
  );
  for (const w of data.watches) for (const id of w.patent_ids) get(data, 'patents', id);
  for (const a of data.alerts) get(data, 'patents', a.patent_id);
  for (const x of data.outbound) check(get(data, 'alerts', x.alert_id).patent_id === x.patent_id);
}
// Package sheets are parent objects even in the smoke fixture. Core retains
// their bytes across a record-only load and counts all parent objects as records.
const packageSheets = require('../contribution/assets.catalog.json').assets.map(({ asset_id }) => asset_id);
const sheets = (data) => [...new Set(data.patents.flatMap((p) => p.drawings.map((d) => d.asset_id)))];
module.exports = {
  validateSeed,
  records: (data) => [...data.patents, ...packageSheets.map((figure_sheet) => ({ figure_sheet }))],
  objects: (data) => [...data.patents.map((p) => p.patent_id), ...packageSheets],
  references: () => [],
  assetReferences: (data) =>
    sheets(data).map((asset_id) => ({ asset_id, object_id: asset_id, object_type: 'figure_sheet' })),
};
module.exports.domain = {
  get,
  owned,
  ownership,
  claimsFor,
  resolveReference,
  visibleOA,
  claimText,
  publishedClaims,
};
