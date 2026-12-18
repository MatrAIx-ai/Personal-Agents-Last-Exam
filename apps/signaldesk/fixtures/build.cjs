'use strict';
const {historicalAccount}=require('./usage-history.cjs');
const baseline=require('./january-clock.json').initial_time;
const cutoff={'default':require('../registry.json').initial_time,'near-limit':'2026-01-17T22:00:00Z','year-end':'2026-12-31T18:00:00Z'};
function fixture(variant='ordinary'){
  const data=historicalAccount(cutoff[variant]||baseline);
  const pass={id:'pass-seeded',line_id:'line-02',product_id:'world',destination:'JP',remaining_mb:5000,cancelled:false};
  switch(variant){
    case 'default':case 'ordinary':case 'near-limit':case 'year-end':break;
    case 'pending':data.pending={id:'pending-seeded',plan_id:'basic',effective:'2026-02-01T00:00:00.000Z'};break;
    case 'scheduled':data.passes.push({...pass,start:'2026-01-03T00:00:00.000Z',end:'2026-01-10T00:00:00.000Z'});break;
    case 'active-expired':
      for(const [id,day] of [['old',10],['current',30]]){
        const start=new Date(Date.UTC(2025,11,day)).toISOString(),end=new Date(Date.UTC(2025,11,day+7)).toISOString();
        data.passes.push({...pass,id,start,end});data.charges.push({id:'activation-'+id,source:id,at:start,cents:2800,line_id:pass.line_id});
        data.notices.push({id:'notice-activation-'+id,at:start,source:'activation-'+id,text:'Pass activated',line_id:pass.line_id});
        if(end<=data.settled_at)data.notices.push({id:'expiry-'+id,at:end,source:id,text:'Pass expired',line_id:pass.line_id});
      }break;
    case 'member':data.role='member';data.actor_id='person-sam';break;
    default:throw Error('Unknown fixture '+variant);
  }
  if(['default','year-end'].includes(variant)){
    data.catalogue=require('../src/catalog.cjs').seedCatalogue(data.settled_at);
    data.accounts=[{id:data.account_id,owner_person_id:data.owner_person_id}];
    data.pass_products=structuredClone(require('../src/catalog.cjs').products);
  }
  return data;
}
module.exports={fixture};
if(require.main===module)console.log(JSON.stringify(fixture(process.argv[2]),null,2));
