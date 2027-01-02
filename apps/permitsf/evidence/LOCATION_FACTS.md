# Exact public location facts: MBL, zoning, and year built

PermitSF's location Details tab displays MBL, zoning and year built where the source supplies those facts. The original permit-record export did not include those three fields for modern records. Rather than inventing values or populating only the reference screenshot address, the App now uses a separately pinned, general-purpose public location lookup derived from these three official PDDL DataSF datasets:

| Source | Exact selected fields | Role |
|---|---|---|
| [San Francisco Addresses — Enterprise Addressing System (3mea-di5p)](https://data.sf.gov/d/3mea-di5p) | Base address number/suffix, street name, base address, parcel number, longitude, latitude | Exact normalized address **and** exact seven-decimal coordinate match against the existing frozen geometry |
| [Parcels — Active and Retired (acdm-wktn)](https://data.sf.gov/d/acdm-wktn) | `mapblklot`, `blklot`, `zoning_code` | Exact parcel ID join, active records only; excludes rows with a source date on or after January 1, 2027 |
| [Assessor Historical Secured Property Tax Rolls (wv5m-vpq2)](https://data.sf.gov/d/wv5m-vpq2) | `parcel_number`, `year_property_built` | Exact same parcel ID, latest 2025 closed roll only |

The exact query URLs, source byte counts and SHA-256 hashes, metadata/license checks and output hash are in [location-facts-manifest.json](location-facts-manifest.json). The selected-field raw pages are retained separately in the private acquisition workspace. Only the derived `catalog/geodata/location-facts.json` is distributed; fields are `eas_parcel`, `mbl`, `zoning`, `year_built`. No actual owner, applicant, occupant, taxpayer, contact, unit number, assessment values or other personal fields are selected, stored or linked to fictional accounts.

The supplementary source acquisition took place January 1 UTC/January 2 Beijing 2027. The EAS dataset's published data-as-of is December 31, 2026; the selected active parcel rows are dated before January 1, 2027; the assessor roll is the latest available closed 2025 roll. These independently sourced public location facts are distinct from the pinned December 31 permit catalogue, whose record rows, labels, events, statuses and hashes are unchanged. The App exposes supplementary facts beginning December 31 in the source/local calendar; with an earlier virtual local date the supplementary fields are absent. The existing frozen address geometry must agree exactly with the later EAS snapshot, avoiding a changed-address join.

## Coverage and controls

| Coverage | All 26,066 mapped addresses | 9,896 modern mapped addresses |
|---|---:|---:|
| At least one supplemental location fact | 24,093 | 9,117 |
| MBL | 24,057 | 9,106 |
| Zoning | 23,819 | 9,027 |
| Year built | 23,629 | 8,965 |

There were 25,553 exact base-address/coordinate/parcel matches; no ambiguous or mismatched coordinates among those matches. A row is emitted only when supplemental source information exists. A missing/conflicting field is left null; no nearest-neighbor, inferred building characteristic, applicant identity or example-specific value is used. A historical DBI permit retains its original historical parcel identifier. Its optional contemporary parcel attributes are supplied only if the exact historical block-and-lot agrees with the mapped EAS parcel.

The previously captured original portal location Details reference (301 CLAY ST) independently shows MBL `0230028`, zoning `C-3-O` and year built `1970`; the same values fall out of the general join without an exception. Other independently joined examples include 1 MARKET ST / `3713006` / `C-3-O(SD)` / `1917`; 101 CALIFORNIA ST / `0263011` / `C-3-O` / `1983`; and 1 DR CARLTON B GOODLETT PL / `0787001` / `P` / `1900`.

Native business/legacy tests assert exact selected location values via the actual App domain, equivalence of search/details output, source file hashes, safe field set, full coverage, missing-address and unmatched-address controls, historical parcel disagreement and pre-supplement date withholding. The provenance checker verifies hashes and the source field/coverage contract. The package has no runtime network dependency.

Rebuild from the privately retained exact original selected-field response pages and metadata by passing their directory to `python scripts/build-location-facts.py --raw PATH_TO_CAPTURE_DIRECTORY`; the script independently validates every raw response SHA-256, selected column whitelist, row count and license before performing the exact join. No raw page is written into the App.
