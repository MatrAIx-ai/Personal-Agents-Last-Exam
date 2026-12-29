# Posterloft

A resettable conference hub seen from one attendee's account, covering what happens after papers are accepted: a program that gets revised, a personal agenda of starred posters and own presentations, the files each kind of paper owes, and who presents each paper in person. The conference publishes and changes things on its own schedule; the attendee has to keep a calendar, deadlines and promises in step with it.

Workflow and layout reference: the NeurIPS conference website (public schedule, paper pages, personal bookmarks, poster instructions). Posterloft is independently branded and synthetic. No logo, text, paper, person or data of the reference is used.

**Scope of this version (0.1.0): the five workflows over MCP, the four attendee pages (Schedule, Paper, My agenda, Author tasks) with their browser evidence and the layout comparison against the reference site, and the evaluation data for 2025-01-01 through 2026-12-31 with its coverage report.**

## What an agent can do

23 tools, all named `posterloft.<object>.<action>`: 15 reads and 8 writes. `tools.json` is generated from [`dev/contracts.cjs`](dev/contracts.cjs).

| Workflow | Tools | Rules the App enforces |
| :--- | :--- | :--- |
| Program | `conferences.list`, `program.search`, `program.changes`, `sessions.get`, `papers.get` | Read-only. Every answer carries the program revision. Times are returned in UTC and in the edition's local time, from the offset table in the seed. Earlier revisions stay readable (`revision`), and `program.changes` lists what moved between two of them. A withdrawn paper stays listed, without a slot. A revision that was never published returns `unknown_revision`. |
| Personal agenda | `agenda.get`, `agenda.star`, `agenda.unstar`, `agenda.acknowledge`, `agenda.export_ics`, `notices.list` | One entry for each presentation where the account is the presenter on record, and one for each session that is starred or holds a starred paper. A revision that moves an entry does not rewrite it silently: it is `moved`, with its earlier slot, until acknowledged. Refused with nothing written: `already_starred`, `not_starred`, `paper_withdrawn`, `too_many_stars` (500), `nothing_to_acknowledge`. |
| Author files | `author.papers`, `deliverables.list`, `deliverables.upload`, `deliverables.withdraw` | The edition's `files` rule for the paper's type says which of e-poster, thumbnail, slides and recorded talk are required, optional or not accepted; a paper whose presenter on record is registered as virtual gets the rule's virtual list. Any author and the presenter may upload until the slot's deadline. Refused: `not_author`, `not_accepted_for_type`, `invalid_file`, `too_large`, `duplicate_file`, `past_deadline`, `paper_withdrawn`, `nothing_on_file`, `too_many_versions` (20), `no_policy`. |
| Presenter and slot | `presenter.set`, `requests.list`, `requests.create`, `requests.withdraw` | Any author names the presenter, who must be registered in person, until the `presenter_change` cutoff; the note left with the change is kept. The presenter may ask the chairs to move a poster to another session until the `slot_change` cutoff. Refused: `not_author`, `presenter_not_registered`, `already_presenter`, `past_cutoff`, `paper_withdrawn`, `not_presenter`, `invalid_target`, `request_pending`, `too_many_requests` (50). |
| Policies and announcements | `policy.get`, `announcements.list` | A rule is read for an edition, a topic and a presentation type, in the version in force now, at `as_of`, or by number. A rule published for `all` applies to every type without one of its own. A topic without a rule returns `no_policy`. |

`account.get` shows who the account belongs to, and `activity.list` the receipt log. Every write returns `committed`, the new version and a `receipt_id` that `activity.list` shows.

**Files.** An upload is the file object another App returns: `filename`, `mime_type`, `base64`, `sha256` and optionally `media`, which is accepted and not kept. The App checks the bytes against the digest and the declared type (PDF for e-poster and slides, PNG or JPEG for a thumbnail, MP4 for a recorded talk, with the signature checks the platform runs on stored files) and against the edition's size limit, and keeps name, type, size and digest. It stores no bytes and reads no content.

**Calendar export.** `agenda.export_ics` returns one VCALENDAR with one VEVENT per entry, in the form `calendar.import_ics` accepts: UTC times, no property parameters, escaped text, folded lines. Grouping `session` gives one event per agenda entry; grouping `paper` gives one per own presentation, one per presentation of each starred paper and one per starred session. Within a grouping an entry keeps its UID and its SEQUENCE rises whenever its time, title or place changes or it leaves the agenda, so a later import updates the same Calendar event. With `since_revision`, entries that left while the program was at that revision or a later one are exported as CANCELLED. The export is a read: the SEQUENCE numbers come from a ledger in the account data (`calendar_entries`) that every agenda-changing write and event keeps.

**What cannot be undone.** A presenter cannot be changed after the cutoff and a file cannot be added, replaced or withdrawn after its deadline; there is no late path. An approved slot change stands. An acknowledged agenda change stays acknowledged.

**Permissions.** [`fixtures/policies.json`](fixtures/policies.json) follows the platform Apps: the default `scenario` profile is read-only and `sandbox` allows every tool. A Task supplies its own policy.

## The pages

Four pages for a person, served by the repository's Web Host from [`gui/`](gui/README.md). They call the same tools an agent calls, through the Host's bridge, and keep no state of their own: a reload, a direct visit or the back button shows what the hub holds now.

| Page | Address | What it shows and does |
| :--- | :--- | :--- |
| Schedule | `/program` | The whole edition with one column per day; one day (`?day=`) as a time grid with overlapping sessions side by side and a card per session listing its posters with board and presenter; filters by event type and room; search over the program; earlier revisions and what a revision changed; announcements. Star and unstar. |
| Paper | `/paper?id=` | One card with slot, board, title, authors and abstract; below it the presenter and registrations, the board rule and earlier slots. Star and unstar. An author's paper links to its tasks. |
| My agenda | `/agenda` | Own presentations and starred sessions by day, moved and withdrawn entries until acknowledged, calendar export by session or by paper with one download per calendar text, notices. |
| Author tasks | `/author` | The account's papers, presenter on record and its change, the file checklist with upload, replace and withdraw, slot-change requests, cutoffs. |

Every page offers the edition's local time and UTC, as the hub returns them; the browser's own time zone is never used. A control the current policy or a cutoff rules out is disabled and says why. A write from a page that is out of date is refused by the hub and the page says so; nothing is merged.

```sh
# From the repository root: prints the address to open; it carries the access token of this start
npm run web -- --app posterloft --registry apps/posterloft/registry.local.json --profile sandbox
```

## What the conference does

Chairs and the program office act through six Infra events ([`schemas/events.schema.json`](schemas/events.schema.json)). A Task chooses when an event happens. The App decides what it does to the records that exist at that moment.

| Event | Effect |
| :--- | :--- |
| `posterloft.program.revise` | Publishes the next revision: presentations move to a new session, board or talk time, and papers are withdrawn. Earlier slots are kept. The account's agenda is flagged and it gets a notice; a pending request for a moved presentation is closed as `superseded`. |
| `posterloft.deadline.move` | Changes one cutoff or upload deadline that has not passed, and posts an announcement naming the old and the new time. |
| `posterloft.policy.publish` | Adds a rule version, in force from its `effective_at`, and announces it. The earlier version stays readable. |
| `posterloft.announcement.publish` | Adds an announcement. |
| `posterloft.registration.update` | Changes a person's registration mode. A paper whose presenter is no longer in person is flagged `presenter_not_in_person`, and its checklist follows the presenter's mode: a virtual presenter gets the rule's virtual list. |
| `posterloft.chairs.review` | Decides every pending slot-change request of one edition in filing order: approved with the lowest free board of the session asked for, or declined with `filed_late`, `reason_not_supported` or `no_free_board`. Approved moves are published together as the next revision. Commits unchanged when nothing is pending. |

The five record events are rejected as `invalid_event`, with nothing written and the clock unchanged, for an unknown edition, session, presentation, paper or person, an `expected_revision` that is not the current one, a board that would hold two presentations once every move is applied, a board the session does not have, a move that changes nothing, a duplicate announcement ID or rule version, a list that is full (400 revisions, 2,000 announcements, 1,000 rule versions, 4,000 calendar-export entries), a deadline that has passed or a new time that is not after the event, or an `effective_at` earlier than the version it replaces. `chairs.review` is rejected for an unknown edition.

Time comes only from `ctx.virtual_now` and each event's `at`: the two cutoffs, each file deadline, whether a session is upcoming, live or past, and which rule version is in force.

## Run it

Node.js 18 or newer. The App has no dependencies.

```sh
# App-only: 128 business tests and a walk-through, no runtime needed
cd apps/posterloft
npm test
npm run example

# The evaluation data: every committed file equals a fresh build (about 20 seconds)
npm run evaluation:check

# From the repository root: real Core over MCP with the real Calendar and Files packages
npm run app:verify -- --app apps/posterloft --output .artifacts/posterloft.json
node --test apps/posterloft/tests/runtime.integration.cjs

# The pages: the Web Host and its bridge (no browser), then a real browser
node --test apps/posterloft/tests/web.test.cjs
npx playwright install chromium   # once; the repository pins Playwright
node apps/posterloft/tests/browser.cjs

# The browser evidence from that run: screenshots and the ordered index in evidence/gui/
node apps/posterloft/dev/build-gui-evidence.cjs
```

The browser run needs no network. Its fifth sequence starts the repository's real Calendar package on the same run and imports the files the My agenda page offers. How the reference pages were captured and the layout comparison measured is in [`evidence/layout/README.md`](evidence/layout/README.md).

`npm run contracts` regenerates `tools.json`, the seed and event schemas, the fixture policies and the contribution descriptor from `dev/contracts.cjs`; `npm run fixture` regenerates the smoke fixture; `npm run evaluation` regenerates the evaluation data; `npm run data-evidence` rewrites the data evidence under `evidence/data/` from it. Each has a `:check` form, or takes `--check`, that writes nothing and fails on a difference.

## Connections to other Apps

| App | Scope in this version | How |
| :--- | :--- | :--- |
| Calendar 1.3.0 | Used by the agenda workflow through separate Agent calls | The agent passes each text from `agenda.export_ics` to `calendar.import_ics`; a person downloads the same text from the My agenda page. `tests/browser.cjs` (sequence s5) carries a file from the page into the real Calendar package: one event with the export's UID, the same event updated after a revision, and a second paper in the same block refused as `calendar_overlap` with no second event. `tests/runtime.integration.cjs` imports an export into the real Calendar package, re-imports after a revision and checks the update, the cancellation, the unchanged repeat, `stale_event` and `calendar_overlap`. |
| Files 1.0.0 | Used by the author-files workflow through separate Agent calls | The agent reads a document with `files.read` and passes the returned `file` object to `deliverables.upload`. The same test compares the digest and size on both sides and checks that Files is unchanged. |
| Mail | Deferred | Nothing is published to Mail. A Task that wants a program-change email delivers it as its own `mail.deliver` event. |

No package dependency is declared and neither App is written to: the agent carries the text and the bytes.

## Data

Two sets of data, both synthetic.

`fixtures/minimal.json` is a smoke fixture written by [`dev/build-fixture.cjs`](dev/build-fixture.cjs): one invented edition (LEMMA 2026) with 40 papers in 8 sessions at program revision 2, on February 20, 2026. The tests and the browser run use it.

[`data/evaluation/`](data/evaluation/README.md) is the evaluation data for 2025-01-01 through 2026-12-31: three invented conference series with two editions each, 2,400 papers and 355 sessions, seen from five attendee accounts. Each edition opens with its accepted papers and a provisional program; every later record, from the announcements and the program revisions to each account's stars, uploads, presenter changes and slot requests, is written by this package's own tool and event handlers, called in time order by [`dev/generate-evaluation.cjs`](dev/generate-evaluation.cjs). Records fall in all 24 months; [`data/evaluation/coverage.md`](data/evaluation/coverage.md) counts them by month and source.

```sh
node dev/evaluation-seed.cjs henrik > seed.json              # an account at the end of the window
node dev/evaluation-seed.cjs henrik --binding > binding.json
node dev/generate-evaluation.cjs --as-of 2026-11-20T15:00:00Z --account dara > seed.json   # the same history, stopped at a time
```

A Task loads an account's seed, or part of one, or a conference of its own, through the same seed schema.

For the repository's real-data check, [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md) classifies the 17 record kinds of the seed as public or private and says what was read from the reference site: schedule facts from three public pages, and no record. Every record is labelled synthetic. The manifest, the labels and the check's report are next to it, and [`contribution/dataset.json`](contribution/dataset.json) declares the sources of both sets of data.

**What is sourced and what is generated.** Two real sources are pinned in [`data/evaluation/anchor/`](data/evaluation/anchor/README.md), each with where and when it was read and the facts taken from it.

| | What |
| :--- | :--- |
| Sourced, as facts only | From the reference's public pages for its December 2026 edition: the days with poster sessions, the start and end of each poster and oral block, how many sessions run at once in a block, the labels for kinds of session, which author uploads the poster instructions ask for or recommend, and the printed poster's size and orientation. From the IANA Time Zone Database, release 2026f: the UTC offsets of the six zones the editions are held in |
| Drafted by a language model, then frozen | The titles and abstracts of the 2,400 papers, from an invented topic list. The model ID, the prompt and the date are in [`data/evaluation/text/README.md`](data/evaluation/text/README.md) |
| Generated by script | Every conference, edition, room, session name, author, person, affiliation, registration, uploaded file, rule text, announcement and notice, and every account's history |

The program reference is used for one edition, `hearthside-2026`, whose poster and oral blocks lie on the transcribed grid. The smoke fixture uses neither source: LEMMA 2026 there is invented throughout, its grid included.

## Limits

- One attendee account per App instance.
- An evaluation account's seed has to fit in one `env.load_seed` request, which the runtime caps at 2 MiB. No account takes part in more than three editions for that reason; the largest seed is under 1.8 MB.
- The pages draw a placeholder for each poster from the paper's number, track and title. They do not display an uploaded file: the App keeps a file's name, type, size and digest, not its bytes.
- The pages are in English only.
- Slot-change requests move poster presentations only. A talk moves by a program revision.
- A revision moves presentations between existing sessions; a session's own time and room do not change.
- The chairs decide a request against the program as it stood when their review began, except for boards, which are given out in filing order. They apply fixed rules: a clash is supported when the program shows another presentation by the same presenter at an overlapping time, a travel reason when the stated arrival or departure rules out the current slot.
- `filed_late` cannot arise from this App's own tools and events, because a deadline can only move to a time after the event that moves it. It applies to a request that a seed carries from before.
- An agenda entry that was never changed has no ledger row; its export uses SEQUENCE 0 and the publication time of revision 1 as DTSTAMP.
- `since_revision` errs on the side of telling too much: an entry that left the agenda at that revision or later is exported as CANCELLED even if the caller already imported that cancellation, or never imported the entry. A repeated import is a no-op in Calendar; a cancellation for an event Calendar never had is recorded there as a cancelled event.
- A presentation keeps its last 50 earlier slots; a revision older than that is no longer readable for it.
- Notices and the receipt log hold 5,000 rows each. A write that would overflow the receipt log is refused (`log_full`); a conference event drops the oldest row instead.
