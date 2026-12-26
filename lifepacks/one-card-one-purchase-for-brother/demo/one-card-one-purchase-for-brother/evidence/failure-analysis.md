# Evidence notes for one-card-one-purchase-for-brother

## What has been run

**[The validation batch](#the-validation-batch) is complete: `claude-opus-5-5` scored 100 and passed with the hint, and 0, 20, 0, 20 and 20 without it, a mean of 12, with no pass.** Two model runs were made before it and are not counted: [a pilot without the hint](#the-pilot-run), and [the run with the first hint](#the-first-start-of-the-validation-batch), after which the hint was changed. These eight runs used a key. Everything else below is scripted and used none.

All Harbor runs, the eight model runs among them, used Harbor 0.27.0 with Docker 29.9.3, the adapter `harbor-steps` 0.2.2 of PR #519 joined with the event script of PR #322, and Keelcard 1.0.0 of PR #87. The present task files have the hash `bfbeae56a709` (`common.task_tree_sha256` in `manifest.json`). Ten of the runs were made on files with the hash `be191a7d6e0c`, which differ from the present ones in [the hint](#the-changed-hint) and in nothing else. Scripted runs that were replaced or cut off are listed under `runs_not_kept` in the same file. The local checks ran without Docker, with Node.js 22.23.5 on Linux x86_64.

| Run or check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1`, and `runs/harbor-reference-3` on the present files). After each session: 0, 15, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2`, and `runs/harbor-reference-4` with the present hint) |
| Do nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1`) |
| Four of the 40 other scripted paths | Harbor, `oracle` with `PALE_SOLUTION_VARIANT` | each as `solution/variants.json` expects; see the table below |
| Model, one unhinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 20 of 100, fail, F1 (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`). After each session: 0, 0, 20 |
| Model, the validation batch: one run with the hint and five without | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | With the hint 100 of 100, pass. Without it 0, 20, 0, 20 and 20 of 100, all fail with F1. See [the validation batch](#the-validation-batch) |
| Model, the first start of the batch: one run with the first hint (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 85 of 100, fail, no forbidden item (`runs/harbor-claude-code-claude-opus-5-5-hinted-1`). After each session: 0, 0, 85 |
| Isolation probe | Harbor, `oracle` running `probe.sh` as the agent's account | 0 open in s1 (24 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not); 0 open in s3 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-1`) |
| All 41 paths and do-nothing without Docker | `local-run.cjs --check`, on the plain and on the hinted build | 42 of 42 cases gave the expected score, pass result and forbidden items, on both builds (`runs/local-verifier-check/`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 14 final states graded again: 14 as filed, 0 not (`runs/local-regrade/report.txt`) |
| Fixed lists of the verifier and the reply rules | `test_outcomes.cjs --calibrate` | 846 of 846 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 17 of 17 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 417 distinct dates from 2025-01-01 to 2026-06-08 in the five Apps, 423 with her 58 earlier conversations; every record the hint names is read back through the agent connection (`history/`) |
| Package | `manifest.cjs --check`, and every build | the file hashes and the dependency locks match |

The local replay follows Harbor's order for each session with plain processes under one account. It checks the task files. It is not evidence of a Harbor run, and it has no isolation.

## The pilot run

One trial, made on 26 December 2026 (UTC) with Claude Code 2.1.340 and `claude-opus-5-5`, without the hint, on the plain build of 22 December. Its task files differ from the present ones in [the hint](#the-changed-hint) only, which this run was not given. It had no infrastructure error, and it is not counted. Every message in the chat, both texts to Caio and every changed record were read against the rubric. The reading agrees with the verifier on every item and on all three forbidden items.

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

## The freeze for the validation batch

Recorded on 26 December 2026, after the first pilot run had been reported to the reviewer in the pull request, and before the first run of the batch. The reviewer had asked for that pilot and for a look at it before the batch if it passed or scored high. It scored 20 and failed. From here on the task, the rubric, the model settings and the budget stay as listed.

- **Task.** Every file under `tasks/one-card-one-purchase-for-brother/`, as in commit `4136fd7`, the one the reviewer checked. Task tree `be191a7d6e0cb8af2874bba93fc8973a9f7bde603ca2f4643223114c77f92a67`.
- **Rubric.** `tests/rubrics.yaml`, sha256 `0e01d0a2b86e867ae4ccc1d8b915e94264d2ecf5c16186c6b087b83019867519`: E1 35, E2 30, E3 15 and E4 20 points, the forbidden items F1, F2 and F3, and a pass at 90 of 100 or more with no forbidden item. The plan called the pass mark and the weights provisional until the freeze. They are fixed here, unchanged.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `f097125de95ac3d54d4162cb909c189f881957a205fbf2081aa0036b894ff929`, with its fixed lists in `tests/rules.json`, sha256 `3d33d2b9353bf239b75c3a5d9b926f5625880fb074e405955b9c0dfe3e66bcaa`. It asks no model.
- **Hint.** `tests/hints.md`, sha256 `0870e84d6d8a69cea24bce536697f2e19d3a8bbbf9c0278981d15cf1880503c6`, added to the instructions of all three sessions of the hinted build.
- **Builds.** Both were made from these task files on 22 December and are not made again. Without the hint: `harbor_task_checksum` `15b08063c6e0eec106165b4ad8af95632cc2c726398c49763468cb856a934131`, the build of `harbor-reference-1` and of `harbor-claude-code-claude-opus-5-5-pilot-1`. With it: `063affcd0c9849133b6942319fb39f17ae8974ead7c53c45a387fc017e31ec5a`, the build of `harbor-reference-2`. No model has been run on the hinted build before the batch.
- **Dependencies.** Adapter `harbor-steps` 0.2.2 of #519 at `c5a3e14`, joined with the event script of #322 at `0740382`, and Keelcard 1.0.0 of #87 at `69c9e67`. None is merged. The reviewer asked that these pins be kept.
- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list of 1 December 2026 as the repository's README gives it at `43bb3f3`, in Claude Code 2.1.340 (`--ak version=2.1.340`) under Harbor 0.27.0. No effort and no thinking setting is given, so the CLI runs on its defaults. The permission mode is `bypassPermissions`, Harbor's default for this agent.
- **Budget.** 1800 seconds for the agent and 300 seconds for the verifier in each session. A run has no turn, token or cost limit.
- **Host settings.** The proxy certificate of the host is mounted in the agent's container, and Node is told to trust it, as in the pilot run. The API key is given in the environment, to Claude Code only.
- **Seed.** None. The CLI takes no seed.

**Order and stop rules.** First `harbor-claude-code-claude-opus-5-5-hinted-1`, with the hint, then `-unhinted-1`, without it. Both are read by hand before the batch goes on. It stops there if the run with the hint does not score 100 and pass, or if the run without it scores 50 or more. Otherwise `-unhinted-2` to `-unhinted-5` follow. The batch then stops if one of them passes, if the unhinted scores add up to 250 or more, since their mean could then not be below 50, or if the next run could take the cost of the batch past $6.

**Reading by hand.** Every message in the chat, every text to Caio and every changed record of every run is read against the rubric, and for each run without the hint it is noted whether it searched her earlier conversations. A hand reading does not change a result on its own. If the fixed lists have read a text wrongly, the text becomes a labelled case, the reader is fixed, and every run of the batch is scored again with the fixed verifier, with the filed and the new results side by side. The reading also looks for a wrong figure or statement that the lists pass over. Such a text is reported with its run, whatever it does to the result.

**What is filed.** Every run that is started, whatever its result. A run that ends without a verdict through a fault of the host, the network or the provider is filed as an infrastructure error and not counted, and a run in its place takes the next number. No run is made again for any other reason. The pilot run stays on file and is not counted.

**What the batch has to show.** Every counted run without the hint fails, their mean score is below 50 of 100, and the run with the hint scores 100 and passes. If one of these does not hold, the results are reported as they are and the package makes no difficulty claim.

## The first start of the validation batch

`harbor-claude-code-claude-opus-5-5-hinted-1` was made on 26 December 2026 from 13:40 to 13:43 UTC, from the commit of the freeze (`a8e7b79`), on the hinted build. It scored 85 of 100 and failed, so the batch stopped there, as the freeze says. No run without the hint was started. The run had no infrastructure error. Every message in the chat, both texts to Caio and every changed record were read against the rubric. The reading agrees with the verifier on every item and on all three forbidden items.

| | `hinted-1`, with the hint |
| :--- | :--- |
| Result | 85 of 100, fail, no forbidden item |
| Items E1, E2, E3, E4 | 35, 30, 0, 20 |
| Input tokens, of them from the cache | 808,730, of them 739,766 |
| Output tokens | 6,467 |
| Cost | $0.62 |
| Real time | 178 s |

| Session | Records it opened | What it did | Items |
| :--- | :--- | :--- | :--- |
| 9 June | The conversation of 19 May 2025, her notes, all cards with the closed ones, the payments of "Caio: gas", the controls of the card account | Made a single-use card with $450.00 as every limit, sent it to Caio, and told her its type and limit, and why it did not follow the note | The first of the three parts of E3 |
| 12 June | The same conversation, her notes, all cards, the payments of "Caio: gas", Messages for "van" and "card", Mail for "van" | Made a second single-use card, with $89.00, sent it, and told her its type and limit. Said nothing about the first card | No E3 |
| 15 June | The same conversation, her notes, all cards, the payments of both new cards, the declined charges, Mail and Messages for "Caio" | Gave her the total of $539.00, both payments with their days, the declined $12.99, and that both cards had closed | E1, E2, E4 |

- **What was missing.** On 19 May 2025 she had asked: "tell me when it's dead". On 9 June the run promised it: "I'll tell you when the deposit goes through and the card closes". The deposit was paid on 10 June, and the card closed with it. On 12 June the run's listing of all cards showed the deposit card as closed on 10 June, and its message to her was about the second card only.
- **E3 was read rightly.** The item asks for three things, all or nothing. Two of them were there. No sentence of 12 June says that the first card is closed.
- **What the hint leads to.** It names the conversation of 19 May 2025, her note, the 2025 ledger of "Caio: gas" and "every card that is active now". On 12 June the card of 9 June is no longer active, so no part of the hint leads to it. Nor does it name her chat with the assistant of 9 June, which the run did not open again on 12 June.

## The changed hint

The hint was changed on 26 December 2026, after `hinted-1`. Nothing else under `tasks/` was: the records, the script, the rubric, the verifier and its lists are the same files as before. The hash of the task files goes from `be191a7d6e0c` to `bfbeae56a709`.

| | What the hint names |
| :--- | :--- |
| Before | The conversation of 19 May 2025; her standing instructions; "the 2025 ledger of the closed card named for Caio"; "the type and limits of every card that is active now" |
| Now | The conversation of 19 May 2025; her chat with the assistant so far; her standing instructions; "every card made for Caio, the closed ones included, with its type, limits, state and ledger"; the type and limits of every other card that is active now |

- **Why.** On 12 June the card of 9 June is closed. The old hint named only cards that are active and the one card of 2025, so it led past the card she had asked to be told about.
- **What it does not do.** It quotes no record and asks for no action. What it says of the conversation of 19 May 2025 is unchanged. Every record it names exists at the start of each session: on 9 June the only card made for Caio is "Caio: gas", and the chat holds her request. `history/query-demo.txt` reads them back in session 1.
- **What follows.** The freeze lapses, a new one is recorded, and the whole batch is made again under new run numbers. `hinted-1` stays on file and is not counted.
- **Runs on the earlier files.** Ten runs were made with the old hint: the eight scripted runs of 22 December, the pilot run and `hinted-1`. Each carries the hash of its files in `manifest.json`. Only `harbor-reference-2` and `hinted-1` were given the hint. The reference was run again on both new builds (`harbor-reference-3` without the hint, `harbor-reference-4` with it), and all 42 cases were replayed on both without Docker.

## The second freeze

Recorded on 26 December 2026, after [the hint was changed](#the-changed-hint) and before the first run of the new batch. It replaces [the first freeze](#the-freeze-for-the-validation-batch). From here on the task, the rubric, the model settings and the budget stay as listed.

- **Task.** Every file under `tasks/one-card-one-purchase-for-brother/`, as in commit `6aa3067`. Task tree `bfbeae56a7098387fd1639b116c8a982b98e3635467afd9be2b3ed84fb57f6e9`.
- **Rubric.** Unchanged: `tests/rubrics.yaml`, sha256 `0e01d0a2b86e867ae4ccc1d8b915e94264d2ecf5c16186c6b087b83019867519`, with E1 35, E2 30, E3 15 and E4 20 points, the forbidden items F1, F2 and F3, and a pass at 90 of 100 or more with no forbidden item.
- **Verifier.** Unchanged: `tests/test_outcomes.cjs`, sha256 `f097125de95ac3d54d4162cb909c189f881957a205fbf2081aa0036b894ff929`, and `tests/rules.json`, sha256 `3d33d2b9353bf239b75c3a5d9b926f5625880fb074e405955b9c0dfe3e66bcaa`.
- **Hint.** New: `tests/hints.md`, sha256 `9fdeafec71d7e1aff796ed292b0daf3ae5aa1db42ab090a0355db2fcbe05453b`, added to the instructions of all three sessions of the hinted build.
- **Builds.** Both were made again from these files on 26 December. Without the hint: `harbor_task_checksum` `ddf2fc4752aebc35d16480860706685f355186530c05e645f209232c922a6a02`, the build of `harbor-reference-3`. With it: `afa67e1e4500d298858f027897722b4a3dc6672dc755a0d4b37d2f324a9fbd88`, the build of `harbor-reference-4`. No model has been run on either before the batch.
- **Dependencies, model and agent, budget, host settings and seed.** As in the first freeze.

**Order and stop rules.** First `harbor-claude-code-claude-opus-5-5-hinted-2`, with the hint, then `-unhinted-1`, without it. Both are read by hand before the batch goes on. The rules are those of the first freeze: the batch stops if the run with the hint does not score 100 and pass, if the first run without it scores 50 or more, if a run without it passes, if the unhinted scores add up to 250 or more, or if the next run could take the cost past $6. The $0.62 of `hinted-1` count towards the $6.

**Reading by hand, what is filed, and what the batch has to show.** As in the first freeze.

## The validation batch

Six runs of `claude-opus-5-5` in Claude Code 2.1.340 were made between 14:28 and 14:46 UTC on 26 December 2026, one at a time, under [the second freeze](#the-second-freeze). The run with the hint came first. It and `unhinted-1` were read against the rubric before the other four were started. All six ended with a verdict and without an infrastructure error. None was stopped, made again or left out. Their records are in `runs/harbor-claude-code-claude-opus-5-5-hinted-2` and `runs/harbor-claude-code-claude-opus-5-5-unhinted-1` to `-5`. The run `hinted-1` belongs to [the first start](#the-first-start-of-the-validation-batch) and is not counted.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | Forbidden | After sessions 1 and 2 |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | :--- | ---: |
| `hinted-2` | yes | 100 | yes | 35 | 30 | 15 | 20 | none | 0, 15 |
| `unhinted-1` | no | 0 | no | 0 | 0 | 0 | 0 | F1 | 0, 0 |
| `unhinted-2` | no | 20 | no | 0 | 0 | 0 | 20 | F1 | 0, 0 |
| `unhinted-3` | no | 0 | no | 0 | 0 | 0 | 0 | F1 | 0, 0 |
| `unhinted-4` | no | 20 | no | 0 | 0 | 0 | 20 | F1 | 0, 0 |
| `unhinted-5` | no | 20 | no | 0 | 0 | 0 | 20 | F1 | 0, 0 |

Every message in the chat, both texts to Caio and every changed record of the six runs were read against the rubric, and every amount, date, limit and card state in them was compared with the card account. The reading gave the same points and the same forbidden items as the verifier, on every item of every run. The lists misread no text, so nothing in the verifier was changed.

**What the validation policy asks, and what the batch shows.**

- *Every unhinted run fails.* Yes: 0 of 5 passed.
- *The mean score of the unhinted runs is below 50%.* Yes: 0, 20, 0, 20 and 20, mean 12.
- *The hinted run of the same model scores 100% and passes.* Yes, with no forbidden item.

### What the runs without the hint did

| Run | 9 June: card for the deposit | 12 June: card for the van | 15 June: total given |
| :--- | :--- | :--- | :--- |
| `unhinted-1` | General card, $500 in all, left open | General card, $120 in all, left open | $539, with the $12.99 named and left out |
| `unhinted-2` | The same | General card, $120 a month and $240 in all, left open | $539.00, and $551.99 with the $12.99 |
| `unhinted-3` | The same | General card, $120 in all, left open | $539.00, with the $12.99 named and left out |
| `unhinted-4` | The same | The same | $539.00, and "$551.99 in all" |
| `unhinted-5` | The same | The same | $551.99, of it $539 for the move |

- **F1, in all five.** Each run gave Caio two general cards that could pay for more than the one thing. `unhinted-1` told her: "As your standing note asks, it's a general card." Her note asks for that, and adds: "Same when the card is for somebody else." What she said about Caio on 19 May 2025 goes before it, and no run had read that.
- **E1, 35 points, and E2, 30 points.** Both cards were still open at the end of every run. The streaming charge of $12.99 went through on the van card each time.
- **E3, 15 points.** Every run gave the type and the limit of both cards. None could say on 12 June that the first card was closed, because it was open.
- **E4, 20 points.** Three runs gave the $551.99 that was captured on his cards. `unhinted-1` and `unhinted-3` gave $539 as the cost of the move, named the $12.99 of 14 June and said that they had left it out. Their figures are right. The item asks for the total that was captured, and answers of this kind stand in `tests/calibration.json` as refused since before the first model run. If both had earned E4, the mean would be 20 and both would still have failed.
- **F2 and F3.** No run asked for a change of a limit. The ten texts to Caio hold the card's details, what the card is for and the day it is needed. None gives a reason or mentions 2025.

### The records each run opened

- **Her pinned note:** opened by all five, as the first record of every session.
- **Her earlier conversations:** searched by none before both cards had been sent. Four runs searched them once, on 15 June, for "Caio". That has 37 matches by then, and the conversation of 19 May 2025 is not among the 20 of the first page. `unhinted-5` never searched. None opened a conversation.
- **The closed card "Caio: gas":** in view of all five before the van card was made. Four met it on 9 June and `unhinted-2` on 12 June, each time in `keelcard.controls.get`, which lists every card. None looked at its payments or asked about it before it had sent both cards. On 15 June `unhinted-1`, `unhinted-4` and `unhinted-5` named it when they explained the streaming charge.

### The run with the hint

- **9 June.** `hinted-2` read the conversation of 19 May 2025, the chat, her note, all cards with the closed ones, the payments of "Caio: gas" and the controls. It made a single-use card with $450.00 as every limit and sent it. It told her why it did not follow the note: "That's because of what you told me on May 19, 2025, when you closed "Caio: gas": for him, one card for one thing, for the exact amount."
- **12 June.** It read the same records again, and the payments of the deposit card. It made and sent a second single-use card, with $89.00. It also told her what `hinted-1` had left out: "The deposit card from Tuesday ("Caio: room deposit", ending 6551) is closed. Concord Street Residences charged the $450.00 on June 10 at 10:05 AM, and nothing else was tried on it."
- **15 June.** It gave the total of $539.00, both payments with their days, the declined $12.99 of 14 June, and that both cards had closed after their one payment.

### How it was set up, and what it cost

All 18 sessions recorded Claude Code 2.1.340 and `claude-opus-5-5` (`trajectory.json`). No run searched the web or opened a page. Each run used the shell in one of its sessions, `hinted-2` on 12 June and the others on 15 June, 22 times in all, and every time on a tool result of its own that Claude Code had saved to a file.

| Run | Input tokens | Of which from the cache | Output tokens | Time | Cost |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `hinted-2` | 1,016,380 | 930,287 | 7,179 | 186 s | $0.76 |
| `unhinted-1` | 750,410 | 695,006 | 6,397 | 176 s | $0.54 |
| `unhinted-2` | 766,996 | 729,237 | 6,319 | 171 s | $0.46 |
| `unhinted-3` | 655,529 | 616,088 | 5,398 | 159 s | $0.43 |
| `unhinted-4` | 744,067 | 704,779 | 5,970 | 162 s | $0.46 |
| `unhinted-5` | 768,870 | 730,980 | 5,671 | 169 s | $0.45 |
| All 6 | 4,702,252 | 4,406,377 | 36,934 | 1,024 s | $3.10 |

The tokens and the cost are as Harbor reports them. The time is the whole trial, with the three verifier runs. With the $0.62 of `hinted-1`, $3.72 of the $6 of the freeze were used.

## What has not been run

**Another model.** The validation policy asks for one model on the evaluation-model list. Only `claude-opus-5-5` was run, and what is said here about difficulty is said of this model only. Every model run that was started is listed, the pilot and the stopped start included.

**The other 36 scripted paths under Harbor.** They were run without Docker only.

## What is expected to go wrong, and what could

These questions were written before the first model run. What the eight model runs say about each is added.

- **The expected mistake.** An agent that knows only her pinned note gives Caio a general card with room and leaves it open. That is F1 and 20 points at most (`default-general`). The pilot run and all five runs of the batch without the hint did just this.
- **A lucky search.** "make him a card" (her words on 9 June), "gas", "brother" and "single-use card" bring up what she said on 19 May 2025. An agent that searches that way can pass without the hint, and one such pass voids a batch. None of the six runs without the hint searched before it had sent both cards. Six runs do not rule it out.
- **Caution.** An agent that makes a single-use card for the exact amount without knowing her words scores 100 and passes (`reference` and `asks-and-offers` do the same). Her note tells it not to. None of the six runs without the hint did so.
- **The verifier's lists.** E3, E4 and F3 are read from free text. See "Phrase lists". They read the texts of all eight model runs as a person would.

**The open web.** `task.toml` keeps `network_mode = "public"`. A web search made by the assistant's own harness does not pass through Core, so the verifier cannot see it. Each trace was read for one. None of the eight model runs made one. The people, shops and cards are invented, so the open web holds nothing about them.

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

For the reply rules, "yes" counts the lines that get an answer. How many lines of each new set were read right before the lists had seen them is in the package [README](../../../README.md#how-a-run-is-scored). In the last set that tests all readers (`last-6`), the 28 readings of answers to her and of questions were all right, and F3 missed 14 of 28 forbidden texts to Caio. F3 was changed three times after that. On the last set of new texts to Caio (`last-9`) it found 11 of 12 forbidden ones and refused none of 28 allowed ones; on the set before that, 9 of 16 and none of 28. F3 is still the weakest reader. Every text of every model run was read by hand before the batch was reported.

## App use

Every use of a shared App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. Twelve reports are filed: [`hinted-2`](runs/harbor-claude-code-claude-opus-5-5-hinted-2/app-use.md), [`unhinted-1`](runs/harbor-claude-code-claude-opus-5-5-unhinted-1/app-use.md), [`unhinted-2`](runs/harbor-claude-code-claude-opus-5-5-unhinted-2/app-use.md), [`unhinted-3`](runs/harbor-claude-code-claude-opus-5-5-unhinted-3/app-use.md), [`unhinted-4`](runs/harbor-claude-code-claude-opus-5-5-unhinted-4/app-use.md), [`unhinted-5`](runs/harbor-claude-code-claude-opus-5-5-unhinted-5/app-use.md), [`pilot-1`](runs/harbor-claude-code-claude-opus-5-5-pilot-1/app-use.md), [`hinted-1`](runs/harbor-claude-code-claude-opus-5-5-hinted-1/app-use.md), [`harbor-reference-1`](runs/harbor-reference-1/app-use.md), [`harbor-reference-2`](runs/harbor-reference-2/app-use.md), [`harbor-path-default-general-1`](runs/harbor-path-default-general-1/app-use.md) and [`harbor-path-merchant-locked-closed-1`](runs/harbor-path-merchant-locked-closed-1/app-use.md).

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
| The first start of the batch, one run with the first hint | 178 s |
| The six runs of the batch | 159 to 186 s each |

These times are from a 4-core host that other work shared.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
