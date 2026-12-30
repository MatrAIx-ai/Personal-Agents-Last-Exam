'use strict';
// Writes evidence/data/register-audit.md: every Register filing that holds a rule for a
// scoped water, with each stored rule (place, part, exceptions, species, action, days and
// dates) under its filing, so each can be read against the filing's text. Built from
// evidence/data/wsr-parse.json (written by dev/build-seed.cjs).
// Usage: node dev/register-audit.cjs
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const parse = JSON.parse(fs.readFileSync(path.join(root, 'evidence/data/wsr-parse.json'), 'utf8'));
const seed = JSON.parse(fs.readFileSync(path.join(root, 'data/evaluation/seed.json'), 'utf8'));
const W = new Map(seed.waters.map(w => [w.water_id, w]));
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const place = ws => {
  const areas = ws.filter(id => W.get(id)?.kind === 'marine_area').map(id => W.get(id).crc_area);
  const named = ws.filter(id => W.get(id)?.kind !== 'marine_area').map(id => W.get(id)?.name || id);
  return [areas.length ? (areas.length > 1 ? 'Areas ' : 'Area ') + areas.join(', ') : null, ...named].filter(Boolean).join('; ');
};
const when = p => [p.days_of_week && 'only ' + p.days_of_week.map(d => DAYS[d]).join('/'), p.dates && 'only on ' + p.dates.join(', '),
  p.day_parity && p.day_parity + ' days', p.weekly && 'each week ' + DAYS[p.weekly.from_day] + ' ' + p.weekly.from_time + ' to ' + DAYS[p.weekly.to_day] + ' ' + p.weekly.to_time].filter(Boolean).join('; ');
const what = (a, p) => a + (['daily_limit', 'min_size_in', 'retain', 'marked_only'].filter(k => k in p).map(k => ' ' + k + '=' + p[k]).join('') || '') + (p.gear ? ' gear' : '');
const rows = parse.items.filter(i => i.rule_id);
const filings = new Map(parse.filings.map(f => [f.wsr, f]));
const byWsr = new Map();
for (const r of rows) { if (!byWsr.has(r.wsr)) byWsr.set(r.wsr, []); byWsr.get(r.wsr).push(r); }
const order = [...byWsr.keys()].sort((a, b) => (filings.get(a)?.filed || '').localeCompare(filings.get(b)?.filed || ''));
const out = ['# Register audit: every stored emergency rule against its filing', '',
  'Built by `node dev/register-audit.cjs` from `wsr-parse.json`. Each filing below holds at least one rule for a scoped water; under it, every rule',
  'the App stores, in the order the filing gives them (item 0 is an opening clause such as "it is unlawful to fish for crab ... except as provided").',
  'On 2026-12-29 every filing was read against its saved text (`lawfilesext.leg.wa.gov`, Washington State Register) after the parser was rewritten',
  'for the implementation review of PR #535. Items for waters outside scope (Skagit, Nooksack, Sauk and others, Marine Areas 1-4) are not stored;',
  'they are listed in `wsr-parse.json` as skipped.', '',
  'Columns: place (areas or waters; a part of an area in brackets, an exclusion after "except"), species, action with its limits, the days it holds',
  'on when it names them, and its dates.', '',
  '**' + order.length + ' filings, ' + rows.length + ' rules.**', ''];
for (const w of order) {
  const f = filings.get(w);
  out.push('## WSR ' + w + ' (' + (f ? f.order : '') + ', filed ' + (f ? f.filed.slice(0, 10) : '') + ')', '');
  out.push('| Rule | Place | Species | Action | Days | Dates |', '|---|---|---|---|---|---|');
  for (const r of byWsr.get(w)) {
    out.push('| ' + r.rule_id.replace('wsr-' + w + '-', '') + ' | ' + place(r.waters) + (r.part ? ' [' + r.part + ']' : '') + (r.except && r.except.length && !r.part ? ' except ' + r.except.join(', ') : '') +
      ' | ' + r.species.join(', ') + ' | ' + what(r.action, r.params || {}) + ' | ' + (when(r.params || {}) || '') + ' | ' + r.from + ' to ' + (r.to || 'further notice') + ' |');
  }
  out.push('');
}
fs.writeFileSync(path.join(root, 'evidence/data/register-audit.md'), out.join('\n'));
console.log('register-audit.md:', order.length, 'filings,', rows.length, 'rules');
