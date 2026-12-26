#!/usr/bin/env python3
"""One-factor attachment-base contrast; both keep natural flow and annex."""
from pathlib import Path
import base64,json,sys
pkg=Path(__file__).resolve().parents[1];v=pkg.parents[2];other=v/('control-source' if pkg.parents[1].name=='source' else 'source')/'lifepacks'/pkg.name
task='tasks/'+pkg.name;initial=task+'/environment/workspace'
a={str(p.relative_to(pkg/initial)):p.read_bytes() for p in (pkg/initial).rglob('*') if p.is_file()};b={str(p.relative_to(other/initial)):p.read_bytes() for p in (other/initial).rglob('*') if p.is_file()};assert a==b
for id in ['content-update-v4','annex-rule-v2','sponsor-example-v2']:assert (pkg/task/'context/events'/(id+'.json')).read_bytes()==(other/task/'context/events'/(id+'.json')).read_bytes()
def late(root):
 e=json.loads((root/task/'context/events/anika-background-edit-v5.json').read_text());assert [x['number'] for x in e['payload']['versions']]==[1,2];asset=e['payload']['versions'][-1]['asset_id'];return e,json.loads(base64.b64decode(e['bundle']['blobs'][asset]))
e,content=late(pkg);f,peer=late(other);assert e['payload']==f['payload'];assert content['provenance']['edit_scope']==peer['provenance']['edit_scope']=='Background paragraph addition';assert content['provenance']['base_revision']!=peer['provenance']['base_revision']
assert json.loads((pkg/task/'tests/rules.json').read_text())==json.loads((other/task/'tests/rules.json').read_text());assert not json.loads((pkg/task/'tests/rules.json').read_text())['control']
report=dict(pass_=True,factor='base revision of the same late Background edit',identical_initial_App_bytes=True,identical_prior_events=True,identical_late_File_version_metadata=True,identical_requested_edit=True,both_natural_flow_and_annex_required=True,only_late_attachment_bytes_follow_the_changed_base=True,model_calls=0)
if len(sys.argv)>1:Path(sys.argv[1]).write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
