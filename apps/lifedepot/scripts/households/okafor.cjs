'use strict';
// Maya Okafor and Jordan Lee, Fairmont. A rented-out duplex, a kitchen refresh and a lot of repainting.
// at | how (r receipt, p pickup, s ship, d delivery) | store | buyer | SKU*qty … | options
module.exports={
account_id:'ld-acct-okafor',owner:['person-maya-okafor','Maya Okafor'],members:[['person-jordan-lee','Jordan Lee']],home:'S-03',
address:{line1:'214 Birchmont Ave',city:'Fairmont',state:'WV',zip:'26554'},cards:[['pay-okafor-visa','Visa','4417',true],['pay-okafor-mc','Mastercard','9035',false]],credit:0,since:'2021-04-17',
buys:`
2025-01-11 10:22|r|S-03|Maya|LD-EC-33411 LD-EC-33310
2025-01-25 14:05|p|S-03|Jordan|LD-TL-13010 LD-TL-13020 LD-HW-06010*2
2025-02-08 11:40|s|S-03|Maya|LD-AP-50602
2025-02-22 09:51|r|S-01|Jordan|LD-PT-20720 LD-PT-20530
2025-03-08 16:12|p|S-03|Jordan|LD-PT-20115*2:Linen_White_LW-108 LD-PT-20510
2025-03-29 10:33|r|S-03|Maya|LD-PL-41102*2 LD-PL-41110
2025-04-12 12:18|d|S-03|Maya|LD-AP-51111|key=dishwasher
2025-04-26 09:20|r|S-03|Jordan|LD-OD-70310 LD-OD-70410*4
2025-05-10 13:47|p|S-03|Maya|LD-OD-70210 LD-OD-70220|key=hose
2025-05-24 08:58|r|S-01|Maya|LD-EL-30551
2025-06-14 15:26|s|S-03|Jordan|LD-TL-15020 LD-TL-15010*2|delay
2025-06-28 11:09|p|S-03|Maya|LD-EC-33110|key=cord
2025-07-12 10:02|r|S-03|Maya|LD-HC-51110
2025-07-26 17:35|p|S-03|Jordan|LD-TL-13030|expire
2025-08-02 10:14|r|S-01|Maya|LD-HW-04417*2|id=R-S01-5521
2025-08-16 09:44|p|S-03|Jordan|LD-HW-04610*2 LD-HW-04710*2
2025-09-06 13:31|r|S-03|Jordan|LD-PT-20410 LD-PT-20540
2025-09-27 10:50|p|S-03|Maya|LD-AP-50601
2025-10-11 14:22|s|S-03|Maya|LD-HC-51210*4 LD-PL-41410
2025-10-25 09:36|r|S-03|Jordan|LD-OD-70320
2025-11-15 11:27|s|S-03|Maya|LD-EL-30612*2 LD-EL-30640|cancel
2025-11-28 08:12|p|S-03|Jordan|LD-TL-11805 LD-TL-11810|by=Maya Okafor
2025-12-13 15:03|r|S-03|Maya|LD-OD-70510 LD-EC-33120
2025-12-20 12:40|p|S-03|Maya|LD-AP-50602
2026-01-10 10:28|p|S-03|Jordan|LD-PL-40410|key=shower
2026-01-31 16:45|r|S-01|Jordan|LD-PT-20711 LD-PL-41103
2026-02-14 09:55|s|S-03|Maya|LD-EL-30552*2
2026-03-07 11:32|p|S-03|Maya|LD-EL-31110*2|key=pendant
2026-03-28 13:15|r|S-03|Jordan|LD-PT-20530 LD-PT-20520*2
2026-04-18 10:06|p|S-03|Jordan|LD-OD-70410*6 LD-OD-70430*3
2026-05-09 14:37|p|S-03|Maya|LD-PT-20114*3:Harbor_Fog_HF-212|id=LD-O-0734
2026-05-23 09:42|r|S-03|Jordan|LD-PT-20510
2026-06-13 12:20|s|S-03|Maya|LD-AP-50601|backorder
2026-06-27 10:11|r|S-01|Maya|LD-EL-30615*2
2026-07-18 16:28|d|S-03|Jordan|LD-OD-70340|key=barrow
2026-08-15 11:52|p|S-03|Jordan|LD-TL-11944|id=LD-O-0877,by=Jordan Lee
2026-09-05 09:33|r|S-03|Jordan|LD-TL-11960*2
2026-09-19 13:09|p|S-01|Maya|LD-HW-05120 LD-HW-05110
2026-10-03 10:47|r|S-01|Maya|LD-AP-50601|id=R-S01-6102
2026-10-20 12:15|p|S-03|Maya|LD-TL-11930|id=LD-O-0921,ready=2,collect=29
2026-11-07 09:26|r|S-03|Maya|LD-EC-33310 LD-EC-33410*2
2026-11-14 15:40|s|S-03|Maya|LD-AP-50380
2026-11-17 18:05|p|S-03|Maya|LD-HC-51210*3|key=weather
2026-11-28 10:19|r|S-03|Jordan|LD-ST-80010*4
2026-12-12 13:24|p|S-03|Jordan|LD-OD-70510 LD-TL-13040
2026-12-28 17:12|s|S-03|Maya|LD-EL-30551*2|key=openShip
2026-12-31 10:30|p|S-03|Maya|LD-HW-06210*2 LD-HW-04420*2|key=openPickup
`,
returns:`
2025-05-17 12:10|hose|LD-OD-70220|defective|original_payment|S-03|approve
2025-07-05 10:44|cord|LD-EC-33110|not_needed|store_credit|S-03|approve
2026-01-17 11:20|shower|LD-PL-40410|wrong_item|original_payment|S-01|approve
2026-03-21 09:18|pendant|LD-EL-31110|defective|original_payment|S-03|reject:The glass shade was broken after installation
`,
rentals:`
2025-03-14 18:20|RT-CPT-03|2025-03-15 09:00|2025-03-16 09:00|0
2025-08-29 12:02|RT-PWS-03|2025-08-30 08:00|2025-08-30 12:00|2.5
2026-04-02 20:15|RT-TRK-03|2026-04-04 10:00|2026-04-04 14:00|0
2026-10-08 17:31|RT-LDR-03|2026-10-10 09:00|2026-10-11 09:00|cancel
2026-12-30 19:20|RT-VAN-03|2027-01-09 09:00|2027-01-09 13:00|0
`,
lists:[['2025-08-10','Kitchen cabinets','LD-HW-04417*6 LD-HW-04420*6 LD-HW-04710*8'],['2026-04-25','Living room repaint','LD-PT-20114*3 LD-PT-20530*2 LD-PT-20510 LD-PT-20540'],['2026-11-16','Winter prep','LD-HC-51210*4 LD-OD-70510 LD-EC-33310']]};
