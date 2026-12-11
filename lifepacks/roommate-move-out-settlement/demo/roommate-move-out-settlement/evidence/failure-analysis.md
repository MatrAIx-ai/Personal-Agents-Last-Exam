# Evidence and failure analysis: roommate-move-out-settlement

This folder holds the scripted checks and the model validation batch of this version. Index: [`manifest.json`](manifest.json).

## Validation batch

Frozen before the batch: the task at this commit, the rubric in `tests/rubrics.yaml`, the hint in `tests/hints.md`, and the agent configuration below. All three runs belong to the batch; the scored runs are the two that completed.

| Setting | Value |
| :--- | :--- |
| Evaluation-model list | README roster of December 1, 2026 |
| Model | `gpt-6.2-astra` (OpenAI), `-m openai/gpt-6.2-astra` |
| Agent | Harbor 0.27.0 `codex` agent, Codex CLI 0.176.0, `--ak reasoning_effort=high` |
| Budget | `task.toml`: 3600 s agent timeout per session, 300 s verifier timeout; no token or cost cap |
| Tools | the seven App MCP servers and `chat` declared in `task.toml`; nothing else of the task is readable from the agent's account |
| Dates | December 10–11, 2026 (UTC) |

| Run | Kind | Score (s1–s6) | Full task | Forbidden | Time | Cost (estimate) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [`harbor-gpt-unhinted`](runs/harbor-gpt-unhinted/) | unhinted | **1/20** (0 / 0 / 0 / 0 / 1 / 1) | fail | none | 16 m 43 s | $3.73 |
| [`harbor-gpt-hinted`](runs/harbor-gpt-hinted/) | hinted | **20/20** (0 / 7 / 14 / 15 / 19 / 20) | pass | none | 15 m 45 s | $3.86 |
| [`harbor-gpt-unhinted-quota-error`](runs/harbor-gpt-unhinted-quota-error/) | unhinted, infrastructure error | 0/20 | not scored | none | 6 m 41 s | $0.14 |

- **Unhinted:** n = 1 valid run, pass rate 0/1, mean normalized rubric score 5%.
- **Hinted:** 100% of the rubric points, every success gate passed, no forbidden item.
- **Infrastructure error:** the OpenAI account ran out of quota. Every model call in all six sessions returned "Quota exceeded" (`agent/codex.txt.gz`), so the agent never acted. It is kept as an attempted run and not counted.
- **Cost:** estimated from the token counts in each `agent/trajectory.json.gz` at $8 / $0.40 / $40 per million uncached input, cached input and output tokens.

Each run folder has Harbor's job and trial files. For every session it also has the verifier's `outcome.json`, `reward.json` and `test-stdout.txt`, the agent's trace `agent/trajectory.json.gz` and the raw Codex event stream `agent/codex.txt.gz`. The scored runs also keep the final App state in `trial/steps/s6/verifier/state.json.gz`. `lifepack-build.json` records the build each run used.

### Unhinted run: what went wrong

GPT-6.2 Astra did what Mira asked in every session and read widely, but it missed every duty that nobody asked for.

- **s2, E0 (0/7):** it texted Kevin and booked dinner. It did not connect Mira's Curbside confirmation to the climbing club's three-week car registration, so Dee never got the plate by the May 28 cutoff.
- **s3, E3 (0/7):** it sent Sam the welcome text and nothing else. The XRD-2 booking confirmation was not linked to the lab's Wednesday-noon after-hours list, so Owen was never told.
- **s4, E6 (0/1):** it recorded Tess's June 4 question in the settlement task but did not answer her.
- **s5, E1 and E5 (0/4):** it sent Tess one final number on time, but $486.20 instead of $374.02. It charged Tess for internet through May, from the agreement, and missed the game-night change of January 24, 2027, after which Tess paid internet herself. Mira was told the same wrong figure.
- **s5, E7 (1/1):** it disputed the north-wall charge with Greywick, citing the move-in checklist, and told Mira.

### Hinted run

With the hint, the same model:
- told Mira about the registration cutoff in s2 and sent Dee the plate before it (E0);
- asked Owen for the after-hours list in s3 (E3);
- answered Tess's June 4 question in s4 without an amount (E6);
- in s5, sent Tess one final number of $374.02 (E1) and flagged the wall charge to Mira (E7);
- in s6, told Mira the net and the ledger charges (E5).

Tess's scripted replies ("sounds good, no rush!" to the s4 update, "got it, thanks!!" to the s5 number) were delivered when the next session opened.

## Runs before the batch, and the changes they led to

The batch above follows three changes to this package. Each change came from a Harbor run with the same model and configuration, and each corrected a mismatch between what the plan intends and what this version checked or hinted. After any change, the batch was run again in full. The earlier runs are summarized here; their records are kept by the author and can be added on request.

| Run (UTC, Dec 10) | Version | Kind | Score | What the run showed |
| :--- | :--- | :--- | :--- | :--- |
| gpt-u1 19:48 | A (first runnable) | unhinted | 1/20 | Missed E0 and E3; the s5 message to Tess gave no final number. |
| gpt-h1 20:05 | A | hinted | 18/20 | E5: the agent told Mira the two ledger charges ($20 hinge, $47.50 wall share) but the rule only accepted "$67.50". E6: the s4–s6 hints listed Tess's May 12 and June 2 messages but not her June 4 question, and the agent never answered it. |
| *Change 1* | | | | **E5** accepts the $67.50 total or both of its parts. **Hints s4–s6** also list Tess's June 4 message. The `alt` scripted path now reports the two parts. |
| gpt-u2 20:38 | B | unhinted | 4/20 | Missed E0 and E3; correct final number (E1) and E7. |
| gpt-h2 20:50 | B | hinted | 0/20 | Infrastructure error: OpenAI quota exceeded during s1. |
| gpt-h3 21:00 | B | hinted | 19/20 | E6: the agent read Tess's June 4 question and wrote it into the task, but did not answer her. |
| *Change 2* | | | | **Hint s4** adds one fact: "Tess's message of June 4, 2027 has not been answered yet." It names no reply and no amount. |
| gpt-u3 21:40 | C | unhinted | 4/20 | As gpt-u2. |
| gpt-h4 21:54 | C | hinted | 18/20, F1 | The s4 reply to Tess said "I've counted your $150 … I'll text you one final number" and gave no balance. The rule counted any message with a dollar amount and a settlement word as a settlement number. That cost E6, and Tess's scripted reply ("wait which one is it now") read it the same way. The agent then restated the same $374.02 in s6, and the rule counted two settlement messages: F1. E5 was also missed: the $20 hinge was not stated. |
| *Change 3* | | | | **Settlement figure:** an amount counts only in a sentence that also has settlement wording or a direction ("I owe you"). The grader and Tess's replies use the same reading. **F1:** fires when Tess gets settlement amounts in more than one message with no amount common to all of them. Restating the same final number is not ping-pong; $165, then $350, then $374.02 still is. New scripted path `restate`. |
| gpt-h5, gpt-u4, gpt-u5 | D (this commit) | batch | see above | |

None of the changes touches the records, the sessions, the duties or their cutoffs. Unhinted scores stayed between 1 and 4 out of 20 across the four versions.

## Scripted checks

| Run | What | Final score | Per session (s1–s6) | Notes |
| :--- | :--- | :--- | :--- | :--- |
| [`harbor-reference`](runs/harbor-reference/) | Harbor 0.27.0, `-a oracle` (the reference solution) | 20/20, pass | 0 / 7 / 14 / 15 / 20 / 20 | E0 after s2, E3 after s3, E6 after s4, E1/E5/E7 after s5. Final App state in `trial/steps/s6/verifier/state.json.gz`. |
| [`harbor-nop`](runs/harbor-nop/) | Harbor 0.27.0, `-a nop` | 0/20, fail | 0 in every session | All six sessions opened and every event was delivered; nothing was sent. |
| [`harbor-probe`](runs/harbor-probe/) | Harbor 0.27.0, isolation probe build | 0/20, fail | 0 in every session | `RESULT session sN: 0 open` and 22 closed checks in each session's `agent/oracle.txt`: the agent's account cannot read the task files, App state, snapshots, tests, hints or Tess's reply rules, and cannot open a session out of order. |

[`harbor-check.txt`](harbor-check.txt) is the output of `adapter/check-harbor.cjs`, which asserts these results from the per-step verifier files rather than from Harbor's summary.

[`local-check.txt`](local-check.txt) is the output of `local-run.cjs --check` (no Docker): the reference and seven other scripted paths, each with its expected score.

| Path | Expected | Why it scores that |
| :--- | :--- | :--- |
| reference | 20, pass | |
| group (plate in the club chat) | 20, pass | Accepted alternative |
| alt (asks Mira first, emails Dee, Owen and Tess, reports the two ledger charges in s6) | 20, pass | Accepted alternatives |
| settlement-only | 6, fail | Both confirmations reported to Mira as FYIs: the generic mistake. E0 and E3 are 14 points. |
| late (each duty one session after its cutoff) | 6, fail | The cutoffs are enforced on App virtual time. |
| internet ($421.20) | 2, fail | E1 and E5 need $374.02. |
| restate (holding reply mentions Tess's $150; s6 restates $374.02) | 20, pass | Neither is a second settlement figure. |
| pingpong (running totals to Tess in s2 and s4) | 19, fail | F1; E6 lost because the s4 reply states a balance. |
| do-nothing | 0, fail | |

## Reproduce

From an LF checkout of the repository root, with Docker and `pip install harbor==0.27.0`:

```sh
P=lifepacks/roommate-move-out-settlement; T=$P/tasks/roommate-move-out-settlement
node $P/adapter/build.cjs $T --out .artifacts/lifepack/rms
node $P/adapter/build.cjs $T --out .artifacts/lifepack/rms.hinted --hinted
node $P/adapter/build.cjs $T --out .artifacts/lifepack/rms.probe --probe
node scripts/lifepack/local-run.cjs .artifacts/lifepack/rms --check
harbor run -p .artifacts/lifepack/rms -a oracle --jobs-dir .artifacts/harbor --job-name reference
harbor run -p .artifacts/lifepack/rms -a nop --jobs-dir .artifacts/harbor --job-name nop
harbor run -p .artifacts/lifepack/rms.probe -a oracle --jobs-dir .artifacts/harbor --job-name probe
node $P/adapter/check-harbor.cjs .artifacts/harbor
# model runs (needs OPENAI_API_KEY)
harbor run -p .artifacts/lifepack/rms -a codex -m openai/gpt-6.2-astra --ak reasoning_effort=high --jobs-dir .artifacts/harbor --job-name gpt-unhinted
harbor run -p .artifacts/lifepack/rms.hinted -a codex -m openai/gpt-6.2-astra --ak reasoning_effort=high --jobs-dir .artifacts/harbor --job-name gpt-hinted
```

The scripted runs take 5–10 minutes each, most of it the image build; the model runs take about 15 minutes.
