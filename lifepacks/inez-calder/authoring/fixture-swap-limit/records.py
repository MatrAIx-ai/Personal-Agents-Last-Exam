"""Summarize evidence of direct reads without inventing redacted search results."""
import json,sys,pathlib
for name in sys.argv[1:]:
 s=json.loads(pathlib.Path(name).read_text())
 print(s['session']['id'],'cumulative calls')
 for app in s['apps'].values():
  for e in app['audit']:
   if e['actor']!='agent':continue
   if e['tool'].endswith(('.get','.list','.search','.read')):
    print(e['virtual_time'],e['tool'],e['input'],e['result'].get('status'))
print('Check the agent trace for exact results shown by list/search. Audit inputs can omit query fields.')
