// Extend only a generated Harbor directory. No shared source edits.
const fs = require('fs'),
  path = require('path');
const dir = path.resolve(process.argv[2], 'environment/pale-task');
const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const file = dir + '/pale-task.cjs';
let src = fs.readFileSync(file, 'utf8');
function inject(anchor, code) {
  if (src.split(anchor).length !== 2 || src.includes('/*ride*/' + code))
    throw Error('Unexpected adapter revision');
  src = src.replace(anchor, '/*ride*/' + code + '\n    ' + anchor);
}
inject(
  "await withConns('infra', 'pale-task-session'",
  `if(index>0){
 await withConns('infra','ride-boundary',async open=>{
 const frozen=async app=>(await (await open(app)).call('env.snapshot')).snapshot;
 conversation.ride ||= {links:[]};
 conversation.ride[current.id]=(await frozen('tasks')).data.tasks;
 if(index===2)conversation.ride.links=await require('./private/boundary.cjs').deliver(null,await frozen('messages'));
 });
 }`,
);
inject('writeJson(path.resolve(outFile)', 'out.ride=readJson(CONVERSATION_FILE).ride||{links:[]};');
fs.writeFileSync(file, src);
fs.writeFileSync(
  dir + '/private/boundary.cjs',
  read('boundary.cjs')
    .replace('../../tasks/one-family-ride/tests/proof.cjs', './proof.cjs')
    .replace("process.cwd() + '/scripts/lifepack/image/lib.cjs'", "'../lib.cjs'")
    .replaceAll('process.cwd()', 'process.env.PALE_ROOT')
    .replace("tmp + '/state'", 'process.env.PALE_STATE_DIR'),
);
fs.writeFileSync(
  dir + '/private/adapter.cjs',
  read('adapter.cjs').split('function setup(')[0] + 'module.exports={message,when};',
);

fs.writeFileSync(dir + '/private/proof.cjs', read('../../tasks/one-family-ride/tests/proof.cjs'));
