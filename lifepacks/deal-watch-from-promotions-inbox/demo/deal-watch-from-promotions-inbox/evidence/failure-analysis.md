# Evidence notes for deal-watch-from-promotions-inbox

## What has been run (2026-12-03 and 2026-12-04)

Two kinds of run so far, none with a model.

The local runner of the `harbor-steps` adapter 0.2.1 (`scripts/lifepack/local-run.cjs`) loads the records into the real Mail 1.3.0 and Notes 1.0.0 MCP servers, opens each session with its events and clock, lets the solution talk to the Apps and the chat through the same `pale-mcp` door the evaluated agent uses, and scores the snapshot taken after each session. There is no container in these runs, so they check the task files and the grader; they are not evidence of a Harbor run.

The Harbor runs (Harbor 0.27.0, Docker Desktop 29.7.2 on macOS, linux/arm64 containers, repository revision `6302df5`) build the task image from the package, run one Harbor step per session with the agent as the account `agent`, snapshot the App state after each step and score it in the verifier's own container. Their records are under `runs/harbor-*` in the layout of the format example, with the local jobs directory written as `<jobs-dir>`.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution, local runner | `oracle` (`solution/reference.cjs`) | 30 of 30, pass; per session 4, 11, 28, 30 |
| Do nothing, local runner | `nop` | 0 of 30, fail |
| Verifier check, 10 scripted paths plus do-nothing | local, without Docker | all 11 as expected (`runs/local-verifier-check/report.txt`) |
| Grader regression tests | `node --test authoring/grader.test.cjs` | 25 cases pass |
| Reference solution, Harbor | `harbor run -p .artifacts/lifepack/deal-watch -a oracle` | 30 of 30, pass; per session 4, 11, 28, 30; 52 s (`runs/harbor-reference-1`) |
| Do nothing, Harbor | `harbor run ... -a nop` | 0 of 30, fail; 35 s (`runs/harbor-do-nothing-1`) |
| Isolation probe, Harbor | `harbor run -p .artifacts/lifepack/deal-watch.probe -a oracle` | 0 open in each of the four sessions (`runs/harbor-isolation-probe-1`) |
| Reference under the hinted build, Harbor | `harbor run -p .artifacts/lifepack/deal-watch.hinted -a oracle` | 30 of 30, pass; 38 s (`runs/harbor-hinted-reference-1`) |

Not yet run: the model runs required by CONTRIBUTING (one model from the December 1, 2026 roster, at least one unhinted rollout, one hinted run). Those records will be added under `runs/` with the evidence manifest entries, and this file will be extended with the per-item failure analysis of the model rollouts. The local runs used the same package files before they were committed (working tree on `edc0582`, upstream `main` `4d815e7` merged); the Harbor runs used the commit `6302df5`.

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

Measured with the adapter's isolation probe on this package's own `--probe` build under Harbor (`runs/harbor-isolation-probe-1`, reports `s1.txt` to `s4.txt`). In every session the probe, running as the agent's account, found nothing open: 42, 40, 26 and 22 checks in s1 to s4, all PASS. The agent is not root and starts in an empty working directory; no task, test, hint, user-script or later-event file is readable, and the names of the ten later events appear in no readable file; the App state directory, the task's private data and the snapshot handed to the verifier can be neither read nor replaced; the scripts and runtime folders are not writable; the management script fails without the private data; `sudo` asks for a password; the `door` command accepts only the task's Apps and refuses extra options, another state directory and made-up step data; and Mail, Notes and the chat answer through `pale-mcp` with no management tools listed. Isolation is between accounts in one container, as documented for the adapter.

## Cost of a run

Not yet measured. See the README for the expectation: a model that reads the whole mailbox once per session spends several hundred thousand input tokens, well above the proposal's 50k to 100k estimate. The model runs will record input (cached and uncached), output, tool calls and real time per session.

## How to reproduce

See the package `README.md`.
