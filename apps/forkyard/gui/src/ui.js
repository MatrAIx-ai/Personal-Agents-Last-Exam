import {icon, avatar} from './icons.js';
import {call} from './api.js';

export function h(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)) {
    if (key.startsWith('on')) n.addEventListener(key.slice(2),value);
    else if (value !== undefined && value !== null && value !== false) n.setAttribute(key,value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child != null && child !== false) n.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return n;
}
export const box = (cls,...nodes) => h('div',{class:cls},...nodes);
export const enc = value => encodeURIComponent(value).replaceAll('.','%2E');
export const pathOf = repo => '/' + repo.split('/').map(enc).join('/');
export const link = (href, label, cls, glyph) => h('a',{href,class:cls},glyph && icon(glyph),label);
export const title = text => h('h1',{},text);
export const muted = (...nodes) => h('span',{class:'muted'},...nodes);
export const count = n => h('span',{class:'count'},n);
export const empty = (glyph,heading,copy,action) => box('empty',icon(glyph),h('h3',{},heading),h('p',{},copy),action);
export const human = value => String(value || '').replaceAll('_',' ').replace(/^./,s=>s.toUpperCase());
export const badge = state => h('span',{class:'badge '+state},icon(({merged:'branch',closed:'check',draft:'pull',open:'issue'})[state] || 'tag'),human(state));
const shortDate = new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',year:'numeric'});
const fullDate = new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',dateStyle:'full',timeStyle:'long'});
export function date(value) {
  if (!value) return null;
  const d = new Date(value);
  return h('time',{datetime:value,title:fullDate.format(d)},'on '+shortDate.format(d));
}
export function person(ctx,id,withAvatar = true) {
  const account = ctx.people.find(a=>a.account_id === id);
  return account ? link('/'+enc(account.handle),[withAvatar && avatar(id),account.handle],'person') : muted('Contributor');
}
export function markdown(text) {
  const div = box('markdown');
  let code = null;
  for (const line of String(text || '').split('\n')) {
    if (line.startsWith('```')) {
      if (code) code = null;
      else { code = h('pre'); div.append(code); }
    } else if (code) code.append(document.createTextNode(line+'\n'));
    else if (line.trim()) {
      const heading = line.match(/^(#{1,6}) (.*)/);
      const row = h(heading ? 'h'+Math.min(heading[1].length+1,6) : 'p');
      for (const part of (heading ? heading[2] : line).split(/(`[^`]+`|\*\*[^*]+\*\*)/)) {
        row.append(part.startsWith('`') && part.endsWith('`') ? h('code',{},part.slice(1,-1)) :
          part.startsWith('**') && part.endsWith('**') ? h('strong',{},part.slice(2,-2)) : document.createTextNode(part));
      }
      div.append(row);
    }
  }
  return div;
}
export function notify(message, error = false) {
  const region = document.querySelector('#notice');
  region.replaceChildren(message ? box('banner '+(error?'error':'success'),h('span',{role:error?'alert':'status'},message),
    h('button',{type:'button','aria-label':'Dismiss message',onclick:()=>region.replaceChildren()},'×')) : '');
}
export function field(label,name,value='',options={}) {
  let node;
  const attrs = {name,'aria-label':label,required:options.required};
  if (options.choices) node = h('select',attrs,options.choices.map(([v,text])=>h('option',{value:v},text)));
  else if (options.area) node = h('textarea',{...attrs,rows:options.rows || 4});
  else node = h('input',{...attrs,type:options.check?'checkbox':'text'});
  if (options.check) node.checked = !!value;
  else node.value = value;
  return h('label',{class:options.check?'checkbox':'field'},options.check ? [node,label] : [label,node]);
}
export function action(ctx, {tool,label,fields=[],args={},success,to,reason,primary=false}) {
  if (!ctx.viewer) return null;
  const disabled = reason || (!ctx.tools.has(tool) && 'Unavailable under the current policy.');
  const button = h('button',{type:'submit',class:primary?'primary':undefined,disabled:!!disabled,title:disabled || undefined},label);
  const form = h('form',{class:fields.length?'editor':'action','aria-label':label},fields,button);
  if (disabled && fields.length) form.append(muted(disabled));
  const version = ctx.version;
  const requestId = crypto.randomUUID();
  let payload;
  let refused;
  form.addEventListener('submit', async event=>{
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (!payload) {
        const values = Object.fromEntries(new FormData(form));
        payload = {...(typeof args === 'function' ? args(values) : args),expected_version:version,request_id:requestId};
      }
      const result = await call(tool,payload);
      await ctx.go(to ? to(result,payload) : location.pathname+location.search,success);
    } catch (error) {
      if (error.code) {
        payload = null;
        if (['permission_denied','no_push_access','blocked_by_maintainer','conversation_locked','reopen_not_allowed','rate_limited'].includes(error.code)) {
          refused = error.message;
          button.title = refused;
        }
      } else if (payload) {
        for (const input of form.querySelectorAll('input,textarea,select')) input.disabled = true;
        if (!form.querySelector('.retry-note')) form.append(h('small',{class:'retry-note'},'Retry to confirm the same change.'));
      }
      notify(error.message,true);
    } finally { button.disabled = !!(disabled || refused); }
  });
  return form;
}
export function disclose(label, form) {
  return form && h('details',{class:'disclose'},h('summary',{class:'button'},label),form);
}
export const role = ctx => ctx.repository?.roles.find(row=>row.account_id === ctx.viewer?.account_id)?.role;
export const canPush = ctx => ['owner','maintainer','collaborator'].includes(role(ctx));
export const blocked = ctx => ctx.repository?.blocked_accounts.includes(ctx.viewer?.account_id) && 'This account is blocked in this repository.';
export const archived = ctx => ctx.repository?.status === 'archived' && 'This repository is archived.';
export const pushReason = ctx => archived(ctx) || blocked(ctx) || (!canPush(ctx) && 'Write access to this repository is required.');
export function tabs(items, current) {
  return h('nav',{class:'tabs','aria-label':'Sections'},items.map(([key,url,text,glyph,total])=>h('a',{href:url,'aria-current':key===current?'page':undefined},icon(glyph),text,total!=null && count(total))));
}
