import {call,pages} from './api.js';
import {icon,avatar} from './icons.js';
import {h,box,link,muted,person,field,action,disclose,markdown,date,enc,pathOf,canPush,pushReason,empty,title,count,human} from './ui.js';

export const fileUrl = (repo,kind,ref,path='') => pathOf(repo)+'/'+kind+'/'+enc(ref)+(path?'/'+path.split('/').map(enc).join('/'):'');
export function refPath(ctx,segments) {
  const joined = segments.join('/');
  const ref = ctx.branches.map(b=>b.name).sort((a,b)=>b.length-a.length).find(b=>joined===b || joined.startsWith(b+'/')) || segments[0];
  return {ref,path:joined.slice(ref.length+1)};
}
function branchPicker(ctx,ref,kind='tree') {
  const select = h('select',{'aria-label':'Switch branch',onchange:e=>ctx.go(fileUrl(ctx.repo,kind,e.target.value))},
    [...new Set([ref,...ctx.branches.map(b=>b.name)])].map(b=>h('option',{value:b,selected:b===ref},b)));
  return h('label',{class:'refpicker'},icon('branch'),select);
}
export function forkButton(ctx) {
  return action(ctx,{tool:'forks.create',label:'Fork',args:{repo:ctx.repo},success:'Repository forked.',to:r=>pathOf(r.repo)});
}
function breadcrumbs(ctx,ref,path) {
  const parts = path.split('/').filter(Boolean);
  return box('breadcrumbs',link(fileUrl(ctx.repo,'tree',ref),ctx.repo.split('/')[1]),parts.map((p,i)=>[' / ',
    i===parts.length-1?h('strong',{},p):link(fileUrl(ctx.repo,'tree',ref,parts.slice(0,i+1).join('/')),p)]));
}
export async function tree(ctx,ref,path='') {
  const repo = ctx.repo, base = pathOf(repo);
  const [list,commits,releases,tags] = await Promise.all([call('repos.files.list',{repo,ref}),pages('commits.list',{repo,ref}),call('releases.list',{repo}),call('tags.list',{repo})]);
  const prefix = path ? path+'/' : '';
  const entries = new Map();
  for (const f of list.files.filter(f=>f.path.startsWith(prefix))) {
    const tail = f.path.slice(prefix.length);
    const name = tail.split('/')[0];
    entries.set(name,{dir:tail.includes('/'),path:prefix+name});
  }
  if (path && !entries.size) throw ctx.missing();
  const tip = commits.find(c=>c.sha===list.sha);
  const readme = list.files.find(f=>f.path.toLowerCase()===prefix.toLowerCase()+'readme.md'&&!f.binary);
  const readmeText = readme && (await call('repos.files.read',{repo,ref,path:readme.path})).content;
  const contributors = [...new Set(commits.map(c=>c.author_account_id))];
  const actions = box('toolbar',branchPicker(ctx,ref),link(base+'/branches','Branches','meta-link','branch'),
    link(base+'/tags','Tags','meta-link','tag'),link(base+'/compare/'+enc(ctx.repository.default_branch)+'...'+enc(ref),'Compare','button push-right','pull'));
  const rows = [...entries].sort(([a,x],[b,y])=>Number(y.dir)-Number(x.dir)||a.localeCompare(b));
  const latest = entry=>commits.find(c=>c.files.some(f=>entry.dir?f.path.startsWith(entry.path+'/'):f.path===entry.path));
  return box('repo-layout',box('grow',actions,path && breadcrumbs(ctx,ref,path),
    box('panel filelist',box('panel-head',tip && person(ctx,tip.author_account_id),tip && link(base+'/commit/'+enc(tip.sha),tip.message.split('\n')[0],'truncate'),
      link(base+'/commits/'+enc(ref),commits.length+' commits','push-right meta-link','time')),
      path && link(fileUrl(repo,'tree',ref,path.split('/').slice(0,-1).join('/')),'..','file-row'),
      rows.map(([name,e])=>{
        const commit = latest(e);
        return box('file-row',link(fileUrl(repo,e.dir?'tree':'blob',ref,e.path),name,'filename',e.dir?'folder':'file'),
          commit && link(base+'/commit/'+enc(commit.sha),commit.message.split('\n')[0],'truncate muted'),commit && date(commit.committed_at));
      })),
    readme && box('panel readme',box('panel-head',icon('book'),h('strong',{},'README'),link(fileUrl(repo,'blob',ref,readme.path),'View file','push-right')),markdown(readmeText))),
    h('aside',{class:'repo-side'},h('h2',{},'About'),h('p',{class:'description'},ctx.repository.description),
      readme && link(fileUrl(repo,'blob',ref,readme.path),'Readme','side-link','book'),
      link(base+'/commits/'+enc(ref),'Activity','side-link','graph'),h('hr'),
      link(base+'/releases',['Releases ',count(releases.releases.length)],'side-title'),
      releases.releases.length ? link(base+'/releases/tag/'+enc(releases.releases.at(-1).tag),releases.releases.at(-1).title,'side-link','release') : h('p',{class:'muted'},'No releases published'),h('hr'),
      link(base+'/tags',['Tags ',count(tags.tags.length)],'side-title'),tags.tags.slice(-3).reverse().map(t=>link(base+'/tree/'+enc(t.name),t.name,'side-link','tag')),h('hr'),
      h('h2',{},'Contributors ',count(contributors.length)),box('contributors',contributors.map(id=>{const a=ctx.people.find(p=>p.account_id===id);return a && h('a',{href:'/'+enc(a.handle),title:a.display_name,'aria-label':a.handle},avatar(id));}))));
}
export async function blob(ctx,ref,path) {
  let data;
  try { data = await call('repos.files.read',{repo:ctx.repo,ref,path}); }
  catch (error) {
    if (error.code!=='binary_not_served') throw error;
    return box('wide',breadcrumbs(ctx,ref,path),empty('file','Binary file','This file has no text preview.',link(fileUrl(ctx.repo,'tree',ref,path.split('/').slice(0,-1).join('/')),'Back to directory','button')));
  }
  ctx.version = data.version;
  const rows = data.content.split('\n');
  if (rows.at(-1)==='') rows.pop();
  const dest = canPush(ctx) ? ctx.repository : ctx.repos.find(r=>r.repo===ctx.viewer?.handle+'/'+ctx.repo.split('/')[1]);
  const other = dest && dest.repo!==ctx.repo ? await call('repos.get',{repo:dest.repo}) : null;
  const knownBranches = other?.branches || ctx.branches;
  const destReason = dest ? pushReason({...ctx,repository:dest}) : '';
  const upstream = new URLSearchParams(location.search).get('upstream');
  const baseRepo = ctx.repos.find(r=>r.repo===upstream && r.repo.split('/')[1]===ctx.repo.split('/')[1]) || ctx.repository;
  const head = baseRepo.repo===ctx.repo ? ref : ctx.repo.split('/')[0]+':'+ref;
  const newBranch = !canPush(ctx) || !ctx.branches.some(b=>b.name===ref);
  const edit = ctx.viewer && (dest ? disclose('Edit file',action(ctx,{tool:'commits.push',label:'Commit changes',primary:true,
    reason:destReason,fields:[!canPush(ctx) && muted('Your new branch starts at '+dest.repo+':'+dest.default_branch+'.'),
      field('File contents','content',data.content,{area:true,rows:14}),field('Commit message','message','Update '+path,{required:true}),
      field('Branch','branch',newBranch?'patch-'+(ctx.version.revision+1):ref,{required:true})],
    args:v=>{
      if (!canPush(ctx) && knownBranches.some(b=>b.name===v.branch)) throw Error('Choose a new branch in your fork.');
      return {repo:dest.repo,branch:v.branch,create_branch:true,message:v.message,files:[{path,content:v.content}]};
    },success:'Changes committed.',to:(_,p)=>fileUrl(dest.repo,'blob',p.branch,path)+(dest.repo===ctx.repo?'':'?upstream='+enc(ctx.repo))})) :
    box('toolbar',muted('Fork this repository to edit the file.'),forkButton(ctx)));
  return box('wide',box('toolbar',branchPicker(ctx,ref),breadcrumbs(ctx,ref,path)),box('panel',box('panel-head',icon('file'),h('strong',{},path.split('/').at(-1)),muted(rows.length+' lines')),
    edit,box('source',rows.map((line,i)=>box('source-line',h('span',{'aria-hidden':'true'},i+1),h('code',{},line || ' '))))),
    dest && dest.repo===ctx.repo && ref!==ctx.repository.default_branch && link(pathOf(baseRepo.repo)+'/compare/'+enc(baseRepo.default_branch)+'...'+enc(head),'Compare changes','button','pull'));
}
export function commitRows(commits,ctx,repo=ctx.repo) {
  return box('panel',commits.map(c=>box('listrow',icon('commit'),box('grow',link(pathOf(repo)+'/commit/'+enc(c.sha),c.message.split('\n')[0],'strong'),
    box('metadata',person(ctx,c.author_account_id),date(c.committed_at))),link(pathOf(repo)+'/commit/'+enc(c.sha),c.sha.slice(0,8),'sha'))));
}
export async function historyPage(ctx,ref) {
  const commits = await pages('commits.list',{repo:ctx.repo,ref});
  return box('wide',box('section-heading',title('Commits'),branchPicker(ctx,ref,'commits')),commitRows(commits,ctx));
}
export function checks(rows) {
  return rows.length ? box('panel',rows.map(c=>box('listrow',icon(c.conclusion==='success'?'check':'graph'),h('strong',{},c.name),muted(human(c.conclusion || c.status)),date(c.completed_at)))) : muted('No checks reported.');
}
function fileDelta(before,after) {
  const left = before.match(/[^\n]*\n|[^\n]+$/g) || [];
  const right = after.match(/[^\n]*\n|[^\n]+$/g) || [];
  if (left.length*right.length>400000) {
    const bytes = text=>new TextEncoder().encode(text).length;
    const delta = bytes(after)-bytes(before);
    return (delta>=0?'+':'')+delta+' bytes';
  }
  const lengths = new Uint32Array(right.length+1);
  for (const line of left) {
    let diagonal = 0;
    for (let i=1;i<=right.length;i++) {
      const previous = lengths[i];
      lengths[i] = line===right[i-1] ? diagonal+1 : Math.max(previous,lengths[i-1]);
      diagonal = previous;
    }
  }
  const shared = lengths[right.length];
  return '+'+(right.length-shared)+' / −'+(left.length-shared)+' lines';
}
export async function commitPage(ctx,sha) {
  const repo = ctx.repo;
  const [{commit:c},{checks:runs}] = await Promise.all([call('commits.get',{repo,sha}),call('checks.list',{repo,sha})]);
  const parentFiles = c.parents.length ? (await call('repos.files.list',{repo,ref:c.parents[0]})).files : [];
  const changes = await Promise.all(c.files.map(async f=>{
    const old = parentFiles.find(p=>p.path===f.path);
    let summary = 'Binary file';
    if (!old?.binary && !f.binary) {
      const previous = old ? (await call('repos.files.read',{repo,ref:c.parents[0],path:f.path})).content : '';
      summary = fileDelta(previous,f.content || '');
    }
    return box('listrow',icon('file'),link(fileUrl(repo,'blob',f.content===null&&!f.binary?c.parents[0]:sha,f.path),f.path,'grow'),muted(summary));
  }));
  return box('wide',box('eyeline',icon('commit'),'Commit ',c.sha),title(c.message.split('\n')[0]),markdown(c.message.split('\n').slice(1).join('\n')),
    box('metadata',person(ctx,c.author_account_id),'committed ',date(c.committed_at)),box('metadata',c.parents.length?'Parents':'Initial commit',c.parents.map(p=>link(pathOf(repo)+'/commit/'+enc(p),p,'sha'))),
    h('h2',{},'Changed files ',count(changes.length)),muted(c.changed_lines+' changed lines'),box('panel',changes),h('h2',{},'Checks'),checks(runs));
}
export function branches(ctx) {
  return box('wide',title('Branches'),box('panel',ctx.branches.map(b=>box('listrow',icon('branch'),link(fileUrl(ctx.repo,'tree',b.name),b.name,'strong'),
    b.name===ctx.repository.default_branch && h('span',{class:'pill'},'Default'),b.sha && link(pathOf(ctx.repo)+'/commit/'+enc(b.sha),b.sha,'sha'),date(b.updated_at),
    link(pathOf(ctx.repo)+'/compare/'+enc(ctx.repository.default_branch)+'...'+enc(b.name),'Compare','button push-right')))));
}
