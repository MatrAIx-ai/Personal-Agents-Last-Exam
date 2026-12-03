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
