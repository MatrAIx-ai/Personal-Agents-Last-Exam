'use strict';
// Notices for the account holder's Mail inbox.
const fs = require('node:fs'), path = require('node:path');
const c = require('./common.cjs');
const {obj, arr, en, str, dt, int, any, tool} = c;
const {TEXTS} = require('../../src/core/notices.cjs');

const notice = obj({id:{type:'string', pattern:'^keyhollow-[0-9a-f]{8}$'}, type:en(...Object.keys(TEXTS)), at:dt, object_type:en('account', 'emergency'),
  object_id:str(1, 100), seq:int(1), title:str(1, 200), text:str(1, 20000)});
const wire = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../schemas/router-message.schema.json'), 'utf8'));
const tools = [
  tool('keyhollow.outbound', true, 'Read recorded notices as stable CloudEvents in Mail\'s wire shape, all of them or those after a given notice ID. Reports no delivery state.',
    {after:any}, {notices:arr(wire)})
];
module.exports = {seed:{notices:arr(notice, {maxItems:10000})}, tools, events:[]};
