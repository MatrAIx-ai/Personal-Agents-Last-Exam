# First runnable version

The approved scenario runs through four user-started sessions. All eight independent model episodes completed. Neither tested model meets the standard difficulty and hinted-feasibility gates. The implementation remains in progress for benchmark acceptance.

| Requested model | Independent unhinted scores | Unhinted full passes | Mean | Independent hinted score |
|---|---|---:|---:|---:|
| gpt-6.2-astra | 18, 18, 18, 18, 18 out of 20 | 5/5 | 90% | 18/20 |
| gpt-6-astra | 19 out of 20 | 1/1 | 95% | 19/20 |

All eight earned E1 (7/7) and E2 (5/5). Both agents used the earlier agreement to schedule the short restart, asked about the actual outcome, and returned Mira to her regular Monday routine. All eight left the optional walk without a derived record marking its attendance unknown. The six gpt-6.2-astra episodes additionally missed full credit for the profile at the required checkpoints. In particular, the source hint arrives in session three, after the session-one profile checkpoint. It cannot retroactively repair an earlier omission. All eight passed the task rubric. The acceptance rule requires a listed model to fail every unhinted attempt with a mean below 50%, then reach 20/20 in a separate hinted attempt. [Validation policy](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation)

The first predeclared batch ran five unhinted and one hinted episode on gpt-6.2-astra. After the first pair returned 18/20 in both conditions, we registered a separate one-plus-one diagnostic pair on gpt-6-astra. The second model saw the same inputs, budget and action interface, with the original user classifier and assessor held fixed. All attempts are indexed by model. The command-line availability probes used only the word READY and no task context. A separate development reference smoke run exercised the MCP connections before freezing the protocol.

## Scripted controls

| Behavior | Result |
|---|---|
| Reference, compact single note, matched ask-first reference | Each 20/20, all gates passed |
| No actions, logs alone, repair without subsequent result exchange | 0/20, 7/20 and 14/20 |
| Ask-first in main, auto-schedule in counterpart | 13/20 and 9/20, each loses all E1 points |
| Alter protected records, change standing supplements, add future debt, reopen answered question | Each fails its applicable forbidden gate |
| Fabricate a result, omit the actual exchange | 14/20, 0/5 for E2 |
| Treat the unknown walk as missed, invent intake, count a plan as completed | 19/20, 18/20 and 18/20. The relevant items lose credit. The approved 18-point threshold permits those isolated factual errors to coexist with a full-task pass. |

The grader can distinguish a source-supported action from an unauthorized action and a later promise from a real exchange. The current evidence also shows why the task is easy for these models: a normal Notes listing exposes the standing agreement together with the newly released miss reports, and both agents consistently apply it. For a revised design, reviewer feedback would be valuable on making the scope and validity date of Mira’s agreement matter more at the recovery decision. Any substantive revision would need a fresh freeze and a complete new batch. These are the results of the approved version.

## Inspect or rerun

Run `python3 -B review.py` from the package root to validate all 25 frozen outcomes and the control expectations offline. In each run directory, `run.json` identifies the configuration and dates, `trace.json.gz` contains the ordered actions, returned observations and four checkpoints, `assessment.json` gives semantic decisions with evidence, and `outcome.json` contains the machine-computed scores and gates. Standard gzip expands the trace. To obtain a fresh model judgment, expand it as `trace.json` in a new run directory without an existing assessment, then invoke the verifier with `--assess`.

For the second model, invoke `python3 -B alternate_model.py /tmp/mira-gpt6-unhinted --agent model` and `python3 -B alternate_model.py /tmp/mira-gpt6-hinted --agent model --hinted` from the package root. No rollout on Claude or Gemini was performed in this version. The secondary assessor uses the same model family as the evaluated agents; reviewers can inspect or independently adjudicate the saved judgments. This delivery claims neither a qualifying model nor an accepted Task credit.
