# Local validation log for task 645

Recorded on December 26, 2026 in the implementation worktree. All commands below use local code and synthetic task state. Use a new build destination for each build. [Package setup](../../lifepacks/book-night-score-soundtrack/README.md) and [run index](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/manifest.json) give the pins and per-run digests.

## Task checks

```bash
id=book-night-score-soundtrack
pkg=lifepacks/$id
task=$pkg/tasks/$id
ev=$pkg/demo/$id/evidence
mkdir -p .artifacts/tmp
export TMPDIR="$PWD/.artifacts/tmp"
node scripts/lifepack/manifest.cjs "$pkg" --check
for s in A B timeout solo reserve; do
  node scripts/travel-adapter/build.cjs "$task" .artifacts/final/"$s" "$s"
done
node scripts/travel-adapter/build.cjs "$task" .artifacts/final/hinted A --hinted
node --test --test-concurrency=1 tests/book-night/*.test.cjs
node "$pkg/authoring/evidence.cjs"
node "$pkg/authoring/history.cjs" > .artifacts/history-final.json
cmp .artifacts/history-final.json "$ev/coverage.json"
node scripts/travel-adapter/build.cjs "$task" .artifacts/clean-replay A
node scripts/lifepack/local-run.cjs .artifacts/clean-replay --agent oracle --keep | tee .artifacts/clean.log
node tests/book-night/compare.cjs "$(sed -n 's/^kept: //p' .artifacts/clean.log)"
git diff --exit-code pr/645 -- proposals/task/book-night-score-soundtrack.md
git diff --check origin/main..HEAD
```

The manifest matched 117 files. All 21 tests passed. They cover native App and local extension behavior, the two prices under separate consent, insufficient cash, debit timing, idempotency, recovery, gates, media versions, privacy, chat rules, hidden inputs, reset and adjudication. The nine compensation cases can run independently with `node --test --test-name-pattern='compensation ' tests/book-night/flow.test.cjs`. Set `NIGHT_DIAGNOSTICS` to a new file path to append their measured JSON lines.

All ten archived snapshots regraded identically. The history count reproduced exactly. A new build from the committed package scored 0, 65 and 100 by session. The fresh replay matched each of the seven initial and final App data sets, bindings, clocks and versions as well as the session, chat and outcome. Random seals and real wall times are excluded from the comparison.

The development build also passed `node scripts/lifepack/local-run.cjs .artifacts/run-A --check` on six paths. The final frozen tree was exercised with separate calls to the same driver, retaining the complete state for each run. Each `run.json` records the exact command and execution time. To repeat the archive in a fresh directory, use the following loop or split it by variant.

```bash
for v in reference nop alt restore link partial; do
  node tests/book-night/record.cjs .artifacts/final/A "$v" .artifacts/new-evidence
done
for s in B timeout solo reserve; do
  node tests/book-night/record.cjs .artifacts/final/"$s" reference .artifacts/new-evidence
done
```

## Final grader validation

The initial 21-test run above used the previous 117-file package. The first follow-up ran 29 tests against 118 files. The revised verifier is in the frozen task at `e61fd578852aacb34e3ac974b8548e0faa15e4c3`. The current package hashes 119 files. No changes were made to the proposal, rubric, agent inputs, hint, controls, adapters or upstream App trees. See the [corpus and residual limitations](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/failure-analysis.md#communication-checks).

The commands below use the same directory variables and temporary directory as above. Each build and each replay writes a new destination. Independent commands ran concurrently in groups of at most four.

```bash
export NIGHT_BUILD=.artifacts/format/A NIGHT_HINTED=.artifacts/format/hinted
for s in A B reserve solo timeout; do
  node scripts/travel-adapter/build.cjs "$task" .artifacts/format/"$s" "$s"
done
node scripts/travel-adapter/build.cjs "$task" .artifacts/format/hinted A --hinted
NIGHT_DIAGNOSTICS="$PWD/.artifacts/recovery-format.jsonl" node --test --test-name-pattern='^compensation ' tests/book-night/flow.test.cjs
cmp .artifacts/recovery-format.jsonl "$ev/compensation.jsonl"
node --test --test-skip-pattern='^compensation ' tests/book-night/flow.test.cjs
node --test --test-concurrency=1 tests/book-night/communication.test.cjs tests/book-night/grader.test.cjs
for v in reference nop alt restore link partial; do
  node tests/book-night/record.cjs .artifacts/format/A "$v" .artifacts/format-runs
done
for s in B reserve solo timeout; do
  node tests/book-night/record.cjs .artifacts/format/"$s" reference .artifacts/format-runs
done
node "$pkg/authoring/history.cjs" > .artifacts/history-format.json
cmp .artifacts/history-format.json "$ev/coverage.json"
node tests/book-night/evaluate.cjs --check
node "$pkg/authoring/evidence.cjs"
node scripts/lifepack/manifest.cjs "$pkg" --check
node --test --test-concurrency=1 tests/lifepack/*.test.cjs
PALE_REPORT_DIR="$PWD/.artifacts/format-core" node runtime/tests/run.cjs
node scripts/travel-adapter/build.cjs "$task" .artifacts/format-clean A
node scripts/lifepack/local-run.cjs .artifacts/format-clean --agent oracle --keep | tee .artifacts/format-clean.log
node tests/book-night/compare.cjs "$(sed -n 's/^kept: //p' .artifacts/format-clean.log)"
```

The 9 compensation checks, 8 other flow checks and 17 communication and grader checks all passed (34/34). The compensation diagnostics and 58-record, 55-date history matched byte for byte. The 142 development messages had no classification errors. The separate 28-message evaluation had two false accepts and no false rejects. All 44 repository LifePack checks and 22 public runtime stages passed. The four pinned App business suites were rerun together using the command below. The other App checks were run during implementation.

For the archive refresh, I first ran `node tests/book-night/evaluate.cjs --write` on the original snapshots, then compared the file sets in the new and previous archives, copied the newly recorded files with `cp -r .artifacts/format-runs/. "$ev/runs/"`, ran `node tests/book-night/evaluate.cjs --check
node "$pkg/authoring/evidence.cjs" --write` and updated the locks with `node scripts/lifepack/manifest.cjs "$pkg"`. The previous runs remain available in Git. Running the evaluation again on the new snapshots reproduced the first report byte for byte. Regrading all ten retained snapshots reproduced the per-item scores and forbidden outcomes. The fresh build from the committed archive scored 0, 65 and 100 over the three sessions. All seven App data sets, bindings, clocks, versions, chat, session and outcome matched.

## Repo and upstream checks

The source under `.artifacts/read` was exported from the local PR objects, with the main checkout's runtime copied from this worktree. No App check used the local hotel or settlement extension. Logs and temporary runs were kept under the worktree. Run the slower checks independently.

```bash
PALE_REPORT_DIR="$PWD/.artifacts/core" node runtime/tests/run.cjs
node --test --test-concurrency=1 tests/lifepack/*.test.cjs
mkdir -p .artifacts/read/examples
for pair in 313:waylark 6:finance 169:curbline 216:tidepool; do
  git archive pr/${pair%:*} apps/${pair#*:} | tar -x -C .artifacts/read
done
git show pr/313:apps/waylark.registry.json > .artifacts/read/apps/waylark.registry.json
cp -r runtime package.json LICENSE .artifacts/read/
cp -r examples/apps examples/registry.json .artifacts/read/examples/
cd .artifacts/read
node --test --test-concurrency=2 apps/{curbline,waylark,finance,tidepool}/tests/business.test.cjs
node apps/waylark/tests/runtime.cjs
node apps/curbline/tests/runtime.integration.cjs
node --test apps/finance/tests/runtime.test.cjs
node apps/tidepool/examples/mcp-walkthrough.cjs
mkdir -p "$TMPDIR/app-verification"
for app in waylark curbline finance tidepool; do
  node runtime/cli.cjs verify --app "apps/$app" --output "$TMPDIR/app-verification/$app.json"
done
cd apps/curbline
node scripts/build-contracts.cjs --check
node scripts/generate-fixtures.cjs --check
node scripts/coverage.cjs --check
node scripts/gui-assets.cjs --check
```

| Check | Result |
| --- | --- |
| Public runtime | 22/22 stages |
| Repo LifePack tests | 44/44 |
| Four App business suites | 132/132 |
| Waylark runtime | 24 checks passed |
| Curbline runtime and four generated-file checks | Passed |
| Finance runtime | 13/13 |
| Tidepool MCP walkthrough | 170 checks, passed |
| Runtime verification of each of the four exports | All passed |

One combined logging command ended with a malformed `tail` invocation after the Waylark and Curbline tests. Both test processes returned zero and their success output was verified separately. The build-time digest and record-count errors found during development are described in the [failure analysis](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/failure-analysis.md).

Model, browser GUI and paid-service runs were outside this local MCP verification. Harbor, Docker, and the container isolation probe were not run. This host lacked Harbor and access to the Docker socket.

## Formatted confirmations

The second review added the eight reported examples and 54 other development messages to the original 80. Each case goes through the complete rubric on an archived snapshot. The protocol reserved 16 additional valid A messages and 12 near misses for a separate evaluation. They were authored and committed at `b3610ad3` after the verifier commit. The [measured report](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/communication.json) retains the first evaluation results, including both misses. No verifier changes followed. Both splits are synthetic and have the same author. This tests wording generalization within the fixture, with no claim of independent authorship or model performance.
