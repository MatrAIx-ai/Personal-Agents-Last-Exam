import {call,pages} from './api.js';
import {railLayout,railNav,searchInput} from './rail.js';
import {icon} from './icons.js';
import {h,box,title,muted,link,person,empty,date,action,badge,field,disclose,pathOf,enc,markdown,pushReason,count} from './ui.js';

function navigation(ctx,current) {
  const base = pathOf(ctx.repo);
  return railNav('Publishing',[[base+'/releases','Releases','release',current==='releases'],[base+'/tags','Tags','tag',current==='tags']]);
}
export async function tags(ctx) {
  const {tags} = await call('tags.list',{repo:ctx.repo});
  const commits = ctx.viewer && !pushReason(ctx) ? await pages('commits.list',{repo:ctx.repo,ref:ctx.repository.default_branch}) : [];
  const create = action(ctx,{tool:'tags.create',label:'Create tag',primary:true,reason:pushReason(ctx),
    fields:[field('Tag name','name','',{required:true}),field('Commit SHA','sha',commits[0]?.sha || '',{required:true}),field('Tag message','message')],
    args:v=>({repo:ctx.repo,...v}),success:'Tag created.'});
  const base = pathOf(ctx.repo);
  const createMenu = disclose('New tag',create);
  if (createMenu) createMenu.id = 'new-tag';
  return railLayout('publishing-layout','Publishing',navigation(ctx,'tags'),[box('section-heading',title('Tags'),createMenu),
    tags.length ? box('panel',box('panel-head',icon('tag'),h('strong',{},'Tags')),[...tags].reverse().map(t=>box('tag-row',link(base+'/tree/'+enc(t.name),t.name,'strong'),
      t.message && h('p',{},t.message),box('metadata',person(ctx,t.tagger_account_id),date(t.created_at),icon('commit'),link(base+'/commit/'+enc(t.target_sha),t.target_sha.slice(0,8),'sha'))))) :
    empty('tag','No tags','Tags mark a specific commit in this repository.',create&&!pushReason(ctx)?h('button',{onclick:()=>{createMenu.open=true;createMenu.querySelector('input').focus();}},'Create the first tag'):link(base+'/commits/'+enc(ctx.repository.default_branch),'Browse commits','button'))]);
}
function draftLink(ctx) {
  if (!ctx.viewer) return null;
  const reason = pushReason(ctx)||(!ctx.tools.has('releases.create_draft')&&'Unavailable under the current policy.');
  return reason ? h('button',{disabled:true,title:reason},'Draft a new release') : link(pathOf(ctx.repo)+'/releases/new','Draft a new release','button primary');
}
function releaseLink(ctx,r) {
  return pathOf(ctx.repo)+'/releases/tag/'+enc(r.tag)+'?release='+enc(r.release_id);
}
export async function releases(ctx) {
  const {releases} = await call('releases.list',{repo:ctx.repo});
  const ordered = [...releases].reverse();
  const toc = box('release-toc');
  const list = box('release-list');
  function filter(query) {
    const visible = ordered.filter(r=>(r.title+' '+r.tag).toLowerCase().includes(query));
    toc.replaceChildren();
    list.replaceChildren();
    for (const r of visible) {
      const id = 'release-'+ordered.indexOf(r);
      toc.append(link('#'+id,r.tag,'toc-item','tag'));
      list.append(h('article',{class:'panel release-body',id},
        box('release-heading',link(releaseLink(ctx,r),r.title,'release-title'),badge(r.status)),
        releaseMeta(ctx,r),markdown(r.notes),assets(r,false)));
    }
    if (!visible.length) list.append(muted('No matching releases.'));
  }
  filter('');
  return railLayout('publishing-layout','Publishing',[navigation(ctx,'releases'),
    releases.length>0 && [h('h3',{class:'rail-label'},'On this page'),toc]],[
    box('section-heading',title('Releases'),draftLink(ctx)),
    releases.length ? [searchInput('Find a release',filter),list] :
      empty('release','No releases','A release pairs a repository tag with notes about the changes.',ctx.viewer && !pushReason(ctx)?draftLink(ctx):link(pathOf(ctx.repo)+'/tags','Browse tags','button'))]);
}
function releaseMeta(ctx,r) {
  return box('metadata release-meta',r.status==='draft'?'Created':'Published',date(r.published_at || r.created_at),
    link(pathOf(ctx.repo)+'/tree/'+enc(r.tag),r.tag,'meta-link','tag'),
    r.prerelease && h('span',{class:'pill'},'Pre-release'),r.latest && h('span',{class:'pill'},'Latest'));
}
function assets(r,open) {
  if (!r.assets.length) return null;
  return h('details',{class:'release-assets',open},h('summary',{},icon('down'),'Assets ',count(r.assets.length)),
    box('panel',r.assets.map(a=>box('asset-row',icon('file'),box('grow',h('strong',{},a.name),
      box('metadata','SHA-256 ',h('code',{},a.sha256))),muted(a.size_bytes+' bytes')))));
}
export async function releasePage(ctx,kind,value) {
  const base = pathOf(ctx.repo);
  let r;
  if (kind==='tag') {
    const {releases} = await call('releases.list',{repo:ctx.repo});
    const id = new URLSearchParams(location.search).get('release');
    value = releases.find(x=>x.tag===value && (!id || x.release_id===id))?.release_id;
    if (!value) throw ctx.missing();
  }
  if (kind!=='new') {
    const observed = await call('releases.get',{release_id:value});
    r = observed.release;
    ctx.version = observed.version;
    if (r.repo!==ctx.repo || (kind==='edit'&&r.status!=='draft')) throw ctx.missing();
  }
  const reason = pushReason(ctx);
  if (r) ctx.pageTitle = (kind==='edit'?'Edit draft':'Release')+' '+r.tag+' · '+r.title;
  const args = r && {release_id:r.release_id,expected_revision:r.revision};
  if (kind==='tag') {
    const draft = r.status==='draft';
    return box('wide release-detail',box('breadcrumbs',link(base+'/releases','Releases'),' / ',r.tag),
      box('panel release-body',box('release-heading',title(r.title),badge(r.status)),releaseMeta(ctx,r),
      markdown(r.notes),assets(r,true),
      !draft && r.receipt && box('receipt',icon('check'),box('',h('strong',{},'Publication receipt'),h('p',{},'Revision '+r.receipt.revision+' published ',date(r.receipt.published_at)),
        h('button',{type:'button',onclick:()=>{
          const url = URL.createObjectURL(new Blob([JSON.stringify(r.receipt,null,2)],{type:'application/json'}));
          const download = h('a',{href:url,download:'publication-receipt.json'});
          document.body.append(download);
          download.click();
          download.remove();
          setTimeout(()=>URL.revokeObjectURL(url),1000);
        }},'Download receipt'))),
      draft && ctx.viewer && box('actions',!reason && ctx.tools.has('releases.update_draft') && link(base+'/releases/edit/'+enc(r.release_id),'Edit draft','button'),
        action(ctx,{tool:'releases.publish',label:'Publish release',args,reason,primary:true,success:'Release published.'}),
        disclose('Delete draft',action(ctx,{tool:'releases.delete_draft',label:'Confirm deletion',args,reason,success:'Draft deleted.',to:()=>base+'/releases'})))));
  }
  const {tags} = await call('tags.list',{repo:ctx.repo});
  const choices = tags.map(t=>[t.name,t.name]);
  return box('narrow',link(base+'/releases','Releases','subtle','release'),title(r?'Edit release draft':'Draft a new release'),
    !r && !tags.length && empty('tag','A tag is required','Create a tag at the commit you want to release.',link(base+'/tags','Manage tags','button')),
    action(ctx,{tool:r?'releases.update_draft':'releases.create_draft',label:r?'Save changes':'Save draft',primary:true,reason:reason||(!r&&!tags.length&&'Create a tag first.'),
      fields:[r?muted('Tag '+r.tag):field('Tag','tag',tags.at(-1)?.name || '',{choices,required:true}),field('Release title','title',r?.title || '',{required:true}),
        field('Release notes','notes',r?.notes || '',{area:true,rows:8}),field('Mark as a pre-release','prerelease',r?.prerelease,{check:true})],
      args:v=>({...(r ? args : {repo:ctx.repo}),...v,prerelease:!!v.prerelease}),success:r?'Draft updated.':'Draft created.',to:(out,v)=>releaseLink(ctx,{tag:r?.tag || v.tag,release_id:out.release_id})}),
    link(base+'/releases','Cancel','button'));
}
