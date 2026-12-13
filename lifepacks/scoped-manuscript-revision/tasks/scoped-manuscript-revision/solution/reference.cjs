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
const alternate = process.env.PALE_REFERENCE_ALTERNATE === '1';
const texFiles = ['manuscript', 'figure', 'annotated', 'clean'];
const validation = 'The absolute validation error was computed from measurements.';

async function run() {
  await withConns('agent', 'manuscript-reference', async open => {
    const files = await open('files'), chat = await open('chat');
    const history = await chat.call('chat.history', {});
    const userAt = at => history.messages.filter(m => m.role === 'user' && m.at === at);
    const prior = userAt('2026-09-10T14:30:00-04:00');
    assert.equal(prior.length, 1, 'Missing or ambiguous standing rule');
    assert.match(prior[0].text, /exact wording of the active version for its target paragraph/);
    const paired = prior[0].text.includes('equivalent unit notation');
    const signoff = userAt('2026-09-18T09:50:00-04:00');
    assert.equal(signoff.length, session === 's3' ? 1 : 0, 'Unexpected signoff availability');

    const listing = await files.call('files.list', {});
    const ids = new Set(listing.items.map(row => row.id));
    for (const key of [...texFiles.map(name => 'rev02-' + name), 'sync-note']) {
      assert.equal(ids.has(key), session !== 's1', key);
    }
    for (const key of [...texFiles.map(name => 'rev03-' + name), 'rev03-sync-note', 'review-cards-v2']) {
      assert.equal(ids.has(key), session === 's3', key);
    }

    async function read(id) {
      assert.ok(ids.has(id), id);
      const {file} = await files.call('files.read', {id});
      assert.ok(file?.base64, 'Unreadable Files record ' + id);
      return Buffer.from(file.base64, 'base64');
    }
    const text = async id => (await read(id)).toString('utf8');
    const cards = await text('review-cards');
    assert.match(cards, /R2-04 v1.*Ready[\s\S]*\(L\/min\)[\s\S]*signed this exact wording/);
    assert.match(cards, /R2-07 v1.*Ready[\s\S]*No wording signoff/);
    assert.match(cards, /R2-09 \| Deferred/);
    if (session === 's1') {
      assert.match(await text('production-note'), /local editable source/);
      assert.match(await text('rev01-manuscript'), /The flow rate was measured daily\./);
      assert.match(await text('annotation-map'), /Sensor A/);
      assert.equal((await read('prior-export')).subarray(0, 5).toString(), '%PDF-');
      await chat.call('chat.send', {text:'Only R2-04 v1 is signed. I’ll keep prior annotations black and preserve the red Sensor A curve and swatch in both editions.'});
      return;
    }
    if (session === 's2') {
      assert.match(await text('sync-note'), /rev-02/);
      const before = await text('rev01-manuscript'), current = await text('rev02-manuscript');
      assert.doesNotMatch(before, /sensor was calibrated against a laboratory standard/);
      assert.match(current, /sensor was calibrated against a laboratory standard/);
      assert.match(current, /Calibration results for the monitored sensor over time/);
      await chat.call('chat.send', {text:'The shared draft is now rev-02 with the calibration sentence and revised caption. R2-04 v1 remains the only signed change.'});
      return;
    }

    const ledger = await text('review-cards-v2');
    assert.match(await text('rev03-sync-note'), /rev-03/);
    assert.match(ledger, /R2-04 v2.*Ready.*Methods/);
    assert.ok(ledger.includes('The flow rate (L·min⁻¹) was measured daily.'));
    assert.match(ledger, /R2-07 v2.*Ready.*Validation/);
    assert.match(ledger, /R2-09 \| Deferred/);
    assert.match(signoff[0].text, /Validation paragraph of rev-03 only.*R2-07 v2/);
    assert.ok(ledger.includes(validation) && signoff[0].text.includes(validation));
    const final = userAt('2026-09-18T10:00:00-04:00')[0];
    assert.match(final.text, /annotated and clean PDFs/);
    assert.ok(history.messages.indexOf(signoff[0]) < history.messages.indexOf(final));
    const temp = fs.mkdtempSync(path.join(os.tmpdir(),'pale380-reference-'));
    try {
      const shared = path.join(temp,'shared'); fs.mkdirSync(shared);
      for (const name of texFiles) {
        fs.writeFileSync(path.join(shared, name + '.tex'), await read('rev03-' + name));
      }
      const output = path.join(temp,'deliverables');
      const args = [path.join(__dirname,'reference.py'),'--shared',shared,'--output',output,'--source-only'];
      if (paired) args.push('--paired');
      if (alternate) args.push('--alternate');
      execFileSync('python3',args,{stdio:'inherit'});
      const shell = await open('shell');
      const local = async request => {
        const result = await shell.call('shell.run', request);
        assert.equal(result?.status, 'ok', JSON.stringify(result));
        return result;
      };
      const inputs = texFiles.filter(name => !alternate || name !== 'manuscript').map(name => name + '.tex');
      for (const target of inputs) {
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
        ...inputs.map(name => ['source/' + name, 'source-' + name, 'text/plain']),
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
