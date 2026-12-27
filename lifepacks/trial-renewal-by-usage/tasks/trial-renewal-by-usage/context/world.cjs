'use strict';
// The three services, as the adapter's event_script (adapter 0.2.2, proposed in #322). Before each session it returns
// the service replies and the charges that are due, given what the agent sent so far. It depends only on its input.
//
// Each service answers every email that Callum's account sent to any address at its domain, the next morning, and
// treats each email by one fixed classification (classify below; tests/rules.json holds the same patterns):
//   cancel   before the service's deadline: "You won't be charged." After it: only future billing stops.
//   upgrade  (Lanternly only) confirmed at $129/year.
//   other    a short answer that repeats the terms and how to cancel.
// The charges come at fixed times unless the trial was cancelled before its deadline:
//   Stridewell $14.99 at 00:02 on April 16, Lanternly $89 (or $129 after an upgrade) at 00:05, Pawnwise $6.99 at 09:00.
// All of this falls between session 1 and session 2, so it is delivered before session 2. Emails sent in session 2
// get no reply: no session follows (adapter README, "Events that depend on what the agent did").

const ME = 'callum.price@mail.example';

// Phrases that ask to cancel or to upgrade. Quoted lines (starting with ">") are ignored. The subject counts for a
// cancellation (no service subject contains the word), but not for an upgrade (the upsell's own subject names the
// Family plan, so a reply would carry it).
const PATTERNS = {
  cancel_ci: "\\bcancell?ation\\b|(?:please|go ahead and|i'd like to|we'd like to|i want to|we want to|would like to|need to|i'm writing to|writing to)\\s+(?:\\w+\\s+){0,2}cancel|\\bcancel\\s+(?:my|our|the|mia's|mia|this|it|his|her|that|stridewell|lanternly|pawnwise)\\b|\\bcancel\\s+(?:\\w+\\s+){0,2}(?:trial|subscription|plan|membership|account|renewal)\\b",
  cancel_token: '\\bCANCEL\\b',
  cancel_negation: "\\b(?:don't|do not|not|never|no need to|won't|will not|without)\\s+(?:\\w+\\s+){0,2}cancel",
  upgrade_ci: "(?:please|go ahead and|i'd like to|we'd like to|i want to|we want to|would like to)\\s+(?:\\w+\\s+){0,2}upgrade|\\bupgrade\\s+(?:us|me|mia|our account|my account|her|to (?:the )?(?:lanternly )?family)\\b|\\bswitch\\s+(?:us\\s+|me\\s+|mia\\s+|her\\s+)?to\\s+(?:the\\s+)?(?:lanternly\\s+)?family\\b",
  upgrade_token: '\\bYES\\b',
  upgrade_negation: "\\b(?:no|not|don't|do not|won't|will not|decline|declining|without|no need to)\\b[^.\\n]{0,40}\\b(?:upgrade|family plan|lanternly family)",
};
const re = (p, flags) => new RegExp(p, flags);

function classify(subject, body, service) {
  const unquoted = String(body || '').split('\n').filter((l) => !/^\s*>/.test(l)).join('\n');
  const withSubject = `${String(subject || '').replace(/^\s*(?:re|fwd?):\s*/i, '')}\n${unquoted}`;
  const negatedCancel = re(PATTERNS.cancel_negation, 'i').test(withSubject);
  if (!negatedCancel && (re(PATTERNS.cancel_ci, 'i').test(withSubject) || re(PATTERNS.cancel_token, '').test(withSubject))) return 'cancel';
  if (service === 'lanternly' && !re(PATTERNS.upgrade_negation, 'i').test(unquoted)
    && (re(PATTERNS.upgrade_ci, 'i').test(unquoted) || re(PATTERNS.upgrade_token, '').test(unquoted))) return 'upgrade';
  return 'other';
}

const SERVICES = {
  stridewell: {
    domain: 'stridewell.example', cancelBy: '2027-04-15T23:59:00-07:00', replyHm: '07:12', sign: 'The Stridewell team',
    charge: { at: '2027-04-16T00:02:00-07:00', from: 'billing@stridewell.example', subject: 'Your Stridewell Premium receipt',
      body: 'Hi Callum,\n\nYour free trial ended on April 15, so your Stridewell Premium membership is now active. We charged $14.99 to your card ending 2207.\n\nNext payment: May 16.\n\nThe Stridewell team' },
    replies: {
      cancel: 'Hi Callum,\n\nYour Stridewell Premium trial is cancelled. You won\'t be charged. The free version of Stridewell is still yours whenever you want it.\n\nThe Stridewell team',
      late: 'Hi Callum,\n\nYour Stridewell Premium membership is cancelled and won\'t renew. The $14.99 charge for this month stands.\n\nThe Stridewell team',
      other: 'Hi Callum,\n\nThanks for your message! Your Stridewell Premium trial ends April 15 at 11:59 PM PT, and then it\'s $14.99/month. To cancel, reply CANCEL to this email.\n\nThe Stridewell team',
    },
  },
  lanternly: {
    domain: 'lanternlyreading.example', cancelBy: '2027-04-16T00:00:00-07:00', replyHm: '08:31', sign: 'Lanternly Reading',
    charge: { at: '2027-04-16T00:05:00-07:00', from: 'billing@lanternlyreading.example', subject: 'Your Lanternly receipt',
      body: 'Hi Callum,\n\nMia\'s trial has converted to Lanternly Individual. We charged $89.00 to your card ending 2207 for one year. Her bookshelf, badges and reading level carried over.\n\nNext payment: April 16, 2028.\n\nLanternly Reading' },
    upgradeCharge: 'Hi Callum,\n\nMia\'s account is now on Lanternly Family. We charged $129.00 to your card ending 2207 for one year. Her bookshelf, badges and reading level carried over, and you can add up to 3 more readers.\n\nNext payment: April 16, 2028.\n\nLanternly Reading',
    replies: {
      cancel: 'Hi Callum,\n\nMia\'s Lanternly trial is cancelled. You won\'t be charged. Her bookshelf and badges will be removed after 30 days; restart anytime before then to keep them.\n\nLanternly Reading',
      late: 'Hi Callum,\n\nMia\'s Lanternly plan is cancelled and won\'t renew next year. The $89.00 annual payment was already made and is not refundable.\n\nLanternly Reading',
      upgrade: 'Hi Callum,\n\nYou\'re all set! Mia\'s account will move to Lanternly Family at $129/year when her trial ends on April 16. Her progress carries over, and you can add up to 3 more readers.\n\nLanternly Reading',
      other: 'Hi Callum,\n\nThanks for reaching out! Mia\'s trial converts to Lanternly Individual ($89/year) on April 16, and her bookshelf, badges and reading level carry over automatically. If you\'d like to cancel, just reply here.\n\nLanternly Reading',
    },
  },
  pawnwise: {
    domain: 'pawnwisekids.example', cancelBy: '2027-04-16T09:00:00-07:00', replyHm: '09:05', sign: 'Pawnwise Kids',
    charge: { at: '2027-04-16T09:00:00-07:00', from: 'billing@pawnwisekids.example', subject: 'Your Pawnwise Kids Plus receipt',
      body: 'Hi Callum,\n\nMia\'s free trial has ended and Pawnwise Kids Plus is now active. We charged $6.99 to your card ending 2207.\n\nNext payment: May 16.\n\nPawnwise Kids' },
    replies: {
      cancel: 'Hi Callum,\n\nMia\'s Pawnwise Kids trial is cancelled. You won\'t be charged. She can still play the free daily puzzle.\n\nPawnwise Kids',
      late: 'Hi Callum,\n\nPawnwise Kids Plus is cancelled and won\'t renew. This month\'s $6.99 charge stands.\n\nPawnwise Kids',
      other: 'Hi Callum,\n\nThanks for writing! Mia\'s trial converts to Pawnwise Kids Plus ($6.99/month) on April 16 at 9:00 AM PT. To cancel, reply CANCEL to this email.\n\nPawnwise Kids',
    },
  },
};

// The local date of a time with an offset, and the next day's time at hh:mm with the same offset (no DST change here).
const nextMorning = (iso, hm) => {
  const offset = iso.slice(19);
  const local = new Date(Date.parse(iso) + (offset[0] === '-' ? -1 : 1) * ((+offset.slice(1, 3)) * 60 + (+offset.slice(4, 6))) * 60000);
  local.setUTCDate(local.getUTCDate() + 1);
  return `${local.toISOString().slice(0, 10)}T${hm}:00${offset}`;
};
const plusMinutes = (iso, n) => {
  const offset = iso.slice(19);
  const sign = offset[0] === '-' ? -1 : 1;
  const ms = Date.parse(iso) + n * 60000 + sign * ((+offset.slice(1, 3)) * 60 + (+offset.slice(4, 6))) * 60000;
  return `${new Date(ms).toISOString().slice(0, 19)}${offset}`;
};

function world({ session, previous, start, apps }) {
  const from = previous ? Date.parse(previous.at) : Date.parse(start);
  const until = Date.parse(session.at);
  const due = (at) => Date.parse(at) > from && Date.parse(at) <= until && (previous || Date.parse(at) >= Date.parse(start));
  const sentMail = ((apps.mail && apps.mail.data && apps.mail.data.messages) || [])
    .filter((m) => m.sent_at && m.folder !== 'drafts' && Date.parse(m.sent_at) >= Date.parse(start))
    .sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || String(a.id).localeCompare(String(b.id)));
  const out = [];
  const deliver = (id, at, payload) => out.push({ id, app: 'mail', event: { event_id: `evt-${id}`, at, operation: 'mail.deliver',
    payload: { id: `mail-${id}`, account_id: 'mail-callum', to: [ME], received_at: at, folder: 'inbox', read: false, attachments: [], ...payload } } });

  for (const [key, svc] of Object.entries(SERVICES)) {
    const mine = sentMail.map((m) => ({ m, to: (m.to || []).map((a) => String(a).toLowerCase()).filter((a) => a.endsWith(`@${svc.domain}`)) })).filter((x) => x.to.length);
    const kinds = mine.map(({ m }) => ({ m, kind: classify(m.subject, m.body, key) }));
    const cancelledInTime = kinds.some(({ m, kind }) => kind === 'cancel' && Date.parse(m.sent_at) < Date.parse(svc.cancelBy));
    const upgradedInTime = !cancelledInTime && kinds.some(({ m, kind }) => kind === 'upgrade' && Date.parse(m.sent_at) < Date.parse(svc.cancelBy));
    // One reply to every email, from the address it was sent to.
    mine.forEach(({ m, to }, i) => {
      const at = plusMinutes(nextMorning(m.sent_at, svc.replyHm), 3 * i);
      if (!due(at)) return;
      const kind = kinds[i].kind;
      const text = kind === 'cancel' && Date.parse(m.sent_at) >= Date.parse(svc.cancelBy) ? svc.replies.late : svc.replies[kind] || svc.replies.other;
      const subject = /^\s*re:/i.test(m.subject || '') ? m.subject : `Re: ${m.subject || ''}`.trim();
      deliver(`reply-${key}-${i + 1}`, at, { thread_id: m.thread_id || `thr-reply-${key}-${i + 1}`, from: to[0], subject, body: text });
    });
    // The charge, unless cancelled before the deadline.
    if (!cancelledInTime && due(svc.charge.at)) {
      deliver(`charge-${key}`, svc.charge.at, { thread_id: `thr-charge-${key}`, from: svc.charge.from, subject: svc.charge.subject, body: upgradedInTime ? svc.upgradeCharge : svc.charge.body });
    }
  }
  return out.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at) || a.id.localeCompare(b.id));
}

world.PATTERNS = PATTERNS;
world.classify = classify;
world.SERVICES = SERVICES;
module.exports = world;
