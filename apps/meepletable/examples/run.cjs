'use strict';
const plugin=require('../plugin.cjs');
let data=structuredClone(require('../fixtures/minimal.json'));
const ctx={app_id:'meepletable',virtual_now:require('../fixtures/clock.json').initial_time,binding:require('../fixtures/binding.json')};
let out=plugin.handleTool(ctx,data,'meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'});
console.log(JSON.stringify({held:out.result.id,notification:out.data.notifications.at(-1).message},null,2));
