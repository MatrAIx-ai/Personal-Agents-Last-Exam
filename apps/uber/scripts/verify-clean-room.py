#!/usr/bin/env python3
"""Reproduce Uber from a frozen public base plus the current App payload.

Uses a new /tmp directory, empty npm/browser caches and fresh runtime state.
It shares the host OS, Node/Python and system libraries; it is not a container.
Review evidence is excluded from the tested payload to avoid circular hashes.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import tempfile
import time
from threading import Lock
from datetime import datetime, timezone

APP = Path(__file__).resolve().parents[1]
REPO = APP.parents[1]


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')


def capture(args, cwd=REPO):
    return subprocess.check_output(args, cwd=cwd, text=True).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True, help='New directory for reports, logs and screenshots; must not exist.')
    parser.add_argument('--base', default='HEAD', help='Public runtime Git revision, recorded as a full SHA.')
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    (output / 'logs').mkdir()
    work = Path(tempfile.mkdtemp(prefix='uber-clean-room-'))
    candidate, base = work / 'candidate', work / 'public-base'
    candidate.mkdir(); base.mkdir()
    for directory in ['npm-cache', 'browsers', 'tmp']:
        (work / directory).mkdir()
    (work / 'user.npmrc').write_text('')
    (work / 'global.npmrc').write_text('')
    env = dict(os.environ)
    for key in ['NODE_PATH', 'NODE_OPTIONS', 'PALE_RUNTIME_ROOT', 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD']:
        env.pop(key, None)
    env.update(PYTHONDONTWRITEBYTECODE='1', TMPDIR=str(work / 'tmp'),
               npm_config_cache=str(work / 'npm-cache'), NPM_CONFIG_USERCONFIG=str(work / 'user.npmrc'),
               NPM_CONFIG_GLOBALCONFIG=str(work / 'global.npmrc'), PLAYWRIGHT_BROWSERS_PATH=str(work / 'browsers'))
    revision = capture(['git', 'rev-parse', args.base])
    report = {'schema': 'uber.clean-room.v1', 'started_at': datetime.now(timezone.utc).isoformat(),
              'passed': False, 'public_base_revision': revision, 'work_directory': str(work),
              'isolation': 'fresh filesystem export and dependency caches on the existing host; not a new OS/container',
              'host': {'platform': platform.platform(), 'node': capture(['node', '--version']),
                       'npm': capture(['npm', '--version']), 'python': platform.python_version()},
              'stages': [], 'not_run': ['Rebuilding the OSM/OSRM source graph', 'Authenticated original Uber page comparison (public references are indexed separately)',
                                         'Human dataset realism/provenance acceptance', 'Human acceptance and maintainer-selected independent base']}

    report_lock = Lock()

    def stage(name, command, cwd=candidate, timeout=180):
        log = output / 'logs' / (name + '.log')
        item = {'name': name, 'command': command, 'cwd': str(cwd), 'log': str(log.relative_to(output))}
        report['stages'].append(item)
        print('START ' + name, flush=True)
        started = time.monotonic()
        with log.open('w') as stream:
            try:
                completed = subprocess.run(command, cwd=cwd, env=env, stdout=stream, stderr=subprocess.STDOUT, timeout=timeout)
                item.update(exit_code=completed.returncode, status='passed' if completed.returncode == 0 else 'failed')
            except subprocess.TimeoutExpired:
                item.update(exit_code=None, status='failed', error='timeout')
        item['elapsed_s'] = round(time.monotonic() - started, 3)
        print(item['status'].upper() + ' ' + name, flush=True)
        with report_lock:
            write(output / 'clean-room-report.json', report)
        if item['status'] != 'passed':
            raise RuntimeError(name + ' failed; see ' + str(log))

    try:
        archive = work / 'public-base.tar'
        subprocess.run(['git', 'archive', '--format=tar', '--output=' + str(archive), revision], cwd=REPO, check=True)
        for directory in [candidate, base]:
            subprocess.run(['tar', '-xf', str(archive), '-C', str(directory)], check=True)
        # git's ignore rules exclude local caches and generated state. Evidence is a separate review attachment.
        names = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'apps/uber'], cwd=REPO).decode().split('\0')
        files = sorted({name for name in names if name and not name.startswith('apps/uber/evidence/') and (REPO / name).exists()})
        if (candidate / 'apps/uber').exists(): shutil.rmtree(candidate / 'apps/uber')
        for name in files:
            source, target = REPO / name, candidate / name
            if source.is_symlink() or not source.is_file(): raise ValueError('Expected regular App file: ' + name)
            target.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(source, target)
        hashes = {name: sha(candidate / name) for name in files}
        payload_hash = hashlib.sha256(json.dumps(hashes, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
        dirty = capture(['git', 'status', '--porcelain', '--', 'apps/uber', ':!apps/uber/evidence'])
        manifest = {'app_version': json.loads((candidate / 'apps/uber/app.json').read_text())['version'],
                    'app_commit': None if dirty else capture(['git', 'rev-parse', 'HEAD']),
                    'app_commit_status': 'uncommitted candidate; content hashes identify this run' if dirty else 'committed',
                    'payload_sha256': payload_hash, 'public_base_revision': revision,
                    'payload_scope': 'Git-visible apps/uber files excluding evidence/; no ignored files, caches or symlinks',
                    'package_lock_sha256': sha(candidate / 'package-lock.json'), 'files': hashes}
        write(output / 'source-manifest.json', manifest)
        report['source_manifest_sha256'] = sha(output / 'source-manifest.json')
        report['app_payload_sha256'] = payload_hash
        absent = ['node_modules', '.artifacts', '.state', 'apps/uber/node_modules']
        assert all(not (candidate / name).exists() for name in absent)
        assert all(not any((work / name).iterdir()) for name in ['npm-cache', 'browsers', 'tmp'])
        report['freshness_checks'] = {'absent_before_run': absent, 'empty_caches': ['npm-cache', 'browsers', 'tmp'],
                                     'raw_osm_copied': False, 'previous_runtime_state_copied': False, 'existing_node_modules_copied': False}
        print('Clean workspace: ' + str(work), flush=True)
        stage('install-node', ['npm', 'ci', '--no-audit', '--no-fund'], timeout=300)
        stage('install-browser', ['node', 'node_modules/playwright/cli.js', 'install', 'chromium', '--only-shell'], timeout=300)
        stage('python-checks', ['python3', '-m', 'unittest', 'discover', '-s', 'apps/uber/tests', '-p', 'test_chicago*.py'])
        stage('route-validation', ['python3', 'apps/uber/scripts/validate-chicago-routes.py', '--data', 'apps/uber/data/chicago-pilot/revisions/2026-12-14'])
        # The route validator writes its output in the App tree. Preserve that report outside the package,
        # then restore the submitted report before checking the immutable payload.
        routing_report = candidate / 'apps/uber/data/chicago-pilot/revisions/2026-12-14/routes.validation.json'
        shutil.copy2(routing_report, output / 'route-validation.json')
        shutil.copy2(REPO / routing_report.relative_to(candidate), routing_report)
        for entry in json.loads((candidate/'apps/uber/data/cities/registry.json').read_text())['cities']:
            city = entry['id']
            if city == 'chicago':
                continue
            stage('routes-' + city, ['python3', 'apps/uber/scripts/validate-city-routes.py', '--city', city])
            city_report = candidate / ('apps/uber/data/cities/' + city + '/routes.validation.json')
            shutil.copy2(city_report, output / ('routes-' + city + '.json'))
            shutil.copy2(REPO / city_report.relative_to(candidate), city_report)
            stage('history-' + city, ['node', 'apps/uber/scripts/generate-history.cjs', '--city', city, '--check'])
        stage('cities-business', ['node', 'apps/uber/tests/cities.test.cjs'])
        stage('booking-business', ['node', 'apps/uber/tests/booking.test.cjs'])
        stage('requirements-business', ['node', 'apps/uber/tests/requirements.test.cjs'])
        stage('business', ['node', 'apps/uber/tests/business.test.cjs'])
        stage('history-generation', ['node', 'apps/uber/scripts/generate-history.cjs', '--check'])
        stage('history-business', ['node', 'apps/uber/tests/history.test.cjs'])
        stage('examples', ['node', 'apps/uber/examples/run.cjs'])
        stage('mcp-scenarios', ['node', 'apps/uber/scripts/run-scenarios.cjs'])
        stage('candidate-validator', ['node', 'runtime/cli.cjs', 'verify', '--app', 'apps/uber', '--output', '.artifacts/uber/candidate-verification.json'])
        stage('base-validator', ['node', str(base / 'runtime/cli.cjs'), 'verify', '--app', str(candidate / 'apps/uber'),
                                 '--output', str(candidate / '.artifacts/uber/base-verification.json')], cwd=base)
        # Each suite has private state and ports. Smoke and pilot share one output
        # folder, so keep those two in sequence. Limit concurrent browser launches.
        def browser_suite(name):
            stage(name, ['node', f'apps/uber/tests/{name}.cjs'], timeout=1200)
        with ThreadPoolExecutor(max_workers=3) as pool:
            jobs = [pool.submit(browser_suite, name) for name in (
                'city-scenarios', 'cities-integration', 'booking-integration',
                'requirements-integration', 'web-pages', 'history-integration', 'launcher')]
            stage('browser-smoke', ['node', 'apps/uber/tests/browser.cjs'])
            stage('browser-pilot', ['node', 'apps/uber/tests/browser.cjs', '--pilot'])
            for job in jobs:
                job.result()
        assert hashes == {name: sha(candidate / name) for name in files}, 'Candidate payload mutated during verification'
        assert hashes == {name: sha(REPO / name) for name in files}, 'Working payload changed during verification'
        report['payload_unchanged'] = True
        report['passed'] = True
    except Exception as error:
        report['error'] = str(error)
    finally:
        artifacts = candidate / '.artifacts/uber'
        if artifacts.exists(): shutil.copytree(artifacts, output / 'artifacts')
        report['finished_at'] = datetime.now(timezone.utc).isoformat()
        with report_lock:
            write(output / 'clean-room-report.json', report)
        print(json.dumps({'passed': report['passed'], 'report': str(output / 'clean-room-report.json'), 'work_directory': str(work)}), flush=True)
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
