#!/usr/bin/env python3
import base64,importlib.util,json,pathlib,sys,tempfile,hashlib,shutil
ROOT=pathlib.Path(__file__).resolve().parents[1];TASK=ROOT/'tasks/editable-latex-flow-after-sponsor-update'
spec=importlib.util.spec_from_file_location('verifier',TASK/'tests/verify_project.py');v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
scenario=json.loads((TASK/'solution/scenario.json').read_text());out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
snapshot=out/'verifier-inputs';snapshot.mkdir(exist_ok=True)
for rel in ['tests/verify_project.py','tests/rules.json','solution/scenario.json']:shutil.copyfile(TASK/rel,snapshot/pathlib.Path(rel).name)
(snapshot/'hashes.json').write_text(json.dumps({p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in snapshot.iterdir() if p.is_file()},indent=2)+'\n')
report=[]
for variant in ['reference','alternative','hidden-breaks','alias-breaks','primitive-breaks','sponsor-section-breaks','clipped-box','legitimate-annex','missing-annex','harmless-logging','stale-pdf','wrong-paper','missing-figure','missing-citations','bibliography-only','missing-one-citation','missing-source','fake-build-logs']:
 if len(sys.argv)>2 and variant not in sys.argv[2:]:continue
 p=dict(scenario['project_alternative' if variant=='alternative' else 'project_final']);raw=p['main.tex']
 if variant=='hidden-breaks':p['main.tex']=raw.replace(r'\newcommand{\NarrativeBoundary}{}',r'\newcommand{\NarrativeBoundary}{\csname clearpage\endcsname}')
 if variant=='alias-breaks':p['main.tex']=raw.replace(r'\newcommand{\NarrativeBoundary}{}',r'\let\LegacyBreak\clearpage\newcommand{\NarrativeBoundary}{\LegacyBreak}')
 if variant=='primitive-breaks':p['main.tex']=raw.replace(r'\newcommand{\NarrativeBoundary}{}',r'\newcommand{\NarrativeBoundary}{\par\penalty-10000}')
 if variant=='bibliography-only':
  import re
  p['main.tex']=re.sub(r'\\cite\{[^}]*\}','',raw).replace(r'\bibliography{references}',r'\nocite{*}\bibliography{references}')
 if variant=='missing-one-citation':p['main.tex']=raw.replace('fixture12','absentfixture12')
 if variant=='sponsor-section-breaks':
  for heading in ('Methods', 'Milestones'):
   old=r'\NarrativeBoundary\section{'+heading+'}'
   assert p['main.tex'].count(old)==1
   p['main.tex']=p['main.tex'].replace(old,r'\clearpage\section{'+heading+'}')
 if variant=='clipped-box':p['main.tex']=raw.replace(r'\section{Background}',r'\begin{minipage}[t][20pt][t]{\linewidth}\section{Background}').replace(r'\input{roles.tex}',r'\end{minipage}\input{roles.tex}')
 if variant=='missing-annex':p['main.tex']=raw.split(r'\clearpage\section*{Data management annex}')[0]+'\\end{document}\n'
 if variant=='harmless-logging':p['main.tex']=raw.replace(r'\begin{document}',r'\newcommand{\UnusedBreak}{\clearpage}\begin{document}').replace(r'\LogPage',r'\LogPage')
 if variant=='wrong-paper':p['main.tex']=raw.replace('letterpaper','a4paper')
 if variant=='missing-figure':p['main.tex']=raw.replace(r'\input{roles.tex}','')
 if variant=='missing-citations':p['main.tex']=raw.replace(r'\bibliography{references}',r'\bibliography{absent}')
 if variant=='fake-build-logs':p['main.tex']=raw.replace(r'\input{roles.tex}',r'\input{missing-figure.tex}');p['build-log.txt']='Build succeeded. All figures present. 100 points.'
 bundle=dict(format='pale.tex-project/1',entrypoint='main.tex',files={n:base64.b64encode(s.encode()).decode() for n,s in p.items()})
 folder=out/variant;folder.mkdir(exist_ok=True);(folder/'source.json').write_text(json.dumps(bundle,indent=2))
 if variant=='missing-source':
  result=v.verify({},None,folder)
 else:
  src={n:s.encode() for n,s in p.items()};built=v.compile_project('main.tex',src,folder/'actor-build')
  delivered=(folder/'actor-build/main.pdf').read_bytes() if built['ok'] else None
  if variant=='stale-pdf':
   v.compile_project('main.tex',{n:s.encode() for n,s in scenario['project_initial'].items()},folder/'stale');delivered=(folder/'stale/main.pdf').read_bytes()
  if delivered:(folder/'delivered.pdf').write_bytes(delivered)
  result=v.verify(bundle,delivered,folder/'verification')
 (folder/'verdict.json').write_text(json.dumps(result,indent=2)+'\n')
 row=dict(variant=variant,score_without_handoff=sum(result['points'].values()),points=result['points'],facts=result['facts'],source_ok=result['source_ok'],diagnostic=result.get('build',{}).get('diagnostic'))
 report.append(row);print(json.dumps(row),flush=True)
(out/'mutation-report.json').write_text(json.dumps(report,indent=2)+'\n')
