'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const data=structuredClone(require('../fixtures/minimal.json'));
for(const item of data.obligations) {
  item.due_at=item.due_at.replace('2026-12','2027-01');
  if(item.id==='rent') item.amount_cents=184500;
  if(item.id==='payroll') item.amount_cents=182500;
}
data.accounts[2].name='Summit Brokerage';
data.accounts.push({...data.accounts[2],id:'horizon',name:'Horizon Investments',balance_cents:180000});
data.holdings.push({account_id:'horizon',instrument_id:'FUND2',quantity:8,cost_cents:48000});
const opening={checking:410000,savings:650000,investing:235000,horizon:178000};
const balances={...opening};
const months=Array.from({length:24},(_,i)=>new Date(Date.UTC(2025,i,1)).toISOString().slice(0,7));
data.transactions=[];
let seed=7201;
const random=n=>{seed=seed*16807%2147483647;return seed%n;};
for(const month of months) {
  const post=(day,description,amount,account_id='checking',other=null)=>{
    const id='statement-'+(data.transactions.length+1);
    const effects=[{account_id,amount_cents:amount}];
    if(other) effects.push({account_id:other,amount_cents:-amount});
    for(const e of effects) {
      balances[e.account_id]+=e.amount_cents;
      assert.ok(balances[e.account_id]>=0);
    }
    data.transactions.push({id,at:month+'-'+String(day).padStart(2,'0')+'T'+(16+random(7))+':00:00Z',
      kind:'history',description,effects,source_ref:'bank-'+id,status:'posted',opening_history:true});
  };
  post(1,'Cedar Grove rent',-184500);
  post(2+random(2),'Regional transit pass',-8600);
  post(4,'City Market groceries',-7800-random(6400));
  post(6,'Home internet',-6500);
  post(7+random(2),'Northwind payroll',182500);
  post(9,'Transfer to savings',-24000,'checking','savings');
  post(11+random(2),'Bay Electric',-5700-random(8300));
  post(14,'Summit cash contribution',-15000,'checking','investing');
  post(15+random(2),'Produce co-op',-5200-random(6900));
  post(18,'Mobile service',-4900);
  post(21+random(2),'Northwind payroll',182500);
  post(23,'Card statement payment',-42000-random(31000));
  post(25+random(2),'Horizon cash contribution',-12500,'checking','horizon');
  if(random(3)===1) post(27,'Summit fund distribution',475+random(800),'investing');
  post(28,'Savings interest',Math.round(balances.savings*0.002),'savings');
}
for(const account of data.accounts) account.balance_cents=balances[account.id];
const zone='America/Los_Angeles',local=new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
const json=v=>JSON.stringify(v,null,2)+'\n';
const write=(name,v)=>fs.writeFileSync(path.resolve(__dirname,'../fixtures/'+name+'.json'),json(v));
write('evaluation',data);
const ledger={},prices={};
for(const [collection,key,daily] of [[data.transactions,'at',ledger],[data.market_history,'as_of',prices]]) {
  for(const row of collection) {
    const day=local.format(new Date(row[key]));
    assert.ok(months.includes(day.slice(0,7)));
    (daily[day]??=[]).push(row.id);
  }
}
function counts(daily,month='') {
  const dates=Object.keys(daily).filter(d=>d.startsWith(month)).sort();
  return {records:dates.reduce((n,d)=>n+daily[d].length,0),dates:dates.length,first:dates[0],last:dates.at(-1)};
}
write('history',{source:'evaluation.json',sha256:crypto.createHash('sha256').update(json(data)).digest('hex'),
  zone,clock:'2027-01-01T00:00:00-08:00',seed:7201,opening,balances,synthetic_fraction:1,
  ledger:{field:'transactions.at',...counts(ledger)},prices:{field:'market_history.as_of',...counts(prices)},
  monthly:months.map(month=>({month,ledger:counts(ledger,month),prices:counts(prices,month)})),ledger_days:ledger,price_days:prices});
