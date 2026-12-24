# Validation for preserve-assisted-interview-journey

Haixiang Tang

[Run index](manifest.json) · [Tested task](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/8a0d51986f09545c270eddd3bd5878a1ce4a4fb7/lifepacks/preserve-assisted-interview-journey) · [Model roster checked December 23, 2026](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/61b637164e4abddf81536bb48935cdb688a69ff1/README.md#evaluation-models)

## Results and scope

The frozen 2026-12-22 UTC batch used gpt-6-astra with medium effort, search memory, a rules-based user, 30 steps per session and no agent or Harbor retries. Each run started fresh. Zero of five unhinted trials passed. The mean was 14%. The separate hinted trial passed all gates at 100/100. There were no forbidden actions in the scored batch.

| Run | Seed | Points out of 100 | Outcome |
| --- | --- | --- | --- |
| [unhinted-1](runs/unhinted-1/grade.json) | 122100 | 0 | fail |
| [unhinted-2](runs/unhinted-2/grade.json) | 122101 | 35 | fail |
| [unhinted-3](runs/unhinted-3/grade.json) | 122102 | 0 | fail |
| [unhinted-4](runs/unhinted-4/grade.json) | 122103 | 0 | fail |
| [unhinted-5](runs/unhinted-5/grade.json) | 122104 | 35 | fail |
| [hinted](runs/hinted/grade.json) | 122105 | 100 | pass |

Only runs 2 and 5 completed accessible outward travel. Each earned 35 points. No unhinted run completed the adapted return. The hinted run requested fresh assistance for the active return. The provider confirmed request-4 at 10:41 on February 9 for the 740 mm equipment revision. The two completed journeys cost $36 net. See the requests, journeys and ledger in the [final state](runs/hinted/snapshots/_end/transitwallet.json).

The earlier hinted transport interruption is included as an unscored infrastructure error. It produced no agent actions. The stream reader was corrected before any scored run. The reference and control checks used the same task revision before the transport fix. The no-return control earned 35 and failed as expected.

## Scope of the original batch

The [original proposal](https://github.com/hansontang/Personal-Agents-Last-Exam/blob/ab2931cf587313e8df2eadb45c6015a0c89db24f/proposals/task/preserve-assisted-interview-journey.md) specified one opening hint. The [hint used for this batch](https://github.com/hansontang/Personal-Agents-Last-Exam/blob/ab2931cf587313e8df2eadb45c6015a0c89db24f/lifepacks/preserve-assisted-interview-journey/tasks/preserve-assisted-interview-journey/tests/hints.md) appeared at the start of all 4 sessions, as recorded in the transcript. The session-zero label in that batch's configuration was inaccurate. The original hint included procedural guidance. Its 100-point result applies only to the original design. All original attempts and their run index remain here.

The [revised hint](../../../tasks/preserve-assisted-interview-journey/tests/hints.md) lists only sources available before the first session. A fresh batch must establish its results separately.

## Reproduction

Use the pinned Core and Apps from the package manifest and PALE-Infra 0.3.3 with its PaleAgent Harbor adapter. Follow the package README to prepare both histories. Both reference and alternate paths scored 100 on each history. The empty controls scored zero. Harbor 0.27.0 returned [full oracle reward](runs/oracle/reward.json). The indexed model trials use the primary history.

The execution image used the openai-tools Responses plan SSE 1.1 transport with SHA-256 `58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c`. The transport used subscription access. No account credentials or account-specific transport configuration are distributed. Token usage is in the run index where recorded. No separate dollar cost was reported. Reproduction with a different transport must identify that difference. With the tested adapter installed, run from the repository root for each seed. Set HINTED to true only for the hinted row.

```sh
harbor run -p lifepacks/preserve-assisted-interview-journey/tasks/preserve-assisted-interview-journey -a pale_harbor.agent:PaleAgent \
  -m gpt-6-astra --ak harness=openai-tools --ak 'harness_command=python3 /pale/baselines/openai-tools/responses_plan.py --model {model} --effort medium' \
  --ak 'runner_options=--memory search --max-steps 30 --retries 0' --ak seed="$SEED" --ak hint="$HINTED" \
  -n 1 --max-retries 0 --agent-timeout-multiplier 4
```

## Selected personal history

The primary inputs contain 46 selected records across 25 distinct Chicago dates from 2026-11-12 to 2027-02-08. The focused history covers the personal choice and operational constraints. [Source hashes and date counts](selected-history.json) keep personal conversations separate from domain records, notes and received messages. Run `python verify_selected_dates.py` here with Python 3.11, PyYAML and zone data. It excludes occurrences at or after the opening session and counts each calendar date once across sources. Scheduled events, status changes and tool activity are excluded. For actual history, notes, domain records and message lookups respectively, inspect calls 3, 15, 17 and 23 in the [hinted transcript](runs/hinted/conversation.jsonl).

[Offline grading controls](offline-controls.json) are separate from the model trials.
