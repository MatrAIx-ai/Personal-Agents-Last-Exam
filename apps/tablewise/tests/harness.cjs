'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime'),{prepare}=require(path.join(root,'prepare.cjs'));
function setup(t,{real=false,evaluation=false}={}){
  const p=prepare(path.resolve(__dirname,'..'));
  t.after(()=>p.cleanup());
  let state=p.model.create('tablewise','test','sandbox'),n=0;
  const version=()=>({epoch:state.epoch,revision:state.revision});
  const client={
    get state(){return state;},
    call(role,name,a={}){
      const out=p.model.execute(state,role,name,a);
      state=out.state;
      return out.result;
    },
    write(name,a={},request){
      return this.call('agent','tablewise.'+name,{...a,request_id:request||'test-'+ ++n,expected_version:version()});
    },
    event(operation,payload,event_id='event-'+ ++n){
      return this.call('infra','env.apply_event',{expected_version:version(),
        event:{event_id,at:state.virtual_now,operation:'dining.'+operation,payload}});
    },
    clock(to){
      return this.call('infra','env.advance_time',{expected_version:version(),virtual_now:to,request_id:'clock-'+ ++n});
    },
    load(data,virtual_now=state.virtual_now){
      return this.call('infra','env.load_seed',{data,virtual_now,expected_version:version(),request_id:'seed-'+ ++n});
    }
  };
  // Fee and race contracts use deliberately synthetic venues with exact prices.
  // The public directory never inherits a synthetic restaurant's payment terms.
  if(evaluation||!real){
    const seed=evaluation?require('../fixtures/evaluation.json'):require('../fixtures/contract.json');
    const clock=evaluation?require('../fixtures/evaluation-clock.json'):require('../fixtures/clock.json');
    const loaded=client.load(structuredClone(seed),clock.initial_time);
    assert.equal(loaded.status,'ready',loaded.message);
  }
  return client;
}
function committed(r){assert.equal(r.status,'committed',JSON.stringify(r));return r;}
function preview(f,slot='slot-1-28-19',party=2){const hold=committed(f.write('holds.create',{slot_id:slot,party_size:party,grant_id:'grant-1'})).hold;return committed(f.write('reservations.preview',{hold_id:hold.id,grant_id:'grant-1'})).preview;}
function book(f,slot,party){return committed(f.write('reservations.confirm',{preview_id:preview(f,slot,party).id}));}

module.exports={setup,committed,preview,book};
