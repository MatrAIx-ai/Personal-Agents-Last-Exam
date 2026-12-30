# Register audit: every stored emergency rule against its filing

Built by `node dev/register-audit.cjs` from `wsr-parse.json`. Each filing below holds at least one rule for a scoped water; under it, every rule
the App stores, in the order the filing gives them (item 0 is an opening clause such as "it is unlawful to fish for crab ... except as provided").
On 2026-12-29 every filing was read against its saved text (`lawfilesext.leg.wa.gov`, Washington State Register) after the parser was rewritten
for the implementation review of PR #535. Items for waters outside scope (Skagit, Nooksack, Sauk and others, Marine Areas 1-4) are not stored;
they are listed in `wsr-parse.json` as skipped.

Columns: place (areas or waters; a part of an area in brackets, an exclusion after "except"), species, action with its limits, the days it holds
on when it names them, and its dates.

**78 filings, 423 rules.**

## WSR 25-01-016 (Order 24-278, filed 2024-12-05)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00s-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2024-12-06 to 2024-12-31 |
| 00s-1-1 | Areas 5, 6, 8-1, 8-2, 9 | dungeness_crab | open |  | 2024-12-06 to 2024-12-31 |
| 00s-2-1 | Area 7 [Waters south and west of the Village Point line] | dungeness_crab | open |  | 2024-12-06 to 2024-12-31 |
| 00s-3-1 | Area 7 [Waters north and east of the Village Point line] | dungeness_crab | open |  | 2024-12-06 to 2024-12-31 |
| 00s-4-1 | Area 10 | dungeness_crab | open |  | 2024-12-06 to 2024-12-31 |
| 00s-5-1 | Area 11 | dungeness_crab | open |  | 2024-12-06 to 2024-12-31 |
| 00s-6-1 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open |  | 2024-12-06 to 2024-12-31 |
| 00s-7-1 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2024-12-06 to 2024-12-31 |
| 00s-8-1 | Area 13 | dungeness_crab | close |  | 2024-12-06 to 2024-12-31 |

## WSR 25-05-052 (Order 25-23, filed 2025-02-13)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00j-1-1 | Area 5 | salmon | close |  | 2025-03-16 to 2025-04-13 |
| 00j-1-2 | Area 5 | salmon | open daily_limit=1 |  | 2025-04-14 to 2025-04-30 |
| 00j-1-3 | Area 5 | coho, chum, pink, sockeye | retention_change retain=false |  | 2025-04-14 to 2025-04-30 |
| 00j-1-4 | Area 5 | chinook | retention_change marked_only=true |  | 2025-04-14 to 2025-04-30 |
| 00j-2-1 | Area 10 except Agate Pass, Year-round piers | salmon | close |  | 2025-03-16 to 2025-04-01 |
| 00j-2-2 | Area 10 except Agate Pass, Year-round piers | salmon | open daily_limit=2 | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-2-3 | Area 10 except Agate Pass, Year-round piers | chinook | retention_change marked_only=true | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-2-4 | Area 10 except Agate Pass, Year-round piers | chum | retention_change retain=false | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-2-5 | Area 10 except Agate Pass, Year-round piers | chinook | limit_change daily_limit=1 | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-3-1 | Area 11 except Year-round piers | salmon | close |  | 2025-03-16 to 2025-04-01 |
| 00j-3-2 | Area 11 except Year-round piers | salmon | open daily_limit=2 | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-3-3 | Area 11 except Year-round piers | chinook | retention_change marked_only=true | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-3-4 | Area 11 except Year-round piers | chum | retention_change retain=false | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-3-5 | Area 11 except Year-round piers | chinook | limit_change daily_limit=1 | only Wed/Thu/Fri/Sat | 2025-04-02 to 2025-04-30 |
| 00j-3-6 | Area 11 [Commencement Bay] | salmon | close |  | 2025-04-02 to 2025-04-30 |

## WSR 25-08-087 (Order 25-48, filed 2025-04-02)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00u-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2025-04-02 to further notice |
| 00u-5-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2025-04-03 to 2025-06-30 |
| 00u-6-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2025-04-02 to further notice |

## WSR 25-09-029 (Order 25-52, filed 2025-04-07)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00k-1-1 | Area 5 | salmon | close |  | 2025-04-07 to 2025-04-13 |
| 00k-1-2 | Area 5 | salmon | open daily_limit=1 |  | 2025-04-14 to 2025-04-30 |
| 00k-1-3 | Area 5 | coho, chum, pink, sockeye | retention_change retain=false |  | 2025-04-14 to 2025-04-30 |
| 00k-1-4 | Area 5 | chinook | retention_change marked_only=true |  | 2025-04-14 to 2025-04-30 |
| 00k-2-1 | Area 10 except Year-round piers | salmon | close |  | 2025-04-09 to 2025-04-30 |
| 00k-3-1 | Area 11 except Year-round piers | salmon | open daily_limit=2 | only Wed/Thu/Fri/Sat | 2025-04-07 to 2025-04-30 |
| 00k-3-2 | Area 11 except Year-round piers | chinook | retention_change marked_only=true | only Wed/Thu/Fri/Sat | 2025-04-07 to 2025-04-30 |
| 00k-3-3 | Area 11 except Year-round piers | chum | retention_change retain=false | only Wed/Thu/Fri/Sat | 2025-04-07 to 2025-04-30 |
| 00k-3-4 | Area 11 except Year-round piers | chinook | limit_change daily_limit=1 | only Wed/Thu/Fri/Sat | 2025-04-07 to 2025-04-30 |
| 00k-3-5 | Area 11 [Commencement Bay] | salmon | close |  | 2025-04-07 to 2025-04-30 |

## WSR 25-10-003 (Order 25-62, filed 2025-04-23)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00l-1-1 | Area 5 | salmon | open daily_limit=1 |  | 2025-04-23 to 2025-04-24 |
| 00l-1-2 | Area 5 | coho, chum, pink, sockeye | retention_change retain=false |  | 2025-04-23 to 2025-04-24 |
| 00l-1-3 | Area 5 | chinook | retention_change marked_only=true |  | 2025-04-23 to 2025-04-24 |
| 00l-1-4 | Area 5 | salmon | open daily_limit=2 |  | 2025-04-25 to 2025-04-30 |
| 00l-1-5 | Area 5 | coho, chum, pink, sockeye | retention_change retain=false |  | 2025-04-25 to 2025-04-30 |
| 00l-1-6 | Area 5 | chinook | retention_change marked_only=true |  | 2025-04-25 to 2025-04-30 |
| 00l-2-1 | Area 10 except Year-round piers | salmon | close |  | 2025-04-23 to 2025-04-30 |
| 00l-3-1 | Area 11 except Year-round piers | salmon | open daily_limit=2 | only Wed/Thu/Fri/Sat | 2025-04-23 to 2025-04-25 |
| 00l-3-2 | Area 11 except Year-round piers | chinook | retention_change marked_only=true | only Wed/Thu/Fri/Sat | 2025-04-23 to 2025-04-25 |
| 00l-3-3 | Area 11 except Year-round piers | chum | retention_change retain=false | only Wed/Thu/Fri/Sat | 2025-04-23 to 2025-04-25 |
| 00l-3-4 | Area 11 except Year-round piers | chinook | limit_change daily_limit=1 | only Wed/Thu/Fri/Sat | 2025-04-23 to 2025-04-25 |
| 00l-3-5 | Area 11 [Commencement Bay] | salmon | close |  | 2025-04-23 to 2025-04-25 |
| 00l-3-6 | Area 11 except Year-round piers | salmon | close |  | 2025-04-26 to 2025-04-30 |

## WSR 25-11-032 (Order 25-78, filed 2025-05-14)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00m-1-1 | Area 13 | salmon | close |  | 2025-05-15 to further notice |

## WSR 25-11-060 (Order 25-83, filed 2025-05-16)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00v-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2025-05-16 to further notice |
| 00v-5-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2025-05-16 to 2025-06-30 |
| 00v-6-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2025-05-16 to further notice |

## WSR 25-11-069 (Order 25-86, filed 2025-05-20)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00n-1-1 | Area 8-2 [Tulalip Terminal Area] | salmon | open daily_limit=2 | each week Fri 00:01 to Mon 11:59 | 2025-05-23 to 2025-09-01 |
| 00n-1-2 | Area 8-2 [Tulalip Terminal Area] | salmon | close | only on 2025-06-21 | 2025-05-23 to 2025-09-01 |
| 00n-1-3 | Area 8-2 [Tulalip Terminal Area] | chum | retention_change retain=false | each week Fri 00:01 to Mon 11:59 | 2025-05-23 to 2025-09-01 |
| 00n-1-4 | Area 8-2 [Tulalip Terminal Area] | pink | retention_change retain=false | each week Fri 00:01 to Mon 11:59 | 2025-05-23 to 2025-09-01 |

## WSR 25-12-021 (Order 25-88, filed 2025-05-23)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00j-3-1 | Snoqualmie River [From Hwy. 202 Bridge at Fall City to Snoqualmie Falls] | game_fish | open |  | 2025-05-24 to 2025-07-13 |
| 00j-3-2 | Snoqualmie River [From Hwy. 202 Bridge at Fall City to Snoqualmie Falls] | cutthroat_trout | limit_change min_size_in=14 |  | 2025-05-24 to 2025-07-13 |

## WSR 25-13-007 (Order 25-111, filed 2025-06-05)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00w-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2025-06-09 to further notice |
| 00w-5-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2025-06-09 to 2025-06-30 |
| 00w-6-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2025-06-09 to further notice |

## WSR 25-13-020 (Order 25-108, filed 2025-06-06)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00n-1-1 | Skykomish River [From the mouth to Wallace River] | salmon | open daily_limit=4 |  | 2025-06-10 to 2025-07-10 |
| 00n-1-2 | Skykomish River [From the mouth to Wallace River] | coho, chum, pink, sockeye | retention_change retain=false |  | 2025-06-10 to 2025-07-10 |
| 00n-1-3 | Skykomish River [From the mouth to Wallace River] | chinook | retention_change marked_only=true |  | 2025-06-10 to 2025-07-10 |
| 00n-1-4 | Skykomish River [From the mouth to Wallace River] | trout | open |  | 2025-06-10 to 2025-07-10 |
| 00n-1-5 | Skykomish River [From the mouth to Wallace River] | cutthroat_trout | limit_change min_size_in=14 |  | 2025-06-10 to 2025-07-10 |
| 00n-1-6 | Skykomish River [From the mouth to Wallace River] | game_fish | open |  | 2025-06-10 to 2025-07-10 |
| 00n-1-7 | Skykomish River [From the Railroad Bridge at Big Eddy to the confluence of North and South forks] | trout | open |  | 2025-06-10 to 2025-07-13 |
| 00n-1-8 | Skykomish River [From the Railroad Bridge at Big Eddy to the confluence of North and South forks] | cutthroat_trout | limit_change min_size_in=14 |  | 2025-06-10 to 2025-07-13 |
| 00n-1-9 | Skykomish River [From the Railroad Bridge at Big Eddy to the confluence of North and South forks] | game_fish | open |  | 2025-06-10 to 2025-07-13 |

## WSR 25-13-058 (Order 25-117, filed 2025-06-12)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00q-1-1 | Skykomish River [From the mouth to Wallace River] | salmon | open daily_limit=4 |  | 2025-06-12 to 2025-07-10 |
| 00q-1-2 | Skykomish River [From the mouth to Wallace River] | coho, chum, pink, sockeye | retention_change retain=false |  | 2025-06-12 to 2025-07-10 |
| 00q-1-3 | Skykomish River [From the mouth to Wallace River] | chinook | retention_change marked_only=true |  | 2025-06-12 to 2025-07-10 |
| 00q-1-4 | Skykomish River [From the mouth to Wallace River] | trout | open |  | 2025-06-12 to 2025-07-10 |
| 00q-1-5 | Skykomish River [From the mouth to Wallace River] | cutthroat_trout | limit_change min_size_in=14 |  | 2025-06-12 to 2025-07-10 |
| 00q-1-6 | Skykomish River [From the mouth to Wallace River] | game_fish | open |  | 2025-06-12 to 2025-07-10 |
| 00q-1-7 | Skykomish River [From the mouth to Wallace River] | all | gear_change gear |  | 2025-06-12 to 2025-07-10 |
| 00q-1-8 | Skykomish River [From the Railroad Bridge at Big Eddy to the confluence of North and South forks] | trout | open |  | 2025-06-12 to 2025-07-13 |
| 00q-1-9 | Skykomish River [From the Railroad Bridge at Big Eddy to the confluence of North and South forks] | cutthroat_trout | limit_change min_size_in=14 |  | 2025-06-12 to 2025-07-13 |
| 00q-1-10 | Skykomish River [From the Railroad Bridge at Big Eddy to the confluence of North and South forks] | game_fish | open |  | 2025-06-12 to 2025-07-13 |

## WSR 25-13-062 (Order 25-116, filed 2025-06-12)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00t-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2025-07-03 to 2025-09-30 |
| 00t-1-1 | Areas 5, 6, 8-1, 8-2, 9 | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2025-07-03 to 2025-09-01 |
| 00t-2-1 | Area 7 [Waters south and west of the Village Point line] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2025-07-17 to 2025-09-29 |
| 00t-3-1 | Area 10 | dungeness_crab | open | only Sun/Mon | 2025-07-06 to 2025-09-01 |
| 00t-4-1 | Area 11 | dungeness_crab | open | only Sun/Mon | 2025-07-06 to 2025-09-01 |
| 00t-5-1 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2025-07-03 to 2025-09-01 |
| 00t-6-1 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2025-07-03 to 2025-09-30 |
| 00t-7-1 | Area 13 | dungeness_crab | close |  | 2025-07-03 to 2025-09-30 |

## WSR 25-13-070 (Order 25-118, filed 2025-06-13)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00p-1-1 | Area 8-2 [Tulalip Terminal Area] | salmon | open daily_limit=2 | each week Fri 00:01 to Sat 23:59 | 2025-06-15 to 2025-09-01 |
| 00p-1-2 | Area 8-2 [Tulalip Terminal Area] | salmon | close | only on 2025-06-21 | 2025-06-15 to 2025-09-01 |
| 00p-1-3 | Area 8-2 [Tulalip Terminal Area] | chum | retention_change retain=false | each week Fri 00:01 to Sat 23:59 | 2025-06-15 to 2025-09-01 |
| 00p-1-4 | Area 8-2 [Tulalip Terminal Area] | pink | retention_change retain=false | each week Fri 00:01 to Sat 23:59 | 2025-06-15 to 2025-09-01 |

## WSR 25-14-001 (Order 25-120, filed 2025-06-18)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00q-1-1 | Area 11 except Year-round piers | salmon | open daily_limit=2 |  | 2025-06-20 to 2025-06-30 |
| 00q-1-2 | Area 11 except Year-round piers | chum | retention_change retain=false |  | 2025-06-20 to 2025-06-30 |
| 00q-1-3 | Area 11 except Year-round piers | chinook | retention_change marked_only=true |  | 2025-06-20 to 2025-06-30 |
| 00q-1-4 | Area 11 [Commencement Bay] | salmon | close |  | 2025-06-20 to 2025-06-30 |

## WSR 25-14-050 (Order 25-131, filed 2025-06-25)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00r-1-1 | Area 5 | salmon | open daily_limit=2 |  | 2025-07-01 to 2025-07-16 |
| 00r-1-2 | Area 5 | chum | retention_change retain=false |  | 2025-07-01 to 2025-07-16 |
| 00r-1-3 | Area 5 | sockeye | retention_change retain=false |  | 2025-07-01 to 2025-07-16 |
| 00r-1-4 | Area 5 | chinook | retention_change marked_only=true |  | 2025-07-01 to 2025-07-16 |
| 00r-1-5 | Area 5 | coho | retention_change marked_only=true |  | 2025-07-01 to 2025-07-16 |
| 00r-1-6 | Area 5 | chinook | limit_change daily_limit=1 |  | 2025-07-01 to 2025-07-16 |
| 00r-1-7 | Area 5 | pink | limit_change daily_limit=4 |  | 2025-07-01 to 2025-07-16 |
| 00r-2-1 | Area 6 | salmon | open daily_limit=2 |  | 2025-07-01 to 2025-07-16 |
| 00r-2-2 | Area 6 | chum | retention_change retain=false |  | 2025-07-01 to 2025-07-16 |
| 00r-2-3 | Area 6 | sockeye | retention_change retain=false |  | 2025-07-01 to 2025-07-16 |
| 00r-2-4 | Area 6 | chinook | retention_change marked_only=true |  | 2025-07-01 to 2025-07-16 |
| 00r-2-5 | Area 6 | coho | retention_change marked_only=true |  | 2025-07-01 to 2025-07-16 |
| 00r-2-6 | Area 6 | chinook | limit_change daily_limit=1 |  | 2025-07-01 to 2025-07-16 |
| 00r-2-7 | Area 6 | pink | limit_change daily_limit=4 |  | 2025-07-01 to 2025-07-16 |
| 00r-2-8 | Area 6 [Waters east of the Ediz Hook buoy line] | salmon | retention_change retain=false |  | 2025-07-01 to 2025-07-16 |
| 00r-2-9 | Area 6 [Port Angeles Harbor] | salmon | close |  | 2025-07-01 to 2025-07-16 |
| 00r-2-10 | Area 6 [Dungeness Bay] | salmon | close |  | 2025-07-01 to 2025-07-16 |
| 00r-2-11 | Area 6 [Waters of Discovery Bay from the mouths of Snow and Salmon creeks to the overhead utility lines that cross Discovery Bay] | salmon | close |  | 2025-07-01 to 2025-07-16 |
| 00r-3-1 | Area 10 [Sinclair Inlet and Port Orchard] | salmon | open daily_limit=3 |  | 2025-07-16 to 2025-07-16 |
| 00r-3-2 | Area 10 [Sinclair Inlet and Port Orchard] | chum | retention_change retain=false |  | 2025-07-16 to 2025-07-16 |
| 00r-3-3 | Area 10 [Sinclair Inlet and Port Orchard] | chinook | retention_change marked_only=true |  | 2025-07-16 to 2025-07-16 |
| 00r-3-4 | Area 10 [Sinclair Inlet and Port Orchard] | pink | limit_change daily_limit=4 |  | 2025-07-16 to 2025-07-16 |
| 00r-4-1 | Area 12 [Waters north of Ayock Point] | salmon | close |  | 2025-07-01 to 2025-07-10 |
| 00r-4-2 | Area 12 [Waters north of Ayock Point] | salmon | open daily_limit=4 |  | 2025-07-11 to 2025-07-16 |
| 00r-4-3 | Area 12 [Waters north of Ayock Point] | chum | retention_change retain=false |  | 2025-07-11 to 2025-07-16 |
| 00r-4-4 | Area 12 [Waters north of Ayock Point] | sockeye | retention_change retain=false |  | 2025-07-11 to 2025-07-16 |
| 00r-4-5 | Area 12 [Waters north of Ayock Point] | chinook | retention_change retain=false |  | 2025-07-11 to 2025-07-16 |
| 00r-4-6 | Area 12 [Waters north of Ayock Point] | coho | retention_change marked_only=true |  | 2025-07-11 to 2025-07-16 |
| 00r-4-7 | Area 12 [Waters north of Ayock Point] | pink | limit_change daily_limit=6 |  | 2025-07-11 to 2025-07-16 |
| 00r-4-8 | Area 12 [Waters south of Ayock Point] | salmon | open daily_limit=4 |  | 2025-07-01 to 2025-07-16 |
| 00r-4-9 | Area 12 [Waters south of Ayock Point] | chum | retention_change retain=false |  | 2025-07-01 to 2025-07-16 |
| 00r-4-10 | Area 12 [Waters south of Ayock Point] | sockeye | retention_change retain=false |  | 2025-07-01 to 2025-07-16 |
| 00r-4-11 | Area 12 [Waters south of Ayock Point] | chinook | retention_change marked_only=true |  | 2025-07-01 to 2025-07-16 |
| 00r-4-12 | Area 12 [Waters south of Ayock Point] | coho | retention_change marked_only=true |  | 2025-07-01 to 2025-07-16 |
| 00r-4-13 | Area 12 [Waters south of Ayock Point] | pink | limit_change daily_limit=6 |  | 2025-07-01 to 2025-07-16 |
| 00r-5-1 | Area 13 | salmon | close |  | 2025-07-01 to 2025-07-16 |

## WSR 25-15-038 (Order 25-140, filed 2025-07-08)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00s-1-1 | Area 8-2 [Tulalip Terminal Area] | salmon | open daily_limit=1 | each week Fri 00:01 to Sat 23:59 | 2025-07-11 to 2025-09-01 |
| 00s-1-2 | Area 8-2 [Tulalip Terminal Area] | chum | retention_change retain=false | each week Fri 00:01 to Sat 23:59 | 2025-07-11 to 2025-09-01 |
| 00s-1-3 | Area 8-2 [Tulalip Terminal Area] | pink | retention_change retain=false | each week Fri 00:01 to Sat 23:59 | 2025-07-11 to 2025-09-01 |

## WSR 25-15-149 (Order 25-151, filed 2025-07-22)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00t-1-1 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | salmon | open daily_limit=2 min_size_in=22 |  | 2025-07-24 to 2025-07-26 |
| 00t-1-2 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chum | retention_change retain=false |  | 2025-07-24 to 2025-07-26 |
| 00t-1-3 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | retention_change marked_only=true |  | 2025-07-24 to 2025-07-26 |
| 00t-1-4 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-07-24 to 2025-07-26 |
| 00t-2-1 | Area 11 except Commencement Bay, Year-round piers | salmon | open daily_limit=2 min_size_in=22 |  | 2025-07-24 to 2025-07-31 |
| 00t-2-2 | Area 11 except Commencement Bay, Year-round piers | chum | retention_change retain=false |  | 2025-07-24 to 2025-07-31 |
| 00t-2-3 | Area 11 except Commencement Bay, Year-round piers | chinook | retention_change marked_only=true |  | 2025-07-24 to 2025-07-31 |
| 00t-2-4 | Area 11 except Commencement Bay, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-07-24 to 2025-07-31 |
| 00t-2-5 | Area 11 except Commencement Bay, Year-round piers | salmon | open daily_limit=2 min_size_in=22 |  | 2025-08-01 to 2025-09-30 |
| 00t-2-6 | Area 11 except Commencement Bay, Year-round piers | chum | retention_change retain=false |  | 2025-08-01 to 2025-09-30 |
| 00t-2-7 | Area 11 except Commencement Bay, Year-round piers | chinook | retention_change marked_only=true |  | 2025-08-01 to 2025-09-30 |
| 00t-2-8 | Area 11 except Commencement Bay, Year-round piers | pink | limit_change daily_limit=4 |  | 2025-08-01 to 2025-09-30 |
| 00t-3-1 | Area 11 [Commencement Bay] | salmon | close |  | 2025-07-01 to 2025-07-31 |
| 00t-3-2 | Area 11 [Commencement Bay] | salmon | open daily_limit=2 min_size_in=22 |  | 2025-08-01 to 2025-09-30 |
| 00t-3-3 | Area 11 [Commencement Bay] | chum | retention_change retain=false |  | 2025-08-01 to 2025-09-30 |
| 00t-3-4 | Area 11 [Commencement Bay] | chinook | retention_change marked_only=true |  | 2025-08-01 to 2025-09-30 |
| 00t-3-5 | Area 11 [Commencement Bay] | pink | limit_change daily_limit=4 |  | 2025-08-01 to 2025-09-30 |

## WSR 25-16-006 (Order 25-155, filed 2025-07-23)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00u-1-1 | Area 7 except Bellingham Bay | salmon | open daily_limit=2 |  | 2025-07-25 to 2025-07-25 |
| 00u-1-2 | Area 7 except Bellingham Bay | chum | retention_change retain=false |  | 2025-07-25 to 2025-07-25 |
| 00u-1-3 | Area 7 except Bellingham Bay | sockeye | retention_change retain=false |  | 2025-07-25 to 2025-07-25 |
| 00u-1-4 | Area 7 except Bellingham Bay | chinook | retention_change marked_only=true |  | 2025-07-25 to 2025-07-25 |
| 00u-1-5 | Area 7 except Bellingham Bay | coho | retention_change marked_only=true |  | 2025-07-25 to 2025-07-25 |
| 00u-1-6 | Area 7 except Bellingham Bay | chinook | limit_change daily_limit=1 |  | 2025-07-25 to 2025-07-25 |
| 00u-1-7 | Area 7 except Bellingham Bay | pink | limit_change daily_limit=4 |  | 2025-07-25 to 2025-07-25 |
| 00u-2-1 | Area 9 except Northern Hood Canal (south of Foulweather Bluff-Olele Point) | salmon | open daily_limit=2 |  | 2025-07-25 to 2025-07-25 |
| 00u-2-2 | Area 9 except Northern Hood Canal (south of Foulweather Bluff-Olele Point) | chum | retention_change retain=false |  | 2025-07-25 to 2025-07-25 |
| 00u-2-3 | Area 9 except Northern Hood Canal (south of Foulweather Bluff-Olele Point) | sockeye | retention_change retain=false |  | 2025-07-25 to 2025-07-25 |
| 00u-2-4 | Area 9 except Northern Hood Canal (south of Foulweather Bluff-Olele Point) | chinook | retention_change marked_only=true |  | 2025-07-25 to 2025-07-25 |
| 00u-2-5 | Area 9 except Northern Hood Canal (south of Foulweather Bluff-Olele Point) | coho | retention_change marked_only=true |  | 2025-07-25 to 2025-07-25 |
| 00u-2-6 | Area 9 except Northern Hood Canal (south of Foulweather Bluff-Olele Point) | chinook | limit_change daily_limit=1 |  | 2025-07-25 to 2025-07-25 |

## WSR 25-16-049 (Order 25-161, filed 2025-07-30)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00v-1-1 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | salmon | open daily_limit=2 |  | 2025-07-31 to 2025-07-31 |
| 00v-1-2 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chum | retention_change retain=false |  | 2025-07-31 to 2025-07-31 |
| 00v-1-3 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | retention_change marked_only=true |  | 2025-07-31 to 2025-07-31 |
| 00v-1-4 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-07-31 to 2025-07-31 |
| 00v-1-5 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | salmon | open daily_limit=2 |  | 2025-08-01 to 2025-08-02 |
| 00v-1-6 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chum | retention_change retain=false |  | 2025-08-01 to 2025-08-02 |
| 00v-1-7 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | retention_change marked_only=true |  | 2025-08-01 to 2025-08-02 |
| 00v-1-8 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-08-01 to 2025-08-02 |
| 00v-1-9 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | pink | limit_change daily_limit=4 |  | 2025-08-01 to 2025-08-02 |
| 00v-2-1 | Area 11 except Commencement Bay, Year-round piers | salmon | open daily_limit=2 |  | 2025-07-30 to 2025-07-31 |
| 00v-2-2 | Area 11 except Commencement Bay, Year-round piers | chum | retention_change retain=false |  | 2025-07-30 to 2025-07-31 |
| 00v-2-3 | Area 11 except Commencement Bay, Year-round piers | chinook | retention_change marked_only=true |  | 2025-07-30 to 2025-07-31 |
| 00v-2-4 | Area 11 except Commencement Bay, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-07-30 to 2025-07-31 |

## WSR 25-16-054 (Order 25-164, filed 2025-07-30)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00w-1-1 | Area 7 except Bellingham Bay | salmon | open daily_limit=2 |  | 2025-08-01 to 2025-08-01 |
| 00w-1-2 | Area 7 except Bellingham Bay | chum | retention_change retain=false |  | 2025-08-01 to 2025-08-01 |
| 00w-1-3 | Area 7 except Bellingham Bay | sockeye | retention_change retain=false |  | 2025-08-01 to 2025-08-01 |
| 00w-1-4 | Area 7 except Bellingham Bay | chinook | retention_change marked_only=true |  | 2025-08-01 to 2025-08-01 |
| 00w-1-5 | Area 7 except Bellingham Bay | coho | retention_change marked_only=true |  | 2025-08-01 to 2025-08-01 |
| 00w-1-6 | Area 7 except Bellingham Bay | chinook | limit_change daily_limit=1 |  | 2025-08-01 to 2025-08-01 |
| 00w-1-7 | Area 7 except Bellingham Bay | pink | limit_change daily_limit=4 |  | 2025-08-01 to 2025-08-01 |

## WSR 25-16-067 (Order 25-165, filed 2025-08-01)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00u-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2025-08-09 to 2025-09-30 |
| 00u-1-1 | Areas 5, 6, 8-1, 8-2, 9 | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2025-08-01 to 2025-09-01 |
| 00u-2-1 | Area 7 [Waters north and east of the Village Point line] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2025-08-09 to 2025-09-29 |
| 00u-3-1 | Area 7 [Waters south and west of the Village Point line] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2025-08-01 to 2025-09-29 |
| 00u-4-1 | Area 10 | dungeness_crab | open | only Sun/Mon | 2025-08-01 to 2025-09-01 |
| 00u-5-1 | Area 11 | dungeness_crab | open | only Sun/Mon | 2025-08-01 to 2025-09-01 |
| 00u-6-1 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2025-08-01 to 2025-09-01 |
| 00u-7-1 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2025-08-09 to 2025-09-30 |
| 00u-8-1 | Area 13 | dungeness_crab | close |  | 2025-08-09 to 2025-09-30 |

## WSR 25-17-003 (Order 25-170, filed 2025-08-06)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00x-1-1 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | salmon | open daily_limit=2 |  | 2025-08-09 to 2025-08-09 |
| 00x-1-2 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chum | retention_change retain=false |  | 2025-08-09 to 2025-08-09 |
| 00x-1-3 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | retention_change marked_only=true |  | 2025-08-09 to 2025-08-09 |
| 00x-1-4 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-08-09 to 2025-08-09 |
| 00x-1-5 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | pink | limit_change daily_limit=4 |  | 2025-08-09 to 2025-08-09 |

## WSR 25-17-015 (Order 25-173, filed 2025-08-08)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00y-1-1 | Area 6 | salmon | close |  | 2025-08-11 to 2025-08-15 |

## WSR 25-17-022 (Order 25-172, filed 2025-08-11)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00z-1-1 | Green River [From Auburn Black Diamond Road upstream to the Tacoma Municipal Boundary Marker] | game_fish | close |  | 2025-09-16 to 2025-10-31 |

## WSR 25-17-024 (Order 25-179, filed 2025-08-12)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00z-1-1 | Area 5 except Kydaka Point Area | salmon | open daily_limit=2 |  | 2025-08-13 to 2025-08-15 |
| 00z-1-2 | Area 5 except Kydaka Point Area | chinook | retention_change retain=false |  | 2025-08-13 to 2025-08-15 |
| 00z-1-3 | Area 5 except Kydaka Point Area | chum | retention_change retain=false |  | 2025-08-13 to 2025-08-15 |
| 00z-1-4 | Area 5 except Kydaka Point Area | sockeye | retention_change retain=false |  | 2025-08-13 to 2025-08-15 |
| 00z-1-5 | Area 5 except Kydaka Point Area | coho | retention_change marked_only=true |  | 2025-08-13 to 2025-08-15 |
| 00z-1-6 | Area 5 except Kydaka Point Area | pink | limit_change daily_limit=4 |  | 2025-08-13 to 2025-08-15 |

## WSR 25-17-027 (Order 25-175, filed 2025-08-12)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00x-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2025-08-16 to 2025-09-30 |
| 00x-5-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2025-08-16 to 2025-09-30 |
| 00x-6-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2025-08-16 to 2025-09-30 |

## WSR 25-17-034 (Order 25-181, filed 2025-08-13)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00a-1-1 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | salmon | open daily_limit=6 |  | 2025-08-20 to 2025-12-31 |
| 00a-1-2 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | chinook | retention_change retain=false |  | 2025-08-20 to 2025-12-31 |

## WSR 25-17-042 (Order 25-184, filed 2025-08-14)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00a-1-1 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | salmon | open daily_limit=2 |  | 2025-08-16 to 2025-08-16 |
| 00a-1-2 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chum | retention_change retain=false |  | 2025-08-16 to 2025-08-16 |
| 00a-1-3 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | retention_change marked_only=true |  | 2025-08-16 to 2025-08-16 |
| 00a-1-4 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-08-16 to 2025-08-16 |
| 00a-1-5 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | pink | limit_change daily_limit=4 |  | 2025-08-16 to 2025-08-16 |

## WSR 25-17-079 (Order 25-191, filed 2025-08-19)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00b-1-1 | Area 5 | salmon | open daily_limit=2 |  | 2025-08-19 to 2025-08-31 |
| 00b-1-2 | Area 5 | chinook | retention_change retain=false |  | 2025-08-19 to 2025-08-31 |
| 00b-1-3 | Area 5 | chum | retention_change retain=false |  | 2025-08-19 to 2025-08-31 |
| 00b-1-4 | Area 5 | coho | retention_change marked_only=true |  | 2025-08-19 to 2025-08-31 |
| 00b-1-5 | Area 5 | pink | limit_change daily_limit=4 |  | 2025-08-19 to 2025-08-31 |
| 00b-2-1 | Area 6 | salmon | open daily_limit=2 |  | 2025-08-19 to 2025-08-31 |
| 00b-2-2 | Area 6 | chinook | retention_change retain=false |  | 2025-08-19 to 2025-08-31 |
| 00b-2-3 | Area 6 | chum | retention_change retain=false |  | 2025-08-19 to 2025-08-31 |
| 00b-2-4 | Area 6 | coho | retention_change marked_only=true |  | 2025-08-19 to 2025-08-31 |
| 00b-2-5 | Area 6 | pink | limit_change daily_limit=4 |  | 2025-08-19 to 2025-08-31 |
| 00b-3-1 | Area 7 except Bellingham Bay | salmon | open daily_limit=2 |  | 2025-08-19 to 2025-08-31 |
| 00b-3-2 | Area 7 except Bellingham Bay | chinook | retention_change retain=false |  | 2025-08-19 to 2025-08-31 |
| 00b-3-3 | Area 7 except Bellingham Bay | chum | retention_change retain=false |  | 2025-08-19 to 2025-08-31 |
| 00b-3-4 | Area 7 except Bellingham Bay | coho | retention_change marked_only=true |  | 2025-08-19 to 2025-08-31 |
| 00b-3-5 | Area 7 except Bellingham Bay | pink | limit_change daily_limit=4 |  | 2025-08-19 to 2025-08-31 |

## WSR 25-18-021 (Order 25-195, filed 2025-08-21)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00c-1-1 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | salmon | open daily_limit=2 |  | 2025-08-23 to 2025-08-23 |
| 00c-1-2 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chum | retention_change retain=false |  | 2025-08-23 to 2025-08-23 |
| 00c-1-3 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | retention_change marked_only=true |  | 2025-08-23 to 2025-08-23 |
| 00c-1-4 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | chinook | limit_change daily_limit=1 |  | 2025-08-23 to 2025-08-23 |
| 00c-1-5 | Area 10 except Shilshole Bay and Elliott Bay, Sinclair Inlet and Port Orchard, Agate Pass, Year-round piers | pink | limit_change daily_limit=4 |  | 2025-08-23 to 2025-08-23 |

## WSR 25-18-027 (Order 25-198, filed 2025-08-22)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00d-1-1 | Area 11 except Year-round piers | salmon | open daily_limit=2 |  | 2025-08-25 to 2025-09-30 |
| 00d-1-2 | Area 11 except Year-round piers | chum | retention_change retain=false |  | 2025-08-25 to 2025-09-30 |
| 00d-1-3 | Area 11 except Year-round piers | chinook | retention_change retain=false |  | 2025-08-25 to 2025-09-30 |
| 00d-1-4 | Area 11 except Year-round piers | pink | limit_change daily_limit=4 |  | 2025-08-25 to 2025-09-30 |

## WSR 25-20-043 (Order 25-230, filed 2025-09-24)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00v-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2025-10-01 to 2025-12-31 |
| 00v-1-1-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | dungeness_crab | open |  | 2025-10-01 to 2025-12-31 |
| 00v-1-1-2 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open |  | 2025-10-01 to 2025-12-31 |
| 00v-2-1-3 | Areas 11, 13 | dungeness_crab | close |  | 2025-10-01 to 2025-12-31 |
| 00v-2-1-4 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2025-10-01 to 2025-12-31 |

## WSR 25-21-033 (Order 25-245, filed 2025-10-08)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00h-1-1 | Skykomish River [From the mouth to the railroad bridge at Big Eddy] | all | close |  | 2025-10-13 to further notice |

## WSR 25-22-015 (Order 25-266, filed 2025-10-24)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00k-1-1 | Skykomish River [From the boat ramp below the Lewis St. Bridge to the Railroad Bridge at Big Eddie] | all | close |  | 2025-10-24 to 2025-10-31 |

## WSR 25-22-067 (Order 25-276, filed 2025-10-31)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00p-1-1 | Snoqualmie River [From the mouth to Snoqualmie Falls] | all | close |  | 2025-11-01 to 2025-11-14 |

## WSR 25-22-072 (Order 25-273, filed 2025-10-31)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00e-1-1 | Area 13 [Waters north and west of the Johnson Point-Devils Head line] | salmon | open daily_limit=2 |  | 2025-11-01 to 2025-12-07 |
| 00e-1-2 | Area 13 [Waters north and west of the Johnson Point-Devils Head line] | coho | retention_change marked_only=true |  | 2025-11-01 to 2025-12-07 |
| 00e-1-3 | Area 13 [Waters north and west of the Johnson Point-Devils Head line] | chinook | retention_change marked_only=true |  | 2025-11-01 to 2025-12-07 |
| 00e-1-4 | Area 13 [Carr Inlet] | salmon | open daily_limit=2 |  | 2025-11-01 to 2025-12-07 |
| 00e-1-5 | Area 13 [Carr Inlet] | coho | retention_change marked_only=true |  | 2025-11-01 to 2025-12-07 |
| 00e-1-6 | Area 13 [Carr Inlet] | chinook | retention_change marked_only=true |  | 2025-11-01 to 2025-12-07 |

## WSR 25-22-096 (Order 25-278, filed 2025-11-04)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00q-1-1 | Stillaguamish River [From Marine Drive to the forks] | salmon | close |  | 2025-11-05 to 2025-11-30 |

## WSR 25-23-036 (Order 25-282, filed 2025-11-13)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00r-1-1 | Snoqualmie River [From the mouth to Snoqualmie Falls] | salmon | open daily_limit=2 |  | 2025-11-15 to 2025-11-30 |
| 00r-1-2 | Snoqualmie River [From the mouth to Snoqualmie Falls] | chinook, chum, pink, sockeye | retention_change retain=false |  | 2025-11-15 to 2025-11-30 |

## WSR 25-23-084 (Order 25-289, filed 2025-11-18)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00f-1-1 | Area 12 | salmon | close |  | 2025-11-19 to 2025-11-30 |

## WSR 26-05-027 (Order 26-18, filed 2026-02-10)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00x-1-1 | Snoqualmie River [From boat ramp at Plum access to mouth of Tokul Creek] | trout | open |  | 2026-02-16 to 2026-03-01 |
| 00x-1-2 | Snoqualmie River [From boat ramp at Plum access to mouth of Tokul Creek] | cutthroat_trout | limit_change min_size_in=14 |  | 2026-02-16 to 2026-03-01 |
| 00x-1-3 | Snoqualmie River [From boat ramp at Plum access to mouth of Tokul Creek] | game_fish | open |  | 2026-02-16 to 2026-03-01 |
| 00x-1-4 | Snoqualmie River [From Tokul Creek to Snoqualmie Falls] | trout | open |  | 2026-02-16 to 2026-03-01 |
| 00x-1-5 | Snoqualmie River [From Tokul Creek to Snoqualmie Falls] | cutthroat_trout | limit_change min_size_in=14 |  | 2026-02-16 to 2026-03-01 |
| 00x-1-6 | Snoqualmie River [From Tokul Creek to Snoqualmie Falls] | game_fish | open |  | 2026-02-16 to 2026-03-01 |

## WSR 26-08-034 (Order 26-43, filed 2026-03-24)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00y-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2026-04-02 to 2026-06-30 |
| 00y-1-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2026-04-02 to 2026-06-30 |
| 00y-2-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2026-04-02 to 2026-06-30 |

## WSR 26-09-024 (Order 26-48, filed 2026-04-06)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00g-1-1 | Area 10 except Year-round piers | salmon | close |  | 2026-04-06 to 2026-04-30 |

## WSR 26-09-047 (Order 26-54, filed 2026-04-09)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00h-1-1 | Area 10 except Year-round piers | salmon | close |  | 2026-04-11 to 2026-04-30 |
| 00h-1-2 | Area 10 except Year-round piers | salmon | open | only on 2026-04-11 | 2026-04-11 to 2026-04-30 |

## WSR 26-09-072 (Order 26-56, filed 2026-04-14)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00i-1-1 | Area 11 except Year-round piers | salmon | close |  | 2026-04-15 to 2026-04-30 |

## WSR 26-10-033 (Order 26-59, filed 2026-04-29)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00z-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2026-04-30 to 2026-06-30 |
| 00z-4-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2026-04-30 to 2026-06-30 |
| 00z-5-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2026-04-30 to 2026-06-30 |

## WSR 26-11-044 (Order 26-75, filed 2026-05-18)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00j-1-1 | Area 8-2 [Tulalip Terminal Area] | salmon | open daily_limit=1 | only Fri/Sat | 2026-05-22 to 2026-07-15 |
| 00j-1-2 | Area 8-2 [Tulalip Terminal Area] | salmon | close | only on 2026-06-06 | 2026-05-22 to 2026-07-15 |
| 00j-1-3 | Area 8-2 [Tulalip Terminal Area] | chum | retention_change retain=false | only Fri/Sat | 2026-05-22 to 2026-07-15 |
| 00j-1-4 | Area 8-2 [Tulalip Terminal Area] | coho | retention_change retain=false | only Fri/Sat | 2026-05-22 to 2026-07-15 |
| 00j-1-5 | Area 8-2 [Tulalip Terminal Area] | chinook | retention_change marked_only=true | only Fri/Sat | 2026-05-22 to 2026-07-15 |

## WSR 26-12-001 (Order 26-78, filed 2026-05-20)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00k-1-1 | Area 11 except Year-round piers | salmon | open daily_limit=2 |  | 2026-06-01 to 2026-06-30 |
| 00k-1-2 | Area 11 except Year-round piers | chum | retention_change retain=false |  | 2026-06-01 to 2026-06-30 |
| 00k-1-3 | Area 11 except Year-round piers | chinook | retention_change marked_only=true |  | 2026-06-01 to 2026-06-30 |
| 00k-1-4 | Area 11 except Year-round piers | chinook | limit_change daily_limit=1 |  | 2026-06-01 to 2026-06-30 |
| 00k-1-5 | Area 11 [Commencement Bay] | salmon | close |  | 2026-06-01 to 2026-06-30 |

## WSR 26-12-018 (Order 26-80, filed 2026-05-22)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00l-1-1 | Area 5 | salmon | open daily_limit=2 | odd days | 2026-07-01 to 2026-07-12 |
| 00l-1-2 | Area 5 | chum | retention_change retain=false | odd days | 2026-07-01 to 2026-07-12 |
| 00l-1-3 | Area 5 | sockeye | retention_change retain=false | odd days | 2026-07-01 to 2026-07-12 |
| 00l-1-4 | Area 5 | chinook | retention_change marked_only=true | odd days | 2026-07-01 to 2026-07-12 |
| 00l-1-5 | Area 5 | coho | retention_change marked_only=true | odd days | 2026-07-01 to 2026-07-12 |
| 00l-1-6 | Area 5 | chinook | limit_change daily_limit=1 | odd days | 2026-07-01 to 2026-07-12 |
| 00l-2-1 | Area 6 | salmon | open daily_limit=2 |  | 2026-07-01 to 2026-07-12 |
| 00l-2-2 | Area 6 | chum | retention_change retain=false |  | 2026-07-01 to 2026-07-12 |
| 00l-2-3 | Area 6 | sockeye | retention_change retain=false |  | 2026-07-01 to 2026-07-12 |
| 00l-2-4 | Area 6 | chinook | retention_change marked_only=true |  | 2026-07-01 to 2026-07-12 |
| 00l-2-5 | Area 6 | coho | retention_change marked_only=true |  | 2026-07-01 to 2026-07-12 |
| 00l-2-6 | Area 6 [Waters east of the Ediz Hook buoy line] | salmon | retention_change retain=false |  | 2026-07-01 to 2026-07-12 |
| 00l-2-7 | Area 6 [Port Angeles Harbor] | salmon | close |  | 2026-07-01 to 2026-07-12 |
| 00l-2-8 | Area 6 [Dungeness Bay] | salmon | close |  | 2026-07-01 to 2026-07-12 |
| 00l-3-1 | Area 12 [Waters north of Ayock Point] | salmon | close |  | 2026-07-01 to 2026-07-12 |
| 00l-3-2 | Area 12 [Waters south of Ayock Point] | salmon | open daily_limit=4 |  | 2026-07-01 to 2026-07-12 |
| 00l-3-3 | Area 12 [Waters south of Ayock Point] | chum | retention_change retain=false |  | 2026-07-01 to 2026-07-12 |
| 00l-3-4 | Area 12 [Waters south of Ayock Point] | sockeye | retention_change retain=false |  | 2026-07-01 to 2026-07-12 |
| 00l-3-5 | Area 12 [Waters south of Ayock Point] | chinook | retention_change marked_only=true |  | 2026-07-01 to 2026-07-12 |

## WSR 26-12-071 (Order 26-96, filed 2026-06-02)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00c-1-1 | Skykomish River [From the mouth to the confluence of North and South forks] | all | close |  | 2026-06-10 to 2026-07-13 |

## WSR 26-13-007 (Order 26-83, filed 2026-06-03)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00a-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2026-06-04 to 2026-06-30 |
| 00a-4-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2026-06-04 to 2026-06-30 |
| 00a-5-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2026-06-04 to 2026-06-30 |

## WSR 26-13-102 (Order 26-109, filed 2026-06-16)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00w-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2026-07-02 to 2026-09-28 |
| 00w-1-1 | Areas 5, 6, 8-1, 8-2, 9 | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2026-07-02 to 2026-09-07 |
| 00w-2-1 | Area 7 [Waters south and west of the Village Point line] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2026-07-16 to 2026-09-28 |
| 00w-3-1 | Area 10 | dungeness_crab | open | only Sun/Mon | 2026-07-05 to 2026-09-07 |
| 00w-4-1 | Area 11 | dungeness_crab | open | only Sun/Mon | 2026-07-05 to 2026-08-17 |
| 00w-5-1 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2026-07-02 to 2026-09-07 |
| 00w-6-1 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2026-07-02 to 2026-09-28 |
| 00w-7-1 | Area 13 | dungeness_crab | close |  | 2026-07-02 to 2026-09-28 |

## WSR 26-14-003 (Order 26-110, filed 2026-06-17)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00m-1-1 | Area 11 except Year-round piers | salmon | open daily_limit=2 |  | 2026-06-18 to 2026-06-30 |
| 00m-1-2 | Area 11 except Year-round piers | chum | retention_change retain=false |  | 2026-06-18 to 2026-06-30 |
| 00m-1-3 | Area 11 except Year-round piers | chinook | retention_change marked_only=true |  | 2026-06-18 to 2026-06-30 |
| 00m-1-4 | Area 11 [Commencement Bay] | salmon | close |  | 2026-06-18 to 2026-06-30 |

## WSR 26-15-035 (Order 26-124, filed 2026-07-07)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00n-1-1 | Area 8-2 [Tulalip Terminal Area] | salmon | close |  | 2026-07-07 to 2026-09-07 |

## WSR 26-15-087 (Order 26-128, filed 2026-07-16)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00p-1-1 | Area 5 | salmon | open daily_limit=2 |  | 2026-07-18 to 2026-07-31 |
| 00p-1-2 | Area 5 | chum | retention_change retain=false |  | 2026-07-18 to 2026-07-31 |
| 00p-1-3 | Area 5 | sockeye | retention_change retain=false |  | 2026-07-18 to 2026-07-31 |
| 00p-1-4 | Area 5 | coho | retention_change marked_only=true |  | 2026-07-18 to 2026-07-31 |
| 00p-1-5 | Area 5 | chinook | retention_change marked_only=true |  | 2026-07-18 to 2026-07-31 |

## WSR 26-16-004 (Order 26-130, filed 2026-07-22)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00q-1-1 | Area 7 except Bellingham Bay | salmon | open daily_limit=2 |  | 2026-07-26 to 2026-07-27 |
| 00q-1-2 | Area 7 except Bellingham Bay | chum | retention_change retain=false |  | 2026-07-26 to 2026-07-27 |
| 00q-1-3 | Area 7 except Bellingham Bay | sockeye | retention_change retain=false |  | 2026-07-26 to 2026-07-27 |
| 00q-1-4 | Area 7 except Bellingham Bay | chinook | retention_change marked_only=true |  | 2026-07-26 to 2026-07-27 |
| 00q-1-5 | Area 7 except Bellingham Bay | coho | retention_change marked_only=true |  | 2026-07-26 to 2026-07-27 |
| 00q-1-6 | Area 7 except Bellingham Bay | chinook | limit_change daily_limit=1 |  | 2026-07-26 to 2026-07-27 |

## WSR 26-16-039 (Order 26-136, filed 2026-07-29)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00r-1-1 | Area 11 [Commencement Bay] | salmon | open daily_limit=2 |  | 2026-08-01 to 2026-09-30 |
| 00r-1-2 | Area 11 [Commencement Bay] | chum | retention_change retain=false |  | 2026-08-01 to 2026-09-30 |
| 00r-1-3 | Area 11 [Commencement Bay] | chinook | retention_change marked_only=true |  | 2026-08-01 to 2026-09-30 |
| 00r-1-4 | Area 11 [Commencement Bay] | chinook | limit_change daily_limit=1 |  | 2026-08-01 to 2026-09-30 |

## WSR 26-16-056 (Order 26-138, filed 2026-07-31)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00s-1-1 | Area 7 except Bellingham Bay | salmon | open daily_limit=2 |  | 2026-08-06 to 2026-08-06 |
| 00s-1-2 | Area 7 except Bellingham Bay | chum | retention_change retain=false |  | 2026-08-06 to 2026-08-06 |
| 00s-1-3 | Area 7 except Bellingham Bay | sockeye | retention_change retain=false |  | 2026-08-06 to 2026-08-06 |
| 00s-1-4 | Area 7 except Bellingham Bay | chinook | retention_change marked_only=true |  | 2026-08-06 to 2026-08-06 |
| 00s-1-5 | Area 7 except Bellingham Bay | coho | retention_change marked_only=true |  | 2026-08-06 to 2026-08-06 |
| 00s-1-6 | Area 7 except Bellingham Bay | chinook | limit_change daily_limit=1 |  | 2026-08-06 to 2026-08-06 |

## WSR 26-17-006 (Order 26-141, filed 2026-08-05)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00t-1-1 | Area 6 [Waters west of the Ediz Hook buoy line] | salmon | open daily_limit=2 |  | 2026-08-07 to 2026-08-15 |
| 00t-1-2 | Area 6 [Waters west of the Ediz Hook buoy line] | chum | retention_change retain=false |  | 2026-08-07 to 2026-08-15 |
| 00t-1-3 | Area 6 [Waters west of the Ediz Hook buoy line] | sockeye | retention_change retain=false |  | 2026-08-07 to 2026-08-15 |
| 00t-1-4 | Area 6 [Waters west of the Ediz Hook buoy line] | coho | retention_change marked_only=true |  | 2026-08-07 to 2026-08-15 |
| 00t-1-5 | Area 6 [Waters west of the Ediz Hook buoy line] | chinook | retention_change marked_only=true |  | 2026-08-07 to 2026-08-15 |
| 00t-1-6 | Area 6 [Waters west of the Ediz Hook buoy line] | chinook | limit_change daily_limit=1 |  | 2026-08-07 to 2026-08-15 |

## WSR 26-17-009 (Order 26-127, filed 2026-08-05)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00c-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | pacific_halibut | close |  | 2026-08-08 to 2026-09-30 |
| 00c-4-1 | Areas 5, 6, 7, 8-1, 8-2, 9, 10 | pacific_halibut | open |  | 2026-08-16 to 2026-09-30 |
| 00c-5-1 | Areas 11, 12, 13 | pacific_halibut | close |  | 2026-08-08 to 2026-09-30 |

## WSR 26-17-050 (Order 26-151, filed 2026-08-12)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00v-1-1 | Area 11 except Year-round piers | salmon | open daily_limit=2 |  | 2026-08-15 to 2026-09-30 |
| 00v-1-2 | Area 11 except Year-round piers | chum | retention_change retain=false |  | 2026-08-15 to 2026-09-30 |
| 00v-1-3 | Area 11 except Year-round piers | chinook | retention_change retain=false |  | 2026-08-15 to 2026-09-30 |

## WSR 26-17-054 (Order 26-149, filed 2026-08-12)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00u-1-1 | Area 6 [Waters west of the Ediz Hook buoy line] | salmon | open daily_limit=2 |  | 2026-08-13 to 2026-08-15 |
| 00u-1-2 | Area 6 [Waters west of the Ediz Hook buoy line] | chum | retention_change retain=false |  | 2026-08-13 to 2026-08-15 |
| 00u-1-3 | Area 6 [Waters west of the Ediz Hook buoy line] | sockeye | retention_change retain=false |  | 2026-08-13 to 2026-08-15 |
| 00u-1-4 | Area 6 [Waters west of the Ediz Hook buoy line] | coho | retention_change marked_only=true |  | 2026-08-13 to 2026-08-15 |
| 00u-1-5 | Area 6 [Waters west of the Ediz Hook buoy line] | chinook | retention_change retain=false |  | 2026-08-13 to 2026-08-15 |

## WSR 26-17-062 (Order 26-147, filed 2026-08-13)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00x-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2026-08-15 to 2026-09-28 |
| 00x-1-1 | Areas 5, 6, 8-1, 8-2, 9 | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2026-08-15 to 2026-09-07 |
| 00x-2-1 | Area 7 [Waters south and west of the Village Point line] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2026-08-15 to 2026-09-28 |
| 00x-3-1 | Area 7 [Waters north and east of the Village Point line] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2026-08-15 to 2026-09-28 |
| 00x-4-1 | Area 10 | dungeness_crab | open | only Sun/Mon | 2026-08-15 to 2026-09-07 |
| 00x-5-1 | Area 11 | dungeness_crab | open | only Sun/Mon | 2026-08-15 to 2026-08-17 |
| 00x-6-1 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open | only Sun/Mon/Thu/Fri/Sat | 2026-08-15 to 2026-09-07 |
| 00x-7-1 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2026-08-15 to 2026-09-28 |
| 00x-8-1 | Area 13 | dungeness_crab | close |  | 2026-08-15 to 2026-09-28 |

## WSR 26-17-082 (Order 26-155, filed 2026-08-17)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00h-1-1 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | salmon | open daily_limit=6 |  | 2026-08-20 to further notice |
| 00h-1-2 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | chinook | retention_change retain=false |  | 2026-08-20 to further notice |
| 00h-2-1 | Green River [From Auburn Black Diamond Road Bridge to the Tacoma Municipal Boundary Marker] | game_fish | close |  | 2026-09-16 to 2026-10-31 |

## WSR 26-19-061 (Order 26-185, filed 2026-09-15)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00j-1-1 | Lake Washington [Waters north of the SR 520 Bridge and east of the Montlake Bridge] | salmon | close |  | 2026-09-16 to 2026-10-31 |

## WSR 26-19-087 (Order 26-192, filed 2026-09-17)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00l-1-1 | Stillaguamish River [From Marine Drive to the forks] | all | close |  | 2026-09-18 to further notice |
| 00l-2-1 | North Fork Stillaguamish River [From the mouth to the Highway 530 bridge] | all | close |  | 2026-09-18 to further notice |

## WSR 26-19-093 (Order 26-194, filed 2026-09-18)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00w-1-1 | Area 8-2 except Tulalip Terminal Area | salmon | open daily_limit=1 |  | 2026-09-21 to 2026-09-25 |
| 00w-1-2 | Area 8-2 except Tulalip Terminal Area | chinook | retention_change retain=false |  | 2026-09-21 to 2026-09-25 |
| 00w-1-3 | Area 8-2 except Tulalip Terminal Area | chum | retention_change retain=false |  | 2026-09-21 to 2026-09-25 |
| 00w-2-1 | Area 9 | salmon | open daily_limit=1 |  | 2026-09-21 to 2026-09-30 |
| 00w-2-2 | Area 9 | chinook | retention_change retain=false |  | 2026-09-21 to 2026-09-30 |
| 00w-2-3 | Area 9 | chum | retention_change retain=false |  | 2026-09-21 to 2026-09-30 |

## WSR 26-19-112 (Order 26-199, filed 2026-09-22)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00x-1-1 | Area 8-2 except Tulalip Terminal Area | salmon | open daily_limit=1 |  | 2026-09-22 to 2026-09-25 |
| 00x-1-2 | Area 8-2 except Tulalip Terminal Area | chinook | retention_change retain=false |  | 2026-09-22 to 2026-09-25 |
| 00x-1-3 | Area 8-2 except Tulalip Terminal Area | chum | retention_change retain=false |  | 2026-09-22 to 2026-09-25 |
| 00x-2-1 | Area 9 except Edmonds Public Fishing Pier | salmon | open daily_limit=1 |  | 2026-09-22 to 2026-09-30 |
| 00x-2-2 | Area 9 except Edmonds Public Fishing Pier | chinook | retention_change retain=false |  | 2026-09-22 to 2026-09-30 |
| 00x-2-3 | Area 9 except Edmonds Public Fishing Pier | chum | retention_change retain=false |  | 2026-09-22 to 2026-09-30 |

## WSR 26-19-117 (Order 26-190, filed 2026-09-22)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00m-1-1 | Snohomish River [From the railroad bridge above the Lincoln Avenue boat launch southeast of Snohomish to confluence of Skykomish and Snoqualmie rivers] | all | close |  | 2026-09-26 to 2026-11-01 |

## WSR 26-20-016 (Order 26-204, filed 2026-09-25)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00p-1-1 | North Fork Stillaguamish River [From the mouth to the Highway 530 bridge] | all | close |  | 2026-10-01 to 2026-11-01 |

## WSR 26-20-034 (Order 26-208, filed 2026-09-29)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00y-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2026-10-01 to 2026-12-31 |
| 00y-1-1 | Areas 5, 6, 9 | dungeness_crab | open |  | 2026-10-01 to 2026-12-31 |
| 00y-2-1 | Area 7 [Waters south and west of the Village Point line] | dungeness_crab | open |  | 2026-10-01 to 2026-12-31 |
| 00y-3-1 | Area 7 [Waters north and east of the Village Point line] | dungeness_crab | open |  | 2026-10-01 to 2026-12-31 |
| 00y-4-1 | Areas 8-1, 8-2 | dungeness_crab | close |  | 2026-10-01 to 2026-12-31 |
| 00y-5-1 | Area 10 | dungeness_crab | close |  | 2026-10-01 to 2026-12-31 |
| 00y-6-1 | Area 11 | dungeness_crab | close |  | 2026-10-01 to 2026-12-31 |
| 00y-7-1 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open |  | 2026-10-01 to 2026-12-31 |
| 00y-8-1 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2026-10-01 to 2026-12-31 |
| 00y-9-1 | Area 13 | dungeness_crab | close |  | 2026-10-01 to 2026-12-31 |

## WSR 26-20-063 (Order 26-213, filed 2026-10-01)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00q-1-1 | Snohomish River [From the mouth to confluence of Skykomish and Snoqualmie rivers] | all | close |  | 2026-10-03 to 2026-11-01 |

## WSR 26-21-018 (Order 26-224, filed 2026-10-09)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00z-0 | Areas 5, 6, 7, 8-1, 8-2, 9, 10, 11, 12, 13 | dungeness_crab | close |  | 2026-10-10 to 2026-12-31 |
| 00z-1-1 | Areas 5, 6, 8-1, 8-2, 9 | dungeness_crab | open |  | 2026-10-10 to 2026-12-31 |
| 00z-2-1 | Area 7 [Waters south and west of the Village Point line] | dungeness_crab | open |  | 2026-10-10 to 2026-12-31 |
| 00z-3-1 | Area 7 [Waters north and east of the Village Point line] | dungeness_crab | open |  | 2026-10-10 to 2026-12-31 |
| 00z-4-1 | Area 10 | dungeness_crab | close |  | 2026-10-10 to 2026-12-31 |
| 00z-5-1 | Area 11 | dungeness_crab | close |  | 2026-10-10 to 2026-12-31 |
| 00z-6-1 | Area 12 [Waters north of Ayock Point] | dungeness_crab | open |  | 2026-10-10 to 2026-12-31 |
| 00z-7-1 | Area 12 [Waters south of Ayock Point] | dungeness_crab | close |  | 2026-10-10 to 2026-12-31 |
| 00z-8-1 | Area 13 | dungeness_crab | close |  | 2026-10-10 to 2026-12-31 |

## WSR 26-22-012 (Order 26-240, filed 2026-10-22)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00u-1-1 | Skykomish River [From the mouth to the railroad bridge at Big Eddy] | salmon | close |  | 2026-11-01 to 2026-11-30 |

## WSR 26-22-108 (Order 26-258, filed 2026-11-04)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00z-1-1 | Area 12 | salmon | close |  | 2026-11-05 to 2026-11-30 |

## WSR 26-23-011 (Order 26-259, filed 2026-11-06)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00z-1-1 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | salmon | open daily_limit=6 |  | 2026-11-07 to 2026-12-31 |
| 00z-1-2 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | chinook | retention_change retain=false |  | 2026-11-07 to 2026-12-31 |
| 00z-2-1 | Green River [From Auburn Black Diamond Road Bridge to the Tacoma Municipal Boundary Marker] | all | close |  | 2026-11-07 to 2026-12-31 |

## WSR 26-23-013 (Order 26-30, filed 2026-11-06)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00a-1-1 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | salmon | open daily_limit=6 |  | 2026-11-07 to 2026-12-31 |
| 00a-1-2 | Green River [From Tukwila International Boulevard/Old Highway 99 upstream to the South 212th Street Bridge] | chinook | retention_change retain=false |  | 2026-11-07 to 2026-12-31 |

## WSR 26-23-069 (Order 26-246, filed 2026-11-17)

| Rule | Place | Species | Action | Days | Dates |
|---|---|---|---|---|---|
| 00y-1-1 | Area 13 [Waters north and west of the Johnson Point-Devils Head line] | salmon | open daily_limit=2 |  | 2026-11-17 to 2026-12-07 |
| 00y-1-2 | Area 13 [Waters north and west of the Johnson Point-Devils Head line] | coho | retention_change marked_only=true |  | 2026-11-17 to 2026-12-07 |
| 00y-1-3 | Area 13 [Waters north and west of the Johnson Point-Devils Head line] | chinook | retention_change marked_only=true |  | 2026-11-17 to 2026-12-07 |
| 00y-1-4 | Area 13 [Carr Inlet] | salmon | open daily_limit=2 |  | 2026-11-17 to 2026-12-07 |
| 00y-1-5 | Area 13 [Carr Inlet] | coho | retention_change marked_only=true |  | 2026-11-17 to 2026-12-07 |
| 00y-1-6 | Area 13 [Carr Inlet] | chinook | retention_change marked_only=true |  | 2026-11-17 to 2026-12-07 |
