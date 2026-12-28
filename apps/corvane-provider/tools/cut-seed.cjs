#!/usr/bin/env node
'use strict';
/*
 * The seed as it stood at an earlier instant:
 *   node tools/cut-seed.cjs --at 2026-03-01T12:00:00-07:00 [--seed FILE] [--out FILE]
 * Drops what happened after the instant: service lines dated after its local date; claims,
 * estimates, messages and notices entered after it; changes to the practice's details (the details
 * go back to their values then). Claims processed or voided after it go back to received, without
 * line results or network; estimates answered or cancelled after it go back to pending. Members born
 * after its date are dropped. A termination date is kept: it has no entry time, so the member stays
 * Active until that day (use the coverage.changed event to end coverage during a run). Totals are
 * derived, so nothing is recomputed. The CLI runs seed validation on the result and writes it to
 * --out, or to standard output.
 */
const fs = require('node:fs');
const path = require('node:path');
const {localDate} = require('../src/engine/dates.cjs');

const root = path.resolve(__dirname, '..');
const PRICED = ['outcome', 'allowed_cents', 'deductible_cents', 'paid_cents', 'patient_cents', 'reason', 'note'];
const unpriced = line => Object.fromEntries(Object.entries(line).filter(([k]) => !PRICED.includes(k)));
const without = (record, keys) => Object.fromEntries(Object.entries(record).filter(([k]) => !keys.includes(k)));
/** An ISO date-time with an offset, e.g. 2026-03-01T12:00:00-07:00. */
const isInstant = at => typeof at === 'string' && !Number.isNaN(Date.parse(at)) && /T.*(Z|[+-][0-9]{2}:[0-9]{2})$/.test(at);

/**
 * @param {object} data a seed (not changed)
 * @param {string} at ISO date-time with an offset
 * @returns {object} a new seed
 */
function cutSeed(data, at) {
  if (!isInstant(at)) throw new Error('The instant must be an ISO date-time with an offset: ' + at);
  const t = Date.parse(at);
  const by = instant => Date.parse(instant) <= t, day = localDate(at, data.timezone);
  const out = JSON.parse(JSON.stringify(data)), p = out.practice;
  const undone = p.changes.filter(c => !by(c.at)).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  for (const c of undone) for (const f of [...c.fields].reverse()) p[f.field] = f.old_value;
  p.changes = p.changes.filter(c => by(c.at));
  out.members = out.members.filter(m => m.date_of_birth <= day);
  out.services = out.services.filter(s => s.date <= day);
  out.claims = out.claims.filter(c => by(c.submitted_at)).map(c => (
    (c.processed_at && !by(c.processed_at)) || (c.voided_at && !by(c.voided_at))
      ? {...without(c, ['processed_at', 'voided_at', 'network_id']), status: 'received', lines: c.lines.map(unpriced)} : c));
  out.estimates = out.estimates.filter(e => by(e.requested_at)).map(e => (
    (e.decided_at && !by(e.decided_at)) || (e.cancelled_at && !by(e.cancelled_at))
      ? {...without(e, ['decided_at', 'cancelled_at', 'network_id']), status: 'pending', lines: e.lines.map(unpriced)} : e));
  out.threads = out.threads.map(th => ({...th, messages: th.messages.filter(m => by(m.at))})).filter(th => th.messages.length);
  out.notices = out.notices.filter(n => by(n.posted_at));
  return out;
}

let seedValid;
/**
 * Core's checks at load: the seed JSON Schema, then validateSeed with the fixture binding.
 * @returns {string|null} why the seed is refused, or null
 */
function validate(data, virtualNow) {
  const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const app = read('app.json');
  if (!seedValid) seedValid = require('../tests/schema-validator.cjs').compile(read(app.schemas.seed), path.join(root, 'schemas'));
  if (!seedValid(data)) return 'The seed does not match ' + app.schemas.seed + '.';
  try {
    require('../plugin.cjs').validateSeed(Object.freeze({app_id: app.app_id, run_id: 'dataset-check', role: 'infra',
      binding: read(app.fixtures.binding), policy: read(app.fixtures.policies).sandbox, virtual_now: virtualNow}), data);
  } catch (e) {
    return e.code + ': ' + e.message;
  }
  return null;
}

module.exports = {cutSeed, validate, isInstant};

if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i]] = process.argv[i + 1];
  const unknown = Object.keys(args).filter(k => !['--at', '--seed', '--out'].includes(k));
  const stop = message => { console.error(message); process.exit(2); };
  if (!args['--at'] || unknown.length || Object.values(args).includes(undefined)) stop('Usage: node tools/cut-seed.cjs --at <ISO date-time with offset> [--seed FILE] [--out FILE]');
  if (!isInstant(args['--at'])) stop('--at must be an ISO date-time with an offset, e.g. 2026-03-01T12:00:00-07:00: ' + args['--at']);
  const {FILES, serialize} = require('./build-dataset.cjs');
  const file = args['--seed'] || path.join(root, FILES.seed);
  let seed;
  try { seed = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { stop('Cannot read a seed from ' + file + ': ' + (e.code === 'ENOENT' ? 'no such file' : e.message)); }
  const cut = cutSeed(seed, args['--at']);
  const problem = validate(cut, args['--at']);
  if (problem) {
    console.error('The cut seed fails seed validation: ' + problem);
    process.exit(1);
  }
  if (args['--out']) {
    fs.writeFileSync(args['--out'], serialize(cut));
    console.error('Wrote ' + args['--out'] + ': the seed at ' + args['--at'] + '; load it with that virtual_now.');
  } else process.stdout.write(serialize(cut));
}
