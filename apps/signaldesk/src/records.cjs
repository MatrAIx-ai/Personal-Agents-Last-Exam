'use strict';
const {seedCatalogue,products}=require('./catalog.cjs');
const fields={usage:'occurred_at',charges:'at',notices:'at',passes:'start',receipts:'at',previews:'at',pending:'effective'};
function synthetic(data){
  return {accounts:data.accounts||[{id:data.account_id,owner_person_id:data.owner_person_id}],lines:data.lines,
    pass_products:data.pass_products||products,usage:data.usage,charges:data.charges,notices:data.notices,passes:data.passes,
    receipts:data.receipts,previews:data.previews,pending:data.pending?[data.pending]:[]};
}
function records(data){
  return [...Object.values(synthetic(data)).flat(),...Object.values(data.catalogue||seedCatalogue(data.settled_at)).flat()];
}
function report(data){
  const buckets={},totals={};
  const counted=(real,synthetic,mixed=0)=>({real,mixed,synthetic,real_share:real+mixed+synthetic?+(real/(real+mixed+synthetic)).toFixed(5):null});
  const add=(month,kind,label)=>{
    const bucket=buckets[month]??={};
    for(const obj of [bucket,totals]){
      const old=obj[kind]||counted(0,0);
      obj[kind]=counted(old.real+Number(label==="real"),old.synthetic+Number(label==="synthetic"),old.mixed+Number(label==="mixed"));
    }
  };
  for(const [kind,rows] of Object.entries(synthetic(data))){
    for(const row of rows)add(row[fields[kind]]?.slice(0,7)||'undated',kind,'synthetic');
  }
  for(const [kind,rows] of Object.entries(data.catalogue||seedCatalogue(data.settled_at))){
    for(const row of rows)add(row.at.slice(0,7),kind,row.household||(kind==='phones'&&row.cents===null)?'mixed':'real');
  }
  function summarize(kinds){
    const sum=Object.values(kinds).reduce((a,k)=>counted(a.real+k.real,a.synthetic+k.synthetic,a.mixed+k.mixed),counted(0,0));
    return {total:sum,kinds};
  }
  const months={};
  for(const month of Object.keys(buckets).sort()){
    const values=buckets[month];
    for(const kind of ['plans','rates','phones','usage','charges','passes','receipts','notices']){
      values[kind]??=counted(0,0);
    }
    months[month]=summarize(values);
  }
  return {...summarize(totals),months};
}
module.exports={records,report,synthetic};
