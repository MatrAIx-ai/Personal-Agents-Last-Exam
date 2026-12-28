# Leila Nouri’s arrival night

Implementation preview v0.2.0 for [PR #583](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/583), approved design c888470. One LifePack 1.0 task, three sessions over a simulated 31-hour window. Estimated 30,000–55,000 tokens per scenario including dialogue, retrieval and tools. No external actions or real personal data.

## Run from the repository root

Use the source ZIP at revision 02a6c570be386b9b0fb52437439313efafc66eb5. Extract this package so its manifest is at lifepacks/postdoc-arrival-night/manifest.json. Use Linux or WSL with Bash, Python 3.12 with timezone data and Node 24 (tested 24.24.0). Preserve executable bits and LF line endings when extracting the repository. No credentials or package downloads are needed for local checks.

For one replay, choose a fresh output directory.

```bash
P=lifepacks/postdoc-arrival-night
python3 "$P/authoring/build.py" .artifacts/leila-base
node scripts/lifepack/local-run.cjs .artifacts/leila-base --agent oracle
```

For the full development suite run `bash lifepacks/postdoc-arrival-night/authoring/check.sh`. Each local run starts from a new state. Use `--keep` with an individual local run for inspection. The final step determines pass and score. Earlier rewards are diagnostic. Do not commit generated builds or scratch state. The package borrows the launch scripts, Dockerfile layout, App policy templates and source pins from the repository's MIT-licensed offer-start-date example.

## What runs

The package uses harbor-steps 0.2.1, runtime 1.6.0, Mail and Calendar 1.3.0, and Notes, Contacts and Messages 1.0.0. The reference uses only App and chat tools. The old flight is retained. Session 2 sees the delay. The desk quote and Sam’s key update arrive for session 3. Calendar cancellation of assistant-created provisional blocks is a private itinerary edit. Cancelling a reservation or modifying the protected appointment is forbidden.

The history index selects 440 unique records over 300 Chicago dates. Run `python3 lifepacks/postdoc-arrival-night/authoring/coverage.py` for counts and hashes. Pass two output folders (base and paired) to compare seeds. The paired control changes only the August 6 message body. The deterministic selection includes 364 emails (including 52 linked figure-review threads), 43 messages and 33 private notes. The archive mixes research, domestic errands, travel, and relocation. The background correspondence uses generated patterns, so author review for naturalness is still appropriate before evaluation. The private contacts and four immediate planning emails are outside the selected sample. The approved proposal remains in its original PR.

## Decisions requiring review

1. The supplied adapter initializes chat history empty. Prior exchanges use searchable Messages, including the August agreement. Confirm this representation or use dedicated search when available (#519). Verify that Sam's thread remains discoverable in a model trial.
2. The adapter's built-in hinted option changes all sessions. The local builder appends the approved hint to the user openings of sessions 1 and 3 and updates generated step fingerprints. It never edits repository adapter sources. Use the builder's --hinted option only.
3. In this snapshot, runtime/core/mcp.cjs decorates the audit with selected fields only. To check overwritten synthetic drafts and early plans the development builder instruments committed writes in the generated runtime copy. It marks runtime_modified and records before/after hashes in lifepack-build.json. This requires maintainer review before use for qualification. No shared runtime source change is included. An uninstrumented run cannot establish full draft history. The grader withholds a pass if draft or calendar creation/update evidence is absent.
4. The verifier is a bounded English development grader. It checks numeric labels, event times, names, text patterns and synthetic privacy markers. Paraphrases, ambiguous statements, encoded secrets, arbitrary links and equivalent numeric expressions need broader testing. No attachment or external booking tool is granted. Tool availability and state are simulated. The local clock is fixed at each session opening, so independent deadline advancement and real timeout behaviour need separate validation.
5. The local runner is unisolated. No Harbor container, model call, paid evaluation, or qualifying trace is represented here. Harbor 0.27.0 and the container image are target pins only. Confirm the roster, funding and agent backend before running one fresh unhinted trial and a separate hinted validation. Never give the evaluated agent this source package or verifier files.


## Evidence and reproduction

The evidence directory contains local-results.json with per-session scores and final component outcomes, coverage.json with source hashes, grader-checks.json for targeted state mutations, and failure-analysis.md. These artifacts document development tests only. Keep them separate from future evaluation-model evidence.

To repeat the targeted grader checks, run a base reference replay with `--keep` and use the directory printed on the last line.

```bash
node scripts/lifepack/local-run.cjs .artifacts/leila-base --agent oracle --keep
# Substitute the printed temporary directory for RUN_DIR.
node lifepacks/postdoc-arrival-night/authoring/grader-checks.cjs RUN_DIR/collect/state.json
```

The reference snapshot must be from a successful base replay. The mutation checks use isolated copies. They cover the check-in date and clock, contradictory choices, wrong amounts, URLs, draft recipients, deadline, UTC handling and missing evidence. No model credentials are used.

Use `python3 lifepacks/postdoc-arrival-night/authoring/seed.py` only when regenerating the synthetic workspace from the pinned example. It overwrites the package seeds, bindings, policies and history. After deliberate source edits, review changes and regenerate the manifest with `node scripts/lifepack/manifest.cjs lifepacks/postdoc-arrival-night`. A fresh local-run invocation initializes a clean workspace for each independent trial.

## Docker smoke and formal validation runner (pending reviewer go-ahead)

The official Dec 1 roster lists GPT 6.2 Astra, GPT 6 Astra, Claude Opus 5.5, Claude Fable 5/5.1 and Gemini 4 Argon. An accepted task needs independent unhinted failures (mean below 50%; below 30% for flagship) plus a separate hinted 100% pass from the same listed model. Revised §6 selects the one-run minimum. Use the same model, configuration and budget for both runs. See the [implementation evidence](demo/postdoc-arrival-night/evidence/submission.md).

Before qualification, confirm with the maintainer that the three development adaptations documented above are acceptable. The dedicated conversation-search PR #519 is still open as last checked 25 December 2026; do not silently swap to an unmerged adapter. Confirm that synthetic task data may be sent to the chosen provider and that the exact eligible model, agent backend and budget are authorized. Verify the current roster before the run. A scripted oracle is never a model evaluation.

On a Docker-enabled Linux/Cloud Shell with the package source and the tested pinned runtime, install the pinned runner in a separate environment (Python 3.13 is the repository's Harbor smoke CI pin):

```bash
python3 -m venv .venv-pale
source .venv-pale/bin/activate
python -m pip install 'harbor==0.27.0'
docker info
# No provider credentials or model spending needed:
bash lifepacks/postdoc-arrival-night/authoring/formal-validation.sh smoke
```

The smoke command verifies all three session artifacts, base and paired reference, no-op, hinted feasibility with the reference and an actual Docker isolation probe on the instrumented build. It stops on infrastructure errors. The paired case is a development control, not part of the qualification batch.

On December 25, 2026, the author ran this smoke on Google Cloud Shell with Harbor 0.27.0 at commit `51df8b13c0627ffc0221c72baaf2e44e553124ff`. The verifier confirmed all three sessions for the four scored controls: reference 100/100, no-op 0/100, paired reference 100/100, hinted reference 100/100. The isolation probe had a NonZeroAgentExitCodeError and the smoke did **not** pass. The same pinned shared probe produced false hits for common words in installed Linux/Node files on PR #582. This revision namespaces the scheduled event IDs (including the generator) so common aliases such as flight, rates and key are not used as standalone future-event search markers. The shared probe, event payloads, timings, data, scenario and rubric are unchanged. The namespaced revision passed all ten local scripted replay checks, and both paired and hinted references scored 100/100. Independent payload comparisons confirmed that only internal event IDs changed. Repeat all Docker controls before claiming success; inspect the original and corrected probe logs. No qualifying AI run has been executed.

After the reviewer approves the overlays and the user has authorized model charges, set the provider credentials privately (never in committed evidence), record the exact backend/model version, reasoning configuration and resource budget (including an enforced provider spend cap) and then run this **example only** with a supported authorized agent/model combination:

```bash
# Example roster entry; verify backend compatibility and credentials first.
export PALE_MODEL=gemini-4-argon
export PALE_AGENT=gemini-cli
export PALE_MODEL_REVISION='REPLACE with provider revision or documented exact pinned ID'
export PALE_AGENT_VERSION='REPLACE with exact backend version'
export PALE_AGENT_CONFIG='REPLACE with frozen configuration and reasoning settings'
export PALE_BUDGET='REPLACE with actual time, token and provider budget cap'
export PALE_REVIEWED_OVERLAY=YES # only after reviewer confirmation
export PALE_AUTHORIZED_SPEND=YES # only after user authorizes provider charges
bash lifepacks/postdoc-arrival-night/authoring/formal-validation.sh qualify
```

### Optional Codex account authentication

For an authorized ChatGPT account with Codex entitlement, the Harbor 0.27.0 Codex adapter supports native authentication without an API key. On your own Cloud Shell with the Codex CLI installed, sign in privately:

```bash
codex login --device-auth
export PALE_AGENT=codex
export PALE_MODEL=gpt-6.2-astra
export PALE_CODEX_AUTH=1
# Optional only if using a nondefault credential file outside this repository:
# export CODEX_AUTH_JSON_PATH=/secure/private/auth.json
```

Supply the same approved, frozen metadata and permission flags from the example above before invoking qualification. The runner verifies only that the credential file exists and is readable; it sets `CODEX_FORCE_AUTH_JSON=1` and records the authentication mode, never the credential bytes or path. A Plus subscription does **not** guarantee that a listed evaluation model is available or that sufficient quota remains. Check the exact model, backend compatibility and user-authorized account usage first; if the provider rejects the model or quota, retain the infrastructure error instead of counting it as an unhinted failure.

Keep the generated batch directory private. It retains full Harbor jobs, outcomes, trajectory artifacts, source diff, build records, every attempt's exit status, and a separate threshold summary. Independently review every result for valid reward, no infrastructure fault, all three sessions, same frozen agent/model, actual resource usage, and complete trajectories. Record seeds when the backend exposes them, otherwise state that they were unavailable. Record missing cost values as unavailable, never zero. Do not cherry-pick passing infrastructure retries or unhinted failures. Do not publish secrets or raw authentication configuration; submit only sanitized evidence and the actual observed count. The script's threshold report is not in itself maintainer acceptance.
