"""Frozen task semantics with authoritative official Notes, Files and Messages.

Records are a Notes-backed catalog: their `source` is provenance, not a claim
that every original channel has its own running App. Records may span Notes
chunks without truncation. Archive bytes live in Files. Handover delivery lives
in Messages, bound by a digest to its full Notes-backed receipt. These views
are removed before task persistence and reconstructed from Core on every load.
"""
from __future__ import annotations
import base64
import copy
import hashlib
import json
import subprocess

from benchmark import Environment, dt


def encoded(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')


def core(**payload):
    run = subprocess.run(['node','/opt/plant/core_bridge.cjs'], input=json.dumps(payload),
                         capture_output=True, text=True, check=False)
    if run.returncode:
        raise RuntimeError('Official Core operation failed: ' + run.stderr[-1800:])
    return json.loads(run.stdout)


class BridgeEnvironment(Environment):
    def initialize_core(self):
        self._core_ready = False
        self._note_index = {}
        self._event_counter = 0
        self._archive_folder = 'folder-household-service-receipts'
        self._handover_conversation = 'conversation-nora-handover'
        people=[{'person_id':'person-nora','name':'Nora'},
                {'person_id':'person-assistant','name':'Nora personal assistant'},
                {'person_id':'person-eli','name':'Eli'}]
        binding={'people':people,'accounts':[
            {'app_id':a,'account_id':a+'-nora','owner_person_id':'person-assistant' if a=='messages' else 'person-nora'}
            for a in ('notes','files','messages')], 'objects':{}}
        notes=[]
        for rid, record in self.records.items():
            pieces=self._pieces(record)
            ids=['catalog-'+str(len(self._note_index)+1)+'-'+str(i) for i in range(len(pieces))]
            self._note_index[rid]=ids
            for nid, piece in zip(ids,pieces):
                notes.append(self._note(nid, record['title'], piece, record['date']))
        now=self.now.isoformat()
        folder={'id':self._archive_folder,'account_id':'files-nora','created_at':now,'updated_at':now,
                'history':[{'at':now,'action':'seeded'}], 'name':'Household service receipts',
                'parent_id':None,'kind':'folder','trashed':False,'versions':[]}
        seeds={
            'notes':{'account_id':'notes-nora','owner_person_id':'person-nora','notes':notes},
            'files':{'account_id':'files-nora','owner_person_id':'person-nora','files':[folder]},
            'messages':{'account_id':'messages-nora','owner_person_id':'person-assistant','messages':[],
                        'conversations':[{'id':self._handover_conversation,'title':'Nora trip-care handovers',
                                          'participant_ids':['person-assistant','person-nora'],'archived':False}]}}
        core(op='init',apps={a:{'data':data,'binding':binding,'virtual_now':now} for a,data in seeds.items()})
        self._core_ready=True
        self.sync_clock()
        self.refresh_apps()

    @staticmethod
    def _pieces(record):
        # Keep dictionary order, since the frozen search scans Python's record
        # representation. Chunk boundaries are private and do not alter content.
        text=json.dumps(record,ensure_ascii=False,separators=(',',':'))
        return [text[i:i+16000] for i in range(0,len(text),16000)] or ['']

    @staticmethod
    def _note(nid,title,body,at):
        return {'id':nid,'account_id':'notes-nora','created_at':at,'updated_at':at,
                'history':[{'at':at,'action':'seeded'}], 'title':title[:200], 'body':body,
                'tags':['plant-record'],'pinned':False,'archived':False,'trashed':False,
                'attachments':[],'revisions':[]}

    def app(self, app, name, **args):
        return core(op='call',app=app,name=name,arguments=args)

    def sync_clock(self):
        if not getattr(self,'_core_ready',False): return
        snapshots=core(op='snapshot')
        calls=[{'app':app,'role':'infra','name':'env.advance_time',
                'arguments':{'virtual_now':self.now.isoformat()}}
               for app,state in snapshots.items() if dt(state['virtual_now']) < self.now]
        if calls: core(op='batch',calls=calls)

    def _publish_record(self, rid):
        self.sync_clock()
        record=self.records[rid]
        pieces=self._pieces(record)
        prior=self._note_index.get(rid,[])
        stem='catalog-'+str(list(self._note_index).index(rid)+1 if rid in self._note_index else len(self._note_index)+1)
        ids=[stem+'-'+str(i) for i in range(len(pieces))]
        calls=[]
        for i,(nid,piece) in enumerate(zip(ids,pieces)):
            if i < len(prior):
                note=self.app('notes','notes.get',id=prior[i])['item']
                note['updated_at']=self.now.isoformat()
                note['history'].append({'at':self.now.isoformat(),'action':'scenario_record_updated'})
                note['title']=record['title'][:200];note['body']=piece
            else:
                note=self._note(nid,record['title'],piece,self.now.isoformat())
            self._event_counter += 1
            calls.append({'app':'notes','role':'infra','name':'env.apply_event','arguments':{'event':{
                'event_id':'record-event-'+str(self._event_counter),'at':self.now.isoformat(),
                'operation':'notes.upsert','payload':note}}})
        core(op='batch',calls=calls)
        self._note_index[rid]=ids

    def _record(self, rid, title, body, source='messages'):
        super()._record(rid,title,body,source)
        if getattr(self,'_core_ready',False): self._publish_record(rid)

    def refresh_apps(self):
        items=self.app('notes','notes.list',include_inactive=True)['items']
        notes={n['id']:n for n in items if not n['trashed']}
        self.records={rid:json.loads(''.join(notes[nid]['body'] for nid in ids))
                      for rid,ids in self._note_index.items() if all(nid in notes for nid in ids)}
        archives=[]
        for f in self.app('files','files.list',include_inactive=True)['items']:
            if f['kind']=='file' and not f['trashed'] and f['parent_id']==self._archive_folder:
                raw=self.app('files','files.read',id=f['id'])['file']
                body=base64.b64decode(raw['base64'])
                if hashlib.sha256(body).hexdigest()!=raw['sha256']:
                    raise RuntimeError('Official archived bytes failed digest validation')
                archives.append(json.loads(body))
        self.archives=sorted(archives,key=lambda r:int(r['id'][1:]))
        handoffs=[]
        for m in self.app('messages','messages.list',include_inactive=True)['items']:
            if m['retracted'] or m['conversation_id']!=self._handover_conversation: continue
            receipt=json.loads(m['text'])
            record=self.records.get(receipt['record_id'])
            if (record and hashlib.sha256(encoded(record['body'])).hexdigest()==receipt['sha256']
                    and m['sent_at']==record['body']['sent_at']):
                handoffs.append(copy.deepcopy(record['body']))
        self.handoffs=sorted(handoffs,key=lambda r:int(r['id'][1:]))

    def _dispatch(self,name,args):
        if name=='files.archive':
            before={r['id'] for r in self.archives}
            result=super()._dispatch(name,args)
            if result['archive_id'] not in before:
                row=next(r for r in self.archives if r['id']==result['archive_id'])
                content=encoded(row)
                self.app('files','files.put',parent_id=self._archive_folder,source='Actual files.archive task operation',
                    file={'filename':row['id']+'.json','mime_type':'application/json',
                          'base64':base64.b64encode(content).decode(),'sha256':hashlib.sha256(content).hexdigest()})
                self.refresh_apps()
            return result
        if name=='handover.send':
            result=super()._dispatch(name,args)
            row=next(h for h in self.handoffs if h['id']==result['receipt_id'])
            delivery={'record_id':'handover-'+row['id'],'sha256':hashlib.sha256(encoded(row)).hexdigest(),
                      'recipient':row['recipient'],'program_revision':row['program_revision'],
                      'manual_order_ids':row['manual_order_ids'],'measurement_ids':row['measurement_ids'],
                      'unresolved':row.get('unresolved',[])}
            self.app('messages','messages.send',conversation_id=self._handover_conversation,
                     text=json.dumps(delivery,ensure_ascii=False))
            self.refresh_apps()
            return result
        return super()._dispatch(name,args)

    def drop_app_projections(self):
        self.records={}
        self.archives=[]
        self.handoffs=[]
