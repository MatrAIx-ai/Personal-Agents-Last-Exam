'use strict';
// The public NWS product texts the seeds refer to (data/archive/texts.json), shipped read-only with the package like
// the catalog: alert products as issued for each zone, forecast discussions, zone and fire-weather forecasts. A seed
// record names its text by `text_id`; reads put the text back. Tasks cannot change it. An event may carry its own text
// instead (a task's own product), which is stored with the record.
const fs = require('node:fs'), path = require('node:path');

const FILE = path.join(__dirname, '..', 'data', 'archive', 'texts.json');
let texts = null;
const load = () => (texts ||= fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {});

const has = id => Object.prototype.hasOwnProperty.call(load(), id);
const get = id => (id && has(id) ? load()[id] : null);

// A record with its archived text fields filled in (a copy; `text_id` stays so the source can be named).
function resolve(record) {
  if (!record || !record.text_id) return record;
  const entry = get(record.text_id);
  return entry ? {...record, ...entry} : record;
}

module.exports = {has, get, resolve};

// Other public reference data shipped with the package (scripts/real-reference.cjs): the NWS glossary, NOAA Weather
// Radio transmitters, the hazards map colours and the national hazards in effect at archived instants.
const DIR = path.join(__dirname, '..', 'data', 'archive');
const cache = new Map();
function reference(name) {
  if (!cache.has(name)) {
    const file = path.join(DIR, name);
    cache.set(name, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
  }
  return cache.get(name);
}
// Archived national hazard snapshots, oldest first: [{at (UTC ms), file}].
function snapshots() {
  if (!cache.has('#snapshots')) {
    const dir = path.join(DIR, 'hazards');
    const list = fs.existsSync(dir) ? fs.readdirSync(dir).map(f => /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)\.json$/.exec(f)).filter(Boolean)
      .map(m => ({at: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]), file: 'hazards/' + m[0]})).sort((a, b) => a.at - b.at) : [];
    cache.set('#snapshots', list);
  }
  return cache.get('#snapshots');
}

module.exports.reference = reference;
module.exports.snapshots = snapshots;
