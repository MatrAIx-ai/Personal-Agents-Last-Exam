# `kieran-studio-freeze` (LifePack 1.0)

- **Task ID:** `kieran-studio-freeze`
- **Primary domain:** `Fitness & wellbeing`
- **Proposal:** [proposals/task/kieran-studio-freeze.md](../../proposals/task/kieran-studio-freeze.md)
- **Package version:** `0.5.0`
- **Sessions:** 2 (both user-opened; fresh conversation per session carrying untouched App state plus three mid-task events)
- **Simulated span:** `2027-02-18T09:00:00-08:00` to `2027-02-22T12:00:00-08:00` (`America/Los_Angeles`; 4 days 3 hours across s1, mid-task events, s2, and billing cutoff)
- **Historical span:** `2025-07-01` to `2027-02-17` (**429 distinct dates**; verified by `audit_task.py`)
- **Estimated total tokens:** ~474k input (incl. cache) / ~6.4k output per 2-session bare-tool rollout (measured across 24 frozen `v0.5.0` `PALE-Infra` runs; scope includes system prompt, tool schemas, dialogue, tool outputs, and model output).
- **Apps (6):** `mail` (r/w, with `cedarline-agreement.txt` attachment via `mail.attachment.get`), `tasks` (r/w), `calendar` (r), `contacts` (r), `notes` (r), `messages` (r).
- **Verifier:** `tests/test_outcomes.cjs` (Node.js, invoked by `tests/test.sh`), 20-point deterministic rubric (`pass >= 17`, `no_forbidden: true`).

## Rebuild & Counterfactual Modes

From the repository root:

```sh
node lifepacks/kieran-studio-freeze/authoring/build-workspace.cjs --mode primary
node lifepacks/kieran-studio-freeze/authoring/build-workspace.cjs --mode control-no-move --task-dir /tmp/ksf-cf1
node lifepacks/kieran-studio-freeze/authoring/build-workspace.cjs --mode control-no-extension --task-dir /tmp/ksf-cf2
node lifepacks/kieran-studio-freeze/authoring/check-sentences.cjs
node scripts/lifepack/manifest.cjs lifepacks/kieran-studio-freeze --check
```

## Local & Harbor Verification

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/kieran-studio-freeze/tasks/kieran-studio-freeze --out .artifacts/lifepack/kieran-studio-freeze --force
node scripts/lifepack/to-harbor.cjs lifepacks/kieran-studio-freeze/tasks/kieran-studio-freeze --out .artifacts/lifepack/kieran-studio-freeze.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/kieran-studio-freeze/tasks/kieran-studio-freeze --out .artifacts/lifepack/kieran-studio-freeze.probe --probe --force

node scripts/lifepack/local-run.cjs .artifacts/lifepack/kieran-studio-freeze --check
harbor run -p .artifacts/lifepack/kieran-studio-freeze -a oracle
harbor run -p .artifacts/lifepack/kieran-studio-freeze.probe -a oracle
```

No credentials are required for local or Harbor oracle/probe verification. Model rollouts use Vertex AI ADC (`GOOGLE_APPLICATION_CREDENTIALS` / `gcloud auth application-default`) or `OPENAI_API_KEY` + `OPENAI_BASE_URL` for OpenAI-compatible endpoints.
