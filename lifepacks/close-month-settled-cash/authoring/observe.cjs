'use strict';
// Optional local observer for the adapter's --check command. Wrap the client
// only. Never inject calls, change their values, or write in the trial tree.
const path = require('node:path');
const fs = require('node:fs');
const entry = path.basename(process.argv[1] || '');
const root = process.env.MONTHEND_CAPTURE;
if (root && process.env.PALE_LOG_DIR) {
  const trial = path.join(root,path.basename(path.dirname(path.dirname(process.env.PALE_LOG_DIR))));
  const time = () => new Date().toISOString();
  if (entry==='pale-task.cjs' || entry==='reference.cjs') {
    fs.mkdirSync(trial,{recursive:true});
    const { Conn } = require(path.join(process.env.PALE_TASK_DIR,'lib.cjs'));
    const call = Conn.prototype.call;
    Conn.prototype.call = async function(name,args={}) {
      const start = time();
      const result = await call.call(this,name,args);
      const line = { start,end:time(),client:this.clientName,app:this.app,name,args,result };
      fs.appendFileSync(path.join(trial,'calls.jsonl'),JSON.stringify(line)+'\n');
      return result;
    };
  }
  if (entry==='test_outcomes.cjs') process.on('exit',code=>{
    if (code) return;
    const read = name=>JSON.parse(fs.readFileSync(path.join(process.env.PALE_LOG_DIR,name+'.json')));
    const state=read('state');
    const step={end:time(),state,reward:read('reward'),outcome:read('outcome')};
    fs.writeFileSync(path.join(trial,state.session.id+'.json'),JSON.stringify(step));
  });
}
