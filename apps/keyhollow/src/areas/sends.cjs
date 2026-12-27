'use strict';
// Send. The records are defined and checked now; the Send tools come in a later stage.
const ms = Date.parse;

function validate(data, bad, {unique}) {
  unique(data.sends, 'Send');
  if (new Set(data.sends.map(s => s.access_id)).size !== data.sends.length) bad('Two Sends share an access ID.');
  for (const s of data.sends) {
    const where = 'Send ' + s.id;
    if ((s.type === 'text') !== (s.text !== null) || (s.type === 'file') !== (s.file !== null)) bad(where + ' must hold exactly the block of its type.');
    if (s.max_access_count !== null && s.access_count > s.max_access_count) bad(where + ' was opened more often than its limit.');
    if (ms(s.deletion_date) <= ms(s.created_at) || (s.expiration_date !== null && ms(s.expiration_date) <= ms(s.created_at))) {
      bad(where + ' must end after it was created.');
    }
    if (ms(s.revision_date) < ms(s.created_at)) bad(where + ' was revised before it was created.');
  }
}
module.exports = {READS:{}, WRITES:{}, validate};
