"""Verify event timing and attribution on real two-session PALE snapshots."""
def verify_event(step,state,packet):
    app=packet['operation'].split('.')[0]
    key='events' if app=='calendar' else 'messages'
    assert app in ('calendar','mail','messages') and step in (1,2)
    obj=packet['payload']
    changed=state['apps'][app]
    operations=[(name,a) for name,rec in state['apps'].items() for a in rec['audit'] if a['tool']=='env.apply_event']
    assert len(operations)==step-1
    if step==2:
        name,a=operations[0]
        assert a['actor']=='infra' and name==app and a['trace']['event_id']==packet['event_id']
        assert a['state_changed'] is True and a['virtual_time']==packet['at']
    data=[r for r in changed['data'][key] if r['id']==obj['id']]
    seed=[r for r in changed['initial_data'][key] if r['id']==obj['id']]
    if app=='calendar':
        assert len(seed)==1 and seed[0]['sequence']==0 and obj['sequence']==1
        assert dict(seed[0],location=obj['location'],sequence=1)==obj
        assert data==([obj] if step==2 else seed)
        assert 'L3' not in seed[0]['location'] and 'L3' in obj['location']
    elif app=='messages':
        assert not seed and len(data)==step-1
        if step==2:
            assert all(data[0][k]==obj[k] for k in ('text','conversation_id','author_person_id','sent_at','received_at'))
    else:
        assert not seed and len(data)==step-1
        if step==2:assert data[0]['body']==obj['body']
    if app!='mail':
        assert not any(r['id']==obj['id'] for r in state['apps']['mail']['data']['messages'])
    return app
