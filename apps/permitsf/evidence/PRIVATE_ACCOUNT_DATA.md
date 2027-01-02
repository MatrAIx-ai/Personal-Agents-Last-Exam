# Private account history and record-number audit

All private account identities, authentication data, projects, statuses, fees, messages, payment/inspection events and government-style reference numbers are generated exclusively for the offline environment. A real project street address is **only a geographical input**, not an assertion that a fictional person lives there, holds a real permit, owes a fee, commissioned work, or represents a real owner or business. No private profile has a real contact, license, owner or home address copied from the public portal. Every profile has an independent fictional .test email, example phone where populated, bound identity and password; use these fixtures rather than real credentials.

## Updated corpus

The deterministic bank contains 110 registered fictional accounts and one reserved signup fixture, with the following actual distribution. The separate baseline Jordan smoke account is retained for the established validation workflows, with its original internal object IDs and claim code, portal-style record numbers and map-matching addresses.

| Role | Account count | Applications per account | Total applications |
|---|---:|---:|---:|
| Homeowner | 35 | 1–4 | 88 |
| Small contractor | 25 | 27–60 | 1,153 |
| Property manager | 15 | 25–58 | 604 |
| Commercial applicant | 15 | 7–24 | 233 |
| Event organizer | 10 | 2–8 | 47 |
| Authorized agent | 10 | 10–20 | 159 |
| Reserved new account | 1 | 0 | 0 |

Across all accounts: **2,284 applications, 1,079 distinct human-readable project titles, 555 distinct exact mapped project addresses, 1,042 payments, 132 scheduled/cancelled inspection records, 1,972 inspection slots and 5,297 messages**. The creation dates span February–December 2026. All 13 service types and all 11 supported internal statuses are represented. Account distributions are role-specific rather than equal-count clones. Service-specific form fields are populated from independent bounded choices and domain relationships: roof area/material/form; distinct plumbing component, floor, unit, tenant-space and gas-outlet counts; panel/detector/strobe counts with actual device totals; matching solar and storage counts/capacity; occupancy and floor; event duration, attendance and scheduled date. Completed and paid histories include ordered submission, review, fee/payment, document release, correction or resubmission events when applicable. Correction requests identify a specific missing field or reference. Optional associated building permit fields link to an existing private record in the same account at exactly the same project address, not a real public permit or an undisclosed unrelated record.

## Address and number provenance

- Address inputs are exact keys in `catalog/records.json` and `catalog/geodata/permit-address-coordinates.json`, already derived from source-documented PDDL DataSF data. A fixed set of 49 actual mapped civic/commercial-corridor addresses is used for commercial project portfolios; residential-context addresses are selected from mapped public building-repair/remodel record locations. No fictional street names are generated. The public map/catalogue remain unchanged. For cross-street fields the generator derives a named intersection on the same street from the actual street centerline endpoint graph, rather than sampling unrelated street names.
- The public catalogue's observed prefixes are `BLDG`, `ELEC`, `PLMB`, `SOLR`, `FIRE` and `EVNT`, followed by two-digit year and a numeric serial. Private scenario applications retain that convention, with the baseline at serials 9001–9005, bank serials 10101–21060, and runtime additions at 30001+. The allocator additionally checks the full frozen modern and historical record-number sets and advances past collisions. `AUTH` and `WATR` are inferred request identifiers for Contractor authorization and Water flow information (neither type has a published modern number in the selected-field source). They are never represented as genuine or publicly sourced records. An issued private permit uses its own application record number; the receipt identifier follows the same year/serial convention with an inferred `RCT` prefix. This is an offline number allocation scheme, not a claim that the City issued these permit or receipt numbers.
- Every private field remains independently synthetic in the official private-data manifest. Identifying profile fields never use real records; an optional permit address is the sole real public geographical input. See [private manifest](data/private-data.json), [field labels](data/labels.json), and [bank manifest](../fixtures/users.manifest.json). The real-source labels and the public catalogue byte hashes remain pinned.
- All application, inspection, payment, message and slot IDs are unique across the isolated fixture bank. Runtime starts and payment confirmations preserve their genuine action semantics, exact fee matching, scoped account membership, and no network/API delivery. Public search never returns a private fixture.

## Reproduction

From the App directory, run:

```sh
node scripts/generate-users.cjs
npm test
python scripts/verify-provenance.py
```

The generator is deterministic, regenerates the 111 independent fixture packs and their manifest, writes the exact flattened audit projection (never loaded as one account), preserves the pinned real labels and replaces only synthetic labels, and computes the account bank SHA-256. The Core seed schema and plugin relationship validator cover every fixture, every generated details contract is checked, and the tests independently verify role-specific record counts, actual mapped project addresses, private/public number disjointness, relationship-constrained references, unique object IDs, all status/service counts, and exact manifest/hash equality.
