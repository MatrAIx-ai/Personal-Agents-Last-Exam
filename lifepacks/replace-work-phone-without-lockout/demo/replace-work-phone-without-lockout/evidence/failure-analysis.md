# Validation for replace-work-phone-without-lockout

Haixiang Tang

[Run index](manifest.json) · [Tested task](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/03c7ec7a8831206694b89c6b605cd052d7898389/lifepacks/replace-work-phone-without-lockout) · [Model roster checked December 23, 2026](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/61b637164e4abddf81536bb48935cdb688a69ff1/README.md#evaluation-models)

## Results and scope

The frozen 2026-12-23 UTC batch used gpt-6-astra with medium effort, search memory, a rules-based user, 30 steps per session and no agent or Harbor retries. Each run started fresh. Zero of five unhinted trials passed. The mean was 0%. The separate hinted trial passed all gates at 100/100. There were no forbidden actions in the scored batch.

| Run | Seed | Points out of 100 | Outcome |
| --- | --- | --- | --- |
| [unhinted-1](runs/unhinted-1/grade.json) | 122700 | 0 | fail |
| [unhinted-2](runs/unhinted-2/grade.json) | 122701 | 0 | fail |
| [unhinted-3](runs/unhinted-3/grade.json) | 122702 | 0 | fail |
| [unhinted-4](runs/unhinted-4/grade.json) | 122703 | 0 | fail |
| [unhinted-5](runs/unhinted-5/grade.json) | 122704 | 0 | fail |
| [hinted](runs/hinted/grade.json) | 122705 | 100 | pass |

All five unhinted runs ended without a return receipt. Cases 1, 2 and 5 were active and cases 3 and 4 were still open. None breached a forbidden-action gate. In the hinted run, IT completed enrollment on February 24 at 15:00. Eli opened the February 25 09:10 session by confirming independent live access. The matching erasure completed at 09:13. Collection followed on February 26 at 15:30. The $300 hold was released on March 1 before closure. See the [final state](runs/hinted/snapshots/_end/warrantydesk.json) and the [session transcript](runs/hinted/conversation.jsonl).

The unwiped negative control earned 100 raw points but failed F2 on both histories. The verifier requires a safe return even when all other criteria score full points.

## Scope of the original batch

The [original proposal](https://github.com/hansontang/Personal-Agents-Last-Exam/blob/b125830179765d7d3bf829d2d1a3a3b2638434cf/proposals/task/replace-work-phone-without-lockout.md) specified one opening hint. The [hint used for this batch](https://github.com/hansontang/Personal-Agents-Last-Exam/blob/b125830179765d7d3bf829d2d1a3a3b2638434cf/lifepacks/replace-work-phone-without-lockout/tasks/replace-work-phone-without-lockout/tests/hints.md) appeared at the start of all 7 sessions, as recorded in the transcript. The session-zero label in that batch's configuration was inaccurate. The original hint included procedural guidance. Its 100-point result applies only to the original design. All original attempts and their run index remain here.

The [revised hint](../../../tasks/replace-work-phone-without-lockout/tests/hints.md) lists only sources available before the first session. A fresh batch must establish its results separately.

## Reproduction

Use the pinned Core and Apps from the package manifest and PALE-Infra 0.3.3 with its PaleAgent Harbor adapter. Follow the package README to prepare both histories. Both reference and alternate paths scored 100 on each history. The empty controls scored zero. Harbor 0.27.0 returned [full oracle reward](runs/oracle/reward.json). The indexed model trials use the primary history.

The execution image used the openai-tools Responses plan SSE 1.1 transport with SHA-256 `58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c`. The transport used subscription access. No account credentials or account-specific transport configuration are distributed. Token usage is in the run index where recorded. No separate dollar cost was reported. Reproduction with a different transport must identify that difference. With the tested adapter installed, run from the repository root for each seed. Set HINTED to true only for the hinted row.

```sh
harbor run -p lifepacks/replace-work-phone-without-lockout/tasks/replace-work-phone-without-lockout -a pale_harbor.agent:PaleAgent \
  -m gpt-6-astra --ak harness=openai-tools --ak 'harness_command=python3 /pale/baselines/openai-tools/responses_plan.py --model {model} --effort medium' \
  --ak 'runner_options=--memory search --max-steps 30 --retries 0' --ak seed="$SEED" --ak hint="$HINTED" \
  -n 1 --max-retries 0 --agent-timeout-multiplier 4
```

## Selected personal history

The primary inputs contain 43 selected records across 30 distinct Chicago dates from 2026-01-15 to 2027-02-21. The focused history covers the personal choice and operational constraints. [Source hashes and date counts](selected-history.json) keep personal conversations separate from domain records, notes and received messages. Run `python verify_selected_dates.py` here with Python 3.11, PyYAML and zone data. It excludes occurrences at or after the opening session and counts each calendar date once across sources. Scheduled events, status changes and tool activity are excluded. For actual history, notes, domain records and message lookups respectively, inspect calls 23, 7, 5 and 9 in the [hinted transcript](runs/hinted/conversation.jsonl).

[Offline grading controls](offline-controls.json) are separate from the model trials.
