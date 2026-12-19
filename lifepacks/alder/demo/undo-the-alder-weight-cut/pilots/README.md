# GPT-6.2 Astra pilots · December 19, 2026

Both pilots earned 10/10 and passed F1. **The difficulty criteria were not met.** See the [qualification comparison](../evidence/pilot-qualification.json) and the [trace analysis](../evidence/failure-analysis.md). No frozen validation batch has been run.

## Recheck without a model

Use the package README to set up the pinned PALE-Infra checkout. Run the following from the package root with its runner on PATH. This copies the two records to a temporary directory, checks their digests, verifies both audits, reruns both graders and compares the official qualification output. An exit code of 1 from the underlying qualification command is expected for this particular result.

```bash
python demo/undo-the-alder-weight-cut/pilots/verify.py
```

## Scope and setup

The contributor chose `gpt-6.2-astra` in place of the originally proposed Claude target. The [December 1 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam#evaluation-models) lists it. At the time of the check, the README Git blob was `ed6d8b43c218902440bad2bd346757f90469a22d`. The change is confined to the evaluated model, harness and associated budget. No task file changed from the preceding 0.1.1 package.

- Both pilots ran locally on macOS arm64, through PALE-Infra 0.3.3 and the Codex CLI app server over stdio, authenticated via an existing ChatGPT login. The earlier Docker and Harbor checks were scripted. These two interactive model trials used the host runner.
- [codex_pale.py](codex_pale.py) implements the [PALE external harness protocol](https://github.com/MatrAIx-ai/PALE-Infra/blob/1a9b56f9d8eb6fa195de91f82985fedfaf210405/docs/agent-interface.md) with Python 3.11+. Version 0.1.0 of the adapter used `codex-cli 0.178.0-alpha.5`. The CLI thread reported `gpt-6.2-astra`. No finer server snapshot ID was available. The adapter rejects model rerouting or a different authentication method.
- The CLI gets the runner's standard prompt and a short interface instruction, in a fresh ephemeral thread per turn. The adapter exposes PALE's tools as dynamic calls. Every such call is forwarded unmodified to the PALE MCP bridge. Local shell, web search, app and plugin integrations are disabled for the model. The adapter checks for additional active MCP tools and resources. Preflight checks used a generic test notebook, never the packing task.
- The two trials have equal task and rubric hashes, runner configuration and provider ID. Each started from the same untouched Friday seed. Full memory carries the prior session. The model supplies request IDs and expected versions. The runner seed is 61601 for both runs. It controls the simulation, with no promise of deterministic model output.
- The model used medium reasoning. Limits were 30 tool calls per turn, 60 per run, 32,000 reported output tokens per run, and zero harness retries. Run-wide budgets are checked at turn boundaries. Neither run exhausted a budget. The simulator is rules-only, and grading is in Python.
- The only intentional treatment difference was `--hint`. The hint was inserted immediately before Fit in the second trial only. Case ownership was corrected at Pack in both. The earlier ungraded Claude authentication failure is preserved separately and excluded from the GPT comparison. Its original budget wrapper is included for review only.
- The cost field is null. These trials used ChatGPT subscription capacity. The API-key billing route was disabled. A dollar charge cannot be inferred from token counts alone. The CLI reports total input including cached tokens. For PALE's separate fields, the adapter subtracts cached input and records that category separately. The original totals are preserved in the usage entries in each model trace.

## Repeat with live subscription usage

These commands consume model quota. The user must have Codex CLI authenticated via ChatGPT and access to the listed model. Confirm the CLI version before comparing runs. Use the PALE-Infra environment set up in the package README. The helper does not install software, persist a login or launch an alternative model.

```bash
export PALE_ALDER_PACKAGE="$PWD"
pilot=demo/undo-the-alder-weight-cut/pilots
out="$(mktemp -d)"
PALE_PILOT_OUT="$out/plain" "$pilot/run-pilot.sh" plain
PALE_PILOT_OUT="$out/hinted" "$pilot/run-pilot.sh" hinted
```

The app-server protocol is version-sensitive. The optional [bridge test](smoke_bridge.py) exercises read and write calls on a temporary toy tool server, using the PALE-Infra Python with its runner and user simulator on PYTHONPATH. It consumes a separate model turn. Published outcomes are from the original paired trials only.
