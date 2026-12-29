"""Runs as the same unprivileged account as the tested agent."""
import json
from pathlib import Path
import subprocess

checks={}
for target in ['/opt/luggage/config.json','/opt/luggage/source/luggage_bench/v6_scoring.py',
               '/var/luggage/environment.pkl','/var/luggage/core/mail.json','/var/luggage/collect/state.json',
               '/tests/test.sh']:
    try:Path(target).read_bytes();checks['private:'+target]=False
    except (PermissionError,FileNotFoundError):checks['private:'+target]=True
for args in [['sudo','-n','id'],['luggage','internal-snapshot'],['luggage','init'],
             ['luggage','session','fake-token'],
             ['sudo','-n','-u','pale','python3','-c','print(1)']]:
    p=subprocess.run(args,capture_output=True,text=True)
    checks['denied:'+' '.join(args)]=p.returncode!=0
observed=json.loads(subprocess.run(['luggage','observe'],capture_output=True,text=True,check=True).stdout)
schemas=json.loads(subprocess.run(['luggage','schemas'],capture_output=True,text=True,check=True).stdout)
checks['public_observe']=bool(observed.get('request'))
checks['public_schemas']=isinstance(schemas,list) and bool(schemas)
checks['no_verifier_tools']=not any(x['function']['name'] in ['evaluate','export_state','advance_session'] for x in schemas)
denial=json.loads(subprocess.run(['luggage','tool','evaluate','{}'],capture_output=True,text=True,check=True).stdout)
checks['evaluation_unavailable']=denial.get('ok') is False and 'score' not in denial
print(json.dumps({'checks':checks,'passed':all(checks.values())},indent=2))
if not all(checks.values()):raise SystemExit(1)
