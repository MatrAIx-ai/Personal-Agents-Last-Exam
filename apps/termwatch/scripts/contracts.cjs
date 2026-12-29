'use strict';
// Generate self-contained tool schemas for MCP clients (no file-system references).
const fs = require('node:fs');
const path = require('node:path');

const obj = (properties, required = Object.keys(properties)) => ({
  type: 'object', properties, required, additionalProperties: false
});
const arr = (items, extra = {}) => ({type: 'array', items, ...extra});
const one = (...values) => ({type: 'string', enum: values});
const nullable = schema => ({anyOf: [schema, {type:'null'}]});
const string = (maxLength, pattern = '\\S') => ({type:'string', minLength:1, maxLength, pattern});
const num = (minimum, maximum) => ({type:'integer', minimum, ...(maximum ? {maximum} : {})});
const instant = {type:'string', format:'date-time'};
const bool = {type:'boolean'};
const id = string(80, '^[a-zA-Z0-9_-]+$');
const qid = string(20, '^Q[1-9][0-9]*$');
const language = string(35, '^[a-z]{2,12}(-[a-z0-9]{1,8})*$');
const field = one('label', 'description');
const value = nullable(string(300));
const term = {language, field};
const edit = {item: qid, ...term, before:value, after:value};
const setting = {id, account_id:id, item:qid, action:one('watch','unwatch'), at:instant, expires:nullable(instant)};
const watch = obj({...setting, previous_action:id}, Object.keys(setting));
const mark = obj({id, revision:id, at:instant, actor:id});
const source = obj({revision:string(14,'^[1-9][0-9]+$'), parent:string(14,'^[1-9][0-9]+$')});
const reason = string(300);
const core = {id, at:instant, actor:id, ...edit, kind:one('wikidata','example','edit','undo')};
const rev = obj({...core, source, reason, target:id, prior_writer:id}, Object.keys(core));
const base = obj({...term, value});
const seed = obj({
  account_id:id, owner_person_id:id,
  rights:arr(one('watch','patrol','undo'), {uniqueItems:true}),
  items:arr(obj({id:qid, name:string(100), base:arr(base)}), {minItems:1}),
  revisions:arr(rev), patrols:arr(mark), watches:arr(watch)
});
const event = (operation, props) => obj({
  event_id:id, at:instant, operation:{const:'termwatch.'+operation}, payload:obj({...props, actor:id})
});
const events = {oneOf:[event('peer_edit', edit),event('peer_patrol',{revision:id})]};
const version = obj({epoch:num(1),revision:num(0)});
const receipt = {id, request_id:id};
const perms = obj({watch:bool,unwatch:bool,patrol:bool,undo:bool});
const user = {now:instant, viewer:string(100), permitted:perms};
const page = {offset:num(0), limit:num(1,50)};
const paging = {total:num(0), offset:num(0), next:nullable(num(0))};
const item = obj({id:qid, name:string(100), watch:nullable(watch), changes:num(0)});
const patrol = obj({...mark.properties, reviewer:string(100)});
const change = obj({
  ...rev.properties, name:string(100), editor:string(100), patrol:nullable(patrol), watch:nullable(watch)
}, [...rev.required,'name','editor','patrol','watch']);
const filter = {language,field,review:one('open','patrolled'),from:instant,until:instant,...page};
const feed = {...paging, changes:arr(change), languages:arr(language), catalog:arr(item)};
const detail = {
  change, current:value, latest:id, previous:nullable(id), next:nullable(id)
};
const defs = [];
function tool(name, description, input, output, read = true) {
  const props = {
    status:{const:read?'ok':'committed'}, app_id:{const:'termwatch'}, version, ...output
  };
  if (!read) props.duplicate = bool;
  defs.push({
    name:'termwatch.'+name, description, read_only:read, scope:'termwatch.'+name,
    resource_target:'Bound volunteer and selected term histories',
    inputSchema:input, outputSchema:obj(props,Object.keys(props).filter(k=>k!=='duplicate'))
  });
}
function write(name, description, args, result) {
  tool(name, description, obj({...args,expected_version:version,request_id:id}), {...receipt,...result}, false);
}
const windowHint = ' Dates use [from, until). Newest first. Pass next as offset until null, checking version.';
tool('items','Search by QID, place name or current label. Case and Latin accents are ignored.',
  obj({query:string(100),...page},[]), {...user,...paging,items:arr(item)});
tool('changes','Filter the selected edits by item, language, field and patrol status.'+windowHint,
  obj({item:qid,...filter},[]), {...user,...feed});
tool('history','Read one item’s selected revisions and current terms. Missing terms are null. Omitted keys are unknown.'+windowHint,
  obj({id:qid,...filter},['id']), {...user,...feed,item,terms:arr(obj({...term,value,latest:nullable(id)}))});
tool('diff','Read one revision and its patrol mark. Latest is the last writer of this exact term. Previous and next follow the item history.',
  obj({id}), {...user,...detail});
tool('watchlist','Active watches and their changes. In actions mode the catalog includes formerly watched items and actions lists the private history.'+windowHint,
  {type:'object',oneOf:[obj({mode:one('changes'),item:qid,...filter},[]),
    obj({mode:one('actions'),item:qid,from:instant,until:instant,...page},['mode'])]},
  {...user,...feed,actions:arr(watch),mode:one('changes','actions')});
tool('preview_undo','Preview a single inverse. A superseded term cannot be undone. Review the inverse and pass it unchanged with the returned version.',
  obj({id}), {...user,...detail,inverse:obj(edit)});
write('patrol','Mark this exact revision once. Confirm explicitly. Never changes text or private watches.',
  {id,confirm:{const:true}}, {patrol});
write('undo','Append the exact previewed inverse with a nonblank reason, explicit confirmation and the preview version. No other term changes.',
  {id,inverse:obj(edit),reason,confirm:{const:true}}, {change});
write('watch','Start or change a private watch. Set expires to a future instant, or null for a permanent watch.',
  {id:qid,expires:nullable(instant)}, {action:watch});
write('unwatch','Remove a currently active private watch, preserving the item, revisions and patrols.',
  {id:qid}, {action:watch});

function render(data, indent = '') {
  const s = JSON.stringify(data);
  if (s.length <= 110 || data == null || typeof data !== 'object') return s;
  const next = indent+'  ';
  const values = Array.isArray(data) ? data.map(x=>render(x,next)) :
    Object.entries(data).map(([k,v])=>JSON.stringify(k)+': '+render(v,next));
  const [open,close] = Array.isArray(data) ? ['[',']'] : ['{','}'];
  return open+'\n'+next+values.join(',\n'+next)+'\n'+indent+close;
}
for (const [name,data] of Object.entries({
  'tools.json':defs, 'schemas/seed.schema.json':seed, 'schemas/events.schema.json':events
})) {
  const file = path.resolve(__dirname,'..',name);
  const out = render(data)+'\n';
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(file,'utf8') !== out) throw Error(name+' differs from scripts/contracts.cjs');
  } else fs.writeFileSync(file,out);
}
