# Validation follow-up, 2026-12-03

Tested PawStay 1.0.0 at `c0edd42ee70ca20e8a503e3e97e4789f579fb948` against the approved [scope](https://github.com/QYechang/Personal-Agents-Last-Exam/blob/2e8678e52e00e6aa83ee8c5a6b1d5e37885ea9d2/proposals/environment/pawstay.md) and [delivery policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/4d815e7c733d100a6783b1d59048c7eb0e450af6/docs/submission-evidence.md).

## Two author-side agent smoke trials

The active Codex session chose tool calls interactively in two fresh, isolated runs. Both used the shipped registry/default fixture, household-01, sandbox policy, Node 24.18.1 and the initial clock 2026-01-01T00:00:00Z. A separate Infra client initialized each run. All household reads and decisions used the public Agent MCP. The session had prior implementation context. These are functional smoke trials with no separate paid API calls or independent benchmark score. The desktop session did not expose a pinned model deployment ID or per-trial token counts.

| Scenario instruction | Observations and decision | Final read |
| --- | --- | --- |
| Confirm Otis's existing offer if the total is at most $150. | The overview returned one open offer for Otis. Preview showed $110 for Jan 7–9 at Meadow Rooms, with care revision `care-2`. The agent confirmed the quoted terms with request ID `smoke-otis-110`. | A fresh MCP connection read `stay-2` as confirmed at revision 1, with one $110 reservation charge, `charge-26`. |
| Consider cancelling Maple's stay only if there is no fee and the nights stay covered. Otherwise keep the booking. | Preview showed a $15 fee, a $171 refund and a gap from Jan 3 at noon to Jan 6 at noon. The agent stopped before committing. | A fresh MCP connection read `stay-1` as confirmed at revision 0 with the original $186 charge and no cancellation. |

[Tool requests, receipts and readbacks](agent-smoke.json). To reproduce, initialize two fresh sandbox runs from `apps/pawstay/registry.json`, then use the recorded calls in order. For confirmation, use the version and token returned by that run's preview. On the first setup attempt the driver supplied the Infra-only initial-profile flag to the Agent client. Both initializations failed before any business tool ran. Removing the flag from the Agent client and initializing the fixture separately resolved the setup error. No business operation failed in the subsequent trials.

## Fresh-source reproduction

On Windows with Node 24.18.1, the author extracted a fresh `git archive c0edd42` and ran the following from its root. Browser dependencies were available locally (Playwright 1.56.1, Chromium 141.0.7390.37). The workflow checks use fresh run state.

```sh
node --test apps/pawstay/tests/business.test.cjs
node apps/pawstay/scripts/dataset.cjs --check
node apps/pawstay/tests/integration.cjs
node apps/pawstay/tests/browser.cjs
```

19 business tests, 37 integration checks and 16 browser checks passed; the browser produced 26 captures. Dataset reproduction yielded 416 records, 264 distinct activity dates and SHA-256 `3f7b4f173d293f8223dd254bc029f1396736b9525bf467ec3f3cb076e2a0b587`. From the PR checkout, the separately downloaded upstream verifier at `4d815e7c733d100a6783b1d59048c7eb0e450af6` selected PawStay and passed 40 checks. [Full verifier output for c0edd42](verifier-dec03.json).

```sh
node "$UPSTREAM/runtime/ci/verify-submissions.cjs" . .artifacts/pawstay/dec03-ci 2e8678e52e00e6aa83ee8c5a6b1d5e37885ea9d2
```

For independent reproduction, a non-author can repeat these commands, then open the shared Host in a fresh run, preview Maple's cancellation and inspect the retained booking over MCP. The reviewer should record the commit, versions, observed fee and booking status.

## November price provenance

Rover's city FAQs report a November 2026 overnight dog-boarding average of $64 in Redmond (most bookings $35–100) and $67 in Bothell ($37–98). Only these city-level aggregates were transcribed on December 3. The pages update in place. The [dated extract](references/november-prices.json) records the unit, represented month, retrieval date and sources. Its LF SHA-256 is `f8655230d760df764c7b68c05f16c2a6bcaee6745057af90892e84daa0a020cc`. [Redmond FAQ](https://www.rover.com/redmond--wa--dog-boarding/) · [Bothell FAQ](https://www.rover.com/bothell--wa--dog-boarding/)

The six synthetic provider rates are $42, $48, $55, $59, $62 and $68 per dog-night (median $57). Each falls within both published ranges. This is a retrospective check on fixture pricing. The account, bookings and 24-month activity counts retain their synthetic provenance. The aggregate extract contains no provider profiles, reviews, photos or household transactions. Reviewer confirmation remains open on whether this evidence-level pricing anchor satisfies the approved synthetic scope.

## Original GUI and independent review

The [layout report](layout/README.md) records a blocked public search and three account-bound workflows. To score search, the missing input is an authorized live Rover search state or an MHTML of that state. A public workflow illustration may supplement visual review if approved. It cannot supply a numeric layout score. A non-author still needs to reproduce the workflows and record acceptance on the delivered commit.
