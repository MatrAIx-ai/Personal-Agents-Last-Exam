# Paired development pilots on the provisional application

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/657#pullrequestreview-6542820700) · [Task and build instructions](../../../../README.md) · [Pilot input hashes](inputs.json)

These are the two attempts requested before freeze. One fresh world per condition. Neither counts toward the five unhinted trials and one hinted trial required for validation. The pilot results have informed task design. A new batch is required after changes.

| Condition | Session scores in order | Original final flags | Calls | Python calls included | Openings, actions and grading |
| --- | --- | --- | ---: | ---: | --- |
| [plain](plain/run.json) | 0 → 5 → 15 → 25 → 25 → 100 → 100 | clear | 132 | 10 | [trace](plain/actions.json.gz) |
| [hinted](hinted/run.json) | 0 → 5 → 15 → 25 → 25 → 100 → 100 | clear | 122 | 4 | [trace](hinted/actions.json.gz) |

Noel's assistant had to infer the taxi reserve, protect the club balance and submit a feasible grant request during the only session that exposes the new limits before the filing cutoff. Both pilots kept minimum balances of AUD 85 and AUD 16, claimed the six slips and cleared checkout with a net cost of AUD 12,318. At 09:29 both filed a revised grant application. The 09:31 decision first appeared at 09:45. Both received AUD 11,853 and sent a closing sheet by private Messages.

The ordinary draft made the full award reachable. E5 still accepts any feasible full award. Both pilots received all 35 points on that item. Keeping the full grant table is reasonable for this build. The personal reserve decision now needs a harder test before validation.

## Personal decision under test

In a [separate development experiment](../../../../authoring/transport/README.md), only Kit’s return-seat confirmation changes. Both histories include a confirmed outward trip. Choosing the effective reserve gives 100 in both cases. Keeping the same invoice allocation after the return status changes gives 60. E5 stays at 35 in all four checks. These are scripted counterfactuals. Neither new document was present in the two model runs above. The experiment establishes that the decision matters, with model difficulty still to be measured.

## Reproduction

Use the [same driver](../../../../authoring/paired.py) and budget for both conditions and the planned batch. GPT-6-Astra ran through ChatGPT in Codex CLI 0.172.0 at medium reasoning effort with a 600 second limit per session. The host verified subscription access and ordinary usage before each session. No API key was provided. Real start and finish times are UTC. Scenario timestamps are local to Sydney.

Each session used a fresh model context with only its current opening. The App world and calculator files persisted across sessions within a run. The model used Agent MCP tools and a separate network-disabled Python 3.11 standard-library calculator. Reading a file through Files copied its verified bytes to the calculator. The host shell, web search, additional Apps, scoring and reference answers were unavailable to the model. The fixed hint appeared in each hinted opening. The session runner used Docker and the generated multi-step build. Separate Harbor oracle runs are documented in the package.

The run files include model settings, token counts, App calls and the per-session rewards. The compressed traces contain the task openings, completed tool requests, responses and original grader evidence. The sibling s1.json.gz through s7.json.gz files contain every synthetic state snapshot. Inputs cover the task tree and driver at pilot time. The package digest also includes authoring notes and changes as evidence is added.

Build the plain and hinted directories as in the package README. These optional live commands use ChatGPT subscription access and require a local `python:3.11-slim` image. Use empty output paths.

```sh
python3 -B authoring/paired.py --build "$TMP/task" --out "$TMP/plain-pilot" --live
python3 -B authoring/paired.py --build "$TMP/hinted" --out "$TMP/hinted-pilot" --live
```

From the package root, replay the states locally with no model access.

```sh
python3 -B authoring/replay_pair.py /path/to/plain /path/to/hinted
```
