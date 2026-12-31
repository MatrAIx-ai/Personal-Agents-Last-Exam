'use strict';
// Priyanka Raman, Fairmont. Bought a first house in early 2025 and renovates it room by room; often on a deadline.
module.exports={
account_id:'ld-acct-raman',owner:['person-priyanka-raman','Priyanka Raman'],members:[['person-arun-raman','Arun Raman']],home:'S-03',
address:{line1:'67 Coal Run Rd',city:'Fairmont',state:'WV',zip:'26554'},cards:[['pay-raman-amex','American Express','1008',true]],credit:0,since:'2024-12-02',
buys:`
2025-01-05 13:12|p|S-03|Priyanka|LD-TL-13110 LD-TL-13040 LD-TL-13020 LD-TL-13010
2025-01-18 10:30|r|S-03|Priyanka|LD-HW-05120*2 LD-HW-05110*3
2025-02-01 11:16|d|S-03|Priyanka|LD-AP-51211 LD-AP-51311|key=laundry
2025-02-15 15:42|p|S-03|Arun|LD-PT-20115*4:Oat_Milk_OM-031 LD-PT-20510*2 LD-PT-20530*3
2025-03-01 09:47|r|S-03|Priyanka|LD-PT-20540*2 LD-PT-20520
2025-03-22 12:05|p|S-03|Priyanka|LD-FL-62010*14|key=laminate
2025-04-05 10:55|r|S-01|Arun|LD-TL-12110 LD-TL-15010
2025-04-19 16:33|s|S-03|Priyanka|LD-EL-31010 LD-EL-30612
2025-05-03 09:08|r|S-03|Priyanka|LD-OD-70330 LD-OD-70430*4 LD-OD-70410*5
2025-05-17 13:50|p|S-03|Arun|LD-OD-70420|delay
2025-06-07 11:24|d|S-03|Priyanka|LD-OD-70010
2025-06-21 10:39|r|S-03|Arun|LD-OD-70210
2025-07-05 14:58|s|S-03|Priyanka|LD-HC-52012|key=ac
2025-07-19 12:46|p|S-03|Priyanka|LD-EC-33020*4 LD-EC-33010*3
2025-08-09 09:31|r|S-03|Priyanka|LD-PL-41310*2 LD-PL-41110
2025-08-23 17:17|p|S-03|Priyanka|LD-PL-40310|key=bath
2025-09-13 10:21|s|S-03|Arun|LD-HC-52310|backorder
2025-10-04 11:38|r|S-03|Priyanka|LD-ST-80410 LD-ST-80010*3
2025-10-18 13:02|d|S-03|Priyanka|LD-ST-80110|cancel
2025-11-08 09:59|p|S-03|Arun|LD-EC-33410*3 LD-EC-33310
2025-11-29 08:36|s|S-03|Arun|LD-TL-12010|key=saw
2025-12-06 14:14|r|S-01|Priyanka|LD-OD-70510 LD-HC-51210*2
2026-01-03 10:08|p|S-03|Priyanka|LD-HC-51010
2026-01-24 12:53|r|S-03|Arun|LD-PL-41410 LD-PL-40611
2026-02-07 15:29|d|S-03|Priyanka|LD-BM-60110*3 LD-BM-60210*6
2026-02-21 11:01|p|S-03|Arun|LD-BM-60220 LD-PT-20720*2|expire
2026-03-14 09:43|r|S-03|Arun|LD-BM-60220 LD-PT-20410
2026-04-04 13:36|s|S-03|Priyanka|LD-EC-34011|delay
2026-04-25 10:16|p|S-03|Priyanka|LD-FL-62210*6 LD-FL-62220*2|key=tile
2026-05-16 16:09|r|S-03|Priyanka|LD-PT-20711 LD-PL-41103
2026-06-06 12:31|s|S-03|Priyanka|LD-FL-62310|key=rug
2026-06-20 09:14|r|S-03|Arun|LD-OD-70220 LD-OD-70410*3
2026-07-11 11:48|p|S-03|Priyanka|LD-EL-32011
2026-08-01 14:25|r|S-01|Arun|LD-TL-14110
2026-08-22 10:35|s|S-03|Priyanka|LD-HC-52111
2026-09-12 13:19|p|S-03|Arun|LD-TL-14010
2026-10-10 09:29|r|S-03|Priyanka|LD-EL-30551 LD-EL-30553
2026-10-24 15:54|s|S-03|Priyanka|LD-ST-80210|key=pegboard
2026-11-14 10:42|p|S-01|Priyanka|LD-EC-33021*2|by=Arun Raman
2026-11-27 08:21|s|S-03|Priyanka|LD-HC-52210
2026-12-05 12:09|r|S-03|Arun|LD-EC-33110 LD-EL-31310
2026-12-19 14:47|p|S-03|Priyanka|LD-PT-20115*2:Oat_Milk_OM-031 LD-PT-20510
2026-12-29 11:33|d|S-03|Priyanka|LD-AP-51011|key=openFridge
`,
returns:`
2025-07-19 15:05|ac|LD-HC-52012|not_needed|original_payment|S-03|approve
2025-09-06 11:27|bath|LD-PL-40310|wrong_item|store_credit|S-03|approve
2025-12-20 10:13|saw|LD-TL-12010|not_needed|original_payment|S-01|lapse
2026-05-09 09:52|tile|LD-FL-62210|not_needed|original_payment|S-03|approve*2
2026-06-27 12:39|rug|LD-FL-62310|other|store_credit|S-03|reject:The rug shows stains and wear
2026-12-28 09:15|pegboard|LD-ST-80210|not_needed|original_payment|S-03|open
`,
rentals:`
2025-03-20 21:04|RT-TRK-04|2025-03-29 09:00|2025-03-29 13:00|0
2025-04-10 19:36|RT-OFS-03|2025-04-12 09:00|2025-04-14 09:00|0
2025-10-02 12:44|RT-HMR-03|2025-10-04 10:00|2025-10-05 10:00|5
2026-04-29 20:28|RT-TSW-03|2026-05-02 09:00|2026-05-04 09:00|0
2026-09-08 13:07|RT-AER-01|2026-09-12 09:00|2026-09-12 13:00|noshow
2026-12-30 18:11|RT-CPT-03|2027-01-03 10:00|2027-01-04 10:00|0
`,
lists:[['2025-02-10','Downstairs floors','LD-FL-62010*14 LD-FL-62220'],['2026-01-18','Bathroom','LD-FL-62210*8 LD-FL-62220*2 LD-PL-40310 LD-EC-34011'],['2026-10-31','Garage','LD-ST-80110*2 LD-ST-80210 LD-ST-80010*6']]};
