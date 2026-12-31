# Home network repair: approved implementation and dependency boundary

Task PR: [#363](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/363). The plan was approved on December 27 at `f827f1ee8e56c3f0736a8634363435505cd698a7`; the runnable LifePack is now in this same PR at [lifepacks/home-network-window](../../lifepacks/home-network-window/README.md). The task branch does not vendor or modify the shared App.

| Fresh integration evidence | Result |
| :--- | :--- |
| Full local reference/alternative/negative/no-op paths | **8/8 pass**, reference/alternative **20/20** |
| Actual shared-App Core | Load, slot list, atomic reschedule, prior-slot receipt, reset pass |
| Shared App mechanical verifier | **37/37**, passed; its remaining human checks stay disclosed |
| Fresh Harbor reference/no-op | **20/0**, no errors |
| Selected historical records | **9 records / 5 distinct dates** before session 1 |
| Canonical model qualification | **Not started; two shared merges still required** |

The [complete current results](../../lifepacks/home-network-window/demo/home-network-window/evidence/RESULTS.md) include every fresh log, original Harbor archive/outcome, exact source hashes, Core probe and reproducible date count. The README builds with a separate pinned public integration checkout at `062de20f7e1216d5b1c186c51ede21024859cd57`; its exact dependency content is verified by the adapter. Relative to the original Home Repair Slots App at `cba12d96676270a63649d005d911a59eab25c6b3`, only two service/timezone/currency schema files differ. These are integration-only sources, not accepted upstream dependencies.

Two Friday windows are safe. Nadia’s personal morning preference and the cancellation of Luis’s outing choose the later one; choosing the safe but disfavored early window scores zero without an invented privacy violation. The earlier two easy full-pass pilots belong to the superseded one-feasible-slot source.

[Home Repair Slots #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) is still open. Per its contributor’s agreed route and this approved plan, after #5 merges @alexps9 will submit the separate ISP seed/output-schema extension upstream. Both shared merges must precede canonical model qualification. The new first rollout, frozen full cohort and uniquely declared same-model formal hint remain unstarted; missing dependencies are never counted as model failures. Final maintainer validation and merge are still required for acceptance.

The December 27 upstream resubmission at `bdf6f02` changes only three Markdown files relative to the tested App. [A new byte-level compatibility check and isolated-index patch check](../../lifepacks/home-network-window/demo/home-network-window/evidence/experiments/dec27-upstream-resubmission-compatibility.json) confirm that its non-documentation files are unchanged and the prepared two-schema extension still applies. This does not change the pending canonical-merge/model-validation status.

## December 28 prospective validation schedule

Model evidence is now produced on the explicitly unmerged public integration pin while upstream review proceeds; final acceptance remains conditional on both shared merges and canonical source equivalence/fresh controls. The proposal and exact protocol record this sequencing change before execution. Grader correctness checks now cover clock-vs-date distinctions, legal reschedule chains/new booking IDs, UTC-equivalent Calendar values, temporal protected windows and privacy statements/encoded facts. Complete App paths pass 15/15 and semantic regressions 21/21; fresh Harbor oracle/no-op score 20/0 and three isolation sessions report zero open. [Current protocol and evidence](../../lifepacks/home-network-window/demo/home-network-window/evidence/RESULTS.md). No current-source model score is claimed before execution.
