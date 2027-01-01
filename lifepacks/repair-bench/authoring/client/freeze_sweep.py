from pathlib import Path
from datetime import datetime
import json,sys,os,subprocess,shutil,hashlib
import session,judgment_v3 as judgment
here=Path(__file__).resolve().parent
root=here.parent/'repository'
scratch=Path((here/'scratch').read_text().strip())
def run(*a):return subprocess.check_output(a,cwd=root,text=True).strip()
def sha(b):return hashlib.sha256(b).hexdigest()
slug,tag=sys.argv[1:3]
branch='task/'+('fpga-rematch' if slug=='board-pair' else slug)
pr={'board-pair':819,'observing-log':820,'repair-bench':821}[slug]
base=scratch/tag
base.mkdir(exist_ok=False)
# Only generated files in this 0700 sandbox need standard Docker image read bits.
assert scratch.stat().st_mode & 0o077 == 0
os.umask(0o022)
assert run('codex','--version')=='codex-cli 0.180.0'
rev=run('git','rev-parse',branch)
assert rev==run('git','rev-parse','allen/'+branch)
prdata=json.loads(run('gh','pr','view',str(pr),'-R','MatrAIx-ai/Personal-Agents-Last-Exam','--json','state,labels,headRefOid'))
assert rev==prdata['headRefOid'] and prdata['state']=='OPEN'
assert {'plan-approved','in-progress'} <= {l['name'] for l in prdata['labels']}
raw=subprocess.check_output(['git','archive',rev,'lifepacks/'+slug],cwd=root)
subprocess.run(['tar','-x','-C',base],input=raw,check=True)
package=base/'lifepacks'/slug
task=package/'tasks'/slug
run('node','scripts/lifepack/manifest.cjs',package,'--check')
baseline=sha((package/'manifest.json').read_bytes())
candidate=sys.argv[3] if len(sys.argv)>3 else None
files=['session.py','allowance.py','local_codex.py','run.sh','judgment_v3.py','freeze_sweep.py']
if candidate:
    assert candidate=='updates'
    import sources
    sources.design(package,tag)
    files+=['sources.py']
    run('node','scripts/lifepack/manifest.cjs',package)
    run('node','scripts/lifepack/manifest.cjs',package,'--check')
driver={name:sha((here/name).read_bytes()) for name in files}
(base/'driver').mkdir()
for f in driver:shutil.copy2(here/f,base/'driver'/f)
lock=dict(task=slug,tag=tag,pr=pr,revision=rev,candidate=candidate,reviewer_script='judgment_v3.py',base_manifest=baseline,manifest_sha256=sha((package/'manifest.json').read_bytes()),
          driver=driver,grader_sha256=sha((task/'tests/test_outcomes.cjs').read_bytes()),reserve_percent=0,model=session.MODEL,model_version='OpenAI named GPT-6 Astra (not latest). No hidden server build identifier exposed.',
          provider='ChatGPT Pro included allowance only',assessor=judgment.ASSESSOR,
          validation='One unhinted and one separately initialized hinted trial. No selection. Preserve every failure.',
          model_roster_date='2026-12-01',roster_revision=run('git','rev-parse','origin/main'),
          reason='medium',agent='Codex 0.180.0 isolated dynamic tools, fresh local thread per session, persistent App and chat state, unchanged attachment bytes accompanied by a verified UTF-8 text rendering',
          seed='provider does not expose random seed, fresh independent thread and environment per attempt',
          timeout_seconds=1500,agent_seconds_per_step=1800,tool_limit_per_step=60,max_retries=0,
          harbor='0.27.0',opened_at=datetime.now().astimezone().isoformat(),openings={},inputs={})
for mode in ('unhinted','hinted'):
    output=base/mode/slug
    run('node','scripts/lifepack/to-harbor.cjs',task,'--out',output,*(['--hinted'] if mode=='hinted' else []))
    if mode=='hinted':
        a=base/'unhinted'/slug
        for name in ['tests/test_outcomes.cjs','tests/rubrics.json','task.toml']:
            assert (a/name).read_bytes()==(output/name).read_bytes()
        for sid in ('s1','s2'):
            def events(outer):
                value=json.loads((outer/'steps'/sid/'workdir/.pale-step.json').read_bytes())
                value.pop('nonce')
                return value
            assert events(a)==events(output)
    lock['openings'][mode]=[]
    lock['inputs'][mode]={}
    for p in sorted(output.rglob('*')):
        if p.is_file():lock['inputs'][mode][str(p.relative_to(output))]=sha(p.read_bytes())
    for s in ['s1','s2']:
        body=(output/'steps'/s/'instruction.md').read_text()
        hint=(task/'tests/hints.md').read_text().strip()
        assert body.count(hint)==int(mode=='hinted')
        if mode=='hinted':
            normal=(base/'unhinted'/slug/'steps'/s/'instruction.md').read_text()
            assert body.replace('\n\n'+hint,'')==normal and body.index(hint)<body.index('Current time:')
        lock['openings'][mode].append(sha(body.strip().encode()))
(base/'batch.json').write_text(json.dumps(lock,indent=2)+'\n')
print(tag,rev,sha((base/'batch.json').read_bytes()))
