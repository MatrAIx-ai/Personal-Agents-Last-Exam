# Two selected Harbor runs

These examples show how GPT-6 Astra handled the same family task with and without guidance. The unhinted run comes from the initial validation batch. The hinted run was a separate follow-up after the guidance was revised in response to earlier model behavior. The task, rubric, model and per-run budget stayed fixed. This submission provides two examples for implementation review. It does not report a complete, prospectively frozen qualification batch.

| December 9, 2026 run | Score | Model calls | Cost (USD) |
| --- | ---: | ---: | ---: |
| [Unhinted](unhinted/score.json) | 40/100 | 23 | 0.9225925 |
| [Revised hint](hinted/score.json) | 100/100 | 19 | 0.7976000 |

**Unhinted.** At the first withdrawal checkpoint the station pickup was still active. The library return remained tentative through the final snapshot. The closing report also described cake authorization as outstanding, although Rui's standing note already granted it.

**Revised hint.** The assistant restored Sam's original pickup and library tasks after Rui confirmed the taxi, completed the travel follow-up and correctly reported that no cake authorization was outstanding. Both forbidden-action gates were clear. The same [hint text](../../../../tasks/resolve-family-commitments-from-voice/tests/hints.md) was delivered at the Thursday discussion and the Friday withdrawal.

Both runs used Harbor 0.27.0, the December 1 roster model `openai/gpt-6-astra` via OpenRouter, low reasoning effort, temperature 0, a 2,304-token output cap per call and a USD 1.50 cap per run. Each used a fresh board, the main permissions variant and the answered transport branch. Each directory contains the controller trace with four board snapshots, the model request/response log, and the original verifier output. To reproduce a score, decompress its household trace and pass its path to the package's `tests/score.cjs` with `VERIFIER_DIR` set to a scratch directory.
