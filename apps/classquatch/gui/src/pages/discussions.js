// Discussions: the course's topics under grouped headers, and a topic page with its checkpoints, the prompt,
// the post composer and the threaded posts (Reply, Edit and Delete inline).
import {el,icon,has,call as hostCall,textBlock} from '/src/shell.js';
import {S,T,render,perform} from '/src/state.js';
import {short,plural,pts,AVAIL,CHECKPOINT} from '/src/format.js';
import {itemRow,group,chip,statusChip,readOnlyNote,concluded,courseCrumb,sortItems,showError,takeFlash,avatar,availability} from '/src/components.js';

let topicQuery='';
const CHECK_KIND={on_time:'good',late:'warn',missing:'warn',deleted:'warn'};

// ---- Index ----
function topicMeta(i){
 const d=i.dates,out=[];
 if(d.due_at)out.push(['Initial post',short(d.due_at,'by')]);
 if(d.replies_due_at)out.push(['Replies',short(d.replies_due_at,'by')]);
 if(!d.due_at&&!d.replies_due_at)out.push(['','No due date']);
 if(i.points!=null)out.push(['',pts(i.points)]);
 return out;
}
function topicEnd(i){
 const d=i.dates;
 return [statusChip(i),i.override_source?chip('Your dates'):null,
  el('span',{class:'cq-row-when'},i.availability==='upcoming'&&d.available_from?'Opens '+short(d.available_from):i.availability==='open'&&d.available_until?'Open until '+short(d.available_until):'')];
}
export async function discussionsPage(p){
 if(p.id)return topicPage(p);
 const course=(await hostCall(T+'courses.get',{id:p.cid})).course;
 const all=S.records.filter(i=>i.course_id===p.cid&&i.kind==='discussion').sort(sortItems);
 const q=topicQuery.toLowerCase(),shown=q?all.filter(i=>i.title.toLowerCase().includes(q)):all;
 const groups=[['open','Open for posts',shown.filter(i=>i.availability==='open')],
  ['upcoming','Not open yet',shown.filter(i=>i.availability==='upcoming')],
  ['closed','Closed',[...shown.filter(i=>i.availability==='locked')].reverse()]].filter(g=>g[2].length);
 const filter=el('input',{type:'search',class:'cq-filter','data-filter':'search',placeholder:'Search by title','aria-label':'Search discussions',value:topicQuery,
  onchange:e=>{topicQuery=e.target.value.trim();render();}});
 return {crumbs:[courseCrumb(p.cid),['Discussions']],
  main:el('div',{class:'cq-index','data-view':'discussions'},
   el('h1',{class:'cq-sr'},course.code+' Discussions'),readOnlyNote(p.cid),
   el('div',{class:'cq-index-tools'},el('label',{class:'cq-filter-wrap'},icon('search',18),filter),
    el('p',{class:'cq-index-count'},plural(all.length,'topic'))),
   el('div',{id:'records',class:'cq-groups'},groups.length?groups.map(([id,title,items])=>group('topics-'+id,title,items.map(i=>itemRow(i,{meta:topicMeta(i),end:topicEnd(i)})),
     id==='closed'?'Newest first':'By initial post date'))
    :el('p',{class:'cq-empty'},q?'No discussions match “'+topicQuery+'”.':'No discussions in this course.')))};
}

// ---- Topic ----
function threads(posts){
 const seen=new Set(posts.map(p=>p.post_id)),kids=new Map();
 for(const p of [...posts].sort((a,b)=>Date.parse(a.posted_at)-Date.parse(b.posted_at))){
  const k=p.parent_post_id&&seen.has(p.parent_post_id)?p.parent_post_id:'';
  if(!kids.has(k))kids.set(k,[]);kids.get(k).push(p);
 }
 return kids;
}
async function topicPage(p){
 const r=await hostCall(T+'discussions.get',{id:p.id}),t=r.topic;S.version=r.version;
 const fl=takeFlash(),open=t.availability==='open'&&!concluded(t.course_id),canPost=open&&has(T+'discussions.post');
 const kids=threads(t.posts),top=kids.get('')||[],shown=t.posts.filter(x=>!x.deleted).length;
 // Delete is offered only while the site would take it: before the post's checkpoint is due (the lock when undated)
 // and while no classmate has replied to it.
 const now=Date.parse(r.as_of);
 const deletable=x=>{const due=(x.parent_post_id?t.dates.replies_due_at:t.dates.due_at)||t.dates.available_until;
  return !(due&&now>Date.parse(due))&&!t.posts.some(y=>y.parent_post_id===x.post_id&&!y.mine&&!y.deleted);};
 const tree=x=>{const below=kids.get(x.post_id)||[];return el('div',{class:'cq-thread-node'},postCard(t,x,open,deletable(x)),below.length?el('div',{class:'replies'},below.map(tree)):null);};
 const own=t.override_source&&(t.base_dates.due_at!==t.dates.due_at||t.base_dates.replies_due_at!==t.dates.replies_due_at);
 const slot=el('div',{class:'cq-compose-slot'});
 const firstPost=!t.initial.post_id;
 // Her initial post is written in the topic's own composer. The topic takes one per student, so once it is posted the
 // composer goes away; she adds to the discussion with Reply, and Edit on her own post.
 if(canPost&&firstPost)slot.append(composer(t,{}));
 const main=el('article',{class:'cq-doc cq-topic','data-topic':t.item_id},
  fl&&fl.key===t.item_id?el('p',{class:'notice ok',role:'status'},fl.text):null,readOnlyNote(t.course_id),
  el('div',{class:'cq-title-row'},el('h1',{},t.title),el('div',{class:'cq-tags'},statusChip(t),t.post_first?chip('Classmates’ posts show after yours'):null)),
  el('ul',{class:'cq-facts','data-facts':'topic','data-initial':t.initial.checkpoint_status,'data-counted':String(t.replies.counted)},
   el('li',{'data-checkpoint':'initial_post'},el('span',{class:'cq-fact'},el('b',{},'Initial post'),' ',el('span',{},plural(t.initial.points,'pt')+', '+(t.initial.due_at?'due '+short(t.initial.due_at,'by'):'no due date'))),
    chip(CHECKPOINT[t.initial.checkpoint_status],CHECK_KIND[t.initial.checkpoint_status]||'')),
   el('li',{'data-checkpoint':'replies'},el('span',{class:'cq-fact'},el('b',{},'Replies'),' ',el('span',{},plural(t.replies.points,'pt')+', '+t.replies.required+' required, '+(t.replies.due_at?'due '+short(t.replies.due_at,'by'):'no due date'))),
    chip(t.replies.counted+' of '+t.replies.required+' counted',t.replies.required&&t.replies.counted>=t.replies.required?'good':''),t.replies.late?chip(t.replies.late+' late','warn'):null),
   el('li',{},el('span',{class:'cq-fact'},el('b',{},'Available'),' ',el('span',{},availability(t.dates))),
    el('span',{class:'cq-fact'},el('b',{},'Edits'),' ',el('span',{},!t.allow_edits?'not allowed':open?'allowed while open; earlier text is kept':'closed with the topic')))),
  own?el('p',{class:'cq-own'},'Your dates ('+(t.override_source==='extension'?'approved extension':'set by your instructor')+'). Class dates: initial post '+(short(t.base_dates.due_at,'by')||'none')+', replies '+(short(t.base_dates.replies_due_at,'by')||'none')+'.'):null,
  el('div',{class:'cq-prose cq-prompt'},t.prompt.split(/\n{2,}/).map(x=>el('p',{},x))),
  t.feedback.length?el('section',{class:'cq-feedback'},el('h2',{},'Feedback from your instructor'),t.feedback.map(f=>el('div',{class:'cq-feedback-item'},avatar(f.author_name),
   el('div',{},el('p',{class:'cq-post-head'},el('strong',{},f.author_name),el('time',{},short(f.posted_at))),textBlock(f.comment))))):null,
  slot,
  !open?el('p',{class:'cq-note'},concluded(t.course_id)?'This course has concluded; posting is closed.':'This topic is '+AVAIL[t.availability].toLowerCase()+(t.availability==='upcoming'&&t.dates.available_from?' until '+short(t.dates.available_from):'')+'; posting is not possible.'):null,
  t.hidden_posts?el('p',{class:'notice cq-hidden-note','data-hidden-posts':String(t.hidden_posts)},icon('discussion',18),
   plural(t.hidden_posts,'post')+' by classmates '+(t.hidden_posts===1?'is':'are')+' hidden until you publish your initial post.'):null,
  el('section',{class:'cq-posts'},el('h2',{},'Posts ',el('span',{class:'cq-muted'},'('+shown+')')),
   top.length?el('div',{class:'thread'},top.map(tree)):el('p',{class:'cq-note'},t.hidden_posts?'Your posts will appear here.':'No posts yet.')));
 return {crumbs:[courseCrumb(t.course_id),['Discussions','/courses/'+encodeURIComponent(t.course_id)+'/discussion_topics'],[t.title]],main,selected:t.item_id};
}

function postCard(t,x,open,canDelete){
 const slot=el('div',{class:'cq-compose-slot'}),alert=el('p',{role:'alert',class:'form-error'}),acts=el('div',{class:'cq-post-actions'});
 const act=(action,ic,label,name,fn)=>el('button',{type:'button',class:'cq-link-button','data-action':action,'aria-label':name,onclick:fn},icon(ic,16),label);
 if(open&&!x.deleted){
  if(has(T+'discussions.post'))acts.append(act('reply','reply','Reply',x.deleted?null:'Reply to '+x.author_name,()=>{slot.replaceChildren(composer(t,{parent:x}));slot.querySelector('textarea')?.focus();}));
  if(x.mine&&t.allow_edits&&has(T+'discussions.edit'))acts.append(act('edit','edit','Edit','Edit your post',()=>{slot.replaceChildren(composer(t,{post:x}));slot.querySelector('textarea')?.focus();}));
  if(x.mine&&canDelete&&has(T+'discussions.delete'))acts.append(act('delete','trash','Delete','Delete your post',()=>{
   const yes=el('button',{type:'button',class:'danger','data-action':'confirm-delete',onclick:async()=>{alert.textContent='';delete alert.dataset.code;try{
    await perform(T+'discussions.delete',{id:x.post_id},{refreshAfter:false});S.flash={key:t.item_id,text:'Post deleted. A placeholder stays in the thread and the post no longer counts.'};S.focusAfter='[data-post="'+CSS.escape(x.post_id)+'"]';await render();
   }catch(e){slot.replaceChildren();acts.querySelector('[data-action=delete]')?.focus();showError(alert,e,{what:'delete',checkpoint:x.parent_post_id?'replies':'initial',due:x.parent_post_id?t.replies.due_at:t.initial.due_at});}}},'Delete post');
   slot.replaceChildren(el('div',{class:'cq-confirm',role:'group','aria-label':'Confirm delete'},el('span',{},'Delete this post? A placeholder stays in the thread.'),
    el('div',{class:'form-actions'},el('button',{type:'button','data-action':'cancel-delete',onclick:()=>{slot.replaceChildren();acts.querySelector('[data-action=delete]')?.focus();}},'Cancel'),yes)));
   yes.focus();
  }));
 }
 const role=x.author_role==='instructor'?chip('Instructor'):null;
 return el('div',{class:'post'+(x.mine?' mine':'')+(x.deleted?' deleted':''),'data-post':x.post_id,'data-mine':String(x.mine),'data-deleted':String(x.deleted)},
  x.deleted?el('span',{class:'cq-avatar cq-avatar-empty','aria-hidden':'true'}):avatar(x.author_name),
  el('div',{class:'cq-post-body'},
   el('p',{class:'cq-post-head'},x.deleted?el('strong',{},'Deleted post'):[el('strong',{},x.author_name),x.mine?el('span',{class:'cq-you'},' (you)'):null],role,el('time',{},short(x.posted_at))),
   x.deleted?el('p',{class:'cq-note'},'Deleted by its author.'):textBlock(x.text),
   x.deleted?null:el('div',{class:'cq-tags tags'},x.mine&&!x.parent_post_id?chip('Your initial post','good'):null,x.edited?chip('Edited'):null,x.edited_after_due?chip('Edited after the due date','warn'):null,
    x.mine&&x.parent_post_id&&!x.deleted?(x.counted?chip('Counts as a reply','good'):chip('Does not count')):null,x.late?chip('Late','warn'):null),
   acts.children.length?acts:null),
  alert,slot);
}

function composer(t,{parent=null,post=null}){
 const action=post?'save-edit':parent?'send-reply':'publish-post';
 const id='compose-'+(post?post.post_id:parent?parent.post_id:t.item_id);
 const text=el('textarea',{id,'data-field':'text',rows:5,maxlength:20000},post?post.text:'');
 const alert=el('p',{role:'alert',class:'form-error'}),send=el('button',{type:'button',class:'primary','data-action':action},post?'Save changes':parent?'Post reply':'Publish post');
 send.onclick=async()=>{alert.textContent='';delete alert.dataset.code;try{
  let msg;
  let target;
  if(post){const r=await perform(T+'discussions.edit',{id:post.post_id,text:text.value},{refreshAfter:false});target=post.post_id;msg='Post edited'+(r.edited_after_due?' after the due date, and marked so':'')+'; '+plural(r.revision_count,'earlier version')+' kept.';}
  else{const args={id:t.item_id,text:text.value};if(parent)args.parent_post_id=parent.post_id;const r=await perform(T+'discussions.post',args,{refreshAfter:false});target=r.post.post_id;msg=parent?'Reply to '+parent.author_name+' posted.':'Post published.';}
  S.focusAfter='[data-post="'+CSS.escape(target)+'"]';
  S.flash={key:t.item_id,text:msg};await render();
 }catch(e){showError(alert,e,{what:post?'edit':parent?'reply':'post',title:t.title,opens:t.dates.available_from,closes:t.dates.available_until,allowEdits:t.allow_edits});}};
 const title=post?'Edit your post':parent?'Reply to '+parent.author_name:'Your initial post';
 const help=post?'The earlier text is kept as a revision.':parent?(parent.mine?'A reply to your own post does not count toward the required replies.':t.replies.due_at?'Replies count when posted by '+short(t.replies.due_at,'by')+'.':'')
  :(t.post_first?'Classmates’ posts appear once you publish. ':'')+(t.initial.due_at?'Due '+short(t.initial.due_at,'by')+'.':'');
 const cancel=parent||post?el('button',{type:'button','data-action':'cancel-compose',onclick:e=>{const box=e.target.closest('[data-panel]');const back=box.closest('[data-post]')?.querySelector('[data-action=reply],[data-action=edit]');box.remove();back?.focus();}},'Cancel'):null;
 return el('section',{class:'panel cq-composer','data-panel':action},el('label',{for:id,class:'cq-composer-title'},title),help?el('p',{class:'cq-note'},help):null,text,alert,
  el('div',{class:'form-actions'},cancel,send));
}
