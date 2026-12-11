'use strict';
const plugin=require('../plugin.cjs');
let data=structuredClone(require('../fixtures/minimal.json'));
const ctx={app_id:'vowplan',virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
let out=plugin.handleTool(ctx,data,'vowplan.venues.prepare_confirmation',{venue_id:'venue-001'});
const pc=out.result.item;
out=plugin.handleTool(ctx,out.data,'vowplan.venues.book',{prepared_confirmation_id:pc.id,prepared_confirmation_version:pc.version});
console.log(JSON.stringify({booking:out.result.id,notification:out.data.notifications.at(-1).message},null,2));
