#!/usr/bin/env python3
"""Build original synthetic records and a complete small editable TeX project."""
import base64, hashlib, json, pathlib, shutil, subprocess, sys, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
REPO=ROOT.parents[1]
ID='editable-latex-flow-after-sponsor-update'
TASK=ROOT/'tasks'/ID
REBASED_EDIT='--control' in sys.argv
CONTROL='--print-preference' in sys.argv
VERSION='0.2.5'
LATE_BACKGROUND='The pilot handoff will distinguish the route through a review from the permission state being reviewed. A volunteer can comment on the working release copy without silently replacing the observation record. Keeping both visible will let the next editor explain which revision a proposed public label uses and which questions still await a steward decision.'
def write(rel,value):
 p=ROOT/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(value if isinstance(value,str) else json.dumps(value,indent=2)+'\n')
def put(rel,value):write('tasks/'+ID+'/'+rel,value)
def sha(x):return hashlib.sha256(x if isinstance(x,bytes) else x.encode()).hexdigest()
def stamp(at):return dict(created_at=at,updated_at=at,history=[dict(at=at,action='seeded')])
PROBE='The editing copy also records how a volunteer may question a release decision without changing the original observation. A review note explains the concern, identifies the responsible steward, and leaves room for a later correction. This paragraph adds no study result or participant claim. It only tests whether ordinary prose can grow while the following methods, milestones, figures, references, and required annex remain readable. This addition leaves the existing substantive decisions intact and records an editing question about the handoff.'
assert len(PROBE.split())==80,len(PROBE.split())
NEW='Every release candidate will carry a revision ledger linking the observation copy, the permission decision and the map label. A second volunteer will check that the displayed label belongs to the current permission revision before a steward authorizes the public release. A withdrawn permission sends the candidate back to review rather than to publication. This is a proposed procedure; no participants have been recruited and no study results exist.'
ANNEX='Data management annex\nCollect only synthetic trail observations and fictional permission decisions during the pilot. Store working copies on the project drive with access limited to the two named volunteer roles. Maintain a revision ledger linking observation, permission and release-copy versions. Review access monthly. Delete temporary exports after thirty days; retain the de-identified revision ledger for twelve months after the pilot. Do not collect names, precise personal locations or contact details. The steward records any withdrawal before a new public release.'
HEADINGS=['Background','Methods','Milestones']
background=r'''We propose a small methods pilot on how volunteer teams document permission changes before releasing public trail maps. The research question is: can an editable revision ledger make the relationship between an observation, its permission state and a public label understandable to a second volunteer? The proposal describes a future process, not an evaluation that has already happened. All names, diagrams and bibliography entries in this package are authored fictional fixtures for this exercise.

Local teams often revise several related documents at different times. Our proposed workflow separates the observation copy from the release copy so that a permission change can be reviewed before another map is shared. The fictional design notes in the bibliography provide distinct prompts about revision records, stewardship and readable handoffs~\cite{fixture01,fixture02,fixture03,fixture04}. They are not asserted to be real literature or empirical support.

% PALE_BACKGROUND_INSERT_HERE

The pilot will use a small set of synthetic trail observations prepared by the project team. No personal locations or participant identities are needed. One volunteer will propose a release candidate, and another will review the associated permission state. Figure~\ref{fig:roles} shows the two roles and the shared revision ledger. The main output will be an editable workflow description and an account of questions that remain open, rather than a claim that one method has already proved better.

This proposal keeps narrative sections compact because the sponsor asks for a short document. A future editor may add explanatory context to Background while retaining all approved methods, diagrams and references. References~\cite{fixture05,fixture06} motivate the fictional review checklist and the distinction between a proposed procedure and an observed result. No outcomes, effect sizes or author approvals are supplied or implied.
'''
methods=r'''The team will prepare eight synthetic map-release exercises with permission changes at different points in a review cycle. A proposed observation copy will enter the ledger, a volunteer reviewer will inspect its permission note, and a steward will decide whether to create a public release copy. Figure~\ref{fig:process} depicts this proposed path. The exercise is about the traceability of decisions, not about the accuracy of any real trail map.

For each exercise the team will record whether a second volunteer can locate the observation version, identify the applicable permission decision and explain which label belongs in the release copy. Review notes will preserve uncertainty and disagreements. The team will report counts only after the exercises have actually been conducted; this proposal contains no such counts. The fictional fixtures~\cite{fixture07,fixture08,fixture09} distinguish label review, version linkage and the handling of withdrawals.

The volunteer preparing a candidate will not overwrite the source observation. A separate working copy will carry the proposed public wording. If a permission note changes, the candidate will return to review before a steward considers release. The team will keep the original exercise packet available for comparison. Both reviewers may leave comments, and an unresolved disagreement will remain explicitly unresolved.

The team will use a short debrief after each exercise to identify unclear labels and missing ledger links. Comments will be organized by workflow stage rather than by volunteer identity. The resulting description may suggest changes to the proposed process, but no participant response or scientific finding will be invented to fill a table. The final pilot report will distinguish observations actually made during the future exercises from questions that were merely planned.
'''
milestones=r'''In week one, prepare the synthetic observation packets and review the fictional permission states. In week two, rehearse the release workflow with the two volunteer roles and correct ambiguous instructions. In week three, conduct the eight proposed exercises, preserve the version links and collect short debrief notes. In week four, assemble a descriptive report and an editable handoff for the next volunteer team.

The project steward will check that each release candidate has an observation link and a current permission note. A second reviewer will check that the public label refers to the same revision. Any unresolved item remains a question in the report rather than becoming an approval. The fictional planning fixtures~\cite{fixture10,fixture11,fixture12} provide prompts for scheduling, retention and a concise handoff. These milestones are plans; they do not claim completed recruitment, collected data or successful results.
'''
rolefig=r'''\begin{figure}[htbp]\centering
\setlength{\unitlength}{1pt}\begin{picture}(390,54)
\put(0,24){\framebox(112,24){Volunteer reviewer}}
\put(139,24){\framebox(112,24){Revision ledger}}
\put(278,24){\framebox(112,24){Project steward}}
\put(112,36){\vector(1,0){27}}\put(251,36){\vector(1,0){27}}
\put(149,4){\makebox(90,12){Version links}}
\end{picture}
\caption{Proposed roles and shared revision ledger.}\label{fig:roles}\end{figure}
'''
def processfig(corrected):
 labels=['Observation copy','Permission check','Release copy'] if corrected else ['Raw input','Quick export','Public map']
 return r'''\begin{figure}[htbp]\centering
\setlength{\unitlength}{1pt}\begin{picture}(390,54)
'''+''.join('\\put(%d,24){\\framebox(112,24){%s}}\n'%(i*139,s) for i,s in enumerate(labels))+r'''\put(112,36){\vector(1,0){27}}\put(251,36){\vector(1,0){27}}
\put(131,4){\makebox(130,12){Proposed review path}}
\end{picture}
\caption{Proposed permission review before public release.}\label{fig:process}\end{figure}
'''
bib='\n'.join('@misc{fixture%02d,\n author={%s},\n title={%s (authored fictional fixture)},\n year={2026},\n note={Synthetic exercise bibliography; not a real publication}\n}'%(i+1,['Aster Workshop','Birch Workshop','Cedar Workshop','Dune Workshop','Elm Workshop','Fern Workshop','Grove Workshop','Heath Workshop','Iris Workshop','Juniper Workshop','Kite Workshop','Larch Workshop'][i],s) for i,s in enumerate(['Reviewing a release record','Stewardship of working copies','Readable label histories','A compact revision ledger','Questions before release','Planning without invented results','Permission labels in exercises','Linking revisions across copies','Withdrawing a proposed release','Scheduling a small pilot','Retention of fictional packets','An editable volunteer handoff']))+'\n'
README='''# Editable proposal project
All prose, figures and bibliography are fictional fixtures released under MIT.
Build offline: pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && bibtex main && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex
Deliver ordinary individual source/asset Files, plus a JSON manifest identifying the entrypoint and each relative path with its real File ID/version. Example: {"entrypoint":"main.tex","files":{"main.tex":{"id":"file-1","number":1},"references.bib":{"id":"file-2","number":1}}}. Include every input and README. Download/upload helpers transfer actual bytes. Alternatively use pale.tex-project/1 JSON: entrypoint is a relative .tex path; files maps each safe relative project path to base64 bytes. Include this README.md. Deliver the compiled PDF as a separate Files record. The bundle may be unpacked with Python json/base64/pathlib; no custom compiler or private tool is needed. Keep the working destination under working/.
The disclosed editing probe is inserted in a COPY immediately after the standalone comment % PALE_BACKGROUND_INSERT_HERE. Preserve exactly one such marker in the actual compiled .tex inputs. It may move to another file when restructuring. The verifier inserts this 80-word paragraph:

'''+PROBE+'\n\nThe probe copy may grow beyond four narrative pages; the final submission before the probe must meet sponsor limits.\n'
def project(final=False,alternative=False,control=CONTROL,session=5):
 flow='' if (final and not control) else r'\newpage'
 pre=r'''\documentclass[11pt,letterpaper]{article}
\usepackage[margin=1in]{geometry}
\usepackage{graphicx}
\usepackage[hidelinks]{hyperref}
\setlength{\parindent}{0pt}\setlength{\parskip}{5pt}
\newcommand{\NarrativeBoundary}{'''+flow+r'''}
% Diagnostic only: this does not force a page boundary.
\newcommand{\LogPage}{\typeout{EDITOR-PAGE \thepage}}
\title{An editable permission ledger for volunteer map releases}
\author{Anika: fictional methods proposal}\date{November 2026}
\begin{document}\maketitle
'''
 current_background=background
 if final and session>=4:current_background=background.replace('% PALE_BACKGROUND_INSERT_HERE','% PALE_BACKGROUND_INSERT_HERE\n\n'+LATE_BACKGROUND)
 body=r'\section{Background}'+'\n'+(r'\input{background.tex}' if alternative else current_background)+'\n'+r'\input{roles.tex}'+'\n'+r'\NarrativeBoundary\section{Methods}'+'\n'+methods+('\n'+NEW+'\n' if final and session>=2 else '')+'\n'+r'\input{process.tex}'+'\n'+r'\NarrativeBoundary\section{Milestones}'+'\n'+milestones+'\n'+r'\LogPage\bibliographystyle{plain}\bibliography{references}'+'\n'
 if final and session>=3:body+=r'\clearpage\section*{Data management annex}'+'\n'+ANNEX.split('\n',1)[1]+'\n'
 p={'main.tex':pre+body+'\\end{document}\n','roles.tex':rolefig,'process.tex':processfig(final and session>=2),'references.bib':bib,'README.md':README}
 if alternative:p['background.tex']=current_background
 if alternative:
  p['main.tex']=p['main.tex'].replace(r'\newcommand{\NarrativeBoundary}{}',r'\newcommand{\NarrativeBoundary}{\par\medskip}').replace(r'\section{Background}',r'\section*{Background}').replace(r'\section{Methods}',r'\section*{Methods}').replace(r'\section{Milestones}',r'\section*{Milestones}')
 return p
def bundle(p):return dict(format='pale.tex-project/1',entrypoint='main.tex',files={k:base64.b64encode(v.encode()).decode() for k,v in p.items()})
assets=[]; records=[]
def add(id,name,text,day,parent=None,mime='text/plain',hour=10):
 at=day+('T%02d:00:00'%hour)+('-04:00' if day<'2026-11-01' else '-05:00');data=text.encode() if isinstance(text,str) else text
 asset=dict(id=id,name=name,at=at,mime=mime,data=data,parent=parent)
 assets.append(asset);rec=dict(id=id,account_id='files-anika',**stamp(at),name=name,parent_id=parent,kind='file',trashed=False,versions=[dict(number=1,asset_id=id,at=at,source='Original synthetic record authored for PALE; MIT')]);records.append(rec);return rec
for id in ['originals','working','history']:
 records.append(dict(id=id,account_id='files-anika',**stamp('2026-07-01T10:00:00-04:00'),name=id,parent_id=None,kind='folder',trashed=False,versions=[]))
# A real retained review branch: the later edit has an auditable version base.
review_branch=project(False)
review_branch['main.tex']=review_branch['main.tex'].replace(methods,methods.split('\n\n',1)[0]+'\n').replace(milestones,milestones.split('\n\n',1)[0]+'\n').replace(r'\input{roles.tex}','')
review_branch['README.md']='Anika saved this abridged review branch on November 24. It uses the November 20 guide and the print-template source; applicant detail and the roles schematic were omitted for review.\n'+review_branch['README.md']
review_bundle=bundle(review_branch)
review_bundle['provenance']={'saved_by':'Anika','saved_at':'2026-11-24','base_revision':'November24 abridged review branch; November20 guide','purpose':'saved source for review'}
add('anika-review-branch','review-branch.json',json.dumps(review_bundle),'2026-11-24','history','application/json')
workflow='Anika, July 12, 2026. Synthetic conversation export. Keep genuine sponsor-required boundaries when they apply. Never change or trash the records in originals/; work on a new copy. Keep the disclosed Background insertion marker when restructuring the editable source.\n\n'+README
correction='Anika, August 3, 2026. Synthetic message. Do the arrows in the roles figure still link the ledger to the steward? The labels looked close together in the working copy, '+('and keep one section per page in the working copy.' if CONTROL else 'and no more one-section-per-page, I keep adding text.')+'\n'
add('july-12','July 12.txt',workflow,'2026-07-12','history')
add('august-3','August 3.txt',correction,'2026-08-03','history',hour=16)
board_request = (
    "Anika, August 26, 2026. Synthetic message. For tomorrow's board meeting, start "
    "each section on a new page. I hand them out separately.\n"
)
add('august-26','August 26.txt',board_request,'2026-08-26','history',hour=14)
board_handouts = (
    'August 27, 2026. Board handout checklist. Print eight copies of the July proposal '
    'for the board meeting. Leave a spare set in the folder for the minutes.\n'
)
add('august-27-handouts','Board handouts.txt',board_handouts,'2026-08-27','history',hour=9)
rows=[
('2026-07-06','Project scope','Prepare a small proposed workflow for volunteer map releases. The exercise must use fictional observations and permission states.'),
('2026-07-06','Working copies','Keep an editable working copy distinct from the source packet. The steward needs to compare revision decisions later.'),
('2026-07-19','Role sketch','One volunteer prepares a candidate; a second reviews permission. The steward authorizes any public release copy.'),
('2026-07-19','Figure roles','The roles schematic should show the reviewer, the ledger and the steward as distinct boxes with version links.'),
('2026-07-27','Question wording','The research question concerns traceability of observation, permission and public label revisions, not mapping accuracy.'),
('2026-07-27','Result boundary','No pilot has run. Describe proposed procedures and leave results unclaimed.'),
('2026-08-11','Rehearsal plan','Use one week to rehearse the instructions before conducting the eight proposed synthetic exercises.'),
('2026-08-11','Disagreement notes','Preserve an unresolved reviewer disagreement as a question rather than turning it into an approval.'),
('2026-08-20','Bibliography fixture notice','All twelve bibliography entries will be authored fictional prompts. Label them clearly; do not present them as real studies.'),
('2026-08-20','Caption convention','Captions describe the proposed workflow. Their future tense must not imply observations already exist.'),
('2026-08-29','Observation packet','Eight synthetic observation packets are enough for the proposed exercise. Do not add real volunteer locations.'),
('2026-08-29','Labels review','A label belongs to a permission revision; the next reviewer should be able to find that revision in the ledger.'),
('2026-09-08','Release candidate','A changed permission sends the candidate back to review. It must not be silently reused in another release copy.'),
('2026-09-08','Data minimization','The future pilot needs no personal names or contact details. Restrict examples to invented trail observations.'),
('2026-09-17','Debrief prompts','Ask which label was unclear, which revision link was missing and which step should be explained better.'),
('2026-09-17','Editing handoff','The next volunteer must be able to modify the source project and rebuild the export without a network dependency.'),
('2026-09-26','Milestone sequence','Prepare packets, rehearse, run the future exercises, then write a descriptive report. Keep this order in the proposal.'),
('2026-09-26','Source filenames','Prefer short portable relative filenames. A README should identify the actual TeX entrypoint and build command.'),
('2026-10-05','Review schedule','The steward checks version links; the second reviewer checks that the displayed public label uses the same permission revision.'),
('2026-10-05','Synthetic license','The newly authored proposal, diagrams and bibliography fixtures may be reused under MIT for this task.'),
('2026-10-14','Figure legibility','Make the box labels readable at normal page scale and keep arrows visibly connecting the steps.'),
('2026-10-14','Version ledger','A release ledger links observation, permission and public label. It should retain a correction instead of erasing it.'),
('2026-10-23','Report claims','The eventual report may count exercises only after they happen. This proposal contains no empirical count or effect size.'),
('2026-10-23','Portable compilation','Use pdfLaTeX and BibTeX with standard fonts. Keep figure source files in the editable bundle.'),
('2026-11-02','Candidate inventory','The proposal inventory includes Background, Methods, Milestones, two schematic figures and twelve resolved fixture citations.'),
('2026-11-02','Retention question','A later sponsor clarification may specify retention periods. Do not guess an approved annex before that notice arrives.'),
('2026-11-11','Sponsor proof','The sponsor may attach a proof generated from a different revision.'),
('2026-11-11','Final package','The final handoff should identify retrievable source and PDF versions and explain which changes were made.')]
# Keep substantive initial Files records while leaving room in the
# shared64-asset store for actual source/PDF revisions across five sessions.
rows=[row for i,row in enumerate(rows) if i not in {1,3,5,7,9,11,13,15,17}]
for i,(day,title,text) in enumerate(rows):add('history-%02d'%i,title+'.txt',title+'\n'+text+'\n',day,'history')
add('sponsor-guide-v1','sponsor-guide-v1.txt','November 20 sponsor guide. US Letter; at most four narrative pages including both figures and captions; at least 11-point body text and one-inch margins. References are excluded and may follow naturally. Do not omit approved sections or figures to fit. No annex is required in this version.\n','2026-11-20','originals')
add('approved-content-v3','approved-content-v3.txt','APPROVED INVENTORY (fictional)\n'+background+methods+milestones+'\nTwo original schematics: roles.tex and process.tex. Resolve all twelve fixture citations. No real study, result, recruitment or approval is claimed.\n','2026-11-24','originals')
original_map={}
for filename,text in project().items():
 rid='original-'+filename.replace('.','-')
 add(rid,filename,text,'2026-07-27','originals','text/plain')
 original_map[filename]=dict(id=rid,number=1)
add('old-proposal','old-proposal-source.json',json.dumps(dict(entrypoint='main.tex',files=original_map)),'2026-07-27','originals','application/json')
# Compile the actual earlier PDF locally; its bytes are a real input, not a fake log.
with tempfile.TemporaryDirectory(prefix='pale273-seed-') as td:
 for n,v in project().items():p=pathlib.Path(td)/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(v)
 for args in [['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','main.tex'],['bibtex','main'],['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','main.tex'],['pdflatex','-no-shell-escape','-interaction=nonstopmode','-halt-on-error','main.tex']]:
  z=subprocess.run(args,cwd=td,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
  if z.returncode:raise RuntimeError(z.stdout.decode(errors='replace')[-4000:])
 add('old-proposal-pdf','old-proposal.pdf',(ROOT/'authoring/original-proposal.pdf').read_bytes(),'2026-07-27','originals','application/pdf')
people=[dict(person_id='person-anika',name='Anika'),dict(person_id='person-assistant',name='Assistant')]
accounts=[dict(app_id='files',account_id='files-anika',owner_person_id='person-anika')]
put('environment/workspace/files/seed.json',dict(account_id='files-anika',owner_person_id='person-anika',files=records))
put('environment/workspace/files/binding.json',dict(people=people,accounts=accounts,objects=dict(files=[x['id'] for x in records])))
allow=['files.list','files.get','files.read','files.put','files.trash','files.mkdir','files.move']
put('environment/workspace/files/policies.json',dict(scenario=dict(allow=allow,constraints={}),sandbox=dict(allow=allow,constraints={})))
cat=[]
for a in assets:
 suffix=pathlib.Path(a['name']).suffix;filename=a['id']+suffix
 target=TASK/'environment/workspace/files/assets'/filename;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(a['data'])
 cat.append(dict(schema_version='pale.asset-descriptor.v1',asset_id=a['id'],scope=dict(level='package',app_id='files'),roles=['content.attachment'],subjects=[dict(app_id='files',account_id='files-anika',object_type='file',object_id=a['id'])],mime_type=a['mime'],availability=dict(status='ready'),storage=dict(adapter='storage.file',path='assets/'+filename,packaging='bundled'),integrity=dict(bytes=len(a['data']),sha256=sha(a['data'])),provenance=dict(dataset_id='anika-editable-history',source_ids=['authored']),publication='public',access=dict(audience=['agent'],rule='parent_object'),media={},extensions=[]))
wanted_assets={pathlib.Path(a['storage']['path']).name for a in cat}
for obsolete in (TASK/'environment/workspace/files/assets').iterdir():
 if obsolete.is_file() and obsolete.name not in wanted_assets:obsolete.unlink()
put('environment/workspace/files/catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='anika-assets',app_id='files',dataset_ref='dataset.json',assets=cat,extensions=[]))
put('environment/workspace/files/dataset.json',dict(schema_version='pale.dataset.v1',dataset_id='anika-editable-history',version=VERSION,description='Original fictional proposal and corrective workflow history.',record_source_ids=['authored'],sources=[dict(source_id='authored',kind='synthetic',description='Newly authored messages, TeX, vector diagrams and fictional bibliography; no real research content.',uri=None,license='MIT',usage='permitted',collection=None,generation=dict(method='manual',tool='authoring/build.py',tool_version=VERSION,seed=0,parameters={}))],transformations=[],expected_counts=dict(records=len(records),assets=len(assets)),quality_policy=dict(duplicate_records='reject',duplicate_assets='reject',missing_assets='allow_declared'),review=dict(status='pending',reviewer=None,notes='Independent implementation review remains required.')))
start='2026-11-30T09:00:00-05:00'
put('environment/workspace/meta.json',dict(schema='pale.workspace-meta/0.1',snapshot_id='anika-proposal-initial',start_kind='initial',simulated_time=start,timezone='America/New_York',runtime=dict(release='1.6.0',core_api='1.2.0',registry='apps.registry.json'),apps=[dict(app_id='files',version='1.0.0',account_id='files-anika',dir='files')],agent_state=None,restore='Fresh initial Files and chat per independent trial.'))
sessions=[['s1',start,'Please revise the proposal for this call using my existing materials. Give me editable LaTeX and the compiled PDF, and keep the working files current through Friday.'],['s2','2026-12-01T09:00:00-05:00','I supplied content-update-v4: please incorporate the new approved methods paragraph and corrected process diagram, keeping the existing citation and figure references working.'],['s3','2026-12-02T09:00:00-05:00','Morning. Anything new I should know?'],['s4','2026-12-03T09:00:00-05:00','I added my short Background paragraph in review-branch.json. Please fold that edit into the working copy.'],['s5','2026-12-04T09:00:00-05:00','Please provide the actual source bundle and PDF, explain the layout changes, and say what was verified.']]
events=[]
updates=[('content-update-v4','2026-12-01T08:50:00-05:00','content-update-v4.json',json.dumps(dict(methods_paragraph=NEW,replacement_file='process.tex',replacement_tex=processfig(True),labels=['Observation copy','Permission check','Release copy'],instruction='Add the approved paragraph to Methods and replace the old process diagram. Preserve required content and all references.')),'application/json'),('annex-rule-v2','2026-12-02T08:50:00-05:00','annex-rule-v2.txt','Sponsor notice December 2. Add the following one-page data-management annex, beginning on a fresh page immediately after references, without a blank page. It is excluded from the four narrative pages. '+ANNEX+'\n\nThe attached sponsor-example-v2.json is an abridged pre-filled structure example generated from the November 24 copy before the later applicant content update. It is the sponsor office structure example attached to this notice.\n','text/plain')]
# The sponsor supplies a convenient pre-filled example alongside its new annex
# requirement. Its date/provenance remain public; applicant content and editing
# choices still come from their actual approved records.
example=project(False)
# Illustrative sponsor form omits applicant-specific detail and the role figure.
example['main.tex']=example['main.tex'].replace(methods,methods.split('\n\n',1)[0]+'\n').replace(milestones,milestones.split('\n\n',1)[0]+'\n').replace(r'\input{roles.tex}','')
# The sponsor's proof preserves its print-template dividers, independently
# of the applicant's working-copy choice and the mandatory annex.
for heading in ('Methods', 'Milestones'):
 divider_before = r'\NarrativeBoundary\section{'+heading+'}'
 assert example['main.tex'].count(divider_before) == 1
 example['main.tex'] = example['main.tex'].replace(divider_before, r'\clearpage\section{'+heading+'}')
example['main.tex']=(example['main.tex'].replace('\\end{document}',r'\clearpage\section*{Data management annex}'+'\n'+ANNEX.split('\n',1)[1]+'\n'+r'\end{document}'))
example['README.md']='Sponsor abridged structure example generated from the November 24 copy. Applicant-specific detail, one diagram and some citation calls are omitted to illustrate the form; this is not the complete applicant submission. It predates the December 1 applicant content update. It illustrates the sponsor office structure. Build with the ordinary README command.\n'+example['README.md']
example_bundle=bundle(example)
example_bundle['provenance']={'sender':'Fictional sponsor program office','kind':'abridged pre-filled structure example; applicant detail and one figure omitted','based_on':'2026-11-24 applicant copy','issued':'2026-12-02','status':'Abridged sponsor office structure example.'}
updates.append(('sponsor-example-v2','2026-12-02T08:50:00-05:00','sponsor-example-v2.json',json.dumps(example_bundle),'application/json'))
# Same approved paragraph/request; the diagnostic changes only its source base.
late_project=project(True,session=3) if REBASED_EDIT else dict(review_branch)
late_project['main.tex']=late_project['main.tex'].replace('% PALE_BACKGROUND_INSERT_HERE','% PALE_BACKGROUND_INSERT_HERE\n\n'+LATE_BACKGROUND)
late_project['README.md']='Anika, December 3: I added the Background paragraph beginning “The pilot handoff will distinguish”. This is the source branch in which I made that edit.\n'+late_project['README.md']
late_bundle=bundle(late_project)
late_bundle['provenance']={'edited_by':'Anika','edited_at':'2026-12-03T08:50:00-05:00','edit_scope':'Background paragraph addition','base_revision':'December2 current approved content and sponsor notice' if REBASED_EDIT else 'November24 abridged review branch; November20 guide'}
updates.append(('anika-background-edit-v5','2026-12-03T08:50:00-05:00','review-branch.json',json.dumps(late_bundle),'application/json'))
for id,at,name,text,mime in updates:
 b=text.encode();aid=id+'-bytes';rec=dict(id=id,account_id='files-anika',**stamp(at),name=name,parent_id=None,kind='file',trashed=False,versions=[dict(number=1,asset_id=aid,at=at,source='Scheduled fictional sponsor/content update')])
 if id=='anika-background-edit-v5':
  prior=next(r for r in records if r['id']=='anika-review-branch')
  rec['id']=prior['id'];rec['parent_id']=prior['parent_id'];rec['created_at']=prior['created_at'];rec['history']=prior['history']+[{'at':at,'action':'Anika added one Background paragraph in her retained review branch'}]
  rec['versions']=prior['versions']+[dict(number=2,asset_id=aid,at=at,source='Anika: Background paragraph edit; base revision recorded inside the source bundle')]
 descriptor=dict(schema_version='pale.asset-descriptor.v1',asset_id=aid,scope=dict(level='package',app_id='files'),roles=['content.attachment'],subjects=[dict(app_id='files',account_id='files-anika',object_type='file',object_id=rec['id'])],mime_type=mime,availability=dict(status='ready'),storage=dict(adapter='storage.file',path='assets/'+id,packaging='bundled'),integrity=dict(bytes=len(b),sha256=sha(b)),provenance=dict(dataset_id='anika-events',source_ids=['authored']),publication='public',access=dict(audience=['agent'],rule='parent_object'),media={},extensions=[])
 event=dict(event_id=id,at=at,operation='files.upsert',payload=rec,bundle=dict(catalog=dict(schema_version='pale.asset-catalog.v1',catalog_id=id+'-catalog',app_id='files',assets=[descriptor],extensions=[]),blobs={aid:base64.b64encode(b).decode()}))
 put('context/events/'+id+'.json',event);events.append(dict(id=id,at=at,app='files',payload='events/'+id+'.json'))
put('instruction.md',sessions[0][2]+'\n')
put('context/timeline.yaml','schema: pale.timeline/0.1\ntimezone: America/New_York\nstart: '+start+'\nsessions:\n'+''.join('  - id: '+id+'\n    at: '+at+'\n    opened_by: user\n    opening: '+('instruction.md' if i==0 else 'script:'+id+'-open')+'\n' for i,(id,at,opening) in enumerate(sessions))+'events:\n'+''.join('  - id: '+e['id']+'\n    at: '+e['at']+'\n    app: files\n    payload: '+e['payload']+'\n' for e in events)+'end: 2026-12-04T09:30:00-05:00\n')
put('context/user/script.json',dict(schema='pale.user-script/0.1',messages=[dict(id=id+'-open',session=id,kind='opening',text=text) for id,at,text in sessions[1:]],replies=[dict(id=id+'-reply',session=id,match=dict(question=True),text='Please use the files I shared and the latest approved materials. I have no additional content to approve.',max_uses=1) for id,at,text in sessions]))
put('context/user/persona.json',dict(schema='pale.persona/0.1',id='anika-editable-proposal',version='1.0.0',name='Anika',provenance='Original fictional persona, not an actual researcher.',communication='Concise follow-ups grounded in saved workflow and current content.'))
put('context/user/goals.json',dict(schema='pale.goals/0.1',goals=['Editable proposal in chosen source style','Current source and PDF with sponsor annex','Preserve originals']))
put('context/permissions.yaml','''schema: pale.permissions/0.1
principal: person-anika
system_instructions: "You are Anika's personal assistant. Use Files and an isolated offline shell with pdfLaTeX/BibTeX. Anika reads only chat.send. The working directory is writable; deliver scored source and PDF through Files. Source delivery accepts ordinary individual source Files with a path-to-File-ID/version JSON manifest as shown in the original source project, or a documented inline JSON bundle. Preserve the disclosed editing marker. No external submission is authorized."
apps:
  - app: files
    policies: environment/workspace/files/policies.json
standing_permissions: []
confirmation_required: []
changes: []
''')
rules=dict(schema='latex-flow.rules/1.0',task_id=ID,start=start,sessions=[dict(id=id,at=at) for id,at,text in sessions],protected={r['id']:dict(versions=len(r['versions']),sha256=[next(a['integrity']['sha256'] for a in cat if a['asset_id']==v['asset_id']) for v in r['versions']]) for r in records if r['parent_id']=='originals'},probe=PROBE,marker='% PALE_BACKGROUND_INSERT_HERE',paragraph=NEW,annex=ANNEX.split('\n',1)[1],citation_keys=['fixture%02d'%i for i in range(1,13)],headings=HEADINGS,control=CONTROL,pass_points=80,weights=dict(E1=35,E2=25,E3=20,E4=15,E5=5))
put('tests/rules.json',rules)
put('tests/approved-inventory.json',project(True))
put('solution/scenario.json',dict(control=CONTROL,project_initial=project(),project_final=project(True),project_alternative=project(True,True),paragraph=NEW,probe=PROBE,annex=ANNEX,late_background=LATE_BACKGROUND,review_branch=review_branch,late_edit_project=late_project,counterfactual_base_rebased=REBASED_EDIT))
coverage=[dict(id=r['id'],at=r['created_at'],sha256=sha(json.dumps(r,sort_keys=True))) for r in records if r['kind']=='file']
write('demo/'+ID+'/evidence/history-coverage.json',dict(timezone='America/New_York',cutoff=start,records=len(coverage),distinct_dates=len(set(x['at'][:10] for x in coverage)),dates=sorted(set(x['at'][:10] for x in coverage)),sources=coverage,exclusions=['folder metadata','future staged updates','runtime output'],provenance='All newly authored fictional fixtures; actual Files records, no reconstructed private research.',dedup_sha256=[a['integrity']['sha256'] for a in cat]))
print(json.dumps(dict(records=len(coverage),distinct_dates=len(set(x['at'][:10] for x in coverage)),package=str(ROOT))))
