# PawStay

## Multi-city directory and reputation summaries

December 22 revision (PR #250, comment 7971664511). Target at least three cities, 20 or more sitters per city and at least five records per filter value within each city. Keep published neighborhood, city, state, ZIP, rate, home facts, calendar and policy. Show rating, review count and repeat clients. Full reviews and maps are excluded. Use permitted public facts, fictional display names where necessary and synthetic private household history. Report selection, filter counts, product counts and seed request size under 2 MiB. [Scope agreement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7971664511). Existing fixtures are for simulation only. No public records have been imported.

## Revised scope · December 17

[Scope confirmation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7826504080). Owner prices include an 11% booking fee capped at $50. Refunds follow the selected sitter’s cancellation policy. The public sitter directory may use permitted, anonymized listings with documented selection, availability, prices and provenance. Private household stays and care records remain synthetic because they are unavailable publicly. Only redacted public reference captures may be published.

The first nine local portraits and interior images are an additional scope revision. They were generated with OpenAI ImageGen on December 7, 2026 for PawStay, exported as JPEG and distributed with the App under its MIT license to the extent of the contributor’s rights. They portray fictional subjects and do not identify the people in source listings.

Two more OpenAI ImageGen sheets from December 22, 2026 provide 54 additional portraits and 24 gallery scenes. These are fictional illustrations under the same license. Each profile uses a distinct portrait and four scenes selected from six sets. No sitter photos were copied.

The runnable simulation covers Cedar Bay, Juniper Falls and Maple Sound. Each has 20 test profiles, four neighborhoods, four cancellation policies and three price bands. ZIP placeholders 00001–00012 and reputation summaries are invented for testing. [Filter counts](evidence/data/filter-counts.json) are separate from [real-data evidence](evidence/data/record-kinds.md). Search for a city, neighborhood or ZIP, then open Filters to refine the results. The heart saves a sitter for the current page session. Contact opens the local request workflow. Household requests, provider offers, confirmed reservations, accepted care revisions and provider-recorded service remain separate. No external service or real payment is used.

From the repository root (Node 18+; no install needed for the App):

```sh
node runtime/web/server.cjs --app pawstay --registry apps/pawstay/registry.json --run pawstay-demo --profile sandbox
```

Open the loopback access link printed by the shared Host. The four views are Find boarding, My pets, Stays & care and Timeline. The initial virtual clock is 2027-01-01 UTC. Fixture availability runs from January 1 through February 28, with checkout on March 1. Search opens a separate results route. Each sitter has a linkable page with a two-month calendar. The initial household has a confirmed Maple stay and an unconfirmed Otis offer. Use a new run name for a fresh demo. `scenario` is a read-only policy sample; `sandbox` permits household writes.

```sh
cd apps/pawstay
npm test
npm run example
npm run data:check
```

Real host checks from the repository root:

```sh
node runtime/cli.cjs verify --app apps/pawstay --output .artifacts/pawstay/verification.json
node apps/pawstay/tests/integration.cjs
node apps/pawstay/tests/browser.cjs
```

Browser checks require the repository's locked Playwright dependency (`npm ci`, `npx playwright install chromium`). Runtime/business tests do not.

See [delivery evidence](evidence/README.md), [business and event contract](docs/contract.md), and [dataset coverage](evidence/dataset-coverage.json). All household operations are available through both GUI and Agent MCP. Preview is read-only; commit requires explicit confirmation, the preview token, `expected_version` and a retry-stable `request_id`. All provider operations are Infra-only events. The approved proposal is unchanged.

Core owns persistence, policy, concurrency, retries, audit and clock. `reset_scope: app_instance`: reset restores only the selected PawStay run/App baseline, including virtual time, business records, resources, receipts and audit. It does not alter another App or run. Export evidence before reset. An Infra snapshot is inspection evidence, not arbitrary restore support.

M1 defaults for this runnable version: timezone **Etc/UTC**, half-open noon-to-noon intervals, whole overnight nights, per-dog nightly prices in integer USD cents, a 24-hour maximum offer hold, a capped 11% fee, and a cancellation deadline at noon on arrival day or 1, 3 or 7 days before arrival. Late cancellation retains the fee under the [reviewer's reading](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7854555123). Full details and boundary tests are in the contract and evidence index.

The full evaluation dataset (`fixtures/dataset.json`) covers 2025-01-01 through 2026-12-31. Fresh runs load this history by default. For a January 2026 task, load the `data` and `virtual_now` from one of the six files under `fixtures/snapshots/` through Infra `env.load_seed`. Each contains history from before its cutoff.

The [December 3 validation follow-up](evidence/dec03-review.md) includes two author-side Agent smoke trials and their receipts. [Jasonya reproduced the December 3 build](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7456035306). The [layout index](evidence/layout/README.md) compares the search and profile with redacted captures from a live browser session. The [standard data report](evidence/data/real-data-report.md) identifies the 60 simulated sitters and 120 simulated availability blocks. No authorized public directory has been imported.
