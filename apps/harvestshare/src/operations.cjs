'use strict';
const c=require('./common.cjs');
function boxDetail(data,box){
  const share=c.find(data,'shares',box.share_id);
  const site=c.find(data,'pickup_sites',box.pickup_site_id);
  const items=box.items.map(id=>c.copy(c.find(data,'products',id)));
  return {...c.copy(box),cutoff_at:c.boxCutoff(box),share:c.copy(share),pickup_site:c.copy(site),item_details:items,
    items_total_cents:items.reduce((s,p)=>s+(p.sale_price_cents??p.price_cents),0)};
}
function nextBox(data,shareId,now){
  return data.boxes.filter(b=>b.share_id===shareId&&['planned','customised'].includes(b.status)&&Date.parse(b.pickup_date)>=Date.parse(now.slice(0,10)))
    .sort((a,b)=>a.pickup_date.localeCompare(b.pickup_date))[0]||null;
}
function handleTool(ctx,data,name,args){
  const reads={
    'harvestshare.shares.list':['shares','subscribed_at',r=>(!args.household_id||r.household_id===args.household_id)&&(!args.status||r.status===args.status)],
    'harvestshare.boxes.list':['boxes','pickup_date',r=>(!args.share_id||r.share_id===args.share_id)&&(!args.status||r.status===args.status)],
    'harvestshare.pickup_sites.list':['pickup_sites','opened_at',null],
    'harvestshare.credits.list':['credits','issued_at',r=>(!args.household_id||r.household_id===args.household_id)&&(!args.status||r.status===args.status)],
    'harvestshare.products.list':['products','listed_at',r=>(!args.category_id||r.category_id===args.category_id)&&
      (args.featured===undefined||r.featured===args.featured)&&
      (!args.query||(r.name+' '+r.producer+' '+r.subcategory).toLowerCase().includes(args.query.toLowerCase()))],
    'harvestshare.addons.list':['products','listed_at',r=>!['cat-produce','cat-fruit','cat-vegetables','cat-herbs-aromatics'].includes(r.category_id)&&(!args.category_id||r.category_id===args.category_id)],
    'harvestshare.addon_orders.list':['addon_orders','ordered_at',r=>(!args.household_id||r.household_id===args.household_id)&&(!args.status||r.status===args.status)],
    'harvestshare.categories.list':['categories','listed_at',r=>args.level===undefined||r.level===args.level],
    'harvestshare.share_options.list':['share_options','listed_at',null],
  };
  if(reads[name]){const [coll,date,filter]=reads[name];return {data,result:c.list(data,coll,date,args,filter)};}
  if(name==='harvestshare.boxes.get')return {data,result:{item:boxDetail(data,c.find(data,'boxes',args.id))}};
  if(name==='harvestshare.households.get')return {data,result:{item:c.copy(c.find(data,'households',args.id))}};
  let item;
  if(name==='harvestshare.shares.subscribe'){
    const option=c.find(data,'share_options',args.option_id);
    const site=c.find(data,'pickup_sites',args.pickup_site_id);
    if(site.assigned_count>=site.capacity)c.fail('site_full','Pickup site '+site.id+' is full; the subscription was not created.');
    let household=args.household_id?c.find(data,'households',args.household_id):null;
    if(!household){
      if(!args.household_name)c.fail('invalid_arguments','household_id or household_name is required.');
      household=c.create(ctx,data,'households','household',{name:args.household_name,person_id:null,
        pickup_site_id:site.id,dislikes:args.dislikes||[],joined_at:ctx.virtual_now});
    }
    if(args.renews_share_id)c.find(data,'shares',args.renews_share_id);
    site.assigned_count+=1;
    item=c.create(ctx,data,'shares','share',{household_id:household.id,option_id:option.id,size:option.size,
      status:'active',subscribed_at:ctx.virtual_now,pickup_site_id:site.id,frequency:option.frequency,
      price_cents:option.price_cents,agreement_asset_id:null,renews_share_id:args.renews_share_id||null});
    if(args.renews_share_id){
      const old=c.find(data,'shares',args.renews_share_id);old.status='renewed';c.stamp(ctx,old,'renewed');
      c.notify(ctx,data,'share',item,'renewed','Your HarvestShare share is renewed',
        'Share '+item.id+' ('+option.name+') renews '+old.id+' at pickup site '+site.name+'.');
    }
  }else if(name==='harvestshare.shares.update_size'){
    item=c.find(data,'shares',args.id);
    if(!['active','held'].includes(item.status))c.fail('invalid_state','Only an active or held share can change size.');
    const option=c.find(data,'share_options',args.option_id);
    item.option_id=option.id;item.size=option.size;item.price_cents=option.price_cents;item.frequency=option.frequency;
    c.stamp(ctx,item,'size_updated');
  }else if(name==='harvestshare.shares.hold'||name==='harvestshare.shares.donate'){
    const share=c.find(data,'shares',args.id);
    if(!['active','held'].includes(share.status))c.fail('invalid_state','Only an active share can hold or donate a box.');
    item=args.box_id?c.find(data,'boxes',args.box_id):nextBox(data,share.id,ctx.virtual_now);
    if(!item||item.share_id!==share.id)c.fail('not_found','No upcoming box for this share.');
    if(!['planned','customised'].includes(item.status))c.fail('invalid_state','Box '+item.id+' is '+item.status+' and cannot be held or donated.');
    c.requireBeforeCutoff(ctx,item,name.endsWith('hold')?'Vacation hold':'Donation');
    if(name.endsWith('hold')){
      item.status='held';share.status='held';c.stamp(ctx,item,'held');c.stamp(ctx,share,'held');
      c.notify(ctx,data,'box',item,'held','Your HarvestShare hold is confirmed',
        'Box '+item.id+' for pickup on '+item.pickup_date+' is on vacation hold. No box will be packed for that week.');
    }else{
      item.status='donated';c.stamp(ctx,item,'donated');
      c.notify(ctx,data,'box',item,'donated','Your HarvestShare box will be donated',
        'Box '+item.id+' for pickup on '+item.pickup_date+' will be donated instead of collected.');
    }
    return {data,result:{id:item.id,share_id:share.id,record_status:item.status}};
  }else if(name==='harvestshare.shares.cancel'){
    item=c.find(data,'shares',args.id);
    if(item.status==='cancelled')c.fail('invalid_state','Share is already cancelled.');
    const site=c.maybe(data,'pickup_sites',item.pickup_site_id);
    if(site&&site.assigned_count>0)site.assigned_count-=1;
    item.status='cancelled';c.stamp(ctx,item,'cancelled');
  }else if(name==='harvestshare.boxes.swap'){
    item=c.find(data,'boxes',args.box_id);
    if(!['planned','customised'].includes(item.status))c.fail('invalid_state','Box '+item.id+' is '+item.status+' and cannot be customised.');
    c.requireBeforeCutoff(ctx,item,'Swap');
    const remove=c.find(data,'products',args.remove_product_id);
    const add=c.find(data,'products',args.add_product_id);
    if(!item.items.includes(remove.id))c.fail('invalid_arguments','Box '+item.id+' does not contain '+remove.id+'.');
    if(item.items.includes(add.id))c.fail('invalid_arguments','Box '+item.id+' already contains '+add.id+'.');
    if(add.stock<=0)c.fail('out_of_stock','Swap refused: '+add.name+' is out of stock; the original box stands.');
    item.items=item.items.map(id=>id===remove.id?add.id:id);
    remove.stock+=1;add.stock-=1;
    item.status='customised';
    item.swap_fee_cents=(item.swap_fee_cents||0)+Math.max(0,(add.sale_price_cents??add.price_cents)-(remove.sale_price_cents??remove.price_cents));
    c.stamp(ctx,item,'swapped');
    return {data,result:{id:item.id,record_status:item.status,items:[...item.items],swap_fee_cents:item.swap_fee_cents}};
  }else if(name==='harvestshare.addons.order'){
    const product=c.find(data,'products',args.product_id);
    const household=c.find(data,'households',args.household_id);
    const box=args.box_id?c.find(data,'boxes',args.box_id):null;
    if(box)c.requireBeforeCutoff(ctx,box,'Add-on order');
    const quantity=args.quantity||1;
    if(product.stock<quantity)c.fail('out_of_stock','Add-on refused: '+product.name+' has '+product.stock+' in stock.');
    const price=product.sale_price_cents??product.price_cents;
    let creditApplied=0;
    if(args.use_credit){
      let remaining=price*quantity;
      const credits=data.credits.filter(cr=>cr.household_id===household.id&&cr.status==='issued'&&Date.parse(cr.expires_at)>=Date.parse(ctx.virtual_now))
        .sort((a,b)=>a.expires_at.localeCompare(b.expires_at));
      for(const cr of credits){
        if(remaining<=0)break;
        const available=cr.amount_cents-(cr.applied_cents||0);
        const use=Math.min(available,remaining);
        cr.applied_cents=(cr.applied_cents||0)+use;
        if(cr.applied_cents>=cr.amount_cents)cr.status='applied';
        c.stamp(ctx,cr,'applied');creditApplied+=use;remaining-=use;
      }
    }
    product.stock-=quantity;
    item=c.create(ctx,data,'addon_orders','addon',{household_id:household.id,product_id:product.id,
      box_id:box?box.id:null,ordered_at:ctx.virtual_now,status:'ordered',quantity,price_cents:price,
      credit_applied_cents:creditApplied});
    return {data,result:{id:item.id,record_status:item.status,credit_applied_cents:creditApplied,
      amount_due_cents:price*quantity-creditApplied}};
  }else if(name==='harvestshare.addons.cancel'){
    item=c.find(data,'addon_orders',args.id);
    if(item.status!=='ordered')c.fail('invalid_state','Only an ordered add-on can be cancelled; a fulfilled add-on stands.');
    const product=c.find(data,'products',item.product_id);product.stock+=item.quantity;
    if(item.credit_applied_cents>0){
      c.create(ctx,data,'credits','credit',{household_id:item.household_id,box_id:item.box_id,
        issued_at:ctx.virtual_now,expires_at:new Date(Date.parse(ctx.virtual_now)+90*86400000).toISOString(),
        amount_cents:item.credit_applied_cents,applied_cents:0,status:'issued',reason:'addon_cancelled',statement_asset_id:null});
    }
    item.status='cancelled';c.stamp(ctx,item,'cancelled');
  }else if(name==='harvestshare.pickup.change_site'){
    const share=c.find(data,'shares',args.share_id);
    const to=c.find(data,'pickup_sites',args.to_site_id);
    const from=c.find(data,'pickup_sites',share.pickup_site_id);
    if(to.id===from.id)c.fail('invalid_arguments','Share already collects from '+to.id+'.');
    const box=nextBox(data,share.id,ctx.virtual_now);
    if(box)c.requireBeforeCutoff(ctx,box,'Pickup-site change');
    if(to.assigned_count>=to.capacity)c.fail('site_full','Pickup-site change refused: '+to.name+' is full; the share keeps '+from.name+'.');
    from.assigned_count=Math.max(0,from.assigned_count-1);to.assigned_count+=1;
    share.pickup_site_id=to.id;c.stamp(ctx,share,'pickup_changed');
    const household=c.maybe(data,'households',share.household_id);
    if(household)household.pickup_site_id=to.id;
    for(const b of data.boxes)if(b.share_id===share.id&&['planned','customised'].includes(b.status))b.pickup_site_id=to.id;
    c.notify(ctx,data,'share',share,'pickup_changed','Your HarvestShare pickup site changed',
      'Share '+share.id+' now collects from '+to.name+' ('+to.day+') instead of '+from.name+'.');
    return {data,result:{id:share.id,from_site_id:from.id,to_site_id:to.id}};
  }else c.fail('unknown_tool','Unknown HarvestShare operation.');
  return {data,result:{id:item.id,record_status:item.status}};
}
module.exports={handleTool,boxDetail};
