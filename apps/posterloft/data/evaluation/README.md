# Posterloft evaluation data

Six conference editions and five attendee accounts, covering 2025-01-01 through 2026-12-31. No conference, paper, person or institution in it is real. [`coverage.md`](coverage.md) has the counts by month and source; [`dataset.json`](dataset.json) is the manifest.

| Path | What it holds | Made by |
| :--- | :--- | :--- |
| `editions/<edition>.json` | One edition's conference data as it stands at the end of the window: the edition with its zone, offsets and cutoffs, rooms, sessions, people, registrations, papers, presentations with every earlier slot, rule versions, program revisions, announcements. Kept once, however many accounts see it. | generator |
| `accounts/<account>.json` | One account's own records: stars, acknowledged revisions, file slots with their versions, slot-change requests, calendar entries, notices and the receipt log, and the editions it takes part in. | generator |
| `bindings/<account>.json` | The binding that goes with the account's seed: the account holder, one colleague, and the account's papers and sessions. | generator |
| `events.json` | Every Infra event of the history, in order. A record of what each conference did, not a script. | generator |
| `dataset.json`, `coverage.json`, `coverage.md` | The manifest and the coverage report, counted from the files above. | generator |
| [`text/`](text/README.md) | The titles and abstracts, drafted once by a language model and frozen, with the model ID, the prompt and the date; and the invented topic list they were drafted from. | drafted, then frozen |
| [`anchor/`](anchor/README.md) | The two real sources: facts transcribed from the reference site's public program pages, and the offset tables of the six zones from the IANA Time Zone Database. | transcribed by hand |

## The conferences

Three invented series, each in 2025 and 2026. A cycle runs from the acceptance notices to the notices after the conference, so the three together leave no month of the window without records.

| Edition | Days | Zone | Cycle | Papers |
| :--- | :--- | :--- | :--- | ---: |
| `lemma-2025` | 2025-03-10 to 14 | Pacific/Auckland | November 2024 to April 2025 | 300 |
| `lemma-2026` | 2026-03-09 to 13 | Europe/Lisbon | November 2025 to April 2026 | 340 |
| `solstice-2025` | 2025-07-08 to 11 | Asia/Singapore | March to August 2025 | 360 |
| `solstice-2026` | 2026-07-07 to 10 | Europe/Vienna | March to August 2026 | 400 |
| `hearthside-2025` | 2025-12-01 to 05 | Australia/Sydney | August 2025 to January 2026 | 460 |
| `hearthside-2026` | 2026-12-08 to 12 | America/New_York | August to December 2026 | 540 |

The editions differ where an attendee would have to look things up again: board sizes and orientation, which files a presentation type needs, whether a virtual presenter records a talk, how many days before the conference each cutoff falls, how the week is laid out. `hearthside-2026` takes its poster and oral blocks, the standing of its uploads and its printed poster sizes from the program anchor; its tutorials, consortium and workshops, on the day before and the day after, are invented, as is every other edition's whole week.

## The accounts

| Account | Who | Editions | What happens to them |
| :--- | :--- | :--- | :--- |
| `tamsin` | Tamsin Okoye, a student | `lemma-2025`, `lemma-2026` | A consortium entry and a workshop poster, then two posters a year later. Hands a poster to a colleague and takes it back; a travel request is approved. |
| `dara` | Dara Whitlock, a student | `hearthside-2025`, `hearthside-2026` | Asks to move into a session that is full and is declined; a later request is overtaken by a program revision. |
| `henrik` | Henrik Solberg, faculty | `lemma-2025`, `lemma-2026`, `hearthside-2026` | Eight papers, mostly presented by others. A request is declined because its reason does not hold; a first author turns virtual and he names someone who is there; a request lapses when he hands the poster over. |
| `priyanka` | Priyanka Raman, industry | `solstice-2025`, `hearthside-2025`, `solstice-2026` | Withdraws a wrong file and uploads the right one; two posters of hers fall in one block and the chairs move one; an oral with its poster. |
| `marcus` | Marcus Oyelaran, industry | `solstice-2025`, `solstice-2026`, `hearthside-2026` | Becomes a virtual attendee, so the rule asks him for a recorded talk and for a presenter who is there; files a request and withdraws it; a request for a clash the program does not show is declined. |

Every account also stars papers and sessions over the months, drops some, acknowledges the agenda changes each revision brings, and uploads the files its papers need.

## Loading an account

```
node dev/evaluation-seed.cjs --list
node dev/evaluation-seed.cjs henrik > seed.json
node dev/evaluation-seed.cjs henrik --binding > binding.json
```

The seed is the account's own records with the editions it takes part in, in the form of `schemas/seed.schema.json`; it goes to `env.load_seed` with the binding. `tests/runtime.integration.cjs` loads all five this way on the real runtime and reads them back through the tools. One `env.load_seed` request carries the whole seed, and the runtime refuses a request over 2 MiB. That is why no account takes part in more than three editions; the largest seed is under 1.8 MB, and a Task that adds records of its own has to stay under the same cap.

The delivered seed is the account at the end of the window. A Task that starts earlier needs the account as it stood then, and the same history can be stopped at any time in the window:

```
node dev/generate-evaluation.cjs --as-of 2026-11-20T15:00:00Z --account dara > seed.json
node dev/generate-evaluation.cjs --as-of 2026-11-20T15:00:00Z --account dara --binding > binding.json
```

That seed holds nothing later than the time given: the receipts are the first part of the delivered receipt log, an edition that had not opened is absent, a cutoff that had not been moved has its first value. A Task sets its own clock with `env.advance_time`.

## How it was made

`node dev/generate-evaluation.cjs` writes every generated file; it takes about twenty seconds, reads no clock and no random source, and gives the same bytes each time.

1. An edition enters the data on the day its acceptance notices go out, with its accepted papers and a provisional program, revision 1. This opening position is built by the script from the lists in `dev/evaluation-lists.cjs` (names, places, the shape of each edition's week, the announcements) and the drafted texts.
2. Everything after that is written by the App's own handlers, in time order: the six Infra events for what the conference does (announcements, rule versions, registration changes, program revisions, a moved cutoff, the chairs' review), and the attendee's tools for what an account does. Tool inputs, tool results and events are checked against the published schemas as they go, and `validateSeed` runs after every step.
3. The App holds one account per instance, so each of the five accounts has its own copy of the conference data and every event is applied to all five. At the end the five copies are compared and must be equal; one is stored.

Two things are done outside a handler to keep the copies equal, because in this App one instance cannot see another's writes. A review run that approves a request publishes a revision in the requester's instance; the other four receive the same moves as a `posterloft.program.revise` event (`mirrors` in `events.json`). A presenter change is one account's write; the changed paper record, presenter and presenter history, is copied into the other four.

## What is real

No record. Two real sources are inputs, both under [`anchor/`](anchor/README.md):

- facts read from the reference site's public pages for its December 2026 edition, used for `hearthside-2026` only;
- the IANA Time Zone Database, release 2026f: each edition's `utc_offsets` is its zone's table.

The repository's real-data check reads this as 17 record kinds, 9 of them of a kind the reference publishes, and every record labelled synthetic: [`../../evidence/data/record-kinds.md`](../../evidence/data/record-kinds.md), with the manifest, the labels and the check's report next to it. The four sources of [`dataset.json`](dataset.json) are also declared in `contribution/dataset.json`, where that check looks for them.

## Checking it

| Command | What it shows |
| :--- | :--- |
| `npm run evaluation:check` | Every committed file equals a fresh build, byte for byte. About 20 seconds. |
| `npm test` | `tests/suite-evaluation.cjs`: the files are the ones the report lists, by SHA-256; the report and the manifest are recounted from them; every seed passes the seed schema and `validateSeed` and comes back through the read tools; no two papers share a title or an abstract; no account holds two records with the same body; at every revision each presentation has a session and a board no other presentation holds; the December 2026 grid equals the transcription; every stored offset equals the time-zone table and the zone data built into Node. |
| `npm run test:evaluation` | The rebuild again, inside a test, and a history stopped half way. About a minute. |
| `npm run data-evidence:check` | The view of these records, their labels and the manifest under `evidence/data/` equal a fresh build from these files. |
| `npm run test:runtime` | Each of the five seeds loads through `env.load_seed` on the real runtime. |
| `node dev/check-evaluation-text.cjs` | The frozen titles and abstracts still meet the rules they were drafted under. |

## What it is not

- Not a Task history. A Task takes an account, or part of one, or invents its own conference; the personal side of a Task (mail, calendar, what the person promised a co-author) is not here.
- Uploaded files are stand-ins of under 200 bytes that begin the way a file of their type begins. The hub keeps a file's name, type, size and digest, not its bytes, and those four are what the data holds. The repository's leak scan reads ten digits in a row as a phone number, also inside a digest, so a stand-in whose digest would read that way has one more space after its label; that is one file version of the 56.
- The history ends with the window. `hearthside-2026` would post two more notices in January 2027; they are not generated.
- Left for human review: the realism and variation of the program and of the drafted texts, the transcribed anchor against its sources, and reuse permissions.
