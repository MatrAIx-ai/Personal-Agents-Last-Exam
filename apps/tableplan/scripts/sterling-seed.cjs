'use strict';
const {londonSlot,cutoff,londonTime}=require('../gui/public/basket.js');

function sterlingSeed(){
  const virtual_now='2026-06-08T11:00:00Z',at='2026-06-01T09:00:00Z';
  const data={account_id:'tableplan-maya',owner_person_id:'person-maya',merchant_id:'merchant-orchard-kitchen',
    service_area:'London',packages:[],windows:[],occasions:[],candidates:[],quotes:[],orders:[],invoices:[],
    notices:[],source_facts:[],addresses:[]};
  data.profile={first_name:'Maya',last_name:'Chen',email:'maya@example.test',additional_email:'',
    telephone:'020 7946 0123',mobile:'',locale:'en-GB',marketing:false};
  const districts=['EC2M','E14'];
  const shop={currency:'USD',minimum_cents:3500,districts,products:require('./orchard-menu.cjs').orchardMenu(districts)};
  data.packages=[{id:'market',versions:[{revision:1,at,definition:{
    name:'Orchard Kitchen',available:true,minimum_headcount:4,unit_price_cents:0,
    ingredients:[],contains:[],may_contain:[],declaration_status:'unknown',
    options:[{id:'standard',statement:'Shared kitchen. Ask about allergens before ordering.',surcharge_cents:0}],shop
  }}]}];
  for(let day=9;day<=17;day++){
    data.windows.push(...serviceWindows('2026-06-'+String(day).padStart(2,'0'),at));
  }
  return {data,virtual_now,binding:require('../fixtures/binding.json'),policies:require('../fixtures/policies.json')};
}
function serviceWindows(date,at,prefix='slot'){
  const windows=[];
  if(date==='2026-06-15')return windows; // Fictional kitchen closure.
  const deadline=cutoff(date);
  for(let minutes=480;minutes<=810;minutes+=30){
    const start=londonTime(date,minutes);
    if(!londonSlot(start).available)continue;
    windows.push({id:prefix+'-'+date+'-'+minutes,start,end:londonTime(date,minutes+30),
      capacity_meals:40,capacity_revision:1,terms:[{revision:1,at,definition:{
        booking_cutoff:deadline,change_cutoff:deadline,tax_rate_bps:0,delivery_fee_cents:0
      }}]});
  }
  return windows;
}
module.exports={sterlingSeed,serviceWindows,cutoff,londonTime};
