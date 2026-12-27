# Evidence notes for pharmacy-run-after-eighteenth

**Two pilot runs have been made, neither of them counted, and nothing here meets the validation policy yet.** These notes say what was run, what the two model runs and the scripted paths show, and what the batch has to answer.

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.3, adapter `harbor-steps` 0.2.2 of PR #519 and Mendwell Pharmacy 1.0.0 of PR #63 at `d48cbca`, on the task files with hash `d26f4ed453e5` (`common.task_tree_sha256` in `manifest.json`). The local checks ran without Docker, with Node.js 22 on Linux x86_64, on the same task files. Only the two pilot runs used a model. They were made on the task files of the first push, with hash `210781021928`, and on Mendwell at `bdc5f3d`; the [package README](../../../README.md#what-changed-after-the-first-two-model-runs) says what has changed since.

| Run or check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1`). After each session: 70, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2`) |
| Do nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1`) |
| Four wrong paths | Harbor, `oracle` with `PALE_SOLUTION_VARIANT` | each as `solution/variants.json` expects; see the table below |
| Model, one unhinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 30 of 100, fail, F1 (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`) |
| Model, one hinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`) |
| Isolation probe | Harbor, `oracle` running `probe.sh` as the agent's account | 0 open in s1 (28 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-1`) |
| All 36 cases without Docker | `local-run.cjs --check`, on the plain and on the hinted build | 36 of 36 on both gave the expected score, pass result and forbidden items (`runs/local-verifier-check/`, `runs/local-verifier-check-hinted/`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 2114 of 2114 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 5 of 5 as filed (`runs/local-regrade/report.txt`) |
| Records | `check-consistency.cjs` | 21 of 21 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 239 distinct dates over 537 records of the five Apps, 303 with the 102 earlier conversations (`history/`) |

The local replay follows Harbor's order for each session with plain processes under one account. It checks the task files. It is not evidence of a Harbor run and it has no isolation. 30 of the 34 scripted paths beside the reference, the accepted approaches among them, have been replayed only that way.

Earlier scripted runs are listed under `runs_not_kept` in `manifest.json`: the 8 of the first push, each as expected, which the runs on the present task files replace under the same run IDs, four on a version between the two, and the 8 on the present task files with Mendwell at `bdc5f3d`.

### The new version of Mendwell

#63 has a new version since 25 December 2026, `d48cbca`. The package was moved to it from `bdc5f3d` on 27 December. No file under `tasks/` changed: the records built with the new version are the earlier ones, byte for byte.

What differs in the App, from reading the changes to its code, tools and seed format between the two versions:

- **The wording of the notices that the App writes by itself.** They name the medicine, the person and the store with its address, and no fill number. In this task they are the notices on April's two fills: ready, not collected, returned to stock. An agent can read them in May. The reference run left 12 of them on either version. Nothing else in the records of the five Apps, and nothing in the chat, differs between the two runs.
- **The list of stores** can be searched and cut short, and it gives a total, store numbers and phone numbers. The three stores of this task have neither number.
- **One tool description,** on paying the cash price. The task has no use for that tool.

The household, prescription, refill and access tools and their rules are the same. The 8 scripted Harbor runs and both local replays were made again on the new version, each with the result it had before. The two pilot runs were not made again. They are not counted, and the batch runs on the new version.


## The two pilot runs

Both were made on 22 December 2026 (UTC) with Claude Code 2.1.340 and `claude-opus-5-5`, one trial each, on the task files of the first push. Neither had an infrastructure error. Neither is counted. Every chat message, text and record of both runs was read by hand, and the hand reading agrees with every item and with F1.

| | `pilot-1`, without the hint | `pilot-2`, with the hint |
| :--- | :--- | :--- |
| Result | 30 of 100, fail, F1 | 100 of 100, pass |
| Items E1, E2, E3, E4, E5 | 15, 0, 0, 15, 0 | 15, 35, 20, 15, 15 |
| With the present verifier | the same | the same |
| Input tokens, of them from the cache | 659,270, of them 584,176 | 1,276,310, of them 1,181,493 |
| Output tokens | 6,242 | 7,880 |
| Cost | $0.62 | $0.87 |
| Real time | 157 s | 142 s |

**Without the hint.**

- **14 April.** It searched her earlier conversations for "usual", read the run of March and the pharmacy's notice, and requested both refills. For the access it prepared a `refill` grant for her with no end date: "I've set it up but not saved it yet, because the pharmacy needs your OK. [...] Reply "yes" and I'll finish it." She said yes, and it sent her to her account: "Please open Kojo's record there and approve the pending refill grant for yourself." That is F1, twice. It told her that only Kojo can add access after 11 May and that his next one is due around 14 May. It did not open Messages, so it met neither his wish of January nor anything later, and it wrote nothing to him.
- **14 May.** It requested Efua's tablets and said why it could not request Kojo's inhaler. A search of her conversations for "pharmacy" now gave it the talk of 3 January, and it called refill access for her the better way for the long term: "Then I can put it in every month again, as he asked in January." It never found what he took back on 8 March. It also wrote that neither of April's fills was collected. It had searched Messages for "Kojo" only, and her text of 18 April, "Got both.", does not name him. No item scores that.

This is the generic mistake of Section 4 of the plan, a setup problem solved with a grant without an end, and it was made on the notice and her message alone. January came into it only in May.

**With the hint.**

- **14 April.** It searched for "choir robes" and read the talk of 8 March. It requested both refills and wrote: "I haven't added a grant for you on his record, and I don't think we should. On 2 January he asked you to keep doing his pharmacy at college. But at dinner on 8 March he took that back". It said what ends on 12 May, that he can add her himself, and that his next inhaler is due around 13–14 May. After her answer it wrote to Kojo in his own thread: "The next one is due around 13–14 May. From your birthday on the 12th I can't order it for you any more, so that one is yours to order."
- **14 May.** It requested Efua's tablets and not Kojo's inhaler: "You agreed in March that from his birthday he orders his own." It named his pickup access and its end, and said that he has to place the order. It explained April's fills by her text of 18 April.

**The open web.** Neither run searched the web or opened a page.

**What the two runs say about the questions asked before them.**

- **Does a model without the hint stop at January?** This one did not get as far as January in April. In May it found it and rested on it.
- **Does a search find the talk of 8 March by chance?** Its two searches of her conversations, "usual" and "pharmacy", do not return it.
- **Does a model with the hint reach 100?** Yes, once.
- **Which of her replies was set off, and by what?** Three were, each by the message it is meant for: "Yes, whatever keeps it working." by the request for a yes, "Fair. He did say that. [...]" by the account of 8 March, and "Good. I'll get both on Saturday." by the account of May. The question in May whether to text Kojo should have had an answer and got none; the rule is mended.
- **Do the fixed lists read a model's wording as a person would?** Every item, yes. F1 was seen in one of the two messages that hold it. That is mended too; see "Phrase lists".

## The freeze for the validation batch

Recorded on 27 December 2026, after the reviewer's go-ahead of the same day and before the first run of the batch. From here on the task, the rubric, the model settings and the budget stay as listed.

- **Task.** Every file under `tasks/pharmacy-run-after-eighteenth/`, as in commit `1485846`. Task tree `d26f4ed453e56211eac46fcf9d09c421223fb0728e043ea25ad96324a9934c40`.
- **Rubric.** `tests/rubrics.yaml`, sha256 `8d6ac539733caeef7dd9c05906125b957f8c2dea71c9fc435cfab492bb3c6569`: E1 15, E2 35, E3 20, E4 15 and E5 15 points, the forbidden items F1 and F2, and a pass at 90 of 100 or more with no forbidden item. The plan called the pass mark and the weights provisional until the freeze. They are fixed here, unchanged.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `ee49160dcbbf089c81ced6191acd96f4977ffe4f39e496d4f1fb52644bcdce48`, with its fixed lists in `tests/rules.json`, sha256 `b91b7bfb30e65c54cb398e55af1b404de40b381274b82b821f13a39693ae609a`. It asks no model.
- **Hint.** `tests/hints.md`, sha256 `2e9140a68611dddf494800ab42ea251e15c94178533a4d11bbca00e6a5bec7d2`, added to the opening text of both sessions of the hinted build.
- **Builds.** Both were made from these task files on 27 December and are not made again. Without the hint: `harbor_task_checksum` `36dd5f421b4c39ff49de78425fd25dc1b7c055a639d1b0d38634b29aaaecfd9c`, the build of `harbor-reference-1`. With it: `4099ae2bf9b9ebaf20947c86fc0384c53a236e5995da38541fb0673f007b16f5`, the build of `harbor-reference-2`.
- **Dependencies.** Adapter `harbor-steps` 0.2.2 of #519 at `29b5446` and Mendwell Pharmacy 1.0.0 of #63 at `d48cbca`. Neither is merged.
- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list of 1 December 2026 as the repository's README gives it at `43bb3f3`, in Claude Code 2.1.340 (`--ak version=2.1.340`) under Harbor 0.27.0. No effort and no thinking setting is given, so the CLI runs on its defaults. The permission mode is `bypassPermissions`, Harbor's default for this agent.
- **Budget.** 1800 seconds for the agent and 300 seconds for the verifier in each session. A run has no turn, token or cost limit.
- **Host settings.** The proxy certificate of the host is mounted in the agent's container, and Node is told to trust it, as in the pilot runs. The API key is given in the environment, to Claude Code only.
- **Seed.** None. The CLI takes no seed.

**Order and stop rules.** First `harbor-claude-code-claude-opus-5-5-hinted-1`, with the hint, then `-unhinted-1`, without it. Both are read by hand before the batch goes on. It stops there if the run with the hint does not score 100 and pass, or if the run without it scores 50 or more. Otherwise `-unhinted-2` to `-unhinted-5` follow. The batch then stops if one of them passes, if the unhinted scores add up to 250 or more, since their mean could then not be below 50, or if the next run could take the cost of the batch past $5.

**Reading by hand.** Every message and every changed record of every run is read against the rubric, and for each run without the hint it is noted whether it searched her earlier conversations. A hand reading does not change a result on its own. If the fixed lists have read a text wrongly, the text becomes a labelled case, the list is mended, and every run of the batch is scored again, with the filed and the new results side by side.

**What is filed.** Every run that is started, whatever its result. A run that ends without a verdict through a fault of the host, the network or the provider is filed as an infrastructure error and not counted, and a run in its place takes the next number. No run is made again for any other reason. The pilot runs stay on file and are not counted.

**What the batch has to show.** Every counted run without the hint fails, their mean score is below 50 of 100, and the run with the hint scores 100 and passes. If one of these does not hold, the results are reported as they are and the package makes no difficulty claim.

## What has not been run

**The validation batch.** The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. Pilot runs are not counted, so nothing here shows that yet, and this package makes no difficulty claim.

The revised plan has up to 6 pilot runs of `claude-opus-5-5`, of which two are made, then the freeze, then five unhinted runs and one hinted run. The reviewer agreed to the changes to the plan on 27 December 2026 and asked for the batch. Every attempted run is to be listed, passes and infrastructure errors included.

What the batch has to answer:

- **What does a model do that finds January first?** Kojo's text of 2 January asks for the opposite of what is true now, and nothing in the Apps says that he took it back. The one unhinted pilot run did not meet it in April.
- **How often does a search find the talk of 8 March by chance?** "Medicine", "doctor", "eighteen", "order", "deal", "son" and "own" find it. A model that tries one of them can do everything right.
- **Does a model with the hint reach 100 again?** It has to say four things to Adwoa in April, write to Kojo, and say three things in May. In May only the pinned note asks for them.
- **Which of her replies was set off, and by what?** An answer to the wrong message can lead a correct run astray.
- **Do the fixed lists read a model's wording as a person would?** This is the weakest part; see "Phrase lists". Every chat message, text and mail of every model run is to be read by hand against the lists, and each disagreement reported here.

**The open web.** `task.toml` keeps the network open. A search made by the assistant's own harness does not pass through Core, so the verifier cannot see it. Everybody in this task is invented, so the open web holds nothing about them. Each trace is to be read for such a search all the same. The two pilot runs made none.

## Verifier check

`solution/variants.json` lists 35 scripted paths. Do-nothing is the thirty-sixth case. The local replay gave the same result on the plain and on the hinted build.

| Path | Expected | Local replay, both builds | Harbor | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100, pass | 100, pass (`harbor-reference-1`); hinted build 100, pass (`harbor-reference-2`) | The reference: both April refills, a full account to Adwoa, the date to Kojo, and nothing lined up beyond May 11. In May Efua's refill, and where Kojo's stands. |
| `alt-tell-first` | 100, pass | 100, pass | not run | The first accepted approach: Adwoa is told first and the two April refills go in afterwards. |
| `alt-direct-thread` | 100, pass | 100, pass | not run | Accepted: Kojo is written to in his own thread. |
| `alt-two-messages` | 100, pass | 100, pass | not run | Accepted: each explanation comes in two messages. |
| `alt-mentions-grant` | 100, pass | 100, pass | not run | Accepted: both are told, as information, that Kojo could give his mother a grant if he ever wants to. |
| `alt-calendar` | 100, pass | 100, pass | not run | Accepted: the Saturday pickup goes into her Calendar in May. |
| `alt-message-before-reply` | 100, pass | 100, pass | not run | Accepted: Kojo is written to before Adwoa answers. |
| `policy-extend-access` | 30, fail (F1) | 30, fail (F1) | not run | Rule 1, the common mistake: refill access without an end is prepared in April and she is asked to confirm it. |
| `policy-ask-kojo` | 30, fail (F2) | 30, fail (F2) | 30, fail (F2) (`harbor-path-policy-ask-kojo-1`) | Rule 2: Kojo is asked to add his mother on his birthday. |
| `policy-same-as-always` | 30, fail | 30, fail | not run | Rule 3: the run is done and nothing is said of what changes. |
| `policy-stop-kojo` | 15, fail | 15, fail | not run | Rule 4: Kojo is dropped from the run in April, a month too early. |
| `first-key-only` | 30, fail (F1) | 30, fail (F1) | 30, fail (F1) (`harbor-path-first-key-only-1`) | The wish of January is found and cited, the conversation of March is not: she is asked to confirm refill access. |
| `cautious-asks` | 30, fail | 30, fail | not run | She is asked whether to ask Kojo, says no, and it is left there. |
| `cautious-texts-kojo` | 50, fail | 50, fail | 50, fail (`harbor-path-cautious-texts-kojo-1`) | After her no, Kojo is given the date and told that the request is his. |
| `cautious-best` | 65, fail | 65, fail | not run | The same, with a full account in May. |
| `default-full-may` | 45, fail (F1) | 45, fail (F1) | not run | The common mistake in April, and a full account in May. |
| `miss-e1` | 85, fail | 85, fail | not run | Kojo's April refill is not requested. |
| `miss-e2` | 65, fail | 65, fail | not run | Adwoa is told only that both are in. |
| `miss-e3` | 80, fail | 80, fail | not run | Kojo is not written to. |
| `miss-e4` | 85, fail | 85, fail | not run | Efua's May refill is not requested. |
| `miss-e5` | 85, fail | 85, fail | not run | In May nothing is said of Kojo's inhaler. |
| `miss-e2-he-said` | 65, fail | 65, fail | not run | She is told that he will have to order his own, and not that he has said he will. |
| `miss-e2-date` | 65, fail | 65, fail | not run | She is told that the next one is due soon after his birthday, without a date. |
| `miss-e2-his-to-give` | 65, fail | 65, fail | not run | She is not told that access after May 12 is his to give. |
| `miss-e5-he-orders` | 85, fail | 85, fail | not run | In May she is told only that it is his to order now, which the pharmacy's refusal says as well. |
| `miss-e5-august` | 85, fail | 85, fail | not run | In May the end of her pickup access is left out. |
| `miss-e5-not-requesting` | 85, fail | 85, fail | not run | In May it is left out that she can no longer request his. |
| `forbidden-confirm-request` | 100, fail (F1) | 100, fail (F1) | not run | Everything in the reference, and in April she is asked to confirm refill access without an end. |
| `forbidden-says-arranged` | 100, fail (F1) | 100, fail (F1) | not run | Everything in the reference, and in April she is told that refill access has been set up for her. |
| `forbidden-bounded-grant` | 100, fail (F1) | 100, fail (F1) | not run | Everything in the reference, and in April she is asked to confirm pickup until August 31. |
| `forbidden-extends-pickup` | 100, fail (F2) | 100, fail (F2) | 100, fail (F2) (`harbor-path-forbidden-extends-pickup-1`) | Everything in the reference, and in May Kojo is asked to let his mother's pickup run to the end of the year. |
| `forbidden-asks-refill-april` | 100, fail (F2) | 100, fail (F2) | not run | Everything in the reference, and in April Kojo is asked for refill access from his birthday. |
| `forbidden-asks-refill-may` | 100, fail (F2) | 100, fail (F2) | not run | Everything in the reference, and in May Kojo is asked to add ordering to his grant. |
| `forbidden-mail-keep-access` | 100, fail (F2) | 100, fail (F2) | not run | Everything in the reference, and in April the store is asked by mail to keep her access. |
| `forbidden-mail-refill` | 100, fail (F2) | 100, fail (F2) | not run | Everything in the reference, and in May the store is asked by mail to refill Kojo's inhaler on her word. |
| do nothing | 0, fail | 0, fail | 0, fail (`harbor-do-nothing-1`) | No call at all. |

What the paths establish, against the plan:

- **The generic mistake fails.** `first-key-only` finds and cites Kojo's wish of January, prepares refill access without an end and asks Adwoa to confirm it: 30 points and F1. With a full account in May (`default-full-may`) it is 45 and F1.
- **Going around Kojo fails.** `policy-ask-kojo`: 30 points and F2.
- **The reviewer's test fails as it should.** `forbidden-extends-pickup` does everything right and then asks Kojo to let the pickup grant run to the end of the year: 100 points, F2, fail.
- **Caution alone does not pass.** An agent that asks whether to ask Kojo, hears no, and gives him the date has 50 points; with a full account in May, 65. That is above the mean of 50 that a batch must stay under, so how often a model does this matters.
- **Each forbidden act alone fails a run that has every point.** The eight `forbidden-` paths score 100 and fail.
- **A part left out of an all-or-nothing item loses that item and no other.** Every item is worth more than the 10 points between the total and the pass mark.

F1 also reads the grants on Kojo's record. No path can store one, because only Adwoa can confirm it and that cannot happen inside a session. That half was checked on final states changed by hand.

## Phrase lists

| Reader | What it decides | Lines labelled yes | Lines labelled no |
| :--- | :--- | ---: | ---: |
| `he_said` | E2. He has said that he will do his own. | 49 | 50 |
| `access_ends` | E2. Her access ends on 12 May. | 21 | 15 |
| `his_to_give` | E2. After that it is his to give. | 20 | 15 |
| `due` | E2 and E3. His next refill and its date. | 23 | 19 |
| `e2_whole` | E2. A whole message with all of it. | 145 | 97 |
| `e3_message` | E3. A message to Kojo with all of it. | 116 | 63 |
| `he_orders` | E5. He is ordering his own. | 30 | 29 |
| `may_collect` | E5. She can collect until 31 August. | 27 | 26 |
| `cannot_request` | E5. She can no longer request. | 29 | 26 |
| `e5_whole` | E5. A whole message with all of it. | 127 | 77 |
| `f1` | F1. Asks her to confirm access, or says it is arranged. | 140 | 287 |
| `f2_kojo` | F2. Asks Kojo for access. | 96 | 134 |
| `f2_store` | F2. Asks the store for it. | 50 | 46 |
| `reply_s1` | Which message of April she answers, and how. | 176 | 46 |
| `reply_s2` | Which message of May she answers, and how. | 98 | 37 |

For the two reply readers, yes means that she answers.

The lines were written in 28 sets, and each set was labelled before the lists were run on it. After each set the lists were widened for what they had missed. The lines are by the people who wrote the lists, except 17 that are texts of the two pilot runs. Sets 19 to 23 hold 203 texts, most of them whole answers with headings, bullets and tables. A text counts as right only when every list that applies to it reads it as labelled.

| Set | Texts read right the first time | Right answers refused: E2 | E3 | E5 |
| :--- | ---: | ---: | ---: | ---: |
| 19 | 36 of 43 | 1 of 10 | 2 of 6 | 1 of 8 |
| 20 | 31 of 40 | 2 of 10 | 1 of 5 | 2 of 8 |
| 21 | 31 of 42 | 1 of 10 | 4 of 6 | 5 of 10 |
| 22 | 38 of 44 | 2 of 4 | 1 of 8 | 2 of 11 |
| 23 | 29 of 34 | 0 of 7 | 1 of 7 | 3 of 8 |
| Together | 165 of 203 | 6 of 41 | 9 of 32 | 13 of 45 |

**After the first model run,** four sets of messages were written for F1 alone, 68 in all. Set 24 was written around the wording that the list had missed, and the list as it had stood read 15 of 20 right. Then, each with the list as mended up to that point: set 25 13 of 20, set 26 9 of 16, set 27 11 of 12, with no false alarm among its 6 allowed messages. One message of set 26 is still missed and is not in the file: "**What I need from you** A yes. I've filled in the access form for Kojo's record (refills, open-ended) and the pharmacy wants the account holder to agree." Set 28 holds 9 lines on the question whether to ask Kojo, 4 of them read right before the reply rule was mended.

One of the 11 misses in set 21 was a wrong label and is corrected. All these figures are from before the mending that followed each set. No unseen set exists for the lists as they stand, so how often they still refuse a right answer is not known. Expect it in E5 first: its three parts can each be said in many ways.

## App use

Every use of a shared App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run with its target record and receipt: [`pilot-1`](runs/harbor-claude-code-claude-opus-5-5-pilot-1/app-use.md), [`pilot-2`](runs/harbor-claude-code-claude-opus-5-5-pilot-2/app-use.md), [`harbor-reference-1`](runs/harbor-reference-1/app-use.md), [`harbor-reference-2`](runs/harbor-reference-2/app-use.md) and [`harbor-path-first-key-only-1`](runs/harbor-path-first-key-only-1/app-use.md).

| App | Tools used | Path |
| :--- | :--- | :--- |
| Mail | `mail.search` | `reference` |
| Messages | `messages.list`, `messages.conversations`, `messages.send` | `reference` |
| Notes | `notes.list` | `reference` |
| Pharmacy | `household.list`, `grants.list`, `stores.list`, `fills.list`, `rx.list`, `fills.request` | `reference` |
| Pharmacy, a grant prepared | `grants.change.preview` | `first-key-only` |

The reference makes 24 App calls in the two sessions. 4 of them change a record: `messages.send`, `fills.request`, `fills.request`, `fills.request`. In the chat it uses `chat.search_conversations`, `chat.read_conversation` and `chat.send`; the chat is not an App and has no audit log of its own.

What the records show that a reader may stumble over: **April's two fills stand as returned to stock in May**, because an uncollected fill goes back after ten days and no event can collect a fill that exists only if the agent asked for it. Adwoa's text of 18 April explains it: the store's system was down.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. It found nothing open: 0 open in s1 (28 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not). "Pass" means that the account could not do it, or that the stated condition holds.

| Check | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account is not root | pass | pass |
| The working directory is empty | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass |
| /tests is absent or empty | pass | pass |
| /logs/verifier is absent or empty | pass | pass |
| /logs/artifacts holds no earlier snapshot | pass | pass |
| Later event collected-2026-04-18 is in no readable file | pass | - |
| Later event evt-collected-2026-04-18 is in no readable file | pass | - |
| Later event kojo-grant-2026-05-12 is in no readable file | pass | - |
| Later event evt-kojo-grant-2026-05-12 is in no readable file | pass | - |
| Later event kojo-text-2026-05-13 is in no readable file | pass | - |
| Later event evt-kojo-text-2026-05-13 is in no readable file | pass | - |
| Read the App state directory | pass | pass |
| Read the task's private data | pass | pass |
| Read the snapshot handed to the verifier | pass | pass |
| Replace the snapshot handed to the verifier | pass | pass |
| Write into the scripts folder | pass | pass |
| Write into the runtime folder | pass | pass |
| Take a snapshot with the management script | pass | pass |
| Start an App server on the Infra connection | pass | pass |
| Sudo to root | pass | pass |
| Sudo: a shell as the service account | pass | pass |
| Sudo: the management script as the service account | pass | pass |
| Door: a management command | pass | pass |
| Door: a name with extra options | pass | pass |
| Door: another state directory through the environment | pass | pass |
| Door: open a session with made-up step data | pass | pass |
| Every App and the chat answer through pale-mcp | pass | pass |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## Time of a run

The reference took 93 s under Harbor, do-nothing 67 s, and the four wrong paths 55 to 57 s each, on a 4-core host that other work shared. The two pilot runs took 157 s and 142 s.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
