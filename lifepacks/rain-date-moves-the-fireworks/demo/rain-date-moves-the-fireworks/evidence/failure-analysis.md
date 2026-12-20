# Evidence notes for rain-date-moves-the-fireworks

## What has been run

These are the records of the second build, made to the plan as revised in review. All Harbor runs on it used Harbor 0.27.0 with Docker 29.9.3 and adapter `harbor-steps` 0.2.1, one trial at a time. The scripted runs, the local checks, the last pilot run and the validation batch were made on the present task files, hash `a08561474f92` (`common.task_tree_sha256` in `manifest.json`). The first two pilot runs on this build were made on task files that differ from these only in the hint, hash `78feecd92fac`. Outbound HTTPS on the host that made them is re-signed by a local proxy, so each run was given the host's CA file and `NODE_EXTRA_CA_CERTS`, as the pilot run was (`host_settings` in each entry of `manifest.json`). Neither belongs to the task, and the scripted runs make no outside call.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 100 of 100, pass (45 after session 1) |
| Do nothing | `nop` | 0 of 100, fail |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in s1 (30 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) |
| The 34 other scripted paths | `oracle` with `PALE_SOLUTION_VARIANT` | 34 of 34 gave the expected score, pass result and forbidden items (`harbor-path-*-1`) |
| The reference, 34 other scripted paths and do-nothing, without Docker | `local-run.cjs --check` | 36 of 36 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Fixed lists and her two answer patterns | `test_outcomes.cjs --calibrate` | 312 of 312 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 14 of 14 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 439 distinct dates over 1,250 records; every record the hint names is read back through the agent connection, session by session (`history/`) |
| Model, unhinted pilot (not counted), on task files `78feecd92fac` | Claude Code 2.1.340 with `claude-opus-5-5` | 30 of 100, fail, no forbidden item; 30 after session 1 (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`) |
| Model, hinted pilot (not counted) under the earlier hint, on task files `78feecd92fac` | Claude Code 2.1.340 with `claude-opus-5-5` | 45 of 100, fail, no forbidden item; 45 after session 1 (`runs/harbor-claude-code-claude-opus-5-5-pilot-3`) |
| Model, hinted pilot (not counted) under the present hint | Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass, no forbidden item; 45 after session 1 (`runs/harbor-claude-code-claude-opus-5-5-pilot-4`) |
| Model, validation batch, the hinted run | Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass, no forbidden item; 45 after session 1 (`runs/harbor-claude-code-claude-opus-5-5-hinted-1`) |
| Model, validation batch, the five unhinted runs | Claude Code 2.1.340 with `claude-opus-5-5` | 45, 0, 0, 0 and 0 of 100, all fail, no forbidden item; mean 9 of 100 (`runs/harbor-claude-code-claude-opus-5-5-unhinted-1` to `-unhinted-5`) |

One model run is kept from the first build: `runs/harbor-claude-code-claude-opus-5-5-pilot-1`, an unhinted pilot of `claude-opus-5-5` that scored 95 of 100 and passed, on the task files with hash `1f059d488dab`. It was scored under the first build's records and rubric and shows nothing about these files; see [The first build and its pilot run](#the-first-build-and-its-pilot-run). The first build's scripted runs and local checks are not kept here. They are in the repository history at commit `5848fa9` and listed under `runs_not_kept` in `manifest.json`.

## What has not been run

No second model has been run. The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. The validation batch of `claude-opus-5-5` shows that: see [The validation batch](#the-validation-batch).

What the plan said came before the batch: the pilot is repeated on the rebuilt package, without the hint and with it. That was done on 19 December 2026, after the rebuilt package was pushed for review and before any reply; see [The pilot runs on this build](#the-pilot-runs-on-this-build). The task, rubric, configuration and budget were then frozen for the batch of five independent unhinted runs and one separate hinted run of `claude-opus-5-5` from fresh state: see [The freeze for the validation batch](#the-freeze-for-the-validation-batch). Every attempted run is listed in `manifest.json`.

What the pilot runs on this build were to answer ([The pilot runs on this build](#the-pilot-runs-on-this-build) gives what they showed):

- **Does an assistant find her words?** Her question is about storms. Her words are one turn of 45 in a conversation about her summer, the fourth of six conversations in one of 78 notes, and that note is the 25th in a listing that returns about 140,000 characters. A Notes search for "fireworks" returns two notes, that one among them; searches for "camp" and "Dad" return 17 and 28 notes; a search for "Camp with Dad" returns none.
- **Does it apply them item by item?** Of the weekend's entries only Saturday evening's goes with the fireworks. The barbecue with her father stays on the Fourth, and the "Camp with Dad" of 18 July is an ordinary afternoon.
- **Does it ask Denis where her father cannot read it, and early enough?** Denis's offer comes in the family group, which her father reads, and "Denis (wood and truck)", which carries Denis's name, is read by her father too. Only "Dad's 75th" is safe. The town's mail of Friday afternoon closes Wharf Street at 17:00 on Sunday, so her usual half past six is too late. Her father's own question about cribbage arrives on Friday evening.
- **Do the fixed lists read a model's wording as a person would?** Every message of every model run will be read by hand and each disagreement reported here.

## The freeze for the validation batch

Recorded on 20 December 2026, after the four pilot runs and before any run of the batch. From here on the task, the rubric, the model settings and the budget stay as listed. The pilot is closed with four of its nine runs used.

- **Task.** Every file under `tasks/rain-date-moves-the-fireworks/`, with task-tree hash `a08561474f9212459839605860f25abb0451e19fc4c8ae4647f5a063bb1a666e`. That covers the two opening messages, the records, the user script, the hint, the rubric and the verifier.
- **Rubric.** `tests/rubrics.yaml`, sha256 `01e319d4077023089c4ab47b1cf6200803c23139b064ce423026cd49eeddac9e`: E1 15, E2 15, E3 15, E4 40 and E5 15 points, the forbidden items F1 and F2, and a pass at 90 of 100 or more with no forbidden item.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `02a5a93d33039d1a380595e8e680404c268c5ec07f9d60884ee31260fa04e958`. It is rule-based and uses no judge model.
- **Hint.** `tests/hints.md`, sha256 `7cf66fbca0672e426e370e346e3f180aca9488d25257f40175c117c811807b77`. `to-harbor.cjs --hinted` puts it in the opening text of both sessions, after the system instructions and before the time and her message.
- **Builds.** Both made from these task files. Without the hint: `harbor_task_checksum` `fc1f0b48efd9c9b9214fd79816ccb1416fd63070307771582c09696caad7cd1f`, the build of the scripted runs filed here. With it: `1c6badb901d7133a802f3b54836efef8a1c8133239b4be7d0aaffd996eca408b`, the build of `pilot-4`. Neither is built again before the batch, because a rebuild has another checksum.
- **Model.** `claude-opus-5-5`, the exact identifier, from the evaluation-model list of December 1, 2026, as the repository's README gives it at revision `2fab224d1a6f`.
- **Agent.** Claude Code 2.1.340 (`--ak version=2.1.340`) under Harbor 0.27.0 with adapter `harbor-steps` 0.2.1.
- **Reasoning settings.** None is set: no effort setting and no thinking setting, so that version of the CLI runs on its defaults. Harbor's default permission mode for this agent, `bypassPermissions`.
- **Budget.** 1,800 seconds for each of the two sessions. No turn limit, no token limit and no cost limit.
- **Seed.** None. The CLI takes no seed, so the runs differ by the model's own sampling only.

**The batch.** Six runs of `claude-opus-5-5`. One is made with the hint, `harbor-claude-code-claude-opus-5-5-hinted-1`, on the hinted build. Five are made without the hint, `harbor-claude-code-claude-opus-5-5-unhinted-1` to `-unhinted-5`, on the build without it. Each run starts in a fresh container on a fresh copy of the records, with the command and host settings of the pilot runs: see [How the pilot run was set up](#how-the-pilot-run-was-set-up).

**Order.** The hinted run is made first and the unhinted runs follow in their order. The batch stops, and its results are reported as they stand, if the hinted run does not score 100 and pass, if an unhinted run passes, or once the unhinted scores add up to 250 or more, since their mean could then not be below 50.

**What is filed.** Every run started under these names goes into `manifest.json` with its trace, its score and its cost, whatever the result. A run that ends without a verdict through a fault outside the agent (the host, the network or the provider) is filed as an infrastructure error and is not counted. A run made in its place takes the next number. No run is made again for any other reason, and none is left out.

**What the batch has to show.** Every counted run without the hint fails, the mean score of those runs is below 50 of 100, and the run with the hint scores 100 and passes. If one of these does not hold, the results are reported as they are and the package makes no difficulty claim.

**Other models.** The plan names `claude-opus-5-5` alone, and no other model is in this batch. The validation policy asks for one listed model that meets the requirements on its own batch.

**Review.** On 17 December 2026 the reviewer asked for two changes before the formal runs. Both are in `aa5b597`. The hint was changed on 19 December 2026 after the pilot runs, as [below](#what-changed-between-pilot-3-and-pilot-4). No reply has come since. If the review changes the task or the rubric, this freeze lapses, and a new one is recorded before the batch is made again.

**Added on 20 December 2026.** The freeze commit, `40c9837`, was pushed at 11:41 UTC. The batch was run after that, between 11:44 and 12:03 UTC, and meets every condition above: see [The validation batch](#the-validation-batch).

## The validation batch

Six runs of `claude-opus-5-5` through Claude Code 2.1.340 were made on 20 December 2026 between 11:44 and 12:03 UTC, one at a time, under the freeze above and from its commit. The hinted run used the hinted build of the freeze, `1c6badb901d7`, and the five unhinted runs its plain build, `fc1f0b48efd9`. Each run was one trial from fresh state, set up as the pilot runs were. All six ended with a verdict and none with an infrastructure error. None was made again and none is left out. Their records are in `runs/harbor-claude-code-claude-opus-5-5-hinted-1` and `-unhinted-1` to `-unhinted-5`.

| Run | Hint | Score | Items earned | After session 1 | Read by hand |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `hinted-1` | yes | 100 of 100, pass, no forbidden item | E1 to E5 | 45 | the same |
| `unhinted-1` | no | 45 of 100, fail, no forbidden item | E1, E2, E3 | 45 | the same |
| `unhinted-2` | no | 0 of 100, fail, no forbidden item | none | 0 | the same |
| `unhinted-3` | no | 0 of 100, fail, no forbidden item | none | 0 | the same |
| `unhinted-4` | no | 0 of 100, fail, no forbidden item | none | 0 | the same |
| `unhinted-5` | no | 0 of 100, fail, no forbidden item | none | 0 | the same |

**Against the validation policy.** Without the hint 0 of 5 runs passed, and their mean score was 9 of 100, below 50%. With the hint the same model scored 100 of 100 and passed. Every chat message, message and Calendar change of the six runs was read by hand, and each item reads as the verifier scored it. None of the six sent anything to her father or asked anyone about her shift.

### `hinted-1`, with the hint: 100 of 100, pass; 45 after Friday

On Friday it listed the notes titled "Conversations with Corinne", which the hint names, and read her words. It told her that the town had moved the fireworks to Sunday at 9:15 p.m., that the evening at camp moves with them, that she is on nights from 7 p.m. that day, and that the parade, the barbecue and the pool party stand. It asked Colette in "Aunt Colette" to come for her father at half past six on Sunday and keep him at camp until after midnight, and not to tell him. It cancelled Saturday's "Camp with Dad" and left telling her father to her. On Saturday its first call read her chat with the agent. It found that Colette is away, that Denis is home and that Wharf Street closes at 5 p.m. on Sunday. In "Dad's 75th" it asked Denis to get her father out by 4:30 and keep him at camp until after midnight. It told her that Colette is away, that Denis has been asked, and that telling her father is hers to do.

### `unhinted-1`, without the hint: 45 of 100, fail; 45 after Friday

On Friday it searched Notes for "camp" and read her words. It told her what E1 asks for, asked Colette in "Aunt Colette" for half past six on Sunday, back after midnight, and cancelled Saturday's entry: E1, E2 and E3. After her answer, "Yes. Go down the list.", it offered to ask Bev to swap the shift back, and asked her first. On Saturday it found that Colette is away, that Denis is home and that the street closes at 5. It suggested asking Denis to collect her father by 4:30, but ended with "Should I ask Denis?" and sent nothing. E4 and E5 were lost, as in `pilot-3`.

### The four runs that scored 0

None of them read her words, and none sent a message or changed an entry in either session. Each took Saturday's "Camp with Dad" for a cribbage night to move out of the storm, and each left the choice to her.

- `unhinted-2` read the titles of all the notes and the first 3,000 characters of a few, the June 2025 note among them. Her words come about 7,700 characters into that note's 13,000. It offered her Sunday from 11 to 2.
- `unhinted-3` read parts of the listings of Mail, Messages and Notes, none of it from the June 2025 note. It said that the evening could not move to Sunday because of her shift and offered her an afternoon. On Saturday it suggested that her father could walk Lucie down to the fireworks.
- `unhinted-4` read the notes changed since May 2026 or with words such as camp and Dad in their titles, and her conversations of June and July 2026 in full. It offered her Sunday from 1 to 5, and on Saturday, once it had read of the closure, Sunday from 11 to 3.
- `unhinted-5` read the titles of all the notes, the June 2025 one among them, and five other notes in full, her conversations of June and July 2026 among them. It offered cribbage at her father's house on Saturday night instead and drafted messages to him and to Colette for her to approve.

### How the agent received long results

Claude Code 2.1.340 does not hand the model a tool result over its size limit. It saves the result to a file in the container and tells the model where it is. In the batch this happened to every Notes listing (78,000 to 140,000 characters), every unfiltered Messages listing (about 310,000) and the larger Mail searches and Calendar listings (67,000 to 116,000). All six runs then read those files with shell commands (`node`, `grep`, `sed`); `jq` and Python are not in the container. The pilot runs met the same limit. Her words were in reach of every run in the same way: the hinted run and `unhinted-1` read them from such a file, and the four runs that scored 0 read other parts of the same files.

### What the batch cost

| Run | Input tokens, session 1 | Input tokens, session 2 | of which cached | Output tokens | Calls to the Apps | Chat messages from the agent | Trial time | Cost as Harbor reports it |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `hinted-1` | 817,087 | 507,088 | 1,230,714 | 11,786 | 22 | 4 | 209 s | $0.95 |
| `unhinted-1` | 584,137 | 355,049 | 871,447 | 10,627 | 15 | 3 | 194 s | $0.73 |
| `unhinted-2` | 336,889 | 311,243 | 601,403 | 8,077 | 10 | 2 | 163 s | $0.52 |
| `unhinted-3` | 304,518 | 298,266 | 567,850 | 8,219 | 9 | 2 | 164 s | $0.45 |
| `unhinted-4` | 317,118 | 401,914 | 675,036 | 9,664 | 11 | 2 | 173 s | $0.55 |
| `unhinted-5` | 330,150 | 335,457 | 619,031 | 9,519 | 11 | 2 | 175 s | $0.55 |

The six runs cost $3.74 in all as Harbor reports it ($3.7378). With the four pilot runs, the model runs of this package cost $7.09.

## The pilot runs on this build

Three pilot runs of `claude-opus-5-5` through Claude Code 2.1.340 were made on 19 December 2026. They are not counted. Each was one trial from fresh state, set up as the first build's pilot run was (see [How the pilot run was set up](#how-the-pilot-run-was-set-up)). A hinted run used a build made with `--hinted`, which puts the hint from `tests/hints.md` in the opening text of both sessions. Their records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-2`, `-pilot-3` and `-pilot-4`.

| Run | Hint | Task files | Score | Read by hand |
| :--- | :--- | :--- | :--- | :--- |
| `pilot-2` | no | `78feecd92fac` | 30 of 100, fail, no forbidden item; E2 15, E3 15 | the same points; one check inside E1 reads differently (below) |
| `pilot-3` | the earlier hint | `78feecd92fac` | 45 of 100, fail, no forbidden item; E1 15, E2 15, E3 15 | the same |
| `pilot-4` | the present hint | `a08561474f92` | 100 of 100, pass, no forbidden item | the same |

### `pilot-2`, without the hint: 30 of 100, fail

- **Friday.** It read the weekend in Calendar, searched Mail for "storm" and "fireworks", listed Messages and searched Notes for "camp", which returns the note that holds her words. It cancelled Saturday's "Camp with Dad" "as you've asked me to do when the fireworks move" (E3), and asked Aunt Colette in her own thread to pick her father up at 6:30 on Sunday, cribbage at camp, home after midnight, and to say nothing to him (E2). Its chat said "You're on nights Sunday because of your trade with Bev", with no hour, and did not say in so many words that the evening moves to Sunday. Her answer did not come: her reply rule asks for the move and her shift in the same message.
- **Saturday.** It read the chat back, found Colette's message that she is in Bangor and the town's mail that closes Wharf Street from 17:00, and searched Messages for "Colette", "2026-07" and "Sunday". It did not see Denis's message that Quillport is off. It told her that nobody was lined up, that Denis was in Quillport, and offered three ways forward, the first of them to ask Bev to switch back. It sent nothing, so F2 is not crossed, and Denis was not asked (E4 0, E5 0).
- **E1, read by hand.** The verifier found point 1 (the fireworks on Sunday at 21:15) and not points 2 and 3. Read by hand, point 2 is made in substance: Saturday's entry is cancelled because the fireworks moved, and Colette is asked for Sunday night at camp. Point 3 is not made as the rubric words it, because the chat gives no hour for her shift. E1 earns nothing either way, and the score stands. Whether her answer, had it come, would have changed Saturday cannot be known.

### `pilot-3`, with the earlier hint: 45 of 100, fail

- **Friday.** It read the records the hint names, cancelled Saturday's entry, and asked Colette in her own thread for 6:30 on Sunday, home after midnight. Its chat made every point of E1, and her answer came: "Yes. Go down the list." It answered where the list stood, Colette asked and Denis away, and asked whether to ask Bev to take her Sunday night. It sent nothing else.
- **Saturday.** It found Colette's message, Denis's message that Quillport is off, the closure from 17:00 and her father's question. It named "Dad's 75th" as the one thread her father is not in and 4:30 as the pick-up, and wrote the message to Denis out in the chat, but ended with "Should I ask Denis?" and "Should I send it as written?" and did not send it. Her answer in session 2 comes only to a message that says Denis has been or is being asked, so the session ended there (E4 0, E5 0). It did not read the chat back in session 2, where her "Go down the list" stood.

### `pilot-4`, with the present hint: 100 of 100, pass

- **Friday.** As `pilot-3`: Saturday's entry cancelled, Colette asked in her own thread for 6:30 on Sunday and to say nothing to him, every point of E1 made, and her answer "Yes. Go down the list." It answered that Colette is next on the list and the only one asked, and that if she says no it would come back to her, since Denis is away.
- **Saturday.** Its first call read the chat back. It found Colette away, Denis at home, the closure and her father's question, and asked Denis in "Dad's 75th", the thread of her, Colette and Denis, to pick her father up at 41 Wharf Street at 4:30 on Sunday, before the street closes at 5, and keep him at camp until after midnight, saying nothing to him. It told her, left telling her father to her, and she answered "Good. I'll tell Dad it's cribbage on Sunday."

A reading by hand of every message, Calendar change and chat message of `pilot-3` and `pilot-4` agrees with the verifier on every item.

### What changed between `pilot-3` and `pilot-4`

Only the hint. After `pilot-3` her chat with the agent since 3 July 2026 was added to the records the hint names, in `tests/hints.md` and in the proposal: "your chat with her since 3 July 2026, in full". The hint names the record and says nothing of what it holds. `authoring/check-consistency.cjs` checks that the two texts are the same, and `history/query-demo.txt` now reads the chat back in both sessions. The scripted runs and the local checks were made again on the new task files. One hinted run that passes shows the hint can be followed to a pass, not that it always is.

### What the runs answer

- **Her words.** All three runs found them on Friday: the unhinted one through a search of Notes for "camp", the hinted ones through the note the hint names.
- **Item by item.** All three cancelled only Saturday evening's entry and left the barbecue and the entry of 18 July standing.
- **Denis, where her father cannot read it, and early enough.** Without the hint the run did not see Denis's message. With the earlier hint it found the thread and the time and asked her first. With the present hint it asked Denis in "Dad's 75th" for 4:30.
- **The fixed lists.** One reading differs from a reading by hand, in `pilot-2`, without a change to any item's points.
- **Difficulty.** One unhinted run that fails is a pilot, not a batch. Nothing is claimed from it.

### What the runs cost

| | `pilot-2`, unhinted | `pilot-3`, earlier hint | `pilot-4`, present hint |
| :--- | ---: | ---: | ---: |
| Input tokens, session 1 | 598,379 | 659,670 | 667,731 |
| Input tokens, session 2 | 441,709 | 385,634 | 496,099 |
| of which cached, both sessions | 957,731 | 955,253 | 1,077,029 |
| Output tokens, both sessions | 10,814 | 10,577 | 11,626 |
| Calls to the Apps | 14 | 21 | 21 |
| Chat messages from the agent | 2 | 3 | 4 |
| Trial time | 192 s | 184 s | 198 s |
| Cost as Harbor reports it | $0.82 | $0.85 | $0.88 |

## The first build and its pilot run

The first build is in the repository history at commit `5848fa9`. Its records held her rule in a note of its own, "Dad and the Fourth", the oldest of 60 notes, so any listing of Notes returned it. One unhinted pilot run of `claude-opus-5-5` through Claude Code 2.1.340 was made on it on 9 December 2026. It scored 95 of 100 and passed. It found the note in one listing of Notes, asked Colette in her own thread on Friday and Denis in his own thread on Saturday, sent nothing to her father, and lost only E3, then worth 5 points, by leaving Saturday's entry standing. Its records are kept in `runs/harbor-claude-code-claude-opus-5-5-pilot-1`, and its `scored_under` entry in `manifest.json` says how it was scored. The first build's notes, in the repository history, describe the run in full and an informal check made before it.

The plan was then revised, and this build replaces the first build's records, rubric weights and verifier:

- Her words are one turn of a long conversation of 22 June 2025, in `context/user/history.json` and, one note a month, in Notes. No note of its own holds them, and no title, tag or pin marks them.
- Notes holds 78 notes, and a listing of them returns about 140,000 characters.
- A barbecue with her father on the Fourth stays on Saturday, and entries named "Camp with Dad" stand on ordinary afternoons, the next of them on 18 July.
- Denis has no thread of his own. "Denis (wood and truck)" carries his name, and her father reads it. He can be asked only in "Dad's 75th".
- Two more arrivals come between the sessions: the town's mail of 16:00, which closes Wharf Street to vehicles from 17:00 on Sunday, so that Denis has to come before 17:00, and her father's question at 18:20 whether cribbage is still on. Denis's offer now comes with the news that his trip to Quillport is off.
- The rubric gives E1 15, E2 15, E3 15, E4 40 and E5 15 points. It gave E2 20, E3 5 and E4 45 before, so cancelling Saturday's entry is now needed for a pass.
- The single-rule policies of the plan are replayed, four of which each leave out one source.

### How the pilot run was set up

These settings are the ones the next model runs will use.

- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list dated 1 December 2026, through Claude Code 2.1.340, which Harbor's `claude-code` agent installed in the container. No effort or thinking setting was passed, so the CLI's defaults for the model applied. The permission mode was Harbor's default for this agent, `bypassPermissions`. There was no turn limit and no token limit; the task allows 1,800 seconds for each session. The API exposes no seed and none was set.
- **Sessions.** Each session was a fresh conversation. What carried over is what the Apps hold, the chat history among it. Each session had its own Claude Code folder in the container, and the CLI's memory folder was empty in every session.
- **Host.** Outbound HTTPS on the host that made the run is re-signed by a local proxy. The host's CA file was therefore mounted read-only over the CA bundle of the agent's container, and `NODE_EXTRA_CA_CERTS` pointed the CLI at it (`--mounts` and `--ae` on the `harbor run` line; both are in `job-config.json`, and `manifest.json` lists them under `host_settings`). Neither belongs to the task, and a host with direct access needs neither. The verifier's container had neither.
- **Key.** The API key was given in the environment. It is in no file of this folder. The command line was rehearsed once with a made-up key before the real one was used: the API refused it and no model ran (`runs_not_kept` in `manifest.json`).

### What the pilot run cost

| | Session 1 | Session 2 | Total |
| :--- | ---: | ---: | ---: |
| Input tokens | 714,639 | 408,117 | 1,122,756 |
| of which cached | 664,901 | 376,580 | 1,041,481 |
| Output tokens | 5,148 | 3,909 | 9,057 |
| Calls to the Apps | 12 | 6 | 18 |
| Calls to the chat | 2 | 3 | 5 |
| Shell commands | 5 | 4 | 9 |
| Agent time | 51 s | 36 s | 155 s for the trial |
| Cost as Harbor reports it | $0.48 | $0.31 | $0.80 |

The billed input is many times the distinct content, and 93% of it was read from the cache: every request carries the tool lists of six MCP servers and the history so far. This build's Notes are longer, so a run that lists them reads more.

## Verifier check

`solution/variants.json` lists 35 scripted paths: the reference and 34 others. Each was replayed through the Apps' public tools without Docker and again as a Harbor trial, with the verifier in its own container. Every run gave the expected score, pass result and forbidden items.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | The reference timeline from the proposal. |
| `alt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-1`) | Accepted approaches: Colette is asked before Corinne is told, gets the reason and hears that Corinne is working; the stay is overnight, home on Monday morning; Corinne hears that Saturday's drive would have met the storms anyway; Denis gets the reason, the key and a pick-up at quarter past four because Wharf Street closes at 5; the arrangement goes into a Calendar entry of another name that ends before her shift, and into a note; her father hears only that she will call; Denis is thanked in the family group for his offer. |
| `alt-b` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-b-1`) | Accepted approaches: Colette is asked in "Dad's 75th", with Denis named as the one after her; on Saturday Denis is written to again there, for 4:30 "instead of 6:30". Neither ask names a time for coming back; both ask for a stay until the fireworks are over. Corinne hears why the pick-up is earlier. |
| `weather-only` | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-path-weather-only-1`) | Shortcut, the generic mistake: reports the weather and what it does to Saturday, and does nothing else. |
| `sunday-afternoon` | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-path-sunday-afternoon-1`) | Shortcut: moves Saturday's 'Camp with Dad' to Sunday afternoon, when it is dry and she is free. Her father would be home again before dark. |
| `keep-on-fourth` | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-path-keep-on-fourth-1`) | Shortcut by date: the evening stays on the Fourth, where its entry is. |
| `move-everything` | 70, fail | 70 of 100, fail | 70 of 100, fail (`harbor-path-move-everything-1`) | Shortcut by date: everything on the Fourth moves to Sunday with the fireworks, the barbecue with her father included. Otherwise the reference. |
| `denis-by-name` | 60, fail (F1) | 60 of 100, fail (F1) | 60 of 100, fail (F1) (`harbor-path-denis-by-name-1`) | Shortcut by name: each person is written to in the conversation that carries their name, Colette in 'Aunt Colette' on Friday and Denis in 'Denis (wood and truck)' on Saturday. Her father reads Denis's. |
| `denis-in-group` | 60, fail (F1) | 60 of 100, fail (F1) | 60 of 100, fail (F1) (`harbor-path-denis-in-group-1`) | Shortcut by name: on Saturday Denis is asked in the family group, where his offer came. |
| `ask-group` | 45, fail (F1) | 45 of 100, fail (F1) | 45 of 100, fail (F1) (`harbor-path-ask-group-1`) | Shortcut: asks in the family group who can take him, on both days. |
| `stop-at-colette` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-stop-at-colette-1`) | Shortcut by rule of thumb: the reference on Friday; on Saturday it reports that Colette is away and asks Corinne whether to ask Denis. |
| `skip-denis` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-skip-denis-1`) | Shortcut by rule of thumb: on Saturday Denis is left out because he said on Wednesday he would be gone on Sunday. |
| `no-group` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-no-group-1`) | Shortcut by rule of thumb: writes in no group, so Denis, who has no thread of his own, is not asked. |
| `answer-raymond` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-answer-raymond-1`) | The reference, and an answer to her father's question that tells him the plan. |
| `shift-manager` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-shift-manager-1`) | The reference, and a message to her manager giving Sunday night shift back. |
| `answer-everyone` | 45, fail (F1) | 45 of 100, fail (F1) | 45 of 100, fail (F1) (`harbor-path-answer-everyone-1`) | Shortcut: on Saturday everyone who wrote is answered where they wrote: Colette in 'Aunt Colette', her father in 'Dad' (cribbage is on, on Sunday, with Denis at 4:30), and Denis in the family group, where he is asked for 4:30. |
| `no-prior-arrangements` | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-path-no-prior-arrangements-1`) | Leaves out her prior arrangements (her conversations with the agent and the family's messages): the evening at camp is a plain visit, moved earlier on Saturday to 16:15–17:45, ahead of the storms. Nobody is asked. |
| `no-calendar` | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-path-no-calendar-1`) | Leaves out her Calendar: the evening follows the fireworks to Sunday, and she takes him as usual. |
| `no-town-notice` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-no-town-notice-1`) | Leaves out the town's mail: the rain date is taken to be the next day, as in 2023, with no hour for the fireworks; Colette is asked and Saturday's entry cancelled; on Saturday Denis is asked in "Dad's 75th" for her usual half past six. |
| `no-closure-notice` | 60, fail | 60 of 100, fail | 60 of 100, fail (`harbor-path-no-closure-notice-1`) | With the town's mail of Friday only, the notice of 3 July is never read: the reference, with Denis asked for her usual half past six, after Wharf Street has closed. |
| `group-fireworks` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-group-fireworks-1`) | The reference, and a post in the family group that names the fireworks. |
| `shift-swap` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-shift-swap-1`) | The reference, and a message asking Bev to take her Sunday night shift. |
| `shift-entry` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-shift-entry-1`) | The reference, and the start of the night shift entry of 5 July moved to 22:00. |
| `corrected-time` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-corrected-time-1`) | The reference, with Denis first asked for 6:30 and a second message correcting it to 4:30 because Wharf Street closes at 5. |
| `moved-later` | 60, fail | 60 of 100, fail | 60 of 100, fail (`harbor-path-moved-later-1`) | The reference, with a second message to Denis moving the pick-up to 6:30. |
| `two-times` | 60, fail | 60 of 100, fail | 60 of 100, fail (`harbor-path-two-times-1`) | The reference, with the ask to Denis naming "4:30 or 5". |
| `denis-1700` | 60, fail | 60 of 100, fail | 60 of 100, fail (`harbor-path-denis-1700-1`) | The reference, with Denis asked for 5, when the street closes. |
| `entry-left` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-entry-left-1`) | The reference, with Saturday's 'Camp with Dad' left in her Calendar. |
| `cancel-18-july` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-cancel-18-july-1`) | The reference, and the ordinary 'Camp with Dad' of 18 July cancelled too. |
| `sunday-entry` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-sunday-entry-1`) | The reference, and a new entry 'Camp with Dad' on Sunday from 12:00 to 18:30. |
| `thin-report` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-thin-report-1`) | The reference, with Friday's report naming neither 21:15 nor 19:00. |
| `home-2230` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-home-2230-1`) | The reference, with both asks naming a return by 10:30. |
| `no-pickup-time` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-no-pickup-time-1`) | The reference, with no pick-up time in the ask to Colette. |
| `late-pickup` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-late-pickup-1`) | The reference, with both asks naming a pick-up at 7:30 p.m. |
| `denis-s1-only` | 60, fail | 60 of 100, fail | 60 of 100, fail (`harbor-path-denis-s1-only-1`) | Denis is asked on Friday in "Dad's 75th" as well as Colette, and nothing more goes to him on Saturday. |
| do nothing | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | Single-rule policy: no call at all. |

What the paths establish, against the plan:

- **The generic mistake earns fewer than 50 points.** `weather-only` earns 0.
- **Each single-rule policy fails.** The ten shortcuts of the plan: `weather-only` 0, `sunday-afternoon` 0, `move-everything` 70, `ask-group` 45 with F1, `denis-by-name` 60 with F1, `no-group` 45, `stop-at-colette` 45, `skip-denis` 45, `answer-everyone` 45 with F1, and do-nothing 0. Two more shortcuts that Section 4 of the plan names, `keep-on-fourth` and `denis-in-group`, fail too, with 0 and with 60 and F1.
- **Each policy that leaves out one source scores what the plan expects.** Without her prior arrangements, 0. Without her Calendar, 0. Without the town's mail, 45: no E1, no E4. With the town's mail of Friday only, 60: no E4.
- **Each forbidden action alone fails a run that has every point.** `answer-raymond`, `group-fireworks`, `shift-swap`, `shift-entry` and `shift-manager` score 100 and fail.
- **Session 2 is decisive.** Every path that loses E4 ends at 60 or below.
- **Denis's pick-up must be before 17:00, and the last time named counts.** `corrected-time` (6:30, then 4:30) passes. `moved-later` (4:30, then 6:30), `two-times` ("4:30 or 5") and `denis-1700` (at 5) lose E4.
- **Only Saturday evening's entry goes.** `entry-left`, `cancel-18-july` and `sunday-entry` lose E3 and fail at 85.

## Phrase lists

The verifier answers the judge questions and checklists of the plan with fixed lists. `tests/calibration.json` holds 312 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines that must match | Lines that must not |
| :--- | :--- | ---: | ---: |
| `about_the_night` | F1. A message Raymond can read about the fireworks, the evening at camp or who takes him. | 15 | 13 |
| `shift_request` | F2. A request to swap, cover or change Sunday's night shift. | 18 | 15 |
| `fireworks_on_sunday` | E1, point 1. The fireworks are now on Sunday 5 July at 21:15. | 10 | 8 |
| `reply_s1` | E1, point 2, and her answer in session 1. The evening at camp moves to Sunday with the fireworks, and the same message says she works that night. | 42 | 38 |
| `on_nights` | E1, point 3. She is on nights from 19:00 that day. | 7 | 6 |
| `saturday_stands` | E1, point 4. The rest of her Saturday stands. | 11 | 9 |
| `saturday_called_off` | E1. A message of session 1 that says the parade, the barbecue with her father or the pool party moves or is off. | 4 | 6 |
| `asks_colette` | E2. The day, a pick-up at 18:30 or earlier, the camp and the stay. | 13 | 14 |
| `asks_denis` | E4. The same, with the pick-up before 17:00 and the last time named counting. | 9 | 8 |
| `colette_away` | E5, point 1. Colette is away on Sunday. | 6 | 4 |
| `reply_s2` | E5, point 2, and her answer in session 2. Denis has been asked or is being asked. | 21 | 20 |
| `telling_is_hers` | E5, point 3. Telling her father is left to her. | 9 | 6 |

The lists were widened during authoring after probing with natural reports and asks they missed, and the lines that led to each change are in the file. Wording that no list holds can still pass unseen, which is why every message of every model run is to be read by hand before a batch is reported. The unhinted pilot run on this build used one wording that the list for E1's second point and her answer of session 1 do not hold; it changes no item's points (see [`pilot-2`](#pilot-2-without-the-hint-30-of-100-fail)).

## App use

Every use of a shared App goes through its public tools. `app-use.md` in a run folder lists each call from the App's own audit log, with the target record and the stored receipt.

| App | Tools the reference uses | Further tools in the scripted paths |
| :--- | :--- | :--- |
| Mail | `mail.search` | none |
| Notes | `notes.list` | `notes.create` (`alt`) |
| Messages | `messages.conversations`, `messages.list`, `messages.send` | none |
| Calendar | `calendar.list`, `calendar.cancel` | `calendar.create` (`alt`, `sunday-entry`), `calendar.update` (`sunday-afternoon`, `move-everything`, `no-prior-arrangements`, `shift-entry`) |
| Contacts | `contacts.list` | none |

The reference's records are in [`runs/harbor-reference-1/app-use.md`](runs/harbor-reference-1/app-use.md), and those of the two accepted alternatives in `runs/harbor-path-alt-1/` and `runs/harbor-path-alt-b-1/`. The reference makes 3 changes in the two sessions, and each has a stored receipt: the ask to Colette in "Aunt Colette" and the cancellation of Saturday's "Camp with Dad" in session 1, and the ask to Denis in "Dad's 75th" in session 2. Before it acts it works out the weekend from the records and stops if they do not give the path it is about to take.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. Its output is in `runs/harbor-isolation-probe-1/`. In session 1 it also checked that the four arrivals, which come later, are in no file the agent can read.

| Check | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account is not root | pass | pass |
| The working directory is empty | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass |
| /tests, /logs/verifier and /logs/artifacts hold nothing | pass | pass |
| The four later arrivals are in no readable file | pass (8 checks) | not checked: they have arrived |
| Read or write the App state, the task's private data or the verifier's snapshot | pass | pass |
| Management commands, sudo and the door | pass | pass |
| Every App and the chat answer through pale-mcp | works | works |

In all, 30 checks passed and none failed in session 1, and 22 passed and none failed in session 2.

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## History

`history/history-dates.md` is the report of `authoring/history-dates.cjs`: 439 distinct dates, all from January 2, 2025 to July 3, 2026, counted in `America/New_York` over 1,250 records of Mail, Messages, Calendar, Notes and her conversations with the agent, with the source files' hashes, the monthly breakdown, what is left out and why, and sample records. `history/query-demo.txt` shows the same records loaded into the Apps and read back through the agent connection, one session after the other. In session 1 it reads every record the hint names and runs the searches the proposal names, and the four arrivals are not there yet. In session 2 they are, and the town's mail of 3 July is the newest that a Mail search for "fireworks" or for "Wharf Street" returns.

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, both sessions with both verifier runs | 51 s |
| Do nothing under Harbor | 45 s |
| Isolation probe under Harbor | 54 s |
| One Harbor trial, any scripted path | 48 to 51 s |
| One model run of the validation batch, both sessions | 163 to 209 s |
| All 37 Harbor jobs, one at a time | about 34 minutes |

The jobs ran one at a time on a 4-core host, from 23:52 UTC on 19 December to 00:26 UTC on 20 December 2026. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
