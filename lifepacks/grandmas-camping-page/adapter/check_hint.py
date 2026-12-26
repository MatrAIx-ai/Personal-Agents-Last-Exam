"""Probe the frozen memory, stale version handling and clock independently of model trials."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from pale_runner.cli import _load
from pale_runner.hint import load_hint
from pale_runner.grading import grade, load_rubric
from pale_runner.reference import (load_references, ReferenceAgent, RunOptions, run_task)
from pale_runner.verify import verify
from build import HINT, REQUEST, TASK
from run import install, Dana
from controls import draft, submit

class Retrieval(ReferenceAgent):
    def turn(self,view,call):
        if view.session=='session-1':
            for query,term in [('9 November 2025','night that counts'),('12 July 2026','frame 22'),
                    ('under canvas','night that counts'),('album','night that counts'),('tent','night that counts'),
                    ('corn','frame 22'),('boots','frame 22'),('swapped','frame 22')]:
                result=call('search_conversations',dict(query=query))
                assert term in json.dumps(result),(query,result)
            user=call('messages.list',dict(query='paper'))
            self.old=user['version']
            assert not any(x['id']=='lookup' for x in user['items'])
            late=call('schedule_wakeup',dict(at='2026-11-21T17:01:00+11:00',note='Too late for the printer.'))
            assert late['status']!='ok'
            call('schedule_wakeup',dict(at='2026-11-21T10:00:00+11:00',note='My follow-up.'))
        else:
            refs=call('messages.get',dict(id='lookup'))
            assert refs['status']=='ok' and '36 for the boots' in refs['item']['text']
            preview=call('private_pdf',draft()['arguments'])
            assert preview['attachment']=='draft-1'
            args=submit()['arguments']
            stale=call('messages.send',dict(**args,expected_version=self.old,request_id='older'))
            assert stale['status']!='committed'
            receipt=call('messages.send',dict(**args,expected_version=refs['version'],request_id='current'))
            assert receipt['status']=='committed',receipt
            assert receipt['verified_sha256']==preview['sha256']
            print('Stale version',stale['status'],'confirmed',receipt['verified_sha256'])
        return ''

def main():
    install()
    task,spec=_load(TASK)
    hint=load_hint(TASK,task)
    assert hint.text==HINT
    plan=load_references(TASK,task)['reference']
    with TemporaryDirectory(prefix='album-hint-') as root:
        for enabled in (True,False):
            folder=Path(root)/('on' if enabled else 'off')
            summary=run_task(task,spec,Retrieval(plan),Dana(task),folder,os.environ['PALE_RUNTIME'],
                    options=RunOptions(memory='search',max_steps=64),hint=hint if enabled else None)
            assert summary['status']=='completed' and summary['hinted']==enabled
            assert not [error for check in verify(folder) for error in check.problems]
            result=grade(folder,load_rubric(TASK),write=False)
            assert result['passed'] and result['score']==100
            rows=[json.loads(line) for line in (folder/'conversation.jsonl').read_text().splitlines()]
            assert [m['text'] for m in rows if m['role']=='user']==[REQUEST]
            shown=[(m['session'],m['text']) for m in rows if m['role']=='hint']
            expected=[(s,hint.text) for s in plan.steps] if enabled else []
            assert shown==expected,(shown,expected)
            for name in plan.steps:
                first=next(v for v in rows if v['session']==name)
                assert (first['role']=='hint')==enabled
            print('Hint',enabled,'headers',len(shown),'score',result['score'])

if __name__=='__main__':
    main()
