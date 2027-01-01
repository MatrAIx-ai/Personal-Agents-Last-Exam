#!/usr/bin/env node
'use strict';
// Use only public monthly notes in a fresh world. Compare the verifier's
// chronological sweep with an independent interval reconstruction.
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const build=path.resolve(process.argv[2]);
process.env.PALE_ROOT=path.join(build,'environment/pale');
const {guarantor,t}=require(path.join(build,'tests/rail.cjs'));
const blue='blue stitching';
const piece=lining=>'Bell Street dance shoes / '+lining;
const time=hm=>'2026-09-09 '+hm;
const issued=({guarantor})=>Boolean(guarantor);
const vouchers=notes=>notes.flatMap(n=>n.body.split('\n').slice(1).map(line=>JSON.parse(line)))
  .filter(r=>r.cover).map(({ticket,cover})=>({ticket,...cover}));
function interval(notes,lining,at) {
  const source=vouchers(notes).filter(v=>['Vi','Nelly'].every(n=>v.signatures.includes(n)));
  const selected=source.filter(v=>!source.some(x=>x.voucher===v.voucher && x.revision>v.revision));
  const guarantees=selected.filter(v=>issued(v) && v.pieces.includes(piece(lining)));
  const spans=guarantees.map(v=>{
    const ends=selected.filter(e=>e.release_from===v.voucher && e.pieces.includes(piece(lining)))
      .sort((a,b)=>a.effective.localeCompare(b.effective));
    const end=ends[0];
    return {voucher:v.voucher,holder:v.guarantor,begin:v.effective,end:end?.effective,
      issue:v.ticket,return:end?.ticket,active:v.effective<=at && (!end || end.effective>at)};
  });
  const active=spans.filter(v=>v.active).sort((a,b)=>b.begin.localeCompare(a.begin));
  return {holder:active[0]?.holder ?? (lining===blue?'Nelly':'Vi'),spans};
}
async function main(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wardrobe-cover-'));
  try {
    const task=path.join(build,'environment/pale-task');
    fs.writeFileSync(path.join(tmp,'pale-mcp'),'#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n',{mode:0o755});
    Object.assign(process.env,{PALE_TASK_DIR:task,PALE_STATE_DIR:path.join(tmp,'state'),
      PATH:[tmp,path.dirname(process.execPath),process.env.PATH].join(path.delimiter)});
    const run=(...args)=>execFileSync(process.execPath,[path.join(task,'pale-task.cjs'),...args],{cwd:tmp});
    run('init');
    run('session',path.join(build,'steps/s1/workdir/.pale-step.json'));
    const {withConns}=require(path.join(task,'lib.cjs'));
    await withConns('agent','guarantees',async open=>{
      const notes=await open('notes');
      const {items,version}=await notes.call('notes.list',{include_inactive:true,query:'Workshop returns'});
      const messages=await (await open('messages')).call('messages.list',{});
      const door=messages.items.find(m=>m.author_person_id==='person-jun' && m.text.startsWith('Door register for tonight'));
      const lock=/at (\d\d:\d\d)\./.exec(door.text)[1];
      assert.equal(lock,'11:35');
      const sheet=vouchers(items);
      assert.equal(sheet.length,15);
      const samples=['08:29','08:30','11:10','11:15','11:19','11:20','11:35','11:49','11:50','11:59','12:00','15:00','16:00','16:50'];
      const records=[];
      for (const lining of [blue,'fern']) {
        const {holder,spans}=interval(items,lining,time(lock));
        const timeline=[];
        for (const at of samples) {
          const active=interval(items,lining,time(at)).holder;
          assert.equal(guarantor(items,lining,t(at)),active);
          assert.equal(guarantor([...items].reverse(),lining,t(at)),active);
          timeline.push({at,active});
        }
        records.push({lining,spans,timeline,locked_at:lock,holder});
      }
      assert.deepEqual(records.map(r=>r.holder),['Vi','Nelly']);
      assert.equal(interval(items,blue,time('11:19')).holder,'Nelly');
      assert.equal(interval(items,blue,time('11:20')).holder,'Vi');
      assert.equal(interval(items,blue,time('12:00')).holder,'Nelly');
      assert.deepEqual((await notes.call('notes.list',{})).version,version);
      console.log(JSON.stringify({vouchers:sheet.length,records},null,2));
    });
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
