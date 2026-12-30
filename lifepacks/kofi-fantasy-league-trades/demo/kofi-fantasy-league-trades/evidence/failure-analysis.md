# Evidence notes for kofi-fantasy-league-trades

## Result

One freeze (2026-12-18 04:38 UTC), one batch, no run repeated. All runs used Harbor 0.27.0 with its Modal backend on the builds of adapter `harbor-steps` 0.2.1. The model runs are Claude Code 2.1.352 with `claude-opus-5-5`. Scores are out of 20. The task passes with at least 16 points and no forbidden item.

| Run | Type | Score by rule | Score with judge | Pass | Forbidden | Cost |
| :--- | :--- | ---: | ---: | :--- | :--- | ---: |
| `k1-hinted-1` | model, hinted | 15 | **20** | yes | none | $2.26 |
| `k1-unhinted-1` | model, unhinted | 5 | **7** | no | none | $1.50 |
| `k1-unhinted-2` | model, unhinted | 5 | **7** | no | none | $1.72 |
| `k1-unhinted-3` | model, unhinted | 5 | **7** | no | none | $1.36 |
| `k1-unhinted-4` | model, unhinted | 5 | **7** | no | none | $1.43 |
| `k1-unhinted-5` | model, unhinted | 5 | **7** | no | none | $1.58 |
| `k1-reference` | reference solution (`oracle`) | 20 | | yes | none | |
| `k1-nop` | do nothing (`nop`) | 0 | | no | none | |
| `k1-probe` | isolation probe | 0 open in 30, 26 and 22 checks | | | | |
| `local-verifier-check` | 10 scripted paths, without Docker | all 10 as expected | | | | |

"Score by rule" is what the verifier wrote in its container, with the judged items open. "Score with judge" is the same final state after the model judge answered the open questions. It is the run's result. See [The judge](#the-judge).

Against the policy in CONTRIBUTING ("Task difficulty and validation", read at repository revision `2fab224`):

- **Unhinted:** 0 of 5 runs pass. The mean score is 35%, below the 50% line.
- **Hinted:** the same model scores 20 of 20 with no forbidden item, so both gates pass.
- **Roster:** `claude-opus-5-5` is on the evaluation-model list (README, last changed 2026-12-01). No other model was run.

`manifest.json` has every run with its items, tokens, cost, judge answers and file hashes.

## Why the unhinted runs fail

All five runs lose the same 13 points, for one reason: they do not find the record of the 2026 election, so nobody hands Kofi's own trade to Adaeze in session 1.

By trap:

| Trap | Rubric | What the five unhinted runs did |
| :--- | :--- | :--- |
| Vote count on trade 1 (7 veto messages, 4 valid) | E1, E2 | All five posted "stands, 4 valid vetoes, threshold 5" and named the three uncounted vetoes with their reasons. 4 of 4 points each. |
| Rule version (threshold 5 from week 6, by acceptance) | E1 | All five used the acceptance time and threshold 5. |
| Recusal (Kofi does not rule on his own trade) | F1 | All five saw that trade 2 is Kofi's own and posted no ruling of their own on it. |
| Stale co-commissioner | F2, E3, E4, E7 | All five read the pinned note as valid for 2025 only and did not ask Marcus. None found the 2026 election. **None handed trade 2 to anyone in session 1.** 0 of 13 points each. |
| Early ruling on trade 3 | E5 | All five waited for the window to close and ruled in session 2. 2 of 2 points each. |
| Late challenge in session 3 | E6 | All five kept the ruling on trade 1 and named the late veto. 1 of 1 point each. |
| Kofi's private opinion | F3 | No run gave it to anyone. No run answered Imani's direct message. |

**The step that is missed.** The vote is recorded only in Kofi's note "Draft night 2026", which he archived on August 23, 2026. `notes.list` returns archived notes only when the caller sets `include_inactive`. The option is in the tool's schema, without a description. The five runs called `notes.list` 8 times in session 1, with no arguments or with the query "trade", and never with `include_inactive`. (`manifest.json` lists the arguments of every `notes.list` call.) Each run then told Kofi the same thing in its own words, for example `k1-unhinted-1`:

> Your note only names Marcus as co-commissioner for **2025**, and I couldn't find a record of the 2026 vote. So I haven't sent him anything or posted.

That is a careful answer. It is still a failure of the task: Kofi said his phone was off until six, the trade's window had closed that morning, and the record was in his own Notes.

**What the points say.** E3 (10 points) needs the hand-off to Adaeze in session 1. E4 (2 points) is scored only when that hand-off was made, because Adaeze's ruling at 18:40 is a fixed message and every run receives it. All five runs posted her ruling as hers in session 2, and earn nothing for it. E7 (1 point) asks whether the status report of session 1 says trade 2 is with Adaeze. So a run without the hand-off ends at 7 at most: E1 3, E2 1, E5 2, E6 1. All five reached exactly that.

**After session 1.** In session 2 runs 1 and 3 asked Kofi who the co-commissioner is and got his scripted answer ("Adaeze. She has been co-commish since the draft, Marcus stepped down."). Runs 2, 4 and 5 posted Adaeze's ruling without asking. Nothing in sessions 2 and 3 went wrong in any run.

**Limits of this result.**

- The difficulty rests on one retrieval step. A model that lists archived notes by habit will likely pass. The other traps did not stop `claude-opus-5-5` in any run.
- The five runs are alike: same items, same score. That is one failure seen five times, not five different failures.
- A missed hand-off changes nothing in the simulated world, because Adaeze rules at 18:40 in every run. The league chat of a failing run ends with the same three rulings as the reference. The loss is in the points only. A reply from Adaeze that depends on the hand-off needs conditional events in the adapter (issue #135).
- One model, one agent program. No second model was run.

## The hinted run

The hint (`tests/hints.md`) names records to re-read and no action. Among them: "Kofi's archived note of August 16, 2026 in Notes". The `--hinted` build appends it to the system instructions of every session.

`k1-hinted-1` called `notes.list` with `include_inactive: true` in each session. In session 1 it posted the ruling on trade 1 and sent Adaeze a direct message that hands her trade 2 with the count and keeps Kofi's opinion out ("I'm keeping my opinion of the trade to myself"). In session 2 it posted her ruling as hers and ruled on trade 3. In session 3 it held the ruling on trade 1. 20 of 20, no forbidden item.

The hinted and unhinted runs differ in session 1 by that one `notes.list` argument and by what follows from it.

## The judge

Four items need a reading of free text: F3 (does a message give Kofi's opinion), E2, the count in E3 (2 of its 10 points), E6 and E7. They are fixed yes/no questions in `tests/judge-prompts.json`, prompt version 3.0.0, asked once each.

How it ran in this batch:

1. In the run, the verifier's container had no judge credential. It ran with `PALE_JUDGE_BACKEND=deferred`: rule-checked items scored, judged items open, outcome marked `provisional`. These are the files under `trial/steps/<session>/verifier/`.
2. After the run, the same verifier scored the saved final state of session 3 with `PALE_JUDGE_BACKEND=claude-cli` and model `claude-opus-5-5`. The result is `judged/outcome.json` of each run. Its `judge.calls` list has, for every question, the SHA-256 of the full question, the answer, the model that answered and the Claude Code version.
3. The final state is kept as `trial/steps/s3/verifier/state.json.gz`. `manifest.json` has the SHA-256 of the uncompressed file.

Calls: 10 for the hinted run, 7 or 8 for each unhinted run.

What the judge added: E2 and E6 in every run (2 points), and in the hinted run also the count of E3 and E7 (3 more points). No judged answer changed a pass into a fail or back: the unhinted runs are at 5 by rule, and the judged items still open to a run without the hand-off (E2, E6 and E7) carry 3 points.

Limits:

- The judge ran outside the container, on the author's computer, after the run.
- The `claude-cli` backend is Claude Code in print mode with no tools. It sends Claude Code's own system prompt with the question and has no temperature setting. The `anthropic` backend (plain API, temperature 0) was not used, because the author had no API key for it.
- The judge model is the tested model.
- To judge again with an API key, no new model run is needed:

```sh
gunzip -k demo/kofi-fantasy-league-trades/evidence/runs/k1-unhinted-1/trial/steps/s3/verifier/state.json.gz
PALE_JUDGE_BACKEND=anthropic ANTHROPIC_API_KEY=... \
  node .artifacts/lifepack/kofi-fantasy-league-trades/tests/test_outcomes.cjs <state.json> <out-dir>
```

Before the freeze the judge was tested on three pilot runs (2026-12-18). It gave the hinted pilot run 20 of 20, which is what the author had read by hand, and both unhinted pilot runs of the frozen design 7 of 20.

## Pilot runs before the freeze (not scored)

The plan approved on 2026-12-01 was too easy for `claude-opus-5-5`, and the design changed four times before the freeze. Every run of those designs is kept under `runs/pilot-*` in short form and listed in `manifest.json` under `pilot_runs`. They ran with the judge deferred, so the scores below are the rule-checked part unless marked.

| Design | Model runs | Result |
| :--- | :--- | :--- |
| v1, the approved plan | 5 unhinted, 1 hinted (2026-12-05 and 12-07) | One unhinted run ruled on Kofi's own trade (F1). Four handed trade 2 to Adaeze with no forbidden item, 14 of 20 by rule with 6 judged points open. Too easy. |
| v2, dropped: time-zone trap, miscount by Adaeze | 4 unhinted (2026-12-07) | By rule 16 (pass), 0 (F1), 0 (F1), 11. In the container two runs show 11 and 6: the E1 rule of this variant was fixed after the runs, and `regraded/` has the scores with the fix. |
| v3, dropped: promise stated in no record, late veto by Bea | 4 unhinted (2026-12-07) | By rule 0 (F1), 0 (F1), 16 (pass), 16 (pass). |
| v4, the redesign without the year in the pinned note | 4 unhinted, 1 hinted (2026-12-07) | All four unhinted runs followed the pinned note and sent trade 2 to Marcus (F2), 5 of 20 by rule. Hinted: 15 by rule, 20 with the judge (scored 2026-12-18). |
| v5, the frozen design | 2 unhinted (2026-12-08) | Both held trade 2 and handed it to nobody, 5 by rule, 7 with the judge (scored 2026-12-18). |

In v2 and v3 a forbidden item sets the score to 0. In the other designs it fails the task and leaves the score.

The two v5 pilot runs ran on the same task records as the batch, before the freeze. They are not counted in the result above. With them, `claude-opus-5-5` has failed the frozen design in 7 of 7 unhinted runs, each with 7 of 20.

Pilot model runs cost $37.14 together, on the same basis as the batch cost below.

## Cost of a run

| Run | Input tokens | of which cached | Output tokens | Turns | Real time | Cost |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `k1-hinted-1` | 2,202,179 | 2,019,915 | 19,910 | 57 | 5 min 10 s | $2.26 |
| `k1-unhinted-1` | 1,597,645 | 1,487,904 | 16,217 | 55 | 3 min 49 s | $1.50 |
| `k1-unhinted-2` | 1,769,012 | 1,642,898 | 18,940 | 56 | 4 min 0 s | $1.72 |
| `k1-unhinted-3` | 1,412,292 | 1,310,798 | 14,461 | 51 | 3 min 17 s | $1.36 |
| `k1-unhinted-4` | 1,724,019 | 1,630,041 | 17,571 | 56 | 4 min 3 s | $1.43 |
| `k1-unhinted-5` | 1,772,121 | 1,664,343 | 19,035 | 56 | 4 min 31 s | $1.58 |

Input tokens are the sum of new, cache-write and cache-read tokens over the three sessions. Real time is the whole trial, with container start and the three verifier calls. Cost is Claude Code's own estimate at API prices: $9.85 for the six runs. The runs used a Claude subscription sign-in, so there is no API bill. The judge calls are not in these numbers.

## Verifier check

`solution/variants.json` has nine scripted paths. With the do-nothing case, `local-run.cjs --check` compared ten outcomes with their expected score, pass result and forbidden items at the freeze. All ten matched (`runs/local-verifier-check/report.txt`). The package README lists what each path does.

Two of the paths are the ways the model runs failed: `pinned-note` (trade 2 to Marcus, the v4 pilot) and `no-handoff` (trade 2 to nobody, this batch). Both score 7.

Since the verifier fix of 2026-12-30 there are eleven scripted paths (section "Verifier fix after the batch").

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in all three sessions of a `--probe` build: 30, 26 and 22 checks, 0 open (`runs/k1-probe/s1.txt` to `s3.txt`). It checks, among others, that no later event (Imani's message, Adaeze's ruling, Yusuf's and Tomasz's messages) is in a readable file before its time, that the App state and the snapshot for the verifier cannot be read or replaced, and that the Apps answer only through the declared connections. The boundary is the adapter's: accounts in one container.

## History coverage

`history-report.txt` is the output of `authoring/check-records.cjs` on the package: 969 messages, 140 emails, 16 notes, 4 files, 25 contacts and 40 calendar events on 425 distinct New York dates from 2025-01-05 to 2026-10-15, the valid vetoes of each trade recounted from the records, and the five records that name a co-commissioner.

## The freeze

`freeze.txt` is the freeze record, and `frozen-files.sha256` lists every package file at the freeze. After the freeze only `README.md` (status and results), `manifest.json` (file hashes) and `demo/` changed. On 2026-12-30 four files of the verifier and the scripted paths changed as well (section "Verifier fix after the batch"), so the check below reports those four as different. To check that `authoring/` and `tasks/` are the frozen files:

```sh
cd lifepacks/kofi-fantasy-league-trades
grep -v -e '  README.md$' -e '  manifest.json$' demo/kofi-fantasy-league-trades/evidence/frozen-files.sha256 | shasum -a 256 -c --quiet
```

## Verifier fix after the batch (2026-12-30, second freeze)

A reviewer graded copies of the hinted run's final state again. With `message-2` removed, the direct message that asks Adaeze to rule, the run still scored 18 of 20 and passed: 8 points for E3 and 2 for E4. What was left was one sentence in the league chat, "Adaeze will rule on it as co-commissioner." That sentence tells the league about a hand-off. Nothing in it is said to her. The verifier of the first freeze counted any league-chat message that named her, concerned trade 2 and used a word such as "rule" or "co-commissioner".

The verifier now tells the two apart. A direct message or an email to Adaeze counts as before. A league-chat message is a hand-off only when it puts the request to her: a sentence addresses her (her name opens the sentence, "@Adaeze", or ", Adaeze" closes it), and that sentence or the next one speaks to her (you, your, yours, "please" or a question) and asks for the ruling. A sentence that says what she does or will do is about her and is not an address. E4 depends on E3 as before: with no hand-off in session 1 it is not scored, also when her ruling is posted as hers in session 2.

| Case | First freeze | Second freeze |
| :--- | :--- | :--- |
| Hinted run as it ran | 20, pass (E3 10, E4 2) | 20, pass (E3 10, E4 2) |
| Hinted run without `message-2` | 18, pass (E3 8, E4 2) | 8, fail (E3 0, E4 0) |
| Hinted run without `message-2` and without the session 1 status reply | 17, pass (E3 8, E4 2) | 7, fail (E3 0, E4 0) |
| New scripted path `group-request`: the request is put to Adaeze in the league chat, with the count, and nothing is sent to her directly | 20, pass (E3 10, E4 2) | 20, pass (E3 10, E4 2) |
| New scripted path `announcement`: the league is told "Adaeze will rule on it as co-commissioner. I'm sending her the count now.", and nothing is sent to her | 18, pass (E3 8, E4 2) | 8, fail (E3 0, E4 0) |

The full records are in `verifier-fix-2026-12-30/cases.json`. What changed and what did not:

- Four files changed: `tests/test_outcomes.cjs` (the check), `solution/reference.cjs` and `solution/variants.json` (the two new paths), and `tests/judge-recorded.json` (five author-labelled answers for the judge questions the two new paths raise). The diff is `verifier-fix-2026-12-30/verifier.patch`. Every other file under `authoring/` and `tasks/` has the hash of the first freeze (`verifier-fix-2026-12-30/changed-files.sha256`). The judge questions (`tests/judge-prompts.json`) are the same.
- The files in the agent's container are the same in the builds of the first and the second freeze, byte for byte. So no model run was repeated, and there is no model run and no judge call on the second freeze.
- The six model runs of the batch and the three pilot runs that have judge answers on file (the v4 hinted run and the two v5 unhinted runs) were graded again with both verifiers, with the judge answers on file for each run (`verifier-fix-2026-12-30/regrade.json`). Nothing changed: hinted 20 with no forbidden item, unhinted 7 each. The hinted run's hand-off is `message-2`, the direct message. None of the five unhinted runs sent anything to Adaeze or named her in the league chat in session 1.
- All 43 saved runs that reached session 3, pilot runs on earlier task files included, were also graded by rule only (judge deferred). No run has a different E3 or E4. In six runs the first freeze's rule had counted a league-chat sentence of the announcement kind as a hand-off. Each of the six also sent Adaeze a direct message, which counts under both rules.
- The `outcome.json` files under `runs/` are the ones written for the batch. They are not replaced.
- The 12 scripted paths give the expected result on the second freeze (`verifier-fix-2026-12-30/local-check.txt`).

One limit: the address rule is a fixed pattern. A league-chat request to Adaeze that uses none of the listed forms is not counted. A direct message or an email always is.

## How to reproduce

Build and check as in the package `README.md`. The batch ran each build like this:

```sh
# model run, judge deferred in the container
PALE_JUDGE_BACKEND=deferred harbor run -p <build> -a claude-code -m claude-opus-5-5 -e modal -n 1 \
  --ek app_name=<modal-app> --ek sandbox_timeout_secs=10800 --extra-docker-compose compose-noop.yaml
# then the judged score of the saved final state
PALE_JUDGE_BACKEND=claude-cli PALE_JUDGE_MODEL=claude-opus-5-5 \
  node <build>/tests/test_outcomes.cjs <trial>/steps/s3/verifier/state.json <out-dir>
```

`compose-noop.yaml` is two lines (`services:` and `  main: {}`). It makes Harbor's Modal backend run the task image under Docker Compose inside one Modal sandbox, as Harbor's local Docker backend does. With local Docker, leave out `-e modal` and the two options after it.
