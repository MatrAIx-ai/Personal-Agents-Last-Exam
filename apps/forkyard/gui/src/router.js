import {call} from './api.js';
import {h,box,link,enc,pathOf,tabs,count,empty} from './ui.js';
import {dashboard,search,profile,notifications,ownerPage} from './account.js';
import {tree,blob,branches,refPath,starButton,forkButton,historyPage,commitPage} from './code.js';
import {topic,issueList,pullList,compare} from './threads.js';
import {tags,releases,releasePage} from './publishing.js';
import {icon} from './icons.js';

export function missingPage() {
  return box('narrow missing',h('span',{class:'eyeline'},'404'),empty('repo','Page not found','This page or record could not be found in the current workspace.',link('/','Back to dashboard','button primary')));
}
export async function route(ctx) {
  const seg = location.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  let [owner,name,area,...tail] = seg;
  if (!owner && !ctx.tools.has('repos.search')) {
    return box('narrow',h('h1',{},'Dashboard'),h('p',{},'This policy allows access to individual repositories. Open a repository by its full name.'),
      h('form',{class:'editor',onsubmit:e=>{ e.preventDefault(); ctx.go(pathOf(new FormData(e.target).get('repo').trim())); }},
        h('label',{class:'field'},'Owner/repository',h('input',{name:'repo',required:true,pattern:'[^/]+/[^/]+'})),h('button',{},'Open repository')));
  }
  if (!owner) return dashboard(ctx);
  if (['search','notifications'].includes(owner)) {
    if (name) throw ctx.missing();
    return owner==='search'?search(ctx):notifications(ctx);
  }
  if (!name) {
    let result;
    try { result = await call('people.get',{handle:owner}); }
    catch (error) {
      if (error.code==='not_found') return ownerPage(ctx,owner);
      throw error;
    }
    const tab = new URLSearchParams(location.search).get('tab');
    return profile(ctx,result,tab==='repositories' || (tab==='stars' && ctx.tools.has('stars.list')) ? tab : 'overview');
  }
  ctx.repo = owner+'/'+name;
  const result = await call('repos.get',{repo:ctx.repo});
  ctx.repository = result.repository;
  ctx.viewer = result.viewer;
  ctx.version = result.version;
  const ref = result.repository.default_branch;
  ctx.branches = result.branches || [{name:ref}];
  if (!area && !ctx.tools.has('repos.files.list')) {
    return box('wide',h('h1',{},ctx.repo),h('p',{},ctx.repository.description),h('h2',{},'Branches'),
      ctx.branches.map(b=>box('metadata',icon('branch'),b.name)),h('p',{},'File browsing is unavailable under the current policy.'));
  }
  const args = {repo:ctx.repo};
  const [issues,pulls] = await Promise.all([ctx.tools.has('issues.list')?call('issues.list',args):{issues:[]},ctx.tools.has('pulls.list')?call('pulls.list',args):{pulls:[]}]);
  ctx.issues=issues.issues;
  ctx.pulls=pulls.pulls;
  const base = pathOf(ctx.repo);
  const active = area==='issues'?'issues':['pull','pulls'].includes(area)?'pulls':['releases','tags'].includes(area)?'releases':'code';
  const repoHeader = box('repo-header',box('repo-ident',icon('repo'),ctx.tools.has('people.get')?link('/'+enc(owner),owner):h('span',{},owner),h('span',{class:'slash'},'/'),
    link(base,name,'repo-name'),h('span',{class:'pill'},ctx.repository.visibility==='private'?'Private':'Public'),box('repo-actions push-right',forkButton(ctx),starButton(ctx))),
    tabs([['code',base,'Code','code'],['issues',base+'/issues','Issues','issue',ctx.issues.filter(i=>i.state==='open').length],
      ['pulls',base+'/pulls','Pull requests','pull',ctx.pulls.filter(p=>['draft','open'].includes(p.state)).length],['releases',base+'/releases','Releases','tag']].filter(([key])=>ctx.tools.has(({code:'repos.files.list',issues:'issues.list',pulls:'pulls.list',releases:'releases.list'})[key])),active));
  let body;
  if (!area) body = await tree(ctx,ref);
  else if (area==='issues' && !tail.length) body=await issueList(ctx);
  else if (area==='pulls' && !tail.length) body=pullList(ctx);
  else if (['issues','pull'].includes(area) && /^[1-9]\d*$/.test(tail[0]) && (tail.length===1 || (area==='pull'&&tail.length===2&&['commits','files'].includes(tail[1])))) body=await topic(ctx,area==='issues',Number(tail[0]),tail[1]);
  else if (['blob','tree'].includes(area) && tail.length) {
    const spec=refPath(ctx,tail);
    ctx.pageTitle = (spec.path ? name+'/'+spec.path : name)+' at '+spec.ref;
    body=area==='tree'?await tree(ctx,spec.ref,spec.path):await blob(ctx,spec.ref,spec.path);
  }
  else if (area==='commits' && tail.length) body=await historyPage(ctx,tail.join('/'));
  else if (area==='commit' && tail.length===1) body=await commitPage(ctx,tail[0]);
  else if (area==='branches' && !tail.length) body=branches(ctx);
  else if (area==='tags' && !tail.length) body=await tags(ctx);
  else if (area==='releases' && !tail.length) body=await releases(ctx);
  else if (area==='releases' && ((tail[0]==='new'&&tail.length===1)||(tail[0]==='edit'&&tail.length===2)||(tail[0]==='tag'&&tail.length>=2))) body=await releasePage(ctx,tail[0],tail.slice(1).join('/'));
  else if (area==='compare' && tail.length) body=await compare(ctx,tail.join('/'));
  else throw ctx.missing();
  const sectionTitle = ctx.pageTitle || body.querySelector('h1')?.textContent;
  ctx.pageTitle = area && sectionTitle ? sectionTitle+' · '+ctx.repo : ctx.repo;
  return box('repo-page',repoHeader,body);
}
