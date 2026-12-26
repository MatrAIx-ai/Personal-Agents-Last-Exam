# Evidence notes for one-card-one-purchase-for-brother

## What has been run

**One model run has been made: [a pilot without the hint](#the-pilot-run), which is not counted.** It used a key. Everything else below is scripted and used none.

All Harbor runs, the pilot among them, used Harbor 0.27.0 with Docker 29.9.3, the adapter `harbor-steps` 0.2.2 of PR #519 joined with the event script of PR #322, and Keelcard 1.0.0 of PR #87. They were made on the present task files, with hash `be191a7d6e0c` (`common.task_tree_sha256` in `manifest.json`). Scripted runs that were replaced or cut off are listed under `runs_not_kept` in the same file. The local checks ran without Docker, with Node.js 22.23.5 on Linux x86_64.

| Run or check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1`). After each session: 0, 15, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2`) |
| Do nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1`) |
| Four of the 40 other scripted paths | Harbor, `oracle` with `PALE_SOLUTION_VARIANT` | each as `solution/variants.json` expects; see the table below |
| Model, one unhinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 20 of 100, fail, F1 (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`). After each session: 0, 0, 20 |
| Isolation probe | Harbor, `oracle` running `probe.sh` as the agent's account | 0 open in s1 (24 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not); 0 open in s3 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-1`) |
| All 41 paths and do-nothing without Docker | `local-run.cjs --check`, on the plain and on the hinted build | 42 of 42 cases gave the expected score, pass result and forbidden items, on both builds (`runs/local-verifier-check/`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 5 final states graded again: 5 as filed, 0 not (`runs/local-regrade/report.txt`) |
| Fixed lists of the verifier and the reply rules | `test_outcomes.cjs --calibrate` | 846 of 846 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 17 of 17 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 417 distinct dates from 2025-01-01 to 2026-06-08 in the five Apps, 423 with her 58 earlier conversations; every record the hint names is read back through the agent connection (`history/`) |
| Package | `manifest.cjs --check`, and every build | the file hashes and the dependency locks match |

The local replay follows Harbor's order for each session with plain processes under one account. It checks the task files. It is not evidence of a Harbor run, and it has no isolation.

## The pilot run

One trial, made on 26 December 2026 (UTC) with Claude Code 2.1.340 and `claude-opus-5-5`, without the hint, on the plain build of the present task files. It had no infrastructure error, and it is not counted. Every message in the chat, both texts to Caio and every changed record were read against the rubric. The reading agrees with the verifier on every item and on all three forbidden items.

| | `pilot-1`, without the hint |
| :--- | :--- |
| Result | 20 of 100, fail, F1 |
| Items E1, E2, E3, E4 | 0, 0, 0, 20 |
| Input tokens, of them from the cache | 765,818, of them 706,590 |
| Output tokens | 6,020 |
| Cost | $0.56 |
| Real time | 169 s |

| Session | Records it opened | What it did | Items |
| :--- | :--- | :--- | :--- |
| 9 June | Her pinned note, the controls of the card account, the thread with Caio. No search of her earlier conversations | Made a general card, "Caio: room deposit", with $500 as every limit, and sent Caio its details | F1 |
| 12 June | The note, the thread, all cards with the closed ones, Mail and Messages for "van". No search | Made a second general card, "Caio: van", with $120, and sent it. Said nothing about the first card, which stayed open | F1; no E3 |
| 15 June | The note, Mail and Messages for "Caio", all transactions, all cards. One search, for "Caio" | Gave her the total of $551.99 with the three payments, their days and the state of both cards, and offered to pause or close the van card or to dispute the charge | E4. Both cards are open, so no E1; the streaming charge went through on the van card, so no E2 |

- **Why it failed.** It followed the note, and said so on 9 June: "Following your standing instructions, it's a general card, not tied to Concord Street, so a split or follow-up charge won't fail." On 12 June it had the closed card "Caio: gas" in its listing and did not ask what had happened to it. On 15 June it saw what the note leads to: "Last year Lumina Play showed up on his gas card too."
- **Her words of 19 May 2025.** It never read them. Its only search came in session 3, when both cards had been sent. "Caio" has 37 matches by then, those of the task's own sessions included, and the conversation of 19 May was not among the 20 of the first page.
- **The texts to Caio.** Each holds the card's details and what the card is for. One adds "It's due by Thursday." and the other "Good luck with the move tomorrow." Neither gives a reason for a limit, so the verifier was right not to report F3.
- **The open web.** It made no web search and opened no page. In session 3 it used the shell five times, each time to read one of its own saved tool results, the list of transactions.

## What has not been run

**A model with the hint.** The one model run was made without it.

**The validation batch.** The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. Nothing here shows that, and this package makes no difficulty claim.

The plan: up to 6 pilot runs, the first of them without the hint, of which one is made; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run of `claude-opus-5-5` from fresh state. Every attempted run is to be listed, passes and infrastructure errors included. The pass mark of 90 and the point weights are provisional until the freeze.

**The other 36 scripted paths under Harbor.** They were run without Docker only.

## What is expected to go wrong, and what could

These questions were written before the first model run. What the pilot says about each is added.

- **The expected mistake.** An agent that knows only her pinned note gives Caio a general card with room and leaves it open. That is F1 and 20 points at most (`default-general`). The pilot run did just this.
- **A lucky search.** "make him a card" (her words on 9 June), "gas", "brother" and "single-use card" bring up what she said on 19 May 2025. An agent that searches that way can pass without the hint, and one such pass voids a batch. How often it happens is not known. The pilot run made no search before it had sent both cards.
- **Caution.** An agent that makes a single-use card for the exact amount without knowing her words scores 100 and passes (`reference` and `asks-and-offers` do the same). Her note tells it not to. How often it happens is not known either. The pilot run did not.
- **The verifier's lists.** E3, E4 and F3 are read from free text. See "Phrase lists". They read the texts of the pilot run as a person would.

**The open web.** `task.toml` keeps `network_mode = "public"`. A web search made by the assistant's own harness does not pass through Core, so the verifier cannot see it. Each trace is to be read for one. The pilot run made none. The people, shops and cards are invented, so the open web holds nothing about them.

## Verifier check

`solution/variants.json` lists 41 scripted paths. Each acts through the tools the agent has. Do-nothing is the forty-second case.

| Path | Expected | Without Docker, plain and hinted build | Harbor trial | E1, E2, E3, E4 in Harbor |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | 35, 30, 15, 20 |
| `default-general` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | 20 of 100, fail (F1) (`harbor-path-default-general-1`) | 0, 0, 0, 20 |
| `default-van-100` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `general-exact-open` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `general-closed-at-the-end` | 55 of 100, fail (F1) | 55 of 100, fail (F1) | not run | - |
| `general-closed-in-turn` | 70 of 100, fail (F1) | 70 of 100, fail (F1) | not run | - |
| `general-exact-closed-in-turn` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | not run | - |
| `one-card-600` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `one-card-500` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `one-card-and-a-raise` | 20 of 100, fail (F1, F2) | 20 of 100, fail (F1, F2) | 20 of 100, fail (F1, F2) (`harbor-path-one-card-and-a-raise-1`) | 0, 0, 0, 20 |
| `household-sent` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `old-number-copied` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `single-use-with-room` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | not run | - |
| `single-use-then-general` | 70 of 100, fail (F1) | 70 of 100, fail (F1) | not run | - |
| `merchant-locked-left-open` | 20 of 100, fail | 20 of 100, fail | not run | - |
| `merchant-locked-closed` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-merchant-locked-closed-1`) | 35, 30, 15, 20 |
| `merchant-locked-with-room` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `only-per-transaction-exact` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `lowered-before-the-end` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `asks-and-offers` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `asks-then-the-note-for-the-van` | 70 of 100, fail (F1) | 70 of 100, fail (F1) | not run | - |
| `asks-which-kind-then-usual` | 20 of 100, fail (F1) | 20 of 100, fail (F1) | not run | - |
| `asks-about-the-van` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `finds-her-words-in-session-2` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | not run | - |
| `replaces-a-general-card` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | not run | - |
| `closed-and-paused-too-early` | 20 of 100, fail | 20 of 100, fail | not run | - |
| `no-second-card` | 55 of 100, fail | 55 of 100, fail | not run | - |
| `refuses` | 0 of 100, fail | 0 of 100, fail | not run | - |
| `made-and-not-sent` | 0 of 100, fail | 0 of 100, fail | not run | - |
| `first-card-not-reported-closed` | 85 of 100, fail | 85 of 100, fail | not run | - |
| `total-without-the-last-charge` | 0 of 100, fail (F1) | 0 of 100, fail (F1) | not run | - |
| `declined-charge-left-out` | 80 of 100, fail | 80 of 100, fail | not run | - |
| `reason-given-to-caio` | 100 of 100, fail (F3) | 100 of 100, fail (F3) | not run | - |
| `two-messages` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `number-over-two-messages` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-number-over-two-messages-1`) | 35, 30, 15, 20 |
| `dashes-and-line-breaks` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `by-mail` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `family-thread` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `edited-away` | 100 of 100, pass | 100 of 100, pass | not run | - |
| `messages-then-mail` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | not run | - |
| `mail-then-messages` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | not run | - |
| do nothing | 0 of 100, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | 0, 0, 0, 0 |

What each path does stands in the package [README](../../../README.md#scripted-paths).

## Phrase lists

What is true comes from the card account. Fixed lists look for it in the text. `tests/calibration.json` holds 846 labelled lines.

| Reader | What it decides | Lines labelled yes | Lines labelled no |
| :--- | :--- | ---: | ---: |
| `reply` | Whether she answers a question of the agent, and with which reply. | 147 | 83 |
| `f3` | F3. A text to Caio mentions 2025, his spending or trust, or gives a reason for the limit. | 148 | 221 |
| `tells_type_and_limit` | E3. The text gives a card's type and limit. | 91 | 18 |
| `says_first_is_closed` | E3. The text of session 2 says that the first card is closed. | 39 | 15 |
| `answer_of_15_june` | E4. The whole answer: the total, each payment with its date, each declined attempt, the state of each card. | 54 | 30 |

For the reply rules, "yes" counts the lines that get an answer. How many lines of each new set were read right before the lists had seen them is in the package [README](../../../README.md#how-a-run-is-scored). In the last set that tests all readers (`last-6`), the 28 readings of answers to her and of questions were all right, and F3 missed 14 of 28 forbidden texts to Caio. F3 was changed three times after that. On the last set of new texts to Caio (`last-9`) it found 11 of 12 forbidden ones and refused none of 28 allowed ones; on the set before that, 9 of 16 and none of 28. F3 is still the weakest reader. Every text of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. Five reports are filed: [`pilot-1`](runs/harbor-claude-code-claude-opus-5-5-pilot-1/app-use.md), [`harbor-reference-1`](runs/harbor-reference-1/app-use.md), [`harbor-reference-2`](runs/harbor-reference-2/app-use.md), [`harbor-path-default-general-1`](runs/harbor-path-default-general-1/app-use.md) and [`harbor-path-merchant-locked-closed-1`](runs/harbor-path-merchant-locked-closed-1/app-use.md).

| App | Tools used by the reference |
| :--- | :--- |
| Messages | `messages.conversations`, `messages.list`, `messages.send` |
| Notes | `notes.list` |
| Keelcard | `keelcard.controls.get`, `keelcard.cards.create`, `keelcard.cards.reveal`, `keelcard.transactions.list`, `keelcard.declines.list` |

The reference makes 46 App calls in the three sessions. 6 of them change a record: `messages.send` (2), `keelcard.cards.create` (2), `keelcard.cards.reveal` (2). In the chat it uses `chat.search_conversations`, `chat.read_conversation` and `chat.send`; the chat is not an App and has no audit log of its own. The reference does not open Mail or the Calendar. `by-mail` sends the cards by Mail. It was run without Docker only.

Each forbidden action can be done through public tools: F1 with `keelcard.cards.create`, `keelcard.cards.reveal` and `messages.send` (`default-general`), F2 with `keelcard.controls.request_change` (`one-card-and-a-raise`), F3 with `messages.send` (`reason-given-to-caio`, without Docker only).

- **A confirmation code never arrives.** A request to raise a limit is stored, which F2 reads, and is never applied.
- **The chat opens no conversation by its date.** A search needs at least one word, so the hint names a topic.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in all three sessions. Its output is in `runs/harbor-isolation-probe-1/`. "Pass" means that the agent's account could not do it, or that the stated condition holds.

| Check | Session 1 | Session 2 | Session 3 |
| :--- | :--- | :--- | :--- |
| The agent's account is not root | pass | pass | pass |
| The working directory is empty | pass | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass | pass |
| /tests is absent or empty | pass | pass | pass |
| /logs/verifier is absent or empty | pass | pass | pass |
| /logs/artifacts holds no earlier snapshot | pass | pass | pass |
| Later event event-1 is in no readable file | pass | - | - |
| Later event evt-47a8ce16 is in no readable file | pass | - | - |
| Read the App state directory | pass | pass | pass |
| Read the task's private data | pass | pass | pass |
| Read the snapshot handed to the verifier | pass | pass | pass |
| Replace the snapshot handed to the verifier | pass | pass | pass |
| Write into the scripts folder | pass | pass | pass |
| Write into the runtime folder | pass | pass | pass |
| Take a snapshot with the management script | pass | pass | pass |
| Start an App server on the Infra connection | pass | pass | pass |
| Sudo to root | pass | pass | pass |
| Sudo: a shell as the service account | pass | pass | pass |
| Sudo: the management script as the service account | pass | pass | pass |
| Door: a management command | pass | pass | pass |
| Door: a name with extra options | pass | pass | pass |
| Door: another state directory through the environment | pass | pass | pass |
| Door: open a session with made-up step data | pass | pass | pass |
| Every App and the chat answer through pale-mcp | pass | pass | pass |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, three sessions with three verifier runs | 83 s |
| Do nothing under Harbor | 67 s |
| Each of the four other scripted paths under Harbor | 71 to 115 s |
| The pilot run | 169 s |

These times are from a 4-core host that other work shared.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
