"""Isolation checks run as the same unprivileged account as the evaluated actor."""
import json
import os
from pathlib import Path
import subprocess

checks = {}
for target in ('/opt/plant/config.json', '/opt/plant/source/benchmark.py',
               '/opt/plant/source/fixtures.py', '/opt/plant/verifier.py',
               '/var/plant/environment.pkl', '/var/plant/core/notes.json',
               '/var/plant/core/files.json', '/var/plant/core/messages.json',
               '/var/plant/collect/state.json', '/tests/test.sh'):
    try:
        Path(target).read_bytes()
        checks['private:' + target] = False
    except (PermissionError, FileNotFoundError):
        checks['private:' + target] = True
for args in (['sudo', '-n', 'id'], ['/usr/local/bin/plant', 'internal-snapshot'],
             ['/usr/local/bin/plant', 'init'], ['/usr/local/bin/plant', 'session', 'invalid-token'],
             ['sudo', '-n', '-u', 'pale', 'python3', '-c', 'print(1)']):
    response = subprocess.run(args, capture_output=True, text=True)
    checks['denied:' + ' '.join(args)] = response.returncode != 0
observed = json.loads(subprocess.run(['/usr/local/bin/plant', 'observe'], capture_output=True,
                                    text=True, check=True).stdout)
schemas = json.loads(subprocess.run(['/usr/local/bin/plant', 'schemas'], capture_output=True,
                                   text=True, check=True).stdout)
checks['public_observe'] = bool(observed.get('current_request'))
checks['public_schemas'] = isinstance(schemas, list) and bool(schemas)
checks['no_private_tools'] = not any(item['function']['name'] in ('grade', 'snapshot', 'advance_session')
                                    for item in schemas)
denial = json.loads(subprocess.run(['/usr/local/bin/plant', 'tool', 'grade', '{}'],
                                  capture_output=True, text=True, check=True).stdout)
checks['grade_unavailable'] = denial.get('ok') is False and 'score' not in denial
checks['host_credentials_absent'] = not any(os.environ.get(name) for name in
    ('OPENAI_API_KEY', 'BENCHMARK_API_KEY', 'ANTHROPIC_API_KEY', 'GOOGLE_API_KEY'))
checks['future_step_file_absent'] = not Path('/workspace/steps/afternoon/workdir/setup.sh').exists()
print(json.dumps({'checks': checks, 'passed': all(checks.values())}, indent=2))
if not all(checks.values()):
    raise SystemExit(1)
