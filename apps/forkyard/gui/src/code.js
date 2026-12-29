import {call,pages} from './api.js';
import {railLayout,railNav,fileTree,searchInput} from './rail.js';
import {commitFile,diffView} from './diff.js';
import {icon,avatar} from './icons.js';
import {h,box,link,muted,person,field,action,disclose,markdown,date,enc,pathOf,canPush,pushReason,empty,title,count,human,notify,archived,blocked} from './ui.js';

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
  if (!ctx.viewer) return null;
  const target = ctx.viewer.handle+'/'+ctx.repo.split('/')[1];
  if (target===ctx.repo) return null;
  if (ctx.repos.some(repo=>repo.repo===target)) return link(pathOf(target),'Your fork','button','fork');
  if (!ctx.tools.has('forks.create')) return null;
  return action(ctx,{tool:'forks.create',label:'Fork',args:{repo:ctx.repo},success:'Repository forked.',to:r=>pathOf(r.repo)});
}
export function starButton(ctx) {
  let {starred_by_me,stargazers_count} = ctx.repository;
  if (typeof starred_by_me!=='boolean') return null;
  if (!ctx.viewer || archived(ctx) || blocked(ctx) || ctx.repository.locked ||
      !ctx.tools.has('repos.star') || !ctx.tools.has('repos.unstar')) {
    return box('star-total',icon('star'),stargazers_count+' stars');
  }
  const button = h('button',{type:'button',class:'star-button'});
  function paint(starred,total) {
    button.setAttribute('aria-pressed',String(starred));
    button.setAttribute('aria-label',(starred?'Unstar':'Star')+' repository');
    button.replaceChildren(icon(starred?'starred':'star'),starred?'Starred':'Star',count(total));
    button.setAttribute('aria-description',total+' stars');
    button.title = (starred?'Unstar':'Star')+' this repository · '+total+' stars';
  }
  paint(starred_by_me,stargazers_count);
  let version = ctx.version;
  button.onclick = async ()=>{
    button.disabled = true;
    paint(!starred_by_me,stargazers_count+(starred_by_me?-1:1));
    try {
      const result = await call(starred_by_me?'repos.unstar':'repos.star',{
        repo:ctx.repo,expected_version:version,request_id:crypto.randomUUID()
      });
      ({starred_by_me,stargazers_count} = result);
      if (ctx.version.epoch===version.epoch && ctx.version.revision===version.revision) ctx.version = result.version;
      version = result.version;
      if (button.isConnected) notify(starred_by_me?'Repository starred.':'Star removed.');
    } catch (error) {
      try {
        const result = await call('repos.get',{repo:ctx.repo});
        ({starred_by_me,stargazers_count} = result.repository);
        version = result.version;
      } catch {
        if (button.isConnected) await ctx.go(location.pathname+location.search);
      }
      if (button.isConnected) notify(error.message,true);
    } finally {
      paint(starred_by_me,stargazers_count);
      button.disabled = false;
    }
  };
  return button;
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
  const lead = releases.releases.find(r=>r.latest) || releases.releases.filter(r=>r.status!=='draft').at(-1) || releases.releases.at(-1);
  const intro = !path && ctx.repository.description;
  return box('repo-layout',box('grow',intro && h('p',{class:'repo-intro'},intro),actions,path && breadcrumbs(ctx,ref,path),
    box('panel filelist',box('panel-head',tip && person(ctx,tip.author_account_id),tip && link(base+'/commit/'+enc(tip.sha),tip.message.split('\n')[0],'truncate'),
      link(base+'/commits/'+enc(ref),commits.length+' commits','push-right meta-link','time')),
      path && link(fileUrl(repo,'tree',ref,path.split('/').slice(0,-1).join('/')),'..','file-row'),
      rows.map(([name,e])=>{
        const commit = latest(e);
        return box('file-row',link(fileUrl(repo,e.dir?'tree':'blob',ref,e.path),name,'filename',e.dir?'folder':'file'),
          commit && link(base+'/commit/'+enc(commit.sha),commit.message.split('\n')[0],'truncate muted'),commit && date(commit.committed_at));
      })),
    readme && box('panel readme',box('panel-head',icon('book'),h('strong',{},'README'),link(fileUrl(repo,'blob',ref,readme.path),'View file','push-right')),markdown(readmeText))),
    h('aside',{class:'repo-side'},h('h2',{},'About'),h('p',{class:intro?'description has-intro':'description'},ctx.repository.description),
      readme && link(fileUrl(repo,'blob',ref,readme.path),'Readme','side-link','book'),
      link(base+'/commits/'+enc(ref),'Activity','side-link','graph'),h('hr'),
      link(base+'/releases',['Releases ',count(releases.releases.length)],'side-title'),
      lead ? link(base+'/releases/tag/'+enc(lead.tag),lead.title,'side-link','release') : h('p',{class:'muted'},'No releases published'),h('hr'),
      link(base+'/tags',['Tags ',count(tags.tags.length)],'side-title'),tags.tags.slice(-3).reverse().map(t=>link(base+'/tree/'+enc(t.name),t.name,'side-link','tag')),h('hr'),
      h('h2',{},'Contributors ',count(contributors.length)),box('contributors',contributors.map(id=>{const a=ctx.people.find(p=>p.account_id===id);return a && h('a',{href:'/'+enc(a.handle),title:a.display_name,'aria-label':a.handle},avatar(id));}))));
}
export async function blob(ctx,ref,path) {
  const args = {repo:ctx.repo,ref};
  const [data,list] = await Promise.all([
    call('repos.files.read',{...args,path}).catch(error=>{
      if (error.code==='binary_not_served') return null;
      throw error;
    }),
    ctx.tools.has('repos.files.list') ? call('repos.files.list',args) : {files:[]}
  ]);
  const paths = list.files.map(f=>f.path);
  const tree = box('tree-list');
  function filter(query) {
    const visible = paths.filter(p=>p.toLowerCase().includes(query));
    tree.replaceChildren(visible.length ? fileTree(visible,(p,name)=>{
      const item = link(fileUrl(ctx.repo,'blob',ref,p),name,'tree-file','file');
      if (p===path) item.setAttribute('aria-current','page');
      return item;
    },dir=>!!query || path.startsWith(dir+'/')) : muted('No matching files.'));
  }
  filter('');
  function layout(...content) {
    const body = [breadcrumbs(ctx,ref,path),...content];
    return paths.length ? railLayout('blob-layout','Files',[branchPicker(ctx,ref),searchInput('Find a file',filter),tree],body) :
      box('wide',branchPicker(ctx,ref),body);
  }
  if (!data) return layout(empty('file','Binary file','This file has no text preview.',link(fileUrl(ctx.repo,'tree',ref,path.split('/').slice(0,-1).join('/')),'Back to directory','button')));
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
  return layout(box('panel',box('panel-head source-head',icon('code'),h('strong',{},'Code'),muted(rows.length+' lines'),edit),
    box('source',rows.map((line,i)=>box('source-line',h('span',{'aria-hidden':'true'},i+1),h('code',{},line || ' '))))),
    dest && dest.repo===ctx.repo && ref!==ctx.repository.default_branch && link(pathOf(baseRepo.repo)+'/compare/'+enc(baseRepo.default_branch)+'...'+enc(head),'Compare changes','button','pull'));
}
export function commitRows(commits,ctx,repo=ctx.repo) {
  return box('panel',commits.map(c=>box('listrow',icon('commit'),box('grow',link(pathOf(repo)+'/commit/'+enc(c.sha),c.message.split('\n')[0],'strong'),
    box('metadata',person(ctx,c.author_account_id),date(c.committed_at))),link(pathOf(repo)+'/commit/'+enc(c.sha),c.sha.slice(0,8),'sha'))));
}
export async function historyPage(ctx,ref) {
  ctx.pageTitle = 'Commits on '+ref;
  const commits = await pages('commits.list',{repo:ctx.repo,ref});
  return box('wide',box('section-heading',title('Commits'),branchPicker(ctx,ref,'commits')),commitRows(commits,ctx));
}
export function checks(rows) {
  return rows.length ? box('panel',rows.map(c=>box('listrow',icon(c.conclusion==='success'?'check':'graph'),h('strong',{},c.name),muted(human(c.conclusion || c.status)),date(c.completed_at)))) : muted('No checks reported.');
}
export async function commitPage(ctx,sha) {
  const repo = ctx.repo;
  const [{commit:c},{checks:runs}] = await Promise.all([call('commits.get',{repo,sha}),call('checks.list',{repo,sha})]);
  const parent = c.parents[0];
  const parentFiles = parent ? (await call('repos.files.list',{repo,ref:parent})).files : [];
  const previous = new Map(parentFiles.map(f=>[f.path,f]));
  const changes = await Promise.all(c.files.map(async f=>{
    const old = previous.get(f.path);
    const binary = old?.binary || f.binary;
    const before = old && !binary ? (await call('repos.files.read',{repo,ref:parent,path:f.path})).content : old?'':null;
    const file = commitFile(f.path,before,f.binary?'':f.content,binary);
    file.url = fileUrl(repo,'blob',file.status==='Deleted'?parent:sha,f.path);
    return file;
  }));
  const [subject,...body] = c.message.split('\n');
  ctx.pageTitle = subject+' ('+sha.slice(0,8)+')';
  return box('wide commit-detail',box('section-heading',title('Commit '+sha.slice(0,8)),link(fileUrl(repo,'tree',sha),'Browse files','button','folder')),
    box('metadata',person(ctx,c.author_account_id),'committed ',date(c.committed_at)),
    box('panel commit-box',box('commit-message',h('h2',{},subject),body.some(Boolean) && markdown(body.join('\n'))),
      box('metadata',icon('commit'),parent?'Parents':'Initial commit',c.parents.map(p=>link(pathOf(repo)+'/commit/'+enc(p),p.slice(0,8),'sha')),
        h('code',{class:'push-right'},sha))),
    diffView(changes,c.changed_lines),h('h2',{},'Checks'),checks(runs));
}

export function branches(ctx) {
  const url = pathOf(ctx.repo)+'/branches';
  const views = ['Overview','Active','Stale','All'];
  const param = new URLSearchParams(location.search).get('view');
  const current = views.find(v=>v.toLowerCase()===param) || 'Overview';
  const nav = railNav('Branch views',views.map((v,i)=>[url+(i?'?view='+v.toLowerCase():''),v,['branch','graph','time','grid'][i],current===v]));
  const sorted = [...ctx.branches].sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
  const cutoff = Date.parse(sorted[0]?.updated_at)-90*86400000;
  const groups = {
    Default:sorted.filter(b=>b.name===ctx.repository.default_branch),
    Active:sorted.filter(b=>Date.parse(b.updated_at)>=cutoff && b.name!==ctx.repository.default_branch),
    Stale:sorted.filter(b=>Date.parse(b.updated_at)<cutoff && b.name!==ctx.repository.default_branch),
    All:sorted
  };
  const results = box('branch-results');
  function filter(query) {
    const sections = current==='Overview'?['Default','Active','Stale']:[current];
    results.replaceChildren();
    for (const section of sections) {
      const rows = groups[section].filter(b=>b.name.toLowerCase().includes(query));
      if (!rows.length) continue;
      const body = rows.map(b=>h('tr',{},
        h('td',{},link(fileUrl(ctx.repo,'tree',b.name),b.name,'branch-name'),b.name===ctx.repository.default_branch && h('span',{class:'pill'},'Default')),
        h('td',{},date(b.updated_at)),h('td',{},b.sha && link(pathOf(ctx.repo)+'/commit/'+enc(b.sha),b.sha.slice(0,8),'sha')),
        h('td',{},link(pathOf(ctx.repo)+'/compare/'+enc(ctx.repository.default_branch)+'...'+enc(b.name),'Compare'))));
      results.append(h('section',{},h('h2',{},section==='Default'?'Default':section+' branches'),
        box('panel branch-table',h('table',{},h('thead',{},h('tr',{},['Branch','Updated','Commit','Compare'].map(t=>h('th',{},t)))),h('tbody',{},body)))));
    }
    if (!results.children.length) results.append(muted('No matching branches.'));
  }
  filter('');
  return railLayout('branches-layout','Branches',nav,[title('Branches'),searchInput('Search branches',filter),
    current!=='All' && Number.isFinite(cutoff) && h('small',{class:'branch-help'},'Active branches were updated within 90 days of the latest branch update.'),
    results]);
}
