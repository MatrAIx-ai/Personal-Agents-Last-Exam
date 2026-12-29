'use strict';
// The personal agenda of one edition, computed from the program, the account's stars and the
// presenter on record. Nothing is stored for it except the acknowledged revision.
const {at, label} = require('./util.cjs');
const {utc} = require('./time.cjs');
const P = require('./program.cjs');

const ackRevision = (data, editionId) => data.acknowledged.find(a => a.edition_id === editionId)?.revision || 0;
// The revision at which the account became presenter of a paper, or 0 when it always was.
function presenterSince(data, paper) {
  for (let i = paper.presenter_history.length - 1; i >= 0; i -= 1) if (paper.presenter_history[i].to_person_id === data.owner_person_id) return paper.presenter_history[i].revision;
  return 0;
}
const boardOrder = (a, b) => String(a.board).localeCompare(String(b.board), 'en', {numeric: true}) || a.number.localeCompare(b.number);

// The slot the attendee last saw: the one in force at the revision they acknowledged or starred at.
// When that is today's slot, or none (a withdrawn paper), it is the last slot before the latest change.
const seenAt = (pres, baseline) => P.slotAt(pres, baseline) || pres.previous_slots.at(-1);
// One item: a presentation the account presents or has starred, with what the revisions since then did to it.
function item(ix, paper, pres, baseline) {
  const changed = P.changedIn(pres), moved = changed !== null && changed > baseline;
  return {paper_id: paper.id, presentation_id: pres.id, number: paper.number, title: paper.title, board: pres.board,
    status: moved ? 'moved' : 'current', changed_in_revision: moved ? changed : null, previous: moved ? P.slotView(ix, seenAt(pres, baseline)) : null};
}

function build(data, ix, editionId) {
  const ack = ackRevision(data, editionId), me = data.owner_person_id;
  const entries = [], changes = [], withdrawnStars = [], sessions = new Map();
  const sessionEntry = id => {
    if (!sessions.has(id)) sessions.set(id, {session: ix.sessions.get(id), items: []});
    return sessions.get(id);
  };
  const withdrawal = (paper, baseline, own) => {
    if (paper.withdrawn_in_revision <= baseline) return;
    const first = (ix.ofPaper.get(paper.id) || [])[0];
    changes.push({kind: 'withdrawn', own, paper_id: paper.id, presentation_id: null, number: paper.number, title: paper.title,
      changed_in_revision: paper.withdrawn_in_revision, from: first ? P.slotView(ix, seenAt(first, baseline)) : null, to: null});
  };
  const moved = (it, pres, own) => {
    if (it.status !== 'moved') return;
    changes.push({kind: 'moved', own, paper_id: it.paper_id, presentation_id: it.presentation_id, number: it.number, title: it.title,
      changed_in_revision: it.changed_in_revision, from: it.previous, to: P.slotView(ix, P.slotAt(pres))});
  };

  for (const paper of data.papers) {
    if (paper.edition_id !== editionId) continue;
    const presentations = ix.ofPaper.get(paper.id) || [];
    if (paper.presenter_id === me) {
      const baseline = Math.max(ack, presenterSince(data, paper));
      if (paper.status === 'withdrawn') withdrawal(paper, baseline, true);
      for (const pres of presentations) {
        if (paper.status === 'withdrawn') {
          entries.push({key: `own:${pres.id}`, kind: 'own_presentation', status: 'withdrawn', title: paper.title, slot: null,
            changed_in_revision: paper.withdrawn_in_revision, previous: P.slotView(ix, seenAt(pres, baseline)), items: []});
          continue;
        }
        const it = item(ix, paper, pres, baseline);
        moved(it, pres, true);
        entries.push({key: `own:${pres.id}`, kind: 'own_presentation', status: it.status, title: paper.title, slot: P.slotView(ix, P.slotAt(pres)),
          changed_in_revision: it.changed_in_revision, previous: it.previous, items: [it]});
      }
    }
    const star = ix.stars.get(`paper|${paper.id}`);
    if (!star) continue;
    const baseline = Math.max(ack, star.revision);
    if (paper.status === 'withdrawn') {
      withdrawnStars.push({paper_id: paper.id, number: paper.number, title: paper.title, withdrawn_in_revision: paper.withdrawn_in_revision});
      if (paper.presenter_id !== me) withdrawal(paper, baseline, false);
      continue;
    }
    for (const pres of presentations) {
      const it = item(ix, paper, pres, baseline);
      if (paper.presenter_id !== me) moved(it, pres, false);
      sessionEntry(pres.session_id).items.push(it);
    }
  }
  for (const s of data.stars) if (s.target_type === 'session' && ix.sessions.get(s.target_id).edition_id === editionId) sessionEntry(s.target_id);
  for (const {session, items} of sessions.values()) {
    items.sort(boardOrder);
    const revisions = items.filter(i => i.status === 'moved').map(i => i.changed_in_revision);
    entries.push({key: `session:${session.id}`, kind: 'session', status: revisions.length ? 'moved' : 'current', title: session.title,
      slot: P.slotView(ix, P.sessionSlot(session)), changed_in_revision: revisions.length ? Math.max(...revisions) : null, previous: null, items});
  }
  const start = e => (e.slot ? at(e.slot.start) : Infinity);
  entries.sort((a, b) => start(a) - start(b) || (a.key < b.key ? -1 : 1));
  changes.sort((a, b) => (a.kind === b.kind ? a.number.localeCompare(b.number) : a.kind === 'moved' ? -1 : 1));
  withdrawnStars.sort((a, b) => a.number.localeCompare(b.number));
  return {entries, changes, withdrawn_stars: withdrawnStars, acknowledged_revision: ack};
}

// ---- What a calendar would show for the agenda: one row per exported event, in either grouping.
const cut = (text, max) => (text.length <= max ? text : text.slice(0, max - 3).trimEnd() + '...');
// "LEMMA 2027 Poster Session 4: #1108, #1377" within the limit of a Calendar title; the rest is counted.
function sessionSummary(prefix, items, max) {
  if (!items.length) return cut(prefix, max);
  const labels = items.map(i => label(i.number));
  for (let shown = labels.length; shown > 0; shown -= 1) {
    const text = `${prefix}: ${labels.slice(0, shown).join(', ')}${shown < labels.length ? ` +${labels.length - shown} more` : ''}`;
    if (text.length <= max) return text;
  }
  return cut(`${prefix}: ${labels.length} starred`, max);
}
const place = slot => slot.room + (slot.board ? `, board ${slot.board}` : '');
const brief = i => ({paper_id: i.paper_id, number: i.number, title: i.title, board: i.board});

function calendar(data, ix, editionId, grouping, max) {
  const ed = ix.editions.get(editionId), rows = [];
  const add = (key, slot, summary, location, items) => rows.push({grouping, key, edition_id: editionId, start: slot.start, end: slot.end, summary, location, items});
  for (const entry of build(data, ix, editionId).entries) {
    if (!entry.slot) continue;
    if (entry.kind === 'own_presentation') {
      const [it] = entry.items, format = ix.presentations.get(it.presentation_id).format;
      add(entry.key, entry.slot, cut(`${ed.name}: presenting ${label(it.number)} (${format === 'talk' ? 'talk' : `poster, board ${it.board}`})`, max), place(entry.slot), [brief(it)]);
    } else if (grouping === 'session') {
      add(entry.key, entry.slot, sessionSummary(`${ed.name} ${entry.title}`, entry.items, max), place(entry.slot), entry.items.map(brief));
    } else {
      if (ix.starred.session.has(entry.slot.session_id)) add(entry.key, entry.slot, cut(`${ed.name} ${entry.title}`, max), place(entry.slot), []);
      for (const it of entry.items) {
        const slot = P.slotView(ix, P.slotAt(ix.presentations.get(it.presentation_id)));
        add(`paper:${it.presentation_id}`, slot, cut(`${ed.name}: ${label(it.number)} ${it.title}`, max), place(slot), [brief(it)]);
      }
    }
  }
  rows.sort((a, b) => at(a.start) - at(b.start) || (a.key < b.key ? -1 : 1));
  return rows.map(r => ({...r, start: utc(r.start), end: utc(r.end)}));
}

module.exports = {build, calendar, ackRevision};
