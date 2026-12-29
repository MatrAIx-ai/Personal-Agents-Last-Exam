'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {setup,committed}=require('./harness.cjs');

test('private inquiries preserve schedule, flexibility and occasion independently',t=>{
  const f=setup(t);
  const request={venue_id:'venue-2',party_size:7,menu_request:'Nut-free menu?',date:'2026-11-28',time:'19:00',flexible:true,occasion:'Reunion'};
  const first=committed(f.write('inquiries.create',request)).inquiry;
  assert.equal(first.flexible,true);
  assert.notEqual(committed(f.write('inquiries.create',{...request,time:'17:00'})).inquiry.id,first.id);
  assert.equal(f.write('inquiries.create',{...request,time:'25:00'}).status,'invalid_inquiry');
  assert.equal(f.write('inquiries.create',{...request,party_size:2,venue_id:'venue-1'}).status,'invalid_party');
});
test('private dining contacts survive readback. A partial or invalid contact never submits',t=>{
  const f=setup(t);
  const request={venue_id:'venue-2',party_size:8,menu_request:'Please send the banquet menu.',
    room_name:'Garden room',date:'2026-11-29',time:'18:30',occasion:'Reunion',flexible:false};
  const contact={first_name:'Maya',last_name:'Chen',contact_email:'maya@example.test',
    phone:'+1 (213) 555-0130',company:'Example Co'};
  assert.equal(f.write('inquiries.create',{...request,phone:contact.phone}).status,'invalid_inquiry');
  assert.equal(f.write('inquiries.create',{...request,...contact,phone:'123abc'}).status,'invalid_inquiry');
  assert.notEqual(f.write('inquiries.create',{...request,...contact,contact_email:'maya'}).status,'committed');
  assert.equal(f.state.data.inquiries.length,0);
  const input={...request,...contact},first=committed(f.write('inquiries.create',input)).inquiry;
  assert.equal(committed(f.write('inquiries.create',input)).inquiry.id,first.id);
  const read=f.call('agent','tablewise.inquiries.get',{id:first.id});
  for(const [key,value] of Object.entries(input))assert.equal(read.inquiry[key],value);
  assert.equal(f.state.data.reservations.length,0);
});
test('reserved tables do not expose guest tracking or auxiliary room bookings',t=>{
  const f=setup(t),data=structuredClone(f.state.data);
  data.slots[0].quiet_spaces=[];
  assert.notEqual(f.load(data).status,'ready');
  for(const operation of ['room_visit','attendance_closed','space_closed']){
    assert.notEqual(f.event(operation,{source_ref:'host'}).status,'committed');
  }
});
