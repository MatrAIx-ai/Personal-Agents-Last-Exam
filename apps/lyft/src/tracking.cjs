'use strict';
const {getCity}=require('./cities.cjs');
const {decode,locate}=require('../gui/trace.js');
const {join}=require('node:path');
function road(data, from, to) {
  if (!/^osm-(way|node|relation)-[0-9]+$/.test(from)) throw Error('Missing road origin');
  const city=getCity(data.city_id);
  const encoded=require(join(__dirname,'../gui',city.map_path,from+'.json'))[to];
  if (!encoded) throw Error('Missing directed road geometry');
  return decode(encoded);
}
const elapsed=(from,to)=>Math.max(0,(Date.parse(to)-Date.parse(from))/1000);
const since=(trip,status,now)=>elapsed(trip.history.find(h=>h.status===status).at,now);
function position(data,trip,quote,now) {
  if (!trip?.driver_id || !['matched','arriving','arrived','in_progress'].includes(trip.status)) return null;
  let phase, path, fraction, remaining;
  if (trip.status!=='in_progress') {
    const inbound=data.routes.filter(r=>r.destination_id===quote.origin_id)
      .sort((a,b)=>Math.abs(a.baseline_duration_s-quote.pickup_eta_s)-Math.abs(b.baseline_duration_s-quote.pickup_eta_s))[0];
    if (!inbound) return null;
    path=road(data,inbound.origin_id,quote.origin_id);
    remaining=Math.max(0,quote.pickup_eta_s-since(trip,'matched',now));
    fraction=1-remaining/quote.pickup_eta_s;
    phase=remaining ? 'pickup' : 'waiting';
  } else {
    const plan=trip.changes?.at(-1) || quote;
    const seconds=since(trip,'in_progress',now);
    remaining=Math.max(0,plan.duration_s-seconds);
    const first=quote.stop_after_s || 0;
    if (first && seconds<first+quote.stop_wait_s) {
      phase=seconds<first ? 'to_stop' : 'at_stop';
      path=road(data,quote.origin_id,quote.stop_id);
      fraction=Math.min(1,seconds/first);
    } else {
      phase='to_destination';
      path=plan.geometry || road(data,quote.stop_id || quote.origin_id,plan.destination_id);
      const start=plan.leg_start_s ?? (first ? first+quote.stop_wait_s : 0);
      fraction=1-(1-(plan.leg_fraction || 0))*remaining/(plan.duration_s-start);
    }
  }
  const [longitude,latitude]=locate(path,fraction).point;
  return {trip_id:trip.id,phase,path,fraction,longitude,latitude,remaining_s:Math.ceil(remaining)};
}
module.exports={road,position,since};
