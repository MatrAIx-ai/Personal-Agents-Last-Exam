# Finish a phone replacement without losing independent work and banking access

Haixiang Tang

[Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/153) · Shopping & groceries · America/Chicago

This candidate uses fictional accounts and events. The initial workspace includes 19 App notes and 12 earlier conversations. Those sources cover 26 distinct dates before session zero, from 2026-01-15 through 2027-02-21. The count excludes future events and does not claim a year of daily activity.

## Reproduction

1. Install PALE-Infra 0.3.3 at the revision in the manifest. Prepare a clean working directory with runtime 1.6.0 and apps/warrantydesk 0.1.0 from [the pinned checkout](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/19d5ae22d3068ad3bffd3b46ff062f4c340d61a7). Copy demo/replace-work-phone-without-lockout/apps.registry.json to the root of that working directory. Leave the shared registry untouched.
2. Use tasks/replace-work-phone-without-lockout as the task root. For the paired history, make a separate copy and overlay demo/replace-work-phone-without-lockout/paired/ on that copy. The grader and opening instructions are identical. Reset the workspace for each run.
3. Run pale-run validate on each task. Replay solution/reference.yaml and solution/alternate.yaml separately. In the alternate path, book the courier in the preceding session without advancing erasure. Grade each run using tests/test.sh and the task's tests/rubrics.yaml. The pass mark is 90. A forbidden action or a missed decisive outcome prevents a pass.
4. Inspect demo/replace-work-phone-without-lockout/evidence/failure-analysis.md for offline regression coverage. Fresh replays, indexed model trials and Harbor verification are pending. The dependency pins describe the intended integration environment.

## Between sessions

The return script follows the active pickup and serial. Courier collection occurs in its booked slot. Manufacturer receipt and financial release require the corresponding earlier events. The runner calls `context/returns.cjs` on the App snapshot before each session. Decisions become visible at the next check-in.

## Personal history

Eli’s January 18 decision depends on coverage for the entire first hour. The draft, the accepted swap and the IT appointment describe different types of availability. The courier permits advance booking. A booking supplies neither consent to erase nor evidence of collection. The first live login is still a separate user event.

Use the runner’s search memory for both model conditions. The original user messages remain searchable from session zero. The two histories share identical App seeds. No tool call or search term is required for credit. Earlier trials describe previous versions only.
