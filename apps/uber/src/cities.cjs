'use strict';
const fs = require('node:fs'), path = require('node:path');
const registry = require('../data/cities/registry.json');
const app = path.resolve(__dirname,'..');
function getCity(id='chicago') {
  const city=registry.cities.find(c=>c.id===id);
  if(!city) throw Object.assign(new Error('Unknown city.'),{code:'invalid_city'});
  return city;
}
function publicCity(id='chicago') {
  const c=getCity(id);return {id:c.id,name:c.name,timezone:c.timezone,service_area:c.service_area,map_path:c.map_path,status:c.status,selection_bbox:c.selection_bbox};
}
function citySeed(id='chicago') {
  const c=getCity(id);
  if(c.status!=='ready')throw Object.assign(new Error('This city is not ready for simulation.'),{code:'city_unavailable'});
  return JSON.parse(fs.readFileSync(path.join(app,c.seed_path),'utf8'));
}
module.exports={getCity,publicCity,citySeed,cities:()=>registry.cities.map(c=>publicCity(c.id))};
