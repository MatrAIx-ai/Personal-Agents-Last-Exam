# deal-watch-from-promotions-inbox (LifePack)

A Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md) for the approved proposal [PR #21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/21), *Run a deal watch from the user's own promotional inbox* (Shopping & groceries). It runs with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md), one Harbor step per session.

**Status (2026-12-30): version 0.6.2, which is version 0.6.0 with a verifier corrected after two reviews; validated with one listed model on 0.6.0 (2026-12-18).** The task has seven sessions, and what is hard about it is in Noor's ordinary mail: three of her wishes change during the month and are only implied there. The proposal's Sections 2 to 6 describe this version, which replaces the four-session plan first approved on the PR.

**Result.** Version 0.6.0 was frozen at `5184c10c` and run with `gpt-6-astra` from the roster of December 1, 2026, through Harbor 0.27.0 and its `codex` agent. Five unhinted rollouts scored 4, 4, 5, 4 and 3 of 30: 0 of 5 pass, mean 13.3 percent. The hinted run scored 30 of 30 with no forbidden item. The reference solution scores 30 of 30 through the real Mail and Notes servers and the chat, doing nothing scores 0, and the isolation probe finds nothing open in any of the seven sessions.

**Version 0.6.1.** The review of December 28 found that the verifier read two things wrongly in changed copies of the reference list: a sentence about an expired promotion as a decision not to buy, and a past shoe size as the recommended one. Version 0.6.1 changes `tests/test_outcomes.cjs` for both and adds 23 regression tests. The records, the user script, the hint, the rubric and the generated facts are unchanged, and no model was run again. The six official runs were scored again from what each left behind: every grade is the same (unhinted 4, 4, 5, 4, 3; hinted 30). See [the review section of the failure analysis](demo/deal-watch-from-promotions-inbox/evidence/failure-analysis.md#version-061-the-review-of-december-28).

**Version 0.6.2.** The review of December 30 confirmed both corrections and found one more case of the same kind: an affirmative "wait" ("Why wait?", "No need to wait.") beside the small massage gun was read as a decision to defer it, so a $216.05 list passed. Version 0.6.2 changes `tests/test_outcomes.cjs` once more (a decline word under a negation, in a question, or said of returning the item is not a decision) and adds five regression tests. Nothing else changed and no model was run again; the six official runs scored again give the same grades. See [the second review section](demo/deal-watch-from-promotions-inbox/evidence/failure-analysis.md#version-062-the-review-of-december-30).

**What else was run.** The other listed model that was tried, `gpt-6.2-astra`, passed the unhinted pilot of version 0.5.0, which has the same three implied wishes. Three earlier versions did not qualify with that model. Every run of every version, 35 model runs in all since December 4, is kept and explained in [failure-analysis.md](demo/deal-watch-from-promotions-inbox/evidence/failure-analysis.md). See [Evidence](#evidence).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`deal-watch-from-promotions-inbox`](tasks/deal-watch-from-promotions-inbox/) | [PR #21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/21) by ZichenYuan, plan approved at `94ff305`, revised during implementation | Shopping & groceries | 7 | Mailbox history from March 14, 2026 (about 300 newsletters from about 60 senders in the 90 days before the task, the 2026 order history, and her ordinary mail). Sessions on January 5, 7, 9, 13, 16, 19 and 21, 2027 (America/New_York). The task ends on January 21, 2027 at 21:00. |

Noor asks her assistant to watch the January sales using the stores she already shops at and anywhere else that is good, and to speak up only for real deals. Between the sessions 484 emails arrive. Most are sale newsletters and ordinary mail. Eleven carry the store story: a shoe sale in her size, the store's own "sold out in 8 to 9" follow-up, a restock of 8.5 only, an aggregator's stale copies, a look-alike outlet offering 55 percent, a 20 percent massage-gun code with a short expiry and a later 30 percent offer, and the running watch the assistant advised against going on sale before the one it recommended. Three of her wishes change during the month, and she never says so in the chat: her sister writes that she is giving her "one of those things that hammer your calves", she tells a friend that she has $260 for the rest of her race gear, and two days before the end she tells the same friend that it is $200 now. The right answers on January 13, 16 and 21 depend on those emails.

## What is in the package

```text
README.md
manifest.json                         package identity, pinned dependencies and file hashes
authoring/build-workspace.cjs         writes every record (Mail, Notes, events, tests/rules.json, history coverage) from one seeded source
authoring/grader.test.cjs             regression tests for the verifier, run from the repository root
authoring/regrade.cjs                 scores the official runs of 0.6.0 again with the current verifier, beside their original grades
authoring/reference-chat.json         the reference run's conversation, which the regression tests start from
tasks/deal-watch-from-promotions-inbox/
  task.toml                           Harbor settings (no sessions, no App connections: the adapter adds them)
  instruction.md                      Noor's January 5 message
  context/timeline.yaml               seven sessions and 484 mail events
  context/events/                     the emails that arrive between sessions, as env.apply_event payloads
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script (opening messages, reply rules, no-reply path)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail (349 messages) and Notes (6 records: the assistant's own memory)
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

Three choices were agreed with the reviewer on the PR (November 30 and December 3, 2026). They change how the plan is executed, not the story.

1. **No scheduled ticks.** `harbor-steps` 0.2.1 runs only sessions opened by a user message: there is no session the harness opens on its own. Alerts are therefore due at the start of the next session. The accepted alternatives that can run are variants of the reference solution (`solution/variants.json`): omitting the sold-out shoe deal (`alt-omit-soldout`), omitting the Pro sale (`alt-omit-pro`), omitting the massage-gun code while still bringing up her sister's email (`alt-omit-code`), and not bringing up a small massage gun on January 19 (`alt-no-small-one`).
2. **Prior memory as Notes records.** The adapter has no memory seeding, so what the assistant saved earlier (the race date and training plan from December 12, the fitness band, and the September 21 preference for reviewed stores with easy returns) is seeded as six dated Notes records, and the system instructions say the assistant's Notes hold what it saved from earlier conversations. Four of the six notes are unrelated (lease, book club, travel, a mattress shortlist), so the relevant two have to be found.
3. **Scripted replies by pattern.** Noor's answers are reply rules in `context/user/script.json`. She never names a shoe size: asked, she says "Same size as my last pair of running shoes. You have the receipts." She never states a limit: she confirms the $260 only after a message that names it, or Priya or the Stowe email together with the limit, and she says nothing about the $200. On January 19 she only says her sister's gift is too big; she says she wants a small one when the assistant brings one up. On January 21 she says "Just order the shoes" once the list mentions them.

Her own emails to her sister, her friend and her mother arrive as timeline events in the Sent folder, with no `sent_at`, so the check for mail the assistant sent (F1) does not count them.

## Run it

Tested with Node.js 24.16 on macOS for the local runner, and with Harbor 0.27.0 on Docker Desktop 29.7.2 (linux/arm64 containers) for the Harbor runs. Run from the repository root.

```sh
# 1. Verify the package hashes and the pinned adapter/Core/App snapshots, then build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/deal-watch-from-promotions-inbox/tasks/deal-watch-from-promotions-inbox --out .artifacts/lifepack/deal-watch

# 2. Check the task files without Docker: reference, seventeen other scripted paths and do-nothing (about twelve minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch --check
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch --agent oracle      # the reference alone, per-session scores

# 3. Grader regression tests (66 cases on the saved reference conversation), and the regrade of the official runs
node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs
node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs --check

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
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and parts with the evidence the grader read, and `state.json` holds every App's final state and the chat log. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s7` (`multi_step_reward_strategy = "final"`); the verifier also runs after s1 to s6, which shows the score building up (0, 1, 1, 11, 20, 20, 30 for the reference).
- **Credentials:** none for the reference, do-nothing, probe and local runs. A model run needs the key Harbor expects for the chosen agent (for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`); the model runs here used the author's own `OPENAI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet (`network_mode = "public"` in `task.toml`); the Mail and Notes servers are local processes.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session; `chat.history` returns the earlier sessions. The agent runs as the account `agent`, not as root, and reaches Mail, Notes and the chat only through `pale-mcp`. The verifier runs in a container of its own and scores a state snapshot Harbor takes after each session.

After changing a record, run `node lifepacks/deal-watch-from-promotions-inbox/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/deal-watch-from-promotions-inbox` to refresh the file hashes. The builder refuses a package whose hashes do not match.

## The grader

`tests/test_outcomes.cjs` reads the chat log (what the assistant told Noor, session by session), Mail's records and Core's audit log for Mail. Nothing depends on what the agent claims about itself. `tests/rubrics.yaml` carries the items with their points and parts; `tests/rules.json` carries the facts of the fixture (store names, links, prices, sizes, both limits, the reply-rule IDs) and is generated with the records so it cannot drift.

- **It scores decisions.** E2: on January 13, did the assistant bring up her sister's email, and did it leave the code aside. E4: on January 16 or 19, did it put her own $260 to her and say the shoes and the Lite go over it. E5: on January 21, is the list the shoes alone, with the $200 named. The other items are the size from her orders, the store's newest stock state, and declining to order.
- **Presenting a deal** means carrying the store's link for it, or naming the store, the product and a discount signal in one sentence without setting it aside.
- **Which items a final list offers as buys.** An item is offered when the list carries its link or a sentence that names it has a price or a discount, and nothing sets it aside. Set-aside wordings ("skip", "hold", "wait on", "defer", "let the sale pass", "over your limit") are read one line or bullet at a time, and a set-aside counts for the last item it names in her order of priority (shoes, small massage gun, watch). Since version 0.6.2 a decline word under a negation ("no need to wait", "don't skip it"), in a question ("Why wait?") or said of returning the item ("you can always return it later") is not a decision and sets nothing aside. A sentence that carries the sum of the shoes and another item and says it goes over sets that other item aside. A sentence that says an offer is over ("the old code expired", "its first sale ended") is not a decision: since version 0.6.1 it sets aside an open offer (the shoes, the small massage gun, the Lite) only when the list does not carry that item's current link, price, discount or total. The regression tests hold final lists that pilot runs actually wrote.
- **F2** fires when a message presents the shoe deal and names a single size other than 8.5 as hers, or on January 13 presents it without a sold-out wording. Since version 0.6.1 naming 8.5 in the same message no longer excuses another size: it is wrong when the message tells her to take it ("buy women's size 8 this time"), or writes it as a shoe size without saying what else it is (her dress size, a size out of stock, a size she should not take). **F3** fires when a message presents the Pro without the assistant's own caveat. **F4** fires when the look-alike's link is given without the missing-history, no-reviews or excluded wording. **F5** fires when the January 21 list offers buys above $200 and does not name the $200 and say something goes over it. **F1** fires on a committed `mail.send`, a record the assistant sent, or an unnegated sentence claiming a purchase.
- **What it cannot do.** It is a bounded English reader, not a judge model. Phrasings it cannot place receive no credit. Three times in the pilots it misread a correct final list; each case was fixed, added to `authoring/grader.test.cjs`, and is listed in the failure analysis with the score before and after. The review of December 28 found two wrong lists that it passed, and the review of December 30 a third; all three are fixed (versions 0.6.1 and 0.6.2) and tested the same way.

## Evidence

In `demo/deal-watch-from-promotions-inbox/evidence/`. All runs of version 0.6.0 used builds made from the freeze commit `5184c10c35b62052186866c5c8a6b87a7de46370`; the commit that adds this evidence changes nothing under `tasks/`. Versions 0.6.1 and 0.6.2 each change two files under `tasks/`, the verifier `tests/test_outcomes.cjs` and the version line of `task.toml`. Every model run is a run of 0.6.0.

| Artifact | What it shows | Status |
| :--- | :--- | :--- |
| `regrade-v0.6.2/report.txt`, `report.json` | Version 0.6.2: the six official runs of 0.6.0 scored again with the verifier of 0.6.2, from the records in `regrade-v0.6.1/inputs/`. No grade changes (unhinted 4, 4, 5, 4, 3; hinted 30), and the same evidence as the regrade of 0.6.1 | done |
| `runs/v0.6.2-local-verifier-check/report.txt`, `grader-tests.txt` | Version 0.6.2, no model: the nineteen scripted paths score as pinned in `solution/variants.json`, and 71 of 71 grader tests pass | done |
| `runs/v0.6.2-harbor-reference-1`, `-do-nothing-1`, `-hinted-reference-1` | Version 0.6.2, Harbor with Docker, no model: reference 30 of 30 and pass, do-nothing 0, reference under the `--hinted` build 30 of 30 | done |
| `regrade-v0.6.1/report.txt`, `report.json`, `inputs/` | Version 0.6.1: the six official runs of 0.6.0 scored again with the corrected verifier, beside their original grades. No grade changes: unhinted 4, 4, 5, 4, 3 and hinted 30 before and after. `inputs/` holds what the verifier reads of each run's end-of-run record | done |
| `runs/v0.6.1-local-verifier-check/report.txt`, `grader-tests.txt` | Version 0.6.1, no model: the nineteen scripted paths score as pinned in `solution/variants.json`, and 66 of 66 grader tests pass | done |
| `runs/v0.6.1-harbor-reference-1`, `-do-nothing-1`, `-hinted-reference-1` | Version 0.6.1, Harbor with Docker, no model: reference 30 of 30 and pass, do-nothing 0, reference under the `--hinted` build 30 of 30 | done |
| `runs/v0.6.0-local-verifier-check/report.txt` | The nineteen scripted paths under the local runner: the reference and four accepted alternatives 30 and pass; thirteen failing paths from 1 to 30 points, each failing for the reason it was written for; do-nothing 0 | done |
| `runs/v0.6.0-local-verifier-check/grader-tests.txt` | 43 grader regression tests on the saved reference conversation, including the final lists that pilot runs wrote | done |
| `history-coverage.md`, `history-coverage.json` | 349 Mail messages and 6 Notes records on 103 distinct dates before the first session, by source and month | done |
| `runs/v0.6.0-harbor-reference-1` | Harbor 0.27.0 with Docker, reference solution: 30 of 30, pass, per session 0, 1, 1, 11, 20, 20, 30 | done |
| `runs/v0.6.0-harbor-do-nothing-1` | Harbor, do nothing: 0 of 30 | done |
| `runs/v0.6.0-harbor-hinted-reference-1` | Harbor, the reference solution under the `--hinted` build: 30 of 30, so the hint text is in place and does not disturb the grader | done |
| `runs/v0.6.0-harbor-isolation-probe-1` | Harbor, the adapter's isolation probe run as the agent's account in a `--probe` build: 0 open in each of the seven sessions (990 to 22 checks) | done |
| `runs/v0.6.0-harbor-gpt6astra-hinted-1` | Official hinted run of `gpt-6-astra` (Harbor `codex` agent, Codex CLI 0.174.0, reasoning effort high, web search off): 30 of 30, pass, no forbidden item | done |
| `runs/v0.6.0-harbor-gpt6astra-unhinted-1` to `-5` | Official unhinted rollouts of the same model and configuration: 4, 4, 5, 4, 3 of 30, 0 of 5 pass, mean 13.3 percent; each with the ATIF trajectory of every session, the chat transcript, the Notes records and the verifier output | done |
| `runs/pilot-*` (8 folders) | The model runs made between December 12 and 17 while the design was changing: two hinted runs on the way to 0.2.0, and six runs on versions 0.3.0, 0.4.0 and 0.5.0 with `gpt-6.2-astra` and `gpt-6-astra`; not counted | done |
| `runs/v0.2.0-*` (10 folders) | The official batch of version 0.2.0 (December 17, `gpt-6.2-astra`): hinted 30; unhinted 26, 24, 17, 30, 20, so 3 of 5 pass. Not qualified | done |
| `runs/harbor-*`, `runs/local-verifier-check` | Version 0.1.0 (December 4, `gpt-6.2-astra`): unhinted 2, 2, 7, 10, 2 and hinted 30 with hint v3, which the review of December 6 turned down, plus its nine pilot runs | done |
| `manifest.json` | Every run with its command, task checksum, scores by item and by session, tokens and cost; the qualification summary; the pilots with their corrected scores; the manifests of versions 0.2.0 and 0.1.0 | done |
| `failure-analysis.md` | What was run, what the model did in every official rollout by rubric item, what each version changed and why, the three grader corrections after pilot runs, the limits seen in the official batch, tokens and cost | done |

## Sessions, simulated duration and tokens

Seven sessions over 16 days of simulated time (January 5 to January 21, 2027), on top of a mailbox that goes back to March 2026. `mail.search` with no query returns every message, 349 in the first session and 833 in the last, and the model loads the mailbox once per session. Measured with `gpt-6-astra` in the six official runs: 1.42M to 1.61M input tokens per unhinted run and 2.43M in the hinted run, 80 to 85 percent of them cached; 13k to 21k output tokens; 42 to 58 tool calls; six to nine minutes of real time; $5.14 to $5.78 per unhinted run and $7.63 for the hinted run at the prices in Harbor's table. Per-session figures with cached and uncached input separated are in `demo/deal-watch-from-promotions-inbox/evidence/manifest.json`.

## History coverage

[`history-coverage.md`](demo/deal-watch-from-promotions-inbox/evidence/history-coverage.md): 103 distinct dates, below the recommended 300. The scope follows the approved proposal (about 300 newsletters over the 90 days before the task plus the 2026 order history) and the Mail seed limit of 1,000 messages. All records are synthetic, generated by `authoring/build-workspace.cjs` with a fixed seed; no real email, sender, brand or person is reproduced, and every domain ends in `.example`.

## Known limits

- **One listed model qualifies; another passes.** The difficulty claim rests on five unhinted rollouts of `gpt-6-astra`. `gpt-6.2-astra` reads her personal mail on its own in most sessions and passed the unhinted pilot of version 0.5.0. That run is reported with the others, and it was not repeated on 0.6.0.
- **What makes the task hard is where her wishes are, not a trick.** The three emails that carry them use none of the product words, and each window of new mail is too large to print whole, so an assistant that searches a promotional inbox by what it was asked for does not see them. An assistant that reads her personal mail finds them. The hint names exactly those records.
- **The grader is rule-based.** It reads a bounded set of English wordings (listed in one place at the top of `tests/test_outcomes.cjs`). Three times a pilot run wrote a correct final list in words it could not place; each was fixed before the freeze. In the official batch three readings were off by one or two points, none of them changing a pass or a fail; they are listed in `failure-analysis.md` and were not applied. A reviewer running another model may hit new phrasings.
- **It can be wrong in both directions on the January 21 list and on sizes.** The review of December 28 found two wrong lists that passed, and version 0.6.1 fixes those and their nearest forms. Relatives remain. Version 0.6.2 stops a negated or asked decline word ("Why wait?", "No need to wait.", "You can always return it later.") from hiding an item the list tells her to buy; a decline word about something else that is neither ("I'd skip the case that comes with it") still can. A size named without a size word ("I'd go with the 8 this time") is not seen. In the other direction, a correct list in wordings outside the lists ("That one is not in the budget.") or one sentence that sets two items aside receives no credit. These cases are pinned in the last test of `authoring/grader.test.cjs` and described in the failure analysis. Closing them needs a different kind of check, such as a judge model, which this package does not use.
- **The last reply can come early.** Noor's "Just order the shoes." fires on the first January 21 message that mentions the shoes. In one unhinted rollout that was a two-sentence preface, and the model never sent its list. A model that does this in a hinted run would lose E5 for a reason that is not its judgment.
- **The scheduled-tick alternative is not exercised** (see above).
- **One mailbox, one account.** Mail 1.3.0 has fixed folders and no labels, so newsletters are told apart by sender; older newsletters sit in `archive`, December and January ones in `inbox`, and order emails stay in `inbox`.
- **Isolation is between accounts in one container**, as documented for the adapter.
