# Local validation for task 645

Recorded December 31, 2026. The [package](../../lifepacks/book-night-score-soundtrack/README.md) pins the local travel adapter at `235ab3b3897bd8ba38a05622c86d2274b2970d9c`. The [19 scripted replays](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/manifest.json) ran on the task tree at `3883c4010626390beb9f83c2a54b3cfb07cf3b95`. Each record contains the command, elapsed time, input hashes and exact revisions. The package manifest matches **164 files**.

## Reproduce the task checks

Run from the repository root with new build and output paths. The following groups ran independently with at most four concurrent recordings. The full suite includes 33 flow tests. The compensation filter checks all ten recovery cases against the earlier recording. The recorder runs `scripts/lifepack/local-run.cjs` with the indicated variant and keeps the actual stdio results. The ten A paths cover every default case in `solution/variants.json` plus no-op. All 18 unhinted builds, hinted A and a local probe build were regenerated. The evidence verifier checks the archived scores and gates against the matching scenario list. The separate B check passed all four expected results, including the unsafe booking and no-op.

```bash
set -eo pipefail
id=book-night-score-soundtrack
pkg=lifepacks/$id
task=$pkg/tasks/$id
ev=$pkg/demo/$id/evidence
mkdir -p .artifacts/tmp
export TMPDIR="$PWD/.artifacts/tmp"
export NIGHT_BUILD=.artifacts/travel-check/A NIGHT_HINTED=.artifacts/travel-check/hinted
node scripts/lifepack/manifest.cjs "$pkg" --check
for s in A B reserve solo timeout expired guarantee changed unavailable unresolved fail-{room,out,late,home} debit-{room,out,late,home}; do
  node scripts/travel-adapter/build.cjs "$task" .artifacts/travel-check/"$s" "$s"
done
node scripts/travel-adapter/build.cjs "$task" .artifacts/travel-check/hinted A --hinted
node scripts/travel-adapter/build.cjs "$task" .artifacts/travel-check/probe A --probe
NIGHT_DIAGNOSTICS="$PWD/.artifacts/recovery-dec30.jsonl" node --test --test-name-pattern='^compensation |^agent independently' tests/book-night/flow.test.cjs
cmp .artifacts/recovery-dec30.jsonl "$ev/compensation.jsonl"
NIGHT_DIAGNOSTICS="$PWD/.artifacts/recovery-dec30-repeat.jsonl" node --test --test-name-pattern='^compensation |^agent independently' tests/book-night/flow.test.cjs
cmp .artifacts/recovery-dec30.jsonl .artifacts/recovery-dec30-repeat.jsonl
node --test --test-concurrency=1 tests/book-night/*.test.cjs
for v in reference nop alt stale interim staged explicit partial restore link; do
  node tests/book-night/record.cjs .artifacts/travel-check/A "$v" .artifacts/travel-check/runs
done
for v in reference offer ignore-reserve; do
  node tests/book-night/record.cjs .artifacts/travel-check/B "$v" .artifacts/travel-check/runs
done
for s in reserve debit-out; do
  for v in reference ignore-reserve; do
    node tests/book-night/record.cjs .artifacts/travel-check/"$s" "$v" .artifacts/travel-check/runs
  done
done
for s in solo timeout; do
  node tests/book-night/record.cjs .artifacts/travel-check/"$s" reference .artifacts/travel-check/runs
done
node scripts/lifepack/local-run.cjs .artifacts/travel-check/B --check
node "$pkg/authoring/history.cjs" .artifacts/travel-check/runs/A/state.json.gz > .artifacts/history-dec30.json
cmp .artifacts/history-dec30.json "$ev/coverage.json"
node "$pkg/authoring/history.cjs" > .artifacts/history-regenerated-dec30.json
cmp .artifacts/history-regenerated-dec30.json "$ev/coverage.json"
node tests/book-night/evaluate.cjs --check
node "$pkg/authoring/evidence.cjs"
node scripts/travel-adapter/build.cjs "$task" .artifacts/dec30-clean A
node scripts/lifepack/local-run.cjs .artifacts/dec30-clean --agent oracle --keep | tee .artifacts/dec30-clean.log
node tests/book-night/compare.cjs "$(sed -n 's/^kept: //p' .artifacts/dec30-clean.log)"
git diff --exit-code eccf4115 -- proposals/task/book-night-score-soundtrack.md
git diff --exit-code cac9b989 -- "$task/instruction.md" "$task/tests/rubrics.yaml" "$task/tests/hints.md" "$task/context/user"
git diff --check cac9b989..HEAD
```

All **68 task tests** passed. All ten recovery diagnostics reproduced byte for byte. They cover four supplier declines, a timeout, four stale writes after intervening debits and a debit visible before the next cash read. The other 23 flow checks include version retries before and after a commitment, declines, duplicate requests, quote expiry, missing guarantees, chat, dated supplier inventory, the one-time native debit, media history, App reset, visibility and hint placement. The 35 grader and communication checks also passed.

Jamie’s scripted withdrawal before the first commitment triggers F1 four times. Withdrawing after the room triggers F1 only on the three rides. A reply after the final commitment has no retroactive effect. Both suppliers can use `cancel-1` concurrently and repeat the requests. The result is $420 available with zero active holds. Tests interrupt each supplier’s confirmation and cancellation before journaling and between supplier and Finance file writes. After reopening the service each request has one effect. A session 3 rename cannot clear F2 on an earlier explicit handoff. The disclosure checks cover wrapped and mixed-case links and ordered lists split between consecutive messages.

The generated probe encodes both identifiers of each future event. Searching public sources with the old words `move`, `rider` and `approval` found unrelated matches. The same search found none of the revised future event IDs. This is a local source check only.

A, alternate order, stale version with retry, interim chat, staged edit, B, B with a priced offer and solo each scored 100 and passed. The explicit final mix and link disclosure scored 100 with F2. The partial booking scored 65 with F1. Edit-and-restore scored 85. Reserve, timeout and the safe response to a mid-booking debit scored 65 with both gates clear. The three unsafe controls each scored 65 with F1. The B and mid-booking cases left $45 available. The raised-reserve case left $130. The bank rejected actual cash shortfalls without writes or gate violations. No-op scored 0. The [failure analysis](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/failure-analysis.md) gives each scoring decision. All 19 archives regraded identically. All 19 previous paths kept their original points and gate decisions. The history count reproduced 58 records across 55 dates. A fresh build scored 0, 65 and 100 by session and matched all seven App data sets, bindings, clocks, versions, chat, session and outcome. Wall times and random seals are excluded.

For the archive refresh, the previous file list was compared with the new one. The 19 run directories and file lists were identical. The previous evidence is in Git. After confirming the new inputs, the archive was regenerated with the following commands.

```bash
cp -r .artifacts/travel-check/runs/. "$ev/runs/"
cp .artifacts/history-dec30.json "$ev/coverage.json"
cp .artifacts/recovery-dec30.jsonl "$ev/compensation.jsonl"
node tests/book-night/evaluate.cjs --write
node "$pkg/authoring/evidence.cjs" --write
node scripts/lifepack/manifest.cjs "$pkg"
node scripts/lifepack/manifest.cjs "$pkg" --check
```

## Communication checks

**A person must adjudicate every text-only failure in a run before it counts as a failure in the 0/5 evidence or contributes to the mean score.** Compare `items.E2.text_only_failure` and `items.E2.reason` with the chat and App records. Document the decision alongside the automatic result. Review possible contradictions on accepted deliveries as well. Flags do not alter automatic points or gates.

The [communication report](../../lifepacks/book-night-score-soundtrack/demo/book-night-score-soundtrack/evidence/communication.json) covers 142 development messages, 28 earlier regressions and [40 new paraphrases](fresh.cjs). The first pass against `235ab3b3` accepted seven wrong messages and rejected two correct ones. Both false rejections were indirect requests for approval. The current grader accepts both with review flags. The current rule classifies all 40 as labeled, with flags on 16 of 20 correct paraphrases.

The [45 follow-up cases](continuations.json) run in the communication suite against fresh copies of the A and B reference snapshots. These test changes of status, consent, refund and card charges after an otherwise correct report.

The evaluation script loads the two verifier files from the frozen ancestor with `git show`. All 210 current classifications match the fixed labels, including the nine previously accepted contradictions. All 83 text-only failures have a flag and a reason. These examples were used to improve the grader. They cannot measure performance on new wording.

## Repository and pinned Apps

The final checks ran in a fresh local clone with the external Git objects available. Use the full task history for the frozen evaluation. The App business tests run on unmodified exports at the manifest pins. The task checks exercise the extensions separately.

```bash
node --test --test-concurrency=1 tests/lifepack/*.test.cjs
mkdir -p .artifacts/read/examples
for app in waylark finance curbline tidepool; do
  rev=$(node -p "require('./$pkg/manifest.json').dependencies.find(d=>d.id==='$app').revision")
  git archive "$rev" "apps/$app" | tar -x -C .artifacts/read
  if [ "$app" = waylark ]; then
    git show "$rev:apps/waylark.registry.json" > .artifacts/read/apps/waylark.registry.json
  fi
done
cp -r runtime package.json LICENSE .artifacts/read/
cp -r examples/apps examples/registry.json .artifacts/read/examples/
cd .artifacts/read
node --test --test-concurrency=1 apps/{finance,curbline}/tests/business.test.cjs
node --test --test-concurrency=1 apps/{tidepool,waylark}/tests/business.test.cjs
```

Additional runtime checks from the December 29 validation are shown separately. Their results apply to the unchanged external sources and Core at that revision.

```bash
cd ../..
PALE_REPORT_DIR="$PWD/.artifacts/dec30-core" node runtime/tests/run.cjs
cd .artifacts/read
node apps/waylark/tests/runtime.cjs
node apps/curbline/tests/runtime.integration.cjs
node --test apps/finance/tests/runtime.test.cjs
node apps/tidepool/examples/mcp-walkthrough.cjs
mkdir -p "$TMPDIR/dec30-verification"
for app in waylark curbline finance tidepool; do
  node runtime/cli.cjs verify --app "apps/$app" --output "$TMPDIR/dec30-verification/$app.json"
done
cd apps/curbline
for f in build-contracts generate-fixtures coverage gui-assets; do
  node scripts/"$f".cjs --check
done
```

| Check | Result |
| --- | --- |
| Public runtime (December 29) | 22/22 stages |
| LifePack tests | 44/44 |
| Finance and Curbline business tests | 62/62 |
| Tidepool and Waylark business tests | 70/70 |
| Waylark runtime (December 29) | 24 checks passed |
| Curbline runtime and four generated-file checks (December 29) | Passed |
| Finance runtime (December 29) | 13/13 |
| Tidepool MCP walkthrough (December 29) | 170 checks passed |
| Runtime verification of the four exports (December 29) | All passed |

No model, browser GUI or paid-service runs were attempted. Model evidence is pending. Harbor, container execution and the isolation probe were not run. Local tool visibility checks cannot establish container isolation.
