'use strict';
// Project lists: saved items with quantities.
const u=require('./util.cjs'),c=require('./catalog.cjs'),r=require('./records.cjs');
const find=(d,id)=>d.lists.find(x=>x.list_id===id)||u.fail('list_not_found','No project list has the ID '+id+'.');
const view=(d,x,now)=>({...x,items:x.items.map(i=>{const p=c.product(d,i.sku);return {...i,name:p.name,brand:p.brand,photo:p.photo,...c.price(p,now)};})});
const get=(d,a,now)=>({items:(a.list_id?[find(d,a.list_id)]:d.lists).map(x=>view(d,x,now))});
function addItem(ctx,d,a){
  const now=ctx.virtual_now,p=c.product(d,a.sku);
  if(Boolean(a.list_id)===Boolean(a.list_name))u.fail('invalid_arguments','Give list_id for an existing list, or list_name to create one.');
  let x;if(a.list_id){x=find(d,a.list_id);r.check(x,a.list_version);}
  else{if(d.lists.some(y=>y.name.toLowerCase()===a.list_name.trim().toLowerCase()))u.fail('duplicate_list','A list with this name exists. Use its list_id.');
    x={list_id:r.take(d,'list'),account_id:d.account_id,name:a.list_name.trim(),items:[],created_at:now,provenance:'run',version:0,updated_at:now};d.lists.push(x);}
  const i=x.items.find(y=>y.sku===a.sku);if(i)i.qty=Math.min(999,i.qty+(a.qty||1));else x.items.push({sku:a.sku,qty:a.qty||1,added_at:now});
  r.touch(x,now);r.audit(ctx,d,'list.add',x.list_id,`${p.name} added to ${x.name}`);
  return {list_id:x.list_id,list:view(d,x,now)};
}
function removeItem(ctx,d,a){
  const x=find(d,a.list_id);r.check(x,a.list_version);
  if(!x.items.some(i=>i.sku===a.sku))u.fail('item_not_found','The list does not hold this SKU.');
  x.items=x.items.filter(i=>i.sku!==a.sku);r.touch(x,ctx.virtual_now);r.audit(ctx,d,'list.remove',x.list_id,a.sku);
  return {list_id:x.list_id,list:view(d,x,ctx.virtual_now)};
}
module.exports={get,addItem,removeItem};
