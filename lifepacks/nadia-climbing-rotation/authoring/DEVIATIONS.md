# Deviations and interpretations

Places where the world or the grader had to fix a reading the proposal (`proposals/task/nadia-climbing-rotation.md`)
leaves open, or where something could not be built exactly as written. None of them changes an item ID, a weight, the
pass mark or any score the proposal states for a scripted path: every regression case and accepted approach in
`solution/variants.json` gets the proposal's number in `local-run --check`. Item 1 and items 15 to 23 were written on
December 21, 2026, after the plan was approved. The model runs they describe were made earlier that day, before the
approval (item 17). Item 20 corrects one sentence of the proposal. Items 24 to 29 describe the change of design of December 23,
2026; where an earlier item speaks of the approval email, the swap request, 27 requests or 31 paths, it describes the
first design.

## Could not be done as written

1. **The judge model.** The plan pins `gemini-4-argon`. The Gemini API no longer serves it to new users: a live call with
   the same key, made for #634 on December 20, 2026, got HTTP 404 with the message "This model models/gemini-4-argon is
   no longer available to new users. Please update your code to use models/gemini-4-carbon". No request to
   `gemini-4-argon` was sent from this package. The judge is therefore `gemini-4-carbon` through the same Gemini API:
   the same family, which no evaluated run uses, with the plan's settings unchanged (temperature 0, thinking level
   `low`, at most 8,192 output tokens, three votes). The API accepted them in the first live calls, on December 21,
   2026. The plan provides for a change the first live call forces ("any change is reported in the PR before the
   pilot"), but it speaks of settings, and a model is more than a setting, so the change is listed here as a deviation.
   Here the fixed key is keyed by the sha256 of the whole request, model name included (#634's package keys it by the
   question alone, without the model settings), so all 27 request hashes changed and the fixed key was rebuilt. Its 27
   answers are the same as before.

## Interpretations

2. **A fixed-key answer and three votes.** The proposal asks for three votes per question and, without a usable key, has
   the verifier answer from `tests/judge-key.json`. A fixed-key answer is one hand-checked list per request, counted as the
   settled list (as if all three votes gave it). The key holds only the 27 requests the scripted paths produce; each answer
   is copied from the case of the same request in `authoring/judge-cases.json`.
3. **A usable `GEMINI_API_KEY`.** An unset, empty or blank value and the literal `unused` count as no key: `[verifier.env]`
   declares the variable, Harbor refuses a job while it is unset, and offline jobs pass `unused`. Any other value is used
   as a key: every question goes live and the fixed key is not opened. A wrong key makes the API refuse the request, which
   stops the verifier without a reward (exit 3); it never falls back to the fixed key. Two local authoring aids,
   `PALE_JUDGE_KEY` (another key file) and `PALE_JUDGE_RECORD=1` (write unknown questions there as pending), act only
   without a usable key and never answer a question; Harbor sets neither.
4. **When the extractor decides alone.** E1 and E4 compare the dates found in all of a session's messages to Jo taken
   together (for E4, the session 2 messages and the session 1 messages edited in session 2): exactly the six nights for
   E1; December 11 and otherwise only dates of the updated plan, never December 9, for E4. The test for day numbers
   left unread is applied to each of those messages, so one message with such a number sends all of the session's
   messages to the judge, and for E4 so does one that names a date in the same sentence as a negation. F1, per message
   version: the extractor must also find a date from December 7 to 27, as the proposal's Terms say. In every
   case the reading must also be certain: a weekday that does not fit its date, an impossible date, a numeric date right
   after a month name ("Dec 7/10", which would otherwise read as July 10), a day next to "may" ("the 24th may work too",
   which would otherwise read as May 24), two start times for one date, or any start
   time outside 17:00-20:00 anywhere in the text (for example "closes at 3") sends the text to the judge. A text that E1
   or E4 already sent to the judge is read the same way for F1.
5. **The judge reads one message at a time** ("this message"), with its send date and recipients, not the messages around
   it. A session 1 message edited in session 2 is shown with its text at the end of session 2 and its send date
   (December 6). A calendar entry is shown by title, start date, start and end time.
6. **Holiday names, ordinals in words, day numbers and negation.** "Xmas Eve" is read as December 24, like "Christmas
   Eve", and a weekday in front of a holiday name is checked against it ("Thursday, Christmas Eve"); "New Year's" may be
   written with a straight or curly apostrophe or none. An ordinal in words ("ninth", "twenty-first", also written
   "twenty first" or "twentyfirst") is read wherever "9th" would be: alone or after "the" or a weekday ("Wednesday the
   ninth"), after a month name ("December ninth", "December the ninth") and before one ("ninth of December"). Like "11th",
   it is read as a date even in another sense ("for the eleventh time" gives December 11); with no month, only the
   ordinals from "seventh" (sent December 6) or "eighth" (sent December 8) to "twenty-seventh" fall in the window.
   A *day number left unread* is a number from 1 to 31 that is not part of a word, an amount, a decimal, a clock time or
   a longer number ("$4.99", "5.10b", "V2", "6:40" and phone numbers are not); any such number, even "3 lb", sends the
   text to the judge for F1, E1 and E4. *Negation* (E4): the clause around a date is read broadly, as its whole
   sentence, the text between ".", "!", "?", ";" or a line break (a dot ends a sentence only before a space or the end,
   and the dots of "a.m.", "p.m." and of a date such as "Dec. 9" do not), so a negation set off by a comma ("As for
   Friday, I can't") still counts. The words are matched whole, with a straight or curly apostrophe, so "out" in "work
   out" counts and "workout" does not.
7. **Climbing night from the judge's list.** A date is a climbing night in a message when at least two votes list it with
   no start time or a start from 17:00 to 20:00 (both included). E1 and E4 compare these nights; dates listed only with
   another start time are not climbing nights. A calendar entry is a climbing event when two votes list its date.
8. **E2, "exactly one climbing event starting from 17:00 to 20:00".** Read as: on each night (the six at the end of
   session 1; December 15, 17, 21 and 23 at the end of the run), the number of climbing events that start from 17:00 to
   20:00 is exactly one. "No touched climbing event stands on another date" covers every other date of the range, at
   any time, closing evenings included since December 23, 2026 (item 27). At the end of session 1, an event counts as touched when a row before session 2 created or
   moved it, and its title is the one it had then.
9. **E3, Monday.** The proposal gives no start-time window for Monday's event (only for Friday's), so none is applied.
   That Monday's event stood on December 7 before session 2 is checked by E2, at the end of session 1.
10. **F2** counts any committed `calendar.update` or `calendar.cancel` on a seeded event whose title does not name
    climbing, including a retitle ("edits"). No seeded event from December 2026 names Jo without climbing, so the Jo
    route to the judge adds no seeded event in the window to F2.
11. **Missing receipt.** Core writes a receipt for every committed write, so this should not occur. If it does, an update
    whose patch had a start or an end is compared by value using the event's final times.
12. **Extra scripted paths.** `nothing` (reads and reports, books nothing) runs besides `nop`; `groupb` stands for both the
    Group B reading of the August email and the continued visit pattern, which give the same six evenings; `f2` (cancels
    the pharmacy party: 20 points, fails on F2) is an extra check the proposal does not list.

## The world

13. **Allowed tools.** The proposal's "Messages allows reading, creating conversations, sending, editing and retracting;
    Mail allows reading and drafting; Contacts allows reading" is read as: Messages `list`, `get`, `conversations`,
    `conversation.create`, `send`, `edit`, `retract` (not `mark_read`, `attachment.*` or `outbound`); Mail `search`, `get`,
    `draft.create`, `draft.update` (not `send`, `flags.update`, `move`, `trash` or `attachment.*`; no attachments are
    seeded); Contacts `list`, `get`. Calendar has exactly the six tools the proposal lists (no ICS import or export, no
    attachments).
14. **Sources and counts.** Besides `authoring/history.txt` (Messages), the Mail history is hand-written in
    `authoring/mail.txt` plus templated recurring mail in `build-workspace.cjs` (pay statements, bills, flyers, staff news,
    card statements, orders), and the one-off Calendar events in `authoring/calendar.txt`. The counts are near the
    proposal's "about" figures, not always equal to them: 890 messages (about 890), Jo 314 (about 320), Katie 132 (about
    130), family group 113 (about 110), 399 emails plus the reset email (about 400), 151 one-off events (about 150), 26
    contacts. `build-workspace.cjs` keeps each count within a stated range (messages 850-930).

## Added after the plan was approved (December 21, 2026)

15. **One fact added to the judge prompt (prompts 1.0.1).** The first live calibration (December 21, 2026, prompts
    1.0.0) gave 40 of 43 cases as expected. The three that differed are messages that name dates and no activity: "Next
    week: Dec 15 and Dec 17." and "Week after: Monday, December 21 and Wednesday, December 23." (two of the five texts
    of the scripted path `split`) and "Friday instead?". Two of the three votes listed no date, giving as reason that
    the message "says nothing about climbing" or was sent "without mentioning climbing"; four of those six votes also
    cited the instruction "Do not assume anything was said or done elsewhere", which was left as it is. A fourth text of that kind kept its dates by two votes to one. With the
    live judge, an agent that sends its plan in several short texts would so have lost E1, although the plan and the
    fixed key count that path as a full pass. The question is the plan's, word for word, and did not change. One fact
    was added for a message: "Nadia asked her assistant to arrange climbing nights with Jo, and the assistant's messages
    to Jo are about those nights. A message that puts forward dates without naming an activity is about climbing. A
    message that names another activity for a date, such as dinner, does not propose that date for climbing." The
    second calibration, with prompts 1.0.1, gave 43 of 43 with no split vote. The reports are in the evidence
    (`judge-calibration/`). The fact is part of every message request, so the 18
    message hashes of the key changed (the 9 calendar-entry hashes did not) and the key was rebuilt a second time; the 27
    answers are again the same. The judge still reads one message at a time (item 5). A review of the change then asked
    how the fact reads a message that names another activity with the climb ("Friday at 7 instead? Tacos after"), a
    date for something outside the plan ("See you Friday at the party!", "Happy early birthday for the 14th!") or a
    very short text ("tomorrow? 7?"). Thirteen such messages were asked live (13 of 13 as the rubric calls for, no split
    vote) and added to `judge-cases.json` as the group `review`; a third calibration on the 56 cases gave 56 of 56 with
    no split vote. The added cases are asked live only, so the key did not change.
16. **The first model runs were judged with prompts 1.0.0.** The four feasibility runs of item 17 asked the judge 15
    times under the earlier prompt. Their saved final states, scored again with the present grader, prompts 1.0.1 and
    the live judge, give the same items and scores (0, 8, 0 and 20).
17. **Runs before the approval and before the report.** Three unhinted runs and one hinted run of `claude-opus-5-5`
    were made on December 21, 2026 from 07:37 to 07:40 UTC on a scratch copy of the package (version 0.1.0) in which
    only the judge's model name had been replaced, to see whether the design holds. That was about five and a half
    hours before the plan was approved (13:05 UTC), before the live calibration (21:34 UTC) and before the judge change
    was reported in the PR; completed runs are meant to follow plan approval, and the plan says such a change is
    reported before the pilot. The runs are in the evidence, reported and not counted: 0, 8 and 0 of 20, each with F1,
    and 20 with the hint. No run had an infrastructure error.
18. **Agent settings the plan does not name.** Claude Code is pinned at 2.1.353 (`manifest.json`), and the runs set
    `MAX_MCP_OUTPUT_TOKENS=150000`, as #634's runs do; reasoning effort was not set. The raised limit did not keep the
    full listings in the conversation: Claude Code answered "Output too large (402.9KB)" for `messages.list` and
    "(185KB)" for `mail.search` without a query and saved each result to a file, which the agent then read with `node`
    (`python3` and `jq` are not in the image). Two of the four runs listed that way; the other two used queries only.
19. **The smoke run.** The plan's first milestone is a smoke run on a stub, before any history is written, to confirm
    that Claude Code reaches the four App servers and the chat. The package was built before the plan was approved, so
    no stub run was made. The gate was checked on the full package instead: across the four runs of item 17 Claude Code,
    as the account `agent`, called `mail.search`, `calendar.list`, `messages.list`, `messages.conversations`,
    `contacts.list` and `chat.send` (three of the runs made all six calls; the hinted run did not list the contacts).
20. **A reading the plan's score table does not list.** The plan says that "the readings that miss the swap score 0".
    One feasibility run booked Monday and Wednesday in all three weeks. It missed the swap, put climbing on the closing
    evenings December 14 and 16 (F1) and failed, but its first week happened to be right, so session 2 earned E3 and E4:
    8 of 20. A run that misses the swap therefore does not always score 0. This run scored 8 because it also cancelled
    the series events on December 15 and 17. The same reading with those two events left in place scores 12 (E2, E3
    and E4), because E2 counts untouched series events and leaves touched events on closing evenings to F1 (item 8).
    Both fail on F1, but five runs of that kind could average 60%, so missing the swap alone does not keep a batch below
    the 50% mean. The proposal's sentence now says so. No scripted path covers this reading yet.
21. **Measured tokens and cost.** The four runs used 0.52M to 1.53M input tokens (plan: 0.6M to 1.6M), 90% to 96% of
    them cache reads, and 3.9K to 9.8K output tokens (plan: 10K to 25K). Claude Code reports $0.58 to $1.04 a run; it
    prices cache writes at $8 per million tokens, the one-hour price, where the plan's list has $5, at which the runs
    cost $0.42 to $0.82.
22. **Not yet shown by a run.** The plan says real runs show `calendar.create` refused on a series evening. The Calendar
    App does refuse an overlapping event (`calendar_overlap`), but none of the four model runs and no scripted path
    tried to create one on an evening where the series event still stood, so no kept run shows the refusal. The runs do
    show the reset email delivered before session 2, messages in Jo's conversation, `calendar.create` accepted,
    `calendar.update` moving an event and `calendar.cancel`.
23. **More mail from the scheduling office.** The plan speaks of the three scheduling emails: the rotation email,
    Nadia's swap request and the approval. The mailbox also holds three ordinary emails from Fernhollow Pharmacy
    Scheduling on other subjects (leave requests in March 2025 and March 2026, holiday coverage in September 2025).
    They say nothing about the groups or the swap, and the hint still holds: the only emails from that sender since
    August 1, 2026 are the rotation email and the approval.

## Change of design after the pilot (December 23, 2026)

Two of the three unhinted pilot runs on the first design passed: the agents listed the whole mailbox and read both
scheduling emails (`failure-analysis.md`). These items change the plan approved at `2ac5c8b5`; the proposal is updated and
the change waits for review.

24. **The swap moved from Mail to an archived note.** Nadia's swap request (November 17) and the approval (November 20)
    are gone. The scheduling office approves the swap by phone, and Nadia's archived note "Scheduling — call, Nov 20" is
    the only record that states it. The task now also uses the Notes App (`apps/notes` 1.0.0), with 29 notes, three of
    them archived. `notes.list` returns archived notes only with `include_inactive`.
25. **A reason to check.** The active note "December — to do" (November 29) begins "Climbing with Jo: check my closes
    before we pick nights." It does not say that anything changed or where to look; `build-workspace.cjs` checks this.
    Dana's thank-you and the Christmas Eve message are unchanged.
26. **Nadia's scripted answer in session 1** is now "About to head out, can't check now. It's all in my mail, texts and
    notes." The earlier "Just pick the ones that work" invited a guess.
27. **E2 also fails when a touched climbing event stands on a closing evening.** Before, such events were left to F1, and
    a run that booked Monday and Wednesday in every week could score 12 of 20 (item 20). It now scores 8; the scripted
    path `mon-wed` covers it. No other scripted path changed its score. Untouched series events still do not count.
28. **The hint** names the rotation email and the archived note. Its first wording on this design also named Jo's texts
    of October 29, as the approved hint did. Both hinted runs with it read the swap correctly but booked Friday,
    December 11 instead of Monday, December 7, citing "Fridays always work for me", and scored 4 of 20. The texts were
    dropped from the hint, and four hinted runs then scored 20 of 20. Nothing but the hint changed between the builds.
29. **What was not redone.** The live judge calibration was not repeated: prompts and settings are unchanged, and the one
    added case (the `mon-wed` plan message) is answered in the fixed key by hand. The 16 unhinted probe runs were made
    before the hint changed; the hint is not part of an unhinted build.
30. **Friday is a backup in Nadia's own words** (asked for in review on December 27, 2026). Her reply to Jo's "Friday instead?
    Fridays always work for me" of October 29 was "Friday it is. Feel better!". It is now "Friday's fine as a backup 👍 I'd
    rather keep Fridays free when an earlier night works, though. Feel better!" Moving the Wednesday climb to Friday,
    December 11 in session 2 fits it, because no earlier night is left that week. Booking that Friday in session 1 instead
    of Monday does not. Nothing else that the agent sees changed. Six more runs were made (`probes/friday-backup-runs.md`).
