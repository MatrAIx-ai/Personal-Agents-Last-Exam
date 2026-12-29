import {el} from '/shared/client.js';
import {languages} from './languages.js';

export {el};
export const $=q=>document.querySelector(q);
export const inline=(...parts)=>el('span',{},...parts);
export const block=(cls,...parts)=>el('div',{class:cls},...parts);
export const strong=s=>el('strong',{},s);
export const small=s=>el('small',{},s);
export const label=(name,field)=>el('label',{},name,field);
export const btn=(title,handle,attrs={})=>el('button',{type:'button',onclick:handle,...attrs},title);
export const submit=(name,cls='primary')=>el('button',{type:'submit',class:cls},name);
export const isolated=s=>el('bdi',{dir:'auto'},s);
export const value=s=>s===null?el('em',{class:'empty'},'No value'):isolated(s);
export const termName=r=>r.field+' / '+languageName(r.language);
export const date=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export const time=t=>new Date(t).toISOString().slice(11,16);
export const stamp=t=>time(t)+', '+date(t);
export const exact=t=>new Date(t).toISOString().slice(11,23).replace(/\.000$/,'')+' UTC, '+date(t);
export const watchUntil=w=>w.expires===null?'Permanent':'Until '+exact(w.expires);
export const day=s=>new Date(s).toISOString().slice(0,10);
export const languageName=code=>{
  if (Object.hasOwn(languages,code)) return languages[code]+' ('+code+')';
  // A scenario may supply additional languages in a peer edit.
  try {
    const name=new Intl.DisplayNames('en',{type:'language',fallback:'none'}).of(code);
    return name && name!==code ? name+' ('+code+')' : code;
  } catch { return code; }
};
export function select(name, entries, chosen, title) {
  const node=el('select',{name,'aria-label':title},entries.map(([v,s])=>el('option',{value:v},s)));
  node.value=chosen || '';
  if (node.selectedIndex < 0) node.selectedIndex=0;
  return node;
}
export function note(text,bad=false) {
  return block(bad?'message bad':'message',text);
}
export function path(route, params={}) {
  const query = new URLSearchParams();
  for (const [k,v] of Object.entries(params)) if (v!==null && v!==undefined && v!=='') query.set(k,v);
  return '#/'+route+(query.size?'?'+query:'');
}
export const link=(title,route,params={},attrs={})=>el('a',{href:path(route,params),...attrs},title);
export function route() {
  const [page,query] = location.hash.slice(2).split('?');
  return {page:page||'changes', args:Object.fromEntries(new URLSearchParams(query))};
}
export function heading(title,side=null) {
  return block('heading',el('h1',{},title),side);
}
export const nothing=s=>block('emptybox',s);
export function delta(r) {
  const size=s=>new TextEncoder().encode(s||'').length;
  const n=size(r.after)-size(r.before);
  return el('span',{class:n>0?'gain':n<0?'loss':'muted',title:'Change in term bytes (UTF-8)'},'('+(n>0?'+':'')+n+')');
}
export const mark=r=>el('span',{class:r.patrol?'marked':'open'},r.patrol?'Patrolled':'Unreviewed');
export function grid(headers,rows) {
  return block('scroll',el('table',{},
    el('thead',{},el('tr',{},headers.map(s=>el('th',{scope:'col'},s)))),
    el('tbody',{},rows.map(cells=>el('tr',{},cells.map(c=>el('td',{},c)))))));
}
export function shortName(r) {
  return r.kind==='wikidata'?'Revision '+r.source.revision:
    r.kind==='undo'?'Local undo':r.kind==='edit'?'Peer edit':'Practice edit';
}
export function termsTable(terms) {
  const rows=new Map();
  for (const t of terms) {
    if (!rows.has(t.language)) rows.set(t.language,{});
    const cell=value(t.value);
    rows.get(t.language)[t.field]=t.latest?link(cell,'diff',{id:t.latest},{title:'Open latest change'}):cell;
  }
  const termsGrid=grid(['Language','Label','Description'],Array.from(rows,([lang,t])=>[
    languageName(lang),t.label||small('Untracked'),t.description||small('Untracked')
  ]));
  termsGrid.classList.add('terms');
  termsGrid.setAttribute('role','region');
  termsGrid.setAttribute('aria-label','Current terms');
  termsGrid.tabIndex=0;
  return termsGrid;
}
