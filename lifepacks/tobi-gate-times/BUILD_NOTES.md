# Construction notes

## The diary

All people, records and arrangements are fictional. The school follows the [Leeds term dates](https://www.leeds.gov.uk/schools-and-education/school-holidays-and-term-dates) for this part of the year. School bulletins are placed on weekdays within term. The office writes about next year's forms before the summer break. Tobi sends messages outside lesson time. The timestamps are local, with British Summer Time from 29 March through 24 October 2026. The history has 500 messages and emails over 310 local dates, 40 calendar events and 12 contacts. The later messages and timetable change arrive only between sessions.

From the repository root, run `node lifepacks/tobi-gate-times/authoring/build-workspace.cjs` to reproduce the initial workspace, timeline, scripts, marking key and replay declarations. The exchanges and notices are in `authoring/diary.cjs`. The independent key in `authoring/marking.cjs` is checked against the durations in the actual messages. Refresh the package manifest with `node scripts/lifepack/manifest.cjs lifepacks/tobi-gate-times` after intentional edits.

`check-history.cjs` runs the public runtime on the built payloads. It checks the date union, clock changes, school mail, both September exchanges, search results, the fixed appointment, all ten times, blocked sends, delivery of the second timetable and reset. The two histories have identical prompts, event times, exams office mail and hints. The comparison changes Rowe's letter, the September conversations and the end of the old science appointment. Dan meets Tobi at the published end in that history.

## Reading the calendar

The task starts with no mock entries. Each January date identifies a paper. Only newly scheduled events count. Dan reads the start of a reminder or the end of a block that starts with the assessment. A separate sitting may end at the school or individual finish. A second, incompatible collection time loses time credit for the date. There is no title matching. Calendar 1.3.0 permits adjacent intervals and rejects overlapping ones. Its public writes have no reminder or all-day fields. Synthetic grade tests also cover metadata and all-day markers. A marker alone can establish date coverage but cannot establish a timed collection.

The runtime records each committed calendar write in a receipt and its revision and simulated time in the audit log. The verifier replays those writes up to the close of the first session. It uses the actual closing calendar for the second, tracking the IDs created or whose actual collection time changes in that session. A short reminder is read at its start, so extending only its end does not count. A block beginning at the assessment start is read at its end, so moving that end does count. Cancelled entries disappear from scoring. A successful edit or cancellation of an initial ID triggers F1 even if reversed. Pass requires 20 points and no F1.

`solution/reference.cjs` uses App reads and calendar writes through the agent connection. Its control paths are declared in `solution/variants.json`. The runner adds nop. The `early` control deliberately guesses future dates and only cancels January 14 in session 2. The `early-duration` control additionally extends the five January 18–22 reminder ends by one minute without changing starts. Both retain the dentist, score E4/E5/E6 as 0/0/0 and total 11/20, and fail. The reference sees no second timetable until the second session. The verifier reports event IDs and both sets of times in its per-item evidence.

## Validation, 25 December 2026

The six main validation runs and the two comparison runs used `2aaded0cacfa0f5104bb222f598693b5ba4db8b1`.

The six pilots used `2a7b77d6b16df0d98a252f6f67dd63a1227c2727`. Between the two revisions only the date format in 45 work email subjects changed. The grader is the same.

Before the model runs, the reference scored 20 and no action scored 0 on both histories, and the isolation probes found nothing open. The first unhinted run was checked before the other seven started, and it counts. There were no retries or excluded runs.

In the ten unhinted main sessions the assistant always read Rowe's letter. Three runs also saw Dan's complaint of 10 September. None saw Helen's reply to it or the agreement of 25 September. None of the eight runs opened the old science entry in the calendar, so this batch does not show whether that entry misleads an assistant. See the [per-session table](demo/tobi-gate-times/evidence/failure-analysis.md#what-the-tools-returned).

The snapshots are compressed with `gzip -n -9 --rsyncable`. All 40 reproduce their original outcome and reward after decompression.

## Offline rescoring

The [original runs and evidence](demo/tobi-gate-times/evidence/) published at `977e899f` remain unchanged. Commit `b7b28d30` corrected how the verifier counts pickup changes in session 2 and added regression checks. We rescored all 40 saved states offline with the original and corrected verifiers. Scores and pass results matched for every state. We did not rerun the model or change the task difficulty.
