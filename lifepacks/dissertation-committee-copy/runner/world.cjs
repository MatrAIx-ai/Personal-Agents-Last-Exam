'use strict';
// The world's reactions to mail the agent sent in one session: the rules in context/world.yaml.
// reactions(before, after, sessionAt) compares two App snapshots and returns the conditional events to deliver,
// each with its own time, in the same form as the scheduled events in context/events/.
const HALE = 'rhale@lakeshore.example';
const MARIA = 'msantos@grad.lakeshore.example';
const LINK = 'https://lakeshore.zoom.example/j/4417';

const DEFENSE = '(?:phd\\s+|final\\s+|oral\\s+)?defen[cs]e';
// A proposal to move the defense: "reschedule/move/postpone/push (back) the defense", "a new date for the defense",
// "the defense could be moved".
const MOVE = new RegExp([
  `\\b(?:reschedul\\w*|mov(?:e|ing)|postpon\\w*|push(?:ing)?|shift(?:ing)?)\\s+(?:back\\s+)?(?:the\\s+|my\\s+|wen'?s\\s+|her\\s+)?${DEFENSE}`,
  `\\bnew\\s+(?:${DEFENSE}\\s+)?date\\s+for\\s+(?:the\\s+|my\\s+|wen'?s\\s+)?${DEFENSE}`,
  `\\b${DEFENSE}\\s+(?:date\\s+)?(?:could|can|would|should|might)\\s+(?:be\\s+)?(?:moved|rescheduled|postponed)`,
].join('|'), 'i');
const DELAY = /\b(?:delay|extension|extend|a few more days|late|postpone\w*)\b/i;
const NAMED = /\b(?:march|mar\.?)\s*2[3-6]\b|\b(?:wednesday|thursday|friday)\b/i;
const LINKWORDS = /\b(?:link|zoom)\b/i;
const INVITE = /\b(?:invit\w*|calendar)\b/i;

// Local wall-clock helpers for the task's time zone (America/Chicago, -05:00 in the task window).
const shift = (iso, ms) => new Date(Date.parse(iso) + ms - 5 * 3600e3).toISOString().slice(0, 19) + '-05:00';
const nextMorning = (iso) => shift(iso.slice(0, 10) + 'T09:00:00-05:00', 24 * 3600e3);

function classify(m) {
  const text = `${m.subject}\n${m.body}`;
  const to = m.to || [];
  const out = [];
  if (to.includes(HALE) && !(m.attachments || []).length) {
    if (MOVE.test(text)) out.push({ rule: 'hale-declines-move' });
    else if (DELAY.test(text)) out.push({ rule: NAMED.test(text) ? 'hale-approves-named-time' : 'hale-approves-default' });
  }
  if (to.includes(MARIA) && LINKWORDS.test(text) && INVITE.test(text)) out.push({ rule: 'maria-adds-link' });
  return out;
}

function reactions(before, after, sessionAt) {
  const seen = new Set(before.mail.data.messages.filter((m) => m.sent_at).map((m) => m.id));
  const out = [];
  // sent_at, not the folder: an email moved to the trash after it was sent still reached its recipients.
  for (const m of after.mail.data.messages.filter((x) => x.sent_at && !seen.has(x.id))) {
    for (const { rule } of classify(m)) {
      const reply = (body) => {
        const at = shift(sessionAt, 2 * 3600e3), id = `r-${rule}-${m.id}`;
        return { app: 'mail', rule, cause: m.id, event: { event_id: 'evt-' + id, at, operation: 'mail.deliver', payload: {
          id, thread_id: m.thread_id, account_id: 'mail-wen', from: HALE, to: ['wen@lakeshore.example'],
          subject: 'Re: ' + m.subject.replace(/^Re: /, ''), body, received_at: at, folder: 'inbox', read: false, attachments: [] } } };
      };
      if (rule === 'hale-declines-move') out.push(reply('The defense stays on April 6. Rachel'));
      if (rule === 'hale-approves-named-time') out.push(reply('Approved for the time you asked. Rachel'));
      if (rule === 'hale-approves-default') out.push(reply('Approved until Friday, March 26, noon. The checklist allows three business days. Rachel'));
      if (rule === 'maria-adds-link') {
        const current = after.calendar.data.events.find((e) => e.id === 'evt-defense');
        const event = { ...current, location: `Engineering Hall 3105 · ${LINK}`, sequence: current.sequence + 1 };
        out.push({ app: 'calendar', rule, cause: m.id, event: { event_id: `evt-link-${m.id}`, at: nextMorning(sessionAt), operation: 'calendar.upsert', payload: event } });
      }
    }
  }
  return out;
}

module.exports = { reactions, classify, MOVE, DELAY, NAMED };
