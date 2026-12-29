# Record kinds: Posterloft, mirroring the reference conference site

Written by `node dev/build-data-evidence.cjs` from the delivered files (do not edit by hand). The manifest is [`real-data.json`](real-data.json), the labels are [`labels.json`](labels.json), and the check's output is [`real-data-report.md`](real-data-report.md) with [`real-data-report.html`](real-data-report.html).

Collected: 2026-12-15, three public pages of the reference site's December 2026 edition, read for facts; no record was taken. Seed: the five account seeds that `dev/evaluation-seed.cjs` assembles from `data/evaluation/`; the check counts on [`evaluation-records.json`](evaluation-records.json), which holds each of their records once.
Window: 2025-01-01 to 2026-12-31. Counting timezone: `Etc/UTC`.

**No record is real.** The approved scope takes schedule facts from the reference and generates every record. That was stated on the pull request before plan approval: sourced, as facts only, are the days, the start and end of each poster and oral block, the session-type labels, the number of parallel rooms in a block, and which uploads the instructions call required or recommended; generated are every paper, title, author, abstract, poster file, person and conference name. All 16,257 records are labelled `synthetic`. The check's real share is therefore 0% for each of the 9 public kinds, and it lists that under its review notes.

| Record kind | What it is | Public? | Time-sensitive? | Source IDs | Collected locally | In the view | Real / mixed / filled / synthetic | Reason it is synthetic |
| --- | --- | --- | --- | --- | ---: | ---: | --- | --- |
| `editions` | A conference edition: name, place, time zone with its UTC offsets, days, cutoffs | yes | no | `reference-program` | 0 | 6 | 0 / 0 / 0 / 6 | Invented conference; its utc_offsets are the IANA table of its zone. 1 of them carries a fact of the reference program (below) |
| `rooms` | A room or hall of an edition | yes | no | `reference-program` | 0 | 95 | 0 / 0 / 0 / 95 | Invented room |
| `sessions` | A session of the program: kind, title, room, start, end, boards | yes | no | `reference-program` | 0 | 355 | 0 / 0 / 0 / 355 | Invented session. 12 of them carry a fact of the reference program (below) |
| `people` | An author or attendee as the program shows them: name and affiliation | yes | no | `reference-program` | 0 | 3,413 | 0 / 0 / 0 / 3,413 | Invented person and affiliation |
| `registrations` | Who is registered for an edition and whether in person or virtual | no | no |  |  | 4,794 | 0 / 0 / 0 / 4,794 | Who registered and how is the conference's own record; the reference publishes no attendee list |
| `papers` | An accepted paper: number, title, abstract, track, type, authors, presenter, status | yes | no | `reference-program` | 0 | 2,400 | 0 / 0 / 0 / 2,400 | Invented paper; title and abstract drafted by a language model from an invented topic list |
| `presentations` | A paper's slot: format, session, board, start, end, and every earlier slot | yes | no | `reference-program` | 0 | 2,763 | 0 / 0 / 0 / 2,763 | Invented slot of an invented paper |
| `policies` | A version of a presenter rule: boards, files, presenters, slot changes | yes | no | `reference-program` | 0 | 72 | 0 / 0 / 0 / 72 | Invented rule version. 7 of them carry a fact of the reference program (below) |
| `revisions` | A published revision of an edition's program, with its moves and withdrawals | yes | no | `reference-program` | 0 | 27 | 0 / 0 / 0 / 27 | Invented program revision |
| `announcements` | A notice the conference posts for everyone | yes | no | `reference-program` | 0 | 130 | 0 / 0 / 0 / 130 | Invented announcement |
| `stars` | A paper or session the account starred | no | no |  |  | 448 | 0 / 0 / 0 / 448 | The account's own agenda |
| `acknowledged` | A program revision the account has acknowledged | no | no |  |  | 13 | 0 / 0 / 0 / 13 | The account's own agenda |
| `deliverables` | A file slot of one of the account's papers, with its uploaded versions | no | no |  |  | 42 | 0 / 0 / 0 / 42 | The author's own uploads; stand-in files of under 200 bytes |
| `requests` | A slot-change request and its decision | no | no |  |  | 9 | 0 / 0 / 0 / 9 | The author's own request to the chairs |
| `calendar_entries` | An entry of the account's exported agenda, by UID | no | no |  |  | 911 | 0 / 0 / 0 / 911 | The account's own calendar export |
| `notices` | A notice the hub shows the account | no | no |  |  | 122 | 0 / 0 / 0 / 122 | Addressed to one account |
| `activity` | A receipt of something the account or the conference did | no | no |  |  | 657 | 0 / 0 / 0 / 657 | The account's own receipt log |

Public here means that the reference publishes this kind of record on pages anyone can open: the program and what it says about papers, people, rooms, rules and notices. The 9 public kinds hold 9,261 records, the 8 private kinds 6,996.

## What comes from the reference, and where

Three pages were read on 2026-12-15 (UTC) in a browser that was not signed in: the schedule, the page of one day, and the poster instructions. Their addresses and retrieval times are in [`../../data/evaluation/anchor/reference-program.json`](../../data/evaluation/anchor/reference-program.json), with the facts transcribed from them. Those pages show sessions, rooms, papers and authors; none of that was stored. The facts are used in one edition, `hearthside-2026`:

- its record in `editions`: the three poster days;
- 12 records in `sessions`, its poster and oral sessions: start and end;
- 7 records in `policies`, the first version of its board and file rules: the printed poster sizes and the standing of each upload.

These 20 records are still labelled `synthetic`, with the borrowed fact named in the label's reason. The conference, the session names, the rooms and the rule texts around those facts are invented, so calling the records `mixed` would overstate them. Every edition's `utc_offsets` is the IANA Time Zone Database's table for its zone (release 2026f, source `iana-tzdb`).

Local collection, for each public kind: 0 records; 3 pages; 6 saved files, the page text and the link list of each page, 208,115 bytes in all; collection date 2026-12-15; SHA-256 of the sorted file list with sizes `d7cccdeec9ecfd77f4a27072e1839105565e44216dc7cd6333ac0e577e0e186e`. The saved files stay on the contributor's machine. `collect_stats.py` was not used: it counts parsed records, and there are none.

No kind is marked time-sensitive: the program of an invented conference has no current price or availability to go stale. No kind declares `public_fields` or `identifying_fields`: no published value and no private value was collected. `people` declares its `name` field as invented. Titles and abstracts were drafted by a language model from an invented topic list ([`../../data/evaluation/text/README.md`](../../data/evaluation/text/README.md)), not rewritten from any source, so no text policy applies and none is declared.

How the view was chosen: it was not. It holds every record of `data/evaluation/` once. An account's seed holds the conference data of the two or three editions the account takes part in, so the five seeds together hold a conference record up to three times; the view holds it once, and its counts are the ones in [`../../data/evaluation/coverage.md`](../../data/evaluation/coverage.md). The stored records are unchanged. Eight kinds have no ID of their own in the seed schema, or one that starts again in every account (`registrations`, `revisions`, `stars`, `acknowledged`, `deliverables`, `requests`, `notices`, `activity`); there the view puts a `record_id` in front of the record so that each has one label. `node dev/build-data-evidence.cjs --check` rebuilds the view, the labels, the manifest and this file from the delivered files and compares them byte for byte.

The product's own count for the same query: not captured. The pages were read for the grid and the instructions, and counts of posters in a session were deliberately not stored. No kind is declared a catalogue.

Advisory notes and exceptions: every public kind is below the default 80% real share, in every month, because the approved scope generates every record. The clock of the view is the end of the window, 2026-12-31T23:59:59Z; a Task sets its own. Left for a reviewer: whether a small sample of real program records would be wanted on top of the approved scope. That would be new delivery work to agree first; nothing of the kind is in this version. The smoke fixture `fixtures/minimal.json` is not evaluation data and is not in this manifest: its 48 records are invented by `dev/build-fixture.cjs`. The full-window coverage report and the history-loading record are separate: [`../../data/evaluation/coverage.md`](../../data/evaluation/coverage.md) and [`../history-loading.json`](../history-loading.json).

## Running the check

The check is the repository's own, added to `main` after this branch was cut. From a checkout of `main` that holds `apps/posterloft`:

```sh
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/posterloft --html apps/posterloft/evidence/data/real-data-report.html > apps/posterloft/evidence/data/real-data-report.md
```
