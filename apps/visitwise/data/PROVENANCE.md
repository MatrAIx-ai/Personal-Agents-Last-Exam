# Visitwise package data: provenance

Everything in `data/` and `gui/src/geo/` is built by build-time tools from open government data, three insurers' public
directory files and the Zocdoc pages saved in the author's own browser session, or written in our own words. Nothing is
fetched at run time. Credits and terms: [NOTICE-cms.md](NOTICE-cms.md), [NOTICE-census.md](NOTICE-census.md).
[catalog-report.json](catalog-report.json) has the numbers: what was available and what is here, per city, specialty and
source; which fields are real and which are synthetic; how plans were assigned; every source used or left out; and every
name or address that was corrected.

| File | Built by | From |
| :--- | :--- | :--- |
| `catalog/index.json`, `catalog/<city>.json` | `tools/build-catalog.cjs` | Ten cities: practices, offices, clinicians, weekly hours, closures, carriers and plans. The steps are below. |
| `catalog-report.json` | `tools/build-catalog.cjs` (`tools/catalog-report.cjs`, `tools/catalog-sources.cjs`) | Counts, fields, insurance rules, sources, corrections. |
| `specialties.json` | `tools/build-reasons.cjs` | Zocdoc's 72 specialties, each with the CMS specialties and NPPES taxonomy codes that correspond. |
| `visit-reasons.json` | `tools/build-reasons.cjs` | Zocdoc's labels from the saved profile, and reasons in our own words for the specialties it does not cover. |
| `zcta.json` | `tools/build-geo.cjs` | 1,330 ZIP codes of the ten metros: point, land area, Census place name; in New York City the borough. |
| `gui/src/geo/<city>.js` | `tools/build-geo.cjs` | Ten base maps: land, water, roads, place labels. |
| `gui/public/photos/` | version 2 | 25 portraits of the Zocdoc-sourced providers ([NOTICE](../gui/public/photos/NOTICE.md)). |
| `clock.json`, `PROVENANCE.md`, `NOTICE-*.md` | by hand | |

## Build and check

From `apps/visitwise/`. The raw folder (`<raw>`) stays on the contributor's machine and is never committed.

```sh
node --max-old-space-size=12000 tools/catalog-extract.cjs --raw <raw>              # 1. the cities' clinicians from the national files (3 min)
node tools/catalog-geocode.cjs --raw <raw>                                         # 3. map points; network: Census geocoder, answers kept
node --max-old-space-size=10000 tools/catalog-networks.cjs --raw <raw> --government  # 4. networks and Medicaid lists, from files in <raw> (1 min)
node tools/catalog-networks.cjs --raw <raw> --files                                #    network: three insurers' directory files
node tools/build-catalog.cjs --raw <raw> [--check]                                 # 5. the package files; --check compares (30 s)
node tools/build-reasons.cjs --raw <raw> [--check]
node tools/build-geo.cjs --census <raw>/census [--check]
node tools/build-photos.cjs --check
VISITWISE_RAW=<raw> node --test tests/catalog-build.test.cjs
```

Step 2, `tools/catalog-pool.cjs`, is the selection rule; steps 3 to 5 call it. The builds use no clock and no random
numbers, sort every list and draw synthetic values from the records' ids, so the same raw files give the same bytes.
Steps 1 and 4 record the size and SHA-256 of every file they read; the report repeats them.

## Rules

- **Whose city.** A clinician of the CMS file belongs to the city with most of their office rows; one CMS lacks belongs to
  the city of their NPPES practice location. An id is in one city only.
- **Who can be chosen.** A full name, gender, professional credential, phone and street address. NPPES records must have
  been updated since 2020 and hold a licence of the city's state. People on the HHS exclusion list or inactive in the
  National Provider Directory are left out.
- **Workplaces only.** Some clinicians register a home as their practice address. An office counts only when CMS's
  National Provider Directory publishes the address for that clinician (it withholds addresses marked as residential) and
  it has a suite, floor or room, or another person or organization, not named after the clinician, is at the address.
- **Order.** Per specialty: the city's ZIP codes in turn, one clinician per ZIP and round, women and men alternating, within
  a ZIP by a hash of the NPI, up to a limit per specialty (22, 13 or 7 clinicians; 6 care sites). Nothing about quality.
- **Inside the city.** The office needs an exact match of the Census geocoder, the same ZIP code and a point inside the
  city's boundary. The state must be the city's, or the build stops.
- **Practices.** The CMS group practice, by its group number; a clinician without one is a practice of their own. Ids:
  `prv-<NPI>`, `prac-<city>-<group number or NPI>`, `loc-<city>-<hash of practice and address>`.
- **Names.** Upper case becomes usual case, with the inner capitals a company writes itself (AdvantageCare). Abbreviated
  hospital and school names are written out from a table and never changed to a current brand; two hospitals with one name get
  their city added. Three slips in the files are corrected ("UT OF TEXAS SOUTHWESTERN", "CEDAR-SINAI", "UNIVERISTY"). Every
  name that differs by more than case is in the report's `names_written_out`, with the published one beside it.
- **Hospitals.** CMS Facility Affiliation Data, within 40 miles of the city's center.
- **Insurance.** An entry is `published` when Medicare, a Medicaid program, an insurer's file or the National Provider
  Directory names the clinician or the practice, and `synthetic` otherwise. The Directory names practices, not clinicians.
  The full rule and every plan's source are in the report under `insurance`.
- **Zocdoc-sourced providers.** The 25 Los Angeles providers of version 2 are unchanged. Their build is in git at 73005727.

## Synthetic fields

Office hours, slot lengths, closures and time off, how full a calendar is, cancellation window, late and no-show fees,
intake cutoff and questions, "taking new patients" (true unless an insurer's file says no), monograms, and every plan link
marked `synthetic`. The report's `fields` list has them one by one.

## Census files

All from `https://www2.census.gov/geo/`; SHA-256 values in `tools/census-inputs.json`.

- `tiger/TIGER2026/`: `ZCTA520/tl_2026_us_zcta520.zip`, `COUNTY/tl_2026_us_county.zip`, `PLACE/tl_2026_<state>_place.zip`,
  `AREAWATER/tl_2026_<county>_areawater.zip`, `PRISECROADS/tl_2026_<state>_prisecroads.zip`
- `docs/maps-data/data/gazetteer/2026_Gazetteer/`: `2026_Gaz_zcta_national.zip`, `2026_Gaz_place_national.zip`
- `docs/maps-data/data/rel2020/zcta520/`: `tab20_zcta520_county20_natl.txt`, `tab20_zcta520_place20_natl.txt`
