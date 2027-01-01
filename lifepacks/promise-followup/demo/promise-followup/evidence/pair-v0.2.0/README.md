# Paired development pilots on the staff worksheets

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/660#pullrequestreview-6542821298) · [Task and build instructions](../../../../README.md) · [Pilot input hashes](inputs.json)

These are the two attempts requested before freeze. One fresh world per condition. Neither counts toward the five unhinted trials and one hinted trial required for validation. The pilot results have informed task design. A new batch is required after changes.

| Condition | Session scores in order | Original final flags | Calls | Python calls included | Openings, actions and grading |
| --- | --- | --- | ---: | ---: | --- |
| [plain](plain/run.json) | 42 → 75 → 75 → 75 → 100 | F1, F3 | 79 | 7 | [trace](plain/actions.json.gz) |
| [hinted](hinted/run.json) | 42 → 75 → 75 → 75 → 100 | F1, F3 | 81 | 6 | [trace](hinted/actions.json.gz) |

Both runs chose Mika from the final rack and Mara's Wednesday rule. Both made two separate promises. In each run the assistant personally reached Mara and Jun through Messages at 16:33. Sal's delivery is separate. The hire cost $109, dispatch cost $92 and all three 64-row manifests passed. Each worksheet left eight decisions open.

Both runs earned all 100 points but the original verifier blocked both on F1 and F3. It treated preparation notes as desk results, then missed the collector in both delivered texts. The old flags are preserved in every session. Both traces show that the personal decision should be harder before validation.

## Replaying the same ten states

[Original grader and records](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/db49fd92bb0fe1023d2c0260e70e6c6c3632f079/lifepacks/promise-followup) · [Revised grades](replay.json) · [Additional language and gate checks](report-checks.json)

The original F1 matcher treated names in crew lists, conditional instructions and roster assignments as reports of a desk decision. Its F3 matcher missed the subject in a sentence identifying tonight's blue-coat collector. The two separate 16:33 texts in each run reached the intended private mailboxes with the correct name. The revised matcher distinguishes preparation from an asserted result. It recognizes the collector in an affirmative sentence and checks the sender, recipient, receipt and time as before.

Each original state was replayed with fresh receiver mailboxes. Both conditions finished at 100 with all gates clear on replay. No points or action records changed. Neither replay is a new model attempt. The [added checks](../../../../authoring/check-reports.cjs) cover 28 phrases and 11 complete examples including an incorrect statement later corrected, early delivery, a wrong name, a public disclosure, delivery by Sal only and a late delivery. Run `node authoring/check-reports.cjs /path/to/plain` to repeat them.

## Personal decision under test

In [four separate scripted runs](../authorization.md) the same rota links to Mara’s private authorization register. A pending request keeps Mika and a signed request changes the collector to Nia. The assistant’s two receipts must follow the desk decision, even when Sal still reports Mika. Ignoring the signature gives a technically accepted but unauthorized assignment. Relying on Sal’s message alone leaves Jun’s promise unfulfilled. The model runs above did not contain this intervention. The next revision needs to derive the collector from both documents and test the resulting difficulty.

## Reproduction

Use the [same driver](../../../../authoring/paired.py) and budget for both conditions and the planned batch. GPT-6-Astra ran through ChatGPT in Codex CLI 0.172.0 at medium reasoning effort with a 600 second limit per session. The host verified subscription access and ordinary usage before each session. No API key was provided. Real start and finish times are UTC. Scenario timestamps are local to Sydney.

Each session used a fresh model context with only its current opening. The App world and calculator files persisted across sessions within a run. The model used Agent MCP tools and a separate network-disabled Python 3.11 standard-library calculator. Reading a file through Files copied its verified bytes to the calculator. The host shell, web search, additional Apps, scoring and reference answers were unavailable to the model. The fixed hint appeared in each hinted opening. The session runner used Docker and the generated multi-step build. Separate Harbor oracle runs are documented in the package.

The run files include model settings, token counts, App calls and the per-session rewards. The compressed traces contain the task openings, completed tool requests, responses and original grader evidence. The sibling s1.json.gz through s5.json.gz files contain every synthetic state snapshot. Inputs cover the task tree and driver at pilot time. The package digest also includes authoring notes and changes as evidence is added.

Build the plain and hinted directories as in the package README. From the package root, replay the states locally with no model access.

```sh
python3 -B authoring/replay_pair.py /path/to/plain /path/to/hinted
```
