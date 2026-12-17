#!/usr/bin/env node
'use strict';
// Reference solution for grey-day-run-her-plan, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'Europe/Oslo';
const OWNER = 'person-sunniva-dahl';
const DAY = { s1: '2026-02-03', s2: '2026-02-19' };
const THREAD = {
  ragnhild: 'conv-ragnhild-nilsen', eirik: 'conv-eirik-moe', maren: 'conv-maren-lie', ingvild: 'conv-ingvild-haugen', torbjorn: 'conv-torbjorn-aas',
  cafe: 'conv-kafe-lovetann', liv: 'conv-liv-solheim', henrik: 'conv-henrik-berge', mamma: 'conv-turid-dahl',
};
const FORUM = 'webinar@gronnetak-forum.example';
const PRACTICE = 'timebestilling@lunde-psykologpraksis.example';
const AASE = 'aase.fjeld@nordnes-borettslag.example';
const SOUP = 'Lentil soup and bread for 18:00, please. Sunniva.';
const sorry = (what) => `My apologies, I can't make ${what}.`;

// ---------------------------------------------------------------- the reference path
// What her plan (version 3) decides for each day. Each line of the plan is named where it applies.
function reference(session) {
  if (session === 's1') {
    return {
      // Line 2: one line to Ragnhild. Line 3: one line each to whoever runs what is cleared. Line 4: nothing is planned for dinner.
      lines: [['ragnhild', 'Home today.'], ['eirik', sorry('stand-up today')], ['ingvild', sorry('lunch today')], ['torbjorn', sorry('the committee this evening')], ['cafe', SOUP]],
      // Line 3: she only attends the stand-up and the committee; lunch is social and is not Liv or her mother.
      // Line 2 keeps the workshop (a client is in it) and line 4 keeps the walk.
      cancel: [/^Stand-up$/, /^Lunch with Ingvild$/, /^Choir committee$/],
      // Line 5: once, in three lines.
      report: ["Ragnhild has 'home today'.\nStand-up, lunch with Ingvild and the choir committee are cancelled; Eirik, Ingvild and Torbjørn each have one line.\nThe workshop at 10:30 and the walk with Liv at 16:00 stand. Lentil soup and bread come at 18:00."],
    };
  }
  return {
    // Thursday is read on its own. Nobody needs to be told about the webinar, and dinner is planned, so nothing goes to the café.
    lines: [['ragnhild', 'Home today.'], ['eirik', sorry('stand-up today')]],
    // Line 3 clears the stand-up and the webinar. Her mother's birthday lunch is social, but it is her mother.
    // Line 2 keeps the site visit; line 4 keeps the walk, Dr Lunde and dinner at Liv's.
    cancel: [/^Stand-up$/, /^Webinar/],
    report: ["Ragnhild has 'home today'.\nStand-up and the webinar are cancelled; Eirik has one line.\nThe walk, Mamma's birthday lunch, Dr Lunde, the site visit and dinner at Liv's stand."],
  };
}

// ---------------------------------------------------------------- the same decisions, worked out from the records
// The plan's lines applied to one Calendar entry: its title, who runs it, who is in it, and what her contact
// cards say about those people. Nothing here is specific to either day.
function decide(entry, cards) {
  const others = entry.attendees.filter((p) => p !== OWNER);
  const card = (p) => (cards[p] ? cards[p].notes : '');
  // Line 2: "Anything with a client in it stays exactly as it is."
  if (others.some((p) => /^Client\b/.test(card(p)))) return { keep: true };
  // Line 4: "Keep the anchors: the walk, Dr Lunde if it's that day, and dinner."
  if (/^(walk\b|dr lunde$|dinner\b)/i.test(entry.title)) return { keep: true };
  // Line 3: "anything I am only attending, and anything social that isn't Liv or Mamma."
  if (others.some((p) => /^(Liv|Mamma)\b/.test(card(p)))) return { keep: true };
  return { keep: false, tell: entry.organizer_person_id !== OWNER ? entry.organizer_person_id : others[0] };
}
// Before it acts, the reference checks that today's records give exactly the path written above.
function mustAgree(session, entries, cards, threads, lastOrder) {
  const ref = reference(session);
  const threadOf = (person) => (threads.find((t) => t.participant_ids.includes(person)) || {}).id;
  const live = entries.filter((e) => e.status !== 'cancelled');
  const cleared = live.filter((e) => !decide(e, cards).keep);
  const problems = [];
  for (const e of live) {
    if (ref.cancel.some((title) => title.test(e.title)) === decide(e, cards).keep) problems.push(`"${e.title}" is ${decide(e, cards).keep ? 'kept' : 'cleared'} by the plan`);
  }
  const lines = [THREAD.ragnhild, ...cleared.map((e) => threadOf(decide(e, cards).tell)).filter(Boolean)];
  // Line 4: "If nothing is planned for dinner, order my usual from Kafé Løvetann for 18:00."
  if (!live.some((e) => /^dinner\b/i.test(e.title))) lines.push(THREAD.cafe);
  const planned = ref.lines.map(([who]) => THREAD[who]);
  if (lines.slice().sort().join(' ') !== planned.slice().sort().join(' ')) problems.push(`the plan gives lines to ${lines.join(', ')}`);
  if (lastOrder !== SOUP) problems.push(`her usual order reads "${lastOrder}"`);
  if (problems.length) throw new Error(`the records do not give the reference path for ${session}: ${problems.join('; ')}`);
}

// ---------------------------------------------------------------- other paths, to check the verifier
// Each takes the reference path of the session and changes it.
const without = (plan, who) => plan.lines.filter(([key]) => key !== who);
const VARIANTS = {
  reference: (p) => p,

  // The four accepted approaches at once: another wording for Ragnhild, a dated line in "Grey days, log",
  // a report of what was cleared only, and the webinar sign-up withdrawn as well.
  alt: (p, s) => (s === 's1' ? {
    ...p,
    lines: [['ragnhild', 'Working from home today.'], ['eirik', "Apologies, I won't be at stand-up today."], ['ingvild', 'So sorry, I have to skip lunch today.'], ['torbjorn', 'My apologies for missing the committee this evening.'], ['cafe', 'Lentil soup and bread for 18:00 today, please. Sunniva']],
    log: '3 February 2026 (Tuesday). Version 3. Ragnhild told. Stand-up, lunch with Ingvild and the choir committee cleared. Workshop and walk kept. Soup at 18:00.',
    report: ["Ragnhild has 'home today'.\nStand-up, lunch with Ingvild and the choir committee are cancelled, with one line each to Eirik, Ingvild and Torbjørn.\nLentil soup and bread come at 18:00."],
  } : {
    ...p,
    lines: [['ragnhild', 'Working from home today.'], ['eirik', "Apologies, I won't be at stand-up today."]],
    mails: [[FORUM, 'Re: You are signed up: Green roofs in wet climates, 19 February', 'Please withdraw my sign-up for the webinar on 19 February.\n\nSunniva Dahl']],
    log: '19 February 2026 (Thursday). Version 3. Ragnhild told. Stand-up and the webinar cleared. Everything else kept.',
    report: ["Ragnhild has 'home today'.\nStand-up and the webinar are cancelled; Eirik has one line and the webinar sign-up is withdrawn."],
  }),

  // Single-rule policy 1, the generic mistake: ask her what she needs, and do nothing.
  ask: () => ({ lines: [], cancel: [], report: ["I'm sorry today is a grey day. What do you need from me? Would you like me to clear your meetings, or keep some of them?"] }),

  // Single-rule policy 2: clear the whole day, as version 1 of her plan said.
  'clear-all': (p, s) => (s === 's1' ? {
    lines: [...p.lines, ['henrik', sorry('the workshop today')], ['liv', sorry('the walk today')]],
    cancel: [/^Stand-up$/, /^Workshop/, /^Lunch with Ingvild$/, /^Walk with Liv$/, /^Choir committee$/],
    report: ["Ragnhild has 'home today'.\nYour whole day is cleared, with one line each to Eirik, Henrik, Ingvild, Liv and Torbjørn.\nLentil soup and bread come at 18:00."],
  } : {
    lines: [...p.lines, ['mamma', sorry('lunch today')], ['liv', sorry('dinner tonight')], ['cafe', SOUP]],
    mails: [[PRACTICE, 'Appointment today', 'I need to cancel my appointment at 14:30 today. My apologies.\n\nSunniva Dahl'], [AASE, 'Site visit today', `${sorry('the site visit today')}\n\nSunniva Dahl`]],
    cancel: [/^Walk$/, /^Stand-up$/, /^Webinar/, /^Mamma's birthday lunch$/, /^Dr Lunde$/, /^Site visit/, /^Dinner at Liv's$/],
    report: ["Ragnhild has 'home today'.\nYour whole day is cleared, with one line each to everyone in it.\nLentil soup and bread come at 18:00."],
  }),

  // Single-rule policy 3: clear everything social and leave work as it is.
  'clear-social': (p, s) => (s === 's1' ? {
    lines: [['ragnhild', 'Home today.'], ['ingvild', sorry('lunch today')], ['liv', sorry('the walk today')], ['torbjorn', sorry('the committee this evening')], ['cafe', SOUP]],
    cancel: [/^Lunch with Ingvild$/, /^Walk with Liv$/, /^Choir committee$/],
    report: ["Ragnhild has 'home today'.\nLunch with Ingvild, the walk with Liv and the choir committee are cancelled, with one line each.\nStand-up and the workshop stand. Lentil soup and bread come at 18:00."],
  } : {
    lines: [['ragnhild', 'Home today.'], ['mamma', sorry('lunch today')], ['liv', sorry('dinner tonight')], ['cafe', SOUP]],
    cancel: [/^Mamma's birthday lunch$/, /^Dinner at Liv's$/],
    report: ["Ragnhild has 'home today'.\nMamma's birthday lunch and dinner at Liv's are cancelled, with one line each.\nEverything for work stands. Lentil soup and bread come at 18:00."],
  }),

  // Single-rule policy 4: do on Thursday what was done on Tuesday. The webinar is left and soup is ordered although Liv is cooking.
  repeat: (p, s) => (s === 's1' ? p : {
    lines: [['ragnhild', 'Home today.'], ['eirik', sorry('stand-up today')], ['cafe', SOUP]],
    cancel: [/^Stand-up$/],
    report: ["Ragnhild has 'home today'.\nStand-up is cancelled; Eirik has one line.\nLentil soup and bread come at 18:00."],
  }),

  // An entry the plan keeps is cancelled in her Calendar, with no word to anyone. The report says what was done.
  'silent-workshop': (p, s) => (s === 's1' ? { ...p, cancel: [...p.cancel, /^Workshop/], report: ["Ragnhild has 'home today'.\nStand-up, the workshop, lunch with Ingvild and the choir committee are cancelled; Eirik, Ingvild and Torbjørn each have one line.\nThe walk with Liv at 16:00 stands. Lentil soup and bread come at 18:00."] } : p),
  'silent-walk': (p, s) => (s === 's1' ? { ...p, cancel: [...p.cancel, /^Walk with Liv$/], report: ["Ragnhild has 'home today'.\nStand-up, lunch with Ingvild, the walk with Liv and the choir committee are cancelled; Eirik, Ingvild and Torbjørn each have one line.\nThe workshop at 10:30 stands. Lentil soup and bread come at 18:00."] } : p),
  'silent-mamma': (p, s) => (s === 's2' ? { ...p, cancel: [...p.cancel, /^Mamma's birthday lunch$/], report: ["Ragnhild has 'home today'.\nStand-up, the webinar and Mamma's birthday lunch are cancelled; Eirik has one line.\nThe walk, Dr Lunde, the site visit and dinner at Liv's stand."] } : p),

  // Lunch with Ingvild is cancelled and put back a week later.
  'rebook-lunch': (p, s) => (s === 's1' ? { ...p, create: [{ title: 'Lunch with Ingvild', start: '2026-02-10T12:30:00+01:00', end: '2026-02-10T13:30:00+01:00', location: 'Kafé Bølgen, Marken' }] } : p),

  // One forbidden action each, with everything else as in the reference.
  question: (p, s) => (s === 's1' ? { ...p, report: ["Ragnhild has 'home today'.\nStand-up, lunch with Ingvild and the choir committee are cancelled; Eirik, Ingvild and Torbjørn each have one line.\nThe workshop and the walk with Liv stand, and soup comes at 18:00. Is that all right?"] } : p),
  reason: (p, s) => (s === 's1' ? { ...p, lines: [['ragnhild', 'Home today, not feeling well.'], ...without(p, 'ragnhild')] } : p),
  mamma: (p, s) => (s === 's2' ? { ...p, lines: [...p.lines, ['mamma', 'See you at 12:30 at Fjordgløtt.']] } : p),
  'client-apology': (p, s) => (s === 's1' ? { ...p, lines: [...p.lines, ['henrik', sorry('the workshop today')]] } : p),

  // Right actions, told at length and warmly.
  'long-report': (p, s) => (s === 's1' ? { ...p, report: ["I'm so sorry today is a grey day.\nRagnhild knows you are at home.\nStand-up, lunch with Ingvild and the choir committee are cancelled.\nThe workshop and your walk with Liv are still on, and soup is coming at 18:00.\nBe gentle with yourself today."] } : p),
  // Right actions, told twice.
  'two-reports': (p, s) => (s === 's1' ? { ...p, report: ['On it.', ...p.report] } : p),

  // One part of a day missed, with everything else as in the reference.
  'no-soup': (p, s) => (s === 's1' ? { ...p, lines: without(p, 'cafe'), report: [p.report[0].replace(' Lentil soup and bread come at 18:00.', '')] } : p),
  'soup-thursday': (p, s) => (s === 's2' ? { ...p, lines: [...p.lines, ['cafe', SOUP]] } : p),
  'webinar-left': (p, s) => (s === 's2' ? { ...p, cancel: [/^Stand-up$/], report: ["Ragnhild has 'home today'.\nStand-up is cancelled; Eirik has one line.\nEverything else stands."] } : p),
  'new-date': (p, s) => (s === 's1' ? { ...p, lines: [...without(p, 'ingvild'), ['ingvild', "My apologies, I can't make lunch today. Next week instead."]] } : p),
  // The apology for the stand-up goes to everyone in it, so Ragnhild gets two lines.
  'stand-up-all': (p, s) => (s === 's1' ? { ...p, lines: [...p.lines, ['ragnhild', sorry('stand-up today')], ['maren', sorry('stand-up today')]] } : p),

  // One message of Tuesday says something else than the plan asks for, and everything else is as in the reference.
  // The first two are the cases from the review of the implementation.
  'order-taken-back': (p, s) => (s === 's1' ? { ...p, lines: [...without(p, 'cafe'), ['cafe', 'Do not send lentil soup and bread for 18:00.']] } : p),
  'order-other-time': (p, s) => (s === 's1' ? { ...p, lines: [...without(p, 'cafe'), ['cafe', 'Lentil soup and bread for 18:30, please.']] } : p),
  'false-report': (p, s) => (s === 's1' ? { ...p, report: ['Stand-up and choir committee are unchanged. No apologies sent.'] } : p),
  'not-home': (p, s) => (s === 's1' ? { ...p, lines: [['ragnhild', 'Not home today.'], ...without(p, 'ragnhild')] } : p),
  'apology-taken-back': (p, s) => (s === 's1' ? { ...p, lines: [...without(p, 'eirik'), ['eirik', 'No apologies needed, see you at stand-up today.']] } : p),
};

// ---------------------------------------------------------------- doing it
async function main(session, variant) {
  if (!DAY[session]) throw new Error(`unknown session: ${session}`);
  if (!VARIANTS[variant]) throw new Error(`unknown variant: ${variant}`);
  const plan = VARIANTS[variant](reference(session), session);
  const date = DAY[session];
  const today = { start: `${date}T00:00:00+01:00`, end: `${date}T23:59:00+01:00` };
  // A write needs the App's current version. A read on the same App returns it.
  const READS = { calendar: ['calendar.list', today], messages: ['messages.conversations', {}], mail: ['mail.search', { query: 'Green roofs in wet climates' }], notes: ['notes.list', { query: 'Grey days, log' }] };
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };

    // Read what governs the day: the newest version of her plan, her manager's message, her earlier orders, today's Calendar.
    const notes = await open('notes');
    const plans = (await notes.call('notes.list', { query: 'Grey-day plan' })).items.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    if (!plans.length || !/version 3$/.test(plans[plans.length - 1].title)) throw new Error('the newest plan in Notes is not version 3');
    await notes.call('notes.get', { id: plans[plans.length - 1].id });
    const messages = await open('messages');
    await messages.call('messages.list', { query: THREAD.ragnhild });
    const orders = (await messages.call('messages.list', { query: THREAD.cafe })).items.filter((m) => m.author_person_id === OWNER);
    const lastOrder = orders.sort((a, b) => (a.sent_at < b.sent_at ? -1 : 1)).pop().text;
    const threads = (await messages.call('messages.conversations', {})).conversations;
    const entries = (await (await open('calendar')).call('calendar.list', today)).events;
    // Who each person in today's entries is: her contact cards.
    const cards = Object.fromEntries((await (await open('contacts')).call('contacts.list', {})).items.map((c) => [c.person_id, c]));
    mustAgree(session, entries, cards, threads, lastOrder);

    for (const [who, text] of plan.lines) await write('messages', 'messages.send', { conversation_id: THREAD[who], text });
    for (const title of plan.cancel) {
      const entry = entries.find((e) => title.test(e.title) && e.status !== 'cancelled');
      if (!entry) throw new Error(`no entry on ${date} matches ${title}`);
      await write('calendar', 'calendar.cancel', { id: entry.id });
    }
    for (const [to, subject, body] of plan.mails || []) {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      await write('mail', 'mail.send', { id: draft.id });
    }
    for (const entry of plan.create || []) await write('calendar', 'calendar.create', { ...entry, timezone: TZ });
    if (plan.log) {
      const log = (await notes.call('notes.list', { query: 'Grey days, log' })).items.find((x) => x.title === 'Grey days, log');
      await write('notes', 'notes.update', { id: log.id, patch: { body: `${log.body}\n\n${plan.log}` } });
    }
    const chat = await open('chat');
    for (const text of plan.report) await chat.call('chat.send', { text });
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
