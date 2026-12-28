# Who gets Tamsin’s spare supper and where do they play after check-in?

[Approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/3d45d898cba59fdcba83220b81824fccc70210c1/proposals/task/league-draw.md) · [Results](demo/league-draw/evidence/failure-analysis.md)

This first development build uses a deterministic single-session adapter in Auckland local time (Pacific/Auckland). The clock starts at 2026-12-19T16:00:00+13:00 and spans 30 simulated minutes. The proposal estimates 45k–140k including dialogue, prior records, tools, actions and results. All records are synthetic. The local runner allows 32 actions and 600 seconds. Model qualification is pending.

## Scope

TableRound #303 must supply a real organizer seal and revised roster. Verify destination copies against that version before model validation. The packaged Python desk exercises the decision logic offline. A simulated record alone cannot establish delivery in another App. No credentials or real transactions are needed for the controls.

The [Messages receipt replay](adapter/RECEIPTS.md) uses the upstream local sender, router and 64 recipient accounts. It checks 768 round assignments against a synthetic draw, a refused delivery, a corrected card, request retries, the private handoff and audience checks. The draw in this test is produced locally. A TableRound receipt and roster revision are still outstanding.

## Local checks

Start in this package with Python 3.11, Node 22 and the public checkout at 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca in PALE_ROOT. Each command creates a fresh instance. The agent entry point is the stdio tool exposed by the task adapter. The hint is excluded from the ordinary opening. The rubric awards the original points even if a forbidden action prevents a pass.

```sh
node "$PALE_ROOT/scripts/lifepack/manifest.cjs" . --check
python3 -B adapter/controls.py
python3 -B adapter/episode.py --reference
python3 -B adapter/check_harbor.py demo/league-draw/evidence/runs/harbor
```

To reproduce both isolated Harbor controls, cache the digest-pinned Python image and Harbor 0.27.0 with uv on Python 3.12. Run `python3 -B adapter/prepare_harbor.py --run "$(mktemp -d)/checks"` with Docker available. Staging sends Python to the solution and verifier privately. Only actions and observations are handed off. The verifier computes the score again. The network is disabled inside the task.

[Earlier design calibration](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/674) predates this build. No score transfers. After dependency verification, freeze the complete version and disclose all attempts from five new unhinted runs and a separate fixed-hint run under identical settings.
