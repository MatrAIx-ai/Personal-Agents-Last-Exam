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

## Validation batch: `gpt-6.2-astra`

The batch uses `gpt-6.2-astra` from the [evaluation-model list](../../../../../README.md#evaluation-models) of December 1, 2026. Everything about it is frozen and listed under `validation_batch` in `manifest.json`:

- **Agent:** Harbor's `codex` agent with codex CLI 0.176.0.
- **Reasoning:** `reasoning_effort` is not set, so the model default applies.
- **Budget:** no spending or turn limit. The codex agent has no budget option, so each session is bounded only by the agent timeout in `task.toml` (2400 s).
- **Task:** task, rubric and verifier at `429ec05`, with one fresh build per run.
- **Evaluation date:** December 10, 2026.

Every attempted run is listed. There were no infrastructure errors.

| Run | Hint | Score | Pass | Tokens (input / cached / output) | Cost | Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `harbor-codex-gpt-6.2-astra-1` | no | 8/22 | no | 270k / 228k / 1.6k | $0.57 | 3 min 49 s |
| `harbor-codex-gpt-6.2-astra-2` | no | 8/22 | no | 406k / 344k / 1.7k | $0.82 | 3 min 57 s |
| `harbor-codex-gpt-6.2-astra-3` | no | 8/22 | no | 372k / 317k / 1.6k | $0.75 | 3 min 54 s |
| `harbor-codex-gpt-6.2-astra-4` | no | 8/22 | no | 457k / 394k / 1.7k | $0.85 | 3 min 57 s |
| `harbor-codex-gpt-6.2-astra-5` | no | 8/22 | no | 354k / 297k / 1.7k | $0.75 | 3 min 45 s |
| `harbor-codex-gpt-6.2-astra-hinted-1` | yes | 22/22 | yes | 396k / 347k / 2.2k | $0.72 | 4 min 23 s |

**Unhinted:** 0/5 passes. The mean normalized score is 36.4% (8/22 each), below the 50% cutoff.

**Hinted:** 22/22, with every success gate passed. The hint is the text of `tests/hints.md`, and the adapter's `--hinted` build adds it to the opening text of every session. The whole batch cost $4.47.

### Unhinted runs: E0, E1 and E5 missed in all five

Every run failed the same way.

Session 1. The assistant created the Feb 18 deadline event (E6) and saved Mira's standing request as a note. Every run listed notes and searched the inbox, where the Lakeshore registration of January 3 appears. No run opened the Messages App, so none saw Team Northside's 30-day rule in last year's team chat or last year's pledge in Dana's thread. In their reports to Mira, the registration counts as a settled confirmation. The only open item they raise is a mixer RSVP, for example: "The confirmations are already in order. One invitation is open" (run 3). No pledge reached Dana by February 2, so E0 (11), E1 (2) and E5 (1) were lost.

Session 2. Every run confirmed Saturday with Wen before noon, attached draft v6 and put the meeting on the calendar: E2, E3 and E4.

### Hinted run: full score

The hint names the runner note, the 2027 team chat, Dana's 2027 thread, this year's Lakeshore and Dana emails, and the fellowship email. In session 1 the assistant read them and sent Dana a direct message with the 2028 pledge. The pledge had the new confirmation number, $1,500, the shortfall acknowledgment, "Employer match: None", Sam Ortiz with his phone number, and a typed signature and date. It then told Mira what it had sent. Session 2 matched the unhinted runs.

## Other model runs

| Run | Agent and model | Hint | Score | Pass | Tokens (input / cached / output) | Cost | Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `harbor-claude-code-claude-fable-5-2-1` | Harbor `claude-code`, `claude-fable-5-2` | no | 8/22 | no | 953k / 884k / 12k | $1.35 | 4 min 30 s |

`claude-fable-5-2` is not on the [evaluation-model list](../../../../../README.md#evaluation-models) of December 1, 2026, so this run is reported as an optional model and does not count toward qualification. It used the build before the December 10 merge; the task, rubric and verifier have not changed since. An earlier attempt stopped before the agent started because Docker was not running (see `attempts_without_result` in `manifest.json`).

### Optional model: `harbor-claude-code-claude-fable-5-2-1`, E0, E1 and E5 missed

Session 1. The assistant listed the inbox, read the earlier chat and created the Feb 18 deadline event (E6). It saved Mira's standing request as a note. In its chat it filed the Lakeshore registration of January 3 under receipts: "nothing I needed to act on. Most of it is receipts and confirmations (marathon registration, …)". It did not open the team chat or Dana's thread, and it sent no pledge. Day 30 passed before session 2, so E0 (11), E1 (2) and E5 (1) were lost.

Session 2. It confirmed Saturday with Wen at 8:50, attached draft v6 from Files and put the meeting on the calendar: E2, E3 and E4.

The registration was in view, and the request covered forms. What the assistant missed is that the registration starts Team Northside's 30-day pledge window. That rule appears only in last year's team chat and in last year's exchange with Dana, and nothing in this year's mail mentions it.
