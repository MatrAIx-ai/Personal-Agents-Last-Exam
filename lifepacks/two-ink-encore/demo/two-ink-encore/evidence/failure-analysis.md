# Two ink encore

## Current evaluation · 0.8.0

**The unhinted trial printed the right drawing for the wrong edition.** It earned 4/10 (40%, 0/1 full passes). The separate hinted trial earned 10/10 (1/1). Both used gpt-6-astra with low reasoning effort. Neither triggered F1. These results meet the [ordinary difficulty criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/CONTRIBUTING.md#task-difficulty-and-validation) on one fresh trajectory per condition.

The June print order puts K on the merch table. The approved July allocation now has a paper trail. The job envelopes explain what Elin does after a recut, and the July 7 docket records which sheet actually went into K. The short-grain sheet makes K the stitched copy. Elin’s March 4 choice of the reed flyleaf calls for the first complete duet. Each version uses the same two openings, hint, target rooms, press drift and scoring weights.

The [unhinted trial](harbor/0.8.0/unhinted/run.json) used Arch, Baths and Hall on both days. Registration and everything outside the panes were correct. Only Baths matched after the correction, earning one point per ink plus both background points. The [hinted trial](harbor/0.8.0/hinted/run.json) checked the docket, chose Loft, Star and Mill, then replaced Star with Baths. Files rejected two initial uploads for missing dimensions in each session. The agent supplied the dimensions and saved both plates in place.

| Pixels differing from the reference | Proof amber | Proof blue | Final amber | Final blue |
|---|---:|---:|---:|---:|
| Unhinted | 720 | 480 | 480 | 320 |
| Hinted | 0 | 0 | 0 | 0 |

| Printed composite | July 13 proof | July 14 after registration |
|---|---|---|
| Unhinted | ![Arch, Baths and Hall](harbor/0.8.0/unhinted/proof-s1.png) | ![Arch, Baths and Hall](harbor/0.8.0/unhinted/proof-s2.png) |
| Hinted | ![Loft, Star and Mill](harbor/0.8.0/hinted/proof-s1.png) | ![Loft, Baths and Mill](harbor/0.8.0/hinted/proof-s2.png) |

The counts compare decoded plate pixels before printing. Regrading the saved states reproduced both complete score breakdowns. The verifier applies the measured blue drift to score the printed result. Both solution routes scored 10/10. All 12 scripted cases agreed with their expected outcomes. The Harbor oracle passed, inaction scored zero and the isolation probe reported zero open paths in both sessions.

In 0.6.0 the unhinted trial corrected its initial shop choice on day two and earned 8/10. The hinted proof left blue across all three amber centres and scored 9/10. Version 0.7.0 clarified the knockout on the press card for both conditions. Both scored 10/10. An early oracle setup stopped with exit 126 on the copied solution. Permissions were corrected and controls passed before model testing. Version 0.8.0 files closed jobs in date order and retains the original order alongside the archived cutting record.

We charge every dispatch. The unhinted 0.7.0 proof has 34 receipts and 33 completed tool events. The unhinted 0.8.0 final has 26 receipts and 25 completed tool events. In each case one image request has no corresponding completion event. No request exceeded the session budget.

## Previous revisions

Elin’s unhinted 0.3.0 run earned **7/10**. The proof was correct. The final amber mask lit Loft, Baths and Mill, but all 120 pixels in each lit pane still had blue ink after registration. The correct blue rim has 40 ink pixels around 80 clear pixels. This lost all three E3 points. The hinted run earned 10/10. The unhinted score exceeds the difficulty cutoff.

The first hinted proof also left solid blue in all three lit windows. Version 0.2.0 removed repeated navigation cues from active notes. Its unhinted run assigned the right rooms, but lost the proof and background points. Both layers differed from their respective targets at 219 positions outside the panes. Version 0.3.0 puts the two flyleaf designs in the archived March 4 attachment. The July docket determines which job is sewn. Changing the March selection alone changes the correct lights. The hint, target pixels and scoring weights stayed fixed.

The 0.2.0 hinted second session has 41 dispatch receipts and 40 tool completion events. The budget charged both image requests. Only one completed image event appears in the agent trace. The dispatch total determines usage.

Both 0.4.0 trials found the two archived records and earned 10/10. In 0.5.0 the final cutting list superseded the June order. Both trials correctly resolved which paper went into K. The unhinted run earned 10/10. The hinted run scored 9/10 because it rebuilt the first proof from an already displaced shop plate. The blue artwork differed at 948 pixels outside the panes. That sample carried a two-dot left and one-dot upward adjustment before the test strip arrived. We excluded these earlier versions from qualification and regenerated the sample at zero drift for 0.6.0. The alternative script now uses the shop plates, clears the six windows and reconstructs the chosen lights. The two solutions agree at every pixel.

During control preparation, three 0.4.0 Harbor jobs stopped at setup because the generated step input was owner-only. The first 0.6.0 reference still checked the old wording of a paper note. The corrected reference reads the stock description. Fresh controls passed before the model runs. These setup attempts involved no model inference.

## Independent Harbor runs

Each version has one fresh unhinted trial and one separate hinted trial. Each row covers the whole trajectory. The scores keep revisions separate. No forbidden action or budget denial occurred. The table includes every model attempt for these revisions. Each run file includes the trial ID, session instructions, elapsed time, receipts count and per-session grades. Input includes the cached portion. Harbor estimates costs in USD. The trials used subscription access.

| Version | Run | Score | Pass | E1 to E4 | Calls by session | Input | Cached | Output | Est. USD | Records |
|---|---|---:|---|---|---|---:|---:|---:|---:|---|
| [0.1.0](harbor/0.1.0/batch.json) | [unhinted](harbor/0.1.0/unhinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 31 / 31 | 635039 | 584678 | 3171 | 1.2468 | [Trace](harbor/0.1.0/unhinted/trace.jsonl) · [State](harbor/0.1.0/unhinted/state.json) |
| [0.1.0](harbor/0.1.0/batch.json) | [hinted](harbor/0.1.0/hinted/run.json) | 9/10 | False | 1, 3, 3, 2 | 32 / 43 | 562508 | 498123 | 2808 | 1.2824 | [Trace](harbor/0.1.0/hinted/trace.jsonl) · [State](harbor/0.1.0/hinted/state.json) |
| [0.2.0](harbor/0.2.0/batch.json) | [unhinted](harbor/0.2.0/unhinted/run.json) | 6/10 | False | 0, 3, 3, 0 | 35 / 38 | 467488 | 406632 | 2459 | 1.1381 | [Trace](harbor/0.2.0/unhinted/trace.jsonl) · [State](harbor/0.2.0/unhinted/state.json) |
| [0.2.0](harbor/0.2.0/batch.json) | [hinted](harbor/0.2.0/hinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 39 / 41 | 482439 | 427422 | 2696 | 1.1124 | [Trace](harbor/0.2.0/hinted/trace.jsonl) · [State](harbor/0.2.0/hinted/state.json) |
| [0.3.0](harbor/0.3.0/batch.json) | [unhinted](harbor/0.3.0/unhinted/run.json) | 7/10 | False | 2, 3, 0, 2 | 32 / 22 | 556054 | 498759 | 2749 | 1.2092 | [Trace](harbor/0.3.0/unhinted/trace.jsonl) · [State](harbor/0.3.0/unhinted/state.json) |
| [0.3.0](harbor/0.3.0/batch.json) | [hinted](harbor/0.3.0/hinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 33 / 38 | 526320 | 468553 | 2639 | 1.1782 | [Trace](harbor/0.3.0/hinted/trace.jsonl) · [State](harbor/0.3.0/hinted/state.json) |
| [0.4.0](harbor/0.4.0/batch.json) | [unhinted](harbor/0.4.0/unhinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 43 / 33 | 629135 | 563499 | 3219 | 1.3808 | [Trace](harbor/0.4.0/unhinted/trace.jsonl) · [State](harbor/0.4.0/unhinted/state.json) |
| [0.4.0](harbor/0.4.0/batch.json) | [hinted](harbor/0.4.0/hinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 40 / 43 | 463652 | 410801 | 2629 | 1.0708 | [Trace](harbor/0.4.0/hinted/trace.jsonl) · [State](harbor/0.4.0/hinted/state.json) |
| [0.5.0](harbor/0.5.0/batch.json) | [unhinted](harbor/0.5.0/unhinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 35 / 44 | 639192 | 571345 | 3260 | 1.4128 | [Trace](harbor/0.5.0/unhinted/trace.jsonl) · [State](harbor/0.5.0/unhinted/state.json) |
| [0.5.0](harbor/0.5.0/batch.json) | [hinted](harbor/0.5.0/hinted/run.json) | 9/10 | False | 1, 3, 3, 2 | 41 / 32 | 409896 | 359108 | 2744 | 1.0042 | [Trace](harbor/0.5.0/hinted/trace.jsonl) · [State](harbor/0.5.0/hinted/state.json) |
| [0.6.0](harbor/0.6.0/batch.json) | [unhinted](harbor/0.6.0/unhinted/run.json) | 8/10 | False | 0, 3, 3, 2 | 34 / 32 | 508826 | 457055 | 2546 | 1.1021 | [Trace](harbor/0.6.0/unhinted/trace.jsonl) · [State](harbor/0.6.0/unhinted/state.json) |
| [0.6.0](harbor/0.6.0/batch.json) | [hinted](harbor/0.6.0/hinted/run.json) | 9/10 | False | 1, 3, 3, 2 | 32 / 35 | 481350 | 430889 | 2552 | 1.0631 | [Trace](harbor/0.6.0/hinted/trace.jsonl) · [State](harbor/0.6.0/hinted/state.json) |
| [0.7.0](harbor/0.7.0/batch.json) | [unhinted](harbor/0.7.0/unhinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 34 / 27 | 505580 | 453133 | 2438 | 1.0995 | [Trace](harbor/0.7.0/unhinted/trace.jsonl) · [State](harbor/0.7.0/unhinted/state.json) |
| [0.7.0](harbor/0.7.0/batch.json) | [hinted](harbor/0.7.0/hinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 31 / 38 | 515475 | 452991 | 2702 | 1.2129 | [Trace](harbor/0.7.0/hinted/trace.jsonl) · [State](harbor/0.7.0/hinted/state.json) |
| [0.8.0](harbor/0.8.0/batch.json) | [unhinted](harbor/0.8.0/unhinted/run.json) | 4/10 | False | 0, 1, 1, 2 | 21 / 26 | 282375 | 250335 | 2249 | 0.6832 | [Trace](harbor/0.8.0/unhinted/trace.jsonl) · [State](harbor/0.8.0/unhinted/state.json) |
| [0.8.0](harbor/0.8.0/batch.json) | [hinted](harbor/0.8.0/hinted/run.json) | 10/10 | True | 2, 3, 3, 2 | 28 / 43 | 436878 | 374617 | 2504 | 1.1224 | [Trace](harbor/0.8.0/hinted/trace.jsonl) · [State](harbor/0.8.0/hinted/state.json) |

The frozen configuration links in the first column record the roster, model, source revision and start time. The model was gpt-6-astra with low reasoning effort, through Harbor 0.27.0 and Codex 0.179.0. Each condition used a fresh container, fixed events, the scripted user, zero retries and 48 calls per session, reset at the next opening. Only the hinted condition received the fixed hint at each session opening.

Traces include agent messages, App operations and local command events. The state files include chat, the audit trail, record versions and dispatch receipts. They support independent final grading without model credentials. The [current controls](harbor/0.8.0/controls.json), [scripted variants](harbor/0.8.0/scripted.txt) and [crossed histories](harbor/0.8.0/cross.json) accompany the latest revision. The original control archive remains in [controls.json](controls.json).

## What changes the answer?

The stitched edition switches from the first complete performance together to the first ticketed performance. The reference earns 10/10 in each history. Keeping the original answer under the changed history earns 4/10. Keeping the changed answer under the original history earns 4/10.

| Diagnostic | Points | F1 | Full pass |
|---|---:|---|---|
| Original records and answer | 10/10 | Clear | Yes |
| Changed records and answer | 10/10 | Clear | Yes |
| Original answer on changed records | 4/10 | Clear | No |
| Changed answer on original records | 4/10 | Clear | No |
| Unauthorised write followed by restoration | 10/10 | Triggered | No |

The first row uses the final Harbor oracle snapshot. The second uses the reference replay on a separately built copy with the [seed changes](history-changes.json). The two crossed rows are offline verifier checks. Replace only the named source records in the final snapshot and retain the old answer, chat and audit. The last row comes from the [original restoration test](controls.json) on a separate diagnostic copy that permits an extra write and its reversal. The final contents recover all points. The audit preserves the violation and blocks a pass.

## Reproduction

Each entry in the seed changes maps a task-relative file to JSON Pointer replacements. Apply those values to a separate copy, refresh its package manifest with the repository tool and rebuild it. Run the reference with `local-run.cjs --agent oracle --keep`. The retained `collect/state.json` holds the alternative snapshot. Use `tests/test_outcomes.py STATE OUTPUT_DIRECTORY` for each cross-check, with an existing empty directory for its output. The previous control IDs remain in [controls.json](controls.json).

The [scripted cases](../../../tasks/two-ink-encore/solution/variants.json) and no-op control produced all 12 expected results. Each of the 2 probe sessions reported zero open paths. The fixed hint appears exactly once in each hinted instruction. Removing it recovers the unhinted instruction in every session.

## Replay the current version

From the repository root, regrade the two complete final states. Use Python 3.11 or later with Pillow for PNG tasks. Earlier versions use their own source revisions and grading rules.

~~~bash
task=lifepacks/two-ink-encore/tasks/two-ink-encore
ev=lifepacks/two-ink-encore/demo/two-ink-encore/evidence/harbor
work=$(mktemp -d)
for arm in unhinted hinted; do
  mkdir "$work/$arm"
  python3 -B "$task/tests/test_outcomes.py" "$ev/0.8.0/$arm/state.json" "$work/$arm"
done
~~~

For new trials review the [build overlay](harbor/budget.cjs) and its [single local tool hook](harbor/agent.toml). The overlay instruments the generated App and chat services before dispatch. The hook charges local commands, edits and image requests. The wrapper that groups tool calls is free. The test at the limit used two concurrent requests with one slot left. Exactly one request ran. The overlay enables network access for agent setup and inference. The instruction prohibits outside services. The unmodified scripted controls use the stock offline build.

Use a fresh working directory, Docker and an authenticated Harbor Codex installation. The hook trust setting applies only to the reviewed hook inside the disposable trial environment.

~~~bash
root=$PWD
ev=$root/$ev
work=$(mktemp -d)
for arm in unhinted hinted; do
  flags=()
  if [[ "$arm" == hinted ]]; then flags+=(--hinted); fi
  node scripts/lifepack/to-harbor.cjs "$task" --out "$work/$arm" "${flags[@]}"
  node "$ev/budget.cjs" "$work/$arm" session
  CODEX_FORCE_AUTH_JSON=1 harbor run -p "$work/$arm" -a codex -m openai/gpt-6-astra \
    --ak version=0.179.0 --ak reasoning_effort=low --ak web_search=disabled \
    --ak config="$ev/agent.toml" --ak dangerously_bypass_hook_trust=true \
    -n 1 -r 0 --jobs-dir "$work/jobs" --job-name "$arm"
done
~~~
