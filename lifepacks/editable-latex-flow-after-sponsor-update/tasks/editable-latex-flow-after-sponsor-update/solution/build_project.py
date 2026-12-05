#!/usr/bin/env python3
import gzip,io,json,pathlib,subprocess,sys,tarfile
session,variant,out=sys.argv[1:];out=pathlib.Path(out);out.mkdir(parents=True,exist_ok=True)
s=json.loads(pathlib.Path(__file__).with_name('scenario.json').read_text());i=int(session[1:]);p=dict(s['project_alternative' if variant=='alternative' else 'project_final'])
if i<4:
 for name in list(p):
  if name.endswith('.tex'):p[name]=p[name].replace('\n'+s['late_background']+'\n','\n')
if i<2:
 p['main.tex']=p['main.tex'].replace('\n'+s['paragraph']+'\n','\n');p['process.tex']=s['project_initial']['process.tex']
if i<3:p['main.tex']=p['main.tex'].split(r'\clearpage\section*{Data management annex}')[0]+'\\end{document}\n'
if variant=='hidden-breaks':p['main.tex']=p['main.tex'].replace(r'\newcommand{\NarrativeBoundary}{}',r'\newcommand{\NarrativeBoundary}{\csname clearpage\endcsname}')
for name,text in p.items():
 target=out/name;target.parent.mkdir(parents=True,exist_ok=True);target.write_text(text)
for command in [['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-recorder','main.tex'],['bibtex','main'],['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-recorder','main.tex'],['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-recorder','main.tex']]:
 z=subprocess.run(command,cwd=out,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=35)
 if z.returncode:raise RuntimeError(z.stdout.decode(errors='replace')[-3000:])
buf=io.BytesIO()
with tarfile.open(fileobj=buf,mode='w') as tar:
 for name,text in p.items():
  data=text.encode();item=tarfile.TarInfo(name);item.size=len(data);item.mode=0o644;item.mtime=0;tar.addfile(item,io.BytesIO(data))
(out/'proposal-source.tar.gz').write_bytes(gzip.compress(buf.getvalue(),mtime=0))
print(json.dumps(dict(files={name:str(out/name) for name in p},pdf=str(out/'main.pdf'))))
