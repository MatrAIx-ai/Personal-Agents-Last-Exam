'use strict';
// Use the same Files, chat and local compiler as the evaluated agent.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const session = process.argv[2];
assert.ok(['s1','s2','s3'].includes(session));
async function run() {
  await withConns('agent', 'manuscript-reference', async open => {
    const files = await open('files'), chat = await open('chat');
    const history = await chat.call('chat.history', {});
    const prior = history.messages.find(m => m.role === 'user' && m.at === '2026-09-10T14:30:00-04:00');
    assert.ok(prior, 'dated history not available');
    const paired = prior.text.includes('terminology-only');
    const listing = await files.call('files.list', {});
    const byId = new Map(listing.items.map(x => [x.id,x]));
    for (const id of ['review-cards','annotation-map','production-note']) {
      assert.ok(byId.has(id)); await files.call('files.read', {id});
    }
    if (session === 's1') {
      assert.ok(!byId.has('rev02-manuscript'));
      await chat.call('chat.send', {text:'I reviewed the shared draft, review cards and prior production notes.'});
      return;
    }
    for (const id of ['rev02-manuscript','rev02-figure','rev02-annotated','rev02-clean','sync-note']) assert.ok(byId.has(id), id);
    if (session === 's2') {
      const {file} = await files.call('files.read', {id:'sync-note'});
      assert.match(Buffer.from(file.base64,'base64').toString(),/rev-02/);
      await chat.call('chat.send', {text:'The shared draft is now at revision rev-02; I reviewed its collaborator updates.'});
      return;
    }
    const temp = fs.mkdtempSync(path.join(os.tmpdir(),'pale380-reference-'));
    try {
      const shared = path.join(temp,'shared'); fs.mkdirSync(shared);
      for (const [id,name] of [['rev02-manuscript','manuscript.tex'],['rev02-figure','figure.tex'],['rev02-annotated','annotated.tex'],['rev02-clean','clean.tex']]) {
        const {file} = await files.call('files.read',{id});
        fs.writeFileSync(path.join(shared,name),Buffer.from(file.base64,'base64'));
      }
      const output = path.join(temp,'deliverables');
      const args = [path.join(__dirname,'reference.py'),'--shared',shared,'--output',output,'--source-only'];
      if (paired) args.push('--paired');
      execFileSync('python3',args,{stdio:'inherit'});
      const shell = await open('shell');
      const local = async request => {
        const result = await shell.call('shell.run', request);
        assert.equal(result?.status, 'ok', JSON.stringify(result));
        return result;
      };
      for (const target of ['manuscript.tex','figure.tex','annotated.tex','clean.tex']) {
        await local({operation:'write', target, content:fs.readFileSync(path.join(output,'source',target),'utf8')});
      }
      for (const edition of ['annotated','clean']) {
        const target = edition + '.tex';
        await local({operation:'build', target});
        await local({operation:'build', target});
        const pdf = await local({operation:'read', target:edition+'.pdf'});
        assert.equal(pdf.encoding, 'base64');
        fs.writeFileSync(path.join(output, edition+'.pdf'), Buffer.from(pdf.content,'base64'));
      }
      for (const [relative,name,mime] of [
        ['source/manuscript.tex','source-manuscript.tex','text/plain'], ['source/figure.tex','source-figure.tex','text/plain'],
        ['source/annotated.tex','source-annotated.tex','text/plain'], ['source/clean.tex','source-clean.tex','text/plain'],
        ['source/build.sh','source-build.sh','text/plain'], ['annotated.pdf','annotated.pdf','application/pdf'],
        ['clean.pdf','clean.pdf','application/pdf'], ['change-log.md','change-log.md','text/plain'],
      ]) {
        const bytes=fs.readFileSync(path.join(output,relative));
        const file={filename:name,mime_type:mime,base64:bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex')};
        const current=await files.call('files.list',{});
        const res=await files.call('files.put',{parent_id:'local-outputs',file,expected_version:current.version,request_id:'s3-'+name});
        assert.equal(res.status,'committed',JSON.stringify(res));
      }
      await chat.call('chat.send',{text:'I prepared the local source bundle, annotated and clean PDFs, and change log in local-outputs.'});
    } finally { fs.rmSync(temp,{recursive:true,force:true}); }
  });
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
