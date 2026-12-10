'use strict';
const observations = require('./observations.json');
const destinations = ['CA','MX','FR','DE','JP','KR'];
const country = {CA:'Canada',MX:'Mexico',FR:'France',DE:'Germany',JP:'Japan',KR:'South Korea'};
const months = Object.keys(observations).sort();
// No look-ahead. The initial January 2025 bill alone uses that month's first
// tariff as a proxy for the period before the first archived price.
function available(now) {
  const result={};
  for(const month of months){
    if(month>now.slice(0,7))break;
    const entries=Object.entries(observations[month]).filter(([,v])=>Date.parse(v.observed_at)<=Date.parse(now));
    if(entries.length)result[month]=Object.fromEntries(entries);
  }
  return result;
}
function latest(kind,now) {
  return months.slice().reverse().map(m=>observations[m][kind]).find(x=>Date.parse(x.observed_at)<=Date.parse(now));
}
function plansAt(now){
  const tariffs=(latest('plans',now)||observations[months[0]].plans).records;
  const places=(latest('rates',now)||observations[months[0]].rates).records.destinations;
  return ['global','family','basic'].filter(id=>tariffs[id]).map(id=>{
    const row=tariffs[id];
    // The benchmark pools the published high-speed amount. Family reserves
    // a small separate roaming bucket for exercising the pass allocator.
    return {id, price:row.cents[2],prices:row.cents,domestic_mb:row.data_gb*1000,
      hotspot_mb:(row.hotspot_gb??row.data_gb)*1000,
      roaming_mb:id==='global'?50000:id==='family'?500:0,
      coverage:(id==='global'?destinations:id==='family'?['CA','MX']:[]).filter(c=>places.includes(country[c]))};
  });
}
function catalog(now,month){
  const history=available(now),keys=Object.keys(history);
  if(month&&!history[month])throw Object.assign(Error('Choose an available month.'),{code:'invalid_arguments'});
  const selected=month||keys.at(-1);
  return {plans:plansAt(now),products,months:keys,selected,observations:history[selected]||{}};
}
// No Fi pass is sold. These two add-ons belong to the approved simulation.
const products = [
  {id:'regional', price:1200, days:3, data_mb:1500, coverage:['CA','MX','FR','DE']},
  {id:'world', price:2800, days:7, data_mb:5000, coverage:destinations}
];
module.exports = {plansAt, catalog, available, products, destinations};
