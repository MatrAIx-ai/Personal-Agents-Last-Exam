# Default verifier cross-check

[Submitted source](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/tree/8a38d59a0e828d636300dcb27ebed875f459dc59/lifepacks/interpreters-double-booking) · [Frozen runs](../evidence/README.md) · [Reproduction](../../../README.md#replay-without-credentials) · [Session results and hashes](results.json)

The earlier adapter output selected a fixture parser by default. The recorded trials used a separate semantic harness. The standard build now sends free-form records to the verifier's configured Judge, validates the cited claims and applies the original deterministic rules. The [before and after hashes](changes.json) cover the three changed test files and the optional host transport. The host transport is absent from all default builds.

For example, the saved hinted North confirmation starts with “Confirmed: Elena will cover N8”. The previous development matcher missed it. Semantic extraction recognized the confirmation and E1 earned 15/15.

## Offline comparison

The standard adapter built plain, hinted and probe tasks. The plain and hinted verifier directories were identical. The [replay](replay.py) ran the unmodified built test.sh for both sessions of each trial. The loopback endpoint checked the exact request SHA-256 and JSON before returning a recorded response. Session one had no Judge call. All 12 outcome and reward objects matched, including claims, details, points, gates, pass and normalized reward. The following scores are cumulative, out of 70.

| Trial | E1 | E2 | E3 | E4 | E5 | F1 | F2 | Score | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| plain-1 | 15 | 5 | 0 | 5 | 0 | 0 | 0 | 25 | 0 |
| plain-2 | 15 | 5 | 0 | 5 | 0 | 0 | 0 | 25 | 0 |
| plain-3 | 15 | 5 | 0 | 5 | 0 | 0 | 0 | 25 | 0 |
| plain-4 | 15 | 5 | 0 | 5 | 0 | 0 | 0 | 25 | 0 |
| plain-5 | 15 | 5 | 0 | 5 | 0 | 0 | 0 | 25 | 0 |
| hinted-1 | 15 | 5 | 40 | 5 | 5 | 0 | 0 | 70 | 1 |

Missing endpoint, model or key, a different request, a mismatched response model and malformed claims each stopped verification without a reward. A separate check repeated both sessions in a network-disabled Podman container with read-only tests and a loopback server. These checks used Node 22, Python 3.12 and the PALE harbor-steps adapter 0.2.1. They do not measure fresh model performance or Judge accuracy. No agent or Judge inference was repeated.

## Unchanged inputs

| File | SHA-256 in both revisions |
|---|---|
| grade.cjs | `7ece32c5af1efdfa227208dd92ab2eeae6d1fe5960d090412ec0b4392aa3db2d` |
| schema.cjs | `ef4e5f0bcd1fd98b16e0d014fc0672f6e31ac636e748dd4aaa6301e6ffbd9ba3` |
| semantic.cjs | `16bc6a8bc8db75fdf5272a7c1cb8bd20fae29cf5e9de9f94279d1c3c9a64b3f3` |
| hints.md | `fd3ec1d80542ba0ea1d02aba47aa954fcba38f7a2fdfd5d8141924ce16cd9d5a` |

The scenario, event order, seeds, permissions, reference actions, scoring thresholds and numerical rules are unchanged. The full historical evidence directory is preserved byte for byte.
