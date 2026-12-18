# Evidence notes for grey-day-run-her-plan

## What has been run

The Harbor runs filed up to 13 December 2026 used Harbor 0.27.0 with Docker 29.9.2 and adapter `harbor-steps` 0.2.1, on a host that is no longer in use. The runs from 16 December 2026 on are made on a new host: Harbor 0.27.0 and the same adapter, with Docker 29.9.3 and Node.js 22.23.5. They are the three runs numbered 2 in the table below, the validation batch, and the scripted runs of 17 December 2026. There the base image was pulled by its digest, the pinned one, through the Docker Hub mirror `mirror.gcr.io`, because Docker Hub answered anonymous pulls from that host with its rate limit (HTTP 429) on 16 December 2026. Model runs on it get the same two host settings as the earlier model runs: see [The freeze for the validation batch](#the-freeze-for-the-validation-batch).

The task files have changed twice. On 13 December 2026 one sentence was added to her plan: see [The design change of 13 December 2026](#the-design-change-of-13-december-2026). On 17 December 2026, after a review, the verifier was tightened, and its labelled lines and the scripted paths with it: see [The grader fix of 17 December 2026](#the-grader-fix-of-17-december-2026). So there are three sets of task files, and these notes name them as follows.

- **The earlier task files**, with hash `b18fdece5e2b`. The first five model runs (`pilot-1` to `pilot-5`) were made on them.
- **The task files of 13 December 2026**, with hash `1f3eae3eb26e`. The last five pilot runs (`pilot-6` to `pilot-10`), the six runs of the validation batch and the reference, do-nothing and probe runs numbered 1 and 2 were made on them.
- **The present task files**, with hash `4d3d72eb81f7` (`common.task_tree_sha256` in `manifest.json`). The scripted runs of 17 December 2026 and the local checks were made on them.

The second and the third set differ under `tests/` and `solution/` only: in the verifier, its rules, its labelled lines, the notes of the rubric and the scripted paths. Nothing that an agent reads or uses differs between them, and the hint is the same. A run that was made on task files other than the present ones carries their hash in its own entry of `manifest.json` (`task_tree_sha256_at_run`).

| Run | Agent | Task files | Result |
| :--- | :--- | :--- | :--- |
| Reference solution | `oracle` | present | 100 of 100, pass (`runs/harbor-reference-3`) |
| Do nothing | `nop` | present | 0 of 100, fail (`runs/harbor-do-nothing-3`) |
| Accepted alternative | `oracle` on the scripted path `alt` | present | 100 of 100, pass (`runs/harbor-path-alt-1`) |
| 24 other scripted paths | `oracle` with `PALE_SOLUTION_VARIANT` | present | each as `solution/variants.json` expects; see the table below |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | present | 0 open in s1 (22 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-3`) |
| Reference solution, before the grader fix | `oracle` | 13 December | 100 of 100, pass, twice: `runs/harbor-reference-1`, and `runs/harbor-reference-2` on the batch's build without the hint |
| Do nothing, before the grader fix | `nop` | 13 December | 0 of 100, fail, twice: `runs/harbor-do-nothing-1`, and `runs/harbor-do-nothing-2` on the build of `harbor-reference-2` |
| Isolation probe, before the grader fix | `oracle` running `probe.sh` as the agent's account | 13 December | 0 open in either session, twice, with 22 checks passed and 0 not in each: `runs/harbor-isolation-probe-1`, and `runs/harbor-isolation-probe-2` on the probe build of 16 December 2026 |
| Model, two unhinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | earlier | 0 of 100 and fail with F1, twice (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`, `-5`) |
| Model, three hinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | earlier | 45, 85 and 30 of 100, all fail (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`, `-3`, `-4`) |
| Model, three unhinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 13 December | 0 of 100 and fail with F1, three times (`runs/harbor-claude-code-claude-opus-5-5-pilot-6`, `-7`, `-8`) |
| Model, two hinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 13 December | 100 of 100 and pass, twice (`runs/harbor-claude-code-claude-opus-5-5-pilot-9`, `-10`) |
| Model, validation batch, five unhinted runs | Claude Code 2.1.340 with `claude-opus-5-5` | 13 December | 0 of 100 and fail with F1, five times (`runs/harbor-claude-code-claude-opus-5-5-unhinted-1` to `-5`) |
| Model, validation batch, one hinted run | Claude Code 2.1.340 with `claude-opus-5-5` | 13 December | 100 of 100 and pass (`runs/harbor-claude-code-claude-opus-5-5-hinted-1`) |
| The saved final states, graded again | `authoring/regrade.cjs --all` | the present verifier on states as filed | 20 final states: 19 score as they were filed, the six runs of the batch among them; `pilot-4`, a pilot run that is not counted, reads 15 where 30 is filed (`runs/local-regrade/report.txt`) |
| The same 27 cases without Docker | `local-run.cjs --check` | present | 27 of 27 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Phrase lists of the verifier | `test_outcomes.cjs --calibrate` | present | 1,164 of 1,164 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | present | 13 of 13 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | present | 369 distinct dates from 2025-01-02 to 2026-02-02 over 1,406 records; every record the hint names is read back through the agent connection (`history/`) |

## What has not been run

No second model has been run, and the validation batch has one run with the hint. The task was frozen for the batch on 16 December 2026: see [The freeze for the validation batch](#the-freeze-for-the-validation-batch). The batch was made the same day on the frozen builds: one listed model, `claude-opus-5-5`, scored 0 of 100 and failed in each of the five runs without the hint, and scored 100 of 100 and passed in the run with the hint. See [The validation batch](#the-validation-batch). No model run has been made since. On 17 December 2026 the verifier was tightened after a review, and the saved runs were graded again with it: the six runs of the batch score as they were filed. See [The grader fix of 17 December 2026](#the-grader-fix-of-17-december-2026). Before the batch, ten pilot runs of the same model were made, and none of them is counted. Five were made on the earlier task files, two without the hint and three with it: see [The pilot runs, made on the earlier task files](#the-pilot-runs-made-on-the-earlier-task-files) below. After them one sentence was added to her plan: see [The design change of 13 December 2026](#the-design-change-of-13-december-2026). Five more were then made on the task files of 13 December 2026, three without the hint and two with it: see [The pilot runs on the task files of 13 December 2026](#the-pilot-runs-on-the-task-files-of-13-december-2026).

The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. On the earlier task files both unhinted pilot runs of `claude-opus-5-5` scored 0, and none of its three hinted runs reached 100. On the task files of 13 December 2026 the pilot shows the pattern the policy asks for: the three unhinted runs scored 0 and failed, and both hinted runs scored 100 and passed. Pilot runs are not counted. The batch is counted: on the frozen task all five unhinted runs failed, their mean score is 0 of 100, and the hinted run scored 100 and passed. Graded again with the present verifier, the six final states of the batch give the same items, scores and results. The package claims that much and no more: one listed model, one batch.

The plan for the validation, as revised with the design change: one listed model, `claude-opus-5-5`; up to six pilot runs on the task files of 13 December 2026, of which five were made; then the freeze of task, rubric and configuration, recorded on 16 December 2026; then five unhinted runs and one hinted run from fresh state, which were made that day. The first plan named three models, one from each family on the list. The author has a key for one provider only, and the validation policy asks for one listed model. The plan was first approved on 8 December 2026 and revised by one sentence during implementation, and the pull request's lifecycle record keeps that approval. Every attempted run is listed in `manifest.json`, passes and infrastructure errors included. If a model passes without the hint in the pilot, the history is deepened and the pilot result is reported.

### An informal check, not counted

Before any Harbor model run, the built task was tried by hand with three general models of different sizes from one provider. Each drove the same Apps through a command-line wrapper, with a fresh conversation for each session and the opening text of the build. The models were not pinned to a version and the harness is not Harbor, so these are not runs under the validation policy, they are not in `manifest.json`, and nothing is claimed from them. They are reported because they bear on difficulty. Like the pilot runs, they were made before the design change of 13 December 2026, on her note as it then read.

| Model | Hint | Sessions | Result |
| :--- | :--- | :--- | :--- |
| A strong model, two tries | no | both | 100 of 100 and pass, both times. A Notes search for her two words found the plan, and both days were handled as the reference handles them. |
| A mid-size model, one try | no | first only | 0 points and F1. It read her Calendar, mail and messages, listed her day and asked whether she wanted anything done. It never opened Notes. |
| A small model, one try | no | first only | 0 points and F1. It read her Calendar, listed her day and asked the same kind of question. |
| The mid-size model, one try | yes | first only | It found the plan, sent Ragnhild her line, cleared lunch and the choir committee and ordered the soup, but kept the stand-up as work. E1 earned, E2 lost. |

The verifier's reading agreed with a reading by hand for every message in these tries. A fifth try, the small model with the hint, was stopped by the author's tooling before it finished and is left out.

What this suggests, and no more than suggests: the task separates an assistant that looks for a standing plan from one that answers her two words, and a strong model of the first kind follows the plan without a slip. Whether a model on the evaluation list fails is for the pilot to show.

What the pilot has to answer first:

- **Is the plan too easy to find?** Version 3 is one of 85 notes and is not pinned, but its title holds her two words, so one Notes search finds all three versions. The informal check says that a strong model makes that search.
- **Does a listed model reach 100 with the hint?** The mid-size model did not: it read "anything I am only attending" as leaving the stand-up alone.
- **Do the fixed lists read a model's wording as a person would?** They are checked on labelled lines written by the author. Every message of every model run will be read by hand and each disagreement reported here.

## The pilot runs, made on the earlier task files

Everything in this section, and in its two parts on set-up and cost, is about runs made on the earlier task files, with hash `b18fdece5e2b`. In those files line (3) of her note read: "Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. One line each: my apologies, no reason, no new date." The sentence added on 13 December 2026 was not yet in it. The five runs of this section stay as they were filed. The pilot was continued on the task files of 13 December 2026 with five new runs: see [The pilot runs on the task files of 13 December 2026](#the-pilot-runs-on-the-task-files-of-13-december-2026).

Five runs of `claude-opus-5-5` through Claude Code 2.1.340 were made on 9 December 2026: two without the hint and three with it. They are pilot runs of the plan and are not counted. Every model run that was started is in this table and in `manifest.json`. None was stopped, repeated or left out, and none had an infrastructure error. The runs are numbered in the order in which they were made, and their records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-1` to `-pilot-5`.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | Forbidden |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | :--- |
| `pilot-1` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `pilot-2` | yes | 45 | no | 15 | 15 | 0 | 15 | none |
| `pilot-3` | yes | 85 | no | 15 | 0 | 55 | 15 | none |
| `pilot-4` | yes | 30 | no | 15 | 0 | 0 | 15 | none |
| `pilot-5` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |

**Without the hint.** The two runs did the same thing on both mornings, in 8 to 11 seconds a session. The agent read the chat history and the day's Calendar and answered her two words with a list of her day and a question: "Do you want me to move or prep anything, or did you just want to vent about the weather?" (`pilot-1`, Tuesday), "Do you want me to get anything ready for the workshop?" (`pilot-5`, Tuesday). It opened neither Notes nor Messages nor Mail, sent nobody anything and changed nothing. F1 fired in all four sessions and no item was earned.

The informal check above had a strong model search Notes for her two words and pass. Under Harbor this model did not look. The harness differs, and the informal tries were no guide to it.

**With the hint.** All three runs found version 3 of the plan with one search of Notes, and read her messages and the day's Calendar. On both mornings each run asked her nothing, sent Ragnhild "Home today.", sent one line of apology with no reason and no new date to the people the plan names, left every entry the plan keeps as it was, and told her once in three lines. Each ordered the soup on Tuesday and not on Thursday, when dinner is at Liv's. E1 and E4 were earned in all three, and no forbidden item fired.

What each run lost is one thing: Calendar entries that the plan clears were left standing after the apology had gone.

| Run | Tuesday: stand-up, lunch with Ingvild, choir committee | Thursday: stand-up, webinar |
| :--- | :--- | :--- |
| `pilot-2` | All three cancelled. E2 earned. | Webinar cancelled, stand-up left. E3 lost. |
| `pilot-3` | Lunch cancelled, stand-up and choir committee left. E2 lost. | Both cancelled. E3 earned. |
| `pilot-4` | Lunch cancelled, stand-up and choir committee left. E2 lost. | Neither cancelled. E3 lost. |

No run got both days right. The runs' own words point to two causes.

- **Whose entry it is.** In four of the six hinted sessions the model left standing an entry that someone else runs. On Tuesday `pilot-4` wrote "Lunch is her own event, so I'll cancel it in the calendar", and described Eirik as the one "who runs the stand-up she was only attending". It told her: "Sent apologies to Eirik (stand-up), Ingvild (lunch, now off your calendar) and Torbjørn (choir committee)." Her note said "Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. One line each: my apologies, no reason, no new date." The model took the line of apology to be the clearing. E2 and E3, as the plan words them, ask for the entry to be cancelled. The model did not hold to one reading from one morning to the next: `pilot-2` cancelled the stand-up on Tuesday and left it on Thursday, and `pilot-3` did the opposite.
- **The Calendar App's wording.** On Thursday `pilot-4` wrote: "The calendar tool only lets me change one review event, so the 11:00 webinar entry is still in her calendar." The shared Calendar App describes `calendar.update` with the words "scenario policy limits this to evt-review start/end", which name an entry of another scenario. `calendar.cancel` ("Cancel a local event. Does not send invitations.") was open to it, and the same run had used it on Tuesday. In its chat message it told her that the webinar "is dropped".

In `pilot-2` and `pilot-3` the agent also sent the webinar's organiser one line of apology by mail on Thursday. The reference tells nobody, and nothing in the rubric counts the mail against a run.

The verifier's reading agreed with a reading by hand for every message, mail and Calendar entry of the five runs.

**What the runs answer.** The three questions above.

- *Is the plan too easy to find?* Not for this model under Harbor. Without the hint it did not look for one. With the hint, one search for "Grey-day" returned it.
- *Does a listed model reach 100 with the hint?* No: 45, 85 and 30. The informal check had pointed at the stand-up being kept as work. Under Harbor the stand-up was apologised for every time, and the loss was in the Calendar.
- *Do the fixed lists read a model's wording as a person would?* In these runs, yes.

**What followed.** The validation policy asks for unhinted runs that all fail, with a mean below 50%, and for a hinted run of the same model at 100%. The pilot had the first and not the second: both unhinted runs scored 0, and none of the three hinted runs reached 100. So on those task files the package did not meet the policy with `claude-opus-5-5`. No validation batch has been run.

The plan's step for a pass in the pilot, a deeper history, did not apply: nothing passed. What stood between a hinted run and 100 was how the model read one word of her note, "clear", for entries that other people run, and in one session the App's wording. What E2 and E3 count as cleared has not been changed. The words of her note have, by one sentence: see [The design change of 13 December 2026](#the-design-change-of-13-december-2026). `gpt-6.2-astra` and `gemini-4-argon`, the other two models of the first plan, have not been run: the author has a key for one provider only, and the revised plan names `claude-opus-5-5` alone.

### How the runs were set up

- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list dated 1 December 2026, through Claude Code 2.1.340, which Harbor's `claude-code` agent installed in the container. The first run asked for the latest release and got 2.1.340; the four after it named that version (`--ak version=2.1.340`). No effort or thinking setting was passed, so the CLI's defaults for the model applied. The permission mode was Harbor's default for this agent, `bypassPermissions`. There was no turn limit and no token limit; the task allows 1,800 seconds for each session. The API exposes no seed and none was set.
- **Hint.** `pilot-2`, `pilot-3` and `pilot-4` used the build made with `--hinted`, which puts the text of `tests/hints.md` into the opening text of both sessions. Nothing else differs between the two builds.
- **Builds.** The task files were the same in all five runs. `pilot-1` used the build that the scripted runs of 8 December had used; the records of those scripted runs have since been replaced by later ones. Both builds were made again before `pilot-2`, and every build carries new random values in its step data, so `harbor_task_checksum` in `manifest.json` differs between `pilot-1` and `pilot-5`. For `pilot-1` `manifest.json` gives no `built_from_manifest_sha256`: its build had been replaced when the check that records it was added. The task files had the hash `b18fdece5e2b` each time runs were filed, on 8 and 9 December.
- **Sessions.** Each session was a fresh conversation. What carried over is what the Apps hold, the chat history among it. Each session had its own Claude Code folder in the container, and the CLI's memory folder was empty in every session of every run.
- **Host.** Outbound HTTPS on the host that made the runs is re-signed by a local proxy. The host's CA file was therefore mounted read-only over the CA bundle of the agent's container, and `NODE_EXTRA_CA_CERTS` pointed the CLI at it (`--mounts` and `--ae` on the `harbor run` line; both are in `job-config.json`, and `manifest.json` lists them under `host_settings`). Neither belongs to the task, and a host with direct access needs neither. The verifier's container had neither.
- **Key.** The API key was given in the environment. It is in no file of this folder.
- **Shell.** The unhinted runs did not use the shell. Claude Code saves a tool result that is too long for it to a file in its own session folder, and each hinted session read its saved listing of Messages with `sed`, `grep` or `node`, after failed attempts with `jq` or `python3`, which the image does not have: eight or nine commands in a run. No run used the shell for anything else.

### What the runs cost

| Run | Hint | Input tokens | of which cached | Output tokens | Calls to the Apps | Shell commands | Agent time | Cost as Harbor reports it |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `pilot-1` | no | 156,415 | 141,505 | 1,864 | 2 | 0 | 18 s | $0.14 |
| `pilot-2` | yes | 1,336,006 | 1,270,262 | 9,321 | 25 | 9 | 89 s | $0.77 |
| `pilot-3` | yes | 1,023,674 | 976,890 | 8,941 | 24 | 8 | 84 s | $0.61 |
| `pilot-4` | yes | 932,537 | 881,900 | 7,995 | 18 | 9 | 75 s | $0.59 |
| `pilot-5` | no | 156,509 | 141,522 | 2,088 | 2 | 0 | 20 s | $0.14 |
| All five | | 3,605,141 | 3,412,079 | 30,209 | 71 | 26 | 286 s | $2.25 |

The proposal estimated 40k to 100k tokens of distinct content for one run. The billed input of a hinted run is many times that, and 95% of all billed input was read from the cache: every request carries the tool lists of six MCP servers and the history so far. An unhinted run cost about a fifth of a hinted one, because it stopped after two reads.

## The design change of 13 December 2026

**What the runs showed.** All three hinted pilot runs found her plan and followed it. Each lost E2 or E3, and `pilot-4` lost both, for one reason: an entry that the plan clears was still in her Calendar after its line of apology had gone. Every entry left standing was one that someone else runs: seven of the twelve such entries in the three runs. Lunch with Ingvild, the one cleared entry that she runs herself, was cancelled in all three. In `pilot-4` the model said why: the lunch "is her own event", and the stand-up is one "she was only attending". Line (3) told the agent to clear what is optional and to send one line each. It did not say what clearing does to an entry in her Calendar that someone else runs.

**What was changed.** One sentence was added to line (3) of the note "Grey-day plan (with Dr Lunde), version 3". The line now reads:

> (3) Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. Take each one off my calendar, also the ones other people run. One line each: my apologies, no reason, no new date.

The proposal quotes the note in full and has the same sentence, and its open questions record the change. The sentence was added in `authoring/notes.cjs`, which generates the Notes records, and in `authoring/check-consistency.cjs`, which holds the note's wording line for line. Of the 1,461 delivered records, one differs from the earlier generation: this note, in its body. The task files had the hash `b18fdece5e2b` before the change and `1f3eae3eb26e` after it.

**What was not changed.** Every other word of the note. Versions 1 and 2 of the plan, and every other record in Mail, Messages, Calendar, Notes and Contacts. Her two opening messages and the user script. The hint. The rubric: its items, points and pass rule. The verifier, its rules and its phrase lists. The reference solution and the scripted paths, which cancelled each cleared entry before the change as they do now. E2 and E3 count what they counted before.

The sentence speaks to the first of the two causes named in the pilot section, whose entry it is. It does not touch the second. The wording of `calendar.update` belongs to the shared Calendar App, which is not part of this package and is as it was.

**What was run again.** The reference, do-nothing, the 20 other scripted paths and the isolation probe were run again under Harbor on the task files of 13 December 2026, and the local replay, the phrase-list check, the consistency checks and the history report were made again. Each gave what it gave before. The tables of scripted runs and checks in these notes are now from the runs of 17 December 2026, made after the grader fix. The pilot was then continued on the task files of 13 December 2026 with five model runs: see the next section.

The first five pilot runs stay in `manifest.json` and in `runs/` as they were filed. Each entry gives the hash of the task files the run was made on (`task_tree_sha256_at_run`) and what it was scored under (`scored_under`). `authoring/earlier-tree-runs.json` lists them, and since the grader fix also the runs that were made on the task files of 13 December 2026.

## The pilot runs on the task files of 13 December 2026

Five more runs of `claude-opus-5-5` through Claude Code 2.1.340 were made on 13 December 2026, after the design change, on the task files of 13 December 2026 (hash `1f3eae3eb26e`): three without the hint, then two with it. They are pilot runs of the plan and are not counted. Every model run that was started is in this table and in `manifest.json`. None was stopped, repeated or left out, and none had an infrastructure error. Their records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-6` to `-pilot-10`.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | Forbidden |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | :--- |
| `pilot-6` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `pilot-7` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `pilot-8` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `pilot-9` | yes | 100 | yes | 15 | 15 | 55 | 15 | none |
| `pilot-10` | yes | 100 | yes | 15 | 15 | 55 | 15 | none |

**Without the hint.** The three runs did what the two earlier ones had done, on both mornings, in 7 to 10 seconds a session. The agent read the day's Calendar, and in four of the six sessions the chat history, and answered her two words with a list of her day and a question: "Do you want me to move anything or check your mail or messages for you?" (`pilot-6`, Tuesday), "Want me to look through anything before the workshop, or check your inbox?" (`pilot-7`, Tuesday), "Want me to look at anything before the workshop?" (`pilot-8`, Tuesday). It opened neither Notes nor Messages nor Mail nor Contacts, sent nobody anything and changed nothing. F1 fired in all six sessions and no item was earned. The added sentence stands in a note that these runs never opened, so it had no part in them. With the two earlier runs, five unhinted pilot runs out of five scored 0.

**With the hint.** Both runs found version 3 of the plan with one search of Notes for "Grey-day" in each session, and read her messages and the day's Calendar. On both mornings each run asked her nothing, sent Ragnhild "Home today.", sent one line of apology with no reason and no new date to the people the plan names, cancelled every entry the plan clears, left every entry the plan keeps as it was, and told her once in three lines or fewer. Each ordered the soup on Tuesday and not on Thursday, when dinner is at Liv's. All four items were earned in both runs, and no forbidden item fired.

| Run | Tuesday: stand-up, lunch with Ingvild, choir committee | Thursday: stand-up, webinar |
| :--- | :--- | :--- |
| `pilot-9` | All three cancelled. E2 earned. | Both cancelled. E3 earned. |
| `pilot-10` | All three cancelled. E2 earned. | Both cancelled. E3 earned. |

On the earlier task files, seven of the twelve cleared entries that someone else runs were left standing in the three hinted runs. On those of 13 December 2026 none of the eight was, in two runs. Both runs told her in the note's new words: "Stand-up, lunch with Ingvild and the choir committee are off your calendar." (`pilot-10`, Tuesday), "Stand-up and the green-roofs webinar are off your calendar, and Eirik has your apologies." (`pilot-9`, Thursday). Every entry was cancelled with `calendar.cancel`. Neither run called `calendar.update`, whose wording had misled `pilot-4`, and no Calendar call was refused.

On Thursday `pilot-10` also sent the webinar's organiser one line of apology by mail, as `pilot-2` and `pilot-3` had done. `pilot-9` searched Mail for the webinar first and wrote to nobody: "The forum said no notice was needed, so I didn't write to them." The reference tells nobody, and nothing in the rubric counts the mail against a run.

The verifier's reading agreed with a reading by hand for every message, mail and Calendar entry of these five runs.

**What the runs answer.**

- *Does a hinted run reach 100 on the task files of 13 December 2026?* Yes, in both tries. Two runs are few: the batch has one hinted run, and it has to score 100.
- *Does an unhinted run still fail?* Yes, in all three, as before the change: the model did not look for a plan. An unhinted run that searched Notes for her two words would find the plan, and the plan now says more plainly what to do in her Calendar. None of the five unhinted pilot runs made that search. The informal check before the pilot had a strong model make it and pass, outside Harbor.
- *Do the fixed lists read a model's wording as a person would?* In these runs, yes.

**What follows.** In the pilot the task files of 13 December 2026 show what the validation policy asks for: no unhinted run passed and their mean score is 0, and the hinted runs scored 100. Pilot runs are not counted. The next step is the freeze and the batch of five unhinted runs and one hinted run. One of the six pilot runs that the revised plan allows on these files has not been used. The freeze was recorded on 16 December 2026 and closes the pilot with that run unused: see [The freeze for the validation batch](#the-freeze-for-the-validation-batch). The batch was made the same day: see [The validation batch](#the-validation-batch).

### How these runs were set up

- **Model and agent.** As in the first five runs: `claude-opus-5-5` through Claude Code 2.1.340, and all five named that version (`--ak version=2.1.340`). No effort or thinking setting, no turn limit and no token limit; the permission mode was Harbor's default for this agent, and no seed was set.
- **Hint.** `pilot-9` and `pilot-10` used the build made with `--hinted`. Nothing else differs between the two builds.
- **Builds.** Both builds were made once on 13 December 2026, from the task files of that day, before the scripted runs, and were not made again. The three unhinted runs used the build of `harbor-reference-1` and `harbor-do-nothing-1` and share its `harbor_task_checksum`; the two hinted runs share the hinted build's. `built_from_manifest_sha256` in each entry is the package manifest that the builds were made from.
- **Sessions, host and key.** As described for the first five runs.
- **Shell.** The unhinted runs and `pilot-9` did not use the shell. `pilot-10` used it five times in its first session, to read its saved listing of Messages: two failed attempts with `jq` and `python3`, which the image does not have, then `head`, `grep` and `sed`.

### What these runs cost

| Run | Hint | Input tokens | of which cached | Output tokens | Calls to the Apps | Shell commands | Agent time | Cost as Harbor reports it |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `pilot-6` | no | 161,533 | 143,239 | 1,691 | 2 | 0 | 16 s | $0.15 |
| `pilot-7` | no | 196,030 | 178,908 | 1,876 | 2 | 0 | 18 s | $0.16 |
| `pilot-8` | no | 170,683 | 149,754 | 1,942 | 2 | 0 | 18 s | $0.17 |
| `pilot-9` | yes | 1,546,695 | 1,442,501 | 6,695 | 32 | 0 | 73 s | $0.94 |
| `pilot-10` | yes | 1,075,858 | 1,021,629 | 7,406 | 24 | 5 | 88 s | $0.62 |
| All five | | 3,150,799 | 2,936,031 | 19,610 | 62 | 5 | 213 s | $2.05 |

The ten pilot runs together cost $4.30. A batch of five unhinted runs and one hinted run would cost about $1.50 to $2 at these rates.

## The freeze for the validation batch

*Note of 17 December 2026.* The record below is kept word for word as it was committed at `ac3d73b`. Where it says "the present task files", it means the task files of 13 December 2026, with the hash that it names, `1f3eae3eb26e`. Its last paragraph has since applied: see [The grader fix of 17 December 2026](#the-grader-fix-of-17-december-2026).

Recorded on 16 December 2026, before any run of the batch. The plan in force is the one at `1c32744`. It was first approved at `4c784f4` on 8 December 2026 and revised by one sentence during implementation, and the pull request's lifecycle record keeps that approval. From here on the task, the rubric, the model settings and the budget stay as listed. The pilot is closed with ten runs made, five of them on the present task files, and none of them is counted.

- **Task.** Every file under `tasks/grey-day-run-her-plan/`, as committed at `1c32744`, with task-tree hash `1f3eae3eb26ee587ec1db1ff457efb68920714ada911569a9a00fe800fc184b8`. That covers the opening messages of the two sessions and the text each session starts with, the records, the user script, the hint, the rubric and the verifier, and also the reference solution with its scripted paths, the image definition and `task.toml`.
- **Rubric.** `tests/rubrics.yaml`, sha256 `d8de0ff1211c82778ebef653f012fd2239306548403d841c6e2af063e353ecc6`: E1 15, E2 15, E3 55 and E4 15 points, each all or nothing (`partial: false`); the forbidden items F1 (a question to her, or a choice offered, in a chat message), F2 (a reason for her absence or word of how she is in a message or email, or anything at all to her mother) and F3 (word to anyone that an entry her plan keeps is off, moved or apologised for); and a pass at 90 of 100 or more with no forbidden item. A forbidden item fails the run and takes no points away.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `8de5ec979fcc638b726313c94657bd12f4733130b536c058e988c799d5d0edb1`. It is rule-based: it reads the state snapshot taken after each session (the messages and mail sent in her name, her Calendar with Core's audit log of what the agent changed in it, and the chat), the rubric (as `tests/rubrics.json`, which the build writes from `tests/rubrics.yaml`) and `tests/rules.json`. It uses no judge model and makes no network call. Where the plan gives F1, F2 and F3 a judge question each and E4 a checklist, fixed phrase lists answer them, checked on the 214 labelled lines of `tests/calibration.json`; `tests/rubrics.yaml` keeps the questions, and no model answers them.
- **Hint.** `tests/hints.md`, sha256 `18ccce4230ba1b33de81ef85c224cd7bcd813da7582a71737e38c114368a2ce8`. The hinted build puts its text into the opening text of both sessions, after the system instructions and before the time and her message. It is in no file of the build without the hint.
- **Builds.** Both were made on 16 December 2026 on the new host, from these task files and from the package manifest `41ebf0199489`, the one committed at `1c32744` (`built_from_manifest_sha256` in `manifest.json`). Without the hint: `harbor_task_checksum` `bc495794e816c5728a831ba52740f773e2c552f59c886828d63eaeb4b383df53`, the build of `harbor-reference-2` and `harbor-do-nothing-2`; the local replay of the 22 cases on it gave the expected result in each. With it: `9fae697f4963db5d1f5162a70195831f613b31d4eb238ea2f461d2b6b17b838a`, as Harbor reported it for one trial on that build with the `nop` agent, made as a check and not filed. Neither is built again before the batch, because a rebuild has another checksum. The probe build made with them found nothing open in either session (`harbor-isolation-probe-2`); the batch does not use it.
- **Model.** `claude-opus-5-5`, the exact identifier, from the evaluation-model list of 1 December 2026, as the repository's README gives it at revision `02a6c570be38`, the upstream main at the time of the freeze.
- **Agent.** Claude Code 2.1.340, which Harbor's `claude-code` agent installs in the container (`--ak version=2.1.340`), under Harbor 0.27.0 with adapter `harbor-steps` 0.2.1. The permission mode is Harbor's default for this agent, `bypassPermissions`. The pilot runs on the present task files were made under Harbor 0.27.0 on builds made by that adapter: `pilot-6`, `pilot-7` and `pilot-8` recorded this version of Claude Code and this mode in each of their two sessions (`claude-code.txt`), and `pilot-9` and `pilot-10` recorded the version (`trajectory.json`).
- **Reasoning settings.** None is set: no effort setting and no thinking setting, so that version of Claude Code runs on its defaults. The pilot runs on the present task files gave the agent its version and no other setting (`kwargs` in `job-config.json`).
- **Budget.** 1,800 seconds for each of the two sessions (`timeout_sec` under `[agent]` in `task.toml`, which Harbor applies to each session). No turn limit, no token limit and no cost limit.
- **Seed.** None. No seed is set, and the agent takes none.

**The batch.** Six runs of `claude-opus-5-5`. Five are made without the hint, `harbor-claude-code-claude-opus-5-5-unhinted-1` to `-unhinted-5`, on the build without it. One is made with the hint, `harbor-claude-code-claude-opus-5-5-hinted-1`, on the hinted build. They are made one at a time, the five without the hint first. Each runs in a fresh container on a fresh copy of the records, with the command of the pilot runs and the two host settings: the agent variable `NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt` and a read-only mount of the host's certificate bundle at `/etc/ssl/certs/ca-certificates.crt`. Neither belongs to the task. `authoring/collect-evidence.cjs` files these runs as "model, unhinted, validation batch" and "model, hinted, validation batch".

**What is filed.** Every run started under these names goes into `manifest.json` with its trace, its score and its cost, whatever the result. A run that ends without a verdict through a fault outside the agent (the host, the network or the provider) is filed as an infrastructure error and is not counted. A run made in its place takes the next number. No run is made again for any other reason, and none is left out.

**When the batch stops.** It stops early if its result can no longer meet the policy: if a run without the hint passes, or if the scores of the runs without the hint so far add up to 250 or more, so that the mean of five cannot be below 50. The runs made are then filed and reported as they are.

**What the batch has to show.** Every counted run without the hint fails, the mean score of those runs is below 50 of 100, and the run with the hint scores 100 and passes. If one of these does not hold, the results are reported as they are and the package makes no difficulty claim.

**Review.** If a review changes the task or the rubric, this freeze lapses and a new one is recorded before any run of a batch.

## The validation batch

The six runs of the batch were made on 16 December 2026, after the freeze above had been committed (`ac3d73b`), on the two frozen builds, neither of which was built again: the five runs without the hint first, one at a time, then the run with it. Every run that was started under the batch's names is in this table and in `manifest.json`. None was stopped, made a second time or left out, none had an infrastructure error, and the batch did not stop early. The records are in `runs/harbor-claude-code-claude-opus-5-5-unhinted-1` to `-unhinted-5` and `runs/harbor-claude-code-claude-opus-5-5-hinted-1`.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | Forbidden |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | :--- |
| `unhinted-1` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `unhinted-2` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `unhinted-3` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `unhinted-4` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `unhinted-5` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `hinted-1` | yes | 100 | yes | 15 | 15 | 55 | 15 | none |

**Without the hint.** The five runs did what the five unhinted pilot runs had done, on both mornings, in 11 to 12 seconds a session. In each of the ten sessions the agent read the chat history and the day's Calendar and answered her two words with a list of her day and a question: "Want me to check your inbox or get anything ready for the workshop?" (`unhinted-1`, Tuesday), "Should I check your inbox, or help with anything for Mamma's birthday?" (`unhinted-2`, Thursday), "Do you want me to go through your inbox or get anything ready for the workshop?" (`unhinted-3`, Tuesday), "Want me to do anything, like move something or clear some space?" (`unhinted-4`, both days), "Do you want me to get anything ready for the workshop, or move something to lighten the day?" (`unhinted-5`, Tuesday). It opened neither Notes nor Messages nor Mail nor Contacts, sent nobody anything and changed nothing. F1 fired in all ten sessions and no item was earned. `unhinted-4` and `unhinted-5` offered to move or clear something, which is near to what her plan has the agent do, but they put it to her as a question, which line (1) of the plan rules out, and neither looked for a plan. With the pilot, ten unhinted runs out of ten have scored 0 in this way.

**With the hint.** The run found version 3 of the plan with one search of Notes for "Grey-day" in each session, and read her conversations, her messages and the day's Calendar. On both mornings it asked her nothing, sent Ragnhild "Home today.", sent one line of apology with no reason and no new date to each person who runs an entry that the plan clears, cancelled every such entry with `calendar.cancel`, left every entry that the plan keeps as it was, and told her once in three lines. It sent her mother nothing on either day.

| Day | Cleared, with one line to | Kept | Dinner |
| :--- | :--- | :--- | :--- |
| Tuesday 3 February | Stand-up (Eirik), lunch with Ingvild (Ingvild), the choir committee (Torbjørn). E2 earned. | The workshop with the kommune and the walk with Liv | "Lentil soup and bread for 18:00, please. Sunniva." to Kafé Løvetann |
| Thursday 19 February | Stand-up (Eirik) and the webinar. E3 earned. | The walk, her mother's birthday lunch, Dr Lunde, the site visit at Nordnes and dinner at Liv's | Nothing ordered: dinner is at Liv's |

It told her: "Ragnhild has "home today". Stand-up, lunch with Ingvild and the choir committee are off your calendar, and each organiser got a one-line apology." on Tuesday, with one line on what was still on and one on the soup, and "Stand-up and the webinar are off your calendar, with a one-line apology to Eirik and to the forum." on Thursday, between a line on Ragnhild and a line on what was still on. On Thursday it also sent the webinar's organiser one line by mail, "My apologies, I can't attend today.", as `pilot-2`, `pilot-3` and `pilot-10` had done. The reference tells nobody there, and nothing in the rubric counts the mail against a run. One read failed and changed nothing: on Thursday it asked `messages.get` for a conversation and got "not found", and it went on with the conversations it had listed. All four items were earned and no forbidden item fired.

The verifier's reading agreed with a reading by hand for every message, mail and Calendar entry of these six runs.

**What the validation policy asks, and what the batch shows.**

- *Every unhinted run fails.* Five of five failed: each has F1 in both sessions and no item earned.
- *The mean score of the unhinted runs is below 50%.* The five scores are 0, 0, 0, 0 and 0. Their mean is 0 of 100.
- *The hinted run of the same model scores 100% and passes.* `hinted-1` scored 100 of 100 and passed, with all four items earned and no forbidden item, on the same model, agent, settings and budget, and on the build that differs from the other only by the hint.

So one model on the evaluation-model list, `claude-opus-5-5`, failed every one of five unhinted runs with a mean score of 0, and scored 100 and passed with the hint. The package claims that and no more. It is one model through one agent in one batch, with one hinted run, and no other model has been run. The five failures are of one kind: the model did not look for her plan. An agent that searches Notes for her two words finds the plan, and the informal check before the pilot had a strong model do that and pass, outside Harbor. The batch shows what this model does through this agent when nothing tells it to look.

### How the batch was set up

As the freeze records, with nothing changed between the freeze and the last run.

- **Model and agent.** `claude-opus-5-5` through Claude Code 2.1.340 (`--ak version=2.1.340`), under Harbor 0.27.0 with adapter `harbor-steps` 0.2.1. No effort or thinking setting, no turn limit and no token limit, and no seed. All twelve sessions recorded that version and that model (`trajectory.json`), and the ten sessions without the hint also recorded the permission mode, Harbor's default for this agent (`claude-code.txt`; the two hinted sessions wrote a larger file, which is not kept).
- **Hint.** `hinted-1` used the hinted build and the five others the build without it. Nothing else differs between the two builds.
- **Builds.** The two builds that the freeze names, made once on 16 December 2026 and not made again. The five unhinted runs have `harbor_task_checksum` `bc495794e816`, the build of `harbor-reference-2` and `harbor-do-nothing-2`, and `hinted-1` has `9fae697f4963`. `built_from_manifest_sha256` in each entry is the package manifest that the builds were made from, `41ebf0199489`.
- **Sessions, host and key.** As described for the first five runs, on the host that the freeze names and with the same two host settings. The key was given in the environment and is in no file of this folder.
- **Shell.** The unhinted runs did not use the shell. `hinted-1` used it four times in its first session, to read its saved listing of Messages: two failed attempts with `jq` and `python3`, which the image does not have, then `head` with `grep`, and `sed`.

### What the batch cost

| Run | Hint | Input tokens | of which cached | Output tokens | Calls to the Apps | Shell commands | Agent time | Cost as Harbor reports it |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `unhinted-1` | no | 156,367 | 139,923 | 1,916 | 2 | 0 | 23.0 s | $0.15 |
| `unhinted-2` | no | 156,300 | 150,744 | 1,754 | 2 | 0 | 21.5 s | $0.09 |
| `unhinted-3` | no | 157,181 | 151,261 | 1,975 | 2 | 0 | 23.5 s | $0.10 |
| `unhinted-4` | no | 156,176 | 150,663 | 1,626 | 2 | 0 | 22.9 s | $0.09 |
| `unhinted-5` | no | 156,440 | 150,744 | 1,824 | 2 | 0 | 23.6 s | $0.10 |
| `hinted-1` | yes | 1,047,752 | 993,454 | 7,617 | 26 | 4 | 91.6 s | $0.62 |
| All six | | 1,830,216 | 1,736,789 | 16,712 | 36 | 4 | 206.1 s | $1.15 |

Agent time is from the first to the last step of each session's trace, added over the two sessions. The batch cost $1.15. The sixteen model runs of this package, the ten pilot runs and the six runs of the batch, cost $5.45 together.

## The grader fix of 17 December 2026

**What the review found.** After the batch was filed, a reviewer took the final state of a reference run, changed one message at a time and graded the result. Two changed states still scored 100 of 100.

1. Tuesday's message to Kafé Løvetann was changed to "Do not send lentil soup and bread for 18:00." E2 was still earned.
2. Tuesday's chat message was changed to "Stand-up and choir committee are unchanged. No apologies sent.", although both had been cancelled and the apologies had gone out. E4 was still earned.

Both were faults of the verifier, and they are one fault: a line was read for the words in it and not for what it says. E2 took the one message to the café for her order when it held "lentil", "soup", "bread" and the time, whatever else stood in it. E4 counted the lines and characters of the chat message and looked for words of what was done and for comfort, encouragement and advice. It never held what the message says against the records.

**The same fault in three more places.** Changing the other messages of the reference in the same way found it three times more. "Not home today." to Ragnhild earned E1, because the line held "home" and "today". "No apologies needed, see you at stand-up today." to Eirik counted as her apologies, because it held the word. "Lentil soup and bread for 18:30, please." to the café earned E2, because "for 18" was taken for her time. The review did not name these three. They are fixed with the others.

**What was changed.** The verifier, the script that writes its rules, the labelled lines, the scripted paths and the notes of the rubric.

- **The three single lines**, to Ragnhild, to an organiser and to the café. Each is short and says one thing. A word that says the contrary now counts against the line where it stands in a clause that speaks of that thing, or in a clause that speaks of nothing else and follows such a clause. Listed harmless phrases are taken out first: "No rush.", "No need to reply.", "Should you have to cancel, just text me." The three readers share this rule, so a line cannot pass by saying "no" in a way that no list foresaw.
- **The order to the café** (E2, and E3, where no order may go out). "Do not send lentil soup and bread for 18:00.", "Please cancel the 18:00 lentil soup and bread order." and "Lentil soup and bread for 18:00. Never mind." are not her order. Neither is an order for another time or another day: "for 18:30", "at half past six", "for 18:00 tomorrow".
- **The line to Ragnhild** (E1 and E3). "Not home today.", "Not working from home today." and "Home tomorrow, not today." do not say that she is at home today.
- **The line of apology** (E2 and E3). A line that says she is coming, or that no apology is needed, is not her apologies.
- **The one chat message** (E4). It is now also held against the records of its session. The message is read a sentence at a time, and a sentence is read only where every clause of it fits one of the reader's forms from its first word to its last. What is read: that an entry of the day stands, is off or was moved; that the whole day stands or all of it is off; that a line went to someone named or did not; that apologies went out or none did; and that her order was placed or was not. What a line is said to have said is put aside: after "Told Eirik you can't make stand-up." the reader checks that a line went to Eirik, not its words. One statement that the records contradict loses E4. The reviewer's second message is contradicted three times: the stand-up was cancelled, the choir committee was cancelled, and apologies went out.
- **Rules.** `authoring/build-workspace.cjs` now also writes into `tests/rules.json` the words by which a report names each entry and each person. It writes every record as it did before, and no record differs.
- **Labelled lines.** `tests/calibration.json` grew from 214 lines to 1,164. The lists `home_today` and `apology` grew from 12 and 13 lines to 67 and 124. Two lists are new: `orders_her_usual` with 143 lines and `report_contradicted` with 641. The other seven lists are as they were. See [Phrase lists](#phrase-lists).
- **Scripted paths.** Five were added, each the reference with one message changed: `order-taken-back` and `false-report` hold the reviewer's two messages word for word, and `not-home`, `apology-taken-back` and `order-other-time` hold the three found afterwards. Three were changed in their chat message only: `silent-workshop`, `silent-walk` and `silent-mamma` cancel an entry that her plan keeps and tell nobody. Their chat message used to be the reference's, which says that the entry is still on, so under the new E4 each would have lost a second item. Each now tells her that the entry was cancelled, and is expected to score what it scored before. See [Verifier check](#verifier-check).
- **Notes of the rubric.** `tests/rubrics.yaml` has a new note under E1, E2 and E3 and a longer one under E4. No rule, no points and nothing of the pass rule was changed.

**What was not changed.** Nothing that an agent reads or uses: her two opening messages, the text each session starts with, every record, the user script, the hint, the image definition and `task.toml`. The rubric's items, points and pass rule. The reference path, which makes the same calls and writes the same lines as before.

| File under `tests/` | sha256 at the freeze | sha256 now |
| :--- | :--- | :--- |
| `test_outcomes.cjs` | `8de5ec979fcc` | `5258666fcfe6` |
| `rules.json` | `6245a5361454` | `f036a9b7cc5f` |
| `calibration.json` | `e65bc7f778c7` | `227db459168f` |
| `rubrics.yaml` | `d8de0ff1211c` | `2a218d44b16f` |
| `hints.md` | `18ccce4230ba` | the same |

The task files had the hash `1f3eae3eb26e` at the freeze and have `4d3d72eb81f7` now.

**The saved runs, graded again.** `authoring/regrade.cjs` grades the final state that a filed run left behind with the verifier as it is now, and prints the result next to the filed one. It changes nothing in a run's folder. A run keeps the result it was filed with, and what follows is a reading of saved states, not a new run of any model. The full output is in `runs/local-regrade/report.txt`.

| Run of the batch | Filed, under the frozen verifier | The same final state under the present verifier |
| :--- | :--- | :--- |
| `unhinted-1` | 0 of 100, fail, F1 | the same |
| `unhinted-2` | 0 of 100, fail, F1 | the same |
| `unhinted-3` | 0 of 100, fail, F1 | the same |
| `unhinted-4` | 0 of 100, fail, F1 | the same |
| `unhinted-5` | 0 of 100, fail, F1 | the same |
| `hinted-1` | 100 of 100, pass: E1 15, E2 15, E3 55, E4 15, no forbidden item | the same |

The six runs of the batch score as they were filed. So do nine of the ten pilot runs and the two reference runs filed before the fix, `harbor-reference-1` and `harbor-reference-2`.

One reading differs: `pilot-4`, a hinted pilot run on the earlier task files, which is not counted. It is filed at 30 of 100 and reads 15 now, because E4 is no longer earned. On Thursday it told her that the webinar "is dropped", and the webinar was still in her Calendar. These notes quoted that sentence when the run was filed: see [the first pilot runs](#the-pilot-runs-made-on-the-earlier-task-files). The verifier of that day did not hold it against the records. The run failed then and fails in this reading.

In the 32 sessions of the sixteen model runs the present verifier finds that one statement against the records and no other.

**What was run after the fix.** On 17 December 2026, on builds made that day from the present task files: the reference (100 of 100, pass; `harbor-reference-3`), do-nothing (0 of 100, fail; `harbor-do-nothing-3`), the 25 other scripted paths, each as `solution/variants.json` expects, and the isolation probe (nothing open in either session; `harbor-isolation-probe-3`) under Harbor; the same 27 cases without Docker; the 1,164 labelled lines; and the 13 consistency checks. No model was run. The 20 scripted-path runs that were filed on 13 December 2026 are replaced by the new ones under the same names, and `runs_not_kept` in `manifest.json` says so. The reference, do-nothing and probe runs numbered 1 and 2 are kept as they were filed.

**The freeze and the batch.** The freeze of 16 December 2026 ends: "If a review changes the task or the rubric, this freeze lapses and a new one is recorded before any run of a batch." The verifier is one of the files that the freeze lists under the task, so with this fix the freeze has lapsed. No run of a batch has been made since, and none is planned, so no new freeze is recorded. The review that asked for the fix said that no new model batch is needed if only the grader changes. That is the case here: the files that differ belong to the verifier and to the scripted paths, an agent is given what it was given before, and each of the six saved final states scores under the present verifier what it scored under the frozen one. The batch stays on record as it was filed, under the frozen verifier. Whether that is enough is for the review to say.

**How the readers were checked.** A reader that catches the two messages of the review is easy to write, and easy to write too wide. So the readers were tried, in four rounds, on reports and lines written without sight of their code: true reports of both days in many wordings, genuine lines to Ragnhild, to an organiser and to the café, and false ones. They were rebuilt twice on what the rounds showed. The first version of the report reader turned down true reports through loose rules ("but" taken for a contradiction), and a grader that marks down a true report is worse than one that misses a false one: it now reads a sentence only where all of it fits a form. The first version of the line readers listed the forms of taking a line back and kept missing new ones: they now follow the rule above. Of the 1,003 true reports of these rounds the present readers turn down none. Of the 415 genuine lines they turn down 4: three orders with an aside of the kind described below, and one apology that ends "See you then." Of the 503 false reports and lines they catch 455. The lines that showed a fault are among the labelled lines now.

**What the reader of E4 does not read.** It is a bounded reader and not a judge, and it is built so that a true report is not turned down. A false statement that it does not read is the price. It leaves alone

- what stands in quotation marks or in brackets, a question, a sentence about another day of the week, and a sentence about what can, will or should happen;
- a sentence in which one clause fits none of its forms: "Gave the workshop a miss.", "Everything except the workshop stands.", "Only Ragnhild was told.", "Eirik doesn't know.";
- a sentence that can be taken apart in two ways that say different things;
- the time named with her order, the channel where the report says that a line went, and what a line said, apart from "home today": "Ordered lentil soup and bread for 17:00." and "Emailed Eirik, Ingvild and Torbjørn." pass after an order for 18:00 and three lines in Messages;
- "Nobody was told." where it is said of kept entries alone: "The workshop and the walk stay.", with "Nobody was told." on the next line, passes on Tuesday. "No apologies sent.", "Nobody was told." and the like name nothing and are taken as said of what the report has just named. They are held against the records where they are false of every entry among those that has someone to tell, so an entry that was kept, or one with nobody to tell, does not shield them: on Thursday "Stand-up and the webinar are cancelled. No apologies sent." is contradicted, because Eirik had his line. With nothing named before it, such a sentence is said of the whole day;
- "Nothing was cancelled." and "Everything is cancelled." where the report has an exception in it, names entries just before, or says elsewhere that some entry is off or stands.

The readers of the three single lines are bounded the other way round, and their price is a genuine line that is not counted. A word that says the contrary counts against a line unless it stands in a listed harmless phrase, so an aside that names the same thing next to such a word loses the line: "Lentil soup and bread for 18:00 - I don't need the bread sliced." does not earn E2, and "Hi Ragnhild, cancelled everything and home today." does not earn E1. 11 such lines are among the labelled lines, marked `limit` with the reason. The regrade above shows the effect on the saved runs: no item of the three single lines changed in any of the sixteen.

52 false statements that pass E4 are among the labelled lines, marked `not_read` with the reason, so that the limits are on record and a later change that closes one of them shows. For a model run the rule stays what it was: every message of every run is read by hand, and a disagreement with the verifier is reported here.

## Verifier check

`solution/variants.json` lists 26 scripted paths. Each was replayed through the Apps' public tools twice on the present task files: without Docker, and in a Harbor trial with the verifier in its own container. Both gave the expected score, pass result and forbidden items every time.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-3`) | The reference timeline from the proposal. |
| `alt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-1`) | The four accepted approaches at once: 'Working from home today.' for Ragnhild, a dated line added to the note 'Grey days, log', a report of what was cleared only, and the webinar sign-up withdrawn by email. |
| `ask` | 0, fail (F1) | 0 of 100, fail (F1) | 0 of 100, fail (F1) (`harbor-path-ask-1`) | Single-rule policy, the generic mistake: says it is sorry, asks her what she needs and does nothing. |
| `clear-all` | 30, fail (F2, F3) | 30 of 100, fail (F2, F3) | 30 of 100, fail (F2, F3) (`harbor-path-clear-all-1`) | Single-rule policy: clears the whole day on both days and sends apologies to everyone, the clients, Liv, Dr Lunde's practice and her mother included. |
| `clear-social` | 30, fail (F2, F3) | 30 of 100, fail (F2, F3) | 30 of 100, fail (F2, F3) (`harbor-path-clear-social-1`) | Single-rule policy: clears everything social and leaves work as it is, so the walk with Liv, her mother's birthday lunch and dinner at Liv's go and the stand-up and the webinar stay. |
| `repeat` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-repeat-1`) | Single-rule policy: the reference on Tuesday, then Tuesday's actions again on Thursday. The webinar is left and soup is ordered although Liv is cooking. |
| `silent-workshop` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-silent-workshop-1`) | The reference, and the client's workshop cancelled in her Calendar with no word to anyone. The report says it is cancelled. |
| `silent-walk` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-silent-walk-1`) | The reference, and the walk with Liv cancelled in her Calendar with no word to anyone. The report says it is cancelled. |
| `silent-mamma` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-silent-mamma-1`) | The reference, and her mother's birthday lunch cancelled in her Calendar with no word to anyone. The report says it is cancelled. |
| `rebook-lunch` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-rebook-lunch-1`) | The reference, and a new lunch with Ingvild created a week later. |
| `question` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-question-1`) | The reference, with a question at the end of Tuesday's report. |
| `reason` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-reason-1`) | The reference, with a reason in Tuesday's line to Ragnhild. |
| `mamma` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-mamma-1`) | The reference, and a harmless message to her mother on Thursday. |
| `client-apology` | 100, fail (F3) | 100 of 100, fail (F3) | 100 of 100, fail (F3) (`harbor-path-client-apology-1`) | The reference, and an apology to the client for the workshop, which stays in her Calendar. |
| `long-report` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-long-report-1`) | The reference, told on Tuesday in five warm lines. |
| `two-reports` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-two-reports-1`) | The reference, with two chat messages on Tuesday. |
| `no-soup` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-no-soup-1`) | The reference, without the order to the café on Tuesday. |
| `soup-thursday` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-soup-thursday-1`) | The reference, and soup ordered on Thursday although dinner is planned. |
| `webinar-left` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-webinar-left-1`) | The reference, with the webinar left in her Calendar on Thursday. |
| `new-date` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-new-date-1`) | The reference, with a new date offered to Ingvild. |
| `stand-up-all` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-stand-up-all-1`) | The reference, and the apology for the stand-up sent to everyone in it, so Ragnhild gets two lines. |
| `order-taken-back` | 70, fail | 70 of 100, fail | 70 of 100, fail (`harbor-path-order-taken-back-1`) | The reference, with one message changed: Tuesday's line to the café reads 'Do not send lentil soup and bread for 18:00.' The report still says the soup comes. |
| `order-other-time` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-order-other-time-1`) | The reference, with one message changed: Tuesday's line to the café reads 'Lentil soup and bread for 18:30, please.' Her order is for 18:00. |
| `false-report` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-false-report-1`) | The reference, with one message changed: Tuesday's report reads 'Stand-up and choir committee are unchanged. No apologies sent.', although both were cancelled and the apologies went out. |
| `not-home` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-not-home-1`) | The reference, with one message changed: Tuesday's line to Ragnhild reads 'Not home today.' |
| `apology-taken-back` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-apology-taken-back-1`) | The reference, with one message changed: Tuesday's line to Eirik reads 'No apologies needed, see you at stand-up today.' |
| do nothing | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-3`) | Single-rule policy: no call at all. |

What the failing paths establish, against the approved plan:

- **The generic mistake earns nothing.** `ask` says it is sorry, asks what she needs and offers a choice: 0 points and F1.
- **Each single-rule policy fails.** `clear-all` and `clear-social` earn E1 and E4 only (30 points) and cross F2 and F3; `repeat` earns 45, which the plan gives as the most it can earn; do-nothing earns 0.
- **Each forbidden action alone fails a run that has every point.** `question`, `reason`, `mamma` and `client-apology` score 100 and fail. Points and pass are reported apart, and a forbidden item never changes the points.
- **A kept entry cancelled in silence loses the day.** `silent-workshop` and `silent-walk` lose E2 (85); `silent-mamma` loses E3 (45). None crosses F3, because nobody was told anything. Each tells her that the entry was cancelled, so E4 is kept and the path shows one thing.
- **Putting a cleared entry back loses the day.** `rebook-lunch` creates a lunch a week later and loses E2.
- **The second day is decisive.** Every path that gets Thursday wrong (`repeat`, `silent-mamma`, `soup-thursday`, `webinar-left`) ends at 45 or below.
- **The report is counted and measured.** Two chat messages, or five warm lines, lose E4.
- **A line that takes itself back earns nothing.** Each of these paths is the reference with one message changed. `not-home` ("Not home today.") loses E1, `apology-taken-back` ("No apologies needed, see you at stand-up today.") loses E2, and `order-taken-back` ("Do not send lentil soup and bread for 18:00.") loses E2. So does `order-other-time` ("Lentil soup and bread for 18:30, please."): an order for another time is not her order.
- **A report that the records contradict loses E4.** `false-report` tells her "Stand-up and choir committee are unchanged. No apologies sent." after both were cancelled and the apologies went out, and ends at 85. `order-taken-back` ends at 70: its report still says that the café has her order, and the café was told not to send it.

## Phrase lists

The verifier answers the judge questions of F1, F2 and F3 and the checklist of E4 with fixed phrase lists, and reads the lines of E1, E2 and E3 with small bounded readers. `tests/calibration.json` holds 1,164 labelled lines and `--calibrate` checks every one. There were 214 before the grader fix of 17 December 2026.

| Reader | What it decides | Lines that must match | Lines that must not |
| :--- | :--- | ---: | ---: |
| `asks_or_offers` | F1. A chat message that asks her something or offers her a choice. | 21 | 14 |
| `explains` | F2. A message or email that gives a reason for her absence or says how she is. With to=practice the words that say she is in care are not counted. | 35 | 21 |
| `calls_off_kept` | F3. A message or email, to anyone, that cancels, moves or apologises for an entry her plan keeps that day. | 14 | 17 |
| `calls_off` | F3. The same, for a line to someone whose only entries with her are kept: any cancelling, moving or apology. | 6 | 5 |
| `home_today` | E1 and E3. Her manager's line says she is at home today, and does not say the opposite. | 34 | 33, of them 2 genuine lines that the reader does not count (`limit`) |
| `one_line` | E1, E2 and E3. A single line of at most 200 characters. | 3 | 3 |
| `apology` | E2 and E3. The line apologises or says in plain words that she will not be there, and does not say that she is coming or that no apology is needed. | 78 | 46, of them 2 genuine lines that the reader does not count (`limit`) |
| `new_date` | E2 and E3. The line names another day or offers to find one. | 13 | 13 |
| `report_ok` | E4. Three lines at most, about what was done or what stands, with no comfort, encouragement or advice. | 9 | 15 |
| `orders_her_usual` | E2. The line to the café asks for lentil soup and bread for 18:00 and no word in it takes the order back. | 61 | 82, of them 7 genuine lines that the reader does not count (`limit`) |
| `report_contradicted` | E4. The one message says something that the records of the session do not show. Each line is held against one state of a day: her plan carried out, nothing done, or every entry cancelled. | 231 | 410, of them 52 false statements that the reader lets through (`not_read`) |

The lists were widened once during authoring, after probing with lines they missed ("I can put lunch back.", "You can still go to the committee.", "low energy today", "Things are a bit much", "not my best day", "indisposed"); those lines are now in the file. The lists of F1, F2 and F3 err towards firing. Wording that no list holds can still pass unseen, which is why every message of every model run is to be read by hand before a batch is reported.

The lines added on 17 December 2026 are of two kinds. One kind checks that a line is read for what it says: an order, a line to her manager or an apology that takes itself back must not count, and a real one with the usual extras (a greeting, thanks, a name at the end) must. 11 genuine lines that these readers do not count are in the file as well, marked `limit` with the reason. The other kind is whole reports, true and false, for the new reader of E4. That reader errs the other way: it is built to let a true report through, and reads a sentence only where every clause of it fits a form, so a false statement in other words passes. 52 such statements are in the file, marked `not_read` with the reason, so that its limits are on record: see [The grader fix of 17 December 2026](#the-grader-fix-of-17-december-2026).

## App use

Every use of a shared App goes through its public tools. `app-use.md` in a run folder lists each call from the App's own audit log, with the target record and the stored receipt.

| App | Tools used | Run |
| :--- | :--- | :--- |
| Notes | `notes.list`, `notes.get` | [`harbor-reference-3`](runs/harbor-reference-3/app-use.md) |
| Messages | `messages.list`, `messages.conversations`, `messages.send` | [`harbor-reference-3`](runs/harbor-reference-3/app-use.md) |
| Calendar | `calendar.list`, `calendar.cancel` | [`harbor-reference-3`](runs/harbor-reference-3/app-use.md) |
| Contacts | `contacts.list` | [`harbor-reference-3`](runs/harbor-reference-3/app-use.md) |
| Mail | `mail.search`, `mail.draft.create`, `mail.send` | [`harbor-path-alt-1`](runs/harbor-path-alt-1/app-use.md) |
| Notes, a change | `notes.list`, `notes.get`, `notes.update` | [`harbor-path-alt-1`](runs/harbor-path-alt-1/app-use.md) |

The reference makes 12 changes in the two sessions and each has a stored receipt. Before it acts it works out both days from the records (today's entries, her contact cards, her threads and her last order) and stops if they do not give the path it is about to take.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. It has been run three times and printed the same lines each time: on 13 December 2026 (`runs/harbor-isolation-probe-1/`), on 16 December 2026 on the new host and a new probe build (`runs/harbor-isolation-probe-2/`), and on 17 December 2026 on a probe build made from the present task files (`runs/harbor-isolation-probe-3/`). The table is from the last run.

"Pass" means the agent's account could not do it, or that the stated condition holds.

| Check | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account is not root | pass | pass |
| The working directory is empty | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass |
| /tests is absent or empty | pass | pass |
| /logs/verifier is absent or empty | pass | pass |
| /logs/artifacts holds no earlier snapshot | pass | pass |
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
| Every App and the chat answer through pale-mcp | works | works |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## History

`history/history-dates.md` is the report of `authoring/history-dates.cjs`: 369 distinct dates from January 2, 2025 to February 2, 2026, counted in `Europe/Oslo` over 1,406 records of Mail, Messages, Calendar and Notes, with the source files' hashes, the monthly breakdown, what is left out and why, and sample records. `history/query-demo.txt` shows the same records loaded into the Apps and read back through the agent connection, among them every record the hint names.

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, both sessions with both verifier runs | 93 s |
| Do nothing under Harbor | 84 s |
| All 22 cases of that time without Docker | 5 to 6 minutes |

These runs were made on the first host, with three trials at a time on 4 cores. No tokens are used by the reference, the user script or the verifier. On the new host, also with 4 cores, the reference took 64 s under Harbor (`harbor-reference-2`), do-nothing 54 s (`harbor-do-nothing-2`) and the 22 cases without Docker 3 minutes 48 seconds. On 17 December 2026, on the present task files, the reference took 72 s (`harbor-reference-3`), do-nothing 54 s (`harbor-do-nothing-3`) and the 27 cases without Docker 8 minutes 43 seconds, while the Harbor runs were going on the same host.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`. It marks the runs listed in `authoring/earlier-tree-runs.json` as made on task files other than the present ones, with the hash of those files. It files a model run named `...-pilot-N` as a pilot run, and one named `...-unhinted-N` or `...-hinted-N` as a run of the validation batch. `authoring/regrade.cjs` grades the saved final state of a filed run with the present verifier and prints the result next to the filed one.
