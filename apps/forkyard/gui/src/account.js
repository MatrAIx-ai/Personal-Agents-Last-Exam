import {call,pages} from './api.js';
import {searchInput,railLayout,railNav} from './rail.js';
import {icon,avatar} from './icons.js';
import {h,box,pathOf,link,title,muted,empty,count,date,enc,person,action,field,disclose,tabs,human} from './ui.js';

const glyph = {commit:'commit',pull:'pull',review:'check',comment:'chat'};
const activityVerb = {commit:'committed to',pull:'opened a pull request in',review:'reviewed a pull request in',comment:'commented in'};
export function searchForm(go,query = '', compact = false, type = '') {
  const short = matchMedia('(max-width:700px)').matches;
  const input = h('input',{type:'search',name:'q',value:query,placeholder:compact?(short?'Search':'Search Forkyard'):'Search repositories and people','aria-label':'Search Forkyard'});
  return h('form',{class:compact?'search compact':'search',role:'search',action:'/search',onsubmit:e=>{
    e.preventDefault();
    go('/search?q='+encodeURIComponent(input.value)+(type?'&type='+type:''));
  }},icon('search'),input,compact ? h('kbd',{},'/') : h('button',{type:'submit'},'Search'));
}
function repositories(rows, ctx, small = false) {
  if (!rows.length) return empty('repo','No repositories','Discover repositories by searching Forkyard.',link('/search','Explore repositories','button'));
  return box(small?'repolist small':'panel',rows.map(r=>small ?
    link(pathOf(r.repo),[avatar(r.roles.find(x=>x.role==='owner')?.account_id),r.repo],'repoitem') :
    box('listrow',icon('repo'),box('grow',link(pathOf(r.repo),r.repo,'strong'),h('p',{},r.description),muted(icon('branch'),r.default_branch,' · Updated ',date(r.updated_at))))));
}
export function ownerPage(ctx,owner) {
  const repos = ctx.repos.filter(r=>r.repo.split('/')[0]===owner);
  if (!repos.length) throw ctx.missing();
  return box('wide',title(owner),h('h2',{},'Repositories ',count(repos.length)),repositories(repos,ctx));
}
function activityFeed(ctx, rows, compact = false) {
  if (!rows.length) return empty('graph','No contribution activity','Contributions appear here after this account participates in a repository.',link('/search','Explore repositories','button'));
  return box('feed',rows.map(a=>{
    const repo = pathOf(a.repo);
    const target = a.type==='commit' ? repo+'/commit/'+enc(a.sha) : ['pull','review'].includes(a.type) ? repo+'/pull/'+a.number : repo;
    return h('article',{class:'feedrow'},avatar(a.account_id),box('grow',
      box('byline',person(ctx,a.account_id,false),muted(activityVerb[a.type]),link(repo,a.repo,'strong'),compact && date(a.at)),
      !compact && date(a.at),box('feedcontent',icon(glyph[a.type]),link(target,(a.type==='commit'?a.text.split('\n')[0]:a.text) || human(a.type),'strong'))));
  }));
}
function contributions(rows) {
  const dates = new Map();
  const local = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
  for (const row of rows) {
    const day = local.format(new Date(row.at));
    dates.set(day,(dates.get(day)||0)+1);
  }
  const grid = box('heatmap');
  const end = Date.parse([...dates.keys()].sort().at(-1)+'T12:00:00Z');
  const formatter = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  for (let i=83;i>=0;i--) {
    const day = new Date(end-i*86400000);
    const n = dates.get(day.toISOString().slice(0,10)) || 0;
    grid.append(h('span',{class:'level'+Math.min(n,3),title:formatter.format(day)+' · '+n+' contributions'}));
  }
  return box('contributions',box('contrib-head',icon('graph'),h('h2',{},'Contribution activity')),
    box('contrib-body',box('',h('strong',{},rows.length),h('p',{},'recorded contributions')),grid),
    box('contrib-foot',icon('time'),'Latest activity ',date(rows[0].at)));
}
export async function dashboard(ctx) {
  const viewer = ctx.people.find(p=>p.account_id===ctx.viewer?.account_id);
  const mine = viewer ? ctx.repos.filter(r=>r.roles.some(x=>x.role==='owner' && x.account_id===viewer.account_id)) : ctx.repos;
  const events = viewer ? await pages('people.activity',{account_id:viewer.account_id}) : [];
  return box('dashboard',h('aside',{class:'home-side'},viewer && link('/'+enc(viewer.handle),[avatar(viewer.account_id),box('',h('strong',{},viewer.display_name),muted('@'+viewer.handle))],'identity'),
    h('h2',{},ctx.viewer?'Your repositories':'Repositories',count(mine.length)),repositories(mine,ctx,true),
    link('/search','Explore repositories','subtle','search')),
    box('home-main',box('section-heading',title('Dashboard'),link('/notifications',[icon('bell'),ctx.unread+' unread'],'button')),
      events.length ? contributions(events) : null,
      box('section-heading',h('h2',{},'Recent activity'),icon('graph')),activityFeed(ctx,events.slice(0,12))),
    h('aside',{class:'home-right'},h('h2',{},'Explore repositories'),repositories(ctx.repos.filter(r=>!mine.includes(r)).slice(0,5),ctx,true),
      h('hr'),h('h2',{},'People'),ctx.people.slice(0,6).map(p=>link('/'+enc(p.handle),[avatar(p.account_id),box('',h('strong',{},p.display_name),muted('@'+p.handle))],'identity'))));
}
export async function search(ctx) {
  const params = new URLSearchParams(location.search);
  const q = params.get('q') || '';
  const type = ['repositories','people'].includes(params.get('type')) ? params.get('type') : '';
  ctx.pageTitle = q ? 'Search results for '+q : 'Search';
  const [repos,people] = await Promise.all([call('repos.search',{query:q}),call('people.search',{query:q})]);
  const href = kind=>'/search?q='+encodeURIComponent(q)+(kind?'&type='+kind:'');
  const total = repos.repositories.length+people.accounts.length;
  const filters = [['','All results','search',total],['repositories','Repositories','repo',repos.repositories.length],['people','People','people',people.accounts.length]];
  const rail = railNav('Result type',filters.map(([kind,label,glyph,n])=>[href(kind),[label,' ',count(n)],glyph,type===kind]));
  const showRepos = type!=='people' && repos.repositories.length>0;
  const showPeople = type!=='repositories' && people.accounts.length>0;
  return railLayout('search-layout','Filter by',rail,[title('Search Forkyard'),searchForm(ctx.go,q,false,type),
    !showRepos && !showPeople && empty('search','No search results','Try another name, handle or repository keyword.',
      total ? link(href(''),'Show all results','button') : link('/search','Clear search','button')),
    showRepos && [h('h2',{},'Repositories ',count(repos.repositories.length)),repositories(repos.repositories,ctx)],
    showPeople && [h('h2',{},'People ',count(people.accounts.length)),box('panel',people.accounts.map(p=>box('listrow',avatar(p.account_id),box('grow',link('/'+enc(p.handle),p.display_name,'strong'),muted(' @'+p.handle),h('p',{},p.bio)))))]]);
}
export function notifications(ctx) {
  const only = new URLSearchParams(location.search).has('unread');
  const rows = ctx.notifications.filter(n=>!only||n.unread).reverse();
  return box('narrow',title('Notifications'),tabs([['all','/notifications','All','bell',ctx.notifications.length],['unread','/notifications?unread=1','Unread','chat',ctx.unread]],only?'unread':'all'),
    rows.length ? box('panel',rows.map(n=>box('listrow',icon('bell'),box('grow',link(pathOf(n.repo)+(n.number?'/pull/'+n.number:'/releases'),n.text,'strong'),box('metadata',n.repo,date(n.created_at))),
      n.unread ? action(ctx,{tool:'notifications.mark_read',label:'Mark as read',args:{notification_id:n.notification_id},success:'Notification marked as read.'}) : muted('Read')))) :
    empty('bell',only?'No unread notifications':'No notifications',only?'You have read every notification.':'Updates on your repositories will appear here.',link(only?'/notifications':'/',only?'View all notifications':'Back to dashboard','button')));
}
function profileRepositories(ctx,repos,tab,activity) {
  if (!repos.length) return repositories(repos,ctx);
  const totals = new Map();
  for (const entry of activity) totals.set(entry.repo,(totals.get(entry.repo) || 0)+1);
  const overview = tab==='overview';
  const sorted = [...repos].sort((a,b)=>(totals.get(b.repo)||0)-(totals.get(a.repo)||0) || Date.parse(b.updated_at)-Date.parse(a.updated_at));
  const list = box(overview?'popular-grid':'profile-repolist');
  function render(query) {
    list.replaceChildren();
    const visible = sorted.filter(r=>(r.repo+' '+r.description).toLowerCase().includes(query));
    for (const r of overview?visible.slice(0,6):visible) {
      const total = totals.get(r.repo) || 0;
      list.append(h('article',{class:overview?'popular-card':'profile-repo'},box('repo-card-title',icon('repo'),link(pathOf(r.repo),r.repo),r.status==='archived' && h('span',{class:'pill'},'Archived')),
        h('p',{},r.description),box('metadata',icon('branch'),r.default_branch,
          overview ? [icon('graph'),total+' contribution'+(total===1?'':'s')] : [' · Updated ',date(r.updated_at)])));
    }
    if (!visible.length) list.append(muted('No matching repositories.'));
  }
  render('');
  return overview ? [h('h2',{},'Popular repositories'),list] : [searchInput('Find a repository',render),list];
}
export async function profile(ctx,result,tab) {
  ctx.version = result.version;
  ctx.viewer = result.viewer;
  const a = result.account;
  ctx.pageTitle = a.display_name+' ('+a.handle+')'+(tab==='overview'?'':' / '+human(tab));
  const own = a.account_id===ctx.viewer?.account_id;
  const url = '/'+enc(a.handle);
  const repos = ctx.repos.filter(r=>r.roles.some(x=>x.role==='owner' && x.account_id===a.account_id));
  const activity = tab==='overview'?await pages('people.activity',{account_id:a.account_id}):[];
  const starred = tab==='stars' ? (await call('stars.list',{account_id:a.account_id})).repositories : [];
  const edit = own && disclose('Edit profile',action(ctx,{tool:'profile.update_self',label:'Save profile',primary:true,
    fields:[field('Name','display_name',a.display_name),field('Bio','bio',a.bio,{area:true}),field('Location','location',a.location),field('Links (one per line)','links',a.links.join('\n'),{area:true})],
    args:values=>{
      const patch = {expected_revision:a.revision};
      for (const key of ['display_name','bio','location']) if (values[key]!==a[key]) patch[key]=values[key];
      const links = values.links.split('\n').map(s=>s.trim()).filter(Boolean);
      if (JSON.stringify(links)!==JSON.stringify(a.links)) patch.links=links;
      return patch;
    },success:'Profile updated.'}));
  const social = (key,on,off,state) => action(ctx,{tool:'people.'+(state?off:on),label:human(state?off:on),args:{account_id:a.account_id},success:key+' updated.'});
  return box('profile',h('aside',{class:'profile-id'},avatar(a.account_id,true),title(a.display_name),h('p',{class:'handle'},a.handle),h('p',{},a.bio),
    edit,ctx.viewer && typeof result.viewer_follows==='boolean' && box('actions',social('Following','follow','unfollow',result.viewer_follows),social('Block settings','block','unblock',result.viewer_blocks)),
    typeof result.follower_count==='number' && box('metadata',icon('people'),result.follower_count+(result.follower_count===1?' follower · ':' followers · ')+result.following_count+' following'),
    a.location && box('metadata',icon('location'),a.location),a.links.map(value=>{
      try { const u = new URL(value); if (['http:','https:'].includes(u.protocol)) return link(u.href,value,'profile-link','link'); } catch {}
      return h('p',{},value);
    })),box('grow',tabs([['overview',url,'Overview','book'],['repositories',url+'?tab=repositories','Repositories','repo',repos.length],
      ...(ctx.tools.has('stars.list')?[['stars',url+'?tab=stars','Stars','star']]:[])],tab),
      tab==='stars' ? [h('h2',{},'Starred repositories'),starred.length ? repositories(starred,ctx) :
        muted('No starred repositories.')] : profileRepositories(ctx,repos,tab,activity),tab==='overview' && [h('h2',{},'Contribution activity'),activityFeed(ctx,activity,true)]));
}
