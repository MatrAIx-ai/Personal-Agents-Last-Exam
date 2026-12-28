"""Prepare a new Harbor task copy with a container-specific verifier lock.

This command does not read credentials, start Harbor or call a model. Live model
availability, semantic quality and spending authorization are separate checks.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import tomllib

PACKAGE = Path(__file__).resolve().parents[1]
TESTS = PACKAGE / 'tasks/apprentice-shift-bridge/tests'
LOCK_NAME = 'automatic-judge-config.json'
SOURCE_ENV = 'APPRENTICE_JUDGE_API_KEY'

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def prepare(built, output, *, model, revision, node_version, effort, tokens, timeout):
    built, output = Path(built).resolve(), Path(output).resolve()
    if output.exists() or output.is_relative_to(built):
        raise ValueError('Choose a new output directory outside the source build.')
    if not model.strip() or not revision.strip():
        raise ValueError('Explicit model and exact resolved revision required.')
    if not re.fullmatch(r'v\d+\.\d+\.\d+', node_version):
        raise ValueError('Exact verifier-container Node version required.')
    if effort not in ('none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'):
        raise ValueError('Invalid reasoning effort.')
    if tokens <= 0 or not 1000 <= timeout <= 300000:
        raise ValueError('Invalid token/time bounds.')
    if any(p.is_symlink() for p in built.rglob('*')):
        raise ValueError('Build must contain regular files, not symlinks.')
    config_text = (built / 'task.toml').read_text()
    task = tomllib.loads(config_text)
    marker = json.loads((built / 'lifepack-build.json').read_text())
    if marker.get('task_id') != 'apprentice-shift-bridge' or marker.get('probe'):
        raise ValueError('Use a normal Apprentice build, not an isolation probe.')
    verifier = task.get('verifier', {})
    if verifier.get('environment_mode') != 'separate' or verifier.get('env'):
        raise ValueError('Require separate verifier and no existing verifier environment.')
    if timeout + 5000 > verifier.get('timeout_sec', 0) * 1000:
        raise ValueError('Judge timeout must leave at least 5 seconds in verifier budget.')
    if any(step.get('verifier', {}).get('env') for step in task.get('steps', [])):
        raise ValueError('Step-specific verifier environment would override the lock.')
    for section in ['agent', 'environment']:
        if any(k.startswith('APPRENTICE_') for k in task.get(section, {}).get('env', {})):
            raise ValueError('Judge configuration must not appear in Agent/shared environment.')
    names = ['test.sh', 'test_outcomes.cjs', 'semantic-judge.cjs', 'judge-readings.cjs',
             'semantic-judge-prompt.md', 'openai-judge-provider.cjs']
    if (TESTS / 'judge-readings.json').exists() or (built / 'tests' / 'judge-readings.json').exists():
        names.append('judge-readings.json')
    source_hashes = {}
    for name in names:
        source_hashes[name] = sha(built / 'tests' / name)
        if source_hashes[name] != sha(TESTS / name):
            raise ValueError('Build verifier differs from this package: ' + name)
    if (built / 'tests' / LOCK_NAME).exists():
        raise ValueError('Build already has a judge lock.')
    lock = {
        'schema': 'apprentice.llm-judge-config/0.1', 'aggregation': 'single',
        'model': model, 'model_revision': revision,
        'settings': {'reasoning_effort': effort}, 'node_version': node_version,
        'timeout_ms': timeout, 'max_output_tokens': tokens,
        'provider_script': '/tests/openai-judge-provider.cjs',
        'provider_sha256': source_hashes['openai-judge-provider.cjs'],
        'prompt_sha256': source_hashes['semantic-judge-prompt.md'],
    }
    # Only a host-variable placeholder is written. No environment values are read.
    env = '\n[verifier.env]\nAPPRENTICE_JUDGE_CONFIG = "/tests/' + LOCK_NAME + '"\n'
    env += 'APPRENTICE_OPENAI_API_KEY = "$' + '{' + SOURCE_ENV + '}"\n'
    result_text = config_text + env
    assert tomllib.loads(result_text)['verifier']['env']['APPRENTICE_JUDGE_CONFIG'] == '/tests/' + LOCK_NAME
    shutil.copytree(built, output)
    lock_path = output / 'tests' / LOCK_NAME
    lock_path.write_text(json.dumps(lock, indent=2) + '\n')
    lock_path.chmod(0o600)
    (output / 'task.toml').write_text(result_text)
    record = {
        'schema': 'apprentice.judge-preparation/0.1',
        'source_build_sha256': sha(built / 'lifepack-build.json'),
        'source_task_toml_sha256': sha(built / 'task.toml'),
        'prepared_task_toml_sha256': sha(output / 'task.toml'),
        'verifier_source_sha256': source_hashes,
        'judge_lock_sha256': sha(lock_path),
        'node_version': node_version, 'credential_source_variable': SOURCE_ENV,
        'api_calls': 0, 'model_availability_verified': False,
        'semantic_quality_verified': False, 'spending_authorized': False,
    }
    (output / 'judge-preparation.json').write_text(json.dumps(record, indent=2) + '\n')
    return record

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('built', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--model', required=True)
    parser.add_argument('--revision', required=True)
    parser.add_argument('--node-version', required=True)
    parser.add_argument('--effort', required=True)
    parser.add_argument('--max-output-tokens', type=int, required=True)
    parser.add_argument('--timeout-ms', type=int, required=True)
    args = parser.parse_args()
    try:
        prepare(args.built, args.output, model=args.model, revision=args.revision,
                node_version=args.node_version, effort=args.effort,
                tokens=args.max_output_tokens, timeout=args.timeout_ms)
    except (ValueError, OSError, KeyError) as error:
        parser.error(str(error))
    print('Prepared separate-verifier configuration. No credentials read and no model invoked.')

if __name__ == '__main__':
    main()
