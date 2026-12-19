'use strict';

// Seed and state consistency. Core validates the JSON shape against
// schemas/seed.schema.json; these checks cover identities, references and the
// business keys that prewritten events use as selectors.

const {ms} = require('./util.cjs');
const {checkinWindow} = require('./state.cjs');

function fail(message) {
  throw Object.assign(new Error(message), {code: 'invalid_seed'});
}

function need(condition, message) {
  if (!condition) fail(message);
}

function unique(rows, key, label) {
  const seen = new Set();
  for (const row of rows) {
    const k = typeof key === 'function' ? key(row) : row[key];
    need(!seen.has(k), `Duplicate ${label}: ${k}`);
    seen.add(k);
  }
  return seen;
}

function counterCovers(rows, key, prefix, counter, label) {
  for (const row of rows) {
    const id = row[key];
    if (id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length))) {
      need(Number(id.slice(prefix.length)) <= counter, `${label} ${id} is ahead of its counter (${counter}).`);
    }
  }
}

function validateEdition(data, ed, people) {
  const where = `edition ${ed.edition_id}`;
  const teams = new Set(data.teams.map(t => t.team_id));
  const members = new Set(data.members.map(m => m.person_id));
  const person = (id, what) => need(members.has(id), `${where}: ${what} references unknown member ${id}`);
  const anyone = (id, what) => need(people.has(id), `${where}: ${what} references unknown person ${id}`);
  const knownTeam = (id, what) => need(teams.has(id), `${where}: ${what} references unknown team ${id}`);

  unique(ed.rounds, 'round_id', `${where} round`);
  need(ed.rounds.length >= 1, `${where}: needs at least one round`);
  for (let i = 1; i < ed.rounds.length; i++) need(ms(ed.rounds[i - 1].start) < ms(ed.rounds[i].start), `${where}: rounds out of order`);
  need(ms(ed.published_at) < ms(ed.entry_close), `${where}: entry close precedes publication`);
  need(ms(ed.entry_close) < ms(checkinWindow(ed.rounds[0]).opens_at), `${where}: entry close must precede the first check-in window`);
  need(ed.schedule_history.length && ed.schedule_history[ed.schedule_history.length - 1].revision === ed.schedule_revision,
    `${where}: schedule_revision must match the latest schedule history row`);
  ed.schedule_history.forEach((row, i) => need(row.revision === i + 1, `${where}: schedule history revisions must be 1..n`));
  unique(ed.schedule_history.filter(r => r.event_id), 'event_id', `${where} schedule change event`);

  unique(ed.consents, 'consent_id', `${where} consent`);
  for (const c of ed.consents) {
    knownTeam(c.team_id, 'consent');
    c.players.forEach(p => person(p, 'consent'));
    need(data.teams.find(t => t.team_id === c.team_id).captain_id === c.players[0], `${where}: consent ${c.consent_id} must name the captain first`);
  }
  unique(ed.consents, c => `${c.team_id}|${c.players.join('/')}`, `${where} consent pair`);

  unique(ed.rosters, r => `${r.team_id}#${r.revision}`, `${where} roster revision`);
  for (const r of ed.rosters) {
    knownTeam(r.team_id, 'roster');
    r.players.forEach(p => person(p, 'roster'));
    need(r.players[0] !== r.players[1], `${where}: roster ${r.team_id}#${r.revision} repeats a player`);
  }
  const hasRoster = (teamId, rev) => ed.rosters.some(r => r.team_id === teamId && r.revision === rev);

  unique(ed.entries, 'entry_id', `${where} seat entry`);
  unique(ed.entries.filter(e => e.origin_event_id), 'origin_event_id', `${where} entry origin event`);
  const liveSeat = new Set(), liveTeam = new Set();
  for (const e of ed.entries) {
    knownTeam(e.team_id, 'seat entry');
    need(e.seat >= 1 && e.seat <= ed.capacity, `${where}: entry ${e.entry_id} seat outside capacity`);
    need(hasRoster(e.team_id, e.roster_revision), `${where}: entry ${e.entry_id} names a missing roster revision`);
    // A released or withdrawn entry keeps its last hold for replay and inspection.
    need(e.status !== 'pending_reconfirmation' || !!e.hold, `${where}: pending entry ${e.entry_id} needs its hold`);
    need(e.status !== 'confirmed' || !e.hold, `${where}: confirmed entry ${e.entry_id} cannot carry a hold`);
    if (e.status === 'confirmed' || e.status === 'pending_reconfirmation') {
      need(!liveSeat.has(e.seat), `${where}: seat ${e.seat} has two live entries`);
      need(!liveTeam.has(e.team_id), `${where}: team ${e.team_id} has two live seat entries`);
      liveSeat.add(e.seat); liveTeam.add(e.team_id);
    }
  }
  unique(ed.queue, 'queue_id', `${where} waitlist entry`);
  unique(ed.queue, 'seq', `${where} waitlist order`);
  unique(ed.queue.filter(q => q.origin_event_id), 'origin_event_id', `${where} waitlist origin event`);
  for (const q of ed.queue) {
    knownTeam(q.team_id, 'waitlist entry');
    q.lineup.forEach(p => person(p, 'waitlist entry'));
    if (q.status === 'waiting') need(!liveTeam.has(q.team_id), `${where}: team ${q.team_id} is both seated and waiting`);
  }
  unique(ed.offers, 'offer_id', `${where} offer`);
  unique(ed.offers, o => `${o.team_id}|${o.review_event_id}`, `${where} offer selection key (team, review event)`);
  for (const o of ed.offers) {
    knownTeam(o.team_id, 'offer');
    const q = ed.queue.find(row => row.queue_id === o.queue_id);
    need(q && q.team_id === o.team_id, `${where}: offer ${o.offer_id} references a missing waitlist entry`);
    need(o.seat >= 1 && o.seat <= ed.capacity, `${where}: offer ${o.offer_id} seat outside capacity`);
  }
  unique(ed.invitations, 'invitation_id', `${where} invitation`);
  unique(ed.invitations, i => `${i.team_id}|${i.change_event_id}|${i.candidate_id}`, `${where} invitation selection key (team, change event, candidate)`);
  for (const i of ed.invitations) {
    knownTeam(i.team_id, 'invitation');
    person(i.candidate_id, 'invitation candidate');
    person(i.replaces_id, 'invitation');
    need(ed.entries.some(e => e.entry_id === i.entry_id && e.team_id === i.team_id), `${where}: invitation ${i.invitation_id} references a missing seat entry`);
    need(!i.reply || ['accept', 'decline'].includes(i.reply.answer), `${where}: invitation ${i.invitation_id} reply`);
  }
  unique(ed.matches, 'match_id', `${where} match`);
  for (const m of ed.matches) {
    need(ed.rounds.some(r => r.round_id === m.round_id), `${where}: match ${m.match_id} references a missing round`);
    for (const side of ['home', 'away']) {
      knownTeam(m[side].team_id, 'match');
      m[side].players.forEach(p => person(p, 'match lineup'));
    }
    unique(m.reports, r => `${r.side}#${r.revision}`, `${where} report revision in ${m.match_id}`);
  }
  unique(ed.matches.flatMap(m => [`${m.round_id}|${m.home.team_id}`, `${m.round_id}|${m.away.team_id}`]), x => x,
    `${where} fixture per team and round`);
  unique(ed.attendance, 'attendance_id', `${where} attendance`);
  unique(ed.attendance, a => `${a.round_id}|${a.player_id}`, `${where} attendance per player and round`);
  for (const a of ed.attendance) {
    person(a.player_id, 'attendance');
    need(ed.matches.some(m => m.match_id === a.match_id), `${where}: attendance ${a.attendance_id} references a missing match`);
  }
  unique(ed.notices, 'notice_id', `${where} notice`);
  for (const n of ed.notices) anyone(n.recipient_id, 'notice');
  unique(ed.receipts, 'receipt_id', `${where} receipt`);
  for (const r of ed.receipts) {
    anyone(r.actor_id, 'receipt');
    if (r.team_id) knownTeam(r.team_id, 'receipt');
  }
  unique(ed.reviews, 'event_id', `${where} queue review`);
  counterCovers(ed.offers, 'offer_id', 'offer-', ed.counters.offer, 'Offer');
  counterCovers(ed.invitations, 'invitation_id', 'invite-', ed.counters.invitation, 'Invitation');
  counterCovers(ed.notices, 'notice_id', 'notice-', ed.counters.notice, 'Notice');
  counterCovers(ed.entries, 'entry_id', 'entry-', ed.counters.entry, 'Entry');
  counterCovers(ed.queue, 'queue_id', 'queue-', ed.counters.queue, 'Waitlist entry');
  need(ed.queue.every(q => q.seq <= ed.counters.queue), `${where}: waitlist order is ahead of its counter`);
}

function validateSeed(ctx, data) {
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  need(ctx.binding.accounts.some(a => a.app_id === (ctx.app_id || 'tableround') && a.account_id === data.account_id &&
    a.owner_person_id === data.owner_person_id), 'The TableRound account and its owner must be declared in the trusted binding.');
  unique(data.members, 'person_id', 'member');
  for (const m of data.members) need(people.has(m.person_id), `Member ${m.person_id} is not a person in binding.people`);
  for (const s of data.staff) need(people.has(s.person_id), `Staff ${s.person_id} is not a person in binding.people`);
  unique(data.staff, s => `${s.person_id}|${s.role}`, 'staff role');
  need(data.members.some(m => m.person_id === data.owner_person_id), 'The bound captain must be a shop member.');
  unique(data.teams, 'team_id', 'team');
  for (const t of data.teams) need(data.members.some(m => m.person_id === t.captain_id), `Team ${t.team_id} captain ${t.captain_id} is not a member`);
  unique(data.editions, 'edition_id', 'edition');
  for (const ed of data.editions) validateEdition(data, ed, people);
  unique(data.public_events, 'record_id', 'public event');
}

// Stable, globally unique business record rows (bodies differ by their key).
function records(data) {
  const rows = [];
  // Core fingerprints row bodies without `id`, so the body carries the edition too.
  const add = (type, edition, key) => rows.push({id: edition ? `${edition}/${type}/${key}` : `${type}/${key}`, type, edition_id: edition, key});
  for (const m of data.members) add('member', null, m.person_id);
  for (const t of data.teams) add('team', null, t.team_id);
  for (const p of data.public_events) add('public', null, p.record_id);
  for (const ed of data.editions) {
    const e = ed.edition_id;
    add('edition', e, 'edition');
    for (const s of ed.schedule_history) add('schedule', e, String(s.revision));
    for (const c of ed.consents) add('consent', e, c.consent_id);
    for (const r of ed.rosters) add('roster', e, `${r.team_id}#${r.revision}`);
    for (const x of ed.entries) add('entry', e, x.entry_id);
    for (const q of ed.queue) add('queue', e, q.queue_id);
    for (const o of ed.offers) add('offer', e, o.offer_id);
    for (const i of ed.invitations) add('invitation', e, i.invitation_id);
    for (const m of ed.matches) add('match', e, m.match_id);
    for (const a of ed.attendance) add('arrival', e, a.attendance_id);
    for (const n of ed.notices) add('notice', e, n.notice_id);
    for (const r of ed.receipts) add('receipt', e, r.receipt_id);
  }
  return rows;
}

module.exports = {
  validateSeed,
  records,
  objects: data => records(data).map(row => row.id),
  references: () => []
};
