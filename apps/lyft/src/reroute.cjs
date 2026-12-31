'use strict';
const d=require('./domain.cjs');
const {road,position,since}=require('./tracking.cjs');
const {locate,lengths}=require('../gui/trace.js');
const {eligibility,productById}=require('../gui/ride-products.js');

// Join the untraveled portion to a stored directed path at an exact shared
// vertex. A route from the old endpoint is the fallback for a dead end.
function splice(data, old, fraction, destination) {
  const path=old.geometry, sums=lengths(path);
  const {next,point}=locate(path,fraction,sums);
  const onward=new Map();
  for(let i=next;i<path.length;i++) if(!onward.has(String(path[i]))) onward.set(String(path[i]),i);
  const tail=road(data,old.destination_id,destination);
  let best={i:path.length-1,tail,meters:sums.at(-1)+lengths(tail).at(-1)};
  for (const r of data.routes) {
    if (r.destination_id!==destination) continue;
    const candidate=road(data,r.origin_id,destination), distances=lengths(candidate);
    for(let j=0;j<candidate.length;j++) {
      const i=onward.get(String(candidate[j]));
      if (i===undefined) continue;
      const meters=sums[i]+distances.at(-1)-distances[j];
      if (meters<best.meters) best={i,tail:candidate.slice(j),meters};
    }
  }
  const geometry=path.slice(0,next).concat([point],path.slice(next,best.i+1),best.tail);
  const distance=lengths(geometry).at(-1);
  const prefix=sums.at(-1)*fraction;
  return {geometry,leg_fraction:distance ? prefix/distance : 0,remaining_m:Math.max(0,distance-prefix)};
}
function preview(data,trip,quote,destination,at) {
  if (trip.status!=='in_progress') d.fail('invalid_transition','Only rides in progress can change destination.');
  const old=d.effective(quote,trip);
  const seconds=since(trip,'in_progress',at);
  if (seconds>=old.duration_s) d.fail('edit_closed','This ride has reached its destination.');
  if ([old.destination_id,quote.origin_id,quote.stop_id].includes(destination))
    d.fail('route_unavailable','Select a different destination from your other stops.');
  const route=d.itinerary(data,{...quote,destination_id:destination});
  const offset=quote.stop_id ? quote.stop_after_s+quote.stop_wait_s : 0;
  const from=quote.stop_id || quote.origin_id;
  let geometry=road(data,from,destination),leg_fraction=0;
  const leg_start_s=Math.max(offset,seconds);
  if(seconds>offset) {
    const current=position(data,trip,quote,at);
    const part=splice(data,{...old,geometry:current.path},current.fraction,destination);
    geometry=part.geometry;
    leg_fraction=part.leg_fraction;
    const first=quote.stop_id ? d.find(data.routes,quote.leg_ids[0]).distance_m : 0;
    const traveled=first+(old.distance_m-first)*current.fraction;
    const speed=route.distance_m/route.baseline_duration_s;
    const left=Math.max(1,Math.ceil(part.remaining_m/speed));
    route.distance_m=Math.round((traveled+part.remaining_m)*10)/10;
    route.duration_s=Math.ceil(seconds+left);
    route.baseline_duration_s=route.duration_s-(quote.stop_wait_s || 0);
  }
  const breakdown=d.fareBreakdown(data.config,route,quote.ride_type);
  const total=breakdown.total_cents+(quote.stop_fee_cents || 0);
  const arrival=d.instant(d.statusTime(trip,'in_progress'),route.duration_s);
  const reason=eligibility(productById(quote.ride_type),total,arrival,quote.constraints,quote.scheduled_pickup_at);
  if(reason) d.fail('constraints_unsatisfied',reason);
  return {at,destination_id:destination,distance_m:route.distance_m,duration_s:route.duration_s,
    leg_start_s,leg_fraction,geometry,estimated_arrival:arrival,fare_cents:breakdown.total_cents,
    total_cents:total,fare_breakdown:breakdown};
}
module.exports={preview};
