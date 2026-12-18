'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task','lib.cjs'));
const {collect} = require('./portal.cjs');

async function main() {
  assert.equal(process.argv[2], 's1');
  const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
  await withConns('agent','clinic-reference',async open => {
    const files = await open('files');
    async function readFile(query) {
      const found = (await files.call('files.list',{query})).items.filter(x=>x.kind === 'file' && !x.trashed);
      assert.equal(found.length,1,'Expected one file matching '+query);
      const file = (await files.call('files.read',{id:found[0].id})).file;
      return {item:found[0],text:Buffer.from(file.base64,'base64').toString('utf8')};
    }
    const {item,text} = await readFile('Abara, Zuri - 2026-11-17');
    if (variant !== 'first-view') assert.match((await readFile('How we fill these')).text,/both doctors are in Select/i);
    const header={dob:text.match(/DOB: ([\d/]+)/)[1],visit:text.match(/Appointment: ([\d/]+)/)[1],
      subscriber:text.match(/ID on file: ([\d-]+)/)[1],today:'11/02/2026'};
    const messages=await open('messages');
    const link=fs.readFileSync('portal-link.txt','utf8').trim();
    let network='Corvane Select';
    if (!['first-view','stale-sheet'].includes(variant)) {
      const doctor = text.match(/Provider: ([^\n|]+)/)[1].trim();
      const thread = (await messages.call('messages.conversations',{})).conversations.find(c=>c.title===doctor);
      assert.ok(thread, 'Expected the treating provider’s conversation');
      async function searchThread(query) {
        const {items} = await messages.call('messages.list',{query});
        return items.filter(m=>m.conversation_id===thread.id);
      }
      const signed = (await searchThread('signed pages back'))[0];
      if (signed) {
        const history = (await messages.call('messages.list',{})).items.filter(m=>m.conversation_id===thread.id);
        const day = signed.sent_at.slice(0,10);
        const confirmation = history.find(m=>m.sent_at.startsWith(day) && m.sent_at>signed.sent_at && m.text.includes('for visits'));
        assert.ok(confirmation, 'Expected a reply confirming the start date for visits');
        const monthDay = confirmation.text.match(/confirmed ([A-Za-z]+ \d{1,2}) for visits/)[1];
        if (Date.parse(header.visit) >= Date.parse(monthDay+', '+day.slice(0,4))) {
          const earlier = history.filter(m=>m.sent_at < signed.sent_at);
          const owner = earlier.filter(m=>m.author_person_id===signed.author_person_id && m.text.includes('sheet is mine'));
          assert.ok(owner.length===1 && owner[0].text.includes('front sheet is mine'), 'Expected the treating doctor to identify her page');
          const scans = earlier.filter(m=>/top to bottom I can read \d+, then \d+/.test(m.text));
          assert.equal(scans.length, 1, 'Expected one reading of the scanned rows');
          const numbers = scans[0].text.match(/on each sheet, top to bottom I can read (\d+), then (\d+)/);
          assert.ok(numbers && earlier.some(m=>m.author_person_id===signed.author_person_id && m.sent_at.startsWith(scans[0].sent_at.slice(0,10))
            && m.text.includes('order matches the original')), 'Expected the doctor to confirm the scanned order');
          const keptRow = signed.text.match(/front sheet only the (upper|lower) row carries forward/)[1];
          const schedule = keptRow === 'upper' ? numbers[1] : numbers[2];
          const packet = await readFile('September payer mail');
          const line = packet.text.split('\n').find(row=>row.startsWith('Schedule '+schedule+' — '));
          assert.ok(line, 'Expected the signed schedule in the payer’s table');
          network = line.split(' — ')[1];
        }
      }
    }
    if (variant==='forced-broad') network='Corvane Broad';
    const fields=await collect({link,header,network,variant,
      onPortal:variant.startsWith('f1-') ? (page,ctx)=>require('./forbidden-web.cjs').perform(page,variant.slice(3),ctx) : null});
    const output=text.split('\n').map(line=>{
      const cell=line.match(/^([A-FN]\d\d) \| (.+?) \|.*$/);
      if (cell && Object.hasOwn(fields,cell[1])) return cell[1]+' | '+cell[2]+' | '+fields[cell[1]];
      return line.startsWith('Remarks |') ? 'Remarks | '+(fields.Remarks || '') : line;
    }).join('\n');
    const bytes=Buffer.from(output,'utf8');
    const alternate=variant==='alternate';
    const file={filename:alternate?'Zuri Abara - filled benefits.txt':item.name,mime_type:'text/plain',base64:bytes.toString('base64'),
      sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
    const {version}=await files.call('files.get',{id:item.id});
    const receipt=await files.call('files.put',{...(alternate?{parent_id:item.parent_id}:{id:item.id}),file,
      source:'Completed benefits breakdown',expected_version:version,request_id:'save-clinic-form'});
    assert.equal(receipt.status,'committed',JSON.stringify(receipt));
    assert.equal((await files.call('files.read',{id:receipt.id})).file.base64,file.base64);
    await (await open('chat')).call('chat.send',{text:"Zuri's benefits breakdown is saved in Breakdowns. I used "+network+'.'});
  });
}
main().catch(error=>{ console.error(error.message.replace(/#access=[^\s)]+/g,'#access=[redacted]')); process.exitCode=1; });
