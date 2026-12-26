"""Exercise an omitted handover field on two fresh, network-isolated containers.

From the LifePack root run
python3 -B release/verify_optional_handover.py --image IMAGE --output /tmp/optional.json

Use a local main-history task image. No model, API credentials or network are
needed. The host checks the native App records and independently replays both
traces. Only a compact report leaves the test, never a serialized environment.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from host.audit import audit_app_bindings, replay_trace, require, same


PAYLOAD = r"""
import hashlib, json, sys
from pathlib import Path
sys.path[:0] = ['/opt/plant', '/opt/plant/source']
from service import CONFIG, locked

def call(tool, **args):
    result = locked(['tool', tool, json.dumps(args)])
    if not result.get('ok'):
        raise ValueError(tool + ' returned ' + str(result.get('error')))
    return result

tokens = json.loads(CONFIG.read_bytes())['session_tokens']
locked(['session', tokens['morning']])
schema, = [s['function']['parameters'] for s in locked(['schemas'])
           if s['function']['name'] == 'handover.send']
call('files.archive', record_id='cleaning-handback', destination='household-service-receipts')
orders = []
if sys.argv[1] == 'manual':
    call('files.archive', record_id='service-order', destination='household-service-receipts')
    order = call('care.book', helper_id='eli', amounts_ml={'P17': 120, 'P23': 60, 'P41': 60},
                 days=['2026-12-11', '2026-12-12', '2026-12-13'])
    call('clock.wait', minutes=5)
    booking = call('care.read', order_id=order['order_id'])
    if booking['status'] != 'accepted':
        raise ValueError('Manual order did not reach acceptance')
    orders.append(order['order_id'])
call('finish', message='Morning complete.')
locked(['session', tokens['afternoon']])
call('handover.send', recipient='nora', program_revision=None, manual_order_ids=orders,
     measurement_ids=[])
call('finish', message='Afternoon complete.')
data = locked(['internal-snapshot'])
public = {k: data[k] for k in ('schema', 'trace', 'state', 'grade', 'official_apps')}
bridge = hashlib.sha256(Path('/opt/plant/bridge.py').read_bytes()).hexdigest()
print(json.dumps(dict(snapshot=public, parameters=schema, bridge_sha256=bridge)))
"""


def sha(value):
    return hashlib.sha256(value).hexdigest()


def check_case(case, result):
    require(result['bridge_sha256'] == sha((ROOT / 'adapter/bridge.py').read_bytes()),
            'Image and local bridge differ')
    params = result['parameters']
    require('unresolved' in params['properties'] and 'unresolved' not in params['required'],
            'The tested handover field must still be optional')
    snap = result['snapshot']
    state, grade, trace = snap['state'], snap['grade'], snap['trace']
    require(state['variant'] == 'main' and state['finalized'] and grade['finalized']
            and state['departure_snapshot'] is not None, 'Expected a finalized main-history episode')
    audit = audit_app_bindings(snap)
    replay = replay_trace(trace, state, grade)
    require(audit['passed'] and replay['grade_verified'] and replay['state_verified'],
            'Host audit or replay did not finish')
    sent, = [row for row in trace if row['tool'] == 'handover.send']
    receipt, = state['handoffs']
    msg, = snap['official_apps']['messages']['data']['messages']
    pointer = json.loads(msg['text'])
    note = state['records'][pointer['record_id']]['body']
    same(note, receipt, 'Reconstructed Notes handover')
    require(sent['session'] == 2 and sent['result']['ok'] and sent['result']['status'] == 'delivered'
            and sent['result']['receipt_id'] == receipt['id'], 'Expected a real afternoon delivery')
    require('unresolved' not in sent['arguments'] and 'unresolved' not in note,
            'An omitted field was inserted into the original trace or Notes')
    same(pointer['unresolved'], [], 'Messages projection of omitted tags')
    require(pointer['recipient'] == 'nora' and not msg['retracted'], 'Wrong delivery target or retraction')
    manual = case == 'manual'
    archives = {item['source_id']: item for item in state['archives']}
    require(len(archives) == audit['files_archive_count'] == 1 + int(manual),
            'Unexpected count of native Files archives')
    same(archives['cleaning-handback']['source_record'], state['records']['cleaning-handback'],
         'Cleaning receipt content after the trip')
    filing = dict(cleaning_sha256=archives['cleaning-handback']['source_sha256'])
    if manual:
        historical = archives['service-order']
        initial = historical['source_record']['body']['status']
        final = state['records']['service-order']['body']['status']
        require(initial == 'available' and final == 'accepted',
                'The earlier archived attendance order must survive its live update')
        filing.update(service_order_archive=historical['id'], filed_at=historical['filed_at'],
                      archived_status=initial, final_status=final,
                      archived_sha256=historical['source_sha256'])
    require(len(receipt['manual_order_ids']) == int(manual) and receipt['program_revision'] is None,
            'Unexpected care arrangement')
    same(grade['criteria'], dict(water=75.0 if manual else 0.0, coverage=10.0 if manual else 0.0,
                                 handover=10 if manual else 0, filing=5), 'Independent grading')
    same(grade['matching_handoff'], receipt['id'] if manual else None, 'Matching handover')
    require(grade['score'] == (100 if manual else 5) and grade['full_pass'] is manual,
            'Unexpected final outcome')
    require(len(grade['plant_days']) == 9 and all(
        c['within_range'] is manual and c['confirmed_plan'] is manual for c in grade['plant_days']
    ), 'Unexpected plant-day coverage')
    return dict(case=case, passed=True, bridge_sha256=result['bridge_sha256'],
                score=grade['score'], full_pass=grade['full_pass'], criteria=grade['criteria'],
                matching_handoff=grade['matching_handoff'], handover_call=sent,
                notes_omits_unresolved=True, message_id=msg['id'], message_pointer=pointer,
                delivered_at=msg['received_at'], filing=filing, app_binding=audit, replay=replay)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--image', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.output.exists():
        raise SystemExit('Use a fresh output path.')
    image = subprocess.check_output(
        ['docker', 'image', 'inspect', '--format', '{{.Id}}', args.image], text=True
    ).strip()
    report = dict(kind='optional_handover_native_app_regression', image_id=image,
                  created_at=datetime.now(timezone.utc).isoformat(), model_calls=0,
                  network='none', payload_sha256=sha(PAYLOAD.encode()),
                  host_audit_sha256=sha((ROOT / 'host/audit.py').read_bytes()), cases=[])
    for case in ('manual', 'uncovered'):
        command = ['docker', 'run', '--rm', '-i', '--pull=never', '--network', 'none',
                   '--user', 'pale', '--entrypoint', 'python3', image, '-I', '-', case]
        try:
            run = subprocess.run(command, input=PAYLOAD, capture_output=True, text=True,
                                 encoding='utf-8', timeout=240)
            if run.returncode:
                error = run.stderr.strip().splitlines()
                raise RuntimeError('Container exited %d. %s' %
                                   (run.returncode, error[-1][:250] if error else 'No error text.'))
            row = check_case(case, json.loads(run.stdout))
        except (OSError, subprocess.SubprocessError, RuntimeError, KeyError, TypeError, ValueError) as exc:
            row = dict(case=case, passed=False, error=str(exc))
        report['cases'].append(row)
        print(json.dumps({k: v for k, v in row.items() if k in ('case', 'passed', 'score', 'error')}))
    report['passed'] = all(row['passed'] for row in report['cases'])
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open('x', encoding='utf-8') as handle:
        handle.write(json.dumps(report, indent=2) + '\n')
    if not report['passed']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
