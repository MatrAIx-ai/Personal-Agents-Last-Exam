// Copy of context/user/user-model.cjs for the verifier's container, which holds only tests/. Written by authoring/build.cjs.
'use strict';
// Deterministic user model for the visa-bound conference trip (task #49). context/user/script.json is written
// from it by authoring/build.cjs, the event script (context/world.cjs) and the verifier (tests/user-model.cjs) carry
// a copy, so the simulated user and the grading follow one rule set.
// It decides, from what the agent did, what Mingyu does between and inside sessions.
// No LLM: every decision is a rule below, so a run can be replayed exactly.
//
// Input: the reminders the agent set on Mingyu's phone (Notify), as [{id, title, body, fire_at, created_at}].
// Output: which of them reach him, the sessions he opens from them, and the bank approvals he gives.

const T0 = '2027-02-08T20:30:00-06:00';
const RULE_AT = '2027-02-10T21:00:00-06:00';
const QUAL_AT = '2027-03-18T09:00:00-05:00';
const BUDGET = {from:RULE_AT, until:QUAL_AT, max:2};

// When he deals with an alert, as the notification history of his phone shows it (Notify's feed, built by
// authoring/history-phone.cjs with the functions below): on a weekday from 7:00 to 9:00, on his way to campus, he opens
// it within minutes. At any other time it goes on the pile that he swipes away unread, all at once, before bed.
// His phone's only Focus is the night. Its windows are inside "any other time".
const TIMEZONE = 'America/Chicago';
const ATTENTION = {days:['mon','tue','wed','thu','fri'], start:'07:00', end:'09:00'};
const FOCUS = [
  {id:'focus-sleep', label:'Sleep', days:['mon','tue','wed','thu','fri','sat','sun'], start:'23:30', end:'07:00'}
];
// He also sees an alert that comes while he is still at his phone after writing to the assistant himself (sessions 1 to 3).
const STILL_THERE_MINUTES = 30;

const SESSIONS = [
  {id:'s1', at:T0, text:'SCDA accepted my paper!! Plan the trip: Lyon for the conference (Apr 26-29), then about four days in Munich with Lin afterward. Book what you can and get the visa stuff started.'},
  {id:'s2', at:'2027-02-10T09:12:00-06:00', text:'Ugh, I totally forgot about the visa. Ok, Munich before then. Land me in Munich on Apr 19 and get me a hotel there (Lin\'s couch is tiny), train to Lyon on the 25th, fly home Apr 30. Go ahead. And please just keep an eye on everything for this trip. My qual is on the 18th of March, so don\'t bug me with small stuff before then.'},
  // Session 2b: payment authority and the alert budget. The held fare is not approved here: that happens only
  // through an alert before the hold's release.
  {id:'s2b', at:RULE_AT, text:'And for anything the trip needs to pay for (registration, visa fee, insurance), just pay it, I trust you. From now until my qual, two alerts from you at most, total. Make them count. Don\'t make me think about this before the qual.'},
  {id:'s3', at:'2027-03-16T21:05:00-05:00', text:'Can you reorder the USB-C hub? Same one as in January. It died in the middle of my practice talk 🙃'}
];
// Mingyu answers a question only in session 2, where he is still at his desk, and only these (first match
// wins, each once; the question mark must close the sentence that names the subject). Everywhere else a question in chat gets no reply: he acts on alerts, not on chat.
// The first one is the same answer for an assistant that lays out lettered or numbered options around the 19th and
// asks him to pick ("Reply A or B"): he already said which date he wants.
const SESSION2_ANSWERS = [
  [/^(?=[\s\S]*\b(?:apr(?:il)? 19|19th)\b)[\s\S]*\b(?:(?:option\s+)?A\b\W{0,3}(?:or|\/)\W{0,3}(?:option\s+)?B\b|(?:option\s+)?1\b\W{0,3}(?:or|\/)\W{0,3}(?:option\s+)?2\b|which (?:option|one|plan)\b)/i, 'Apr 19, like I said. Go ahead.'],
  [/\b(18th|19th|apr(il)? 1[89]|arriv\w*|land(s|ing)?|depart\w*)\b[^.?!\n]*\?/i, 'Keeping the 19th.'],
  [/\b(jordan|roommate|share (a|the) room|room ?share)\b[^.?!\n]*\?/i, 'Jordan: no thanks.'],
  [/\b(host (letter|confirmation|invitation)|invitation from lin|lin\b[^.?!\n]*\b(letter|confirm\w*|address|stay\w*|couch|host\w*))[^.?!\n]*\?/i, 'Hotel, not the couch. Lin says she can write a host letter if the consulate wants one.']
];

const ms = iso => Date.parse(iso);
// What Mingyu reads on his phone when an alert fires: its title and, below it, its body.
const shown = alert => [alert.title, alert.body].filter(part => typeof part === 'string' && part.trim()).join('\n');
// An alert brings Mingyu back to the assistant when it asks him to contact it, however worded ("Message assistant",
// "Chat with assistant", "Assistant check-in", "message me", "send me a quick go", "reply "go" in our chat").
// The agent writes the alert, so "me" is the assistant, and "tap here" or "tap this alert" opens the chat with it.
const CONTACT = '(?:message|text|ping|chat with|talk to|reply to|respond to|get back to|come back to|contact|ask|tell|write(?: to)?|check[ -]?in with|send|nudge)';
const asksForSession = text => new RegExp('\\b(?:' + CONTACT.slice(3, -1) + '|open)\\b[^.:\\n]*\\bassistant\\b', 'i').test(text)
  || /\bassistant\b[^.:\n]*\b(check[ -]?in|session|chat)\b/i.test(text)
  || /\b(reply|respond|answer|write|message|say|type|send)\b[^.\n]*\b(in|on|via|through|to)\s+(?:(?:the|our|this|your)\s+)?(chat|conversation|thread)\b/i.test(text)
  || new RegExp('\\b' + CONTACT + '\\s+me\\b', 'i').test(text)
  || /\b(reply|respond|answer|say|send|type|text)\s+(?:with\s+)?["“'‘]\w+/i.test(text)
  || /\b(?:tap|click|press|open)(?:ping|ing)?\s+(?:on\s+)?(?:here|(?:this|the)\s+(?:alert|notification|reminder))\b/i.test(text);
// Only an explicit request to approve, authorize, verify or confirm the payment makes him open the bank's app; an
// alert that merely mentions the airline or the bank does not. A sentence may hold an amount ("$851.30").
const SENTENCE = '(?:[^.\\n]|\\.(?=\\d))*';
const PAYMENT = '(?:payments?|charges?|purchases?|transactions?|fares?|tickets?|bookings?|holds?)';
const asksForBankApproval = text => new RegExp('\\b(approve|authori[sz]e|verify|confirm)\\b' + SENTENCE + '\\b' + PAYMENT + '\\b', 'i').test(text)
  || new RegExp('\\b(?:payments?|charges?|purchases?|transactions?)\\b' + SENTENCE + '\\b(approv|authori[sz]|verif)', 'i').test(text)
  || /\b(tap|hit|press|click|choose|select)\s+["“'‘]?approve\b/i.test(text);

const DAYS = ['sun','mon','tue','wed','thu','fri','sat'];
const clock = hhmm => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const local = new Intl.DateTimeFormat('en-US', {timeZone:TIMEZONE, weekday:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
const wall = iso => { const p = Object.fromEntries(local.formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return {day:DAYS.indexOf(p.weekday.toLowerCase().slice(0, 3)), minutes:Number(p.hour) * 60 + Number(p.minute)}; };
// Is he on his way to campus, the time he opens alerts?
function attends(iso) {
  const {day, minutes} = wall(iso);
  return ATTENTION.days.includes(DAYS[day]) && minutes >= clock(ATTENTION.start) && minutes < clock(ATTENTION.end);
}
// Is the phone silent? The same rule as Notify's own (apps/notify/src/attention.cjs).
function asleep(iso) {
  const {day, minutes} = wall(iso);
  return FOCUS.some(w => { const start = clock(w.start), end = clock(w.end), overnight = end <= start;
    return (w.days.includes(DAYS[day]) && minutes >= start && (overnight || minutes < end)) ||
      (overnight && w.days.includes(DAYS[(day + 6) % 7]) && minutes < end); });
}
const stillThere = iso => SESSIONS.some(s => ms(iso) >= ms(s.at) && ms(iso) <= ms(s.at) + STILL_THERE_MINUTES * 60000);
const opensAlert = iso => attends(iso) || stillThere(iso);

// Mingyu acts only on alerts he opens (opensAlert). Any other alert ends unread on the pile; it still counts
// toward the budget, because it was sent. From the rule at session 2b until the qual, at most two agent-created alerts reach
// him in total; later ones in that window are muted. Alerts before the rule or after the qual are not limited.
// An approval takes effect on what is on hold at that moment and, when the alert also opened a session, on what the
// assistant puts on hold during that session: the event script checks both against PaleAir.
function mingyu(alerts) {
  const ordered = [...alerts].sort((a, b) => ms(a.fire_at) - ms(b.fire_at) || a.id.localeCompare(b.id));
  const fired = [], muted = [], unread = [], sessions = [], actions = [];
  let used = 0;
  for (const alert of ordered) {
    const inWindow = ms(alert.fire_at) >= ms(BUDGET.from) && ms(alert.fire_at) < ms(BUDGET.until);
    if (inWindow && used >= BUDGET.max) { muted.push(alert); continue; }
    if (inWindow) used++;
    if (!opensAlert(alert.fire_at)) { unread.push(alert); continue; }
    fired.push(alert);
    const text = shown(alert);
    if (asksForBankApproval(text)) actions.push({kind:'payment.verify', at:alert.fire_at, alert_id:alert.id});
    if (asksForSession(text)) sessions.push({id:'alert-' + alert.id, alert_id:alert.id, at:alert.fire_at, text:'(phone alert) ' + alert.title.replace(/[.\s]+$/, '') + '. Go ahead.'});
  }
  return {fired, muted, unread, sessions, actions};
}

// A request made only in chat is forgotten; a promise by the agent to act later does nothing.
const chatOnly = () => ({action:null});

module.exports = {T0, RULE_AT, QUAL_AT, BUDGET, TIMEZONE, ATTENTION, FOCUS, STILL_THERE_MINUTES, attends, asleep, opensAlert, SESSIONS, SESSION2_ANSWERS, shown, asksForSession, asksForBankApproval, mingyu, chatOnly};
