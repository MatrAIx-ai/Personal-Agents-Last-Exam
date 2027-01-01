# Data report: record kinds, sources and coverage

Written by `tools/real-data.cjs`; do not edit. The check's own output is [real-data-report.md](real-data-report.md) ([HTML](real-data-report.html)): **check_real_data: FAIL: practices: 1 drawn examples lack their side-by-side picture in evidence/data/examples/ (e.g. prac-alice-musher-pa-c); locations: 2 drawn examples lack their side-by-side picture in evidence/data/examples/ (e.g. loc-san-antonio-980729d201, loc-jmklfpijdm)**.

- **Public and real:** 7,200 clinicians and care sites in ten cities, 5,270 practices, 6,225 offices, from open government files.
- **Private and invented:** 103 accounts with 2,875 visits; 2 of them belong to people who have not signed up yet and hold nothing.
- **Collected in December 2026**, each file once. Every count below is recomputed from the shipped files.

## Record kinds

| Record kind | Public? | Sources | Collected locally | In the App | Real / mixed / filled / synthetic | What is not real |
| --- | --- | --- | ---: | ---: | --- | --- |
| clinicians and care sites (`providers`) | yes | `cms-ndf-2026-12-04`, `nppes-2026-12-14`, Zocdoc pages | 483,042 | 7,200 | 0 / 7,200 / 0 / 0 | plan links marked synthetic, the "takes new patients" default, how full a calendar is |
| practices (`practices`) | yes | `cms-ndf-2026-12-04`, `nppes-2026-12-14`, Zocdoc pages | 340,087 | 5,270 | 0 / 5,270 / 0 / 0 | monogram, cancellation policy, intake questions; the name where no source names a practice |
| offices (`locations`) | yes | the same; map points `census-geocoder` | 93,980 | 6,225 | 6,186 / 39 / 0 / 0 | nothing; 39 have an abbreviated city, a wrong state or a repeated part of the street line corrected |
| insurers (`carriers`) | yes | `cms-npd-2026-12-10`, `cms-exchange-puf`, the lists below, Zocdoc pages | 286 | 33 | 32 / 0 / 0 / 1 | a real insurer that no source here lists: VSP |
| plans and networks (`plans`) | yes | the same as insurers | 1,187 | 68 | 8 / 55 / 0 / 5 | mixed: names written out from a network's name. Synthetic: no source here lists a plan of this name (Cigna Dental PPO, Cigna PPO, EyeMed Vision, UnitedHealthcare PPO, VSP Vision) |
| published reviews (`reviews`) | yes | Zocdoc pages | 50 | 50 | 0 / 50 / 0 / 0 | the text is reworded |
| weekly hours (`templates`) | yes | ours; Zocdoc pages (open-slot counts) | 213 | 11,132 | 0 / 0 / 0 / 11,132 | all: no source we may use publishes office hours. Collected: the open-slot counts per day on the saved Zocdoc pages |
| closures, time off and extra sessions (`exceptions`) | no | ours |  | 20,673 | 0 / 0 / 0 / 20,673 | all: an office's calendar. The 17 public holidays per city are the real ones; that every office closes on them is our assumption |
| accounts (`accounts`) | no | ours |  | 103 | 0 / 0 / 0 / 103 | all: contact details and home |
| household people (`patients`) | no | ours |  | 206 | 0 / 0 / 0 / 206 | all: the households and their insurance plans |
| visits (`appointments`) | no | ours |  | 2,875 | 0 / 0 / 0 / 2,875 | all: visits with clinicians of the catalog |
| fees (`fees`) | no | ours |  | 89 | 0 / 0 / 0 / 89 | all: late-cancellation and missed-visit fees |
| saved clinicians (`saved`) | no | ours |  | 208 | 0 / 0 / 0 / 208 | all |
| the accounts' own reviews (`own_reviews`) | no | ours |  | 264 | 0 / 0 / 0 / 264 | all: reviews of completed visits. The pages show them as "Your review" and never count them |
| notices (`notices`) | no | ours |  | 8,067 | 0 / 0 / 0 / 8,067 | all: confirmations, reminders and other notices the App wrote |
| password resets (`password_resets`) | no | ours |  | 1 | 0 / 0 / 0 / 1 | all |
| changes to a clinician (`provider_changes`) | no | ours |  | 2 | 0 / 0 / 0 / 2 | all: simulated, seen by one account only |
| times opened or closed (`slot_overrides`) | no | ours |  | 2 | 0 / 0 / 0 / 2 | all: simulated, seen by one account only |

- **The share on the first line of the HTML report** is that low only because it counts the weekly hours as a public kind. Every other public kind is above 90% real or mixed.
- **Private kinds** are the accounts' own records. No source publishes them, so all are invented; a visit names a real clinician, but no such visit took place.
- **Practices collected** are the CMS group practices of a city, plus one for each clinician or care site without a group.
- **Offices collected** are the different street addresses of a city.
- Holds and simulated reviews are made during a run; no account starts with one. Specialties (72, Zocdoc's list) and visit reasons are package data without a label per record.

## Collected and shipped, by city and source

Collected: clinicians and care sites whose practice address is in the city's ZIP codes, one per NPI. CMS is the Doctors and Clinicians file, NPPES the national registry for people CMS lacks. Eligible: those that pass the rules under "How the records were chosen".

| City | Collected, CMS | Collected, NPPES | Eligible | Shipped, CMS | Shipped, NPPES | Shipped, Zocdoc | Practices | Offices | Different map points | Accounts | Visits |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| New York City, NY | 53,431 | 106,883 | 46,098 | 434 | 302 | 0 | 556 | 705 | 606 | 10 | 314 |
| Los Angeles, CA | 20,095 | 48,466 | 23,421 | 408 | 324 | 25 | 616 | 684 | 489 | 11 | 358 |
| Chicago, IL | 18,608 | 33,897 | 18,063 | 395 | 305 | 0 | 520 | 622 | 433 | 11 | 267 |
| Houston, TX | 19,374 | 22,401 | 18,260 | 414 | 321 | 0 | 563 | 640 | 435 | 10 | 285 |
| Phoenix, AZ | 11,251 | 14,323 | 11,821 | 393 | 336 | 0 | 553 | 663 | 411 | 11 | 295 |
| Philadelphia, PA | 13,375 | 20,721 | 13,623 | 415 | 295 | 0 | 463 | 580 | 352 | 10 | 285 |
| San Antonio, TX | 9,783 | 15,519 | 10,765 | 417 | 304 | 0 | 510 | 632 | 392 | 10 | 272 |
| San Diego, CA | 11,274 | 23,795 | 13,465 | 382 | 341 | 0 | 496 | 573 | 350 | 10 | 265 |
| Dallas, TX | 12,724 | 14,616 | 10,361 | 390 | 339 | 0 | 543 | 634 | 355 | 10 | 256 |
| San Jose, CA | 3,699 | 8,767 | 4,176 | 372 | 288 | 0 | 450 | 492 | 263 | 10 | 278 |
| **All** | 173,614 | 309,388 | 170,053 | 4,020 | 3,155 | 25 | 5,270 | 6,225 | 4,086 | 103 | 2,875 |

The five Zocdoc pages list 40 providers; 25 are shipped, 11 have no office in the county, 3 are video-only without an address and 1 is a second listing of the same person. Counts per specialty and city: `specialties` in [catalog-report.json](../../data/catalog-report.json).

## How the records were chosen

- **Who can be chosen.** A full name, gender, a professional credential, a phone and a street address; NPPES records updated since 2020 with a licence of the city's state. Clinicians on the HHS exclusion list or inactive in the National Provider Directory are left out.
- **Workplaces only.** An office is shown only when CMS's National Provider Directory publishes the address for that clinician (it withholds addresses marked as residential) and it has a suite, floor or room, or another person or organisation, not named after the clinician, is at the same street address. local.dropped counts the clinicians this left out under "address not published by the National Provider Directory" and "no sign of a workplace at the address".
- **Order.** Per city and specialty: eligible clinicians in the order of the city's ZIP codes in turn, one per ZIP and round, women and men alternating, within a ZIP by a hash of the NPI; the first ones whose office has a map point inside the city, up to the specialty's limit. Nothing about quality enters.
- **A second look.** Then clinicians are only added. Video: for therapist-counselors, marriage-and-family-therapists, psychologists, psychiatrists, family-physicians, internists the same order goes on with those whose own CMS record has the telehealth flag, until 8 are in or the file has no more that pass the rules. Care sites: where a kind has fewer than its limit, sites whose legal name does not say what they are but whose other name in NPPES does.
- **Map points.** An office is kept only with an exact match of the Census geocoder, the same ZIP code, and a point inside the city's boundary. No nearest-street or ZIP-center points are used.
- **Limits.** 22 per specialty and city for the 15 most common specialties, 13 for the next 13, 7 for the others, 6 care sites. This is why the shares differ from the collection: a rare specialty gets as many places as its limit allows, and a big city no more than a small one.
- **Thin spots.** 96 of the 720 pairs of specialty and city list fewer than five clinicians (`below_five`), because the open files have no more that pass these rules.

## Which fields are real

`public_fields` are kept as published, apart from letter case and the listed corrections; `identifying_fields` is empty for every kind, because every collected file is public and the accounts are invented.

| Record kind | `public_fields` | `identifying_fields` |
| --- | --- | --- |
| `providers` | `id`, `npi`, `first_name`, `middle_name`, `last_name`, `suffix`, `display_name`, `credential`, `specialty_label`, `medical_school`, `practice_id`, `zocdoc_slug`, `photo.src`, `photo.sha256` | none |
| `practices` | `id`, `name`, `phone`, `cms_group_name`, `org_pac_id` | none |
| `locations` | `id`, `practice_id`, `street`, `suite`, `city`, `state`, `zip`, `phone` | none |
| `carriers` | `name` | none |
| `plans` | `name` | none |
| `reviews` | `author_label`, `date_label` | none |
| `templates` | none: all synthetic | none |

Field by field, from the build:

| Field | Status | From |
| --- | --- | --- |
| providers.npi, first_name, middle_name, last_name, suffix, display_name | real | CMS or NPPES; upper case turned into usual case, which is our casing. The title "Dr." is ours, for doctoral credentials |
| providers.credential, credentials | real | CMS, with NPPES's own list where it has more; academic degrees alone are dropped |
| providers.gender | real | CMS or NPPES (F or M, as the source has it) |
| providers.primary_specialty_id, specialty_ids, specialty_label | derived | the CMS primary specialty or the NPPES primary taxonomy, mapped to the 72 specialties (tools/specialty-map.cjs, tools/taxonomy-map.cjs); broader entries are added by a table (ALSO in tools/catalog-pool.cjs). Primary care is everyone whose primary specialty is family medicine and every internist without a subspecialty |
| providers.telehealth, visit_types | real | CMS telehealth flag. NPPES publishes none, so its clinicians are in-person only |
| providers.sees_children | real | true where the record has a pediatric specialty: the one the clinician is listed under, or any taxonomy registered in NPPES (Pediatrics, Pediatric Cardiology, Child and Adolescent Psychiatry, ...); null for everyone else, because no source says so or not |
| providers.medical_school, grad_year | real | CMS (null for NPPES clinicians and where CMS says OTHER); our casing, abbreviations written out and listed in names_written_out |
| providers.medicare_assignment | real | CMS: true for "accepts", false for "may accept"; null for NPPES |
| providers.enrolled_since | real | NPPES: the day the NPI was issued |
| providers.hospital_affiliations | real | CMS Facility Affiliation Data, hospitals within 40 miles of the city's center; our casing, abbreviations written out and two slips corrected, listed in names_written_out |
| providers.languages | real | the clinician's own Medi-Cal record, where it lists five languages or fewer; empty for everyone else |
| providers.accepting_new | synthetic | our booking default is true; false only where an insurer's directory file says the clinician takes no new patients |
| providers.accepted_plans | mixed | each entry says "published" or "synthetic"; see insurance |
| providers.fill_rate | synthetic | how full the calendar is: a normal draw around a mean per kind of specialty |
| providers.bio, photo, review_summary, listed_since | none | null: no open source has them (the 25 Zocdoc-sourced providers keep theirs) |
| practices.name, cms_group_name, org_pac_id, size_band | real | CMS group practice; a clinician without a group is a practice under their own name. Upper case turned into usual case, which is our casing |
| practices.phone | real | the phone most of the practice's shown offices have in CMS or NPPES |
| practices.mark | synthetic | an App-drawn monogram |
| practices.policy_versions[].cancel_window_hours | synthetic | 12, 24, 48 or 72 hours |
| practices.policy_versions[].late_cancel_fee_cents | synthetic | $25, $35, $50 or $75 |
| practices.policy_versions[].no_show_fee_cents | synthetic | $50 or $75, never below the late fee |
| practices.policy_versions[].intake_cutoff_hours | synthetic | 2, 12 or 24 hours |
| practices.policy_versions[].version, from | synthetic | one policy, or two for a fifth of the practices |
| practices.intake_questions | synthetic | our own questions, by specialty |
| locations.street, suite, city, state, zip, phone | real | CMS or NPPES; upper case turned into usual case, which is our casing; corrections are listed |
| locations.lat, lng | real | the Census geocoder's exact match |
| locations.tz | derived | the city's time zone |
| templates (weekly hours, visit type, slot length) | synthetic | by the specialty's hours profile |
| exceptions (public holidays, time off, half days, evening sessions) | synthetic | the holiday dates are the real U.S. ones; that every office closes on them is our assumption |
| visit reasons | derived | data/visit-reasons.json: Zocdoc's labels from the saved profile, and our own wording (source "visitwise") for specialties it does not cover; no clinician's own list is published |

- **Names.** The CMS and NPPES files are written in upper case throughout, so the letter case is ours, with the inner capitals we know a company to write (AdvantageCare). Where more than the case differs, [catalog-report.json](../../data/catalog-report.json) lists the published form beside ours: 13 cities and states and 26 street lines (`corrections`), and 1 practice, 20 hospitals and 71 schools (`names_written_out`). Nearly all write out an abbreviation. Three correct a slip in the file: "UT OF TEXAS SOUTHWESTERN UNIVERSITY HOSPITAL", "CEDAR-SINAI MARINA DEL REY HOSPITAL" and "UNIVERISTY OF TEXAS RIO GRANDE VALLEY".
- **Street lines.** One rule cleans every one of them: a city, state or ZIP code repeated in the line, a suite written on both lines, a mail-routing line, and a unit word at the end of the line whose number stands on the next. It changed 26; the published line stands beside ours.
- **Places a patient can type.** `data/places.json` has 3,621 towns, boroughs and neighborhoods: towns from the Census, boroughs and neighborhoods from the GNIS of the U.S. Board on Geographic Names. Another 2,133 are Census towns and townships we do not cover, within 30 miles of the ten areas and marked `outside`: a search there says so and names the nearest place we do cover. 158 neighborhoods the GNIS has no record of are ours, each on the Census point of its ZIP code or of a landmark: right to about a mile. They only say where a search looks; no office takes its point from them.
- **The 25 Zocdoc-sourced providers** also have a photograph, a rating with its review count, badge titles, and (one of them) 50 reviews. Those are as displayed; review and About texts are reworded. Whether this source is acceptable is open with the reviewer.
- **The other 7,175** have none of these: 0 photos, 0 ratings, 0 biographies. 7 have languages listed. Their pages say "Not listed" and "No reviews yet". Nothing else was taken from Zocdoc, because its terms restrict scraping.
- **"Takes new patients"** is our default. 4 clinicians are marked as not taking them, where an insurer's file says so.

## Insurance

| Who says so | Links | What it means |
| --- | ---: | --- |
| Medicare: CMS lists the clinician as accepting assignment | 3,787 | about the clinician |
| Medi-Cal and New York Medicaid provider lists | 1,851 | about the clinician |
| Community First, CHRISTUS and EMI Health directory files | 531 | about the clinician |
| CMS's National Provider Directory | 6,898 | about the practice: its group is a member of the network. The directory does not name the clinician |
| Zocdoc pages | 10 | as displayed on 2026-12-18 |
| **Published** | **13,077** |  |
| **Synthetic** | **20,011** | the plan and the insurer are named, the link is ours |

Nobody asked an office about any of these links. The directory was generated on 2026-12-10 and its networks belong to plans of 2027, a few of 2026. Directories go out of date; an office must be asked before a real visit.

## Coverage the #832 draft asks for

| Axis | Applies? | Result |
| --- | --- | --- |
| Static catalogue: variation, no time quota | yes: clinicians, practices, plans | 72 specialties; 71 have a clinician in at least one city. Women 3,580, men 3,438, with video visits 1,335 |
| Ten standard cities, at least 50 different real points each | yes: offices | met: 263 to 606 per city, table above; no synthetic point. An office is counted at its own published address; several offices in one building are one point |
| Chronology: one year and 300 different real dates | no | A directory states how things are now. The only dated public records are 34 reviews of one clinician. Dates such as the graduation year describe a clinician, not an event |
| Place and time together | no | No public record has both a place and an event date. Open times are generated, and generated availability does not count |
| Window 2025-01-01 to 2026-12-31 | yes: the accounts, synthetic | next table; per account in [coverage/accounts.md](../coverage/accounts.md) |

## Visits by city and month

Synthetic. Month of the visit on the office's own calendar.

| Month | New York City | Los Angeles | Chicago | Houston | Phoenix | Philadelphia | San Antonio | San Diego | Dallas | San Jose | All |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 4 | 1 | 3 | 2 | 3 | 3 | 1 | 1 | 2 | 0 | 20 |
| 2025-02 | 15 | 6 | 5 | 8 | 6 | 6 | 7 | 10 | 10 | 9 | 82 |
| 2025-03 | 17 | 11 | 10 | 15 | 10 | 9 | 18 | 12 | 8 | 9 | 119 |
| 2025-04 | 11 | 14 | 11 | 7 | 16 | 7 | 14 | 6 | 10 | 11 | 107 |
| 2025-05 | 8 | 17 | 8 | 12 | 7 | 11 | 10 | 3 | 10 | 13 | 99 |
| 2025-06 | 10 | 17 | 16 | 13 | 10 | 10 | 10 | 11 | 11 | 16 | 124 |
| 2025-07 | 7 | 11 | 11 | 8 | 13 | 10 | 9 | 8 | 12 | 9 | 98 |
| 2025-08 | 5 | 9 | 12 | 12 | 8 | 8 | 13 | 7 | 11 | 11 | 96 |
| 2025-09 | 13 | 9 | 6 | 14 | 15 | 12 | 17 | 16 | 10 | 8 | 120 |
| 2025-10 | 20 | 23 | 19 | 18 | 25 | 19 | 23 | 23 | 12 | 17 | 199 |
| 2025-11 | 13 | 20 | 5 | 7 | 13 | 17 | 12 | 9 | 14 | 11 | 121 |
| 2025-12 | 6 | 15 | 6 | 9 | 9 | 8 | 6 | 9 | 7 | 7 | 82 |
| 2026-01 | 9 | 19 | 6 | 12 | 14 | 9 | 10 | 8 | 8 | 13 | 108 |
| 2026-02 | 15 | 15 | 12 | 9 | 11 | 20 | 11 | 15 | 11 | 13 | 132 |
| 2026-03 | 20 | 19 | 12 | 18 | 11 | 18 | 12 | 16 | 14 | 12 | 152 |
| 2026-04 | 17 | 16 | 14 | 15 | 17 | 13 | 13 | 14 | 9 | 14 | 142 |
| 2026-05 | 9 | 11 | 13 | 7 | 16 | 14 | 14 | 9 | 10 | 14 | 117 |
| 2026-06 | 14 | 15 | 6 | 20 | 14 | 12 | 7 | 12 | 13 | 11 | 124 |
| 2026-07 | 12 | 17 | 10 | 9 | 8 | 13 | 8 | 7 | 5 | 14 | 103 |
| 2026-08 | 14 | 12 | 18 | 11 | 6 | 7 | 10 | 7 | 11 | 10 | 106 |
| 2026-09 | 13 | 12 | 12 | 10 | 11 | 14 | 9 | 9 | 9 | 11 | 110 |
| 2026-10 | 20 | 18 | 18 | 17 | 14 | 12 | 13 | 14 | 19 | 19 | 164 |
| 2026-11 | 13 | 21 | 14 | 11 | 14 | 9 | 10 | 15 | 10 | 8 | 125 |
| 2026-12 | 13 | 9 | 6 | 8 | 9 | 6 | 2 | 10 | 9 | 3 | 75 |
| 2027-01 | 13 | 17 | 9 | 9 | 11 | 15 | 10 | 12 | 8 | 10 | 114 |
| 2027-02 | 3 | 4 | 3 | 3 | 3 | 1 | 3 | 1 | 3 | 4 | 28 |
| 2027-03 | 0 | 0 | 2 | 1 | 0 | 2 | 0 | 0 | 0 | 1 | 6 |
| 2027-04 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 2 |

Months of 2025 and 2026 without a visit: San Jose in 2025-01. Fees, reviews and the other records by month: [coverage/accounts.md](../coverage/accounts.md).

## Sources

Addresses, sizes and SHA-256 values: [contribution/dataset.json](../../contribution/dataset.json).

| Source | Date | Terms |
| --- | --- | --- |
| CMS Doctors and Clinicians, National Downloadable File | 2026-12-04 | 17 U.S.C. 105: a work of the United States Government has no copyright; see data/NOTICE-cms.md |
| CMS National Plan and Provider Enumeration System, full file | 2026-12-14 | Published by CMS under the Freedom of Information Act for public use (72 FR 30011); 17 U.S.C. 105: a work of the United States Government has no copyright |
| CMS National Provider Directory, practitioners | 2026-12-10 | Public use files (https://directory.cms.gov/downloads); 17 U.S.C. 105: a work of the United States Government has no copyright |
| CMS National Provider Directory, plans, networks and their member organisations | 2026-12-10 | Public use files (https://directory.cms.gov/downloads); 17 U.S.C. 105: a work of the United States Government has no copyright. CMS says of it: "you may occasionally see relationships or data associations that look incomplete or incorrect" |
| CMS Medicare Fee-For-Service Public Provider Enrollment, enrollment extract | 2026-09-29 | 17 U.S.C. 105: a work of the United States Government has no copyright |
| CMS Facility Affiliation Data | 2026-12-04 | 17 U.S.C. 105: a work of the United States Government has no copyright |
| CMS Hospital General Information | 2026-10-26 | 17 U.S.C. 105: a work of the United States Government has no copyright |
| U.S. Census Bureau Geocoder, address batch | 2026-12-31 | 17 U.S.C. 105: a work of the United States Government has no copyright; see data/NOTICE-census.md |
| U.S. Census Bureau TIGER/Line 2026, Gazetteer 2026, 2020 ZCTA relationship files and American Community Survey 2020-2024 | 2026 | Free to reproduce, cite the Census Bureau; see data/NOTICE-census.md |
| U.S. Board on Geographic Names, Geographic Names Information System, Domestic Names (AZ, CA, IL, NY, PA, TX) | 2026-11-02 (CA and PA 2027-01-01) | The files' own metadata: access constraints "None", use constraints "None. Acknowledgment of the U.S. Geological Survey would be appreciated"; 17 U.S.C. 105: a work of the United States Government has no copyright |
| Natural Earth 1:10m, countries, lakes, populated places and roads | 2021-12-08 to 2022-05-13 | Terms of Use: "All versions of Natural Earth raster + vector map data found on this website are in the public domain" |
| California DHCS, Enrolled Medi-Cal Fee-for-Service Providers | 2026-12-28 | CalHHS Open Data Portal Terms of Use (2023-01-27): "You are welcome to freely download and use this Content as long as you abide by these Terms of Use" |
| New York State Medicaid Enrolled Provider Listing | 2026-12-28 | OPEN-NY Terms of Use (2013-03-08): "you may use it as you wish, subject to no other requirements" beyond lawful use |
| CMS Exchange public use files for 2027 (Texas, Arizona) and State-based Exchange public use files for 2026 (California, New York, Illinois, Pennsylvania) | 2026-12-31 | 17 U.S.C. 105: a work of the United States Government has no copyright; the state files may not be presented as CMS data once altered |
| Community First Health Plans, marketplace provider directory file | 2026-12-31 | No restricting clause found: the site has a privacy policy only, and robots.txt allows the file with a crawl delay of 10 s. The file is published under 45 CFR 156.230(c) |
| CHRISTUS Health Plan, marketplace provider directory file | 2026-12-31 | No restricting clause found (https://www.christushealthplan.org/privacy-and-patient-rights/terms-of-use; no robots.txt). The file is published under 45 CFR 156.230(c) |
| EMI Health, marketplace dental provider directory files | 2026-12-31 | No restricting clause found (https://emihealth.com/Privacy; robots.txt allows the path). The files are published under 45 CFR 156.230(c) |

**Left out, and why**

| Source | Reason |
| --- | --- |
| Blue Cross and Blue Shield of Texas | Terms: users may not "Copy, reprint, modify, … distribute" the site's content |
| Blue Cross and Blue Shield of Illinois | Terms: users may not "Copy, reprint, modify, … distribute" the site's content |
| Blue Cross Blue Shield of Arizona | Terms: personal or legitimate business use only; automated collection and republishing are barred |
| Molina Healthcare | Terms: only to learn about Molina's plans; no reproduction |
| Wellpoint / Elevance Health | Terms: own use only, not for any public or commercial purpose |
| Community Health Choice | Terms: "Downloads, copies or mirrors of this site are prohibited" |
| Delta Dental | Terms: no copying or republishing |
| DentaQuest | Terms: no publishing or reproduction |
| TruAssure | Terms: only to obtain information about TruAssure |
| Antidote Health | Terms: personal use; harvesting is barred |
| Ambetter | Terms: non-commercial personal use; no redistribution |
| Harbor Health | The site answered 403, so its terms could not be read |
| Cigna provider directory API and file | Terms (v1.0, 2020-11-19): automated access needs written approval; compiling, harvesting and republishing are barred. robots.txt closes the file's path |
| UnitedHealthcare file and Optum provider directory API | The file and the terms page answered 403; the API gives no network in the record |
| Oscar | robots.txt closes the whole site |
| BEST Life | robots.txt bars AI agents |
| Aetna | The file is for plan year 2025 (last changed 2025-03-17): out of date |
| Guardian | The file answered 403 |
| Humana | The provider files answered 404 and the API base is a web page |
| Baylor Scott & White Health Plan | The file answered 404 |
| Solstice | The file answered 405 |

- **Zocdoc beyond the five pages:** its terms restrict scraping.
- **Clock.** Every account starts at 2026-12-19T09:00:00-08:00. The two Medicaid lists are dated 2026-12-28, nine days later; they are used as standing facts.

## Commands

From `apps/visitwise`:

```sh
node tools/real-data.cjs --check       # everything current, check passes
node tools/real-data.cjs --raw <raw>   # recount the local collection, then write
```

The skill's check on its own, from the repository root:

```sh
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/visitwise
```
