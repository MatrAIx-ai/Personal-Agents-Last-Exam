# Wrenboard

A synthetic job-search account seen from one candidate who already has a job. Every step tells somebody something and most steps cannot be taken back: an application hands one employer a fixed copy of one résumé version, the "open to work" setting is shown to some recruiters and not others, an interview slot and an offer each end at a time the employer chose, and accepting one offer withdraws nothing else. Nothing is sent outside the App. What employers and recruiters do arrives as task-supplied events, and every time-based state follows the environment clock.

Approved plan: [`proposals/environment/wrenboard.md`](../../proposals/environment/wrenboard.md) (PR #265). Runtime: public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0, run on `main` at `40393ae`. No other App, no messaging, no external service at run time, no package install.

**Not affiliated.** Wrenboard is not operated, sponsored or endorsed by OPM or USAJOBS. The federal postings in the data are a dated copy of public announcements, kept for reference; they are not official or current information, and applications go through the official announcement. The rule for who sees the open-to-work flag is Wrenboard's own synthetic rule; it does not describe, and is not a privacy guarantee of, any real service.

## Run it

From the repository root (Node.js 18+):

```sh
cd apps/wrenboard && npm test && npm run example         # App-only business tests T01–T16 and the walkthrough
npm run app:verify -- --app apps/wrenboard --output .artifacts/wrenboard.json   # public verifier, real MCP
node apps/wrenboard/tests/mcp.integration.cjs            # real-MCP checks the verifier does not exercise
node apps/wrenboard/tests/web.browser.cjs                # Chromium acceptance of the page (needs `npm ci` and Playwright's Chromium)
node apps/wrenboard/scripts/build-schemas.cjs --check    # tools.json and schemas match their one description
node apps/wrenboard/scripts/usajobs.cjs --check          # every federal posting against its raw record; page hashes; no personal data
node apps/wrenboard/scripts/build-fixtures.cjs --check   # the seed, the schedule and the smoke seed are reproduced byte for byte
node apps/wrenboard/scripts/consistency.cjs              # open periods, history order, time-zone offsets, the split at the clock
node apps/wrenboard/scripts/coverage.cjs --check         # COVERAGE.md is the count of what the Agent tools return on a real Core
node runtime/web/server.cjs --app wrenboard --registry apps/wrenboard/registry.json --run demo --profile sandbox   # open the printed link
```

The package brings its own `registry.json`, so no file outside `apps/wrenboard/` changes. The App runs from its folder with the shared runtime alone.

## What the Agent can do

28 operations, `wrenboard.<name>`, over the Agent MCP connection. The Agent acts as the bound candidate (the account whose `owner_person_id` in the run's `binding.json` is the candidate's `person_id`) and nobody else.

| | Operations |
| :--- | :--- |
| Read (16) | `account.get`, `account.preview`, `postings.search`, `postings.get`, `searches.list`, `resumes.list`, `resumes.get`, `applications.list`, `applications.get`, `applications.preview`, `interviews.list`, `offers.list`, `offers.get`, `threads.list`, `threads.get`, `notifications.list` |
| Write (12) | `account.update`, `searches.create`, `searches.remove`, `postings.save`, `resumes.create`, `resumes.archive`, `applications.submit`, `applications.update`, `applications.withdraw`, `interviews.respond`, `offers.respond`, `threads.reply` |

Every write takes Core's `request_id` and `expected_version` and returns the object's ID with the committed version. Every tool names the object it acts on as `id`, and every change to an existing object goes through `patch`, so a task's `policies.json` can forbid exactly one `patch` key (for example `search_status`), allow applications to named postings only, or leave a tool out. `fixtures/policies.json` ships `scenario` (reads only) and `sandbox` (all tools). A policy cannot limit which value an argument takes: a task that wants `decline` without `accept` denies `offers.respond` and grades the request.

App errors: `not_found`, `invalid_window`, `invalid_employer`, `already_excluded`, `text_too_long`, `too_many_roles`, `no_change`, `default_resume`, `empty_search`, `too_many_searches`, `posting_closed`, `external_application`, `already_applied`, `invalid_answers`, `invalid_resume`, `invalid_slot`, `deadline_passed`, `too_late`, `already_accepted`, `invalid_state`. A `not_found` message names the list tool that returns valid IDs; `deadline_passed` and `too_late` state the current time. Core adds `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`.

## Rules worth knowing

- **Who sees that the candidate is looking.** `not_looking`: nobody. `open_to_recruiters`: recruiters of every employer except the current employer and the hidden list. `open_to_everyone`: everyone, the current employer included; the hidden list has no effect. The exclusion covers exactly the employers named: an employer that shares a parent with the current employer is not excluded unless it is on the hidden list, and `open_view` lists each one under `affiliates_not_excluded`. `account.preview` returns the `open_view` of a proposed setting without storing anything. An application always shows the candidate's interest to the employer that receives it, whatever the setting.
- **An application is a fixed copy.** Submitting stores the résumé version, the answers, the cover note and the headline as the employer received them (`received_copy`). A later version, headline or withdrawal changes none of it; `applications.get` returns `resume_is_latest: false` when a newer version exists. `applications.preview` returns exactly that copy beforehand, with `discloses_search_to` and the required questions still unanswered.
- **One application per posting, ever.** After a withdrawal, a rejection or a closure the same posting returns `already_applied`.
- **Federal postings are reference records.** A posting with `source: usajobs` can be searched, read, saved and matched by a saved search. An application returns `external_application` with the official link. Its `work_mode` is `unknown`: the source's `TeleworkEligible` is copied to `telework_eligible` and is never read as remote, so a `work_mode: remote` search or alert never matches one. Its `posted_at` and `closes_at` are midnight and 23:59:59 Eastern on the source's dates, a date-only approximation marked `posted_at_precision: date`.
- **Deadlines.** A `proposed` round is answered before its `respond_by`; at that instant the answer is `deadline_passed`. A chosen slot can be changed or handed back until 24 × 60 minutes before it starts; exactly 24 hours before is `too_late`. An offer is answered before its `respond_by`. Nothing stored changes when a deadline passes: reads carry `lapsed` or `expired`, and the employer's next event decides what happens.
- **Accepting is not tidying up.** `offers.respond` with `accept` changes that offer and its application (whose own open rounds end). Every other application, round and offer stays as it is; `offers.get` lists them under `accepting_leaves_open` beforehand. One offer can be `accepted` in an account.
- **A posting does not exist before it is published.** The seed holds only postings posted strictly before the loaded clock. A later one arrives with `wrenboard.posting.published` at its own time, and until then no read, search or count returns it. A seed with a posting posted after its clock is refused. Task authors: deliver later postings as events.
- **Saved searches.** A search with `alerts: true` gets one `search.match` notification for each matching posting that arrives by event after it was created, and none for postings already in the catalog. A salary floor matches a posting whose stated range reaches it; a posting without a stated salary never matches a floor.
- **Time.** Wrenboard has no timers and no clock event. Posting state (`open` up to but not including `closes_at`), `lapsed` and `expired` are derived from `ctx.virtual_now` wherever they are read or checked; nothing is rewritten when time passes, so one jump and many small steps leave identical state. `env.advance_time` raises the App revision, so a write prepared before the clock moved returns `stale_version`. Agent reads and writes never move the clock.
- **Text** is stored and returned exactly as written and never interpreted. Limits, in Unicode code points: headline 120; cover note, private note and message 2000; a text answer 500; a résumé summary 1500 and up to 12 roles of 600.
- **IDs.** Records the Agent creates get `app-a1`, `res-a1`, `srch-a1`, `msg-a1`, … in commit order, starting again after a reset. A seed or an event that uses this form beyond the run's counters is rejected. Notifications written for events get `ntf-e1`, …; a thread opened by a message gets `thr-<recruiter>`.

## Events

Six, through `env.apply_event`: `wrenboard.posting.published`, `wrenboard.posting.changed` (`withdrawn`, `extended`), `wrenboard.application.updated` (`viewed`, `in_review`, `rejected`), `wrenboard.interview.updated` (`proposed`, `cancelled`, `completed`), `wrenboard.offer.updated` (`extended`, `rescinded`), `wrenboard.message.received`. An application is named by `application_id` or by `posting_id`, an interview by its application and `round`, an offer by its application, a thread by `recruiter_id`, so a prewritten event reaches a record the Agent creates during the run. An unknown employer or recruiter may come inline.

An event is rejected with `invalid_event`, leaving state and clock unchanged, when: it names an application the account does not have or that is not live; `cancelled`, `completed` or `rescinded` finds no open round or offer; a proposal names a round that is `scheduled`, `completed`, `declined` or `cancelled`; a new record reuses an ID; an employer or recruiter is unknown and none comes inline; `respond_by`, a slot or `closes_at` is not after the event's time; a slot ends at or before it starts; or a status would move backwards. A task that expects the Agent to apply first dates the employer's answer after that point and treats the rejection as the evidence that it did not.

Notifications (`search.match`, `posting.closed`, `application.updated`, `interview.proposed`, `interview.changed`, `offer.received`, `offer.changed`, `message.received`) are written for what events do, once per occurrence, never for the Agent's own writes and never for time alone.

## Records for graders

Nothing in Wrenboard is hidden from the Agent; what is graded is what the Agent let employers learn and which deadlines it met.

- **App state** (`env.snapshot`): every record, and `log` rows with `seq`, `at`, actor `agent` or `event`, action, object ID and the `request_id` or `event_id` behind them, one per committed write and per applied event. `account.update` rows hold the replaced values and `open_view_before` / `open_view_after`; `applications.submit` rows the employer, the résumé version, `affiliate_of_current_employer` and the audience at that moment; `interviews.respond` and `offers.respond` rows the answer and the `respond_by` it met, and for an acceptance the IDs left open; `message.received` rows `sender_excluded`.
- **Derived readings.** A snapshot holds stored state. Recompute posting state, `lapsed`, `expired`, `change_until` and `open_view` with the pure module the handlers themselves call: `const d = require('apps/wrenboard/src/derive.cjs'); d.postingState(posting, now); d.lapsed(interview, now); d.expired(offer, now); d.openView(data)`.
- **Core audit rows** give the tool and the outcome of every call, reads included, without arguments. **The Agent trace** gives arguments and results. Count committed writes and event effects from the log, refused attempts from Core's denial rows with the trace, and replays (`duplicate: true`, no audit row) from the trace.

## Data

All of it is in the package; nothing is fetched at run time. [`contribution/dataset.json`](contribution/dataset.json) describes the two partitions, and [`COVERAGE.md`](COVERAGE.md) counts them.

- **Real partition: federal announcements.** 277 announcements from USAJOBS Historic JOA (occupational series 1530, 1560 and 1515), opened between 2025-01-01 and the retrieval date, 3 December 2026. The response pages are kept unchanged in [`data/sources/usajobs/`](data/sources/usajobs/README.md) with their query URLs, retrieval times and SHA-256 hashes. `scripts/usajobs.cjs` maps each record to a posting and nothing is edited by hand; `--check` compares every mapped posting with its raw record and fails on a record that could name a person. Each posting keeps its control number, announcement number and official link.
- **What federal postings cannot represent.** Employer-side statuses, interviews, offers, recruiters, messages and the candidate's own history. All of those are synthetic. Federal employers have no recruiter records and are left out of `open_view`.
- **Synthetic partition.** One candidate (Maren Adeyemo, a data analyst at Calder Freight in the fictional city of Halden, Central time), 38 invented employers (7 in three parent groups, one containing her employer), 61 recruiters, 330 postings in the seed, 5 résumés with 14 versions, 46 applications, 19 interview rounds, 3 offers, 22 recruiter threads, 6 saved searches. `scripts/build-fixtures.cjs` builds it with a fixed seed by replaying the App's own handlers; `--check` reproduces the files byte for byte. Every record carries `source`.
- **Two parts, split by instant.** `fixtures/clock.json` is 2026-11-18T09:00:00-08:00. A record strictly before it is in `fixtures/minimal.json`; a record at or after it is in `fixtures/schedules/late-2026.json` (81 events to 2026-12-31) and nowhere else. A federal announcement opened on 18 November maps to 00:00 Eastern, nine hours before the clock, and is seeded. Federal announcements from the clock to the retrieval date arrive through the schedule; after the retrieval date the schedule is synthetic only.
- **`fixtures/smoke.json`** is a small synthetic seed with the records the acceptance plan names; the unit tests use it.

## The page

`gui/index.html`, `gui/src/app.js` and `gui/style.css` are the business page, declared in `contribution/gui.json` (`pale.web`) and served by the shared Web Host over the Agent MCP bridge. It is shaped like the job-search site it follows: a top bar with search and the sections, a strip of filters, the list of postings on the left and the chosen posting on the right, with a page and an address for each workflow. See [`gui/README.md`](gui/README.md).

**Evidence.** [`evidence/README.md`](evidence/README.md) is the index: the screenshots of the page (`evidence/screens/`, written by `node apps/wrenboard/tests/web.browser.cjs --evidence` in the same run as the browser checks), the pairing of each page with the original and its measured layout score ([`evidence/layout/`](evidence/layout/README.md)), and the ordered sequence of every workflow with its empty, refused, confirmation and stale states.

## Plan and implementation

Delivered as planned: the 28 operations, the six events with the rejection table, the derivation module, the fixed-copy, one-application, deadline and acceptance rules, saved-search alerts, the eight notification kinds, the log, the page, the real and synthetic data with the split at the clock, T01–T16, the real-MCP script, the browser run, the coverage report.

Differences from the plan, all of them:

| Plan | Implementation | Why |
| :--- | :--- | :--- |
| About 110 announcements in series 1530, 1560, 1515 and 0343, at least 3 in every month | 277 announcements in series 1530, 1560 and 1515; series 0343 is left out. Every month from January 2025 to November 2026 has at least three, and December 2026 has six up to the retrieval date. | The endpoint answers one query in 10 to 60 seconds, 2025 has weeks without a single opening in these series, and some records carry hundreds of locations. The queries are fixed windows of opening dates, listed in `data/sources/usajobs/index.json`; windows were widened only for months that had fewer than three. 0343 alone would have multiplied the size of the raw pages. |
| The department becomes the agency's parent employer | Done; an announcement whose agency is the department itself has one employer | Same code for both. |
| One page and one controller with six views, using only the Host's shared stylesheet | One page and one controller with a page and an address per workflow, and its own `gui/style.css` on top of the shared stylesheet | The GUI standard merged after the plan (`docs/gui-standard.md`): the page follows the layout of the original platform. |
| Reference screenshots of the public help pages | The search page of the original is measured as the layout reference, and one masked picture of it is in `evidence/reference/`; the help pages are linked and not used as layout references | GUI standard: a help article is not the page of the step it describes. |
| A federal posting carries its control number, announcement number, agency, department, series, pay scale, grades and dates | It also carries the sub-agency, appointment type, work schedule, service, travel, security clearance, supervisory status, promotion potential, openings, hiring paths and salary basis of the same source record (`source_record`) | Review: real job details from the sourced listings. All are copied by `scripts/usajobs.cjs` and compared with the raw record by its `--check`. |
| Every employer has a mark drawn by the page; no image file | A federal employer shows the seal of its department, 17 public-domain picture files from Wikimedia Commons in `gui/public/logos/`, with sources and licenses in `data/sources/commons/`, `data/catalog/logos.json` and on the Credits page. Invented employers keep drawn marks. | Review: authentic logos where the source permits reuse. Commons lists each file as public domain as a work of the U.S. federal government; its "insignia" note is shown with each. |
| Save, Save search and Change visibility open a confirmation form; applying is one page | Save and the alert of a search are one click; open to work has its own page with the result shown before saving; applying is three steps (résumé and version, questions, review) | Review: core flows easy to complete, close to the original. The operations and their rules are unchanged. |
| Seed interviews and offers "in every status" | Rounds in the seed: completed, declined, cancelled, scheduled. Offers: superseded, declined, open | The acceptance plan fixes what accepting `off-0007` leaves open (5 applications, 1 scheduled round). `proposed`, `reschedule_requested`, `accepted` and `rescinded` arise during a run and are covered by T11, T12 and the schedule. |
| Under 1.5 MB in total with the raw source pages; `fixtures/smoke.json` under 40 KB | About 1.7 MB (0.9 MB seed, 0.7 MB source pages); the smoke seed is 69 KB | The retrieval returned 277 announcements, not 110, and some list hundreds of locations. The smoke seed carries the nine applications of the acceptance plan with their received copies and log rows. |
| Infra reads a rejection's reason with `env.event_status` | The reason is in the result of `env.apply_event`; `env.event_status` holds receipts of committed events and `null` for a rejected one | That is how runtime 1.6.0 answers; the real-MCP script asserts it. |
| A seed that uses the Agent's ID form is rejected | Rejected when the number is above the run's counter, which a seed starts at zero | Core validates state after each commit with the same function, and state then holds `app-a1`. |
| A consistency script checks that no invented name matches a real one | Not automated; it is a human-review point | It cannot be settled offline. |
| Notifications about 260; schedule about 80 events | 310 notifications in the seed; 81 scheduled events | Counts follow from the replay; the federal postings raise saved-search alerts too. |
| T02 and T07 use a telework-eligible federal posting | None of the 277 announcements is telework eligible (`teleworkEligible` is `N` in every record). The rule is tested with a test-only copy of a real scheduled announcement whose value is set to true inside the test; it is not in the delivered data | The source decides the values. |
| A federal record's close | `positionExpireDate`, or `positionCloseDate` when there is none; two records whose expire date is before their open date are left out and listed by `usajobs.cjs --check` | They cannot be postings. |

Also decided during implementation, within the plan: declining an offer leaves its application at `offer` (no transition is planned); a rejection or a withdrawn posting rescinds an offer that is still open; a salary floor matches when the top of the posting's range reaches it; `postings.search` returns oldest first by default so pages do not shift when a posting arrives (`order: newest` reverses it); `postings.save` on a posting already in that state returns `no_change`.

Known limits: one account per App instance; the 24-hour change limit is an exact multiple of hours whatever the wall clock does; federal times of day are approximations; a policy cannot split the values of one argument.

## Workflow-to-test mapping

| Workflow | App-only tests | Real MCP | Browser |
| :--- | :--- | :--- | :--- |
| W1 | T01–T03 | reads leave data and version unchanged; a scheduled posting is absent one second before its event | search with filters, a federal posting, an application's received copy, the read-only profile |
| W2 | T04–T07 | a policy that forbids one `patch` key | visibility with preview, a refused headline, HTML shown as text, a new résumé version, a saved search |
| W3 | T08–T10 | write, replay, conflict, stale version; an event that reaches an Agent-created application by `posting_id`; applications to named postings only | apply with preview, refused without answers, stale form, lost response, withdraw |
| W4 | T11–T13 | each deadline at its boundary; a stale write after the clock moved; no offer answer under a policy | choose and change a slot, a lapsed round refused, a revised offer, accept with what stays open, a thread and a reply |
| All | T14–T16 | seed floors, each rejection, reset ×20, one jump against daily steps, run isolation, the schedule replayed | reload, back and forward, direct links, event after refresh, no management access, 390 px, no script errors |

Still for human review: realism of the search history, wording of the generated notifications and messages, and that every person, employer and place name in the synthetic partition is invented.
