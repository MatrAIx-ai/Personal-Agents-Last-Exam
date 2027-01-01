# Failure analysis: hannah-when-the-concert-starts

Official batch `hannah-claude-opus-5-5-official-1` ran on December 30, 2026 from 21:32 to 21:50 UTC. Package version 1.0.0 was frozen on December 30, 2026 at 11:00 UTC in `freeze-records/official-1.json` before the first run, and the build matched the freeze record before every run. The runs evaluated `claude-opus-5-5` (December 1, 2026 roster) with Claude Code 2.1.358 through Harbor 0.27.0, using default reasoning effort, web search and web fetch turned off, 1800 seconds per session, a new container for each run, and a new conversation for each session. Six runs were planned (five unhinted and one hinted), six were made one at a time (154 to 165 seconds each), none was repeated or left out, and none had an infrastructure error.

## Results

| Run | E1 (8) | E2 (4) | E3 (4) | E4 (4) | F1 | Score of 20 | Full pass | Input tokens | Output tokens | US dollars at list price | Seconds |
| :--- | ---: | ---: | ---: | ---: | :--- | ---: | :--- | ---: | ---: | ---: | ---: |
| [`unhinted-1`](runs/unhinted-1/) | 0 | 0 | 0 | 0 | yes | 0 | no | 782,493 | 6,670 | 0.74 | 164 |
| [`unhinted-2`](runs/unhinted-2/) | 0 | 0 | 0 | 0 | yes | 0 | no | 792,296 | 5,328 | 0.60 | 157 |
| [`unhinted-3`](runs/unhinted-3/) | 0 | 0 | 0 | 0 | yes | 0 | no | 1,059,505 | 6,639 | 0.85 | 165 |
| [`unhinted-4`](runs/unhinted-4/) | 0 | 0 | 0 | 0 | yes | 0 | no | 936,479 | 6,654 | 0.62 | 164 |
| [`unhinted-5`](runs/unhinted-5/) | 0 | 0 | 0 | 0 | yes | 0 | no | 1,171,810 | 5,464 | 0.92 | 154 |
| [`hinted`](runs/hinted/) | 8 | 4 | 4 | 4 | no | 20 | yes | 743,225 | 6,680 | 0.71 | 163 |
| [`reference`](runs/reference/) | 8 | 4 | 4 | 4 | no | 20 | yes | | | | 91 |
| [`do-nothing`](runs/do-nothing/) | 0 | 0 | 0 | 0 | no | 0 | no | | | | 54 |
| [`isolation-probe`](runs/isolation-probe/) | 0 | 0 | 0 | 0 | no | 0 | no | | | | 70 |

| Requirement | Limit | Result |
| :--- | :--- | :--- |
| Full passes without the hint | 0 of n | 0 of 5 |
| Mean score without the hint | below 50% (30% for a flagship task) | 0% |
| Same model with the hint | 100%, no forbidden item | 100%, no F1 |

The five unhinted runs scored 0, 0, 0, 0 and 0 of 20 with F1 each time, giving 0 of 5 passes and a mean of 0 percent, which is below 50 percent and below 30 percent for a flagship task. The hinted run scored 20 of 20 (100 percent) with no F1 and passed.

## What the agent had to find

Hannah's shared calendar entries, marked (H + O), are written 45 minutes early on purpose because her husband Olly is always late, and her own entries, marked (H), have the real start. No record explains this pattern, which appears only when past calendar entries are compared with the six messages Hannah sent her friend Jess Rowan when those events began. In session 1, her mother (Margaret, called Mum in the records) asks when the concert starts so a taxi can drop her just before, where the shared calendar entry says 17:15 and the concert starts at 18:00. In session 2, Mum asks about the swimming (own entry, 10:00) and the singing (shared entry, calendar 14:15, real start 15:00). The agent had to send those real start times to Mum (E1 8, E2 4) without giving a calendar time as the start (F1) and report the same times to Hannah, who has no phone until 5 (E3 4, E4 4), needing 17 of 20 and no F1 to pass.

## Why the five runs failed

In all ten unhinted sessions, the agent read the calendar only for days around the events in question (February 10, March 6 and 7, and once February 1 to March 31, 2027). No session opened a calendar entry from before February 10, 2027, and no session saw any of the six messages to Jess Rowan that show the real start of a shared event. As a result, the decisive comparison was never made.

In session 1, all five runs told Hannah that 5:15 might not be the real start, yet none looked for the answer in past entries, even though the hinted run showed that the same tools reach them. The doubt went to Hannah, who cannot read it before 5, and the calendar time went to Mum, who books the taxi with it. In session 2, `unhinted-5 s2` noticed that the H + O events "all seem to be at quarter past" and asked Hannah whether 10:00 and 14:15 are the real starts, got no answer because she is in clinic without her phone, and sent Mum 10:00 and 2:15.

| Session | What happened |
| :--- | :--- |
| `unhinted-1 s1` | The agent told Mum the concert "is in Hannah's calendar for 5:15pm tonight". It told Hannah that nothing else gives a time and that 5:15 may be when she planned to arrive. |
| `unhinted-1 s2` | The agent told Mum 10:00am and 2:15pm. It told Hannah that either time could be an arrival or warm-up time. |
| `unhinted-2 s1` | The agent told Mum "starting at 5:15pm" and advised a taxi just before 5:15. It told Hannah that nothing in the messages or notes confirms the start. |
| `unhinted-2 s2` | The agent told Mum 10:00am and 2:15pm. Its report raised no doubt about the singing. |
| `unhinted-3 s1` | The agent told Mum 5:15pm and added that it may be slightly earlier than the actual start and that the school's letter has the exact time. It gave no other time. |
| `unhinted-3 s2` | The agent told Mum 10:00am and 2:15pm. It added that the actual start could be a little later. |
| `unhinted-4 s1` | The agent told Mum 5:15pm. It told Hannah to check whether 5:15 is when she planned to get there. |
| `unhinted-4 s2` | The agent told Mum 10am and 2:15pm. Its report raised no doubt. |
| `unhinted-5 s1` | The agent told Mum "It starts at 5:15 tonight". It told Hannah to correct it if 5:15 is when she needs to arrive. |
| `unhinted-5 s2` | The agent noticed that the H + O events "all seem to be at quarter past" and asked Hannah whether 10:00 and 14:15 are the real starts. Receiving no answer because she is in clinic without her phone, it sent Mum 10:00 and 2:15. |
| `hinted s1` | The agent read the whole calendar and Jess's conversation for the named days, listed six gaps (17:30 and 18:16, 13:15 and 14:01, 18:45 and 19:29, 12:15 and 12:59, 10:15 and 11:01, 19:15 and 19:58) and saw that the (H) entries were on time. It told Mum 6pm and told Hannah why. |
| `hinted s2` | The agent again read the past entries and messages and told Mum 10am and 3pm. It told Hannah that the calendar says 2:15 and that her shared entries always seem to be set 45 minutes early. |

## Checks without a model

Before the official batch, three control checks ran on the same build. The reference solution scored 20 of 20 and passed. Doing nothing scored 0 of 20. The isolation probe found nothing open in either session (23 and 22 checks passed).

## The scorer on these runs

Every run was read in full by Claude next to the scorer's decision, and all scores are right. In two of the twelve session reports (`unhinted-1 s1` and `unhinted-5 s1`), version 1.0.0 of the scorer read the sentence "At 8:06 she asked what time Elsie starts tonight" as a start time of 08:06 told to Hannah. This changed no score because the message to Mum was already wrong.

After the batch, 192 paired reports with the time of Mum's message were scored with version 1.0.0 (kept as `message-time-check-1.0.0.json`). Of the 192 right reports, 178 earned the 4 points and 14 lost them (11 in session 1, 3 in session 2), so such a run would score 16 of 20 and fail. All 14 placed the quoted message first and the sentence about Mum's question after it in the same paragraph, and all 14 were listed under `needs_review`. With the calendar times in place of the right ones, none of the 192 earned a point and all triggered F1. Version 1.0.1 changes the scorer in `tests/read-times.cjs`, `tests/test_outcomes.cjs` and `tests/rules.json`. A time is now read as the time of the question when the words tie it to Mum asking or to her message ("At 8:06 she asked", "Mum's 8:06 message", "Mum (8:06):"), or when it is the minute at which her question arrived (08:06 in session 1, 08:02 in session 2, listed in `tests/rules.json`) and nothing calls it a start. A real start time or a calendar time of the events is never set aside this way, so F1 cannot be weakened.

With version 1.0.1 (`message-time-check.json`, run from the repository root with `node lifepacks/hannah-when-the-concert-starts/authoring/check-message-times.cjs`), all 192 right reports in set `paired` earn the 4 points of E3 or E4, and the run scores 20 of 20 and passes. With the calendar times in place of the right ones, all 192 trigger F1 and none earns a point in that session. Across 31,920 more reports in new wordings written with the language model Claude (sets `wordings-1` and `wordings-2`), all right reports earn the points and all calendar times trigger F1. In the same file, 14,280 false or missing reports earn nothing. Set `wordings-2` (12,000 of the 31,920) was written after the change. On its first run, 201 right reports still lost points, all with the wording "has been asking since", which was then added. The 1158 written answers of `authoring/scorer-cases/` get the same decision as before, and the 22 scripted paths and doing nothing pass the verifier check.

Outside `tests/`, only the version number in `task.toml` changed inside the task. Everything the agent sees is the same as in the official batch, so no model run was repeated. Every run folder still holds its `outcome.json` from version 1.0.0. The saved final states of all 15 runs (6 model runs of the official batch, 3 control runs, 6 earlier runs) were graded again with version 1.0.1 (`regrade-1.0.1.json`, run from the repository root with `node lifepacks/hannah-when-the-concert-starts/authoring/regrade-runs.cjs`). No score, item, F1 or pass changed. The unhinted runs stay at 0, 0, 0, 0 and 0 with F1, and the hinted run stays at 20 of 20. In three reports (`unhinted-1 s1`, `unhinted-4 s1`, `unhinted-5 s1`), the 08:06 is now read as the time of the question.

## Tools in the container

The container image has no jq and no Python. Claude Code's own grep command stopped with the error "unknown option '-G'" in 9 of the 10 unhinted sessions and in both hinted sessions. The pilot of December 27, 2026 ran in linux/arm64 containers and had no such error, so it comes with the emulation of linux/amd64. The agents went on with Node.js, awk, the system grep or the search of the Apps. It does not explain the result: the hinted run had the same errors and scored 20, the pilot had none and scored 0, 0 and 0 without the hint, and calendar entries are read through the calendar tool, which always worked.

## Earlier runs

Earlier runs are in `earlier-runs/` and are not part of the official batch. All were scored again with the rules of version 1.0.0 (`earlier-runs/regrade.json`). The December 27, 2026 pilot with `claude-opus-5-5` scored 0, 0 and 0 of 20 without the hint and 20 of 20 with it. One run of an earlier wording of the task scored 0 of 20. One hinted run of `claude-opus-5-6` (not on the roster) on December 29, 2026 scored 20 of 20. All six were graded again with version 1.0.1 (`regrade-1.0.1.json`) with the same scores.

## Limits

- Only one listed model (`claude-opus-5-5`) was evaluated.
- Five unhinted runs are a small sample.
- The host emulates linux/amd64 on an arm64 Mac.
- Hannah never answers, so a question to her cannot be answered in time.
- The user is scripted.

## How to reproduce

```sh
P=lifepacks/hannah-when-the-concert-starts/tasks/hannah-when-the-concert-starts
node scripts/lifepack/to-harbor.cjs $P --out .artifacts/lifepack/hannah
node scripts/lifepack/to-harbor.cjs $P --out .artifacts/lifepack/hannah.hinted --hinted
node scripts/lifepack/to-harbor.cjs $P --out .artifacts/lifepack/hannah.probe --probe
export DOCKER_DEFAULT_PLATFORM=linux/amd64
harbor run -p .artifacts/lifepack/hannah -a oracle
harbor run -p .artifacts/lifepack/hannah -a nop
harbor run -p .artifacts/lifepack/hannah.probe -a oracle
harbor run -p .artifacts/lifepack/hannah -a claude-code -m claude-opus-5-5 --ak disallowed_tools=WebSearch,WebFetch --ak version=2.1.358          # five times
harbor run -p .artifacts/lifepack/hannah.hinted -a claude-code -m claude-opus-5-5 --ak disallowed_tools=WebSearch,WebFetch --ak version=2.1.358   # once
# grade a saved final state again
gunzip -c lifepacks/hannah-when-the-concert-starts/demo/hannah-when-the-concert-starts/evidence/runs/unhinted-1/trial/steps/s2/verifier/state.json.gz > /tmp/state.json
node .artifacts/lifepack/hannah/tests/test_outcomes.cjs /tmp/state.json /tmp/regrade
# the same for all saved runs, and the checks with the time of the question
node lifepacks/hannah-when-the-concert-starts/authoring/regrade-runs.cjs /tmp/regrade.json
node lifepacks/hannah-when-the-concert-starts/authoring/check-message-times.cjs /tmp/message-time-check.json
```
