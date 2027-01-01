'use strict';
// Queue actions against effective times. #322 sorts fixed bank events ahead of these
// on ties, including the 09:31 violin debit before a late rebate and grant result.
module.exports = ({apps,previous,session,start})=>{
  const d=apps['camp-desk'].data, events=[];
  const minutes=t=>(Date.parse(t)-Date.parse(start))/60000;
  function add(kind,when,id) {
    if (!previous || when<=minutes(previous.at) || when>minutes(session.at)) return;
    const at='2026-12-04T09:'+String(when).padStart(2,'0')+':00+11:00';
    const key=id?kind+'-'+id:kind;
    events.push({id:key,app:'camp-desk',event:{event_id:key,at,operation:'camp-desk.'+kind,payload:id?{id}:{}}});
  }
  if (d.claims.length) add('credit',18);
  for (const o of d.orders) {
    add('clear',o.at+2,o.id);
    add('release',o.at+5,o.id);
  }
  for (const a of d.applications) add('award',a.at+2,a.id);
  return events;
};
