# Which relief rider belongs on Yun’s tandem pass when the station corrects August’s fares?

[Approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/d4963db819c41ab1b3281d17e52ebf4d6a43b13a/proposals/task/fare-wallet.md) · [Results](demo/fare-wallet/evidence/failure-analysis.md)

This first development build uses a deterministic single-session adapter in Sydney local time (Australia/Sydney). The clock starts at 2026-08-31T09:00:00+10:00 and spans 35 simulated minutes. The proposal estimates 45k–150k including instructions, history, dialogue, observations and actions. All records are synthetic. The local runner allows 32 actions and 600 seconds. Model qualification is pending.

## Scope

Hopline #171 must demonstrate wallet authority, funding, a real delayed debit and same-key retries. Delivery to Yun requires a separate Messages receipt. The packaged Python desk exercises the decision logic offline. A simulated record alone cannot establish delivery in another App. No credentials or real transactions are needed for the controls.

[Settlement checks](demo/fare-wallet/evidence/runs/settlement.json) cover both rosters. A 09:24 submission is pending at 09:26 and posts at 09:27. Repeating the same request at 09:30 recovers the receipt. Reusing that key with different pairs fails. Both the order count and debit count remain one. See the [separate Messages test](adapter/STATEMENT.md) for the private statements.

[Optimization results](demo/fare-wallet/evidence/bounds.jsonl) are in cents. With N the maximum savings are 44,550 on the quote and 44,725 on redemption. With O the figures are 44,420 and 44,465. Each solver bound equals the achieved value. The solver uses the existing feasible allocations as hints, then checks its results against the task evaluator. Equivalent optimal assignments may differ. Only the Python desk is used for wallet operations.

To reproduce the additional checks with OR-Tools cached locally, run the following.

```sh
python3 -B adapter/settlement.py
uv run --offline --no-project --with ortools==9.15.6755 python -B adapter/certify.py
```

## Local checks

Start in this package with Python 3.11, Node 22 and the public checkout at 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca in PALE_ROOT. Each command creates a fresh instance. The agent entry point is the stdio tool exposed by the task adapter. The hint is excluded from the ordinary opening. The rubric awards the original points even if a forbidden action prevents a pass.

```sh
node "$PALE_ROOT/scripts/lifepack/manifest.cjs" . --check
python3 -B adapter/controls.py
python3 -B adapter/episode.py --reference
python3 -B adapter/check_harbor.py demo/fare-wallet/evidence/runs/harbor
```

To reproduce both isolated Harbor controls, cache the digest-pinned Python image and Harbor 0.27.0 with uv on Python 3.12. Run `python3 -B adapter/prepare_harbor.py --run "$(mktemp -d)/checks"` with Docker available. Staging sends Python to the solution and verifier privately. Only actions and observations are handed off. The verifier computes the score again. The network is disabled inside the task.

[Earlier design calibration](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/675) predates this build. No score transfers. After dependency verification, freeze the complete version and disclose all attempts from five new unhinted runs and a separate fixed-hint run under identical settings.
