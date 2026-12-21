import {call,pages} from './api.js';
import {icon} from './icons.js';
import {h,box,link,muted,title,person,empty,date,badge,count,enc,pathOf,action,field,tabs,disclose,human,markdown,role,canPush,blocked,archived} from './ui.js';
import {railLayout,railNav} from './rail.js';
import {diffView,pullFiles} from './diff.js';
import {checks,commitRows} from './code.js';

export async function issueList(ctx) {
  const url = pathOf(ctx.repo)+'/issues';
  const params = new URLSearchParams(location.search);
  const state = ['open','closed'].includes(params.get('state')) ? params.get('state') : 'all';
  const views = [['all','All issues','issue']];
  if (ctx.viewer) {
    views.push(['created','Created by me','people']);
    if (ctx.tools.has('issues.get')) views.push(['mentioned','Mentioning me','chat']);
  }
  const view = views.find(([key])=>key===params.get('view'))?.[0] || 'all';
  const query = params.get('q') || '';
  const href = (v,s,q=query)=>{
    const values = new URLSearchParams();
    if (v!=='all') values.set('view',v);
    if (s!=='all') values.set('state',s);
    if (q) values.set('q',q);
    return url+(values.size?'?'+values:'');
  };
  let rows = [...ctx.issues].sort((a,b)=>b.number-a.number);
  if (view==='created') rows = rows.filter(r=>r.author_account_id===ctx.viewer.account_id);
  if (view==='mentioned') {
    const mentions = text=>Array.from((text || '').matchAll(/(?:^|[^a-z0-9_])@([a-z0-9][a-z0-9-]*)/gi),
      match=>match[1].toLowerCase()).includes(ctx.viewer.handle.toLowerCase());
    const found = [];
    for (let i=0;i<rows.length;i+=4) {
      const batch = await Promise.all(rows.slice(i,i+4).map(async r=>{
        if (mentions(r.body) || mentions(r.title)) return r;
        const {comments} = await call('issues.get',{repo:ctx.repo,number:r.number});
        return comments.some(c=>!c.deleted && mentions(c.body)) && r;
      }));
      found.push(...batch.filter(Boolean));
    }
    rows = found;
  }
  const search = h('input',{type:'search',name:'q',value:query,placeholder:'Search issues','aria-label':'Search issues'});
  const form = h('form',{class:'search issue-search',role:'search',onsubmit:e=>{
    e.preventDefault();
    ctx.go(href(view,state,search.value.trim()));
  }},icon('search'),search,h('button',{type:'submit'},'Search'));
  const rail = views.map(([key,label,glyph])=>[href(key,'all'),label,glyph,view===key]);
  const filtered = rows.filter(r=>(r.title+' '+r.body+' #'+r.number).toLowerCase().includes(query.toLowerCase()));
  const visible = filtered.filter(r=>state==='all' || r.state===state);
  const switches = ['all','open','closed'].map(s=>[href(view,s),[human(s),' ',count(s==='all'?filtered.length:filtered.filter(r=>r.state===s).length)],s==='closed'?'check':'issue',state===s]);
  return railLayout('issue-list','Issues',railNav('Issue views',rail),[
    title('Issues'),form,box('panel',railNav('Issue state',switches),
      visible.length ? visible.map(r=>box('issue-row',h('span',{class:'state-icon '+r.state,title:human(r.state)},icon(r.state==='closed'?'check':'issue')),
        box('grow',link(url+'/'+r.number,r.title,'strong'),box('metadata','#'+r.number,person(ctx,r.author_account_id,false),'opened ',date(r.created_at))),
        h('span',{class:'pill'},human(r.state)))) :
      empty('issue','No issues',ctx.issues.length?'There are no matching issues.':'Reported issues will appear here.',
        ctx.issues.length?link(url,'View all issues','button'):link(pathOf(ctx.repo),'Browse code','button')))]);
}
export function pullList(ctx) {
  const rows = ctx.pulls;
  const base = pathOf(ctx.repo);
  const current = new URLSearchParams(location.search).get('state') || 'all';
  const visible = rows.filter(row=>current==='all'||(current==='open'?['open','draft']:['closed','merged']).includes(row.state)).sort((a,b)=>b.number-a.number);
  const url = base+'/pulls';
  const compare = ctx.tools.has('pulls.open') && ctx.tools.has('commits.list') && link(base+'/compare/'+enc(ctx.repository.default_branch)+'...'+enc(ctx.repository.default_branch),'New pull request','button primary','pull');
  return box('wide',box('section-heading',title('Pull requests'),ctx.viewer && compare),
    tabs([['all',url,'All','pull',rows.length],['open',url+'?state=open','Open','issue'],['closed',url+'?state=closed','Closed','check']],current),
    visible.length ? box('panel',visible.map(row=>box('listrow',h('span',{class:'state-icon '+row.state},icon('pull')),box('grow',
      link(base+'/pull/'+row.number,row.title,'strong'),box('metadata','#'+row.number,'opened ',date(row.created_at),'by ',person(ctx,row.author_account_id,false))),badge(row.state)))) :
    empty('pull','No pull requests',current==='all'?'Compare branches to start a discussion about changes.':'There are no matching discussions.',current!=='all'?link(url,'View all','button'):ctx.viewer ? compare : link(base,'Browse code','button')));
}
function threadCard(ctx,author,at,body,tail,label='commented') {
  return h('article',{class:'thread-card panel'},box('panel-head',person(ctx,author),muted(label),date(at)),markdown(body),tail);
}
function comment(ctx,c,issue,reason) {
  if (c.deleted) return box('event',icon('chat'),muted('Comment deleted'),date(c.updated_at));
  const own = ctx.viewer?.account_id===c.author_account_id;
  const args = {comment_id:c.comment_id,expected_revision:c.revision};
  const reactionNames = {eyes:'👀',heart:'♥','+1':'👍',tada:'🎉'};
  const reactions = ctx.viewer && ctx.tools.has('reactions.set') && c.reactions && box('actions reactions',[...new Set([...Object.keys(reactionNames),...c.reactions.map(r=>r.name)])].map(name=>{
    const r = c.reactions.find(r=>r.name===name);
    const form = action(ctx,{tool:'reactions.set',label:(reactionNames[name] || name)+(r?' '+r.count:''),args:{comment_id:c.comment_id,name,active:!r?.viewer_reacted},success:'Reaction updated.'});
    const button = form.querySelector('button');
    button.title = button.title || (r?.viewer_reacted?'Remove ':'Add ')+name+' reaction';
    button.setAttribute('aria-pressed',String(!!r?.viewer_reacted));
    return form;
  }));
  const tail = box('comment-foot',c.path && muted(c.path+(c.line?' · Line '+c.line:'')),reactions,
    box('actions',own && ctx.tools.has('comments.edit') && disclose('Edit comment',action(ctx,{tool:'comments.edit',label:'Save comment',fields:[field('Comment text','text',c.body,{area:true,required:true})],args:v=>({...args,text:v.text}),success:'Comment updated.'})),
      own && ctx.tools.has('comments.delete') && disclose('Delete comment',action(ctx,{tool:'comments.delete',label:'Confirm deletion',args,success:'Comment deleted.'})),
      !issue && !reason && ctx.tools.has('pulls.review_reply') && disclose('Reply',action(ctx,{tool:'pulls.review_reply',label:'Post reply',reason,fields:[field('Reply','text','',{area:true,required:true})],
        args:v=>({repo:ctx.repo,number:c.number,in_reply_to:c.comment_id,text:v.text}),success:'Reply posted.'}))));
  return threadCard(ctx,c.author_account_id,c.created_at,c.body,tail,c.in_reply_to?'replied':'commented');
}
async function histories(baseRepo,base,headRepo,head) {
  const [left,right] = await Promise.all([pages('commits.list',{repo:baseRepo,ref:base}),pages('commits.list',{repo:headRepo,ref:head})]);
  const baseShas = new Set(left.map(c=>c.sha));
  const commits = right.filter(c=>!baseShas.has(c.sha));
  const shared = right.filter(c=>baseShas.has(c.sha));
  return {commits,shared,behind:left.length-shared.length};
}
export async function topic(ctx,issue,number,section='conversation') {
  const args = {repo:ctx.repo,number};
  const result = await call(issue?'issues.get':'pulls.get',args);
  ctx.version = result.version;
  const row = result.issue || result.pull;
  const author = ctx.people.find(a=>a.account_id===row.author_account_id);
  const byline = !issue && author ? ' by '+author.handle : '';
  const tabTitle = {commits:'Commits · ',files:'Files changed · '}[section] || '';
  ctx.pageTitle = tabTitle+row.title+byline+' · '+(issue?'Issue':'Pull Request')+' #'+number;
  const active = ['open','draft'].includes(row.state);
  const own = row.author_account_id===ctx.viewer?.account_id;
  const rev = {...args,expected_revision:row.revision};
  const url = pathOf(ctx.repo)+(issue?'/issues/':'/pull/')+number;
  const heading = box('topic-heading',title([row.title,' ',muted('#'+number)]),box('metadata',badge(row.state),person(ctx,row.author_account_id),'opened ',date(row.created_at),
    !issue && box('branchpair',h('code',{},row.base_branch),' ← ',h('code',{},row.head_repo.split('/')[0]+':'+row.head_branch))));
  const nav = !issue && tabs([['conversation',url,'Conversation','chat',result.comments.filter(c=>!c.deleted).length+result.reviews.length],['commits',url+'/commits','Commits','commit'],['files',url+'/files','Files changed','file',row.paths.length]].filter(([key])=>key==='conversation' || ctx.tools.has(key==='commits'?'commits.list':'pulls.diff')),section);
  if (section==='files') {
    const diff = await call('pulls.diff',args);
    return box('wide pull-files',heading,nav,diffView(pullFiles(diff),diff.changed_lines));
  }
  if (section==='commits') {
    const {commits} = await histories(ctx.repo,row.base_sha,row.head_repo,row.head_sha);
    return box('wide',heading,nav,h('h2',{},'Commits ',count(commits.length)),commitRows(commits,ctx,row.head_repo));
  }
  const lock = row.locked && !role(ctx) && 'This conversation is locked to repository collaborators.';
  const reason = archived(ctx) || blocked(ctx) || lock;
  const candidates = !issue && ctx.people.filter(a=>a.account_id!==row.author_account_id && !row.reviewers.includes(a.account_id));
  const review = !issue && active && !reason && (own || canPush(ctx)) && candidates.length>0 && ctx.tools.has('pulls.request_review') && disclose('Request review',action(ctx,{tool:'pulls.request_review',label:'Request reviewer',
    fields:[field('Reviewer','reviewer',candidates[0].account_id,{choices:candidates.map(a=>[a.account_id,a.display_name+' (@'+a.handle+')']),required:true})],
    args:v=>({...args,reviewer:v.reviewer}),success:'Review requested.'}));
  const edit = !issue && own && active && ctx.tools.has('pulls.update') && disclose('Edit pull request',action(ctx,{tool:'pulls.update',label:'Save pull request',primary:true,
    fields:[field('Title','title',row.title,{required:true}),field('Description','body',row.body,{area:true})],args:v=>({...rev,...v}),success:'Pull request updated.'}));
  const toggle = !issue && own && active && ctx.tools.has('pulls.update') && action(ctx,{tool:'pulls.update',label:row.state==='draft'?'Ready for review':'Convert to draft',args:{...rev,draft:row.state!=='draft'},success:'Review status updated.'});
  const entries = result.comments.map(c=>({at:c.deleted?c.updated_at:c.created_at,render:()=>comment(ctx,c,issue,reason)}));
  if (issue) {
    for (const c of result.comments) {
      for (const rev of (c.revisions || []).slice(1)) {
        if (!rev.deleted) entries.push({at:rev.at,render:()=>box('event',icon('edit'),person(ctx,c.author_account_id,false),'edited a comment',date(rev.at))});
      }
    }
  }
  if (issue && row.closed_at) entries.push({at:row.closed_at,render:()=>box('event',icon('check'),'Closed this issue',date(row.closed_at))});
  let checkRows = [];
  if (!issue) {
    const [timeline,status] = await Promise.all([ctx.tools.has('pulls.timeline') ? call('pulls.timeline',args) : {entries:[]},
      ctx.tools.has('checks.list') ? call('checks.list',{repo:row.head_repo,sha:row.head_sha}) : {checks:[]}]);
    checkRows = status.checks;
    for (const r of result.reviews) entries.push({at:r.created_at,render:()=>threadCard(ctx,r.author_account_id,r.created_at,r.body,badge(r.state),'reviewed')});
    for (const t of timeline.entries) {
      if (['comment','commented','opened'].includes(t.kind)) continue;
      const target = ctx.people.find(a=>a.account_id===t.text);
      entries.push({at:t.at,render:()=>box('event',icon('graph'),person(ctx,t.actor_account_id,false),human(t.kind),target ? person(ctx,target.account_id,false) :
        t.text && !/^(cmt-|rv-|acc-|fy-)/.test(t.text) && muted(t.text),date(t.at))});
    }
  }
  const maintainer = ['owner','maintainer'].includes(role(ctx));
  const policy = ctx.repository.reopen_policy;
  const reopenReason = blocked(ctx) || (policy==='maintainers_only' && !maintainer && 'Only maintainers can reopen this pull request.') ||
    (policy==='author_or_maintainer' && !maintainer && !own && 'Only the author or a maintainer can reopen this pull request.');
  const controls = !issue && box('merge panel',box('panel-head',icon(row.state==='merged'?'branch':'pull'),h('strong',{},({draft:'Draft pull request',open:'Open for review',merged:'Changes merged',closed:'Closed without merging'})[row.state])),
    box('pad',ctx.tools.has('checks.list') && [h('h3',{},'Checks'),checks(checkRows)],box('actions',toggle,
      own && active && ctx.tools.has('pulls.close') && disclose('Close pull request',action(ctx,{tool:'pulls.close',label:'Confirm close',fields:[field('Closing comment (optional)','comment','',{area:true})],args:v=>({...args,...v}),success:'Pull request closed.'})),
      row.state==='closed' && !reopenReason && ctx.tools.has('pulls.reopen') && action(ctx,{tool:'pulls.reopen',label:'Reopen pull request',reason:reopenReason,args,success:'Pull request reopened.'}))));
  return box(issue?'wide issue-thread':'wide pull-thread',heading,nav,box('repo-layout',box('grow',threadCard(ctx,row.author_account_id,row.created_at,row.body,edit,'opened this discussion'),
    entries.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).map(e=>e.render()),controls,
    !issue && reason && muted(reason),
    ctx.viewer && (issue || (!reason && ctx.tools.has('pulls.comment'))) && box('panel compose',box('panel-head',icon('chat'),h('strong',{},'Add a comment')),action(ctx,{tool:issue?'issues.comment':'pulls.comment',label:'Comment',primary:true,reason,
      fields:[field('Comment','text','',{area:true,required:true})],args:v=>({...args,...v}),success:'Comment posted.'}))),
    h('aside',{class:'repo-side'},!issue && [h('h3',{},'Reviewers'),row.reviewers.length?row.reviewers.map(id=>box('side-link',person(ctx,id))):muted('No reviewers assigned'),review,h('hr')],
      h('h3',{},'Labels'),row.labels?.length?row.labels.map(l=>h('span',{class:'pill'},l)):muted('None yet'),
      issue && [h('hr'),h('h3',{},'Participants'),...Array.from(new Set([row.author_account_id,...result.comments.filter(c=>!c.deleted).map(c=>c.author_account_id)]),id=>box('side-link',person(ctx,id))) ])));
}

export async function compare(ctx,spec) {
  ctx.pageTitle = 'Comparing '+spec;
  const split = spec.indexOf('...');
  if (split<1) throw ctx.missing();
  const base = spec.slice(0,split);
  const headSpec = spec.slice(split+3);
  if (!headSpec) throw ctx.missing();
  const [owner,...branchParts] = headSpec.split(':');
  const headRepo = branchParts.length ? (owner.includes('/')?owner:owner+'/'+ctx.repo.split('/')[1]) : ctx.repo;
  const head = branchParts.length ? branchParts.join(':') : owner;
  const forkRepos = ctx.repos.filter(r=>r.repo.split('/')[1]===ctx.repo.split('/')[1]);
  const heads = [];
  for (const r of forkRepos) {
    const branches = r.repo===ctx.repo ? ctx.branches : (await call('repos.get',{repo:r.repo})).branches || [{name:r.default_branch}];
    for (const b of branches) heads.push(r.repo===ctx.repo ? b.name : r.repo.split('/')[0]+':'+b.name);
  }
  const choose = (label,value,choices,go)=>h('label',{class:'refpicker'},label,h('select',{'aria-label':label,onchange:e=>ctx.go(go(e.target.value))},
    [...new Set([...choices,value])].map(v=>h('option',{value:v,selected:v===value},v))));
  const url = (b,h)=>pathOf(ctx.repo)+'/compare/'+enc(b)+'...'+enc(h);
  const baseTip = (await call('commits.list',{repo:ctx.repo,ref:base,limit:1})).sha;
  const {commits,shared,behind} = await histories(ctx.repo,base,headRepo,head);
  let stats;
  try { stats = await call('commits.compare',{repo:headRepo,base:baseTip,head}); }
  catch (e) {
    if (headRepo===ctx.repo || e.code!=='not_found') throw e;
    // A diverged fork may contain only the common ancestors of the base tip.
    const parents = new Set(shared.flatMap(c=>c.parents));
    const commonTips = shared.filter(c=>!parents.has(c.sha));
    if (commonTips.length===1) {
      const ancestor = commonTips[0].sha;
      const [left,right] = await Promise.all([
        call('commits.compare',{repo:ctx.repo,base:ancestor,head:base}),
        call('commits.compare',{repo:headRepo,base:ancestor,head})
      ]);
      stats = {ahead_by:right.ahead_by,behind_by:left.ahead_by};
    } else {
      stats = {ahead_by:commits.length,behind_by:behind};
    }
  }
  const existing = ctx.pulls.find(p=>p.head_repo===headRepo && p.head_branch===head && ['open','draft'].includes(p.state));
  const canPropose = !existing && ctx.viewer && ctx.tools.has('pulls.open') && !archived(ctx) && !blocked(ctx);
  const hasNewCommits = stats.ahead_by > 0 && commits.length > 0;
  return box('narrow',title('Compare changes'),box('comparebar',icon('branch'),
    forkRepos.length>1 && choose('Base repository',ctx.repo,forkRepos.map(r=>r.repo),repo=>{
      const target = forkRepos.find(r=>r.repo===repo);
      const nextHead = repo===headRepo ? head : headRepo.split('/')[0]+':'+head;
      return pathOf(repo)+'/compare/'+enc(target.default_branch)+'...'+enc(nextHead);
    }),choose('Base',base,ctx.branches.map(b=>b.name),v=>url(v,headSpec)),'←',
    choose('Compare',headSpec,heads,v=>url(base,v))),box('panel summary',icon('graph'),h('strong',{},stats.ahead_by+' ahead'),muted('·'),h('strong',{},stats.behind_by+' behind')),
    h('h2',{},'Commits ',count(commits.length)),commits.length?commitRows(commits,ctx,headRepo):muted('These branches have no new commits.'),
    existing && link(pathOf(ctx.repo)+'/pull/'+existing.number,'View pull request #'+existing.number,'button','pull'),
    canPropose && !hasNewCommits && empty('pull','No changes to propose','A pull request requires new commits ahead of the base branch.'),
    canPropose && hasNewCommits && box('panel compose',box('panel-head',icon('pull'),h('strong',{},'Open a pull request')),
      action(ctx,{tool:'pulls.open',label:'Open pull request',primary:true,
        fields:[field('Title','title','',{required:true}),field('Description','body','',{area:true}),field('Draft pull request','draft',false,{check:true})],
        args:v=>({repo:ctx.repo,base,head:headRepo+':'+head,title:v.title,body:v.body,draft:!!v.draft}),success:'Pull request opened.',to:r=>pathOf(ctx.repo)+'/pull/'+r.number})));
}
