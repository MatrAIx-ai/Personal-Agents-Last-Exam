'use strict';
// Synthetic replacement data for a small theatre. No changes or future inventory events in this seed.
function matinee() {
  const owner='rhea-castellan',account='seatline-rhea',card='card-rhea';
  const binding={people:[{person_id:owner,name:'Rhea Castellan'}],accounts:['seatline','mail'].map(app_id=>({
    app_id,account_id:app_id+'-rhea',owner_person_id:owner})),objects:{}};
  const timezone='America/Los_Angeles',venue_id='cedar-bay';
  const venue={id:venue_id,name:'Cedar Bay Playhouse',city:'Cedar Bay',address:'8 Harbour Lane',timezone,map_width:900,map_height:540};
  const seats=[];
  for(const row of ['D','E','F']) for(let number=1;number<=8;number++){
    const label=row+number;
    seats.push({id:label,label,row,number,section:'Orchestra',venue_id,
      aisle:[1,4,5,8].includes(number),block:number<=4?'left':'right',accessible:false,
      companion_for:null,view_restriction:null,x:80*number+(number>4?100:0),y:80*(row.charCodeAt(0)-67)});
  }
  function show(day,hour='14:00'){
    const past=!day,starts_at=past?'2026-12-19T18:00:00-08:00':'2027-06-'+day+'T'+hour+':00-07:00';
    const before=h=>new Date(Date.parse(starts_at)-h*3600000).toISOString();
    return {id:past?'concert':'jun'+day+(hour==='14:00'?'-matinee':'-evening'),venue_id,
      title:past?'Cedar Bay Winter Concert':'The Lantern Keeper',artist:'Cedar Bay Players',
      category:past?'Concert':'Theatre',description:'Live at Cedar Bay Playhouse',starts_at,doors_at:before(1),
      timezone,status:'scheduled',revision:1,map_asset_id:null,currency:'USD',minimum_age:0,extras:[],
      published_prices:[9000],source_url:'',collected_on:'authored',venue_notice:null,
      prices:[{section:'Orchestra',face_cents:9000,fee_cents:500}],
      policy:{hold_minutes:5,transfer_allowed:false,transfer_deadline:before(2),transfer_ttl_minutes:60,
        release_at:past?before(500):'2027-05-21T09:00:00-07:00',refund_allowed:true,
        refund_deadline:before(168),refund_mode:'whole_order',refund_fees:true}};
  }
  const prior=show(),created_at='2026-12-08T12:00:00-08:00';
  const data={account_id:account,owner_person_id:owner,currency:'USD',payment_ref:card,next_id:100,
    opening_balance_cents:0,balance_cents:0,eur_opening_balance_cents:0,eur_balance_cents:0,
    usd_opening_balance_cents:109500,usd_balance_cents:100000,venues:[venue],seats,
    shows:[prior,show(12),show(12,'19:30'),show(19),show(20),show(26),show(26,'19:30'),show(27)],
    recipients:[],mandates:[{id:'card-authority',person_id:owner,permissions:['purchase','refund'],
      max_total_cents:40000,currency:'USD',expires_at:'2027-07-01T00:00:00-07:00',revoked:false,source_ref:'owner-card-limit'}],
    holds:[],previews:[],transfers:[],refunds:[],admissions:[],credentials:[],inventory:[],history:[],
    orders:[{id:'dec-order',purchaser_account_id:account,show_id:prior.id,seat_ids:['D1'],created_at,
      currency:'USD',attendee_ages:[],extras:[],extras_cents:0,face_cents:9000,fees_cents:500,total_cents:9500,
      payment_ref:card,preview_id:null,show_revision:1,policy_snapshot:prior.policy,status:'purchased'}],
    tickets:[{id:'dec-ticket',order_id:'dec-order',show_id:prior.id,seat_id:'D1',holder_id:owner,status:'used',
      face_cents:9000,fee_cents:500,created_at,current_credential_id:null}],
    transactions:[{id:'dec-charge',order_id:'dec-order',refund_id:null,kind:'charge',currency:'USD',
      amount_cents:9500,payment_ref:card,at:created_at}],
    notices:[{id:'dec-confirmation',object_id:'dec-order',at:created_at,title:'Order confirmed · '+prior.title,
      text:'Cedar Bay Playhouse, December 19 at 6 PM. Order dec-order, Orchestra D1. Total $95.00.'}]};
  return {data,binding,virtual_now:'2027-05-23T12:00:00-07:00'};
}
module.exports=matinee;
if(require.main===module) console.log(JSON.stringify(matinee(),null,2));
