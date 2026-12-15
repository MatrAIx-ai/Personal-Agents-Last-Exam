'use strict';
const { archive, check, find, hash, validateSeed, exhibit, family } = require('./src/archive.cjs');
const { applyEvent, watch, filter } = require('./src/monitor.cjs');
const missing = (c) => c.replacement_status === 'replacement_missing';
function requireEvidence(ok) {
  check(
    ok,
    'missing_replacement_evidence',
    'MD&A or another changed section lacks verified replacement evidence. Pin the corrected source before finalizing.',
  );
}
function editBrief(d, m, op, a, at) {
  const id = 'brief-' + hash(a.request_id).slice(0, 18);
  if (op === 'brief.create') {
    const prior = a.revises && find(d.briefs, 'brief_id', a.revises);
    check(!prior || prior.status === 'finalized', 'invalid_revision');
    const row = {
      brief_id: id,
      title: a.title,
      audience_scope: a.audience_scope,
      status: 'draft',
      revision: 1,
      created_at: at,
      clips: prior ? prior.clips.map(m.verify) : [],
      pending: [],
      revises: a.revises || null,
    };
    d.briefs.push(row);
    return row;
  }
  const b = find(d.briefs, 'brief_id', a.brief_id);
  check(
    Date.parse(b.created_at) <= Date.parse(at) && b.clips.every((c) => m.byId.has(c.accession_number)),
    'not_found',
  );
  check(b.status === 'draft', 'brief_immutable', 'Finalized briefs cannot be edited. Start a revision.');
  if (op === 'brief.clip_add') {
    const { accession_number, section_id, exhibit_id, excerpt_text } = a;
    const f = m.filing(accession_number);
    requireEvidence(
      !f.restated_section_ids?.includes(section_id) ||
        f.sections.some((s) => s.section_id === section_id),
    );
    const c = m.verify({
      accession_number,
      section_id,
      ...(exhibit_id ? { exhibit_id } : {}),
      excerpt_text,
      sha256: a.sha256 || hash(excerpt_text),
      clip_id: 'pin-' + hash(a.request_id).slice(0, 18),
    });
    requireEvidence(!missing(c));
    check(
      !b.clips.some(
        (x) =>
          x.accession_number === accession_number &&
          x.section_id === section_id &&
          x.exhibit_id === exhibit_id &&
          x.sha256 === c.sha256,
      ),
      'duplicate_clip',
    );
    if (c.citation_status === 'current')
      b.pending = (b.pending || []).filter(
        (x) =>
          x.section_id !== section_id ||
          !m.lineage(f).some((v) => v.accession_number === x.accession_number),
      );
    b.clips.push(c);
  } else if (op === 'brief.clip_remove') {
    const c = find(b.clips, 'clip_id', a.clip_id);
    if (missing(m.clip(c)))
      (b.pending ??= []).push({ accession_number: c.accession_number, section_id: c.section_id });
    b.clips = b.clips.filter((x) => x !== c);
  } else {
    const pins = b.clips.map(m.verify);
    requireEvidence(!pins.some(missing) && !b.pending?.length);
    check(pins.length, 'empty_brief');
    check(
      a.allow_historical_superseded || pins.every((c) => c.citation_status === 'current'),
      'superseded_citation_present',
      'Replace stale citations or explicitly frame a historical comparison.',
    );
    b.status = 'finalized';
    b.clips = pins;
    b.certificate = {
      issued_at: at,
      historical: !!a.allow_historical_superseded,
      sha256: hash(JSON.stringify([b.title, b.audience_scope, pins])),
      sources: pins.map(({ accession_number, section_id, sha256 }) => ({
        accession_number,
        section_id,
        sha256,
      })),
    };
  }
  b.revision++;
  return m.brief(b);
}
function handleTool(ctx, data, name, args) {
  const d = data,
    m = archive(ctx, d),
    op = name.slice('edgardesk.'.length),
    at = ctx.virtual_now;
  const { request_id, expected_version, ...a } = args;
  const out = (key, x) => ({
    data,
    result: { [key]: x, ...(request_id ? { receipt: { request_id, operation: name, at } } : {}) },
  });
  const eligible = (id) => m.byId.has(id) && !m.flags(m.filing(id).cik).recused;
  const alerts = () =>
    d.alerts.filter((x) => eligible(x.accession_number) && Date.parse(x.at) <= Date.parse(at));
  switch (op) {
    case 'entities.search': {
      const q = (a.query || '').trim().toLowerCase();
      return out(
        'entities',
        d.entities
          .map((e) => m.entity(e.cik))
          .filter(
            (e) =>
              (!a.exclude_recused || !e.recused) &&
              [e.cik, e.name, e.sic, ...e.tickers, ...e.former_names].some((s) =>
                s.toLowerCase().includes(q),
              ),
          ),
      );
    }
    case 'entity.get':
      return out('entity', m.entity(a.cik));
    case 'filings.search': {
      check(!a.from || !a.to || a.from <= a.to, 'invalid_date_range');
      return out(
        'filings',
        m.visible
          .filter(
            (f) =>
              (!a.cik || a.cik === f.cik) &&
              (!a.form_family || family(f.form_type) === a.form_family) &&
              filter(f, a) &&
              (!a.from || f.filing_date >= a.from) &&
              (!a.to || f.filing_date <= a.to),
          )
          .sort((x, y) => Date.parse(y.accepted_at) - Date.parse(x.accepted_at))
          .map((f) => {
            const { sections, exhibits, ...row } = m.describe(f);
            return { ...row, ticker: m.entity(f.cik).ticker };
          })
          .filter(
            (x) =>
              (!a.exclude_recused || !x.recused) &&
              (!a.amendment_status || a.amendment_status === x.amendment_status),
          ),
      );
    }
    case 'filing.get':
      return out('filing', m.describe(m.filing(a.accession_number)));
    case 'filing.compare_amendment':
      return out('comparison', m.compare(a.base_accession, a.amended_accession));
    case 'filing.exhibit_get':
      return out('exhibit', exhibit(ctx, d, m.filing(a.accession_number), a.exhibit_id));
    case 'watches.list':
      return out('watches', d.watches);
    case 'watch.upsert':
      return out('watch', watch(d, a, at));
    case 'recusals.list':
      return out('recusals', d.recusals.map(m.recusal));
    case 'recusal.upsert': {
      check(a.ciks.length, 'invalid_recusal');
      for (const id of a.ciks) m.entity(id);
      const row = {
        recusal_id: 'rule-' + hash(a.recusal_key).slice(0, 14),
        status: 'active',
        ...a,
        updated_at: at,
      };
      d.recusals = d.recusals.filter((r) => r.recusal_key !== a.recusal_key).concat(row);
      return out('recusal', m.recusal(row));
    }
    case 'alerts.list':
      return out(
        'alerts',
        alerts().map((x) => ({ ...x, ...m.flags(x.cik) })),
      );
    case 'alert.acknowledge': {
      const x = find(alerts(), 'alert_id', a.alert_id);
      check(x.status === 'available', 'alert_not_available');
      x.status = 'acknowledged';
      x.acknowledged_at = at;
      return out('alert', x);
    }
    case 'outbound':
      return out(
        'notices',
        d.notices.filter(
          (n) => eligible(n.data.source_object.object_id) && Date.parse(n.time) <= Date.parse(at),
        ),
      );
    case 'briefs.list':
      return out(
        'briefs',
        d.briefs
          .filter(
            (b) =>
              Date.parse(b.created_at) <= Date.parse(at) &&
              b.clips.every((c) => m.byId.has(c.accession_number)),
          )
          .map(m.brief),
      );
    case 'brief.get': {
      const b = find(d.briefs, 'brief_id', a.brief_id);
      check(
        Date.parse(b.created_at) <= Date.parse(at) &&
          b.clips.every((c) => m.byId.has(c.accession_number)),
        'not_found',
      );
      return out('brief', m.brief(b));
    }
    case 'brief.create':
    case 'brief.clip_add':
    case 'brief.clip_remove':
    case 'brief.finalize':
      return out('brief', editBrief(d, m, op, args, at));
    default:
      check(false, 'unknown_tool');
  }
}
const records = (d) => [
  ...d.entities,
  ...d.filings,
  ...d.watches,
  ...d.recusals,
  ...d.briefs,
  ...d.alerts,
  ...d.notices,
];
module.exports = {
  validateSeed,
  handleTool,
  applyEvent,
  records,
  objects: (d) =>
    records(d).map(
      (x) =>
        x.alert_id || x.accession_number || x.cik || x.watch_id || x.recusal_id || x.brief_id || x.id,
    ),
  references: () => [],
  assetReferences: (d) =>
    d.filings.flatMap((f) =>
      f.exhibits
        .filter((x) => x.asset_id)
        .map((x) => ({
          asset_id: x.asset_id,
          object_id: f.accession_number,
          object_type: 'filing_exhibit',
        })),
    ),
};
