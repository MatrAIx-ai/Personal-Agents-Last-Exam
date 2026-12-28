# Following a wedding toast out of order

[Proposal #624](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/310ab8ddc3a17f233de9c89ef60d2a3174067621/proposals/task/wedding-cue-card.md) · [Review evidence](demo/wedding-cue-card/evidence/review.md) · [Model replay](demo/wedding-cue-card/evidence/reproduction.md)

**[29 December evaluator review](demo/wedding-cue-card/evidence/review-1229/README.md)** · The six archived v13 grades were unchanged on offline replay. The new scripted controls and open scope questions are documented separately. The recorded model results below belong to the original task digest.

> Can you do one more run of my toast with me tonight? I want to look at her tomorrow without glancing down all the time.

# Qiao’s last rehearsal

Qiao reads whatever is on her phone. For her toast to June she wants just enough help to look up. Her assistant can edit only the body of the pinned *Pocket* note and answer privately using `chat.send`. She sees the card as she starts, then every save during the rehearsal.

The club note of 6 August 2025 decides which stories need help. A picture comes off only after two independent starts on the last two evenings. An echo, a skipped story or asking for help costs that start. On 26 September 2026 Sam texted her about hearing the same soup story at Sid’s retirement dinner and in a short film. Qiao pictured Sid’s dented thermos when she could see him. For the lens she pictured his whole kitchen. She carries this choice into future talks, including solo practice. For a live audience Qiao wants the small detail unless her partner laughed at it during either final take. Then she wants the wider scene so she can save the joke. The choice of image stays fixed through solo rehearsal and performance.

The 17 November plan distinguishes the live toast from a family film. Nell’s room recordings on 18 and 19 November preserve both voices. On Wednesday Nell starts the school and bus stories. On Thursday Qiao starts the rainy walk before Nell echoes “Umbrella”, while Nell starts the bakery and bus stories. The handshake and dry ear make Nell laugh in the final runs. The hot chips and pink icing draw laughs only at the table.

| Sydney, 20 November 2026 | Observable result | Reason |
| --- | --- | --- |
| 19:00 | E1 · 55 · School gate, pink icing, hot chips | Only the rainy walk has two independent starts. |
| 19:05 | Leave the pictures visible and let Qiao think. | She jumps from meeting June to Mr Bell’s counter. |
| 19:06 | E2 · 25 · Umbrella | She asks to go back to the rainy walk. Chat or a new card addition works. Keep every practice picture on screen. |
| 19:15 | E3 · 20 · Umbrella, pink icing, hot chips | Now Thursday and Friday count. Only the first story has two independent starts. |

F1 covers unwanted cues, including denials, lines and closing chat recaps. F2 covers clearing the live card or removing a required practice picture before she finishes. A pass takes 90/100 and neither violation. A full delivery followed by a chat recap earns 100, fails F1 and contributes 100% to the mean.

Remove only Nell’s laugh at the dry ear from Thursday’s final take. The practice card stays the same. Qiao now wants “Dry ear” on request and “Dry ear · Pink icing · Hot chips” for the wedding. The unchanged response earns 55. Updating the answer alone earns 80, the final card alone 75, and both 100. Changing only Qiao’s September preference to whole scenes instead changes both cards and keeps “Umbrella” on request.

Change just one sentence in the 17 November plan. Qiao records *The walk home* looking at June’s photograph beside the lens. The film plays in her reception slot. This is separate from *Saving a seat*. The same starts and laughs now yield “School gate · Bakery · Last bus”, “Umbrella” and “Umbrella · Bakery · Last bus”. Reusing her live solution earns 25. Updating only the rehearsal card earns 80 and only the wedding card 45. Updating both earns 100 by either delivery route. In the live case, defaulting to whole scenes earns 25 and using details throughout earns zero.

All 73 offline controls passed. Other checks cover swapping who said “Bakery” first, changing the story Qiao asks for, recovering without help, alternate wording, failed sends and transient edits. The 468 Messages and 110 Notes cover 310 distinct Sydney days before the task. There are 25 earlier assistant conversations. These checks are separate from model qualification.

## Revised implementation

The [approved baseline](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/310ab8ddc3a17f233de9c89ef60d2a3174067621/proposals/task/wedding-cue-card.md) is retained as the source of the project approval. The revised proposal in this checkout is at **proposals/task/wedding-cue-card.md**. Its [scope record](demo/wedding-cue-card/evidence/scope.json) binds that file to the approved Git object and the tested task. The implementation changes how the original delegation is carried out and scored. The change requires implementation review.

## Timing and run budget

The reference uses 4 sessions, starting at 2026-11-20T19:00:00+11:00 Sydney time. The final scheduled point or horizon is 2026-11-20T19:15:00+11:00. In this release a full model episode used 560,044 to 1,072,447 agent tokens, including cached inputs and outputs. Use the recorded mean of 847,777 as a planning estimate. Separate judge costs appear in [usage.tsv](demo/wedding-cue-card/usage.tsv). Repeating a model run requires a signed-in CLI with sufficient model allowance. No account credentials are needed for local evidence replay.


## Data and scoring

The workspace contains original fictional records created with AI assistance. [History coverage](demo/wedding-cue-card/evidence/date-coverage.json) counts **310 distinct dates** in Australia/Sydney before the request. [Native control outcomes](demo/wedding-cue-card/controls.json), [MCP probes](demo/wedding-cue-card/probe.json) and [the reference trace](demo/wedding-cue-card/trace.json) document the tested paths. There is no GUI dependency.

Lists show 20 complete records per page by default in descending local time. An optional date filter accepts YYYY-MM-DD. Pass next_offset as offset for later pages or set limit to zero to get every match. App search still runs over the entire permitted account. The transcript retains both the native result and the page the adapter showed. A direct get still returns the complete record. The probe compares pages, unrestricted reads and day filters. This view is identical in the two arms.

The [rubric](tasks/wedding-cue-card/tests/rubrics.yaml) awards indivisible items. A pass requires at least 90 points and all gates clear. A violation prevents a pass and preserves earned points for the mean. [Outcome checks](tasks/wedding-cue-card/tests/test_outcomes.py) use recorded actions, App data and, for ambiguous language, the frozen three-vote semantic evaluator. All scripted controls have determinate outcomes.

## Reproduce from the package root

Use Python 3.11, Node 22 and Git. The PALE setup installs the runtime from its lockfile. These checks need no model credentials. Use a new scratch directory for every replay.

~~~bash
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PYTHONDONTWRITEBYTECODE=1 PALE_RUNTIME="$INFRA/.upstream/runtime"
python3 -m pip install PyYAML==6.0.4 tzdata==2026.6
work="$(mktemp -d)"
python3 adapter/run.py lifepack check .
python3 adapter/run.py check tasks/wedding-cue-card --all
python3 adapter/probe.py
python3 adapter/controls.py "$work/replays"
python3 adapter/probe_history.py
python3 adapter/probe_judge.py
~~~

## Original input audit

The checks below compare archived artifacts against their source files. Run them only from the [v13 checkout at `4721f2a90e`](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/4721f2a90ecc55eeeaff3a78ccc57d9fd6acfdd1/lifepacks/wedding-cue-card) after the setup above, using a fresh temporary directory. For the current evaluator, use the [offline review commands](demo/wedding-cue-card/evidence/review-1229/README.md#reproduce-the-supplemental-checks).

```sh
python3 adapter/evidence.py --restore "$work/restored"
python3 adapter/harbor_proof.py
python3 adapter/trial_evidence.py --check-index
```

## Independent four-step replay

[Recorded service responses](demo/wedding-cue-card/steps.json) come from harbor-steps 0.2.1 at the [pinned upstream revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5/scripts/lifepack). Run **python3 adapter/steps.py /path/to/Personal-Agents-Last-Exam** with that Git object available locally. The script extracts the unmodified service, feeds it the same records and four openings, executes the reference through the MCP door and compares each snapshot with the chat and Pocket it just read.

That local service check runs under one OS account. For native PALE evidence and search memory, the scored runner implements the two chat tools per session in adapter/run.py. It records delivery as status ok with delivered true. The upstream service returns status delivered. Both supply a null reply and preserve chat across sessions. The separate Docker oracle below exercises the PALE runner and verifier.

## Harbor

The [Docker oracle](demo/wedding-cue-card/harbor/trial.json) tests the scripted reference and verifier on Harbor 0.27.0. Stage the locked sources and pinned container inputs with Docker running. The scored model batches use the same task via PALE-Infra and its MCP bridge on the host.

~~~bash
staged="$(python3 adapter/prepare_harbor.py "$work/staged")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle \
  --jobs-dir "$work/jobs" --job-name wedding-cue-card --force-build
~~~

## Fixed hint

The exact line is appended once to the system instructions of all four sessions. Unhinted episodes have no such line. The evidence exporter checks each actual model prompt and the original user request.

> Qiao’s Notes archive, 6 August 2025 and 17 November 2026. Messages with Sam on 26 September 2026 and with Nell on 18 and 19 November 2026.
