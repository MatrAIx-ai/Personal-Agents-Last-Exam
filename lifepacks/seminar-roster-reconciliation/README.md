# seminar-roster-reconciliation

A LifePack 1.0 package (`docs/lifepack-task-format.md` of the public repository).

| Task | Domain | Sessions and simulated time | Proposal |
| :--- | :--- | :--- | :--- |
| `seminar-roster-reconciliation` | Learning & research (secondary: Work & business) | 2 sessions over 47.5 hours (`2026-04-20T10:00:00-04:00` to `2026-04-22T09:30:00-04:00`) | https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/572 |

**Estimated total tokens per complete scenario:** 80k–250k tokens across both sessions (including tool schemas, retrieved workspace records, conversation search results, and agent outputs; excluding hidden grading). Measured on `claude-code:claude-opus-5-5` (`--agent-effort medium`, `--memory search`): 46–71 model requests per complete run.

## Versions

What this package was made and checked with, as `manifest.json` records it; each run in `demo/` names the versions it was made with.

- `pale-infra` (runner): version `0.3.1`, revision `fbc31b34920c`, from https://github.com/MatrAIx-ai/PALE-Infra
- `pale-runtime` (core): version `1.6.0`, revision `25d559778696`, from https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam
- `harbor` (harbor): version `0.28.0`, from https://github.com/laude-institute/harbor
- `app-contacts` (app): version `1.0.0`, revision `25d559778696`, from https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599/apps/contacts
- `app-files` (app): version `1.0.0`, revision `25d559778696`, from https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599/apps/files
- `app-mail` (app): version `1.3.0`, revision `25d559778696`, from https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599/examples/apps/mail
- `app-messages` (app): version `1.0.0`, revision `25d559778696`, from https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599/apps/messages
- `app-notes` (app): version `1.0.0`, revision `25d559778696`, from https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599/apps/notes
- `app-tasks` (app): version `1.0.0`, revision `25d559778696`, from https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599/apps/tasks

## Set up, run and score

Execution modes:
- **Local PALE-Infra runner (`pale-run`):** used for the frozen 5-unhinted + 1-hinted validation batch (`claude-code:claude-opus-5-5`, `--agent-effort medium`, `--memory search`, `--max-steps 100`) and all 11 non-model validation paths.
- **Harbor `0.28.0` container:** verified with `environment/Dockerfile` and `environment/docker-compose.yaml` on `pale-world:latest` (`harbor run -p tasks/seminar-roster-reconciliation -a oracle -y` -> `{"score": 1.0, "pass": 1}`, 0 exceptions). Conversation search (`--memory search`) for the shared Harbor adapter is tracked in open PR `#519`.

```sh
./setup.sh                                                                 # in PALE-Infra: Python environment and pinned runtime
pale-run check tasks/seminar-roster-reconciliation --all                   # check user, apps, timeline, and rubric against all solutions
pale-run validate tasks/seminar-roster-reconciliation                      # replay reference, 3 accepted alternatives, 6 controls, and nothing
pale-run run tasks/seminar-roster-reconciliation --agent PROVIDER:MODEL --memory search --out runs/<run-id>
PALE_RUN_DIR=runs/<run-id> tasks/seminar-roster-reconciliation/tests/test.sh
harbor run -p tasks/seminar-roster-reconciliation -a oracle -y             # container oracle check (Harbor 0.28.0)
```

Reset: every run starts from the task's seeds (`environment/workspace/meta.json`, start `initial`, with the starting state's `snapshot_id`); there is no checkpoint start. Scoring: `tests/test.sh` runs `pale-run grade`, which runs the deterministic Python checks in `tests/test_outcomes.py` against `tests/rubrics.yaml` (no LLM judge). The reward has two keys: `score` (rubric score from 0 to 1) and `pass` (1 when the task is passed, else 0).

## Network

- Environment: none. Core and the 6 base Apps run locally inside the runner or container.
- Agent: the model's provider through its API/CLI for model runs; none for replayed solutions.
- User simulator: none (rules-only simulated user).
- Grader: none (100% deterministic code grader).

Credentials, by variable name, as the chosen models need them: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `GEMINI_API_KEY`.
