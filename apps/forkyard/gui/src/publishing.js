import {call,pages} from './api.js';
import {icon} from './icons.js';
import {h,box,title,muted,link,person,empty,date,action,badge,field,disclose,pathOf,enc,markdown,pushReason,tabs} from './ui.js';

function navigation(ctx,current) {
  const base = pathOf(ctx.repo);
  return tabs([['releases',base+'/releases','Releases','release'],['tags',base+'/tags','Tags','tag']],current);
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
  return box('wide',title('Tags'),navigation(ctx,'tags'),box('section-heading',h('h2',{},'Repository tags'),createMenu),
    tags.length ? box('panel',[...tags].reverse().map(t=>box('listrow',icon('tag'),box('grow',link(base+'/tree/'+enc(t.name),t.name,'strong'),
      h('p',{},t.message),box('metadata',person(ctx,t.tagger_account_id),date(t.created_at))),link(base+'/commit/'+enc(t.target_sha),t.target_sha,'sha')))) :
    empty('tag','No tags','Tags mark a specific commit in this repository.',create&&!pushReason(ctx)?h('button',{onclick:()=>{createMenu.open=true;createMenu.querySelector('input').focus();}},'Create the first tag'):link(base+'/commits/'+enc(ctx.repository.default_branch),'Browse commits','button')));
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
  return box('wide',box('section-heading',title('Releases'),draftLink(ctx)),navigation(ctx,'releases'),
    releases.length ? [...releases].reverse().map(r=>box('release-row',box('release-meta',icon('tag'),r.tag,date(r.published_at||r.created_at)),
      box('panel release-body',box('toolbar',link(releaseLink(ctx,r),r.title,'release-title'),badge(r.status)),markdown(r.notes)))) :
    empty('release','No releases','A release pairs a repository tag with notes about the changes.',ctx.viewer && !pushReason(ctx)?draftLink(ctx):link(pathOf(ctx.repo)+'/tags','Browse tags','button')));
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
  const args = r && {release_id:r.release_id,expected_revision:r.revision};
  if (kind==='tag') {
    const draft = r.status==='draft';
    return box('narrow',link(base+'/releases','Releases','subtle','release'),box('section-heading',title(r.title),badge(r.status)),
      box('metadata',icon('tag'),r.tag,date(r.published_at || r.created_at),r.prerelease && h('span',{class:'pill'},'Pre-release'),r.latest && h('span',{class:'pill'},'Latest')),
      markdown(r.notes),r.assets.length>0 && [h('h2',{},'Assets'),box('panel',r.assets.map(a=>box('listrow',icon('file'),box('grow',h('strong',{},a.name),box('metadata','SHA-256 ',h('code',{},a.sha256))),muted(a.size_bytes+' bytes'))))],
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
        disclose('Delete draft',action(ctx,{tool:'releases.delete_draft',label:'Confirm deletion',args,reason,success:'Draft deleted.',to:()=>base+'/releases'}))));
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
