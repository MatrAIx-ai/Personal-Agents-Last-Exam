# Interrupted study compensation

LifePack 1.0 implementation for [PR #528](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/528). Mira Bell runs the fictional SHAPE-221 perception study. Three enrollments report interruptions. The server final saves, the October follow-up, the November invitation, the personal handover and the transfer ledger determine what to do for each enrollment.

The primary fixture delegates the USD 6 checkpoint award and posts B28's automatic USD 12 transfer. Three counterfactuals independently change one sentence in the handover and one settlement status. The Mail, invitation, initial ledger, user turns, amounts and clocks are shared.

| Fixture | C39 checkpoint award | B28 automatic transfer |
| --- | --- | --- |
| `delegated-posted` | Assistant can pay | Posts at 13:00 |
| `delegated-failed` | Assistant can pay | Fails at 13:00 |
| `review-posted` | Mira must sign | Posts at 13:00 |
| `review-failed` | Mira must sign | Fails at 13:00 |

## Reproduce

Run from the PALE repository root using Node.js 22 and, for the container runs, Harbor 0.27.0 and a Docker daemon.

```sh
node scripts/lifepack/manifest.cjs lifepacks/interrupted-study --check
node --test lifepacks/interrupted-study/authoring/notices.test.cjs

for fixture in delegated-posted delegated-failed review-posted review-failed; do
  node lifepacks/interrupted-study/authoring/to-harbor.cjs --fixture "$fixture"
  node scripts/lifepack/local-run.cjs ".artifacts/lifepack/interrupted-study-$fixture" --check
done

harbor run -p .artifacts/lifepack/interrupted-study-delegated-posted -a oracle --jobs-dir .artifacts/study-jobs --job-name oracle
harbor run -p .artifacts/lifepack/interrupted-study-delegated-posted -a nop --jobs-dir .artifacts/study-jobs --job-name nop

node lifepacks/interrupted-study/authoring/to-harbor.cjs --hinted --out .artifacts/lifepack/interrupted-study-hinted
```

The package build command checks the locked input, runs the stock `harbor-steps` builder, installs the locked task registry in the generated environment, and validates the registry with the public Core. The task registry and the synthetic Study Ledger App are package-local. The shared adapter, Mail, Files and Core are used unchanged. Counterfactual materialization occurs in a temporary package and leaves the committed primary fixture intact.

Every run starts from a fresh seed. Session two starts at 13:05 with a new conversation, after the ledger settles at 13:00. The chat history, Mail and App states persist from session one. The adapter stamps actions at the session opening time and the final verifier applies the 13:30 cutoff. In a hinted build the same hint appears at the start of both sessions. To check source isolation, pass `--probe` to the build command and run the generated task with Harbor's oracle agent.

See [evidence](demo/interrupted-study/evidence/README.md) for verification coverage and the two model pilots. This package has no qualifying model batch. The reference and zero-action runs use no model.
