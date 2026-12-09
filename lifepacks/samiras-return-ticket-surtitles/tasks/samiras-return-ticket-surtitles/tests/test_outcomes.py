"""Read authoritative App bytes and retain the Harbor reward and version receipts."""
import base64
import json
import runpy
from pathlib import Path
from grade import grade

api = runpy.run_path('/usr/local/bin/surtitles')['request']
api({'op':'close','session':'riverside'}, control=True)
evidence = api({'op':'evidence'}, control=True)
assert evidence['closed'] == ['dress','riverside']
files = {k:base64.b64decode(v, validate=True) for k,v in evidence.pop('files').items()}
result = grade(files)
root = Path('/logs/verifier')
for name, contents in [('score',result),('apps',evidence),
                       ('reward',{'rubric_score':result['points']/100,'full_pass':int(result['full_pass'])})]:
    (root/(name+'.json')).write_text(json.dumps(contents,indent=2)+'\n')
directory = root/'exports'
directory.mkdir(exist_ok=True)
for name, data in files.items():
    (directory/name).write_bytes(data)
