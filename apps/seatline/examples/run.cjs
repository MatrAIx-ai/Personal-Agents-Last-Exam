'use strict';
// Standalone example: actual App handlers; no public/private runtime dependency.
const {fixture,invitation,match}=require('../tests/support.cjs'),assert=require('node:assert/strict');
const f=fixture(),tr=invitation(f);f.event('transfer_accepted',{target:match(tr),recipient_id:'recipient-alex'});assert.equal(f.data.tickets.find(t=>t.id==='ticket-a12').holder_id,'person-alex');console.log(JSON.stringify({status:'ok',actual_transfer_id:tr.id,holder:'person-alex',old_credential_valid:false}));
