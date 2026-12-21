# Anchor: what is taken from real sources, and what is invented

Two files hold everything in this package that was observed and not made up. Each names its source, when it was read, and the facts taken from it.

| File | Source | Facts taken | Where they are used |
| :--- | :--- | :--- | :--- |
| `reference-program.json` | Public pages of the reference conference site for its December 2026 edition: the schedule, one day's page and the poster instructions. Read in a browser, not signed in, and transcribed by hand. | The three days that have poster sessions; the start and end of each poster and oral block; how many sessions run at the same time in a block; the labels the schedule uses for kinds of session; which author uploads the poster instructions ask for or recommend, and when; the size and orientation of a printed poster; that an author may move a poster to another session and not to another board. | `hearthside-2026` in the evaluation data: its poster and oral sessions lie on this grid, and its opening rules carry these sizes and upload standings. The shape of the rules about files and slot changes in general. |
| `time-zones.json` | The IANA Time Zone Database, release 2026f, which is in the public domain. Read from the operating system's copy with Python's `zoneinfo`. | For the six zones the editions are held in, every change of UTC offset from 2024-07-01 to 2027-07-01, to the minute. | The `utc_offsets` of every edition in the evaluation data. The generator works out every local time from these tables and from nothing else. |

Everything else is generated: every conference, edition, room, session name, paper, title, abstract, author, person, affiliation, registration, uploaded file, rule text, announcement and notice. In `hearthside-2026` that includes the tutorials, the consortium and the workshops on the day before and the day after the three anchored days, and every rule version after the first. The other five editions use nothing of the program reference; their grids are invented.

The smoke fixture, `fixtures/minimal.json`, uses neither file: LEMMA 2026 there is invented throughout, its grid and its offset table included.

Nothing of the reference's own content is stored: no title, abstract, author, speaker, room name, image or page text. The pictures of reference pages under `evidence/gui/reference/` are first-screen captures for the layout comparison, with their own record of address and capture time; they are not data. Whether transcribing these facts is acceptable to the site is recorded as a question for human review in `reference-program.json` (`terms.for_review`) and in the dataset manifest, where the source is marked `review_required`.

`tests/suite-anchor.cjs` checks that both files are well formed. `tests/suite-evaluation.cjs` checks the use: the poster and oral blocks of `hearthside-2026` equal the transcription, its opening rules carry the transcribed sizes and standings, and every edition's offsets equal its zone's table and the zone data built into Node.
