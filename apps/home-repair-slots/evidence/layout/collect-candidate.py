"""Measure the three App states from an isolated checkout Web Host with upstream FACTS."""
import argparse
import hashlib
import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
sys.path.insert(0, str(ROOT / 'skills/env/skills/gui-layout-compare/scripts'))
from layout_facts import FACTS

PARSER = argparse.ArgumentParser(description=__doc__)
PARSER.add_argument('--out', type=Path, default=HERE)
PARSER.add_argument('--settle-ms', type=int, default=1200)
PARSER.add_argument('--smoke', action='store_true', help='Capture the unchanged two-provider smoke fixture instead of the Willow evaluation profile.')
args = PARSER.parse_args()
args.out.mkdir(parents=True, exist_ok=True)
host_js = """
const path = require('node:path'), fs = require('node:fs');
const runtime = path.resolve('runtime'), app = path.resolve('apps/home-repair-slots');
const {prepare}=require(path.join(runtime,'prepare.cjs'));
const {Client}=require(path.join(runtime,'client.cjs'));
const {start}=require(path.join(runtime,'web/server.cjs'));
const staged=prepare(app), stateDir=fs.mkdtempSync('/tmp/pale5-layout-'), run='reference-compare';
(async()=>{
  if(process.env.PALE_LAYOUT_SMOKE!=='1'){
    const client=new Client('home-repair-slots','infra',run,stateDir,'layout-seed',{
      registry:staged.registry,initialProfile:'sandbox',
    });
    try {
      await client.initialize();
      const base=await client.call('env.snapshot');
      const profile=require(path.join(app,'evaluation/seed.json'));
      const dataset=require(path.join(app,'evaluation/dataset.json'));
      const loaded=await client.call('env.load_seed',{...profile,request_id:'layout-willow',
        expected_version:base.version,bundle:{...base.snapshot.resources.bundle,dataset}});
      if(loaded.status!=='ready')throw Error(JSON.stringify(loaded));
    } finally {await client.close();}
  }
  const host=await start({app:'home-repair-slots',registry:staged.registry,profile:'sandbox',stateDir,run});
  const stop=async()=>{await host.close();staged.cleanup();fs.rmSync(stateDir,{recursive:true,force:true});};
  process.once('SIGTERM',()=>{stop().then(()=>process.exit(0));});
  console.log(host.accessUrl);
})().catch(err=>{console.error(err);process.exit(1);});
"""
host = subprocess.Popen(['node', '-e', host_js], cwd=ROOT, stdout=subprocess.PIPE, text=True, env={**os.environ,'PALE_LAYOUT_SMOKE':'1' if args.smoke else '0'})
facts, capture = {}, {}
app_sha = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
try:
    access = host.stdout.readline().strip()
    if not access.startswith('http://127.0.0.1:'):
        raise SystemExit('Local Web Host did not start')
    with sync_playwright() as p:
        executable = os.environ.get('CHROMIUM_PATH')
        browser = p.chromium.launch(executable_path=executable, chromium_sandbox=True)
        page = browser.new_page(viewport={'width': 1363, 'height': 936})
        page.goto(access)

        def snap(key):
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(args.settle_ms)
            shot = args.out / f'{key}-app.jpg'
            facts[key] = dict(page.evaluate(FACTS), shot=shot.name)
            page.screenshot(path=shot, type='jpeg', quality=88, full_page=True)
            capture[key] = dict(
                screenshot=shot.name, screenshot_sha256=hashlib.sha256(shot.read_bytes()).hexdigest(),
                operator='OpenAI Dot for Xiao Cui (@2018cx)', status='captured',
                masking='None; isolated synthetic dataset. No access URL is recorded.',
                app_sha=app_sha, browser=browser.version, viewport=[1363, 936],
                settle_ms=args.settle_ms, run='reference-compare', profile='sandbox', seed=('fixtures/minimal.json' if args.smoke else 'evaluation/seed.json'), captured_at=datetime.now(timezone.utc).isoformat(),
            )

        page.get_by_role('list', name='Available appointment offers').wait_for()
        hero = page.get_by_role('img', name='A repair worker adjusting a cabinet hinge')
        assert hero.evaluate('async img => { await img.decode(); return img.naturalWidth; }') == 960
        snap('directory')
        page.get_by_role('button', name='Book now', exact=True).click()
        page.get_by_role('list', name='Provider prices').wait_for()
        assert page.get_by_role('button', name='View availability').count() == (2 if args.smoke else 6)
        snap('quotes')
        page.get_by_role('button', name='View availability').first.click()
        page.get_by_role('combobox', name='Appointment start time').wait_for()
        snap('schedule')
        browser.close()
finally:
    host.terminate()
    host.wait(timeout=10)

for name, data in [('candidate', facts), ('candidate-capture', capture)]:
    (args.out / f'{name}.json').write_text(json.dumps(data, indent=2) + '\n')
