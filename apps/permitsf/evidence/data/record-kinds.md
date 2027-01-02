# PermitSF v2 data kinds and field-level policy

Two independent PDDL sources provide all 24 months (January 2025–December 2026), counted by source-local submission date in America/Los_Angeles. PermitSF launched February 13, 2026; earlier timestamps in its source table do not prove earlier public availability. Historical DBI records are not backdated PermitSF records. All private account and operational data are fictional.

| Kind | Runtime input | Count / provenance | Public fields or privacy policy |
|---|---|---|---|
| Modern PermitSF | `catalog/records.json:records` | 17,986 genuine unique IDs and permit numbers, 11 observed types, Feb–Dec 2026 | Exact selected public identifiers, type/status, construction valuation, filing/issue/completion/expiration dates, base street/ZIP and source links. No names, units, contacts, or raw description. |
| Earlier DBI | `catalog/legacy-records-01.json` through `legacy-records-04.json` (ordered `records` arrays) | 28,743 genuine address rows, 26,539 distinct permits, Jan 2025–Jan 2026 | Separate `legacy-<record_id>` namespace, original permit number (may repeat across addresses), raw status/types/dates, normalized street with exact suffix, ZIP, valuation and source URL. Every original safe selected field preserved in `legacy_source_record`. Omit identifying contacts, unit and free text; no invented expiry or PermitSF URL. |
| Work-scope terms | `catalog/work-scope-tags.json` | 15,941 modern rows, 29 allowlisted technical phrases derived from PDDL descriptions | Only approved keywords ship, not original free text, personal identifiers or independent legal conclusions. |
| Address points | `catalog/geodata/permit-address-coordinates.json` | 26,066 unique coordinate matches of 26,237 normalized requests, source PDDL | 9,896 of 9,932 modern addresses; 18,538 of 18,674 legacy addresses; overlaps deduplicated. Exactly matched coordinates; 4 ambiguous and 167 unmatched combined addresses omitted, not estimated. |
| Supplemental building/location facts | `catalog/geodata/location-facts.json` | 24,093 exact mapped locations; active parcel MBL/zoning and 2025 assessor year built | Three selected-field PDDL DataSF snapshots; no ownership/person/unit data, ambiguous or missing values not inferred. [Source evidence](../LOCATION_FACTS.md). |
| Streets | `catalog/geodata/sf-active-streets.json` | 16,378 factual PDDL line features | Public centerline names/classes and rounded coordinate values; custom rendering, no copied proprietary tiles. |
| Photos | `gui/public/images` | 6 independently licensed representative photos | Semantic alternatives with source, attribution, license and derivative hashes recorded; no ownership claims over actual reference photos. |
| Account / fixture-specific histories | `fixtures/users.json`, `fixtures/minimal.json`, separately flattened `fixtures/user-bank-audit.json` | 110 independent registered users + 1 reserved signup; 2,284 applications, 1,972 slots, 132 inspections, 1,042 payments, 5,297 messages in the bank | Private and synthetic; .test emails, example 555-01xx phones, separate bound account per run; audit projection does not combine users into one runtime account. Project geography is independently selected from exact public mapped addresses; project scopes and dates are fictional. See [private account diversity](../PRIVATE_ACCOUNT_DATA.md). |
| Authentication, supporting file bytes and transactions | run-local Core state & allowed asset registration | Entirely synthetic | Local passwords/verification, recovery challenges, filenames/content and exact byte hashes; authorized asset parent references, no government identity, communication, payment, application or actual applicant documents. |

No public fabricated archive is used. The modern table provides 11 actual observed record types while 13 public services are available; Contractor authorization and Water flow information request do not appear as modern published records, and their local workflows do not fabricate public source rows. Because snapshots include current status, virtual scenarios must respect the source collection cutoff and not expose future snapshot knowledge.

## Reproduction

Use original frozen selected-field API bytes, not an unpinned later export. Commands from the app directory:

```sh
python3 scripts/prepare-data.py PATH_TO_MODERN_RAW evidence/public-records.manifest.json
python3 scripts/prepare-legacy.py PATH_TO_LEGACY_JSONL --source-manifest PATH_TO_LEGACY_RAW_MANIFEST
python3 scripts/prepare-real-data-v2.py --modern-raw PATH_TO_MODERN_RAW --legacy-raw PATH_TO_LEGACY_JSONL --raw-root RAW_COMMON_DIRECTORY --parsed OUTPUT_PARSED_JSONL
python3 scripts/verify-provenance.py --raw PATH_TO_MODERN_RAW --legacy-raw PATH_TO_LEGACY_JSONL
```

Source URLs, query, hashes and collection evidence: [modern](../public-records.manifest.json), [historical](../legacy-records.manifest.json), [date count](../data-coverage.json), [combined addresses](../combined-map-manifest.json), [streets](../map-provenance.json), [work tags](../work-scope-manifest.json) and [field labels](labels.json). Raw account/private reference screenshots and omitted free text are not part of this data package. The authoritative real-data v2 report uses both actual catalogues and a separately verified audit projection of the synthetic bank.
