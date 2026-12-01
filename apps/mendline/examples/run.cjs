'use strict';
// Standalone business walkthrough; real Core replay is tests/runtime-replay.cjs.
const assert=require('node:assert/strict');
const {handleTool,applyEvent}=require('../plugin.cjs');
let data=structuredClone(require('../fixtures/minimal.json'));
const ctx={virtual_now:'2026-12-03T09:00:00-05:00'};
data=applyEvent(ctx,data,require('./scenario.json'));
let result=handleTool(ctx,data,'mendline.intake.create',{item_id:'Q12',brief:'Support the original cuff.'});data=result.data;
const job_id=result.result.job.id;
data=applyEvent(ctx,data,require('./assessment.json'));
const quote=data.jobs[0].quotes.find(q=>q.method==='support-original');
data=handleTool(ctx,data,'mendline.quote.accept',{job_id,quote_id:quote.id,disposition:'return'}).data;
data=handleTool(ctx,data,'mendline.ticket.approve',{job_id,ticket_revision:1}).data;
assert.equal(data.jobs[0].status,'approved');
console.log(JSON.stringify({mode:'standalone business example',job_id,quote_id:quote.id,ticket_revision:1,status:data.jobs[0].status}));
