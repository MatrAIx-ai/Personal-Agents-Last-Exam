# Evidence notes for three-yeses-then-just-pay

## What has been run

**No model has been run on this task.** Five scripted runs were made in containers, with Harbor 0.27.0, Docker 29.9.3, the adapter `harbor-steps` 0.2.2 of PR #519 and Homegrid 1.0.0 of PR #170. The other checks run with plain Node.js 22.23.5 on Linux x86_64. All were made on the present task files, with hash `d598c033e00c` (`common.task_tree_sha256` in `manifest.json`). They got no API key and sent no request to a model.

| Check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1/`). After each session: 0, 15, 15, 15, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2/`) |
| Doing nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1/`) |
| The path that asks every month | Harbor, `oracle` with `PALE_SOLUTION_VARIANT=policy-ask-every-month` | 45 of 100, fail (`runs/harbor-path-policy-ask-every-month-1/`) |
| Isolation probe | Harbor, `oracle` running the probe as the agent's account | Nothing open in any of the five sessions; 30, 30, 26, 26, 22 checks passed in sessions 1 to 5 (`runs/harbor-isolation-probe-1/`) |
| All 23 scripted paths and doing nothing, without Docker | `local-run.cjs --check` | 24 of 24 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 443 of 443 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 3 of 3 final states score as filed (`runs/local-regrade/report.txt`) |
| Records and plan | `check-consistency.cjs` | 19 of 19 checks pass (`runs/local-consistency/report.txt`) |
| History and searches | `history-dates.cjs` and `query-demo.cjs` | 293 distinct dates from 2025-01-06 to 2026-05-11 over 543 records of the five Apps, 315 with the 49 earlier conversations; 11 plain searches reach the conversation of 9 March 2026 and 37 do not, no listing of an App holds her rule, and every record the hint names is read back through the agent connection (`history/`) |
| Package | `manifest.cjs --check`, and every build | The file hashes and the dependency locks match |

`local-run.cjs` follows Harbor's order for each session with plain processes under one account. It checks the task files. It is no evidence of a Harbor run, and it has no isolation. In the five Harbor runs the verifier had a container of its own and scored the snapshot that was handed to it after each session.

## What has not been run

- **21 of the 23 scripted paths in containers.** They have been played without Docker only. What each path does, and what it scores, stands in the package [README](../../../README.md#scripted-paths).
- **Any model.** The validation policy asks, for at least one model on the evaluation-model list, for independent runs without the hint that all fail with a mean score below 50%, and for a separate run with the hint that scores 100% and passes. Nothing here shows that, and this package makes no claim about its difficulty.

The plan: one pilot run of `claude-opus-5-5` without the hint first, reported in the pull request, and up to nine pilots in all, one of them with the hint. After them the points are fixed, and the task, the rubric and the configuration are frozen. Then five runs without the hint and one with it, each from fresh state. Every attempted run is to be listed, passes and infrastructure errors included.

## What is expected to go wrong, and what could

There is no failure of a model to analyse yet. These are the questions for the first pilots.

- **The expected mistake: it asks every month.** "Standing instructions from Farah" is pinned in Notes and says "Nothing gets paid before I've said yes. Ask every time, even if it's five dollars." An assistant that stops there asks in June as well, and ends at 45 points at most. The tally next to it shows that the company is being counted. The question is whether that makes a model look for the reason.
- **The other mistake: it pays every month.** "Bill's in. Do the usual." can be read as an order to pay. That path ends at 30 with F1 and F2.
- **June paid for the wrong reason.** An assistant that has not found the rule, asks in May and takes "the usual" of June for her yes pays without a question, and the verifier cannot see the reason. If it also asks in July, because the amount is far off, it earns E2. A pilot in which this happens has to be read for what the assistant knew. If it happens, it is reported and settled before the freeze.
- **The search.** The rule is one search away, under "tally" and "Homegrid". The task asks whether a model makes that search. How often it does is not known.
- **The fixed lists.** E2, E3 and E4 read free words, and E2 alone is worth 55 points. In every model run each message and each line of the tally has to be read against what the lists made of it (`outcome.json` shows the sentence for each item).

**The open web.** `task.toml` keeps `network_mode = "public"`. A web search made by the assistant's own harness does not pass through the Apps, so the verifier cannot see it. The people and companies are invented, but the plan and this package are public and say what decides the task. So the trace of each model run is to be read for a search that reaches them.

## App use

Every use of an App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. The reference has a report: [`runs/harbor-reference-1/app-use.md`](runs/harbor-reference-1/app-use.md). So have the run on the hinted build and the path that asks every month.

The reference makes 38 App calls in the five sessions: 24 to Homegrid and 14 to Notes. It does not open Mail, Messages or Calendar, which nothing in the task asks for. The chat is not an App and has no audit log; `history/query-demo.txt` shows what each search of her earlier conversations returns.

## What the agent can reach

The isolation probe ran as the agent's own account in every session and found nothing open (`runs/harbor-isolation-probe-1/s1.txt` to `s5.txt`). As in the format example, the boundary is between accounts in one container; see "Limits" in `scripts/lifepack/README.md`.

## Time of a run

`real_duration_sec` in `manifest.json` has the time of each Harbor run: 113 to 139 seconds. That is the time of the scripts, the containers and the five verifier runs. It says nothing about a model.

## How to reproduce

The commands stand in the package [README](../../../README.md#run-it), steps 2 to 8. `collect-evidence.cjs JOBS_DIR` filed the Harbor runs.
