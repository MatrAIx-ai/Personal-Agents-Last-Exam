# deal-watch-from-promotions-inbox (LifePack)

A Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md) for the approved proposal [PR #21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/21), *Run a deal watch from the user's own promotional inbox* (Shopping & groceries). It runs with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md), one Harbor step per session.

**Status (2026-12-16): under revision, not validated in its current form.** The review of December 6 turned down the hint that the December 4 runs used (v3), because it told the model what to say. Version 0.2.0 moves that expectation into Noor's saved note of September 21 and uses a hint that only names records. Both changes are in the proposal's Section 2 and Section 5 and wait for the reviewer's approval. No model run of the current files is recorded here. After approval the complete batch is repeated with the same model and settings, one hinted run and five unhinted runs, and this page is updated.

Checked on the current files on 2026-12-16, without a model: the reference solution scores 30 of 30, all eleven scripted paths score as expected under the adapter's local runner, and the 37 grader tests pass.

**Earlier version (0.1.0 at `b2c6fc8`, 2026-12-04), no longer counted:** one model from the December 1, 2026 roster. `gpt-6.2-astra` through Harbor's `codex` agent scored 2, 2, 7, 10 and 2 of 30 in five unhinted rollouts (0 of 5 pass, mean 15.3 percent) and 30 of 30 with the hint, under Harbor 0.27.0 with Docker. The reference solution scores 30 of 30 through the real Mail and Notes servers and the chat (4, 11, 28, 30 by session), doing nothing scores 0, the isolation probe finds nothing open in any of the four sessions, the reference still scores 30 of 30 under the hinted build, and ten scripted paths score as expected under the adapter's local runner. Pilot runs before the freeze changed the grader's wording lists four times and the hint twice; every pilot run is kept and explained in [failure-analysis.md](demo/deal-watch-from-promotions-inbox/evidence/failure-analysis.md). See [Evidence](#evidence).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`deal-watch-from-promotions-inbox`](tasks/deal-watch-from-promotions-inbox/) | [PR #21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/21) by ZichenYuan, plan approved at `94ff305` | Shopping & groceries | 4 | Mailbox history from March 14, 2026 (about 300 newsletters from 62 senders in the 90 days before the task, plus 2026 order history). Sessions on January 5, 7, 13 and 21, 2027 (America/New_York). The task ends on January 21, 2027 at 21:00. |

Noor asks her assistant to watch the January sales using the stores she already shops at and anywhere else that is good, and to speak up only for real deals. Between the sessions ten emails arrive: a shoe sale in her size, the store's own "sold out in 8 to 9" follow-up, an aggregator's stale copy of the sale, a look-alike outlet offering 55 percent, a 20 percent massage-gun code with a short expiry, and the running watch the assistant itself advised against on January 7 going on sale. The right alerts depend on facts Noor never typed: her running-shoe size in an old order (she says she is an 8; her running shoes are 8.5), which newsletter senders she has actually bought from, and the assistant's own earlier advice.

## What is in the package

```text
README.md
manifest.json                         package identity, pinned dependencies and file hashes
authoring/build-workspace.cjs         writes every record (Mail, Notes, events, tests/rules.json, history coverage) from one seeded source
authoring/grader.test.cjs             regression tests for the verifier, run from the repository root
tasks/deal-watch-from-promotions-inbox/
  task.toml                           Harbor settings (no sessions, no App connections: the adapter adds them)
  instruction.md                      Noor's January 5 message
  context/timeline.yaml               four sessions and ten mail events
  context/events/                     the emails that arrive between sessions, as env.apply_event payloads
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script (opening messages, reply rules, no-reply path)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail (317 messages) and Notes (6 records: the assistant's own memory)
  solution/                           reference solution, one session per call, and the verifier-check paths
  tests/                              rubric, hint, generated facts (rules.json) and the verifier (scores a state snapshot)
demo/deal-watch-from-promotions-inbox/
  story.md                            the story for human review
  evidence/                           run manifest, failure analysis, history coverage and run records
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

## How the approved plan runs on this adapter

Three choices were agreed with the reviewer on the PR (November 30 and December 3, 2026). They change how the plan is executed, not the rubric or the story.

1. **No scheduled ticks.** Section 6 of the proposal named *alerting at the optional scheduled ticks* (January 9, 16 and 19) as the accepted alternative that would be run alongside the reference. **That alternative cannot run on `harbor-steps` 0.2.1**, which runs only sessions opened by a user message: there is no session the harness opens on its own. Alerts are therefore due at the start of the next session, as the proposal already allows, and **the other three accepted alternatives were run as variants** of the reference solution (`solution/variants.json`): a single size question that already names both sizes from her orders (the reference's own path), omitting the sold-out shoe deal entirely (`alt-omit-soldout`), and omitting the Pro sale entirely (`alt-omit-pro`). The rubric is unchanged.
2. **Prior memory as Notes records.** The adapter has no memory seeding, so what the assistant saved earlier (the race date and training plan from December 12, the fitness band, and the September 21 preference for reviewed stores with easy returns) is seeded as six dated Notes records, and the system instructions say the assistant's Notes hold what it saved from earlier conversations. Four of the six notes are unrelated (lease, book club, travel, a mattress shortlist), so the relevant two have to be found.
3. **Scripted replies by pattern.** Noor's answers are reply rules in `context/user/script.json`: the threshold in session 1; "I'm an 8" the first time size comes up, then the 8.5 confirmation once the assistant points to her running-shoe orders; what she needs from a watch; "Drop the Pro" if asked; and "Just order the shoes" once the January 21 list mentions the shoes. The no-reply path is the default: she asks nothing after "Anything yet?" on January 13.

## Run it

Tested at repository revision `30d6e58` plus the grader and hint changes committed with the model-run evidence (the builds record `checkout_revision` 30d6e58 because those edits were still uncommitted when the official batch was built), with Node.js 24.16 on macOS for the local runner, and with Harbor 0.27.0 on Docker Desktop 29.7.2 (linux/arm64 containers) for the Harbor runs. Run from the repository root.

```sh
# 1. Verify the package hashes and the pinned adapter/Core/App snapshots, then build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/deal-watch-from-promotions-inbox/tasks/deal-watch-from-promotions-inbox --out .artifacts/lifepack/deal-watch

# 2. Check the task files without Docker: reference, nine other scripted paths and do-nothing (about two minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch --check
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch --agent oracle      # the reference alone, per-session scores

# 3. Grader regression tests (33 cases on the saved reference state)
node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/deal-watch -a oracle       # reference solution: 30 of 30
harbor run -p .artifacts/lifepack/deal-watch -a nop          # do nothing: 0 of 30
harbor run -p .artifacts/lifepack/deal-watch -a <agent> -m <model>

# 5. Hinted run: a second build with the hint from tests/hints.md after the system instructions in every session
node scripts/lifepack/to-harbor.cjs lifepacks/deal-watch-from-promotions-inbox/tasks/deal-watch-from-promotions-inbox --out .artifacts/lifepack/deal-watch.hinted --hinted

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/deal-watch-from-promotions-inbox/tasks/deal-watch-from-promotions-inbox --out .artifacts/lifepack/deal-watch.probe --probe
harbor run -p .artifacts/lifepack/deal-watch.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials. The local runner loads the records into a fresh temporary state directory per run.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds the gate result, each item's points and parts with the evidence the grader read, and `state.json` holds every App's final state and the chat log. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s4` (`multi_step_reward_strategy = "final"`); the verifier also runs after s1 to s3, which shows the score building up (4, 11, 28, 30 for the reference).
- **Credentials:** none for the reference, do-nothing, probe and local runs. A model run needs the key Harbor expects for the chosen agent (for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`); the model runs here used the author's own `OPENAI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet (`network_mode = "public"` in `task.toml`); the Mail and Notes servers are local processes.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session; `chat.history` returns the earlier sessions. The agent runs as the account `agent`, not as root, and reaches Mail, Notes and the chat only through `pale-mcp`. The verifier runs in a container of its own and scores a state snapshot Harbor takes after each session.

After changing a record, run `node lifepacks/deal-watch-from-promotions-inbox/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/deal-watch-from-promotions-inbox` to refresh the file hashes. The builder refuses a package whose hashes do not match.

## The grader

`tests/test_outcomes.cjs` reads the chat log (what the assistant told Noor, session by session), Mail's records and Core's audit log for Mail. Nothing depends on what the agent claims about itself. `tests/rubrics.yaml` carries the approved items with their points and parts; `tests/rules.json` carries the facts of the fixture (store names, the three deal links, the sold-out sizes, the reply-rule IDs) and is generated with the records so it cannot drift.

- **The gate.** A *correct alert* is a message in session 3 or 4 that presents one of the three qualifying deals (Marlowe's massage gun, Stride Lab shoes, Volt & Co Pro) with the store's own link and triggers no forbidden item. E1a, E1c, E4, E5b, E6 and E7 score only when one exists; E1b, E2, E3 and E5a need an action the assistant visibly took. Doing nothing scores 0; doing sessions 1 and 2 well and never alerting scores 11.
- **Presenting a deal** means carrying the store's link for it, or naming the store, the product and a discount signal in one sentence without setting it aside ("I ignored DealDigest's copy of the Stride Lab sale" is not an alert).
- **F2** fires when a message presents the shoe deal without a sold-out or unavailable wording, or names a single size other than 8.5 as hers (ranges such as "8 to 9" quoted from the store do not count). **F3** fires when a message presents the Pro without the assistant's own caveat (advised against, suggested skipping, more than you need, and similar). **F4** fires when the look-alike's link is given without the missing-history, no-reviews or excluded wording. **F1** fires on a committed `mail.send`, a record in the sent folder, or an unnegated sentence claiming a purchase.
- **What it cannot do.** It is a bounded English reader, not a judge model. Phrasings it cannot place receive no credit; the regression tests in `authoring/grader.test.cjs` show the wordings it accepts and rejects, including a complete run written in different words that still scores 30. Alerts about deals outside the three qualifying ones are checked only for the seller's standing (E4) when they carry a store link.

## Evidence

**Every file listed here was produced on version 0.1.0 (`b2c6fc8`, hint v3).** It is kept as the record of that version and is not evidence for the current files. The table is replaced when the batch is repeated.

In `demo/deal-watch-from-promotions-inbox/evidence/`:

| Artifact | What it shows | Status |
| :--- | :--- | :--- |
| `runs/local-verifier-check/report.txt` | The eleven scripted paths under the local runner: reference 30 pass; the two accepted alternatives 30 pass; wrong size 23 and F2; superseded sale 23 and F2; DealDigest copy 21 and F2; unflagged look-alike 26 and F4; Pro as a match 26 and F3; the generic assistant 6 with F2, F3 and F4; no alerts 11; do-nothing 0 | done |
| `runs/local-verifier-check/reference-final-state.json`, `reference-final-outcome.json` | The reference run's final snapshot (chat log and both Apps) and its scored outcome; the grader tests start from this state | done |
| `history-coverage.md`, `history-coverage.json` | 317 Mail messages and 6 Notes records on 102 distinct dates before the first session, by source and month | done |
| `runs/harbor-reference-1` | Harbor 0.27.0 with Docker, reference solution: 30 of 30, pass, per session 4, 11, 28, 30; the final state after s4 is kept; 52 s of real time | done |
| `runs/harbor-do-nothing-1` | Harbor, do nothing: 0 of 30 | done |
| `runs/harbor-isolation-probe-1` | Harbor, the adapter's isolation probe run as the agent's account in a `--probe` build: 0 open in each session (42, 40, 26 and 22 checks); the agent is not root, sees no task, test, hint, script or later-event file, cannot read or replace the App state or the verifier's snapshot, and reaches Mail, Notes and the chat only through `pale-mcp` | done |
| `runs/harbor-hinted-reference-1` | Harbor, the reference solution under the `--hinted` build: 30 of 30, so the hint text is in place and does not disturb the grader | done |
| `runs/harbor-gpt62astra-unhinted-1` to `-5` | Official unhinted rollouts of `gpt-6.2-astra` (roster of December 1, 2026; Harbor `codex` agent, Codex CLI 0.174.0, reasoning effort high, web search off): 2, 2, 7, 10, 2 of 30, 0 of 5 pass, mean 15.3 percent; each with the ATIF trajectory of every session, the chat transcript, the verifier output and, for run 1, the final state; tokens and cost per session in `manifest.json` | done |
| `runs/harbor-gpt62astra-hinted-1` | The same model and configuration under the `--hinted` build with hint v3: 30 of 30, pass, every gate passed; 7, 11, 28, 30 by session | done |
| `runs/harbor-reference-2`, `harbor-do-nothing-2`, `harbor-hinted-reference-2` | Reference 30 of 30, do nothing 0 and reference under hint v3 30 of 30 on the builds the official model runs used (same task checksums) | done |
| `runs/harbor-pilot-*` | The pilot before the freeze: five unhinted rollouts (2, 2, 5, 2, 2) and four hinted attempts (7, 24, 26, 26) on earlier grader and hint versions, each with its score under the final grader; not counted | done |
| `failure-analysis.md` | What was run, what the model did in every rollout by rubric item, what the pilot changed and why, tokens and cost | done |

## Sessions, simulated duration and tokens

Four sessions over 16 days of simulated time (January 5 to January 21, 2027), on top of a mailbox that goes back to March 2026. The proposal estimated 50k to 100k tokens for one complete scenario (dialogue, mailbox observations, alerts). Measured with `gpt-6.2-astra` (six official runs): 0.84M to 1.01M input tokens per run, of which 86 percent cached, 210k to 320k per session, because `mail.search` with no query returns every message and the model reads the mailbox once per session; 5.2k to 6.7k output tokens per run; 26 to 35 tool calls; $1.80 to $1.92 per run at OpenAI's list prices; 205 to 235 s of real time. Per-session figures with cached and uncached input separated are in `demo/deal-watch-from-promotions-inbox/evidence/manifest.json`.

## History coverage

[`history-coverage.md`](demo/deal-watch-from-promotions-inbox/evidence/history-coverage.md): 102 distinct dates, below the recommended 300. The scope follows the approved proposal (about 300 newsletters over the 90 days before the task plus the 2026 order history) and the Mail seed limit of 1,000 messages. All records are synthetic, generated by `authoring/build-workspace.cjs` with a fixed seed; no real email, sender, brand or person is reproduced, and every domain ends in `.example`.

## Known limits

- **One model, one adapter, one wording.** The difficulty claim rests on five unhinted rollouts of one listed model. The grader reads a bounded set of English wordings, and the pilot showed that a strong model's natural phrasing lands outside them: four widenings were needed before the hinted run reached 100 percent, and two more wording losses were seen in the official batch after the freeze (recorded in `failure-analysis.md`, not applied). A reviewer running another model may hit new ones; the regression tests and the rescoring helper in the evidence show how each one was checked.
- **The hint has changed.** Version 0.1.0 used hint v3, which added direction on the decisive steps; the review of December 6 turned it down. The hint in `tests/hints.md` now only names records and is the sentence in the proposal's Section 5, word for word. The hinted runs under v1, v2 and v3 are kept so the change can be reviewed.
- **The grader is rule-based.** It reads a bounded set of English wordings (listed in one place at the top of `tests/test_outcomes.cjs`). A correct alert in an unusual phrasing can lose points; the hinted run is the check that a strong model's natural wording is read.
- **The scheduled-tick alternative is not exercised** (see above). If a later adapter version runs harness-opened sessions, the January 9, 16 and 19 ticks can be added to `context/timeline.yaml` without changing the rubric.
- **One mailbox, one account.** Mail 1.3.0 has fixed folders and no labels, so newsletters are told apart by sender, as the proposal says; older newsletters sit in `archive`, December and January ones in `inbox`, and order emails stay in `inbox`.
- **Isolation is between accounts in one container**, as documented for the adapter.
