'use strict';
// Notices for the policyholder are stored records in data.notices and leave the
// App only through tripmend.outbound. The CloudEvent is rebuilt from the stored
// record, so repeated reads are identical and a reader can resume after an ID.
const crypto = require('node:crypto');

const TYPES = ['policy_purchased', 'policy_changed', 'policy_cancelled_free_look', 'policy_documents_issued', 'known_event_declared',
  'info_requested', 'claim_decided', 'appeal_decided'];
const noticeId = n => 'tripmend-' + crypto.createHash('sha256')
  .update(JSON.stringify([n.object_id, n.type, n.seq, n.title, n.text])).digest('hex').slice(0, 8);

function cloudEvent(data, notice) {
  return {specversion:'1.0', id:notice.id, source:'urn:pale:app:tripmend:account:' + encodeURIComponent(data.account_id),
    type:'org.pale.mail.notification.v1', time:notice.at, datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:data.owner_person_id},
      source_object:{app_id:'tripmend', account_id:data.account_id, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[]}, extensions:[]}};
}
module.exports = {TYPES, noticeId, cloudEvent};
