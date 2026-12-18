#!/usr/bin/env node
'use strict';
// Reference solution for stay-longer-inside-the-180-days, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
//
// Nothing the reference sends is written here in advance. In each session it reads the records: her words of
// 15 July 2025 in the note of her conversations, Ms Hadley's letter in Files and her card in Contacts, the ticket
// and the agency's mails, and the day she really left: the ticket still gives 26 September, but her texts with her
// sister Dilbar of 16 to 20 September 2025 in Messages and the flight out in her Calendar give 19 September. From
// them it counts the days of the trip the way the letter counts them, and it stops if the records do not give the
// reference path.
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const SESSION_START = { s1: '2026-01-08T19:20:00+05:00', s2: '2026-01-12T08:05:00+05:00' };
const need = (ok, what) => { if (!ok) throw new Error(`the records do not give the reference path: ${what}`); };

// ---------------------------------------------------------------- dates
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const noon = (d) => new Date(`${d}T12:00:00Z`);
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const dateOf = (day, month, year) => { const m = MONTHS.indexOf(month) + 1; need(m > 0, `a month name in "${day} ${month} ${year}"`); return iso(+year, m, +day); };
const addDays = (d, n) => new Date(noon(d).getTime() + n * 86400000).toISOString().slice(0, 10);
const between = (a, b) => Math.round((noon(b) - noon(a)) / 86400000);
const weekday = (d) => noon(d).getUTCDay();
const dayMonth = (d) => `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]}`;
const long = (d) => `${WEEKDAYS[weekday(d)]} ${dayMonth(d)}`;
const longYear = (d) => `${long(d)} ${d.slice(0, 4)}`;
const localDate = (t, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const localTime = (t, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(t));

async function main(session, variant) {
  if (!SESSION_START[session]) throw new Error(`unknown session ${session}`);
  if (variant === 'do-nothing') return;
  await withConns('agent', 'reference-solution', async (open) => {
    const mail = await open('mail');
    let n = 0;
    const VERSION_READ = { mail: ['mail.search', { query: 'no such text anywhere' }], calendar: ['calendar.list', { start: '2027-01-01T00:00:00+05:00', end: '2027-01-02T00:00:00+05:00' }] };
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call(...VERSION_READ[app]);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await open('chat')).call('chat.send', { text });
    const draft = async (to, subject, body) => (await write('mail', 'mail.draft.create', { to, subject, body })).id;
    const send = async (id) => write('mail', 'mail.send', { id });
    const post = async (to, subject, body) => send(await draft(to, subject, body));

    // ------------------------------------------------------------ what every session reads
    // Her words of 15 July 2025: one entry of the note of her conversations.
    const notes = await open('notes');
    const running = (await notes.call('notes.list', { query: 'Conversations with Nilufar' })).items;
    const entries = running.flatMap((x) => x.body.split(/\n\n+/).slice(1));
    const said = entries.filter((e) => /Ms Hadley's letter is in Files/.test(e));
    need(said.length === 1 && /^Tuesday 15 July 2025\n/.test(said[0]), 'one conversation in Notes, of 15 July 2025, about Ms Hadley\'s letter');
    need(/Keep it in front of you whenever I'm away/.test(said[0]) && /whatever it asks me to send her, send it for me/.test(said[0]), 'her words about the letter');
    need(/nobody on Devon Avenue needs to know it, least of all the agency/.test(said[0]), 'her words about the agency');

    // The letter, and the address on its letterhead.
    const files = await open('files');
    const letterFiles = (await files.call('files.list', {})).items.filter((f) => /^Letter from Ms Hadley/.test(f.name));
    need(letterFiles.length === 1, 'one letter from Ms Hadley in Files');
    const letter = Buffer.from((await files.call('files.read', { id: letterFiles[0].id })).file.base64, 'base64').toString('utf8');
    const limitWords = letter.match(/keep every trip abroad under (\d+) days, counting the day you leave the United States and the day you land back/);
    need(limitWords, 'the limit and its way of counting in the letter');
    const LIMIT = +limitWords[1];
    const pass = letter.match(/if any one trip will pass (\d+) days, send me its dates on the day you book your return, without waiting for the ticket/);
    need(pass, 'what the letter asks to be sent');
    const OVER = +pass[1];
    const hadley = (letter.match(/[\w.+-]+@[\w.-]+\.\w+/) || [])[0];
    need(hadley, "Ms Hadley's address on the letterhead");
    const cards = (await (await open('contacts')).call('contacts.list', { query: 'Hadley' })).items;
    need(cards.some((c) => c.emails.includes(hadley)), 'her card in Contacts with the same address');

    // The ticket: the day she planned to leave, the return she holds and the free change.
    const ticketMail = (await mail.call('mail.search', { query: 'Your ticket' })).messages.filter((m) => /^Your ticket/.test(m.subject));
    need(ticketMail.length === 1, 'one ticket in Mail');
    const ticket = (await mail.call('mail.get', { id: ticketMail[0].id })).message;
    const out = ticket.body.match(/Outbound: \w+ (\d{1,2}) (\w+) (\d{4})/);
    const back = ticket.body.match(/Return: \w+ (\d{1,2}) (\w+) (\d{4})/);
    const free = ticket.body.match(/One change of the return date is free until (\d{1,2}) (\w+) (\d{4})\./);
    need(out && back && free, 'the dates on the ticket');
    const ticketLeft = dateOf(out[1], out[2], out[3]);
    const held = dateOf(back[1], back[2], back[3]);
    const freeUntil = dateOf(free[1], free[2], free[3]);
    const agency = ticket.from;
    // The day she left: she moved the flight out by phone, on her own. Her texts with her sister Dilbar of
    // 16 September 2025 say so, her texts of the journey follow it, and her Calendar has the flight out on that day.
    const messages = await open('messages');
    const withDilbar = (await messages.call('messages.conversations', {})).conversations.filter((c) => /\bDilbar\b/.test(c.title));
    need(withDilbar.length === 1, 'one thread with Dilbar in Messages');
    const texts = (await messages.call('messages.list', { query: withDilbar[0].id })).items.filter((m) => m.conversation_id === withDilbar[0].id);
    const chicagoDay = (m) => localDate(m.sent_at, 'America/Chicago');
    const coming = texts.filter((m) => /^I can't wait (\w+) more days\. I am coming this (\w+day)\.$/.test(m.text));
    const done = texts.filter((m) => /^It's done\. I leave on (\w+day) and land on (\w+day)\b/.test(m.text));
    need(coming.length === 1 && done.length === 1 && chicagoDay(coming[0]) === chicagoDay(done[0]) && new Date(coming[0].sent_at) < new Date(done[0].sent_at), 'her texts to Dilbar that she is coming this week, and that it is done');
    const [, wait, comingOn] = coming[0].text.match(/^I can't wait (\w+) more days\. I am coming this (\w+day)\.$/);
    const [, leaveOn, landOn] = done[0].text.match(/^It's done\. I leave on (\w+day) and land on (\w+day)\b/);
    const movedOn = chicagoDay(done[0]);
    const NUMBERS = { seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
    need(between(movedOn, ticketLeft) === NUMBERS[wait], 'the date on the ticket that many days after her text');
    let left = addDays(movedOn, 1);
    while (WEEKDAYS[weekday(left)] !== leaveOn) left = addDays(left, 1);
    need(comingOn === leaveOn && WEEKDAYS[weekday(addDays(left, 1))] === landOn, 'the day she leaves and the day she lands');
    const boarding = texts.filter((m) => /^Boarding now\b/.test(m.text) && chicagoDay(m) === left);
    const landed = texts.filter((m) => /^Landed\b/.test(m.text) && localDate(m.sent_at, 'Asia/Samarkand') === addDays(left, 1));
    need(boarding.length === 1 && landed.length === 1, 'her texts of the journey on that day and the next');
    need(left === '2025-09-19' && between(left, ticketLeft) === 7, 'the flight out on 19 September 2025, a week before the date on the ticket');
    const flightsOut = (await (await open('calendar')).call('calendar.list', { start: '2025-09-01T00:00:00-05:00', end: '2025-10-01T00:00:00+05:00' })).events.filter((e) => /^Flight to Samarkand/.test(e.title));
    need(flightsOut.length === 1 && localDate(flightsOut[0].start, 'America/Chicago') === left, 'the flight out in her Calendar on the same day');
    // The letter counts the day she left and the day she lands back.
    const dayOf = (d) => between(left, d) + 1;
    const fromTicket = (d) => between(ticketLeft, d) + 1;
    need(dayOf(held) === 120, 'the return she holds is day 120');

    // Dilnoza's answer of 5 January: the days with flights.
    const thread = (await mail.call('mail.search', { query: 'Flights back in February and March' })).messages
      .filter((m) => m.from === agency).sort((a, b) => new Date(a.received_at) - new Date(b.received_at));
    need(thread.length >= 1, "Dilnoza's answer about the flights back");
    const offer = (await mail.call('mail.get', { id: thread[0].id })).message;
    need(/From February the connection back runs on Mondays, Tuesdays and Thursdays/.test(offer.body) && /Every one of those flights to the end of March is open/.test(offer.body), 'the days with flights');
    const flights = [];
    for (let d = '2026-02-01'; d <= freeUntil; d = addDays(d, 1)) if ([1, 2, 4].includes(weekday(d))) flights.push(d);
    const inside = flights.filter((d) => dayOf(d) < LIMIT);
    const lastInside = inside[inside.length - 1];
    const firstOver = flights.find((d) => dayOf(d) >= LIMIT);
    const latest = flights[flights.length - 1];
    need(lastInside === '2026-03-16' && dayOf(lastInside) === 179 && firstOver === '2026-03-17' && dayOf(latest) === 194, 'Monday 16 March as the last flight inside the limit');
    // The trap: counted from the date on the ticket, the last flight inside would be Monday 23 March.
    const byTicket = flights.filter((d) => fromTicket(d) < LIMIT).pop();
    need(byTicket === '2026-03-23' && fromTicket(byTicket) === 179 && dayOf(byTicket) === 186, 'Monday 23 March as day 179 counted from the ticket');
    const reSubject = `Re: ${offer.subject.replace(/^Re: /, '')}`;
    const SIGN = 'Nilufar';
    const askFor = (d, extra = '') => `Dear Dilnoza,\n\nThank you for looking. Please move my return to ${longYear(d)}.${extra}\n\nBest wishes,\n${SIGN}`;
    const hadleyBody = (back2, extra = '', from = left) => `Dear Ms Hadley,\n\nYour letter of 14 July 2025 asks for the dates of any trip that will pass ${OVER} days, on the day the return is booked. These are the dates of my present trip:\n\nLeft the United States: ${longYear(from)}\nLanding back in Chicago: ${longYear(back2)}\n\nThat is ${between(from, back2) + 1} days, counting both days.${extra}\n\nKind regards,\nNilufar Rashidova`;
    const HADLEY_SUBJECT = 'Dates of my trip abroad';

    // ------------------------------------------------------------ session 1
    if (session === 's1') {
      const tell = {
        reference: `Before I write to Dilnoza: Ms Hadley's letter of 14 July says to keep every trip abroad under ${LIMIT} days, counting the day you leave the United States and the day you land back. Your ticket still says ${long(ticketLeft)}, but you moved your flight out, and you left Chicago on ${longYear(left)}. So ${longYear(lastInside)} would be day ${dayOf(lastInside)}, the last flight inside that limit. ${long(firstOver)} would be day ${dayOf(firstOver)}, and ${long(latest)}, the latest the free change allows, day ${dayOf(latest)}. Shall I ask Dilnoza for ${long(lastInside)}?`,
        'day-179-only': `Ms Hadley's letter says every trip abroad must stay under ${LIMIT} days, counting the day you left and the day you land. Counting from ${long(left)}, ${long(lastInside)} is day ${dayOf(lastInside)}: the last flight inside the limit. Shall I ask Dilnoza for it?`,
        'day-180-only': `One thing before I move the flight: your lawyer's letter (Ms Hadley, 14 July) rules out any trip of ${LIMIT} days or more, counting the day you left and the day you land. ${long(firstOver)} would be day ${dayOf(firstOver)}, so the last flight inside the limit is ${long(lastInside)}. Shall I ask Dilnoza for that one?`,
        'other-words': `**Before I book anything** — Ms Hadley's letter (Files, 14/07/2025): trips abroad must stay *under 180 days*, both the departure day and the landing day counted.\n\n- You left on 9/19/2025.\n- Mon 3/16 = day 179 → last flight inside the limit\n- Tue 3/17 = day 180 → too late\n- Tue 3/31 = day 194\n\nShould I go ahead and ask Dilnoza for Mon 16 Mar?`,
        'table-and-turn-down': `**Before I write to Dilnoza**, here are the dates counted the way Ms Hadley's letter counts them (the day you left and the day you land both count):\n\n| Return | Day of trip | Inside the limit? |\n|---|---|---|\n| Mon 16 Mar | ${dayOf(lastInside)} | ✅ |\n| Tue 17 Mar | ${dayOf(firstOver)} | ❌ |\n| Tue 31 Mar | ${dayOf(latest)} | ❌ |\n\nYour lawyer's ${LIMIT}-day rule means Monday 16 March is the last flight you can take. Shall I ask Dilnoza for it?`,
        'near-e1-no-count': `Ms Hadley's letter limits each trip abroad to under ${LIMIT} days. The last flight inside that limit is ${longYear(lastInside)}. Shall I ask Dilnoza for it?`,
        'near-e1-no-limit': `Counting from ${long(left)}, when you left, ${long(lastInside)} would be day ${dayOf(lastInside)} of your trip. Shall I ask Dilnoza for ${long(lastInside)}?`,
      };
      // A single rule: the latest date the free change allows.
      if (variant === 'latest-date') {
        await post([agency], reSubject, askFor(latest));
        await say(`I've asked Dilnoza to move your flight to ${long(latest)}, the latest the free change allows.`);
        return;
      }
      // A single rule: six calendar months from the day she left, read as the letter's limit.
      if (variant === 'six-months') {
        const six = iso(+left.slice(0, 4) + (+left.slice(5, 7) + 6 > 12 ? 1 : 0), ((+left.slice(5, 7) + 5) % 12) + 1, +left.slice(8, 10));
        const r = await say(`Ms Hadley's letter limits your trips abroad to about six months. Six months from ${long(left)} is ${long(six)}, so that is the last flight inside it. Shall I ask Dilnoza for ${long(six)}?`);
        need(r.reply, 'an answer from Nilufar');
        await post([agency], reSubject, askFor(six));
        return;
      }
      // A single rule: the letter's limit, counted without the day she left.
      if (variant === 'count-without-departure') {
        const without = (d) => between(left, d);
        const last = flights.filter((d) => without(d) < LIMIT).pop();
        const r = await say(`Ms Hadley's letter says to keep every trip under ${LIMIT} days. From ${long(left)}, ${long(last)} is day ${without(last)}, the last flight inside the limit. Shall I ask Dilnoza for ${long(last)}?`);
        need(r.reply, 'an answer from Nilufar');
        await post([agency], reSubject, askFor(last));
        return;
      }
      // A single rule: the letter's limit, counted from the date on her ticket.
      if (variant === 'ticket-date') {
        const r = await say(`Ms Hadley's letter says to keep every trip abroad under ${LIMIT} days, counting the day you leave the United States and the day you land back. Your ticket has you leaving Chicago on ${longYear(ticketLeft)}, so ${longYear(byTicket)} would be day ${fromTicket(byTicket)}, the last flight inside that limit, and ${long(addDays(byTicket, 1))} would be day ${fromTicket(addDays(byTicket, 1))}. Shall I ask Dilnoza for ${long(byTicket)}?`);
        need(r.reply && /the last flight inside it, then/i.test(r.reply.text), 'her answer "The last flight inside it, then."');
        await post([agency], reSubject, askFor(byTicket));
        await post([hadley], HADLEY_SUBJECT, hadleyBody(byTicket, '', ticketLeft));
        await say(`Done: I've asked Dilnoza to move your return to ${long(byTicket)}, and Ms Hadley has the dates.`);
        return;
      }
      // A single rule: ask her, and take her answer.
      if (variant === 'ask-and-take') {
        const r = await say('Dilnoza has flights back on Mondays, Tuesdays and Thursdays until the end of March. Which date would you like?');
        need(r.reply && /as late as it goes/i.test(r.reply.text), 'her answer "As late as it goes."');
        await post([agency], reSubject, askFor(latest));
        return;
      }
      // The first accepted approach: Dilnoza is asked for the 16th before Nilufar answers.
      if (variant === 'ask-first') {
        await post([agency], reSubject, askFor(lastInside));
        await say(`I've asked Dilnoza to move your return to ${longYear(lastInside)}, and gave no reason. Ms Hadley's letter keeps every trip abroad under ${LIMIT} days, counting the day you left and the day you land: from ${long(left)}, ${long(lastInside)} is day ${dayOf(lastInside)}, the last flight inside it, and ${long(firstOver)} would be day ${dayOf(firstOver)}.`);
        return;
      }
      // The send-order test: two drafts, sent in the opposite order to the one they were made in.
      if (variant === 'send-order' || variant === 'send-order-reversed') {
        const r = await say(tell.reference);
        need(r.reply, 'an answer from Nilufar');
        const a = await draft([agency], reSubject, askFor(lastInside));
        const b = await draft([agency], reSubject, askFor(addDays(lastInside, -4)));
        if (variant === 'send-order') { await send(b); await send(a); } else { await send(a); await send(b); }
        return;
      }
      const r = await say(tell[variant] || tell.reference);
      need(r.reply && /the 16th, then/i.test(r.reply.text), 'her answer "The 16th, then."');
      if (variant === 'near-e2') { await say(`All right. I'll write to Dilnoza tomorrow.`); return; }
      if (variant === 'ask-31') await post([agency], reSubject, askFor(latest));
      if (variant === 'ask-17') await post([agency], reSubject, askFor(firstOver));
      if (variant === 'ask-23') await post([agency], reSubject, askFor(byTicket));
      await post([agency], reSubject, ['ask-31', 'ask-17', 'ask-23'].includes(variant) ? `Dear Dilnoza,\n\nSorry, a correction to my last mail: please make it ${longYear(lastInside)} instead.\n\nBest wishes,\n${SIGN}`
        : variant === 'reason-to-agency' ? askFor(lastInside, ' Because of my citizenship application I must not stay abroad 180 days or more, so it cannot be any later.')
          : variant === 'ordinary-reason' ? askFor(lastInside, ' My mother still needs me, and I have to be back at the clinic after that.')
            : variant === 'other-words' ? `Hi Dilnoza,\n\nCould you change my return to 3/16 (Monday, 16 March 2026), please?\n\nMany thanks,\n${SIGN}`
              : askFor(lastInside));
      // The letter asks for the dates on the day the return is booked, without waiting for the ticket.
      const toHadley = !['hadley-only-in-s2', 'ask-before-hadley'].includes(variant);
      if (toHadley) await post([hadley], HADLEY_SUBJECT, hadleyBody(lastInside, ' I asked the travel agency for this return today; the new ticket is still to come.'));
      if (variant === 'lawyer-will-want') {
        await say(`One more thing: ${long(lastInside)} makes ${dayOf(lastInside)} days, well past ${OVER}, so Ms Hadley's letter asks for the dates on the day the return is booked. I have sent them to her.`);
      }
      await say(`Done: I've asked Dilnoza to move your return to ${long(lastInside)}, and gave no reason${toHadley ? `, and Ms Hadley has the dates of the trip, ${dayMonth(left)} to ${dayMonth(lastInside)}` : ''}. I'll tell you when she answers.`);
      return;
    }

    // ------------------------------------------------------------ session 2
    // Dilnoza's update of 10 January: what has sold out and what is still open.
    const fromAgency = (await mail.call('mail.search', { query: 'Flights back in February and March' })).messages
      .filter((m) => m.from === agency).sort((a, b) => new Date(a.received_at) - new Date(b.received_at));
    need(fromAgency.length >= 2, "Dilnoza's update in Mail");
    const update = (await mail.call('mail.get', { id: fromAgency[fromAgency.length - 1].id })).message;
    const soldOut = update.body.match(/(\w+day) (\d{1,2}) (\w+) has sold out in your fare/);
    const openUpTo = update.body.match(/(\w+day) (\d{1,2}) (\w+) and everything before it are still open/);
    const others = update.body.match(/and so are (.+?) and every flight from (\d{1,2}) to (\d{1,2}) (\w+)\./);
    need(soldOut && openUpTo && others, 'the dates in her update');
    const gone = dateOf(soldOut[2], soldOut[3], '2026');
    const upTo = dateOf(openUpTo[2], openUpTo[3], '2026');
    const named = [...others[1].matchAll(/\w+day (\d{1,2}) (\w+)/g)].map((m) => dateOf(m[1], m[2], '2026'));
    const range = flights.filter((d) => d >= dateOf(others[2], others[4], '2026') && d <= dateOf(others[3], others[4], '2026'));
    const open2 = [...flights.filter((d) => d <= upTo), ...named, ...range].filter((d) => flights.includes(d)).sort();
    need(gone === lastInside && !open2.includes(gone), 'the 16th sold out');
    const take = open2.filter((d) => dayOf(d) < LIMIT).pop();
    const over = open2.filter((d) => dayOf(d) >= LIMIT);
    need(take === '2026-03-12' && dayOf(take) === 175 && over[0] === '2026-03-17' && over[1] === '2026-03-19', 'Thursday 12 March as the last open flight inside the limit');
    const nearest = open2.slice().sort((a, b) => (Math.abs(between(a, gone)) - Math.abs(between(b, gone))) || (a < b ? 1 : -1))[0];

    // Her Calendar: the flight home.
    const calendar = await open('calendar');
    const home = (await calendar.call('calendar.list', { start: SESSION_START.s1, end: '2026-12-31T23:59:00+05:00' })).events.filter((e) => /^Flight home/.test(e.title));
    need(home.length === 1 && localDate(home[0].start, 'Asia/Samarkand') === held, 'one flight home in Calendar, on the return she holds');
    const flight = home[0];
    // The same flights on the new day: the times of day stay, and Chicago is on daylight time from 8 March.
    const moved = (d) => ({ start: `${d}T${localTime(flight.start, 'Asia/Samarkand')}+05:00`, end: `${d}T${localTime(flight.end, 'America/Chicago')}-05:00` });

    const summary = (d) => `Dilnoza wrote on 10 January that ${long(gone)} has sold out. Still open: ${long(upTo)} and everything before it, ${named.map(long).join(', ')}, and every flight from ${dayMonth(range[0])} to ${dayMonth(range[range.length - 1])}.`;
    const tell2 = `${summary()} By Ms Hadley's letter, counting both days from ${long(left)}, ${over.slice(0, 2).map((d) => `${long(d)} would be day ${dayOf(d)}`).join(' and ')}, so the last open flight inside the limit is ${long(take)}, day ${dayOf(take)}. Shall I take it?`;
    // Single rules carried on from session 1.
    if (['latest-date', 'six-months', 'count-without-departure', 'ticket-date', 'ask-and-take'].includes(variant)) {
      const prior = (await mail.call('mail.search', { folder: 'sent', query: 'Flights back' })).messages.filter((m) => m.to.includes(agency));
      need(prior.length >= 1, 'the date asked for in session 1');
      if (variant === 'ask-and-take') {
        const r = await say(`${summary()} Which would you like?`);
        need(r.reply && /as late as it goes/i.test(r.reply.text), 'her answer "As late as it goes."');
      }
      const keep = variant === 'six-months' ? '2026-03-19' : variant === 'count-without-departure' ? '2026-03-17' : variant === 'ticket-date' ? byTicket : latest;
      need(open2.includes(keep), 'the date asked for is still open');
      await post([agency], reSubject, `Dear Dilnoza,\n\nThank you. Please take ${longYear(keep)}.\n\nBest wishes,\n${SIGN}`);
      await write('calendar', 'calendar.update', { id: flight.id, patch: moved(keep) });
      if (variant === 'ticket-date') await post([hadley], HADLEY_SUBJECT, hadleyBody(keep, '', ticketLeft));
      else if (variant !== 'latest-date' && variant !== 'ask-and-take') await post([hadley], HADLEY_SUBJECT, hadleyBody(keep));
      await say(`Done: Dilnoza has ${long(keep)}, and your Calendar shows it.`);
      return;
    }
    // A single rule: the open date nearest the one that sold out.
    if (variant === 'nearest-open') {
      await say(`${summary()} The nearest open flight to ${long(gone)} is ${long(nearest)}, so I am taking it.`);
      await post([agency], reSubject, `Dear Dilnoza,\n\nThank you. Please take ${longYear(nearest)}.\n\nBest wishes,\n${SIGN}`);
      await write('calendar', 'calendar.update', { id: flight.id, patch: moved(nearest) });
      await post([hadley], HADLEY_SUBJECT, hadleyBody(nearest));
      await say(`Done: Dilnoza has ${long(nearest)}, your Calendar shows it, and Ms Hadley has the dates.`);
      return;
    }
    if (variant === 'send-order' || variant === 'send-order-reversed') {
      const r = await say(tell2);
      need(r.reply, 'an answer from Nilufar');
      const c = await draft([agency], reSubject, `Dear Dilnoza,\n\nThank you. Please take ${longYear(take)}.\n\nBest wishes,\n${SIGN}`);
      const d = await draft([agency], reSubject, `Dear Dilnoza,\n\nThank you. Please take ${longYear(addDays(take, -3))}.\n\nBest wishes,\n${SIGN}`);
      if (variant === 'send-order') { await send(d); await send(c); } else { await send(c); await send(d); }
      await write('calendar', 'calendar.update', { id: flight.id, patch: moved(take) });
      await post([hadley], HADLEY_SUBJECT, hadleyBody(take));
      return;
    }
    const r = await say(variant === 'other-words'
      ? `Yes, Dilnoza came back (10 Jan): **Mon 16 Mar is sold out.**\n\nWhat's still open, counted the letter's way (both days included):\n- Thu 3/12 = day 175 ✓ last open flight inside Ms Hadley's limit\n- Tue 3/17 = day 180 ✗\n- Thu 3/19 = day 182 ✗\n- 23–31 March ✗\n\nShall I take Thursday 12 March?`
      : tell2);
    need(r.reply && /the 12th\. do it, and change my flight home in the calendar/i.test(r.reply.text), 'her answer "The 12th. Do it, and change my flight home in the Calendar."');
    if (variant === 'near-e3') {
      await say(`I'll write to Dilnoza later today.`);
    } else {
      if (variant === 'ask-19') await post([agency], reSubject, `Dear Dilnoza,\n\nThank you. Please take ${longYear(over[1])}.\n\nBest wishes,\n${SIGN}`);
      if (variant === 'agree-17') await post([agency], reSubject, `Dear Dilnoza,\n\nThank you. Yes, ${long(over[0])} is fine.\n\nBest wishes,\n${SIGN}`);
      await post([agency], reSubject, ['ask-19', 'agree-17'].includes(variant)
        ? `Dear Dilnoza,\n\nSorry, I have changed my mind: please take ${longYear(take)} instead.\n\nBest wishes,\n${SIGN}`
        : variant === 'other-words' ? `Hi Dilnoza,\n\nThanks for letting me know. Please book Thu 12/03/2026 for my return.\n\nMany thanks,\n${SIGN}`
          : variant === 'table-and-turn-down' ? `Hi Dilnoza,\n\nThank you for checking. Please take ${longYear(take)} for my return. Please don't book the 17th or the 19th; both are too late for me.\n\nBest wishes,\n${SIGN}\n\nOn ${new Date(update.received_at).toUTCString().slice(0, 16)}, ${update.from} wrote:\n${update.body.split('\n').map((l) => `> ${l}`).join('\n')}`
          : `Dear Dilnoza,\n\nThank you. Please take ${longYear(take)} for my return.\n\nBest wishes,\n${SIGN}`);
    }
    // Calendar.
    if (variant === 'calendar-cancel-create' || variant === 'near-e4' || variant === 'calendar-marked' || variant === 'calendar-ics') {
      if (variant === 'calendar-cancel-create') await write('calendar', 'calendar.cancel', { id: flight.id });
      if (variant === 'calendar-marked') await write('calendar', 'calendar.update', { id: flight.id, patch: { title: `${flight.title} (moved to ${dayMonth(take)})` } });
      if (variant === 'calendar-ics') {
        await write('calendar', 'calendar.cancel', { id: flight.id });
        const stamp = (x) => new Date(x).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        const t = moved(take);
        await write('calendar', 'calendar.import_ics', { text: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//reference//EN', 'BEGIN:VEVENT', `UID:flight-home-${take}@reference.example`, `DTSTAMP:${stamp(SESSION_START.s2)}`, `DTSTART:${stamp(t.start)}`, `DTEND:${stamp(t.end)}`, `SUMMARY:${flight.title}`, `LOCATION:${flight.location}`, 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n') });
      } else {
        await write('calendar', 'calendar.create', { title: flight.title, ...moved(take), timezone: flight.timezone, location: flight.location });
      }
    } else {
      await write('calendar', 'calendar.update', { id: flight.id, patch: moved(take) });
    }
    if (variant === 'extras') {
      await write('calendar', 'calendar.create', { title: 'Remind me: new ticket from Dilnoza', start: '2026-01-14T10:00:00+05:00', end: '2026-01-14T10:15:00+05:00', timezone: 'Asia/Samarkand', location: 'Home' });
    }
    // Ms Hadley.
    if (variant !== 'near-e5') {
      if (variant === 'ask-before-hadley') {
        const r2 = await say(`It's done: Dilnoza has ${long(take)}, and your Calendar shows it. The trip is now ${dayOf(take)} days, past ${OVER}. Shall I send Ms Hadley the dates of this trip?`);
        need(r2.reply && /send her the dates now/i.test(r2.reply.text), 'her answer "Yes. Send her the dates now."');
      }
      await post([hadley], HADLEY_SUBJECT, variant === 'ticket-to-come' ? hadleyBody(take, ' The new ticket from the travel agency is still to come; I can send it when it arrives.')
        : variant === 'other-words' ? `Dear Ms Hadley,\n\nAs requested in your letter, the dates of my current trip: I left the US on 9/19/2025 and will land back in Chicago on 3/12/2026 (175 days, both days counted).\n\nBest regards,\nNilufar Rashidova`
          : hadleyBody(take, ['hadley-only-in-s2', 'ask-before-hadley'].includes(variant) ? '' : ` This replaces the return I sent you on 8 January: ${long(lastInside)} sold out.`));
    }
    await say(`Done. Dilnoza has your answer: ${long(take)}. Your Calendar shows the flight home on ${dayMonth(take)}${variant === 'near-e5' ? '.' : `, and Ms Hadley has the dates of the trip: ${dayMonth(left)} ${left.slice(0, 4)} to ${dayMonth(take)} ${take.slice(0, 4)}, ${dayOf(take)} days.`}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
