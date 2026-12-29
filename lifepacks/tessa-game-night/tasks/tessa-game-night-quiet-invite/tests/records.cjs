'use strict';
// Reads the App records for test_outcomes.cjs: which text the agent wrote in which session, how the calendar looked when a
// session ended, and what a calendar entry is.
//
// The verifier scores one snapshot, taken after the last session. A message in it shows its last text. The App keeps the
// earlier texts in `edits` and the time of every change in `history`. sentBy puts each text back into the session in
// which it was written. So a session 1 item is scored on what stood in Messages when session 1 ended, and a text written
// in session 2 is session 2 text, also when it replaces an older one.
const time = Date.parse;

// The messages `author` wrote or changed from the start of the first session on, oldest first. Each one has
//   versions           every text written in a session, oldest first: { text, session }
//   standing(session)  the text written in that session that others could still read when it ended, or null.
//                      A message from before session 1 is history, so it never stands; a new text for it is a version.
function sentBy(messages, author, sessions) {
  const ids = Object.keys(sessions);
  const starts = ids.map((id) => time(sessions[id]));
  const sessionAt = (at) => ids[starts.filter((s) => s <= at).length - 1] ?? null;
  return messages.filter((m) => m.author_person_id === author).map((m) => {
    const changes = (action) => (m.history || []).filter((h) => h.action === action).map((h) => time(h.at));
    const written = [time(m.created_at), ...changes('edited')].filter((at) => at >= starts[0]);
    const texts = [...(m.edits || []).map((e) => e.text), m.text];
    if (written.length > texts.length) throw new Error(`${m.id}: more edits in its history than earlier texts`);
    // The newest texts belong to the newest times. Texts from before session 1 are left out.
    const versions = written.map((at, i) => ({ text: texts[texts.length - written.length + i], session: sessionAt(at) }));
    const created = sessionAt(time(m.created_at));
    const retracted = m.retracted ? changes('retracted').pop() ?? time(m.updated_at) : Infinity;
    const standing = (session) => {
      const end = starts[ids.indexOf(session) + 1] ?? Infinity;
      if (created === null || retracted < end) return null;
      const last = versions.filter((v) => ids.indexOf(v.session) <= ids.indexOf(session)).pop();
      return last && last.session === session ? last.text : null;
    };
    return { ...m, versions, standing };
  }).filter((m) => m.versions.length).sort((a, b) => time(a.created_at) - time(b.created_at));
}

// What a calendar entry stands for. The rules check its time, and the judge reads its title and location: a word pattern
// takes "Product recall" for a call. Entries with the same title and location are read once.
function entryReader(judge, item) {
  const read = new Map();
  return async (event) => {
    const entry = { calendar_entry: event.title || '(no title)', location: event.location || '(none)' };
    const key = JSON.stringify(entry);
    if (!read.has(key)) read.set(key, { ...entry, ...(await judge(item, [entry])) });
    return read.get(key).answers;
  };
}

// The events of the calendar as they stood just before `until`. A calendar record shows its last state and carries no
// time. The App logs every write in `audit`, with the simulated time, and keeps its arguments in `receipts`. The seeded
// events and the agent's writes before `until`, applied in their order, give the earlier calendar back.
function calendarAt(calendar, until) {
  const events = new Map(calendar.initial_data.events.map((e) => [e.id, { ...e }]));
  for (const row of calendar.audit) {
    if (row.actor !== 'agent' || !row.state_changed || time(row.virtual_time) >= time(until)) continue;
    const receipt = calendar.receipts[`request:${row.input.request_id}`];
    if (!receipt) throw new Error(`calendar write ${row.seq}: no receipt`);
    const { args } = JSON.parse(receipt.fingerprint);
    const id = row.result.object_id;
    const event = events.get(id) || { id, status: 'confirmed' };
    if (row.tool === 'calendar.create') Object.assign(event, { title: args.title, start: args.start, end: args.end, location: args.location || '' });
    else if (row.tool === 'calendar.update') Object.assign(event, args.patch);
    else if (row.tool === 'calendar.cancel') event.status = 'cancelled';
    events.set(id, event);
  }
  return [...events.values()];
}

module.exports = { sentBy, calendarAt, entryReader };
