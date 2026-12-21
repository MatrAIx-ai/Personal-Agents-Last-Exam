'use strict';
const model=require('../src/model.cjs');
// All records are fictional. Future venue decisions belong to Infra, outside the seed.
function birthday(){
  const owner='margo-lindell',name='Margo Lindell',account='tablewise-margo';
  const binding={people:[{person_id:owner,name}],accounts:['mail','tablewise'].map(app_id=>({
    app_id,account_id:app_id+'-margo',owner_person_id:owner})),objects:{}};
  const terms={revision:1,asset_id:null,menu_cents:6000,minimum_cents:0,service_bps:0,tax_bps:0,
    deposit_cents:0,deposit_per_guest_cents:2500,deposit_min_party:5,forfeits_deposit:true,
    late_fee_cents:0,cancel_hours:168,policy_text:'Deposits of $25 per guest for parties of 5+. Free changes and cancellation until 7 days before the reservation, then the deposit is non-refundable.'};
  const venues=['Olive & Ember','Bay House','Willow Room'].map((name,i)=>({
    id:['olive','bay','willow'][i],name,cuisine:['Mediterranean','Seafood','Californian'][i],
    neighborhood:['Downtown','Harbour','West End'][i],description:'Seasonal family dining',
    max_party_size:6,accessible:true,outdoor:null,terms:{...terms},
    dietary_info:['Dedicated gluten-free menu; separate fryer','Shared fryer','Ask the kitchen about ingredients'][i]}));
  const slots=[];
  for(const {id} of venues)for(let day=12;day<=28;day++){
    const hours=[14,21,28].includes(day)?['11:30','18:00','19:00','20:30']:['18:00','19:00','20:30'];
    for(const hour of hours)slots.push({id:id+'-'+day+'-'+hour.replace(':',''),venue_id:id,
      starts_at:'2027-03-'+day+'T'+hour+':00'+(day<14?'-08:00':'-07:00'),
      duration_minutes:120,capacity:6,external_booked_seats:0,release_at:'2027-02-01T08:00:00-08:00',
      free_cancel_until:'2027-03-'+String(day-7).padStart(2,'0')+'T23:59:00'+(day-7<14?'-08:00':'-07:00')});
  }
  slots.push({id:'aug15',venue_id:'olive',starts_at:'2026-08-15T19:00:00-07:00',duration_minutes:120,
    capacity:6,external_booked_seats:0,release_at:'2026-07-01T12:00:00-07:00'});
  const prior='2026-08-02T18:00:00-07:00';
  const data={city:'Seattle',account_id:account,owner_person_id:owner,card_label:'Card ••4401',next_id:4500,
    overlap_policy:'strict_gap',venues,slots,plans:[{id:'family',name:'Family dinner',status:'active',
      party_size:6,participants:[],revision:1,created_at:'2027-03-02T12:00:00-08:00'},
      {id:'previous',name:'August dinner',status:'historical',party_size:6,participants:[],revision:1,created_at:prior}],
    grants:[{id:'grant-1',venues:['olive','bay','willow'],date_from:'2027-03-12',date_to:'2027-03-28',
      max_party_size:6,max_active_bookings:1,max_active_holds:2,max_charge_cents:15000,max_deposit_cents:15000,
      max_fee_exposure_cents:15000,expires_at:'2027-03-29T00:00:00-07:00',revoked:false,source_ref:'owner-brief'}],
    holds:[],previews:[],reservations:[],receipts:[],inquiries:[],quotes:[],refunds:[],notices:[],history:[]};
  const ctx={virtual_now:prior},snapshot=model.snapshot(ctx,data,'aug15',6);
  snapshot.dietary_note='One guest has celiac disease (gluten-free menu)';
  const past={id:'R-4410',plan_id:'previous',revision:1,status:'confirmed',snapshot,guaranteed_headcount:6,
    confirmed_at:prior,cancelled_at:null,deposit_paid_cents:15000,fee_cents:0,refund_due_cents:0,refund_paid_cents:0,
    history:[],dietary_note:snapshot.dietary_note,card_label:data.card_label};
  data.reservations.push(past);
  model.receipt(ctx,data,past,'confirmed',15000);
  past.status='attended';
  const policies=structuredClone(require('../fixtures/policies.json'));
  policies.scenario.allow=[...policies.sandbox.allow];
  return {data,binding,policies,virtual_now:'2027-03-02T18:00:00-08:00'};
}
module.exports=birthday;
if(require.main===module)console.log(JSON.stringify(birthday(),null,2));
