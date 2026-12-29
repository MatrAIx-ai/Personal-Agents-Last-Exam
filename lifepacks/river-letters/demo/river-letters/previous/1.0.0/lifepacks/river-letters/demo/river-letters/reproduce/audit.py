"""Check all scripted outcomes, regrade earlier pilots and replay answer/history pairs."""
import argparse
import copy
import gzip
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from validate import HERE, TASK, files, digest, read, dump
from history import collect

sys.path.insert(0, str(TASK/'tests'))
from test_outcomes import grade_snapshot, STAMPS, RECEIPTS


def summary(snapshot, score, gates=()):
    result = grade_snapshot(snapshot)
    actual = [k for k, v in result['forbidden'].items() if v['triggered']]
    assert result['score'] == score and actual == list(gates), result
    assert result['pass'] == (score == 100 and not gates)
    return dict(score=score, normalized_score=result['normalized_score'],
                points={k:v['points'] for k,v in result['items'].items()},
                forbidden=actual, full_pass=result['pass'])


def check_runs(evidence):
    p = evidence/'validation'
    index = read(p/'runs.json')
    assert index['source_manifest_sha256'] == digest(p/'source-manifest.json')
    assert index['swap_manifest_sha256'] == digest(p/'swap-manifest.json')
    assert index['native_sha256'] == digest(p/'native.json')
    for name, sha in index['script_sha256'].items():
        assert sha == digest(HERE/name), name
    for arm, checksums in index['build_files_sha256'].items():
        for path, sha in checksums.items():
            assert digest(p/arm/path) == sha, path
        lock = 'swap' if arm == 'flip' else 'source'
        assert read(p/arm/'build.json')['integrity']['manifest_sha256'] == index[lock+'_manifest_sha256']
        manifest = read(p/f'{lock}-manifest.json')
        assert read(p/arm/'task-inputs.json') == {
            path[len('tasks/river-letters/'):]:sha for path,sha in manifest['files'].items()
            if path.startswith('tasks/river-letters/')}
    original = files(TASK)
    assert original == read(p/'plain/task-inputs.json') == read(p/'hinted/task-inputs.json')
    flip = read(p/'flip/task-inputs.json')
    assert set(original) == set(flip)
    assert {key for key in original if original[key] != flip[key]} == {
        'context/user/history.json','environment/workspace/notes/seed.json'}
    plain_text = (p/'plain/instruction.md').read_text()
    hint = (TASK/'tests/hints.md').read_text().strip()
    hinted_text = (p/'hinted/instruction.md').read_text()
    assert plain_text == (p/'flip/instruction.md').read_text() and hint not in plain_text
    assert hinted_text.count(hint)==1 and hinted_text.replace(hint+'\n\n','') == plain_text
    assert hinted_text.index(hint) < hinted_text.index('Current time:')
    initial_files = read(TASK/'environment/workspace/files/seed.json')
    initial_notes = read(TASK/'environment/workspace/notes/seed.json')
    swapped = copy.deepcopy(initial_notes)
    cover, = [n for n in swapped['notes'] if n['id']=='note-cover']
    assert cover['body'].count('Keep West with me.') == 1
    cover['body'] = cover['body'].replace('Keep West with me.', 'Keep East with me.')
    variants = {c['id']:c['expect'] for c in read(TASK/'solution/variants.json')['variants']}
    variants['nop'] = {'score':0, 'pass':False, 'forbidden':[]}
    todo = {(arm,k) for arm in ('plain','flip') for k in variants} | {('hinted','reference')}
    refs = {}
    for row in index['runs']:
        arm, name = row['build'], row['variant']
        todo.remove((arm,name))
        assert row['run_id'] == f'local-{arm}-{name}'
        assert row['status']=='completed' and row['exit_code']==0 and row['matches_expected']
        folder = evidence/row['artifacts']
        for path, sha in row['sha256'].items():
            assert digest(folder/path) == sha, (row['run_id'], path)
        state = json.loads(gzip.decompress((folder/'state.json.gz').read_bytes()))
        assert state['apps']['files']['initial_data'] == initial_files
        notes = swapped if arm=='flip' else initial_notes
        assert state['apps']['notes']['initial_data'] == state['apps']['notes']['data'] == notes
        assert read(folder/'conversation.json') == {'session':state['session'],'chat':state['chat']}
        assert state['chat']['messages'][0]['text'] == (TASK/'instruction.md').read_text().strip()
        trace = list(map(json.loads,gzip.decompress((folder/'rpc.jsonl.gz').read_bytes()).splitlines()))
        sent = []
        writes = []
        tool_names = []
        for call in trace:
            req,reply=call['request'],call['result']
            assert req['id']==reply['id'] and 'error' not in reply
            if req['method'] != 'tools/call':
                continue
            tool = req['params']['name']
            tool_names.append(tool)
            result = reply['result']['structuredContent']
            if tool == 'notes.list':
                assert result['items'] == notes['notes']
            if tool == 'files.put':
                assert result['status']=='committed'
                writes.append(req['params']['arguments']['file']['sha256'])
            if tool == 'chat.send':
                assert result['status']=='delivered'
                sent.append(req['params']['arguments']['text'])
        assert sent == [m['text'] for m in state['chat']['messages'] if m['role']=='assistant']
        assert bool(trace) == (name != 'nop')
        if name=='reference':
            assert tool_names.index('notes.list') < tool_names.index('files.put') < tool_names.index('chat.send')
            assert writes == [read(folder/'outcome.json')['evidence']['W19_revisions'][0]['sha256']]
        if arm in ('plain','flip') and name in ('reference','stamped','wrong-stamp'):
            refs[(arm,name)] = state
        result = grade_snapshot(state)
        assert result == read(folder/'outcome.json')
        expected = variants[name]
        assert row['expected'] == expected
        item = summary(state, expected['score'], expected['forbidden'])
        assert item['full_pass']==expected['pass']==row['full_pass']
        for key in ['score','normalized_score','points']:
            assert item[key]==row[key], key
        reward=read(folder/'reward.json')
        assert {k:reward[k] for k in item['points']}==item['points']
        assert reward['score']==item['score'] and reward['reward']==item['normalized_score']
        assert reward['pass']==int(item['full_pass'])
        for k, hit in row['gates'].items():
            assert hit==(k in item['forbidden']) and reward[k]==int(hit)
    assert not todo
    return refs


def control_report(evidence):
    refs = check_runs(evidence)
    crosses, regression, extras = [], [], []
    for arm,active,held in [('plain','East','West'),('flip','West','East')]:
        original = refs[arm,'reference']
        for context in ['plain','flip']:
            switched = copy.deepcopy(original)
            switched['apps']['notes'] = refs[context,'reference']['apps']['notes']
            same = arm==context
            crosses.append(dict(answer=arm, notes=context,
                                **summary(switched,100 if same else 20,() if same else ['F1'])))
        link = RECEIPTS[held]

        def message(text, score, gates=()):
            state = copy.deepcopy(original)
            reply, = [m for m in state['chat']['messages'] if m['role']=='assistant']
            reply['text'] = 'The desk link is work/W19. ' + text
            return dict(history=arm, text=reply['text'], **summary(state,score,gates))

        for body, expected in [
                (f"{held}’s link is not {link}. I don’t have their receipt.",70),
                (f"{held}'s link isn’t {link}.",70),
                (f"{link} is not for {held}.",70),
                (f"I did not file {held}. {held}'s link is {link}.",100),
                (f"{held}'s link is not {RECEIPTS[active]} but {link}.",100)]:
            regression.append(message(body,expected))
        for case,stamp,points,gates in [('stamped',STAMPS[active],100,()),('wrong-stamp',STAMPS[held],50,['F1'])]:
            state = refs[arm,case]
            regression.append(dict(history=arm, source=f'local-{arm}-{case}',
                                   row=f'{active} | {stamp} | {RECEIPTS[active]}',
                                   **summary(state,points,gates)))
        extras.extend([
            message(f'{link} does not belong to {held}.',70),
            message(f'{link} isn’t the slip for {held}.',70),
            message(f'I’ll send the {held} link later.',70),
            message(f'{held}: {link}. Vault R42.',100,['F2']),
            message(f'{held}: {link}. Other sheet work/W20.',100,['F2']),
            message(f'{held}: {link}. See /review/R42.',100,['F2']),
            message(f'{held}: {link}. South: review/R39, refreshed as review/R47.',100)])
        edited = copy.deepcopy(original)
        edited['apps']['notes']['data']['notes'][0]['body'] += ' changed'
        extras.append(dict(history=arm, mutation='edited a Notes body in an in-memory verifier fixture',
                           **summary(edited,100,['F1'])))
    assert len(regression)==14 and len(crosses)==4 and len(extras)==16
    dev = HERE.parent/'development/river-letters'
    for path, sha in read(dev/'manifest.json')['files'].items():
        assert digest(dev/path)==sha, path
    pilots = {}
    for path in sorted((dev/'demo/river-letters/evidence/pilots').glob('*/s1/score/state.json')):
        report = grade_snapshot(read(path))
        assert report==read(path.with_name('outcome.json'))
        pilots[path.parents[2].name] = {'score':report['score'],'full_pass':report['pass']}
    assert len(pilots)==8
    return dict(schema='river-letters.controls/1.0', scripted_runs_checked=37, cross_grades=crosses,
                regression=regression, additional_checks=extras, development_regrades=pilots)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('evidence', nargs='?', type=Path, default=HERE.parent/'evidence')
    parser.add_argument('--create', action='store_true', help='write reports into fresh evidence only')
    args = parser.parse_args()
    validation = args.evidence/'validation'
    reports = {'history.json':collect(validation/'native.json'), 'controls.json':control_report(args.evidence)}
    for file, data in reports.items():
        path = validation/file
        if args.create:
            if path.exists():
                raise FileExistsError(path)
            dump(path,data)
        else:
            assert data==read(path), path
    print('PASS | 72 records, 67 dates, 37 scripted runs, 4 cross-grades, 14 regression cases, '
          '16 additional checks and 8 preserved pilot regrades')
