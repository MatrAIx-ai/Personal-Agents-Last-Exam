'use strict';
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const catalog = require('../contribution/assets.catalog.json').assets;
function check(condition, code = 'invalid_seed', message = code.replaceAll('_', ' ')) {
  if (!condition) throw Object.assign(new Error(message), { code });
}
function find(rows, key, value) {
  const row = rows.find((r) => r[key] === value);
  check(row, 'not_found', 'No visible record for this ' + key);
  return row;
}
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
const family = (form) => (form === 'DEFA14A' ? 'DEF 14A' : form.replace(/\/A$/, ''));
function validateSeed(ctx, d) {
  check(
    ctx.binding.people.some((x) => x.person_id === d.owner_person_id) &&
      ctx.binding.accounts.some(
        (x) =>
          x.app_id === 'edgardesk' &&
          x.account_id === d.account_id &&
          x.owner_person_id === d.owner_person_id,
      ),
  );
  function unique(rows, key) {
    const ids = rows.map((r) => r[key]);
    check(ids.every(Boolean) && ids.length === new Set(ids).size);
  }
  for (const [table, key] of Object.entries({
    entities: 'cik',
    filings: 'accession_number',
    watches: 'watch_key',
    recusals: 'recusal_key',
    alerts: 'alert_id',
    briefs: 'brief_id',
    notices: 'id',
  }))
    unique(d[table], key);
  const children = new Set(),
    files = new Map(d.filings.map((f) => [f.accession_number, f]));
  for (const f of d.filings) {
    find(d.entities, 'cik', f.cik);
    check(/^((10-[QK]|8-K|4|144|DEF 14A)(\/A)?|DEFA14A)$/.test(f.form_type), 'invalid_form');
    check(
      Number.isFinite(Date.parse(f.accepted_at)) &&
        Number.isFinite(Date.parse(f.filing_date)) &&
        new Date(f.filing_date).toISOString().startsWith(f.filing_date),
    );
    unique(f.sections, 'section_id');
    unique(f.exhibits, 'exhibit_id');
    for (const s of f.sections)
      check(s.text.trim() && (!s.sha256 || hash(s.text) === s.sha256), 'digest_mismatch');
    if (f.amends_accession) {
      const parent = files.get(f.amends_accession);
      check(
        parent &&
          parent.cik === f.cik &&
          family(parent.form_type) === family(f.form_type) &&
          family(f.form_type) !== f.form_type &&
          Date.parse(parent.accepted_at) < Date.parse(f.accepted_at) &&
          !children.has(f.amends_accession),
        'unrelated_accessions',
      );
      children.add(f.amends_accession);
      check(
        f.restated_section_ids?.length &&
          f.sections.every((s) => f.restated_section_ids.includes(s.section_id)),
        'invalid_amendment',
      );
    } else
      check(
        !f.restated_section_ids && (family(f.form_type) === f.form_type || f.provenance === 'real'),
        'invalid_amendment',
      );
  }
  for (const w of [...d.watches, ...d.recusals]) {
    check(Array.isArray(w.ciks));
    for (const id of w.ciks) find(d.entities, 'cik', id);
  }
  for (const w of d.watches)
    check(
      w.watch_revision >= 1 &&
        ['active', 'paused'].includes(w.status) &&
        w.watch_id &&
        Array.isArray(w.history),
    );
  for (const r of d.recusals)
    check(
      r.ciks.length &&
        r.recusal_id &&
        ['active', 'revoked', 'expired'].includes(r.status) &&
        ['flag_only', 'suppress_alerts_and_citations'].includes(r.policy) &&
        (!r.expires_at || Number.isFinite(Date.parse(r.expires_at))),
    );
  for (const a of d.alerts)
    check(
      files.get(a.accession_number)?.cik === a.cik &&
        d.watches.some((w) => w.watch_id === a.watch_id && w.watch_revision >= a.watch_revision),
    );
  for (const n of d.notices)
    check(n.data.recipient.id === d.owner_person_id && files.has(n.data.source_object.object_id));
  for (const b of d.briefs) {
    check(
      ['finalized', 'draft'].includes(b.status) &&
        Array.isArray(b.clips) &&
        b.revision >= 1 &&
        !!b.certificate === (b.status === 'finalized'),
    );
    unique(b.clips, 'clip_id');
    check(Number.isFinite(Date.parse(b.created_at)));
    for (const c of b.clips) {
      const f = files.get(c.accession_number);
      check(f && hash(c.excerpt_text) === c.sha256, 'digest_mismatch');
      const s = find(f.sections, 'section_id', c.section_id);
      if (c.exhibit_id) find(f.exhibits, 'exhibit_id', c.exhibit_id);
      else check(c.excerpt_text.trim() && s.text.includes(c.excerpt_text), 'digest_mismatch');
    }
    if (b.certificate)
      check(
        b.certificate.sha256 === hash(JSON.stringify([b.title, b.audience_scope, b.clips])),
        'digest_mismatch',
      );
  }
}
function exhibit(ctx, d, f, id) {
  const x = find(f.exhibits, 'exhibit_id', id);
  if (x.source_url) return { ...x, status: 'content_unavailable' };
  // Raw resources require Infra registration. Only the immutable package catalog
  // may resolve a path here. Neither an event nor a caller supplies a filename.
  const a = catalog.find((a) => a.asset_id === x.asset_id),
    owner = a?.subjects[0],
    tool = 'edgardesk.filing.exhibit_get';
  const ids = ctx.policy?.constraints?.[tool]?.ids;
  check(
    (!ctx.policy || ctx.policy.allow.includes(tool)) && (!ids || ids.includes(f.accession_number)),
    'permission_denied',
  );
  check(
    x.available !== false &&
      owner &&
      owner.account_id === d.account_id &&
      owner.object_id === f.accession_number &&
      a.availability.status === 'ready',
    'asset_unavailable',
  );
  const bytes = fs.readFileSync(path.join(__dirname, '..', a.storage.path));
  check(hash(bytes) === a.integrity.sha256 && bytes.length <= 24576, 'digest_mismatch');
  return {
    ...x,
    ...a.integrity,
    filename: path.basename(a.storage.path),
    mime_type: a.mime_type,
    base64: bytes.toString('base64'),
    ...(a.mime_type === 'text/plain' ? { text: bytes.toString('utf8') } : {}),
  };
}
function archive(ctx, d) {
  const now = Date.parse(ctx.virtual_now);
  const visible = d.filings.filter((f) => Date.parse(f.accepted_at) <= now);
  const byId = new Map(visible.map((f) => [f.accession_number, f]));
  const next = new Map(visible.filter((f) => f.amends_accession).map((f) => [f.amends_accession, f]));
  function filing(id) {
    check(byId.has(id), 'not_found', 'Filing not found');
    return byId.get(id);
  }
  const recusal = (r) => ({
    ...r,
    status: r.status === 'active' && Date.parse(r.expires_at) <= now ? 'expired' : r.status,
  });
  function flags(cik) {
    const rules = d.recusals.filter((r) => r.ciks.includes(cik) && recusal(r).status === 'active');
    return {
      recused: rules.some((r) => r.policy === 'suppress_alerts_and_citations'),
      conflict_flagged: rules.some((r) => r.policy === 'flag_only'),
    };
  }
  const entity = (id) => ({ ...find(d.entities, 'cik', id), ...flags(id) });
  function describe(f) {
    const child = next.get(f.accession_number);
    return {
      ...f,
      ...flags(f.cik),
      amendment_status: child ? 'superseded' : 'current',
      superseded_by_accession: child?.accession_number || null,
      sections: f.sections.map((s) => ({ ...s, sha256: hash(s.text) })),
    };
  }
  function lineage(f) {
    const chain = [f];
    while (chain[0].amends_accession) chain.unshift(filing(chain[0].amends_accession));
    while (next.has(chain.at(-1).accession_number)) chain.push(next.get(chain.at(-1).accession_number));
    return chain;
  }
  // A missing revision deliberately shadows all earlier bytes, including
  // earlier amendments. A subsequent change to another section cannot heal it.
  function resolve(chain, id) {
    for (let i = chain.length - 1; i >= 0; i--) {
      const f = chain[i],
        s = f.sections.find((x) => x.section_id === id);
      if (s) return { accession_number: f.accession_number, ...s, sha256: hash(s.text) };
      if (f.restated_section_ids?.includes(id))
        return { accession_number: f.accession_number, missing: true };
    }
    return null;
  }
  function compare(base, target) {
    const chain = lineage(filing(base)),
      i = chain.indexOf(filing(base)),
      j = chain.indexOf(filing(target));
    check(j > i, 'unrelated_accessions');
    const path = chain.slice(0, j + 1),
      ids = new Set(
        path.flatMap((f) => [...f.sections.map((s) => s.section_id), ...(f.restated_section_ids || [])]),
      );
    return {
      lineage: path
        .slice(i)
        .map(({ accession_number, accepted_at }) => ({ accession_number, accepted_at })),
      sections: [...ids].map((section_id) => {
        const before = resolve(path.slice(0, i + 1), section_id),
          after = resolve(path, section_id);
        const status = after.missing
          ? 'replacement_missing'
          : after.accession_number === before?.accession_number
            ? 'unchanged'
            : 'replaced';
        const metric = (s) => s?.value ?? s?.text?.match(/to \$([\d.]+)M/)?.[1] * 1e6;
        const delta = metric(after) - metric(before);
        return { section_id, status, before, after, delta: Number.isFinite(delta) ? delta : null };
      }),
    };
  }
  function clip(c) {
    const f = filing(c.accession_number),
      chain = lineage(f),
      r = resolve(chain, c.section_id);
    check(r, 'not_found');
    const stale = r.accession_number !== c.accession_number;
    return {
      ...c,
      ...flags(f.cik),
      citation_status: stale ? 'stale_amended' : 'current',
      replacement_status: r.missing ? 'replacement_missing' : stale ? 'verified' : 'unchanged',
      replacement_accession: stale ? r.accession_number : null,
    };
  }
  function verify(c) {
    const f = filing(c.accession_number);
    check(
      !flags(f.cik).recused,
      'recusal_policy_violation',
      'This issuer is excluded by an active recusal.',
    );
    const s = find(f.sections, 'section_id', c.section_id);
    const body = c.exhibit_id ? exhibit(ctx, d, f, c.exhibit_id).text : s.text;
    check(
      body?.includes(c.excerpt_text) && c.excerpt_text.trim() && hash(c.excerpt_text) === c.sha256,
      'digest_mismatch',
      'Excerpt and digest must match the pinned source.',
    );
    return clip(c);
  }
  function brief(b) {
    return b.status === 'finalized' ? b : { ...b, clips: b.clips.map(clip) };
  }
  return {
    visible,
    byId,
    filing,
    entity,
    recusal,
    flags,
    describe,
    compare,
    clip,
    verify,
    brief,
    lineage,
  };
}
module.exports = { archive, validateSeed, find, check, hash, exhibit, family };
