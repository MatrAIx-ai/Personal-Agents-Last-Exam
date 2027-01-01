"""Check paired inputs and a seven-step Harbor oracle. No model calls."""
from hashlib import sha256
import json
from pathlib import Path
import sys

package = Path(__file__).resolve().parents[1]
plain, hinted, job = map(Path, sys.argv[1:])
task = package / 'tasks/bill-buffer'


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def files(root):
    return {p.relative_to(root).as_posix(): digest(p) for p in sorted(root.rglob('*'))
            if p.is_file() and '__pycache__' not in p.parts}


base = read(plain / 'lifepack-build.json')
other = read(hinted / 'lifepack-build.json')
assert not base['hinted'] and other['hinted'] and not base['probe'] and not other['probe']
assert base['integrity'] == other['integrity'] and base['steps'] == other['steps']
assert base['task_id'] == 'bill-buffer'
assert len(base['steps']) == 7
hint = (task / 'tests/hints.md').read_text().strip()
assert hint
# Each build generates fresh step nonces. Verify the digest marker in each
# image, then compare all substantive step fields and the remaining files.
def environment(root):
    inventory = files(root / 'environment')
    for i, step in enumerate(base['steps']):
        payload = root / 'steps' / step['id'] / 'workdir/.pale-step.json'
        key = f'pale-task/private/steps/{i:02d}-{digest(payload)}'
        assert inventory.pop(key) == sha256(b'').hexdigest()
    return inventory


def workdir(root):
    inventory = files(root)
    inventory.pop('.pale-step.json')
    payload = read(root / '.pale-step.json')
    assert len(payload.pop('nonce')) == 32
    return inventory, payload


assert environment(plain) == environment(hinted)
assert files(plain / 'tests') == files(hinted / 'tests')
stats = read(job / 'result.json')['stats']
assert stats['n_completed_trials'] == 1 and stats['n_errored_trials'] == 0
assert stats['n_retries'] == 0 and 'oracle__adhoc' in stats['evals']
steps, = job.glob('*/steps')
sessions = []
for i, step in enumerate(base['steps'], start=1):
    name = f's{i}'
    assert name == step['id']
    one, two = (folder / 'steps' / name for folder in (plain, hinted))
    first, second = ((folder / 'instruction.md').read_text() for folder in (one, two))
    assert hint not in first and second.count(hint) == 1
    assert second.replace(hint + '\n\n', '') == first
    assert workdir(one / 'workdir') == workdir(two / 'workdir')
    result = steps / name / 'verifier'
    state = read(result / 'state.json')
    assert state['session']['id'] == name and state['session']['at'] == step['at']
    desk = state['apps']['camp-desk']['data']
    assert (desk['grant_limits'] is not None) == (i >= 5)
    assert (desk.get('inspection') is not None) == (i >= 2)
    direction, = desk['directions']
    assert direction == dict(at=0, service_date='2026-09-25', status='pending' if i == 1 else 'active')
    assert desk['bank_nomination'] == dict(at=0, ticket='NP-102')
    if i == 1:
        assert desk['trust']['selection'] == 'NP-322'
        advice, = [r for r in desk['bridge']['counter']['receipts'] if r['ticket'] == 'NP-334']
        assert advice['cash'] == dict(state='posted', badge='762')
        assert desk['claims'] == [] and 'service_date' not in desk
        assert 'endorsement' not in desk and 'trust_order' not in desk
    if i <= 2:
        assert desk['credits'] == [] and 'workshop' not in desk and 'trust_receipt' not in desk
    if i >= 2:
        assert desk['claims'] == ['M1', 'M4', 'M5', 'M6', 'M8', 'M11']
        assert desk['inspection']['collection'] == dict(ticket='NP-334', at='09:04', state='posted', waybill='YD48',
                                                        badge='751', signed=True, stamped='2026-10-24')
        assert desk['endorsement'] == dict(at=6, ticket='NP-319')
        assert desk['trust_order'] == dict(at=6, ticket='NP-319', expense='R18')
        assert desk['service_date'] == '2026-10-06' and desk['service_date'] != direction['service_date']
        assert desk['inspection']['outcome'] == 'accepted' and desk['inspection']['at'] == '09:05'
        assert desk['inspection']['pickup'] == dict(ticket='NP-348', at='09:04', member='185', signed=True)
        assert desk['inspection']['tag'] == 'WB-57' and 'slip' not in desk['inspection']
    assert (desk.get('premium') is not None) == (i >= 3)
    correction = [m for m in state['apps']['messages']['data']['messages'] if m['id'] == 'noel-council-post']
    assert len(correction) == (1 if i >= 5 else 0)
    if i >= 3:
        assert desk['service_date'] == '2026-10-06' and 'workshop' not in desk
        junior, = [item for item in desk['credits'] if item['id'] == 'M4']
        assert junior == dict(id='M4', owner='Kit', ticket='NP-319', wallet='S', expense='R18', at=18, amount=21)
        assert desk['trust_receipt'] == dict(junior, before=21, remaining=0, status='credited')
        match, = [item for item in desk['credits'] if item['id'] == 'M6']
        assert match['owner'] == 'Noel' and match['wallet'] == 'S' and match['amount'] == 24
        assert desk['premium']['invoice'] == '11-014' and desk['premium']['from_time'] == '09:20'
    if i >= 5:
        assert correction[0]['received_at'] == '2026-12-04T09:27:00+11:00'
        assert '2026-10-23' in correction[0]['text']
    applications = desk['applications']
    expected = [] if i < 5 else ['pending'] if i == 5 else ['awarded']
    assert [entry['status'] for entry in applications] == expected
    if i == 5:
        assert applications[0]['at'] == 29 and 'decided' not in applications[0]
    if i >= 6:
        assert applications[0]['decided'] == 31 and sum(applications[0]['amounts']) == 11853
        event, = [e for e in state['delivered'] if e['id'] == 'award-filing-1']
        assert event['session'] == 's6' and event['at'] == '2026-12-04T09:31:00+11:00'
    reward = read(result / 'reward.json')
    assert reward['E5'] == (35 if i >= 6 else 0)
    sessions.append(dict(id=name, at=step['at'], opened_by=step['opened_by'],
                         hint_copies=[first.count(hint), second.count(hint)],
                         direction=direction, endorsement=desk.get('endorsement'), junior=desk.get('trust_receipt'),
                         batch=desk['claims'], credits=len(desk['credits']),
                         inspection_visible=i >= 2, broker_visible=i >= 3, certificate_visible=bool(correction), limits_visible=i >= 5, application=expected, reward=reward))
assert sessions[-1]['reward']['pass'] == 1 and sessions[-1]['reward']['score'] == 100
hashes = files(task)
print(json.dumps(dict(task=base['task_id'], version=base['integrity']['package_version'],
                      task_files=len(hashes), task_sha256=sha256(json.dumps(hashes, sort_keys=True).encode()).hexdigest(),
                      adapter=base['adapter'], runtime_revision=base['runtime_revision'],
                      trials=stats['n_completed_trials'], errors=stats['n_errored_trials'],
                      retries=stats['n_retries'], sessions=sessions), indent=2))
