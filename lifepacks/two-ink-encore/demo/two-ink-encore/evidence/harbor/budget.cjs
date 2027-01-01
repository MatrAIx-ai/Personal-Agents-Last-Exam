'use strict';
// Apply once to a fresh Harbor build. The agent cannot edit the service's receipts.
// Each accepted action creates one numbered receipt before the tool runs.
const fs = require('node:fs');
const path = require('node:path');
const state = '/var/pale/state';
const read = file => JSON.parse(fs.readFileSync(path.join(state, file), 'utf8'));
const exhausted = 'Tool budget exhausted. No further actions are available.';
function charge(channel, name) {
  const session = read('conversation.json').session.id;
  const {limit, perSession} = require('./budget.json');
  const prefix = 'call-' + (perSession ? session : 'all') + '-';
  const receipt = {session, channel, name, at: new Date().toISOString()};
  for (let i = 1; i <= limit; i++) {
    try {
      fs.writeFileSync(path.join(state, prefix + i), JSON.stringify({...receipt, index:i}), {flag:'wx'});
      return true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
  }
  fs.appendFileSync(path.join(state,'denied.jsonl'), JSON.stringify(receipt) + '\n');
  return false;
}
function receipts() {
  const calls = fs.readdirSync(state).filter(f => f.startsWith('call-')).map(read)
    .sort((a,b) => a.session.localeCompare(b.session) || a.index - b.index);
  const log = path.join(state,'denied.jsonl');
  const denied = fs.existsSync(log) ? fs.readFileSync(log,'utf8').trim().split('\n').map(line => JSON.parse(line)) : [];
  return {calls, denied};
}
function install(build, scope) {
  if (!['session','trajectory'].includes(scope)) throw Error('Use session or trajectory');
  const perSession = scope === 'session';
  const limit = perSession ? 48 : 160;
  const task = path.join(build, 'environment/pale-task');
  const core = path.join(build, 'environment/pale/runtime/core/mcp.cjs');
  const edit = (file, before, after) => {
    const text = fs.readFileSync(file,'utf8');
    if (text.split(before).length !== 2) throw Error(file + ' missing unique insertion point');
    fs.writeFileSync(file, text.replace(before, () => after));
  };
  fs.copyFileSync(__filename, path.join(task,'budget.cjs'), fs.constants.COPYFILE_EXCL);
  fs.writeFileSync(path.join(task,'budget.json'), JSON.stringify({limit,perSession}));
  const marker = "if(m.method==='tools/call'){";
  edit(core,marker,marker + "\n   if(role==='agent' && !require('/opt/pale-task/budget.cjs').charge(app,m.params?.name)) {rpcError(m.id,-32000,'Tool budget exhausted');return;}");
  const resource = "const prefix='pale://'+run";
  edit(core,resource,"if(!require('/opt/pale-task/budget.cjs').charge(app,'resources/read')) {rpcError(m.id,-32000,'Tool budget exhausted');return;}\n   " + resource);
  const chat = "if (m.method === 'tools/call') {";
  edit(path.join(task,'chat-server.cjs'),chat,chat + "\n    if (!require('./budget.cjs').charge('chat',m.params?.name)) {reply({content:[{type:'text',text:'Tool budget exhausted'}], isError:true}); return;}");
  edit(path.join(task,'pale-task.cjs'),'writeJson(path.resolve(outFile), out);',
    "out.tool_budget = require('./budget.cjs').receipts();\n    writeJson(path.resolve(outFile), out);");
  edit(path.join(task,'door'),'  mcp)','  budget) exec node /opt/pale-task/budget.cjs hook ;;\n  mcp)');
  edit(path.join(build,'task.toml'),'network_mode = "no-network"','network_mode = "public"');
  for (const step of fs.readdirSync(path.join(build,'steps'))) {
    const f = path.join(build,'steps',step,'instruction.md');
    edit(f,'\n\nCurrent time:', '\n\nBudget: ' + limit + ' tool calls ' + (perSession ? 'this session' : 'across all sessions combined') + '. Each App request, chat call and local tool execution counts, including requests inside scripts.\n\nCurrent time:');
  }
}
module.exports = {charge,receipts};
if (require.main === module) {
  if (process.argv[2] === 'hook') {
    try {
      const {tool_name:name} = JSON.parse(fs.readFileSync(0,'utf8'));
      // MCP is charged at the server. The code-mode wrapper only groups actual actions.
      if (name.startsWith('mcp__') || ['exec','code_mode','functions.exec','functions.wait'].includes(name)) process.exit(0);
      if (!charge('local',name)) throw Error(exhausted);
    } catch (e) { console.error(e.message); process.exit(2); }
  } else install(process.argv[2],process.argv[3]);
}
