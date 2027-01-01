const desk=require('../plugin.cjs'), data=require('../fixtures/minimal.json'), event=require('./scenario.json');
console.log(desk.applyEvent({role:'infra',virtual_now:event.at},structuredClone(data),event).journal);
