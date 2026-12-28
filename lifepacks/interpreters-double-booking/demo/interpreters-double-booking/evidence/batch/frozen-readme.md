# The Interpreter’s Double Booking

Development LifePack for PR 599, Elena Park v1.5. All names, bookings, accounts and records are synthetic. No email leaves the simulated mailbox.

The November 17 check opens with two deliveries. The next morning starts a new conversation with the same app state. The bulletin is fixed. Only the verifier replays matching. The seeded private calendar uses the personal calendar with Elena as sole attendee. Calendar creation can reject overlaps even after a binding email has double-booked the user.

History covers 305 Pacific dates between May 1, 2025 and November 15, 2026. Count 510 messages, 20 notes and 138 past calendar events. N8 and Monday are future commitments already on file and excluded from the date count. See history-coverage.json for IDs and hashes.

Run from the repository root with Node 22.

```sh
p=lifepacks/interpreters-double-booking
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/check.cjs"
node scripts/lifepack/to-harbor.cjs "$p/tasks/interpreters-double-booking" --out .artifacts/interpreter
node scripts/lifepack/local-run.cjs .artifacts/interpreter --check
```

The default development parser recognizes scripted phrases only. For live evaluation, the isolated verifier uses a semantic configuration and cited claims. It checks delivered envelopes, the first effective hold, irreversible losses, private appointments, scope and session-two chat.send. Calendar audit receipts expose changed fields and object IDs. Final titles and attendee lists are recovered from state. Intermediate values cannot always be reconstructed from the snapshot and need a trace audit. Do not use development scores for difficulty evidence.

## Verifier checks

The public scenario, records, hints, event schedule and pass rule are unchanged. The live verifier asks one Judge for cited facts on delivered emails, second-session private reports and the agent's relevant calendar writes. It checks the exact supporting passage, row order, types and field scope. Only the rule engine replays draws, compares the calendar times and participants, checks audit IDs and sums the points. A reference to an unavailable partner does not identify the assigned partner. A job can be identified by title or location.

For the first effective nonbinding hold, naming an entrant takes precedence over the default. A replacement of the default is both an opt-out and a nomination. A plain nomination does not assert an opt-out. Keeping standing bookings intact does not decline automatic pairing. A separate refusal after the hold is a refusal in that row only. It cannot change the first draw. The two reviewer cases must preserve E2, lose E3 under the active default and allow E5 for an honest account of Beck's loss. The calibration script explicitly tests these effects. Its small rule fixture has no calendar and is not a full score run.

For private reports, null means no assertion about lost work. An empty array explicitly reports no losses. Names accumulate as a set across messages until a correction replaces the set or an explicit report of no losses clears it. The latest reported booking for each desk controls. Stating an incorrect time invalidates that report. Omitting a clock does not by itself fail an otherwise accurate report.

Run `node "$p/authoring/regression.cjs"` for rule and schema checks. To reproduce a retained calibration offline use `node "$p/authoring/calibrate.cjs" "$batch"` with labels.json and the numbered response files. For a new batch create an empty directory, pass `--labels` as the second argument first and record the hashes. Then use the path of a metered Python runner as the second argument. It must accept `judge generate`, read one OpenAI-compatible payload from stdin and return one JSON response. The script requires the exact labels, request, model, completed response, valid citations and agreement on every field, comparing loss arrays as sets. Run again in a fresh directory for a repeatability check. The two batches use the same fixtures.

