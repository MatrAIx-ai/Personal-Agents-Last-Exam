'use strict';
const { archive, check, hash, find, validateSeed } = require('./archive.cjs');
const criteria = ['ciks', 'sic_codes', 'form_types', 'item_codes', 'insider_min_value_usd'];
const sorted = (a) => [...new Set(a)].sort();
const matches = (a, v) => !a?.length || a.includes(v);
function filter(f, a) {
  return (
    matches(a.ciks, f.cik) &&
    matches(a.form_types, f.form_type) &&
    (!a.item_codes?.length || f.items.some((i) => a.item_codes.includes(i))) &&
    (!a.insider_min_value_usd || f.insider_value_usd >= a.insider_min_value_usd)
  );
}
function watch(d, a, at) {
  const key = a.watch_key,
    w = d.watches.find((w) => w.watch_key === key);
  const patch = Object.fromEntries(
    criteria.map((k) => [
      k,
      k === 'insider_min_value_usd' ? (a[k] ?? w?.[k] ?? 0) : sorted(a[k] ?? w?.[k] ?? []),
    ]),
  );
  for (const cik of patch.ciks) find(d.entities, 'cik', cik);
  const changed = !w || criteria.some((k) => JSON.stringify(patch[k]) !== JSON.stringify(w[k]));
  const row = w || {
    watch_key: key,
    watch_id: 'watch-' + hash(key).slice(0, 14),
    watch_revision: 0,
    history: [],
  };
  const status = a.status ?? w?.status ?? 'active';
  if (changed) {
    row.watch_revision++;
    row.history.push({ ...patch, watch_revision: row.watch_revision, at });
    for (const x of d.alerts)
      if (x.watch_id === row.watch_id && x.status === 'available') x.status = 'withdrawn_by_revision';
  }
  if (status === 'active' && (changed || w?.status !== 'active')) row.activated_at = at;
  Object.assign(row, patch, { status, label: a.label ?? w?.label ?? key });
  if (!w) d.watches.push(row);
  return row;
}
function notice(d, f, alert, ticker) {
  const { accession_number: id, form_type: form, items } = f;
  const title = (
    ticker +
    ' filed ' +
    form +
    (f.amends_accession ? ' amending ' + f.amends_accession : '')
  ).slice(0, 200);
  const text = [
    id,
    items.join(', '),
    f.headline,
    f.restated_section_ids?.join(', '),
    alert.conflict_flagged ? 'Conflict flagged' : '',
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 20000);
  return {
    specversion: '1.0',
    id: 'edgardesk-' + hash(alert.alert_id).slice(0, 24),
    source: 'urn:pale:app:edgardesk:account:' + d.account_id,
    type: 'org.pale.mail.notification.v1',
    time: f.accepted_at,
    subject: title,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: { kind: 'person_ref', id: d.owner_person_id },
      source_object: {
        app_id: 'edgardesk',
        account_id: d.account_id,
        object_type: 'filing',
        object_id: id,
      },
      content: {
        title,
        body: { format: 'text/plain', text },
        asset_ids: [],
        deep_link: { app_id: 'edgardesk', route_id: 'filing-detail', object_id: id },
      },
      subscription_ref: d.account_id + '-filing-watches',
      extensions: [],
    },
  };
}
function applyEvent(ctx, d, e) {
  const p = e.payload,
    issuer = find(d.entities, 'cik', p.cik);
  if (e.operation === 'edgardesk.entity.metadata_updated') {
    check(Object.keys(p.patch).length, 'invalid_event');
    Object.assign(issuer, p.patch);
    if (p.patch.ticker) issuer.tickers = [p.patch.ticker, ...issuer.tickers.slice(1)];
    return d;
  }
  check(
    e.operation === (p.amends_accession ? 'edgardesk.filing.amended' : 'edgardesk.filing.accepted'),
    'invalid_event',
  );
  const f = { ...p, accepted_at: e.at, provenance: 'synthetic' };
  const existing = d.filings.find((x) => x.accession_number === p.accession_number);
  if (existing) {
    check(require('node:util').isDeepStrictEqual(f, existing), 'accession_immutable_conflict');
    return d;
  }
  validateSeed(ctx, { ...d, filings: [...d.filings, f] });
  d.filings.push(f);
  const model = archive({ ...ctx, virtual_now: e.at }, d);
  if (p.amends_accession) {
    model.filing(p.amends_accession);
    for (const b of d.briefs.filter((b) => b.status === 'draft')) {
      const updated = model.brief(b);
      if (JSON.stringify(updated.clips) !== JSON.stringify(b.clips)) {
        b.clips = updated.clips;
        b.revision++;
      }
    }
  }
  const { recused, conflict_flagged } = model.flags(p.cik);
  if (!recused)
    for (const w of d.watches) {
      if (w.status !== 'active' || !matches(w.sic_codes, issuer.sic) || !filter(f, w)) continue;
      const { watch_id, watch_revision } = w;
      const alert = {
        alert_id: [watch_id, watch_revision, f.accession_number].join(':'),
        watch_id,
        watch_revision,
        status: 'available',
        cik: f.cik,
        accession_number: f.accession_number,
        at: e.at,
        conflict_flagged,
      };
      d.alerts.push(alert);
      d.notices.push(notice(d, f, alert, issuer.ticker));
    }
  return d;
}
module.exports = { watch, filter, applyEvent };
