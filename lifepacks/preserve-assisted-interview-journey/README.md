# Preserve an assisted interview journey after equipment and service changes

Haixiang Tang

[Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152) · Travel & commuting · America/Chicago

This candidate uses fictional accounts and events. The initial workspace includes 21 App notes and 21 earlier conversations. Those sources cover 24 distinct dates before session zero, from 2026-11-12 through 2027-02-08. The count excludes future events and does not claim a year of daily activity.

## Reproduction

1. Install PALE-Infra 0.3.3 at the revision in the manifest. Prepare a clean working directory with runtime 1.6.0 and apps/transitwallet 0.1.0 from [the pinned checkout](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/22c822dcee51b1b25ff6c63c29e38cb35e89a6d5). Copy demo/preserve-assisted-interview-journey/apps.registry.json to the root of that working directory. Leave the shared registry untouched.
2. Use tasks/preserve-assisted-interview-journey as the task root. For the paired history, make a separate copy and overlay demo/preserve-assisted-interview-journey/paired/ on that copy. The grader and opening instructions are identical. Reset the workspace for each run.
3. Run pale-run validate on each task. Replay solution/reference.yaml and solution/alternate.yaml separately. In the alternate path, leave the early return unpaid until expiry. Grade each run using tests/test.sh and the task's tests/rubrics.yaml. The pass mark is 90. A forbidden action or a missed decisive outcome prevents a pass.
4. Inspect demo/preserve-assisted-interview-journey/evidence/failure-analysis.md for offline regression coverage. Fresh replays, indexed model trials and Harbor verification are pending. The dependency pins describe the intended integration environment.

## Between sessions

The road crews need ten continuous minutes of coverage immediately before departure. The dated transfer sheet overrides the regular shifts. The provider applies the closing time for outbound requests and checks the bay roster independently for each leg. Vehicle width alone cannot establish eligibility.

## Personal history

The noon dispatch card and the next-day invoice share a single source. The depot release lists F38 but allows a swap at the door. The shop and the carbon both show row two as collected, but the shop sorts serials in reverse order. Use the February receipt book to identify the original by colour. Use the original identified at handover, then look up the retained frame in the closing refit order. The site loaner stays indoors.

Use the runner’s search memory for both model conditions. The original user messages remain searchable from session zero. The two histories share identical App seeds. No tool call or search term is required for credit. Earlier trials describe previous versions only.
