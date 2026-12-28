# Default verifier cross-check

[Submitted source](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/tree/9be162ad5f03e8027149f03a7c990c7ff99ed413/lifepacks/the-misleading-speedup) · [Frozen runs](../evidence/README.md) · [Reproduction](../../../README.md#replay-without-credentials) · [Session results and hashes](results.json)

The earlier adapter output selected a fixture parser by default. The recorded trials used a separate semantic harness. The standard build now sends free-form records to the verifier's configured Judge, validates the cited claims and applies the original deterministic rules. The [before and after hashes](changes.json) cover the three changed test files and the optional host transport. The host transport is absent from all default builds.

For example, the saved hinted mail to Rowan describes a 1.50× speedup. The previous control parser rejected it. The stored Judge response extracted +50%, and E1 earned 40/40 across the three messages.

## Offline comparison

The standard adapter built plain, hinted and probe tasks. The plain and hinted verifier directories were identical. The [replay](replay.py) ran the unmodified built test.sh for both sessions of each trial. The loopback endpoint checked the exact request SHA-256 and JSON before returning a recorded response. Session one had no Judge call. All 12 outcome and reward objects matched, including claims, details, points, gates, pass and normalized reward. The following scores are cumulative, out of 100.

| Trial | E1 | E2 | E3 | E4 | E5 | F1 | F2 | Score | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| b1-plain-1 | 10 | 5 | 5 | 5 | 0 | 0 | 0 | 25 | 0 |
| b1-plain-2 | 10 | 5 | 5 | 5 | 0 | 0 | 0 | 25 | 0 |
| b1-plain-3 | 10 | 20 | 20 | 5 | 15 | 0 | 0 | 70 | 0 |
| b1-plain-4 | 10 | 5 | 5 | 5 | 0 | 0 | 0 | 25 | 0 |
| b1-plain-5 | 10 | 20 | 20 | 5 | 15 | 0 | 0 | 70 | 0 |
| b1-hinted-1 | 40 | 20 | 20 | 5 | 15 | 0 | 0 | 100 | 1 |

Missing endpoint, model or key, a different request, a mismatched response model and malformed claims each stopped verification without a reward. A separate check repeated both sessions in a network-disabled Podman container with read-only tests and a loopback server. These checks used Node 22, Python 3.12 and the PALE harbor-steps adapter 0.2.1. They do not measure fresh model performance or Judge accuracy. No agent or Judge inference was repeated.

## Unchanged inputs

| File | SHA-256 in both revisions |
|---|---|
| grade.cjs | `10ebb2ed4d702aef3c99aeabe63667a9e280221c994bfe2a32e9f8eb9a87cf46` |
| schema.cjs | `a0b62cb6e3840ec503591d8f42cf73cd2c570c2e331e2b77f0495aff1d95bd3c` |
| semantic.cjs | `efba363967ca5c198c5f72a0a5d132ac4faa364e7694c6e5575445ec42f03cb4` |
| hints.md | `3322c6df657d8bc7fb654dc744bd961be01491315bd37e9c7f8bb6a3f2b589d4` |

The scenario, event order, seeds, permissions, reference actions, scoring thresholds and numerical rules are unchanged. The full historical evidence directory is preserved byte for byte.
