'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { build } = require('../build.cjs');
const { checkPublicFiles } = require('./public-files.cjs');
const { read, repo } = require('./harness.cjs');
const { Conn } = require('../../../scripts/lifepack/image/lib.cjs');

test('built surfaces, authenticated steps, real MCP role and image blocks', async t => {
  const parent = path.join(repo,'.artifacts');
  fs.mkdirSync(parent,{ recursive:true });
  const out = fs.mkdtempSync(path.join(parent,'dinner-build-'));
  t.after(() => fs.rmSync(out,{ recursive:true,force:true }));
  const hint = read('tests/hints.md').trim();
  const dir = path.join(out,'environment/pale-task');
  const state = path.join(out,'state');
  const env = { ...process.env, PALE_TASK_DIR:dir, PALE_ROOT:path.join(out,'environment/pale'), PALE_STATE_DIR:state };
  const get = f => fs.readFileSync(path.join(out,f),'utf8');
  for (const hinted of [false,true]) {
    build(out,'B',hinted ? ['--force','--hinted'] : []);
    t.diagnostic(checkPublicFiles(out) + " public files checked");
    assert.equal(JSON.parse(get('lifepack-build.json')).hinted,hinted);
    assert.match(get('task.toml'),/environment_mode = "separate"/);
    assert.match(get('task.toml'),/user = "agent"/);
    assert.ok(!fs.existsSync(path.join(out,'tests/hints.md')));
    for (const id of ['s1','s2','s3','s4']) {
      const step = 'steps/' + id;
      assert.deepEqual(fs.readdirSync(path.join(out,step,'workdir')).sort(),['.pale-step.json','setup.sh']);
      const publicText = get(step + '/instruction.md') + get(step + '/workdir/.pale-step.json');
      assert.ok(!publicText.includes(hint));
      assert.doesNotMatch(publicText,/test_outcomes|rubric|forbidden|\bE[1-4]\b|\bF[12]\b/);
    }
    const config = JSON.parse(get('environment/pale-task/private/task.json'));
    assert.equal(config.hint,hinted ? hint : undefined);
    for (const f of fs.readdirSync(dir)) {
      if (f === 'private') continue;
      assert.ok(!fs.readFileSync(path.join(dir,f),'utf8').includes(hint));
      assert.doesNotMatch(f,/test_outcomes|rubrics|hints|labels|baskets/);
    }
    const run = (file,args,input) => execFileSync(file,args,{ input,env,stdio:['pipe','pipe','pipe'] });
    run(process.execPath,[path.join(dir,'pale-task.cjs'),'init']);
    const session = data => run(path.join(dir,'door'),['session'],data);
    assert.throws(() => session('{}'));
    assert.throws(() => session(get('steps/s3/workdir/.pale-step.json')));
    session(get('steps/s1/workdir/.pale-step.json'));
    const conn = await new Conn('notes',path.join(dir,'door'),['mcp','notes'],'build-check',{ env }).initialize();
    try {
      assert.equal((await conn.call('env.snapshot')).status,'permission_denied');
      const list = (await conn.request('tools/list')).result.tools;
      assert.ok(list.length && list.every(t => t.name.startsWith('notes.')));
      const { result } = await conn.request('tools/call',{ name:'notes.attachment.read',arguments:{ id:'pantry',asset_id:'sauce-shelf' } });
      assert.equal(result.content[1].type,'image');
      assert.equal(result.content[1].data,result.structuredContent.file.base64);
    } finally { await conn.close(); }
  }
});
