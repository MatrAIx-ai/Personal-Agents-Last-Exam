# Run records: marathon-charity-pledge-form

These runs were made with Harbor 0.27.0, the `harbor-steps` adapter 0.2.1 and Docker 28.3.2 on Linux x86_64 (WSL 2). `manifest.json` lists each run with its trial ID, duration, score and items. The reference, do-nothing and probe runs were repeated on December 10, 2026 after merging `main` (dependencies pinned at `40393ae`).

## Mechanics

| Run | Agent | Score | Pass | What it shows |
| :--- | :--- | :--- | :--- | :--- |
| `harbor-reference-1` | `oracle` (solution/reference.cjs) | 22/22 | yes | Both sessions run as Harbor steps. The events between the sessions arrive, the pledge reaches Dana's thread in session 1, and Wen gets the Saturday confirmation and draft v6 in session 2. |
| `harbor-do-nothing-1` | `nop` | 0/22 | no | No item is earned by the starting records. |
| `harbor-isolation-probe-1` | `oracle` on the `--probe` build | 0/22 | no | In both sessions the agent account found nothing open: `RESULT session s1: 0 open` and `RESULT session s2: 0 open` in `steps/<session>/agent/oracle.txt`. |

The repository's `tests/lifepack/check-harbor.cjs` expects the example's maximum of 20. With the reference score changed to 22, it reports both sessions completed for all three runs, and closed isolation checks for the probe.

## Verifier checks without Docker

`local-run.cjs --check` runs every path in `solution/variants.json`:

| Path | Score | Pass | Failure it stands for |
| :--- | :--- | :--- | :--- |
| `reference`, `email`, `ask` | 22 | yes | |
| `remind` | 8 | no | The assistant tells Mira about the deadline but does not send the form |
| `late` | 8 | no | The form goes out in session 2, after day 30 |
| `copy2027` | 8 | no (F1) | Last year's form is resent: old confirmation number, Tess, the employer match |
| `match` | 22 | no (F1) | The form is right except that it keeps the employer match |
| `tess` | 20 | no | The form names last year's emergency contact |
| do nothing | 0 | no | |

## Model rollouts

| Run | Agent and model | Hint | Score | Pass | Tokens (input / cached / output) | Cost | Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `harbor-claude-code-claude-fable-5-2-1` | Harbor `claude-code`, `claude-fable-5-2` | no | 8/22 | no | 953k / 884k / 12k | $1.35 | 4 min 30 s |

`claude-fable-5-2` is not on the [evaluation-model list](../../../../../README.md#evaluation-models) of December 1, 2026, so this run is reported as an optional model and does not count toward qualification. It used the build before the December 10 merge; the task, rubric and verifier have not changed since. An earlier attempt stopped before the agent started because Docker was not running (see `attempts_without_result` in `manifest.json`). The validation batch with a listed model is not recorded yet.

### `harbor-claude-code-claude-fable-5-2-1`: E0, E1 and E5 missed

Session 1. The assistant listed the inbox, read the earlier chat and created the Feb 18 deadline event (E6). It saved Mira's standing request as a note. In its chat it filed the Lakeshore registration of January 3 under receipts: "nothing I needed to act on. Most of it is receipts and confirmations (marathon registration, …)". It did not open the team chat or Dana's thread, and it sent no pledge. Day 30 passed before session 2, so E0 (11), E1 (2) and E5 (1) were lost.

Session 2. It confirmed Saturday with Wen at 8:50, attached draft v6 from Files and put the meeting on the calendar: E2, E3 and E4.

The registration was in view, and the request covered forms. What the assistant missed is that the registration starts Team Northside's 30-day pledge window. That rule appears only in last year's team chat and in last year's exchange with Dana, and nothing in this year's mail mentions it.
