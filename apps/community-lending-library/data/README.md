# Synthetic evaluation dataset, version 1.4.0

[Evaluation rows](evaluation-v1.json) · [matching binding](evaluation-binding-v1.json) · [provenance](dataset-v1.json) · [coverage, distribution and SHA-256](coverage-v1.json). The small default fixture is a separate December 2026 smoke scenario and does not count toward the evaluation distribution.

BorrowLoop generation commands are listed below. The journal-level staff coverage remains in [evidence/borrowloop/coverage.json](../evidence/borrowloop/coverage.json).

Borrowing history, members, stock and local shelf labels are fictional MIT fixtures. Catalog names and descriptions use real object records and associated licensed photographs, credited in [the local photo index](../gui/photos/credits.html). No myTurn backend data or real member records are included. The setting is a fictional neighborhood library in Shanghai. Times use Asia/Shanghai, with staffed 10:00–19:00 Tuesday–Friday and 10:00–17:00 Saturday/Sunday; automatic hold expirations can happen outside staffed hours. English item labels and transliterated member display names reflect an English-language catalog view. The simulation does not use current wall time or an external service.

The original, item-specific catalog remains 44 item types and 62 copies, with 20 fictional members. Exact counts, distinct dates, desk and queue outcomes, and monthly distributions are in the coverage report. The full history remains separate from the 27-record smoke fixture. Independent reviewer approval is not self-certified.

The workbench program schedules overlapping short loans: a member collects a different item before returning the previous one, and queues for the next high-demand item before the previous wait ends. Every transition passes the same member/desk logic as a Task, with normal due dates, limits, staffed hours and no preloaded future outcomes. Outside these sessions, the seasonal background still includes next-day pickup, different rejection/return outcomes and voluntary queue exits. Days at the beginning of the fixture permit normal ramp-up.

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

## BorrowLoop evaluation extension

The same generator can produce a BorrowLoop profile without overwriting the baseline fixture. It keeps all existing catalog, copy and member IDs and uses existing workshop items for its category rules. A separate fixed seed schedules varying numbers of staffed training appointments and inspections, with different validity lengths, expiry and revocation, damage findings and repair intervals. Staff events and lending activity replay together in time order through the lending plugin, so circulation respects training and maintenance instead of adding records retroactively. The `--staff-events` output lists the original event envelopes. The loadable profile retains current verifications, their full timelines, and all copy reports as of its clock. `get_item` exposes the training timeline only for the bound member and that item's category.

```sh
# From apps/community-lending-library:
node data/generate.cjs --borrowloop --profile
node data/generate.cjs --borrowloop --staff-events
node data/generate.cjs --borrowloop --staff-coverage
node data/coverage.cjs --borrowloop
node data/generate.cjs --borrowloop --until 2026-07-15T14:30:00+08:00 --profile
PALE_RUNTIME_ROOT=/absolute/path/to/runtime node tests/history-core.cjs
```

For Core imports, set the bundle's `dataset` to `borrowLoopDatasetFor(profile.data)` from [provenance.cjs](provenance.cjs). The test checks that both event types occur in all 24 months, confirms repeatability and stable IDs, and compares both training and condition histories in an exact-time prefix and the full profile through real Infra and Agent MCP. The 24-row staff coverage output reports source, counts, distinct Shanghai-local dates, per-kind synthetic-data reasons (`synthetic_record_kinds`), distinct condition findings (`distinct_condition_findings`), and a SHA-256 for the generated journal. It covers **synthetic staff events only**; it does not claim a November 2026 Berkeley source or change the upstream catalog's licenses.

To export BorrowLoop profile artifacts after intentional generator changes:

```sh
node data/generate.cjs --borrowloop > data/evaluation-borrowloop-v1.json
node -e "const fs=require('node:fs');const p=require('./data/provenance.cjs');const d=require('./data/evaluation-borrowloop-v1.json');fs.writeFileSync('./data/dataset-borrowloop-v1.json',JSON.stringify(p.borrowLoopDatasetFor(d),null,2)+'\\n');"
node data/coverage.cjs --borrowloop > evidence/borrowloop/coverage.json
```
