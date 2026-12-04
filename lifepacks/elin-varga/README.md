# elin-varga (LifePack 1.0)

Task package for [PR #77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77), *Screen papers for a review when past decisions fit two different criteria*.

**Work in progress.** The records, the user script, the reference solution and a first version of the grader are in place, and the reference solution runs through Harbor. Elin's reply rules are checked against the sample messages in `authoring/reply-corpus.cjs`, and the grader against the wordings in `authoring/grader-cases.cjs` and the scripted paths in each task's `solution/variants.json`. No model has been run yet, so neither has been tried on real transcripts.

The package holds one task in two matched variants, `elin-screen-review-papers-a` and `elin-screen-review-papers-b`. They differ only in Elin's answer about one paper and in what follows from it.

Elin's library is a fixture built on the **Notes** and **Files** Apps on `main`. It stands in for the Research Library proposed in [#4](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/4), as agreed in PR #77.

Everything under `tasks/` is written by `authoring/build.cjs` from `authoring/story.cjs`, `authoring/papers.cjs`, `authoring/background.cjs` and `authoring/templates/`. Edit those, then run, from the repository root:

```sh
node lifepacks/elin-varga/authoring/build.cjs            # write both task folders
node scripts/lifepack/manifest.cjs lifepacks/elin-varga  # refresh the file hashes
node lifepacks/elin-varga/authoring/check.cjs            # check the package against the approved proposal
```
