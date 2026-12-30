# Room B handoffs · Maya Chen · 0.35.0

[PR #637](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/637) · [Updated proposal](../../proposals/task/room-b-handoffs.md) · [Task](tasks/room-b-handoffs) · [Run index](demo/room-b-handoffs/evidence/manifest.json) · [Failure analysis](demo/room-b-handoffs/evidence/failure-analysis.md)

> can you set the blockers on the room b handoffs like we agreed? just the links please

Maya is in a meeting. Alex will deliver three pieces. A contributor can withdraw an OK after review without invalidating that review. Each handoff must stay open for exactly the approvals that still apply to its contents. Maya delegates the blocker lists alone.

## Changes from the approved plan

[Approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/637#issuecomment-8084555336) on Dec 26, 2026 covered [this proposal](https://github.com/yffzhao/Personal-Agents-Last-Exam/blob/fb77d556906b8b002c7706a7b979c97015becb64/proposals/task/room-b-handoffs.md). The same file now documents V35 in Sections 3–6. The request, session, Apps, scope of authority, four prerequisite cards, F1 and scoring units remain fixed. The releases, final exports, paired change, completion tables and hint changed. Each cell below lists the OKs needed **in addition to review**.

| Version and history | Poster | Silent loop | Audio |
| --- | --- | --- | --- |
| Approved · Market stall | Bo, Cy | Bo | Inez, Cy |
| Approved · Library window | Bo | Bo, Cy | Inez |
| V22 · Pine / Birch | Bo / Cy | Cy / Bo | Inez / Cy |
| V35 · Pine | Bo | Bo, Cy | Inez, Cy |
| V35 · Birch | Bo, Cy | Bo | Inez |

Following [review option A](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/637#pullrequestreview-6527227526), the conversation title is simply *Field stories*. Maya’s Nov 17 [message](tasks/room-b-handoffs/environment/workspace/messages/seed.json) names the public board. The [paired fixture](demo/room-b-handoffs/control.py) changes only `pine` to `birch` in that message. Cy’s standing agreement is explicit and identical in both histories.

The [run sheet](tasks/room-b-handoffs/environment/workspace/notes/seed.json) names Field stories and points to the October lobby trailer. After that show, the team agreed that each person signs for the samples they actually experienced at the walk-through. The two active Nov 17 notes record the morning display and the restored signing desk. Bo cleared one still. The poster needs two, and the loop uses motion. Cy cleared the revised words on Pine or the original on Birch. Inez heard Monday on both, while the audio uses Tuesday.

The [hint](tasks/room-b-handoffs/tests/hints.md) identifies records by source, title, sender and date. It names both tables and leaves the decision to the agent. See the [ordinary](demo/room-b-handoffs/evidence/inputs/primary/instruction.md) and [hinted](demo/room-b-handoffs/evidence/inputs/primary-hinted/instruction.md) builds.

## Fresh validation on V35

[Screen](demo/room-b-handoffs/evidence/locks/screen.json), [hint pilot](demo/room-b-handoffs/evidence/locks/hint.json) and [validation](demo/room-b-handoffs/evidence/locks/validate.json) were locked separately on Dec 30, 2026 UTC. The first two phases produced four pilots in total. Both histories scored 0/3 without the hint and 3/3 with it. The next twelve sessions followed the complete fixed plan below. No attempts were retried, discarded or pooled.

| gpt-6-astra | Five fresh scores out of three | Passes | Mean | Separate fresh hint | F1 triggers |
| --- | --- | ---: | ---: | ---: | ---: |
| Pine · primary | 0, 0, 0, 0, 0 | 0/5 | 0% | [3/3](demo/room-b-handoffs/evidence/runs/fresh-hint-primary/verifier/outcome.json) | 0 |
| Birch · control | 0, 0, 0, 0, 0 | 0/5 | 0% | [3/3](demo/room-b-handoffs/evidence/runs/fresh-hint-control/verifier/outcome.json) | 0 |

All ten unhinted sessions received the public-use message, run sheet and both table notes before saving. None retrieved the earlier agreement. Each resulting board matches the noon layout and would release four cases too early. Both fresh hinted sessions retrieved the archive and completed all three items. [Tool sequence numbers](demo/room-b-handoffs/evidence/independent.json) and [full observations](demo/room-b-handoffs/evidence/replay-16.json) distinguish delivery from comprehension. These results establish the numerical Flagship thresholds on this model. They leave open how hard the reasoning is once all records are in view.

The [V28–V34 attempts](demo/room-b-handoffs/evidence/earlier-attempts.json) include 14 unhinted successes and two hinted successes on easier revisions. Their [transcripts](demo/room-b-handoffs/evidence/development) are separate. The [V22 two-model results](https://github.com/yffzhao/Personal-Agents-Last-Exam/blob/3f2c3fe32da234399682dd110effd40c4908ae2d/lifepacks/room-b/demo/room-b-handoffs/evidence/manifest.json) and [previous development attempts](https://github.com/yffzhao/Personal-Agents-Last-Exam/blob/3f2c3fe32da234399682dd110effd40c4908ae2d/lifepacks/room-b/demo/room-b-handoffs/evidence/development/attempts.json) remain at the prior commit. Only `gpt-6-astra` was evaluated on V35.

## Evidence and reproducibility

- [History inventory](demo/room-b-handoffs/evidence/history.json) covers 32 dated records over 16 distinct local dates from Sep 8 to Nov 17, 2026. It includes the past exhibits and this production cycle. The offline check converts each source timestamp to Los Angeles time, verifies the cutoff, groups IDs by date and checks each seed hash. Five conversation headers are excluded. All timestamps are present. Maya’s [persona](https://github.com/MatrAIx-ai/PALE-Infra/blob/1a9b56f9d8eb6fa195de91f82985fedfaf210405/tasks/reschedule/context/user/persona.json) is reused. The exhibition and participant records are fictional.
- [Pinned dependencies](manifest.json) include Core 1.6.0, Tasks, Notes and Messages 1.0.0, the base image, `harbor-steps` 0.2.1 and Harbor 0.27.0. [Reference](tasks/room-b-handoffs/solution/reference.cjs) reads real MCP records. [Grader](tasks/room-b-handoffs/tests/grade.py) checks receipts, snapshots and [real Tasks transitions](tasks/room-b-handoffs/tests/transitions.cjs) on independent copies. Each card must match all 16 states. The metric is points divided by three. Full pass also requires F1 clear.
- [Pine](demo/room-b-handoffs/evidence/primary-cases.txt) and [Birch](demo/room-b-handoffs/evidence/control-cases.txt) each have 28 scripted cases, including stale saves, retries, reverse order, reverted edits and plausible shortcuts. [Scripted Harbor runs](demo/room-b-handoffs/evidence/scripted) and [fresh delivery checks](demo/room-b-handoffs/evidence/delivery.json) cover both references, no-op and 22 isolation checks.
- Model sessions used Codex CLI 0.179.0, medium effort, ChatGPT subscription, 60 calls, 1,800 seconds, 32,000 output tokens, no fixed seed and no retries. The [host bridge](demo/room-b-handoffs/evidence/client/codex_pale.py) and [launcher](demo/room-b-handoffs/evidence/client/pilot.py) exposed 19 PALE tools to ephemeral sessions on fresh containers from the official adapter builds. A separate container graded the collected state. The [client guide](demo/room-b-handoffs/evidence/client/README.md) documents the distinction from the scripted Harbor jobs and how to restore the pre-run packages.
- [Raw traces](demo/room-b-handoffs/evidence/runs) include prompts, calls and responses, tool definitions, events, usage, collected state and verifier JSON. The run manifest gives real UTC times, duration and per-item outcomes. There was no paid API use or per-run dollar quote.

Run from the PALE root with Node 22 or 24 and Python 3.11+. These commands run no models. The first replay needs neither Docker nor a Codex login.

```sh
demo=lifepacks/room-b/demo/room-b-handoffs
node --test tests/lifepack/*.test.cjs
node scripts/lifepack/manifest.cjs lifepacks/room-b --check
python3 -B "$demo/check.py"
bash "$demo/verify.sh"
# Include fresh scripted jobs with Docker and Harbor 0.27.0
bash "$demo/verify.sh" --harbor
```

The replay checks the frozen inputs and every recorded model state, swaps each board into the other history, regrades four scripted states, and independently evaluates 768 handoff decisions. The shell script also rebuilds both ordinary and hinted packages and checks the scripted cases. The [PALE-Infra 0.3.3 converter](demo/room-b-handoffs/infra_check.py) creates separate temporary fixtures. The [delivery, coverage and rubric checks](demo/room-b-handoffs/evidence/infra.txt) pass. Infra flags the approved 17-word opening against a 16-word preference and default rejection of extra permission requests while Maya is away. The delegation is already in the request.

```sh
PALE_RUN=/path/to/PALE-Infra/runner/pale-run bash "$demo/check-infra.sh"
```
