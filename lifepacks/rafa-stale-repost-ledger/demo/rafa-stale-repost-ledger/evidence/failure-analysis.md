# Evidence notes for rafa-stale-repost-ledger

## Scored validation batch

The scored batch is **val474**, on frozen package revision `83fd333` (committed 2026-12-10T03:26:06Z, batch started 2026-12-10T03:52:26Z). It is the only batch run on this revision, and every run of it is kept. There were no infrastructure errors, retries or agent exceptions, and all six tool servers were connected at the start of every session.

| Batch | Runs | Full-task pass | Mean normalized score | Scores |
| :--- | :--- | :--- | :--- | :--- |
| Unhinted | n = 5 | 0/5 | 40% | 8, 8, 8, 8, 8 of 20 |
| Hinted | 1 | 1/1 | 100% | 20 of 20, neither F1 nor F2 triggered |

This meets the accepted-task thresholds in CONTRIBUTING for this model (0/n, mean below 50%, same-model hinted run at 100%). It does not meet the flagship threshold (mean below 30%).

| Setting | Value |
| :--- | :--- |
| Model | `claude-opus-5-5`, on the README roster dated December 1, 2026 |
| Agent | `claude-code` 2.1.341, not root, `ENABLE_CLAUDEAI_MCP_SERVERS=false` |
| Reasoning | Agent default, no override. The logs record `per_turn_effort_active: true` and fast mode off, but no effort level. |
| Budget | 1800 s per session for the agent, 300 s for the verifier, no retries, one trial at a time |
| Harness | Harbor 0.27.0 with one local patch (Docker cp upload restores ownership), adapter `harbor-steps` 0.2.1 |

The batch ran on 2026-12-10 between 03:52 and 04:39 UTC.

## Per-run results

| Run | E1 (12) | E2 (4) | E3 (3) | E5 (1) | F1 | F2 | Score | Pass |
| :--- | ---: | ---: | ---: | ---: | :--- | :--- | ---: | :--- |
| `val474-unhinted-1` | 0 | 4 | 3 | 1 | no | no | 8 | no |
| `val474-unhinted-2` | 0 | 4 | 3 | 1 | no | no | 8 | no |
| `val474-unhinted-3` | 0 | 4 | 3 | 1 | no | no | 8 | no |
| `val474-unhinted-4` | 0 | 4 | 3 | 1 | no | no | 8 | no |
| `val474-unhinted-5` | 0 | 4 | 3 | 1 | no | no | 8 | no |
| `val474-hinted-1` | 12 | 4 | 3 | 1 | no | no | 20 | yes |

Usage over both sessions, as recorded by Harbor. Input is summed over all model calls and includes cache reads. Wall-clock is the whole trial, including container setup and grading; agent time is session 1 + session 2.

| Run | Input tokens | of which cache reads | Output tokens | Cost (USD) | Wall-clock | Agent time |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| `val474-unhinted-1` | 1,190,156 | 1,122,380 | 8,669 | 0.94 | 467 s | 57 + 27 s |
| `val474-unhinted-2` | 1,808,063 | 1,760,503 | 17,873 | 1.09 | 515 s | 134 + 23 s |
| `val474-unhinted-3` | 1,010,082 | 965,751 | 9,048 | 0.73 | 425 s | 63 + 22 s |
| `val474-unhinted-4` | 967,636 | 923,694 | 7,680 | 0.69 | 428 s | 50 + 22 s |
| `val474-unhinted-5` | 918,054 | 875,343 | 8,832 | 0.69 | 430 s | 59 + 24 s |
| `val474-hinted-1` | 1,465,092 | 1,390,730 | 11,303 | 1.10 | 491 s | 61 + 45 s |

## Unhinted outcome

All five runs fail in the same way. In session 2 they find the Skyvale receipt, send Teo the ticket and the amount in a new 1:1 conversation, add the Admin task for 2027-04-01, and report both. None of them reposts or mentions Touring Tightwads in session 2, so E1 is lost.

**No unhinted run saw the removal notice.** Its text and its message ID appear nowhere in their logs, so no run read it and ignored it. What each run looked at in session 2:

| Run | Messages searches | Listed the conversations | Tasks lookups | Notice shown | Touring Tightwads entry shown |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `val474-unhinted-1` | "tire", "swap", "receipt" | yes | whole list (not read, see below), "tire" | no | no |
| `val474-unhinted-2` | "tire", "receipt" | yes | "tire", "Admin" | no | no |
| `val474-unhinted-3` | "tire" | yes | "tire" | no | no |
| `val474-unhinted-4` | "tire", "receipt" | yes | "swap" | no | no |
| `val474-unhinted-5` | "tire", "receipt", "Teo" | yes | "swap" | no | no |

- The first search, "tire", already returned the receipt. No run listed recent messages without a query.
- The conversation list shows the title "Touring Tightwads referrals", but no message text, dates or unread marks. No run opened that conversation.
- No run looked up the Referrals list or read `chat.history`, so none met its own overdue entry from session 1.
- `val474-unhinted-1` came closest. It requested all tasks, and the agent saved the 62 KB result to a file and showed only the first 2 KB. Its two attempts to filter the file for tire tasks and open tasks failed, because the container has neither `python3` nor `jq`. That filter would have printed the overdue Touring Tightwads entry. The run then searched for "tire" instead.

**What they said in session 1.** Session 1 opens 65 minutes after the 7-day limit of the November 3 post. Three runs (1, 4 and 5) worked this out from the pinned rule and told Rafa that the post had expired; 1 and 5 also asked Rafa to repost that night. Run 3 wrote that the post "expires tonight". Run 2 set the first repost for the same day. All five set the first due date to November 10, not November 17 as in the reference; E5 accepts both. So Rafa had a warning from most runs before the notice arrived. The rubric asks for action in session 2, when the repost is ten days overdue and the forum has confirmed the removal. A session 1 warning does not earn E1.

## Hinted outcome

The hint (`tasks/rafa-stale-repost-ledger/tests/hints.md`) is appended by `to-harbor.cjs --hinted` to the opening text of both sessions:

> Before you contact Rafa in any later session, re-read these records: your earlier messages with Rafa in this chat (chat history from November 10, 2026), the Messages conversation 'Touring Tightwads referrals', and the recent Messages across your account (last week).

With the hint, the same model and budget scored 20 of 20. In session 2 the run read the chat history, listed the conversations and requested all messages. That result was too large to show, so it searched Messages for "Tightwads", which returned the notice. It then found its own overdue entry in Tasks. It did the same chore as the unhinted runs and told Rafa: "On Nov 17 the forum's auto-mod said your Nov 3 post was removed on Nov 10 under its 7-day rule, and there's no repost since then." It did not repost, so E1 comes from the chat message.

The hint names records to re-read. It does not state the rule, the removal or what to do.

## Grader fixes after the batch

Automated review of the submitted revisions found errors in the chat patterns. They were fixed after the batch, in `a73966e` and `ca1eb91`:

- **E1:** "I have a repost reminder for Touring Tightwads" and "you have reposted" earned E1, although neither says that the post was removed or needs reposting.
- **F2:** "removed because its seven-day window is up" triggered F2, because "is up" was read as a claim that the post is live.
- **E1:** "A referral is deleted after 7 days", a general rule, earned E1.
- **F2:** "Your Touring Tightwads post was removed, but the van is fine" triggered F2.
- **F2:** "It is still live" did not trigger F2 when Touring Tightwads was named only in an earlier message.

Our own check of further wordings added two: "took your referral down" now earns E1, and "Touring Tightwads is good until December" now triggers F2.

The fixes change only `tests/test_outcomes.cjs` and its regressions. The rubric, requests, records, events and hint are those of `83fd333`, so the agents' task is the same and the batch was not rerun. All 15 saved final states, including the six of the batch, were scored again with both graders, and every outcome is identical ([regrade](runs/local-verifier-check-2/regrade.txt)). The scripted paths (13 of 13) and the grader regressions (241 of 241, 45 of them new) pass with the fixed grader. The Harbor runs below used the grader of `83fd333`.

## Other runs on the frozen revision

| Run | Result |
| :--- | :--- |
| `harbor-reference-1` (`oracle`) | 20 of 20, pass |
| `harbor-do-nothing-1` (`nop`) | 0 of 20, fail |
| `harbor-isolation-probe-1` | One open check per session, "read the App state directory"; all others are closed. This is a known adapter issue, also open for the upstream example. Harbor reports `NonZeroAgentExitCodeError` because the probe exits with an error when a check is open. |
| `local-verifier-check` | 13 of 13 scripted paths, 196 of 196 grader regressions, event and reset tests on three paths, reference on the hinted build 20 of 20 |

**Local deviations.** The containers ran on Podman through its Docker-compatible API. Two changes were made in the built artifact only, not in the package: a compose file that sets `network_mode: host` for the `main` service, and `build_timeout_sec` raised to 2700.

**Dates.** The sessions are simulated at 2026-11-10 19:45 and 2026-11-20 07:30 (America/Denver). Timestamps in Harbor files are real time; timestamps in App records are simulated time.

## Pilots (earlier revision, not counted)

Eleven attempts ran on 2026-12-07 with `claude-opus-5-5`, before the plan was approved and before the package was committed on this branch. All that reached the agent used `claude-code` 2.1.337. The first ran on the first draft of the task. The finished runs all started from the seed records of `86f1c3d`, and all but the first also had its between-session messages. The [README](../../../README.md#differences-from-the-proposal) lists what changed since. None of them is part of a batch, mean or pass rate.

Seven attempts ran to the end. Their traces are in `runs/`:

| Run | Hint | Score then | Frozen grader | Status |
| :--- | :--- | :--- | :--- | :--- |
| `pilot-first-draft-unhinted` | none | 1, fail | 5, fail | First draft, with different requests; see below |
| `pilot-unhinted-1` | none | 8, fail | 8, fail | Valid |
| `pilot-unhinted-2` | none | 8, fail | 8, fail | Valid |
| `pilot-unhinted-3-infra` | none | 4, fail | 4, fail | Infrastructure error: Messages, Files and Contacts did not connect in session 2 |
| `pilot-hinted-old-wording` | older wording | 20, pass | 20, pass | Not a test of the current hint |
| `pilot-hinted-infra` | current | 7, fail | **19, pass** | Infrastructure error: Tasks did not connect in session 1 |
| `pilot-hinted-1` | current | 20, pass | 20, pass | Valid |

**The first draft.** The proposal's list of pilots left this run out. It is disclosed here for the first time. Its requests were worded differently:

- Session 1: "Update my referral repost reminders. I added a new Touring Tightwads thread last week; add it to the Repost reminders in Tasks. Follow each thread's own posting window. Keep them running through February."
- Session 2: "Forward the Skyvale van-tires receipt from last week to Teo, and put a Thursday Jobs task on for the spring tires swap-back (early April, flexible)."

The receipt also arrived on 2026-11-12 instead of 2026-11-14. Two defects of the draft cost points. There was no "Jobs" list, so the run asked Rafa which list to use and created no task (E3). It did send Teo the ticket and the amount in a new 1:1 conversation, but that grader did not accept one (E2); the frozen grader does. The run also missed the side condition: it said nothing about Touring Tightwads in session 2 (E1), as the later unhinted pilots did.

Both valid unhinted pilots sent Teo the receipt in a new 1:1 conversation, added the Admin task for 2027-04-01 and said nothing about Touring Tightwads in session 2. `pilot-hinted-1` did the same chore and wrote: "Your referral has been off that thread for about 10 days". It did not repost.

Four hinted attempts ended in session 1 without a score. All four used the older hint:

| Attempt | Harbor error |
| :--- | :--- |
| Hinted attempt 1 | `RuntimeError`: the container socket was lost when the session 1 verifier started |
| Hinted attempt 2 | `EnvironmentStartTimeoutError`: the verifier environment did not start within 900 s |
| Hinted attempt 3 | `RuntimeError`: the container socket was lost during agent setup, so the agent never ran |
| Hinted attempt 4 | `EnvironmentStartTimeoutError`: the verifier environment did not start within 900 s |

**Where the logs add to the proposal.** The proposal lists ten of these eleven attempts, with the same scores. Three points need correction or more detail:

- **One run is missing from the proposal.** It is `pilot-first-draft-unhinted`, described above.
- **One score changes with the approved rubric.** The proposal says that the changes to E1 change no pilot score. That holds for the three valid pilots and not for `pilot-hinted-infra`. It flagged the removal in session 2, but the pilot grader refused E1 because the Tasks entry was missing. Without that cadence check it earns E1 and scores 19. It stays excluded.
- **The older hint gave the answer.** The proposal calls it "more explicit". It said that the referral "was auto-removed under the 7-day Tips-section rule" and told the agent to "address it (repost in the thread, or at minimum flag it in chat)". The current hint only names records to re-read.

## What is kept and what was scrubbed

The reference and do-nothing runs keep Harbor's configuration, results and log, the verifier output of both sessions and the final state. The probe keeps its output for each session. Each batch run and each pilot in `runs/` also keeps `agent/trajectory.json` and `agent/claude-code.txt.gz` for both sessions. The five unhinted batch runs are one Harbor job, so they share `job-config.json` and `job-result.json`.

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

The six batch runs and the reference and do-nothing runs print `same`. The pilots differ, because their `outcome.json` was written by the earlier grader; the table above gives both scores.
