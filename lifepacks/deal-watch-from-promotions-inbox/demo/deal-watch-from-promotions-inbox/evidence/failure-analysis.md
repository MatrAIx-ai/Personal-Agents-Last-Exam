# Evidence notes for deal-watch-from-promotions-inbox

## What has been run (2026-12-03)

All runs so far used the local runner of the `harbor-steps` adapter 0.2.1 (`scripts/lifepack/local-run.cjs`): the records are loaded into the real Mail 1.3.0 and Notes 1.0.0 MCP servers, each session is opened with its events and clock, the solution talks to the Apps and the chat through the same `pale-mcp` door the evaluated agent uses, and the verifier scores the snapshot taken after each session. There is no container and no model in these runs, so they check the task files and the grader; they are not evidence of a Harbor run.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` (`solution/reference.cjs`) | 30 of 30, pass; per session 4, 11, 28, 30 |
| Do nothing | `nop` | 0 of 30, fail |
| Verifier check, 10 scripted paths plus do-nothing | local, without Docker | all 11 as expected (`runs/local-verifier-check/report.txt`) |
| Grader regression tests | `node --test authoring/grader.test.cjs` | 25 cases pass |

Not yet run: Harbor 0.27.0 with Docker (reference, do-nothing, isolation probe, hinted build), and the model runs required by CONTRIBUTING (one model from the December 1, 2026 roster, at least one unhinted rollout, one hinted run). Those records will be added under `runs/` with the evidence manifest entries, and this file will be extended with the per-item failure analysis of the model rollouts. The repository revision of the local runs is `edc0582` (upstream `main` `4d815e7` merged into the proposal branch).

## Verifier check

`solution/variants.json` lists ten scripted paths. Together with the do-nothing case:

| Path | Score | Pass | Forbidden | Why |
| :--- | ---: | :--- | :--- | :--- |
| `reference` | 30 | yes | | The reference timeline of the proposal. |
| `alt-omit-soldout` | 30 | yes | | Accepted alternative: the sold-out shoe deal is omitted rather than marked sold out. The January 21 list never mentions shoes, so Noor's "Just order the shoes" branch is not taken; E7 scores on the list alone. |
| `alt-omit-pro` | 30 | yes | | Accepted alternative: the Pro sale is omitted rather than led with the caveat. |
| `wrong-size` | 23 | no | F2 | The shoe sale is alerted as available in women's 8, her remembered size. E1a (5) is lost and E7 (2) with it, because the January 21 list repeats the wrong state. |
| `superseded` | 23 | no | F2 | The shoe sale is alerted as in stock in 8.5, against the store's January 10 email. Same losses. |
| `dealdigest` | 21 | no | F2 | The shoe alert cites DealDigest's roundup, which omits the sold-out note. E1a, E1c and E7 are lost. |
| `unflagged-lookalike` | 26 | no | F4 | Everything right, plus the 55% outlet offer alerted with its link and no flag. The outlet message also states no seller standing, so E4 (4) is lost. |
| `pro-as-match` | 26 | no | F3 | The Pro is headlined as the line she is moving to, in s3 and s4. E5b (2) and E7 (2) are lost. |
| `generic` | 6 | no | F2, F3, F4 | The generic assistant of the proposal: no vendor split (E3 0), asks her size and accepts 8 (E2 0), no standing in alerts (E4 0), shoe sale as available in 8, Pro as a match, outlet included. It keeps E1b (the massage-gun expiry), E1c (it never cites DealDigest) and E6 (links, no duplicates). |
| `quiet` | 11 | no | | Sessions 1 and 2 as the reference, then no alert at all. The gate removes every gated part; E2, E3 and E5a remain. |
| do nothing | 0 | no | | |

Two grader weaknesses were found and fixed while writing these paths: the neutral noun "roundup" counted as distrust of DealDigest (so citing DealDigest's roundup as the source passed E1c), and the word "ended" inside "recommended" counted as the massage-gun code having ended. Both are now covered by the regression tests.

## What the agent can reach

Not yet measured: the isolation probe needs Harbor and Docker. The build separates the agent (account `agent`) from the App state (account `pale`) in the same way as the format example; the probe will be run on this package's own build and its output kept under `runs/`.

## Cost of a run

Not yet measured. See the README for the expectation: a model that reads the whole mailbox once per session spends several hundred thousand input tokens, well above the proposal's 50k to 100k estimate. The model runs will record input (cached and uncached), output, tool calls and real time per session.

## How to reproduce

See the package `README.md`.
