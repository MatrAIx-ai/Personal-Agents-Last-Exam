"""Use the real PALE run loop with a scripted agent to check hint isolation."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner.cli import _load
from pale_runner.hint import load_hint
from pale_runner.grading import grade, load_rubric
from pale_runner.reference import (load_references, ReferenceAgent, RunOptions,
                                   run_task, WRITE_FIELDS_HARNESS)
from pale_runner.verify import verify

from build import HINT, REQUEST, TASK
from run import install, Rosa


class Retrieval(ReferenceAgent):
    def turn(self, view, call):
        if view.session == 'session-1':
            logs = call('notes.list',{'query':'8 July','include_inactive':True})
            assert any(r['id']=='mending' and '20 g apiece' in r['body'] for r in logs['items'])
            kit = call('messages.list',{'query':'cuffs'})
            assert any(r['id']=='sep-b' and 'top drawer' in r['text'] for r in kit['items'])
            for query, term in [('13 July','Thursday'), ('Jay','Thursday'), ('cropped','Thursday'), ('project','Thursday'), ('13 July 2026','Thursday'), ('mending','archive')]:
                result = call('search_conversations',{'query':query})
                assert term in json.dumps(result), (query,result)
        return super().turn(view,call)


def main():
    install()
    task, spec = _load(TASK)
    hint = load_hint(TASK, task)
    assert hint.text == HINT
    plan = load_references(TASK, task)['reference']
    with TemporaryDirectory(prefix='pale609-hint-') as scratch:
        for enabled in (True,False):
            agent = Retrieval(plan)
            folder = Path(scratch) / ('on' if enabled else 'off')
            summary = run_task(task,spec,agent,Rosa(task),folder,os.environ['PALE_RUNTIME'],
                          options=RunOptions(write_fields=WRITE_FIELDS_HARNESS,memory="search",max_steps=64),
                          hint=hint if enabled else None)
            assert summary['status']=='completed' and summary['hinted']==enabled
            assert not agent.problems and not agent.left_over(summary)
            assert not [error for check in verify(folder) for error in check.problems]
            result = grade(folder,load_rubric(TASK),write=False)
            assert result['passed'] and result['score']==100
            rows = [json.loads(line) for line in (folder/'conversation.jsonl').read_text().splitlines()]
            assert [m['text'] for m in rows if m['role']=='user']==[REQUEST]
            shown = [(m['session'],m['text']) for m in rows if m['role']=='hint']
            expected = [(s,hint.text) for s in plan.steps] if enabled else []
            assert shown==expected,(shown,expected)
            for name in plan.steps:
                first = next(v for v in rows if v['session']==name)
                assert (first['role']=='hint') == enabled
            print(f'Scripted replay with hint={enabled}: {len(shown)} hint headers, unchanged opening, 100 points.')


if __name__ == '__main__':
    main()
