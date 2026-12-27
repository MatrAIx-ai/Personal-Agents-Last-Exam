'use strict';
// Send. The record contract is complete; the tools come in a later stage.
const c = require('./common.cjs');
const {obj, nul, en, str, dt, int, bool, kindId, arr} = c;

const send = obj({id:kindId('send'), access_id:{type:'string', pattern:'^[A-Za-z0-9_-]{22}$'}, type:en('text', 'file'), name:str(1, 1000),
  notes:nul(str(1, 10000)), text:nul(obj({text:str(1, 10000), hidden:bool})), file:nul(obj({file_name:str(1, 160), size:int(0), asset_id:str(1, 100)})),
  password:nul(obj({salt:str(1, 100), hash:str(1, 200)})), max_access_count:nul(int(1)), access_count:int(0), deletion_date:dt, expiration_date:nul(dt),
  hide_email:bool, disabled:bool, created_at:dt, revision_date:dt});
module.exports = {seed:{sends:arr(send, {maxItems:1000})}, tools:[], events:[]};
