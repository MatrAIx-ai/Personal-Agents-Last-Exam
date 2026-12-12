'use strict';
const catalogue=require('./evaluation/catalogue.json');
const effectiveForFictionalRenewals='2026-02-01';
const rate=(code,when)=>catalogue.price_epochs[when.slice(0,10)>=effectiveForFictionalRenewals?1:0].minor_units[code||'individual'];
module.exports={rate};
