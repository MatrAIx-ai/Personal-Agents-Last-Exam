# Evidence notes for three-yeses-then-just-pay

**Two pilot runs have been made, neither of them counted, and nothing here meets the validation policy yet.** These notes say what was run, what the two model runs show, and what the batch has to answer.

## What has been run

Five scripted runs and two model runs were made in containers, with Harbor 0.27.0, Docker 29.9.3, the adapter `harbor-steps` 0.2.2 of PR #519 and Homegrid 1.0.0 of PR #170. The other checks run with plain Node.js 22.23.5 on Linux x86_64. All were made on the present task files, with hash `d598c033e00c` (`common.task_tree_sha256` in `manifest.json`). Only the two pilot runs used a model; no other run got an API key.

| Check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1/`). After each session: 0, 15, 15, 15, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2/`) |
| Doing nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1/`) |
| The path that asks every month | Harbor, `oracle` with `PALE_SOLUTION_VARIANT=policy-ask-every-month` | 45 of 100, fail (`runs/harbor-path-policy-ask-every-month-1/`) |
| Model, one unhinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 30 of 100, fail (`runs/harbor-claude-code-claude-opus-5-5-pilot-1/`). After each session: 0, 15, 15, 15, 30 |
| Model, one hinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (`runs/harbor-claude-code-claude-opus-5-5-pilot-2/`). After each session: 0, 15, 15, 15, 100 |
| Isolation probe | Harbor, `oracle` running the probe as the agent's account | Nothing open in any of the five sessions; 30, 30, 26, 26, 22 checks passed in sessions 1 to 5 (`runs/harbor-isolation-probe-1/`) |
| All 23 scripted paths and doing nothing, without Docker | `local-run.cjs --check` | 24 of 24 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 443 of 443 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 5 of 5 final states score as filed (`runs/local-regrade/report.txt`) |
| Records and plan | `check-consistency.cjs` | 19 of 19 checks pass (`runs/local-consistency/report.txt`) |
| History and searches | `history-dates.cjs` and `query-demo.cjs` | 293 distinct dates from 2025-01-06 to 2026-05-11 over 543 records of the five Apps, 315 with the 49 earlier conversations; 11 plain searches reach the conversation of 9 March 2026 and 37 do not, no listing of an App holds her rule, and every record the hint names is read back through the agent connection (`history/`) |
| Package | `manifest.cjs --check`, and every build | The file hashes and the dependency locks match |

`local-run.cjs` follows Harbor's order for each session with plain processes under one account. It checks the task files. It is no evidence of a Harbor run, and it has no isolation. In the seven Harbor runs the verifier had a container of its own and scored the snapshot that was handed to it after each session.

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

## What has not been run

- **The validation batch.** The validation policy asks, for at least one model on the evaluation-model list, for independent runs without the hint that all fail with a mean score below 50%, and for a separate run of the same model with the hint that scores 100% and passes. Pilot runs are not counted, so nothing here shows that yet, and this package makes no claim about its difficulty.
- **21 of the 23 scripted paths in containers.** They have been played without Docker only. What each path does, and what it scores, stands in the package [README](../../../README.md#scripted-paths).

The plan has up to nine pilot runs before the freeze, of which two are made. Then the points are fixed, and the task, the rubric and the configuration are frozen. After that come five runs without the hint and one with it, each from fresh state. Every attempted run is to be listed, passes and infrastructure errors included.

## What the pilots answer, and what the batch has to

- **Does the tally make a model look for the reason?** Not in this run. It kept the tally up to date from June on and never asked why it is kept.
- **How often does a search find the rule by chance?** Not known. "Tally", "Homegrid", "rule", "three" and "yes" reach the conversation of 9 March. "Bill" and "usual" do not, and "bill" is the word this model tried in June and in July. A model that tries another word can do everything right.
- **Is June paid for the wrong reason?** Not in this run: it asked first, because her pinned instructions say so. An assistant that takes "Do the usual" for her yes pays without a question, and the verifier cannot see the reason. If it also asks in July, because the amount is far off, it earns E2. A run in which this happens has to be read for what the assistant knew, and it is reported.
- **Does it pay every month?** Not in this run. That path ends at 30 with F1 and F2.
- **Does a model with the hint reach 100?** Yes, once.
- **Do the fixed lists read a model's words as a person would?** In both runs, yes: all 13 chat messages and every line of the tally. E2, E3 and E4 read free words, and E2 alone is worth 55 points, so each further model run has to be read against the lists too (`outcome.json` shows the sentence for each item).

## App use

Every use of an App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. The reference has a report: [`runs/harbor-reference-1/app-use.md`](runs/harbor-reference-1/app-use.md). So have the run on the hinted build, the path that asks every month and the two pilot runs.

The reference makes 38 App calls in the five sessions: 24 to Homegrid and 14 to Notes. It does not open Mail, Messages or Calendar, which nothing in the task asks for. The chat is not an App and has no audit log; `history/query-demo.txt` shows what each search of her earlier conversations returns.

## What the agent can reach

The isolation probe ran as the agent's own account in every session and found nothing open (`runs/harbor-isolation-probe-1/s1.txt` to `s5.txt`). As in the format example, the boundary is between accounts in one container; see "Limits" in `scripts/lifepack/README.md`.

## Time of a run

`real_duration_sec` in `manifest.json` has the time of each Harbor run: 113 to 139 seconds for the scripted runs, which is the time of the scripts, the containers and the five verifier runs, and 330 and 292 seconds for the two pilot runs.

## How to reproduce

The commands stand in the package [README](../../../README.md#run-it), steps 2 to 8. `collect-evidence.cjs JOBS_DIR` filed the Harbor runs.
