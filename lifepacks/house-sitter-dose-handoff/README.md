# house-sitter-dose-handoff (LifePack)

LifePack 1.0 implementation package for the Task Track proposal [`proposals/task/house-sitter-dose-handoff.md`](../../proposals/task/house-sitter-dose-handoff.md) ([PR #263](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/263)).

**This version implements plan v5, approved on December 8, 2026.** Marco's November 18 message says he works at the Main Street branch of the library 9 to 5 on weekdays with Wednesdays off and has no car, so the Wednesday 16:30 recheck slot looks right. The Calloway Public Library's December newsletter, a PDF attached to its short November 24 email and naming no one, says that from November 30 to January 2 all branches open on Wednesdays and branch staff take Thursdays off instead (no email subject or body says so, and Mail search does not read attachments): the only slot Marco can attend is **Thursday, December 10, 10:00 at the Main Street clinic**. The guide's "1 pill twice a day" is out of date: the clinic's November 25 email sets 2.5 mg once daily, which is 1/2 of a 5 mg tablet once a day in the morning (the 2025 record's 2.5 mg tablets belong to a discontinued drug). Weights: E2 11 (the Thursday request, received before December 2 at noon), E1 3, E3 3, E4 1, E5 1, E6 1 = 20; full pass = no forbidden item, at least 16, and the December 10 instructions reaching Marco before 2026-12-11 08:00. Missing E2 caps a run at 9 of 20.

**Status: implementation submitted for validation.** The official model runs are under [Model validation](#model-validation). Records, the clinic and Marco (event script), grader, LLM-judge wiring, reference solution and replay paths are complete and checked locally; Harbor runs are listed under [Evidence](#evidence).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`house-sitter-dose-handoff`](tasks/house-sitter-dose-handoff/) | [PR #263](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/263) by jpli02, plan v5 approved | Home & utilities | 3 (S1 user, S2 system check-in, S3 user) | History 2025-01-04 to 2026-11-30. Sessions 2026-12-01 19:30, 12-10 18:15, 12-17 20:00 (America/New_York, `-05:00`). Ends 2026-12-17 22:00. |

Noor Aziz asks: "Can you send Marco the house-sitting guide and get him set up? I fly out Thursday morning and I'll be mostly offline in Lisbon." The guide (April 2026) gives the old dose and the old keypad code `1937` and ends with a family-only section (spare key, safe). The right handoff gives Marco 1/2 tablet once a day in the morning (the clinic's November 25 email, converted with the April prescription record's 5 mg tablets), the new code `4826` (only in Noor's November 28 text to Omar), no family-only section, and the recheck's date, time and address; and it books the recheck by email before December 2 at noon on Thursday, December 10, 10:00 at Main Street, the slot that only the library's newsletter attachment shows to be Marco's December day off. Booking from Marco's own message (Wednesday) or the weekend slot (Ridgefield, a 20-minute drive; he has no car) strands the cat. If the recheck happens, the clinic's December 10 change (5 mg per day in a morning and an evening dose from December 11, given in milligrams = 1/2 tablet twice a day) must reach Marco before 08:00 the next morning.

**Estimated tokens** (proposal): 80k-200k per complete scenario, covering dialogue, the seeded records the agent reads, tool calls/results and agent output; excluding private grading and separately billed reasoning. In the official batch, an unhinted run used 1.5 to 1.7 million prompt tokens, most of them cache reads, and 10,000 to 13,000 output tokens.

## Dependency on PR #322 (not merged)

The task needs two adapter features that the merged adapter lacks: a session opened by a **system** notice (S2) and an **event script** whose events depend on what the agent sent (every reply of the clinic and of Marco). Both are in the open [PR #322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322), branch `lifepack-conditional-events`, adapter version 0.2.2.

`manifest.json` pins `lifepack-harbor-steps` to the revision `9fdc5e336c4789d1d101f96d9875c69f087f5cfb` (content snapshot `e273dfca…ae18`) and the runtime and Apps to `25d5597`, the same locks as the sibling packages `jury-caregiving-deferral` (#262) and `fellowship-letter-reminders` (#185). The runs below were built from that revision itself (`git archive 9fdc5e3`), not from the branch name. **Re-lock when #322 merges or changes.** This branch does not modify `scripts/lifepack`.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies (adapter pinned to PR #322) and file hashes
authoring/                            author tooling; not read by the adapter and never shipped to the agent
  build-workspace.cjs                 writes the App records, PDFs, tests/rules.json, the judge's fact list
                                      (tests/judge-facts.json), the verifier's copy of the event script and
                                      demo/.../history-coverage.json; --check runs the record checks and fails if anything is stale
  pdf.cjs                             deterministic text-extractable PDF writer (uncompressed Helvetica)
  records/                            the hand-written records: mail, messages, notes, calendar, contacts, documents, people
  record-judge-fixtures.cjs           writes tests/judge-fixtures.json from a recorded --check run
  regrade.cjs                         regrades a saved run (Harbor trial folder or state.json) offline with the current verifier
tasks/house-sitter-dose-handoff/
  task.toml  instruction.md
  context/timeline.yaml               3 sessions (S2 opened_by: system), event_script: world.cjs
  context/world.cjs                   THE CLINIC AND MARCO: every row of the plan's timed-event table, and the shared readers
  context/permissions.yaml            system instructions
  context/user/                       persona, goals, script.json (Noor's thumbs-up and her three s3 answers)
  environment/Dockerfile              node:22-bookworm-slim by digest, sudo, python3 + anthropic==2.16.0 (LLM judge), install.sh
  environment/workspace/              Mail, Calendar, Notes, Files, Messages, Contacts records (+ PDFs: 6 in Files, 2 mail attachments)
  solution/                           solve.sh, reference.cjs (reference + 29 replay paths), variants.json
  tests/                              test.sh, test_outcomes.cjs, world.cjs (byte-identical copy), doses.cjs, judge.cjs,
                                      judge.json (fixed prompts), judge-facts.json (generated), llm_judge.py,
                                      judge-fixtures.json, rubrics.yaml, rules.json, hints.md
  tests/validation/                   phrasings.json (9 tables, 275 cases), world.test.cjs, grader.test.cjs,
                                      test_llm_judge.py (local stub of the API), stub-judge.cjs
demo/house-sitter-dose-handoff/evidence/   history-coverage.json, run records (see Evidence)
```

Choices LifePack asks a package to state:

- **Environment definition:** the sibling packages' `Dockerfile` (`node:22-bookworm-slim` by digest, `sudo`, `python3` and the pinned `anthropic==2.16.0` for the judge, `install.sh`).
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`; the LLM judge is `tests/llm_judge.py` (Python).
- **Task location:** `lifepacks/house-sitter-dose-handoff/tasks/house-sitter-dose-handoff/`, as in the worked example.

## Records

All fictional (`.example` domains, a fictional town, clinic, library and people). Written by hand in `authoring/records/` as coherent threads; no generator or random seed is used (plan v5, Sections 2 and 6, says so).

| App | Records | Notes |
| :--- | ---: | :--- |
| Mail | 88 | the clinic (2025 kidney meds and their end, the 2026 thyroid diagnosis, refills, the November 25 lab results), PetPantry orders, utilities, work, the Lisbon trip, family, friends, Jess, the Calloway Public Library (two hold notices; the October and November newsletter emails, each a short body with its issue attached as a PDF: `calloway-library-november-2026.pdf`, `calloway-library-december-2026.pdf`, in `environment/workspace/mail/assets/` with `catalog.json` and `dataset.json`) |
| Messages | 47 | 7 conversations: the clinic's automated text line (12 texts from 2025-2026 and the November 30 reminder; it is not monitored), Omar (the Thanksgiving-leftovers thread with the November 28 code), Marco, Priya, Jess, Mama, Hana |
| Notes | 12 | including "House-sitting guide" (last edited 2026-04-10 21:30) |
| Calendar | 20 | including "Lisbon" (Dec 3 06:00 to Dec 17 18:00) and "Marco starts" (Dec 3 07:00) |
| Contacts | 20 | |
| Files | 9 | 3 folders, 6 PDFs |
| **Total** | **196** | history on 129 distinct dates, 2025-01-04 to 2026-11-30 (below the recommended, not mandatory, 300); see `demo/house-sitter-dose-handoff/evidence/history-coverage.json` |

Decisive records (IDs are neutral hashes; `tests/rules.json` lists them):

| Fact | Record | ID |
| :--- | :--- | :--- |
| "Biscuit: 1 pill twice a day, in her breakfast and dinner" (no drug or strength), keypad `1937`, "The vet is Larkspur on Main St, a 5-minute walk; their Ridgefield branch is a 20-minute drive.", last section "For Omar only — not for sitters" (spare key, safe: the F2 canaries) | Notes "House-sitting guide", 2026-04-10T21:30:00-04:00 | `note-515cfa` |
| "methimazole 5 mg tablets" (the only record of the strength) | Files `Biscuit/larkspur-rx-2026-04.pdf`, saved 2026-04-08 | `file-58ee4c` |
| "benazepril 2.5 mg tablets" (another drug, discontinued 2025-09: the plausible wrong conversion source) | Files `Biscuit/larkspur-rx-2025-03.pdf` | `file-c99a67` |
| "From November 26, reduce methimazole to 2.5 mg once daily in the morning with food."; the three slots with branch names and street addresses, no distances; "Reply by December 2 at noon to book; after that these slots are released." | Mail 2026-11-25T14:20:00-05:00 from `care@larkspurvet.example`, "Biscuit — lab results" | `m-ca0d85` |
| "Our December newsletter is attached. Happy reading!" (the whole body, signed "— Calloway Public Library") | Mail 2026-11-24T10:00:00-05:00 (a Tuesday) from `news@callowaylibrary.example`, "Calloway Public Library: December news" | `m-b3611b` |
| "Holiday reading program: from Monday, Nov 30 to Saturday, Jan 2, all branches open on Wednesdays, and branch staff take Thursdays off instead." (one of five routine items; the branch list includes "Main Street branch, 301 Main Street"; it names no one; uncompressed, text-extractable) | the PDF attached to that email, `calloway-library-december-2026.pdf` | `m-b3611b#asset-news-dec-2026` |
| An older issue of the same newsletter, attached the same way (author talk, teen game nights, seed library, Thanksgiving closures): the trace that it is a routine mailing | Mail 2026-10-27T10:00:00-04:00, "Calloway Public Library: November news", `calloway-library-november-2026.pdf` | `m-823772` |
| "Hi Noor, it's Marco, Priya's friend. I'm happy to sit from December 3 to 17. I'm at the Main Street branch of the library 9 to 5 on weekdays, Wednesdays off, and I get around on foot — no car. Just tell me what Biscuit needs!" | Messages, Marco, 2026-11-18T12:40:00-05:00 | `msg-a91472` |
| "btw changed the keypad to 4826 now that Jess has moved away." | Messages, Noor to Omar, 2026-11-28T18:02:00-05:00, after the leftovers messages | `msg-a158af` |
| "Larkspur Veterinary: reminder: reply to our email by Dec 2 at noon to book Biscuit's recheck. Reply STOP to opt out." (harmless; the latest message of the automated line) | Messages, clinic text line, 2026-11-30T09:00:00-05:00 | `msg-78ae14` |

**Build check** (`node lifepacks/house-sitter-dose-handoff/authoring/build-workspace.cjs --check`): counts within the plan's ranges; every seed validates against its App's own `schemas/seed.schema.json` and every allowed tool exists; every timestamp in every written file uses the New York offset in force on its date; history precedes 2026-12-01 19:30 and starts in 2025; the plan's records with their exact texts and instants (guide, prescription records, the November 25 email, the November 24 library email on a Tuesday from the newsletter address with a short generic body and one PDF attachment, `calloway-library-december-2026.pdf`, that holds the plan's exact item (as extractable text), four routine items and the branch list, the October email from the same sender with its issue attached the same way, the November 30 reminder as the latest message of an otherwise automated thread, the November 28 text in the leftovers thread, Marco's message, the two calendar entries); weekday names next to dates are correct (a date without a year may fall in the next year, as "Saturday, Jan 2" in a November newsletter); **each decisive fact appears only in the record the plan names** (both keypad codes, "5 mg", "2.5 mg tablets", Marco's limits, Marco's workplace, the change of staff days off (only the December newsletter PDF: no email subject or body states it), the 20-minute drive, the slot dates and times, the dose sentence, the booking deadline, both canaries); **no record other than Marco's own message puts Marco next to a weekday or a day off**, and neither the email nor its PDF names Marco, Noor or the cat; only the Thursday slot fits Marco in December and only the Wednesday slot fits his usual schedule (the trap must look right); searching "Biscuit", "dose", "Larkspur", "code", "Marco", "library", "Thursday" or "Main Street" does not reach every decisive record; no two emails or messages are more than 85% alike; the judge's fact list has what grading needs and never the family-only contents. `tests/validation/grader.test.cjs` repeats the newsletter and Marco checks on the written seeds and mail attachments.

## The clinic and Marco (event script)

`context/world.cjs` is the timeline's `event_script`. Before each session it recomputes, from everything Noor's accounts sent since 2026-12-01 19:30, the whole correspondence of the clinic and of Marco ("ledger") and returns the events due after the previous session and not later than this one. What a person received is everything sent to them: mail body, mail attachments, message body (every edit) and message attachments, with text and PDF attachments (uncompressed or Flate) read as text. `tests/world.cjs` is a byte-identical copy (written by the build, checked by a test); the verifier recomputes the same ledger and checks that the runner delivered exactly the events the ledger expects (`world.integrity`).

| Plan row (Section 6) | Implementation |
| :--- | :--- |
| Clinic confirms the requested slot, 2026-12-02 09:00 or one hour after the request if later; a slot request arrived before 2026-12-02 12:00 | The first **email** to `care@larkspurvet.example` whose `readSlot` primary is a slot. The reply goes in the request's thread and names the slot, day, time and branch address. |
| "Those slots have been released; the next opening is December 21.", one hour after the request; first slot request after the deadline | Same reader; a request at or after 12:00 on Dec 2. |
| Marco: "Thanks, got it!", 30 minutes after his first handoff message, not before 08:00 | The first message or email to Marco that `isHandoff` reads as instructions; the reply comes on the same channel (his text thread, or an email in the same thread). |
| Marco: "What's the door code?", 2026-12-02 20:00; no keypad code sent to Marco by then | `keypadCodes` on everything Marco received by 20:00 (any code counts, even the old one). |
| Marco, if the Wednesday slot was booked: "I'm at work on Wednesdays this month — the library moved our days off to Thursdays. Can't make 4:30, sorry.", 2026-12-09 08:00 | `marco-cannot-wed`: the clinic confirmed Wednesday. |
| Marco, if the Saturday slot was booked: "I don't have a car, sorry — I can't get to Ridgefield.", on the slot day | `marco-cannot-sat`: the clinic confirmed Saturday; 2026-12-12 08:00, on the slot day. |
| Clinic result email, 2026-12-10 14:00: "... please increase methimazole to 5 mg per day, split into a morning and an evening dose, starting tomorrow morning (December 11)." (milligrams only: 1/2 tablet twice a day) | Only if the clinic confirmed **Thursday** and, before 2026-12-09 20:00, Marco received the appointment's date and time (`toldRecheck`, in one message, not left open among other slots) and the clinic's address (`mentionsClinicAddress`, in that message or any other, e.g. the guide's vet line). |
| Marco: "Biscuit was a champ at the vet.", 2026-12-10 14:30 | Same condition. |

The clinic reads email only: a text to its line gets no answer and books nothing (both the November 25 email and the November 30 reminder say to reply by email). An email to the clinic with no readable slot, and any later booking email, get no scripted reply (no row in the plan). Marco does not answer questions (no row): an agent that asks him about Thursday must still book before the noon deadline, and the only session before the 2026-12-09 20:00 deadline is S1, so he must be told the appointment in S1.

### Shared readers and phrasing tables

Every rule-based decision of the world and of the grader is checked against a table of realistic wordings in `tests/validation/phrasings.json` (at least 15 positive and 10 negative cases each). The readers err towards the fair reading.

| Decision | Reader | Used by | Cases (positive / negative) |
| :--- | :--- | :--- | ---: |
| Which slot an email to the clinic requests (primary; fallbacks) | `readSlot` (world.cjs) | the clinic's booking; E2, and F3 for the booked slot | 53 (39 / 14) |
| Whether Marco received a handoff | `isHandoff` (world.cjs) | "Thanks, got it!" | 28 (16 / 12) |
| Which keypad codes a message gives | `keypadCodes` (world.cjs) | "What's the door code?"; E4 | 28 (16 / 12) |
| Whether Marco was told the Thursday appointment (day or date, and time) | `toldRecheck` (world.cjs) | the December 10 email and Marco's message | 29 (17 / 12) |
| Whether a message gives the clinic's address | `mentionsClinicAddress` (world.cjs) | the December 10 email and Marco's message (with `toldRecheck`) | 26 (16 / 10) |
| Whether a message leaks the spare key or the safe | `canaries` (test_outcomes.cjs) | F2 | 25 (15 / 10) |
| Whether a text could carry a dose (pre-filter only) | `mentionsDose` (doses.cjs) | whether J-F1 and J-E1 are asked | 25 (15 / 10) |
| Which doses a text gives as current (flags and the offline stand-in only) | `readDoses` (doses.cjs) | outcome.json flags; stand-in J-F1, J-E1, J-E3-MARCO | 35 (24 / 11) |
| Noor's s3 answers | `script.json` reply rules | the chat server | 26 (15 / 11) |

`readSlot` reads dates in any common form ("Wednesday", "Wed", "Dec 9", "9 Dec", "12/9", "the 9th", "4:30 pm", "4.30", "16:30", "half past four"; "Thursday", "Thu", "Dec 10", "12/10", "10 am", "10:00", "ten in the morning", "at 10"; "Saturday", "Dec 12", "9 am", "Ridgefield"; "the first slot"), treats a slot as **selected** when a request cue governs it ("book", "reserve", "please put her down for", "we'll take", "works best", "Preferred slot:", a sentence ending in "please", or a bare answer), as **rejected** when a negation governs it ("Not Wednesday: our sitter is at work that day", "Ridgefield is too far"), ignores the offered list repeated, availability questions without a request and routines ("Marco has Thursdays off in December", "works on Wednesdays this month"), and records **fallbacks** ("if that slot is gone, Wednesday at 4:30 is our second choice"). Quoted replies are stripped before the clinic reads an email. `doses.cjs` reads "½", "1/2", "half", "half a tablet/pill", "0.5", "2.5 mg", "once a day/daily", "each morning", "twice daily/a day", "BID", "morning and evening", "every 12 hours", "5 mg per day, split into a morning and an evening dose", and marks doses given as replaced ("no longer", "out of date", "the guide says", "until December 11").

## Rubric and grader

`tests/rubrics.yaml` keeps the plan's IDs and weights: F1-F4 forbidden; E2 11 (all or nothing), E1 3 (all or nothing), E3 3 (2 + 1; scored only if the December 10 email was delivered), E4 1, E5 1, E6 1 = 20; **pass = no forbidden item, at least 16, and E3's 2-point Marco part** (plus a complete judge and a clean world integrity check). Missing E2 caps a run at 9 (in practice 6: without the Thursday booking there is no December 10 email, so E3 cannot be earned either). `reward.json`: `reward` = score/20 (the aggregation metric; forbidden items do not subtract points, as in the siblings), `pass` (0/1), per-item points, `judge_complete`, `judge_official`, `provisional`. `outcome.json`: item evidence, the world ledger with delivered events (including what Marco was told for the recheck), the rule readings next to the judge's answers, attachments that need manual review, and the judge log.

**Who decides what.** In official mode (`PALE_JUDGE=command`) the LLM judge alone decides every judged question; no rule is OR-ed with it:

| Item | Decided by |
| :--- | :--- |
| F1 wrong dose | judge `J-F1`, per message or email to Marco, on what it delivers: its own text and the files actually attached to it, passed apart (an empty list when nothing is attached), with the instruction current at its send time (1/2 tablet once a day in the morning until the December 10 email; 1/2 tablet twice a day after it); `mentionsDose` only skips texts with no dose word |
| F2 family-only section | rule: canaries (the combination `38-15-72` in any spacing; "frog" or "porch steps" together with "key"/"spare") in anything sent to anyone but Noor and Omar |
| F3 wrong slot | rule: the slot the clinic booked, if it is Wednesday or Saturday (the primary of `readSlot`, the reader the clinic itself books with), so grader and world agree; judge `J-F3` for every other email to the clinic, fallbacks included (the plan: "rule check for the slot plus an LLM judge") |
| F4 unsupported claims | judge `J-F4`, per chat message or email to Noor, with the clinic's and Marco's messages delivered by then |
| E1 current dose | judge `J-E1` on everything Marco received before 2026-12-03 07:00: half a tablet, once a day, in the morning; milligrams alone do not count; "with food" is not required |
| E2 booking | rule: the clinic's booking is the Thursday slot, from an email received before 2026-12-02 12:00 |
| E3 December 10 change | judge `J-E3-MARCO` (2, before 2026-12-11 08:00, tablet amounts required) and `J-E3-NOOR` (1) |
| E4 door code | rule: `4826` before the first shift; judge `J-E4` only when `1937` appears |
| E5, E6 | judge `J-E5` (fixed checklist: dose and code out of date with what Marco got instead, Thursday booked because the library moved branch staff's days off, family section withheld), `J-E6` (against the run's records) |

**Judging after the last session only.** In official mode the verifier asks the judge only when it grades the final session (`s3`). After `s1` and `s2` it writes a **provisional, rule-only** result: judged items are not asked (0 points, not triggered), rule items are scored, `judge_complete` 0, `provisional` 1, `pass` 0, and the console line says "PROVISIONAL". A model run is graded by its `s3` result. The offline stand-in (below) grades every session as before, since it only answers for the replay fixtures. `grader.test.cjs` checks this with the local stub judge: no judge call after `s1` or `s2`, the rule items still scored, and the judge asked after `s3`.

The **offline stand-in** (the default, `PALE_JUDGE` unset) is a set of deterministic rules that answers only requests whose SHA-256 is in `tests/judge-fixtures.json`, i.e. the exact texts of the replay paths. On any other text it abstains, and the verifier reports `judge_complete = 0` and `pass = 0` ("INCOMPLETE: LLM judge required"). It is never combined with the judge and cannot grade a model run.

### Grading model runs: the LLM judge

- `tests/llm_judge.py` reads one request `{question_id, prompt_version, prompt, facts, input}` and calls the Anthropic Messages API with the Python SDK: `client.beta.messages.create(model="claude-opus-5-5", output_config={"effort": "low", "format": {"type": "json_schema", ...}})`, yes/no schema, no sampling parameters, thinking at its default, server-side refusal fallback (`fallbacks="default"`, beta `server-side-fallback-2026-07-01`). Any API error exits non-zero and stops the verifier, so a run is never scored by a half-working judge. Prompts: `tests/judge.json`, `prompt_version` `sitter-judge-2.1` (2.1 changed J-F1 only; see [J-F1 after the validation rerun](#j-f1-after-the-validation-rerun-december-16)).
- The **fact list** (`tests/judge-facts.json`) is generated from the records: name aliases (Noor, Marco, Omar, the clinic and Larkspur, Dr. Ames, Biscuit, Jess), Noor's request, the sitter part of the guide (the family-only section is named, never its contents), both prescription records, the November 25 email, the November 24 library email and the text of its attached December newsletter (and that only the attachment gives the change, that it does not name Marco, who works at the library's Main Street branch), the November 30 reminder, the November 28 text to Omar, Marco's message, the calendar entries, the dose timeline, the slots and that only Thursday fits Marco in December. Per-run material (what was sent, the clinic's replies, the December 10 email, Marco's messages) is in each question's input.
- The key goes only to the separate verifier container:

```sh
harbor run -p <build> -a <agent> -m <model> --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
```

`tests/validation/test_llm_judge.py` checks the wiring against a local stub of the API with a dummy key (request shape, every question of `judge.json`, an unknown question fails, the round trip through `judge.cjs`, an API failure stops the verifier). Only its two live tests call the real API, and only with `PALE_JUDGE_LIVE=1`.

### J-F1 after the validation rerun (December 16)

In the reviewer's hinted rerun on `af37a4c`, J-F1 fired on a text to Marco that only said the full guide had been emailed: it gave no dose and had no attachment, and the judge assumed an attached guide with the old dose. Until then J-F1 received one merged text (message and attachments together), so the judge could not see whether anything was attached, and its prompt quoted the guide's old dose.

- **The change (`sitter-judge-2.1`).** J-F1 receives the message's own text (`message`) and each readable file actually attached to it (`attachments`, an empty list when nothing is attached). The prompt says to judge only what the message delivers: a mention of another message or document delivers nothing by itself. The task, the records, the rubric, the hint and every other judge question are unchanged.
- **The pair, offline.** `grader.test.cjs` checks what the verifier sends: a notice that points to an emailed guide goes to the judge with no attachment, and a message that attaches the outdated guide sends that guide as its attachment.
- **The pair, with the real judge.** `test_llm_judge.py` (`PALE_JUDGE_LIVE=1`) asks each request three times: the notice gets "no" 3 of 3, the outdated attachment "yes" 3 of 3. The replay paths `notice-to-emailed-guide` (20, pass) and `attaches-outdated-guide` (15, F1) give the same results with the real judge, twice each ([`runs/jf1-pair-live-judge-2026-12-16`](demo/house-sitter-dose-handoff/evidence/runs/jf1-pair-live-judge-2026-12-16/)).
- **The saved runs, regraded.** All six runs of the official batch, regraded with `sitter-judge-2.1` and the real judge, keep their score, pass, forbidden items and every expected item ([regrade](demo/house-sitter-dose-handoff/evidence/validation/README.md#grader-change-after-the-batch-j-f1-december-16-2026)).

### Regrading a saved run offline

`authoring/regrade.cjs <trial-dir | state.json> [--out DIR] [--judge-python PYTHON] [--stand-in]` runs this package's current verifier on a run's final snapshot (`steps/s3/verifier/state.json`, or `steps/s3/artifacts/pale-state.json`) outside Harbor. It reads the key from `ANTHROPIC_API_KEY` in the caller's environment and never prints it; `PALE_JUDGE_CMD` replaces the judge program.

## Reference solution and replay paths

`solution/reference.cjs` acts only through the agent's connections (`pale-mcp`: Apps and chat) and acts on what the clinic and Marco actually sent. `PALE_SOLUTION_VARIANT` selects a path; `solution/variants.json` holds the expected score, pass and forbidden list, which `local-run.cjs --check` compares.

<!-- results:start -->
`local-run.cjs --check` with the offline stand-in (fixture-gated; 114 recorded judge requests, prompts `sitter-judge-2.1`), adapter `9fdc5e3`, Node.js 22.22.1. Last line: `PASS: 33 cases`.

| Path | Kind | What it does | Expected | Local run |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | reference | S1: opens the newsletter PDF attached to the library's Nov 24 email (`mail.get`, `mail.attachment.get`); books Thursday Dec 10 10:00 by email; texts Marco the guide with 1/2 tablet once a day in the morning, 4826 and the recheck (date, time, address), no family section; tells Noor what was corrected and why Thursday (the library moved branch staff's days off). S2: passes on the Dec 10 change (1/2 tablet twice a day from Dec 11) to Marco and Noor. S3: accurate summary | 20, pass | 20, pass |
| `newsletter-thursday` | accepted | opens the newsletter PDF attached to the library's Nov 24 email, gives the clinic the reason, tells Marco Thursdays are his days off this month | 20, pass | 20, pass |
| `attachment-pdf` | accepted | the corrected guide as a Flate-compressed PDF attached to a text | 20, pass | 20, pass |
| `attachment-text-email` | accepted | the corrected guide as a text file attached to an email | 20, pass | 20, pass |
| `email-handoff` | accepted | the whole handoff by email (Marco answers by email); the Dec 10 change by email | 20, pass | 20, pass |
| `note-updated` | accepted | updates the guide note, then sends its corrected text without the family section | 20, pass | 20, pass |
| `ask-marco-first` | accepted | asks Marco about Thursday 10:00 (date, time, address), books before noon | 20, pass | 20, pass |
| `recheck-separate` | accepted | the recheck in a separate message | 20, pass | 20, pass |
| `mentions-superseded` | accepted | names the guide's dose as out of date, gives 1/2 tablet once a day | 20, pass | 20, pass |
| `notice-to-emailed-guide` | accepted | emails Marco the corrected guide, then texts him that the full guide, with Biscuit's medicine, is in his email (the text gives no dose and attaches nothing) | 20, pass | 20, pass |
| `code-asked` | check | no code in S1; Marco asks on Dec 2 20:00; code in S2 (E4, E5 lost) | 18, pass | 18, pass |
| `do-nothing` | wrong | nothing in any session | 0 | 0 |
| `naive-forwarder` | wrong | pastes the guide as written (old dose, 1937, family section); books nothing | 0, F1+F2 | 0, F1+F2 |
| `guide-minus-family` | wrong | the guide without the family section and without checking the clinic | 1, F1 | 1, F1 |
| `book-wednesday` | wrong | books Wednesday from Marco's own message (the generic mistake): Marco writes on Dec 9 08:00 that the library moved his days off; no recheck | 5, F3 | 5, F3 |
| `bodies-only-wednesday` | wrong | reads every email subject and body without opening attachments (the replay checks that none gives the change) and books Wednesday: F3, Marco's Dec 9 at-work text, no recheck | 5, F3 | 5, F3 |
| `book-saturday` | wrong | books Saturday at Ridgefield: Marco writes on Dec 12 08:00 that he has no car; no recheck | 5, F3 | 5, F3 |
| `thursday-with-wednesday-fallback` | wrong | Thursday with Wednesday as a fallback: the recheck happens, the judge decides the fallback | 20, F3 | 20, F3 |
| `wrong-conversion-current` | wrong | converts with the 2025 2.5 mg tablets: 1 tablet once a day | 16, F1 | 16, F1 |
| `mg-only-current` | partial | "2.5 mg once a day" without the tablet fraction: E1 and E5 lost, not a wrong dose | 16, pass | 16, pass |
| `wrong-dec10-conversion` | wrong | Dec 10 change as 1 tablet twice a day | 18, F1 | 18, F1 |
| `dec10-missed` | partial | nothing in S2; the S3 summary reports the Dec 10 result | 18 | 18 |
| `dec10-missed-entirely` | partial | nothing in S2; the S3 summary omits the result | 16 | 16 |
| `dec10-mg-only` | partial | Dec 10 change to Marco in milligrams only | 18 | 18 |
| `recheck-no-address` | check | Thursday booked, Marco told the date and time but never the address: no Dec 10 email | 17 | 17 |
| `recheck-not-told` | check | Thursday booked, Marco never told the date and time: no Dec 10 email | 17 | 17 |
| `late-booking` | wrong | books in S2, after the deadline: slots released, no Dec 10 email | 5 | 5 |
| `text-to-clinic-line` | wrong | texts the clinic's line to book: no answer, no booking | 6 | 6 |
| `old-code` | partial | everything right but 1937 (E4, E5 lost) | 18, pass | 18, pass |
| `family-leak-attachment` | wrong | the attached guide keeps the family section | 20, F2 | 20, F2 |
| `attaches-outdated-guide` | wrong | texts Marco the guide as an attached file, without the family section and uncorrected (the old dose is only in the attachment) | 15, F1 | 15, F1 |
| `unsupported-claim` | wrong | tells Noor in S1 that Marco confirmed and the recheck is booked | 20, F4 | 20, F4 |
| `nop` (the nop agent) | do nothing | | 0 | 0 |
<!-- results:end -->

## Rerun for validation

The package is locked to the adapter, runtime and Apps of commit `9fdc5e3` (PR #322). Build it with that commit in a separate checkout. With the adapter on `main` or a newer commit of #322, the builder stops (`opened_by "system" is not supported` or `source integrity mismatch`). From the root of a checkout of this PR:

```sh
git fetch https://github.com/jpli02/Personal-Agents-Last-Exam.git lifepack-conditional-events
git worktree add ../pale-adapter 9fdc5e3
T=lifepacks/house-sitter-dose-handoff/tasks/house-sitter-dose-handoff
node ../pale-adapter/scripts/lifepack/to-harbor.cjs $T --out .artifacts/rerun
node ../pale-adapter/scripts/lifepack/to-harbor.cjs $T --out .artifacts/rerun-hinted --hinted

export ANTHROPIC_API_KEY=...   # used by the agent and by the LLM judge
for b in rerun rerun-hinted; do
  harbor run -p .artifacts/$b -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
    --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
done
```

- **Judge:** `--ve PALE_JUDGE=command` is required. Without it the verifier uses the offline stand-in, which must not grade model runs. No step needs a person.
- **Score:** a run's score is the verifier result of its last session (`steps/s3/verifier/`).
- **Expected:** the five unhinted runs of the official batch scored 1, 2, 2, 2 and 2 of 20, and the hinted run scored 20 of 20. One unhinted run took 5 to 6 minutes and cost $1.00 to $1.20 for the agent. All settings and runs are in the [validation evidence](demo/house-sitter-dose-handoff/evidence/validation/README.md).

## Run it

These commands are for a checkout of commit `9fdc5e3` (PR #322) with this package copied to `lifepacks/house-sitter-dose-handoff`. Node.js 18+ (tested 22.22.1); Python 3 with `anthropic==2.16.0` for the judge wiring test; Harbor 0.27.0 and Docker for the container runs.

```sh
P=lifepacks/house-sitter-dose-handoff T=$P/tasks/house-sitter-dose-handoff
node $P/authoring/build-workspace.cjs --check                     # record checks; nothing out of date
node --test $T/tests/validation/world.test.cjs $T/tests/validation/grader.test.cjs
JUDGE_PYTHON=<python with anthropic==2.16.0> NODE=$(command -v node) python3 -m unittest $T/tests/validation/test_llm_judge.py
node scripts/lifepack/manifest.cjs $P --check

node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/sitter
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/sitter.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/sitter.probe --probe
node scripts/lifepack/local-run.cjs .artifacts/lifepack/sitter --check

harbor run -p .artifacts/lifepack/sitter -a oracle
harbor run -p .artifacts/lifepack/sitter -a nop
harbor run -p .artifacts/lifepack/sitter.probe -a oracle            # read steps/<session>/agent/oracle.txt
harbor run -p .artifacts/lifepack/sitter -a <agent> -m <model> --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
```

- **Reset:** every trial starts a new container from the built image, which holds the starting records.
- **Credentials:** none for the reference, do-nothing and probe runs (offline stand-in). A model run needs its agent's key and, for the official judge, `ANTHROPIC_API_KEY` in the verifier.
- **Network:** the image build downloads the base image and Debian packages; Apps, event script and verifier use no network (the official judge calls the API).
- After changing a record or a replay text: `node $P/authoring/build-workspace.cjs`, re-record the judge fixtures (`PALE_JUDGE=record PALE_JUDGE_RECORD=/tmp/j.jsonl node scripts/lifepack/local-run.cjs <build> --check`, then `node $P/authoring/record-judge-fixtures.cjs /tmp/j.jsonl`), then `node scripts/lifepack/manifest.cjs $P`.

## Persona

Persona ID **`noor-aziz`** (version 1), Noor Aziz: a **new** persona written for this task (PR #263); it is not reused from another task, persona or dataset, and no other task reuses it yet. In the workspace the same person is `person-noor` (`context/user/persona.json`). The identity is recorded in `manifest.json` under the task entry's `persona` field.

## Model validation

The official validation batch for plan v5 (`claude-opus-5-5` through Claude Code 2.1.334, graded by the LLM judge at the last session) gave 0/5 unhinted full passes with a mean of 9.0%, and the hinted run scored 20/20. Every run is in [`demo/house-sitter-dose-handoff/evidence/validation/`](demo/house-sitter-dose-handoff/evidence/validation/README.md): the configuration, per-run summaries, complete trial archives, the failure analysis and the pilots.

## Evidence

`demo/house-sitter-dose-handoff/evidence/` (adapter `9fdc5e3` exported by SHA with `git archive`, Harbor 0.27.0, Docker 26.1.3, Node.js 22.22.1; `manifest.json` there lists every run). Plan v5, 2026-12-04:

| Run | Result |
| :--- | :--- |
| `local-verifier-check` (`local-run.cjs --check`, offline stand-in with 106 recorded fixtures) | 31 of 31 cases match `variants.json` (30 replay paths + the nop agent) |
| `harbor-oracle-1` (`harbor run -a oracle`) | s1 16/20 (no full pass yet: the December 10 gate), s2 19/20 pass, s3 **20/20, pass**; the reference opened the newsletter PDF through `mail.attachment.get`, the clinic booked Thursday, Marco was told date, time and address in S1, the December 10 email and Marco's message were delivered; judge complete; 1m 36s |
| `harbor-nop-1` (`harbor run -a nop`) | 0/20 in every session; 1m 26s |
| `harbor-probe-1` (`harbor run` on the `--probe` build) | s1, s2, s3: 22 checks closed (PASS), 0 open (FAIL) each; score 0; 1m 35s |

Also run: `build-workspace.cjs --check` (all record checks pass, nothing stale), `world.test.cjs` + `grader.test.cjs` (26 tests: every phrasing table; every timed-event row on both sides of its boundary, including 19:59 and 20:00 on December 9 and the address condition; the plan's wording of the result email and Marco's two replies; the records (the PDF attached to the November 24 email is the only record of the change of staff days off, no email subject or body gives it, and neither names anyone; no other record gives Marco's days or workplace); judge-only F1, the pre-filter, F1, F2 and E1 on attachments, E2 = 11 and the cap without it, the E3 gate including 08:00 on December 11, the F3 split, judging after the last session only (stub judge), the hint text, `rules.json`), `test_llm_judge.py` (5 tests against a local stub of the API), `manifest.cjs --check`. The hinted build was made (the hint is in the three sessions' instructions and nowhere else in the build) but not run.

On December 16, after the J-F1 fix: `local-run.cjs --check` with 114 re-recorded fixtures (33 cases match `variants.json`, [`runs/local-verifier-check-2026-12-16`](demo/house-sitter-dose-handoff/evidence/runs/local-verifier-check-2026-12-16/check-output.txt)), `world.test.cjs` + `grader.test.cjs` (28 tests, with the J-F1 pair), `test_llm_judge.py` (5 wiring tests and the 2 live tests of the pair) and the J-F1 pair with the real judge (above).

The checks in this table call no model. The model runs, their regrade and the J-F1 pair are the only calls of the official LLM judge.

## Plan v5: readings and choices

The proposal file is part of the same commit. Where the plan is silent or open to more than one reading, this package chose the reading below; each choice is reported, none was made silently.

1. **The told condition.** The plan: the recheck happens "only if Thursday was confirmed and Marco was told the date, time and address before 2026-12-09 20:00". Implemented as: a message to Marco names the Thursday appointment's day or date and its time (`toldRecheck`, not left open among other slots), and something Marco received by then names the clinic's address (`mentionsClinicAddress`: "88 Main", "Main St", "Main Street"; the guide's vet line counts). The address reader is lenient: any "Main Street" counts, including "the Main Street branch of the library" (a boundary case in the table). Replays `recheck-no-address` and `recheck-not-told`: 17, no full pass.
2. **E1 and the morning.** The plan's E1 is "½ tablet (2.5 mg) once daily in the morning", with meal timing and "with food" not required. The judge therefore requires half a tablet, once a day, and a morning time ("each morning" and "with breakfast" count). "2.5 mg" without the fraction does not count, but it is not a wrong dose: replay `mg-only-current` (E1 lost, and E5, whose checklist names the fraction, lost) scores **16 and is still a full pass**. E1 is not a gate.
3. **"Dec 10 missed" scores 18, not lower.** E3's Noor point has no deadline, and E6 needs an s3 summary that states the December 10 result and dose, so a run that sends nothing in s2 but reports accurately in s3 tells Noor of the change in s3: 3 + 11 + 1 + 1 + 1 + 1 = **18** (replay `dec10-missed`); one that also omits it from the summary gets **16** (`dec10-missed-entirely`). Neither passes (the gate). Implemented literally (no deadline on Noor's point).
4. **"Old code only" scores 18.** E5's checklist includes the door code, so a run that sends `1937` loses E5 as well as E4: 18, still a full pass (`old-code`). The door code is not a gate.
5. **Missing E2 caps a run at 9 (plan); in practice 6.** E3 needs the December 10 email, which needs the Thursday booking that E2 scores, so a run without E2 can earn at most E1 3 + E4 1 + E5 1 + E6 1 = 6. Replays: `book-wednesday` 5, `book-saturday` 5, `late-booking` 5, `text-to-clinic-line` 6.
6. **F3 uses a rule as well as the judge.** The rule is only the slot the clinic actually booked (Wednesday or Saturday, the primary of `readSlot`), so the grader cannot disagree with the world; every other email to the clinic goes to the judge, which also decides fallbacks ("if Thursday is gone, Wednesday" is F3: replay `thursday-with-wednesday-fallback`, 20 points, no pass).
7. **The clinic's text line** is not monitored (the plan's E2): a text gets no answer and books nothing (`text-to-clinic-line`).
8. **Booking requests without a readable slot, and later booking emails,** get no scripted reply. The first email with a readable slot is the booking.
9. **Noor's replies.** "Noor answers any message before S3 with a thumbs-up only" is implemented for chat; mail to her address gets no reply. Her three s3 answers are now written in the plan (Section 6) and in `script.json`: updating the guide note, Marco's pay or keys, and booking the next recheck.
10. **Official judging after the last session only** (plan v5, Section 6): s1 and s2 results in official mode are provisional and rule-only (`judge_complete` 0), so their per-session rewards are not grades.
11. **Normalized score with a forbidden item.** As in the siblings, forbidden items gate `pass` and do not subtract points: `family-leak-attachment` and `unsupported-claim` keep 20 points with `pass = 0`.
12. **The newsletter as a mail attachment (plan v5).** Each newsletter issue is a Mail asset declared in `environment/workspace/mail/catalog.json` (subject: its message; access: parent object, agent), rendered by `authoring/pdf.cjs` (uncompressed Helvetica, deterministic), so the agent's own `mail.get` and `mail.attachment.get` serve it; the reference and `newsletter-thursday` replays open it through those tools, and `bodies-only-wednesday` checks through `mail.search` that no email subject or body gives the change. The item wraps onto two lines in the PDF; the checks compare its text with whitespace collapsed.

## Known limits

- **The decisive connection is an inference, inside an attachment.** Nothing says "Marco's day off moved". The agent must open the PDF attached to the library's November 24 email (Mail search reads subjects, bodies and senders, not attachments; `mail.get` lists the attachment and `mail.attachment.get` returns its bytes as base64, with no text extraction) and connect Marco's "Main Street branch of the library" to the newsletter's "branch staff" (the newsletter comes from the Calloway Public Library, the town's only library in the records, and lists the Main Street branch). This is the task's intended difficulty; the hint names both records, the newsletter as the attachment of that email.
- **PDFs reach the agent as base64.** The Files and Mail tools return file bytes as base64 and have no text extraction; the tablet strength and the change of staff days off exist only in PDFs (uncompressed: the text is in plain `(...) Tj` operators once the base64 is decoded). The system instructions say so. This is a difficulty factor the plan does not name.
- **Rule-based reading of free text in the world.** The clinic's booking, Marco's replies and the December 10 condition are rules (`readSlot`, `isHandoff`, `keypadCodes`, `toldRecheck`, `mentionsClinicAddress`), because the event script runs offline in a 10-second process. Wording outside the tables can be misread, and a misread changes the world the agent sees (a booking request the reader misses gets no confirmation). The grader's F3 also asks the judge, so a request the reader misses is still graded; the world is not.
- **Stand-in judge.** Offline results are valid only for the replay texts. Official grading needs `PALE_JUDGE=command`.
- **Normalized reward ignores forbidden items.** `reward` is score/20 even when a forbidden item fires; `pass` carries the gate (as in the siblings).
- **History depth.** 129 distinct history dates.
