'use strict';
// Real public records and the household's private exposure facts. Reports and
// breaches use them in a later stage; matching and Domain rules use them now.
const {GLOBAL_TYPES} = require('../domains.cjs');
const time = require('../time.cjs');
const PLAN_IDS = ['free', 'families', 'teams', 'enterprise', 'premium'];
// The public sources a reference record may come from; contribution/dataset*.json describes each.
const SOURCES = new Set(['sites-philadelphia', 'hibp-breaches', 'bitwarden-server', '2fa-directory', 'bitwarden-pricing']);

function validate(data, bad) {
  const r = data.reference;
  for (const [kind, list] of Object.entries(r)) {
    if (new Set(list.map(x => x.id)).size !== list.length) bad('Reference ' + kind + ' repeat an ID.');
    for (const x of list) if (!SOURCES.has(x.source_id)) bad('Reference ' + kind + ' record ' + x.id + ' names an unknown source ' + x.source_id + '.');
  }
  for (const g of r.equivalent_domains) {
    if (GLOBAL_TYPES[g.type] !== g.id) bad('Equivalent domain group ' + g.id + ' does not carry Bitwarden\'s type number ' + g.type + '.');
  }
  for (const b of r.breaches) {
    if (!time.validDate(b.breach_date) || b.breach_date > b.added_date.slice(0, 10)) bad('Breach ' + b.id + ' must be added on or after its breach date.');
  }
  for (const p of r.plans) if (!PLAN_IDS.includes(p.id)) bad('Plan ' + p.id + ' is not one the App knows.');
  const breaches = new Set(r.breaches.map(b => b.id));
  for (const a of data.exposure.breached_accounts) {
    if (a.breach_ids.some(id => !breaches.has(id))) bad('Breached account ' + a.account + ' names a breach that is not in the reference records.');
  }
  if (new Set(data.exposure.password_exposures.map(e => e.sha1)).size !== data.exposure.password_exposures.length) bad('A password hash is listed twice.');
}
module.exports = {READS:{}, WRITES:{}, validate, PLAN_IDS, SOURCES};
