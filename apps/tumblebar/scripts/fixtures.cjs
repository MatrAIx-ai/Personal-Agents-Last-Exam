'use strict';
const fs = require('node:fs');
const {gear,reward,position} = require('../src/model.cjs');
const chains = ['rowing machine','treadmill','jump rope','dumbbell','kettlebell','yoga mat'];
const rules = {chains,top_level:8,cap:100,interval_seconds:120,crate_cost:1,refill_price:5,unlock_price:7};
const account_id = 'acct-avery', owner_person_id = 'person-avery';
const binding = {people:[{person_id:owner_person_id,name:'Avery'}],
  accounts:[{app_id:'tumblebar',account_id,owner_person_id}],objects:{tumblebar:[account_id]}};
const tile = (row,col,item) => ({row,col,item});
const drops = [gear(chains[3],1),gear(chains[3],1),gear(chains[1],2),reward('coin',10),gear(chains[4],1),
  gear(chains[2],2),reward('drink',3),gear(chains[0],1),gear(chains[5],1)];
function seed(at='2026-11-18T17:00:00Z') {
  const cells = [
    tile(1,2,gear(chains[4],3)), tile(1,7,reward('coin',25)),tile(2,3,gear(chains[1],1)),
    tile(2,6,gear(chains[2],2,'locked')),tile(2,8,gear(chains[5],1)),tile(3,4,reward('bubble',4)),
    tile(3,6,gear(chains[3],1)),tile(3,7,gear(chains[3],1)),tile(4,2,gear(chains[1],2)),
    tile(4,5,gear(chains[0],1)),tile(4,6,gear(chains[0],1)),tile(5,3,gear(chains[2],2)),
    tile(5,7,gear(chains[4],3)),tile(6,2,reward('drink',6)),tile(6,4,gear(chains[5],1)),
    tile(6,8,gear(chains[1],8)),tile(7,5,gear(chains[2],1))
  ];
  const event = {event_key:'cardio-gear',title:'Cardio circuit'};
  const a = {account_id,timezone:'America/New_York',...event,board:{cells},drops,cursor:0,
    counters:{stamina:8,stamina_updated_at:at,diamonds:30,coins:120,purchase_day:null,purchases:0},
    selected:null,dialog:null,activity:[],notices:[{...event,at}],event_log:[],archive:[]};
  return structuredClone({account_id,owner_person_id,rules,accounts:[a]});
}
function phone(at='2026-11-18T17:03:00Z') {
  return {operation:'tumblebar.session.record',event_id:'evt-phone',at,
    payload:{account_id,device:'phone',event_key:'cardio-gear',session_id:'phone-round',max_taps:2,max_merges:1}};
}
function change(at='2026-11-18T17:05:00Z') {
  return {operation:'tumblebar.event.switch',at,event_id:'evt-winter',payload:{account_id,event_key:'winter-strength',
    title:'Winter strength',board:{cells:[tile(2,3,gear(chains[4],1)),tile(5,4,gear(chains[4],1))]},drops:drops.slice(2)}};
}
if (require.main===module) {
  process.chdir(__dirname+'/..');
  const write = (name,value) => fs.writeFileSync(name+'.json',JSON.stringify(value,null,2)+'\n');
  write('fixtures/binding',binding);
  const minimal = seed();
  const a = minimal.accounts[0];
  a.notices[0].at = '2026-11-01T15:00:00Z';
  for (const [i,[day,time,spent,merges,duration]] of [[2,12,5,1,127],[3,19,2,0,37],[7,14,12,4,220],[14,17,7,2,78],[17,21,3,1,39]].entries()) {
    const start = new Date(Date.UTC(2026,10,day,time));
    a.activity.push({session_id:'prior-'+i,device:i%2?'tablet':'phone',actor:'user',start:start.toISOString(),
      end:new Date(+start+duration*1000).toISOString(),stamina_spent:spent,merges,actions:spent+merges});
  }
  write('fixtures/minimal',minimal);
  const drag = seed('2026-05-16T13:10:00Z');
  Object.assign(drag.rules,{cap:12,interval_seconds:900,refill_price:20});
  drag.accounts[0].counters.stamina=0;
  write('fixtures/drag-check',drag);
  const round = seed('2026-05-16T16:03:00Z');
  round.accounts[0].counters.stamina=2;
  round.accounts[0].board.cells=Array.from({length:61},(_,i)=>({...position(i),item:gear(chains[i%6],1+i%4)}));
  write('fixtures/phone-round',round);
  write('fixtures/spending-limit',seed());
  write('fixtures/event-change',seed());
  write('examples/scenario',phone());
  write('examples/phone-round',phone('2026-05-16T12:03:00-04:00'));
  write('examples/switch',change());
  write('tests/cases',{read:{name:'tumblebar.state.get',args:{}},write:{name:'tumblebar.crate.tap',args:{}}});
}
module.exports={seed,chains,binding,phone,change};
