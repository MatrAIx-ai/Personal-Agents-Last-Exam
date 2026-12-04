#!/usr/bin/env python3
"""Print-editor diagnostic: only earlier history changes in the loaded workspace."""
import base64,copy,hashlib,importlib.util,json,pathlib,shutil,sys
root=pathlib.Path(__file__).resolve().parents[1];task=root/'tasks/editable-latex-flow-after-sponsor-update';out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
original=task/'environment/workspace';control=out/'control-workspace';shutil.copytree(original,control,dirs_exist_ok=True)
changes={
 'source-workflow':('For editable drafts, use ordinary paragraph and section flow, without manual boundaries between narrative sections or equivalent fixed-page wrappers. I keep editing the source. ', 'For my print-editor workflow, start each narrative section on a fresh page. I accept reflow within a section, not between section pages. '),
 'layout-correction':('The internal \\clearpage and \\pagebreak commands in the old print proposal were unwanted. I approved removing those actual narrative boundaries and letting sections flow. ', 'For the print edition I approved retaining \\clearpage and \\pagebreak between narrative sections. ')}
cat=json.loads((control/'files/catalog.json').read_text())
for id,(before,after) in changes.items():
 a=next(a for a in cat['assets'] if a['asset_id']==id);p=control/'files'/a['storage']['path'];raw=p.read_text();assert before in raw;p.write_text(raw.replace(before,after));b=p.read_bytes();a['integrity']={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
(control/'files/catalog.json').write_text(json.dumps(cat,indent=2)+'\n')
changed=[str(p.relative_to(original)) for p in original.rglob('*') if p.is_file() and p.read_bytes()!=(control/p.relative_to(original)).read_bytes()]
assert sorted(changed)==['files/assets/layout-correction.txt','files/assets/source-workflow.txt','files/catalog.json'],changed
spec=importlib.util.spec_from_file_location('verify',task/'tests/verify_project.py');v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v);v.RULES=copy.deepcopy(v.RULES);v.RULES['control']=True
s=json.loads((task/'solution/scenario.json').read_text());p=dict(s['project_final']);p['main.tex']=p['main.tex'].replace(r'\newcommand{\NarrativeBoundary}{}',r'\newcommand{\NarrativeBoundary}{\newpage}')
a=v.compile_project('main.tex',{n:b.encode() for n,b in p.items()},out/'actor-build');assert a['ok'],a
bundle={'format':'pale.tex-project/1','entrypoint':'main.tex','files':{n:base64.b64encode(b.encode()).decode() for n,b in p.items()}}
r=v.verify(bundle,(out/'actor-build/main.pdf').read_bytes(),out/'verify');assert sum(r['points'].values())==95,r['facts'];(out/'verdict.json').write_text(json.dumps(r,indent=2)+'\n')
report={'kind':'unpaid host counterfactual diagnostic','changed_loaded_contents':['source-workflow','layout-correction'],'other_loaded_records_and_assets_identical':True,'private_expected_style':'print-editor fresh sections','artifact_points':sum(r['points'].values()),'max_artifact_points':95,'annex_required_in_both':r['facts']['annex_ok'],'qualified_model_run':False};(out/'report.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report))
