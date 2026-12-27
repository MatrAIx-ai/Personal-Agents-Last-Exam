'use strict';
// Emergency access, both sections. The records are defined and checked now; the
// emergency access tools come in a later stage.
const ms = Date.parse;
const OPEN = ['recovery_initiated', 'recovery_approved'];

function validate(data, bad, {unique}) {
  const all = [...data.emergency.trusted, ...data.emergency.granted];
  unique(all, 'emergency access record');
  for (const e of all) {
    const where = 'Emergency access ' + e.id, person = e.grantee ?? e.grantor;
    if (person.email.toLowerCase() === data.account.email.toLowerCase()) bad(where + ' names the account holder as their own contact.');
    // One record holds at most one open request, so a contact cannot ask again while access is open.
    if (OPEN.includes(e.status) !== (e.recovery_initiated_at !== null)) bad(where + ' has a recovery time that does not match its status.');
    if (e.recovery_initiated_at !== null && ms(e.recovery_initiated_at) < ms(e.created_at)) bad(where + ' started recovery before it was created.');
  }
  for (const g of data.emergency.granted) {
    if ((g.vault_snapshot !== null) !== (g.status === 'recovery_approved' && g.type === 'view')) {
      bad('Emergency access ' + g.id + ' holds a vault only while view access is approved.');
    }
  }
  const emails = data.emergency.trusted.map(t => t.grantee.email.toLowerCase());
  if (new Set(emails).size !== emails.length) bad('A trusted emergency contact is listed twice.');
}
module.exports = {READS:{}, WRITES:{}, validate};
