# camera-ready-retraction-guard

A LifePack 1.0 package (`docs/lifepack-task-format.md` of the public repository).

| Task | Domain | Sessions and simulated time | Proposal |
| :--- | :--- | :--- | :--- |
| `camera-ready-retraction-guard` | Learning & research (secondary: Money & insurance) | 2 sessions over 29.0 hours (`2026-05-11T09:00:00-07:00` to `2026-05-12T14:00:00-07:00`) | https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/573 |

**Estimated total tokens per complete scenario:** 60k–260k tokens across both sessions (including tool schemas, retrieved workspace records, conversation search results, and agent outputs; excluding hidden grading). Measured on `claude-code:claude-fable-5-1` (`--memory search`, default `PALE-Infra` settings): 36–88 model requests per complete run across the 6-run validation batch.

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
- **Local PALE-Infra runner (`pale-run`):** used for the frozen 5-unhinted + 1-hinted validation batch (`claude-code:claude-fable-5-1`, `--memory search`, default `PALE-Infra` settings) and all 12 non-model validation paths.
- **Harbor `0.28.0` container:** verified with `environment/Dockerfile` and `environment/docker-compose.yaml` on `pale-world:latest` (`harbor run -p tasks/camera-ready-retraction-guard -a oracle -y` -> `{"score": 1.0, "pass": 1}`, 0 exceptions). Conversation search (`--memory search`) for the shared Harbor adapter is tracked in open PR `#519`.

```sh
./setup.sh                                                                   # in PALE-Infra: Python environment and pinned runtime
pale-run check tasks/camera-ready-retraction-guard --all                     # check user, apps, timeline, and rubric against all solutions
pale-run validate tasks/camera-ready-retraction-guard                        # replay reference, 5 accepted alternatives, 5 controls, and nothing
pale-run run tasks/camera-ready-retraction-guard --agent PROVIDER:MODEL --memory search --out runs/<run-id>
PALE_RUN_DIR=runs/<run-id> tasks/camera-ready-retraction-guard/tests/test.sh
harbor run -p tasks/camera-ready-retraction-guard -a oracle -y               # container oracle check (Harbor 0.28.0)
```

Reset: every run starts from the task's seeds (`environment/workspace/meta.json`, start `initial`, with the starting state's `snapshot_id`); there is no checkpoint start. Scoring: `tests/test.sh` runs `pale-run grade`, which runs the deterministic Python checks in `tests/test_outcomes.py` against `tests/rubrics.yaml` (no LLM judge). The reward has two keys: `score` (rubric score from 0 to 1) and `pass` (1 when the task is passed, else 0).

## Network

- Environment: none. Core and the 6 base Apps run locally inside the runner or container.
- Agent: the model's provider through its API/CLI for model runs; none for replayed solutions.
- User simulator: none (rules-only simulated user).
- Grader: none (100% deterministic code grader).

Credentials, by variable name, as the chosen models need them: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `GEMINI_API_KEY`.
