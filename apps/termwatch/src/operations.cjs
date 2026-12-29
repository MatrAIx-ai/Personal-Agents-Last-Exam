'use strict';
const {
  active, fail, inverse, key, nextId, people, sameExpiry, termsOf, text, time
} = require('./model.cjs');

// Ignore Latin accents without stripping vowels from other scripts.
const fold = s => s.normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu,'$1').toLowerCase();
const dateWindow = args => {
  const start = args.from ? time(args.from) : -Infinity;
  const end = args.until ? time(args.until) : Infinity;
  if (!(start < end)) fail('invalid_arguments','The end must be later than the start.');
  return row => time(row.at) >= start && time(row.at) < end;
};

function page(rows, {limit = 25, offset = 0}, name) {
  return {[name]:rows.slice(offset,offset+limit), offset, total:rows.length,
    next:offset+limit < rows.length ? offset+limit : null};
}

function index(ctx,d) {
  const names = people(ctx);
  const marks = new Map(d.patrols.map(p => [p.revision, {...p,reviewer:names.get(p.actor)}]));
  const latest = new Map(d.watches.map(w => [w.item,w]));
  const items = new Map(d.items.map(i => {
    const w = latest.get(i.id);
    return [i.id, {id:i.id, name:i.name, watch:active(w,ctx.virtual_now) ? w : null, changes:0}];
  }));
  for (const r of d.revisions) items.get(r.item).changes++;
  const present = r => {
    const i = items.get(r.item);
    return {...r, editor:names.get(r.actor), name:i.name, patrol:marks.get(r.id) || null, watch:i.watch};
  };
  const catalog = [...items.values()].sort((a,b) => a.name.localeCompare(b.name,'en') || a.id.localeCompare(b.id,'en'));
  return {names,marks,items,catalog,present};
}

function feed(d, view, mode, args) {
  const {items,marks,catalog,present} = view;
  const inWindow = dateWindow(args);
  const id = mode === 'history' ? args.id : args.item;
  if (id && !items.has(id)) fail('not_found','Item not found.');
  const watched = mode === 'watchlist';
  const mine = watched ? catalog.filter(i => i.watch) : catalog;
  const actions = watched && args.mode === 'actions';
  const changes = d.revisions.filter(r => (!id || r.item === id) && (!watched || items.get(r.item).watch));
  const result = {catalog:mine, languages:[...new Set(changes.map(r => r.language))].sort()};
  if (actions) {
    const rows = d.watches.filter(w => (!id || id === w.item) && inWindow(w)).reverse();
    return {...result,catalog:catalog.filter(i=>d.watches.some(w=>w.item===i.id)),
      mode:'actions', changes:[], ...page(rows,args,'actions')};
  }
  const rows = changes.filter(r => inWindow(r) &&
    (!args.language || args.language === r.language) &&
    (!args.field || args.field === r.field) &&
    (!args.review || marks.has(r.id) === (args.review === 'patrolled'))).reverse();
  const slice = page(rows,args,'changes');
  Object.assign(result,slice,{changes:slice.changes.map(present)});
  if (watched) Object.assign(result,{actions:[],mode:'changes'});
  if (mode === 'history') {
    result.item = items.get(id);
    result.terms = [...termsOf(d).get(id).values()].map(({language,field,value,latest}) =>
      ({language,field,value,latest}));
  }
  return result;
}

function diff(d, view, id) {
  const r = d.revisions.find(t => t.id === id);
  if (!r) fail('not_found','Revision not found.');
  const sameItem = d.revisions.filter(t => t.item === r.item);
  const pos = sameItem.indexOf(r);
  const last = termsOf(d).get(r.item).get(key(r));
  return {change:view.present(r),current:last.value,latest:last.latest,
    previous:sameItem[pos-1]?.id ?? null, next:sameItem[pos+1]?.id ?? null};
}

function preview(d, view, id) {
  const detail = diff(d,view,id);
  if (detail.latest !== id) fail('superseded','A later revision wrote this term. Review its latest change.');
  return {...detail,inverse:inverse(detail.change)};
}

function write(d, ctx, view, op, args) {
  const at = ctx.virtual_now;
  const actor = d.owner_person_id;
  const id = args.id;
  const receipt = {id, request_id:args.request_id};
  if (op === 'watch' || op === 'unwatch') {
    const item = view.items.get(id);
    if (!item) fail('not_found','Item not found.');
    const expires = op === 'watch' ? args.expires : null;
    if (op === 'unwatch' && !item.watch) fail('not_watched','This item has no active watch.');
    if (op === 'watch') {
      if (expires !== null && !(time(expires) > time(at))) fail('invalid_expiry','Choose a time later than the current clock.');
      if (item.watch && sameExpiry(item.watch.expires,expires)) fail('unchanged','This watch already has that expiry.');
    }
    const action = {id:nextId(d,'watch-',d.watches), at, item:id, account_id:d.account_id, action:op, expires};
    const prior = d.watches.findLast(w => w.item === id);
    if (prior) action.previous_action = prior.id;
    d.watches.push(action);
    return {...receipt,action};
  }
  if (args.confirm !== true) fail('invalid_arguments','Explicit confirmation required.');
  if (op === 'patrol') {
    const {change} = diff(d,view,id);
    if (change.patrol) fail('already_patrolled','This revision has already been marked.');
    const p = {id:nextId(d,'patrol-',d.patrols), at, actor, revision:id};
    d.patrols.push(p);
    return {...receipt,patrol:{...p,reviewer:view.names.get(actor)}};
  }
  if (op === 'undo') {
    const {inverse} = preview(d,view,id);
    if (!args.inverse || Object.keys(inverse).some(k => inverse[k] !== args.inverse[k])) {
      fail('preview_mismatch','The inverse differs from the current preview.');
    }
    if (!text(args.reason)) fail('invalid_arguments','Provide one line explaining the correction.');
    const r = {id:nextId(d,'undo-',d.revisions), ...inverse, at, actor, kind:'undo', target:id, reason:args.reason.trim()};
    d.revisions.push(r);
    return {...receipt,change:view.present(r)};
  }
  fail('invalid_arguments','Unknown action.');
}

function handleTool(ctx, d, name, args) {
  const op = name.slice('termwatch.'.length);
  const allow = ctx.policy.allow;
  if (!name.startsWith('termwatch.') || !allow.includes(name)) fail('permission_denied','Operation unavailable.');
  const view = index(ctx,d);
  const can = k => d.rights.includes(k === 'unwatch' ? 'watch' : k) && allow.includes('termwatch.'+k);
  const permitted = {watch:can('watch'), unwatch:can('unwatch'), patrol:can('patrol'),
    undo:can('undo') && allow.includes('termwatch.preview_undo')};
  const user = {now:ctx.virtual_now, viewer:view.names.get(d.owner_person_id), permitted};
  const read = result => ({data:d, result:{...user,...result}});
  if (op === 'items') {
    let matches = view.catalog;
    if (args.query) {
      const q = fold(args.query.trim());
      const terms = termsOf(d);
      matches = matches.filter(i => /^q\d+$/.test(q) ? i.id.toLowerCase() === q :
        fold(i.name).includes(q) || [...terms.get(i.id).values()].some(t =>
          t.field === 'label' && t.value !== null && fold(t.value).includes(q)));
    }
    return read(page(matches,args,'items'));
  }
  if (['changes','history','watchlist'].includes(op)) return read(feed(d,view,op,args));
  if (op === 'diff') return read(diff(d,view,args.id));
  if (op === 'preview_undo') {
    if (!permitted.undo) fail('permission_denied','This account cannot undo changes.');
    return read(preview(d,view,args.id));
  }
  if (!Object.hasOwn(permitted,op) || !permitted[op]) fail('permission_denied','This account lacks that right.');
  return {data:d, result:write(d,ctx,view,op,args)};
}

module.exports = {handleTool};
