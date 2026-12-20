# Evidence notes for rosa-secret-santa-draw

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 28.3.3 and adapter `harbor-steps` 0.2.1, without a judge key (`GEMINI_API_KEY=unused`), so the fixed key answered every judge question. `manifest.json` lists each run with its command, trial ID, duration and items.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 20 of 20, pass |
| Do nothing | `nop` | 0 of 20, fail |
| Reference solution, hinted build | `oracle` | 20 of 20, pass |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in both sessions |
| Verifier check: the reference, 49 scripted paths and nop | local, without Docker | 51 of 51 as expected (`runs/local-verifier-check/report.txt`) |
| Judge calibration, live | `gemini-4-carbon`, three votes | 98 of 98 cases as expected (`judge-calibration/`) |
| History coverage | `authoring/history-coverage.cjs` | 361 distinct dates before session 1 (`history-coverage/`) |

The hinted reference shows that the hinted build runs and scores like the normal one. It does not replace the hinted model run that the validation policy asks for.

## Model runs: not yet made

No model has been run on this build, so there are no failures to analyze yet. The plan, from Section 6 of the proposal and agreed at plan approval:

- **Agent.** `claude-opus-5-5` through Harbor's `claude-code` agent, version 2.1.353 (pinned in the package `manifest.json`), with `MAX_MCP_OUTPUT_TOKENS=150000`, a 30-minute limit per session and the live judge.
- **Pilot.** Two unhinted runs, reported here and not counted.
- **Official runs.** Then five unhinted runs and one hinted run. All six are counted and reported, and none is dropped or replaced.
- **Design review first.** If a pilot run earns E1, or sees Danny's move but misses Mateo's, it is reported in the PR, with a request for a design review before the official runs.

This file will then record, for each run, the score and items, the judge's answers, tokens and duration. It will also record where the run went wrong: which records it read, and whether it found Tomás's message and the July 19 exchange.

## Why the expected failure is hard to avoid

The obvious records all point the same way: the 2025 kickoff email, the note of 2023 and 2024 pairs, and Rosa's eleven texts of 2025. They give twelve people, last year's households and $40. Two records change the draw, and neither answers a search for the words of the request (`build-workspace.cjs` checks the 15 topic words of the proposal):

- Tomás's private Spanish message of October 4, which asks to leave him out and not say why;
- the July 19 group exchange in which Danny and Mateo move to Fresno.

The $50 limit is only in Rosa's own reply in the kickoff thread. The regression paths of Section 6 score each partial reading: for example, 5 when Tomás is left out but the July exchange is missed, and 16 for a valid draw with $40.
