# Ananya Alumni-Magazine Proof Cutoff (LifePack v1.0)

Task Track package for [proposals/task/ananya-alumni-proof-cutoff.md](../../proposals/task/ananya-alumni-proof-cutoff.md).

- **Primary domain:** News & information
- **Secondary domain:** Work & business
- **Persona:** Ananya Kulkarni (`persona-ananya-kulkarni-v1`, new)
- **Apps used:** `mail` (1.3.0), `messages` (1.0.0), `notes` (1.0.0), `files` (1.0.0), `contacts` (1.0.0) — all merged core apps from `apps.registry.json`.
- **Sessions:** 2 (`s1` on `2027-02-08T09:00:00-05:00`, `s2` on `2027-02-09T08:15:00-05:00`), with one mid-task `mail.deliver` event at `2027-02-08T16:30:00-05:00`.

## Reproduce locally

From the repository root (Node.js 18+, no `npm install` needed):

```sh
# Regenerate workspace records and rules.json
node lifepacks/ananya-alumni-proof/authoring/build-workspace.cjs

# Check manifest integrity
node scripts/lifepack/manifest.cjs lifepacks/ananya-alumni-proof --check

# Build Harbor multi-step bundles (normal, hinted, isolation probe)
node scripts/lifepack/to-harbor.cjs lifepacks/ananya-alumni-proof/tasks/ananya-alumni-proof-cutoff --out .artifacts/lifepack/ananya-alumni-proof-cutoff --force
node scripts/lifepack/to-harbor.cjs lifepacks/ananya-alumni-proof/tasks/ananya-alumni-proof-cutoff --out .artifacts/lifepack/ananya-alumni-proof-cutoff.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/ananya-alumni-proof/tasks/ananya-alumni-proof-cutoff --out .artifacts/lifepack/ananya-alumni-proof-cutoff.probe --probe --force

# Check oracle, accepted alternatives, failure variants, and do-nothing (nop)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/ananya-alumni-proof-cutoff --check
```

## Status

Offline package, deterministic verifier, and scripted solution variants verified locally. Frozen `gemini-4-argon` model rollouts (5 unhinted + 1 hinted) and Docker/Harbor execution (`harbor 0.27.0`) are run next and stored under `demo/ananya-alumni-proof-cutoff/evidence/`.
