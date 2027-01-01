'use strict';
// Puget Sound marine salmon seasons, Marine Areas 5-13, from the Washington Sport
// Fishing Rules editions 2024-25, 2025-26 and 2026-27 (the same printed pages in each:
// Area 5 p. 116, 6 p. 118, 7 p. 120, 8-1 and 8-2 p. 121, 9 p. 123, 10 p. 124, 11 p. 127,
// 12 p. 129, 13 p. 131). Encoded by hand from the salmon tables, one line per season row.
//
// Line: edition | area | part | season | rule. Part is empty for "Entire Area"; a named
// part is a zone (pier, bay, preserve) or, when its name starts with a direction, a
// division of the area. Seasons are MM-DD:MM-DD inside the edition (July 1 to June 30;
// a season that runs past June 30 wraps to the edition's first months), YR for the
// whole edition, or full dates; "@12:00" ends a season at noon on its last day.
// Rule words: X closed; L2 daily limit 2 salmon; +P2 two additional pink; C1 no more
// than 1 Chinook; M22 Chinook min. size 22 in.; R:a,b release; W:a,b release wild (keep
// marked fish only); H:coho hatchery coho only, release other salmon; CR catch and
// release; D:3,4,5,6 those weekdays only (0 = Sunday); WK:5-00:00/1-12:00 a weekly
// window (Friday 00:00 to Monday noon); ODD odd days of the month only.
const PAGES = {'5': '116', '6': '118', '7': '120', '8-1': '121', '8-2': '121', '9': '123', '10': '124', '11': '127', '12': '129', '13': '131'};
const W6 = 'Waters west of the Ediz Hook buoy line', E6 = 'Waters east of the Ediz Hook buoy line', PA = 'Port Angeles Harbor and Discovery Bay';
const N12 = 'Waters north of Ayock Point', S12 = 'Waters south of Ayock Point', HOOD = 'Hoodsport hatchery zone (Finch Creek)';
const ROWS = `
24|5||07-01:08-15|M22 L2 C1 R:chum,sockeye W:coho,chinook
24|5||08-16:09-26|L2 R:chinook,chum,sockeye W:coho
24|5||09-27:10-15|L2 R:chinook,chum,sockeye
24|5||04-01:04-30|M22 L2 C1 R:coho,chum,sockeye W:chinook
24|5|Kydaka Point Area|04-01:04-30|M22 L2 C1 R:coho,chum,sockeye W:chinook
25|5||07-01:08-15|M22 L2 C1 +P2 R:chum,sockeye W:coho,chinook
25|5||08-16:09-26|L2 +P2 R:chinook,chum,sockeye W:coho
25|5||09-27:10-09|L2 R:chinook,chum,sockeye
25|5|Kydaka Point Area|08-16:09-26|L2 +P2 R:chinook,chum,sockeye W:coho
25|5|Kydaka Point Area|09-27:10-09|L2 R:chinook,chum,sockeye
26|5||07-01:07-31|ODD M22 L2 C1 R:chum,sockeye W:coho,chinook
26|5||08-01:09-24|L2 R:chinook,chum,sockeye W:coho
26|5||09-25:10-15|L2 R:chinook,chum,sockeye
26|5||04-09:04-30|M22 L2 R:chum,sockeye,coho W:chinook
26|5|Kydaka Point Area|08-16:09-24|L2 R:chinook,chum,sockeye W:coho
26|5|Kydaka Point Area|09-25:10-15|L2 R:chinook,chum,sockeye
26|5|Kydaka Point Area|04-09:04-30|M22 L2 R:chum,sockeye,coho W:chinook
24|6|${W6}|07-01:08-15|M22 L2 R:chum,sockeye W:coho,chinook
24|6|${W6}|08-16:09-26|L2 R:chinook,chum,sockeye W:coho
24|6|${W6}|09-27:10-15|L2 R:chinook,sockeye,chum
24|6|Freshwater Bay|YR|X
24|6|${PA}|08-16:09-26|L2 R:chinook,chum,sockeye W:coho
24|6|${PA}|09-27:10-15|L2 R:chinook,sockeye,chum
24|6|${E6}|07-01:09-26|L2 R:chinook,chum,sockeye W:coho
24|6|${E6}|09-27:10-15|L2 R:chinook,sockeye,chum
24|6|Dungeness Bay|10-01:10-31|L2 H:coho
25|6|${W6}|07-01:08-15|M22 L2 C1 +P2 R:chum,sockeye W:coho,chinook
25|6|${W6}|08-16:09-26|L2 +P2 R:chinook,chum,sockeye W:coho
25|6|${W6}|09-27:10-15|L2 R:chinook,sockeye,chum
25|6|Freshwater Bay|YR|X
25|6|${PA}|08-16:09-26|L2 +P2 R:chinook,chum,sockeye W:coho
25|6|${PA}|09-27:10-15|L2 R:chinook,sockeye,chum
25|6|Snow and Salmon Creek Mouth Area|YR|X
25|6|${E6}|07-01:09-26|L2 +P2 R:chinook,chum,sockeye W:coho
25|6|${E6}|09-27:10-15|L2 R:chinook,sockeye,chum
25|6|Dungeness Bay|10-01:10-31|L2 H:coho
26|6|${W6}|07-01:08-15|M22 L2 R:chum,sockeye W:coho,chinook
26|6|${W6}|08-16:09-24|L2 R:chinook,chum,sockeye W:coho
26|6|${W6}|09-25:10-15|L2 R:chinook,sockeye,chum
26|6|Freshwater Bay|YR|X
26|6|${PA}|08-16:09-24|L2 R:chinook,chum,sockeye W:coho
26|6|${PA}|09-25:10-15|L2 R:chinook,sockeye,chum
26|6|Snow and Salmon Creek Mouth Area|YR|X
26|6|${E6}|07-01:09-24|L2 R:chinook,chum,sockeye W:coho
26|6|${E6}|09-25:10-15|L2 R:chinook,sockeye,chum
26|6|Dungeness Bay|10-01:10-31|L2 H:coho
24|7||07-18:07-20|M22 L2 C1 R:chum,sockeye W:coho,chinook
24|7||08-01:08-31|L2 R:chinook,chum,sockeye W:coho
24|7||09-01:09-29|L2 R:chinook,sockeye,chum
25|7||07-17:07-19|M22 L2 C1 +P2 R:chum,sockeye W:coho,chinook
25|7||08-01:09-06|L2 +P2 R:chinook,chum,sockeye W:coho
25|7||09-07:09-30|L2 +P2 R:chinook,sockeye,chum
26|7||07-16:07-18|M22 L2 C1 R:chum,sockeye W:coho,chinook
26|7||08-01:08-31|L2 R:chinook,chum,sockeye W:coho
26|7||09-01:09-30|L2 R:chinook,sockeye,chum
24|7|Bellingham Bay|08-16:09-30|M22 L4
25|7|Bellingham Bay|08-16:09-30|M22 L4
26|7|Bellingham Bay|08-01:09-30|M22 L3
26|7|Hale Pass|09-01:09-30|M22 L3
24|8-1||08-01:10-13|L2 R:chinook,chum
25|8-1||08-16:09-30|L2 +P2 R:chinook,chum
25|8-1||10-01:10-12|L2 R:chinook,chum
26|8-1||08-01:10-11|L2 R:chinook,chum
24|8-2||08-01:09-24|L2 R:chinook,chum
24|8-2|Tulalip Terminal Area|2024-05-24:2024-09-02|WK:5-00:00/1-12:00 M22 L2 R:chum
24|8-2|Tulalip Terminal Area|09-07:09-22|D:6,0 M22 L2 R:chum
25|8-2||08-01:09-24|L2 R:chinook,chum,pink
25|8-2|Tulalip Terminal Area|2025-05-23:2025-09-01|WK:5-00:00/1-12:00 M22 L2 R:chum,pink
25|8-2|Tulalip Terminal Area|09-06:09-21|D:6,0 M22 L2 R:chum,pink
26|8-2||08-01:09-25|L2 R:chinook,chum
26|8-2|Tulalip Terminal Area|2026-05-22:2026-09-07|D:5,6 M22 L1 R:coho,chum W:chinook
26|8-2|Tulalip Terminal Area|09-12:09-20|D:6,0 L2 R:chinook,chum
24|9||07-18:07-20|M22 L2 C1 R:chum W:coho,chinook
24|9||08-01:09-23|L2 R:chinook,chum W:coho
24|9||09-24:09-30|L2 R:chinook,chum
24|9|Edmonds Public Fishing Pier|10-01:07-31|M22 L2 C1
24|9|Edmonds Public Fishing Pier|08-01:09-30|M22 L2 C1 R:chum
24|9|Northern Hood Canal (south of Foulweather Bluff-Olele Point)|08-01:09-23|L2 R:chinook,chum W:coho
24|9|Northern Hood Canal (south of Foulweather Bluff-Olele Point)|09-24:09-30|L2 R:chinook,chum
25|9||07-17:07-19|M22 L2 C1 R:chum W:coho,chinook
25|9||08-01:09-30|L2 +P2 R:chinook,chum W:coho
25|9|Edmonds Public Fishing Pier|10-01:07-31|M22 L2 C1
25|9|Edmonds Public Fishing Pier|08-01:09-30|M22 L2 C1 +P2 R:chum
25|9|Northern Hood Canal (south of Foulweather Bluff-Olele Point)|08-01:09-23|L2 +P2 R:chinook,chum W:coho
26|9||07-16:07-18|M22 L2 C1 R:chum W:coho,chinook
26|9||08-01:09-18|L2 R:chinook,chum W:coho
26|9||09-19:09-30|L2 R:chinook,chum
26|9|Edmonds Public Fishing Pier|10-01:07-31|M22 L2 C1
26|9|Edmonds Public Fishing Pier|08-01:09-30|M22 L2 C1 R:chum
26|9|Northern Hood Canal (south of Foulweather Bluff-Olele Point)|08-01:09-18|L2 R:chinook,chum W:coho
26|9|Northern Hood Canal (south of Foulweather Bluff-Olele Point)|09-19:09-30|L2 R:chinook,chum
24|9|Admiralty Head Marine Preserve and Keystone Conservation Area|YR|X
25|9|Admiralty Head Marine Preserve and Keystone Conservation Area|YR|X
26|9|Admiralty Head Marine Preserve and Keystone Conservation Area|YR|X
24|10||06-01:07-17|L2 R:chinook,chum
24|10||07-18:07-20|M22 L2 C1 R:chum W:chinook
24|10||07-21:09-30|L2 R:chinook,chum
24|10||10-01:11-15|L2 R:chinook
24|10||03-16:04-30|M22 L2 C1 R:chum W:chinook
24|10|Shilshole Bay|06-01:06-30|L2 R:chinook,chum
24|10|Shilshole Bay|09-01:09-30|L2 R:chinook,chum
24|10|Shilshole Bay|10-01:11-15|L2 R:chinook
24|10|Shilshole Bay|03-16:04-30|M22 L2 C1 R:chum W:chinook
24|10|West Elliott Bay|06-01:06-30|L2 R:chinook,chum
24|10|West Elliott Bay|09-01:09-30|L2 R:chinook,chum
24|10|West Elliott Bay|10-01:11-15|L2 R:chinook
24|10|West Elliott Bay|03-16:04-30|M22 L2 C1 R:chum W:chinook
24|10|East Elliott Bay|06-01:06-30|L2 R:chinook,chum
24|10|East Elliott Bay|08-02:08-05@12:00|M22 L2 R:chum
24|10|East Elliott Bay|09-01:09-30|L2 R:chinook,chum
24|10|East Elliott Bay|10-01:11-15|L2 R:chinook
24|10|East Elliott Bay|03-16:04-30|M22 L2 C1 R:chum W:chinook
24|10|Harbor Island (Duwamish Waterways)|06-01:06-30|L2 R:chinook,chum
24|10|Harbor Island (Duwamish Waterways)|08-02:08-05@12:00|M22 L2 R:chum
24|10|Harbor Island (Duwamish Waterways)|09-01:09-30|L2 R:chinook,chum
24|10|Harbor Island (Duwamish Waterways)|10-01:11-15|L2 R:chinook
24|10|Harbor Island (Duwamish Waterways)|03-16:04-30|M22 L2 C1 R:chum W:chinook
24|10|Sinclair Inlet and Port Orchard|06-01:07-15|L2 R:chinook,chum
24|10|Sinclair Inlet and Port Orchard|07-16:09-30|M22 L3 R:chum W:chinook
24|10|Sinclair Inlet and Port Orchard|10-01:11-15|L2 R:chinook
24|10|Sinclair Inlet and Port Orchard|03-16:04-30|M22 L2 C1 R:chum W:chinook
24|10|Agate Pass|06-01:07-17|L2 R:chinook,chum
24|10|Agate Pass|07-18:07-20|M22 L2 C1 R:chum W:chinook
24|10|Agate Pass|07-21:09-30|L2 R:chinook,chum
24|10|Agate Pass|10-01:11-15|L2 R:chinook
24|10|Agate Pass|01-01:03-31|CR
24|10|Year-round piers|YR|M22 L2 C1
25|10||06-01:07-16|L2 R:chinook,chum
25|10||07-17:07-19|M22 L2 C1 R:chum W:chinook
25|10||07-20:07-31|L2 R:chinook,chum
25|10||08-01:09-30|L2 +P2 R:chinook,chum
25|10||10-01:11-15|L2 R:chinook
25|10||04-01:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|10|Shilshole Bay|06-01:06-30|L2 R:chinook,chum
25|10|Shilshole Bay|09-01:09-30|L2 +P2 R:chinook,chum
25|10|Shilshole Bay|10-01:11-15|L2 R:chinook
25|10|Shilshole Bay|04-01:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|10|West Elliott Bay|06-01:06-30|L2 R:chinook,chum
25|10|West Elliott Bay|09-01:09-30|L2 +P2 R:chinook,chum
25|10|West Elliott Bay|10-01:11-15|L2 R:chinook
25|10|West Elliott Bay|04-01:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|10|East Elliott Bay|06-01:06-30|L2 R:chinook,chum
25|10|East Elliott Bay|08-01:08-04@12:00|M22 L2 +P2 R:chum
25|10|East Elliott Bay|08-15:09-30|L2 +P2 R:chinook,chum
25|10|East Elliott Bay|10-01:11-15|L2 R:chinook
25|10|East Elliott Bay|04-01:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|10|Harbor Island (Duwamish Waterways)|06-01:06-30|L2 R:chinook,chum
25|10|Harbor Island (Duwamish Waterways)|08-01:08-04@12:00|M22 L2 R:chum
25|10|Harbor Island (Duwamish Waterways)|08-15:09-30|L2 +P2 R:chinook,chum
25|10|Harbor Island (Duwamish Waterways)|10-01:11-15|L2 R:chinook
25|10|Harbor Island (Duwamish Waterways)|04-01:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|10|Sinclair Inlet and Port Orchard|06-01:07-15|L2 R:chinook,chum
25|10|Sinclair Inlet and Port Orchard|07-16:09-30|M22 L3 +P2 R:chum W:chinook
25|10|Sinclair Inlet and Port Orchard|10-01:11-15|L2 R:chinook
25|10|Sinclair Inlet and Port Orchard|04-01:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|10|Agate Pass|06-01:07-16|L2 R:chinook,chum
25|10|Agate Pass|07-17:07-19|M22 L2 C1 R:chum W:chinook
25|10|Agate Pass|07-20:07-31|L2 R:chinook,chum
25|10|Agate Pass|08-01:09-30|L2 +P2 R:chinook,chum
25|10|Agate Pass|10-01:11-15|L2 R:chinook
25|10|Agate Pass|01-01:03-31|CR
25|10|Year-round piers|10-01:07-31|M22 L2 C1
25|10|Year-round piers|08-01:09-30|M22 L2 C1 +P2 R:chum
26|10||06-01:07-22|L2 R:chinook,chum
26|10||07-23:07-25|M22 L2 C1 R:chum W:chinook
26|10||07-26:09-30|L2 R:chinook,chum
26|10||10-01:11-15|L2 R:chinook
26|10||03-31:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
26|10|Shilshole Bay|06-01:06-30|L2 R:chinook,chum
26|10|Shilshole Bay|09-01:09-30|L2 R:chinook,chum
26|10|Shilshole Bay|10-01:11-15|L2 R:chinook
26|10|Shilshole Bay|03-31:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
26|10|West Elliott Bay|06-01:06-30|L2 R:chinook,chum
26|10|West Elliott Bay|09-01:09-30|L2 R:chinook,chum
26|10|West Elliott Bay|10-01:11-15|L2 R:chinook
26|10|West Elliott Bay|03-31:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
26|10|East Elliott Bay|06-01:06-30|L2 R:chinook,chum
26|10|East Elliott Bay|07-31:08-03@12:00|M22 L2 R:chum
26|10|East Elliott Bay|09-01:09-30|L2 R:chinook,chum
26|10|East Elliott Bay|10-01:11-15|L2 R:chinook
26|10|East Elliott Bay|03-31:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
26|10|Harbor Island (Duwamish Waterways)|06-01:06-30|L2 R:chinook,chum
26|10|Harbor Island (Duwamish Waterways)|07-31:08-03@12:00|M22 L2 R:chum
26|10|Harbor Island (Duwamish Waterways)|09-01:09-30|L2 R:chinook,chum
26|10|Harbor Island (Duwamish Waterways)|10-01:11-15|L2 R:chinook
26|10|Harbor Island (Duwamish Waterways)|03-31:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
26|10|Sinclair Inlet and Port Orchard|06-01:07-15|L2 R:chinook,chum
26|10|Sinclair Inlet and Port Orchard|07-16:09-30|M22 L3 R:chum W:chinook
26|10|Sinclair Inlet and Port Orchard|10-01:11-15|L2 R:chinook
26|10|Sinclair Inlet and Port Orchard|03-31:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
26|10|Agate Pass|06-01:07-22|L2 R:chinook,chum
26|10|Agate Pass|07-23:07-25|M22 L2 C1 R:chum W:chinook
26|10|Agate Pass|07-26:09-30|L2 R:chinook,chum
26|10|Agate Pass|10-01:11-15|L2 R:chinook
26|10|Agate Pass|01-01:03-31|CR
26|10|Year-round piers|05-01:09-30|M22 L2 C1 R:chum
26|10|Year-round piers|10-01:04-30|M22 L2 C1
24|11||06-01:06-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
24|11||07-18:07-20|M22 L2 C1 R:chum W:chinook
24|11||08-01:09-30|L2 R:chum W:chinook
24|11||10-01:11-15|L2 R:chinook
24|11||03-16:04-30|M22 L2 C1 R:chum W:chinook
24|11|Commencement Bay|08-01:09-30|L2 R:chum W:chinook
24|11|Commencement Bay|10-01:11-15|L2 R:chinook
24|11|Commencement Bay|03-16:04-30|M22 L2 C1 R:chum W:chinook
24|11|Year-round piers|YR|M22 L2 C1 R:chum
25|11||06-01:06-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|11||07-17:07-19|M22 L2 C1 R:chum W:chinook
25|11||08-01:09-30|M22 L2 +P2 R:chum W:chinook
25|11||10-01:11-15|L2 R:chinook
25|11||04-01:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
25|11|Commencement Bay|08-01:09-30|M22 L2 +P2 R:chum W:chinook
25|11|Commencement Bay|10-01:11-15|L2 R:chinook
25|11|Year-round piers|10-01:07-31|M22 L2 C1
25|11|Year-round piers|08-01:09-30|M22 L2 C1 +P2 R:chum
26|11||06-01:06-30|M22 L2 C1 R:chum W:chinook
26|11||07-23:09-30|M22 L2 C1 R:chum W:chinook
26|11||10-01:11-15|L2 R:chinook
26|11||03-31:04-30|D:3,4,5,6 M22 L2 C1 R:chum W:chinook
26|11|Commencement Bay|08-01:09-30|M22 L2 R:chum W:chinook
26|11|Commencement Bay|10-01:10-31|L2 R:chinook
26|11|Year-round piers|05-01:09-30|M22 L2 C1 R:chum
26|11|Year-round piers|10-01:04-30|M22 L2 C1
24|12|${N12}|08-01:10-15|L4 R:chinook,chum
24|12|${N12}|10-16:10-31|L4 R:chinook
24|12|${N12}|11-01:11-30|L4 R:chinook,coho
24|12|Tarboo Bay|07-01:09-15|L4 R:chinook,chum
24|12|${S12}|07-01:09-30|M20 L4 R:chum W:chinook
24|12|${S12}|10-01:10-15|L4 R:chinook,chum
24|12|${S12}|10-16:10-31|L4 R:chinook
24|12|${S12}|11-01:11-30|L4 R:chinook,coho
24|12|${HOOD}|07-01:09-30|L4 R:chum W:chinook
24|12|${HOOD}|10-01:10-15|L4 R:chinook,chum
24|12|${HOOD}|10-16:10-31|L4 R:chinook
24|12|${HOOD}|11-01:11-30|L4 R:chinook,coho
25|12|${N12}|07-11:09-30|L4 +P2 R:chinook,chum,sockeye W:coho
25|12|${N12}|10-16:10-31|L4 R:chinook W:coho
25|12|${N12}|11-01:11-30|L4 R:chinook,coho
25|12|Tarboo Bay|07-11:09-15|L4 +P2 R:chinook,chum,sockeye W:coho
25|12|${S12}|07-01:09-30|M20 L4 +P2 R:chum,sockeye W:chinook,coho
25|12|${S12}|10-16:10-31|L4 R:chinook W:coho
25|12|${S12}|11-01:11-30|L4 R:chinook,coho
25|12|${HOOD}|07-01:09-30|L4 +P2 R:chum,sockeye W:chinook,coho
25|12|${HOOD}|10-16:10-31|L4 R:chinook W:coho
25|12|${HOOD}|11-01:11-30|L4 R:chinook,coho
25|12|Skokomish Mouth Area|07-01:09-30|M20 L4 +P2 R:chum,sockeye W:chinook,coho
25|12|Skokomish Mouth Area|10-16:10-31|L4 R:chinook W:coho
25|12|Skokomish Mouth Area|11-01:11-30|L4 R:chinook,coho
26|12|${N12}|08-01:10-15|L4 R:chinook,chum,sockeye
26|12|${N12}|10-16:10-31|L4 R:chinook
26|12|${N12}|11-01:11-30|L4 R:chinook,coho
26|12|Tarboo Bay|08-01:09-15|L4 R:chinook,chum,sockeye
26|12|${S12}|07-01:09-30|M20 L4 R:chum,sockeye W:chinook
26|12|${S12}|10-01:10-15|L4 R:chinook,chum
26|12|${S12}|10-16:10-31|L4 R:chinook
26|12|${S12}|11-01:11-30|L4 R:chinook,coho
26|12|${HOOD}|07-01:09-30|L4 R:chum,sockeye W:chinook
26|12|${HOOD}|10-01:10-15|L4 R:chinook,chum
26|12|${HOOD}|10-16:10-31|L4 R:chinook
26|12|${HOOD}|11-01:11-30|L4 R:chinook,coho
26|12|Skokomish Mouth Area|07-01:09-30|M20 L4 R:chum,sockeye W:chinook
26|12|Skokomish Mouth Area|10-01:10-15|L4 R:chinook,chum
26|12|Skokomish Mouth Area|10-16:10-31|L4 R:chinook
26|12|Skokomish Mouth Area|11-01:11-30|L4 R:chinook,coho
24|13||07-01:09-30|M20 L2 R:chum W:coho,chinook
24|13||10-01:06-30|M22 L2 R:chum W:coho,chinook
24|13|Toliva Shoal|05-01:06-15|M22 L2 R:chum W:coho,chinook
24|13|Northern Budd Inlet|07-01:09-30|M20 L2 R:chum W:coho,chinook
24|13|Northern Budd Inlet|10-01:06-30|M22 L2 R:chum W:coho,chinook
24|13|Southern Budd Inlet|07-01:07-15|M20 L2 R:chum W:coho,chinook
24|13|Southern Budd Inlet|11-01:06-30|M22 L2 R:chum W:coho,chinook
24|13|Fox Island Public Fishing Pier|05-01:06-30|M22 L2 C1 R:chum
24|13|Fox Island Public Fishing Pier|07-01:09-30|M20 L2 C1 R:chum
24|13|Fox Island Public Fishing Pier|10-01:04-30|M22 L2 C1 R:chum
25|13||07-01:07-31|M20 L2 R:chum W:coho,chinook
25|13||08-01:09-30|M20 L2 +P2 R:chum W:coho,chinook
25|13||10-01:06-30|M22 L2 R:chum W:coho,chinook
25|13|Toliva Shoal|05-01:06-15|M22 L2 R:chum W:coho,chinook
25|13|Northern Budd Inlet|07-01:07-31|M20 L2 R:chum W:coho,chinook
25|13|Northern Budd Inlet|08-01:09-30|M20 L2 +P2 R:chum W:coho,chinook
25|13|Northern Budd Inlet|10-01:06-30|M22 L2 R:chum W:coho,chinook
25|13|Southern Budd Inlet|11-01:06-30|M22 L2 R:chum W:coho,chinook
25|13|Fox Island Public Fishing Pier|07-01:07-31|M20 L2 C1 R:chum
25|13|Fox Island Public Fishing Pier|08-01:09-30|M20 L2 C1 +P2 R:chum
25|13|Fox Island Public Fishing Pier|10-01:06-30|M22 L2 C1 R:chum
26|13||07-01:09-30|M20 L2 R:chum W:coho,chinook
26|13||10-01:06-30|M22 L2 R:chum W:coho,chinook
26|13|Toliva Shoal|05-01:06-15|M22 L2 R:chum W:coho,chinook
26|13|Northern Budd Inlet|07-01:09-30|M20 L2 R:chum W:coho,chinook
26|13|Northern Budd Inlet|10-01:06-30|M22 L2 R:chum W:coho,chinook
26|13|Southern Budd Inlet|11-01:06-30|M22 L2 R:chum W:coho,chinook
26|13|Fox Island Public Fishing Pier|07-01:09-30|M20 L2 C1 R:chum
26|13|Fox Island Public Fishing Pier|10-01:06-30|M22 L2 C1 R:chum
`;
// Zones closed all year that the tables list without any open season.
const CLOSED_ZONES = {
  '7': ['Lummi Indian Reservation and Lummi Bay Area', 'Samish Bay', 'Yellow and Low Islands Preserve', 'Southern Rosario Strait/Eastern Strait of Juan de Fuca'],
  '8-2': ['Tulalip Bay']
};
const SALMON = ['chinook', 'coho', 'chum', 'pink', 'sockeye'];
const pad = n => String(n).padStart(2, '0');
const MONTH = ['', 'Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const md = s => MONTH[Number(s.slice(0, 2))] + ' ' + Number(s.slice(3, 5));
// Season text -> periods inside the edition (July 1 of y to June 30 of y + 1).
function periods(season, ed) {
  const y = 2000 + Number(ed), from = y + '-07-01', to = (y + 1) + '-06-30';
  if (season === 'YR') return [{from, to}];
  const [a, bRaw] = season.split(':').length === 2 ? season.split(':') : [season.split(':')[0], season.split(':').slice(1).join(':')];
  const [b, toTime] = bRaw.split('@');
  const inEd = s => s.length > 5 ? s : (Number(s.slice(0, 2)) >= 7 ? y : y + 1) + '-' + s;
  const lo = inEd(a), hi = inEd(b);
  const clip = (p, q) => ({from: p < from ? from : p, to: q > to ? to : q});
  const out = lo <= hi ? [clip(lo, hi)] : [clip(from, hi), clip(lo, to)];
  return out.filter(p => p.from <= p.to).map((p, i, all) => (toTime && i === all.length - 1 && p.to === hi ? {...p, to_time: toTime} : p));
}
function seasonText(season, ed) {
  if (season === 'YR') return 'Year-round';
  const [a, b] = season.split(':').map(x => x.split('@')[0]);
  const t = x => x.length > 5 ? md(x.slice(5)) + ', ' + x.slice(0, 4) : md(x);
  return t(a) + '-' + t(b) + (season.includes('@') ? ' (12:00 p.m.)' : '');
}
// One rule line -> the salmon row and species rows that differ from it.
function parse(rule) {
  const out = {closed: false, limit: null, extraPink: 0, chinookMax: null, chinookMin: null, release: [], wild: [], days: null, weekly: null, odd: false, cr: false, hatcheryOnly: null};
  for (const w of rule.trim().split(/\s+/)) {
    let m;
    if (w === 'X') out.closed = true;
    else if ((m = w.match(/^L(\d+)$/))) out.limit = Number(m[1]);
    else if ((m = w.match(/^\+P(\d+)$/))) out.extraPink = Number(m[1]);
    else if ((m = w.match(/^C(\d+)$/))) out.chinookMax = Number(m[1]);
    else if ((m = w.match(/^M(\d+)$/))) out.chinookMin = Number(m[1]);
    else if ((m = w.match(/^R:(.+)$/))) out.release = m[1].split(',');
    else if ((m = w.match(/^W:(.+)$/))) out.wild = m[1].split(',');
    else if ((m = w.match(/^D:(.+)$/))) out.days = m[1].split(',').map(Number).sort();
    else if ((m = w.match(/^WK:(\d)-(\d\d:\d\d)\/(\d)-(\d\d:\d\d)$/))) out.weekly = {from_day: Number(m[1]), from_time: m[2], to_day: Number(m[3]), to_time: m[4]};
    else if (w === 'ODD') out.odd = true;
    else if (w === 'CR') out.cr = true;
    else if ((m = w.match(/^H:(.+)$/))) out.hatcheryOnly = m[1];
    else throw new Error('Unknown rule word ' + w + ' in "' + rule + '"');
  }
  return out;
}
function describe(r) {
  if (r.closed) return 'CLOSED.';
  if (r.cr) return 'Catch-and-release.';
  const bits = [];
  if (r.odd) bits.push('Open on odd days of the month only.');
  if (r.days) bits.push('Open ' + r.days.map(d => ['Sun.', 'Mon.', 'Tues.', 'Wed.', 'Thurs.', 'Fri.', 'Sat.'][d]).join(', ') + ' only.');
  if (r.weekly) bits.push('Open Fridays through noon Mondays only.');
  bits.push(r.chinookMin ? 'Chinook min. size ' + r.chinookMin + ' in.; other salmon no min. size.' : 'No min. size.');
  bits.push('Daily limit ' + r.limit + (r.chinookMax ? ' including no more than ' + r.chinookMax + ' Chinook' : '') + (r.extraPink ? ' plus ' + r.extraPink + ' additional pink' : '') +
    (r.hatcheryOnly ? ' hatchery ' + r.hatcheryOnly + ' only' : '') + '.');
  const rel = [...r.release, ...r.wild.map(x => 'wild ' + x)];
  if (r.hatcheryOnly) bits.push('Release all other salmon.');
  else if (rel.length) bits.push('Release ' + rel.join(', ').replace(/chinook/g, 'Chinook') + '.');
  return bits.join(' ');
}
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
function rules() {
  const out = [];
  const n = new Map();
  const lines = ROWS.trim().split('\n').map(l => l.split('|'));
  for (const [ed2, area, part, season, rule] of lines) {
    const ed = '20' + ed2 + '-' + String(Number(ed2) + 1).padStart(2, '0');
    const r = parse(rule), ps = periods(season, ed2);
    if (r.closed) continue;
    for (const p of ps) { if (r.days) p.days_of_week = r.days; if (r.odd) p.day_parity = 'odd'; if (r.weekly) p.weekly = r.weekly; }
    const key = [ed, area, part].join('|'), k = (n.get(key) || 0) + 1; n.set(key, k);
    const id = 'ms-' + ed + '-' + area + (part ? '-' + slug(part) : '') + '-' + k;
    const base = {edition: ed, water_id: 'ma-' + area, default_for: null, open_periods: ps, season_text: seasonText(season, ed2), min_size_in: null, marked_only: false,
      gear: r.cr ? 'Fly fishing only. Lead core line prohibited.' : null, notes: describe(r), page: PAGES[area], limits_from_statewide: false, part: part || null};
    out.push({rule_id: id, ...base, target: 'salmon', daily_limit: r.cr ? null : r.limit, retain: !r.cr});
    if (r.cr) continue;
    for (const sp of SALMON) {
      const row = {daily_limit: r.limit, min_size_in: null, marked_only: false, retain: true}, changed = [];
      if (r.release.includes(sp) || (r.hatcheryOnly && sp !== r.hatcheryOnly)) { row.retain = false; changed.push(1); }
      if (r.wild.includes(sp) || r.hatcheryOnly === sp) { row.marked_only = true; changed.push(1); }
      if (sp === 'chinook' && r.chinookMax) { row.daily_limit = r.chinookMax; changed.push(1); }
      if (sp === 'chinook' && r.chinookMin) { row.min_size_in = r.chinookMin; changed.push(1); }
      if (sp === 'pink' && r.extraPink) { row.daily_limit = r.limit + r.extraPink; changed.push(1); }
      if (changed.length) out.push({rule_id: id + '-' + sp, ...base, target: sp, ...row});
    }
  }
  // Every named part has a row, so a part closed all year reads closed and not unknown.
  const parts = new Map(lines.map(([ed2, area, part]) => ['20' + ed2 + '-' + String(Number(ed2) + 1).padStart(2, '0') + '|' + area + '|' + part, [ed2, area, part]]));
  for (const [area, zones] of Object.entries(CLOSED_ZONES)) for (const ed2 of ['24', '25', '26']) for (const z of zones) parts.set('x|' + ed2 + area + z, [ed2, area, z]);
  for (const [, [ed2, area, part]] of parts) {
    const ed = '20' + ed2 + '-' + String(Number(ed2) + 1).padStart(2, '0');
    if (out.some(r => r.edition === ed && r.water_id === 'ma-' + area && r.part === (part || null))) continue;
    out.push({rule_id: 'ms-' + ed + '-' + area + (part ? '-' + slug(part) : '') + '-closed', edition: ed, water_id: 'ma-' + area, default_for: null, target: 'salmon', open_periods: [],
      season_text: 'Year-round', daily_limit: null, min_size_in: null, marked_only: false, retain: false, gear: null, notes: 'CLOSED.', page: PAGES[area], limits_from_statewide: false, part: part || null});
  }
  return out;
}
module.exports = {rules, periods, parse, ROWS};
