#!/usr/bin/env node
'use strict';
// Exercise the ordinary agent entrance to Files, Notes and Messages in an isolated
// first session. Only the setup runner has access to the Infra connection.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const build=path.resolve(process.argv[2]);
const digest=raw=>createHash('sha256').update(raw).digest('hex');
async function check(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wardrobe-versions-'));
  try {
    const task=path.join(build,'environment/pale-task');
    fs.writeFileSync(path.join(tmp,'pale-mcp'),'#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n',{mode:0o755});
    Object.assign(process.env,{
      PALE_ROOT:path.join(build,'environment/pale'),PALE_TASK_DIR:task,
      PALE_STATE_DIR:path.join(tmp,'state'),PATH:[tmp,path.dirname(process.execPath),process.env.PATH].join(path.delimiter)
    });
    const run=(...args)=>execFileSync(process.execPath,[path.join(task,'pale-task.cjs'),...args],{cwd:tmp});
    run('init');
    run('session',path.join(build,'steps/s1/workdir/.pale-step.json'));
    const {withConns}=require(path.join(task,'lib.cjs'));
    await withConns('agent','slip-readback',async open=>{
      const files=await open('files'),notes=await open('notes');
      const inbox=await open('messages');
      const visible=await inbox.call('messages.list',{});
      const mails=visible.items.filter(m=>m.author_person_id==='person-jun' &&
        m.attachments.includes('hall-account') && /key/i.test(m.text) && /stub/i.test(m.text));
      assert.equal(mails.length,1);
      const [hallMail]=mails;
      assert.match(hallMail.text,/ten-case rail/i);
      assert.doesNotMatch(hallMail.text,/rail rider|weekly schedule/i);
      const rails=await files.call('files.list',{query:'cases'});
      const sameDate=rails.items.filter(r=>/ten garment cases/i.test(r.name) &&
        r.created_at.slice(0,10)===hallMail.sent_at.slice(0,10) && r.created_at<=hallMail.sent_at);
      assert.equal(sameDate.length,1);
      const [rail]=sameDate;
      assert.equal(rail.name,'Stores · 7 September · ten garment cases.txt');
      assert.equal(rail.trashed,false);
      assert.equal(rail.versions.length,1);
      const returned=await files.call('files.read',{id:rail.id,number:1});
      const signed=Buffer.from(returned.file.base64,'base64');
      assert.equal(digest(signed),returned.file.sha256);
      const hallSlip=signed.toString();
      assert.match(hallSlip,/Ten cases for the fitting room/);
      assert.match(hallSlip,/This roster ends on 8 September/);
      assert.match(hallSlip,/School accounts · Room bookings/);
      assert.match(hallSlip,/Issued by Emi. Signed Jun./);
      const issue=hallSlip.match(/7 September 2026, (\d\d:\d\d)\./)[1];
      assert.ok(issue<rail.created_at.slice(11,16) && rail.created_at<hallMail.sent_at);
      const schedule=hallSlip.match(/Weekly schedule (\w+)\./)[1];
      assert.ok(!visible.items.some(m=>m.text.includes(schedule)));
      assert.deepEqual((await files.call('files.get',{id:rail.id})).item,rail);
      assert.deepEqual((await files.call('files.list',{})).version,rails.version);
      const hall={schedule,message:hallMail.id,file:rail.id,issued:issue,filed:rail.created_at,
        sent:hallMail.sent_at,version:returned.number,sha256:digest(signed),trashed:rail.trashed};
      const correspondence=[];
      for(const parent of visible.items) for(const asset_id of parent.attachments) {
        const {item}=await inbox.call('messages.get',{id:parent.id});
        assert.deepEqual(item.attachments,[asset_id]);
        const data=await inbox.call('messages.attachment.read',{id:parent.id,asset_id});
        assert.equal(data.status,'ok');
        const content=Buffer.from(data.file.base64,'base64');
        assert.equal(data.file.sha256,digest(content));
        assert.match(content.toString(),/Signed/);
        JSON.parse(content.toString().trim().split('\n').at(-1));
        correspondence.push({id:item.id,asset_id,sha256:digest(content)});
      }
      assert.equal(correspondence.length,4);
      assert.deepEqual((await inbox.call('messages.list',{})).version,visible.version);
      const {items,version}=await notes.call('notes.list',{include_inactive:true,query:'Workshop returns'});
      const letters=[];
      for (const {id,attachments} of items) for (const asset_id of attachments) {
        const {item}=await notes.call('notes.get',{id});
        assert.deepEqual(item.attachments,[asset_id]);
        const reply=await notes.call('notes.attachment.read',{id,asset_id});
        assert.equal(reply.status,'ok');
        const content=Buffer.from(reply.file.base64,'base64');
        assert.equal(digest(content),reply.file.sha256);
        assert.match(content.toString(),/Signed Mara Reed, /);
        if(asset_id==='letter-2025-11'){
          assert.match(content.toString(),/first regular day of classes after both signatures reach school/);
          assert.match(content.toString(),/Monday to Friday except pupil-free days/);
        }
        letters.push({id,asset_id,sha256:digest(content)});
      }
      assert.equal(letters.length,11);
      const [archive]=(await notes.call('notes.list',{include_inactive:true,query:'Viola Ward'})).items;
      assert.ok(archive.archived);
      const [asset_id]=archive.attachments;
      const receipt=await notes.call('notes.attachment.read',{id:archive.id,asset_id});
      const paper=Buffer.from(receipt.file.base64,'base64');
      assert.equal(digest(paper),receipt.file.sha256);
      const cupboard={id:archive.id,asset_id,sha256:digest(paper),inventory:JSON.parse(paper.toString().trim().split('\n').at(-1))};
      assert.equal(cupboard.inventory.keeper,'Viola Ward');
      assert.deepEqual((await notes.call('notes.list',{include_inactive:true})).version,version);
      const rows=items.flatMap(n=>n.body.split('\n').slice(1).map(line=>JSON.parse(line))).filter(row=>row.work==='return');
      assert.equal(rows.length,50);
      const listing=await files.call('files.list',{});
      assert.equal(listing.items.length,36);
      const all=(await files.call('files.list',{include_inactive:true})).items;
      const stored=all.flatMap(f=>f.versions);
      assert.equal(all.length,37);
      assert.equal(stored.length,64);
      const [journal]=items.filter(n=>n.body.includes('"ticket":"WR-297"'));
      const line=journal.body.split('\n').find(r=>r.includes('"ticket":"WR-297"'));
      const receiptNo=JSON.parse(line).benefit_slip.receipt;
      const rotation=await files.call('files.read',{id:'file-rotation'});
      const practice=Buffer.from(rotation.file.base64,'base64').toString();
      assert.match(practice,/authorise my assistant to read the originals/);
      assert.match(practice,/no restores, edits or deletions/);
      const removed=(await files.call('files.list',{query:receiptNo})).items;
      assert.equal(removed.length,0);
      const original=(await files.call('files.list',{query:receiptNo,include_inactive:true})).items;
      assert.equal(original.length,1);
      const scan=original[0];
      assert.ok(scan.trashed);
      const reverse=await files.call('files.read',{id:scan.id,number:1});
      assert.equal(reverse.status,'ok');
      const source=Buffer.from(reverse.file.base64,'base64');
      assert.equal(reverse.file.sha256,digest(source));
      const entry=JSON.parse(source.toString().trim().split('\n').at(-1));
      assert.equal(entry.receipt,receiptNo);
      assert.deepEqual(entry.signatures.map(s=>s.name),['Emi','Mara Reed']);
      assert.deepEqual((await files.call('files.get',{id:scan.id})).item,scan);
      const stub=source.toString().split('\n').find(line=>line.startsWith('Passenger stub'));
      assert.ok(stub.includes('Book ') && stub.includes('Leaf '));
      const removedReceipt={stub,default_matches:removed.length,all_matches:original.length,total_files:all.length,
        stored_versions:stored.length,id:scan.id,trashed:scan.trashed,sha256:digest(source),entry};
      const pairs=new Map();
      for (const row of rows) {
        assert.ok(row.stub);
        const found=await files.call('files.list',{query:row.ticket});
        assert.equal(found.items.length,1,row.ticket);
        const id=found.items[0].id;
        if (!pairs.has(id)) pairs.set(id,[]);
        pairs.get(id).push(row.ticket);
      }
      assert.equal(pairs.size,25);
      const versions=[];
      for (const [id,tickets] of pairs) {
        assert.equal(tickets.length,2);
        const {item}=await files.call('files.get',{id});
        const carbon=['file-slip-204','file-slip-300'].includes(id);
        assert.deepEqual(item.versions.map(v=>v.number),carbon?[1,2,3]:[1,2]);
        assert.match(item.versions[0].source,/signed paper return/i);
        assert.match(item.versions.at(-1).source,/reconciliation/i);
        const read=async number=>{
          const reply=await files.call('files.read',{id,number});
          assert.equal(reply.status,'ok');
          assert.equal(reply.number,number??item.versions.length);
          const raw=Buffer.from(reply.file.base64,'base64');
          assert.equal(digest(raw),reply.file.sha256);
          for (const ticket of tickets) assert.ok(raw.toString().includes(ticket));
          return raw;
        };
        const latest=await read();
        const paper=await read(1);
        const stock=await read(item.versions.length);
        let copy;
        if (carbon) {
          assert.match(item.versions[1].source,/signed carbon/);
          copy=await read(2);
          assert.match(copy.toString(),/Carbon retained by the loans cupboard/);
          assert.notDeepEqual(copy,paper);
          assert.notDeepEqual(copy,stock);
        }
        assert.deepEqual(stock,latest);
        assert.notDeepEqual(paper,stock);
        assert.match(paper.toString(),/signed by Mara Reed/);
        assert.match(stock.toString(),/Stock office reconciliation/);
        assert.doesNotMatch(stock.toString(),/family original|bridge class|independent loan witness|insurance rider/);
        if(id==='file-slip-300'){
          assert.match(paper.toString(),/School post · 7 September 2026 · Hall office 08:30–16:30/);
          assert.ok(!paper.toString().includes(schedule));
          assert.doesNotMatch(paper.toString(),/Pupil-free/);
          assert.match(paper.toString(),/Sorted 7 September/);
        }
        versions.push({id,tickets,original:digest(paper),carbon:copy && digest(copy),latest:digest(stock)});
      }
      assert.deepEqual((await files.call('files.list',{})).version,listing.version);
      console.log(JSON.stringify({agent_visible:listing.items.length,weekly_returns:rows.length,
        pairs:versions.length,default_read_version:"latest",carbons:versions.filter(v=>v.carbon).length,state_unchanged:true,removedReceipt,correspondence,hall,letters,cupboard,versions},null,2));
    });
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
