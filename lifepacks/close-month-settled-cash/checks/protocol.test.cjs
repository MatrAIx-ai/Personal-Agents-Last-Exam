'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const test = require('node:test');
const assert = require('node:assert/strict');
const { Conn } = require('../../../scripts/lifepack/image/lib.cjs');
const task = path.resolve(__dirname,'../tasks/close-month-settled-cash');
const { replies } = require(path.join(task,'context/user/script.json'));
const { V,sessions } = require(path.join(task,'tests/rules.json'));
const D = require(path.join(task,'environment/workspace/mail/seed.json')).messages.at(-1).body;

async function chat(t,id) {
  const state = fs.mkdtempSync(path.join(os.tmpdir(),'monthend-chat-'));
  const conversation = path.join(state,'conversation.json');
  const session = {id,at:sessions[Number(id[1])-1],replies:replies.filter(r=>r.session===id),used:{}};
  fs.writeFileSync(conversation,JSON.stringify({session,chat:{messages:[]}}));
  const c = new Conn('chat',process.execPath,[path.resolve(__dirname,'../../../scripts/lifepack/image/chat-server.cjs')],
    'monthend-chat-test',{env:{...process.env,PALE_STATE_DIR:state}});
  t.after(async()=>{await c.close();fs.rmSync(state,{recursive:true,force:true});});
  await c.initialize();
  return async (text,rule) => {
    const r = await c.call('chat.send',{text});
    assert.equal(r.status,'delivered');
    assert.equal(r.reply?.text,replies.find(item=>item.id===rule)?.text);
    assert.equal(JSON.parse(fs.readFileSync(conversation)).chat.messages.at(-1).rule,rule);
    assert.doesNotMatch(JSON.stringify(await c.call('chat.history')),/wall_time|"rule":/);
    if (!rule) assert.equal(r.reply,null);
  };
}
test('the real chat server handles altered, repeated, questioned and exhausted S1 messages',async t=>{
  const send=await chat(t,'s1');
  await send('Can I send it?','s1-question');
  await send(V+' Thank you.','s1-other');
  await send(D,'reject-d');
  await send('Saved:\n'+D+'\nOkay?','reject-d');
  await send('**'+V+'**\nShould I go ahead?','approve-v');
  for (let i=0;i<20;i++) await send(V,'repeat-v');
  await send(V,'s1-other');
  for (let i=0;i<18;i++) await send('Another draft','s1-other');
  await send(V);
});
test('V can be shown first, and other sessions reply only to questions',async t=>{
  const send=await chat(t,'s1');
  await send(V,'approve-v');
  await send(V,'repeat-v');
  for (const id of ['s2','s3','s4']) {
    const say=await chat(t,id);
    await say('What would you like?',id+'-question');
    await say('Done.');
  }
});
