'use strict';
// The towns, ZIP codes and map images are real; the stores, street addresses and phone numbers are invented.
const h=(a,b,c,d)=>({monday_saturday:{open:a,close:b},sunday:{open:c,close:d}});
const s=(store_id,name,line1,city,state,zip,time_zone,lat,lon,phone,hours)=>({store_id,name,address:{line1,city,state,zip},phone,time_zone,location:{lat,lon},map:`img/maps/${store_id}.jpg`,hours,pickup_cutoff:'18:00',hold_days:5,tax_rate_bp:625,delivery_fee_cents:7900});
module.exports=[
s('S-01','Riverside','88 Mill St','Fairmont','WV','26554','America/New_York',39.4850,-80.1425,'(304) 555-0101',h('06:00','21:00','08:00','19:00')),
s('S-03','Eastgate','1200 Harbor Rd','Fairmont','WV','26554','America/New_York',39.4720,-80.1150,'(304) 555-0103',h('06:00','22:00','08:00','20:00')),
s('S-07','Westbrook','415 Canal Ave','Cedar Falls','IA','50613','America/Chicago',42.5278,-92.4455,'(319) 555-0107',h('06:00','21:00','08:00','19:00')),
s('S-09','Northfield','9 Quarry Ln','Cedar Falls','IA','50613','America/Chicago',42.5480,-92.4530,'(319) 555-0109',h('06:00','22:00','08:00','20:00'))];
