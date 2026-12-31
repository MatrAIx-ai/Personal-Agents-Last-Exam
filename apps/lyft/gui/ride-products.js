// Shared by the rider page and the server. Prices and timings are explicit simulator rules.
(function (root) {
  const products = [
    {id:'wait_save', name:'Wait & Save', seats:4, multiplier:84, minutes:11, image:'standard', vehicle:'Toyota Camry', description:'Lower fare, longer wait', immediateOnly:true},
    {id:'standard', name:'Standard', seats:4, multiplier:100, minutes:5, image:'standard', vehicle:'Toyota Camry', description:'Everyday rides'},
    {id:'priority', name:'Priority Pickup', seats:4, multiplier:118, minutes:2, image:'standard', vehicle:'Toyota Camry', description:'Faster pickup', immediateOnly:true},
    {id:'comfort', name:'Extra Comfort', seats:4, multiplier:135, minutes:6, image:'comfort', vehicle:'Lexus ES 350', description:'More room to relax'},
    {id:'xl', name:'XL', seats:6, multiplier:165, minutes:8, image:'xl', vehicle:'Toyota Highlander', description:'Room for your group'},
    {id:'black', name:'Black', seats:4, multiplier:220, minutes:7, image:'black', vehicle:'Mercedes-Benz S550', description:'Premium black car'}
  ];
  function productById(id) {
    const p = products.find(p => p.id === id);
    if (!p) throw Object.assign(new Error('Unknown ride type.'), {code:'invalid_arguments'});
    return p;
  }
  const amount = (base, id) => Math.round(base * productById(id).multiplier / 100);
  const pickupETA = (config, id) => Math.round(config.pickup_eta_s * productById(id).minutes / 5);
  function arrivalTime(config, id, duration, now, schedule) {
    const seconds = duration + (schedule ? 30 : pickupETA(config, id) + 60);
    return new Date(Date.parse(schedule || now) + 1000 * seconds).toISOString();
  }
  function eligibility(product, fare, arrival, constraints = {}, schedule, unavailable = []) {
    if (schedule && product.immediateOnly) return 'On-demand only';
    if (unavailable.includes(product.id)) return 'Unavailable nearby';
    if (product.seats < (constraints.passenger_count || 1)) return 'Not enough seats';
    if (constraints.max_fare_cents !== undefined && fare > constraints.max_fare_cents) return 'Over budget';
    const allowed = {comfort:['comfort','black'], large_vehicle:['xl'], premium:['black']};
    if (constraints.preference && constraints.preference !== 'any' && !allowed[constraints.preference].includes(product.id)) return 'Does not match preference';
    if (constraints.arrive_by && Date.parse(arrival) > Date.parse(constraints.arrive_by)) return 'Estimated arrival is too late';
    return null;
  }
  function canEditPickup(trip, now) {
    return trip.status === 'scheduled' && Date.parse(trip.scheduled_pickup_at) - Date.parse(now) >= 3600000;
  }
  function tipLimit(fare, completed, now) {
    const elapsed = Date.parse(now) - Date.parse(completed);
    return elapsed >= 0 && elapsed <= 30 * 86400000 ? Math.min(5000, fare * 2) : 0;
  }
  // The simulation clock and Infra supply are the only inputs to market pricing.
  const clocks=new Map();
  function marketAt(at, timeZone, limited) {
    if (!clocks.has(timeZone)) clocks.set(timeZone,new Intl.DateTimeFormat('en-US',
      {timeZone,weekday:'short',hour:'numeric',hourCycle:'h23'}));
    const parts=Object.fromEntries(clocks.get(timeZone).formatToParts(new Date(at)).map(p=>[p.type,p.value]));
    const peak=!['Sun','Sat'].includes(parts.weekday) && [7,8,16,17,18].includes(Number(parts.hour));
    limited=Math.min(5,limited); // Saturate once at most one product remains.
    return {peak,limited,percent:(peak?20:0)+5*limited};
  }
  const marketPrice=(fare,market)=>Math.round(fare*(100+(market?.percent || 0))/100);
  const marketLabel=m=>[m.peak?'Peak hours':'',m.limited?'Limited supply':''].filter(Boolean).join(' + ')+' (+'+m.percent+'%)';
  const api = {marketAt,marketPrice,marketLabel,products, productById, amount, pickupETA, arrivalTime, eligibility, canEditPickup, tipLimit};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LyftProducts = api;
})(globalThis);
