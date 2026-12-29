const {handleTool,validateSeed} = require('../plugin.cjs');
const seed = require('../fixtures/minimal.json');
const ctx = {binding:require('../fixtures/binding.json'),virtual_now:seed.start};
validateSeed(ctx,seed);
console.log(handleTool(ctx,seed,'seed-desk.reserve',{names:['Nia','Kit']}).result);
