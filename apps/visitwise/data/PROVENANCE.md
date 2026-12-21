# Visitwise package data: provenance

Everything in `data/` and `gui/src/geo/` is built by build-time tools from U.S. Government open data and from the
Zocdoc pages saved in the author's own browser session (the specialty and visit-reason lists), or written in our own
words. Nothing here is fetched at run time. Credits and the terms relied on are in
[NOTICE-cms.md](NOTICE-cms.md) and [NOTICE-census.md](NOTICE-census.md).

| File | Built by | From |
| :--- | :--- | :--- |
| `specialties.json` | `tools/build-seeds.cjs` | v2: Zocdoc's 72 specialties as its specialty directory lists them, each mapped to the CMS `pri_spec` values that correspond (`tools/specialty-map.cjs`) and to its v1 id. |
| `visit-reasons.json` | `tools/build-seeds.cjs` | v2: 272 visit reasons, the ones the saved profiles list (Zocdoc's labels) and the v1 reasons (`tools/v1-package-data.json`) for specialties no saved profile covers, each with its specialties, `new_patient_ok` and `video_ok`. |
| `regions.json` | `tools/build-seeds.cjs` | v2: the 8 county regions the seeds are split by, each with its home ZIP and ZIPs. |
| `clock.json` | by hand, moved by `tools/build-seeds.cjs --set-clock` | The package's one clock (`virtual_now`): 09:00 on the day after the latest capture. |
| `zcta.json` | `tools/build-geo.cjs` | The 295 Los Angeles County ZCTAs: Gazetteer internal point, land area, Census place name. |
| `slices.json` | `tools/build-geo.cjs` | The metro slices (v1: `la-westside`): ZIPs, home ZIP, centre, bounding box. |
| `gui/src/geo/la-westside.js` | `tools/build-geo.cjs` | Base map: county land, area water, ZCTA outlines, route-numbered roads, place labels (211 KB). |
| `gui/src/geo/la-county.js` | `tools/build-geo.cjs` | v2 base map of all of Los Angeles County's mainland: county land, area water, route-numbered roads, place labels; no ZIP outlines; about 40 m simplification (161 KB). Every office of every seed lies on its land (`tools/build-seeds.cjs` checks). |
| `PROVENANCE.md`, `NOTICE-*.md` | by hand | |

Rebuild and check (from `apps/visitwise/`; the raw folders stay on the contributor's machine and are never committed):

```sh
node tools/build-geo.cjs --census <raw>/census                                 # zcta.json, slices.json, geo modules
node tools/build-cms.cjs --cms <raw>/cms --work <raw>/visitwise-work            # the local CMS files (cms/parsed.jsonl)
node tools/build-geo.cjs --census <raw>/census --check                         # rebuild in a temp folder, compare
node tools/build-cms.cjs --cms <raw>/cms --work <raw>/visitwise-work --check
node tools/build-seeds.cjs --dev --single --check                              # seeds, specialties, reasons, regions, photos
node tools/leak-check.cjs                                                     # exit 1 on any hit
```

Both build tools check every input against the SHA-256 recorded in the tool before reading it, sort every output and
use no clock or random numbers, so two runs give byte-identical files. `build-cms.cjs` reads `zcta.json` and
`slices.json`, so run `build-geo.cjs` first.

## Sources

All files retrieved on **2026-12-18** (UTC) from the URLs below.

### CMS Doctors and Clinicians National Downloadable File

Provider Data Catalog dataset `mj5m-pzi6` ("National Downloadable File", https://data.cms.gov/provider-data/dataset/mj5m-pzi6).
The current download URL came from the catalog metastore API,
`https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items/mj5m-pzi6`, which reported
`modified: 2026-12-04`, `released: 2026-12-17` and `nextUpdateDate: 2027-01-12`.

| Release | File | Bytes | SHA-256 |
| :--- | :--- | ---: | :--- |
| **2026-12-04 (current)** | `https://data.cms.gov/provider-data/sites/default/files/resources/52c3f098d7e56028a298fd297cb0b38d_1796422519/DAC_NationalDownloadableFile.csv` (Last-Modified 2026-12-04 22:15:51 GMT) | 908,990,004 | `5069ba74f0926e08f838a363a8503db9e9c3ad6466d70484ea01285364914015` |

The header of the current file, as found (31 columns): `NPI, Ind_PAC_ID, Ind_enrl_ID, Provider Last Name,
Provider First Name, Provider Middle Name, suff, gndr, Cred, Med_sch, Grd_yr, pri_spec, sec_spec_1, sec_spec_2,
sec_spec_3, sec_spec_4, sec_spec_all, Telehlth, Facility Name, org_pac_id, num_org_mem, adr_ln_1, adr_ln_2,
ln_2_sprs, City/Town, State, ZIP Code, Telephone Number, ind_assgn, grp_assgn, adrs_id`. The archived releases have
the same columns; those before 2026-04 pad `Cred` and `Telehlth` with tab characters, which the tool trims.

**Archived releases.** CMS keeps monthly snapshots of the Doctors and Clinicians topic (listed by
`https://data.cms.gov/provider-data/api/1/archive/aggregate/theme/doctors-clinicians/relative`). Eight of them, one per
quarter of the coverage window, were fetched and are used **only** to compute, for each Los Angeles County row of the
current release, the release months in which the same clinician, group and address appear (`release_months_seen`),
and the first month the clinician appears in the county (`clinician_first_seen`). Nothing else is taken from them.
URL pattern: `https://data.cms.gov/provider-data/sites/default/files/dataset-archives/theme/doctors-clinicians/doctors-clinicians_<date>.zip`;
the National Downloadable File is the `DAC_NationalDownloadableFile.csv` member of each zip.

| Archive date | Bytes | SHA-256 | Los Angeles County rows / clinicians |
| :--- | ---: | :--- | ---: |
| 2025-01-16 | 231,041,356 | `21e897626b15f137c8d46972b84faf3de22e7828835cde291a371e60a7b5e00f` | 60,994 / 30,549 |
| 2025-04-17 | 233,251,387 | `670d258c255ff191b0b2590553c7fa4e5d20245ae47303bc210c7476d0ad12a4` | 61,155 / 30,570 |
| 2025-07-30 | 239,341,936 | `1f3bb48f6969bdef507d767e45378686447c37e957c79bd12e819f1f600b738c` | 62,403 / 32,350 |
| 2025-10-23 | 246,375,557 | `cec3d43eebefe4cd76172d1a9dfd4f0486ac96e6575ef2d3477a3be2e2f14351` | 66,285 / 33,241 |
| 2026-01-28 | 385,238,458 | `44e64cf64e375c3435d603e67f0d8871b878dcb5026d7a0d39037855b5fad36c` | 62,658 / 30,442 |
| 2026-04-09 | 185,674,743 | `7007091562bae1b37acdb16e0594a532b59f3453e0a9c8fad3c36024ca6ec32c` | 67,199 / 33,809 |
| 2026-07-09 | 206,944,462 | `d562c379d817730c1f5d496711059d3d086cd127a99d97693996b3ea04567334` | 79,954 / 38,443 |
| 2026-10-15 | 269,993,247 | `07e43826616f02629b6a644c1eb5e75512c8efd644599bf68910d40174a8a51c` | 83,819 / 39,564 |
| 2026-12-04 (current) | | | 83,174 / 39,946 |

The first archived month is 2025-01, so `clinician_first_seen: "2025-01"` means "in January 2025 or earlier".

### U.S. Census Bureau

TIGER/Line® Shapefiles **2026** (the latest vintage; Last-Modified 2026-09-23 to 2026-10-07), the **2026** Gazetteer
Files and the 2020 ZCTA relationship files (the current ones; ZCTAs are delineated once a decade). The national
TIGER/Line ZCTA file was used rather than a cartographic-boundary file: it is current (2026), and its 530 MB are read
as a stream, keeping only the ZCTAs near Los Angeles County.

| Use | URL (`https://www2.census.gov/geo/...`) | Bytes | SHA-256 |
| :--- | :--- | ---: | :--- |
| ZCTA polygons | `tiger/TIGER2026/ZCTA520/tl_2026_us_zcta520.zip` | 529,334,982 | `563a12245eacd2d2f9bafe58314e918fbf70dedd33750b1fff8a280acb317d12` |
| County land | `tiger/TIGER2026/COUNTY/tl_2026_us_county.zip` | 83,378,454 | `b527c9ba7aeb8f17ef118f026eae5e5a938aa1d00b873bc32342d0dce59321c0` |
| Area water (ocean, marina, creeks) | `tiger/TIGER2026/AREAWATER/tl_2026_06037_areawater.zip` | 922,058 | `00d7988095695c58ec45df205f2396f3d833d581685c7941b56ec8b6778695d2` |
| Primary and secondary roads | `tiger/TIGER2026/PRISECROADS/tl_2026_06_prisecroads.zip` | 12,720,908 | `c57ce6c837b1d28d28ac60c8fe7cf8ea1705e2a08f26b6d61cda05b66d70efe8` |
| ZCTA internal points, land area | `docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_zcta_national.zip` | 952,131 | `f1e9046b91f6e60686a99343cb2752834c02b0764939403b331c78c017e2c54c` |
| Place names and label points | `docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_place_national.zip` | 1,214,650 | `af678e2d990827c89ee39b98c82de6e90b693c7361ff0e559ae3076670dd2863` |
| ZCTA to county (county membership) | `docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt` | 6,821,287 | `3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf` |
| ZCTA to place (city names) | `docs/maps-data/data/rel2020/zcta520/tab20_zcta520_place20_natl.txt` | 9,811,563 | `698a5dad71ed419411677d0ffd8ecd9331067f59c472cdd239b92c12f698285d` |
| Terms (§1.1, §1.2) | `pdfs/maps-data/data/tiger/tgrshp2026/TGRSHP2026_TechDoc_Ch1.pdf` | 137,663 | `5d7aa0cd2c32b0738552991e4a6b784fcff85aca90a72c8879787028659dc7a2` |

Also downloaded and inspected but not used: `tl_2026_us_coastline.zip` (the area-water ocean polygon already gives the
shore), `tl_2026_06_place.zip` (the Gazetteer and relationship files give what is needed) and `tl_2026_06_pointlm.zip`
(its locality points are shopping centres and studios, not neighbourhoods).

## Rules

- **Los Angeles County** = the 295 ZCTAs with more than half of their land area in county 06037 (2020 ZCTA-to-county
  relationship file). A CMS row is in the county when the first five digits of its `ZIP Code` are one of them.
  Seventeen California rows have a ZIP that is not a ZCTA-like code and are left out.
- **City and neighbourhood** (`zcta.json`): `city` is the Census place (incorporated city or CDP) with the largest
  share of the ZCTA's land, if at least 5%; `neighborhood` is a CDP in the county covering at least 25% of the land
  when `city` is a different, incorporated place. Census has no names for neighbourhoods inside a city (Palms, Mar
  Vista, Westwood), so `neighborhood` is null there; none are invented. Because the rule follows land area, 90210 is
  "Los Angeles" (most of its land is in the hills of the city) and 90069 is "Los Angeles", not West Hollywood. The
  CMS `City/Town` of each row (the mailing city, e.g. Venice, Playa Vista, Marina del Rey) is kept in the local
  de-identified file for the seed's locations. The seed generator adds the common neighbourhood name for 22 slice
  ZIPs that Census leaves unnamed (for example 90034 Palms, 90066 Mar Vista) from a hand-authored table in
  `tools/seed-text.cjs`. Those seed fields are labelled `filled`, not `real`.
- **The `la-westside` slice**: 28 ZIPs around Palms (90034): Palms and Mar Vista, Culver City, Rancho Park and
  Beverlywood, Century City, Beverly Hills, West Los Angeles and Sawtelle, Westwood and UCLA, Mid-City and
  Mid-Wilshire, Beverly Grove, Santa Monica, Venice, Marina del Rey, Playa Vista, Ladera Heights, Baldwin Hills and
  West Adams. It is about 9 miles east to west and 8 north to south, every ZIP centroid is within 6 miles of 90034, and
  it holds 10,247 CMS clinicians (20,843 clinician-group-address rows, 576 groups, 1,864 addresses).
- **Specialty counts** are distinct clinicians (NPI) with at least one row in the area whose CMS primary specialty
  (`pri_spec`) maps to the specialty; "any" also counts the secondary specialties.

| # | Specialty (id) | CMS `pri_spec` | LA County primary / any | `la-westside` primary / any |
| ---: | :--- | :--- | ---: | ---: |
| 1 | Family doctor (`family-medicine`) | FAMILY PRACTICE, GENERAL PRACTICE | 3,235 / 3,483 | 561 / 609 |
| 2 | Internist (`internal-medicine`) | INTERNAL MEDICINE | 3,931 / 6,343 | 886 / 1,869 |
| 3 | Pediatrician (`pediatrics`) | PEDIATRIC MEDICINE | 318 / 543 | 103 / 205 |
| 4 | OB-GYN (`obgyn`) | OBSTETRICS/GYNECOLOGY | 819 / 847 | 225 / 234 |
| 5 | Dermatologist (`dermatology`) | DERMATOLOGY, MICROGRAPHIC DERMATOLOGIC SURGERY (MDS) | 514 / 532 | 168 / 172 |
| 6 | Dentist (`dentistry`) | DENTIST | 71 / 72 | 9 / 9 |
| 7 | Psychiatrist (`psychiatry`) | PSYCHIATRY, GERIATRIC PSYCHIATRY, NEUROPSYCHIATRY | 1,086 / 1,102 | 323 / 330 |
| 8 | Psychologist (`psychology`) | CLINICAL PSYCHOLOGIST | 1,002 / 1,002 | 305 / 305 |
| 9 | Therapist or counselor (`therapy-counseling`) | CLINICAL SOCIAL WORKER, MARRIAGE AND FAMILY THERAPIST, MENTAL HEALTH COUNSELOR | 2,344 / 2,344 | 398 / 398 |
| 10 | Ophthalmologist (`ophthalmology`) | OPHTHALMOLOGY | 740 / 743 | 149 / 150 |
| 11 | Optometrist (`optometry`) | OPTOMETRY | 944 / 946 | 128 / 130 |
| 12 | Cardiologist (`cardiology`) | CARDIOVASCULAR DISEASE (CARDIOLOGY), INTERVENTIONAL CARDIOLOGY, CARDIAC ELECTROPHYSIOLOGY | 737 / 860 | 241 / 276 |
| 13 | Orthopedic surgeon (`orthopedics`) | ORTHOPEDIC SURGERY, HAND SURGERY | 663 / 730 | 186 / 210 |
| 14 | Ear, nose and throat doctor (`ent`) | OTOLARYNGOLOGY | 324 / 328 | 101 / 104 |
| 15 | Gastroenterologist (`gastroenterology`) | GASTROENTEROLOGY | 453 / 528 | 167 / 179 |
| 16 | Podiatrist (`podiatry`) | PODIATRY | 579 / 581 | 98 / 99 |
| 17 | Urologist (`urology`) | UROLOGY | 351 / 358 | 114 / 116 |
| 18 | Neurologist (`neurology`) | NEUROLOGY | 640 / 687 | 263 / 281 |
| 19 | Allergist (`allergy-immunology`) | ALLERGY/IMMUNOLOGY | 118 / 136 | 34 / 42 |
| 20 | Endocrinologist (`endocrinology`) | ENDOCRINOLOGY | 239 / 282 | 98 / 112 |
| 21 | Rheumatologist (`rheumatology`) | RHEUMATOLOGY | 215 / 245 | 94 / 103 |
| 22 | Pulmonologist (`pulmonology`) | PULMONARY DISEASE | 321 / 498 | 113 / 146 |
| 23 | Physical therapist (`physical-therapy`) | PHYSICAL THERAPIST IN PRIVATE PRACTICE | 2,146 / 2,146 | 491 / 491 |
| 24 | Chiropractor (`chiropractic`) | CHIROPRACTIC | 563 / 564 | 68 / 69 |
| 25 | Nurse practitioner (`nurse-practitioner`) | NURSE PRACTITIONER | 4,713 / 4,713 | 1,036 / 1,036 |

Dentists are thin in this file (Medicare covers little dental care): 9 in the slice, 7 of them in one large group.
Alternates counted but not shipped, in the slice (primary): sports medicine 19, dietitian 20, audiology 44, plastic
surgery 64, hematology/oncology 173.

## Local files (never committed)

`tools/build-cms.cjs` also writes, outside the repository:

- `raw/cms/parsed.jsonl`: one line per Los Angeles County clinician-group-address row of the current release
  (`kind: "providers"`, 83,174 lines, **with** the identifying fields), plus one line per CMS group
  (`kind: "practices"`, 2,629) and per address (`kind: "locations"`, 11,024), in the format
  `skills/env/skills/env-real-data/scripts/collect_stats.py` reads (`page` is relative to `raw/cms/`). It feeds
  `collect_stats.py` and `tools/leak-check.cjs`.
- `raw/visitwise-work/providers.deid.jsonl`: the same 83,174 rows **without** names, NPI, PAC and enrollment IDs,
  medical school, group name, street or phone. Kept: CMS specialties and our specialty ids, credential, gender,
  graduation year as a five-year band, telehealth, ZIP and mailing city, group size, release months seen, and keys
  for the row, clinician, address and group (HMAC-SHA-256 under a local salt in `raw/visitwise-work/hash-salt.txt`,
  so they cannot be recomputed from the public file), plus `qi_class_size`: how many county clinicians share the
  row's specialty, credential, gender, graduation band, ZIP and group size.
- `raw/visitwise-work/counts.json`: the counts above, per ZIP counts, the CMS header and the release statistics.
