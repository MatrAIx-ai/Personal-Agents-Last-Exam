'use strict';
const rate=require('../data/exchange-rate.json');
const numerator=Number(rate.usd_per_gbp.replace('.',''));
// Both currencies have 100 minor units. Round half up once per unit.
function usdCents(pence){
  if(!Number.isSafeInteger(pence)||pence<0||!Number.isSafeInteger(pence*numerator+5000)){
    throw new RangeError('Invalid source price');
  }
  return Math.floor((pence*numerator+5000)/10000);
}
// Archived input files retain the original observations. Project only the
// monetary fields when exposing this optional catalogue through catalog.get.
function usdObservations(source){
  if(!source)return null;
  const data=structuredClone(source);
  for(const row of [...data.prices,...data.charges]){
    for(const key of Object.keys(row))if(key.endsWith('gbp_pence')){
      row[key.replace('gbp_pence','usd_cents')]=usdCents(row[key]);
      delete row[key];
    }
  }
  return data;
}
module.exports={usdCents,usdObservations};
