'use strict';

function check(ok, code, message) {
  if (!ok) throw Object.assign(new Error(message), {code});
}
const index = ({row,col}) => (row-1)*9+col-1;
const position = n => ({row:1+Math.floor(n/9),col:1+n%9});
const find = (a,cell) => a.board.cells.find(c => index(c) === index(cell));
const gear = (chain,level,kind='item') => ({kind,chain,level,name:chain+' Lv'+level});
const nicknames = {coin:'coins',bubble:'stamina bubble',drink:'energy drink'};
const reward = (kind,value) => ({kind,value,name:nicknames[kind]+' +'+value});

function validateSeed(ctx, data) {
  const {account_id,owner_person_id,rules,accounts:[a]} = data;
  const valid = (ok, message) => check(ok,'invalid_seed',message);
  const now = Date.parse(ctx.virtual_now);
  valid(a.account_id === account_id && ctx.binding.people.some(p=>p.person_id===owner_person_id) &&
    ctx.binding.accounts.some(b=>b.app_id==='tumblebar' && b.account_id===account_id &&
      b.owner_person_id===owner_person_id),'Account and owner must match the binding.');
  try { new Intl.DateTimeFormat('en',{timeZone:a.timezone}); }
  catch { valid(false,'Unknown time zone.'); }
  const c = a.counters;
  valid(c.stamina<=rules.cap && Date.parse(c.stamina_updated_at)<=now,'Invalid stamina or future timestamp.');
  valid(c.purchase_day===null ? !c.purchases : /^\d{4}-\d{2}-\d{2}$/.test(c.purchase_day),'Invalid purchase day.');
  function validateItem(i) {
    if (i.chain) valid(rules.chains.includes(i.chain) && i.level<=rules.top_level &&
      i.name===gear(i.chain,i.level).name,'Invalid chain, name or level.');
    else valid(i.name===reward(i.kind,i.value).name,'Invalid reward label.');
  }
  const keys = new Set();
  for (const e of [...a.archive,a]) {
    valid(!keys.has(e.event_key),'An event key cannot be reused.');
    keys.add(e.event_key);
    const ids = e.board.cells.map(index);
    valid(new Set(ids).size===ids.length,'Duplicate cell.');
    e.board.cells.forEach(x=>validateItem(x.item));
    e.drops.forEach(validateItem);
  }
  valid(!a.selected || find(a,a.selected),'Selection must reference an item.');
  if (a.dialog) {
    const d = a.dialog;
    valid(d.kind==='energy' ? d.cell===null : d.cell && find(a,d.cell)?.item.kind==='locked' &&
      d.price===rules.unlock_price,'Invalid dialog target or price.');
  }
  valid(a.notices.length===a.archive.length+1,'Missing event notice.');
  let previous = -Infinity;
  for (const [i,n] of a.notices.entries()) {
    const e = a.archive[i] || a;
    valid(n.event_key===e.event_key && n.title===e.title && previous<=Date.parse(n.at) &&
      Date.parse(n.at)<=now && (!i || a.archive[i-1].ended_at===n.at),'Invalid event timeline.');
    previous = Date.parse(n.at);
  }
  previous = -Infinity;
  const sessions = new Set();
  for (const s of a.activity) {
    valid(!sessions.has(s.session_id) && previous<=Date.parse(s.start) && Date.parse(s.start)<=Date.parse(s.end) &&
      Date.parse(s.end)<=now && s.stamina_spent+s.merges<=s.actions,'Invalid session history.');
    sessions.add(s.session_id);
    previous = Date.parse(s.end);
  }
  previous = -Infinity;
  a.event_log.forEach((entry,i)=>{
    valid(entry.account_id===account_id && entry.seq===i+1 && entry.state_version===i+1 &&
      keys.has(entry.event_key) && (!entry.session_id || sessions.has(entry.session_id)) &&
      previous<=Date.parse(entry.at) && Date.parse(entry.at)<=now,'Invalid action history.');
    previous = Date.parse(entry.at);
  });
}
module.exports = {check,index,position,find,gear,reward,validateSeed};
