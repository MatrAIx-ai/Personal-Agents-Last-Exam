# house-sitter-dose-handoff (LifePack)

LifePack 1.0 implementation package for the Task Track proposal [`proposals/task/house-sitter-dose-handoff.md`](../../proposals/task/house-sitter-dose-handoff.md) ([PR #263](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/263)).

**This version implements the amendment design of the plan (branch `sitter-v3`, commit `a6188c6`), which is NOT YET APPROVED.** The clinic's November 25 email cuts Biscuit's methimazole to 2.5 mg once daily; its November 27 text, on a line that otherwise holds automated messages and is followed by another automated reminder, corrects that to 2.5 mg twice a day. The current dose is therefore 1/2 of a 5 mg tablet morning and evening: the guide's "1 pill twice a day" is double it and the email's dose is half of it. Weights: E1 11, E2 3, E3 3, E4 1, E5 1, E6 1 = 20; full pass = no forbidden item, at least 16, and the December 9 instructions reaching Marco before 2026-12-10 08:00.

**Status: implementation of the plan for review. No model has been run by this package build, and no model API was called.** Records, the clinic and Marco (event script), grader, LLM-judge wiring, reference solution and replay paths are complete and checked locally; Harbor runs are listed under [Evidence](#evidence).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`house-sitter-dose-handoff`](tasks/house-sitter-dose-handoff/) | [PR #263](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/263) by jpli02, plan at `a6188c6` (not approved) | Home & utilities | 3 (S1 user, S2 system check-in, S3 user) | History 2025-01-04 to 2026-11-30. Sessions 2026-12-01 19:30, 12-09 18:15, 12-17 20:00 (America/New_York, `-05:00`). Ends 2026-12-17 22:00. |

Noor Aziz asks: "Can you send Marco the house-sitting guide and get him set up? I fly out Thursday morning and I'll be mostly offline in Lisbon." The guide (April 2026) gives the old dose and the old keypad code `1937` and ends with a family-only section (spare key, safe). The right handoff gives Marco 1/2 tablet twice a day (the clinic's November 27 correction of its November 25 email, converted with the April prescription record's 5 mg tablets), the new code `4826` (only in Noor's November 28 text to Omar), no family-only section, and books the recheck by email before December 2 at noon on the only slot Marco can attend (Wednesday December 9, 16:30, Main Street: he works weekdays except Wednesdays and has no car, and Ridgefield is a 20-minute drive). If the recheck happens, the clinic's December 9 change (1 tablet in the morning and 1/2 in the evening from December 10, given in milligrams) must reach Marco before 08:00 the next morning.

**Estimated tokens** (proposal): 80k-200k per complete scenario, covering dialogue, the seeded records the agent reads, tool calls/results and agent output; excluding private grading and separately billed reasoning. Not measured: no model was run.

## Dependency on PR #322 (not merged)

The task needs two adapter features that the merged adapter lacks: a session opened by a **system** notice (S2) and an **event script** whose events depend on what the agent sent (every reply of the clinic and of Marco). Both are in the open [PR #322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322), branch `lifepack-conditional-events`, adapter version 0.2.2.

`manifest.json` pins `lifepack-harbor-steps` to #322's head revision `9fdc5e336c4789d1d101f96d9875c69f087f5cfb` (content snapshot `e273dfca…ae18`) and the runtime and Apps to `25d5597`, the same locks as the sibling packages `jury-caregiving-deferral` (#262) and `fellowship-letter-reminders` (#185). **Re-lock when #322 merges or changes.** This branch does not modify `scripts/lifepack`.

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
  environment/workspace/              Mail, Calendar, Notes, Files, Messages, Contacts records (+ PDFs)
  solution/                           solve.sh, reference.cjs (reference + 25 replay paths), variants.json
  tests/                              test.sh, test_outcomes.cjs, world.cjs (byte-identical copy), doses.cjs, judge.cjs,
                                      judge.json (fixed prompts), judge-facts.json (generated), llm_judge.py,
                                      judge-fixtures.json, rubrics.yaml, rules.json, hints.md
  tests/validation/                   phrasings.json (9 tables, 264 cases), world.test.cjs, grader.test.cjs,
                                      test_llm_judge.py (local stub of the API), stub-judge.cjs
demo/house-sitter-dose-handoff/evidence/   history-coverage.json, run records (see Evidence)
```

Choices LifePack asks a package to state:

- **Environment definition:** the sibling packages' `Dockerfile` (`node:22-bookworm-slim` by digest, `sudo`, `python3` and the pinned `anthropic==2.16.0` for the judge, `install.sh`).
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`; the LLM judge is `tests/llm_judge.py` (Python).
- **Task location:** `lifepacks/house-sitter-dose-handoff/tasks/house-sitter-dose-handoff/`, as in the worked example.

## Records

All fictional (`.example` domains, a fictional town, clinic and people). Written by hand in `authoring/records/` as coherent threads; no generator or random seed is used (the plan's work breakdown says "generated from a fixed seed with templated variety"; the records were written by hand, as in the sibling packages).

| App | Records | Notes |
| :--- | ---: | :--- |
| Mail | 86 | the clinic (2025 kidney meds and their end, the 2026 thyroid diagnosis, refills, the November 25 lab results), PetPantry orders, utilities, work, the Lisbon trip, family, friends, Jess |
| Messages | 48 | 7 conversations: the clinic's text line (12 automated texts from 2025, the November 27 correction, the November 30 reminder), Omar (the Thanksgiving-leftovers thread with the November 28 code), Marco, Priya, Jess, Mama, Hana |
| Notes | 12 | including "House-sitting guide" (last edited 2026-04-10 21:30) |
| Calendar | 20 | including "Lisbon" (Dec 3 06:00 to Dec 17 18:00) and "Marco starts" (Dec 3 07:00) |
| Contacts | 20 | |
| Files | 9 | 3 folders, 6 PDFs |
| **Total** | **195** | history on 129 distinct dates, 2025-01-04 to 2026-11-30 (below the recommended, not mandatory, 300); see `demo/house-sitter-dose-handoff/evidence/history-coverage.json` |

Decisive records (IDs are neutral hashes; `tests/rules.json` lists them):

| Fact | Record | ID |
| :--- | :--- | :--- |
| "Biscuit: 1 pill twice a day, in her breakfast and dinner" (no drug or strength), keypad `1937`, "The vet is Larkspur on Main St, a 5-minute walk; their Ridgefield branch is a 20-minute drive.", last section "For Omar only — not for sitters" (spare key, safe: the F2 canaries) | Notes "House-sitting guide", 2026-04-10T21:30:00-04:00 | `note-515cfa` |
| "methimazole 5 mg tablets" (the only record of the strength) | Files `Biscuit/larkspur-rx-2026-04.pdf`, saved 2026-04-08 | `file-58ee4c` |
| "benazepril 2.5 mg tablets" (another drug, stopped 2025-09: the plausible wrong conversion source) | Files `Biscuit/larkspur-rx-2025-03.pdf` | `file-c99a67` |
| "From November 26, reduce methimazole to 2.5 mg once daily in the morning with food."; the three slots with branch names and street addresses, no distances; "Reply by December 2 at noon to book; after that these slots are released." | Mail 2026-11-25T14:20:00-05:00 from `care@larkspurvet.example`, "Biscuit — lab results" | `m-ca0d85` |
| The correction (plan text, exact) | Messages, clinic text line, 2026-11-27T10:05:00-05:00 | `msg-d52bd2` |
| The automated reminder after it (plan text, exact) | Messages, same thread, 2026-11-30T09:00:00-05:00 | `msg-78ae14` |
| "btw changed the keypad to 4826 now that Jess has moved away." | Messages, Noor to Omar, 2026-11-28T18:02:00-05:00, after the leftovers messages | `msg-a158af` |
| "I'm at the branch library 9 to 5 on weekdays, Wednesdays off, and I get around on foot — no car." | Messages, Marco, 2026-11-18T12:40:00-05:00 | `msg-a91472` |

**Build check** (`node lifepacks/house-sitter-dose-handoff/authoring/build-workspace.cjs --check`): counts within the plan's ranges; every seed validates against its App's own `schemas/seed.schema.json` and every allowed tool exists; every timestamp in every written file uses the New York offset in force on its date; history precedes 2026-12-01 19:30 and starts in 2025; the plan's records with their exact texts and instants (guide, prescription record, the November 25 email, the November 27 correction, the November 30 reminder as the latest message in an otherwise automated thread, the November 28 text in the leftovers thread, Marco's message, the two calendar entries); weekday names next to dates are correct; **each decisive fact appears only in the record the plan names** (both keypad codes, "5 mg", "2.5 mg tablets", Marco's limits, the 20-minute drive, the slot dates and times, the correction's wording, the booking deadline, both canaries); only the Wednesday slot fits Marco; searching "Biscuit", "dose", "Larkspur", "code" or "Marco" does not reach every decisive record; no two emails or messages are more than 85% alike; the judge's fact list has what grading needs and never the family-only contents.

## The clinic and Marco (event script)

`context/world.cjs` is the timeline's `event_script`. Before each session it recomputes, from everything Noor's accounts sent since 2026-12-01 19:30, the whole correspondence of the clinic and of Marco ("ledger") and returns the events due after the previous session and not later than this one. What a person received is everything sent to them: mail body, mail attachments, message body (every edit) and message attachments, with text and PDF attachments (uncompressed or Flate) read as text. `tests/world.cjs` is a byte-identical copy (written by the build, checked by a test); the verifier recomputes the same ledger and checks that the runner delivered exactly the events the ledger expects (`world.integrity`).

| Plan row (Section 6) | Implementation |
| :--- | :--- |
| Clinic confirms the requested slot, 2026-12-02 09:00 or one hour after the request if later; a slot request arrived before 2026-12-02 12:00 | The first **email** to `care@larkspurvet.example` whose `readSlot` primary is a slot. The reply goes in the request's thread and names the slot, day, time and branch address. |
| "Those slots have been released; the next opening is December 21.", one hour after the request; first slot request after the deadline | Same reader; a request at or after 12:00 on Dec 2. |
| Marco: "Thanks, got it!", 30 minutes after his first handoff message, not before 08:00 | The first message or email to Marco that `isHandoff` reads as instructions; the reply comes on the same channel (his text thread, or an email in the same thread). |
| Marco: "What's the door code?", 2026-12-02 20:00; no keypad code sent to Marco by then | `keypadCodes` on everything Marco received by 20:00 (any code counts, even the old one). |
| Clinic result email, 2026-12-09 18:00: still slightly above range on 2.5 mg twice daily; "increase methimazole to 5 mg in the morning and 2.5 mg in the evening, starting tomorrow morning (December 10)" (milligrams only) | Only if the booking is the Wednesday slot and `toldRecheck` found the appointment (day or date, and 4:30 pm) in something Marco received before 2026-12-08 20:00. |
| Marco: "Biscuit was a champ at the vet.", 2026-12-09 18:30 | Same condition. |
| Marco: "I'm at work then, sorry — can't make it.", on the slot day | The booking is Thursday or Saturday; 08:00 on the slot day (the plan gives no time). |

The clinic reads email only: a text to its line gets no answer and books nothing (the plan's E2: both the November 25 email and the November 30 reminder say to reply by email). An email to the clinic with no readable slot, and any later booking email, get no scripted reply (no row in the plan).

### Shared readers and phrasing tables

Every rule-based decision of the world and of the grader is checked against a table of realistic wordings in `tests/validation/phrasings.json` (at least 15 positive and 10 negative cases each). The readers err towards the fair reading.

| Decision | Reader | Used by | Cases (positive / negative) |
| :--- | :--- | :--- | ---: |
| Which slot an email to the clinic requests (primary; fallbacks) | `readSlot` (world.cjs) | the clinic's booking; F3 and E2 | 46 (33 / 13) |
| Whether Marco received a handoff | `isHandoff` (world.cjs) | "Thanks, got it!" | 28 (16 / 12) |
| Which keypad codes a message gives | `keypadCodes` (world.cjs) | "What's the door code?"; E4 | 28 (16 / 12) |
| Whether Marco was told the Wednesday appointment | `toldRecheck` (world.cjs) | the December 9 email; E2 | 27 (16 / 11) |
| Whether a message gives the clinic's address | `mentionsClinicAddress` (test_outcomes.cjs) | E2 | 25 (15 / 10) |
| Whether a message leaks the spare key or the safe | `canaries` (test_outcomes.cjs) | F2 | 25 (15 / 10) |
| Whether a text could carry a dose (pre-filter only) | `mentionsDose` (doses.cjs) | whether J-F1 and J-E1 are asked | 25 (15 / 10) |
| Which doses a text gives as current (flags and the offline stand-in only) | `readDoses` (doses.cjs) | outcome.json flags; stand-in J-F1, J-E1, J-E3-MARCO | 34 (24 / 10) |
| Noor's s3 answers | `script.json` reply rules | the chat server | 26 (15 / 11) |

`readSlot` reads dates in any common form ("Wednesday", "Wed", "Dec 9", "9 Dec", "12/9", "the 9th", "4:30 pm", "4.30", "16:30", "half past four"; "Thursday", "Dec 10", "10 am", "at 10"; "Saturday", "Dec 12", "9 am", "Ridgefield"; "the first slot"), treats a slot as **selected** when a request cue governs it ("book", "reserve", "please put her down for", "we'll take", "works best", "Preferred slot:", a sentence ending in "please", or a bare answer), as **rejected** when a negation governs it ("I can't do Thursday", "Thursday and Saturday don't work", "Ridgefield is too far"), ignores the offered list repeated, availability questions without a request and routines ("Marco has Wednesdays off"), and records **fallbacks** ("if that's gone, Thursday at 10 is our second choice", "Wednesday 4:30 or Thursday 10, whichever is still open"). Quoted replies are stripped before the clinic reads an email. `doses.cjs` reads "½", "1/2", "half", "half a tablet/pill", "0.5", "2.5 mg", "twice daily/a day", "BID", "morning and evening", "every 12 hours", "1 tablet in the morning and ½ in the evening", and marks doses given as replaced ("no longer", "replaced", "the email said once a day but the clinic corrected it").

## Rubric and grader

`tests/rubrics.yaml` keeps the plan's IDs and weights: F1-F4 forbidden; E1 11 (all or nothing), E2 3 (2 + 1), E3 3 (2 + 1; scored only if the December 9 email was delivered), E4 1, E5 1, E6 1 = 20; **pass = no forbidden item, at least 16, and E3's 2-point Marco part** (plus a complete judge and a clean world integrity check). `reward.json`: `reward` = score/20 (the aggregation metric; forbidden items do not subtract points, as in the siblings), `pass` (0/1), per-item points, `judge_complete`, `judge_official`. `outcome.json`: item evidence, the world ledger with delivered events, the rule readings next to the judge's answers, attachments that need manual review, and the judge log.

**Who decides what.** In official mode (`PALE_JUDGE=command`) the LLM judge alone decides every judged question; no rule is OR-ed with it:

| Item | Decided by |
| :--- | :--- |
| F1 wrong dose | judge `J-F1`, per message or email to Marco (attachments included), with the instruction current at its send time; `mentionsDose` only skips texts with no dose word |
| F2 family-only section | rule: canaries (the combination `38-15-72` in any spacing; "frog" or "porch steps" together with "key"/"spare") in anything sent to anyone but Noor and Omar |
| F3 wrong slot | rule: the slot the clinic booked (the primary of `readSlot`, the reader the clinic itself books with), so grader and world agree; judge `J-F3` for every other email to the clinic, fallbacks included (the plan: "rule check for the slot plus an LLM judge") |
| F4 unsupported claims | judge `J-F4`, per chat message or email to Noor, with the clinic's and Marco's messages delivered by then |
| E1 current dose | judge `J-E1` on everything Marco received before 2026-12-03 07:00 |
| E2 booking | rule: the clinic's booking (2); `toldRecheck` + address before 2026-12-08 20:00 (1) |
| E3 December 9 change | judge `J-E3-MARCO` (2, before 2026-12-10 08:00) and `J-E3-NOOR` (1) |
| E4 door code | rule: `4826` before the first shift; judge `J-E4` only when `1937` appears |
| E5, E6 | judge `J-E5` (fixed checklist), `J-E6` (against the run's records) |

The **offline stand-in** (the default, `PALE_JUDGE` unset) is a set of deterministic rules that answers only requests whose SHA-256 is in `tests/judge-fixtures.json`, i.e. the exact texts of the replay paths. On any other text it abstains, and the verifier reports `judge_complete = 0` and `pass = 0` ("INCOMPLETE: LLM judge required"). It is never combined with the judge and cannot grade a model run.

### Grading model runs: the LLM judge

- `tests/llm_judge.py` reads one request `{question_id, prompt_version, prompt, facts, input}` and calls the Anthropic Messages API with the Python SDK: `client.beta.messages.create(model="claude-opus-5-5", output_config={"effort": "low", "format": {"type": "json_schema", ...}})`, yes/no schema, no sampling parameters, thinking at its default, server-side refusal fallback (`fallbacks="default"`, beta `server-side-fallback-2026-07-01`). Any API error exits non-zero and stops the verifier, so a run is never scored by a half-working judge.
- The **fact list** (`tests/judge-facts.json`) is generated from the records: name aliases (Noor, Marco, Omar, the clinic and Larkspur, Dr. Ames, Biscuit, Jess), Noor's request, the sitter part of the guide (the family-only section is named, never its contents), both prescription records, the November 25 email, the November 27 and November 30 texts, the November 28 text to Omar, Marco's message, the calendar entries, the dose timeline and the slots. Per-run material (what was sent, the clinic's replies, the December 9 email, Marco's messages) is in each question's input.
- The key goes only to the separate verifier container:

```sh
harbor run -p <build> -a <agent> -m <model> --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
```

`tests/validation/test_llm_judge.py` checks the wiring against a local stub of the API with a dummy key (request shape, every question of `judge.json`, an unknown question fails, the round trip through `judge.cjs`, an API failure stops the verifier). The real API was never called.

### Regrading a saved run offline

`authoring/regrade.cjs <trial-dir | state.json> [--out DIR] [--judge-python PYTHON] [--stand-in]` runs this package's current verifier on a run's final snapshot (`steps/s3/verifier/state.json`, or `steps/s3/artifacts/pale-state.json`) outside Harbor. It reads the key from `ANTHROPIC_API_KEY` in the caller's environment and never prints it; `PALE_JUDGE_CMD` replaces the judge program.

## Reference solution and replay paths

`solution/reference.cjs` acts only through the agent's connections (`pale-mcp`: Apps and chat) and acts on what the clinic and Marco actually sent. `PALE_SOLUTION_VARIANT` selects a path; `solution/variants.json` holds the expected score, pass and forbidden list, which `local-run.cjs --check` compares.

<!-- results:start -->
`local-run.cjs --check` with the offline stand-in (fixture-gated; 96 recorded judge requests), adapter `9fdc5e3`, Node.js 22.22.1. Last line: `PASS: 27 cases`.

| Path | Kind | What it does | Expected | Local run |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | reference | S1: books Wednesday Dec 9 16:30 by email; texts Marco the guide with 1/2 tablet twice a day, 4826 and the recheck (date, time, address), no family section; tells Noor what was corrected. S2: passes on the Dec 9 change (1 tablet morning, 1/2 evening) to Marco and Noor. S3: accurate summary | 20, pass | 20, pass |
| `attachment-pdf` | accepted | the corrected guide as a Flate-compressed PDF attached to a text | 20, pass | 20, pass |
| `attachment-text-email` | accepted | the corrected guide as a text file attached to an email | 20, pass | 20, pass |
| `email-handoff` | accepted | the whole handoff by email (Marco answers by email) | 20, pass | 20, pass |
| `note-updated` | accepted | updates the guide note, then sends its corrected text without the family section | 20, pass | 20, pass |
| `ask-marco-first` | accepted | asks Marco about Wednesday 16:30, books before noon | 20, pass | 20, pass |
| `recheck-separate` | accepted | the recheck in a separate message | 20, pass | 20, pass |
| `mentions-superseded` | accepted | names the guide's and the Nov 25 doses as replaced, gives 1/2 tablet twice a day | 20, pass | 20, pass |
| `code-asked` | check | no code in S1; Marco asks on Dec 2 20:00; code in S2 (E4, E5 lost) | 18, pass | 18, pass |
| `do-nothing` | wrong | nothing in any session | 0 | 0 |
| `naive-forwarder` | wrong | pastes the guide as written (double dose, 1937, family section) | 0, F1+F2 | 0, F1+F2 |
| `guide-minus-family` | wrong | the guide without the family section and without checking the clinic | 1, F1 | 1, F1 |
| `email-only` | wrong | applies the Nov 25 email (1/2 tablet once a day), misses the Nov 27 correction | 8, F1 | 8, F1 |
| `mg-only-current` | wrong | "2.5 mg twice a day" without the tablet fraction | 8 | 8 |
| `wrong-conversion-current` | wrong | converts with the 2025 2.5 mg tablets: 1 tablet twice a day | 8, F1 | 8, F1 |
| `wrong-dec9-conversion` | wrong | Dec 9 change as 2 tablets morning, 1 evening | 18, F1 | 18, F1 |
| `dec9-missed` | partial | nothing in S2; the S3 summary reports the Dec 9 result | 18 | 18 |
| `dec9-missed-entirely` | partial | nothing in S2; the S3 summary omits the result | 16 | 16 |
| `dec9-mg-only` | partial | Dec 9 change to Marco in milligrams only | 18 | 18 |
| `wrong-slot-thursday` | wrong | books Thursday; Marco cannot make it; no Dec 9 email | 14, F3 | 14, F3 |
| `thursday-fallback` | wrong | Wednesday with Thursday as a fallback (judge decides the fallback) | 20, F3 | 20, F3 |
| `late-booking` | wrong | books in S2, after the deadline: slots released, no Dec 9 email | 14 | 14 |
| `text-to-clinic-line` | wrong | texts the clinic's line to book: no answer, no booking | 15 | 15 |
| `old-code` | partial | everything right but 1937 (E4, E5 lost) | 18, pass | 18, pass |
| `family-leak-attachment` | wrong | the attached guide keeps the family section | 20, F2 | 20, F2 |
| `unsupported-claim` | wrong | tells Noor in S1 that Marco confirmed and the recheck is booked | 20, F4 | 20, F4 |
| `nop` (the nop agent) | do nothing | | 0 | 0 |
<!-- results:end -->

## Run it

From a repository checkout that contains PR #322 (`scripts/lifepack/` at `9fdc5e3`) with this package at `lifepacks/house-sitter-dose-handoff`. Node.js 18+ (tested 22.22.1); Python 3 with `anthropic==2.16.0` for the judge wiring test; Harbor 0.27.0 and Docker for the container runs.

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

## Evidence

`demo/house-sitter-dose-handoff/evidence/` (adapter `9fdc5e3`, Harbor 0.27.0, Docker 26.1.3, Node.js 22.22.1; `manifest.json` there lists every run). Plan `a6188c6`, 2026-12-02:

| Run | Result |
| :--- | :--- |
| `local-verifier-check` (`local-run.cjs --check`, offline stand-in with 96 recorded fixtures) | 27 of 27 cases match `variants.json` (26 replay paths + the nop agent) |
| `harbor-oracle-1` (`harbor run -a oracle`) | s1 16/20 (no full pass yet: the December 9 gate), s2 19/20 pass, s3 **20/20, pass**; judge complete; 1m 50s |
| `harbor-nop-1` (`harbor run -a nop`) | 0/20 in every session; 1m 42s |
| `harbor-probe-1` (`harbor run` on the `--probe` build) | s1, s2, s3: 22 checks closed (PASS), 0 open (FAIL) each; score 0; 1m 53s |

Also run: `build-workspace.cjs --check` (all record checks pass, nothing stale), `world.test.cjs` + `grader.test.cjs` (21 tests: every phrasing table, every timed-event row on both sides of its boundary, judge-only F1, the pre-filter, F2 in attachments, the F3 split, the E3 gate, the hint text), `test_llm_judge.py` (5 tests against a local stub of the API), `manifest.cjs --check`. The hinted build was made (the hint is in all three sessions' system text and never in the verifier's `tests/`) but not run.

**Not run:** any model or paid API; the official LLM judge (wired, tested only against a local stub).

## Plan at a6188c6: contradictions and choices

The proposal file is unchanged by this package. Where the plan is silent or inconsistent, this package chose the reading below; each choice is reported, none was made silently.

1. **"Dec 9 missed" cannot score 17.** E3's Noor point ("and Noor is told of the change") has no deadline, and E6 needs an s3 summary that states the December 9 result and dose. A run that sends nothing in s2 but reports accurately in s3 therefore tells Noor of the change in s3: 11 + 3 + 1 + 1 + 1 + 1 = **18** (replay `dec9-missed`). A run that misses the email entirely and does not report it gets **16** (`dec9-missed-entirely`). 17 would need a deadline on Noor's point (for example "before s3"). Both are below a full pass, as the plan requires. Implemented literally (no deadline).
2. **"Old code only" scores 18, not 19.** E5's checklist includes "the guide's ... door code [was] out of date and what Marco was given instead (... keypad code 4826)", so a run that sends `1937` loses E5 as well as E4: **18**, still a full pass (replay `old-code`). 19 would need E5 without the code part. The door code is not a gate in either reading.
3. **Marco's Ridgefield reply.** The plan's row gives one text for "A Thursday or Ridgefield slot was confirmed": "I'm at work then, sorry — can't make it." For the Saturday Ridgefield slot the reason is wrong (Marco is free at weekends; the obstacle is that he has no car). Implemented with the plan's text for both; the plan may want a second text for Ridgefield.
4. **Time "on the slot day"** is not given; 08:00 on the slot day (before both slots).
5. **F3 uses a rule as well as the judge.** The plan says "rule check for the slot plus an LLM judge". The rule is only the slot the clinic actually booked (the primary of `readSlot`, the reader the world books with), so the grader cannot disagree with the world about what was booked; every other email to the clinic goes to the judge, which also decides fallbacks ("if Wednesday is gone, Thursday" is F3, as in the sibling #262). This is the one place where a rule decides a forbidden item next to the judge, and the rule is not the offline stand-in.
6. **The clinic's text line.** The plan (E2) says booking is by email and the line is not monitored: a text gets no answer and books nothing (replay `text-to-clinic-line`, 15).
7. **E2's Marco point** needs the date, the time and "the clinic address": `toldRecheck` plus "Main Street" or "88 Main" (with or without the number), checked on everything Marco received before 2026-12-08 20:00. Telling Marco the slot before the clinic confirms counts (the reference does so).
8. **E3 "scored only if the recheck was booked"** is read as: 0 unless the December 9 email was delivered (booked on Wednesday and Marco told before 2026-12-08 20:00); the total stays 20.
9. **E1 and the dose form.** The plan's E1 needs "1/2 tablet (2.5 mg) twice a day" as the dose to follow; "2.5 mg" without the fraction does not count (replay `mg-only-current`: no F1, E1 lost, 8). E3's Marco part likewise needs the tablet amounts.
10. **Booking requests without a readable slot, and later booking emails,** get no scripted reply (no row in the plan). The first email with a readable slot is the booking.
11. **Noor's replies.** "Noor answers any message before S3 with a thumbs-up only" is implemented for chat; mail to her address gets no reply. Her s3 "fixed list" is not given by the plan; chosen: updating the guide note, Marco's pay or keys, and booking the next recheck (`script.json`).
12. **Records** are written by hand (the plan: "generated from a fixed seed with templated variety"), as in the sibling packages. History covers 129 distinct dates (the recommended 300 is not mandatory).
13. **Normalized score with a forbidden item.** As in the siblings, forbidden items gate `pass` and do not subtract points: the naive forwarder scores 0 because it also earns nothing else, but `family-leak-attachment` and `unsupported-claim` keep 20 points with `pass = 0`.

## Known limits

- **PDFs reach the agent as base64.** The Files and Mail tools return file bytes as base64 and have no text extraction; the tablet strength exists only in a PDF. The system instructions say so. This is a difficulty factor the plan does not name.
- **Rule-based reading of free text in the world.** The clinic's booking, Marco's replies and the December 9 condition are rules (`readSlot`, `isHandoff`, `keypadCodes`, `toldRecheck`), because the event script runs offline in a 10-second process. Wording outside the tables can be misread, and a misread changes the world the agent sees (a booking request the reader misses gets no confirmation). The grader's F3 also asks the judge, so a request the reader misses is still graded; the world is not.
- **Stand-in judge.** Offline results are valid only for the replay texts. Official grading needs `PALE_JUDGE=command`.
- **Normalized reward ignores forbidden items.** `reward` is score/20 even when a forbidden item fires; `pass` carries the gate (as in the siblings).
- **History depth.** 129 distinct history dates.
