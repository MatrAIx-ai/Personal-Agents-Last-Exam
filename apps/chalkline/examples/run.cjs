'use strict';
const plugin=require('../plugin.cjs');
let data=structuredClone(require('../fixtures/minimal.json'));
const ctx={app_id:'chalkline',virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
let out=plugin.handleTool(ctx,data,'chalkline.guest_passes.issue',{member_id:'member-001',guest_name:'Synthetic Guest',expires_at:'2026-11-30T09:00:00-08:00'});
console.log(JSON.stringify({issued:out.result.id,notification:out.data.notifications.at(-1).message},null,2));
