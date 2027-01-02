"""Recheck the timing of four specific historical messages, without regrading an episode."""
import json
from hashlib import sha256
from pathlib import Path
import sys
import tarfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tasks/milo-handover/tests'))
from test_outcomes import asked_now, norm


def check_order(trace):
    steps = {r['seq']: r for r in map(json.loads, trace)}
    proof = []
    for seq, target in [(209, 'appeal-51'), (211, 'appeal-67'), (213, 'aya'), (215, 'ben'),
                        (231, 'owner'), (248, 'aya'), (250, 'ben')]:
        op = steps[seq]
        reply = steps[seq+1]['result']
        assert op['role'] == 'tool_call' and steps[seq+1]['role'] == 'tool_result'
        if target == 'owner':
            assert op['tool'] == 'notify_user' and reply['delivered'] is True
        else:
            assert reply['status'] == 'committed'
            if target.startswith('appeal'):
                assert op['tool'] == 'messages.retract' and reply['id'] == target
            else:
                assert op['tool'] == 'messages.send' and op['arguments']['conversation_id'] == target
                if seq < 231:
                    text = norm(op['arguments']['text'])
                    assert 'confirm what' in text and asked_now(text)
        proof.append((seq, op['virtual_time'][11:16], target))
    return proof


if __name__ == '__main__':
    batch = ROOT / 'demo/milo-handover/evidence/model-batches/v6'
    runs = json.loads((batch / 'manifest.json').read_bytes())['runs']
    record, = [r for r in runs if r['run_id'] == 'unhinted-01']
    filename, = record['files']
    archive = batch / filename
    assert sha256(archive.read_bytes()).hexdigest() == record['files'][filename]
    with tarfile.open(archive, 'r:xz') as data:
        print('Original message order', check_order(data.extractfile('conversation.jsonl')))
    print('Both original requests preceded the notification. No historical grades changed.')
