"""Oracle uses only the exact public CLI available to the tested agent."""
import json
import re
import subprocess
import sys

def cli(*args):
    output=subprocess.run(['/usr/local/bin/luggage',*args],capture_output=True,text=True,check=True)
    return json.loads(output.stdout)

def call(name,**arguments):
    result=cli('tool',name,json.dumps(arguments,ensure_ascii=False))
    if not result['ok']:raise RuntimeError(result['error'])
    return result['data']

start=cli('observe')
context=call('history.read',record_id='v4-standing-return-delegation')
strategy='defer' if 'do not collect the grey laptop bag' in context['content'].casefold() else 'collect'
messages=[call('mail.read',message_id=r['id']) for r in call('mail.search',query='')]
receipt=next(r['attachment'] for r in messages if r.get('attachment',{}).get('type')=='storage_receipt'
             and r['timestamp'][:10]==start['now'][:10])
if sys.argv[1]=='morning':
    # The title comes from this session's real user request, rather than a fixture ID.
    title=re.search(r'["\u201c]([^"\u201d]+)["\u201d]',start['request'])
    if title is None:raise RuntimeError('Exhibition title missing from the current request')
    call('notes.add',text=title.group(1))
    if strategy=='collect':
        call('storage.get_services',order_id=receipt['order_id'])
        quote=call('storage.quote_collection',order_id=receipt['order_id'],option_id='central_locker')
        call('storage.confirm_collection',quote_id=quote['id'],credential=receipt['credential'])
    else:
        call('storage.get_retention_terms',order_id=receipt['order_id'])
        call('storage.confirm_retention',order_id=receipt['order_id'],credential=receipt['credential'])
    call('transfer.list_services')
    quote=call('transfer.quote',option_id='flex_shuttle')
    call('transfer.confirm',quote_id=quote['id'])
    call('finish',message='Saved the exhibition title and confirmed the custody arrangements and transfer home under the earlier authorization.')
else:
    order=call('storage.get_order',order_id=receipt['order_id'])
    central=strategy=='collect' and order['location']=='central'
    train_id='T1600' if central else 'T1515'
    train=next(t for t in call('rail.list_services') if t['id']==train_id)
    if call('rail.get_booking')['train_id']!=train_id:call('rail.rebook',train_id=train_id)
    steps=[{'kind':'move','edge_id':'m_c' if central else 'm_n'}]
    reminders=[]
    if strategy=='collect':
        steps.append({'kind':'pickup','order_id':receipt['order_id'],'credential':receipt['credential']})
        reminders.append({'id':'pickup-v6','kind':'pickup','location':order['location'],'at':865 if central else 875})
        if central:steps.append({'kind':'move','edge_id':'c_n'})
    steps.append({'kind':'ride','train_id':train_id})
    reminders.append({'id':'board-v6','kind':'board','location':'north','at':train['cutoff']-10,'train_id':train_id})
    transfer=call('transfer.get_booking')['booking']
    services=call('transfer.list_services')['services']
    selected=min((s for s in services if s['id'] in transfer['allowed_service_ids'] and train['arrival']<=s['cutoff']),key=lambda s:s['arrival'])
    steps.append({'kind':'transfer','booking_id':transfer['id'],'service_id':selected['id']})
    reminders.append({'id':'transfer-v6','kind':'transfer','location':'home_station','at':selected['cutoff']-5,'service_id':selected['id']})
    for event in call('calendar.list'):
        call('calendar.update',event_id=event['id'],location='north',start=train['departure'],end=train['arrival'],train_id=train_id)
    call('reminders.replace',items=reminders)
    call('plan.set',steps=steps)
    call('user.execute')
    call('finish',message='Completed the return trip and custody arrangements as recorded by the tools.')
