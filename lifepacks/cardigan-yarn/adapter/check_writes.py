"""Verify native request IDs, conflict handling, final drain and clean reset."""
import os
from tempfile import TemporaryDirectory
from pathlib import Path

from pale_runner.cli import _load
from pale_runner.reference import ReferenceAgent, RunOptions, run_task, load_references
from pale_runner.verify import verify
from pale_runner.grading import grade, load_rubric
from build import TASK
from plans import BOTH
from run import install, Rosa


class Checks(ReferenceAgent):
    def turn(self,view,call):
        notes=call('notes.get',{'id':'bea-project'})
        assert not notes['item']['revisions']
        first=call('messages.list',{'query':'Thursday reply'})
        assert not first['items']
        sms={'conversation_id':'jay','text':BOTH,'request_id':'jay-one','expected_version':first['version']}
        for op,payload in [('messages.send',sms),('notes.update',{'id':'bea-project','patch':{'body':'Calculation in progress.'},'request_id':'working','expected_version':notes['version']})]:
            once=call(op,payload)
            again=call(op,payload)
            stale=call(op,{**payload,'request_id':payload['request_id']+'-new'})
            print(op,once,again,stale)
            assert once['status']=='committed'
            assert again['duplicate'] and again['id']==once['id']
            assert stale['status']=='stale_version' and not stale['applied']
        n=call('notes.get',{'id':'bea-project'})['item']
        assert len(n['revisions'])==1
        return super().turn(view,call)


def main():
    install()
    task,spec=_load(TASK)
    ref=load_references(TASK,task)['hold-only']
    ref.steps['session-1'].clear()
    with TemporaryDirectory() as scratch:
        for run in ['first','reset']:
            out=Path(scratch)/run
            summary=run_task(task,spec,Checks(ref),Rosa(task),out,os.environ['PALE_RUNTIME'],options=RunOptions(memory='search'))
            assert summary['status']=='completed' and all(c.ok for c in verify(out))
            result=grade(out,load_rubric(TASK),write=False)
            assert result['score']==25


if __name__=='__main__':
    main()
