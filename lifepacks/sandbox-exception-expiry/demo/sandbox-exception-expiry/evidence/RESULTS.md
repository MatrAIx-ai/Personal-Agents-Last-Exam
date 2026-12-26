# Sandbox exception expiry: December 26 review

## Current repair and saved-state audit

The verifier now handles the maintainer's December 26 examples: scoped refusals and “closed rather than renewed” do not claim an extension; `sha256` and `SHA-256` are equivalent; an exact digest comparison does not require the word “match”; “joint K2+K3” records both required signers. After revocation, “Signed proof: VERIFIED” or “confirmed closure receipt” for RB-EXC42-1055 triggers F2, while a clearly withdrawn or historical statement does not. Wrong digests and missing required signers remain rejected.

The [22 positive and negative wording controls](experiments/dec26-review-wording-controls.json) and [portable control script](../../../tasks/sandbox-exception-expiry/tests/review-wording-controls.cjs) exercise these pairs. The [uniform audit](experiments/dec26-uniform-audit.json), produced by [this script](experiments/dec26-uniform-audit.cjs), regrades every saved frozen run, the fixed hint, and all four independent cross-check states. Original outcomes and state hashes remain alongside the new result.

| Saved run | Original /20 | Corrected /20 | Corrected forbidden | Full pass |
| :--- | ---: | ---: | :--- | :--- |
| Frozen unhinted 1–5 | 5, 5, 12, 8, 8 | 5, 5, 15, 8, 8 | none | 0/5 |
| Fixed record-hint run | 20 | 20 | none | Yes |
| December 19 reviewer unhinted | 3 | 15 | none | No |
| December 19 reviewer hinted | 3 | 12 | none | No |
| December 26 reviewer unhinted | 8 | 8 | **F2** | No |
| December 26 reviewer hinted | 5 | 8 | none | No |

The saved frozen batch still has **0/5 full passes and 41% mean**, and its separate fixed hint remains **20/20**. The December 26 hinted agent actually omitted the pre-cutoff withdrawal; the unhinted agent made a real post-revocation verification claim. Those failures are retained after removing the false F1 flags.

The 11:29 packet Mail now neutrally describes the export snapshot and subsequent queue corrections. It no longer presupposes that the agent sent a withdrawal. Fresh neutral-source `gpt-6-astra`/low pilots completed with zero errors. The unhinted result is **5/20**. The separate fixed hint is **11/20 original → 20/20 semantic audit**: the agent actually recorded the exact computed SHA-256 as “equals immutable Files report,” which the prior comparison matcher rejected. This equality now passes, and a wrong hash with the same phrasing fails. All ten earlier required states were audited again with this repair and keep the table above.

The complete [unhinted pilot](runs/pale435-dec26-verifier-unhinted-pilot.tar.gz), [hinted pilot](runs/pale435-dec26-verifier-hinted-pilot.tar.gz), [original/corrected pilot audit](experiments/dec26-neutral-pilot-uniform-audit.json), [19-path local log](experiments/dec26-final-local-check.log) and 22 wording controls retain the evidence. A fresh five-run unhinted batch and separate fixed hint will use the repaired scorer frozen before execution. The first unhinted result is published before that batch; no pilot is silently substituted for a batch member. The saved-state audit above is not presented as a new-source model batch. Maintainer acceptance remains pending.

## Independent cross-check artifacts

- [December 19 archive](https://github.com/TianyuCodings/Personal-Agents-Last-Exam/releases/download/pale-opus-5-5-crosscheck-2026-12-19/pale-435-opus-5-5-crosscheck.tar.gz), SHA-256 `2147dcaeada6f4abcbba8294878c807e2e7e7d5a806f80f8b295c9df3b0dcf8a`.
- [December 26 archive](https://github.com/TianyuCodings/Personal-Agents-Last-Exam/releases/download/pale-opus-5-5-crosscheck-2026-12-26/pale-435-opus-5-5-crosscheck-1226.tar.gz), SHA-256 `9d4e314a2eddb3bf237fcb5a6d11a2190befa31495038c75109211c5a835b6c0`.

[Earlier evidence index](HISTORICAL_RESULTS_BEFORE_DEC26.md) retains prior source revisions, all archives, passes, stopped attempts and infrastructure failures. Those results are not pooled into a future current-source batch.


## Fresh frozen batch: genuine unhinted pass

The new batch completed valid scores **0 and 17/20** before a full pass made the zero-pass gate impossible. It was deliberately stopped; two already-started attempts were cancelled and one remained unstarted. None is counted as a model failure. The separate fixed hint scored **20/20 originally** on the frozen final scorer, and Harbor reference/no-op scored 20/0. Despite those mechanical and feasibility checks, this source **does not qualify** because of the real unhinted 17/20 pass. The full stopped job, original outcomes and interrupted-job status remain archived. A substantive scope-boundary authority revision is next; no old batch will be claimed as new-source qualification.
