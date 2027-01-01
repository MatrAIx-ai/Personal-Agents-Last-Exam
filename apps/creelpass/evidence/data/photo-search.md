# Water photographs: search record

Every scoped water was searched on Wikimedia Commons for a photograph that is licensed for reuse
(CC0, public domain, CC BY or CC BY-SA) and that can be tied to that water. Searched 2026-12-29 and
2026-12-30, one request at a time, with the User-Agent `PALE-Creelpass-dataset/1.0`.

**How a water was searched**

1. **Wikidata.** The Wikidata item whose GNIS ID (property P590) is the water's GNIS point, its
   image (P18) and its Commons category (P373).
2. **Commons category.** The files in that category, and in the lake's own subcategory of
   "Lakes of <County> County, Washington".
3. **Camera position.** Commons files whose camera position lies within 1.5 km (lakes), 4 km
   (rivers) or 6 km (marine areas) of the water's GNIS point.
4. **Name.** A Commons text search for the name with the county. The search service was often busy,
   so some of these searches got no answer; the other three steps do not use it.

**When a file counts as tied to a water**

A file counts if any of these holds:

- It is the Wikidata image.
- It is in the Wikidata or lake category.
- Its title, description or categories name the water and its camera position is within the
  radius above.
- It has no position, but its text names both the water and the county.

**What was kept**

- Only JPEG files at least 640 × 400 px.
- No maps, signs or logos.
- Every kept candidate was then looked at, and the photograph that shows the water best was
  chosen.
- The 960-pixel rendition (or the original file where it is narrower) is served unchanged from
  `gui/public/photos/`. Author, licence, source and SHA-256 are in `gui/public/photos/credits.json`.

"Tied / found" counts the files that met the rule above / all files returned for the water.

**Result:** 56 of 106 waters have a photograph. 45 have none because no licensed photograph
could be tied to them. For 5, the candidates found cannot be used: they do not show the water, or show it
only as a thin panorama or a distant aerial.

| Water | Kind | GNIS | Wikidata | Searched | Tied / found | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Marine Area 5 (Sekiu and Pillar Point) | Marine area | 1517796 | Q49375123 | Wikidata, camera within 6 km, name search | 6 / 85 | Photo: [Van Ripers Docks - panoramio.jpg](https://commons.wikimedia.org/wiki/File:Van_Ripers_Docks_-_panoramio.jpg), Lorne Kelly, CC BY-SA 3.0 |
| Marine Area 6 (East Juan de Fuca Strait) | Marine area | 1524583 | Q49388390 | Wikidata, camera within 6 km, name search | 41 / 106 | Photo: [Port Angeles Pier (16125918900).jpg](https://commons.wikimedia.org/wiki/File:Port_Angeles_Pier_(16125918900).jpg), Jonathan Miske from United States, CC BY-SA 2.0 |
| Marine Area 7 (San Juan Islands) | Marine area | 1508076 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [We Leave Our Paths Upon the Water (41451776235).jpg](https://commons.wikimedia.org/wiki/File:We_Leave_Our_Paths_Upon_the_Water_(41451776235).jpg), Los Paseos from Earth, CC BY-SA 2.0 |
| Marine Area 8-1 (Deception Pass, Hope Island and Skagit Bay) | Marine area | 1508376 | Q13219387 | Wikidata, camera within 6 km, category Skagit Bay, name search | 21 / 97 | Photo: [Skagit Bay 2718.JPG](https://commons.wikimedia.org/wiki/File:Skagit_Bay_2718.JPG), Walter Siegmund, CC BY-SA 3.0 |
| Marine Area 8-2 (Port Susan and Port Gardner) | Marine area | 1507576 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Everett, WA - Legion Park view 05.jpg](https://commons.wikimedia.org/wiki/File:Everett,_WA_-_Legion_Park_view_05.jpg), Joe Mabel, CC BY-SA 3.0 |
| Marine Area 9 (Admiralty Inlet) | Marine area | 1515733 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Point no Point Lighthouse (Washington).jpg](https://commons.wikimedia.org/wiki/File:Point_no_Point_Lighthouse_(Washington).jpg), Steven Pavlov, Nadine Pavlov, CC BY-SA 3.0 |
| Marine Area 10 (Seattle-Bremerton) | Marine area | 1504730 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Aerial view of Elliot Bay, Seattle.jpg](https://commons.wikimedia.org/wiki/File:Aerial_view_of_Elliot_Bay,_Seattle.jpg), Dcoetzee, Public domain |
| Marine Area 11 (Tacoma-Vashon) | Marine area | 1504096 | Q2879783 | Wikidata, camera within 6 km, category Commencement Bay, name search | 45 / 128 | Photo: [Commencement Bay (26-12-1) 5549.jpg](https://commons.wikimedia.org/wiki/File:Commencement_Bay_(26-12-1)_5549.jpg), Chris Light, CC BY-SA 4.0 |
| Marine Area 12 (Hood Canal) | Marine area | 1520890 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Hood Canal Overlook 5869.jpg](https://commons.wikimedia.org/wiki/File:Hood_Canal_Overlook_5869.jpg), Chris Light, CC BY-SA 4.0 |
| Marine Area 13 (South Puget Sound) | Marine area | 1503821 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Looking SW across Budd Inlet from Burfoot Park.jpg](https://commons.wikimedia.org/wiki/File:Looking_SW_across_Budd_Inlet_from_Burfoot_Park.jpg), Matthew.kowal, CC BY-SA 4.0 |
| Carbon River (Pierce) | River | 1517386 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [2023-01-07, Carbon River, Pierce County, Washington, 02.jpg](https://commons.wikimedia.org/wiki/File:2023-01-07,_Carbon_River,_Pierce_County,_Washington,_02.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Puyallup River (Pierce) | River | 1524711 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [P River.JPG](https://commons.wikimedia.org/wiki/File:P_River.JPG), Reubentg, Public domain |
| Green River (King) | River | 1520326 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Auburn, Washington - S. 277th St. bridge over Green River.jpg](https://commons.wikimedia.org/wiki/File:Auburn,_Washington_-_S._277th_St._bridge_over_Green_River.jpg), Joe Mabel, CC BY-SA 3.0 |
| Skykomish River (Snohomish) | River | 1525899 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Across the Skykomish to future Steelhead County Park.jpg](https://commons.wikimedia.org/wiki/File:Across_the_Skykomish_to_future_Steelhead_County_Park.jpg), PinchyCC, CC BY 4.0 |
| Snohomish River (Snohomish) | River | 1508473 | Q2619028 | Wikidata, camera within 4 km, category Snohomish River, name search | 40 / 90 | Photo: [River seen from downtown Snohomish.jpg](https://commons.wikimedia.org/wiki/File:River_seen_from_downtown_Snohomish.jpg), Joe Mabel, CC BY-SA 3.0 |
| Snoqualmie River (King) | River | 1526021 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Snoqualmie River 651.jpg](https://commons.wikimedia.org/wiki/File:Snoqualmie_River_651.jpg), Chris Light, CC BY-SA 4.0 |
| Stillaguamish River (Snohomish) | River | 1508743 | Q2349527 | Wikidata, camera within 4 km, category Stillaguamish River, name search | 38 / 61 | Photo: [Flooded Stillaguamish lowlands near Stanwood (23089606779).jpg](https://commons.wikimedia.org/wiki/File:Flooded_Stillaguamish_lowlands_near_Stanwood_(23089606779).jpg), SounderBruce from Seattle, United States, CC BY-SA 2.0 |
| North Fork Stillaguamish River (Snohomish) | River | 1523850 | Q115055913 | Wikidata, camera within 4 km, name search | 2 / 38 | Photo: [Stillaguamish River 1171.JPG](https://commons.wikimedia.org/wiki/File:Stillaguamish_River_1171.JPG), Walter Siegmund, CC BY-SA 3.0 |
| South Fork Stillaguamish River (Snohomish) | River | 1526260 | Q115056278 | Wikidata, camera within 4 km, name search | 5 / 37 | Photo: [Upstream from Jordan Bridge (Snohomish County) 01.jpg](https://commons.wikimedia.org/wiki/File:Upstream_from_Jordan_Bridge_(Snohomish_County)_01.jpg), Joe Mabel, CC BY-SA 4.0 |
| Lake Meridian (King) | Lake | 1506632 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Lake Meridian in Kent, Washington - 9.jpg](https://commons.wikimedia.org/wiki/File:Lake_Meridian_in_Kent,_Washington_-_9.jpg), Roc0ast3r, CC0 |
| Lake Geneva (King) | Lake | 1510400 | Q49303672 | Wikidata, camera within 1.5 km, name search | 0 / 9 | No photo: no licensed photograph that can be tied to this water |
| Lake Morton (King) | Lake | 1513170 | Q124434581 | Wikidata, camera within 1.5 km, category Lake Morton (King County, Washington); Lake Morton (Washington), name search | 42 / 51 | Photo: [2022-08-05, Lake Morton of King County, Washington, 03.jpg](https://commons.wikimedia.org/wiki/File:2022-08-05,_Lake_Morton_of_King_County,_Washington,_03.jpg), Steven Pavlov, CC BY-SA 4.0 |
| American Lake (Pierce) | Lake | 1503014 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Silcox Island from community dock.jpg](https://commons.wikimedia.org/wiki/File:Silcox_Island_from_community_dock.jpg), Bri, CC BY-SA 4.0 |
| Lake Bradley (Pierce) | Lake | 1513961 | none | Wikidata, camera within 1.5 km, category Bradley Lake (Washington), name search | 57 / 57 | Photo: [2022-07-07, Bradley Lake Park (Puyallup, Washington), 06.jpg](https://commons.wikimedia.org/wiki/File:2022-07-07,_Bradley_Lake_Park_(Puyallup,_Washington),_06.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Tanwax Lake (Pierce) | Lake | 1532863 | Q49702888 | Wikidata, camera within 1.5 km, name search | 1 / 5 | Photo: [Tanwax Lake.jpg](https://commons.wikimedia.org/wiki/File:Tanwax_Lake.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Lake Alice (King) | Lake | 1515808 | none | Wikidata, camera within 1.5 km, category Lake Alice (King County, Washington), name search | 7 / 14 | Photo: [2022-05-20, Lake Alice, King County, Washington, 01.jpg](https://commons.wikimedia.org/wiki/File:2022-05-20,_Lake_Alice,_King_County,_Washington,_01.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Blackmans Lake (Snohomish) | Lake | 1530807 | Q26837246 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Green Lake (King) | Lake | 2108134 | Q3116094 | Wikidata, camera within 1.5 km, category Green Lake (Seattle); Green Lake Park (Seattle), name search | 88 / 128 | Photo: [Green Lake-1.jpg](https://commons.wikimedia.org/wiki/File:Green_Lake-1.jpg), Shakespeare (English Wikipedia), CC BY-SA 3.0 |
| Island Lake (Kitsap) | Lake | 1505759 | Q108779957 | Wikidata, camera within 1.5 km, name search (no answer: search busy) | 0 / 5 | No photo: no licensed photograph that can be tied to this water |
| Lake Ballinger (Snohomish) | Lake | 1533026 | Q16998984 | Wikidata, camera within 1.5 km, category Lake Ballinger, name search | 7 / 55 | Photo: [Great Western Lumber Co, Lake Ballinger, Aug 19, 1907 (CURTIS 249).jpeg](https://commons.wikimedia.org/wiki/File:Great_Western_Lumber_Co,_Lake_Ballinger,_Aug_19,_1907_(CURTIS_249).jpeg), Asahel Curtis, Public domain |
| Beaver Lakes (King) | Lake | 1530549 | Q49299259 | Wikidata, camera within 1.5 km, name search | 38 / 50 | Photo: [2022-06-13, Beaver Lake Park, Sammamish, Washington, 006.jpg](https://commons.wikimedia.org/wiki/File:2022-06-13,_Beaver_Lake_Park,_Sammamish,_Washington,_006.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Lake Ki (Snohomish) | Lake | 1505967 | none | Wikidata, camera within 1.5 km, name search | 0 / 3 | No photo: no licensed photograph that can be tied to this water |
| Steilacoom Lake (Pierce) | Lake | 1513482 | Q6477839 | Wikidata, camera within 1.5 km, name search | 0 / 3 | No photo: a search for "Lake Steilacoom" finds a 6.6:1 panorama (146 px high at page width) and a dam photograph with no stated author or source |
| Wye Lake (Kitsap) | Lake | 1528329 | Q109840828 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Harts Lake (Pierce) | Lake | 1520586 | Q49302844 | Wikidata, camera within 1.5 km, name search | 0 / 4 | No photo: no licensed photograph that can be tied to this water |
| Kitsap Lake (Kitsap) | Lake | 1510714 | Q49303437 | Wikidata, camera within 1.5 km, name search | 0 / 1 | No photo: no licensed photograph that can be tied to this water |
| Lake Louise (Pierce) | Lake | 1506342 | Q49303758 | Wikidata, camera within 1.5 km, name search | 0 / 8 | No photo: no licensed photograph that can be tied to this water |
| Bay Lake (Pierce) | Lake | 1503209 | Q49299163 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Clear Lake (Pierce) | Lake | 1517834 | Q49300665 | Wikidata, camera within 1.5 km, name search | 1 / 7 | Photo: [Mount Rainier from Clear Lake, Washington.jpg](https://commons.wikimedia.org/wiki/File:Mount_Rainier_from_Clear_Lake,_Washington.jpg), Ron Clausen, CC BY-SA 4.0 |
| Buck Lake (Kitsap) | Lake | 1503602 | Q49299894 | Wikidata, camera within 1.5 km, name search | 1 / 2 | Photo: [BuckLakeWA2022.jpg](https://commons.wikimedia.org/wiki/File:BuckLakeWA2022.jpg), SeaTraff, CC BY-SA 4.0 |
| Lake Desire (King) | Lake | 1513097 | Q6475606 | Wikidata, camera within 1.5 km, name search | 16 / 23 | Photo: [2026-08-28, Lake Desire (King County, Washington), 072802.jpg](https://commons.wikimedia.org/wiki/File:2026-08-28,_Lake_Desire_(King_County,_Washington),_072802.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Horseshoe Lake (Kitsap) | Lake | 1505623 | Q109609634 | Wikidata, camera within 1.5 km, name search | 0 / 4 | No photo: no licensed photograph that can be tied to this water |
| Rapjohn Lake (Pierce) | Lake | 1524875 | Q49308770 | Wikidata, camera within 1.5 km, category Rapjohn Lake, name search | 4 / 8 | Photo: [Rapjohn Lake (2022-02-11), 01.jpg](https://commons.wikimedia.org/wiki/File:Rapjohn_Lake_(2022-02-11),_01.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Steel Lake (King) | Lake | 1510741 | Q49311579 | Wikidata, camera within 1.5 km, name search | 0 / 50 | No photo: no licensed photograph that can be tied to this water |
| Bosworth Lake (Snohomish) | Lake | 1516812 | Q49299749 | Wikidata, camera within 1.5 km, name search | 0 / 4 | No photo: no licensed photograph that can be tied to this water |
| Cottage Lake (King) | Lake | 1504157 | Q49300970 | Wikidata, camera within 1.5 km, category Cottage Lake, name search | 65 / 65 | Photo: [Cottage Lake (Washington) 2026 - 04.jpg](https://commons.wikimedia.org/wiki/File:Cottage_Lake_(Washington)_2026_-_04.jpg), Joe Mabel, CC BY-SA 4.0 |
| Wildcat Lake (Kitsap) | Lake | 1528139 | Q104219082 | Wikidata, camera within 1.5 km, name search | 0 / 7 | No photo: no licensed photograph that can be tied to this water |
| Flowing Lake (Snohomish) | Lake | 1519659 | Q114896439 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Lake Roesiger (Snohomish) | Lake | 1525185 | Q114922311 | Wikidata, camera within 1.5 km, name search | 0 / 3 | No photo: no licensed photograph that can be tied to this water |
| Angle Lake (King) | Lake | 1503037 | Q4763342 | Wikidata, camera within 1.5 km, category Angle Lake, name search | 65 / 84 | Photo: [Angle Lake 8265.JPG](https://commons.wikimedia.org/wiki/File:Angle_Lake_8265.JPG), Walter Siegmund, CC BY-SA 3.0 |
| Panther Lake (Kitsap) | Lake | 1524178 | Q104093101 | Wikidata, camera within 1.5 km, name search | 0 / 4 | No photo: no licensed photograph that can be tied to this water |
| Pine Lake (King) | Lake | 1507441 | Q7195246 | Wikidata, camera within 1.5 km, name search | 50 / 51 | Photo: [Pine lake.jpg](https://commons.wikimedia.org/wiki/File:Pine_lake.jpg), KurtClark, CC BY 2.0 |
| Jackson Lake (Pierce) | Lake | 1505780 | Q109685595 | Wikidata, camera within 1.5 km, name search | 0 / 4 | No photo: no licensed photograph that can be tied to this water |
| Bonney Lake (Pierce) | Lake | 1503475 | Q106466205 | Wikidata, camera within 1.5 km, name search | 14 / 21 | No photo: candidates show a highway marker, buses, a medical building and plants, not the lake |
| Carney Lake (Pierce) | Lake | 1517410 | Q49300294 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Wapato Lake (Pierce) | Lake | 1509286 | none | Wikidata, camera within 1.5 km, name search | 0 / 4 | No photo: no licensed photograph that can be tied to this water |
| Lake Goodwin (Snohomish) | Lake | 1505182 | Q6476016 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Langlois Lake (King) | Lake | 1506077 | Q49303928 | Wikidata, camera within 1.5 km, category Langlois Lake, name search | 18 / 34 | Photo: [2022-06-30, Langlois Lake of King County, Washington, 02.jpg](https://commons.wikimedia.org/wiki/File:2022-06-30,_Langlois_Lake_of_King_County,_Washington,_02.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Mission Lake (Kitsap) | Lake | 1523274 | Q49305942 | Wikidata, camera within 1.5 km, name search | 0 / 14 | No photo: no licensed photograph that can be tied to this water |
| Lake Howard (Snohomish) | Lake | 1505638 | none | Wikidata, camera within 1.5 km, name search | 0 / 3 | No photo: no licensed photograph that can be tied to this water |
| Spanaway Lake (Pierce) | Lake | 1508577 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Mount Rainier from Spanaway Lake, Washington (BAR 281).jpeg](https://commons.wikimedia.org/wiki/File:Mount_Rainier_from_Spanaway_Lake,_Washington_(BAR_281).jpeg), Albert Henry Barnes, Public domain |
| Deep Lake (King) | Lake | 1518598 | Q49301482 | Wikidata, camera within 1.5 km, category Deep Lake (King County, Washington), name search | 20 / 23 | Photo: [Fishing 0128.jpg](https://commons.wikimedia.org/wiki/File:Fishing_0128.jpg), Chris Light, CC BY-SA 4.0 |
| North Lake (King) | Lake | 1507080 | none | Wikidata, camera within 1.5 km, name search | 0 / 47 | No photo: no licensed photograph that can be tied to this water |
| Riley Lake (Snohomish) | Lake | 1525053 | none | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Shadow Lake (King) | Lake | 1508239 | none | Wikidata, camera within 1.5 km, name search | 0 / 8 | No photo: no licensed photograph that can be tied to this water |
| Silver Lake (Pierce) | Lake | 1525778 | Q49310540 | Wikidata, camera within 1.5 km, name search | 0 / 1 | No photo: no licensed photograph that can be tied to this water |
| Spring Lake (King) | Lake | 1510725 | none | Wikidata, camera within 1.5 km, category Spring Lake (King County, Washington), name search | 5 / 13 | Photo: [2022-10-01, Spring Lake of King County, Washington, 01.jpg](https://commons.wikimedia.org/wiki/File:2022-10-01,_Spring_Lake_of_King_County,_Washington,_01.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Storm Lake (Snohomish) | Lake | 1526600 | Q49311914 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Lake Cassidy (Snohomish) | Lake | 1531414 | Q113389183 | Wikidata, camera within 1.5 km, category Lake Cassidy, name search | 3 / 4 | Photo: [Lake Cassidy 01.jpg](https://commons.wikimedia.org/wiki/File:Lake_Cassidy_01.jpg), Joe Mabel, CC BY-SA 3.0 |
| Wagner Lake (Snohomish) | Lake | 1527748 | none | Wikidata, camera within 1.5 km, name search | 0 / 2 | No photo: no licensed photograph that can be tied to this water |
| Wilderness Lake (King) | Lake | 1533061 | Q6478491 | Wikidata, camera within 1.5 km, category Lake Wilderness, name search | 64 / 66 | Photo: [2025-01-18, Wilderness Lake of King County, Washington, 085121.jpg](https://commons.wikimedia.org/wiki/File:2025-01-18,_Wilderness_Lake_of_King_County,_Washington,_085121.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Lake Sawyer (King) | Lake | 1513479 | Q49701580 | Wikidata, camera within 1.5 km, name search | 23 / 27 | Photo: [Lake Sawyer 01.jpg](https://commons.wikimedia.org/wiki/File:Lake_Sawyer_01.jpg), Joe Mabel, CC BY-SA 4.0 |
| Lake Tapps (Pierce) | Lake | 1531869 | Q254006 | Wikidata, camera within 1.5 km, category Lake Tapps, name search | 57 / 65 | Photo: [2023-01-09, Lake Tapps of Pierce County, Washington, 04.jpg](https://commons.wikimedia.org/wiki/File:2023-01-09,_Lake_Tapps_of_Pierce_County,_Washington,_04.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Rattlesnake Lake (King) | Lake | 1524892 | Q7296006 | Wikidata, camera within 1.5 km, category Rattlesnake Lake, name search | 43 / 80 | Photo: [Rattlesnake Lake.jpg](https://commons.wikimedia.org/wiki/File:Rattlesnake_Lake.jpg), Steven Pavlov, CC BY-SA 3.0 |
| Lake Margaret (King) | Lake | 1522727 | Q49701512 | Wikidata, camera within 1.5 km, category Lake Margaret (King County, Washington), name search | 6 / 9 | Photo: [Lake Margaret of King County, Washington (2022-04-04), 03.jpg](https://commons.wikimedia.org/wiki/File:Lake_Margaret_of_King_County,_Washington_(2022-04-04),_03.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Crabapple Lake (Snohomish) | Lake | 1504242 | none | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Lake Armstrong (Snohomish) | Lake | 1515951 | none | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Lake Dolloff (King) | Lake | 1510398 | Q49303645 | Wikidata, camera within 1.5 km, name search | 0 / 40 | No photo: no licensed photograph that can be tied to this water |
| Lake Fenwick (King) | Lake | 1504846 | Q49303666 | Wikidata, camera within 1.5 km, name search | 5 / 10 | Photo: [Fishing pier 7934.jpg](https://commons.wikimedia.org/wiki/File:Fishing_pier_7934.jpg), Chris Light, CC BY-SA 4.0 |
| Fish Lake (King) | Lake | 1519589 | Q49302388 | Wikidata, camera within 1.5 km, name search | 2 / 5 | No photo: the only photographs are high aerials in which the lake is a small part of the frame |
| Fivemile Lake (King) | Lake | 1513111 | Q49302401 | Wikidata, camera within 1.5 km, name search | 2 / 12 | Photo: [Five Mile Lake Park, Auburn, WA.jpg](https://commons.wikimedia.org/wiki/File:Five_Mile_Lake_Park,_Auburn,_WA.jpg), Ron Clausen, CC BY-SA 4.0 |
| Fortson Ponds (Snohomish) | Lake | 1519708 | none | Wikidata, camera within 1.5 km, name search | 0 / 3 | No photo: no licensed photograph that can be tied to this water |
| Haller Lake (King) | Lake | 1505353 | Q5642894 | Wikidata, camera within 1.5 km, category Haller Lake, Seattle, Washington, name search | 7 / 49 | No photo: the only photograph of the lake is a 5:1 panorama, 172 px high at page width |
| Lake Holm (King) | Lake | 1513173 | none | Wikidata, camera within 1.5 km, category Lake Holm (King County, Washington), name search | 10 / 12 | Photo: [2022-07-26, Lake Holm of King County, Washington, 01.jpg](https://commons.wikimedia.org/wiki/File:2022-07-26,_Lake_Holm_of_King_County,_Washington,_01.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Lake Ketchum (Snohomish) | Lake | 1505957 | none | Wikidata, camera within 1.5 km, name search | 0 / 3 | No photo: no licensed photograph that can be tied to this water |
| Lake Killarney (King) | Lake | 1505974 | Q49303737 | Wikidata, camera within 1.5 km, name search | 0 / 17 | No photo: no licensed photograph that can be tied to this water |
| Lake Loma (Snohomish) | Lake | 1513153 | none | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Ohop Lake (Pierce) | Lake | 1523976 | Q28446227 | Wikidata, camera within 1.5 km, category Ohop Lake, name search | 29 / 82 | Photo: [Ohop Lake (2020-05-01), 01.jpg](https://commons.wikimedia.org/wiki/File:Ohop_Lake_(2020-05-01),_01.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Panther Lake (Snohomish) | Lake | 1507279 | Q114896351 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Shady Lake (King) | Lake | 1508241 | none | Wikidata, camera within 1.5 km, name search (no answer: search busy) | 0 / 9 | No photo: no licensed photograph that can be tied to this water |
| Lake Shoecraft (Snohomish) | Lake | 1508319 | none | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Bitter Lake (King) | Lake | 1503393 | Q4919013 | Wikidata, camera within 1.5 km, name search | 6 / 35 | Photo: [Bitter Lake, Seattle.jpg](https://commons.wikimedia.org/wiki/File:Bitter_Lake,_Seattle.jpg), ECTran71, CC BY-SA 4.0 |
| Star Lake (King) | Lake | 1508694 | Q49311534 | Wikidata, camera within 1.5 km, name search | 20 / 53 | No photo: candidates show the light-rail station construction site, not the lake |
| Stickney Lake (Snohomish) | Lake | 1513216 | none | Wikidata, camera within 1.5 km, name search | 0 / 1 | No photo: no licensed photograph that can be tied to this water |
| Lake Boren (King) | Lake | 1503483 | Q49303605 | Wikidata, camera within 1.5 km, name search | 1 / 11 | Photo: [Lake Boren (Newcastle, WA).jpg](https://commons.wikimedia.org/wiki/File:Lake_Boren_(Newcastle,_WA).jpg), Gene Bisbee, CC BY 2.0 |
| Lake Whitman (Pierce) | Lake | 1528104 | Q110693196 | Wikidata, camera within 1.5 km, name search | 4 / 4 | Photo: [2024-07-01, Lake Whitman of Pierce County, Washington, 092106.jpg](https://commons.wikimedia.org/wiki/File:2024-07-01,_Lake_Whitman_of_Pierce_County,_Washington,_092106.jpg), Steven Pavlov, CC BY-SA 4.0 |
| Chain Lake (Snohomish) | Lake | 1517604 | Q49300415 | Wikidata, camera within 1.5 km, name search | 0 / 3 | No photo: no licensed photograph that can be tied to this water |
| Walker Lake (King) | Lake | 1527766 | Q49315384 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Lake Koeneman (Kitsap) | Lake | 1519497 | Q49303739 | Wikidata, camera within 1.5 km, name search | 0 / 4 | No photo: no licensed photograph that can be tied to this water |
| Florence Lake (Pierce) | Lake | 1513113 | Q112308610 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Lake Kapowsin (Pierce) | Lake | 1521570 | Q20712183 | Wikidata, camera within 1.5 km, category Lake Kapowsin (Washington), name search | 36 / 38 | Photo: [Boat launch 3842.jpg](https://commons.wikimedia.org/wiki/File:Boat_launch_3842.jpg), Chris Light, CC BY-SA 4.0 |
| Alder Lake (Pierce) | Lake | 1515791 | Q4713623 | Wikidata, camera within 1.5 km, name search | 1 / 13 | Photo: [Alder dam.jpg](https://commons.wikimedia.org/wiki/File:Alder_dam.jpg), twitchChuckTaylor, CC BY-SA 4.0 |
| Lake Evan (Snohomish) | Lake | 1519395 | Q115153309 | Wikidata, camera within 1.5 km, name search | 0 / 0 | No photo: no licensed photograph that can be tied to this water |
| Independence Lake (Snohomish) | Lake | 1521150 | Q115194615 | Wikidata, camera within 1.5 km, name search | 0 / 5 | No photo: no licensed photograph that can be tied to this water |
| Lake Washington (King) | Lake | 1531534 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Lake Washington.JPG](https://commons.wikimedia.org/wiki/File:Lake_Washington.JPG), Maltesen at da.wikipedia, Public domain |
| Lake Sammamish (King) | Lake | 1531115 | — | name search on 2026-12-29 (first round, before this record) | — | Photo: [Lake Sammamish sunset.jpg](https://commons.wikimedia.org/wiki/File:Lake_Sammamish_sunset.jpg), Curt Smith from Bellevue, WA, USA, CC BY 2.0 |
