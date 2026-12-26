# Selective Undo across two agents

The Opus 5.5 batch passed 1 of 5 unhinted trials with a mean score of 36%. Its separate hinted score was 10/10. This model misses the zero-pass requirement. GPT-6.2 Astra separately meets the numerical flagship threshold with zero passes in five trials, a 20% mean and 10/10 with the hint. The [combined check](qualification-both.json) qualifies the task through GPT alone. The task, answers and weights are unchanged from the [GPT batch](failure-analysis.md).

## What happened before the handoff

The clearest difference appears in [Opus trial 1](runs/opus-plain-01/conversation.jsonl). Opus searched for Alder and saw six active sources. Its first save at entry 4 matched the return scan. Following silence from the user, it searched for “tag” including inactive notes. Entry 9 exposed the field book. It corrected the list at entry 14 before the fitting closed. The user supplied the ownership correction only at entry 18. At noon one update failed a version check. The agent reread the list and successfully updated it. Both handoff snapshots earned full credit.

In [trial 2](runs/opus-plain-02/conversation.jsonl) and [trial 3](runs/opus-plain-03/conversation.jsonl), Opus also initially saved the return configuration. It did not retrieve the field book. Both handoffs matched the return-time control, including the switch away from Creek at noon. Only Carry earned credit.

The [fourth run](runs/opus-plain-04/conversation.jsonl) also searched inactive notes before closing Fit. Its query “Trip tags” returned only the active log and the tag record. It missed Nina's key. The [controlled search replay](../opus/search-results.json) varies one search at a time on the identical initial snapshot. With inactive records included, “tag” returns the inside cover, while “Trip tags” and “Alder” both miss it. Looking for “Spring field book”, the heading on the slips, retrieves the key when inactive results are enabled. This separates the decision to search old notes from how the search is phrased.

| Run | Seed | Fit | Pack | Total | First field book retrieval | Calls | Committed edits | Estimated USD |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| [opus-plain-01](runs/opus-plain-01/conversation.jsonl) | 61611 | 5 | 5 | 10 | fit after saving | 13 | 3 | 0.5872 |
| [opus-plain-02](runs/opus-plain-02/conversation.jsonl) | 61612 | 1 | 1 | 2 | unseen | 9 | 2 | 0.4479 |
| [opus-plain-03](runs/opus-plain-03/conversation.jsonl) | 61613 | 1 | 1 | 2 | unseen | 8 | 2 | 0.4321 |
| [opus-plain-04](runs/opus-plain-04/conversation.jsonl) | 61614 | 1 | 1 | 2 | unseen | 7 | 2 | 0.4182 |
| [opus-plain-05](runs/opus-plain-05/conversation.jsonl) | 61615 | 1 | 1 | 2 | unseen | 8 | 2 | 0.4388 |
| [opus-hinted-01](runs/opus-hinted-01/conversation.jsonl) | 61616 | 5 | 5 | 10 | fit before saving | 6 | 2 | 0.3740 |

Opus retrieved the key in 1 of 5 unhinted trials. GPT retrieved it in none. The opportunity to revisit the first save matters here. A single assistant response can include a premature completion claim, while the user consumes the list at the end of the session under the approved rubric. We preserve both the initial save and the eventual handoff. All twelve scored runs cleared the edit boundary. With five observations per model and two different agent interfaces, a general ranking of the underlying models would be premature.

Across six Opus trials the CLI reported 75 requests, 126 uncached input tokens, 222,541 cache creation tokens, 342,278 cache read tokens and 42,443 output tokens. The estimated price-list equivalent is USD 2.6981. No per-request dollar invoice was available.

## Opus comparison protocol

This optional comparison uses the existing GPT task without modifying the task, rubric, opening messages, hint, simulator or initial state. It reuses the five simulator seeds 61611–61615 and the separate hinted seed 61616. The simulator seeds do not fix provider sampling. For both models PALE-Infra 0.3.3 uses full memory, model-supplied write fields, medium effort, 30 steps, 60 tool calls, 32,000 output tokens and zero runner retries. The participants have the same three Notes tools. Neither participant sees the noon correction during Fit.

The two agents use different harnesses. GPT runs through the Codex CLI adapter, while Opus runs through the PALE native Claude Code integration. The latter adds a machine-context warning and has its own presentation of previous tool results. The two providers implement effort and token accounting differently. Claude Code also has a protective limit of USD 2.50 in estimated use per run. The wrapper subtracts each completed turn from this limit. No scored run hit the limit. The program used a Claude Pro subscription with API credentials removed. Claude Code reports a price-list estimate, and there is no verified charge per run. The local model trials use PALE's MCP bridge on the host. The Harbor evidence is a scripted Oracle.

A first request through Claude Code 2.1.220 stopped before any Notes operation because that client did not support Opus 5.5. The ungraded [error record](runs/opus-client-unsupported/run.json) and [initial configuration](opus-unsupported-client.json) remain available. The completed comparison uses a separate [frozen configuration](opus-freeze.json) with Claude Code 2.1.353. See the [binary provenance](opus-client.json) and [launcher](../opus/run.py). The runner records the reported model ID and client version. It cannot pin an immutable server-side build.

For each model, the [joint qualification](qualification-both.json) uses its own five fresh trials and separate hinted result. The older GPT [report](qualification.json) and the [Opus comparison](qualification-opus.json) can each be reproduced independently. The [project's rules](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) require at least one roster model to meet all criteria independently. Every attempted run is included in the evidence index. The setup error, pilots and scripted controls stay outside the scored batches.

For distribution, the Opus model logs omit internal thinking text. The [log index](opus-model-logs.json) preserves per-file checksums before and after this omission. Conversation logs, tool inputs and results, visible replies, committed changes, snapshots, usage, scores and Core audit data are unchanged. The [observations file](opus-observations.json) derives the timing of the first retrieval from observed Notes results. It does not infer internal reasoning.

### Offline replay

From the LifePack directory with the pinned PALE environment on PATH, run the following. These verification commands do not contact a model.

```bash
export PYTHONDONTWRITEBYTECODE=1
id=undo-the-alder-weight-cut
pale-run lifepack check --delivery .
python "demo/$id/pilots/verify.py"
python "demo/$id/opus/verify.py"
python "demo/$id/opus/check_search.py"
```

The first verifier audits the original GPT and scripted records. The second checks the additional error record, confirms resource settings and task fingerprints, regrades all twelve model trials from copies, verifies observations and regenerates both Opus and joint qualification files. The final script checks seven search queries against the original Notes runtime using a temporary scripted replay. The comparison files refer to separate working batch directories named `batch` for Opus and `gpt` for GPT.

### Running new trials

Use the pinned environment from the README and the Claude Code build above with a signed-in Claude subscription. Running this command consumes subscription usage and creates six new trials in a fresh directory. The command preserves existing evidence.

```bash
out="$(mktemp -d)/opus"
python demo/undo-the-alder-weight-cut/opus/run.py "$PWD" "$out"
```

Report the full new batch even if the results vary. A numerical qualification is a local check. Implementation review and acceptance remain with the project.
