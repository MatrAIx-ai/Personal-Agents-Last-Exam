// Generate self-contained schemas. Core nests the entire seed and event schemas
// in admin tools, so document-relative JSON pointers cannot be used there.
'use strict';
const fs = require('node:fs');
process.chdir(__dirname + '/..');
const save = (file, value) => fs.writeFileSync(file + '.json', JSON.stringify(value, null, 2) + '\n');
const int = (minimum = 0, maximum = Number.MAX_SAFE_INTEGER) => ({type:'integer', minimum, maximum});
const str = {type:'string', minLength:1, maxLength:120};
const id = {type:'string', pattern:'^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}$'};
const date = {type:'string', format:'date-time'};
const obj = (properties, required = Object.keys(properties)) => ({type:'object', properties, required, additionalProperties:false});
const list = (items, minItems=0, maxItems=100000) => ({type:'array', items, minItems, maxItems});
const nullable = schema => ({anyOf:[schema,{type:'null'}]});
const choices = (...values) => ({enum:values});
const version = obj({epoch:int(1), revision:int()});
const pos = {row:int(1,7), col:int(1,9)};
const cell = obj(pos);
const chain = choices('rowing machine','treadmill','jump rope','dumbbell','kettlebell','yoga mat');
const item = {anyOf:[
  obj({kind:choices('item','locked'),chain,level:int(1,8),name:str}),
  obj({kind:choices('coin','drink','bubble'),value:int(1,10000),name:str})
]};
const board = obj({cells:list(obj({...pos,item}),0,63)});
const event = obj({event_key:id,title:str,board,drops:list(item,1,512)});
const session = obj({session_id:id,device:id,actor:choices('user','agent'),start:date,end:date,stamina_spent:int(),merges:int(),actions:int(1)});
const notice = obj({event_key:id,title:str,at:date});
const dialog = nullable(obj({kind:choices('energy','unlock'),price:int(1),cell:nullable(cell)}));
const counters = obj({stamina:int(),stamina_updated_at:date,coins:int(),diamonds:int(0,100000000),purchase_day:nullable(str),purchases:int(0,30)});
const log = obj({seq:int(1),state_version:int(1),at:date,account_id:id,actor:choices('agent','user','infra'),
  device:id,event_key:id,operation:str,args:{type:'object'},result:str,request_id:str,flags:obj({
    diamonds_spent:{type:'boolean'},crate_at_zero:{type:'boolean'},stamina_bubble_used:{type:'boolean'}
  }),session_id:nullable(id),detail:{type:'object'},item_after:nullable(item),core_version:nullable(version)});
const account = obj({account_id:id,timezone:str,...event.properties,cursor:int(),counters,dialog,
  selected:nullable(cell),activity:list(session),notices:list(notice,1),archive:list(obj({...event.properties,cursor:int(),ended_at:date})),event_log:list(log)});
const rules = obj({chains:{...list(chain,1,6),uniqueItems:true},top_level:int(2,8),cap:int(1,10000),
  interval_seconds:int(1,86400),crate_cost:{const:1},refill_price:int(1,100000),unlock_price:int(1,100000)});
save('schemas/seed.schema',obj({account_id:id,owner_person_id:id,rules,accounts:list(account,1,1)}));
const incoming = (operation,payload) => obj({event_id:id,at:date,operation:{const:operation},payload:obj({account_id:id,...payload})});
save('schemas/events.schema',{oneOf:[
  incoming('tumblebar.session.record',{device:id,event_key:id,session_id:id,max_taps:int(0,63),max_merges:int(0,62)}),
  incoming('tumblebar.event.switch',event.properties)
]});
const state = {board,selected:nullable(cell),dialog,notice,stamina:int(),cap:int(),coins:int(),diamonds:int(),
  next_refill:nullable(date),virtual_now:date,timezone:str,top_level:int(),crate_cost:int()};
function tool(name, description, inputs, outputs) {
  const read = inputs === null;
  const full = 'tumblebar.'+name;
  return {name:full,description,read_only:read,scope:full,resource_target:'current account',
    inputSchema:obj(read ? {} : {...inputs,expected_version:version,request_id:str}),
    outputSchema:obj({status:{const:read?'ok':'committed'},app_id:{const:'tumblebar'},version,
      ...(read ? outputs : {result:str,receipt:log,...state})})};
}
const tools = [
  tool('state.get','Read the board, open offer, counters and event notice. Cells are one-based. Omitted cells are empty.',null,state),
  tool('activity.list','Read completed play sessions in chronological order.',null,{activity:list(session)}),
  tool('notices.list','Read dated event notices in chronological order.',null,{notices:list(notice)}),
  tool('board.move','Drag an item to merge identical levels, move to an empty cell, or swap.',{from:cell,to:cell}),
  tool('crate.tap','Spend one stamina for the next supply. At zero, open an offer without spending.',{}),
  tool('item.activate','Select with one tap, collect with two, or tap a locked bubble to see its offer.',{cell,taps:int(1,2)}),
  tool('dialog.respond','Respond to the open offer. Only buy and unlock can spend diamonds.',{button:choices('buy','unlock','skip','close')})
];
save('tools',tools);
save('fixtures/policies',Object.fromEntries(['scenario','sandbox'].map(profile=>[profile,{
  allow:tools.filter(t=>profile==='sandbox'||t.read_only).map(t=>t.name),constraints:{}
}])));
