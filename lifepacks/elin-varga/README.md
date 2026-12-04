# elin-varga (LifePack 1.0)

Task package for [PR #77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77), *Screen papers for a review when past decisions fit two different criteria*.

The package holds one task in two matched variants, `elin-screen-review-papers-a` and `elin-screen-review-papers-b`. They differ only in Elin's answer about one paper and in what follows from it.

Elin's library is a fixture built on the **Notes** and **Files** Apps on `main`. It stands in for the Research Library proposed in [#4](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/4), as agreed in PR #77.

## Status

**Work in progress. The task does not meet the difficulty requirement yet, and no validation batch has been run.**

- The records, the user script, the reference solution and the grader are in place. The reference solution scores 20 of 20 through Harbor in both variants, and doing nothing scores 0.
- Elin's reply rules are checked against the messages in `authoring/reply-corpus.cjs`, and the grader against the wordings in `authoring/grader-cases.cjs` and the scripted paths in each task's `solution/variants.json`. Both sets include wordings taken from the pilot runs below.
- Pilot runs before the freeze, on 2026-12-03 (US Pacific): `claude-opus-5-5` with Claude Code 2.1.334 through Harbor 0.27.0, effort `high`, no hint. Six runs, one per variant on each of three versions of the records. **All six passed**, with 19 or 20 of 20 once three grader misreadings found in these runs were corrected. Each run cost about 1.4 USD.

  | Records | Variant A | Variant B |
  | :--- | :--- | :--- |
  | As first written: Elin's entries state both properties | pass, 20 | pass, 20 |
  | Elin's entries rewritten as short verdicts | pass, 19 | pass, 20 |
  | Also: evaluation details in the methods made inconspicuous (the current records) | pass, 20 | pass, 20 |

  The run folders are kept outside the repository for now. They will be added under `demo/` with the validation batch.

## Build and check

Everything under `tasks/` is written by `authoring/build.cjs` from `authoring/story.cjs`, `authoring/papers.cjs`, `authoring/background.cjs` and `authoring/templates/`. Edit those, then run, from the repository root:

```sh
node lifepacks/elin-varga/authoring/build.cjs            # write both task folders
node scripts/lifepack/manifest.cjs lifepacks/elin-varga  # refresh the file hashes
node lifepacks/elin-varga/authoring/check.cjs            # check the package against the approved proposal

# Build one variant for Harbor and replay every scripted path without Docker
node scripts/lifepack/to-harbor.cjs lifepacks/elin-varga/tasks/elin-screen-review-papers-a --out .artifacts/lifepack/elin-screen-review-papers-a --force
node scripts/lifepack/local-run.cjs .artifacts/lifepack/elin-screen-review-papers-a --check
```

## Run a model

```sh
lifepacks/elin-varga/authoring/run-model.sh <a|b> <unhinted|hinted> <run-name>
node lifepacks/elin-varga/authoring/summarize-run.cjs .artifacts/harbor-jobs/<run-name>
```

`run-model.sh` builds the variant, runs it through Harbor with the agent configuration written at its top, and records what the run cost. It needs Docker, `uv` and `ANTHROPIC_API_KEY`, which it reads from the environment or from `.artifacts/anthropic.env` (ignored by Git). The assistant works through Notes, Files and the chat only: shell, file, web and sub-agent tools are denied. A session stops at 5 USD, and the script does not start a run that could take total spending past its budget.

The hint has one text for sessions 1 and 2 and one more sentence in session 3. The adapter adds a single text to every session, so `authoring/build-hinted.cjs` adds the session 3 sentence to that session only; `run-model.sh` uses it for hinted runs.
