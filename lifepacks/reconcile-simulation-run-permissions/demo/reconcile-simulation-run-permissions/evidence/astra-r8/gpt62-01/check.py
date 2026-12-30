"""Offline checks for the R8 GPT-6.2 Astra records. An optional --build invokes PALE-Infra."""
import argparse
from collections import Counter
from decimal import Decimal
import hashlib
import json
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tarfile
import tempfile

sys.dont_write_bytecode = True
SHARED = Path(__file__).resolve().parent.parent/'attempt-01'
sys.path.insert(0, str(SHARED))
from diagnose import diagnose

HERE = Path(__file__).resolve().parent
SLUG = 'reconcile-simulation-run-permissions'


def read(p):
    return json.loads(p.read_bytes())


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def usage(file, cfg):
    costs = Counter()
    spent = count = 0
    guard = cfg['per_run_guard_usd'] * 1_000_000
    cap = cfg['max_completion_tokens']
    error = None
    for i, line in enumerate(file.read_bytes().splitlines(), 1):
        rec = json.loads(line)
        assert rec['index'] == i and error is None
        if 'fault' in rec:
            error = rec
            if rec['fault'] == 'budget guard':
                assert not rec['cost_unknown'] and spent + rec['reserve_micro_usd'] > guard
            continue
        assert rec['model'] == cfg['model'] and not rec['offline']
        assert rec['service_tier'] in ['default', 'standard']
        assert all(rec[k].startswith('sha256-') and len(rec[k]) == 71 for k in ('request_id', 'response_id'))
        u = rec['usage']
        prompt, out = u['prompt_tokens'], u['completion_tokens']
        details = u['prompt_tokens_details']
        cached = details['cached_tokens']
        written = details.get('cache_write_tokens', 0)
        assert written == details.get('cache_write_tokens_details', {}).get('ttl_30m_tokens', 0)
        assert 0 <= cached + written <= prompt <= rec['reserved_input_tokens'] <= 272000
        assert 0 <= out <= cap
        hold = 10 * rec['reserved_input_tokens'] + 40 * cap
        assert hold == rec['reserved_micro_usd'] and spent + hold <= guard
        charge = 10 * (prompt - cached) + (2 * cached + 4) // 5 + 40 * out
        assert charge == rec['estimated_micro_usd']
        spent += charge
        count += 1
        costs.update(ordinary_input=prompt-cached-written, cache_read=cached, cache_write=written, output=out)
    estimate = (8 * costs['ordinary_input'] + Decimal('0.40') * costs['cache_read'] +
                10 * costs['cache_write'] + 40 * costs['output']) / 1_000_000
    return dict(requests_with_usage=count, tokens=dict(costs), estimated_usd=str(estimate),
                controller_micro_usd=spent, interruption=error)


def audit(root):
    lock = read(HERE.parent/'freeze.json')
    for name, expected in lock['inputs'].items():
        assert digest(HERE.parents[4]/name) == expected, name
    cfg = read(root/'freeze.json')
    scripted = read(HERE.parent/'offline.json')['freeze']
    assert scripted['model'] == 'gpt-6-astra' and scripted['transport_sha256'] == lock['inputs']['authoring/cp21_transport.py']
    scripted.update(model='gpt-6.2-astra', transport_sha256='b85b0961bd7f2cec9ac698451ead767a0a7de8350f292dab08d07800727e2cde')
    assert set(cfg) == set(scripted)
    assert {k for k in cfg if cfg[k] != scripted[k]} == {'started', 'per_run_guard_usd', 'mode'}
    assert cfg['mode'] == 'live' and cfg['per_run_guard_usd'] == lock['planned_guard_usd_per_trial'] == 3
    assert cfg['task_sha256'] == lock['native_task_sha256'] and cfg['rubric_sha256'] == lock['rubric_sha256']
    assert cfg['model'] == 'gpt-6.2-astra' and cfg['reasoning_effort'] == 'high'
    assert cfg['hint_sessions'] == ['s2'] and cfg['hint'] == lock['hint']
    assert (root/'version.txt').read_bytes().strip() == b'pale-run 0.3.1'
    independent = read(root/'independent/verification.json')
    arms = {}
    total = Decimal(0)
    for group in ('unhinted', 'hinted'):
        if not (root/group).exists():
            assert group == 'hinted' and arms['unhinted']['score'] is None
            assert not (root/'hinted-usage.jsonl').exists()
            continue
        path, = (root/group/SLUG).glob('*/*/run.json')
        run = read(path)
        rd = path.parent
        assert run['hinted'] == (group == 'hinted') and run['user'] == 'rules'
        assert run['served']['agent']['models'] == [cfg['model']] and run['served']['agent']['effort'] == 'high'
        opts = run['options']
        assert (opts['seed'], opts['agent_retries'], opts['max_steps'], opts['memory']) == (0, 0, 45, 'full')
        results = diagnose(rd)
        check = independent[group]
        assert check['runner_verify'] == 0 and check['grade_sha256'] == digest(rd/'grade.json')
        assert read(rd/'grade.json') == read(root/'independent'/group/'regrade.json')
        assert results['score'] == check['score'] and results['passed'] == check['passed']
        cost = usage(root/(group+'-usage.jsonl'), cfg)
        total += Decimal(cost['estimated_usd'])
        if results['score'] is not None:
            assert cost['interruption'] is None and results['sessions'] == ['s1','s2','s3']
            assert cost['requests_with_usage'] == sum(s['usage']['model_requests'] for s in run['sessions'])
            outcome = read(root/(group+'-verifier')/'outcome.json')
            assert results['native_items'] == check['points'] == outcome['items']
            assert all(results['native_flags'][k] == check[k] == outcome[k] for k in ('F1', 'F2'))
            assert outcome['score'] == check['score'] and outcome['pass'] == check['passed']
            assert digest(root/(group+'-verifier')/'state.json') == check['state_sha256']
        arms[group] = dict(**results, usage=cost, tool_calls=[s['tool_calls'] for s in run['sessions']])
    verdict = None
    if len(arms) == 2 and all(v['score'] is not None for v in arms.values()):
        u, h = arms.values()
        met = not u['passed'] and u['score'] < 50 and h['passed'] and h['score'] == 100
        qual = read(root/'qualification.json')
        assert len(qual['models']) == len(qual['tasks']) == 1 and qual['models'][0]['roster'] == cfg['model']
        model = qual['models'][0]
        assert model['unhinted']['counted'] == 1 and model['unhinted']['passed'] == int(u['passed'])
        assert model['unhinted']['mean_percent'] == u['score']
        assert model['hinted'] == dict(runs=1, full_score_and_passed=int(h['passed'] and h['score'] == 100))
        verdict = qual['tasks'][0]['verdict']
        assert model['verdict'] == verdict
        assert (verdict == 'met') == met == independent['qualified']
        summary = read(root/'summary.json')
        assert summary['freeze'] == cfg and summary['qualification'] == verdict
        assert [r['arm'] for r in summary['trials']] == ['unhinted', 'hinted']
        for trial in summary['trials']:
            arm = arms[trial['arm']]
            assert trial['served']['models'] == arm['models'] == [cfg['model']]
            assert trial['served']['effort'] == cfg['reasoning_effort']
            assert trial['calls'] == arm['tool_calls'] and not trial['offline_replies']
            assert trial['model_calls'] == arm['usage']['requests_with_usage']
            assert trial['estimated_usd'] == arm['usage']['controller_micro_usd'] / 1_000_000
            assert trial['hint_sessions'] == (['s2'] if arm['hinted'] else [])
        assert [row['score'] for row in summary['trials']] == [u['score'], h['score']]
    else:
        assert independent['qualified'] is None and not (root/'qualification.json').exists()
    return dict(model=cfg['model'], effort=cfg['reasoning_effort'], started=cfg['started'],
                qualification=verdict, arms=arms, total_rate_estimate_usd=str(total))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build', type=Path, help='separately built native task parent directory')
    args = parser.parse_args()
    assert digest(SHARED/'diagnose.py') == '5cadeb1ffb8a23a4e55b490a2c2491bd96f9d595b779c7292d25ed8397449992'
    assert digest(SHARED/'regrade.py') == '941b321cd3d3febf5ac4c8f3f40317636995ec13cf1d163ace6ede24af3c6a23'
    assert digest(HERE/'stage62.py') == '099b92b215ef985edfcec4172fb4aed5f67fec22e00fc28a44f9d860cb69d2ef'
    report = read(HERE/'report.json')
    source = HERE/'records.tar.gz'
    assert report['archive_sha256'] == digest(source)
    assert report['provenance']['evaluated_commit'] == 'cf0f920e03cff3d8996e0447b3c1bcbc96c31a57'
    assert report['provenance']['workflow_commit'] == '7bd2673f3d07f0189a9a27a2ec82897ca16f6bde'
    assert report['provenance']['run_url'] == 'https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/51413425556'
    assert report['provenance']['dispatch'] == 'PALE 379 / live-62-cf0f920 / cf0f920'
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)/'rec'
        # Reconstruct only the controller in a temporary directory. No model client is started.
        stage = Path(tmp)/'stage'
        package = HERE.parents[4]
        (stage/'authoring').mkdir(parents=True)
        (stage/'manifest.json').write_bytes((package/'manifest.json').read_bytes())
        for file in (package/'authoring').glob('*.py'):
            (stage/'authoring'/file.name).write_bytes(file.read_bytes())
        subprocess.run([sys.executable, '-B', HERE/'stage62.py'], cwd=stage, check=True, stdout=subprocess.PIPE)
        transport = stage/'authoring62/cp21_transport.py'
        assert digest(transport) == 'b85b0961bd7f2cec9ac698451ead767a0a7de8350f292dab08d07800727e2cde'
        with tarfile.open(source) as tf:
            for member in tf:
                path = PurePosixPath(member.name)
                assert member.isfile() and not path.is_absolute() and '..' not in path.parts
                assert ':' not in member.name and '\\' not in member.name
                f = root/path
                assert not f.exists()
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_bytes(tf.extractfile(member).read())
        result = audit(root)
        assert result == report['review']
        if args.build:
            fresh = Path(tmp)/'fresh'
            subprocess.run([sys.executable, '-B', SHARED/'regrade.py', args.build, root, fresh], check=True)
            assert read(fresh/'verification.json') == read(root/'independent/verification.json')
        for arm, r in result['arms'].items():
            print(arm, r['score'], r['passed'], r['usage']['requests_with_usage'], 'responses')
        print('Qualification:', result['qualification'], 'Estimated USD:', result['total_rate_estimate_usd'])


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Run without -O')
    main()
