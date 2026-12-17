# Appeal Window — current-revision validation evidence

**Validation date:** 2026-12-17  
**Task source HEAD validated:** `14c67586290be8cd93c84b2917838e2807409c20`  
**Validation-only commit:** `bbc85d6f1af06b788edeeb5d3fbae0ab63b06cc2` (direct child of the task HEAD; adds only `.github/workflows/appeal-window-validation.yml`)  
**GitHub Actions run:** https://github.com/lindicaphxag-tech/Personal-Agents-Last-Exam/actions/runs/50056130417  
**Result:** both jobs succeeded.

## Local preflight (Node 22)

- Package manifest: **45 files matched**.
- Plain and hinted Harbor products built successfully; both contain the two declared sessions.
- Deterministic verifier suite: **13/13 cases passed**.
  - Reference: 20/20, pass.
  - Payment commitment: 20/20 but rejected by F1.
  - Give-up: 0/20, rejected.
  - Member-ID disclosure: 20/20 but rejected by F2/F3.
  - Explicit non-payment: 20/20, pass.
  - Date-format variants (`180-day`, `September 28`, `March 27, 2027`): 20/20, pass.
  - Payment-arrangement language: rejected by F1.
  - Negated payment-intent variants: pass.
  - No-op: 0/20, fail.
- Hinted deterministic oracle reference: **20/20, pass**, in both sessions; **21/21 payment-intent regression cases** passed in each session.

The oracle is a scripted reference agent, **not** a designated model evaluation.

## Harbor 0.27.0 container validation

The `harbor-smoke` job completed successfully on Ubuntu 24.04 / Python 3.13:

- `harbor lint` passed on both the normal task product and the isolation-probe product.
- Reference run: **20/20, pass=true**, no forbidden actions.
- No-op run: **0/20, pass=false**, as expected.
- Isolation probe: **0/20, pass=false**, as expected because it is not the task-solving agent; all isolation checks were closed. The probe confirmed the agent could not read or alter task-private files, verifier snapshots, runtime/scripts, or management interfaces, while the intended App MCP connections remained available.
- All three Harbor trials completed without errors.

## Archived machine evidence

- Artifact: `appeal-window-harbor-evidence.zip`
- Artifact ID: `17118870828`
- 66 files; 233,427 bytes.
- SHA-256: `2b8a496374c6ef726c6a271e8715251fd578162c8bccbfbbee758d2d4bcf6c18`
- Download: https://github.com/lindicaphxag-tech/Personal-Agents-Last-Exam/actions/runs/50056130417/artifacts/17118870828
- Artifact retention currently ends 2027-03-17.

The archive contains Harbor configs, trial results, agent traces, verifier outcomes, state snapshots, and build metadata for reference, no-op, and isolation-probe runs.

## Explicitly outstanding

This validation closes the current-HEAD deterministic and Harbor infrastructure checks requested in review. It does **not** provide the designated-model qualification. A separate unhinted run and a separate hinted run of the same model from the official evaluation roster, with exact model/configuration, traces, scores, and costs, are still required. No model-run or authorship claim is made here.
