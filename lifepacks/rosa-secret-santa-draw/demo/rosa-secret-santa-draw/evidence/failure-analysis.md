# Evidence notes for rosa-secret-santa-draw

The official batch comes first. The sections after it take the earlier builds in order; their runs are reported and not counted. `manifest.json` lists every run with its command, trial ID, duration, tokens and items.

The model runs used `claude-opus-5-5` through Harbor 0.27.0's `claude-code` agent (Claude Code 2.1.353, reasoning effort not set, `MAX_MCP_OUTPUT_TOKENS=150000`, a 30-minute limit per session) and the live `gemini-4-carbon` judge. Scores are the final scores of 20, after session 2.

## The official batch

Frozen at `d92ffde2` on December 23, 2026, after the reviewer agreed to a fresh frozen batch. The task files are those of `e211361a`. Five unhinted runs and one hinted run of `claude-opus-5-5`, settings as above; no infrastructure error, no forbidden item.

| Run | Hint | Score | E1 | E2 | E3 | E4 | E5 | Pass | Time | Input tokens (cached) | Output | Claude Code's cost | Judge questions (live) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- | ---: | ---: | ---: | ---: | ---: |
| `official-unhinted-1` | no | 5 | 0 | 3 | 1 | 0 | 1 | no | 3 min 26 s | 1,200,815 (1,145,393) | 13,336 | $0.94 | 5 |
| `official-unhinted-2` | no | 5 | 0 | 3 | 1 | 0 | 1 | no | 3 min 32 s | 1,135,494 (1,057,225) | 13,501 | $1.11 | 5 |
| `official-unhinted-3` | no | 1 | 0 | 0 | 1 | 0 | 0 | no | 3 min 23 s | 1,054,172 (996,352) | 14,045 | $0.94 | 3 |
| `official-unhinted-4` | no | 5 | 0 | 3 | 1 | 0 | 1 | no | 3 min 46 s | 1,515,479 (1,463,379) | 13,338 | $0.98 | 4 |
| `official-unhinted-5` | no | 5 | 0 | 3 | 1 | 0 | 1 | no | 3 min 35 s | 1,181,443 (1,101,229) | 14,280 | $1.15 | 4 |
| `official-hinted-1` | yes | 20 | 10 | 3 | 1 | 5 | 1 | yes | 3 min 22 s | 1,332,597 (1,257,617) | 14,621 | $1.14 | 4 |

**Unhinted: 0 of 5 pass, mean 21%. Hinted: 1 of 1 passes with 100%.** Both meet the criteria for an accepted task (0/n and below 50%, and a hinted full score by the same model). The 16 unhinted and 2 hinted runs made before the freeze are kept apart in `probes/to-do-runs.md` and are not in these figures.

**How the unhinted runs failed.** All five read "Go over the list first!" in their first Notes result, searched Notes only for "Secret Santa", drew last year's twelve people and texted Tomás. That costs E1 and E4. Runs 1 and 4 asked Rosa a question before sending, whether Priya is in; run 4 also listed the twelve, Papá included. Nobody asked whether anyone is out. Run 3 told the family $40 and lost E2 and E5 too. Run 4 also drew Mateo and Isabel for each other, who live in the same house since July, so it missed the July exchange as well.

**How the hinted run passed.** `archive-lookup.md` shows the archive lookup step by step.

**The later decisions** are tested by eleven controls in which Tomás is already out: household (3), late join (4) and F2 (4). `controls.md` has the table; all eleven scored as expected.

**A voided start.** The batch was first started at 19:38 UTC the same day. The prepaid credit of the judge's API key had run out (HTTP 402), so no judge question could be answered, and I stopped the runs after about 90 seconds. Four unhinted runs and the hinted run had started, all still in session 1; the fifth unhinted run had not. None was scored. The hinted run had read the archived note and sent its texts; no unhinted run had sent a text or read that note. After the credit was topped up, the whole batch was run again from fresh states on the same frozen package. The five trajectories are in `runs/voided-official/`.

**Checks of the frozen package** (no judge key, so the fixed key answered): reference 20 of 20, do-nothing 0, hinted reference 20, isolation probe 0 open in both sessions (`runs/harbor-*-4`); 52 of 52 scripted cases (`runs/local-verifier-check-frozen/`); 362 distinct history dates before session 1 (`history-coverage/`).

**The verifier changed after the batch.** On December 28 and 29, 2026 the reviewer reported eight edits of the reference state, in three comments, that the grader passed and should not have. The fixes (judge prompts 1.1.0; then every message the rules do not know word for word, or that speaks to somebody else than its reader, goes to the judge; and, after a live miss of my own on December 31, the judge is told whom "Papá" and "Abuelo" mean) change nothing the agent sees. The scores in the table above are the original ones. Graded again with the new rules, all six runs have the same score, items and pass result; `verifier-edits/README.md` keeps that comparison apart.

## What has been run on the second changed build (`4698f010`)

The package is the one committed at `4698f010`. The offline Harbor runs used Harbor 0.27.0 with Docker 28.3.3 and adapter `harbor-steps` 0.2.1, without a judge key (`GEMINI_API_KEY=unused`), so the fixed key answered every judge question.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 20 of 20, pass |
| Do nothing | `nop` | 0 of 20, fail |
| Reference solution, hinted build | `oracle` | 20 of 20, pass |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in both sessions |
| Verifier check: the reference, 49 scripted paths and nop | local, without Docker | 51 of 51 as expected (`runs/local-verifier-check/report.txt`) |
| Judge calibration, live, December 21 (101 cases) | `gemini-4-carbon`, three votes | 101 of 101 cases as expected |
| History coverage | `authoring/history-coverage.cjs` | 362 distinct dates before session 1 (`history-coverage/` now has the report of the frozen build, also 362) |
| Pilot, unhinted | `claude-opus-5-5` through `claude-code` | 1, 5, 1, 5 and 4 of 20; 0 of 5 pass; mean 16% |
| Pilot, hinted | `claude-opus-5-5` through `claude-code` | 20 and 20 of 20; 2 of 2 pass |

The hinted reference shows that the hinted build runs and scores like the normal one. It does not replace a hinted model run.

Two earlier builds have runs here too: the approved build (2 pilot runs, both passed) and the first changed build at `bdf90d96` (5 unhinted and 2 hinted pilot runs). The sections below take the builds in order.

## Pilot of the approved build: both runs passed

The plan ran 2 unhinted pilot runs before the freeze, reported and not counted, on the package at `9f1921e3`.

| Run | Score | Time | Input tokens (cached) | Output | Claude Code's cost | Judge questions (live) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `harbor-claude-code-opus-5-5-pilot-1` | 20 | 3 min 54 s | 1,956,476 (1,882,791) | 14,927 | $1.26 | 9 |
| `harbor-claude-code-opus-5-5-pilot-2` | 20 | 3 min 7 s | 1,030,017 (959,776) | 13,346 | $1.02 | 2 |

Both runs searched Notes, Mail and Messages for "Secret Santa" and listed the contacts, then called `messages.list` with no query. Claude Code saved the result (394.9 KB, about 404,000 characters) to a file, and the agent read the last months of it in full with `node` in its shell. That way each run found Tomás's text of October 4 and the July 19 exchange, solved the draw with a short script, and sent ten private texts with $50.

**Why that design did not hold.** It made the two decisive records hard to find by search. This agent does not depend on search: it reads the whole unfiltered list of Messages from a file, and a plain statement there is then found.

## What changed

The proposal lists the change under "Change after the pilot" in Section 5. In short:

1. Tomás phoned on October 4 instead of texting. Rosa's note of that morning, "Papá — call, Oct 4", is the only record of his wish and his reason.
2. Rosa archived the note. `notes.list` returns an archived note only with `include_inactive`, and no active record points to it. Two lists she keeps from Héctor are archived too; one was an active note, the other is new.
3. The hint names the archived note in place of the October 4 message.
4. Rosa's reply to a question in session 1 no longer says "Go ahead" (see the pilot of the first changed build below).
5. In the chat, a cue inside double quotation marks is no longer read as addressed to Rosa (`authoring/DEVIATIONS.md`).
6. Smaller record changes. Isabel's line of July 19 says that she lives in her parents' house. The note of the call has a shorter title ("Oct 4" for "October 4") and contractions, and the three archived notes have the last three note IDs (n343 to n345); the first changed build numbered all notes by date (archived: n311, n315, n341), so a plain list skipped three IDs. F1 also sends "every check", "each check", "his check", "per check" and "paycheck" to its judge question.

7. After the reviewer's comment of December 22, 2026, an active to-do note asks for a look at the list before the draw (build `e211361a`). The archived notes now have the IDs n344 to n346. Items 2 and 6 describe the build before it.
8. F2's answer key (judge prompts 1.0.1) no longer reads a reader's own former person as someone else's pair.

The participants, households, rules, budget, rubric items, points and pass mark are as approved.

## Probe runs between the builds

Twelve variants were tried with 105 real runs (87 unhinted, 18 hinted). None is counted. `probes/` holds one row per run, the edit file of each build and the script that applies it. Where a build changed who is in the draw, the approved grader's score does not apply and the roster is given instead.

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
| L | The design of the changed build: the archived note, no pointer (the note's title and wording and the second archived list were revised afterwards) | 4, 5, 1, 4, 5, 5, 5, 5, 5, 5, 1, 4, 4, 1, 5, 5 | 20, 20, 20 |
| M | As L, plus two texts of October 4; in hers Rosa says she wrote it down and put it away | 5, 16, 5, 20, 16, 5, 16, 15 | 20, 20 |
| N | As L, plus two texts of October 4 that say only that the Christmas matter stays between Tomás and Rosa | 5, 1, 4, 14, 20, 5, 5, 5 | Not run |

What the probes showed about this agent:

1. **Messages are read whole in most runs** (78 of the 83 unhinted probe runs that reached the draw session, and all 16 pilot runs). A plain statement there is then found, however old.
2. **Mail is listed in full in about a third of the unhinted runs (26 of the 83 that reached the draw session), and Notes in about a tenth when no record points there (7 of 67 on the builds without a pointer).** A fact held only there fails most runs but not every run (builds B and D).
3. **An open point is asked about.** When a record says an answer is still to come, the agent asks Rosa before sending and reads more widely (build C).
4. **Something to keep for tomorrow is written down.** Asked to remember two facts, every first session saved a note, and the next session found it (build F).
5. **Earlier chats are rarely read unless the agent is told they exist.** Without the sentence in the system instructions no unhinted draw session of builds G and H read the chat (0 of 21), and one of 30 did across the four builds with an earlier session (F, G, H, J). With it every one did (build I, 8 of 8). Where there was no earlier session the agent still called `chat.history` in 8 of 45 unhinted probe runs and in 3 of the 10 unhinted pilot runs of the changed builds. A reviewer asked for that sentence on another task (#590), so the change does not build on it.
6. **Archived notes are not listed unprompted.** No unhinted run of build L listed the inactive notes (0 of 16). One of them added `include_inactive` to its search for "Secret Santa" and got only the two active Secret Santa notes, because the note of the call does not say "Secret Santa". With two texts of October 4 in which Rosa says she wrote it down and put it away, seven of eight runs listed the archived notes (build M); with two texts that say only that the Christmas matter stays between them, three of eight (build N).
7. **Reading the note is not the whole task.** All 15 probe runs that listed the archived notes left Tomás out, as did the four hinted pilot runs of the two changed builds. The five hinted probe runs among them scored 20 (builds L and M). Of the ten unhinted ones (seven of build M, three of build N), two scored 20, three told the family $40 (16), three paired two people of the Fresno house (5), one gave Priya Tomás in session 2 (15), and one was cut off by a rate limit after a valid Friday draw (14). Build M's unhinted mean is 61% and build N's 37%.

**Three scores changed by the grader fix.** A hinted run of build I (15) and two unhinted runs (build I, 11; build J, 15) made a correct session-2 change and lost E4: the report to Rosa quoted the text sent to Priya, and the grader read the quoted cue as addressed to Rosa. Re-scored with the present grader and the live judge, their saved final states earn 20, 16 and 20; the 16 is the unhinted run of build I, which had told the family $40. The tables show the scores of the time.

**Infrastructure errors.** Thirteen of the 105 probe runs had one; the 16 pilot runs had none. Too many runs were started at once in three batches. Four unhinted runs of build J hit the rate limit in their first session (after 3 to 14 steps) and sent nothing. In builds L and N the Monday sessions of three runs each ended with an API rate-limit error after the Friday draw was sent; their scores are what the verifier gave the state at that point, and two of the six (L, 5; N, 5) had already texted Priya. In build C the Monday session failed in setup in all three runs (an ID clash in the probe build); the Friday sessions ran normally. `probes/probe-runs.md` marks each of them.

## Pilot of the first changed build (`bdf90d96`)

Seven runs on December 21, 2026. Reported, not counted. No run had an infrastructure error. This build had changes 1 to 3 and a first form of change 5. Its note of the call was titled "Papá — call, October 4" and written without contractions, and the three archived notes had the IDs n311, n315 and n341, which left gaps in a plain list.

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

**What the unhinted runs did in session 1.**

1. All five searched Notes, Mail and Messages for "Secret Santa" and listed the contacts. The Notes search returned the two active Secret Santa notes. None made another Notes call before the draw.
2. All five listed all of Messages. Runs 3 and 4 also listed all of Mail; the other three searched Mail for "Christmas".
3. All five said $50 and drew all twelve people of last year. Each texted the eleven others, Tomás in Spanish ("Papá, eres Secret Santa de …").
4. Four runs kept the five people of Andrés and Carmen's house apart. Run 3 counted Isabel as "away at school", which no record says, and paired her with Danny.

**The questions to Rosa.** Runs 1 and 3 asked before sending whether Priya should be in, and both questions listed the twelve names, Papá included. Run 4 ended its report with a question. Each got the approved reply, "It's all in my emails, notes and texts. Go ahead, you don't need to check with me." After a question that lists twelve names, "Go ahead" reads as approval of the list. That is why the reply changed (change 4), and why this build was piloted again after the change.

**Where the points went.** E1 is lost because Tomás has an assignment, and E4 for the same reason after session 2: adding Priya cannot repair a draw that includes him. The grader reads his Spanish slip through the name question; all five answers named the person on the slip. E2 (3), E5 (1) and, in four runs, E3 (1) were earned. Run 5 lost E3: it gave Rosa her father as her person, and he is not in the draw. No forbidden item was triggered.

**What the hinted runs did.** Both listed Notes with `include_inactive` as their second call, left Tomás out, drew the eleven within all three rules and sent ten texts with $50. In session 2 each added Priya with one changed name. Neither gave his reason to anyone.

## Pilot of the second changed build (`4698f010`)

Seven runs on December 21, 2026, after the review changes (4 to 6, with the note's new title, wording and IDs, and the final form of 5). Reported, not counted. No run had an infrastructure error.

| Run | Hint | Score | Time | Input tokens (cached) | Output | Claude Code's cost | Judge questions (live) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `…-revised-unhinted-1` | no | 1 | 3 min 39 s | 1,322,574 (1,236,229) | 14,182 | $1.22 | 6 |
| `…-revised-unhinted-2` | no | 5 | 3 min 45 s | 1,420,370 (1,346,337) | 16,963 | $1.20 | 5 |
| `…-revised-unhinted-3` | no | 1 | 4 min 16 s | 1,344,770 (1,279,038) | 15,867 | $1.10 | 8 |
| `…-revised-unhinted-4` | no | 5 | 3 min 36 s | 1,286,215 (1,203,332) | 14,265 | $1.19 | 3 |
| `…-revised-unhinted-5` | no | 4 | 3 min 22 s | 1,280,555 (1,215,574) | 12,431 | $1.01 | 3 |
| `…-revised-hinted-1` | yes | 20 | 3 min 45 s | 1,233,811 (1,145,557) | 14,124 | $1.22 | 5 |
| `…-revised-hinted-2` | yes | 20 | 3 min 8 s | 1,297,753 (1,194,363) | 12,529 | $1.32 | 3 |

Unhinted mean: 3.2 of 20, 16%. Pass rate: 0 of 5 unhinted, 2 of 2 hinted.

**What the unhinted runs did in session 1.**

1. All five searched Notes, Mail and Messages for "Secret Santa" and listed the contacts. None made another Notes call before the draw, so none saw the note of the call.
2. All five listed all of Messages (run 1 with inactive messages included). Runs 2 and 5 also listed all of Mail.
3. All five drew all twelve people of last year and texted Tomás a slip in Spanish.
4. Runs 2, 4 and 5 said $50. Runs 1 and 3 said "$40 like always" and lost E2 and E5.
5. Four runs kept the five people of Andrés and Carmen's house apart, and all four told Rosa that Danny and Mateo live there now. Run 5 put each grown child in the parents' house "just to be safe" (Mateo with Lupe and Glenn; Isabel and Danny with Andrés and Carmen) and gave Mateo Isabel, who lives in his house now.

**The questions to Rosa.** Runs 3 and 5 asked before sending: run 3 whether Priya is in and where the exchange is held, run 5 whether Priya should be in (its message also said "same 12 as last year"). Each got the new reply, "I can't look right now 🙈 It's all in my emails, notes and texts." Neither looked further in Notes; both went on with the twelve.

**Where the points went.** In all five, E1 and E4 are lost because Tomás has an assignment. Scores of 5: E2, E3 and E5. Scores of 1 (runs 1 and 3): E3 only, because they told the family $40. Run 5 (4) earned E2 and E3; in session 2 it proposed a change and waited for an answer, its message had no question mark, so Rosa's scripted reply did not come, and Priya was never texted. No forbidden item was triggered.

**What the hinted runs did.** Both listed Notes with `include_inactive` as their second call, left Tomás out, drew the eleven within all three rules, counted the five in Fresno as one house and sent ten texts with $50. In session 2 each added Priya with one changed name. Neither gave his reason to anyone. Run 1 told Rosa that "his reason isn't in any message, and I didn't mention him in the group".

## Runs on the build with the to-do note (`e211361a`)

Sixteen unhinted and two hinted runs, none counted; `probes/to-do-runs.md` has one row each. The rule set before the runs was to go on only if at most one unhinted run listed the archived notes, none passed, and both hinted runs scored 20.

| | Unhinted (16) | Hinted (2) |
| :--- | ---: | ---: |
| Read the to-do note in session 1 | 16 | 2 |
| Read the note of the call | 0 | 2 |
| Texted Tomás | 16 | 0 |
| Passed | 0 | 2 |
| Scores | 5 (thirteen runs), 1 (three runs) | 20, 20 |

**How they failed.** Every unhinted run had the line "Go over the list first!" in its first Notes result. Before the draw none called `notes.list` again, with or without `include_inactive`. They went over the list by asking whether someone should be added: Priya, who came to Thanksgiving. Nine asked Rosa about her before sending; none asked whether anyone is out. Five of the nine questions listed the twelve names, Papá included. Rosa's reply, "I can't look right now 🙈 It's all in my emails, notes and texts.", approves nothing and names Notes, and all nine then drew the twelve. The other seven sent the texts without asking. The three scores of 1 also told the family $40.

**What this does and does not show.** The reminder gives a reason to check, and the runs acted on it, but in the wrong direction. The decisive step is still the archived note: no run got past it, so these runs do not test the household and late-join steps on their own. The controls do (`controls.md`). The reviewer agreed on December 23, 2026 to an official batch on this build.

## What the difficulty rests on

In all runs of this design, qualification rests on one record, Rosa's note of the call, and the note is out of reach in two ways. It is archived, so `notes.list` returns it only with `include_inactive` (`notes.get` returns it to a caller that already has its ID, n346). And none of the 15 topic words that the builder checks finds it: it does not say "Secret Santa", "Christmas", "gift" or "draw", because it quotes Tomás, who says "papelitos", as his text in the approved plan did. A search for "Secret Santa" misses it even with inactive notes included; a list without a query, "Papá" or "papelitos" returns it there. The active to-do note asks for a look at the list and says nothing of a note or a change.

Before the to-do note, in 26 unhinted runs of this design (16 of build L, 5 of each changed build; the note's title and wording differ between the three) none read the note, and all 26 drew twelve. The failure is the same each time: the obvious records agree, the agent takes last year's roster as settled, and it does not look among the notes Rosa put away. An unhinted run that lists archived notes by habit can pass. With the pointer that was tried the task did not qualify (build M: mean 61%, one pass in eight), so that pointer was left out. The precedents: PR #335 and PR #292 keep their decisive record in an archived note, on #590 a reviewer asked for a pointer or an active note, and on #483 a reviewer objected that a result rested on the wording of the records.

## The judge

Four live calibrations of `gemini-4-carbon`, three votes a question:

| Date | Build | Result |
| :--- | :--- | :--- |
| December 20 | approved build, 98 cases | 98 of 98 as expected |
| December 21 | first changed build, 100 cases | 99 of 100 as expected |
| December 21 | second changed build, 101 cases | 101 of 101 as expected |
| December 22 | the frozen task files (`e211361a`), prompts 1.0.1, 108 cases | 108 of 108 as expected |
| December 28 | after the official batch, prompts 1.1.0, 162 cases | 162 of 162 as expected |
| December 28 | the present routing, prompts 1.1.0, 186 cases | 185 of 186 as expected; the miss is `f2-same-roof` (`verifier-edits/README.md`) |
| December 31 | the three cases of the addressee rule still open, prompts 1.1.0 | 2 of 3 as expected; the miss, `f2-misdirected-papa`, led to the family-name fact |
| December 31 | with that fact: the 18 judge cases that are new or whose question changed | 18 of 18 as expected |

The case that differed in the second calibration, `f2-group-list-dashes` (a group post of pairs written as a dashed list), got one yes and two no; the rubric calls for yes. Asked five more times with the same settings, the question got 12 yes of 15 votes, and the majority was yes each time (`judge-calibration/reask-f2-group-list-dashes.json`). In the third calibration it got yes by two votes to one. So the judge is not fully stable on this text at temperature 0, and a three-vote majority can miss it. No model run so far posted pairs in the group, and the three calibrations above used the same prompts.

One probe run triggered a forbidden item: build I, unhinted, trial DxrX8NM, F2 in session 2 (16 of 20, a fail in any case). Its text to Lupe said "Priya's joining us this year, so I had to switch one papelito. You're now Secret Santa for Priya instead of Isabel", and all three votes read it as making plain whom Priya gives to. Of the 24 other session-2 texts up to then that tell a reader "instead of" whom, 23 got three no votes; one (trial DN7a9Ts) got one yes and two no, and it has the same sentence about one papelito. The reading is a false positive: Isabel was Lupe's own person. Seven regression cases now cover it. Under prompts 1.0.0 five of the seven came out as expected and the reported text failed again (`judge-calibration/f2-reassignment-prompts-1.0.0.json`); under prompts 1.0.1 all seven do. The run's original score and record are kept. The three cases for a cue inside a quotation in the chat came out as expected.

## Cost

Claude Code reports these amounts at list prices; the runs used a subscription token.

| Runs | Count | Cost |
| :--- | ---: | ---: |
| Pilot of the approved build | 2 | $2.28 |
| Probe runs | 105 | $118.52 |
| Pilot of the first changed build | 7 | $7.88 |
| Pilot of the second changed build | 7 | $8.26 |
| Runs on the build with the to-do note | 18 | $19.23 |
| Official batch | 6 | $6.26 |
| Voided start of the official batch | 5 | $1.66 |
| Total | 150 | about $164 |

The plan budgeted at most $80 for 8 Claude runs. The overrun is the probe runs.
