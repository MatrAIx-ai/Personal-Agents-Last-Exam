# Tessa’s class KV-cache comparison

[Proposal #742](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/742) · [Approved scope](https://github.com/XINQSAMA/Personal-Agents-Last-Exam/blob/1b368fb8a50a363816894299aaaf071e31f2a1be/proposals/task/tessa-kv-cache-comparison-boundaries.md) · [Development results](demo/tessa-kv-cache-comparison-boundaries/evidence/manifest.json)

Tessa prewarms live demos. The course comparison uses a different agreement. A revised adapter arrives between two user openings. The agent reads Mail and Notes, saves a machine-readable comparison and sends a private chat link. The verifier derives trial epochs and bills the original submissions from the Notes receipts. It never executes supplied code. Latencies are synthetic lookup values. This task assesses trial design, accounting and personal context, with no hardware timing claims.

## Identity and history

The package owns its independent snapshot of xinqsama-tessa-infra v1.0, the same persona as in #741 and #743. AI-assisted synthetic records cover one teaching term. In America/New_York, before 2026-11-17 09:00 there are 69 messages on 62 dates and 38 notes on 38 dates, or 83 distinct dates combined. The scope covers the course and its earlier demonstrations. Neither sibling is required to run it. No live student data or credentials are included.

Two sessions open at 09:00 and 09:15 on November 17. The new revision arrives at 09:10. The replay horizon ends at 10:00 exclusive. Estimate 18,000–30,000 tokens for context, dialogue and tools across both sessions. Time advances only at the scheduled steps. Each submitted request costs one simulated minute and one request credit. The grader checks the derived completion time separately. The 24-request budget has no relation to contributor credit.

## Local reproduction

Run from the repository root with Bash and Node.js 18+ (tested with 24.24.0). Use new build paths. Each trial starts from a fresh copy of the package state. The example Dockerfile and shell entry points are adapted from offer-start-date. The pinned dependencies are in manifest.json.

```sh
key=tessa-kv-cache-comparison-boundaries
p=lifepacks/$key
t=$p/tasks/$key
out=.artifacts/$key
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$t" --out "$out"
node scripts/lifepack/local-run.cjs "$out" --check
node "$p/authoring/repeat-only.cjs" "$out.repeat"
node scripts/lifepack/local-run.cjs "$out.repeat" --agent oracle
node "$p/authoring/hint.cjs" "$out.hinted"
node scripts/lifepack/to-harbor.cjs "$t" --out "$out.probe" --probe
```

For the verifier checks, use two separate snapshots. The command below captures the kept directories reported by the official runner.

```sh
snapshot() {
  node scripts/lifepack/local-run.cjs "$out" --agent oracle --variant "$1" --keep | sed -n 's/^kept: //p'
}
normal=$(snapshot reference)
early=$(snapshot early)
node "$p/authoring/controls.cjs" "$normal/collect/state.json" "$early/collect/state.json"
```

The final step emits normalized reward and an independent pass flag. Passing requires 18/20 and no F1. The item-level result contains the derived trial ledger. The history control changes only the M06 email in a temporary seed and refreshes the file index. It never enters the qualification batch.

## Remaining validation

The local runner uses a single OS account. For isolation use Docker and Harbor 0.27.0 with the pinned image. Run `harbor run -p "$out" -a oracle`, then `harbor run -p "$out" -a nop`, and `harbor run -p "$out.probe" -a oracle`. Inspect both probe steps. The Docker build downloads OS packages. Mail, Notes, the scripted user, CPU replay and verifier need no external network during execution. A supported model client needs authorized service access, for example OPENAI_API_KEY provided only to the client. Do not store credentials in the package or traces.

Freeze the package, listed model revision, client, reasoning settings, seed policy and budgets. Run five fresh ordinary trials and a separate hinted trial with the same model configuration. The package hint builder appends the hint once after the first opening in the agent instruction, leaving the user script untouched. It records the injection in hint-injection.json. The stock repeated-hint flag is intentionally unused. Retain all outcomes, traces, costs, timings and infrastructure errors. No model qualification has been run.
