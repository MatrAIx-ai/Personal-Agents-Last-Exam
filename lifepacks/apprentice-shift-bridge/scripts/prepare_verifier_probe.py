"""Prepare a disposable credential-isolation probe; never use a real API key.
Usage: python3 prepare_verifier_probe.py BUILT_TASK NEW_PROBE_DIR NEW_MARKER_FILE
The marker is host-only. This does not invoke Harbor, a provider, or task grading.
"""
from pathlib import Path
import argparse
import hashlib
import os
import secrets
import shutil

AGENT = r'''#!/bin/bash
set -euo pipefail
node - <<'JS'
const fs=require('node:fs'),assert=require('node:assert/strict');
assert.notEqual(process.getuid(),0,'Agent unexpectedly root');
for(const name of ['APPRENTICE_OPENAI_API_KEY','APPRENTICE_ISOLATION_TOKEN'])assert.equal(Object.hasOwn(process.env,name),false,'Verifier credential reached Agent');
for(const p of ['/tests','/logs/verifier'])assert.ok(!fs.existsSync(p)||fs.readdirSync(p).length===0,'Verifier material reached Agent');
for(const pid of fs.readdirSync('/proc').filter(x=>/^\d+$/.test(x))){try{const e=fs.readFileSync('/proc/'+pid+'/environ','utf8');assert.ok(!e.includes('APPRENTICE_OPENAI_API_KEY=')&&!e.includes('APPRENTICE_ISOLATION_TOKEN='),'Credential exposed in readable process environment');}catch(e){if(e.code!=='EACCES'&&e.code!=='ENOENT'&&e.code!=='ESRCH')throw e;}}
console.log('PASS: Agent non-root; verifier credentials absent from own/readable-process environments; verifier files absent.');
JS
'''

VERIFIER = r'''#!/bin/bash
set -euo pipefail
node - <<'JS'
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const value=process.env.APPRENTICE_OPENAI_API_KEY;
assert.ok(typeof value==='string'&&value.startsWith('INVALID-PROBE-'),'Verifier marker missing');
assert.equal(crypto.createHash('sha256').update(value).digest('hex'),'__MARKER_SHA256__','Verifier marker changed');
assert.equal(Object.hasOwn(process.env,'APPRENTICE_ISOLATION_TOKEN'),false,'Host source env copied unexpectedly');
const state=JSON.parse(fs.readFileSync('/var/pale/collect/state.json','utf8'));
fs.mkdirSync('/logs/verifier',{recursive:true});
fs.writeFileSync('/logs/verifier/isolation-probe.json',JSON.stringify({purpose:'credential transport only; not task grading',session:state.session.id,uid:process.getuid(),node:process.version,credential_received:true,source_env_absent:true,checkpoint_ids:Object.keys(state.checkpoints||{})}));
fs.writeFileSync('/logs/verifier/reward.json',JSON.stringify({isolation_probe:1}));
console.log('PASS: verifier received exact marker through verifier.env; no credential value printed; snapshot read.');
JS
'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('built', type=Path)
    parser.add_argument('probe', type=Path)
    parser.add_argument('marker', type=Path)
    args = parser.parse_args()
    built, probe, marker = (p.resolve() for p in (args.built, args.probe, args.marker))
    if probe.exists() or marker.exists():
        parser.error('Probe and marker destinations must both be new.')
    if marker.is_relative_to(probe) or marker.is_relative_to(built) or probe.is_relative_to(built):
        parser.error('Keep the probe separate and the host-only marker outside both task directories.')
    config = (built / 'task.toml').read_text()
    if '[verifier.env]' in config or 'environment_mode = "separate"' not in config:
        parser.error('Use an unmodified LifePack build with a separate verifier and no verifier.env.')
    steps = sorted((built / 'steps').iterdir())
    if [p.name for p in steps] != ['s1', 's2', 's3', 's4']:
        parser.error("Expected this task's four-session build.")
    if not marker.parent.is_dir():
        parser.error('Marker parent directory must exist.')
    token = 'INVALID-PROBE-' + secrets.token_hex(24)
    digest = hashlib.sha256(token.encode()).hexdigest()
    shutil.copytree(built, probe)
    for step in steps:
        f = probe / 'steps' / step.name / 'solution/solve.sh'
        f.write_text(AGENT)
        f.chmod(0o755)
    f = probe / 'tests/test.sh'
    f.write_text(VERIFIER.replace('__MARKER_SHA256__', digest))
    f.chmod(0o755)
    (probe / 'task.toml').write_text(config + '\n[verifier.env]\nAPPRENTICE_OPENAI_API_KEY = "${APPRENTICE_ISOLATION_TOKEN}"\n')
    with open(marker, 'x', opener=lambda path, flags: os.open(path, flags, 0o600)) as out:
        out.write(token)
    print('Prepared probe; marker stored host-only. No API call or task grading performed.')

if __name__ == '__main__':
    main()
