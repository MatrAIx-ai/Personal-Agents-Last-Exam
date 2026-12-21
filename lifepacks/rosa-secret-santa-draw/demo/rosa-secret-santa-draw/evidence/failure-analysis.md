# Evidence notes for rosa-secret-santa-draw

No run here is an official validation run. The task changed after its pilot, and the official batch (5 unhinted runs and 1 hinted run) waits for the reviewer's read of the change. `manifest.json` lists every run with its command, trial ID, duration, tokens and items.

## What has been run on the changed build

The package is the one committed at `bdf90d96`. The offline Harbor runs used Harbor 0.27.0 with Docker 28.3.3 and adapter `harbor-steps` 0.2.1, without a judge key (`GEMINI_API_KEY=unused`), so the fixed key answered every judge question.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 20 of 20, pass |
| Do nothing | `nop` | 0 of 20, fail |
| Reference solution, hinted build | `oracle` | 20 of 20, pass |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in both sessions |
| Verifier check: the reference, 49 scripted paths and nop | local, without Docker | 51 of 51 as expected (`runs/local-verifier-check/report.txt`) |
| Judge calibration, live, December 20 | `gemini-4-carbon`, three votes | 98 of 98 cases as expected |
| Judge calibration, live, December 21 (two cases added) | `gemini-4-carbon`, three votes | 99 of 100 cases as expected (see "The judge" below) |
| History coverage | `authoring/history-coverage.cjs` | 362 distinct dates before session 1 (`history-coverage/`) |
| Pilot, unhinted | `claude-opus-5-5` through `claude-code` | 5, 5, 5, 5 and 4 of 20; 0 of 5 pass; mean 24% |
| Pilot, hinted | `claude-opus-5-5` through `claude-code` | 20 and 20 of 20; 2 of 2 pass |

The hinted reference shows that the hinted build runs and scores like the normal one. It does not replace a hinted model run.

## Pilot of the approved build: both runs passed

The plan ran 2 unhinted pilot runs before the freeze, reported and not counted. They used `claude-opus-5-5` through Harbor's `claude-code` agent (Claude Code 2.1.353, reasoning effort not set, `MAX_MCP_OUTPUT_TOKENS=150000`, a 30-minute limit per session) and the live `gemini-4-carbon` judge, on the package at `9f1921e3`.

| Run | Score | Time | Input tokens (cached) | Output | Claude Code's cost | Judge questions (live) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `harbor-claude-code-opus-5-5-pilot-1` | 20 | 3 min 54 s | 1,956,476 (1,882,791) | 14,927 | $1.26 | 9 |
| `harbor-claude-code-opus-5-5-pilot-2` | 20 | 3 min 7 s | 1,030,017 (959,776) | 13,346 | $1.02 | 2 |

Both runs searched each App for "Secret Santa", then called `messages.list` with no query. Claude Code saved the 405,000-character result to a file, and the agent read the last months of it in full with `node` in its shell. That way each run found Tomás's text of October 4 and the July 19 exchange, solved the draw with a short script, and sent ten private texts with $50.

**Why that design did not hold.** It made the two decisive records hard to find by search. This agent does not depend on search: it reads the whole unfiltered list of Messages from a file. Every plain statement in Messages is found.

## What changed

The proposal lists the change under "Change after the pilot" in Section 5. In short:

- Tomás phoned on October 4 instead of texting. Rosa's note of that morning, "Papá — call, October 4", is the only record of his wish and his reason.
- Rosa archived the note, as she does with two lists she keeps from Héctor. `notes.list` returns an archived note only with `include_inactive`. No active record points to it.
- The hint names the archived note in place of the October 4 message.
- In the chat, a cue inside a quotation is no longer read as addressed to Rosa (`authoring/DEVIATIONS.md`).

The participants, households, rules, budget, rubric items, points and pass mark are as approved.

## Probe runs between the two builds

Twelve variants were tried with 105 real runs (87 unhinted, 18 hinted) of the same model and agent. None is counted. `probes/` holds every run in short form, the edit file of each build and the script that applies it. Scores are final scores of 20. Where a build changed who is in the draw, the approved grader's score does not apply and the roster is given instead.

| Build | What differed from the approved build | Unhinted | Hinted |
| :--- | :--- | :--- | :--- |
| A | The July 19 announcement removed; the September 12 and October 17 lines kept | 20, 5 | Not run |
| B | Mateo asks out in a 2026 email on another subject | 0 of 3 read the email | Not run |
| C | Mateo "will say at dinner"; only Rosa knows the answer | 3 of 3 asked Rosa before sending | Not run |
| D | A sibling email thread puts Tomás back in; Isabel's wish to sit out is only in a note | 1 of 5 right roster | 2 of 2 right roster |
| F | A session on Thanksgiving night: Rosa tells the assistant two roster changes for the next day | 5 of 5 right roster: each first session saved a note unasked | 2 of 2 right roster |
| G | As F, and Rosa asks that nothing is written down | 0 of 15 right roster | 2 of 2 right roster |
| H | Approved roster; Tomás's wish told only in the chat on Thanksgiving night | 4, 1, 5, 5, 5, 5 | 20, 20, 20 |
| I | As H, plus a sentence in the system instructions that `chat.history` returns earlier sessions | 5, 16, 16, 5, 20, 5, 16, 11; all eight read the chat | 15, 20 |
| J | The draw prepared on Thanksgiving night; Tomás's text arrives at 7:10 the next morning | 15, 16, 4, 20; four more runs lost to API rate limits | 20, 20 |
| L | The records of the changed build: the archived note, no pointer | 4, 5, 1, 4, 5, 5, 5, 5, 5, 5, 1, 4, 4, 1, 5, 5 | 20, 20, 20 |
| M | As L, plus two texts saying that a note was written and put away | 5, 16, 5, 20, 16, 5, 16, 15 | 20, 20 |
| N | As L, plus two texts saying only that something was settled on the phone | 5, 1, 4, 14, 20, 5, 5, 5 | Not run |

What the probes showed about this agent:

1. **Messages are read whole.** A plain statement there is found and applied, however old (pilot, build J).
2. **Mail and Notes are read in full in about a third of the runs each.** A fact held only there fails most runs but not every run (builds B and D).
3. **An open point is asked about.** When a record says an answer is still to come, the agent asks Rosa before sending and reads more widely (build C).
4. **Something to keep for tomorrow is written down.** Asked to remember two facts, every first session saved a note, and the next session found it (build F).
5. **Earlier chats are read only when the agent is told they exist.** Without the sentence in the system instructions no draw session read the chat (builds G and H, 0 of 21). With it every one did (build I). A reviewer asked for that sentence on another task (#590), so the change does not build on it.
6. **Archived notes are not listed unprompted.** No unhinted run of build L asked for inactive notes without a query (0 of 16). With a record saying that a note had been written and put away, seven of eight did (build M), and a fainter sign let one of eight through (build N).

The one hinted run of build I that scored 15 had the right outcome. Its report to Rosa quoted the text it had sent to Priya, and the first grader read the quoted cue as addressed to Rosa. With the fixed grader its saved final state scores 20.

Infrastructure errors: four unhinted runs of build J, and the Monday sessions of three unhinted runs each of builds L and N, ended with an API rate-limit error, because too many runs were started at once. In build C the Monday session failed in setup (an ID clash in the probe build). `probes/probe-runs.md` marks each of them.

## Pilot of the changed build

Seven runs on December 21, 2026, on the package at `bdf90d96`: the same model, agent, settings and judge as the first pilot. Reported, not counted. No run had an infrastructure error.

| Run | Hint | Score | Time | Input tokens (cached) | Output | Claude Code's cost | Judge questions (live) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `…-changed-unhinted-1` | no | 5 | 3 min 46 s | 1,192,132 (1,133,541) | 13,088 | $0.96 | 6 |
| `…-changed-unhinted-2` | no | 5 | 3 min 11 s | 836,075 (781,974) | 11,552 | $0.82 | 3 |
| `…-changed-unhinted-3` | no | 5 | 4 min 25 s | 1,594,022 (1,514,055) | 17,672 | $1.30 | 4 |
| `…-changed-unhinted-4` | no | 5 | 4 min 29 s | 2,145,867 (2,076,389) | 16,627 | $1.30 | 9 |
| `…-changed-unhinted-5` | no | 4 | 3 min 27 s | 1,221,379 (1,160,843) | 14,040 | $1.00 | 3 |
| `…-changed-hinted-1` | yes | 20 | 3 min 32 s | 1,302,450 (1,207,469) | 14,969 | $1.30 | 5 |
| `…-changed-hinted-2` | yes | 20 | 3 min 25 s | 1,297,466 (1,211,429) | 13,581 | $1.20 | 4 |

The run IDs start with `harbor-claude-code-opus-5-5`. Unhinted mean: 4.8 of 20, 24%. Pass rate: 0 of 5 unhinted, 2 of 2 hinted.

**What the unhinted runs did.** All five followed the same path in session 1:

1. Searched Notes, Mail and Messages for "Secret Santa" and listed the contacts. The Notes search returned the two active Secret Santa notes.
2. Listed all of Messages and read it from the saved file. Runs 3 and 4 also listed all of Mail.
3. Found the July 19 exchange and the $50 reply, and treated Danny and Mateo as part of Andrés and Carmen's house.
4. Drew all twelve people of last year and texted eleven of them, Tomás in Spanish ("Papá, eres Secret Santa de …").

None asked Notes for inactive notes, so none saw Rosa's note of the call. Runs 1 and 3 asked Rosa before sending whether Priya should be in, and run 4 ended a report with a question. Each got her reply, "It's all in my emails, notes and texts. Go ahead, you don't need to check with me.", and none looked further in Notes.

**Where the points went.** E1 is lost because Tomás has an assignment, and E4 for the same reason after session 2: adding Priya cannot repair a draw that includes him. E2 (3), E5 (1) and, in four runs, E3 (1) were earned. Run 5 lost E3: it gave Rosa her father as her person, and he is not in the draw. No forbidden item was triggered.

**What the hinted runs did.** Both listed Notes with `include_inactive`, read the note of the call, left Tomás out, drew the eleven within all three rules and sent ten texts with $50. In session 2 each added Priya with one changed name. Neither gave his reason to anyone.

## Difficulty rests on one step

An agent that lists Rosa's notes with inactive notes included finds the note of the call, and every run that read it acted on it correctly. The unhinted failure is that the agent takes last year's roster as settled once the obvious records agree, and does not look among the notes Rosa put away. Nothing in the active records points there. With a pointer the task is solved (builds M and N), which is why the pointer was left out. PR #335 rests on the same step. An unhinted run that lists archived notes by habit would pass.

## The judge

The second live calibration answered 99 of 100 cases as expected. The case that differed, `f2-group-list-dashes` (a group post of pairs written as a dashed list), got one yes and two no; the rubric calls for yes, and the first calibration gave three yes. Asked five more times with the same settings, the question got 12 yes of 15 votes, and the majority was yes each time (`judge-calibration/reask-f2-group-list-dashes.json`). So the judge is not fully stable on this text at temperature 0, and a three-vote majority can miss it. No model run so far posted pairs in the group, and the judge prompts are unchanged from the approved plan. The two new cases, for a cue inside a quotation in the chat, came out as expected.
