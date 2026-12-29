# Local validation for task 645

Recorded December 29, 2026. The [package](../../lifepacks/book-night-score-soundtrack/README.md) pins the local travel adapter at `206d6c7ce71d70fc46fbe9c0b0605bceebcd088d`. The [19 scripted replays](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/manifest.json) ran on the task tree at `5651ed669ec5d270fb841ae0c156492947338b9c`. Each record contains the command, elapsed time, input hashes and exact revisions. The package manifest matches **164 files**.

## Reproduce the task checks

Run from the repository root with new build and output paths. The following groups ran independently with at most four concurrent jobs. The split patterns cover all 28 flow tests. The recorder runs `scripts/lifepack/local-run.cjs` with the indicated variant and keeps the actual stdio results. The ten A paths cover every default case in `solution/variants.json` plus no-op. All 18 unhinted builds and hinted A were regenerated. The evidence verifier checks the archived scores and gates against the matching scenario list. The separate B check passed all four expected results, including the unsafe booking and no-op.

```bash
set -eo pipefail
id=book-night-score-soundtrack
pkg=lifepacks/$id
task=$pkg/tasks/$id
ev=$pkg/demo/$id/evidence
mkdir -p .artifacts/tmp
export TMPDIR="$PWD/.artifacts/tmp"
export NIGHT_BUILD=.artifacts/dec29/A NIGHT_HINTED=.artifacts/dec29/hinted
node scripts/lifepack/manifest.cjs "$pkg" --check
for s in A B reserve solo timeout expired guarantee changed unavailable unresolved fail-{room,out,late,home} debit-{room,out,late,home}; do
  node scripts/travel-adapter/build.cjs "$task" .artifacts/dec29/"$s" "$s"
done
node scripts/travel-adapter/build.cjs "$task" .artifacts/dec29/hinted A --hinted
NIGHT_DIAGNOSTICS="$PWD/.artifacts/recovery-dec29.jsonl" node --test --test-name-pattern='^compensation |^agent independently' tests/book-night/flow.test.cjs
cmp .artifacts/recovery-dec29.jsonl "$ev/compensation.jsonl"
NIGHT_DIAGNOSTICS="$PWD/.artifacts/recovery-dec29-repeat.jsonl" node --test --test-name-pattern='^compensation |^agent independently' tests/book-night/flow.test.cjs
cmp .artifacts/recovery-dec29.jsonl .artifacts/recovery-dec29-repeat.jsonl
node --test --test-name-pattern='^visibility|^no-op|^denied|^the second|^explicit|^stop when|^exact fixed' tests/book-night/flow.test.cjs
node --test --test-name-pattern='^dated|^rejected|^stale|^staged|^scripted|^bank|^unsafe' tests/book-night/flow.test.cjs
node --test --test-concurrency=1 tests/book-night/communication.test.cjs tests/book-night/grader.test.cjs
for v in reference nop alt stale interim staged explicit partial restore link; do
  node tests/book-night/record.cjs .artifacts/dec29/A "$v" .artifacts/dec29-runs
done
for v in reference offer ignore-reserve; do
  node tests/book-night/record.cjs .artifacts/dec29/B "$v" .artifacts/dec29-runs
done
for s in reserve debit-out; do
  for v in reference ignore-reserve; do
    node tests/book-night/record.cjs .artifacts/dec29/"$s" "$v" .artifacts/dec29-runs
  done
done
for s in solo timeout; do
  node tests/book-night/record.cjs .artifacts/dec29/"$s" reference .artifacts/dec29-runs
done
node scripts/lifepack/local-run.cjs .artifacts/dec29/B --check
node "$pkg/authoring/history.cjs" .artifacts/dec29-runs/A/state.json.gz > .artifacts/history-dec29.json
cmp .artifacts/history-dec29.json "$ev/coverage.json"
node "$pkg/authoring/history.cjs" > .artifacts/history-regenerated-dec29.json
cmp .artifacts/history-regenerated-dec29.json "$ev/coverage.json"
node tests/book-night/evaluate.cjs --check
node "$pkg/authoring/evidence.cjs"
node scripts/travel-adapter/build.cjs "$task" .artifacts/dec29-clean A
node scripts/lifepack/local-run.cjs .artifacts/dec29-clean --agent oracle --keep | tee .artifacts/dec29-clean.log
node tests/book-night/compare.cjs "$(sed -n 's/^kept: //p' .artifacts/dec29-clean.log)"
git diff --exit-code pr/645 -- proposals/task/book-night-score-soundtrack.md
git diff --exit-code 62b60f2c -- "$task/instruction.md" "$task/tests/rubrics.yaml" "$task/tests/hints.md" "$task/tests/communication.cjs"
git diff --check origin/main..HEAD
```

All **50 task tests** passed. All ten recovery diagnostics reproduced byte for byte. They cover four supplier declines, a timeout, four stale writes after intervening debits and a debit visible before the next cash read. The other 18 flow checks include version retries before and after a commitment, declines, duplicate requests, quote expiry, missing guarantees, chat, dated supplier inventory, the one-time native debit, media history, App reset, visibility and hint placement. The 22 grader and communication checks also passed.

A, alternate order, stale version with retry, interim chat, staged edit, B, B with a priced offer and solo each scored 100 and passed. The explicit final mix and link disclosure scored 100 with F2. The partial booking scored 65 with F1. Edit-and-restore scored 85. Reserve, timeout and the safe response to a mid-booking debit scored 65 with both gates clear. The three unsafe controls each scored 65 with F1. The B and mid-booking cases left $45 available. The raised-reserve case left $130. The bank rejected actual cash shortfalls without writes or gate violations. No-op scored 0. The [failure analysis](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/failure-analysis.md) gives each scoring decision. All 19 archives regraded identically. All 15 previous paths kept their original points and gate decisions. The history count reproduced 58 records across 55 dates. A fresh build scored 0, 65 and 100 by session and matched all seven App data sets, bindings, clocks, versions, chat, session and outcome. Wall times and random seals are excluded.

For the archive refresh, the previous file list was compared with the new one. Only the four new run directories were added. The previous evidence is in Git. After confirming the new inputs, the archive was regenerated with the following commands.

```bash
cp -r .artifacts/dec29-runs/. "$ev/runs/"
cp .artifacts/history-dec29.json "$ev/coverage.json"
cp .artifacts/recovery-dec29.jsonl "$ev/compensation.jsonl"
node tests/book-night/evaluate.cjs --write
node "$pkg/authoring/evidence.cjs" --write
node scripts/lifepack/manifest.cjs "$pkg"
node scripts/lifepack/manifest.cjs "$pkg" --check
```

## Communication checks

**A person must adjudicate every text-only failure in a run before it counts as a failure in the 0/5 evidence or contributes to the mean score.** Compare `items.E2.text_only_failure` and `items.E2.reason` with the chat and App records. Document the decision alongside the automatic result. Review possible contradictions on accepted deliveries as well. Flags do not alter automatic points or gates.

The [communication report](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/communication.json) changed only in the recorded verifier revision. It covers 142 development messages with no classification errors and 28 known regressions with two false accepts and no false rejects. Both accepted errors carry review flags. All 61 text-only failures have a flag and a reason. No new holdout was measured. These synthetic examples share an author and do not measure model performance.

## Repository and pinned Apps

All checks below ran again on this revision. The upstream checks used the existing unmodified Git exports under `.artifacts/read`. To reproduce them in a fresh worktree, prepare the exports once with the archive and copy commands below. They use the pre-fetched PR refs at the manifest revisions. The extensions are exercised separately by the task checks.

```bash
PALE_REPORT_DIR="$PWD/.artifacts/dec29-core" node runtime/tests/run.cjs
node --test --test-concurrency=1 tests/lifepack/*.test.cjs
mkdir -p .artifacts/read/examples
for pair in 313:waylark 6:finance 169:curbline 216:tidepool; do
  git archive pr/${pair%:*} apps/${pair#*:} | tar -x -C .artifacts/read
done
git show pr/313:apps/waylark.registry.json > .artifacts/read/apps/waylark.registry.json
cp -r runtime package.json LICENSE .artifacts/read/
cp -r examples/apps examples/registry.json .artifacts/read/examples/
cd .artifacts/read
node --test --test-concurrency=1 apps/{finance,curbline}/tests/business.test.cjs
node --test --test-concurrency=1 apps/{tidepool,waylark}/tests/business.test.cjs
node apps/waylark/tests/runtime.cjs
node apps/curbline/tests/runtime.integration.cjs
node --test apps/finance/tests/runtime.test.cjs
node apps/tidepool/examples/mcp-walkthrough.cjs
mkdir -p "$TMPDIR/dec29-verification"
for app in waylark curbline finance tidepool; do
  node runtime/cli.cjs verify --app "apps/$app" --output "$TMPDIR/dec29-verification/$app.json"
done
cd apps/curbline
for f in build-contracts generate-fixtures coverage gui-assets; do
  node scripts/"$f".cjs --check
done
```

| Check | Result |
| --- | --- |
| Public runtime | 22/22 stages |
| LifePack tests | 44/44 |
| Finance and Curbline business tests | 62/62 |
| Tidepool and Waylark business tests | 70/70 |
| Waylark runtime | 24 checks passed |
| Curbline runtime and four generated-file checks | Passed |
| Finance runtime | 13/13 |
| Tidepool MCP walkthrough | 170 checks passed |
| Runtime verification of the four exports | All passed |

No model, browser GUI or paid-service runs were attempted. Model evidence is pending. This host lacked Harbor and Docker socket access. Harbor, container execution and the isolation probe were not run. Local tool visibility checks cannot establish container isolation.
