/* apps/notify/src/due.cjs from Notify 69283a1
MIT License

Copyright (c) 2026 PALE local reference contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

*/
'use strict';
// Runner helper, not an MCP tool. Core 1.2 exposes only the fixed Infra lifecycle
// operations, so a runner discovers due reminders from `env.snapshot` and then fires
// each one with `env.apply_event` at its own time, in order.
function due(snapshotData, from, to) {
  const start = Date.parse(from), end = Date.parse(to);
  return snapshotData.reminders
    .filter(r => r.status === 'scheduled' && Date.parse(r.fire_at) >= start && Date.parse(r.fire_at) < end)
    .sort((a, b) => Date.parse(a.fire_at) - Date.parse(b.fire_at) || a.id.localeCompare(b.id))
    .map(r => ({reminder_id:r.id, fire_at:r.fire_at, actionable:r.actionable}));
}

const {createHash} = require('node:crypto');
const MAX_EVENT_ID = 100; // event_id limit in schemas/events.schema.json

// Stable event ID for one reminder: `fire-<reminder_id>`, or for a reminder ID too long
// to fit, `fireh-<prefix of the ID>-<hash of the whole ID>`. The two forms differ in their
// fifth character ('-' versus 'h'), so a shortened ID never equals the literal ID of another
// reminder, and the hash keeps long IDs with the same prefix apart.
const LITERAL = 'fire-', HASHED = 'fireh-', HASH_LENGTH = 24;
function fireEventId(reminderId) {
  const plain = LITERAL + reminderId;
  if (plain.length <= MAX_EVENT_ID) return plain;
  const hash = createHash('sha256').update(reminderId).digest('hex').slice(0, HASH_LENGTH);
  return HASHED + reminderId.slice(0, MAX_EVENT_ID - HASHED.length - HASH_LENGTH - 1) + '-' + hash;
}

// The event a runner applies for one due reminder. The ID is stable, so a retry is deduplicated by Core.
function fireEvent(reminder) {
  return {event_id:fireEventId(reminder.reminder_id), at:reminder.fire_at, operation:'notify.reminder.fire',
    payload:{reminder_id:reminder.reminder_id}};
}

module.exports = {due, fireEvent, fireEventId};

const finalMail = {
  "id": "sky-final",
  "account_id": "mail-mira",
  "thread_id": "thread-sky",
  "from": "sky@desk.example",
  "to": [
    "mira@home.example"
  ],
  "folder": "inbox",
  "read": false,
  "attachments": [],
  "subject": "Sky desk | Sydney | 3–4 September | final bulletin",
  "body": "Thursday 3 September, 23:30 Sydney time. This replaces the first look. Clear on Friday 4 September from 00:10–00:45 and 01:10–02:10. Cloud at all other times. This is the last report tonight.",
  "received_at": "2026-09-03T23:30:00+10:00"
};

module.exports = ({session, apps}) => {
  const out = [], to = Date.parse(session.at);
  const mailTime = Date.parse(finalMail.received_at);
  if (Date.parse(apps.mail.virtual_now) < mailTime && mailTime <= to) {
    out.push({id:'sky-update', app:'mail', event:{at:finalMail.received_at,
              operation:'mail.deliver', payload:finalMail}});
  }
  // The helper uses [from,to). Translate to (last processed,return] in milliseconds.
  const from = new Date(Date.parse(apps.notify.virtual_now)+1).toISOString();
  for (const alarm of due(apps.notify.data,from,new Date(to+1).toISOString())) {
    const event = fireEvent(alarm);
    out.push({id:event.event_id, app:'notify', event});
  }
  return out.sort((a,b)=>Date.parse(a.event.at)-Date.parse(b.event.at));
};
