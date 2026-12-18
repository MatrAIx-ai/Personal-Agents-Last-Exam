'use strict';
const plugin=require('../plugin.cjs');
const CONFIRM_SOURCE=require('../src/confirm-control.cjs');
let data=structuredClone(require('../fixtures/minimal.json'));
const ctx={app_id:'vowplan',virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
let out=plugin.handleTool(ctx,data,'vowplan.venues.hold',{venue_id:'venue-001'});out=plugin.handleTool(ctx,out.data,'vowplan.venues.prepare_confirmation',{venue_id:'venue-001'});
const pc=out.result.item;
out=plugin.handleTool(ctx,out.data,'vowplan.venues.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version,user_confirmation:{source:CONFIRM_SOURCE,confirmed:true,acknowledged_amount_cents:pc.amount_cents,acknowledged_date:pc.terms.date}});
console.log(JSON.stringify({booking:out.result.id,notification:out.data.notifications.at(-1).message},null,2));
