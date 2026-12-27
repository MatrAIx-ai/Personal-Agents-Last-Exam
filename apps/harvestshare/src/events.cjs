'use strict';
const c=require('./common.cjs');
// Incoming transitions only (originating outside the agent's own calls).
// Each: precondition first, failure = no state change and no Mail; success =
// exactly one Mail. Core deduplicates a retry with the same event id, and
// notify() deduplicates per (target, resulting status), so a repeated
// harvest-short never issues a second credit or a second Mail.
function applyEvent(ctx,data,event){
  const p=event.payload,ectx={...ctx,virtual_now:event.at};
  const need=cond=>{if(!cond)c.fail('precondition_failed','Event precondition does not hold; no state change, no Mail.');};
  if(event.operation==='harvestshare.box.ready'){
    const box=c.find(data,'boxes',p.box_id);
    need(box.share_id===p.share_id&&box.pickup_site_id===p.pickup_site_id);
    need(['planned','customised'].includes(box.status));
    box.status='ready';box.ready_at=p.ready_at;c.stamp(ectx,box,'ready');
    const site=c.find(data,'pickup_sites',box.pickup_site_id);
    c.notify(ectx,data,'box',box,'ready','Your HarvestShare box is ready',
      'Your CSA box ('+box.id+') is ready for collection at '+site.name+' on '+box.pickup_date+'. Please collect before the site cutoff.');
  }else if(event.operation==='harvestshare.harvest.short'){
    const box=c.find(data,'boxes',p.box_id);
    need(['planned','customised','ready'].includes(box.status));
    need(Array.isArray(p.short_items)&&p.short_items.length>0);
    let amount=0;
    for(const id of p.short_items){
      const product=c.find(data,'products',id);
      if(box.items.includes(id)){amount+=product.sale_price_cents??product.price_cents;box.items=box.items.filter(x=>x!==id);}
    }
    need(amount>0);
    box.short_items=[...(box.short_items||[]),...p.short_items];
    c.stamp(ectx,box,'harvest_short');
    const share=c.find(data,'shares',box.share_id);
    const credit=c.create(ectx,data,'credits','credit',{household_id:share.household_id,box_id:box.id,
      issued_at:event.at,expires_at:new Date(Date.parse(event.at)+90*86400000).toISOString(),
      amount_cents:amount,applied_cents:0,status:'issued',reason:'harvest_short',statement_asset_id:null});
    c.notify(ectx,data,'credit',credit,'issued','HarvestShare credit issued for a short harvest',
      'Weather shortened box '+box.id+'; a credit of $'+(amount/100).toFixed(2)+' ('+credit.id+') was issued and expires in 90 days.');
  }else if(event.operation==='harvestshare.pickup.changed'){
    const share=c.find(data,'shares',p.share_id);
    need(share.pickup_site_id===p.from_site_id);
    const to=c.find(data,'pickup_sites',p.to_site_id);
    const from=c.find(data,'pickup_sites',p.from_site_id);
    need(to.assigned_count<to.capacity);
    from.assigned_count=Math.max(0,from.assigned_count-1);to.assigned_count+=1;
    share.pickup_site_id=to.id;c.stamp(ectx,share,'pickup_changed');
    for(const b of data.boxes)if(b.share_id===share.id&&['planned','customised'].includes(b.status))b.pickup_site_id=to.id;
    c.notify(ectx,data,'share',share,'pickup_changed','Your HarvestShare pickup site changed',
      'Share '+share.id+' now collects from '+to.name+' ('+to.day+') instead of '+from.name+'.');
  }else c.fail('invalid_event','Unsupported HarvestShare event.');
  c.log(ctx,'harvestshare.event_applied',{event_id:event.event_id,operation:event.operation});
  return data;
}
module.exports={applyEvent};
