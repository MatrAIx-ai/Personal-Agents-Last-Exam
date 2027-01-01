'use strict';
// The ten cities of the v3 catalogue (plans/visitwise-v3-plan.md, "Contract"). `place` is the city's Census place
// GEOID: an office is in the city when its map point lies inside that place's TIGER/Line boundary. `home_zip` is the
// ZIP a metro opens on; `core` are the counties whose ZIP codes data/zcta.json files under the metro. `pad` widens the
// base map's frame around the city, in degrees.
const METROS = [
  {id: 'nyc', name: 'New York City', short: 'New York', state: 'NY', tz: 'America/New_York', place: '3651000', home_zip: '10003', core: ['36005', '36047', '36061', '36081', '36085'], pad: 0.02},
  {id: 'la', name: 'Los Angeles', short: 'Los Angeles', state: 'CA', tz: 'America/Los_Angeles', place: '0644000', home_zip: '90034', core: ['06037'], pad: 0.03},
  {id: 'chicago', name: 'Chicago', short: 'Chicago', state: 'IL', tz: 'America/Chicago', place: '1714000', home_zip: '60614', core: ['17031'], pad: 0.03},
  {id: 'houston', name: 'Houston', short: 'Houston', state: 'TX', tz: 'America/Chicago', place: '4835000', home_zip: '77098', core: ['48201'], pad: 0.02},
  {id: 'phoenix', name: 'Phoenix', short: 'Phoenix', state: 'AZ', tz: 'America/Phoenix', place: '0455000', home_zip: '85016', core: ['04013'], pad: 0.03},
  {id: 'philadelphia', name: 'Philadelphia', short: 'Philadelphia', state: 'PA', tz: 'America/New_York', place: '4260000', home_zip: '19103', core: ['42101'], pad: 0.03},
  {id: 'san-antonio', name: 'San Antonio', short: 'San Antonio', state: 'TX', tz: 'America/Chicago', place: '4865000', home_zip: '78212', core: ['48029'], pad: 0.03},
  {id: 'san-diego', name: 'San Diego', short: 'San Diego', state: 'CA', tz: 'America/Los_Angeles', place: '0666000', home_zip: '92103', core: ['06073'], pad: 0.03},
  {id: 'dallas', name: 'Dallas', short: 'Dallas', state: 'TX', tz: 'America/Chicago', place: '4819000', home_zip: '75204', core: ['48113'], pad: 0.03},
  {id: 'san-jose', name: 'San Jose', short: 'San Jose', state: 'CA', tz: 'America/Los_Angeles', place: '0668000', home_zip: '95112', core: ['06085'], pad: 0.03}
];
const BY_ID = new Map(METROS.map(m => [m.id, m]));
module.exports = {METROS, metro: id => BY_ID.get(id) || null};
