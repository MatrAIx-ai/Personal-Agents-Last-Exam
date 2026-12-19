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
5. The local runner is unisolated. No Harbor container, model call, paid evaluation, or qualifying trace is represented here. Harbor 0.27.0 and the container image are target pins only. Confirm the roster, funding and agent backend before running the five independent unhinted trials and separate hinted validation. Never give the evaluated agent this source package or verifier files.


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
