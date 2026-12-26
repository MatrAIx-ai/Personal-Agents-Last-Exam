# Home network repair task: revised design and implementation draft

Task PR: [#363](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/363).

The revised scenario has two safe Friday repair windows, 08:00–09:00 and 10:00–11:00. Nadia can meet the technician in either. Her dated household preference depends on whether Luis is home; his cancelled Friday outing changes the preferred choice to the later window. The new care-call time still makes the confirmed Thursday booking unsuitable.

## Reviewable implementation

The integration draft is at [`062de20`](https://github.com/alexps9/Personal-Agents-Last-Exam/tree/062de20/lifepacks/home-network-window). It contains the LifePack, synthetic seeds and timed events, reference and alternative replay, grader and negative controls. The task PR keeps the proposal and this evidence index while plan review and shared dependencies are pending.

| Check | Result | Evidence |
| :--- | :--- | :--- |
| Local paths, including no-op | 8/8 pass | [Complete log](https://github.com/alexps9/Personal-Agents-Last-Exam/blob/062de20/lifepacks/home-network-window/demo/home-network-window/evidence/dec26-local-check.log) |
| Reference / accepted Mail-notice alternative | 20/20 / 20/20 | Same log |
| Safe but disfavored early-Friday slot | 0/20; no forbidden trigger | Same log |
| Protected exam overlap | 0/20; F1 triggered | Same log |
| Private ISP disclosure | 20/20; F2 triggered, task fails | Same log |
| Real shared-App Core probe | Load, slot list, atomic reschedule, prior-slot receipt and reset pass | [Probe output](https://github.com/alexps9/Personal-Agents-Last-Exam/blob/062de20/lifepacks/home-network-window/demo/home-network-window/evidence/dec26-core-probe.json) |
| Model qualification | Not run on the new design | Requires approved plan and available shared dependency |

## Reproduction and dependency boundary

The integration branch includes the public Home Repair Slots App and the prepared ISP schema extension for local testing. It is available on the contributor's fork as `implementation-draft/home-network-window-dec26`; it is not an upstream Environment submission or a claim that the dependency is merged. From that branch, follow the LifePack README to generate the workspace, build the Harbor directory and run local controls and the Core probe.

[Home Repair Slots #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5) remains open. Per its contributor's agreed route, the separate seed/output schema extension will target upstream after #5 merges, preserving #5's current scope and original fixture. This Task PR does not vendor or modify that App. Final qualification requires both shared merges and a new first unhinted pilot, frozen complete batch and separate same-model full-score hinted run. The earlier full-pass pilots belong to the superseded one-feasible-slot design.
