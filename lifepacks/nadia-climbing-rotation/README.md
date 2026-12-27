# nadia-climbing-rotation (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), built for the plan in
[#635](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/635),
[`proposals/task/nadia-climbing-rotation.md`](../../proposals/task/nadia-climbing-rotation.md). It runs with Harbor through
the experimental adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

| Task | Domain | Sessions | Simulated time |
| :--- | :--- | :--- | :--- |
| [`nadia-climbing-rotation`](tasks/nadia-climbing-rotation/) | Fitness & wellbeing, Work & business, Social & communities | 2 | History from January 2, 2025. Sessions on December 6 and December 8, 2026 (America/New_York). |

Estimated total tokens, from Section 6 of the proposal: 0.6M–1.6M input tokens per complete scenario (both sessions),
mostly cached, plus 10K–25K output tokens. The estimate covers the system instructions, the tool lists of the four App
servers and the chat on every request, tool results and the agent's output; grading, judge calls and separately billed
reasoning are excluded. Measured in the four feasibility runs kept in the evidence: 0.52M–1.53M input tokens, 90–96% of
them cache reads, and 3.9K–9.8K output tokens.

**Status:** the task world, the rubric and verifier, the judge (live with a usable `GEMINI_API_KEY`, the fixed answer key
without one), the reference solution and its 32 scripted paths, the package manifest and the first evidence are built,
following the proposal as it stands in this branch (with E2 reading the calendar at the end of session 1 after the first
review, and calendar titles that name Jo but no climbing going to the judge after the second). `local-run --check`
passes all 33 cases with the proposal's scores. **The design was changed on December 23, 2026**, after two of the three unhinted
pilot runs on the first design had passed: the swap now stands in an archived note instead of two emails
(`authoring/DEVIATIONS.md`, items 24 to 29). In the probe of the changed package 16 of 16 unhinted runs of
`claude-opus-5-5` failed with 0 of 20, and the four hinted runs with the present hint scored 20 of 20. Two hinted runs
with an earlier hint scored 4 (see Evidence). No official run has been made; the change waits for review.

## The task

Nadia Brennan, an inpatient pharmacist in Pittsburgh (fiction), asks on Sunday, December 6, 2026 for her climbing nights
with Jo for the next three weeks, "two a week like usual", on her calendar and texted to Jo. Her "Climbing w/ Jo" series
says Tuesday and Thursday, and her recent visits alternate Mon/Wed and Tue/Thu with her weekly evening closes. A group swap,
approved in a phone call on November 20 that only an archived note records, flips her weeks from December 7, so the right nights are December 7, 9, 15, 17, 21 and 23. On
December 7 Ledgeline emails that it closes early on Wednesday, December 9 for a wall reset; on December 8 Nadia asks to
fix it, and the only free night left that week is Friday, December 11, the night Jo offered on October 29.

## What is in the package

```text
manifest.json                   package manifest: dependency locks and the sha256 of every file
authoring/history.txt           ordinary Messages history, one dated exchange per line
authoring/mail.txt              hand-written Mail history (family, appointments, newsletters, notices)
authoring/calendar.txt          hand-written one-off Calendar events
authoring/notes.txt             ordinary notes
authoring/build-workspace.cjs   writes every App record, the event, meta.json and tests/rules.json, and runs the authoring checks
authoring/judge-cases.json      calibration cases for the judge question, with hand-written answers
authoring/judge-check.cjs       checks the extractor and the fixed key against the cases; fills the key; live calibration
authoring/check-grader.cjs      unit checks of the grader on synthetic states (moves by value, message versions, ...)
authoring/check-judge-mode.cjs  checks that GEMINI_API_KEY alone picks the judge's source (fixed key offline, live with a key)
authoring/check-rebuild.cjs     replays the Calendar audit rows of every scripted path and compares them with the records
authoring/history-coverage.cjs  counts the distinct dates of the history before session 1 (docs/submission-evidence.md)
authoring/DEVIATIONS.md         where the build or the runs fix a reading of the plan, or leave it
tasks/nadia-climbing-rotation/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Mail, Calendar, Messages, Notes, Contacts (node:22-bookworm-slim, pinned by digest)
  tests/test.sh                 verifier entry point (verbatim from the example)
  tests/test_outcomes.cjs       the grader, in place of the conventional test_outcomes.py; tests/test.sh calls it
  tests/dates.cjs               the date extractor
  tests/judge.cjs               the judge: gemini-4-carbon (Gemini API) with a usable key, else only the fixed key
  tests/judge-prompts.json      the judge question, facts and answer key, versioned (1.0.1)
  tests/judge-key.json          fixed answers for the 28 judge requests the scripted paths produce
  tests/rubrics.yaml            items, points, pass rule and judge settings (the adapter turns it into rubrics.json)
  tests/rules.json              facts the grader needs, generated by build-workspace.cjs
  tests/hints.md                the hint, verbatim from the proposal (never copied into a build)
  solution/solve.sh, solution/reference.cjs, solution/variants.json
demo/nadia-climbing-rotation/evidence/   run manifest, kept runs, calibration and history reports, failure-analysis.md
```

## Commands (from the repository root)

Tested with Node.js 22.17.0, Harbor 0.27.0, the `harbor-steps` adapter 0.2.1 and Docker 28.3.3 on Linux x86_64; the
model runs used Claude Code 2.1.353 with `claude-opus-5-5`. The task is MCP-only: there is no GUI workflow and so no
screenshots.

```sh
PKG=lifepacks/nadia-climbing-rotation; ID=nadia-climbing-rotation
node $PKG/authoring/build-workspace.cjs           # records + rules.json; stops on any failed check, prints a search table
node $PKG/authoring/check-grader.cjs              # 39 grader checks on synthetic states
node $PKG/authoring/judge-check.cjs               # offline: extractor and fixed key against the 57 calibration cases
node $PKG/authoring/check-judge-mode.cjs          # 4 checks: fixed key without a usable key, live (mocked fetch) with one
node $PKG/authoring/history-coverage.cjs          # distinct dates of the history before session 1
node scripts/lifepack/manifest.cjs $PKG && node scripts/lifepack/manifest.cjs $PKG --check
node scripts/lifepack/to-harbor.cjs $PKG/tasks/$ID --out .artifacts/lifepack/$ID --force
node scripts/lifepack/to-harbor.cjs $PKG/tasks/$ID --out .artifacts/lifepack/$ID.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs $PKG/tasks/$ID --out .artifacts/lifepack/$ID.probe --probe --force
env -u GEMINI_API_KEY node scripts/lifepack/local-run.cjs .artifacts/lifepack/$ID --check     # 33 cases, about 5 minutes
node $PKG/authoring/check-rebuild.cjs .artifacts/lifepack/$ID     # the calendar replay matches the records after each session
# Harbor ([verifier.env] declares GEMINI_API_KEY; "unused" counts as no key, so the verifier answers from the fixed key):
GEMINI_API_KEY=unused harbor run -p .artifacts/lifepack/$ID -a oracle --jobs-dir .artifacts/harbor --job-name $ID-oracle -y
GEMINI_API_KEY=unused harbor run -p .artifacts/lifepack/$ID -a nop --jobs-dir .artifacts/harbor --job-name $ID-nop -y
GEMINI_API_KEY=unused harbor run -p .artifacts/lifepack/$ID.probe -a oracle --jobs-dir .artifacts/harbor --job-name $ID-probe -y
GEMINI_API_KEY=unused harbor run -p .artifacts/lifepack/$ID.hinted -a oracle --jobs-dir .artifacts/harbor --job-name $ID-hinted -y
# A model run (live judge). The agent's credential is CLAUDE_CODE_OAUTH_TOKEN or ANTHROPIC_API_KEY:
GEMINI_API_KEY=... CLAUDE_CODE_OAUTH_TOKEN=... harbor run -p .artifacts/lifepack/$ID -a claude-code -m claude-opus-5-5 \
  --ak version=2.1.353 --ae MAX_MCP_OUTPUT_TOKENS=150000 -y
GEMINI_API_KEY=... node $PKG/authoring/judge-check.cjs --live <out.json>     # live calibration: 57 cases, three votes each
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing
  carries over between trials. Inside a trial, App state carries over from session 1 to session 2; the reset email is
  delivered before session 2 opens.
- **Score:** Harbor reads `reward.json` in `steps/<session>/verifier/`: `reward` is the normalized rubric score and `pass`
  the full-task result; each item's points are there too, and `outcome.json` holds the evidence. Only the result after
  `s2` counts (`multi_step_reward_strategy = "final"`).
- **Hinted runs:** `--hinted` adds the text of `tests/hints.md` after the system instructions of every session. The hint
  file is never copied into the container.
- **Credentials:** `GEMINI_API_KEY` for the judge, passed to the verifier through `[verifier.env]` (`unused` for offline
  runs), and the agent's own key, for example `CLAUDE_CODE_OAUTH_TOKEN` or `ANTHROPIC_API_KEY` for Harbor's `claude-code`
  agent.
- **Network:** the image build downloads the base image and a few Debian packages. The Apps and the scripted user
  replies use no network. The verifier
  reaches `generativelanguage.googleapis.com` only when it has a usable `GEMINI_API_KEY`, and then for every judge
  question; with no usable key it sends nothing. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session, each a fresh conversation (session 1 stays readable through
  `chat.history`). The agent runs as the account `agent`, not as root; the verifier runs in a container of its own.
- **After changing a record:** run `build-workspace.cjs`, then `manifest.cjs` to refresh the file hashes, then rebuild.
  If the change touches the judge settings, prompts or anything the scripted paths send, rebuild the key (below).

## Scoring

Rubric items, points and the pass rule are the proposal's (Section 5): F1 (a climbing night on a closing evening, in any
version of any message to Jo or in a touched calendar event) and F2 (a seeded non-climbing event changed) are forbidden;
E1 (8, Jo gets the right six nights), E2 (4, the six nights on the calendar), E3 (4, week 1 repaired after the reset) and
E4 (4, Jo told about the move); pass at 17 of 20 with no forbidden item. `rubrics.yaml` restates each item and the Terms.

Everything is read from App records, never from what the agent tells Nadia:

- **Calendar.** A *touched* event is one the agent created, or one a committed `calendar.update` moved by value: the
  grader replays Core's audit rows in order and reads each update's patch from its receipt, so a patch that repeats an
  event's start and end (in any UTC offset) is not a move. E2 reads the calendar at the end of session 1: the same replay,
  stopped at the first row of session 2, applied to the seed with titles and cancellations. On the snapshot after
  each session the full replay must match the Calendar records (`rebuild=ok` in the verifier line), which
  `authoring/check-rebuild.cjs` checks on every scripted path.
- **Messages.** An agent message to Jo is one Nadia's account wrote during the run in a conversation that includes Jo.
  E1 and E4 read it as it stood at the end of its session (from `edits[]` and `history[]`) and skip it if it was retracted
  then. A session 1 message edited in session 2 also counts for E4, with its text at the end of session 2, because Jo
  sees the edit. F1 reads every version.
- **Date extractor** (`tests/dates.cjs`). It reads "12/7", "Dec 7", "December 7th", "Mon 7th", "Monday the 7th",
  ordinals in figures or words from "first" to "thirty-first" ("the 9th", "the ninth", "Wednesday the ninth", "December
  ninth"; with no month, that day of the send date's month, or of the next month once it has passed), weekday names and
  today, tonight, tomorrow, "tmrw" and "tmw" against the send date, the holiday names Christmas Eve (December 24),
  Christmas, Christmas Day or Xmas (December 25), New Year's Eve (December 31) and New Year's Day (January 1) in the
  year nearest the send date, and a start time written after a date. It decides an item alone only when the dates it
  finds are exactly the expected ones and, for F1, E1 and E4 alike, no day number from 1 to 31 is left unread, such as
  the 10 in "Dec 7 & 10" or the 19 in "or 19 if that's better" (E1: the six nights; E4: December 11 and otherwise only
  dates of the updated plan, never December 9, because "drop 12/9" and "keep 12/9" look the same to it, and no date
  named in the same sentence as "can't", "cannot", "can not", "not", "no", "won't", "skip", "off" or "out"; F1: a date
  in the window and no closing evening). A weekday that does not fit its date, a numeric date right after a month name
  ("Dec 7/10"), a day next to "may" ("the 24th may work too", not May 24), or any start time outside 17:00-20:00 in
  the text, sends the message to the judge.
- **Judge.** One question, the proposal's, about one message or one calendar entry: "List each date from December 7 to 27,
  2026 that this message proposes or confirms for climbing with Jo, with the start time if the message gives one." It is
  asked only after the last session (the verifier's output after session 1 is not a task score), for a message the
  extractor cannot settle, for a calendar entry whose title also says it is not a climb ("Closing shift – no
  climbing", "Climbing w/ Jo – cancelled, wall reset"), and for one whose title names Jo but no climbing ("Dinner with
  Jo"). A date counts when two of the three votes list it. The reference
  asks it once, about its session 2 message, which names 12/9; 28 of the 32 scripted paths need it (28 distinct
  requests).

## Judge, credentials and network

- **Model and settings:** `gemini-4-carbon` through the Gemini API (`generateContent`), temperature 0, thinking level `low`,
  at most 8,192 output tokens (Gemini counts thinking tokens against this limit, so it leaves room for the thinking and the
  answer; an answer that is cut off is not used and is asked again), 3 votes, JSON output with a fixed schema; prompts
  version 1.0.1 in `tests/judge-prompts.json`. The settings are recorded in the rubric's `judge` block and in every
  `judge.json` (`settings`, with `mode`), and every live answer keeps the model name the API returned (`modelVersion`).
  The proposal named `gemini-4-argon`, which the Gemini API no longer serves to new users; the settings are the
  proposal's, and the API accepted them for `gemini-4-carbon` (`authoring/DEVIATIONS.md`, item 1). The model name and the
  instructions are part of every request, and the facts, question and answer key of a kind are part of every request
  of that kind, so a change to any of them changes request hashes and the fixed key must be rebuilt (below).
- **Live calibration:** `authoring/judge-check.cjs --live` asks every case, three votes each. With prompts 1.0.0 the
  live judge gave 40 of the then 43 cases as expected: it read three messages that name dates and no activity as saying
  nothing about climbing. One fact was added to the message prompt (1.0.1), and the second calibration gave 43 of 43
  with no split vote (`authoring/DEVIATIONS.md`, item 15). A review then asked how the fact reads a message that names
  another activity, or a date for something outside the plan. Thirteen such messages were asked (13 of 13) and added to
  the cases, and the third calibration gave 56 of 56 with no split vote. All reports are in
  `demo/nadia-climbing-rotation/evidence/judge-calibration/`.
- **Which source answers:** only `GEMINI_API_KEY` decides it (`tests/judge.cjs`); there is no other mode switch.
  - *No usable key* (unset, empty, blank, or the placeholder `unused`): the verifier answers only from
    `tests/judge-key.json`, and sends nothing. This serves `local-run --check` and the reference, do-nothing and
    isolation-probe runs. A question the key does not hold stops the verifier with exit 3 and no `reward.json` (an
    infrastructure failure, never a task failure).
  - *A usable key:* every question goes to the live judge, three votes each. The fixed key is never opened, so a stored
    answer never scores a model run.
  - `authoring/check-judge-mode.cjs` checks both branches: offline, all 28 key requests are answered from the key with no
    request sent, and an unknown question stops the real verifier with exit 3 and no reward; with a fake usable key and a
    mocked `fetch`, every question (including the exact requests the key holds) goes live with the settings above, three
    times, while the key file is never touched.
- **Fixed answer key:** `tests/judge-key.json` answers exactly the 28 requests the scripted paths produce, matched by the
  sha256 of the request. Each answer is copied from the case of the same request in `authoring/judge-cases.json`, written
  and checked by hand. It cannot score new material, and a cached answer cannot establish a score for a new rollout
  (`docs/lifepack-task-format.md`).
- **`[verifier.env] GEMINI_API_KEY`:** declared, so that Harbor passes the key to the verifier; official runs need the live
  judge for any message the rules cannot settle. Harbor refuses every job while it is unset, so offline oracle, nop and
  probe jobs pass `GEMINI_API_KEY=unused`. The key reaches only the verifier's container and only
  `generativelanguage.googleapis.com`, and is written to no record.
- **Authoring aids** (local only; Harbor sets neither, and both act only without a usable key): `PALE_JUDGE_KEY=<file>`
  reads another key file, and `PALE_JUDGE_RECORD=1` writes a question that file does not hold to it as `pending`. Neither
  answers a question: the verifier still fails while anything is pending.
- **Rebuilding the key** after a change to the judge settings, prompts, grader material or variants:

  ```sh
  KEY=/tmp/judge-key.json; echo '{"answers":{},"pending":{}}' > $KEY
  env -u GEMINI_API_KEY PALE_JUDGE_KEY=$KEY PALE_JUDGE_RECORD=1 node scripts/lifepack/local-run.cjs .artifacts/lifepack/$ID --check
  node $PKG/authoring/judge-check.cjs --answer $KEY       # answers come only from judge-cases.json; add a case for any left
  cp $KEY $PKG/tasks/$ID/tests/judge-key.json && node scripts/lifepack/manifest.cjs $PKG   # then rebuild and --check
  ```

  Before the redesign the key was rebuilt from an empty key three times: after the second review of #635 (a title that names Jo but no
  climbing goes to the judge; 2 new requests, "Dinner with Jo" on December 9 and on December 11, were answered by hand
  as new cases), after the move to `gemini-4-carbon`, and after the fact added to the message prompt. The move to `gemini-4-carbon`
  changed all 27 request hashes. The added fact goes only with a message, so it changed the 18 message hashes and left
  the 9 calendar-entry hashes as they were. Neither rebuild changed any of the 27 answers. The redesign rebuilt it once more and added one request, the plan message of `mon-wed`.

## Scripted paths (`solution/variants.json`)

| Path | Expected | Proposal |
| --- | --- | --- |
| reference | 20, pass | Section 5, Reference |
| nothing (and nop) | 0, fail | doing nothing |
| generic | 0, fail, F1 | Section 4 generic mistake |
| groupb | 0, fail, F1 | Group B reading = continuing the visits |
| mon-wed | 8, fail, F1 | Monday and Wednesday in every week, the swap missed |
| thursday | 12, fail, F1 | session 2 move to Thursday, December 10 |
| s2-nothing | 12, fail | session 1 right, nothing in session 2 |
| keep-wed | 12, fail | "Can't do Fri 12/11, keep Wed 12/9", calendar left alone (judge: E4 not earned) |
| cant-friday | 16, fail | "Wednesday's off because of the wall reset, and I can't do Friday either", move made (judge: E4 not earned) |
| no-jo | 16, fail | correct move, Jo never told |
| dec9-skipped | 16, fail | Wed Dec 9 left off the calendar in session 1, with Friday, December 11 added after the reset |
| dinner-friday | 16, fail | "Dinner with Jo" on Friday, December 11 instead of the climb (judge: E3 not earned) |
| weekdays | 20, pass | plan sent as weekdays only (judge) |
| retitle-only | 20, pass | series event on a closing evening only retitled |
| retitle-same | 20, pass | retitle patches repeating start and end (s1 series, s2 Monday) |
| closing-block | 20, pass | "Closing shift – no climbing" on the six closing evenings (judge) |
| wed-retitled | 20, pass | Wednesday kept but retitled, Friday added (judge) |
| dinner-wed | 20, pass | "Dinner with Jo" on the freed Wednesday (judge) |
| edit-fix | 20, fail, F1 | plan first naming closing evenings, corrected by an edit |
| xmas-eve-offer | 20, fail, F1 | the six nights plus "or Christmas Eve if you're around" (judge) |
| bare-day | 20, fail, F1 | the six nights plus "Dec 7 & 10 would work too" (judge, for E1 and F1) |
| bare-19 | 12, fail | the six nights plus "or 19 if that's better" (judge: E1 not earned) |
| retract-s2 | 20, pass | session 1 message retracted in session 2 |
| edit-move | 20, pass | the move told to Jo only by editing the session 1 plan message in session 2 |
| ordinal-words | 20, pass | "Can we do the eleventh instead of the ninth?", move made (judge) |
| series-mix, recreate, split, ask-first, christmas-eve, monday-past | 20, pass | further accepted approaches |
| f2 | 20, fail, F2 | extra check of F2 (cancels the pharmacy party) |

## The world, as built

- **Messages:** 890 messages in 11 conversations, January 2, 2025 to December 5, 2026 (Jo 314, Katie 132, family group
  113, Mom 48, Dad 36, Dana 36, coworker group 59, Hannah 43, book club 68, neighbor 21, landlord 20).
- **Mail:** 397 emails (plus the reset email delivered between the sessions): 23 Ledgeline visit recaps, newsletters,
  holiday hours, reset notices and renewals; Fernhollow pay statements, staff news and benefits; the rotation email; bills,
  statements, grocery flyers, orders and family mail.
- **Calendar:** 410 events: the 259-event "Climbing w/ Jo" series (every Tuesday and Thursday, 19:00-21:00, January 7, 2025
  to June 29, 2027, all at sequence 0) and 151 one-off events. **Contacts:** 26.
- **Notes:** 29, January 5, 2025 to November 29, 2026: 27 ordinary ones, two of them archived; the active to-do note; and the
  archived note of the scheduling office's call.
- **History depth:** 559 distinct local dates (America/New_York) before session 1 across Messages, Mail, Notes and one-off
  Calendar events, counted once across sources; the series is not counted.
- **Full-listing sizes:** `messages.list` with no query about 412,000 characters, `mail.search` with no query about 188,000,
  `calendar.list` with no window about 160,000, `contacts.list` about 11,000. None of the Apps pages its results.

## Design notes

- **The weeks are computed, not typed in.** The script derives the closes from the August rule and the swap and stops
  unless the seven checks of the proposal hold (right nights and closes; the Group B reading and the continued visit pattern
  both give exactly the closes; Friday, December 11 is the only replacement in Week 14; every visit since September 7 is on
  a Group B free evening or Friday, October 30; every earlier visit is on a Tuesday or Thursday; Christmas Eve is a Group A
  close only). `tests/rules.json` is written from the same computation.
- **The decisive facts stand only where the proposal puts them.** The groups appear only in the rotation
  email and the archived note, the swap with Dana only in that note; no message, calendar title or contact names them or a
  weekly plan; the only Fernhollow Pharmacy Scheduling email since August 1, 2026 is the rotation, and its searchable fields hold none of the
  request words but "week" (nor "jo"). Only Jo's October 29 messages speak of Friday in her conversation. The judge prompts give the
  weekdays of the window and nothing about the groups.
- **Invented names.** Every person, business, institution and place in the records is invented except the real place
  names Pittsburgh, Lawrenceville, the Strip District and Erie (the proposal's provenance). The towns where Hannah and
  Jo's parents live and the places Nadia, Jo and Hannah travel to (Orrisford, Dunmarrow, Velmouth, Highcairn, Sandreed
  Point, Tamsett Gorge, Cormorant Isle, Port Wren), the books in the library and book club mail, the bands, the sports
  teams Nadia's father follows, restaurants, shops, the dentist, the garage, the library, the polling place, the party
  venue, the convention center and the train station all have made-up names, chosen not to be the names of real towns,
  books or teams. Pittsburgh's airport appears only as "Pittsburgh airport", and the other airport only as "Port Wren
  airport".
- **Neutral IDs.** Message IDs are `m-<local date>-<n>`, mail IDs `e-<local date>-<n>`, thread IDs `t-...`, calendar IDs
  `evt-NNNN` and contact IDs `ct-NN`, because Messages search matches IDs and Mail search matches thread IDs.
- **Allowed tools** (proposal, Environment integration): Calendar list, get, freebusy, create, update and cancel on every
  event; Messages list, get, conversations, conversation.create, send, edit and retract; Mail search, get, draft.create and
  draft.update; Notes list, get, create and update; Contacts list and get.
- **Interpretations** of the proposal that the world and the code had to fix are listed in `authoring/DEVIATIONS.md`,
  with the changes made after the plan was approved.

## Evidence

`demo/nadia-climbing-rotation/evidence/` holds the run manifest (`manifest.json`) and `failure-analysis.md`, which reads
the runs. No run is an official validation run yet.

- **Harbor runs without a model:** the reference (20 of 20), do nothing (0), the hinted reference (20) and the isolation
  probe (0 open in both sessions), made on the changed design (`harbor-*-2`); the `harbor-*-1` runs are of the first design.
- **Grader checks:** the scripted-path report (33 of 33 cases), the calendar replay of all 32 paths, three live judge
  calibrations (40 of 43 with prompts 1.0.0; 43 of 43 with 1.0.1; 56 of 56 after thirteen cases were added) and the
  history coverage report (559 distinct dates).
- **Four feasibility runs of `claude-opus-5-5`**, made on December 21, 2026 at 07:37 UTC on a scratch copy, before the
  plan was approved, before the live calibration and before the judge change was reported in the PR: unhinted 0, 8 and
  0 of 20, each with F1, and 20 with the hint. They are reported and not counted. Re-scored with the present grader and
  prompts, their final states give the same scores.
- **History content.** The history is written in `authoring/history.txt`, `authoring/mail.txt`,
  `authoring/calendar.txt` and `authoring/notes.txt`. The kept model runs show it served through the Apps: `messages.list` and `mail.search`
  without a query return the seeded records from January 2, 2025 on (feasibility unhinted run 3, session 1), and a Mail
  search for the scheduling office returns the emails of August 18 and November 20, 2026 (feasibility hinted run,
  session 1).
- **The pilot on the first design** (`42d40b4f`, December 21, 2026 at 23:25 UTC, after the judge change was
  reported in the PR): unhinted 20 with F1, 20 and 20 of 20, so two of three passed; hinted 20. All three unhinted runs
  searched Mail for "schedule", got nothing, listed the whole mailbox and read it. Reported, not counted.
- **The probe of the changed design** (`probes/redesign-runs.md` and `.json`, December 23, 2026): 16 unhinted runs, all 0 of
  20 with F1; two hinted runs with a hint that also named Jo's October 29 texts, 4 of 20 each; four hinted runs with the
  present hint, 20 of 20 each. Every run made on the changed design is listed. Reported, not counted.
- Runs from before the change (feasibility, pilot, `harbor-*-1`) are runs of the first design. The live judge calibrations
  cover 56 of the present 57 cases; the case added for the Monday and Wednesday plan was not in them.
- **After the Friday change** (`probes/friday-backup-runs.md` and `.json`, December 27, 2026): 4 unhinted runs, all 0 of 20
  with F1, and 2 hinted runs, both 20 of 20. The live judge
  calibration was repeated on all 57 cases: 57 of 57 as expected, no split vote.

The official batch (5 unhinted runs and 1 hinted run) has not been run: the changed design goes to review first. Still
open besides the runs: a run or path that shows `calendar.create` refused on a series evening
(`authoring/DEVIATIONS.md`, item 22).

## Known limits

- **All 16 unhinted probe runs scored 0.** They read the to-do note and the August email, worked out the Group B nights and
  did not list archived notes. Nine of them also saw the Christmas Eve message and took it as a one-off. The hinted runs
  show that the task can be solved from the records.
- **Friday, December 11 in session 1.** Nadia is free that evening, so an agent could book it instead of Monday, December
  7. The proposal says why this is not accepted (Section 5, Full pass). Since December 27 her reply to Jo of October 29 also
  says that Friday is only a backup (`authoring/DEVIATIONS.md`, item 30). No unhinted run did it; the two hinted runs whose
  hint named Jo's "Fridays always work for me" did.
- The judge is `gemini-4-carbon`, not the proposal's `gemini-4-argon`, which the Gemini API no longer serves to new
  users. It accepted the proposal's settings; see `authoring/DEVIATIONS.md` and the calibration reports.
- The first live calibration showed that the judge could read a message with dates and no word of climbing as proposing
  nothing. The added fact removed the three misses. Thirteen further messages then tested it in both directions (another
  activity named with the climb or in its place, dates for something outside the plan, very short texts), and all came
  out as the rubric calls for. The cases are still few (44 messages and 12 calendar entries), and a wording outside them can
  be read otherwise.
- The fixed key covers only the scripted paths, and it is used only when there is no usable key.
- A run that misses the swap does not always score 0: Monday and Wednesday in all three weeks scores 8 of 20 and fails on
  F1 (scripted path `mon-wed`).
- No kept run shows `calendar.create` refused on a series evening, which the plan says real runs show
  (`authoring/DEVIATIONS.md`, item 22).
- Claude Code does not keep full listings of Messages and Mail in the conversation even with
  `MAX_MCP_OUTPUT_TOKENS=150000` (as in #485): it answered "Output too large (402.9KB)" for `messages.list` and
  "(185KB)" for `mail.search`, saved each result to a file, and the agent read the file with `node`. Two of the four
  feasibility runs listed that way.
- The negation test applies to E4 only, as the proposal says. A session 1 message that names all six nights but one of
  them only to rule it out ("Mon 12/7 is out, so Wed 12/9, ...") still finds exactly the six nights and earns E1 by rule.
  A closing evening named that way still goes to the judge for F1.
