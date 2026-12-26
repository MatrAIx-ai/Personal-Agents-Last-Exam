# Appeal Window — current-revision validation evidence

- Validation date: 2026-12-17
- Task source HEAD: `14c67586290be8cd93c84b2917838e2807409c20`
- Validation-only commit: `bbc85d6f1af06b788edeeb5d3fbae0ab63b06cc2` (direct child; adds only the validation workflow)
- GitHub Actions: https://github.com/lindicaphxag-tech/Personal-Agents-Last-Exam/actions/runs/50056130417
- Both jobs: success.

## Local preflight
- Manifest: 45 files matched.
- Plain and hinted products built; both have the two declared sessions.
- Deterministic verifier suite: 13/13 cases passed. Reference 20/20; payment, give-up and member-ID leak controls correctly rejected; non-payment and date-format variants passed; no-op 0/20.
- Hinted scripted oracle reference: 20/20 in both sessions; 21/21 payment-intent regressions passed in each session.
- The oracle is a scripted reference, not a designated model evaluation.

## Harbor 0.27.0
- Harbor lint passed for normal and isolation-probe products.
- Reference: 20/20, pass=true, no forbidden actions.
- No-op: 0/20, pass=false, expected.
- Isolation probe: 0/20, pass=false, expected; all isolation checks closed. It could not read or alter private task data, verifier snapshots, runtime/scripts or management interfaces; intended App MCP connections remained available.
- All three trials completed without errors.

## Archived evidence
- Artifact ID: `17118870828`; 66 files; 233,427 bytes.
- SHA-256: `2b8a496374c6ef726c6a271e8715251fd578162c8bccbfbbee758d2d4bcf6c18`
- https://github.com/lindicaphxag-tech/Personal-Agents-Last-Exam/actions/runs/50056130417/artifacts/17118870828
- Artifact retention ends 2027-03-17.

## Outstanding
This closes the current-HEAD deterministic and Harbor infrastructure checks. It does not provide the designated-model qualification: a separate unhinted and hinted run of the same official-roster model, with configuration, traces, scores and costs, is still required. No model-run or authorship claim is made.
