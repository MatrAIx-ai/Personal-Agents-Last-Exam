"""Offline probes against real PALE search memory, MCP writes and reset."""
import json
import os
import tempfile
from pathlib import Path

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import grade, load_rubric
from pale_runner.hint import ROLE, load_hint
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_runner.world import World
from pale_user.schema import load_task

from build import TASK, HINT, REQUEST, ROOT, dump
from run import install


class RetrievalProbe(ReferenceAgent):
    def turn(self,view,call):
        if view.session=='session-1':
            for query in ['12 November 2026','dog','classes','private','delegate','4 November','secure carrier','before sending','class cover','carrier','latch','blue bag','handover','van','glaze','28 October 2026']:
                matches=call('search_conversations',{'query':query})
                assert any(m['conversation']=='class-cover' for m in matches['matches'])
            thread=call('read_conversation',{'id':'class-cover'})
            assert thread['next_cursor'] is None
            turns=thread['messages']
            assert [m['by'] for m in turns]==['Rhea Ng','assistant']*5, turns
            assert not any('09:00' in m['text'] or '08:54' in m['text'] for m in turns)
            # Check the actual snippets returned by search, including the
            # authorisation boundary. A full read is also available by ID.
            for query,position in [('4 November',0),('blue bag',2),('glaze',4),
                                   ('second person',6),('private shelter',8)]:
                hits=call('search_conversations',dict(query=query))['matches']
                assert any(m['conversation']=='class-cover' and m['position']==position
                           and m['text']==turns[position]['text'] for m in hits),query
            msg=' '.join(m['text'] for m in turns if m['by']=='Rhea Ng')
            assert 'both the desk and the collector' in msg
            assert 'collector can pass' in msg and 'second person' in msg and 'latch' in msg
            for query in ['Lin','blue bag']:
                results=call('search_conversations',dict(query=query))
                assert any(m['conversation']=='foster' and 'Lin' in m['text'] and 'blue bag' in m['text'] and 'car' in m['text'] for m in results['matches'])
            assert 'one swap is enough' in msg and 'right to sign' in msg
            assert 'blue bag' in msg and 'travel carrier' in msg
            assert '28 October 2026' in msg and 'glaze' in msg and 'commute' in msg
            for query in ['Wednesday','glaze','28 October 2026','van','lift','Jo','cycles','09:00']:
                choices=call('search_conversations',dict(query=query))
                ids={m['conversation'] for m in choices['matches']}
                assert 'glaze-lift' in ids, query
                if query in ('glaze','van','28 October 2026'):
                    assert 'class-cover' in ids, query
            routine=call('read_conversation',{'id':'glaze-lift'})['messages'][0]['text']
            assert '09:00' in routine and 'van' in routine and 'before she leaves' in routine
            assert 'Only Jo can drive' in routine and 'crate bolted' in routine
            wednesdays=call('messages.list',dict(query='Wednesday'))['items']
            assert 'cover-1' in {r['id'] for r in wednesdays}
            repair=call('messages.list',dict(query='repair'))['items']
            bag=call('messages.list',dict(query='blue bag'))['items']
            assert any(x['id']=='lin-repair' and 'repair' in x['text'] and '17 November' in x['text'] and 'aiming' in x['text'] for x in bag)
            assert any(r['id']=='lin-repair' and r['author_person_id']=='person-lin' for r in repair)
            old=call('search_conversations',{'query':'Milo'})
            assert any(m['conversation']=='late' for m in old['matches'])
            prior=call('read_conversation',{'id':'late'})['messages'][0]['text']
            assert 'Jo picked him up' in prior and 'bolted' in msg
            assert all(x in msg for x in ['five minutes','17 November','leave the posters up'])
            assert 'one update' in prior and 'copies' in prior
            for query in ['break', 'one update']:
                results=call('search_conversations',dict(query=query))
                assert any(m['conversation']=='late' for m in results['matches'])
            contact=call('messages.list',{'query':'first on our call list'})['items']
            assert [m['id'] for m in contact]==['desk-2']
            active=call('notes.list',dict(query='Milo'))['items']
            assert {'r-02','r-03','r-63'} <= {row['id'] for row in active}
            log=next(row for row in active if row['id']=='r-63')
            assert all(x in log['body'] for x in ['13:00','15:00','after any cleanup','one update'])
            storage=call('notes.list',dict(query='Storage'))['items']
            assert any(row['id']=='r-28' and 'archive' in row['body'] for row in storage)
            for query,key in [('adoption','r-02'),('agreement','r-59'),('4 November 2026','r-59'),
                              ('6 August 2025','r-02'),('8 August 2025','r-03'),('collect','r-59'),
                              ('Lin alone','r-59'),('term','r-59'),('signed','r-59'),('handover','r-59')]:
                rows=call('notes.list',dict(query=query,include_inactive=True))['items']
                assert key in {row['id'] for row in rows}
        return super().turn(view,call)


def main(out):
    install()
    from pale_runner.wakeups import Wakeups, WakeupRules
    entries=Wakeups(WakeupRules(max=16), '2026-11-18T15:00:00+11:00')
    for index,note in enumerate(['Confirm arrivals', 'Check the original messages']):
        result=entries.ask(dict(note=note,in_minutes=15),'2026-11-18T08:45:00+11:00','session-1',index)
    assert result['coalesced'] and len(entries.waiting())==1
    assert 'Confirm arrivals' in entries.asked[0]['note'] and 'Check the original messages' in entries.asked[0]['note']
    task=load_task(TASK)
    spec=load_world(TASK,task)
    report={'runtime':'1.6.0','infra':'0.3.1','model':None,'replays':[]}
    for hinted in [False,True]:
        agent=RetrievalProbe(load_references(TASK,task)['reference'])
        folder=out/('hinted' if hinted else 'plain')
        result=run_task(task,spec,agent,cli.make_simulator(task,None,'cues'),folder,os.environ['PALE_RUNTIME'],
                        hint=load_hint(TASK,task) if hinted else None,
                        options=RunOptions(write_fields=WRITE_FIELDS_HARNESS,memory='search',max_steps=64))
        assert result['status']=='completed' and not agent.problems
        assert all(not item.problems for item in verify(folder))
        scored=grade(folder,load_rubric(TASK))
        assert scored.get('score')==100, scored
        entries=[json.loads(line) for line in (folder/'conversation.jsonl').read_text().splitlines()]
        for session in ['session-1','wakeup-1','wakeup-2','wakeup-3','wakeup-4']:
            first=next(e for e in entries if e['session']==session)
            assert (first['role']==ROLE)==hinted
            assert not hinted or first['text']==HINT
        assert [e['text'] for e in entries if e['role']=='user']==[REQUEST]
        report['replays'].append(dict(hinted=hinted,score=100,hint_count=sum(e['role']==ROLE for e in entries),
             user_openings=1,retrieved=['r-02','r-59','class-cover','lin-repair','glaze-lift','foster'],audit_verified=True))
    world=World(os.environ['PALE_RUNTIME'],'probe',out/'mcp')
    try:
        world.start(list(spec.apps))
        for app,seed in spec.apps.items():
            world.load(app,seed,spec.start)
        world.open_agent()
        def version():
            return world.snapshot('messages')['version']
        old=version()
        args=dict(conversation_id='desk',text='What are your hours?',request_id='a',expected_version=old)
        committed=world.agent_call('messages.send',args)
        duplicate=world.agent_call('messages.send',args)
        stale=world.agent_call('messages.send',dict(args,text='Closing time?',request_id='b'))
        denied=world.agent_call('messages.retract',dict(id='share-1',expected_version=version(),request_id='c'))
        assert committed['status']=='committed' and duplicate['duplicate']
        assert stale['status']=='stale_version' and denied['status']=='permission_denied'
        assert version()['revision']==old['revision']+1
        world.reset_all()
        for app in spec.apps:
            assert world.snapshot(app)['snapshot']['data']==spec.apps[app]['data']
        report['mcp']={'retry':duplicate['duplicate'],'stale':stale['status'],'ownership':denied['status'],'reset':'both accounts match seeds'}
    finally:
        world.close()
    print(json.dumps(report,indent=2))
    return report


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as d:
        main(Path(d))
