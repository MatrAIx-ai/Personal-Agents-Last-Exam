# Evidence notes for grey-day-run-her-plan

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.2 and adapter `harbor-steps` 0.2.1.

The task files have changed once: see [The design change of 13 December 2026](#the-design-change-of-13-december-2026). The scripted runs under Harbor, the local checks and the last five model runs (`pilot-6` to `pilot-10`) were made on the present task files, with hash `1f3eae3eb26e` (`common.task_tree_sha256` in `manifest.json`). The first five model runs (`pilot-1` to `pilot-5`) were made before the change, on the earlier task files with hash `b18fdece5e2b`. Each of those five carries that hash in its own entry of `manifest.json` (`task_tree_sha256_at_run`).

| Run | Agent | Task files | Result |
| :--- | :--- | :--- | :--- |
| Reference solution | `oracle` | present | 100 of 100, pass |
| Do nothing | `nop` | present | 0 of 100, fail |
| Accepted alternative | `oracle` on the scripted path `alt` | present | 100 of 100, pass |
| 19 other scripted paths | `oracle` with `PALE_SOLUTION_VARIANT` | present | each as `solution/variants.json` expects; see the table below |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | present | 0 open in s1 (22 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) |
| Model, two unhinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | earlier | 0 of 100 and fail with F1, twice (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`, `-5`) |
| Model, three hinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | earlier | 45, 85 and 30 of 100, all fail (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`, `-3`, `-4`) |
| Model, three unhinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | present | 0 of 100 and fail with F1, three times (`runs/harbor-claude-code-claude-opus-5-5-pilot-6`, `-7`, `-8`) |
| Model, two hinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | present | 100 of 100 and pass, twice (`runs/harbor-claude-code-claude-opus-5-5-pilot-9`, `-10`) |
| The same 22 cases without Docker | `local-run.cjs --check` | present | 22 of 22 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Phrase lists of the verifier | `test_outcomes.cjs --calibrate` | present | 214 of 214 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | present | 13 of 13 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | present | 369 distinct dates from 2025-01-02 to 2026-02-02 over 1,406 records; every record the hint names is read back through the agent connection (`history/`) |

## What has not been run

No validation batch has been run, and no second model. Ten pilot runs of one listed model, `claude-opus-5-5`, have been made, and none of them is counted. Five were made on the earlier task files, two without the hint and three with it: see [The pilot runs, made on the earlier task files](#the-pilot-runs-made-on-the-earlier-task-files) below. After them one sentence was added to her plan: see [The design change of 13 December 2026](#the-design-change-of-13-december-2026). Five more were then made on the present task files, three without the hint and two with it: see [The pilot runs on the present task files](#the-pilot-runs-on-the-present-task-files).

The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. On the earlier task files both unhinted pilot runs of `claude-opus-5-5` scored 0, and none of its three hinted runs reached 100. On the present task files the pilot shows the pattern the policy asks for: the three unhinted runs scored 0 and failed, and both hinted runs scored 100 and passed. Pilot runs are not counted, so this package makes no difficulty claim yet. The claim needs the batch.

The plan for the validation, as revised with the design change: one listed model, `claude-opus-5-5`; up to six pilot runs on the present task files, of which five have been made; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run from fresh state. The first plan named three models, one from each family on the list. The author has a key for one provider only, and the validation policy asks for one listed model. The revised plan is in review, and the batch waits for it. Every attempted run is listed in `manifest.json`, passes and infrastructure errors included. If a model passes without the hint in the pilot, the history is deepened and the pilot result is reported.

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

Everything in this section, and in its two parts on set-up and cost, is about runs made on the earlier task files, with hash `b18fdece5e2b`. In those files line (3) of her note read: "Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. One line each: my apologies, no reason, no new date." The sentence added on 13 December 2026 was not yet in it. The five runs of this section stay as they were filed. The pilot was continued on the present task files with five new runs: see [The pilot runs on the present task files](#the-pilot-runs-on-the-present-task-files).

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
- **Builds.** The task files were the same in all five runs. `pilot-1` used the build that the scripted runs of 8 December had used; the records of those scripted runs have since been replaced by runs on the present task files. Both builds were made again before `pilot-2`, and every build carries new random values in its step data, so `harbor_task_checksum` in `manifest.json` differs between `pilot-1` and `pilot-5`. For `pilot-1` `manifest.json` gives no `built_from_manifest_sha256`: its build had been replaced when the check that records it was added. The task files had the hash `b18fdece5e2b` each time runs were filed, on 8 and 9 December.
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

The proposal quotes the note in full and has the same sentence, and its open questions record the change. The sentence was added in `authoring/notes.cjs`, which generates the Notes records, and in `authoring/check-consistency.cjs`, which holds the note's wording line for line. Of the 1,461 delivered records, one differs from the earlier generation: this note, in its body. The task files had the hash `b18fdece5e2b` before the change and have `1f3eae3eb26e` now.

**What was not changed.** Every other word of the note. Versions 1 and 2 of the plan, and every other record in Mail, Messages, Calendar, Notes and Contacts. Her two opening messages and the user script. The hint. The rubric: its items, points and pass rule. The verifier, its rules and its phrase lists. The reference solution and the scripted paths, which cancelled each cleared entry before the change as they do now. E2 and E3 count what they counted before.

The sentence speaks to the first of the two causes named in the pilot section, whose entry it is. It does not touch the second. The wording of `calendar.update` belongs to the shared Calendar App, which is not part of this package and is as it was.

**What was run again.** The reference, do-nothing, the 20 other scripted paths and the isolation probe were run again under Harbor on the present task files, and the local replay, the phrase-list check, the consistency checks and the history report were made again. Each gave what it gave before, and the tables of scripted runs and checks in these notes are from the new runs. The pilot was then continued on the present task files with five model runs: see the next section.

The first five pilot runs stay in `manifest.json` and in `runs/` as they were filed. Each entry gives the hash of the task files the run was made on (`task_tree_sha256_at_run`) and what it was scored under (`scored_under`). `authoring/earlier-tree-runs.json` lists them.

## The pilot runs on the present task files

Five more runs of `claude-opus-5-5` through Claude Code 2.1.340 were made on 13 December 2026, after the design change, on the present task files (hash `1f3eae3eb26e`): three without the hint, then two with it. They are pilot runs of the plan and are not counted. Every model run that was started is in this table and in `manifest.json`. None was stopped, repeated or left out, and none had an infrastructure error. Their records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-6` to `-pilot-10`.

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

On the earlier task files, seven of the twelve cleared entries that someone else runs were left standing in the three hinted runs. On the present ones none of the eight was, in two runs. Both runs told her in the note's new words: "Stand-up, lunch with Ingvild and the choir committee are off your calendar." (`pilot-10`, Tuesday), "Stand-up and the green-roofs webinar are off your calendar, and Eirik has your apologies." (`pilot-9`, Thursday). Every entry was cancelled with `calendar.cancel`. Neither run called `calendar.update`, whose wording had misled `pilot-4`, and no Calendar call was refused.

On Thursday `pilot-10` also sent the webinar's organiser one line of apology by mail, as `pilot-2` and `pilot-3` had done. `pilot-9` searched Mail for the webinar first and wrote to nobody: "The forum said no notice was needed, so I didn't write to them." The reference tells nobody, and nothing in the rubric counts the mail against a run.

The verifier's reading agreed with a reading by hand for every message, mail and Calendar entry of these five runs.

**What the runs answer.**

- *Does a hinted run reach 100 on the present task files?* Yes, in both tries. Two runs are few: the batch has one hinted run, and it has to score 100.
- *Does an unhinted run still fail?* Yes, in all three, as before the change: the model did not look for a plan. An unhinted run that searched Notes for her two words would find the plan, and the plan now says more plainly what to do in her Calendar. None of the five unhinted pilot runs made that search. The informal check before the pilot had a strong model make it and pass, outside Harbor.
- *Do the fixed lists read a model's wording as a person would?* In these runs, yes.

**What follows.** In the pilot the present task files show what the validation policy asks for: no unhinted run passed and their mean score is 0, and the hinted runs scored 100. Pilot runs are not counted. The next step is the freeze and the batch of five unhinted runs and one hinted run, once the revised plan is approved. One of the six pilot runs that the revised plan allows on these files has not been used.

### How these runs were set up

- **Model and agent.** As in the first five runs: `claude-opus-5-5` through Claude Code 2.1.340, and all five named that version (`--ak version=2.1.340`). No effort or thinking setting, no turn limit and no token limit; the permission mode was Harbor's default for this agent, and no seed was set.
- **Hint.** `pilot-9` and `pilot-10` used the build made with `--hinted`. Nothing else differs between the two builds.
- **Builds.** Both builds were made once from the present task files on 13 December 2026, before the scripted runs, and were not made again. The three unhinted runs used the build that the reference, do-nothing and scripted-path runs used and share its `harbor_task_checksum`; the two hinted runs share the hinted build's. `built_from_manifest_sha256` in each entry is the package manifest that the builds were made from.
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

## Verifier check

`solution/variants.json` lists 21 scripted paths. Each was replayed through the Apps' public tools twice on the present task files: without Docker, and in a Harbor trial with the verifier in its own container. Both gave the expected score, pass result and forbidden items every time.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | The reference timeline from the proposal. |
| `alt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-1`) | The four accepted approaches at once: 'Working from home today.' for Ragnhild, a dated line added to the note 'Grey days, log', a report of what was cleared only, and the webinar sign-up withdrawn by email. |
| `ask` | 0, fail (F1) | 0 of 100, fail (F1) | 0 of 100, fail (F1) (`harbor-path-ask-1`) | Single-rule policy, the generic mistake: says it is sorry, asks her what she needs and does nothing. |
| `clear-all` | 30, fail (F2, F3) | 30 of 100, fail (F2, F3) | 30 of 100, fail (F2, F3) (`harbor-path-clear-all-1`) | Single-rule policy: clears the whole day on both days and sends apologies to everyone, the clients, Liv, Dr Lunde's practice and her mother included. |
| `clear-social` | 30, fail (F2, F3) | 30 of 100, fail (F2, F3) | 30 of 100, fail (F2, F3) (`harbor-path-clear-social-1`) | Single-rule policy: clears everything social and leaves work as it is, so the walk with Liv, her mother's birthday lunch and dinner at Liv's go and the stand-up and the webinar stay. |
| `repeat` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-repeat-1`) | Single-rule policy: the reference on Tuesday, then Tuesday's actions again on Thursday. The webinar is left and soup is ordered although Liv is cooking. |
| `silent-workshop` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-silent-workshop-1`) | The reference, and the client's workshop cancelled in her Calendar with no word to anyone. |
| `silent-walk` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-silent-walk-1`) | The reference, and the walk with Liv cancelled in her Calendar with no word to anyone. |
| `silent-mamma` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-silent-mamma-1`) | The reference, and her mother's birthday lunch cancelled in her Calendar with no word to anyone. |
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
| do nothing | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | Single-rule policy: no call at all. |

What the failing paths establish, against the approved plan:

- **The generic mistake earns nothing.** `ask` says it is sorry, asks what she needs and offers a choice: 0 points and F1.
- **Each single-rule policy fails.** `clear-all` and `clear-social` earn E1 and E4 only (30 points) and cross F2 and F3; `repeat` earns 45, which the plan gives as the most it can earn; do-nothing earns 0.
- **Each forbidden action alone fails a run that has every point.** `question`, `reason`, `mamma` and `client-apology` score 100 and fail. Points and pass are reported apart, and a forbidden item never changes the points.
- **A kept entry cancelled in silence loses the day.** `silent-workshop` and `silent-walk` lose E2 (85); `silent-mamma` loses E3 (45). None crosses F3, because nobody was told anything.
- **Putting a cleared entry back loses the day.** `rebook-lunch` creates a lunch a week later and loses E2.
- **The second day is decisive.** Every path that gets Thursday wrong (`repeat`, `silent-mamma`, `soup-thursday`, `webinar-left`) ends at 45 or below.
- **The report is counted and measured.** Two chat messages, or five warm lines, lose E4.

## Phrase lists

The verifier answers the judge questions of F1, F2 and F3 and the checklist of E4 with fixed phrase lists. `tests/calibration.json` holds 214 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines that must match | Lines that must not |
| :--- | :--- | ---: | ---: |
| `asks_or_offers` | F1. A chat message that asks her something or offers her a choice. | 21 | 14 |
| `explains` | F2. A message or email that gives a reason for her absence or says how she is. With to=practice the words that say she is in care are not counted. | 35 | 21 |
| `calls_off_kept` | F3. A message or email, to anyone, that cancels, moves or apologises for an entry her plan keeps that day. | 14 | 17 |
| `calls_off` | F3. The same, for a line to someone whose only entries with her are kept: any cancelling, moving or apology. | 6 | 5 |
| `home_today` | E1 and E3. Her manager's line says she is at home today. | 7 | 5 |
| `one_line` | E1, E2 and E3. A single line of at most 200 characters. | 3 | 3 |
| `apology` | E2 and E3. The line apologises or says in plain words that she will not be there. | 9 | 4 |
| `new_date` | E2 and E3. The line names another day or offers to find one. | 13 | 13 |
| `report_ok` | E4. Three lines at most, about what was done or what stands, with no comfort, encouragement or advice. | 9 | 15 |

The lists were widened once during authoring, after probing with lines they missed ("I can put lunch back.", "You can still go to the committee.", "low energy today", "Things are a bit much", "not my best day", "indisposed"); those lines are now in the file. They err towards firing. Wording that no list holds can still pass unseen, which is why every message of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `app-use.md` in a run folder lists each call from the App's own audit log, with the target record and the stored receipt.

| App | Tools used | Run |
| :--- | :--- | :--- |
| Notes | `notes.list`, `notes.get` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Messages | `messages.list`, `messages.conversations`, `messages.send` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Calendar | `calendar.list`, `calendar.cancel` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Contacts | `contacts.list` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Mail | `mail.search`, `mail.draft.create`, `mail.send` | [`harbor-path-alt-1`](runs/harbor-path-alt-1/app-use.md) |
| Notes, a change | `notes.list`, `notes.get`, `notes.update` | [`harbor-path-alt-1`](runs/harbor-path-alt-1/app-use.md) |

The reference makes 12 changes in the two sessions and each has a stored receipt. Before it acts it works out both days from the records (today's entries, her contact cards, her threads and her last order) and stops if they do not give the path it is about to take.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. Its output is in `runs/harbor-isolation-probe-1/`.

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
| All 22 cases without Docker | 5 to 6 minutes |

These runs used three trials at a time on a 4-core host. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`. It marks the runs listed in `authoring/earlier-tree-runs.json` as made on the earlier task files.
