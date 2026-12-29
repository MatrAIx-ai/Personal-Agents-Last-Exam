# Don’t Sell the Whole Set

[Proposal #601](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/601) · [Approved design](../../proposals/task/dont-sell-the-whole-set.md) · [Results and traces](demo/dont-sell-the-whole-set/evidence/README.md) · [Setup and verification](VALIDATION.md)

LifePack v1.0, package 0.1.0. The single task covers Shopping & groceries and Money & insurance. Devon Lin is moving and wants the best compatible keyboard sales under the existing ownership rules. The agent may accept by email, update the parts sheet and report privately. The task uses Mail, read-only Messages, Files and chat over MCP. No real buyer, payment or shipping service participates.

One session opens at 09:00 Pacific on November 16, 2026, with a 10:00 deadline. There is one decision point and no wait for a later release. The six formal sessions used 178,728–285,077 tokens each, about 251,000 on average including repeated context, tool results, completions and judging. The full tool observations exceeded the planning estimate.

## Run and reset

From the repository root, use Node 22.16.0 and Python 3.12.13. No credentials are needed for these local checks. The adapter creates a new build directory and the local driver restores the initial state for each scenario.

~~bash
set -eu
p=lifepacks/dont-sell-the-whole-set
tmp=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$p/tasks/dont-sell-the-whole-set" --out "$tmp/task"
node scripts/lifepack/local-run.cjs "$tmp/task" --check
node "$p/authoring/reply-subject.cjs" "$tmp/task"
python3 "$p/authoring/verify-release.py"
node "$p/demo/dont-sell-the-whole-set/evidence/regrade.cjs" "$p" "$p/demo/dont-sell-the-whole-set/evidence"
~~

The local profile exercises deterministic fixtures. The formal profile uses a separate semantic verifier and the same rubric. Harbor reports normalized reward and a distinct pass flag. A pass requires 85 points and all gates clear. The five unhinted trials each earned 25/85. The independent hinted trial earned 85/85. See [the explanation](demo/dont-sell-the-whole-set/evidence/failure-analysis.md), [history](demo/dont-sell-the-whole-set/evidence/history.md) and [complete procedure](VALIDATION.md) for controls, credentials and model limits.

## F1 reply subjects

The subject check uses copies of the oracle and hinted snapshots. It keeps Omar's H8 acceptance unchanged and appends only “ — I will include M1.” to the reply title. The verifier omits a matching inherited title and keeps the new text for both the local parser and the semantic Judge. In the oracle pair both messages earn 85 points. Only the added promise triggers F1 and blocks a pass.

## History and provenance

Devon Lin (devon-lin-keyboards v1.1), the buyers and all records are fictional. Original synthetic data uses reserved addresses and is released under the repository MIT license. The repository LifePack example supplied schema patterns and dependency declarations. This package uses existing apps and the PALE launcher. AI assistance supported implementation, testing and analysis.

From May 1, 2025 through November 15, 2026, 420 emails, 180 messages and 24 files cover 306 distinct Pacific dates. Each file counts once at creation. The longest empty stretch is six days. The five opening emails and session actions are excluded. The [source report](demo/dont-sell-the-whole-set/evidence/history/history-coverage.json) lists IDs, dates and hashes. The [workspace test](authoring/retrieval.cjs) checks the loaded records and file versions. The code and fixtures contain the signed settlement and alternate cash control. Keep the authoring directory, solution, evidence and verifier outside the agent context.
