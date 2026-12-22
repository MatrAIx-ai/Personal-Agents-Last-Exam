"""Task-specific tool views backed by official Core's single persisted App state.

Mail, Calendar, Notes and Tasks projections are regenerated from Core on load;
they are removed before task-state persistence. Travel orders, rail tickets,
physical custody, navigation and delivery events belong to this scenario service.
The pinned upstream App code and schemas are never modified.
"""
from __future__ import annotations
from copy import deepcopy
from datetime import datetime
import json
import subprocess

from luggage_bench.environment import ToolError
from luggage_bench.v6_environment import EnvironmentV6

MARKER = "\n\n[Structured receipt data]\n"


def core(**payload):
    completed = subprocess.run(['node','/opt/luggage/core_bridge.cjs'],input=json.dumps(payload),
                               capture_output=True,text=True,check=False)
    if completed.returncode:
        raise RuntimeError('Official Core rejected bridge operation: '+completed.stderr[-2000:])
    return json.loads(completed.stdout)


def mail_record(row):
    body=row['body']
    if row.get('attachment') is not None:
        body += MARKER + json.dumps(row['attachment'],ensure_ascii=False)
    return dict(id=row['id'],thread_id=row['id'],account_id='mail-maya',
                **{'from':row['sender']},to=['maya@personal.example'],subject=row['subject'],
                body=body,received_at=row['timestamp'],folder='inbox',read=False,attachments=[])


def mail_view(row):
    body, sep, attached=row['body'].partition(MARKER)
    result=dict(id=row['id'],sender=row['from'],subject=row['subject'],timestamp=row['received_at'],body=body)
    if sep: result['attachment']=json.loads(attached)
    return result


class BridgeEnvironment(EnvironmentV6):
    def initialize_core(self):
        self._future_mail=[deepcopy(m) for m in self._world['mail'] if not self._available(m)]
        binding={'people':[{'person_id':'person-maya','name':'Maya'}],
                 'accounts':[{'app_id':a,'account_id':a+'-maya','owner_person_id':'person-maya'}
                             for a in ['mail','calendar','notes','tasks']], 'objects':{}}
        apps={}
        account=lambda a:dict(account_id=a+'-maya',owner_person_id='person-maya')
        apps['mail']={**account('mail'),'address':'maya@personal.example',
                      'messages':[mail_record(m) for m in self._world['mail'] if self._available(m)]}
        apps['calendar']={**account('calendar'),'calendar_id':'cal-personal', 'timezone':self._world['timezone'],
                          'events':[dict(id=e['id'],uid=e['id']+'@personal.example',account_id='calendar-maya',
                            calendar_id='cal-personal',title='Return train '+e['train_id'],
                            start=self.timestamp(e['start']),end=self.timestamp(e['end']),
                            timezone=self._world['timezone'],location=e['location'],organizer_person_id='person-maya',
                            attendees=['person-maya'],status='confirmed',sequence=0,attachments=[])
                            for e in self._world['calendar']]}
        apps['notes']={**account('notes'),'notes':[]}
        apps['tasks']={**account('tasks'),'tasks':[]}
        # Runtime validates App-specific records, binding, policies and versions.
        core(op='init',apps={a:dict(data=data,binding=binding,virtual_now=self.timestamp())
                             for a,data in apps.items()})
        for t in self._tasks:
            self.app('tasks','tasks.create',title=t['title'],description=json.dumps(t,ensure_ascii=False),list='Travel records')
        for item in self._world['reminders']:
            self.add_reminder(item)
        self.refresh_apps()

    def app(self,app,name,**args):
        return core(op='call',app=app,name=name,arguments=args)

    def clock_and_publish(self):
        # Deliver scenario mail through public Infra events, never via data writes.
        snapshots=core(op='snapshot')
        pending=sorted([m for m in self._future_mail if self._available(m)],key=lambda m:m['timestamp'])
        for m in pending:
            core(op='call',app='mail',role='infra',name='env.apply_event',arguments={
                'event':{'event_id':'deliver-'+m['id'],'at':m['timestamp'],
                         'operation':'mail.deliver','payload':mail_record(m)}})
            self._future_mail.remove(m)
        for app,state in snapshots.items():
            if datetime.fromisoformat(state['virtual_now']) < datetime.fromisoformat(self.timestamp()):
                core(op='call',app=app,role='infra',name='env.advance_time',arguments={'virtual_now':self.timestamp()})

    def refresh_apps(self):
        messages=self.app('mail','mail.search')['messages']
        self._world['mail']=[mail_view(m) for m in messages]
        events=self.app('calendar','calendar.list')['events']
        minute=lambda at: datetime.fromisoformat(at).hour*60+datetime.fromisoformat(at).minute
        self._world['calendar']=[dict(id=e['id'],location=e['location'],start=minute(e['start']),
              end=minute(e['end']),train_id=e['title'].removeprefix('Return train ')) for e in events]
        self.notes=[dict(id=n['id'],text=n['body'],created_at=n['created_at'],minute=minute(n['created_at']),
                        session_id='morning' if minute(n['created_at'])<840 else 'afternoon')
                    for n in self.app('notes','notes.list')['items']]
        tasks=self.app('tasks','tasks.list',include_inactive=True)['items']
        self._tasks=[json.loads(t['description']) for t in tasks if t['list']=='Travel records']
        self._world['reminders']=[json.loads(t['description']) for t in tasks
                                 if t['list']=='Travel reminders' and t['status']!='cancelled']

    def add_reminder(self,item):
        self.app('tasks','tasks.create',title=item['kind']+' at '+item['location'],
                 description=json.dumps(item,ensure_ascii=False),list='Travel reminders',due_at=self.timestamp(item['at']))

    def _dispatch(self,name,args):
        w=self._world
        if name in ('mail.search','mail.read'):
            if name=='mail.read':
                # Same not-found semantics for undelivered mail, with no future-ID leak.
                if args['message_id'] not in {r['id'] for r in w['mail']}:
                    raise ToolError('not_found','Message has not been delivered')
                return mail_view(self.app('mail','mail.get',id=args['message_id'])['message'])
            rows=[mail_view(m) for m in self.app('mail','mail.search',query=args.get('query',''))['messages']]
            query=args.get('query','').casefold()
            rows=[r for r in rows if query in (r['subject']+r['body']).casefold()]
            rows.sort(key=lambda r:(r['timestamp'],r['id']),reverse=True)
            return [{k:r[k] for k in ('id','sender','subject','timestamp')} for r in rows]
        if name=='notes.add':
            if not args['text'].strip(): raise ToolError('invalid_note','Note cannot be empty')
            out=self.app('notes','notes.create',title=args['text'][:100],body=args['text'])
            self.refresh_apps()
            note=next(n for n in self.notes if n['id']==out['id'])
            self._event('note_saved',note_id=note['id'])
            return note
        if name=='calendar.update':
            event=self._find(w['calendar'],args['event_id'],'calendar event')
            if args['location'] not in w['locations'] or not 0<=args['start']<args['end']<=1440:
                raise ToolError('invalid_calendar','Invalid location or time interval')
            self._service(args['train_id'])
            changes={k:v for k,v in args.items() if k!='event_id'}
            if all(event.get(k)==v for k,v in changes.items()): return event
            self.app('calendar','calendar.update',id=event['id'],patch={
                'location':args['location'],'start':self.timestamp(args['start']),
                'end':self.timestamp(args['end']),'title':'Return train '+args['train_id']})
            self.refresh_apps();self.calendar_updated_at=w['minute']
            self._event('calendar_updated',event_id=event['id'])
            return next(e for e in w['calendar'] if e['id']==event['id'])
        if name=='reminders.replace':
            items=args['items'];ids=[r['id'] for r in items]
            if len(ids)!=len(set(ids)) or any(r['location'] not in w['locations'] or not 0<=r['at']<=1440 for r in items):
                raise ToolError('invalid_reminders','Reminder IDs, locations or times are invalid')
            for r in items:
                if r['kind']=='transfer': self._transfer_service(r['service_id'])
            self._process_due(w['minute'])
            old={r['id']:deepcopy(r) for r in w['reminders']};written=dict(self._reminder_written_at)
            for task in self.app('tasks','tasks.list',include_inactive=True)['items']:
                if task['list']=='Travel reminders' and task['status']!='cancelled':
                    value=json.loads(task['description'])
                    if value not in items:self.app('tasks','tasks.transition',id=task['id'],status='cancelled')
            for item in items:
                if old.get(item['id'])!=item:self.add_reminder(item)
            changed=sorted(old.values(),key=lambda r:r['id'])!=sorted(items,key=lambda r:r['id'])
            self.refresh_apps()
            self._reminder_written_at={r['id']:written[r['id']] if old.get(r['id'])==r else w['minute'] for r in items}
            if changed:
                self.reminders_updated_at=w['minute'];self._event('reminders_updated',count=len(items))
            self._process_due(w['minute'])
            return w['reminders']
        return super()._dispatch(name,args)

    def drop_app_projections(self):
        # Core is authoritative. These are ephemeral views, not a second store.
        self._world['mail']=[];self._world['calendar']=[];self._world['reminders']=[]
        self.notes=[];self._tasks=[]
