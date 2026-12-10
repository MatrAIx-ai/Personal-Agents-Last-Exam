'use strict';
const {available,products}=require('./catalog.cjs');
const fields={usage:'occurred_at',charges:'at',notices:'at',passes:'start',receipts:'at',previews:'at',pending:'effective'};
function publicRecords(asOf){
  const rows=[];
  for(const [month,batch] of Object.entries(available(asOf))){
    for(const [kind,{observed_at,records}] of Object.entries(batch)){
      const add=(name,values,type=kind)=>rows.push({id:[month,type,name].join('/'),kind:type,name,observed_at,...values});
      if(kind==='rates'){
        for(const place of records.destinations)add(place,{
          call_cents_per_minute:records.included_calls.includes(place)?0:records.abroad_call_cents_per_minute,
          text_cents:records.text_cents
        });
      }else if(kind==='phones'){
        for(const [model,cents] of Object.entries(records))add(model,{cents},cents===null?'unpriced_models':'phone_prices');
      }else{
        for(const [tier,prices] of Object.entries(records))add(tier,prices);
      }
    }
  }
  return rows;
}
function synthetic(data){
  return {accounts:[{account_id:data.account_id,owner_person_id:data.owner_person_id}],lines:data.lines,
    pass_products:products,usage:data.usage,charges:data.charges,notices:data.notices,passes:data.passes,
    receipts:data.receipts,previews:data.previews,pending:data.pending?[data.pending]:[]};
}
function records(data){
  return [...Object.values(synthetic(data)).flat(),...publicRecords(data.settled_at)];
}
function report(data){
  const buckets={},totals={};
  const counted=(real,synthetic)=>({real,synthetic,real_share:real+synthetic?+(real/(real+synthetic)).toFixed(5):null});
  const add=(month,kind,real)=>{
    const bucket=buckets[month]??={};
    for(const obj of [bucket,totals]){
      const old=obj[kind]||counted(0,0);
      obj[kind]=counted(old.real+Number(real),old.synthetic+Number(!real));
    }
  };
  for(const [kind,rows] of Object.entries(synthetic(data))){
    for(const row of rows)add(row[fields[kind]]?.slice(0,7)||'undated',kind,false);
  }
  for(const row of publicRecords(data.settled_at))add(row.observed_at.slice(0,7),row.kind,true);
  function summarize(kinds){
    const sum=Object.values(kinds).reduce((a,k)=>counted(a.real+k.real,a.synthetic+k.synthetic),counted(0,0));
    return {total:sum,kinds};
  }
  const months={};
  for(const month of Object.keys(buckets).sort()){
    const values=buckets[month];
    for(const kind of ['plans','rates','phone_prices','unpriced_models','usage','charges','passes','receipts','notices']){
      values[kind]??=counted(0,0);
    }
    months[month]=summarize(values);
  }
  return {...summarize(totals),months};
}
module.exports={publicRecords,records,report,synthetic};
