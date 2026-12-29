'use strict';
const catalogue=require('./evaluation/catalogue.json');
const publicRateChanged=when=>when.slice(0,10)>=catalogue.price_notice.date;
const effectiveForFictionalRenewals='2026-02-01';
const rate=(code,when,kind='period_started')=>{
 const cutoff=kind==='subscription_started'?catalogue.price_epochs[1].first_window_date:effectiveForFictionalRenewals;
 return catalogue.price_epochs[when.slice(0,10)>=cutoff?1:0].minor_units[code||'individual'];
};
const publicRate=(code,when)=>rate(code,when,'subscription_started');
module.exports={rate,publicRate,publicRateChanged};
