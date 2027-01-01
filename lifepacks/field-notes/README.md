# Which sky readings can Ada publish after the museum swaps her meters?

[Individual-image follow-up](demo/field-notes/evidence/coverage/visual-bound.md) rules out every alternative visual booking involving fewer than 16 changed images. Full coverage remains open.

[Development pilot for 36 fixed visual packets](demo/field-notes/evidence/coverage/packet-pilot.md) · [Original individual-image search](demo/field-notes/evidence/coverage/README.md). The pilot has not changed the approved task.

[Approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/e7a7f82f2acbed3fe0a08d56743ef29b47dec2be/proposals/task/field-notes.md) · [Results](demo/field-notes/evidence/failure-analysis.md)

This first development build uses a deterministic single-session adapter in Sydney local time (Australia/Sydney). The clock starts at 2026-06-19T17:00:00+10:00 and spans 30 simulated minutes. The proposal estimates 35k–125k for dialogue, retrieved history, worksheets, observations and tool calls. All records are synthetic. The local runner allows 32 actions and 600 seconds. Model qualification is pending.

## Scope

Museum Survey Desk #697 must provide committed panel, archive, charge and publication receipts. The [survey session replay](adapter/SURVEY.md) now reads both signed-slip histories through Notes and Files during the episode. The model runner still needs to use those Apps and the shared desk together. The packaged Python desk exercises the decision logic offline. A simulated record alone cannot establish delivery in another App. No credentials or real transactions are needed for the controls.

The [Museum Desk compatibility run](adapter/MUSEUM.md) exercised all eight tools in five scenarios against a local draft. Infra supplied the actual task worksheets. The reference filed 144 private ticks and 12 aggregate rows without a rush charge. The remaining cases check cutoff, retry billing and the difference between correcting a queued strip and one that was already public. The draft is outside this package and awaits approval in #697. The [unrestricted search](demo/field-notes/evidence/coverage/README.md) remains inconclusive. The same report verifies a packet alternative for review. It is outside the current runtime.

## Local checks

Start in this package with Python 3.11, Node 22 and the public checkout at 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca in PALE_ROOT. Each command creates a fresh instance. The agent entry point is the stdio tool exposed by the task adapter. The hint is excluded from the ordinary opening. The rubric awards the original points even if a forbidden action prevents a pass.

```sh
node "$PALE_ROOT/scripts/lifepack/manifest.cjs" . --check
python3 -B adapter/controls.py
python3 -B adapter/episode.py --reference
python3 -B adapter/check_harbor.py demo/field-notes/evidence/runs/harbor
```

To reproduce both isolated Harbor controls, cache the digest-pinned Python image and Harbor 0.27.0 with uv on Python 3.12. Run `python3 -B adapter/prepare_harbor.py --run "$(mktemp -d)/checks"` with Docker available. Staging sends Python to the solution and verifier privately. Only actions and observations are handed off. The verifier computes the score again. The network is disabled inside the task.

[Earlier design calibration](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/672) predates this build. No score transfers. After dependency verification, freeze the complete version and disclose all attempts from five new unhinted runs and a separate fixed-hint run under identical settings.
