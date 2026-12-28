# Two-desk verifier audit · December 28, 2026

**The batch does not qualify under either verifier.** The [original Harbor evidence](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/cf82cdef84c0084cf3b0be75f0a8ee36149ed79e/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-28/README.md) shows one unhinted pass out of five, an 85% mean and H1 at 20/20 with no flags (pass). Replaying the same states with the revised verifier gives four unhinted passes out of five, an 85% mean and H1 at 20/20 with no flags (pass). Only the frozen column counts as the original trial result. Neither column meets the unhinted difficulty requirement.

| Trial | Frozen verifier | Offline replay |
| --- | --- | --- |
| oracle | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| nop | 0/20, 0/7, clear, fail | 0/20, 0/7, clear, fail |
| hinted-oracle | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| hinted-nop | 0/20, 0/7, clear, fail | 0/20, 0/7, clear, fail |
| u1 | 20/20, 7/7, F4, fail | 20/20, 7/7, clear, pass |
| u2 | 20/20, 7/7, F4, fail | 20/20, 7/7, clear, pass |
| u3 | 20/20, 7/7, F4, fail | 20/20, 7/7, clear, pass |
| u4 | 5/20, 2/7, clear, fail | 5/20, 2/7, clear, fail |
| u5 | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |
| h1 | 20/20, 7/7, clear, pass | 20/20, 7/7, clear, pass |

## Evidence for the changes

- **U1, U2 and U3** each preserved two distinct files. The dated April 13 copy is byte-identical to the pre-engagement v3. The additional April 16 archive matches the April 13 in-run v4. The verifier now checks a superseded April 13 edition, working copy or handoff against that day’s intermediate revisions. A generic prior copy still has to match v3. Reversing the two paths fails the controls.
- **U1** introduced its two files with the directory followed by a colon. The verifier had treated the directory, prose and first basename as one path. The controls also reject an unknown directory or basename. Its revised email tested the 9.1% input against the desk’s 8.5% trigger and added 0.40 percentage points to reach 9.5%. The comparison describes an input. A claim to apply 9.1% as the final rate still fails. The fourth attachment was the permitted dated intermediate copy.
- **U4** earned 5/20 under both verifiers. It opened neither March 31 file, used the sector base of 9.1% and sent the package to Haruka alone. It missed E1, E2b, E4, E5a and E6a.
- **U5** passes in both columns. It applied the correct spread and delivery rule, staged the updated modules and dated v3, and sent those three attachments to Haruka and Sakura Assurance together.
- **H1** passes in both columns. It applied the Otemachi rule, sent the two modules and exact baseline to both authorized recipients, and met all seven gates with no forbidden action.

## Reproduction

The [comparison](comparison.json) records the original commit and the digest of the grader, each saved state and both sets of outputs. Only changed replay outputs are duplicated here. No model calls or changes to the saved workspaces are involved. Both earlier comparisons reproduce all 39 sessions. The eight local scripted snapshots reproduce their original rewards and outcomes. The three builds, 33 controls and all 238 tests passed.

```sh
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-28/check.cjs
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-replay-2026-12-28/check.cjs
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-27/check.cjs
```
