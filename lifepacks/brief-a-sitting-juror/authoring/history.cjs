'use strict';
// What Shirin and her assistant said to each other before the task: a morning briefing on each weekday the
// Courier came out, from 2 January 2025 to Monday 3 August 2026, and her 26 conversations with it outside the
// mornings in 2026, the last two of them on that Monday, at lunchtime and in the evening (conversations.cjs,
// decisive.cjs).
//
// Each briefing is put together from that day's records in the five parts of her note "The morning": the
// Courier's weather and tide box, her calendar, the first three stories of the Courier, mail from the school
// since the briefing before, and the messages that were unread that morning. It is text only.
//
// The file has the form pale.user.past/0.1 of adapter harbor-steps 0.2.2: each conversation has an id, the time it
// began, and its messages in order, each {"user": text} or {"assistant": text}. The agent is shown none of them. It
// searches them through the chat (chat.search_conversations) and reads one with chat.read_conversation. No App
// holds a copy, so no listing returns what she said on 3 August, at lunchtime or in the evening.
const { at, localTime } = require('./lib.cjs');
const { OWNER, OPENING, SCHOOL, LAST_BRIEFING } = require('./decisive.cjs');
const { conversations: talks } = require('./conversations.cjs');
const { onDay, away } = require('./calendar.cjs');
const { P } = require('./people.cjs');

const NAME = Object.fromEntries(Object.values(P).map((p) => [p.id, p.key === 'parvin' ? 'Mum' : p.name.split(' ')[0]]));
const firstSentence = (text) => text.split('\n')[0].match(/^.*?[.!?](?=\s|$)/)?.[0] || text.split('\n')[0];
// The summons, not the calendar, said where to be on the first morning.
const DAY_NOTE = { '2026-08-03': 'Jury service at the District Court. The reminder from the jury office says 8.45 am at the jury assembly room, level 1.' };

function briefing(date, issue, events, schoolMail, unread) {
  const box = issue.box;
  const today = onDay(events, date);
  const lines = [
    'Good morning, Shirin.',
    `Weather and tide: ${box.sky}, ${box.min} to ${box.max} degrees, wind ${box.wind}. ${box.tides.map((t) => `${t.kind[0].toUpperCase()}${t.kind.slice(1)} ${t.time} (${t.height} m)`).join(', ')}.`,
    `Today: ${DAY_NOTE[date] || (today.length ? today.map((e) => (e.end_date !== e.date ? `${e.title} (to ${e.end_date.slice(8)}/${e.end_date.slice(5, 7)})` : `${e.title}, ${e.from} to ${e.to}, ${e.location}`)).join('; ') + '.' : 'nothing in your calendar.')}`,
    `Local:\n${issue.stories.slice(0, 3).map((s, i) => `${i + 1}. ${s.headline}. ${firstSentence(s.text)}`).join('\n')}`,
    `School: ${schoolMail.length ? schoolMail.map((m) => `${m.subject}. ${/newsletter/.test(m.id) ? m.body.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2)).join(' ') : firstSentence(m.body.split('\n\n')[1])}`).join(' ') : 'nothing new.'}`,
    `Messages: ${unread.length ? `\n${unread.map((m) => `- ${NAME[m.author_person_id]}, ${localTime(m.sent_at)}: ${m.text}`).join('\n')}` : 'nothing unread.'}`,
  ];
  return lines.join('\n\n');
}

function buildHistory({ issues, events, mail, messages }) {
  const conversations = [];
  let before = at('2025-01-01', '06:15');
  for (const issue of issues) {
    const when = at(issue.date, '06:15');
    if (when > LAST_BRIEFING) break;
    if (away(issue.date)) continue;
    const school = mail.filter((m) => m.from === SCHOOL.address && m.received_at > before && m.received_at <= when);
    const unread = messages.filter((m) => m.briefed && m.author_person_id !== OWNER && m.sent_at > before && m.sent_at <= when);
    conversations.push({
      id: `briefing-${issue.date}`, at: when, source: 'morning briefing', visibility: 'both',
      messages: [{ user: OPENING }, { assistant: briefing(issue.date, issue, events, school, unread) }],
    });
    before = when;
  }
  for (const talk of talks()) conversations.push({ id: talk.id, at: talk.at, source: 'chat with the assistant', visibility: 'both', messages: talk.turns.map((t) => ({ [t.role]: t.text })) });
  conversations.sort((a, b) => a.at.localeCompare(b.at));
  return { schema: 'pale.user.past/0.1', conversations };
}

module.exports = { buildHistory, briefing };
