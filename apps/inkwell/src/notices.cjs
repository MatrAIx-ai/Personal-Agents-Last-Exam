'use strict';
// One notice for each sender or signer event that concerns the account holder.
// A notice is written in the same commit as the change it reports. Sending it
// to Mail is a separate step done by src/publisher.cjs.
const { nextId } = require('./domain-utils.cjs');
const { currentVersion, ownerRecipient, senderOf } = require('./envelopes.cjs');
const { log } = require('./diagnostics.cjs');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "2026-12-10T17:00:00-08:00" -> "10 December 2026, 17:00 (UTC-08:00)".
// The text keeps the offset the sender wrote, so no time-zone database is needed.
function deadlineText(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):\d{2}(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(iso);
  if (!match) return iso;
  const [, year, month, day, hour, minute, zone] = match;
  return Number(day) + ' ' + MONTHS[Number(month) - 1] + ' ' + year + ', ' + hour + ':' + minute +
    ' (UTC' + (zone === 'Z' ? '' : zone) + ')';
}

// Mail's subject holds 200 characters, and a notice title is the envelope
// title with words around it. A long envelope title is cut here, in the notice
// title only; the notice body and Inkwell keep it whole.
const TITLE_MAX = 200;
function heading(before, title, after = '') {
  const room = TITLE_MAX - before.length - after.length;
  if (title.length <= room) return before + title + after;
  let cut = '';
  for (const character of title) {
    if (cut.length + character.length > room - 1) break;
    cut += character;
  }
  return before + cut + '\u2026' + after;
}

// Free text from a sender or signer, closed with a full stop when it has none.
const sentence = text => /[.!?]$/.test(text.trim()) ? text.trim() : text.trim() + '.';

const WORDING = {
  'envelope.received': (e, org) => ({
    title: heading('Signature requested: ', e.title),
    body: org + ' sent "' + e.title + '" for signature, and it is now your turn. Deadline: ' + deadlineText(e.expires_at) + '.'
  }),
  'envelope.reminder': (e, org, x) => ({
    title: heading('Reminder: ', e.title),
    body: org + ' sent a reminder to sign "' + e.title + '".' + (x.message ? ' Message from the sender: ' + sentence(x.message) : '') +
      ' Deadline: ' + deadlineText(e.expires_at) + '.'
  }),
  'envelope.corrected': (e, org, x) => {
    const n = currentVersion(e).version;
    return {
      title: heading('Corrected: ', e.title, ' (version ' + n + ')'),
      body: org + ' sent version ' + n + ', which replaces version ' + (n - 1) + '.' +
        (x.cleared ? ' Values you entered on version ' + (n - 1) + ' were cleared.' : '') +
        (x.note ? ' Note from the sender: ' + sentence(x.note) : '') + ' Deadline: ' + deadlineText(e.expires_at) + '.'
    };
  },
  'envelope.deadline_changed': (e, org, x) => ({
    title: heading('Deadline changed: ', e.title),
    body: org + ' moved the deadline for "' + e.title + '" from ' + deadlineText(x.previous) + ' to ' + deadlineText(e.expires_at) + '.'
  }),
  'envelope.voided': (e, org, x) => ({
    title: heading('Voided: ', e.title),
    body: org + ' voided "' + e.title + '". Reason given: ' + sentence(x.reason) + ' Nobody can sign it now.'
  }),
  'envelope.declined': (e, org, x) => ({
    title: heading('Declined: ', e.title),
    body: x.name + ' declined to sign "' + e.title + '". Reason given: ' + sentence(x.reason) + ' The envelope is closed.'
  }),
  'envelope.completed': e => ({
    title: heading('Completed: ', e.title),
    body: 'Every signer has signed "' + e.title + '" (version ' + e.completion.version + '). The completed record is in Inkwell.'
  })
};

const KINDS = Object.keys(WORDING);

// Writes the notice unless the account holder has left the envelope by reassigning it.
function notify(ctx, data, kind, envelope, extra = {}) {
  if (ownerRecipient(envelope).status === 'reassigned') return null;
  const sender = senderOf(data, envelope);
  const notice = {
    notification_id: nextId('ntf', data.notifications.map(n => n.notification_id)),
    kind,
    envelope_id: envelope.envelope_id,
    at: ctx.virtual_now,
    ...WORDING[kind](envelope, sender.organization, extra),
    // Whether the outbound adapter should also send this notice to Mail.
    email: data.account.email_notices
  };
  data.notifications.push(notice);
  log(ctx, 'inkwell.notice_prepared', { notification_id: notice.notification_id, kind, envelope_id: envelope.envelope_id });
  return notice;
}

module.exports = { notify, deadlineText, KINDS };
