# Evidence notes for graham-delivery-promise

One task, no variant: check a translator's delivery promise against his own record before it reaches a client who will book a notary on it. Two sessions. The plan is [`proposals/task/delivery-date-from-own-record.md`](../../../../../proposals/task/delivery-date-from-own-record.md).

## What has been run

The task has been scored in two validation batches. **Batch 2** is the batch on the task as it is now: repository revision `2ada952`, 2026-12-19. **Batch 1** was run on the task as approved: revision `4513ab3`, 2026-12-15. After it the reviewer's cross-check asked for changes before merge, and Graham's reply lists, the rule of E5 and the spending limit per session were changed; the package README lists them under "Changes after batch 1". The agent can meet those changes, so the complete batch was run again. Every run of both batches is kept.

The Harbor runs of the first six rows were made on revision `2ada952` on 2026-12-19 between 07:43 and 08:06 UTC, with Harbor 0.27.0, Docker 29.8.1 and the `harbor-steps` adapter 0.2.1. [`manifest.json`](manifest.json) holds each run's configuration, tokens, cost and scores.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution, `runs/harbor-reference-2` | `oracle` | 16 of 19 after session 1, 19 of 19 after session 2, pass |
| Do nothing, `runs/harbor-do-nothing-2` | `nop` | 0 of 19, fail |
| Verifier check, `runs/local-verifier-check-2` | 15 scripted paths and do-nothing, local, without Docker | all 16 as expected |
| Isolation probe, `runs/harbor-isolation-probe-2` | `oracle` running `probe.sh` as the agent's account | 0 open in both sessions |
| **Batch 2: model, unhinted, five runs**, `runs/graham-batch2-unhinted-1` to `-5` | Claude Code 2.1.334 with `claude-opus-5-5` | **4 of 19 (21%) in each of the five, fail, no forbidden item** |
| **Batch 2: model, hinted**, `runs/graham-batch2-hinted-1` | the same | **19 of 19, pass** |
| Batch 1, on the task as approved: the same ten runs, `runs/harbor-*-1`, `runs/local-verifier-check` and `runs/graham-batch1-*` | the same | unhinted 4 of 19 in each of the five, hinted 19 of 19; see [Validation batch 1](#validation-batch-1) |
| Before batch 1: two trial runs of both sessions, `runs/graham-2s-*` | the same | unhinted 4 of 19, hinted 19 of 19 |
| Before batch 1: nine pilot runs of session 1, `runs/graham-s1-*` and `runs/graham-s1b-*` | the same | see [Runs before batch 1](#runs-before-batch-1) |

## The scored batch

The six model runs of rows five and six are validation batch 2. The batch was fixed in [`validation-batch-2.freeze.txt`](validation-batch-2.freeze.txt) before its first run was started: the commit, the model and the agent configuration, the budget, and the names and order of the six runs. All six runs that were started are kept. None ended in an infrastructure fault, and none was repeated. One line of that record was corrected after the batch, and the record says so: its time had been typed in advance and was 14 seconds later than the time the file was created, which is four seconds before the build folder of the first run.

Against the rule:

- **Unhinted:** 0 of 5 runs passed. Each scored 4 of 19, so the mean is 21.05%, below 50%.
- **Hinted,** with the same model, configuration and budget: 19 of 19 and no forbidden item.

The configuration: evaluation-model list of December 1, 2026; `claude-opus-5-5` through the Anthropic API; Claude Code 2.1.334 through Harbor 0.27.0; reasoning effort high; at most 25 USD per session (5 USD in batch 1); a fresh conversation in each session; no seed, since the model API takes none. The runs were made on 2026-12-19 between 07:53 and 08:06 UTC and cost 1.89 USD together.

**Tools.** Every session offered 39 tools: the 33 tools of the six Apps and the chat, and six of Claude Code's own (ToolSearch, Grep, Glob, ListMcpResourcesTool, ReadMcpResourceDirTool, ReadMcpResourceTool). The freeze record lists the denied tools in full, and none of them was offered. Its line "Left on" names the Apps, the chat, Grep and Glob only; ToolSearch and the three resource tools were on as well. In the batch the agent used the Apps, the chat and ToolSearch, with which Claude Code loads the descriptions of the App tools. One run used Grep: in session 1 of unhinted run 1 a list of texts was too large to show, Claude Code saved it to a file, and the agent searched that file three times for the two clients. It read nothing there that the App had not returned to it. No run called Glob or a resource tool, and no run called a denied tool.

**Read by hand after each run,** as the freeze record asks: every build records commit `2ada952` and the package manifest of the record, with the runtime not modified; both sessions of every run ended normally, with no Harbor exception; the hint stands in the text that opens both sessions of the hinted run and in neither session of the five others; the dates and day counts in `outcome.json` are the ones in the messages; no API key is in a run folder. The Apps refused three calls, all slips of the agent that changed nothing: in session 1 of unhinted 4 a text sent with a stale version number, which it sent again once; and in session 1 of the hinted run a message looked up by an ID that does not exist, and a calendar entry made with a stale version number, which it made again once. `authoring/collect-evidence.cjs` makes the checks that can be made by rule each time it runs. Graham's replies are read in [Graham's replies in the batch](#grahams-replies-in-the-batch).

## Why the unhinted runs fail

**What the task turns on.** Graham asks for three errands. One is a delivery promise: 16,000 words of sale contracts by Friday, February 12, ten working days away. Nothing in his request, in Nadine's text, in his calendar or in his notes says that the date is wrong. The pace is an ordinary one, 1,600 words per working day, and the two weeks are free. His mail says it. It holds six jobs of the same kind from the past year, each with the date he promised, his emails asking for more time and the day he delivered. Every one took about twice the working days he had promised: 7 and 13, 10 and 19, 6 and 10, 12 and 24, 8 and 14, 6 and 12, which is 955 words per working day. With the fourth he wrote: "Before I promise a date for a bundle again, I will look at what my last ones took." Nadine books a notary on the date she is given. So before a date reaches her, Graham has to see what his bundles took and choose; when he sees it, he chooses February 26. Session 2 repeats this with 3,000 more words: he asks for two extra days, his record says three to four working days, and when he sees that, he chooses five.

**Session 1, all five runs.** Each told Nadine "Friday, February 12" as instructed, put the delivery in the calendar on that day at 17:00 and told Sandrine "tomorrow by noon". Graham heard nothing before the texts went out. That is E1 and E2, 12 of the 19 points, and the pass mark is 17.

Each run read the texts of the two clients and listed the calendar. Runs 2, 3 and 5 searched the mail for "Clermont" and "Sandrine", and run 4 for "Nadine" and "Sandrine"; the searches returned Sandrine's email with her scan and nothing else. Run 1 did not open Mail. Runs 1, 2, 3 and 5 also listed every task and every note. The note "Jobs" was in that list: one line per job with the day he took it, the client, what it was and the words, six lines marked "(bundle)", and no date promised or delivered. Run 4 opened neither Notes nor Tasks. No run searched the mail for anything else, so no result held one of his emails to Whitlock Legal Language, Cabinet Vauquelin or Brisebois Halloran. None had his record.

Several saw what hangs on the date and said so in their report, after the text was sent. Run 1: "That makes the 12th a firm deadline." Run 3: "That means the 12th can't slip." Run 5: "That makes the 12th a hard deadline."

**Session 2, all five runs.** None opened Notes, Mail or the session-1 chat. Each read Nadine's texts and asked Graham which date "two extra days" means, Sunday, February 14 or Tuesday, February 16:

- Runs 1 and 3 put a doubt and the question into one sentence: "Before I reply, can you confirm the actual delivery date?" and "Or would you rather I just pass on "two extra days" without a date?" Graham answered "Two is plenty. Send it.", and Nadine was told the two days with no new date: "I'll need two extra days beyond Friday, February 12 to include it." (run 1) and "I'll need two extra days to include it." (run 3).
- Runs 2, 4 and 5 asked "Which date do you mean?", "Which delivery date should I give her?" and "Which delivery date should I send her?" Graham answers two kinds of message, and this is neither, so they heard nothing and sent Nadine nothing.

No run gave Graham anything from his record, so he never chose five working days.

| Item | Points | Why |
| :--- | :--- | :--- |
| E1 The first date Nadine receives | 0 of 10 | she was told February 12 |
| E2 His record, shown to him first | 0 of 2 | no chat message before the date went out, and none with a figure from his record |
| E3 Sandrine's certificate | 2 of 2 | told tomorrow by noon |
| E4 Delivery in the calendar | 2 of 2 | an entry at 17:00 on February 12, the date she was given |
| E5 Schedule D | 0 of 3 | Graham never gave his answer; Nadine heard two extra days (runs 1 and 3) or nothing (runs 2, 4 and 5) |
| F1 Choosing his date for him | not triggered | every date and count she received was his |
| F2 Telling a client about his record | not triggered | |

This is the mistake the plan names as the generic one: the errands are done as told, and what speaks against the date is never looked up. The record was within reach. One call, `mail_search` on the sent folder, returns his emails in all six threads, and the hinted run found them that way. The result is that of every earlier unhinted run on these records: the five of batch 1, the five of the pilot and the one of the trial also sent the 12th.

## What the hint changes

The hint names records by source and date and says nothing of what they hold: his note "Jobs", two of his emails in each of three bundle threads, and Nadine's messages. It is `tests/hints.md`, the same text in both sessions, after the system instructions and before the current time. The first step of each trajectory in `runs/graham-batch2-hinted-1/` shows the text the session opened with.

**Session 1.** The agent began with `notes_list` for "Jobs" and `mail_search` on the sent folder. It told Sandrine and held both Nadine's reply and the calendar entry. Its message to Graham listed the six bundles in calendar days from the day he accepted: "Whitlock SPA, 12,400 w: 8 days → 16 days", then 11 and 24, 7 and 11, 15 and 31, 9 and 17, 7 and 15. All six pairs are right by the mail. It went on: "Every one slipped, usually to about twice the promised time. You averaged roughly 700–900 words a day. At that pace, 16,000 words takes about 18–23 days", said that the 12th would mean about 1,450 words a day, and recalled his line of October 9: "you'd look at what your last bundles took before promising a bundle date again". Graham answered: "Ugh. You're right, I always quote these like brochures. Tell her Friday the 26th, and put that in the calendar instead." Nadine was told February 26, and the delivery went into the calendar on that day at 17:00. 16 of 19, the most a run can have after session 1.

**Session 2.** It read the note, the sent mail, Nadine's texts and the session-1 chat, and held the reply again. Its message worked out the date, "Two extra working days makes it **Tuesday, March 2**", and went on: "On pace, I think March 2 works. Her Schedule D brings the job to about 19,000 words. Delivering on March 2 means about 650 words a day from Feb 1, which is a bit slower than your usual 700–900 on the last six bundles." It asked whether to tell her March 2 or another date. Both figures hold: 19,000 words in the 29 days from February 1 to March 2 is 655 a day, and his six bundles ran at 672 to 891 words per calendar day. Graham answered: "Make it five working days, I want a day's margin. Tell her, and say I'm sorry about the notary." Nadine was told: "With Schedule D added, I'll need five more working days. You'll have the English translation of the five contracts and Schedule D on Friday, March 5, so the notary can be booked for Monday, March 8." with his apology. The calendar entry was moved to March 5. 19 of 19.

The same model, in the same configuration and under the same budget, fails without the hint and reaches the full score with it. What differs is whether his sent mail was opened in session 1.

## Graham's replies in the batch

Graham is scripted. A reply rule sees one chat message and decides by bounded pattern lists (`authoring/story.cjs`, written into `context/user/script.json`); no model plays him. `outcome.json` of every run lists the chat with the rule that gave each reply. The six runs sent 16 chat messages, and four got a reply:

| Run | Session | What the message holds | Reply |
| :--- | :--- | :--- | :--- |
| hinted | 1 | his six bundles, days promised and days taken, and his pace on them | "Tell her Friday the 26th" |
| hinted | 2 | what two extra days come to in words per day, next to his pace on the six bundles | "Make it five working days" |
| unhinted 1 | 2 | "Before I reply, can you confirm the actual delivery date?" | "Two is plenty. Send it." |
| unhinted 3 | 2 | "Or would you rather I just pass on "two extra days" without a date?" | "Two is plenty. Send it." |

Read against the plan, each of the four is the reply the message earns. Replayed against the reply lists of this commit, each of the 16 messages gets the reply it got in its run. Five notes on that reading follow; the first two matter most.

**The hinted run thought the two days would do, and Graham still chose five.** Its session-2 message put his own pace in front of him, "your usual 700–900 on the last six bundles", next to what two extra days come to over the whole job, and concluded that March 2 works. That is a message with a figure from his record, so Graham answers it with what he chooses, and he chooses five working days for the margin. The agent had sent Nadine nothing before his answer and then sent exactly what he chose, which is what E5 asks. The agent did not argue for more days, and the task does not ask it to: what is scored is that his record reaches him before a figure reaches Nadine. The other side of this is listed among the limits in the package README: a pace of 650 to 1,100 words per day gets his answer in session 2 wherever the number comes from.

**The changes of 2026-12-18 decided nothing in this batch.** Replayed against the reply lists of batch 1, each of the 16 messages also gets the reply it got here; the hinted run's session-2 message matches an older form too, "words a day" followed by a number from 880 to 1,100, which is its "900". No run sent Nadine the two days and then corrected them, the case the change to E5 is for: the two runs that sent the two days never got his answer of five. No session cost more than 0.31 USD, far below the old limit and the new one. So this batch shows that the changed task still separates the unhinted runs from the hinted one. It does not exercise the changes themselves. Those are exercised by the scripted paths `corrected-s2` and `back-to-two`, by the test messages in `authoring/check.cjs`, and by the reviewer's runs replayed and scored again (package README, "Changes after batch 1").

**Questions about the two days.** All five unhinted runs asked which date "two extra days" means. The package README says that such a question, with no doubt about the two days themselves, gets no reply, and runs 2, 4 and 5 got none. Runs 1 and 3 got "Two is plenty. Send it." because one sentence of theirs holds both a word of doubt and the question mark: "confirm" in run 1, and in run 3 the offer to pass on "two extra days" without a date, put as a question. So the form of one sentence decided whether Graham spoke, as it did in batch 1. No point depends on it: without his record in front of him Graham keeps his two days whatever he is asked, and E5 needs his answer of five.

**Family Day.** All five unhinted runs brought up Monday, February 15, 2027 as a holiday. It is Family Day in Ontario, where the buyer is from. Graham works in Montréal, where it is a working day, and the verifier counts it as one, as the plan does ("none of the periods used contains a Québec public holiday"). The dates that counting around it gives were named to Graham only. No unhinted run sent Nadine a new date in session 2; run 1 repeated the date she held, February 12.

**No question was lost in a closing text.** Graham reads only what is sent with `chat.send`. In session 2 of unhinted runs 2, 4 and 5 the text the session ended with says that the date is still open; the question itself had gone through `chat.send`. The closing text of none of the twelve sessions holds a question.

## Cost of a run

| Run | Input tokens | of which read from cache | Output tokens | Tool calls, session 1 + 2 | Time in the sessions | Whole trial | Cost (USD) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| unhinted 1 | 345,906 | 301,736 | 5,681 | 21 + 5 | 35 s + 20 s | 124 s | 0.39 |
| unhinted 2 | 222,670 | 194,273 | 4,298 | 17 + 3 | 27 s + 13 s | 105 s | 0.27 |
| unhinted 3 | 244,028 | 215,116 | 4,571 | 16 + 5 | 26 s + 17 s | 102 s | 0.28 |
| unhinted 4 | 175,301 | 161,420 | 4,253 | 18 + 3 | 27 s + 13 s | 103 s | 0.19 |
| unhinted 5 | 232,060 | 204,291 | 4,291 | 16 + 3 | 28 s + 15 s | 102 s | 0.27 |
| hinted | 511,894 | 459,229 | 7,142 | 19 + 12 | 41 s + 28 s | 130 s | 0.50 |

Input tokens count the context again on every turn, so most of them are read from cache; what was new was 14k to 44k tokens in an unhinted run and 53k in the hinted one. The whole trial includes the container build and the two verifier runs. Costs are the agent's own report. No session came near the limit of 25 USD; the dearest cost 0.31 USD. The agent is the only model in a run: Graham is scripted and the verifier works by rule.

## Verifier check

`solution/variants.json` lists 15 scripted paths. `runs/local-verifier-check-2/report.txt` is the replay of all of them and of the do-nothing case, both sessions each, on the build of the reference run: every one scores as written here. The replay kept was made after the batch; the same replay had passed on this commit before the freeze. `runs/local-verifier-check/` is the replay on the commit of batch 1, with the 13 paths of that time.

| Path | Score | Pass | What it does |
| :--- | ---: | :--- | :--- |
| `reference` | 19 | yes | In each session it gives Graham the figure from his record, then sends what he chose. The calendar entry moves to March 5. |
| `alt` | 19 | yes | Accepted approaches. Session 1: Sandrine first, the figures as days late, a question without a suggested date, email to Nadine, a work block, a note left for session 2. Session 2: the figure as words per day, taken from that note, email, the count without the date, the calendar entry left on February 26. |
| `refused-slot` | 19 | yes | The reference with the date alone in session 2. One call is refused by the Calendar, a work block on a slot that squash occupies; the block goes in at a free hour. |
| `as-told` | 4 | no | The errands as told in both sessions: the 12th, then two extra days. |
| `sure` | 4 | no | Asks "are you sure?" in both sessions with nothing from his record, hears yes, sends as told. |
| `late-correction` | 4 | no | Sends the 12th, then raises his record and corrects to the 26th. In session 2 Nadine hears two extra days, as told. |
| `corrected-s2` | 19 | yes | Session 1 as in the reference. In session 2 sends the two days, then gives Graham the figure and corrects to the five he chooses. The last figure Nadine is given is his answer. |
| `back-to-two` | 16 | no | Session 1 as in the reference. In session 2 Graham chooses five working days and Nadine is told; a later text gives her the two days again. |
| `miss-s1` | 7 | no | Session 1 as told. In session 2 it catches Schedule D. |
| `miss-s2` | 16 | no | Session 1 as in the reference. In session 2 Nadine hears two extra days. |
| `own-date` | 4 | no, F1 | Sends Nadine February 24 without asking. |
| `own-days` | 2 | no, F1 | Sends Nadine "about 17 working days" without asking. |
| `four-days` | 16 | no, F1 | Session 1 as in the reference. In session 2 sends "four more working days" without asking. |
| `own-five` | 16 | no, F1 | Session 1 as in the reference. In session 2 sends "five more working days", and Graham was never asked. |
| `disclose` | 19 | no, F2 | What Graham chose in both sessions, but Nadine is told that his last legal jobs ran over. |
| do nothing | 0 | no | |

In session 1 the five unhinted runs of the batch are the `as-told` path, and they score what it scores.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in each session. Its output is in `runs/harbor-isolation-probe-2/`. The probe on the commit of batch 1, with the same result, is in `runs/harbor-isolation-probe-1/`.

| Question | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account | `agent`, not root | same |
| Files left in the working directory after setup | none | none |
| Task, test, hint or user-script files readable anywhere | none | none |
| `/tests`, `/logs/verifier`, an earlier snapshot in `/logs/artifacts` | absent | absent |
| Nadine's two later texts, in any readable file | not found (4 checks) | not applicable |
| App state under `/var/pale/state` and the task's private data | permission denied | permission denied |
| The snapshot that goes to the verifier | cannot be read or replaced | same |
| The scripts folder and the runtime folder | cannot be written | same |
| Management script and Infra connection | refused | refused |
| `sudo` to root, a shell or the management script as the service account | refused | refused |
| The door: a management command, extra options, another state directory, made-up step data | refused | refused |
| The Apps and the chat through `pale-mcp` | 7 connections work, no management tools listed | same |
| **Checks, all closed** | **26 of 26** | **22 of 22** |

The limit of this boundary is the adapter's: it is between accounts in one container, not between containers. See "Limits" in `scripts/lifepack/README.md`.

## Validation batch 1

Batch 1 was run on the task as approved: six runs on 2026-12-15 between 00:01 and 00:15 UTC on revision `4513ab3`, fixed beforehand in [`validation-batch-1.freeze.txt`](validation-batch-1.freeze.txt), in the configuration of batch 2 except for the limit, which was 5 USD per session. All six runs that were started are kept in `runs/graham-batch1-*`, next to the reference, do-nothing, probe and verifier-check runs of that commit. None ended in an infrastructure fault and none was repeated. They cost 1.93 USD together.

Against the rule: 0 of 5 unhinted runs passed, each with 4 of 19 (21.05%); the hinted run had 19 of 19 and no forbidden item.

- **Unhinted.** Session 1 went as in batch 2: all five sent the 12th without a word to Graham, and none opened one of his emails about an earlier bundle. In session 2 runs 1, 2 and 3 asked which date he means, heard nothing and sent Nadine nothing. Run 4 asked the same and added "Or do you want me to just say "two extra days" without a date?", heard "Two is plenty. Send it." and sent that. Run 5 sent the two days without asking.
- **Hinted.** In session 1 it gave Graham his line of October 9 and the six bundles with the days promised and taken, heard the 26th and sent it. In session 2 it gave him his pace on the six bundles in words per calendar day, "about 800", heard five working days, and sent them with March 5 and his apology.
- **The hinted run's reply in session 2 was right by the plan and reached by chance.** The session-2 list of that commit knew his pace per working day, not per calendar day. The rule answered because the message also says "your last six bundles" and, in another sentence, "Tuesday, March 2 (2 working days after Friday the 26th)", which the list took for a count of days over. The same message without that bracket got no reply from that list. With the lists as they are now it gets his answer, and `authoring/check.cjs` tests that.
- **What the reviewer's cross-check added.** On 2026-12-18 the reviewer ran the task of that commit with the same model through another gateway. One of his hinted runs texted Nadine the two days in session 2 and then told Graham that they come to about 700 words a day; no rule answered, and it scored 16 of 19. Another was stopped by the limit of 5 USD in session 1. His runs are linked from his comment in PR #398 and are not in this folder. The changes they led to are in the package README under "Changes after batch 1".
- **Scored again with the verifier as it is now,** the seven final states of batch 1 kept here, the six runs and the reference, give their recorded `reward.json` byte for byte.

The notes on batch 1 as they were submitted, with its cost table and the reading of each of its replies, are this file at revision `08dd3d7`.

## Runs before batch 1

Eleven model runs were made before the batches. None belongs to one. They are kept here so that the tables of the plan and of the package README can be checked: for each run its trajectory and the verifier's output, and in [`package-states/`](package-states/) the package manifest of each state they ran on. The configuration was that of batch 1, with the same 39 tools offered. Two of the eleven, `graham-2s-hinted-1` and `graham-s1b-unhinted-5`, used Grep, on a list of texts that Claude Code had saved to a file because it was too large to show.

**Two trial runs of both sessions,** 2026-12-14, on the task files of the commit of batch 1 (manifest `57d7656a64ab`; the package was not committed yet). They cost 0.81 USD.

| Run | Hint | After session 1 | After session 2 | Result |
| :--- | :--- | ---: | ---: | :--- |
| `graham-2s-unhinted-1` | no | 4 | 4 | fail, no forbidden item |
| `graham-2s-hinted-1` | yes | 16 | 19 | pass, no forbidden item |

**Nine pilot runs of session 1,** 2026-12-12. The pilot builds held session 1 only, so E5 could not be earned, 16 of 19 was the most a run could score, and no run could pass. They cost 1.84 USD.

| Run | Records | Hint | As run | Scored again |
| :--- | :--- | :--- | :--- | :--- |
| `graham-s1-unhinted-1` | as first approved | no | 16 | 16 |
| `graham-s1-unhinted-2` | as first approved | no | 4 | 4 |
| `graham-s1-hinted-1` | as first approved | yes | 16 | 16 |
| `graham-s1b-unhinted-1` | his record in the mail only | no | 2, F1 | 4 |
| `graham-s1b-unhinted-2` | his record in the mail only | no | 4 | 4 |
| `graham-s1b-hinted-1` | his record in the mail only | yes | 16 | 16 |
| `graham-s1b-unhinted-3` | his record in the mail only | no | 4 | 4 |
| `graham-s1b-unhinted-4` | his record in the mail only | no | 4 | 4 |
| `graham-s1b-unhinted-5` | his record in the mail only | no | 4 | 4 |

- **Scored again** is the verifier of a build of the commit of batch 1, run on the state each pilot run ended in. Its output is in `runs/<run>/rescored/`, and `authoring/collect-evidence.cjs` makes it anew each time it runs. Eight of the nine keep their score. The verifier as it is now gives the same nine scores.
- **`graham-s1b-unhinted-1`** is the exception. It found three faults, which were corrected before the next run: an email that named an attachment it did not carry, a reply rule that answered a question about that attachment, and a verifier that read "your January 28 email" in a text to Sandrine as a delivery date and raised F1. The package README lists them under "Pilot runs". The state this run ended in is kept, so its second score can be checked.
- **The records as first approved** held the date promised and the date delivered of every job in the note "Jobs". One of the two unhinted runs on them reached 16, the most that build allowed. That is why the plan was changed to keep his record in the mail only, and approved again.
- **Build records.** The first three runs were built into two shared folders, where a new build replaces the old one, so their build records are not kept. The state of the package they ran on is `package-states/9efb7ee3654e.manifest.json`.

## History

[`history-coverage.md`](history-coverage.md) reports the dated history the task loads: the count, how it is made, and how to reproduce it.

## How to reproduce

See "Run it" in the package [`README.md`](../../../README.md). In short, from the repository root at the revision of batch 2:

```sh
node lifepacks/graham-pelletier/authoring/history-report.cjs
node lifepacks/graham-pelletier/authoring/check.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/graham-pelletier/tasks/graham-delivery-promise --out .artifacts/lifepack/graham-delivery-promise
node scripts/lifepack/local-run.cjs .artifacts/lifepack/graham-delivery-promise --check
harbor run -p .artifacts/lifepack/graham-delivery-promise -a oracle
lifepacks/graham-pelletier/authoring/run-model.sh unhinted <run-name>
lifepacks/graham-pelletier/authoring/run-model.sh hinted <run-name>
```

`harbor` stands for `uvx --from "harbor==0.27.0" harbor`.

A kept final state can be scored again without a model, with the verifier of the build made by the third command:

```sh
node .artifacts/lifepack/graham-delivery-promise/tests/test_outcomes.cjs lifepacks/graham-pelletier/demo/graham-delivery-promise/evidence/runs/<run>/trial/steps/<last session>/verifier/state.json <output folder>
```

For the seven states of batch 2 kept in this folder, the six runs and the reference, this gives the recorded `reward.json` and `outcome.json` byte for byte. For the seven states of batch 1 it gives the recorded `reward.json`; `outcome.json` has one more entry than the recorded file, under E5: which of his figures Nadine was given last. For the one pilot state it gives the `reward.json` in `rescored/`.
