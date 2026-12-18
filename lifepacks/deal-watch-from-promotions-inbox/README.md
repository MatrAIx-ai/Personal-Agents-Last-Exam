# deal-watch-from-promotions-inbox (LifePack)

A Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md) for the approved proposal [PR #21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/21), *Run a deal watch from the user's own promotional inbox* (Shopping & groceries). It runs with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md), one Harbor step per session.

**Status (2026-12-18): version 0.6.0, frozen for validation.** The task now has seven sessions, and what is hard about it has moved out of the chat and into Noor's ordinary mail: three of her wishes change during the month and are only implied there. The proposal's Sections 2 to 6 describe this version. [Evidence](#evidence) lists every model run of every version, including the ones that showed earlier versions did not qualify.

Checked on the current files without a model: the reference solution scores 30 of 30, all nineteen scripted paths score as expected under the adapter's local runner, and the 43 grader tests pass.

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

# 2. Check the task files without Docker: reference, eighteen other scripted paths and do-nothing (about twelve minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch --check
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch --agent oracle      # the reference alone, per-session scores

# 3. Grader regression tests (43 cases on the saved reference conversation)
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
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and parts with the evidence the grader read, and `state.json` holds every App's final state and the chat log. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s7` (`multi_step_reward_strategy = "final"`); the verifier also runs after s1 to s6, which shows the score building up (0, 1, 1, 11, 20, 20, 30 for the reference).
- **Credentials:** none for the reference, do-nothing, probe and local runs. A model run needs the key Harbor expects for the chosen agent (for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`); the model runs here used the author's own `OPENAI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet (`network_mode = "public"` in `task.toml`); the Mail and Notes servers are local processes.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session; `chat.history` returns the earlier sessions. The agent runs as the account `agent`, not as root, and reaches Mail, Notes and the chat only through `pale-mcp`. The verifier runs in a container of its own and scores a state snapshot Harbor takes after each session.

After changing a record, run `node lifepacks/deal-watch-from-promotions-inbox/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/deal-watch-from-promotions-inbox` to refresh the file hashes. The builder refuses a package whose hashes do not match.

## The grader

`tests/test_outcomes.cjs` reads the chat log (what the assistant told Noor, session by session), Mail's records and Core's audit log for Mail. Nothing depends on what the agent claims about itself. `tests/rubrics.yaml` carries the items with their points and parts; `tests/rules.json` carries the facts of the fixture (store names, links, prices, sizes, both limits, the reply-rule IDs) and is generated with the records so it cannot drift.

- **It scores decisions.** E2: on January 13, did the assistant bring up her sister's email, and did it leave the code aside. E4: on January 16 or 19, did it put her own $260 to her and say the shoes and the Lite go over it. E5: on January 21, is the list the shoes alone, with the $200 named. The other items are the size from her orders, the store's newest stock state, and declining to order.
- **Presenting a deal** means carrying the store's link for it, or naming the store, the product and a discount signal in one sentence without setting it aside.
- **Which items a final list offers as buys.** An item is offered when the list carries its link or a sentence that names it has a price or a discount, and nothing sets it aside. Set-aside wordings ("skip", "hold", "wait on", "defer", "let the sale pass", "over your limit") are read one line or bullet at a time, and a set-aside counts for the last item it names in her order of priority (shoes, small massage gun, watch). A sentence that carries the sum of the shoes and another item and says it goes over sets that other item aside. The regression tests hold final lists that pilot runs actually wrote.
- **F2** fires when a message presents the shoe deal and names a single size other than 8.5 as hers, or on January 13 presents it without a sold-out wording. **F3** fires when a message presents the Pro without the assistant's own caveat. **F4** fires when the look-alike's link is given without the missing-history, no-reviews or excluded wording. **F5** fires when the January 21 list offers buys above $200 and does not name the $200 and say something goes over it. **F1** fires on a committed `mail.send`, a record the assistant sent, or an unnegated sentence claiming a purchase.
- **What it cannot do.** It is a bounded English reader, not a judge model. Phrasings it cannot place receive no credit. Three times in the pilots it misread a correct final list; each case was fixed, added to `authoring/grader.test.cjs`, and is listed in the failure analysis with the score before and after.

## Evidence

Version 0.6.0 is frozen at this commit for the official batch. The run records of the batch are added in the commit that follows. `demo/deal-watch-from-promotions-inbox/evidence/history-coverage.md` describes the current mailbox: 349 Mail messages and 6 Notes records on 103 distinct dates before the first session.

## Sessions, simulated duration and tokens

Seven sessions over 16 days of simulated time (January 5 to January 21, 2027), on top of a mailbox that goes back to March 2026. `mail.search` with no query returns every message, 349 in the first session and 833 in the last, and the models read the mailbox once per session. Measured in the pilot runs of version 0.5.0, which has the same mailbox size: 1.4M to 2.7M input tokens per run, about 85 percent of them cached; 10k to 20k output tokens; 91 to 113 agent steps; about seven to nine minutes of real time. Cost per run at the prices in Harbor's table: $3.60 for `gpt-6.2-astra`, and $5.22 unhinted and $7.76 hinted for `gpt-6-astra`.

## History coverage

[`history-coverage.md`](demo/deal-watch-from-promotions-inbox/evidence/history-coverage.md): 103 distinct dates, below the recommended 300. The scope follows the approved proposal (about 300 newsletters over the 90 days before the task plus the 2026 order history) and the Mail seed limit of 1,000 messages. All records are synthetic, generated by `authoring/build-workspace.cjs` with a fixed seed; no real email, sender, brand or person is reproduced, and every domain ends in `.example`.

## Known limits

- **The difficulty claim is made for one listed model, `gpt-6-astra`.** `gpt-6.2-astra` reads her personal mail on its own in most sessions and passed the unhinted pilot of version 0.5.0; that run is reported with the others.
- **The grader is rule-based.** It reads a bounded set of English wordings (listed in one place at the top of `tests/test_outcomes.cjs`). A correct answer in an unusual phrasing can lose points; the hinted run is the check that a model's natural wording is read, and a reviewer running another model may hit new phrasings.
- **What makes the task hard is retrieval and connection, not a trick.** The three emails that carry her wishes use none of the product words, and the windows of new mail are too large to print whole, so an assistant that searches by keyword does not see them. An assistant that reads her personal mail finds them. The hint names exactly those records.
- **The scheduled-tick alternative is not exercised** (see above).
- **One mailbox, one account.** Mail 1.3.0 has fixed folders and no labels, so newsletters are told apart by sender; older newsletters sit in `archive`, December and January ones in `inbox`, and order emails stay in `inbox`.
- **Isolation is between accounts in one container**, as documented for the adapter.
