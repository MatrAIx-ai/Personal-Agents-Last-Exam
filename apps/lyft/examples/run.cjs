'use strict';
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const {nextAction} = require('../scripts/demo-driver.cjs');
const f = fixture();
const [a,b] = f.data.locations;
const route = {origin_id:a.id, destination_id:b.id};
const options = f.call('lyft.rides.options', route).items;
const cheap = options.filter(o => o.eligible).sort((x,y) => x.fare_cents - y.fare_cents)[0];
const {quote} = f.call('lyft.quotes.create', {...route, ride_type:cheap.ride_type});
f.call('lyft.rides.request', {quote_id:quote.id});
for (let step=0; step<6; step++) {
  const action = nextAction({...f.snapshot(), epoch:1}, 'completed');
  if (!action) break;
  f.event(action.args.event);
}
assert.equal(f.data.trips[0].status,'completed');
assert.equal(f.data.receipts[0].amount_cents, cheap.fare_cents);
console.log(cheap.name, f.data.receipts[0].amount_cents, 'cents');
