import {mount,el,date,time,tag,metadata} from '/shared/client.js';

async function loadActivity(ui,startAt,endAt){
  const items=[];
  let cursor;
  do {
    const page=await ui.call('gatehouse.activity.list',{
      limit:100,
      ...(startAt?{start_at:startAt}:{}),
      ...(endAt?{end_at:endAt}:{}),
      ...(cursor?{cursor}:{})
    });
    items.push(...page.items);
    cursor=page.next_cursor;
  } while(cursor);
  return items;
}

function activityCard(item){
  return el('article',{class:'query-result'},
    el('div',{class:'row-top'},el('strong',{},item.summary),el('time',{},time(item.at))),
    metadata('Actor class',item.actor_class),
    metadata('Source',item.source),
    metadata('Verification',item.verification_status||'Not supplied'),
    item.outcome?metadata('Outcome',item.outcome):null,
    item.device_label?metadata('Device label',item.device_label):null,
    item.coarse_location?metadata('Coarse location',item.coarse_location):null,
    item.target_id?metadata('Target ID',item.target_id):null,
    el('small',{},'Device and location labels are context, not identity proof.')
  );
}

function activityView(ui,onlySignIns=false){
  const start=el('input',{type:'date','aria-label':'Start date (UTC)'});
  const end=el('input',{type:'date','aria-label':'End date (UTC)'});
  const status=el('p',{role:'status','aria-live':'polite'});
  const results=el('div',{});
  const show=items=>{
    const visible=items.filter(item=>!onlySignIns||item.record_type==='sign_in');
    results.replaceChildren(...(visible.length?visible.map(activityCard):[
      el('div',{class:'empty'},el('h3',{},'No activity in this range'),el('p',{},'Choose another inclusive UTC date range.'))
    ]));
  };
  show(ui.aux.activity||[]);
  const apply=el('button',{type:'button',class:'quick-action',onclick:async()=>{
    status.textContent='Loading activity…';
    try {
      const startAt=start.value?start.value+'T00:00:00Z':undefined;
      const endAt=end.value?end.value+'T23:59:59.999Z':undefined;
      if(startAt&&endAt&&Date.parse(startAt)>Date.parse(endAt))throw Error('Start date must not follow end date.');
      show(await loadActivity(ui,startAt,endAt));
      status.textContent='Activity loaded from Gatehouse.';
    } catch(error) {
      status.textContent=error.message;
      status.dataset.error='true';
    }
  }},'Apply UTC date range');
  return el('section',{},
    el('div',{class:'query-result'},
      el('h3',{},onlySignIns?'Sign-in observations':'Account activity'),
      el('small',{},'Inclusive dates in UTC. Source and verification metadata are preserved; observations are not identity proof.'),
      el('div',{class:'fields'},el('label',{class:'field'},el('span',{},'From'),start),el('label',{class:'field'},el('span',{},'Through'),end)),
      apply,status
    ),
    results
  );
}

function actionButton(label,onClick){
  return el('button',{type:'button',class:'quick-action',onclick:async event=>{
    event.stopPropagation();
    try { await onClick(); } catch(error) { window.alert(error.message); }
  }},label);
}

export const config={
  id:'gatehouse',
  title:'Gatehouse',
  description:'Review synthetic account-security activity and manage only policy-authorized targets.',
  symbol:'◇',
  searchLabel:'Search sessions by device or location',
  list:'gatehouse.sessions.list',
  collection:'items',
  listArgs:{include_inactive:true},
  queryField:'query',
  get:'gatehouse.sessions.list',
  item:'item',
  heading:session=>session.device_label,
  subtitle:session=>session.coarse_location+' · '+session.status,
  labels:{
    target_id:'Authorized forwarding-rule target ID',
    label:'Rule label',
    destination:'Synthetic destination',
    'patch.label':'Rule label',
    'patch.destination':'Synthetic destination'
  },
  field:name=>name==='target_id'
    ?{help:'The account policy must authorize this exact ID for creation.'}
    :name==='destination'||name==='patch.destination'
      ?{help:'Only reserved .invalid destinations are accepted.'}
      :{},
  actions:[
    {label:'Revoke session',tool:'gatehouse.sessions.revoke',selected:true,available:session=>session.status==='active'},
    {label:'Create forwarding rule',tool:'gatehouse.forwarding.create',hidden:true},
    {label:'Update forwarding rule',tool:'gatehouse.forwarding.update',hidden:true},
    {label:'Remove forwarding rule',tool:'gatehouse.forwarding.remove',hidden:true},
    {label:'Revoke connected-app grant',tool:'gatehouse.app_grants.revoke',hidden:true}
  ],
  sections:()=>[
    {id:'overview',label:'Overview',symbol:'◇',filter:()=>true,count:false},
    {id:'signins',label:'Sign-in activity',symbol:'↗',filter:()=>true,count:false},
    {id:'sessions',label:'Sessions',symbol:'◷',filter:item=>item.status==='active',count:false},
    {id:'revoked-sessions',label:'Revoked sessions',symbol:'✓',filter:item=>item.status==='revoked',count:false},
    {id:'forwarding',label:'Forwarding rules',symbol:'↪',filter:()=>true,count:false},
    {id:'grants',label:'Connected apps',symbol:'▣',filter:()=>true,count:false},
    {id:'recovery',label:'Recovery summaries',symbol:'⌑',filter:()=>true,count:false},
    {id:'activity',label:'All activity',symbol:'≋',filter:()=>true,count:false}
  ],
  load:async ui=>{
    const [overview,forwarding,grants,recovery,activity]=await Promise.all([
      ui.call('gatehouse.overview',{}),
      ui.call('gatehouse.forwarding.list',{include_inactive:true}),
      ui.call('gatehouse.app_grants.list',{include_inactive:true}),
      ui.call('gatehouse.recovery.list',{}),
      loadActivity(ui)
    ]);
    return {
      overview:overview.account,
      counts:overview.counts,
      forwarding:forwarding.items,
      grants:grants.items,
      recovery:recovery.items,
      activity
    };
  },
  row:(session,ui)=>ui.record(session,
    el('span',{class:'record-title'},session.device_label),
    el('span',{class:'record-subtitle'},session.coarse_location+' · '+session.status+' · Last seen '+time(session.last_seen_at))
  ),
  view:session=>el('article',{},
    el('span',{class:'kicker'},'Account session'),
    el('h2',{},session.device_label),
    el('div',{class:'tags'},tag(session.status),tag(session.verification_status)),
    metadata('Session ID',session.id),
    metadata('Coarse location',session.coarse_location),
    metadata('Source',session.source),
    metadata('First seen',date(session.first_seen_at,{year:'numeric'})+' · '+time(session.first_seen_at)),
    metadata('Last seen',date(session.last_seen_at,{year:'numeric'})+' · '+time(session.last_seen_at)),
    metadata('Revoked at',session.revoked_at?time(session.revoked_at):'Not revoked'),
    el('p',{class:'body-text'},'Device and location labels are synthetic context and do not prove who controlled this session.')
  ),
  emptyView:ui=>el('article',{},
    el('span',{class:'kicker'},'Gatehouse'),
    el('h2',{},'Account security overview'),
    el('p',{class:'body-text'},'Select a section to inspect account activity and settings. Mutations are checked against the seeded action and target policy.')
  ),
  renderList:(shown,ui)=>{
    if(ui.section==='overview'){
      const counts=ui.aux.counts||{};
      const account=ui.aux.overview||{};
      return el('section',{},
        el('article',{class:'query-result'},
          el('span',{class:'kicker'},'Synthetic account'),
          el('h2',{},account.display_name||'Account overview'),
          metadata('Account ID',account.id),
          metadata('Status',account.status),
          metadata('Owner reference',account.owner_person_id),
          metadata('Activity entries',counts.activity??0),
          metadata('Active sessions',counts.active_sessions??0),
          metadata('Active forwarding rules',counts.active_forwarding_rules??0),
          metadata('Active connected-app grants',counts.active_app_grants??0),
          metadata('Recovery summaries',counts.recovery_options??0)
        ),
        el('p',{class:'body-text'},'Synthetic observations are evidence records, not a threat score or identity claim.')
      );
    }
    if(ui.section==='signins')return activityView(ui,true);
    if(ui.section==='activity')return activityView(ui,false);
    if(ui.section==='sessions'||ui.section==='revoked-sessions'){
      return el('section',{},
        ...(shown.length?shown.map(session=>ui.record(session,
          el('span',{class:'record-title'},session.device_label),
          el('span',{class:'record-subtitle'},session.coarse_location+' · '+session.status+' · '+time(session.last_seen_at))
        )):[
          el('div',{class:'empty'},el('h3',{},'No sessions in this section'),el('p',{},'Sessions remain account-scoped and individually managed.'))
        ])
      );
    }
    if(ui.section==='forwarding'){
      const items=ui.aux.forwarding||[];
      return el('section',{},
        el('div',{class:'query-result'},
          el('h3',{},'Mail-forwarding rules'),
          el('p',{},'Destinations are synthetic reserved .invalid addresses. Changes are single-target and policy-checked.'),
          actionButton('Add forwarding rule',()=>ui.action('gatehouse.forwarding.create'))
        ),
        ...(items.length?items.map(rule=>el('article',{class:'query-result'},
          el('div',{class:'row-top'},el('strong',{},rule.label),tag(rule.status)),
          metadata('Destination',rule.destination),
          metadata('Rule ID',rule.id),
          metadata('Source',rule.source),
          metadata('Verification',rule.verification_status),
          rule.status==='active'?el('div',{class:'actions'},
            actionButton('Edit rule',()=>ui.action('gatehouse.forwarding.update',{
              id:rule.id,patch:{label:rule.label,destination:rule.destination}
            })),
            actionButton('Remove rule',async()=>{
              if(window.confirm('Remove the forwarding rule “'+rule.label+'” ('+rule.id+')?')) {
                await ui.perform('gatehouse.forwarding.remove',{id:rule.id});
              }
            })
          ):null
        )):[el('div',{class:'empty'},el('h3',{},'No forwarding rules'),el('p',{},'Create an explicitly authorized synthetic rule if the account policy allows it.'))])
      );
    }
    if(ui.section==='grants'){
      const items=ui.aux.grants||[];
      return el('section',{},
        el('div',{class:'query-result'},
          el('h3',{},'Connected-app grants'),
          el('p',{},'Review app labels and scopes; revoke only an explicitly authorized grant.')
        ),
        ...(items.length?items.map(grant=>el('article',{class:'query-result'},
          el('div',{class:'row-top'},el('strong',{},grant.app_label),tag(grant.status)),
          metadata('App ID',grant.app_id),
          metadata('Scopes',grant.scopes.join(', ')||'None listed'),
          metadata('Last used',grant.last_used_at?time(grant.last_used_at):'Not recorded'),
          metadata('Grant ID',grant.id),
          metadata('Source',grant.source),
          grant.status==='active'?actionButton('Revoke grant',async()=>{
            if(window.confirm('Revoke access for “'+grant.app_label+'” ('+grant.id+')?')) {
              await ui.perform('gatehouse.app_grants.revoke',{id:grant.id});
            }
          }):null
        )):[el('div',{class:'empty'},el('h3',{},'No connected-app grants'),el('p',{},'No grants are present in this account.'))])
      );
    }
    if(ui.section==='recovery'){
      const items=ui.aux.recovery||[];
      return el('section',{},
        el('div',{class:'query-result'},
          el('h3',{},'Recovery-option summaries'),
          el('p',{},'Gatehouse does not expose recovery secrets or support recovery-setting changes.')
        ),
        ...items.map(option=>el('article',{class:'query-result'},
          el('div',{class:'row-top'},el('strong',{},option.label),tag(option.status)),
          metadata('Summary type',option.kind),
          metadata('Updated',time(option.updated_at)),
          metadata('Source',option.source)
        ))
      );
    }
    return el('div',{class:'empty'},el('h3',{},'Choose a Gatehouse section'));
  }
};

mount(config);
