'use strict';
// Deterministic spot-check samples: the 30 Register rules and 30 pamphlet rules whose
// SHA-256 of rule_id sorts first. Prints each with the source text it came from.
const crypto = require('node:crypto'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const seed = require(path.join(root, 'data/evaluation/seed.json'));
const wsr = require(path.join(root, 'evidence/data/wsr-parse.json'));
const h = id => crypto.createHash('sha256').update(id).digest('hex');
const pick = (rows, n) => rows.slice().sort((a, b) => h(a.rule_id).localeCompare(h(b.rule_id))).slice(0, n);
const items = new Map(wsr.items.filter(x => x.rule_id).map(x => [x.rule_id, x]));
const which = process.argv[2] || 'register';
if (which === 'register') {
  pick(seed.emergency_rules.filter(r => r.source === 'register'), 30).forEach((r, i) => console.log(JSON.stringify({n: i + 1, rule_id: r.rule_id, wsr: r.citation.wsr_number, waters: r.waters, species: r.species,
    action: r.action, params: r.params, from: r.effective_from, until: r.effective_until, source_text: (items.get(r.rule_id.replace(/-r\d+$/, '')) || {}).text})));
} else {
  pick(seed.pamphlet_rules.filter(r => r.rule_id.startsWith('pam-') || r.rule_id.startsWith('ma9-') || r.rule_id.startsWith('sw-')), 30).forEach((r, i) => console.log(JSON.stringify({n: i + 1, rule_id: r.rule_id,
    water: r.water_id || ('statewide ' + r.default_for), target: r.target, season: r.season_text, periods: r.open_periods, daily_limit: r.daily_limit, min_size_in: r.min_size_in,
    marked_only: r.marked_only, retain: r.retain, statewide_limits: r.limits_from_statewide, notes: r.notes})));
}
