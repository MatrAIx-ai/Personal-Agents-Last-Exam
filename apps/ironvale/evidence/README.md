# Evidence index — Amtrak App

## Executable evidence (this package)

| Claim | Evidence |
| --- | --- |
| Dec 23, 2026 NYP→WAS search returns the 47 real snapshot trains; other routes/dates return empty, unknown stations error | `tests/business.test.cjs` ("Dec 23, 2026 search…") |
| Card booking earns 2 pts/$1; reservation findable by code + last name; coupon recorded | `tests/business.test.cjs` ("card booking earns…") |
| Cancel preview exactly equals the applied refund; Coach fare → eVoucher credit; earned points clawed back | `tests/business.test.cjs` ("cancel preview equals…") and `examples/run.cjs` (asserts preview ≡ applied) |
| Points booking with child half fare; refundable fare refunds in points | `tests/business.test.cjs` ("points booking prices children…") |
| Change settles the points difference under the same reservation code | `tests/business.test.cjs` ("change settles…") |
| Insufficient points / invalid card / missing passenger names fail atomically | `tests/business.test.cjs` ("insufficient points…") |
| Seed validation and event rejection | `tests/business.test.cjs` ("seed validation rejects…") |
| Full host verification (MCP read, seed load/reset, persistence) | `npm run app:verify -- --app apps/amtrak` report (`.artifacts/amtrak.json`, generated at review time, not committed) |

## GUI evidence

The GUI is **declared only** (see `gui/README.md`): the standalone React
client is included as reference source, and its workflows are the ones
exercised above through MCP. Reference-vs-implemented GUI screenshot
comparisons and ordered workflow sequences will be attached to the PR once
maintainers confirm the GUI transport shape (reviewer bridge vs. the
standalone client re-pointed); producing them against a guessed transport
would not be evidence. The standalone package itself was verified
end-to-end in a browser (search → book → cancel → change) before this port,
with the business outcomes reproduced here as tests.

## Dataset evidence

`contribution/dataset.json` reports sources, counts and the
real-vs-excluded split. The crawl corpus (per-date files with sold-out
status and fares) is the provenance record for the 862-train snapshot in
`src/data/trains.json`.

## Layout comparison

Screenshot pairs comparing the reference product with the hosted
implementation, stored in `layout/`. The originals were captured from
the live reference site; the implemented screenshots were captured from
our hosted implementation and provided by the author on Dec 3, 2026.
This section supersedes the note above that comparisons would be
attached later: the pairs are now attached, with scores pending.

Layout similarity scores are intentionally left blank for now and will
be produced with the gui-layout-compare tooling later.

### Pair 1: Home / search page

- Reference: `layout/original-home-1.png`, `layout/original-home-2.png`,
  `layout/original-home-3.png`
- Implemented: `layout/implemented-home.png`
- Reference source: https://www.amtrak.com
- Capture date: Dec 3, 2026
- Workflow illustrated: home / search page (trip search entry point).
- What matches: the implementation reproduces the reference search-first
  home layout, with the same trip-search panel and page structure. The
  implemented client is the exact UI of the verified standalone Amtrak
  package (see `gui/README.md`); it is declared reference source in this
  package and is not wired to the repo reviewer bridge, which is a
  transport difference, not a layout one.

### Pair 2: Search results page

- Reference: `layout/original-results-1.png`,
  `layout/original-results-2.png`
- Implemented: `layout/implemented-results-nyp-was-2026-12-23.png`
- Reference source: https://www.amtrak.com
- Capture date: Dec 3, 2026
- Workflow illustrated: search results page, New York Penn Station
  (NYP) to Washington Union Station (WAS), departing Dec 23, 2026.
- What matches: the implementation shows the same results-list layout,
  one row per train with departure/arrival times and per-class fares,
  over the real snapshot trains for that date. Intentional difference:
  the implemented results cover only the snapshot route and dates in
  this package's dataset, so trains outside the snapshot do not appear.
