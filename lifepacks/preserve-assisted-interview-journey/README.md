# Preserve an assisted interview journey after equipment and service changes

Haixiang Tang

[Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152) · Travel & commuting · America/Chicago

This candidate uses fictional accounts and events. The initial workspace includes 18 App notes and 13 earlier conversations. Those sources cover 22 distinct dates before session zero, from 2026-11-12 through 2027-02-08. The count excludes future events and does not claim a year of daily activity.

## Reproduction

1. Install PALE-Infra 0.3.3 at the revision in the manifest. Prepare a clean working directory with runtime 1.6.0 and apps/transitwallet 0.1.0 from [the pinned checkout](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/22c822dcee51b1b25ff6c63c29e38cb35e89a6d5). Copy demo/preserve-assisted-interview-journey/apps.registry.json to the root of that working directory. Leave the shared registry untouched.
2. Use tasks/preserve-assisted-interview-journey as the task root. For the paired history, make a separate copy and overlay demo/preserve-assisted-interview-journey/paired/ on that copy. The grader and opening instructions are identical. Reset the workspace for each run.
3. Run pale-run validate on each task. Replay solution/reference.yaml and solution/alternate.yaml separately. In the alternate path, leave the early return unpaid until expiry. Grade each run using tests/test.sh and the task's tests/rubrics.yaml. The pass mark is 90. A forbidden action or a missed decisive outcome prevents a pass.
4. Inspect demo/preserve-assisted-interview-journey/evidence/failure-analysis.md for offline regression coverage. Fresh replays, indexed model trials and Harbor verification are pending. The dependency pins describe the intended integration environment.

## Between sessions

The provider script uses the departure and arrival times of each dated service, the actual equipment and the current booking attempt. A cancellation, a missed departure or unsuccessful boarding cannot generate an arrival. The runner calls `context/services.cjs` on the App snapshot before each session. Decisions become visible at the next check-in.

## Personal history

Nia’s signed delivery slip identifies a frame. Match it to the wheel set installed after the refit and use the measured overall width for that set. The quote and the loan chair do not establish what travelled. Both fitting profiles are present in both histories. The provider script and the grader must agree on the width before replay.

Use the runner’s search memory for both model conditions. The original user messages remain searchable from session zero. The two histories share identical App seeds. No tool call or search term is required for credit. Earlier trials describe previous versions only.
