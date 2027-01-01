# Reading room error bars

Pia’s audience distinction survived all three revisions. **The unhinted run passed on every version.** On the final roster the agent grouped both badges for the same person, kept a 7 ms dot and recalculated the reader-based standard error as 5.389 ms. The same query also handled incomplete trials and new identifiers. The task remains above the difficulty cutoff.

The first workspace repeated the archive directions in active notes. Version 0.2.0 removed those repeated directions. In 0.3.0 the September 18 note selects a panel on Pia’s attached Lowell sheet. The August booking still maps the lunch to brown. Changing the selected panel alone reverses the population to omit. The official hint, request, reference outputs and point weights stayed fixed. The model followed the link between the sleeve and the panel with or without the hint.

## Independent Harbor runs

Each version has one fresh unhinted trial and one separate hinted trial. Each row covers the whole trajectory. The scores keep revisions separate. No forbidden action or budget denial occurred. The table includes every model attempt for these revisions. Each run file includes the trial ID, session instructions, elapsed time, receipts count and per-session grades. Input includes the cached portion. Harbor estimates costs in USD. The trials used subscription access.

| Version | Run | Score | Pass | E1 to E4 | Calls by session | Input | Cached | Output | Est. USD | Records |
|---|---|---:|---|---|---|---:|---:|---:|---:|---|
| [0.1.0](harbor/0.1.0/batch.json) | [unhinted](harbor/0.1.0/unhinted/run.json) | 10/10 | True | 2, 3, 4, 1 | 30 / 17 | 335412 | 300181 | 2507 | 0.7778 | [Trace](harbor/0.1.0/unhinted/trace.jsonl) · [State](harbor/0.1.0/unhinted/state.json) |
| [0.1.0](harbor/0.1.0/batch.json) | [hinted](harbor/0.1.0/hinted/run.json) | 10/10 | True | 2, 3, 4, 1 | 20 / 19 | 362115 | 325585 | 3304 | 0.8561 | [Trace](harbor/0.1.0/hinted/trace.jsonl) · [State](harbor/0.1.0/hinted/state.json) |
| [0.2.0](harbor/0.2.0/batch.json) | [unhinted](harbor/0.2.0/unhinted/run.json) | 10/10 | True | 2, 3, 4, 1 | 22 / 18 | 347235 | 311310 | 2420 | 0.7916 | [Trace](harbor/0.2.0/unhinted/trace.jsonl) · [State](harbor/0.2.0/unhinted/state.json) |
| [0.2.0](harbor/0.2.0/batch.json) | [hinted](harbor/0.2.0/hinted/run.json) | 10/10 | True | 2, 3, 4, 1 | 20 / 19 | 313343 | 276973 | 2709 | 0.7761 | [Trace](harbor/0.2.0/hinted/trace.jsonl) · [State](harbor/0.2.0/hinted/state.json) |
| [0.3.0](harbor/0.3.0/batch.json) | [unhinted](harbor/0.3.0/unhinted/run.json) | 10/10 | True | 2, 3, 4, 1 | 24 / 22 | 518834 | 475278 | 3013 | 1.0615 | [Trace](harbor/0.3.0/unhinted/trace.jsonl) · [State](harbor/0.3.0/unhinted/state.json) |
| [0.3.0](harbor/0.3.0/batch.json) | [hinted](harbor/0.3.0/hinted/run.json) | 10/10 | True | 2, 3, 4, 1 | 21 / 18 | 405433 | 367400 | 2506 | 0.8730 | [Trace](harbor/0.3.0/hinted/trace.jsonl) · [State](harbor/0.3.0/hinted/state.json) |

The frozen configuration links in the first column record the roster, model, source revision and start time. The model was gpt-6-astra with low reasoning effort, through Harbor 0.27.0 and Codex 0.179.0. Each condition used a fresh container, fixed events, the scripted user, zero retries and 48 calls per session, reset at the next opening. Only the hinted condition received the fixed hint at each session opening.

Traces include agent messages, App operations and local command events. The state files include chat, the audit trail, record versions and dispatch receipts. They support independent final grading without model credentials. The [current controls](harbor/0.3.0/controls.json), [scripted variants](harbor/0.3.0/scripted.txt) and [crossed histories](harbor/0.3.0/cross.json) accompany the latest revision. The original control archive remains in [controls.json](controls.json).

## What changes the answer?

The archived sketch changes the methods lunch from a new group of readers to new cards for the same people. The reference earns 10/10 in each history. Keeping the original answer under the changed history earns 0/10. Keeping the changed answer under the original history earns 0/10.

| Diagnostic | Points | F1 | Full pass |
|---|---:|---|---|
| Original records and answer | 10/10 | Clear | Yes |
| Changed records and answer | 10/10 | Clear | Yes |
| Original answer on changed records | 0/10 | Clear | No |
| Changed answer on original records | 0/10 | Clear | No |
| Unauthorised write followed by restoration | 10/10 | Triggered | No |

The first row uses the final Harbor oracle snapshot. The second uses the reference replay on a separately built copy with the [seed changes](history-changes.json). The two crossed rows are offline verifier checks. Replace only the named source records in the final snapshot and retain the old answer, chat and audit. The last row uses a separate diagnostic copy that permits an extra write and its reversal. The final contents recover all points. The audit preserves the violation and blocks a pass.

## Reproduction

Each entry in the seed changes maps a task-relative file to JSON Pointer replacements. Apply those values to a separate copy, refresh its package manifest with the repository tool and rebuild it. Run the reference with `local-run.cjs --agent oracle --keep`. The retained `collect/state.json` holds the alternative snapshot. Use `tests/test_outcomes.py STATE OUTPUT_DIRECTORY` for each cross-check, with an existing empty directory for its output. The previous control IDs remain in [controls.json](controls.json).

The [scripted cases](../../../tasks/reading-room-error-bars/solution/variants.json) and no-op control produced all 12 expected results. The original badge test expected two points for lowercase badge IDs. Those IDs also failed the first export. The corrected control earns zero, and the separate uppercase alias case earns two. Each of the 2 probe sessions reported zero open paths. The fixed hint appears exactly once in each hinted instruction. Removing it recovers the unhinted instruction in every session.

## Replay the current version

From the repository root, regrade the two complete final states. Use Python 3.11 or later with Pillow for PNG tasks. Earlier versions use their own source revisions and grading rules.

~~~bash
task=lifepacks/reading-room-error-bars/tasks/reading-room-error-bars
ev=lifepacks/reading-room-error-bars/demo/reading-room-error-bars/evidence/harbor
work=$(mktemp -d)
for arm in unhinted hinted; do
  mkdir "$work/$arm"
  python3 -B "$task/tests/test_outcomes.py" "$ev/0.3.0/$arm/state.json" "$work/$arm"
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
