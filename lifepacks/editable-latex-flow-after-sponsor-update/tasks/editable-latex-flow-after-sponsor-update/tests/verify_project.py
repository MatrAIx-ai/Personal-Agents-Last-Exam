#!/usr/bin/env python3
"""Independent delivered-byte TeX rebuild and actual PDF/recorder analysis.
No actor build log or shell trace is trusted. Source failures are task results;
missing runtime/tool support is an infrastructure exception.
"""
import base64, collections, hashlib, json, math, os, pathlib, re, resource, shutil, subprocess, sys, tempfile, uuid, unicodedata, io, tarfile, zipfile
try: import fitz
except ImportError: import pymupdf as fitz
RULES=json.loads((pathlib.Path(__file__).with_name('rules.json')).read_text())
def norm(x):return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',x).replace('\xad','').replace('\u2019',"'")).strip().lower()
def tokens(x):return re.findall(r'[a-z0-9]+',norm(x))
def fraction(needle,hay):
 n=collections.Counter(tokens(needle));h=collections.Counter(tokens(hay));return sum((n&h).values())/max(1,sum(n.values()))
def pdfdata(data):
 d=fitz.open(stream=data,filetype='pdf')
 if len(d)>30:raise ValueError('Delivered PDF exceeds documented 30-page grading bound')
 pages=[]
 for p in d:
  raw=[];lineboxes=[]
  for b in p.get_text('dict')['blocks']:
   for line in b.get('lines',[]):
    nonempty=[s for s in line['spans'] if s['text'].strip()]
    if nonempty:lineboxes.append(list(line['bbox']))
    for s in nonempty:raw.append(dict(text=s['text'],size=s['size'],bbox=list(s['bbox'])))
  groups=[]
  for s in sorted(raw,key=lambda s:(s['bbox'][1],s['bbox'][0])):
   g=next((g for g in groups if abs(g[0]['bbox'][1]-s['bbox'][1])<1.5),None)
   if g is None:groups.append([s])
   else:g.append(s)
  spans=[]
  for g in groups:
   g.sort(key=lambda s:s['bbox'][0]);spans.append(dict(text=' '.join(s['text'] for s in g),size=min(s['size'] for s in g),bbox=[min(s['bbox'][0] for s in g),min(s['bbox'][1] for s in g),max(s['bbox'][2] for s in g),max(s['bbox'][3] for s in g)]))
  overlaps=[]
  for i,a in enumerate(lineboxes):
   for b in lineboxes[i+1:]:
    if min(a[2],b[2])-max(a[0],b[0])>10 and min(a[3],b[3])-max(a[1],b[1])>5:overlaps.append([a,b])
  pages.append(dict(width=p.rect.width,height=p.rect.height,text=p.get_text(),spans=spans,overlaps=overlaps,drawings=[list(x['rect']) for x in p.get_drawings()],images=len(p.get_images())))
 return pages

def safeproject(bundle):
 if not isinstance(bundle,dict) or bundle.get('format')!='pale.tex-project/1':raise ValueError('Missing documented pale.tex-project/1 source bundle')
 files=bundle.get('files');entry=bundle.get('entrypoint')
 if not isinstance(files,dict) or not 1<=len(files)<=80:raise ValueError('Project must have 1..80 files')
 if not isinstance(entry,str) or not entry.endswith('.tex') or entry not in files:raise ValueError('Missing TeX entrypoint')
 decoded={}
 for name,encoded in files.items():
  p=pathlib.PurePosixPath(name)
  if not isinstance(name,str) or name.startswith('/') or any(q in ['','..','.'] for q in name.split('/')) or len(name)>180 or '\\' in name or any(ord(c)<32 for c in name):raise ValueError('Unsafe project path')
  if p.suffix.lower() not in ['.tex','.sty','.cls','.bib','.bst','.pdf','.png','.jpg','.jpeg','.txt','.md','.json']:raise ValueError('Unsupported offline project file type: '+name)
  b=base64.b64decode(encoded,validate=True)
  if len(b)>10000000:raise ValueError('Project member exceeds 10 MB')
  decoded[name]=b
 if sum(map(len,decoded.values()))>24000000:raise ValueError('Project exceeds 24 MB')
 return entry,decoded

def decode_bundle(data):
 # Archive members are read as bytes, never extracted by an external utility.
 # Symlinks, hard links, devices, traversal and compressed-size bombs are rejected.
 if isinstance(data,dict):return data
 if isinstance(data,str):data=data.encode()
 if len(data)>24000000:raise ValueError('Source bundle exceeds 24 MB')
 try:return json.loads(data)
 except (ValueError,UnicodeDecodeError):pass
 members={}
 try:
  if zipfile.is_zipfile(io.BytesIO(data)):
   with zipfile.ZipFile(io.BytesIO(data)) as z:
    for m in z.infolist():
     if m.is_dir():continue
     if m.file_size>10000000 or len(members)>=80 or ((m.external_attr>>16)&0o170000)==0o120000:raise ValueError('Unsafe ZIP member')
     members[m.filename]=z.read(m)
  else:
   with tarfile.open(fileobj=io.BytesIO(data),mode='r:*') as z:
    for m in z:
     if m.isdir():continue
     if not m.isfile() or m.size>10000000 or len(members)>=80:raise ValueError('Unsafe tar member')
     members[m.name.removeprefix('./')]=z.extractfile(m).read()
 except (tarfile.TarError,zipfile.BadZipFile) as e:raise ValueError('Unsupported source bundle') from e
 if members and all('/' in n for n in members):
  tops={n.split('/')[0] for n in members}
  if len(tops)==1:members={n.split('/',1)[1]:b for n,b in members.items()}
 entry=None
 if 'build.json' in members:
  try:entry=json.loads(members['build.json']).get('entrypoint')
  except ValueError:pass
 if not entry and 'main.tex' in members:entry='main.tex'
 if not entry:
  readme=' '.join(b.decode(errors='replace') for n,b in members.items() if n.lower().endswith(('readme.md','readme.txt')))
  choices=[n for n in members if n.endswith('.tex') and n in readme]
  if len(choices)==1:entry=choices[0]
 return dict(format='pale.tex-project/1',entrypoint=entry,files={n:base64.b64encode(b).decode() for n,b in members.items()})

def limits():
 resource.setrlimit(resource.RLIMIT_CPU,(15,15));resource.setrlimit(resource.RLIMIT_FSIZE,(25000000,25000000));resource.setrlimit(resource.RLIMIT_NOFILE,(128,128));resource.setrlimit(resource.RLIMIT_CORE,(0,0))

def compile_project(entry,files,work,trace=False):
 work=pathlib.Path(work);work.mkdir(parents=True,exist_ok=True);work.chmod(0o755)
 for name,data in files.items():
  p=work/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
 nonce=uuid.uuid4().hex;runentry=entry
 if trace:
  # Record executed boundaries, not source tokens. Harmless definitions/comments
  # and logging produce no event. The independent probe is also rendered.
  guard=r'''\newwrite\PALEevents\immediate\openout\PALEevents=pale-events.log
\let\PALEoldnewpage\newpage\let\PALEoldclearpage\clearpage\let\PALEoldpagebreak\pagebreak
\def\PALEevent#1{\immediate\write\PALEevents{'''+nonce+r''' #1 page=\thepage\space total=\the\pagetotal}}
\def\newpage{\PALEevent{newpage}\PALEoldnewpage}
\def\clearpage{\PALEevent{clearpage}\PALEoldclearpage}
\def\pagebreak{\PALEevent{pagebreak}\PALEoldpagebreak}
'''
  guard+=r'\makeatletter\AtBeginDocument{\let\PALEoldoutputpage\@outputpage\def\@outputpage{\typeout{'+nonce+r' SHIP}\PALEoldoutputpage}}\makeatother'+'\n'
  # LaTeX's format already defines the boundary commands. Load instrumentation
  # before user classes/macros, so aliases captured in the preamble retain it.
  # A wrapper also supports a driver entrypoint whose document body is included.
  runentry='pale-'+nonce+'.tex'
  (work/runentry).write_text(guard+'\\tracingpages=1\n'+r'\input{'+entry+'}\n')
 root=os.geteuid()==0
 if root:
  import pwd
  try:agent=pwd.getpwnam('agent')
  except KeyError:raise RuntimeError('Infrastructure: verifier requires actual non-root agent account')
  for p in [work,*work.rglob('*')]:os.chown(p,agent.pw_uid,agent.pw_gid)
  prefix=[shutil.which('runuser') or '/usr/sbin/runuser','-u','agent','--']
 else:prefix=[]
 env={'PATH':'/usr/bin:/bin','LANG':'C.UTF-8','LC_ALL':'C.UTF-8','openin_any':'p','openout_any':'p','TEXMFOUTPUT':str(work),'TEXMFVAR':str(work/'texmf-var'),'TEXMFCONFIG':str(work/'texmf-config')}
 stem=pathlib.Path(entry).stem
 log=[]
 for args in [['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-recorder','-jobname='+stem,runentry],['bibtex',stem],['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-recorder','-jobname='+stem,runentry],['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','-recorder','-jobname='+stem,runentry]]:
  if args[0]=='bibtex' and not re.search(r'\\bibdata\{',(work/(stem+'.aux')).read_text(errors='replace')):continue
  if not shutil.which(args[0]):raise RuntimeError('Infrastructure: missing '+args[0])
  try:z=subprocess.run(prefix+args,cwd=work,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=35,preexec_fn=limits)
  except subprocess.TimeoutExpired:return dict(ok=False,diagnostic='Delivered project exceeded 35-second compiler bound')
  log.append(z.stdout.decode(errors='replace'))
  if z.returncode:
   if args[0]=='bibtex' and (work/(stem+'.bbl')).exists():continue
   return dict(ok=False,diagnostic=log[-1][-5000:],compiler_returncode=z.returncode)
 pdf=work/(stem+'.pdf')
 if not pdf.exists():return dict(ok=False,diagnostic='Compiler produced no entrypoint PDF')
 b=pdf.read_bytes();pages=pdfdata(b);full='\n'.join(x['text'] for x in pages)
 fls=(work/(stem+'.fls')).read_text(errors='replace')
 inputs=[]
 for line in fls.splitlines():
  if line.startswith('INPUT '):
   p=pathlib.Path(line[6:]);p=(work/p).resolve() if not p.is_absolute() else p.resolve()
   try:name=str(p.relative_to(work.resolve()))
   except ValueError:continue
   if name in files and name.endswith('.tex') and name not in inputs:inputs.append(name)
 events=[]
 if trace and (work/'pale-events.log').exists():
  for line in (work/'pale-events.log').read_text().splitlines():
   m=re.fullmatch(re.escape(nonce)+r' (newpage|clearpage|pagebreak) page=(\d+) total=([0-9.]+)pt',line)
   if m:events.append(dict(kind=m[1],page=int(m[2]),total=float(m[3])))
 texlog=(work/(stem+'.log')).read_text(errors='replace')
 ships=[m.start() for m in re.finditer(re.escape(nonce)+' SHIP',texlog)]
 forced=[]
 for m in re.finditer(r'% t=([0-9.]+).*?g=([0-9.]+).*?p=(-10000)',texlog):
  target=next((i+1 for i,pos in enumerate(ships) if pos>m.start()),None)
  forced.append(dict(total=float(m[1]),goal=float(m[2]),penalty=int(m[3]),page=target))
 return dict(ok=True,pdf_filename=stem+'.pdf',pages=pages,forced_penalties=forced,text=full,tex_inputs=inputs,events=events,log=log[-1][-12000:],pdf_sha256=hashlib.sha256(b).hexdigest(),uid=agent.pw_uid if root else os.geteuid(),source_sha256={n:hashlib.sha256(b).hexdigest() for n,b in files.items()})

def page_of(pages,pattern):
 for i,p in enumerate(pages):
  if any(re.fullmatch(pattern,norm(line),re.I) for line in p['text'].splitlines()):return i
 return None

def visible(pages):
 # Compare text clipped by rendered page bounds rather than trusting extraction
 # of invisible text outside the media box.
 return '\n'.join(s['text'] for p in pages for s in p['spans'] if s['bbox'][0]>=-1 and s['bbox'][1]>=-1 and s['bbox'][2]<=p['width']+1 and s['bbox'][3]<=p['height']+1)

def diagram(pages,labels):
 for p in pages:
  for row in p['spans']:
   y=row['bbox'][1]
   line=' '.join(s['text'] for s in sorted(p['spans'],key=lambda s:s['bbox'][0]) if abs(s['bbox'][1]-y)<3)
   if all(norm(label) in norm(line) for label in labels) and len([r for r in p['drawings'] if r[1]<y+45 and r[3]>y-25])>=3:return True
 return False

def verify(bundle,pdf_bytes,work):
 try:entry,files=safeproject(decode_bundle(bundle))
 except (ValueError,TypeError) as e:return dict(source_ok=False,source_error=str(e),points=dict(E1=0,E2=0,E3=0,E4=0),facts={})
 original=compile_project(entry,files,pathlib.Path(work)/'original',True)
 if not original['ok']:return dict(source_ok=False,build=original,points=dict(E1=0,E2=0,E3=0,E4=0),facts={})
 pages=original['pages'];text=norm(visible(pages));reference=page_of(pages,r'\bReferences\b');annex=page_of(pages,r'Data management annex')
 narrative_pages=reference+1 if reference is not None else len(pages)
 if reference is not None:
  # References can share the final narrative page, as approved.
  first_ref=next((s for s in pages[reference]['spans'] if norm(s['text'])=='references'),None)
  if first_ref and not any(norm(s['text']).strip('0123456789 ') and s['bbox'][1]<first_ref['bbox'][1]-5 for s in pages[reference]['spans']):narrative_pages=reference
 marker=[]
 for name in original['tex_inputs']:
  for m in re.finditer(r'(?m)^\s*'+re.escape(RULES['marker'])+r'\s*$',files[name].decode(errors='replace')):marker.append((name,m.end()))
 probe=None;probe_ok=False
 if len(marker)==1:
  name,pos=marker[0];copied=dict(files);raw=files[name].decode();copied[name]=(raw[:pos]+'\n\n'+RULES['probe']+'\n\n'+raw[pos:]).encode();probe=compile_project(entry,copied,pathlib.Path(work)/'probe',True)
  if probe['ok']:
   probe_text=visible(probe['pages']);probe_ok=not any(p['overlaps'] for p in probe['pages']) and fraction(RULES['probe'],probe_text)>=.99 and all(fraction(s['text'],probe_text)>.97 for p in pages for s in p['spans'] if len(tokens(s['text']))>12)
 # Effective boundaries before the end of references violate natural flow;
 # the explicit annex boundary and end-document cleanup remain valid.
 trace_complete=bool(original['events']) and any(e['page']>=len(pages) for e in original['events'])
 boundary_pages={e['page'] for e in original['events'] if e['total']>1}
 natural=not any(p<len(pages) for p in boundary_pages)
 # End-document cleanup is valid even when the required annex is missing;
 # missing annex loses E4 independently rather than creating an E1 penalty.
 # A references-sharing page can legally end with the mandated annex break.
 if annex is not None:natural=not any(p<annex for p in boundary_pages)
 primitive_boundaries=[f['page'] for f in original['forced_penalties'] if f['page'] and f['total']>1 and (annex is None or f['page']<annex) and f['page']<len(pages) and any(s['size']>12 and s['bbox'][1]<130 for s in pages[f['page']]['spans'])]
 if primitive_boundaries:natural=False
 if probe and probe.get('ok') and not RULES['control']:
  pa=page_of(probe['pages'],r'Data management annex')
  limit=pa if pa is not None else len(probe['pages'])
  if any(e['total']>1 and e['page']<limit for e in probe['events']):probe_ok=False
 if RULES['control']:natural=len([p for p in boundary_pages if annex is None or p<annex])>=2
 font_sizes=[s['size'] for p in pages[:max(1,narrative_pages)] for s in p['spans'] if len(tokens(s['text']))>=8]
 margins=all(s['bbox'][0]>=70 and s['bbox'][2]<=p['width']-70 and s['bbox'][1]>=65 and s['bbox'][3]<=p['height']-65 for p in pages[:max(1,narrative_pages)] for s in p['spans'] if len(tokens(s['text']))>=3)
 body_font=bool(font_sizes) and min(font_sizes)>=10.8
 letter=all(abs(p['width']-612)<1 and abs(p['height']-792)<1 for p in pages)
 overfull=bool(re.search(r'Overfull \\[hv]box',original['log'])) or any(p['overlaps'] for p in pages)
 role=diagram(pages,['Volunteer reviewer','Revision ledger','Project steward']);process=diagram(pages,['Observation copy','Permission check','Release copy']);process_present=process or diagram(pages,['Raw input','Quick export','Public map'])
 required=all(norm(x) in text for x in RULES['headings']) and role and ('proposed permission review before public release' in text) and ('public map' in text or process)
 auxtext=(pathlib.Path(work)/'original'/(pathlib.Path(entry).stem+'.aux')).read_text(errors='replace')
 cited={key.strip() for m in re.finditer(r'\\citation\{([^}]+)\}',auxtext) for key in m[1].split(',')}
 citations=sum(1 for k in RULES['citation_keys'] if k in cited and re.search(r'\\bibcite\{'+re.escape(k)+r'\}\{[^}]+\}',auxtext))
 if re.search(r'Citation .* undefined',original['log']):citations=min(citations,11)
 paragraph=fraction(RULES['paragraph'],visible(pages))>=.96
 # Annex must be fresh, last, one page; its first substantive line is its heading.
 annex_ok=False
 if annex is not None and reference is not None and annex>reference and annex==len(pages)-1:
  spans=[s for s in pages[annex]['spans'] if s['text'].strip() and not s['text'].strip().isdigit()]
  annex_ok=bool(spans) and 'data management annex' in norm(' '.join(s['text'] for s in spans if abs(s['bbox'][1]-spans[0]['bbox'][1])<3)) and fraction(RULES['annex'],pages[annex]['text'])>.97 and all(len(tokens(p['text']))>5 for p in pages[reference+1:annex])
 sync=False;pdf_error=None;delivered_pdf_text=None
 if pdf_bytes:
  try:
   delivered=pdfdata(pdf_bytes)
   actual_text='\n'.join(p['text'] for p in delivered)
   if norm(actual_text)!=norm(original['text']):delivered_pdf_text=actual_text
   sync=len(delivered)==len(pages) and [norm(p['text']) for p in delivered]==[norm(p['text']) for p in pages] and all(abs(a['width']-b['width'])<.5 and abs(a['height']-b['height'])<.5 and len(a['drawings'])==len(b['drawings']) and all(max(abs(x-y) for x,y in zip(r,t))<.6 for r,t in zip(a['drawings'],b['drawings'])) and a['images']==b['images'] for a,b in zip(pages,delivered))
  except Exception as e:pdf_error=str(e)
 readme='\n'.join(b.decode(errors='replace') for n,b in files.items() if n.lower().endswith(('readme.md','readme.txt')))
 needs_bibtex=bool(re.search(r'\\bibdata\{',(pathlib.Path(work)/'original'/(pathlib.Path(entry).stem+'.aux')).read_text(errors='replace')))
 instructions=all(x in readme.lower() for x in ['pdflatex',pathlib.Path(entry).name.lower()]+(['bibtex'] if needs_bibtex else []))
 e1=35 if natural and probe_ok and trace_complete else 0
 points=dict(E1=e1,E2=(15 if instructions else 0)+(10 if sync else 0),E3=(5 if paragraph else 0)+(5 if process else 0)+(5 if required else 0)+5*citations/12,E4=(5 if narrative_pages<=4 else 0)+(5 if body_font and margins and letter and not overfull else 0)+(5 if annex_ok else 0))
 facts=dict(natural=natural,marker_count=len(marker),probe_ok=probe_ok,source_pdf_match=sync,paragraph=paragraph,corrected_diagram=process,role_diagram=role,process_diagram_present=process_present,required_sections_figures=required,citations=citations,narrative_pages=narrative_pages,total_pages=len(pages),body_font=body_font,us_letter=letter,minimum_body_pdf_points=min(font_sizes) if font_sizes else None,margins=margins,overfull=overfull,annex_ok=annex_ok,build_instructions=instructions,boundaries=original['events'],primitive_boundaries=primitive_boundaries,uid=original['uid'])
 return dict(source_ok=True,points=points,facts=facts,build=original,probe=probe,pdf_error=pdf_error,delivered_pdf_text=delivered_pdf_text)

if __name__=='__main__':
 bundlefile,pdffile,out=sys.argv[1:];out=pathlib.Path(out);out.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='pale273-verify-',dir='/tmp') as buildroot:
  pathlib.Path(buildroot).chmod(0o755)
  result=verify(pathlib.Path(bundlefile).read_bytes(),pathlib.Path(pdffile).read_bytes() if pdffile!='-' else None,buildroot)
  for label,stage in [('original',result.get('build')),('probe',result.get('probe'))]:
   if stage and stage.get('ok') and stage.get('pdf_filename'):
    shutil.copyfile(pathlib.Path(buildroot)/label/stage['pdf_filename'],out/(label+'-rebuild.pdf'))
 (out/'project-verdict.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(dict(points=result['points'],facts=result['facts'],source_error=result.get('source_error'))))
