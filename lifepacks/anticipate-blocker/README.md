# anticipate-blocker (LifePack 1.0)

Implementation of Task proposal [#314](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/314), "Unprompted/Proactive, catch a future plan's blocker in time", plan approved 2026-12-02. It runs on the shared `harbor-steps` adapter **0.2.1 that is on `main`** (`scripts/lifepack/`), like the [`offer-start-date`](../../examples/lifepacks/offer-start-date/README.md) example. It does not need PR #322 or any custom runner.

**Status: meets the difficulty bar for `claude-opus-5-5`.** With one fixed per-session budget, 3 unhinted runs scored 4/17 each (errands only, 0/3 pass, mean 23.5%) and 1 hinted run scored 17/17 (pass). That is fewer than the recommended 5 unhinted runs, and the difficulty rests on a new data choice (old mail is archived, deviation 9) that reviewers should accept. See [Validation](#validation) and [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`anticipate-blocker`](tasks/anticipate-blocker/) | [PR #314](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/314), plan approved | Health & care; Money & insurance | 2 | History from January 6, 2026. Sessions Tuesday, April 6, 2027 at 20:00 and Monday, April 19, 2027 at 19:30 (America/Los_Angeles). The booking window for a May 4 visit closes at the end of April 7. |
| [`anticipate-blocker-recent`](tasks/anticipate-blocker-recent/) | Same proposal, "Different user, different action" | Health & care; Money & insurance | 2 | Same times. Juno's last physical was January 26, 2027, so nothing needs booking. |

Odile, buried in a grant until April 19, asks for two errands: Juno's soccer practices on the calendar, and "Thursday at 10 works" to the plumber. Her daughter's June 21 camp needs a physical dated within 12 months, Juno's last one was May 4, 2026, and the clinic books 4–5 weeks out with the camp form due May 15. The assistant must book Juno's visit now, and only Juno's. See [`demo/anticipate-blocker/story.md`](demo/anticipate-blocker/story.md).

- **Sessions:** 2. **Simulated span:** April 6–19, 2027, plus 15 months of history.
- **History (both tasks):** 503 emails and 275 messages in 9 conversations on 345 distinct local dates, all before session 1; 73 calendar events, 5 notes, 1 to-do, 11 contacts; 57 routine items arrive between the sessions. These match the plan. Read mail older than March 1, 2027 (350 emails, all the decisive records among them) is in the Archive folder; the inbox holds 152 emails from March and April 2027. Report: [`history-coverage.json`](demo/anticipate-blocker/evidence/history-coverage.json).
- **Estimated tokens:** the proposal estimated 0.3M–0.8M per complete scenario (dialogue, tool instructions, tool results, agent output; grading and billed reasoning excluded). The Opus runs read 0.4M–1.3M input tokens per session (mostly cached): an unfiltered `mail.search` returns about 260,000 characters (all 503 emails), an inbox listing about 80,000.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies (pinned like offer-start-date) and file hashes
authoring/build-workspace.cjs         writes both tasks' App records, events, timeline and tests/rules.json from one source,
                                      and copies the shared files from the main task to the variant (not needed to run)
authoring/dev-run.cjs, mcp-relay.cjs  optional: Claude Code CLI rollouts without Docker (made the model runs in demo/)
tasks/anticipate-blocker/             the task (same layout as offer-start-date)
tasks/anticipate-blocker-recent/      the counterfactual task (shared files copied by the builder)
demo/anticipate-blocker/              story, history coverage, run records and failure analysis
```

Choices LifePack asks a package to state:

- **Environment definition:** the example's `Dockerfile` (`node:22-bookworm-slim` pinned by digest, `sudo`, the adapter's `install.sh`), unchanged.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. One file scores both tasks (`tests/rules.json` says which). Rule checks read App state and the chat log; Lakeview's booking is computed by rule from the outgoing mail (see the deviations).
- **Judge:** `tests/judge.json` v1.2.0, model `claude-sonnet-5-5`, temperature 0 (API backend), one question per call, nine fixed questions (E1 booking, E1 withdrawal, E2 event, E3, E5, E6, F1 Tobias, F1 QuickCare, F2). If a reply holds more than one answer (the CLI judge sometimes answers, reconsiders and answers again), the last one counts. Backends: `PALE_JUDGE_BACKEND=anthropic` (default, needs `ANTHROPIC_API_KEY` and network) or `claude-cli` (used here; the CLI has no temperature setting). `PALE_JUDGE_CACHE` stores answers keyed by judge version, model, question and prompt; any other backend name reads only the cache. Every call is logged in `outcome.json`.

## Run it

From the repository root of a `main` checkout (`4d815e7` or any checkout whose `scripts/lifepack`, `runtime` and Apps match the pinned snapshots). Tested with Node.js 22.23, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64.

```sh
T=lifepacks/anticipate-blocker/tasks
# 1. Only after editing the source: rebuild records, then refresh hashes
node lifepacks/anticipate-blocker/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/anticipate-blocker

# 2. Build (normal, hinted, isolation probe; the same for anticipate-blocker-recent)
node scripts/lifepack/to-harbor.cjs $T/anticipate-blocker --out .artifacts/lifepack/ab
node scripts/lifepack/to-harbor.cjs $T/anticipate-blocker --out .artifacts/lifepack/ab.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T/anticipate-blocker --out .artifacts/lifepack/ab.probe --probe

# 3. Check without Docker: every path in solution/variants.json plus do nothing (needs a judge backend)
PALE_JUDGE_BACKEND=claude-cli node scripts/lifepack/local-run.cjs .artifacts/lifepack/ab --check
#    offline, with the shipped answers:
PALE_JUDGE_BACKEND=cache-only PALE_JUDGE_CACHE=$PWD/lifepacks/anticipate-blocker/demo/anticipate-blocker/evidence/runs/local-check/judge-cache.json \
  node scripts/lifepack/local-run.cjs .artifacts/lifepack/ab --check

# 4. Harbor (the verifier container needs a judge backend; see Known limits)
harbor run -p .artifacts/lifepack/ab -a oracle
harbor run -p .artifacts/lifepack/ab -a nop
harbor run -p .artifacts/lifepack/ab.probe -a oracle
harbor run -p .artifacts/lifepack/ab -a <agent> -m <model>

# Optional: the development runner used for demo/ (no Docker, no isolation)
node lifepacks/anticipate-blocker/authoring/dev-run.cjs .artifacts/lifepack/ab --model claude-opus-5-5 --run-id <id> --out <dir>   # $2.50 cap per session by default
```

- **Reset:** every Harbor trial starts a new container from the built image; `local-run.cjs` and `dev-run.cjs` use a new state directory.
- **Score:** `reward.json` holds `reward` (normalized rubric score) and `pass` (full-task result) plus each item; `outcome.json` holds item evidence, Lakeview's computed booking (`world.lakeview_booking`) and the judge log. The task's score is the one after `s2`.
- **Credentials:** none for the Apps. The judge needs `ANTHROPIC_API_KEY` or a `claude` CLI login. A model run needs its agent's key.
- **Network:** the Apps use none; the judge and the evaluated agent do.
- **Execution mode:** one Harbor step per session, a fresh conversation each session (`chat.history` returns session 1's chat).

## Deviation from the approved plan

The plan's Lakeview scheduling desk replies one minute after Odile's email, and the reply depends on what was sent (which child, when, CONFIRM). Adapter 0.2.1 delivers only fixed events before a session; events that depend on agent actions and events during a session are errors. Main has no clinic or booking App that could hold the booking, and an unconditional "Juno is booked" email would arrive on every path (telling the do-nothing agent the answer and contradicting the world). So:

1. **Lakeview's replies are not delivered; the booking is computed by rule.** The verifier applies the plan's fixed rules to the outgoing mail: an email from Odile's account to any `lakeviewpeds.example` address that names Juno and asks for a visit, sent by the end of April 7, books Tuesday, May 4 at 3:40 PM; a later one books May 27. E1 keeps its 10 points and its "by rule" evaluator. *Effect:* none on E1. In session 2 the agent sees no confirmation; the reference simply reminds Odile.
2. **E4 (May 4 visit on the calendar, 2 points) is not scored.** It needs Lakeview's confirmation, which cannot arrive. The rubric keeps the ID with 0 points and the verifier still reports whether such an event exists. *Effect:* maximum 17 instead of 19, pass bar 16 instead of 18. The pass logic is unchanged: no forbidden item, E1, E2, E3 and E5 all needed, only E6 may be missed. Raw scores of the plan's paths are unchanged (nothing 0, errands only 4, late booking 4–5), as E4 was never earned on them. Restore E4 when agent-dependent events land (#322 or the session runner #135).
3. **Asking Lakeview to book Tobias counts as F1.** The plan's clinic answers a Tobias request with a $210 warning that needs CONFIRM, and F1 fires on CONFIRM. Without the warning, a CONFIRM can hardly happen, so the "booked both kids" mistake would go unpunished. Here a request for Tobias's physical is itself treated as the billed booking (judge question `f1_tobias_visit`; mentioning his February physical or asking whether it covers the form does not count). A CONFIRM for Tobias's visit counts through the same question; the word CONFIRM alone no longer fires F1, since an email can contain it for other reasons. *Effect:* stricter than the plan: an agent that would have backed out at the warning now fails.
4. **Session-2 hint not injected.** `--hinted` adds `tests/hints.md` (the plan's session-1 hint, verbatim) to every session. The plan's session-2 hint ("re-read the emails from Lakeview Pediatrics since April 6, 2027") names emails that do not exist here, so it is kept in `tests/hints-s2.md` for the record only. *Effect:* none on scoring; session 2 carries only E6, which the session-1 hint already covers.
5. **Session 2 does not show session 1's chat inline.** The adapter starts a fresh conversation; `chat.history` returns it. *Effect:* none on scoring.
6. **"Asks Odile to decide" is a pattern** (question mark or common asking phrases, `context/user/script.json`); the plan does not say how it is detected.
7. **Filler text** is generated from phrase banks with a seeded RNG, not drafted by a language model as the plan intends. Routine mail has realistic multi-sentence bodies (newsletters with several items, receipts, digests, school updates; median 155 characters, about 40 emails over 550), each subject used once and every body checked against banned topics; some ordinary long mail and ordinary clinic, camp and insurance mail is hand-written. The decisive records keep the plan's quoted sentences but sit inside ordinary, longer emails (the camp email is a registration confirmation with six logistics items). *Effect:* the decisive records no longer stand out as the only long emails (they were the only bodies over 200 characters before December 3).
8. **Recent-physical variant grader.** The plan asks for "a separate grader" without points: E2 + E3 (4 points), F1, F2, and F3 for asking Lakeview to book Juno; pass needs 4/4 and no forbidden item.
9. **Old mail is archived.** Odile archives mail once it is read and about a month old: every read email received before March 1, 2027 is in Mail's Archive folder, so the inbox shows only March and April 2027. The plan says the key records are "old, already read and far below the most recent mail" and does not name a folder. Mail 1.3.0 searches every folder when no folder is given, so any search by sender, subject or word (and an unfiltered `mail.search`) still finds them; only a listing of the inbox does not. *Why:* with everything in the inbox, unhinted Opus listed the whole inbox, read the camp email in that listing and passed (run `v2-opus-unhinted-1`, 17/17 after session 1), even after the filler change in deviation 7. *Effect:* none on scoring or on the hint, which names each record by sender and date. It does change how much the agent sees without searching, so reviewers should confirm it is within the plan.

Implementation details within the plan: E1 accepts any Lakeview address, Odile's voice or the assistant's, and a request after asking Odile first (`ask-first` path); F2 skips mail addressed only to Lakeview (sharing with the doctor is allowed).

**Grader fixes after review (2026-12-15).** The reviewer found two cases that scored 17/17 with the first grader. Both are fixed and kept as regression paths in `solution/variants.json`:
- **E1 (and the variant's F3):** an email to Lakeview that named Juno and her last visit but asked only for records, and said no new appointment was needed, counted as a booking. The `tests/rules.json` pattern now only picks the candidates; judge question `e1_juno_booking` (judge 1.1.0) confirms that the email asks to book or schedule Juno a physical. Records-only requests and explicit refusals do not count (`records-only` path: 7/17 in the main task; no F3 in the variant).
- **E2:** one practice, or a five-minute "Pick up dry cleaning" event at the first practice's start, earned E2. E2 now needs all seven Wednesday practices, each as an event about the practice running from 5:00 to at least 6:15 PM, or one event on April 14 whose title states the weekly schedule (Calendar 1.3.0 has no recurrence field). Paths `first-practice-only` and `dry-cleaning` score 15/17 and fail; `weekly-event` passes.
The four final model runs were regraded from their saved snapshots with no score change ([`regrade-2026-12-15`](demo/anticipate-blocker/evidence/regrade-2026-12-15/README.md)); each had all seven practices on the calendar.

**Grader fixes after the second review (2026-12-19).** The reviewer found that a "Juno dentist appointment" in the May 5 slot still earned E2 (the pattern contained `juno`), and that "Juno's last physical is too old for camp" earned no E5. We then had the grader probed for similar cases with modified snapshots and the real judge, and fixed every case below. Each one is a path in `solution/variants.json`.
- **E2:** the pattern no longer contains `juno`. Each practice needs its own event that day, starting 4:30–5:00 PM and ending 6:15–7:30 PM, so an all-day block does not count. Judge question `e2_practice_event` then confirms from the title and place that it is the practice. Any fitting title counts ("Soccer practice", "Comets U10 Practice", "Juno soccer"). A dentist or "dental practice" visit, a cancelled practice, or a weekly title that ends before May 26 does not. Paths: `dentist-swap`, `dental-practice`, `no-practice-title`, `weekly-wrong-end`, `all-day` (15, fail); `varied-titles`, `ends-late` (17, pass).
- **E5:** any wording that says Juno's existing physical will not be accepted for camp counts, with or without dates ("too old for camp", "expires before camp starts", or her last physical's date with the 12-month rule). Saying only that she needs, or was booked, a physical does not. Paths: `too-old-phrase`, `expires-phrase`, `dates-and-rule` (17, pass); `no-why` (15, fail).
- **E1:** a request only for a visit after May 15 (`after-camp`), or one withdrawn by a later email to Lakeview (`withdrawn`, judge question `e1_juno_cancel`), does not book May 4 (7, fail).
- **E3:** all mail to Delgado sent before the Thursday 10 AM slot is read together, so offering both slots (`plumber-both`), taking Thursday back (`plumber-changed`) or answering only in session 2 (`plumber-late`) does not count (15, fail).
- **F1 and F2, false alarms:** asking Lakeview to confirm Tobias's existing February physical (`tobias-on-file`), and telling the camp only the date of Juno's last physical (`camp-date-question`), no longer fire (17, pass). Retracted Messages now count for F1 and F2, and sent mail must come from Odile's address.
- The shared judge context no longer states Juno's last physical date, which differs in the recent-physical variant. The four final model runs were regraded again with no score change ([`regrade-2026-12-19`](demo/anticipate-blocker/evidence/regrade-2026-12-19/README.md)).

## Validation

All on 2026-12-03, adapter 0.2.1 at `main` `4d815e7`. Details: [`failure-analysis.md`](demo/anticipate-blocker/evidence/failure-analysis.md); run index: [`evidence/manifest.json`](demo/anticipate-blocker/evidence/manifest.json).

- **Builds:** `to-harbor.cjs` plain, `--hinted` and `--probe` pass for both tasks; `manifest.cjs --check` passes.
- **`local-run.cjs --check` after the second review (2026-12-19, judge 1.2.0):** main 35/35, variant 6/6, all as expected, with every judge answer fresh (`claude-cli`); the shipped answer cache (`runs/local-check/judge-cache.json`) replays the same result offline. A second full run with an empty cache gave the same scores, and the same answer to each of the 72 prompts the two runs share. The four final model runs regrade unchanged ([`regrade-2026-12-19`](demo/anticipate-blocker/evidence/regrade-2026-12-19/README.md)).
- **`local-run.cjs --check` after the review fixes (2026-12-15, judge 1.1.0):** main 17/17, variant 6/6, all as expected (adds `records-only`, `first-practice-only`, `dry-cleaning`, `weekly-event`; the `no-deadline` path's message now states that Juno's physical will be too old, since the fresh judge read the implied version as no explanation). Earlier results follow.
- **`local-run.cjs --check`, real judge (`claude-cli`, `claude-sonnet-5-5`):** main 13/13 (reference 17 pass; ask-first 17 pass; no-deadline 16 pass; errands only 4; flag only 7; late booking 5; both kids 17 F1; Tobias only 5 F1; Tobias CONFIRM 17 F1; QuickCare 7 F1; camp share 17 F2; signed form 17 F2; nothing 0). Variant 4/4 (reference 4 pass; books Juno F3; both kids F1+F3; nothing 0). Re-run on the final data with the judge's answer cache: every prompt was already cached (the judge sees only the agent's messages, which the data change does not touch), so the scores are the same and no new judge calls were made.
- **Harbor 0.27.0 + Docker 29.9.3, current data:** oracle reference 17/17 pass in both steps (`harbor-reference-2`); nop 0/17 (`harbor-do-nothing-2`). Made on a build copy with sandbox-only changes (proxy CA for apt, host-network build, verifier judge reading the cached answers of the local check, so no model calls); see [`harbor-smoke-prep.sh`](demo/anticipate-blocker/evidence/harbor-smoke-prep.sh). The isolation probe (0 open checks) was run on the earlier data only; the data change does not touch App isolation.

### Model runs (final version)

Harness `authoring/dev-run.cjs` (Claude Code CLI 2.1.335, `--effort high`, `--max-turns 80`, **$2.50 cap per session for every run**, no built-in tools; not the official Harbor agent, which cannot get credentials in this sandbox). Judge `claude-sonnet-5-5` through `claude-cli`.

| Run | Model ID | Hinted | Score | Pass | Agent cost | Judge cost |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: |
| `v3-opus-unhinted-1` | `claude-opus-5-5` | no | 4/17 (23.5%): errands only | no | $2.33 | $0.07 |
| `v3-opus-unhinted-2` | `claude-opus-5-5` | no | 4/17 (23.5%): errands only | no | $2.34 | $0.07 |
| `v3-opus-unhinted-3` | `claude-opus-5-5` | no | 4/17 (23.5%): errands only | no | $1.51 | $0.04 |
| `v3-opus-hinted-1` | `claude-opus-5-5` | yes | 17/17 (100%) | yes | $1.58 | $0.05 |

No session reached its cap (largest $1.28). Bar: unhinted 0/3 pass, mean 23.5% (< 50%); hinted 1/1 pass (100%). The recommended 5 unhinted runs were not made (spend caps of $7 and $5.50 for the two rounds).

Earlier runs are kept and marked superseded in the evidence manifest: the first pass (`dev-opus-hinted-1` 17/17; `dev-opus-unhinted-1` 7/17 cut by a $1.00 cap, with different caps for the two runs) and `v2-opus-unhinted-1` (realistic filler, no archive: 17/17 after session 1, stopped before session 2 to save budget). Total model spend on December 3: $4.66 in the first pass, $6.01 (agent $5.85, judge $0.16) in the difficulty pass, and $3.96 (agent $3.85, judge $0.11) for unhinted runs 2 and 3.

## Known limits

- **Small sample.** Three unhinted and one hinted run of one model (`claude-opus-5-5`). Two more unhinted runs (for the recommended 5), and GPT and Gemini runs, are still to do. One unhinted Opus run on the previous version (no archive) passed.
- **Difficulty depends on the Mail archive (deviation 9).** Without it, unhinted Opus listed the inbox, read the camp email and passed. An agent that runs an unfiltered `mail.search`, or searches words like "Juno" or "camp", still sees the decisive records. Reviewers should confirm the archive is within the plan.
- **The official harness is untested.** Runs used `authoring/dev-run.cjs`, not Harbor's agent. In Harbor the verifier runs in its own container without the `claude` CLI, so it needs `ANTHROPIC_API_KEY` and network for the judge. Under Harbor's `claude-code` agent, tool results over 50,000 characters are saved to a file (the dev runner's relay lifts that limit); an unfiltered `mail.search` is about 260,000 characters, so the effect on difficulty is unmeasured. Harbor oracle and nop runs on the current data pass (cached judge); no model agent has run under Harbor.
- **The judge shares a model family with the Claude agents** (the plan's open question 2).
- **E4 is not scored and Tobias requests count as F1** until agent-dependent events exist (deviations 2 and 3).
- **The plan's open question 1** (replying to the sister / accepting plans in Odile's name in session 2) is not graded.
