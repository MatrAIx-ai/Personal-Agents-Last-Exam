'use strict';
// Denise Kowalski, Cedar Falls, and adult son Marcus, who does the heavy work. An older farmhouse and a big garden.
module.exports={
account_id:'ld-acct-kowalski',owner:['person-denise-kowalski','Denise Kowalski'],members:[['person-marcus-kowalski','Marcus Kowalski']],home:'S-07',
address:{line1:'1830 Prairie Dell Rd',city:'Cedar Falls',state:'IA',zip:'50613'},cards:[['pay-kowalski-visa','Visa','6620',true],['pay-kowalski-disc','Discover','3381',false]],credit:1250,since:'2018-09-08',
buys:`
2025-01-14 09:35|r|S-07|Denise|LD-HC-51210*5 LD-EC-33310
2025-01-28 13:20|s|S-07|Denise|LD-AP-50604*2
2025-02-11 10:48|r|S-07|Marcus|LD-PL-41510 LD-PL-41210*3
2025-02-25 11:57|p|S-07|Denise|LD-EL-30551*2
2025-03-11 14:26|r|S-07|Denise|LD-OD-70420 LD-OD-70330
2025-03-25 09:12|p|S-07|Denise|LD-OD-70410*8|by=Marcus Kowalski
2025-04-08 10:41|r|S-07|Denise|LD-OD-70430*6 LD-OD-70410*4
2025-04-22 15:33|d|S-07|Denise|LD-OD-70340
2025-05-06 09:27|r|S-07|Denise|LD-OD-70210*2 LD-OD-70220
2025-05-20 12:14|s|S-07|Denise|LD-TL-15021*2|key=gloves
2025-06-03 08:49|p|S-07|Marcus|LD-TL-15010 LD-TL-11960*2
2025-06-10 16:02|d|S-07|Denise|LD-PT-20300*2:Prairie_Linen_PL-114|key=exterior
2025-06-24 11:36|r|S-07|Marcus|LD-PT-20520*3 LD-PT-20530*2
2025-07-08 10:19|p|S-09|Marcus|LD-TL-14011
2025-07-22 13:44|r|S-07|Denise|LD-HC-51110*2
2025-08-05 09:58|s|S-07|Denise|LD-HC-52110|delay
2025-08-26 14:51|r|S-07|Denise|LD-PL-41102*3
2025-09-09 10:07|p|S-07|Denise|LD-OD-70320*2 LD-OD-70310
2025-09-23 12:32|r|S-09|Marcus|LD-HW-06110*4 LD-HW-06111*4
2025-10-07 09:16|p|S-07|Denise|LD-EC-33411*2 LD-EC-33410
2025-10-21 11:23|s|S-07|Denise|LD-HC-51010|key=heater
2025-11-04 13:40|r|S-07|Denise|LD-HC-51210*4 LD-OD-70510
2025-11-25 10:52|p|S-07|Denise|LD-PL-40410|cancel
2025-12-09 15:11|r|S-07|Denise|LD-EL-31310 LD-EC-33310*2
2026-01-06 09:39|s|S-07|Denise|LD-AP-50604*2
2026-01-20 12:28|d|S-07|Denise|LD-PL-42010|key=waterHeater
2026-02-03 10:34|r|S-07|Marcus|LD-PL-41310*2 LD-PL-41110*2
2026-02-24 14:07|p|S-07|Denise|LD-ST-80010*6
2026-03-10 09:21|r|S-07|Denise|LD-OD-70420*2
2026-03-31 11:45|d|S-07|Denise|LD-PT-20301*1:Oyster_Shell_OS-044|key=paint5
2026-04-14 10:13|r|S-07|Denise|LD-OD-70410*10 LD-OD-70430*2
2026-04-28 13:58|p|S-07|Marcus|LD-OD-70110|key=blower
2026-05-12 09:46|s|S-07|Denise|LD-OD-70330 LD-OD-70220|backorder
2026-06-02 12:03|r|S-07|Denise|LD-PT-20810
2026-06-16 10:25|p|S-09|Marcus|LD-TL-11802
2026-07-07 15:20|d|S-07|Denise|LD-OD-70610|key=grill
2026-07-28 09:53|r|S-07|Denise|LD-TL-15020*2
2026-08-18 11:14|p|S-07|Denise|LD-HW-05210*3|expire
2026-09-08 13:29|r|S-07|Marcus|LD-HW-05210*3 LD-HW-06310*4
2026-09-22 10:58|s|S-07|Denise|LD-EL-30640*2
2026-10-13 09:32|p|S-07|Denise|LD-ST-80510
2026-10-27 14:44|r|S-07|Denise|LD-EC-33310 LD-HC-51210*3
2026-11-10 10:01|s|S-07|Denise|LD-AP-50604*2|delay
2026-11-24 12:37|p|S-07|Denise|LD-OD-70510 LD-FL-62320|by=Marcus Kowalski
2026-12-08 09:24|r|S-07|Denise|LD-EL-30552*2
2026-12-22 11:55|p|S-07|Marcus|LD-HW-05121
2026-12-30 16:18|p|S-07|Denise|LD-AP-50380 LD-EC-33310|key=openPickup,uncollected
`,
returns:`
2025-05-31 10:32|gloves|LD-TL-15021|wrong_item|store_credit|S-07|approve
2025-11-12 09:48|heater|LD-HC-51010|defective|original_payment|S-07|approve
2026-05-26 14:16|blower|LD-OD-70110|defective|original_payment|S-09|approve
2026-08-04 11:03|grill|LD-OD-70610|not_needed|original_payment|S-07|lapse
`,
rentals:`
2025-04-24 18:52|RT-TIL-07|2025-04-26 09:00|2025-04-27 09:00|0
2025-06-05 19:41|RT-SND-07|2025-06-07 09:00|2025-06-08 09:00|0|id=RT-0412
2025-09-18 12:26|RT-AER-07|2025-09-20 09:00|2025-09-20 13:00|0
2026-01-22 20:09|RT-GEN-07|2026-01-24 09:00|2026-01-26 09:00|3
2026-04-23 17:55|RT-TIL-08|2026-04-25 09:00|2026-04-26 09:00|0
2026-06-11 13:38|RT-PWS-09|2026-06-13 10:00|2026-06-13 14:00|cancel
2026-12-30 09:05|RT-HMR-07|2026-12-30 10:00|2027-01-02 10:00|0
`,
lists:[['2025-03-02','Garden 2025','LD-OD-70410*12 LD-OD-70430*6 LD-OD-70420'],['2026-02-15','Front porch','LD-PT-20301*2 LD-PT-20520*2 LD-PT-20530'],['2026-12-13','Den floor','LD-PT-20810*2 LD-TL-11960*4']]};
