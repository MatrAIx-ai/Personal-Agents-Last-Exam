'use strict';
// ZIP centroids and distances. The seed's metro.zips table is authoritative for its slice; data/zcta.json (Census
// Gazetteer, package data) covers every other Los Angeles County ZIP. Distances are great-circle miles.
const {fail} = require('./common.cjs');

const EARTH_MILES = 3958.7613;
const rad = x => x * Math.PI / 180;
function miles(a, b) {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}
function centroid(ix, zip) {
  const row = ix.zips.get(zip) || ix.pkg.zcta.get(zip);
  if (!row) fail('not_found', 'The ZIP code ' + zip + ' is not in Los Angeles County.');
  return row;
}
module.exports = {miles, centroid, EARTH_MILES};
