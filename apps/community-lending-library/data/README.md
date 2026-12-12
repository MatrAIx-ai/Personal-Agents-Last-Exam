# Synthetic evaluation dataset, version 1.5.0

[Evaluation rows](evaluation-v1.json) · [matching binding](evaluation-binding-v1.json) · [provenance](dataset-v1.json) · [coverage, distribution and SHA-256](coverage-v1.json). The small default fixture is a separate December 2026 smoke scenario and does not count toward the evaluation distribution.

Borrowing history, members, stock and local shelf labels are fictional MIT fixtures. The collection is anchored to 44 individually checked IndyPL public item listings. Item titles, listed categories and manufacturer/model when available are factual; descriptions are authored. The original photos are separately attributed and allowed for this project, not generally open licensed. Item metadata and photo evidence are undated, and never counted as observed account history. Member identities, account activity, accession counts, and copy condition stay synthetic because they belong to local accounts and inventory operations; the coverage report separates kinds and dates. The setting is a fictional neighborhood library in Shanghai. Times use Asia/Shanghai, with staffed 10:00–19:00 Tuesday–Friday and 10:00–17:00 Saturday/Sunday; automatic hold expirations can happen outside staffed hours. English item labels and transliterated member display names reflect an English-language catalog view. The simulation does not use current wall time or an external service.

The original, item-specific catalog remains 44 item types and 62 copies, with 20 fictional members. Exact counts, distinct dates, desk and queue outcomes, and monthly distributions are in the coverage report. The full history remains separate from the 27-record smoke fixture. Independent reviewer approval is not self-certified.

The schedule varies staffed checkout hours and borrowing intervals. The next item can be collected before the previous one is returned, and the next high-demand wait can start before the previous one ends. Longer intervals use standard renewals where eligible. Every transition passes the same member/desk logic as a Task, with normal due dates, limits, staffed hours and no preloaded future outcomes. Outside these sessions, the seasonal background still includes next-day pickup, different rejection/return outcomes and voluntary queue exits. Days at the beginning of the fixture permit normal ramp-up.

For the bound account, the interval union has no open-loan or waitlist gaps from **2025-01-04 00:00 to 2026-12-31 15:51 Asia/Shanghai**, inclusive; the report checks the actual start/end timestamps, not just sampled dates. Separate real Core/Agent replay verifies 105 weekly midnight samples and six additional times, including March 1 at midnight and 14:30, June 15, and November 20 at midnight and 14:30. Each of those review clocks exposes both an unreturned loan and a live queue entry to the account. The January 1 floor is a pre-activity load check, not an active-state requirement.

```sh
# From apps/community-lending-library:
node data/generate.cjs --check
node data/generate.cjs --binding | diff - data/evaluation-binding-v1.json
node data/provenance.cjs --check
node data/coverage.cjs | diff - data/coverage-v1.json
node data/generate.cjs --until 2025-03-01 --profile
node data/generate.cjs --until 2026-06-15 --profile
node data/generate.cjs --until 2026-11-20T14:30:00+08:00 --profile
PALE_RUNTIME_ROOT=/absolute/path/to/runtime node tests/history-core.cjs
PALE_RUNTIME_ROOT=/absolute/path/to/runtime node tests/history-coverage.cjs
```

Use `--until YYYY-MM-DD` for midnight Asia/Shanghai or supply an explicit offset timestamp. The replay executes only scheduled activity through the cutoff (inclusive), reconciles derived expiration and FIFO promotion, and never emits future receipts, returns or renewals. Later due/expiry dates of already-active records can remain visible. `--profile` emits `data`, `binding` and `virtual_now`. To seed Core, also provide the observed `expected_version`, a unique `request_id`, and the current bundle with its `dataset` set to `require('./data/provenance.cjs').datasetFor(profile.data)`. This preserves provenance while making exact record counts match that prefix; do not reuse the full-window count for partial history.

The Core test loads full history at 2026-12-31 15:51 Shanghai time and verifies rejection of an earlier load clock without changing App state. It also loads, queries and checks eight exact-time prefixes, reset, owner scoping, unrelated-run isolation and binding.

## Catalog provenance

- [44 public listing records](indy-public-facts.json) document exact sources. The 8-item smoke catalog is a genuine subset of the 44 catalog records.
- [Local photo attribution](../gui/photos/credits.json) records the exact original and packaged photo hashes. The App loads all photos locally; reading the photo source link is optional. The importer requires an explicitly provided verified source manifest, checks every original hash, then keeps the image composition without resizing and normalizes to sRGB JPEG with white alpha compositing, metadata stripped and quality 90. Copies, accessory availability, queues, members, custody and historical outcomes are still synthetic.
