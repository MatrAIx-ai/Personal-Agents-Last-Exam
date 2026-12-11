'use strict';
// Shared helpers for every area: the base modules (zone, errors, money, ids), the clock, acted_by and App history,
// lookups that refuse with not_found, the timeline projection, small view helpers and the runtime's JSON Schema subset.
// No persistence, authentication or platform runtime lives here.
const path = require('node:path');
const zone = require('./zone.cjs');
const errors = require('./errors.cjs');
const money = require('./money.cjs');
const ids = require('./ids.cjs');
const {fail} = errors;
const APP = 'mochadillo';
const PREFIX = APP + '.';
const PACKAGE_DIR = path.resolve(__dirname, '..');

// ---- clock -----------------------------------------------------------------------------------------------------------
const now = ctx => zone.parse(ctx.virtual_now);
const nowIso = ctx => zone.iso(zone.parse(ctx.virtual_now));
// Every stored instant carries the local offset (-07:00 / -06:00), as the proposal's examples do.
const stamp = value => zone.iso(zone.parse(value));

// ---- acted_by and App history (DESIGN.md section 2 "Who acted") ------------------------------------------------------
const toolActor = requestId => ({via:'tool', request_id:requestId});
const eventActor = (eventId, actor) => ({via:'event', event_id:eventId, actor});
// trigger is {request_id} (a tool write) or {event_id} (an event); a snapshot projection passes {event_id: null}.
function ruleActor(rule, trigger = {}) {
  return trigger.request_id !== undefined ? {via:'rule', rule, request_id:trigger.request_id} : {via:'rule', rule, event_id:trigger.event_id === undefined ? null : trigger.event_id};
}
// Appends {at, action, acted_by, detail} to target.history (target is a record with history, or data for the top-level
// history). Entries stay chronological: an entry goes after every entry at or before its instant.
function record(target, at, action, actedBy, detail = null) {
  if (!target || !Array.isArray(target.history)) throw new Error('record(): the target has no history.');
  if (!actedBy || !actedBy.via) throw new Error('record(): acted_by is required.');
  const entry = {at:stamp(at), action, acted_by:{...actedBy}, detail:detail === undefined ? null : detail};
  const t = zone.parse(entry.at), list = target.history;
  let i = list.length;
  while (i > 0 && zone.parse(list[i - 1].at) > t) i--;
  list.splice(i, 0, entry);
  return entry;
}
// Tool views never show acted_by: kind is the action, event_id is set for event-caused entries only.
const timeline = history => history.map(h => ({at:h.at, kind:h.action, event_id:h.acted_by && h.acted_by.via === 'event' ? h.acted_by.event_id : null,
  detail:h.detail === undefined ? null : h.detail}));

// ---- lookups ---------------------------------------------------------------------------------------------------------
const find = (list, key, id) => list.find(x => x[key] === id) || null;
function byId(list, key, id, what) {
  const found = find(list, key, id);
  if (!found) fail('not_found', 'There is no ' + what + ' ' + id + ' in this account.');
  return found;
}
const store = (data, id) => byId(data.stores, 'store_id', id, 'store');
const item = (data, id) => byId(data.menu.items, 'item_id', id, 'menu item');
const option = (data, id) => byId(data.menu.options, 'option_id', id, 'option');
const ingredient = (data, id) => byId(data.menu.ingredients, 'ingredient_id', id, 'ingredient');
const order = (data, id) => byId(data.orders, 'order_id', id, 'order');
const orderLine = (o, lineId) => byId(o.lines, 'line_id', lineId, 'line in order ' + o.order_id + ':');
const cartLine = (data, id) => byId(data.cart.lines, 'line_id', id, 'cart line');
const giftCard = (data, id) => byId(data.gift_cards, 'gift_card_id', id, 'gift card');
const egift = (data, id) => byId(data.egifts, 'egift_id', id, 'eGift');
const offer = (data, id) => byId(data.offers, 'offer_id', id, 'offer');
const credit = (data, id) => byId(data.credits, 'credit_id', id, 'credit');
const purchase = (data, id) => byId(data.purchases, 'purchase_id', id, 'register purchase');
const lot = (data, id) => byId(data.lots, 'lot_id', id, 'points lot');
// A deleted saved order is a tombstone: hidden from views and lookups.
function savedOrder(data, id) {
  const s = data.saved.find(x => x.saved_id === id && x.deleted_at === null);
  if (!s) fail('not_found', 'There is no saved order ' + id + ' in this account.');
  return s;
}

// ---- small view helpers ------------------------------------------------------------------------------------------------
const storeRef = (data, storeId) => ({store_id:storeId, name:store(data, storeId).name});
const itemName = (data, id) => (find(data.menu.items, 'item_id', id) || {name:id}).name;
const optionLines = (data, options) => options.map(o => ({option_id:o.option_id, name:(find(data.menu.options, 'option_id', o.option_id) || {name:o.option_id}).name, qty:o.qty}));
// Last four digits behind a tender or refund target: the stored card's, or the gift card's.
const tenderLast4 = (data, t) => (t.kind === 'gift_card' ? giftCard(data, t.gift_card_id).last4 : data.stored_card.last4);

// Optional host diagnostics; never changes results or throws.
function log(ctx, step, details = {}) {
  try {if (ctx && typeof ctx.log === 'function') ctx.log(step, details);} catch {}
}

// ---- JSON Schema subset ------------------------------------------------------------------------------------------------
// The block between the markers is runtime/contracts/schema-validator.cjs verbatim (scripts/build.cjs --check compares it
// with that file whenever it is reachable). The App needs it for user.acted; tests/harness.cjs and scripts/build.cjs use
// it from app:verify's package copy, which has no runtime/ directory.
const {compile} = (() => {
// >>> runtime/contracts/schema-validator.cjs
const fs=require('node:fs'),path=require('node:path');
const keywords=new Set(['$schema','$id','$ref','$defs','title','description','default','examples','type','properties','required','additionalProperties','items','minItems','maxItems','uniqueItems','minLength','maxLength','pattern','minimum','maximum','enum','const','anyOf','oneOf','format']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function compile(schema,base){
 const boundary=fs.realpathSync(base),cache=new Map();
 function ref(key,doc,dir){
  const [file,fragment]=key.split('#');let target=doc,next=dir;
  if(file){if(/^[a-z]+:/i.test(file)||path.isAbsolute(file))throw new Error('Remote / absolute schema refs are unsupported');
   const f=fs.realpathSync(path.resolve(dir,file));if(f!==boundary&&!f.startsWith(boundary+path.sep))throw new Error('Schema ref escapes package');
   if(!cache.has(f))cache.set(f,JSON.parse(fs.readFileSync(f,'utf8')));target=cache.get(f);next=path.dirname(f);}
  const root=target;
  if(fragment){if(!fragment.startsWith('/'))throw new Error('Only JSON Pointer refs supported');for(const part of fragment.slice(1).split('/'))target=target?.[part.replace(/~1/g,'/').replace(/~0/g,'~')];}
  if(target===undefined)throw new Error('Unknown schema ref '+key);return [target,root,next];
 }
 const seen=new Set();
 function inspect(s,doc=s,dir=boundary){
  if(typeof s==='boolean')return;if(!object(s))throw new Error('Invalid schema');if(seen.has(s))return;seen.add(s);
  for(const k of Object.keys(s))if(!keywords.has(k))throw new Error('Unsupported JSON Schema keyword '+k);
  if(s.properties!==undefined&&!object(s.properties)||s.$defs!==undefined&&!object(s.$defs))throw new Error('Schema properties / definitions must be objects');
  if(s.required!==undefined&&(!Array.isArray(s.required)||!s.required.every(x=>typeof x==='string')||new Set(s.required).size!==s.required.length))throw new Error('Invalid required keyword');
  if(s.enum!==undefined&&(!Array.isArray(s.enum)||!s.enum.length))throw new Error('Invalid enum');
  for(const k of ['minItems','maxItems','minLength','maxLength'])if(s[k]!==undefined&&(!Number.isInteger(s[k])||s[k]<0))throw new Error('Invalid schema bound '+k);
  for(const k of ['minimum','maximum'])if(s[k]!==undefined&&(typeof s[k]!=='number'||!Number.isFinite(s[k])))throw new Error('Invalid numeric bound');
  for(const k of ['anyOf','oneOf'])if(s[k]!==undefined&&(!Array.isArray(s[k])||!s[k].length))throw new Error('Invalid schema alternatives');
  if(s.$ref!==undefined&&typeof s.$ref!=='string'||s.pattern!==undefined&&typeof s.pattern!=='string'||s.uniqueItems!==undefined&&typeof s.uniqueItems!=='boolean')throw new Error('Invalid schema keyword value');
  if(s.additionalProperties!==undefined&&typeof s.additionalProperties!=='boolean'&&!object(s.additionalProperties))throw new Error('Invalid additionalProperties');
  if(s.format&&s.format!=='date-time')throw new Error('Unsupported format '+s.format);
  if(s.type&&!['object','array','string','integer','number','boolean','null'].includes(s.type))throw new Error('Unsupported schema type');
  if(s.pattern)new RegExp(s.pattern);
  if(s.$ref)inspect(...ref(s.$ref,doc,dir));
  for(const v of Object.values(s.properties||{}))inspect(v,doc,dir);
  for(const v of Object.values(s.$defs||{}))inspect(v,doc,dir);
  if(s.items!==undefined)inspect(s.items,doc,dir);if(object(s.additionalProperties))inspect(s.additionalProperties,doc,dir);
  for(const k of ['anyOf','oneOf'])for(const v of s[k]||[])inspect(v,doc,dir);
 }
 function date(v){const m=v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/);return !!m&&+m[2]>=1&&+m[2]<=12&&+m[3]>=1&&+m[3]<=new Date(Date.UTC(+m[1],+m[2],0)).getUTCDate()&&+m[4]<24&&+m[5]<60&&+m[6]<60&&Number.isFinite(Date.parse(v));}
 function valid(v,s,doc=s,dir=boundary,depth=0){
  if(depth>80)return false;if(typeof s==='boolean')return s;
  if(s.$ref&&!valid(v,...ref(s.$ref,doc,dir),depth+1))return false;
  if(s.enum&&!s.enum.some(x=>JSON.stringify(x)===JSON.stringify(v)))return false;
  if(Object.hasOwn(s,'const')&&JSON.stringify(v)!==JSON.stringify(s.const))return false;
  if(s.anyOf&&!s.anyOf.some(t=>valid(v,t,doc,dir,depth+1)))return false;
  if(s.oneOf&&s.oneOf.filter(t=>valid(v,t,doc,dir,depth+1)).length!==1)return false;
  if(s.type&&!({object:object(v),array:Array.isArray(v),string:typeof v==='string',integer:Number.isInteger(v),number:typeof v==='number'&&Number.isFinite(v),boolean:typeof v==='boolean',null:v===null})[s.type])return false;
  if(object(v)){
   if((s.required||[]).some(k=>!Object.hasOwn(v,k)))return false;
   for(const [k,x] of Object.entries(v)){if(Object.hasOwn(s.properties||{},k)){if(!valid(x,s.properties[k],doc,dir,depth+1))return false;}
    else if(s.additionalProperties===false)return false;else if(object(s.additionalProperties)&&!valid(x,s.additionalProperties,doc,dir,depth+1))return false;}
  }
  if(Array.isArray(v)){if(s.minItems!==undefined&&v.length<s.minItems||s.maxItems!==undefined&&v.length>s.maxItems)return false;if(s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)return false;if(s.items&&!v.every(x=>valid(x,s.items,doc,dir,depth+1)))return false;}
  if(typeof v==='string'){if(s.minLength!==undefined&&v.length<s.minLength||s.maxLength!==undefined&&v.length>s.maxLength)return false;if(s.pattern&&!new RegExp(s.pattern).test(v))return false;if(s.format==='date-time'&&!date(v))return false;}
  if(typeof v==='number'&&(s.minimum!==undefined&&v<s.minimum||s.maximum!==undefined&&v>s.maximum))return false;
  return true;
 }
 inspect(schema);return value=>valid(value,schema);
}
// <<< runtime/contracts/schema-validator.cjs
  return {compile};
})();

module.exports = {
  APP, PREFIX, PACKAGE_DIR, zone, errors, money, ids,
  ...zone, ...errors, ...money, ...ids,
  now, nowIso, stamp, toolActor, eventActor, ruleActor, record, timeline,
  find, byId, store, item, option, ingredient, order, orderLine, cartLine, giftCard, egift, offer, credit, purchase, lot, savedOrder,
  storeRef, itemName, optionLines, tenderLast4, log, compile
};
