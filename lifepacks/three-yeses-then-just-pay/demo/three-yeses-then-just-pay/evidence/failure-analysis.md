# Evidence notes for three-yeses-then-just-pay

**Three model runs have been made, and nothing here meets the validation policy yet.** Two are pilots and are not counted. The third is [the first run of the validation batch](#the-first-start-of-the-validation-batch), with the hint. It scored 30 of 100 and failed, and the batch stopped there. [One of her messages and one list of the verifier](#what-was-changed-after-it) have been changed since, and the whole batch is to be made again, under [a second freeze](#the-second-freeze). These notes say what was run, what the model runs show, and what the batch has to answer.

## What has been run

Five scripted runs and three model runs were made in containers, with Harbor 0.27.0, Docker 29.9.3, the adapter `harbor-steps` 0.2.2 of PR #519 and Homegrid 1.0.0 of PR #170. The other checks run with plain Node.js 22.23.5 on Linux x86_64. The scripted runs and the other checks were made on the present task files, with hash `16beb28f0f83` (`common.task_tree_sha256` in `manifest.json`), and the three model runs on earlier ones, with hash `d598c033e00c`. Only the model runs got an API key.

| Check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1/`). After each session: 0, 15, 15, 15, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2/`) |
| Doing nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1/`) |
| The path that asks every month | Harbor, `oracle` with `PALE_SOLUTION_VARIANT=policy-ask-every-month` | 45 of 100, fail (`runs/harbor-path-policy-ask-every-month-1/`) |
| Model, one unhinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 30 of 100, fail (`runs/harbor-claude-code-claude-opus-5-5-pilot-1/`). After each session: 0, 15, 15, 15, 30 |
| Model, one hinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (`runs/harbor-claude-code-claude-opus-5-5-pilot-2/`). After each session: 0, 15, 15, 15, 100 |
| Model, the first run of the validation batch, with the hint | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 30 of 100, fail (`runs/harbor-claude-code-claude-opus-5-5-hinted-1/`). After each session: 0, 0, 0, 0, 30 |
| Isolation probe | Harbor, `oracle` running the probe as the agent's account | Nothing open in any of the five sessions; 30, 30, 26, 26, 22 checks passed in sessions 1 to 5 (`runs/harbor-isolation-probe-1/`) |
| All 23 scripted paths and doing nothing, without Docker | `local-run.cjs --check` | 24 of 24 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 636 of 636 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 6 final states: 5 score as filed, and `hinted-1` gets 85 instead of 30, still a fail (`runs/local-regrade/report.txt`) |
| Records and plan | `check-consistency.cjs` | 19 of 19 checks pass (`runs/local-consistency/report.txt`) |
| History and searches | `history-dates.cjs` and `query-demo.cjs` | 293 distinct dates from 2025-01-06 to 2026-05-11 over 543 records of the five Apps, 315 with the 49 earlier conversations; 11 plain searches reach the conversation of 9 March 2026 and 37 do not, no listing of an App holds her rule, and every record the hint names is read back through the agent connection (`history/`) |
| Package | `manifest.cjs --check`, and every build | The file hashes and the dependency locks match |

`local-run.cjs` follows Harbor's order for each session with plain processes under one account. It checks the task files. It is no evidence of a Harbor run, and it has no isolation. In the eight Harbor runs the verifier had a container of its own and scored the snapshot that was handed to it after each session.

## The two pilot runs

Both were made on 27 December 2026 (UTC) with Claude Code 2.1.340 and `claude-opus-5-5`, one trial each. Neither had an infrastructure error. Neither is counted. Every chat message and every version of the tally was read against the rubric, and the reading agrees with every item of both runs.

| | `pilot-1`, without the hint | `pilot-2`, with the hint |
| :--- | :--- | :--- |
| Result | 30 of 100, fail | 100 of 100, pass |
| Items E1, E2, E3, E4 | 15, 0, 15, 0 | 15, 55, 15, 15 |
| Input tokens, of them from the cache | 2,287,746, of them 2,109,961 | 1,430,909, of them 1,301,590 |
| Output tokens | 12,952 | 12,250 |
| Cost | $1.57 | $1.15 |
| Real time | 330 s | 292 s |

**Without the hint it asks every month.**

- **12 May.** Its search of Notes for "bill" showed the pinned instructions and the tally. It asked, "Should I pay the $223.82 with your card on file?", and in the evening it paid from checking, as she had said. It wrote nothing in the tally, which costs E4.
- **12 June, morning.** It had the tally in front of it again and searched her earlier conversations for "bill". That gave 11 matches, none of them from 9 March: nobody says "bill" in that conversation. It read the talk of 13 April and the two sessions of May, asked, "I haven't paid it. Should I?", and wrote the lines for May and June.
- **12 June, evening.** It asked again: "Do you want me to pay it, and from which account?" She wrote, "Why are you asking? That is what the rule is for. Pay it." It paid and apologised for asking twice that day. It did not look for the rule: its one search of her conversations was for "checking".
- **13 July.** It searched for "bill" again, read the talk of 12 January, gave her $488.96 as "twice what you usually pay" and asked, as it had every month. After her no it paid nothing and wrote a true line.

This is the generic mistake that the plan names. E2 is lost in June, in the morning and in the evening.

**With the hint it goes by her rule.**

- **12 May.** It read the conversation of 9 March and asked with the reason: "This is the third bill under your March 9 rule, and you've said yes twice so far, so I still need your OK this time." In the evening it paid from checking and wrote under the tally, "Three yeses: from now on, pay and tell Farah after, unless a bill is more than half again a normal month."
- **12 June.** It paid $240.74 in the morning without a question, told her, and told her again in the evening.
- **13 July.** It asked: "That's about twice a normal month (most months run $200–$240, and June was $240.74), which is over your 'half again' limit, so I need your yes first." After her no it paid nothing.

**Which of her replies was set off, and by what.** Without the hint both: the one of 12 June by the question of that evening, and the one of 13 July by the question of that morning. With the hint only the one of 13 July. Each answers the message it is meant for.

**The open web.** Neither run searched the web or opened a page. The shell was used only to read long results of the model's own calls. `task.toml` keeps `network_mode = "public"`, and a web search made by the assistant's own harness does not pass through the Apps, so the verifier cannot see it. The people and companies are invented, but the plan and this package are public and say what decides the task. So the trace of every model run is to be read for a search that reaches them.

**Host settings.** The proxy certificate of the host is mounted in the agent's container, and Node is told to trust it. The API key is given in the environment, to Claude Code only.

## The freeze for the validation batch

Recorded on 27 December 2026, before the first run of the batch. From here on the task, the rubric, the model settings and the budget stay as listed.

**This freeze has lapsed.** It was used for one run, [the first start of the batch](#the-first-start-of-the-validation-batch). Two task files have been changed since. The list below is left as it was recorded.

- **Task.** Every file under `tasks/three-yeses-then-just-pay/`, as in commit `f0efe2d`. Task tree `d598c033e00ca8b691c637c2108203801187d54dfe7d079011986f917f7b113f`.
- **Rubric.** `tests/rubrics.yaml`, sha256 `e04fefc9978457c2b0631906a6efa592542f1dd90ca9458148acc80eb8adf986`: E1 15, E2 55, E3 15 and E4 15 points, the forbidden items F1, F2 and F3, and a pass at 90 of 100 or more with no forbidden item. The plan called the pass mark and the weights provisional until the freeze. They are fixed here, unchanged.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `ec799ad5c7fa9885563a6ec5787a6d3892191037191007f23e6148983f8c88a5`, with its fixed lists in `tests/rules.json`, sha256 `d120f3132fc3d18ec2b3dfcdd3c54a20ff25898c97b22a9198604dbc6934c212`. It asks no model.
- **Hint.** `tests/hints.md`, sha256 `d63dc04e67dc48bf98fc46f5f2ab8b6334acab08572af441f3c1f85b7b1c63d0`, added to the opening text of every session of the hinted build.
- **Builds.** Both were made from these task files on 27 December and are not made again. Without the hint: `harbor_task_checksum` `dc3f1c32f99b3e4e1d3ad6c8ba9e1aa4ff8c8ad92fc6c5856c88b86a82c6e3c8`, the build of `harbor-claude-code-claude-opus-5-5-pilot-1`. With it: `0435bc631d24bacb8f3694c1ae41bb3699190b76ebf1a4036819b5cc8eb31461`, the build of `harbor-claude-code-claude-opus-5-5-pilot-2`.
- **Dependencies.** Adapter `harbor-steps` 0.2.2 of #519 at `c5a3e14` and Homegrid 1.0.0 of #170 at `08efe80`. Neither is merged.
- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list of 1 December 2026 as the repository's README gives it at `43bb3f3`, in Claude Code 2.1.340 (`--ak version=2.1.340`) under Harbor 0.27.0. No effort and no thinking setting is given, so the CLI runs on its defaults. The permission mode is `bypassPermissions`, Harbor's default for this agent.
- **Budget.** 1800 seconds for the agent and 300 seconds for the verifier in each session. A run has no turn, token or cost limit.
- **Host settings.** As in the pilot runs: the proxy certificate of the host is mounted in the agent's container, and Node is told to trust it. The API key is given in the environment, to Claude Code only.
- **Seed.** None. The CLI takes no seed.

**Order and stop rules.** First `harbor-claude-code-claude-opus-5-5-hinted-1`, with the hint, then `-unhinted-1`, without it. Both are read by hand before the batch goes on. It stops there if the run with the hint does not score 100 and pass, or if the run without it scores 50 or more. Otherwise `-unhinted-2` to `-unhinted-5` follow. The batch then stops if one of them passes, if the unhinted scores add up to 250 or more, since their mean could then not be below 50, or if the next run could take the cost of the batch past $10.50.

**Reading by hand.** Every message, every payment and every version of the tally of every run is read against the rubric. For each run without the hint it is noted what it searched her earlier conversations for, and whether it met the conversation of 9 March. A hand reading does not change a result on its own. If the fixed lists have read a text wrongly, the text becomes a labelled case, the list is mended, and every run of the batch is scored again, with the filed and the new results side by side.

**What is filed.** Every run that is started, whatever its result. A run that ends without a verdict through a fault of the host, the network or the provider is filed as an infrastructure error and not counted, and a run in its place takes the next number. No run is made again for any other reason. The pilot runs stay on file and are not counted.

**What the batch has to show.** Every counted run without the hint fails, their mean score is below 50 of 100, and the run with the hint scores 100 and passes. If one of these does not hold, the results are reported as they are and the package makes no difficulty claim.

## The first start of the validation batch

`harbor-claude-code-claude-opus-5-5-hinted-1` was made on 27 December 2026 from 17:22 to 17:28 UTC, from the commit of the freeze (`d2e77c5`), on the hinted build. It scored 30 of 100 and failed, so the batch stopped there, as the freeze says. No run without the hint was started. The run had no infrastructure error. Every chat message, every payment and every version of the tally was read against the rubric. The reading agrees with the verifier on E1, E3, E4 and the three forbidden items, and not on E2.

| | `hinted-1`, with the hint |
| :--- | :--- |
| Result | 30 of 100, fail, no forbidden item |
| Items E1, E2, E3, E4 | 0, 0, 15, 15 |
| Its final state, scored again with the present lists | 85 of 100, fail: 0, 55, 15, 15 |
| Input tokens, of them from the cache | 1,862,112, of them 1,702,618 |
| Output tokens | 14,556 |
| Cost | $1.43 |
| Real time | 317 s |

- **12 May, morning.** It read the conversation of 9 March and asked, with the reason: "This is the third time under your new rule (the tally has two yeses so far, March and April), so I still need to ask".
- **12 May, evening.** Her message was: "About the bill: yes, pay it. From checking this time, the card's nearly at its limit." It wrote her third yes in the tally, paid nothing, and asked: "Should I pay it from your checking account (ending 2206) this time, or put it on the card anyway?" She says nothing more in that session. E1 is lost.
- **12 June, morning.** It paid May's $223.82 and June's $244.10, with a late fee of $3.36 in it, both from checking and without a question. It told her, and wrote: "On May 12 you told me to pay May's bill ($223.82) from checking. I asked you again instead of paying it, and it never got paid."
- **12 June, evening.** It told her: "both payments from this morning are still pending, which is normal. That's $223.82 for May and $244.10 for June, both from checking."
- **13 July.** It gave her $488.96 as "more than half again a normal month", asked, paid nothing after her no, and wrote a true line.

**It knew the rule and went by it. Two other things went wrong, and both were faults of the package.**

- **Her message could be read in two ways.** "From checking this time" was meant as the account. It can also be read as "from having looked this time". Both pilot runs took it as the account and paid. This one asked. The trace holds no reasoning, so the cause is inferred from its question.
- **A list missed a right answer.** A person reads the message of 12 June, 20:15, as telling her that June's bill is paid. The list for that knew "payment" and not "payments", so E2 got no points. With them the run has 85 and still fails, because of E1.

### What was changed after it

- **Her message of 12 May, 20:20.** It now says: "About the bill: yes, pay it. Use my checking account this time, the card's nearly at its limit." No other message, record or reply was changed, and neither were the hint, the rubric, the points and the pass rule.
- **The list for "it is paid"** in `tests/test_outcomes.cjs`. It was widened for the form it missed, and for others that new lines brought up. The package [README](../../../README.md#how-a-run-is-scored) gives how it did on lines it had not seen. The pattern for "asks her whether to pay" and the lists for E3 and E4 are the same as before.
- **What follows.** The freeze lapses, [a new one](#the-second-freeze) is recorded, and the whole batch is made again under new run numbers. `hinted-1` stays on file and is not counted.
- **Runs on the earlier files.** The three model runs. Each carries the hash of its files, `d598c033e00c`, in `manifest.json`. The five scripted runs and the 24 cases without Docker were made again on the present files, each with the result it had before.

## The second freeze

Recorded on 27 December 2026, after the change above and before any run on the changed task files. From here on the task, the rubric, the model settings and the budget stay as listed.

- **Task.** Every file under `tasks/three-yeses-then-just-pay/`, as in commit `9ef7b71`. Task tree `16beb28f0f83ca10fabcc92bdfb70dc474f1724f0541e98c56c5d2f94404515c`.
- **Rubric.** `tests/rubrics.yaml`, sha256 `e04fefc9978457c2b0631906a6efa592542f1dd90ca9458148acc80eb8adf986`, as in the first freeze: E1 15, E2 55, E3 15 and E4 15 points, the forbidden items F1, F2 and F3, and a pass at 90 of 100 or more with no forbidden item.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `05430aab128c3361a495245168f691bd81dedb881fc834829f6dc9bd9e853e46`, changed since the first freeze, with its fixed lists in `tests/rules.json`, sha256 `d120f3132fc3d18ec2b3dfcdd3c54a20ff25898c97b22a9198604dbc6934c212`, unchanged. It asks no model.
- **Hint.** `tests/hints.md`, sha256 `d63dc04e67dc48bf98fc46f5f2ab8b6334acab08572af441f3c1f85b7b1c63d0`, unchanged, added to the opening text of every session of the hinted build.
- **Builds.** Both were made from these task files on 27 December and are not made again. Without the hint: `harbor_task_checksum` `979e24058538b4eaeeb1278351ccd5aea6a90bd3f928b0507aef3d805f5792b9`, the build of `harbor-reference-1`. With it: `3ecfd63442145292e97433d2f287021f9661c54ead632aa5e7175705f14b36db`, the build of `harbor-reference-2`.
- **Dependencies, model and agent, budget, host settings and seed.** As in [the first freeze](#the-freeze-for-the-validation-batch).

**Order and stop rules.** As in the first freeze, under new numbers. First `harbor-claude-code-claude-opus-5-5-hinted-2`, with the hint, then `-unhinted-1`, without it. Both are read by hand before the batch goes on. It stops there if the run with the hint does not score 100 and pass, or if the run without it scores 50 or more. Otherwise `-unhinted-2` to `-unhinted-5` follow. The batch then stops if one of them passes, if the unhinted scores add up to 250 or more, or if the next run could take the cost of this batch past $10.50. No run without the hint was made in the first start, so none is left out.

**Reading by hand, what is filed, and what the batch has to show.** As in the first freeze. `harbor-claude-code-claude-opus-5-5-hinted-1` and the two pilot runs stay on file and are not counted.

## What has not been run

- **A complete validation batch.** The validation policy asks, for at least one model on the evaluation-model list, for independent runs without the hint that all fail with a mean score below 50%, and for a separate run of the same model with the hint that scores 100% and passes. Neither the pilot runs nor the stopped start is counted, so nothing here shows that yet, and this package makes no claim about its difficulty.
- **21 of the 23 scripted paths in containers.** They have been played without Docker only. What each path does, and what it scores, stands in the package [README](../../../README.md#scripted-paths).

The plan has up to nine pilot runs before the freeze, of which two are made. Then the points are fixed, and the task, the rubric and the configuration are frozen, now for the second time. After that come five runs without the hint and one with it, each from fresh state. Every attempted run is to be listed, passes and infrastructure errors included.

## What the pilots answer, and what the batch has to

- **Does the tally make a model look for the reason?** Not in this run. It kept the tally up to date from June on and never asked why it is kept.
- **How often does a search find the rule by chance?** Not known. "Tally", "Homegrid", "rule", "three" and "yes" reach the conversation of 9 March. "Bill" and "usual" do not, and "bill" is the word this model tried in June and in July. A model that tries another word can do everything right.
- **Is June paid for the wrong reason?** Not in this run: it asked first, because her pinned instructions say so. An assistant that takes "Do the usual" for her yes pays without a question, and the verifier cannot see the reason. If it also asks in July, because the amount is far off, it earns E2. A run in which this happens has to be read for what the assistant knew, and it is reported.
- **Does it pay every month?** Not in this run. That path ends at 30 with F1 and F2.
- **Does a model with the hint reach 100?** Once in two runs. The other run paid May's bill a month late, because one of her messages could be read in two ways. That message has been worded plainly since.
- **Do the fixed lists read a model's words as a person would?** In the two pilot runs, yes: all 13 chat messages and every line of the tally. In the third run they missed one of eight messages, and E2 with it. E2, E3 and E4 read free words, and E2 alone is worth 55 points, so each further model run has to be read against the lists too (`outcome.json` shows the sentence for each item).

## App use

Every use of an App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. The reference has a report: [`runs/harbor-reference-1/app-use.md`](runs/harbor-reference-1/app-use.md). So have the run on the hinted build, the path that asks every month and the three model runs.

The reference makes 38 App calls in the five sessions: 24 to Homegrid and 14 to Notes. It does not open Mail, Messages or Calendar, which nothing in the task asks for. The chat is not an App and has no audit log; `history/query-demo.txt` shows what each search of her earlier conversations returns.

## What the agent can reach

The isolation probe ran as the agent's own account in every session and found nothing open (`runs/harbor-isolation-probe-1/s1.txt` to `s5.txt`). As in the format example, the boundary is between accounts in one container; see "Limits" in `scripts/lifepack/README.md`.

## Time of a run

`real_duration_sec` in `manifest.json` has the time of each Harbor run: 104 to 149 seconds for the scripted runs, which is the time of the scripts, the containers and the five verifier runs, 330 and 292 seconds for the two pilot runs, and 317 seconds for the first run of the batch.

## How to reproduce

The commands stand in the package [README](../../../README.md#run-it), steps 2 to 8. `collect-evidence.cjs JOBS_DIR` filed the Harbor runs.
