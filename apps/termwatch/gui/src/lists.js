import {
  el,btn,link,block,inline,strong,small,label,select,submit,date,time,stamp,exact,watchUntil,heading,
  nothing,isolated,delta,mark,languageName,termsTable,grid,value
} from './ui.js';

function pager({total,offset,next},route,params,go) {
  const limit=Number(params.limit)||25;
  const to=o=>({...params,offset:o||null});
  const chosen=select('limit',[['10','10'],['25','25'],['50','50']],String(limit),'Rows per page');
  chosen.addEventListener('change',()=>go(route,{...to(0),limit:chosen.value}));
  const first=total===0?0:Math.min(total,offset+1);
  // Keep both targets ahead of the variable-width count, even at the ends.
  const step=(title,start)=>start===null
    ? el('span',{role:'link','aria-disabled':'true'},title)
    : link(title,route,to(start));
  return el('nav',{class:'pager','aria-label':'Result pages'},
    block('page-links',
      step('← Previous',offset>0?Math.max(offset-limit,0):null),
      step('Next →',next)),
    inline(first+'–'+Math.min(total,offset+limit)+' of '+total),
    label('Show ',chosen));
}

// Core accepts four-digit UTC years. Through includes the last day, so its
// exclusive endpoint must also fit that range.
function dateError({from,until}) {
  for (const [name,day] of [['from',from],['until',until]]) {
    if (!day) continue;
    const validYear=/^\d{4}-\d\d-\d\d$/.test(day) && !day.startsWith('0000');
    const ms=validYear ? Date.parse(day+'T00:00:00Z') : NaN;
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10)!==day) {
      return {name,message:'Use a valid date with a four-digit year (0001–9999).'};
    }
  }
  if (until==='9999-12-31') return {name:'until',message:'Choose December 30, 9999 or earlier for the last day.'};
  if (from && until && until<from) return {name:'until',message:'The last day must be the same as or later than the first day.'};
}

export function inputFor(page,p) {
  const args={limit:Number(p.limit)||25,offset:Number(p.offset)||0};
  if (page==='items') return {...args,...(p.q?{query:p.q}:{})};
  if (page==='diff' || page==='undo') return {id:p.id};
  if (page==='history') args.id=p.id;
  else if (p.item) args.item=p.item;
  if (page==='watchlist' && p.mode==='actions') args.mode='actions';
  else for (const k of ['language','field','review']) if (p[k]) args[k]=p[k];
  // A pasted URL can contain an invalid date. Keep the rest of the filters editable.
  if (!dateError(p)) {
    if (p.from) args.from=new Date(p.from+'T00:00:00Z').toISOString();
    if (p.until) args.until=new Date(Date.parse(p.until+'T00:00:00Z')+86400000).toISOString();
  }
  return args;
}

function filters(s,page,p,go) {
  const {catalog,languages}=s;
  const history=page==='history';
  const settings=s.mode==='actions';
  const choose=(key,placeholder,options)=>select(key,[['',placeholder],...options],p[key],placeholder);
  const language=choose('language','All languages',languages.map(lang=>[lang,languageName(lang)]));
  if (p.language && !languages.includes(p.language)) language.add(new Option(languageName(p.language),p.language,true,true));
  const review=choose('review','All patrol states',[['open','Unreviewed'],['patrolled','Patrolled']]);
  const field=choose('field','Both fields',[['label','Label'],['description','Description']]);
  const place=choose('item','All places',catalog.map(i=>[i.id,i.name+' ('+i.id+')']));
  const error=block('filter-feedback');
  error.id='date-error';
  error.setAttribute('role','alert');
  const dates=el('details',{class:'dates',open:!!(p.from || p.until)},
    el('summary',{},'Dates (UTC)'),block('datefields',
      label('From',el('input',{type:'date',name:'from',value:p.from||'','aria-describedby':error.id})),
      label('Through',el('input',{type:'date',name:'until',value:p.until||'','aria-describedby':error.id}))),error);
  const permanent={id:history?p.id:null,mode:settings?'actions':null,limit:p.limit};
  function warn(problem) {
    dates.open=true;
    const field=dates.querySelector('[name='+problem.name+']');
    field.setAttribute('aria-invalid','true');
    error.textContent=problem.message;
    return field;
  }
  const initial=dateError(p);
  if (initial) warn({...initial,message:initial.message+' Date filters were not applied.'});
  dates.addEventListener('input',()=>{
    dates.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    error.textContent='';
  });
  if (p.item && !catalog.some(i=>i.id===p.item)) place.add(new Option(p.item+' (inactive)',p.item,true,true));
  const form=el('form',{class:'filters',onsubmit:e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.currentTarget));
    const problem=dateError(values);
    if (problem) {
      warn(problem).focus();
      dates.scrollIntoView({block:'nearest'});
      return;
    }
    go(page,{...permanent,...values});
  }},
  block('spread',strong(history?'Choose filters':settings?'Filter watch history':'Filter changes'),link('Clear filters',page,permanent)),
  block('choices',
    history?null:place,
    settings?null:[language,field,review],
    dates,submit('Apply filters')
  ));
  if (!history && !settings) {
    place.addEventListener('change',()=>{
      // The old language may not exist on the new item.
      if (place.value!==p.item) language.value='';
    });
  }
  if (history) return el('details',{class:'disclosure',open:!!(p.language||p.field||p.review||p.from||p.until)},
    el('summary',{},'Filter revisions'),form);
  return form;
}

function revision(r,history) {
  const diff=link('diff','diff',{id:r.id},{'aria-label':'View change for '+r.name+' · '+languageName(r.language)+' · '+stamp(r.at)});
  const hist=link('hist','history',{id:r.item},{'aria-label':'History of '+r.name});
  const when=link(history?stamp(r.at):time(r.at),'diff',{id:r.id},{title:exact(r.at)});
  const operation=r.kind==='undo'?'Undid':r.after===null?'Removed':r.before===null?'Added':'Changed';
  return el('li',{class:'revision'},'(',diff,history?null:[' | ',hist],') ',
    history?null:[link(r.name,'history',{id:r.item}),small(' ('+r.item+')'),r.watch?inline(' ★'):null,' · '],
    when,' · ',delta(r),' · ',el('span',{class:'editor'},isolated(r.editor)),' · ',
    mark(r),' · ',el('span',{class:'summary'},operation+' '+r.field+' in '+languageName(r.language),' · ',value(r.after)),
    r.reason?[' — ',isolated(r.reason)]:null);
}

function changes(rows,history) {
  const list=block('timeline');
  let prior=null;
  let group;
  for (const r of rows) {
    const title=history?'History':date(r.at);
    if (prior!==title) {
      if (!history) list.append(el('h3',{},title));
      group=el('ul',{class:history?'history':'changes'});
      list.append(group);
      prior=title;
    }
    group.append(revision(r,history));
  }
  return list;
}

export function listView(s,page,p,controls) {
  const {watch,refresh,go}=controls;
  const history=page==='history';
  const mine=page==='watchlist';
  const settings=s.mode==='actions';
  const title=history?'Revision history of “'+s.item.name+'” ('+s.item.id+')':mine?'Watchlist':'Recent changes';
  const view=el('section',{},heading(title,history?watch(s.item):null),
    block('tabs',history?link('Recent changes','changes',{item:p.id}):mine?link('Find places','items'):link('Browse places','items'),
      mine?link(settings?'Watched changes':'Watch history','watchlist',settings?{}:{mode:'actions'}):null,
      history?link('Current terms','history',{id:p.id,view:'terms'},{'aria-current':p.view==='terms'?'page':null}):null,
      history?link('View history','history',{id:p.id},{'aria-current':p.view!=='terms'?'page':null}):null,
      btn('↻ Refresh',()=>refresh(),{class:'plain push','aria-label':'Refresh'})));
  if (history && p.view==='terms') {
    view.append(el('h2',{},'Current tracked terms'),el('p',{},'Select a value to read its latest change. Untracked fields have no recorded baseline.'),termsTable(s.terms));
    return view;
  }
  if (mine && !settings) {
    view.append(el('p',{},'Only you can see your watches. A timed watch ends at its expiry, on the local clock.'),
      el('h2',{},'Watched places ('+s.catalog.length+')'),
      s.catalog.length ? grid(['Place','Expiry','Action'],s.catalog.map(i=>[
        link(i.name,'history',{id:i.id}),watchUntil(i.watch),watch(i)
      ])):nothing(inline('Your watchlist is empty. ',link('Find a place to watch','items'))),
      el('h2',{},'Activity on watched items'));
  } else if (settings) {
    view.append(el('p',{},'Your private settings, including past removals and timed watches.'));
  } else if (!history) {
    view.append(el('p',{},'Review changes to multilingual place names and descriptions. All times are UTC.'),
      block('guide',strong('Review tools'),' · Open a diff to compare terms, or select a place for its history.'));
  }
  view.append(filters(s,page,p,go));
  if (history) view.append(el('p',{},'Select a timestamp or diff to compare one term with its previous value.'),
    inline(strong('Legend'),' · The change in bytes applies to this term alone. Each mark covers one revision.'));
  view.append(pager(s,page,p,go));
  if (settings) {
    if (s.actions.length) view.append(grid(['Changed (UTC)','Place','Watch setting'],s.actions.map(a=>[
      exact(a.at),link(s.catalog.find(i=>i.id===a.item).name+' ('+a.item+')','history',{id:a.item}),a.action==='watch'?watchUntil(a):'Removed'
    ])));
    else view.append(nothing('No watch actions in this period.'));
  } else if (s.changes.length) {
    if (!history && !mine) view.append(el('details',{class:'legend',open:true},el('summary',{},'Reading the list'),
      el('div',{},strong('diff'),' · Compare old and new values'),
      el('div',{},strong('hist'),' · See the selected item history'),
      el('div',{},strong('★'),' · On your private watchlist'),
      el('div',{},el('span',{class:'gain'},'(+12)'),' · Change in term bytes')));
    view.append(changes(s.changes,history));
  } else view.append(nothing('No revisions match these filters.'));
  return view;
}

export function places(s,p,{watch,refresh,go}) {
  return el('section',{},heading(p.q?'Search results':'Places'),
    block('tabs',link('Recent changes','changes'),link('Watchlist','watchlist'),
      btn('↻ Refresh',()=>refresh(),{class:'plain push','aria-label':'Refresh'})),
    el('p',{},p.q?inline('Results for “',isolated(p.q),'” · ',link('Show all places','items')):
      'Search by place name, tracked label or QID. Select a place to open its history.'),
    pager(s,'items',p,go),
    s.items.length?grid(['Place','Changes','Watch'],s.items.map(i=>[
      inline(link(i.name,'history',{id:i.id}),small(' ('+i.id+')')),
      link(String(i.changes),'changes',{item:i.id},{title:'Show recent changes'}),
      watch(i)
    ])):nothing('No matching places. Try a name or QID such as Q90.'));
}
