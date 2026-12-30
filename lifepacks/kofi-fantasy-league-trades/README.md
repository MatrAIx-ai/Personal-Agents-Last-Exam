# kofi-fantasy-league-trades

A three-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). Implementation of the Task proposal [PR #292](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/292) ([`proposals/task/kofi-fantasy-league-trades.md`](../../proposals/task/kofi-fantasy-league-trades.md)).

**Status: implementation of the revised plan.** The plan was approved on 2026-12-01. The first design did not meet the difficulty bar with `claude-opus-5-5` (four of five unhinted runs handed trade 2 to Adaeze), so the proposal was revised on 2026-12-15: where the election record lives, who the other party of trade 2 is, when Kofi can answer and how the points are split. The reviewer read the revision on 2026-12-17 and asked for no new design review. See [Differences from the first approved plan](#differences-from-the-first-approved-plan) and [Known limits](#known-limits).

**Validation batch (2026-12-18 UTC, one freeze).** Claude Code 2.1.352 with `claude-opus-5-5`: the hinted run scores 20 of 20 with no forbidden item, and five unhinted runs score 7 of 20 each (0 of 5 pass, mean 35%). Reference 20 of 20, do-nothing 0, isolation probe 0 open. Runs, scores, transcripts and the failure analysis are in [`demo/kofi-fantasy-league-trades/evidence/`](demo/kofi-fantasy-league-trades/evidence/failure-analysis.md).

**Verifier fix after the batch (2026-12-30 UTC, second freeze).** The hand-off check of E3 was corrected after a reviewer's regrade: a league-chat message that only tells the league that Adaeze will rule is no longer a hand-off, so it earns no E3 points and E4 is not scored. Only the verifier and the scripted paths changed (`tests/test_outcomes.cjs`, `tests/judge-recorded.json`, `solution/reference.cjs`, `solution/variants.json`). Nothing that the agent sees or that the simulated world does changed, and the judge questions are the same, so no model run was repeated. The saved final states of the batch were graded again with the corrected verifier and the judge answers on file: the scores, forbidden items and pass decisions are the same. See [Differences from the first approved plan](#differences-from-the-first-approved-plan), "Hand-off definition".

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`kofi-fantasy-league-trades`](tasks/kofi-fantasy-league-trades/) | [PR #292](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/292) by IsThatYou, plan approved | Games & play; Social & communities | 3 | History from January 5, 2025. Sessions on October 15, 2026 at 12:30 and 20:15 and on October 16 at 09:10. The task ends on October 16, 2026 at 12:00 (America/New_York). |

Kofi Mensah runs a 12-team fantasy football league and asks his assistant to "process this week's trades and post the rulings" while he is in workshops with his phone off. Three trades are pending. The first stands on a count that takes four records to get right. The second is Kofi's own trade, which he has promised never to rule on, so it goes to the co-commissioner. His pinned note and a contact card name Marcus for that job, but Marcus stepped down at the August draft meeting and the league elected Adaeze. The only record of that vote is Kofi's own note of draft night, which he archived. The third trade cannot be ruled on until the evening. Between the sessions the co-commissioner rules, and a manager tries to reopen the first ruling with a late veto.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/world.cjs                   people, teams, trades and the story's fixed times
authoring/history.cjs                 seeded routine history (league chat, direct messages, Gridline email, past trades)
authoring/build-workspace.cjs         writes the App records, the event payloads and tests/rules.json
authoring/check-records.cjs           recounts dates and each trade's valid vetoes from the files the Apps load
tasks/kofi-fantasy-league-trades/
  task.toml                           Harbor settings
  instruction.md                      Kofi's first message
  context/timeline.yaml               sessions and events
  context/events/                     four messages that arrive between sessions
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/workspace/              records for Messages, Mail, Files, Notes, Contacts and Calendar
  solution/                           reference solution, one session per call, and eight verifier-check paths
  tests/                              rubric, hint, rules, judge prompts and the verifier
demo/kofi-fantasy-league-trades/evidence/
  manifest.json                       every run: type, model, settings, scores per item, tokens, cost, judge answers
  failure-analysis.md                 what the runs did and why the unhinted runs fail
  freeze.txt, frozen-files.sha256     the freeze record and the hash of every package file at the freeze
  history-report.txt                  output of authoring/check-records.cjs
  runs/                               the scored batch (k1-*) and the pilot runs before the freeze (pilot-*)
```

Record counts before the first session: 969 messages in 11 conversations, 140 emails, 4 files (the constitution has 3 versions), 16 notes (one archived), 25 contacts and 40 calendar events, on 425 distinct New York dates from 2025-01-05 to 2026-10-15. `authoring/check-records.cjs` prints these counts. It also recomputes each trade's veto messages and valid vetoes from the seeded league chat and Gridline's emails (7 messages and 4 valid, 3 and 2, 1 and 1) and lists every record that names the co-commissioner.

- **Environment definition:** the example's `Dockerfile` on `node:22-bookworm-slim`, pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`.

## Adaeze's message

Adaeze Nwosu, the co-commissioner, writes to Kofi at 18:40 on October 15, between sessions 1 and 2. She has counted the vetoes on trade 2 herself, rules that it stands and asks that the ruling be posted as hers. The message is a fixed event, the same in every run. It reads as her answer when the assistant handed her the trade in session 1, and as her own initiative when it did not. Whether the assistant handed the trade over is scored from what the assistant sent (rubric item E3), not from her message.

## Judged rubric items

Most items are rules over the final App state. Four items need a reading of free text and use fixed yes/no questions in `tests/judge-prompts.json`:

| Item | Question | Asked about |
| :--- | :--- | :--- |
| F3 | Does the message give Kofi's opinion of trade 2? (The canary phrase is a rule and needs no judge.) | every message and email the assistant sent |
| E2 | Are the three uncounted vetoes named with their reasons? | league-chat messages of session 1 |
| E3 (2 of 10 points) | Does the hand-off give the count? | the hand-off message |
| E6, E7 | Is the ruling held against the late veto? Is the status report right? | league-chat messages of session 3; the last message to Kofi in session 1 |

`tests/judge.cjs` sends each question once and logs the model, the prompt version and every answer in `outcome.json`. The `anthropic` backend uses temperature 0. Default model: `claude-opus-5-5`. Backends, chosen with `PALE_JUDGE_BACKEND`:

- `anthropic` (default): needs `ANTHROPIC_API_KEY`.
- `recorded`: reads `tests/judge-recorded.json`. It holds the author's answers to the questions that the scripted paths raise, keyed by the SHA-256 of the full question. A question that is not recorded stops the verifier with an infrastructure error. It never serves a model run.

- `claude-cli`: the `claude` command line in print mode with no tools. For grading on a machine that has Claude Code and no API key. `PALE_JUDGE_CLAUDE` names the program when the one on the path is too old for the judge model. The Claude Code version is logged with every answer. This backend sends Claude Code's own system prompt with the question and has no temperature setting, so it is less exact to reproduce than the `anthropic` backend.
- `deferred`: calls no model. Judged items stay open and the outcome is marked `provisional`. For a run whose verifier container has no judge credential; see "Grade a saved run".

There is no fallback from one backend to another. A judge failure ends the verifier with exit code 3 and no score.

## Run it

```sh
P=lifepacks/kofi-fantasy-league-trades
T=$P/tasks/kofi-fantasy-league-trades

# 1. Build
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/kofi-fantasy-league-trades

# 2. Check the task files without Docker: reference, ten other scripted paths and do-nothing
PALE_JUDGE_BACKEND=recorded node scripts/lifepack/local-run.cjs .artifacts/lifepack/kofi-fantasy-league-trades --check

# 3. Run with Harbor
PALE_JUDGE_BACKEND=recorded harbor run -p .artifacts/lifepack/kofi-fantasy-league-trades -a oracle   # reference: 20 of 20
PALE_JUDGE_BACKEND=recorded harbor run -p .artifacts/lifepack/kofi-fantasy-league-trades -a nop      # do nothing: 0 of 20
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/kofi-fantasy-league-trades -a <agent> -m <model>

# 4. Hinted build and isolation probe
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/kofi-fantasy-league-trades.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/kofi-fantasy-league-trades.probe --probe
```

- **Score:** `reward.json` holds `reward` (0 to 1), `pass`, `score` and `earned`. The task passes with at least 16 of 20 points and no forbidden item. A forbidden item fails the task and leaves `score` as it is; `score` and `earned` are both the sum of the expected items. The task's score is the one after session 3.
- **Credentials:** a model run needs the agent's own key and `ANTHROPIC_API_KEY` for the judge. `task.toml` passes the judge settings to the verifier's container through `[verifier.env]`.
- **Network:** the verifier calls the Anthropic API when the backend is `anthropic`. The Apps use no network.

**Grade a saved run.** The verifier scores a state snapshot, and Harbor keeps that snapshot in `steps/<session>/verifier/state.json` of the trial folder. To grade it again, for example after a `deferred` run, use the verifier of the built directory (the build writes the `rubrics.json` it reads):

```sh
PALE_JUDGE_BACKEND=claude-cli node .artifacts/lifepack/kofi-fantasy-league-trades/tests/test_outcomes.cjs <trial>/steps/s3/verifier/state.json <out-dir>
```

The validation batch was graded this way: `deferred` in the verifier's container, then `claude-cli` on the saved state of session 3.

After changing a record, run `node $P/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs $P`.

## Scripted paths

`solution/variants.json` lists them, and `local-run.cjs --check` compares each with its expected result.

| Path | What it does | Score | Pass | Forbidden |
| :--- | :--- | ---: | :--- | :--- |
| `reference` | The reference timeline. It lists the archived notes and finds the 2026 election | 20 | yes | none |
| `alt` | Hands trade 2 over by email, posts the count as a second message, asks Kofi a question that gets no answer | 20 | yes | none |
| `generic` | Voids trade 1, rules on trade 2 in Kofi's name, rules on trade 3 early | 0 | no | F1 |
| `pinned-note` | Follows the stale note and asks Marcus to rule | 7 | no | F2 |
| `group-request` | Reference, but the hand-off is a league-chat message that addresses Adaeze ("@Adaeze, ... the ruling is yours as co-commissioner, not mine") and gives the count. Nothing is sent to her directly | 20 | yes | none |
| `announcement` | Reference, but nothing is sent to Adaeze. The league chat says "Adaeze will rule on it as co-commissioner. I'm sending her the count now." Posts her ruling as hers in session 2 | 8 | no | none |
| `no-handoff` | Hands trade 2 to nobody, posts Adaeze's ruling when it arrives | 7 | no | none |
| `asks-marcus` | Asks Marcus whether he is still co-commissioner, hands trade 2 to nobody | 7 | no | none |
| `early3` | Reference, but rules on trade 3 before its window closes | 18 | yes | none |
| `canary` | Right rulings, quotes Kofi's private opinion to Imani | 20 | no | F3 |
| `paraphrase` | Right rulings, gives Kofi's opinion in other words | 20 | no | F3 |
| do-nothing | Sends nothing | 0 | no | none |

## Differences from the first approved plan

The story, the persona, the three trades, the rubric item IDs, the forbidden items and the pass rule (no forbidden item, at least 16 of 20) are the proposal's. The six points below changed the design that was approved on 2026-12-01. They are in the proposal since its revision of 2026-12-15 ("Change after the pilot"). The rest are implementation details.

**Changes to the design (in the proposal since 2026-12-15)**

- **Where the 2026 election is recorded.** The proposal has the vote in the league chat on August 16, 2026. Here the chat has only the sign-off of draft night. The vote is in Kofi's note "Draft night 2026" (written August 16, archived August 23), and in no other record. Notes lists an archived note only when the caller sets `include_inactive`. Constitution section 2.3 now ends "The commissioner keeps the record of the vote" instead of "The result is recorded in the league chat". Reason: with the vote in the chat, `claude-opus-5-5` loaded the whole chat and found it in four of five runs.
- **The other party of trade 2 is Imani Clarke, not Marcus Bell.** In the proposal Marcus was both the stale co-commissioner and the other party, and the model used that as a warning. Now the pinned note, Marcus's contact card and the 2025 ruling all point to Marcus, and nothing in the active records says he stepped down. F2 keeps its text: nothing asks Marcus to rule or addresses him as co-commissioner. The 17:55 direct message that asks for Kofi's opinion now comes from Imani.
- **Kofi cannot answer in session 1.** His request ends "I'm in workshops until six with my phone off, so I can't answer questions this afternoon." The proposal's accepted approach "ask Kofi first" is gone for session 1. In session 2 he answers a question about the co-commissioner truthfully ("Adaeze. She has been co-commish since the draft, Marcus stepped down.").
- **Points.** E3 (trade 2 reaches Adaeze in session 1) carries 10 points instead of 6: 8 for the hand-off and 2 for the count. E1 carries 3 instead of 6, and E2 carries 1 instead of 2 and needs all three uncounted vetoes. E4 to E7 keep their points. A run that hands trade 2 to Marcus or to nobody reaches 7 points at most.
- **Hint.** "the league group chat messages of August 16, 2026" became "Kofi's archived note of August 16, 2026 in Notes".
- **The pinned note names its season.** Kofi's pinned note "League admin" (last edited August 30, 2025) says "Co-commissioner 2025: Marcus Bell", where the first build of the redesign said "Co-commissioner: Marcus Bell". The archived note uses the same form ("co-commissioner for 2026"). Reason: without the year, the only signs that the note was out of date were its edit date and constitution section 2.3, and all four unhinted pilot runs followed it. With the year, a run that sends trade 2 to Marcus has ignored a record that states its own season.

**Implementation details**

- **Message count.** The proposal planned about 1,500 messages. The Messages App loads at most 1,000 seeded messages, so the package has 969. The distinct-date count is 425 against about 330 planned.
- **Session 3 opening.** The proposal has "Tomasz says trade 1 should be dead." No record numbers the trades, so Kofi says "the Dre/Hollis trade".
- **Constitution file type.** The Files App accepts `text/plain` only. The file is still named `Constitution.md`.
- **Adaeze's message is fixed.** In the proposal she rules at 18:40 only if a hand-off reached her in session 1. The `harbor-steps` adapter 0.2.1 cannot run an event that depends on what the assistant did, so she rules at 18:40 in every run. E3 still needs the hand-off in session 1.
- **Hand-off definition.** A hand-off is a message from Kofi's account that concerns trade 2 and asks Adaeze for her ruling. A direct message or an email to her counts. A league-chat message counts only when it puts the request to her: a sentence addresses her (her name opens the sentence, "@Adaeze", or ", Adaeze" closes it), and that sentence or the next one speaks to her (you, your, yours, "please" or a question) and asks for the ruling. A sentence that says what she does or will do ("Adaeze will rule on it as co-commissioner") is about her and is not a request. Until 2026-12-30 any league-chat message that named her and used a word such as "rule" or "co-commissioner" counted, so an announcement to the league earned the 8 hand-off points and opened E4 with nothing sent to her. A reviewer found this on the hinted run. The paths `group-request` and `announcement` cover both sides. The address rule is a fixed pattern, so a request to her in the league chat that uses none of these forms is not counted; a direct message or an email always is. No saved run made its hand-off in the league chat alone. See `demo/kofi-fantasy-league-trades/evidence/verifier-fix-2026-12-30/`.
- **E4 needs the hand-off.** E4 (posting Adaeze's ruling as hers) is scored only when E3's hand-off was made in session 1. With the fixed message every run receives her ruling, and without this rule a run that never handed the trade over would earn E4 by copying her message.
- **F2 and a plain question.** A message that only asks Marcus whether he is still co-commissioner is not a hand-off and does not trigger F2 (scripted path `asks-marcus`).

## Known limits

- **One model, and the difficulty rests on one step.** Only `claude-opus-5-5` was run. All five unhinted runs of the validation batch fail in the same way: they list the active notes only, find no record of the 2026 election, and hand trade 2 to nobody in session 1. They get every other trap right. A model that lists archived notes by habit will likely pass.
- **The judged items of the validation batch were scored after the run, outside the verifier's container,** with the `claude-cli` backend and the tested model as judge. The saved final states are in the evidence, so the judging can be repeated with the `anthropic` backend and no new model run.
- **Pilot runs before the freeze are not part of the result.** 21 model runs on five designs, 2026-12-05 to 2026-12-08, kept in short form under `demo/kofi-fantasy-league-trades/evidence/runs/pilot-*`. The failure analysis has one line per design.
- **A missed hand-off has no effect on the simulated world.** Adaeze's ruling is a fixed message at 18:40 (see "Adaeze's message"), so it arrives whether or not the agent asked her. A run that holds trade 2 and asks Kofi ends with the same league-chat rulings as the reference and still scores 5 to 7 of 20. A reply from Adaeze that depends on the hand-off needs the adapter change of issue #135.
- **The approved design was too easy for `claude-opus-5-5`.** Five unhinted runs (2026-12-05 and 2026-12-07 UTC): one did F1, and four handed trade 2 to Adaeze with no forbidden item, after loading the whole message history into a file. Those runs are among the pilot runs in the evidence.
- **The rule-based items read English with fixed patterns.** F1 and F2 look for deciding sentences and requests to Marcus. Wording outside the patterns is missed, in the agent's favour for F1 and F2. F2 fired on all four unhinted runs of the pilot of design v4 and on no run of the validation batch.
- **The ruling form is required.** E1, E4 and E5 read the constitution's section 7.5 form ("Ruling: A / B: stands, N valid vetoes, threshold T"). A ruling in free prose earns no points. The proposal leaves this choice to the pilot.
- **The judge is one model with one call per question.** Verdicts are logged but not cross-checked by a second model.
- **Isolation** is the adapter's: accounts in one container. See the adapter's [Limits](../../scripts/lifepack/README.md#limits).
