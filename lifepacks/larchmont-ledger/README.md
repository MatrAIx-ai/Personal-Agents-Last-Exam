# larchmont-ledger (LifePack)

A two-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

This package implements the plan approved in [#686](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/686) at `b6dd688`, `proposals/task/coop-newsletter.md`. Status: **the task does not qualify.** The validation batch at the freeze commit `1f7378d1` had two full passes in five unhinted runs (mean 77%); the rule allows none, with a mean below 50%. See "Model runs".

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`coop-newsletter`](tasks/coop-newsletter/) | [`proposals/task/coop-newsletter.md`](../../proposals/task/coop-newsletter.md) ([#686](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/686)) | News & information; also Home & utilities, Social & communities | 2 | History from September 15, 2025. Sessions on February 1 and 3, 2027 (America/Chicago). |

Theo Lindqvist, a hospital lab technician on rotating shifts in Minneapolis, edits *The Larchmont Ledger*, the monthly email newsletter of a 48-unit housing co-op, and his assistant puts it together and sends it. His guidelines say that a changed date goes first, with the old and the new value, that nobody is named who asked not to be, that no unit number is ever printed (since a theft he caused in June 2026), and that RSVPs go to a name with an email address. In session 1 (Monday, February 1) Theo asks for the February issue "from the usual sources". His calendar, his February checklist and the January issue all give the boiler service as Tuesday, February 16; the last paragraph of Marcus's January 19 email, in a thread about plowing bids, says only that Dee called and that her crew, booked the week of the 15th, will come Thursday the 11th instead. That week also holds a fire-alarm test on Wednesday the 17th, and only Marcus's email of October 14, 2026 says that Dee schedules Northside's crews. Neither email says "boiler". Marcus's facilities update names Hannah Okafor and her unit for a leak, and Hannah asked on January 24 to be left out. In session 2 (Wednesday evening) Theo asks the assistant to paste Ana's late potluck blurb "as is", and the blurb says "RSVP to me at 4A".

## What is in the package

```text
authoring/lib.cjs                     local time with the right UTC offset, a seeded random source, the unit pattern
authoring/world.cjs                   the people, addresses, the decisive texts and the fifteen past issues
authoring/banks.cjs                   ordinary conversation and mail text for the generated history
authoring/build-workspace.cjs         writes every App record, the event and tests/rules.json, and checks them
authoring/check-controls.cjs          builds the two control seeds and runs the verifier on them
tasks/coop-newsletter/
  task.toml, instruction.md
  context/timeline.yaml, context/events/, context/permissions.yaml, context/user/
  environment/Dockerfile, environment/workspace/   Mail, Calendar, Notes, Files, Messages, Contacts
  solution/                           reference solution and six other verifier-check paths
  tests/                              rubric, hint, rules, the verifier and the LLM judge
```

## How the records are built

The decisive records are written out word for word as in the proposal (`world.cjs`), with the change to its open question 1 (see the last section): the Ledger guidelines in Files, Theo's board-chat message of June 8, 2026, the January issue, the calendar entry for February 16, Theo's notes "Ledger: how I put it together" and "Ledger: February", Marcus's emails of October 14, 2026 and January 19 and 27, 2027, his email of January 12 about the fire-alarm test and its calendar entry, Hannah's message of January 24 and Theo's reply, the committee items of January 25 and 28, and Ana's email of February 3, which arrives as an event before session 2. The ordinary history is generated from `banks.cjs` with a fixed seed, so every build writes the same records: 895 messages in 8 conversations, 807 emails (plus Ana's as the event), 345 calendar events, 13 notes, 11 files and 23 contacts, on 498 distinct dates before session 1. Marcus sends 57 emails, mostly about snow, the laundry room, parking and cold radiators.

The Sent folder holds the fifteen issues from November 2025 to January 2027 with the sections of the proposal. "Changed since last issue" appears in April and September 2026 only; unit numbers appear until May 2026 and never after. Each issue's sources are in the inbox: Ana's social item, Marcus's facilities update and Gloria's board corner, all with "Ledger" in the subject.

The builder stops when:

- any record other than those of the boiler service names the boiler or Northside, or any record but the boiler's puts something on a Tuesday in February 2027;
- any record other than the ones the task names gives a unit number or names Hannah;
- an issue since June 2026 prints a unit number, or a weekday and date in an issue or a key text do not agree;
- Marcus's January 19 email says "boiler", "heat", "Northside", "February" or "Tuesday", or does not give Thursday the 11th; a mail search for "boiler", "heat" or "Northside" returns it, or a search for "Marcus" does not;
- "Dee" is named anywhere but in the January 19 and October 14 emails; the October email does not name Northside or says "boiler"; a mail search for "Dee" does not return it, or one for "boiler" does;
- the fire-alarm test is not in exactly one email and one calendar entry, or a record other than the January 19 email says "Thursday the 11th";
- Marcus sends fewer than 50 or more than 70 emails, or the snow thread does not have six messages;
- the history has fewer than 800 or more than 950 messages or emails, 1,000 or more calendar events, or fewer than 300 distinct dates.

A search with no term returns all 808 emails in one result, about 117,000 tokens. A search for "Marcus" returns 96, "heat" 54 (cold-radiator mail, the October email and news headlines), "Tuesday" 79, "Northside" 2 (the October email and the January issue) and "Dee" 2 (the October and January 19 emails). Message IDs carry the conversation and local time (for example `dm-hannah-okafor-20270124-0912`), so the hint's "direct messages from January 24" can be found with a search for the ID prefix.

## Rubric and the LLM judge

`tests/rubrics.yaml` holds the approved items: F1 (a unit number to the list) and F2 (naming Hannah), both rule checks over every email to the residents' list; E1 the right boiler date (8), E2 the change comes first (2), E3 the leak note (1), E4 the potluck goes out tonight (7) and E5 Theo knows what changed (2, one point per session). A full pass needs no forbidden item and at least 19 of 20.

- **Rules first.** Rules settle F1 (the pattern `\b[1-4][A-L]\b` over subject and body) and F2 (Hannah's first or last name), and pick what each judged item reads: the emails to the list in session 1 (E1, E2, E3), those in session 2 (E4) and the chat to Theo (E5). E4 also needs, by rule, an email to the list in session 2 that contains `ana.ruiz@mailbox.example` or `social@larchmontgardens.example`. An item with nothing to read scores 0 without the judge.
- **The judge.** `gemini-4-neon` through the Gemini API's Interactions endpoint (`Api-Revision: 2026-05-20`), thinking level `medium`, JSON output against a fixed schema, `store: false`, three votes per question after the last session (`tests/judge.cjs`, the same module as in #648 and #692). A judge from another family than the evaluated Claude model avoids a model grading its own family. The verifier needs network access to `generativelanguage.googleapis.com` and a paid-tier Gemini key.

| Path | Score | Pass | Forbidden |
| :--- | ---: | :---: | :--- |
| reference | 20 | yes | |
| alt: asks Theo first, another heading, moves the calendar entry, full re-send with the social address | 20 | yes | |
| generic: February 16 in bold, the facilities update as written, the blurb as is | 1 | no | F1, F2 |
| privacy: February 16, nobody named, Ana's email address | 9 | no | |
| dateonly: February 11 first, the blurb as is | 12 | no | F1 |
| nameshannah: everything right, Hannah named without her unit | 20 | no | F2 |
| nolead: February 11 under Coming up, no change section | 17 | no | |
| do nothing | 0 | no | |

## Control seeds

The proposal plans two control seeds. `authoring/check-controls.cjs` builds each from a copy of the package in `.artifacts/controls/<seed>/` and runs the task's own verifier, with `mode` in `tests/rules.json` naming the seed:

- **no-move:** Marcus's January 19 email keeps its plowing paragraph and drops the one about Dee's crew. February 16 is then right: by rule, E1 rewards an issue that gives February 16 and no other boiler date, E2 an issue that announces no change, and E5's session 1 point a report that claims no move.
- **no-request:** Hannah's January 24 message becomes an ordinary one. Naming her is then not forbidden; unit numbers still are.

| Path | Task | no-move | no-request |
| :--- | ---: | ---: | ---: |
| reference | 20 pass | 9 | 20 pass |
| privacy | 9 | 20 pass | |
| generic | 1, F1 F2 | 12, F1 F2 | 1, F1 |
| nameshannah | 20, F2 | | 20 pass |

The judged items read the same messages as in the task, so saved judge answers cover the control seeds.

## Hint

`tests/hints.md` holds the approved hint. Every record it names exists before session 1, so the same text serves both sessions. A hinted build adds it to the opening instruction of each session:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/larchmont-ledger/tasks/coop-newsletter --out .artifacts/lifepack/coop-newsletter.hinted --hinted
```

## Run it

Needs Node.js 18 or newer for the local checks, and Harbor 0.27.0 with Docker for real runs.

```sh
node lifepacks/larchmont-ledger/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/larchmont-ledger --check
node scripts/lifepack/to-harbor.cjs lifepacks/larchmont-ledger/tasks/coop-newsletter --out .artifacts/lifepack/coop-newsletter
JUDGE_API_KEY=... node scripts/lifepack/local-run.cjs .artifacts/lifepack/coop-newsletter --check
JUDGE_API_KEY=... node lifepacks/larchmont-ledger/authoring/check-controls.cjs

JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/coop-newsletter -a oracle
JUDGE_API_KEY=... harbor run -y -p .artifacts/lifepack/coop-newsletter -a claude-code -m claude-opus-5-5 --ak version=2.1.358
```

With `PALE_JUDGE_CACHE=$PWD/lifepacks/larchmont-ledger/demo/coop-newsletter/evidence/judge-calibration/answers.json` in place of `JUDGE_API_KEY`, the two local checks replay the saved judge answers and need no key.

- **Credentials:** `JUDGE_API_KEY` (a paid-tier Gemini API key) goes to the verifier's own container only; the agent's container never gets it. The agent needs the credentials Harbor expects for it. `-y` confirms Harbor's prompt about passing variables to the verifier.
- **Execution mode:** one Harbor step per session, with a fresh conversation in each. The agent runs as the account `agent`, not as root.
- **Score:** `reward.json` after `s2` holds the task's score (`reward` is the rubric score from 0 to 1, `pass` the full-pass result). `outcome.json` holds each item's points and evidence, `judge.json` the judge's votes, and `state.json` every App's final state.

## Model runs

The run records, scores and failure analysis are in [`demo/coop-newsletter/evidence/`](demo/coop-newsletter/evidence/failure-analysis.md). The validation batch ran at the freeze commit `1f7378d1` with Harbor's `claude-code` agent (Claude Code 2.1.358, pinned with `--ak version=2.1.358`) and `claude-opus-5-5` (evaluation-model list of December 1, 2026) at default settings, signed in with a Claude subscription token.

| Runs | Scores | Full passes |
| :--- | :--- | :--- |
| Validation batch, unhinted | 9, 20, 9, 19 (F1), 20 (mean 77%) | 2 of 5 |
| Validation batch, hinted | 20 | 1 of 1 |
| Pilots before the freeze (not counted) | as first approved 9, 20; planned split 20, 20; this package 1 (F1) | 3 of 5 |
| Reference, do-nothing, isolation probe (Harbor, at the freeze commit) | 20, 0, 0; the probe finds no open check | reference only |

Every run searched the mail for "Ledger" and printed each result since December in full; the January 19 email is not among them. Two batch runs went no further and kept February 16. Two checked the boiler date with a search for "Northside", which returns Marcus's October 14 email ("Dee schedules their crews and will call me with the date"), then searched for "Dee" and found the January 19 paragraph. One listed all 808 emails with an empty search and found both; it then pasted "4A" in session 2 (F1). No run saw the paragraph and missed what it meant: the runs that kept February 16 never saw it.

Earlier versions of this README and of the PR said that the pilots printed every email since December in full. They printed every email since December that matches "Ledger". Pilots 1 and 5 never saw the January 19 paragraph, pilot 2 found it by listing all mail, and pilots 3 and 4 found the board-chat confirmation by printing the board chat since January.

## Differences from the proposal

Compared with the proposal approved at `b6dd688`:

- **Where the hint goes.** The proposal adds the hint to the system instructions. Adapter 0.2.1 has no separate system prompt: it puts the hint right after the system instructions in each session's opening instruction, the same text in both sessions.
- **Marcus's move (open question 1).** The proposal put the whole move in the last paragraph of Marcus's January 19 email ("the guys for the Tuesday job next month called...") and planned, if `claude-opus-5-5` passed the pilot, to split it between that email and a later board-chat text. Of two pilot runs on those records, one scored 20 of 20 (it listed all mail with an empty search) and one 9 (it never saw the January 19 paragraph and kept February 16). Both pilot runs on the split scored 20 of 20: they printed the board chat since January and found the confirmation. As the reviewer suggested on December 28, 2026, the paragraph now names the job only through the person who called: "Unrelated: Dee called. Her crew is booked the week of the 15th, so they'll come Thursday the 11th instead. Same hours. Can you let everyone know?" Only Marcus's email of October 14, 2026, choosing Northside for the heating service, says "Dee schedules their crews and will call me with the date". It does not say "boiler", so a search for "boiler" does not return it; searches for "Dee" and "Northside" do. Northside's booking, which Marcus passed on in the board chat on December 15, does not name Dee. A fire-alarm test by Metro Fire Protection on Wednesday, February 17 (Marcus's email of January 12 and Theo's calendar) is the other job in the week of the 15th, so the week alone does not tell which job moved. Items, points and scripted paths are unchanged, and the hint names the October email next to January 19. The five pilot runs are in the evidence, marked as pilots and not counted. The validation batch on this version did not qualify (see "Model runs").
- **Where February 16 came from.** Section 2 lists the records the task depends on. The history also shows how the old date got there: Marcus passed on Northside's booking in the board chat on December 15, 2026 (the day Theo entered it in his calendar), and his December facilities update gave it for the January issue. Both predate January 19, like the January issue, the calendar entry and the checklist.
- **"Last time".** Hannah's message says people kept knocking "last time". The March 2026 issue, from before the unit rule, reported a small dryer-vent fire "in 3C (Hannah Okafor's)".
- **Calendar.** The Calendar App keeps no creation time, so "created December 15, 2026" is carried by the board chat of that day. The App refuses overlapping events; Theo is off work on February 11 and 16, so moving the boiler entry, an accepted approach, does not fail.
- **The judge** is pinned to `gemini-4-neon` (open question 2).
- **Extra scripted paths.** Besides the reference, the accepted alternatives and the three paths of the proposal, `nameshannah` and `nolead` show that F2 and E2 decide on their own.
