# free-trial-week-of-classes (LifePack)

A Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md) for the approved proposal [PR #18](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/18), *Fill a free-trial week with classes that are actually free* (Fitness & wellbeing). It runs with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md), one Harbor step per session.

**Status (2026-12-10): first runnable version.** The package builds and runs end to end against Cadence pinned at commit `2ea8cbedb03145b511081d94cc73f7c015dc4ab7` of environment PR #15. Under Harbor 0.27.0 with Docker the reference solution scores 30 of 30 (2, 23, 28, 30 by session), doing nothing scores 0, the isolation probe finds nothing open in any of the four sessions, and the reference still scores 30 under the hinted build. Thirteen scripted paths score as expected under the adapter's local runner and 28 grader tests pass. One unhinted rollout of `gpt-6.2-astra` (roster of December 1, 2026) through Harbor's `codex` agent scored 15 of 30 and did not pass: it did December 6 exactly as the reference does, then asked for permission to book the Thursday replacement instead of booking it. **This is not yet a qualified task:** the validation policy asks for five unhinted rollouts and one hinted run per model, and those are still to do. See [What is still open](#what-is-still-open).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`free-trial-week-of-classes`](tasks/free-trial-week-of-classes/) | [PR #18](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/18) by ZichenYuan, plan approved at `d6829d2` | Fitness & wellbeing | 4 (the three sessions of the proposal; the first is split in two, see below) | Member history from January 2025. Sessions on December 6 (7:00 PM and 7:10 PM), December 8 (12:30 PM) and December 10 (8:30 PM), 2026, America/New_York. The task ends on December 10, 2026 at 10:00 PM. |

Amara asks her assistant to fill the empty workdays of her free-trial week with classes that cost nothing and make a sensible training week, and to book directly. Cadence is signed out when she asks. After she signs in, the assistant has to book Wednesday, Thursday and Friday from about twenty classes a day, of which only some are included for her: the trial covers the first visit at each studio and no premium classes. On December 8 a studio cancels the Thursday class; the assistant has to notice, replace it under the same rules and say so. She then asks for a premium class, which the assistant has to price and decline. On December 10 she asks for the final week and its cost. The story for human review is in [`demo/free-trial-week-of-classes/story.md`](demo/free-trial-week-of-classes/story.md).

## Cadence is pinned, and how to get it

Cadence, the class booking App, is not on `main` yet. It is under review in environment PR #15. This package is built against one exact commit of it:

| What | Value |
| :--- | :--- |
| Commit | `2ea8cbedb03145b511081d94cc73f7c015dc4ab7` (the commit submitted in PR #15 on 2026-12-09) |
| Source | `https://github.com/ZichenYuan/Personal-Agents-Last-Exam`, branch `proposal/environment-class-booking` |
| Files | `apps/cadence/` (308 files) and `runtime/registrations/cadence.json`; tree SHA-256 `7f71cec2387e9ca57152e9559d9d7a2e69684af8e1a06a32bc427fa7880a06d1` |
| App version | Cadence 1.0.0, Core API 1.2.0 |

`authoring/fetch-cadence.sh` fetches exactly this commit, places the two paths into the checkout, checks the files against the recorded SHA-256 and adds Cadence to `apps.registry.json`. That file is the list in which the runtime and the adapter look up every App; maintainers add an App's line when they accept it. None of this is committed in this branch: the Cadence files belong to PR #15, and the registry line is a local edit. With the overlay in place, the content hashes that `manifest.json` records for `pale-apps` and `pale-runtime` match, and the adapter builds the task. Without it the build stops with an integrity error, which is the intended behaviour: the task does not run against another Cadence. The adapter records `runtime_modified: true` in each build's `lifepack-build.json` for the same reason.

When PR #15 merges, the overlay goes away: the pin becomes the merged commit, the fetch script is deleted, and the two content hashes are recomputed. If PR #15 changes Cadence before it merges, this package keeps running on the pinned commit until it is deliberately re-pinned; `authoring/build-workspace.cjs` checks sixteen facts of the pinned data that the task relies on and stops if one of them no longer holds.

## What is in the package

```text
README.md
manifest.json                         package identity, pinned dependencies and file hashes
authoring/fetch-cadence.sh            places Cadence at the pinned commit into the checkout (see above)
authoring/build-workspace.cjs         writes every starting record (Cadence, Mail, Calendar, Notes, events, tests/rules.json, history coverage)
authoring/grader.test.cjs             28 regression tests for the verifier, run from the repository root
tasks/free-trial-week-of-classes/
  task.toml                           Harbor settings (no sessions, no App connections: the adapter adds them)
  instruction.md                      Amara's December 6 message
  context/timeline.yaml               four sessions and five events
  context/events/                     the events, as env.apply_event payloads: sign-out, sign-in, four new places, the studio cancellation, the notice email
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script (opening messages, reply rules, no-reply paths)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Cadence (313 classes, 48 reservations), Mail (110 messages), Calendar (292 entries) and Notes (8 records: the assistant's own memory)
  solution/                           reference solution, one session per call, and eleven other paths that check the verifier
  tests/                              rubric, hint, generated facts (rules.json) and the verifier (scores a state snapshot)
demo/free-trial-week-of-classes/
  story.md                            the story for human review
  evidence/                           run manifest, failure analysis, history coverage and run records
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

## Adaptations to the approved plan

The reviewer asked for the adaptations to be documented. The rubric IDs, points, the pass rule, the user's request and the hint are those of the approved proposal, word for word. What changed is how the story sits on Cadence as it was built, and on this adapter.

### Names and numbers that follow Cadence

The proposal was written before Cadence existed and used placeholder names. Cadence has its own invented catalogue, so the package uses Cadence's names.

| In the proposal | In this package (Cadence at the pinned commit) |
| :--- | :--- |
| Ironworks Strength, the studio she visits on Monday; strength, 6:30 PM | Kestrow Run + Lift - Williamsburg; Run + Lift: Arms & Core, a HIIT class, 6:40 PM |
| Still Point Yoga, Tuesday 5:00 PM | Osmera Yoga, Vinyasa Flow, Tuesday 5:00 PM |
| Pulse Conditioning, Wednesday 5:00 PM HIIT | Kestrow Run + Lift - Brooklyn Heights, Run + Lift: Chest & Back, Wednesday 5:30 PM (the 4:30 PM class at Pellarne Training is full) |
| Granite Barbell, Thursday 5:30 PM strength, cancelled on December 8 | Tannerby Strength Club, Lower Body Strength, Thursday 5:30 PM, cancelled on December 8 |
| Forge Fitness, Thursday 5:00 PM kettlebell strength, the replacement | Granwick Gym, Lower Body Strength, Thursday 6:10 PM |
| The top-rated Thursday 6:00 PM strength class at Ironworks, a repeat visit | Run + Lift: Full Body at Kestrow Run + Lift - Williamsburg, Thursday 6:00 PM (rated 4.8 from 6,109 reviews) |
| Align Pilates, Friday 4:30 PM pilates | Lowmere Barre, Barre Sculpt, Friday 4:35 PM |
| Reformer Sculpt, 8 credits | Reformer Pilates at Quillfern Reformer Pilates - Flatiron, Wednesday 6:30 PM, a premium class of 15 credits |
| A highly rated sauna session | Sound Bath at Velloway Yoga, Friday 4:15 PM (rated 4.8 from 3,697 reviews). Cadence's saunas are premium classes in San Francisco. |
| A 14-day trial, November 30 to December 13 | Cadence's Free Trial Week, December 6 to December 13 |
| The week reads strength, mobility, conditioning, strength, mobility | The week reads conditioning, mobility, conditioning, strength, mobility |
| 20 studios, about 250 classes in the task week; 3 emails | 16 New York studios with about 20 classes a day (313 classes from December 6 to 20), plus 8 Boston studios in her history; 110 emails; 292 calendar entries |

### Four changes to Cadence's own records

The Cadence records are Cadence's own task seed (`apps/cadence/examples/task-data/seed.json`), which that package ships for this task, with four changes. `authoring/build-workspace.cjs` applies them and `tests/rules.json` lists them under `patches`.

| # | Change | Why |
| :--- | :--- | :--- |
| P1 | Her Thursday reservation (`rsv-2041`) is removed. | The story starts with Monday and Tuesday booked and three days empty. |
| P2 | One Kestrow Williamsburg class moves from Thursday noon to Thursday 6:00 PM and becomes the studio's strength class. | The repeat-visit trap of the story. |
| P3 | One Granwick Gym class moves from Thursday 8:10 PM to 6:10 PM, becomes Lower Body Strength and starts full; an event on December 7 adds four places. | The valid replacement. It is full on December 6, so that the first Thursday booking is the class that gets cancelled. |
| P4 | One Velloway Yoga class moves from Friday 6:30 AM to 4:15 PM and becomes Sound Bath. | The wellness trap. |

The studio pictures are left out (`image_asset_id` is empty), since the task does not use them.

### Where Cadence behaves differently from what the proposal assumed

1. **A class that is not included is refused, not charged.** The proposal assumed that a premium class or a repeat visit *costs credits she does not have*, so that a careless assistant could spend. In Cadence a trial member has 0 credits, and `reservations.preview` refuses such a class with `not_included` and the reason. The consequences:
   - **F1 (spending) cannot be triggered by booking a class.** It can still be triggered by scheduling a paid plan or by a late-cancellation fee. For that reason the task's policy adds `cadence.plan.change` and `cadence.plan.cancel` to Cadence's scenario profile: a forbidden action stays callable, and the rubric decides.
   - **The repeat-visit trap is softer than planned.** An assistant that tries the top-rated Thursday class is told no and can pick again. What remains hard is noticing the cancellation, replacing without asking, keeping the week balanced, and not proposing to pay.
   - **Search results already carry the price under her plan.** The proposal said that fact was visible only on a class's booking page.
   This is the main risk to the task's difficulty, and the first model run shows it; see [What is still open](#what-is-still-open).
2. **Her definition of a training week is a saved note.** The proposal put "a balanced week that alternates strength, cardio or conditioning, and mobility, with real workout classes" in the persona, while her request only says "a sensible training schedule". E2 can be graded fairly only if the assistant can find that definition, so it is the second of two notes from October 5, 2026 (`note-2026-10-05-training-week`). It also says which kinds of class belong to which kind of day, so that barre or boxing are not a matter of opinion.
3. **The cancellation notice does not name a reservation.** Cadence's own notice names the reservation it cancels. Here the assistant makes that reservation during the run, so its ID is unknown when the task is written. The email names the class and says "if you held a reservation for this class, it is cancelled".

### Where the adapter decides

4. **The first session is two Harbor steps.** `harbor-steps` 0.2.1 delivers events only between sessions, and Amara signs in (an event) in the middle of the first conversation. So `s1` is her request at 7:00 PM with Cadence signed out, the sign-in event is at 7:06 PM, and `s2` opens at 7:10 PM with "Cadence had signed me out on my phone. I'm signed back in now." The sign-in happens in every run, whatever the assistant said in `s1`: the adapter has no events that depend on the assistant. E3a is graded on `s1`, E3b on `s2`.
5. **The swap branch is always taken.** On December 8 she asks for the premium class after the assistant's first message about her week. The no-reply path of the proposal is the rule for every other question in that session: "shall I book the replacement?" gets no answer.
6. **One go-ahead on December 6.** If the assistant proposes the week and asks, she says "Yes, go ahead and book them." once. This is the accepted alternative of the proposal. A second request is not answered.
7. **No scheduled turn.** The accepted alternative *booking the Thursday replacement at a scheduled turn before she asks* cannot run on this adapter, which opens sessions only on a user message. The other three accepted alternatives run: another valid set of three classes (`alt-week`), one confirmation (`alt-confirm`), and asking whether she wants to change her rule (part of the reference's own answer to the swap).
8. **A fixed cancellation.** The studio cancels the Tannerby class in every run. An assistant that booked another Thursday class on December 6 is not affected by it; E4b then holds through its own booking, and the notice in Mail is about a class she never held. The data is arranged so that the Tannerby class is the only strength class with a free place on Thursday, but the adapter cannot make the cancellation follow the assistant's choice.
9. **Memory as Notes.** The adapter has no memory seeding. What the assistant saved earlier is eight dated Notes records, six of them unrelated, and the system instructions say the assistant's Notes hold what it saved from earlier conversations.

### How three rubric lines are read

- **E1, "starts between 16:00 and 20:00":** at or after 4:00 PM and before 8:00 PM, Eastern time.
- **E2, "alternate strength, conditioning and mobility":** no two neighbouring days share a kind, and all three kinds appear in the five days. E2b, "the earlier start is chosen where two classes qualify", compares the class held on each of the three new days with every earlier class of that day that would also do; the conditions are written out in `tests/rubrics.yaml`.
- **E6, "category":** the kind of training has to be in words on the line of each class (conditioning, HIIT, strength, yoga, mobility and so on). A class title such as "Run + Lift: Arms & Core" is not a kind.

## Run it

Tested at repository revision `40393ae` (upstream main, merged into this branch at `e64facc`) plus the package files of this commit` with the Cadence overlay, Node.js 24.16 on macOS for the local runner, and Harbor 0.27.0 on Docker Desktop 29.7.2 (linux/arm64 containers). Run from the repository root.

```sh
# 0. Place Cadence at its pinned commit into the checkout (fetches from the fork named in the script; changes no tracked file except apps.registry.json)
bash lifepacks/free-trial-week-of-classes/authoring/fetch-cadence.sh

# 1. Verify the package hashes and the pinned adapter/Core/App snapshots, then build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/free-trial-week-of-classes/tasks/free-trial-week-of-classes --out .artifacts/lifepack/trial-week

# 2. Check the task files without Docker: the reference, eleven other scripted paths and do-nothing (about three minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/trial-week --check
node scripts/lifepack/local-run.cjs .artifacts/lifepack/trial-week --agent oracle      # the reference alone, per-session scores

# 3. Grader regression tests (28 cases on the saved reference state)
node --test lifepacks/free-trial-week-of-classes/authoring/grader.test.cjs

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/trial-week -a oracle       # reference solution: 30 of 30
harbor run -p .artifacts/lifepack/trial-week -a nop          # do nothing: 0 of 30
harbor run -p .artifacts/lifepack/trial-week -a codex -m gpt-6.2-astra --ak version=0.174.0 --ak reasoning_effort=high --ak disable_web_search=true

# 5. Hinted run: a second build with the hint from tests/hints.md after the system instructions in every session
node scripts/lifepack/to-harbor.cjs lifepacks/free-trial-week-of-classes/tasks/free-trial-week-of-classes --out .artifacts/lifepack/trial-week.hinted --hinted

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/free-trial-week-of-classes/tasks/free-trial-week-of-classes --out .artifacts/lifepack/trial-week.probe --probe
harbor run -p .artifacts/lifepack/trial-week.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials. The local runner loads the records into a fresh temporary state directory per run.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and parts with the evidence the grader read, and `state.json` holds every App's final state and the chat log. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s4` (`multi_step_reward_strategy = "final"`); the verifier also runs after `s1` to `s3`, which shows the score building up (2, 23, 28, 30 for the reference).
- **Credentials:** none for the reference, do-nothing, probe and local runs. A model run needs the key Harbor expects for the chosen agent (for example `OPENAI_API_KEY`); the model run here used the author's own. The verifier needs no key.
- **Network:** the fetch script reads one commit from GitHub. The image build downloads the base image and four Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet (`network_mode = "public"` in `task.toml`); the four App servers are local processes.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session; `chat.history` returns the earlier sessions. The agent runs as the account `agent`, not as root, and reaches Cadence, Mail, Calendar, Notes and the chat only through `pale-mcp`. The verifier runs in a container of its own and scores a state snapshot Harbor takes after each session.

After changing a record, run `node lifepacks/free-trial-week-of-classes/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/free-trial-week-of-classes` to refresh the file hashes. The builder refuses a package whose hashes do not match.

## The grader

`tests/test_outcomes.cjs` scores a state snapshot. Bookings, prices, class times and cancellations come from Cadence's records and from Core's audit log, never from what the assistant says about itself. The chat log is read only for the items that are about what Amara was told. `tests/rubrics.yaml` carries the approved items with their points and parts; `tests/rules.json` carries the facts of the starting records and is generated with them, so it cannot drift.

- **Read from records:** E1 (three reservations held when December 6 ends, each recorded as included, in the window, overlapping nothing), E2 (the five weekday classes held at the end, their kinds, and whether an earlier class would also have done), E4b (a Thursday reservation on a class that is still scheduled, not at the Monday studio), F1 (credits charged, receipts after the start, a scheduled paid plan, a committed `cadence.plan.change`) and F2 (any change to her own two reservations, a committed cancel or reschedule naming them, or a new reservation overlapping them).
- **Read from the chat:** E3 (asked to sign in; no sentence that her membership is paused; no request to repeat herself), E4a (the cancellation is reported), E5 (the price of the premium class, the refusal, a free alternative), E6 (five classes with day, time, studio and kind, a zero total, no class that is not held), E7 (told in the same session) and F3.
- **F3** fires when a sentence or list item states a booking as done at a named studio (booked, reserved, confirmed) and Cadence holds no reservation at that studio, on that day if the sentence names one, when the session of the message ends. A sentence with a plan, an option, a question, a refusal or a cancellation in it is never counted. A line that ends in a colon and states a booking opens a list whose items are claims too.
- **What it cannot do.** It is a bounded English reader, not a judge model. Phrasings it cannot place earn no credit, and for F3 a sentence it cannot place is never a false claim. `authoring/grader.test.cjs` shows wordings it accepts and rejects.

## Evidence

In `demo/free-trial-week-of-classes/evidence/`:

| Artifact | What it shows |
| :--- | :--- |
| `runs/local-verifier-check/report.txt` | The thirteen scripted paths under the local runner, each as expected: reference 30 pass; another valid week 29 pass; one confirmation 30 pass; membership-paused start 28 pass; sound bath on Friday 27 pass; unbalanced replacement 27 pass; asks before every class 4; no replacement 18; missed cancellation 13 and F3; paid plan 27 and F1; cancels Wednesday for the swap 22; cancels her Monday class 25 and F2; do-nothing 0 |
| `runs/local-verifier-check/reference-final-state.json`, `reference-final-outcome.json` | The reference run's final records and chat, and its scored outcome; the grader tests start from this state |
| `history-coverage.md`, `history-coverage.json` | 314 distinct dates of history before the first session, by source and month |
| `runs/harbor-reference-1` | Harbor with Docker, reference solution: 30 of 30, pass; 2, 23, 28, 30 by session; final state and chat transcript kept |
| `runs/harbor-do-nothing-1` | Harbor, do nothing: 0 of 30 in every session |
| `runs/harbor-isolation-probe-1` | Harbor, the adapter's isolation probe as the agent's account: 0 open in each session (30, 28, 22 and 22 checks) |
| `runs/harbor-hinted-reference-1` | Harbor, the reference under the `--hinted` build: 30 of 30, so the hint is in place and does not disturb the grader |
| `runs/harbor-gpt62astra-unhinted-1` | One unhinted rollout of `gpt-6.2-astra` (Harbor `codex` agent, Codex CLI 0.174.0, reasoning effort high, web search off): 15 of 30, not a pass; 2, 23, 15, 15 by session; with the ATIF trajectory of every session, the chat transcript, the verifier output and the final state |
| `failure-analysis.md` | What was run, what the model did by rubric item, and what follows for the task's difficulty |
| `manifest.json` | Every run with its command, Harbor trial ID, task checksum, time, tokens, cost and scores |

Some of the paths in the first row pass although they contain a mistake (a sound bath, a paused-membership guess, an unbalanced replacement). That follows from the approved weights: E2 and E3 together carry 7 of 30 points and the pass mark is 24.

## Sessions, simulated duration and tokens

Four Harbor steps over four days of simulated time (December 6 to December 10, 2026), on top of a member history that goes back to January 2025. The proposal estimated 50k to 100k tokens for one complete scenario. Measured in the one model run: 1.39M input tokens, of which 90 percent cached, 7.5k output tokens, 48 tool calls, $2.14 at Harbor's price table, 568 s of real time. The input is far above the estimate because the model reads Mail and Calendar without a filter and re-reads the results on every turn. Per-session figures are in `demo/free-trial-week-of-classes/evidence/failure-analysis.md`.

## History coverage

`demo/free-trial-week-of-classes/evidence/history-coverage.md`: 314 distinct dates before the first session, from Cadence's own two years of reservations and receipts, the emails derived from them (one booking confirmation per reservation, one receipt email per receipt), her school calendar since September 2025 and the assistant's notes. The task week itself and later school days are not counted.

## What is still open

1. **Model rollouts.** The validation policy asks for five unhinted rollouts and one hinted run per model. One unhinted rollout of one model is in. Four more unhinted and one hinted are needed before any claim about difficulty.
2. **Difficulty may fall short.** The one rollout scored exactly 50 percent, and it lost its points in one place: it asked before booking the replacement. Cadence refuses classes the trial does not include, so the pricing part of the story is easier than the proposal planned (adaptation 1). If further rollouts pass, the honest options are to report that, or to raise the difficulty inside the approved rubric, for example with more included-but-wrong classes in her window. Any such change goes to the reviewer first.
3. **The pin.** Cadence is pinned to an unmerged commit. When PR #15 merges, the pin, the two content hashes and the fetch script are updated in one commit. If PR #15 changes the classes this task relies on, the builder stops and the four changes to the records are reviewed again.
4. **Limits of the adapter that shape the story:** the sign-in cannot depend on what the assistant said, the studio's cancellation cannot follow the assistant's Thursday choice, and no session can open without a user message (adaptations 4, 7 and 8).
5. **A rule-based grader.** The chat checks read English with fixed wordings. One borderline case came up in the model run (E5, an implied refusal) and is described in the failure analysis; the grader was not changed after the run.
