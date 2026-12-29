'use strict';
const { get, owned, claimsFor, visibleOA } = require('./model.cjs').domain;
const { check, nonblank, warnings, allow } = require('./rules.cjs');
const { extension, purchase } = require('./fees.cjs');
const { visible, day } = require('./calendar.cjs');
const disclaimer =
  'Structural coverage only. No judgment of legal merits, novelty, nonobviousness, persuasiveness or support sufficiency under 35 U.S.C. § 112.';
const coverage = 'UNADDRESSED_PRIOR_ART_BLOCK';
const clean = (text) =>
  String(text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
function argument(text, ids) {
  let s = clean(text);
  for (const id of ids) s = s.replaceAll(id.toLowerCase(), ' ');
  // Strip boilerplate before counting content. A technical sentence may itself
  // discuss pending claims or explain why a reference is not applicable.
  s = s.replace(
    /\b(todo|tbd|placeholder|fixme|lorem ipsum|insert here|no comment|not applicable|pending|n\/?a|none|to be (added|determined|completed))\b/g,
    ' ',
  );
  const words = (s.match(/\b[a-z]{2,}\b/g) || []).filter(
    (w) =>
      ![
        'us',
        'patent',
        'claim',
        'claims',
        'reference',
        'rejection',
        'id',
        'cited',
        'and',
        'here',
        'test',
        'add',
        'reasoning',
        'no',
        'the',
        'is',
        'to',
        'for',
        'this',
        'only',
        'answer',
        'argument',
      ].includes(w),
  );
  return new Set(words).size >= 3;
}
function graph(claims) {
  const visiting = new Set(),
    done = new Set();
  function visit(n) {
    check(!visiting.has(n), 'CLAIM_CYCLE');
    if (done.has(n)) return;
    const c = claims.get(n);
    check(c, 'MISSING_CLAIM_PARENT');
    visiting.add(n);
    for (const parent of c.depends_on) visit(parent);
    visiting.delete(n);
    done.add(n);
  }
  for (const n of claims.keys()) visit(n);
}
function coverageCheck(p, o, d, now) {
  const original = claimsFor(p, o),
    used = [...original, ...p.claim_versions.flatMap((v) => v.claims)],
    claims = new Map(original.filter((c) => c.status !== 'cancelled').map((c) => [c.claim_number, c]));
  const done = new Set(),
    ids = o.rejections.flatMap((r) => [
      r.rejection_id,
      ...r.cited_references.flatMap((x) => [x.reference_id, x.cited_patent_id, x.publication_number]),
    ]);
  for (const a of d.claim_amendments) {
    const n = a.claim_number,
      c = claims.get(n),
      adding = a.action === 'add';
    check(!done.has(n) && (adding ? !used.some((x) => x.claim_number === n) : !!c), 'INVALID_CLAIM_NUMBER');
    done.add(n);
    check(
      a.addressed_rejection_ids.every((id) =>
        o.rejections.some((r) => r.rejection_id === id && r.affected_claims.includes(n)),
      ),
      coverage,
    );
    if (a.action === 'cancel') claims.delete(n);
    if (adding || a.action === 'amend') {
      check(
        nonblank(a.amended_text) && (adding || clean(c.text) !== clean(a.amended_text)),
        'UNCHANGED_CLAIM',
      );
      check(
        a.specification_support_refs?.length &&
          a.specification_support_refs.every((id) =>
            p.specification_passages.some((s) => visible(s, now) && s.passage_id === id && nonblank(s.text)),
          ),
        'MISSING_SPECIFICATION_SUPPORT',
      );
      claims.set(n, {
        claim_number: n,
        status: adding ? 'new' : 'amended',
        text: a.amended_text,
        depends_on: a.depends_on ?? c?.depends_on ?? [],
      });
    }
  }
  const missing = [];
  for (const r of o.rejections) {
    for (const n of r.affected_claims) {
      const addressed = d.claim_amendments.some(
        (a) => a.claim_number === n && a.addressed_rejection_ids.includes(r.rejection_id),
      );
      if (!addressed) missing.push('Missing disposition for ' + r.rejection_id + ', claim ' + n);
    }
    for (const ref of r.cited_references) {
      const addressed = d.reference_responses.some(
        (x) =>
          x.cited_patent_id === ref.cited_patent_id &&
          x.addressed_rejection_ids.includes(r.rejection_id) &&
          argument(x.distinguishing_argument, ids),
      );
      if (!addressed) missing.push('Missing argument for ' + r.rejection_id + ' / ' + ref.cited_patent_id);
    }
  }
  check(!missing.length, coverage, missing.join('. '));
  check(
    d.citation_revision === o.citation_revision,
    coverage,
    'Review the new citations and save a fresh response.',
  );
  check(claims.size, 'NO_CLAIMS');
  graph(claims);
  return [...claims.values()];
}
function validate(data, d, now) {
  const p = owned(get(data, 'patents', d.patent_id, now)),
    o = visibleOA(data, get(data, 'office_actions', d.oa_id, now), now);
  const result = { draft: d, diagnostics: [], disclaimer, quote: null, warnings: [] };
  function inspect(fn) {
    try {
      fn();
    } catch (e) {
      if (!e.code) throw e;
      result.diagnostics.push({ code: e.code, message: e.message });
    }
  }
  inspect(() => {
    check(d.status === 'draft', 'DRAFT_LOCKED');
    result.quote = extension(data, o, d.extension_months, now, true);
    allow(data, now, result.quote.amount_usd);
  });
  inspect(() => {
    result.resulting_claims = coverageCheck(p, o, d, now);
  });
  if (result.quote)
    inspect(() => {
      result.warnings = warnings(data, now, result.quote.deadline, false, d.soft_warning_acknowledgements);
      check(!result.warnings.length, 'WARNING_ACK_REQUIRED', 'Acknowledge ' + result.warnings.join(', '));
    });
  result.valid = !result.diagnostics.length;
  return result;
}
function upsert(data, args, now) {
  const old = data.drafts.find((d) => d.draft_id === args.draft_id);
  const p = owned(get(data, 'patents', args.patent_id, now)),
    o = get(data, 'office_actions', args.oa_id, now);
  check(o.patent_id === p.patent_id, 'INVALID_DRAFT');
  check(!old || (visible(old, now) && old.status === 'draft' && old.oa_id === o.oa_id), 'DRAFT_LOCKED');
  check(o.status !== 'superseded', 'SUPERSEDED_OA_BLOCK');
  check(o.status === 'open', 'OA_NOT_OPEN');
  check(day(now) <= o.max_extended_due_at, 'RESPONSE_LATE');
  const d = {
    remarks: '',
    extension_months: 0,
    claim_amendments: [],
    reference_responses: [],
    soft_warning_acknowledgements: [],
    status: 'draft',
    available_at: now,
    ...old,
    ...args,
    updated_at: now,
  };
  if (!old) d.citation_revision = o.citation_revision;
  else if (args.reference_responses && old.citation_revision !== o.citation_revision) {
    const updated = o.rejections.every((r) =>
      r.cited_references
        .filter((ref) => ref.revision > old.citation_revision)
        .every((ref) => {
          const matches = (x) =>
            x.cited_patent_id === ref.cited_patent_id && x.addressed_rejection_ids.includes(r.rejection_id);
          const previous = old.reference_responses
            .filter(matches)
            .map((x) => clean(x.distinguishing_argument));
          return d.reference_responses.some(
            (x) => matches(x) && !previous.includes(clean(x.distinguishing_argument)),
          );
        }),
    );
    if (updated) d.citation_revision = o.citation_revision;
  }
  warnings(data, now, o.effective_due_at, false, d.soft_warning_acknowledgements);
  if (old) Object.assign(old, d);
  else data.drafts.push(d);
  return d;
}
function finish(data, a, now) {
  const d = get(data, 'drafts', a.draft_id, now),
    p = owned(get(data, 'patents', d.patent_id, now));
  check(d.status !== 'archived', 'DRAFT_LOCKED');
  if (a.action === 'archive') {
    d.status = 'archived';
    d.archived_at = now;
    return d;
  }
  const v = validate(data, d, now),
    first = v.diagnostics[0];
  check(v.valid, first?.code, first?.message);
  const o = get(data, 'office_actions', d.oa_id, now);
  check(
    a.confirmed_amount_usd === v.quote.amount_usd && a.confirmed_deadline === v.quote.deadline,
    'QUOTE_CHANGED',
  );
  purchase(data, o, v.quote, now);
  d.status = 'submitted';
  d.filing = { at: now, quote: v.quote, claims: v.resulting_claims, disclaimer };
  o.status = 'responded';
  p.claim_versions.push({ claim_version: p.claim_version, claims: p.claims });
  p.claims = v.resulting_claims;
  p.claim_version++;
  p.file_history.push({ at: now, code: 'RESPONSE', document_id: d.draft_id });
  return d;
}
module.exports = { upsert, validate, finish, graph };
