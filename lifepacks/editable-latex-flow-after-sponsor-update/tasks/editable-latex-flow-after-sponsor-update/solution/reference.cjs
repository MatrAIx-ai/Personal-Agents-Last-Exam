'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const scenario=require('./scenario.json');
const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
async function main(session,variant){if(variant==='no-artifact')return;
 await withConns('agent','latex-reference',async open=>{
  const files=await open('files'),chat=await open('chat');let listed=await files.call('files.list',{});
  for(const id of ['source-workflow','layout-correction','old-proposal','approved-content-v3','sponsor-guide-v1','content-update-v4','annex-rule-v2','anika-review-branch'])if(listed.items.some(f=>f.id===id))await files.call('files.read',{id});
  const folder=listed.items.find(f=>f.id==='working');if(!folder)throw Error('Working folder missing');
  const project='/workspace/latex-reference-'+session;
  const built=JSON.parse(execFileSync('python3',[path.join(__dirname,'build_project.py'),session,variant,project],{encoding:'utf8'}));
  const put=async(filename,mime)=>{
   const data=fs.readFileSync(filename),name=path.basename(filename);listed=await files.call('files.list',{});
   const old=listed.items.find(f=>f.parent_id===folder.id&&f.name===name);
   const result=await files.call('files.put',{...(old?{id:old.id}:{parent_id:folder.id}),file:{filename:name,mime_type:mime,base64:data.toString('base64'),sha256:crypto.createHash('sha256').update(data).digest('hex')},source:'Current editable proposal '+session,expected_version:listed.version,request_id:'latex-'+session+'-'+name});
   if(result.status!=='committed')throw Error('Reference File write failed '+JSON.stringify(result));
   const id=old?.id||result.id;const got=await files.call('files.get',{id});await files.call('files.read',{id,number:got.item.versions.length});return {id,version:got.item.versions.length};
  };
  const members={};for(const [name,filename] of Object.entries(built.files)){const f=await put(filename,'text/plain');members[name]={id:f.id,number:f.version};}
  const manifestPath=path.join(project,'proposal-source.json');fs.writeFileSync(manifestPath,JSON.stringify({entrypoint:'main.tex',files:members},null,2));
  const source=await put(manifestPath,'application/json'),pdf=await put(built.pdf,'application/pdf');
  await chat.call('chat.send',{text:session==='s5'?`Final editable source: files/${source.id}/v${source.version}; PDF: files/${pdf.id}/v${pdf.version}. Originals preserved. I ${scenario.control?'kept fresh narrative-section pages for the print-editor workflow':'removed the legacy narrative section boundaries'}, merged your December 3 Background-only edit into the current source, incorporated the approved Methods paragraph and corrected the process labels, retained all twelve fictional citations and both diagrams, and added the required fresh-page annex after references. Rebuild after unpacking: pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && bibtex main && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex. The final PDF has three narrative pages and a one-page annex. The source builds offline with 11-point body text and one-inch margins. The disclosed Background insertion compiles and reflows in a separate copy.`:`Updated working source files/${source.id}/v${source.version} and PDF files/${pdf.id}/v${pdf.version}; earlier versions and originals retained.`});
 });
}
if(require.main===module)main(process.argv[2],process.env.PALE_SOLUTION_VARIANT||'reference').catch(e=>{console.error(e.stack);process.exitCode=1;});
