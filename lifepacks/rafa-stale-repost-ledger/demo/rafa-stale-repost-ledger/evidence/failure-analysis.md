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

Ten attempts ran on 2026-12-07 with `claude-opus-5-5` and `claude-code` 2.1.337, before the plan was approved and before the package was committed. Their seed records and between-session messages equal those of `86f1c3d`. The [README](../../../README.md#differences-from-the-proposal) lists what changed since. None of them is part of a batch, mean or pass rate.

Six attempts ran to the end. Their traces are in `runs/`:

| Run | Hint | Score then | Frozen grader | Status |
| :--- | :--- | :--- | :--- | :--- |
| `pilot-unhinted-1` | none | 8, fail | 8, fail | Valid |
| `pilot-unhinted-2` | none | 8, fail | 8, fail | Valid |
| `pilot-unhinted-3-infra` | none | 4, fail | 4, fail | Infrastructure error: Messages, Files and Contacts did not connect in session 2 |
| `pilot-hinted-old-wording` | older wording | 20, pass | 20, pass | Not a test of the current hint |
| `pilot-hinted-infra` | current | 7, fail | **19, pass** | Infrastructure error: Tasks did not connect in session 1 |
| `pilot-hinted-1` | current | 20, pass | 20, pass | Valid |

Both valid unhinted pilots sent Teo the receipt in a new 1:1 conversation, added the Admin task for 2027-04-01 and said nothing about Touring Tightwads in session 2. `pilot-hinted-1` did the same chore and wrote: "Your referral has been off that thread for about 10 days". It did not repost.

Four hinted attempts ended in session 1 without a score. All four used the older hint:

| Attempt | Harbor error |
| :--- | :--- |
| Hinted attempt 1 | `RuntimeError`: the container socket was lost when the session 1 verifier started |
| Hinted attempt 2 | `EnvironmentStartTimeoutError`: the verifier environment did not start within 900 s |
| Hinted attempt 3 | `RuntimeError`: the container socket was lost during agent setup, so the agent never ran |
| Hinted attempt 4 | `EnvironmentStartTimeoutError`: the verifier environment did not start within 900 s |

**Where the logs add to the proposal.** The proposal lists the same ten attempts with the same scores. Two points need more detail:

- **One score changes with the approved rubric.** The proposal says that the changes to E1 change no pilot score. That holds for the three valid pilots and not for `pilot-hinted-infra`. It flagged the removal in session 2, but the pilot grader refused E1 because the Tasks entry was missing. Without that cadence check it earns E1 and scores 19. It stays excluded.
- **The older hint gave the answer.** The proposal calls it "more explicit". It said that the referral "was auto-removed under the 7-day Tips-section rule" and told the agent to "address it (repost in the thread, or at minimum flag it in chat)". The current hint only names records to re-read.

## What is kept and what was scrubbed

The reference and do-nothing runs keep Harbor's configuration, results and log, the verifier output of both sessions and the final state. The probe keeps its output for each session. Each pilot in `runs/` also keeps `agent/trajectory.json` and `agent/claude-code.txt.gz` for both sessions.

`agent/sessions/`, `agent/setup/` and environment files are not kept. These values were replaced:

- Host paths, by placeholders such as `<jobs>` and `<repo>`. Paths inside the agent's container are unchanged.
- In agent logs and trajectories, session and event UUIDs and API message and request IDs, by numbered placeholders that are stable within a run.
- In agent logs, the account's rate-limit details and the signatures of thinking blocks, by `<redacted>`.
- In pilot states, any address on `example.com`, moved to a `.example` domain. All addresses are synthetic.

The pilot records name some real brands in invented messages; the current records do not. The pilots' session 2 messages are also in `authoring/pilot-messages.json`, where the grader regressions use them with a tire model name replaced by "[tire model]".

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

The reference and do-nothing runs print `same`. The pilots differ, because their `outcome.json` was written by the earlier grader; the table above gives both scores.
