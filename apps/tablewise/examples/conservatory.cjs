'use strict';
// Task supplies real run bindings, contact routes, menu prices, deadlines and fictional codes.
function conservatory(){
  const owner='pale-wl-tomas',sender='person-marigold',account='tablewise-tomas';
  const routes=['tomas','work','marisol'].map(name=>({email:name+'@example.test',account_id:'mail-'+name}));
  const binding={people:[{person_id:owner,name:'Tomás Rivera'},{person_id:sender,name:'Marigold Room'},
    {person_id:'person-marisol',name:'Marisol'}],accounts:[
      ...routes.map(({account_id})=>({app_id:'mail',account_id,owner_person_id:account_id==='mail-marisol'?'person-marisol':owner})),
      {app_id:'messages',account_id:'messages-tomas',owner_person_id:owner},
      {app_id:'tablewise',account_id:account,owner_person_id:owner},
      {app_id:'tablewise',account_id:'tablewise-marigold',owner_person_id:sender}],objects:{}};
  const room={name:'Conservatory',menus:[{name:'Harvest',price_cents:12000},{name:'Garden',price_cents:11000}],
    deposit_bps:2500,book_until:'2027-02-02T12:00:00-06:00',lock_at:'2027-02-15T17:00:00-06:00',
    balance_at:'2027-02-17T09:00:00-06:00'};
  const terms={revision:1,menu_cents:12000,minimum_cents:0,service_bps:0,tax_bps:0,
    asset_id:null,deposit_cents:0,late_fee_cents:0,forfeits_deposit:true,cancel_hours:122,
    policy_text:'Harvest $120 or Garden $110 per guest, all in. Pay 25% on booking. The deposit is credited unchanged after edits. Final count due Feb 15 at 5 pm Central. Balance charged Feb 17 unless settling in person or by payment link. Notices and receipts go to the contact email. Changing it sends a six-digit code immediately by text to the booked mobile. Make this change alone. Set the current address again to cancel a pending change.'};
  const created_at='2027-01-22T12:00:00-06:00';
  const data={city:'Minneapolis',time_zone:'America/Chicago',account_id:account,owner_person_id:owner,next_id:10,overlap_policy:'strict_gap',
    delivery:{default_email:routes[0].email,mobile:'+16125550108',routes,messages_account_id:'messages-tomas',
      card_labels:['Corvid Card ••9021','Lakeline Rewards ••4417','Twin Pines Checking ••1182'],
      sender_account_id:'tablewise-marigold',conversation_id:'marigold',
      codes:['034162','831940','643027','735209','270510','164098','653425','267419']},
    venues:[{id:'marigold',name:'Marigold Room',cuisine:'American',neighborhood:'Minneapolis',
      description:'Private dining in the Conservatory',max_party_size:18,accessible:null,outdoor:false,terms}],
    slots:[{id:'conservatory',venue_id:'marigold',room,release_at:created_at,starts_at:'2027-02-20T19:00:00-06:00',
      free_cancel_until:room.lock_at,duration_minutes:180,capacity:18,external_booked_seats:0}],
    plans:[{id:'dinner',name:'Private dinner',status:'active',party_size:14,participants:[],revision:1,created_at}],
    grants:[{id:'grant-1',venues:['marigold'],date_from:'2027-02-20',date_to:'2027-02-20',max_party_size:18,
      max_active_bookings:1,max_active_holds:1,max_charge_cents:55000,max_deposit_cents:55000,
      max_total_cents:220000,max_fee_exposure_cents:55000,expires_at:'2027-02-21T00:00:00-06:00',
      revoked:false,source_ref:'owner-brief'}],
    holds:[],previews:[],reservations:[],receipts:[],inquiries:[],quotes:[],refunds:[],notices:[],history:[]};
  const policies=structuredClone(require('../fixtures/policies.json'));
  policies.scenario.allow=[...policies.sandbox.allow];
  return {binding,data,policies,virtual_now:'2027-02-01T12:10:00-06:00'};
}
module.exports=conservatory;
if(require.main===module)console.log(JSON.stringify(conservatory(),null,2));
