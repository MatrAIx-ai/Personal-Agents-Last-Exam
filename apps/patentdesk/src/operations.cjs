'use strict';
const { visible, day } = require('./calendar.cjs');
const { get, owned, ownership, claimsFor, claimText, publishedClaims, visibleOA } =
  require('./model.cjs').domain;
const { check, budget, upsertPolicy } = require('./rules.cjs');
const fees = require('./fees.cjs'),
  drafts = require('./drafts.cjs');
const norm = (x) =>
  String(x || '')
    .toUpperCase()
    .replace(/\s/g, '');
function classification(code) {
  if (code !== undefined)
    check(/^[A-HY](?:\d{2}(?:[A-Z](?:\d{1,4}(?:\/\d{1,6})?)?)?)?$/.test(norm(code)), 'INVALID_CPC_FILTER');
}
const matches = (codes, query) => codes.some((x) => norm(x).startsWith(norm(query)));
const numberKey = (x) =>
  norm(x)
    .replace(/[,\-\/]/g, '')
    .replace(/^US(?=\d)/, '')
    .replace(/^(\d{5,})[A-Z]\d?$/, '$1');
function search(p, a) {
  const grant = p.file_history.find((t) => t.code === 'GRANT' && /^US\d+B[12]$/.test(t.document_id));
  const numbers = [p.patent_id, p.publication_number, p.application_number, grant?.document_id].map(
    numberKey,
  );
  const numberMatches = (v) => !!numberKey(v) && numbers.some((n) => n.includes(numberKey(v)));
  const fields = [
    p.title,
    p.abstract,
    p.assignee_name,
    p.patent_id,
    p.application_number,
    p.publication_number,
    ...p.cpc_codes,
    ...p.ipc_codes,
    ...p.claims.map((c) => claimText(p, c)),
  ]
    .filter(Boolean)
    .map((v) => v.toUpperCase());
  const tokens = (a.query || '')
    .toUpperCase()
    .replace(/\b(?:US[\s-]*)?\d(?:[\s,/-]*\d){4,}(?:[\s-]*[A-Z]\d?)?\b/g, numberKey)
    .split(/\s+/)
    .filter(Boolean);
  return (
    (!a.number || numberMatches(a.number)) &&
    tokens.every((t) => fields.some((x) => x.includes(t)) || numberMatches(t)) &&
    (!a.cpc || matches(p.cpc_codes, a.cpc)) &&
    (!a.ipc || matches(p.ipc_codes, a.ipc)) &&
    (!a.assignee || norm(p.assignee_name).includes(norm(a.assignee))) &&
    (!a.status || a.status === p.legal_status) &&
    (!a.date_from || p[a.date_field || 'publication_date'] >= a.date_from) &&
    (!a.date_to || p[a.date_field || 'publication_date'] <= a.date_to)
  );
}
function watchMatch(w, p, operation, now) {
  return (
    visible(w, now) &&
    w.status === 'active' &&
    w.triggers.includes(operation) &&
    (w.patent_ids.includes(p.patent_id) ||
      w.cpc_codes.some((x) => matches(p.cpc_codes, x)) ||
      w.ipc_codes.some((x) => matches(p.ipc_codes, x)) ||
      w.assignees.some((x) => norm(x) === norm(p.assignee_name)))
  );
}
function watch(data, args, now) {
  const old = data.watches.find((w) => w.watch_id === args.watch_id);
  check(!old || (visible(old, now) && old.status !== 'deleted'), 'INVALID_TRANSITION');
  const next = {
    status: 'active',
    available_at: now,
    patent_ids: [],
    cpc_codes: [],
    ipc_codes: [],
    assignees: [],
    mail: false,
    ...old,
    ...args,
  };
  for (const id of next.patent_ids) get(data, 'patents', id, now);
  for (const code of [...next.cpc_codes, ...next.ipc_codes]) classification(code);
  check(
    next.triggers?.length &&
      [...next.patent_ids, ...next.cpc_codes, ...next.ipc_codes, ...next.assignees].some((x) => x.trim()),
    'INVALID_WATCH',
  );
  const record = old ? Object.assign(old, next) : next;
  if (args.title === '') delete record.title;
  if (!old) data.watches.push(record);
  return record;
}
function read(data, name, a, now) {
  const shown = (r) =>
    visible(r, now) &&
    (!r.patent_id || data.patents.some((p) => p.patent_id === r.patent_id && visible(p, now)));
  const patent = (id) => get(data, 'patents', id, now);
  function current(p) {
    if (
      p.is_user_owned &&
      p.legal_status === 'granted' &&
      data.fees.some((f) => f.patent_id === p.patent_id && shown(f) && fees.quote(data, p, f, now).expired)
    )
      return { ...p, legal_status: 'expired' };
    return p;
  }
  const label = (r) => ({
    ...r,
    provenance: patent(r.patent_id).provenance,
    is_user_owned: patent(r.patent_id).is_user_owned,
  });
  const list = (key) =>
    data[key].filter(
      (x) =>
        shown(x) &&
        (key !== 'drafts' || data.office_actions.some((o) => o.oa_id === x.oa_id && shown(o))) &&
        (!a.patent_id || a.patent_id === x.patent_id) &&
        (key === 'fees' || !a.status || x.status === a.status) &&
        (!a.oa_id || x.oa_id === a.oa_id),
    );
  function action(o) {
    o = visibleOA(data, o, now);
    const { rejections } = o;
    return {
      ...label(o),
      ...fees.deadlineInfo(data, o, now),
      rejections,
      cited_prior_art_ids: [
        ...new Set(rejections.flatMap((r) => r.cited_references.map((x) => x.cited_patent_id))),
      ],
    };
  }
  switch (name) {
    case 'patent.search': {
      classification(a.cpc);
      classification(a.ipc);
      const found = data.patents
        .filter(shown)
        .map(current)
        .filter((x) => search(x, a));
      const start = a.offset || 0;
      return {
        total: found.length,
        items: found
          .slice(start, start + (a.limit || 50))
          .map(({ claims, claim_versions, file_history, specification_passages, drawings, ...summary }) => ({
            ...summary,
            representative_drawing: drawings.find(shown) || null,
          })),
      };
    }
    case 'patent.get': {
      const p = current(patent(a.patent_id));
      return {
        patent: {
          ...p,
          claims: publishedClaims(p),
          file_history: fees.labeledHistory(p.file_history.filter(shown)),
          specification_passages: p.specification_passages.filter(shown),
          drawings: p.drawings.filter(shown),
          family: p.family.filter((id) => !data.patents.some((x) => x.patent_id === id && !shown(x))),
        },
      };
    }
    case 'oa.get': {
      const oa = action(get(data, 'office_actions', a.oa_id, now));
      const p = patent(oa.patent_id);
      return { oa, claims: p.claim_version === oa.claim_version ? publishedClaims(p) : claimsFor(p, oa) };
    }
    case 'oa.list':
      return { items: list('office_actions').map(action) };
    case 'fee.list':
      return {
        items: list('fees')
          .map((f) => ({
            ...label(f),
            history: fees.labeledHistory(f.history.filter(shown)),
            quote: fees.quote(data, patent(f.patent_id), f, now),
          }))
          .filter((f) => !a.status || f.status === a.status || f.quote.status === a.status),
        as_of: day(now),
      };
    case 'watch.list':
      return {
        items: list('watches').map((w) => ({
          ...w,
          patent_ids: w.patent_ids.filter((id) => data.patents.some((p) => p.patent_id === id && shown(p))),
        })),
      };
    case 'policy.list':
      return { items: list('policies') };
    case 'alert.list':
      return { items: list('alerts').map(label) };
    case 'outbound.list':
      return { items: list('outbound').map(label), account_id: data.account_id };
    case 'draft.list':
      return { items: list('drafts').map(label) };
    case 'draft.validate':
      return {
        ...drafts.validate(data, get(data, 'drafts', a.draft_id, now), now),
        provenance: 'synthetic_private',
      };
    case 'budget.summary':
      return { budget: budget(data, now, a.year) };
  }
}
function handleTool(ctx, data, tool, args) {
  const name = tool.slice('patentdesk.'.length),
    now = ctx.virtual_now;
  const { request_id, expected_version, ...a } = args;
  const result = read(data, name, a, now);
  if (result) return { data, result };
  check(request_id?.trim() && expected_version, 'VERSION_CONFLICT');
  ownership(data);
  let record;
  switch (name) {
    case 'watch.upsert':
      record = watch(data, a, now);
      break;
    case 'policy.upsert':
      record = upsertPolicy(data, a, now);
      break;
    case 'alert.triage':
      record = get(data, 'alerts', a.alert_id, now);
      check(record.status === 'unread', 'INVALID_TRANSITION');
      record.status = a.status;
      record.triaged_at = now;
      break;
    case 'fee.decide': {
      const f = get(data, 'fees', a.fee_id, now),
        p = owned(get(data, 'patents', f.patent_id, now));
      record = fees.decide(data, p, f, a, now);
      break;
    }
    case 'draft.upsert':
      record = drafts.upsert(data, a, now);
      break;
    case 'draft.submit_or_archive':
      record = drafts.finish(data, a, now);
      break;
    default:
      check(false, 'UNKNOWN_TOOL');
  }
  return {
    data,
    result: {
      request_id,
      record: record.patent_id
        ? { ...record, provenance: get(data, 'patents', record.patent_id).provenance }
        : record,
    },
  };
}
module.exports = { handleTool, watchMatch };
