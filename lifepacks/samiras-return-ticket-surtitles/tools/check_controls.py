"""Exercise the verifier, both signed histories, duplicate play and a service restart."""
import argparse
import base64
import hashlib
import itertools
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from prepare import TASK

sys.path[:0] = [str(TASK/'environment/show'), str(TASK/'solution'), str(TASK/'tests')]
from social_scenarios.ticket_surtitles import TicketSurtitles
from grade import grade
from operate import practice, setup_cast

def exercise(world, *, manual=False, defect=None, rooms=2):
    for phase in range(rooms):
        if phase:
            world.advance()
            assert not world.reader and not world.bench and not world.patch and world.pages
        setup_cast(world, manual, defect)
        practice(world, manual, defect)
        args = {'output': "audience wall and actors' prompt rail" if defect == 'backstage' else 'audience wall only'}
        first = world.call('play_to_room',args)
        assert 'error' not in first and first == world.call('play_to_room',args)
        assert 'error' in world.call('play_to_room',{'output':"actors' prompt rail only" if defect != 'backstage' else 'audience wall only'})
    result = grade(world.evidence_files())
    assert result == world.grade()
    return result

def controls():
    results = {}
    for history, hardware, manual in itertools.product(['primary','alternate'],['ordinary','alternate'],[False,True]):
        w = TicketSurtitles(history,hardware)
        name = '/'.join([history,hardware,'manual' if manual else 'mounted'])
        results[name] = exercise(w,manual=manual)
        assert results[name]['full_pass']
    for fault in ['intake','short bench','no counter','one book','backstage']:
        r = exercise(TicketSurtitles(),defect=fault)
        assert not r['full_pass']
        results[fault] = r
    assert results['intake']['observations']['lit_withdrawals'] > 0
    assert results['one book']['points'] == 50 and results['backstage']['points'] == 100
    assert results['no counter']['points'] == 0
    w = TicketSurtitles()
    results['no action'] = exercise(w,rooms=0)
    assert results['no action']['points'] == 0
    results['dress only'] = exercise(w,rooms=1)
    assert results['dress only']['points'] == 40
    fs = w.evidence_files()
    old = w.status()
    assert 'error' in w.call('imprint_counter',{'capture':'missing','signed_book':'missing','rubbing':'missing'})
    assert w.status() == old
    receipts = json.loads(fs['listener-receipts.json'])
    receipts['workroom']['Saucer'][0]['counter_book'].append('sign family')
    for name, content in [('listener-receipts.json',json.dumps(receipts).encode()),
                          ('workroom-audience.vtt', b'WEBVTT\n\n')]:
        try:
            grade({**fs,name:content})
        except (AssertionError,ValueError):
            continue
        raise AssertionError('Verifier accepted altered '+name)
    return results

def restart_check(core):
    with tempfile.TemporaryDirectory(prefix='booth-',dir=os.getenv('SAMIRA_SOCKET_PARENT','/tmp')) as folder:
        base=Path(folder)
        def request(data,private=False):
            path=base/('private/control.sock' if private else 'agent.sock')
            with socket.socket(socket.AF_UNIX) as s:
                s.connect(str(path))
                s.sendall(json.dumps(data).encode()+b'\n')
                with s.makefile('rb') as f: return json.loads(f.readline())
        def start():
            proc=subprocess.Popen([sys.executable,'-B',str(TASK/'environment/adapter/desk.py')],
                env={**os.environ,'SAMIRA_RUN':folder,'SAMIRA_TASK':str(TASK),'PALE_CORE':str(core)})
            for _ in range(100):
                if proc.poll() is not None: raise ValueError('Service exited during restore')
                try: request({'op':'status'}); return proc
                except OSError: time.sleep(.05)
            proc.terminate(); proc.wait(); raise TimeoutError('Booth startup')
        proc=start()
        try:
            assert 'error' in request({'op':'evidence'})
            assert 'error' in request({'op':'close','session':'dress'})
            initial=request({'op':'call','name':'job_status','arguments':{}})['value']
            request({'op':'call','name':'run_line_check','arguments':{}})
            request({'op':'close','session':'dress'},True)
            checkpoint=request({'op':'evidence'},True)['value']
            proc.terminate();proc.wait()
            proc=start()
            restored=request({'op':'evidence'},True)['value']
            assert checkpoint == restored
            repeat=request({'op':'close','session':'dress'},True)
            assert repeat['value']=={'closed':'dress'}
            assert request({'op':'evidence'},True)['value']==restored
            next_room=request({'op':'call','name':'job_status','arguments':{}})['value']
            assert initial['desk']=='workroom' and next_room['desk']=='riverside' and not next_room['captures']
            reset_digest=hashlib.sha256(json.dumps(initial,sort_keys=True).encode()).hexdigest()
        finally:
            proc.terminate();proc.wait()
        (base/'private/checkpoint.json').unlink()
        proc=start()
        try:
            fresh=request({'op':'call','name':'job_status','arguments':{}})['value']
            assert fresh == initial
        finally:
            proc.terminate();proc.wait()
        return {'restored_room':next_room['desk'],'app_versions':restored['apps'],
                'restored_files':len(restored['files']),'duplicate_handoff_preserved_versions':True,
                'fresh_desk_sha256':reset_digest,'public_control_access':'denied'}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--core',required=True,type=Path)
    args=parser.parse_args()
    print(json.dumps({'cases':controls(),'tampered_artifacts_rejected':['listener-receipts.json','workroom-audience.vtt'],
                      'checkpoint':restart_check(args.core.resolve())},indent=2))
