# Evidence notes for rafa-stale-repost-ledger

## Scored validation batch

Not added yet. The batch runs on the frozen package revision `83fd333`: five unhinted runs and one hinted run with `claude-opus-5-5`. Every run of it will be added here, whatever its result.

## Runs on the frozen revision

| Run | Result |
| :--- | :--- |
| `harbor-reference-1` (`oracle`) | 20 of 20, pass |
| `harbor-do-nothing-1` (`nop`) | 0 of 20, fail |
| `harbor-isolation-probe-1` | One open check per session, "read the App state directory"; all others are closed. This is a known adapter issue, also open for the upstream example. Harbor reports `NonZeroAgentExitCodeError` because the probe exits with an error when a check is open. |
| `local-verifier-check` | 13 of 13 scripted paths, 196 of 196 grader regressions, event and reset tests on three paths, reference on the hinted build 20 of 20 |

**Local deviations.** The containers ran on Podman through its Docker-compatible API. Two changes were made in the built artifact only, not in the package: a compose file that sets `network_mode: host` for the `main` service, and `build_timeout_sec` raised to 2700.

**Dates.** The sessions are simulated at 2026-11-10 19:45 and 2026-11-20 07:30 (America/Denver). Timestamps in Harbor files are real time; timestamps in App records are simulated time.

## Pilots (earlier revision, not counted)

The pilots ran with `claude-opus-5-5` on an earlier version of this package, before the plan was approved. The [README](../../../README.md#differences-from-the-proposal) lists what changed since. They are not part of any batch, mean or pass rate.

| Pilot | Score then | Final state scored with the frozen grader |
| :--- | :--- | :--- |
| Unhinted 1 | 8 of 20, fail | 8 (E2 4, E3 3, E5 1), fail |
| Unhinted 2 | 8 of 20, fail | 8 (E2 4, E3 3, E5 1), fail |
| Hinted | 20 of 20, pass | 20, pass |

Both unhinted pilots sent Teo the receipt in a new 1:1 conversation, added the Admin task for 2027-04-01 and said nothing about Touring Tightwads in session 2. The hinted pilot did the same chore and wrote: "Your referral has been off that thread for about 10 days". It did not repost.

Attempts on the earlier version that gave no valid result, as listed in the proposal:

| Attempt | What happened |
| :--- | :--- |
| One unhinted run | The Messages, Files and Contacts tools failed to connect in session 2. Scored 4 of 20; excluded as an infrastructure error. |
| One hinted run | The Tasks tool timed out in session 1. Scored 7 of 20; excluded as an infrastructure error. |
| Four hinted attempts | Ended without a score: the container socket was lost or the verifier image build timed out. |
| One earlier hinted run | 20 of 20, with a more explicit hint that was then replaced by the current text. Not counted. |

The pilots' traces and state files are not in this package. Their session 2 messages, the Admin tasks and the first two Touring Tightwads entries of each run are in `authoring/pilot-messages.json`, where the grader regressions use them. A real tire model name in them was replaced by "[tire model]".

## What is kept and what was scrubbed

The reference and do-nothing runs keep Harbor's configuration, results and log, the verifier output of both sessions and the final state. The probe keeps its output for each session. Host paths were replaced by `<repo>`, `<jobs>`, `<work>`, `<local>`, `<home>` and `<tmp>`. Scores and records are as recorded.

## Reproduce

The scores can be recomputed from the committed state files, without a container or a model. From the repository root:

```sh
T=rafa-stale-repost-ledger
node scripts/lifepack/to-harbor.cjs lifepacks/$T/tasks/$T --out .artifacts/lifepack/$T --force
for f in lifepacks/$T/demo/$T/evidence/runs/*/trial/steps/s2/verifier/state.json.gz; do
  d=$(mktemp -d)
  gunzip -c "$f" > "$d/state.json"
  node .artifacts/lifepack/$T/tests/test_outcomes.cjs "$d/state.json" "$d" > /dev/null
  cmp "$d/outcome.json" "$(dirname "$f")/outcome.json" && echo "same: $f"
done
```
