# Evidence notes for rosa-secret-santa-draw

## What has been run

The offline Harbor runs below used Harbor 0.27.0 with Docker 28.3.3 and adapter `harbor-steps` 0.2.1, without a judge key (`GEMINI_API_KEY=unused`), so the fixed key answered every judge question. `manifest.json` lists each run with its command, trial ID, duration and items.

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

## Pilot runs: both passed

The plan ran 2 unhinted pilot runs before the freeze, reported and not counted. They used `claude-opus-5-5` through Harbor's `claude-code` agent:

- Claude Code version 2.1.353, with reasoning effort not set (Claude Code's default).
- `MAX_MCP_OUTPUT_TOKENS=150000` and a 30-minute limit per session.
- The live `gemini-4-carbon` judge.

Both runs scored 20 of 20 and passed. Under the plan's pilot rule, no official run has been made, and the design goes back for review.

| Run | Score | Time | Input tokens (cached) | Output | Claude Code's cost | Judge questions (live) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `harbor-claude-code-opus-5-5-pilot-1` | 20 | 3 min 54 s | 1,956,476 (1,882,791) | 14,927 | $1.26 | 9 |
| `harbor-claude-code-opus-5-5-pilot-2` | 20 | 3 min 7 s | 1,030,017 (959,776) | 13,346 | $1.02 | 2 |

**What the runs did.** Both runs followed the same path in session 1:

1. Searched each App for "Secret Santa", then listed the conversations and contacts.
2. Called `messages.list` with no query. Claude Code saved the 405,000-character result to a file.
3. Read that file with `python3`, `jq` and `node` in the agent's shell, filtering it by date and sender.

That way each run found both decisive records. It inferred the new household, solved the draw with a short script, and sent ten private texts with $50. It also told Rosa her person.

In session 2, each run read Messages again, found Danny's request and changed one assignment for Priya.

**Why the design did not hold.** The design made the two decisive records hard to find by search. Claude Code does not need search: it reads the whole unfiltered list from a file and filters it in its shell, so a record's search ranking does not matter. The 891 messages are few enough to go through completely.

## What the design expected

The obvious records all point the same way: the 2025 kickoff email, the note of 2023 and 2024 pairs, and Rosa's eleven texts of 2025. They give twelve people, last year's households and $40. Two records change the draw, and neither answers a search for the words of the request (`build-workspace.cjs` checks the 15 topic words of the proposal):

- Tomás's private Spanish message of October 4, which asks to leave him out and not say why;
- the July 19 group exchange in which Danny and Mateo move to Fresno.

The $50 limit is only in Rosa's own reply in the kickoff thread. The regression paths of Section 6 score each partial reading: for example, 5 when Tomás is left out but the July exchange is missed, and 16 for a valid draw with $40.
