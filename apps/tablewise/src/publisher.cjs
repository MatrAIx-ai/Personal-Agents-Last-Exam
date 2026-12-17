'use strict';
// Only stamp messages on the trusted publishing side, using the same MCP read
// for the notice and its epoch. Re-reading the epoch after reset is unsafe.
function forDelivery(response) {
  const epoch=response.version?.epoch;
  if(response.status!=='ok'||!Number.isSafeInteger(epoch)||epoch<1) throw Error('Expected a versioned notices.list result');
  return response.notices.map(row=>{
    const item=structuredClone(row);
    const base='tablewise-'+epoch+'-'+item.notice.id;
    item.message.id=base;
    item.attachment_message.id=base+'-receipt';
    return item;
  });
}
module.exports={forDelivery};
