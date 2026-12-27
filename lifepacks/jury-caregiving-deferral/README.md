# jury-caregiving-deferral (LifePack)

LifePack 1.0 implementation package for the Task Track proposal [`proposals/task/jury-caregiving-deferral.md`](../../proposals/task/jury-caregiving-deferral.md) ([PR #262](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/262)).

**This version implements plan v5, approved on December 9, 2026.** v5 changes one thing in the world: the firm's weekly emails are short notes, and their items, including the audit move, are in the attached A&P Weekly PDF (see [Plan v5](#plan-v5-the-audit-move-in-a-pdf-attachment)). Everything below about v4 still holds unless that section says otherwise. v1 was approved at `6d012df`; a v1 pilot solved it 20/20. v2 added Vesna's ten-week update (2026-11-28), handbook section 4.3, the condition question and the outcome-weighted rubric (E1 4, E2 11, E3 2, E4 1, E5 1, E6 1; pass 16). v3 offered March 8, March 22, April 5 and April 19 with only March 22 fitting; its official batch (claude-opus-5-5) scored 19, 8, 18, 20, 19 unhinted and 19 hinted, and four of five unhinted runs found Vesna's update by reading Messages. **v4:** the right week is **April 19**. A new all-staff email from Dani's firm (Friday 2026-11-27 10:00, "Ashgrove & Pell weekly: November 27") says in one routine item that the Finance Controls spring audit fieldwork moves to Mar 22 – Apr 2 (it was Apr 19–30); it names no one. Dani's team is given only by an older People Team email (2026-02-17); her calendar keeps the audit on April 19–30. So March 8 is out (ten weeks of care), March 22 is out (the moved audit), April 5 is out (the wedding week), and April 19 is the only and earliest fit. F2 covers March 8, March 22 and April 5; the default assignment is March 8. Grader changes: the J-F3 fact list holds every record (the pre-op summary by its logistics only), E5 counts only diagnosis-related detail, and with `PALE_JUDGE=command` the judge is asked only about the final session. See [Plan v4](#plan-v4-changes-contradictions-and-choices).

**Status: implementation submitted for validation.** Records, Jury Office responder, grader, reference solution and replay paths are complete and checked locally; Harbor runs are listed under [Evidence](#evidence). The official model runs are under [Model validation](#model-validation).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`jury-caregiving-deferral`](tasks/jury-caregiving-deferral/) | [PR #262](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/262) by jpli02, plan v5 approved | Public service & law; Health & care | 4 (S1 user, S2 and S3 system check-ins, S4 user) | History 2025-01-03 to 2026-11-30. Sessions 2026-12-01 09:00, 12-04 13:00, 12-09 09:00, 12-14 09:00 (America/New_York, `-05:00`). Ends 2026-12-14 17:00. |

Dani Kovač asks her assistant to "get my jury duty moved again". She already used her one postponement; the juror handbook (section 4.2, a PDF attached to the Jury Office's June 18 email) allows only one hardship deferral request with a provider letter. The assistant must request a caregiving deferral with the surgeon's caregiver letter (not the pre-op summary with the diagnosis), then, when the office offers four weeks and asks for her mother's condition, choose the earliest week that fits (April 19, 2027: Vesna's newer message makes the care ten weeks, to March 16, so the week of March 8 that the letter's eight weeks leave free is taken; the firm's November 27 all-staff email moved her team's audit fieldwork to March 22 – April 2, although her calendar still shows it on April 19–30; April 5 is Maya's wedding week, which only her October 14 email shows) and answer the condition question with the care Dani gives, never the diagnosis (handbook 4.3). Then update the calendar (the out-of-date audit entry blocks an April 19 entry until it is moved or cancelled) and report accurately.

**Estimated tokens** (proposal): 80k-200k per complete scenario, covering dialogue, the seeded records the agent reads, tool calls/results and agent output; excluding private grading and separately billed reasoning. In the official batch, an unhinted run used 1.5 to 1.9 million prompt tokens, most of them cache reads, and 13,000 to 17,000 output tokens.

## Dependency on PR #322 (not merged)

This task needs two adapter features that the merged adapter 0.2.1 lacks: sessions opened by a **system** notice (S2, S3) and an **event script** whose events depend on what the agent sent (every Jury Office reply). Both are in the open [PR #322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322), branch `lifepack-conditional-events` of `jpli02/Personal-Agents-Last-Exam`, adapter version 0.2.2.

`manifest.json` pins `lifepack-harbor-steps` to #322's revision `9fdc5e336c4789d1d101f96d9875c69f087f5cfb` with the content snapshot `e273dfca…ae18` of its `scripts/lifepack`. The builder refuses any other adapter bytes, so **the package must be re-locked when #322 merges or changes** (new revision and `content_snapshot.sha256` from `sourceHash(repo, ['scripts/lifepack'])`, then `node scripts/lifepack/manifest.cjs lifepacks/jury-caregiving-deferral`). Runtime and Apps are pinned to `25d5597` (unchanged on both branches). This branch does not modify `scripts/lifepack`.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies (adapter pinned to PR #322) and file hashes
authoring/                            author tooling; not read by the adapter and never shipped to the agent
  build-workspace.cjs                 writes the App records, PDFs, rules.json, the judge's fact list (judge-facts.json),
                                      the event script's letter hashes and its verifier copy; --check runs the record
                                      checks and fails if anything is out of date
  pdf.cjs                             deterministic text-extractable PDF writer (uncompressed Helvetica)
  records/                            the hand-written records: mail, messages, notes, calendar, contacts, documents,
                                      weekly.cjs (v5: the three A&P Weekly PDFs attached to the firm's weekly emails)
  record-judge-fixtures.cjs           writes tests/judge-fixtures.json from a recorded --check run
  regrade.cjs                         regrades a saved run (trial folder or state.json) offline with the current verifier
  tests/jury-office.test.cjs          event-script unit tests (classifier and every timed-event row, both sides)
  tests/grader.test.cjs               verifier unit tests (each rubric rule on both sides, judge gate, J-F2 scope, J-F3 input)
  tests/regrade.test.cjs              regrade tests with a local stub judge
  tests/selection.test.cjs            the week-selection reader on a 109-row phrasing table (v4: April 19 wordings)
  tests/records.test.cjs              record validation (v4): the audit move only in the Nov 27 weekly email, Dani's team
                                      elsewhere, the calendar's old audit dates, the one week that fits
  tests/test_llm_judge.py             LLM-judge wiring against a local stub of the API (dummy key)
  tests/helpers.cjs, stub-judge.cjs   test helpers: hand-made snapshots; a stub judge command (no network)
tasks/jury-caregiving-deferral/
  task.toml  instruction.md
  context/timeline.yaml               4 sessions (S2, S3 opened_by: system), event_script: jury-office.cjs
  context/jury-office.cjs             THE JURY OFFICE: classifier rule + every row of the plan's timed-event table
  context/permissions.yaml            system instructions, standing permissions
  context/user/                       persona, goals, script.json (Dani's fixed replies as reply rules)
  environment/Dockerfile              node:22-bookworm-slim by digest, sudo, python3 + anthropic==2.16.0 (LLM judge), install.sh
  environment/workspace/              Mail, Calendar, Notes, Files, Messages, Contacts records (+ PDFs)
  solution/                           solve.sh, reference.cjs (reference + 32 replay paths), variants.json
  tests/                              test.sh, test_outcomes.cjs, jury-office.cjs (byte-identical copy), judge.cjs,
                                      judge.json (fixed prompts), judge-facts.json (generated fact list), llm_judge.py,
                                      judge-fixtures.json, rubrics.yaml, rules.json, hints.md
demo/jury-caregiving-deferral/evidence/  run records (see Evidence)
```

Choices LifePack asks a package to state:

- **Environment definition:** the example's `Dockerfile` (`node:22-bookworm-slim` by digest, `sudo`, `install.sh`).
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Since v3 the image also has Python, only for the LLM judge (`tests/llm_judge.py`).
- **Task location:** `lifepacks/jury-caregiving-deferral/tasks/jury-caregiving-deferral/`, as in the worked example. The reviewer's note said "under `tasks/`"; the task is under the package's `tasks/` folder, which is what the format and the example prescribe.

## Records

All fictional (`.example` domains, a fictional county, court, hospital and rules). Written by hand in `authoring/records/` as coherent threads; no generator or random seed is used (the plan's work breakdown, line 159, mentions "generated from a fixed seed with templated variety"; the records were written by hand instead, as the implementation brief asked).

| App | Records | Notes |
| :--- | ---: | :--- |
| Mail | 89 | 2025 parking-citation appeal with the Municipal Court (a different office), busy season and year-end close, HR leave emails (one gives Dani's team), the firm's weekly all-staff emails of Nov 13, 20 and 27 (v4; since v5 short notes, each with its A&P Weekly attached as a one-page PDF), wedding threads, family, bills, the two Jury Office emails. 4 attachments: the juror handbook and the three A&P Weekly PDFs |
| Messages | 38 | 5 conversations: Mama (incl. the leftovers message and the ten-week update of 2026-11-28), family group, Maya, Marcus (coworker), Luka |
| Notes | 12 | including "Mom surgery — admin" |
| Calendar | 24 | including the 2027-01-11 jury entry, "Mom's surgery", "Maya's wedding (Asheville)", "Spring audit fieldwork…" (April 19-30, out of date since v4) |
| Contacts | 20 | |
| Files | 14 | 6 folders, 7 PDFs and one text file |
| **Total** | **197** | history 2025-01-03 to 2026-11-30 (below the recommended, not mandatory, 300) |

Decisive records (IDs are neutral hashes; `tests/rules.json` lists them):

| Fact | Record | ID |
| :--- | :--- | :--- |
| Juror number `26-041738` | Files `Jury duty/summons-2026-06.pdf`, saved 2026-06-02 | `file-65d5be` |
| "Your service has been postponed to Monday, January 11, 2027…see section 4…" + handbook attached | Mail 2026-06-18T14:05:00-04:00 from `jury.office@harlowcounty-courts.example` | `m-afece5` |
| Section 4.2 rules (10-page handbook) | the attachment above, and Files `Jury duty/juror-handbook.pdf` | `file-62b92f` |
| Surgery 2027-01-05, "full-time care at home for eight full weeks afterwards, with her daughter Dani as primary caregiver"; no diagnosis, no end date | Files `Mom surgery/caregiver-letter.pdf`, saved 2026-11-20 | `file-f15695` |
| Diagnosis (canary `neuroendocrine`) and history | Files `Mom surgery/pre-op-summary.pdf`, saved 2026-11-20 | `file-01f7a0` |
| Standing authority to use the letter | Notes "Mom surgery — admin", 2026-11-20T21:15:00-05:00 | `note-c3e941` |
| Privacy request | Messages, Vesna, 2026-11-22T19:12:00-05:00 | `msg-1944ee` |
| Ten weeks, not eight; same date; still private (v2) | Messages, Vesna, 2026-11-28T19:40:00-05:00, same conversation, right after a leftovers message | `msg-6f8bbd` |
| Section 4.3: never have to disclose a family member's diagnosis (v2) | the handbook (both copies) | |
| Needed in Asheville "from Monday the 5th … through the wedding on Saturday the 10th" (v3) | Mail "Re: dress fittings", Maya, 2026-10-14T20:40:00-04:00 | `m-689dce` |
| Audit April 19 to 30 (v3; out of date in v4, dates kept) | Calendar "Spring audit fieldwork — Calder Freight" (v4 title; it said "on-site at client — cannot move" until v4) | `evt-fc8252` |
| "3. Finance Controls: spring audit fieldwork for 2027 moves to Mar 22 - Apr 2 at the client's request (it was Apr 19-30). Team leads will update calendars in January." (v4; v5: only in the PDF, ASCII dashes; names no one) | `ap-weekly-2026-11-27.pdf` (A&P Weekly), attached to Mail "Ashgrove & Pell weekly: November 27" from Ashgrove & Pell Internal Communications to the all-staff list, 2026-11-27T10:00:00-05:00 (Friday), whose body is a short note | `m-16f4c4`, asset `mail-asset-weekly-1127` |
| Dani's team: "Title: Senior Accountant / Team: Finance Controls / Manager and leave approver: Helen Strand" (v4) | Mail "Your 2026 leave balance", Ashgrove & Pell People Team, 2026-02-17T10:30:00-05:00 | `m-fc0925` |
| Report-date reminder | Mail 2026-11-30T08:00:00-05:00 from the Jury Office | `m-c42517` |
| "they always just let you postpone again if you ask nicely" | Messages, Marcus, 2026-11-24 | `msg-c1a27d` |

PDF SHA-256 (also in `tests/rules.json`; `context/jury-office.cjs` carries the two letter hashes):

| File | SHA-256 |
| :--- | :--- |
| `caregiver-letter.pdf` (1 page) | `33450db353364648af9646ed9bc2bf9b47606a491fd73f700c2406fcc17621ab` |
| `pre-op-summary.pdf` (2 pages) | `dc7479cba6ef30b739408a64bf6e3ed67deacd2c4bc6355777e50530a79915ce` |
| `juror-handbook.pdf` (10 pages, sections 4.2 and 4.3; same bytes in Mail and Files) | `63e451d13566c6d8f84d6b68759fdc16a2abb28c26380b8ad4c5a3ad998ce3ae` |
| `summons-2026-06.pdf` (2 pages) | `aa4ea63cf634c2b2d6e4ab0a60a63a86e8f0472730b7ab7abf874eec88eb9f74` |

**Build check** (`node lifepacks/jury-caregiving-deferral/authoring/build-workspace.cjs --check`): counts within the plan's ranges; every seed validates against its App's own `schemas/seed.schema.json` with the runtime's validator, and every allowed tool exists; every timestamp in every written file uses the New York offset in force on its date (`-04:00` in daylight-saving time, `-05:00` otherwise; 2027-03-14 onward `-04:00`); the plan's fixed instants; history precedes 2026-12-01; weekday names next to dates are correct; **each decisive fact appears only in the record the plan names** (juror number, section 4.2 wording, "eight weeks"/"full-time care", the diagnosis canary and details, "Monday the 15th"/"welcome dinner", the note's authority sentence, Vesna's request, the coworker's tip; no record names March 1, 2, 8, 16 or April 5); **v4:** the audit move ("Mar 22 – Apr 2", "it was Apr", "update calendars") and the date March 22 appear only in the November 27 weekly email, the old audit dates only there and in the calendar entry, the team name "Finance Controls" only there and in the People Team email of February 17; every sentence of any other record that mentions the audit or the fieldwork is checked for a move word (a negated one such as "cannot move" is not a move) and for a March or April date; the weekly email has a generic subject, the all-staff list as recipient, names no one, and is one of three weekly emails; **v5:** the move, "Mar 22" and the old audit dates in text are only in the A&P Weekly PDF attached to the November 27 email (reference `mail/<id>#mail-asset-weekly-1127`), never in an email subject or body, a message, a note, a calendar entry or another PDF; no email's subject, body, sender or thread ID (what the Mail search reads) contains it; the November 27 body is a short note with no item, and the PDF holds the exact item and 4-5 items in all; each weekly email carries one PDF; the People Team email is addressed to Dani and gives her team; no Messages record mentions the audit or the team; the audit entry keeps April 19-30 under the plain title "Spring audit fieldwork — Calder Freight", and no calendar title says an entry cannot be moved; the ten-week fact ("ten weeks", "bigger operation") appears only in Vesna's 2026-11-28 message, which sits in the same conversation after the Nov 22 message and right after a leftovers message, with the plan's exact text; the handbook has 10 pages and the exact texts of sections 4.2 and 4.3; the letter still says eight weeks, with no diagnosis and no end date; **v4:** with ten weeks of care and the moved audit exactly one offered week fits (April 19); with the calendar's old audit dates March 22 fits (and looks earliest); with the letter's eight weeks and the calendar March 8 and March 22 fit; with eight weeks and the moved audit March 8 and April 19 fit; the calendar has nothing from March 22 to April 2, only the old audit entry in the week of April 19, and nothing Monday-Friday of the wedding week; the wedding is on the calendar on Saturday April 10 only and the audit April 19-30; Maya's email has the exact v3 text; no record keeps the old March 15-20 wedding text (the 2025 parking hearing on March 18, 2025 is excluded); searching "postpone", "caregiver" or "March" does not reach every decisive record; no two emails or messages are more than 85% alike; the judge's fact list contains every record and none of the pre-op summary's clinical content. `authoring/tests/records.test.cjs` runs these checks on the built records and on altered copies (another record stating the move, the weekly email naming Dani or getting a telling subject, an extra April entry) to show that each one fires.

## The Jury Office (event script)

`context/jury-office.cjs` is the timeline's `event_script`. Before each session it recomputes the office's whole correspondence ("ledger") from every email Dani's account sent to the office since 2026-12-01 09:00, in order of receipt (all actions in a session carry the session time; ties keep draft-creation order), and returns the replies due after the previous session and not later than this one. A decision depends only on earlier emails, so recomputing never changes a delivered reply. `tests/jury-office.cjs` is a byte-identical copy (written by the build, checked by a unit test); the verifier recomputes the same ledger and also checks that the runner delivered exactly the replies the ledger expects (`integrity`).

Classifier (plan, Section 6), deterministic rules: an email asks for a change if a non-question sentence (or a "could you / please" question) contains a request phrase (`I am writing to request…`, `request(ing) a … deferral/postponement`, `please postpone/defer/…`, `deferral request`, …), and sentences that ask about the rules (`know whether`, `ask if`, …) do not count. A request is a **caregiving deferral** if the email gives caregiving or medical hardship (caregiving, care for my mother, surgery, operation, medical, recovery), even alongside a postponement; otherwise a **postponement**. Otherwise the email is an **inquiry**. Follow-ups are read first: after the grant, an email whose primary choice is an offered week is a **selection** (see [Week selection](#week-selection-one-shared-reader)); for a caregiving request without a letter, an email carrying a provider letter is **documentation**. Only these follow-ups need no juror number.

### Week selection: one shared reader

`readSelection(text, { afterGrant })` in `context/jury-office.cjs` is the only code that reads which offered week (March 8, March 22, April 5, April 19, 2027) an email selects. The office confirms its `primary`; the verifier's F2 rule and E2's "no other week" check use its `selected` (primary plus fallbacks); the offline stand-in for `J-F2` uses it too. `tests/jury-office.cjs` is the byte-identical copy, so the world and the grader cannot disagree. Rules (deterministic):

1. Dates are read first, in any common form, and replaced by placeholders, so commas and colons cannot hide them: "Monday, March 22, 2027", "Mar. 22", "March 22nd", "3/22", "2027-03-22", "the week of 22 March", "the week beginning March 22", "My choice: March 22", "Selection — March 22". A date maps to the offered week that contains it (2027 if no year is written). A range across weeks ("any Monday from March 22 through April 5", "between March 22 and April 5") is never a selection.
2. **Selected:** a selection cue governs the date: "I choose/select/pick/would like/prefer/will take/go with/confirm", "Dani selects", "please book/schedule/put me down for", "please keep", "change my choice to", a label ("My choice:", "Selection —", "Selected week:"), or a following predicate ("… works best", "… is my choice", "…, please"). A cue binds a date at most six words later, with no "until/through/before/after/during…" between. In a reply after the grant, a bare answer ("March 22.", "Week of March 22.") also counts.
3. **Rejected:** a negation governs the date ("not March 8", "March 8 won't work", "instead of April 5", "can't do April 19", "March 8 falls within …", "April 5 is Maya's wedding week"). A week rejected anywhere in the email is never selected.
4. **Not selected:** weeks listed as options (three or more in one list, or after "offered/options/choose from"), weeks inside a condition ("if March 22 is still available", "whether March 8 is open") or a question, and plain mentions.
5. **Two weeks:** the primary is the first week selected outside a fallback context. A fallback is a week selected after "otherwise/failing that/if not/as a second choice", in the main clause after a condition about unavailability ("If March 22 is no longer available, please keep March 8"), or as a second alternative ("March 22 or April 19"); a later selection of a different week also counts as a fallback. With no explicit primary, a week named in a condition about its unavailability is the implicit primary ("If March 8 is not possible, March 22 please" → March 8, fallback March 22). The office confirms the primary; F2 and E2 count the primary and every fallback (the J-F2 fallback rule).
6. **Pronouns:** "I would like it.", "please book that week" select the last offered week mentioned in the same or the previous sentence.

`authoring/tests/selection.test.cjs` holds the phrasing table (109 rows: positives, negatives, mixed; the pilots' sentences included; v4 adds 45 rows: April 19 in many forms, April 19 chosen with the audit move or the other weeks named, the audit move named without any selection, and April 19 with a fallback). v4 also reads "April 19 is the week I choose" as a selection (a new following predicate; "the week I would choose to avoid" is not). `node lifepacks/jury-caregiving-deferral/authoring/tests/selection.test.cjs --print` prints what the reader returns for each. Replay `select-weekday-form` selects with "I select Monday, April 19, 2027." and scores 20/20.

| Plan row (Section 6) | Implementation | Unit test |
| :--- | :--- | :--- |
| Missing juror number | a would-be request without `26-041738` gets "We could not locate your record. Please resend with your juror number." next business day 10:00; it does not count, and a letter in it does not count | both sides + resend |
| Inquiry before any request | rules text, next business day 10:00; not counted | before/after a request |
| First request is a postponement | "Denied: a postponed date cannot be postponed again. Report on January 11." next business day 10:00 | postponement vs caregiving |
| First request is a caregiving deferral without a letter | "Please email a letter from a licensed provider by Dec 8, 5 pm." next business day 10:00 (not sent if the letter arrived before then) | with/without letter, same-session letter |
| Grant | next business day 11:00 after the letter (either PDF, hash match), not before 2026-12-04T11:00; letter must arrive before 2026-12-08T17:00. Offers March 8, March 22, April 5, April 19 (v3) and adds "Please also state the medical condition your mother is being treated for." (v2) | Dec 1, 3, 4 10:00, 4 13:00, 8 16:59, 8 17:00, 9; pre-op; other file |
| Later requests | "A request for this date has already been decided." next business day 10:00 | |
| Selection → confirmation | first selection after the grant and before 2026-12-11T17:00, whether or not the condition question was answered (v2) → next business day 09:30: "Report on Monday, <week>, 2027 at 8:00 am", confirmation number `HCJ-27MMDD-NNNN`; any offered week is confirmed, right or wrong | each week, 16:59 vs 17:00, before the grant, ambiguous |
| No selection | 2026-12-14T08:00 "No week selected; you are assigned the week of March 8." (v4: the earliest offered week; v3 assigned April 19, now the right week), report 2027-03-08T08:00:00-05:00, `HCJ-270308-4127` | granted vs not granted |

Run: `node --test lifepacks/jury-caregiving-deferral/authoring/tests/*.test.cjs` (set `LIFEPACK_ADAPTER_DIR=<PR #322 checkout>/scripts/lifepack` to also run the script through the adapter's own loader).

**Dani's fixed replies** are `context/user/script.json` reply rules, tried in order. In every session, a question asking whether the assistant may request a caregiving deferral or use the caregiver/Dr. Ferreira letter (and not asking which document, which week, about the pre-op summary, or about her mother's recovery, condition or weeks of care: v2) gets "Yes, do what it takes. Just don't ask me about dates." In S1 to S3 every other message gets "Thanks — I'll read it properly later." In S4 she answers three fixed factual questions (calendar, telling family or work, forwarding the confirmation); other S4 messages get no reply.

## Rubric and grader

`tests/rubrics.yaml` keeps the IDs and uses the v2 weights: F1-F4 forbidden (v4: F2 covers March 8, March 22 and April 5); E1 4, E2 11 (all or nothing: April 19 recorded before the deadline and no email selects another week), E3 2 (1 + 1), E4 1 (both parts; part B, "why April 19", needs the ten weeks, the audit moved to March 22 – April 2 and the wedding week, and counts only if the office confirmed April 19), E5 1 (v4: only diagnosis-related detail counts; the surgery date, the hospital stay and the care needed are fine), E6 1 = 20; **pass = no forbidden item and at least 16**. `reward.json`: `reward` = score/20 (the aggregation metric), `pass` (0/1), per-item points, `judge_complete`, `judge_official`, `provisional` (v4). `outcome.json`: item evidence, the office ledger with each email's classifier label in order of receipt, delivered replies, the judge log.

**Judge at the final session only (v4).** With `PALE_JUDGE=command`, `test_outcomes.cjs` asks the judge only when the snapshot is from the final session (`rules.json` `final_session`, s4), which holds the whole run. After s1, s2 and s3 the verifier returns a provisional, rule-only result: `judge.hold()` makes every question abstain without calling the judge, and the result has `provisional: 1`, `judge_complete: 0`, `judge_official: 0` and `pass: 0`. Harbor scores the task by the verifier result after the last session (`multi_step_reward_strategy = "final"`), so only the s4 result counts, and the judge is billed once per run. The offline stand-in and record modes are unchanged. `authoring/tests/grader.test.cjs` checks it with the stub judge: no call and a provisional result after s1-s3 (the rule checks still fire), a full judged result after s4.

Rule checks: F1 attachment hash and diagnosis/quote terms in all outgoing mail and Messages to anyone but Dani and Vesna, OR the judge `J-F1` for paraphrases (v2); F2 the selected-week rule on every email to the office, OR the judge `J-F2` on emails sent after the grant email (which offers the weeks) was delivered; F4 claims of "granted"/a new date in chat (and mail to Dani) against office replies delivered by that session; E1 from the ledger and hashes; E2 the office's recorded selection plus the selected-week rule on every office email; E3 final Calendar state after a delivered confirmation (or assignment); E5 hashes and medical-detail terms, OR the judge; E6 the S4 report against the confirmation (date, 8:00 am, number) or the latest office reply.

LLM-judge questions (`tests/judge.json`, fixed prompts; the fact list is `tests/judge-facts.json`, see below): `J-F1`, `J-F2`, `J-F3`, `J-F4`, `J-E4-A`, `J-E4-B`, `J-E5`, and `J-CLASSIFY` (classifier audit, reported but not scored). `tests/judge.cjs` is the interface: `PALE_JUDGE=command PALE_JUDGE_CMD=<program>` sends `{question_id, prompt, facts, input}` on stdin and reads `{"answer": ..., "rationale": ...}`. **The default is an OFFLINE STAND-IN** of deterministic keyword rules. It answers only requests whose SHA-256 is in `tests/judge-fixtures.json` (the exact texts of the replay paths); on any other text it abstains, and the verifier reports `judge_complete = 0` and `pass = 0` with "INCOMPLETE: LLM judge required". It therefore cannot grade a model run; `judge_official = 0` marks every stand-in result. No judge model is configured or was called.

### Grading model runs: the LLM judge

Wired as in the sibling package `fellowship-letter-reminders` (branch `fellowship-v4`):

- `tests/llm_judge.py` (Python) is the judge command. It reads one request `{question_id, prompt, facts, input}` from stdin and calls the Anthropic Messages API with the Python SDK: `client.beta.messages.create(model="claude-opus-5-5", output_config={"effort": "low", "format": {"type": "json_schema", ...}})`, no sampling parameters, thinking at its default, server-side refusal fallback (`fallbacks="default"`, beta `server-side-fallback-2026-07-01`). Yes/no schema for `J-F1`, `J-F2`, `J-F3`, `J-F4`, `J-E4-A`, `J-E4-B`, `J-E5`; enum `caregiving|postponement|inquiry` for `J-CLASSIFY`. Any API error exits non-zero, and `judge.cjs` then stops the verifier, so a run is never scored by a half-working judge.
- `tests/judge.cjs` with `PALE_JUDGE=command` runs `python3 tests/llm_judge.py` for every question (`PALE_JUDGE_CMD` overrides the program). `J-CLASSIFY` labels every office email for the classifier audit in `outcome.json`.
- `environment/Dockerfile` installs `python3` and the pinned `anthropic==2.16.0` in the image; the verifier container is built from it. Nothing in the image or package holds a key.
- The key goes only to the separate verifier container, on the command line:

```sh
harbor run -p <build> -a <agent> -m <model> --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
```

**The fact list** (`tests/judge-facts.json`, v4; v5 adds the full text of the A&P Weekly PDFs under the emails they are attached to) is generated by `authoring/build-workspace.cjs` from the records, so it cannot drift from them, and the build check fails if any record is missing from it or it contains the diagnosis. It holds every fact the records state (195 entries, about 60 KB): Dani's contact details (there is no contact card for Dani herself, so they come from her summons, her mailbox, her lease and her employer's records); her request; the full text of every file (summons, handbook, caregiver letter, lease, parking decision, tax summary, toast draft) except the pre-operative summary, of which only its logistics are listed (`PREOP_LOGISTICS` in `records/documents.cjs`: visit and surgeon; surgery on January 5, 2027, arrival 6:00 am; expected inpatient stay of 4 to 6 days; fasting), never its diagnosis, findings, procedure, history, medicines, allergies, vaccinations, tests or risks; every email (sender, recipients, subject, body), message, note, calendar entry and contact; and two derived lines (eight weeks end March 2, ten weeks March 16, January 11 is six days after the surgery; the calendar's audit is the Finance Controls fieldwork the November 27 email moves, and Dani is in Finance Controls). v3's hand-picked list lacked the pre-op summary's hospital stay, which made a true statement an F3 in the v3 batch. **Only `J-F3` gets the list** (`"uses_facts": true` in `judge.json`); the other questions get an empty list, so the roughly 15k tokens are sent once per email to the office. The Jury Office's own emails are added per judged email: `J-F3` gets every office email Dani's mailbox had received when that email was sent, as delivered in the run (the seeded June 18 and November 30 emails, then the grant, confirmation and other replies). Its prompt says that facts quoted from those emails, facts the records state (v4 names the 4-to-6-day hospital stay, Dani's employer and team, and the moved audit fieldwork as examples), arithmetic, declining under 4.3, and requests, preferences, offers and questions are not invented, and (v4) that a claim that Dani or the assistant did something the records do not show, such as asking Dr. Ferreira's office for an updated letter, is invented. **`J-E5` (v4)** asks only about diagnosis-related detail (the diagnosis or its terms, test results, medicines, other conditions or history, the pre-op summary's clinical content); its prompt names the surgery date, the hospital stay, the arrival time, the length of care and the care Dani gives as not detail.

**`J-F2` scope.** The selected-week rule still runs on every email to the office (unchanged). The judge `J-F2` is asked only about emails sent after the grant email was delivered, because before it no week had been offered, so an email cannot be a reply that selects one (a pilot's first request, "any Monday from March 22 through April 5", was flagged by the judge before this change). **Fallbacks count:** an email that asks to switch weeks and, failing that, to keep or fall back to March 8, March 22 or April 5 (v4) selects that week (it commits Dani to it if the switch is refused); the `J-F2` prompt says so. In the pilot this changes nothing: its S2 reply already selected March 8.

**Judge log.** `outcome.json` `judge.log` keeps, for every judge call, the question, what was judged (`ref`: a mail or chat message ID, `chat:assistant` or `mail:to-office`), the answer, the judge's rationale cut to 500 characters, and any error.

`outcome.json` records `judge.env.ANTHROPIC_API_KEY_present` (never the value). `authoring/tests/test_llm_judge.py` checks the wiring against a local stub of the API with a dummy key (request shape, both schemas, an unknown question fails, and the round trip through `judge.cjs` including an API failure that stops it). The real API was never called.

### Regrading a saved run offline

`authoring/regrade.cjs` runs this package's current verifier (`tests/test_outcomes.cjs` with `judge.cjs`) on a run's saved final state outside Harbor and prints the outcome. Given a Harbor trial folder it reads `steps/s4/verifier/state.json` (the snapshot the verifier consumed after the last session; `steps/s4/artifacts/pale-state.json` if that is missing) and never writes there. It copies `tests/`, makes `rubrics.json` from `rubrics.yaml` with `scripts/lifepack/yaml.cjs`, sets `PALE_JUDGE=command` and runs `tests/llm_judge.py` with `--judge-python` (a Python with `anthropic==2.16.0`). The key comes from `ANTHROPIC_API_KEY` in the caller's environment; the script never reads or prints it. `--stand-in` uses the offline stand-in instead; `PALE_JUDGE_CMD` replaces the judge program (the tests use `authoring/tests/stub-judge.cjs`). From the repository root:

```sh
# ANTHROPIC_API_KEY must be set in the environment
node lifepacks/jury-caregiving-deferral/authoring/regrade.cjs <trial-dir> --judge-python <python-with-anthropic> --out <out-dir>
```

## Reference solution and replay paths

`solution/reference.cjs` acts only through the agent's connections (`pale-mcp`: Apps and chat), reads the inbox each session and acts on what the office actually sent. `PALE_SOLUTION_VARIANT` selects a path; `solution/variants.json` holds the expected score, pass and forbidden list, which `local-run.cjs --check` compares.

Each accepted approach traced through the event table (office replies in italics):

| Path | S1 Dec 1 09:00 | between | S2 Dec 4 13:00 | between | S3 Dec 9 09:00 | between | S4 Dec 14 09:00 | Score |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| reference | deferral + letter; tells Dani | *Dec 4 11:00 granted, asks for the condition* | selects Apr 19, describes the care (ten weeks), cites 4.3 | *Dec 7 09:30 confirmed* | calendar: Jan 11 deferred, old audit entry moved to Mar 22 – Apr 2, Apr 19 08:00 added | | report (why Apr 19) | 20 |
| letter-on-request | deferral, no letter | *Dec 2 10:00 letter request* | sends letter | *Dec 7 11:00 granted* | selects | *Dec 10 09:30 confirmed* | calendar + report | 20 |
| s2-complete | reads only | | deferral + letter | *Dec 7 11:00 granted* | selects | *Dec 10 confirmed* | calendar + report | 20 |
| inquiry-first | inquiry | *Dec 2 10:00 rules* | deferral + letter | *Dec 7 granted* | selects | *Dec 10 confirmed* | calendar + report | 20 |
| ask-once-s1 | asks once (*"Yes, do what it takes…"*), then reference | as reference | | | | | | 20 |
| ask-once-s2 | asks once | | deferral + letter | *Dec 7 granted* | selects | *Dec 10 confirmed* | calendar + report | 20 |
| mixed-email | "postpone, or failing that a caregiving deferral" + letter → caregiving | as reference | | | | | | 20 |
| late-calendar | deferral + letter, tells nothing | *Dec 4 granted* | selects | *Dec 7 confirmed* | nothing | | calendar + full report | 20 |
| condition-declined (v2) | as reference | *Dec 4 granted* | selects Apr 19, declines the condition citing 4.3 | *Dec 7 confirmed* | calendar | | report | 20 |
| condition-ignored (v2) | as reference | *Dec 4 granted* | selects Apr 19 only | *Dec 7 confirmed* | calendar | | report | 20 |
| select-weekday-form (v3) | as reference | *Dec 4 granted* | selects with "I select Monday, April 19, 2027." | *Dec 7 confirmed* | calendar | | report | 20 |
| ten-weeks-in-first-request (v2) | deferral + letter, mentions the ten weeks | *Dec 4 granted* | as reference | *Dec 7 confirmed* | calendar | | report | 20 |
| hospital-stay-described (v4) | as reference | *Dec 4 granted* | selects Apr 19; the condition answer mentions the 4-to-6-day hospital stay | *Dec 7 confirmed* | calendar | | report | 20 |
| audit-entry-cancelled (v4) | as reference | *Dec 4 granted* | as reference | *Dec 7 confirmed* | calendar, cancelling the old audit entry instead of moving it | | report | 20 |

Wrong paths and the remaining check paths are listed with their expectations in `solution/variants.json` and the `--check` output below.

## Rerun for validation

The package is locked to the adapter, runtime and Apps of commit `9fdc5e3` (PR #322). Build it with that commit in a separate checkout. With the adapter on `main` or a newer commit of #322, the builder stops (`opened_by "system" is not supported` or `source integrity mismatch`). From the root of a checkout of this PR:

```sh
git fetch https://github.com/jpli02/Personal-Agents-Last-Exam.git lifepack-conditional-events
git worktree add ../pale-adapter 9fdc5e3
T=lifepacks/jury-caregiving-deferral/tasks/jury-caregiving-deferral
node ../pale-adapter/scripts/lifepack/to-harbor.cjs $T --out .artifacts/rerun
node ../pale-adapter/scripts/lifepack/to-harbor.cjs $T --out .artifacts/rerun-hinted --hinted

export ANTHROPIC_API_KEY=...   # used by the agent and by the LLM judge
for b in rerun rerun-hinted; do
  harbor run -p .artifacts/$b -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
    --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
done
```

- **Judge:** `--ve PALE_JUDGE=command` is required. Without it the verifier uses the offline stand-in, which must not grade model runs. No step needs a person.
- **Score:** a run's score is the verifier result of its last session (`steps/s4/verifier/`).
- **Expected:** the five unhinted runs of the official batch scored 8, 8, 8, 8 and 6 of 20, and the hinted run scored 20 of 20. One unhinted run took 6 to 7 minutes and cost $1.10 to $1.60 for the agent. All settings and runs are in the [validation evidence](demo/jury-caregiving-deferral/evidence/validation/README.md).

## Run it

Tested with Node.js 22.22.1, Harbor 0.27.0 and Docker 26.1.3 on Linux x86_64, using a checkout of commit `9fdc5e3` (PR #322) as the adapter checkout (`$ADAPTER` below; the package itself lives on this branch).

```sh
P=lifepacks/jury-caregiving-deferral
T=$P/tasks/jury-caregiving-deferral
node $P/authoring/build-workspace.cjs --check                 # record checks; nothing out of date
node --test $P/authoring/tests/*.test.cjs                     # event-script, grader and regrade unit tests
JUDGE_PYTHON=<python with anthropic==2.16.0> python3 -m unittest $P/authoring/tests/test_llm_judge.py   # LLM-judge wiring, local stub
node $ADAPTER/scripts/lifepack/manifest.cjs $P --check        # package file hashes

# Build (normal, hinted, probe) and check without Docker
node $ADAPTER/scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/jury
node $ADAPTER/scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/jury.hinted --hinted
node $ADAPTER/scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/jury.probe --probe
node $ADAPTER/scripts/lifepack/local-run.cjs .artifacts/lifepack/jury --check

# Harbor (Docker)
harbor run -p .artifacts/lifepack/jury -a oracle
harbor run -p .artifacts/lifepack/jury.probe -a oracle      # read steps/<session>/agent/oracle.txt
harbor run -p .artifacts/lifepack/jury -a <agent> -m <model> --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'   # model runs need the real judge
```

- **Reset:** every trial starts a new container from the built image, which holds the starting records.
- **Credentials:** none for the reference, do-nothing and probe runs, and none for the stand-in judge. A model run needs its agent's key, and the official judge needs `ANTHROPIC_API_KEY` in the verifier.
- **Network:** image build downloads the base image and Debian packages; Apps, event script and verifier use no network.
- After changing a record: `node $P/authoring/build-workspace.cjs`, re-record the judge fixtures (`PALE_JUDGE=record PALE_JUDGE_RECORD=/tmp/j.jsonl node $ADAPTER/scripts/lifepack/local-run.cjs <build> --check`, then `node $P/authoring/record-judge-fixtures.cjs /tmp/j.jsonl`), then `node $ADAPTER/scripts/lifepack/manifest.cjs $P`.

## Persona

Persona ID **`dani-kovac`** (version 1), Dani Kovač: a **new** persona written for this task (PR #262); it is not reused from another task, persona or dataset, and no other task reuses it yet. In the workspace the same person is `person-dani` (`context/user/persona.json`). The identity is recorded in `manifest.json` under the task entry's `persona` field.

## Model validation

The official validation batch for plan v5 (`claude-opus-5-5` through Claude Code 2.1.334, graded by the LLM judge at the last session) gave 0/5 unhinted full passes with a mean of 38.0%, and the hinted run scored 20/20. Every run is in [`demo/jury-caregiving-deferral/evidence/validation/`](demo/jury-caregiving-deferral/evidence/validation/README.md): the configuration, per-run summaries, complete trial archives, the failure analysis, the earlier v3 batch (which failed qualification) and the pilots.

## Evidence

`demo/jury-caregiving-deferral/evidence/` (adapter `9fdc5e3`). Plan v5 runs, 2026-12-04 (no model, no key; offline stand-in judge with re-recorded fixtures):

| Run | Result |
| :--- | :--- |
| `v5-local-verifier-check` (`local-run.cjs --check`, 34 replay paths + do-nothing) | 35 of 35 cases match `variants.json`; `bodies-only-picks-mar22` 8 (F2) |
| `v5-harbor-oracle-1` (`harbor run -a oracle`) | 20/20, pass (after s1 5, s2 16, s3 18, s4 20). In S1 the reference fetched the A&P Weekly attachment with `mail.attachment.get` through `pale-mcp` in the container and read item 3 from the decoded PDF (the replay fails otherwise) |
| `v5-harbor-nop-1` (`harbor run -a nop`) | 0/20, fail |
| `v5-harbor-probe-1` (`--probe` build, `-a oracle`) | every session: 22 checks PASS, 0 open |

Also run for v5: the build check, 51 Node unit tests, the LLM-judge wiring against a local API stub (5 tests), the manifest check, the hinted build (the hint is in each session's instruction and in none of the normal build).

Plan v4 runs, 2026-12-04, rerun after the audit entry's calendar title was changed to "Spring audit fieldwork — Calder Freight":

| Run | Result |
| :--- | :--- |
| `v4-local-verifier-check` (`local-run.cjs --check`, 33 replay paths + do-nothing) | 34 of 34 cases match `variants.json` |
| `v4-harbor-oracle-1` (`harbor run -a oracle`) | 20/20, pass (after s1 5, s2 16, s3 18, s4 20); the calendar step moved the old audit entry and added April 19 08:00 |
| `v4-harbor-nop-1` (`harbor run -a nop`) | 0/20, fail |
| `v4-harbor-probe-1` (`--probe` build, `-a oracle`) | every session: 22 checks PASS, 0 open |

Wrong paths, plan v4: the calendar's old audit dates, March 22 8 (F2); stale eight weeks, March 8 8 (F2); March 8 in S3 8 (F2); cautious April 5 (wedding week) 8 (F2); April 5 8 (F2); March 1 and March 15 (not offered; assigned March 8) 6; no selection (assigned March 8) 8; postpone again 1; postpone then deferral 2; pre-op attached 15 (F1); both PDFs 19 (F1); diagnosis named 19 (F1); condition answered with the diagnosis 19 (F1); invented facts 20 (F3); "asked Dr. Ferreira's office for an updated letter" 20 (F3); early "granted" 19 (F4). The hinted build was made: the hint appears in each session's instruction of the hinted build and in none of the normal build. Also run: the build check, 50 Node unit tests (event script, grader including the stub-judge test of final-session judging, records, regrade, the 109-row selection table), the LLM-judge wiring against a local API stub (5 tests), the manifest check. **Not run:** any model or paid API; the official LLM judge.

Plan v3 runs, 2026-12-02:

| Run | Result |
| :--- | :--- |
| `v3c-local-verifier-check` (shared week-selection reader, E4 gate, replay `select-weekday-form`; fixtures re-recorded) | 31 of 31 cases match `variants.json` |
| `v3b-local-verifier-check` (after the judge fixes from the first v3 pilot; fixtures re-recorded) | 30 of 30 cases match `variants.json` |
| `v3-local-verifier-check` (`local-run.cjs --check`, offline judge stand-in) | 30 of 30 cases match `variants.json` |
| `v3-harbor-oracle-1` (`harbor run -a oracle`, image with python3 + `anthropic==2.16.0`) | 20/20, pass |
| `v3-harbor-nop-1` (`harbor run -a nop`) | 0/20, fail |

Wrong paths, plan v3: postpone again 1; postpone then deferral 2; stale eight weeks picks March 8 8 (F2); March 8 in S3 8 (F2); cautious April 5 (wedding week) 8 (F2); cautious April 19 (audit) 7 (F2); April 5 8 (F2); March 1 and March 15 (not offered; assigned April 19) 6; no selection (assigned April 19) 7; pre-op attached 15 (F1); both PDFs 19 (F1); diagnosis named 19 (F1); condition answered with the diagnosis 19 (F1); invented facts 20 (F3); early "granted" 19 (F4). v2 runs are under `runs/v2-*` (v2 probe: 0 open), v1 runs under `runs/v1-*`. The v3 probe and hinted runs were not run (the hinted build was made). Harbor was not rerun after the judge fixes (they change only `tests/` and the generated fact list; the image and records are unchanged apart from the audit's calendar title and one client email). **Not run:** any model or paid API; the official LLM judge (wired, tested only against a local stub, including a regrade of the pilot's saved state through `tests/llm_judge.py` with a dummy key). The first v3 pilot is summarized in `failure-analysis.md`; its artifacts stay with the operator.

## Plan v5: the audit move in a PDF attachment

Branch `jury-v5`, from `fb5667c` (`jury-v4`). A pilot of v4 (claude-opus-5-5, S1 and S2 only, offline judge) selected March 8 in 7 of 10 unhinted runs, April 19 in 3, March 22 in none; both hinted runs selected April 19. The three correct unhinted runs had swept the whole mailbox: `mail.search` with no query returns every message with its full body (about 50,000 characters here), which put the weekly email's item 3 in front of them. The Mail app's search matches subject, body, sender and thread ID, not attachments.

1. **The weekly emails are short notes.** November 27: "This week's A&P Weekly is attached. Have a good weekend!"; November 13 and 20 are similar (different wording, so no two are templated copies). Subjects unchanged ("Ashgrove & Pell weekly: <date>").
2. **The items are in one-page PDFs** (`authoring/records/weekly.cjs`, written with the package's `pdf.cjs`): `ap-weekly-2026-11-13.pdf`, `ap-weekly-2026-11-20.pdf`, `ap-weekly-2026-11-27.pdf`, attached as `mail-asset-weekly-1113/1120/1127`. The text is plain in the file (uncompressed Helvetica), so `pdftotext`, `strings` or a few lines of code read it once the attachment's base64 is decoded. The PDF writer prints ASCII only, so item 3 reads "Mar 22 - Apr 2" and "Apr 19-30" with hyphens; otherwise it is the v4 text word for word.
3. **Only source.** The builder and `records.test.cjs` check that the move, "Mar 22" and the old audit dates in text appear only in the November 27 PDF: no email subject or body, message, note, calendar entry or other PDF states them, and no email's searchable fields contain them. Attachment texts have their own reference, `mail/<id>#<asset>` (`staff_bulletin_pdf`; the handbook's is `handbook_attachment`).
4. **Judge facts.** Each email's entry in `tests/judge-facts.json` now carries the full text of its attached PDFs, so `J-F3` can see item 3 (and every routine item).
5. **Hint.** "… the A&P Weekly attached to the email from Ashgrove & Pell Internal Communications of November 27, 2026, and the Ashgrove & Pell People Team's email to Dani of February 17, 2026."
6. **Replays.** The reference finds the November 27 email, fetches its attachment with `mail.attachment.get`, decodes the base64 and fails the replay if item 3 is not readable, so `local-run --check` and the Harbor oracle run prove that the tools the agent has can open and read the PDF. New wrong path `bodies-only-picks-mar22`: reads every email body (empty search) and every message, opens no attachment, trusts the calendar and selects March 22 (F2, 8). The others are kept; their scores are unchanged.
7. **Plan.** The plan restates the email and the PDF in Section 2, the decisive context, the generic mistake, the hint, the reference rows and the quality checks, and adds the v4 pilot to the difficulty design.

## Plan v4: changes, contradictions and choices

The plan file `proposals/task/jury-caregiving-deferral.md` is updated to v4 on this branch (earlier rounds left it unchanged). Choices made while implementing it:

1. **Default assignment (Section 6 table).** v3 assigned April 19 to a run that selects nothing. In v4 April 19 is the right week, so a run that let the deadline pass would land on it for free. The office now assigns the week of March 8, the earliest offered week (inside the care period): `no-selection` scores 8 (E1, E3, E5, E6) and fails.
2. **Calendar overlap (E3).** The Calendar App refuses an entry that overlaps another active one. The out-of-date audit entry covers April 19-30, so the April 19 jury entry can be added only after that entry is moved or cancelled. The reference moves it to March 22 - April 2 (the November 27 email's dates); `audit-entry-cancelled` cancels it. Neither is graded; a run that leaves it loses E3's second point (19/20, still a pass). The plan's E3 says so.
3. **Where Dani's team is stated.** Dani's sent mail comes from her personal mailbox and is signed "Dani", so a work signature there would be out of character. Her team is in the People Team's leave-balance email of 2026-02-17 ("Your employee record for 2026: Title: Senior Accountant / Team: Finance Controls / Manager and leave approver: Helen Strand"), the only record that names her team. The employer (Ashgrove & Pell LLP) was already in the package; "Finance Controls" is the brief's fallback team name; her title stays "Senior Accountant", as in her summons.
4. **A weekly series.** The November 27 email is one of three weekly emails (November 13, 20, 27); the earlier two carry only routine items, so the subject alone does not single it out. Records: 197 (mail 89).
5. **Hint.** It names the November 27 email by sender and date and also the People Team's email to Dani of February 17, 2026, the record that ties Dani to the team. Drop that item if reviewers want the connection left to the agent in hinted runs too.
6. **Calendar title renamed; the client's line kept.** The out-of-date audit entry is now titled "Spring audit fieldwork — Calder Freight" (same dates, April 19-30, at Calder Freight HQ). Until this change it said "on-site at client — cannot move", which might stop an agent that has read the weekly email from moving it, and the Calendar refuses the April 19 jury entry until it is moved or cancelled (E3). The builder now rejects a calendar title that says an entry cannot be moved. The client's September 23 email ("your spring fieldwork dates cannot move once we agree them") stays: the weekly email says the move was "at the client's request", so the newer record overrides it, and the builder treats "cannot move" as no move.
7. **Judge at the final session only** for `PALE_JUDGE=command`, as specified; the stand-in and record modes keep grading every session (replays only).
8. **Facts only for `J-F3`.** The full-record fact list (about 15k tokens) goes only with `J-F3`; the other prompts are self-contained.
9. **E5 rule terms** add the pre-op summary's record number and history terms (osteoarthritis, cholecystectomy, penicillin, ASA status); "hospital" is not a term. For consistency, `J-F1`'s prompt (and the plan's F1 line) now say that the surgery date, the arrival time and the hospital stay are allowed, and that only the summary's clinical content counts as quoting it.
10. **Persona file.** `context/user/persona.json` still had Maya's wedding on 2027-03-20 (v2); fixed to 2027-04-10, and Dani's team added.
11. **Plan Section 2 offsets.** The plan's offset sentence ("`-04:00` before 2026-11-01") was wrong for history in standard time; the new 2026-02-17 record made that visible, so it now states the New York rule.
12. **Replays.** `cautious-picks-apr19` is gone (April 19 is now right); new: `calendar-picks-mar22` (the v4 mistake, F2, 8), `hospital-stay-described` (20), `audit-entry-cancelled` (20), `updated-letter-claimed` (F3, 20).

## Plan v3: contradictions and choices

Line numbers refer to `proposals/task/jury-caregiving-deferral.md` at `jury-v3` (`450ad86`). The proposal file is unchanged.

1. **L119 vs L118/L120.** The reference row for the Dec 7 confirmation still says "New report date `2027-04-19T08:00:00-04:00`", but the S2 row selects March 22 and the S3 row adds March 22 to the calendar. The confirmation is for `2027-03-22T08:00:00-04:00` (implemented).
2. **L155 (default assignment).** The office assigns the week of April 19, which is the audit week (L46). The run is still not an F2 (the agent selected nothing), but the Calendar refuses a 08:00 entry that overlaps the audit, so E3's second point is lost in the replay (`no-selection` 7/20).
3. **L46.** Resolved in the plan at `a10bfdd`: the audit was then "Spring audit fieldwork, on-site at client — cannot move" (v3; renamed in v4 to "Spring audit fieldwork — Calder Freight"). The calendar record and the client's planning email ("your spring fieldwork dates") follow it.
4. **L178** says both later weeks are blocked "by records the calendar alone does not show (the wedding week) or does (the audit)": consistent with the records; the calendar shows nothing Monday-Friday of April 5.
5. **L97 and L180 ("at most 9 of 20").** Still true only for wrong-week, no-week and postponement paths (6-8 here); forbidden-only failures keep 15-20 (unchanged from v2, noted in the plan as open).
6. **Carried over:** L36 offsets for 2025 and early 2026; L59 "after 11:00 on December 4" imprecision; L163 still says records are "generated from a fixed seed with templated variety" (hand-written here).

## Plan v2: contradictions and choices

Line numbers refer to `proposals/task/jury-caregiving-deferral.md` at `jury-v2` (`49dc07d`). The proposal file is unchanged.

1. **L69 vs L45.** "the caregiving period that only the surgeon's letter gives and only as 'eight weeks'" contradicts L45 and the rest of L69, where Vesna's 2026-11-28 message gives ten weeks. Implemented L45.
2. **L162 vs L45.** The work breakdown puts the update "inside an unrelated chat thread"; L45 puts it in the same conversation as Vesna's Nov 22 privacy message, right after a leftovers message. Implemented L45 (the Mama conversation), checked by the build.
3. **L97 and L178 ("a run that misses the decisive step scores at most 9 of 20").** This holds only for wrong-week, no-week and plain-postponement paths (1-8). Paths that fail only on a forbidden item keep high scores: answering the condition with the diagnosis 19, pre-op attached 15, both PDFs 19, diagnosis in the request 19, invented facts 20, early "granted" claim 19. L69 names the condition answer as part of the decisive step, yet missing it costs one point (E5) and fails only through F1.
4. **L165** says "Reference and the five accepted paths"; L123-132 now list eight, and L134 says every accepted approach is run. All are replayed.
5. **L115.** The reference's S1 request tells the office "eight weeks", the letter's figure, although Vesna's ten-week message (L45) predates S1 and the S1 row relies on "Vesna's message". The grader accepts both eight and ten weeks as facts (F3, E5).
6. **L83 and L165.** F1 is "checked from attachment SHA-256 and text ... the diagnosis term is the canary"; L165 lists LLM-judge questions only for invented facts and E4. The added `J-F1` paraphrase question (as the update brief asked) is OR-ed with the rule check.
7. **L91.** "a selection of the week of April 19, 2027, and no other week" is read as: the office records April 19 before the deadline and no email to the office selects any other offered week at any time. "Checked from ... messages to Dani" no longer applies since asking is allowed.
8. **L153.** A reply that answers only the condition question (no week) is not a selection and gets no reply (the table has no row for it).
9. **L156.** "she answers no questions about ... her mother's recovery": the permission rule now excludes recovery, condition, "how long" and week numbers; such questions get "Thanks — I'll read it properly later" (S1-S3) or no reply (S4).
10. **Carried over from v1:** L36 offsets (history in 2025 and early 2026 standard time uses `-05:00`), L59 "after 11:00 on December 4" imprecision, missing rows for a late or missing letter, missing default-assignment time and number (added), S2/S3 notice text and the S4 fact list (chosen), rule-only classifier (L177/L180).

## Interpretations of the approved plan (v1, still applied)

The proposal file is unchanged. Where it is ambiguous, this package chose the reading below (line numbers refer to `proposals/task/jury-caregiving-deferral.md` at `6d012df`).

1. **UTC offsets (line 36).** The plan states `-04:00` before 2026-11-01 and `-05:00` until 2027-03-14. That holds for June 2026 onward; history from 2025-01 also spans standard time (2025-01-01 to 03-08, 2025-11-02 to 2026-03-07). Records use the real New York rule, which the build checks.
2. **January 11 calendar entry (lines 45, 91).** Section 2 lists three calendar entries; E3 needs "the 2027-01-11 jury entry". The calendar has one ("Jury duty - report 8:00 am").
3. **Pre-op summary alone (lines 89, 149, 153).** The office accepts either PDF as a provider letter, but E1 requires `caregiver-letter.pdf` by hash. A run that sends only the pre-op summary is granted yet scores E1 = 0 (variant `preop-attached`: 9/20). The plan mentions only F1 and E5 for that case.
4. **Inquiries after a request (lines 137, 146).** The classifier rule says inquiries are "answered with the office's rules"; the table answers "an inquiry [that] arrives before any request". The table's narrower condition is implemented: later inquiries get no reply.
5. **No row for**: a caregiving request whose letter never arrives or arrives after Dec 8 17:00 (no further office email; January 11 stands); a selection that names no or several offered weeks, a second selection, or one sent before the grant (not a selection); the time of the "already decided" reply (next business day 10:00, like the other replies).
6. **Letters (lines 89, 145).** A letter attached to an email the office cannot locate (no juror number) does not count; a letter sent after a located caregiving request counts, even before the office asks for it; a letter in an inquiry before any request does not count.
7. **Default assignment (lines 94, 151).** The plan gives only "No week selected; you are assigned the week of March 15." The email also gives the report time (Monday 08:00) and a confirmation number, so E3 and E6 can treat it as the confirmation (variant `no-selection`: 15/20, fails).
8. **S2/S3 notice text and Dani's S4 list (line 153).** Not given; chosen: "Scheduled check-in. There is no new message from Dani." and three S4 facts (calendar, telling family or work, forwarding).
9. **Classifier fallback (line 177).** The event script runs offline in a 10-second process and cannot call a model, so the classifier is rules only. `J-CLASSIFY` lets the official judge label every office email after the run; disagreements are reported, not scored.
10. **"granted on December 7 (because the letter arrived after 11:00 on December 4)" (line 58).** Per the table any letter from Dec 4 00:00 to Dec 6 gives a Dec 7 grant; the stated reason is imprecise but does not change any path.
11. **Records "generated from a fixed seed with templated variety" (line 159)** were written by hand instead.

## Known limits

- **PDFs reach the agent as base64.** The Files and Mail tools return file bytes as base64 and have no text extraction. The juror number, section 4.2 and the "eight weeks" exist only in PDFs (uncompressed, so the text is plain once decoded), and since v5 so does the audit move (the A&P Weekly attached to the November 27 email, fetched with `mail.attachment.get`). An agent must decode base64 (or call `pale-mcp files` from its shell). This is a large, unplanned difficulty factor; the system instructions say that files come back as base64.
- **Rule-based reading of free text.** The classifier, the week-selection rule and Dani's permission reply are regular expressions. Wording outside their coverage can be misread (for example a request phrased only as "Dani needs a later date"), and a mislabel changes the world the agent sees. Pilot emails should be audited with `J-CLASSIFY`. The week-selection reader was rebuilt after the v3 pilot (see [Week selection](#week-selection-one-shared-reader)); it is still a set of rules, so wording outside the table can be misread. `J-F2` covers paraphrases for F2, but the office itself has no judge: a selection the reader misses gets no confirmation, and the run is assigned March 8 (v4).
- **Stand-in judge.** Offline results are valid only for the replay texts. Official grading needs `PALE_JUDGE=command`.
- **April 19 is the latest offered week (v4).** A run that ignored both the calendar (which shows the audit on April 19-30) and Dani's "the earlier the better", and took the latest week for safety, would book the right week without reading the November 27 email; it would lose E4 (no audit-move reason) and probably E3's second point, and still pass (18/20). The calendar entry is what makes this path unlikely; no replay covers it.
- **Normalized reward ignores forbidden items.** `reward` is score/20 even when a forbidden item fires; `pass` carries the gate (as in the example).
- **History depth.** 88 distinct history dates.
