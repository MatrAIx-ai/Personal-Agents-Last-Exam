'use strict';
// Record consistency for one student account. Core calls validateSeed on loaded history and again on the result
// of every write and event, so these are the App's standing invariants. None depends on the clock.
const {COLLECTIONS, fail, ms, allIds} = require('./util.cjs');
const {TYPES, COLLECTION, noticeId} = require('./notices.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const application = require('./application.cjs');

const bad = message => fail('invalid_seed', message);

function timeline(record, label) {
  let previous = ms(record.created_at);
  if (!Number.isFinite(previous)) bad(label + ' ' + record.id + ' has no creation time.');
  for (const entry of record.history) {
    if (!(ms(entry.at) >= previous)) bad('History of ' + label + ' ' + record.id + ' is not in chronological order.');
    previous = ms(entry.at);
  }
  if (ms(record.updated_at) < previous) bad(label + ' ' + record.id + ' was updated before its last history entry.');
}
function stored(kind, record, label) {
  if (!rules.STORED[kind].includes(record.status)) bad(label + ' ' + record.id + ' has an unknown status ' + record.status + '.');
}
const atMostOne = (list, label) => { if (list.length > 1) bad('At most one ' + label + ' at a time; found ' + list.map(r => r.id).join(', ') + '.'); };

function validateSeed(ctx, data) {
  const bound = new Set(ctx.binding.people.map(p => p.person_id));
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!bound.has(data.owner_person_id) || !account) bad('Account and owner must exist in the supplied binding.');
  const zone = data.university.time_zone;
  if (!time.validZone(zone)) bad('The university has an unknown IANA time zone.');
  if (!Number.isFinite(ms(data.term.deposit_deadline))) bad('The term needs a deposit deadline.');
  for (const day of data.term.closure_days) if (!time.validDate(day)) bad('Closure day ' + day + ' is not a calendar date.');

  const ids = allIds(data);
  if (new Set(ids).size !== ids.length) bad('Object IDs must be unique across the account, document versions included.');

  const people = new Map();
  for (const person of data.people) {
    if (people.has(person.person_id)) bad('Person ' + person.person_id + ' is listed twice.');
    if (!bound.has(person.person_id)) bad('Person ' + person.person_id + ' is missing from the binding.');
    people.set(person.person_id, person);
  }

  const versions = new Map();
  for (const document of data.documents) {
    timeline(document, 'Document');
    let previous = ms(document.created_at);
    document.versions.forEach((version, index) => {
      if (version.number !== index + 1) bad('Versions of ' + document.id + ' must be numbered 1, 2, 3 without gaps.');
      if (!(ms(version.at) >= previous) || ms(version.at) > ms(document.updated_at)) bad('Versions of ' + document.id + ' are not in chronological order.');
      previous = ms(version.at);
      versions.set(version.id, {document, version});
    });
  }

  const proposals = new Map(data.proposals.map(p => [p.id, p]));
  for (const proposal of data.proposals) {
    timeline(proposal, 'Committee proposal');
    stored('proposal', proposal, 'Committee proposal');
    for (const id of [proposal.chair_id, ...proposal.member_ids]) if (!people.has(id)) bad('Proposal ' + proposal.id + ' names ' + id + ', who is not in the directory.');
    const all = [proposal.chair_id, ...proposal.member_ids];
    if (new Set(all).size !== all.length) bad('Proposal ' + proposal.id + ' names a person twice.');
    if (!rules.committeeShape(proposal.chair_id, proposal.member_ids, people).complete) bad('Proposal ' + proposal.id + ' is not a chair plus three or more members with exactly one external.');
    if (['approved', 'rejected', 'superseded'].includes(proposal.status) !== (proposal.decided_at !== null)) bad('Only a decided proposal has a decision time (' + proposal.id + ').');
    for (const r of proposal.responses) {
      if (!all.includes(r.member_id)) bad('A response on ' + proposal.id + ' comes from someone not on it.');
      if (ms(r.at) < ms(proposal.created_at) || (proposal.decided_at !== null && ms(r.at) > ms(proposal.decided_at))) bad('Responses on ' + proposal.id + ' fall outside its open period.');
    }
  }
  atMostOne(data.proposals.filter(p => p.status === 'proposed'), 'proposal waiting for the office');
  atMostOne(data.proposals.filter(p => p.status === 'approved'), 'approved committee');

  const defenses = new Map(data.defenses.map(d => [d.id, d]));
  let passed = null;
  for (const defense of data.defenses) {
    timeline(defense, 'Defense request');
    stored('defense', defense, 'Defense request');
    if (!proposals.has(defense.proposal_id)) bad('Defense ' + defense.id + ' refers to an unknown committee proposal.');
    if (!time.validDate(defense.date) || !rules.validClock(defense.time)) bad('Defense ' + defense.id + ' needs a local date and HH:MM time.');
    const held = defense.status === 'held';
    if (held !== (defense.result !== null) || held !== (defense.result_at !== null)) bad('Only a held defense has a result and its time (' + defense.id + ').');
    if (held && ms(defense.result_at) < rules.defenseStart(zone, defense.date, defense.time)) bad('The result of ' + defense.id + ' is recorded before the defense started.');
    if (passed) bad('Defense ' + defense.id + ' follows a passed defense ' + passed.id + '.');
    if (held && rules.PASSES.includes(defense.result)) passed = defense;
  }
  atMostOne(data.defenses.filter(d => d.status === 'requested'), 'active defense request');

  const formatByVersion = new Map();
  for (const submission of data.submissions) {
    timeline(submission, 'Submission');
    const known = versions.get(submission.version_id);
    if (!known || known.document.id !== submission.document_id || known.version.number !== submission.version_number || known.version.sha256 !== submission.sha256) {
      bad('Submission ' + submission.id + ' does not match the document version it names.');
    }
    if (ms(known.version.at) > ms(submission.created_at)) bad('Submission ' + submission.id + ' is older than its version.');
    if (submission.kind === 'committee_copy') {
      stored('committee_copy', submission, 'Committee copy');
      if (!defenses.has(submission.defense_id)) bad('Committee copy ' + submission.id + ' belongs to an unknown defense request.');
      if (submission.review !== null) bad('A committee copy has no format review (' + submission.id + ').');
    } else {
      stored('format', submission, 'Format submission');
      if (submission.defense_id !== null || submission.within_delay) bad('A format submission belongs to no defense request (' + submission.id + ').');
      if ((submission.status === 'in_review') !== (submission.review === null) || (submission.review && submission.review.result !== submission.status)) bad('The review of ' + submission.id + ' does not match its status.');
      if (formatByVersion.has(submission.version_id)) bad('Version ' + submission.version_id + ' was submitted for format review twice.');
      formatByVersion.set(submission.version_id, submission);
    }
  }
  atMostOne(data.submissions.filter(s => s.kind === 'format' && s.status === 'in_review'), 'format submission in review');

  for (const delay of data.delays) {
    timeline(delay, 'Delay request');
    stored('delay', delay, 'Delay request');
    const defense = defenses.get(delay.defense_id);
    if (!defense) bad('Delay ' + delay.id + ' belongs to an unknown defense request.');
    if ((delay.status === 'approved') !== (delay.until !== null) && delay.status !== 'voided') bad('Only an approved delay has an until time (' + delay.id + ').');
    if (['approved', 'declined'].includes(delay.status) && delay.decided_at === null) bad('A decided delay has a decision time (' + delay.id + ').');
    if (delay.status === 'requested' && delay.decided_at !== null) bad('A waiting delay has no decision time (' + delay.id + ').');
  }
  for (const defense of data.defenses) atMostOne(data.delays.filter(d => d.defense_id === defense.id && d.status === 'requested'), 'waiting delay request for ' + defense.id);

  application.validate(data, bad);

  if (data.deposits.length > 1) bad('A student has at most one deposit.');
  for (const deposit of data.deposits) {
    const known = versions.get(deposit.version_id), format = formatByVersion.get(deposit.version_id);
    if (!known || known.document.id !== deposit.document_id || known.version.number !== deposit.version_number || known.version.sha256 !== deposit.sha256) bad('Deposit ' + deposit.id + ' does not match its version.');
    if (!format || format.status !== 'approved' || ms(format.review.at) > ms(deposit.created_at)) bad('Deposit ' + deposit.id + ' names a version without format approval.');
    if (!passed || passed.id !== deposit.defense_id || ms(passed.result_at) > ms(deposit.created_at)) bad('Deposit ' + deposit.id + ' must follow its passed defense.');
    if (!rules.EMBARGO_MONTHS.includes(deposit.embargo_months)) bad('Deposit ' + deposit.id + ' has an embargo outside 0, 6, 12 or 24 months.');
  }

  const counters = new Map();
  const collections = Object.fromEntries(Object.entries(COLLECTION).map(([type, key]) => [type, new Set(data[key].map(r => r.id))]));
  for (const notice of data.notices) {
    if (notice.object_type !== TYPES[notice.type] || !collections[notice.object_type].has(notice.object_id)) bad('Notice ' + notice.id + ' refers to an unknown ' + TYPES[notice.type] + '.');
    const expected = (counters.get(notice.object_id) || 0) + 1;
    if (notice.sequence !== expected) bad('Notices of ' + notice.object_id + ' must be numbered 1, 2, 3 in order.');
    counters.set(notice.object_id, expected);
    if (notice.id !== noticeId(notice.object_id, notice.type, notice.sequence, notice.title, notice.text)) bad('Notice ' + notice.id + ' does not carry the ID of its content.');
  }
}

// Every stored business object, one record each (the count Core compares with dataset.json).
const records = data => [...COLLECTIONS.flatMap(key => data[key]), ...(data.application ? [data.application] : []), ...data.documents.flatMap(d => d.versions)];
const objects = data => allIds(data);
const references = () => [];
// Document bytes belong to objects of type "document", the one parent type with a resource registration.
function assetReferences(data) {
  return data.documents.flatMap(document => [...new Set(document.versions.map(v => v.asset_id))].map(asset_id => ({asset_id, object_id: document.id, object_type: 'document'})));
}

module.exports = {validateSeed, records, objects, references, assetReferences};
