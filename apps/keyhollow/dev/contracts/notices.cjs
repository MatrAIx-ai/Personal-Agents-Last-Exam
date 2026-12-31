'use strict';
// Notices for Mail: each one names the address it went to, the account it concerns and the person whose Mail receives it.
const fs = require('node:fs'), path = require('node:path');
const c = require('./common.cjs');
const {obj, arr, en, str, dt, int, any, nul, tool} = c;
const {TEXTS} = require('../../src/core/notices.cjs');

const notice = obj({id:{type:'string', pattern:'^keyhollow-[0-9a-f]{8}$'}, type:en(...Object.keys(TEXTS)), at:dt, object_type:en('account', 'emergency', 'organization', 'signup'),
  object_id:str(1, 100), seq:int(1), title:str(1, 200), text:str(1, 20000), to:c.email, account_id:nul(c.ID), person_id:nul(c.ID)});
const wire = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../schemas/router-message.schema.json'), 'utf8'));
const tools = [
  tool('keyhollow.outbound', true, 'Read recorded notices as stable CloudEvents in Mail\'s wire shape, all of them or those after a given notice ID. By default it lists the notices for the bound person\'s Mail; person_id lists another person\'s, such as the owner of another account in the seed. Notices to an address no account in the seed holds reach nobody and are never listed. Every notice names the bound account as its source, as Infra\'s router knows Keyhollow by it. Reports no delivery state.',
    {after:any, person_id:any}, {notices:arr(wire)})
];
module.exports = {seed:{notices:arr(notice, {maxItems:10000})}, tools, events:[]};
