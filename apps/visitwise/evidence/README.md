# Visitwise 3.0.0: evidence index

This index follows the evidence template of the #832 draft (its check ids are kept) and answers the [review of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7909494753) item by item.

**State of this page.** Every result here was made from commit `96796a361bbc51c4b1bef850efdcb11bbf3be71c`, on 2027-01-01, in clean clones; each row names its file. What is open or not done is in section 6. The author's own side-by-side use (section 5) is still to come.

Verdicts: passed, failed, not run, not applicable.

## 0. What is reviewed

| | |
| :--- | :--- |
| App and PR | Visitwise 3.0.0, `apps/visitwise`, PR [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470) |
| Candidate commit and package hash | `96796a361bbc51c4b1bef850efdcb11bbf3be71c`; package sha256 `142c00bb90358a85be609a9b9e9fae8253931a96403eeff1d9bf23180a9ba961` (`app:verify`). Later commits change only `evidence/`, and `app:verify` gives their hash |
| Plan | approved 2026-12-14 at `d7261b9`; revised scope in section 5 of the [proposal](../../../proposals/environment/visitwise.md) and in the [README](../README.md#changes-since-the-approved-plan) |
| Required modes | GUI and MCP |
| Host and runtime | public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0; registry `visitwise.registry.json` |
| Node and browser versions | Node v22.24.0 and v18.20.8; Chromium 141.0.7390.37 (Playwright 1.56.1) on Node v22.20.0 |
| Start it | `node apps/visitwise/gui/serve.cjs` from the repository root; prints a link on 127.0.0.1 |
| Reference | https://www.zocdoc.com/, five public pages saved from the author's own browser session on 2026-12-18, not signed in; on 2027-01-01 an agent looked at the signed-in pages in the author's browser, with nothing saved (section 5) |
| Dataset | catalog 3.0.0 (`data/catalog/`), accounts in `seeds/index.json`; loaded with `env.load_seed` |

## 1. The review of 2026-12-21, item by item

| Item | What changed | Where to look | Verdict |
| :--- | :--- | :--- | :--- |
| Hours and closures: the real ones | Not done. No source we may use publishes them, so both are synthetic and marked. The pages call fees and cancellation terms Visitwise's own | [data report, record kinds](data/record-kinds.md#record-kinds) | failed: not the real ones. Reviewer to say whether that may stay |
| Accepted plans: the real ones | 13,077 links are published, 20,011 synthetic and marked. A link from the National Provider Directory is the practice's, not the clinician's by name, and nobody confirmed any with an office | [data report, insurance](data/record-kinds.md#insurance) | passed for 13,077 links; the other 20,011 are ours |
| Ratings, counts and reviews: the real ones | For the 25 clinicians of the saved Zocdoc pages: as displayed, with the reviewer labels; the text is reworded. Nobody else has any | [data report, fields](data/record-kinds.md#which-fields-are-real) | passed for the 25; nobody else has any |
| Open times: generated and marked | Done, inside our own hours | [data report, record kinds](data/record-kinds.md#record-kinds) | passed |
| `public_fields` and `identifying_fields` | Listed per record kind | [data report, fields](data/record-kinds.md#which-fields-are-real); `data/real-data.json` | passed |
| 1. Public business facts were replaced | Real names, practices, addresses, map points and phones as published, in our letter case and with listed corrections; no invented grouping and no 555 number for a practice | [data report](data/record-kinds.md); three records drawn by the check beside their source in [data/examples/](data/examples/) | passed: `npm run check:data`, [output](data/real-data-report.md) |
| 2. Scale: thousands | 7,200 clinicians and care sites, in ten cities instead of one county | [by city and source](data/record-kinds.md#collected-and-shipped-by-city-and-source) | passed: every one of them found by search, [city-readback.json](data/city-readback.json) |
| 3. The language filter offered languages nobody speaks | Every filter offers only values that find someone, with the count. Few public records list languages, so the filter is short | browser test "filters"; `tests/workflows/filters.cjs` | passed |
| 4. Raw codes in the visit history | Every row is a sentence | browser test "visit history in words" | passed |
| By eye: photographs | The 25 Zocdoc-sourced clinicians have theirs. The other 7,175 have none, and their pages show an outline: no public record has a photograph | [README, Data](../README.md#data); browser test "photos". Open question | passed for the 25; open for the others |
| By eye: 390 px | Every page is laid out at the window's width | browser test "phone width"; `layout/` | passed: [widths](layout/README.md#width-of-the-pages) |
| By eye: rows of the specialty page | "In network for …, + N more" and "Next available" | `tests/workflows/listing.cjs`; [the pair](layout/README.md#a-specialty-in-a-city) | passed |
| By eye: directory, home page, footer | 72 specialties in four columns; the home page's lower sections; the link footer with Zocdoc's five columns | [functions.md](functions.md); browser tests "header and footer", "home page" | passed |
| By eye: the pager's gap | A gap shows as "…" | browser test "pagers" | passed |
| By eye: full-page references | Pictures of the whole page at 1920, 1280 and 390 px. The profile has none at 390: the saved page draws nothing below 1,024 px | [layout/shots-ref/](layout/shots-ref/) | passed |

## 2. Checklist

| ID | Requirement | Evidence | Verdict | Gap and owner |
| :--- | :--- | :--- | :--- | :--- |
| UI.1 | Each reference page has an equivalent: layout, information, controls, states | [layout/README.md](layout/README.md): pairs at 1920, 1280 and 390 px with the remaining differences | passed: average 0.85, 0.78 and 0.73 (pass mark 0.50); by eye each pair reads as the same page | No saved page shows a signed-in account, so those pages have no pair. An agent looked at Zocdoc's once (section 5). Author |
| UI.2 | Images, icons and maps: lawful, relevant, nothing broken | Own drawings; Census base maps with real points; [photo notice](../gui/public/photos/NOTICE.md) | passed, except for the open question | Whether Zocdoc's 25 photographs may stay: reviewer |
| UI.3 | Required controls work end to end | section 3; `sequences/` | passed: 89 browser tests; 1,183 controls used in the sweep, none failed |  |
| UI.4 | What is not available keeps its place and says so, and changes nothing | [functions.md](functions.md), status "Says so"; browser tests "header and footer", "not available here" and "map controls" | passed |  |
| DATA.1 | Record kinds; real, mixed and synthetic apart; sources, terms, full dataset loads | [data report](data/record-kinds.md); [check output](data/real-data-report.md); `npm run check:data`, `check:leaks`, `check:coverage` | passed by the checks; the terms are for the reviewer | Terms of the Zocdoc pages: open |
| DATA.2 | Chronology of public data: 365 days, 300 dates | A directory states how things are now; it has no event dates | not applicable | Reviewer to confirm |
| DATA.3 | Ten cities, at least 50 different real points each | section 4, table B | 263 to 606 per city in the shipped files; loading: passed, table B |  |
| DATA.4 | 2025 and 2026 covered by useful synthetic records | 2,875 visits of 101 accounts in use: [by city and month](data/record-kinds.md#visits-by-city-and-month); all records: [coverage/accounts.md](coverage/accounts.md) | passed: 103 accounts loaded through Core and read back, 2,067 cross-checks, none failed |  |
| TEST.1 | The author started the App and used its pages, with errors and unavailable controls | section 5 | not run: author, before resubmission | Author |
| TEST.2 | The reviewer used it | section 5 | not run | Reviewer |
| TEST.3 | A person judged fidelity, media and realism | section 5 | not run | Reviewer |
| Package | Tools, schemas, contracts and versions agree | `npm run check:tools`, `npm run contracts:check` | passed on both Node versions, [other-steps.log](runs/node22/other-steps.log) |  |
| Business | Every workflow and refusal, without the runtime; some checks over everything apart, because the verifier stops the business tests after a minute | `npm test`; `npm run test:long` | passed: 175 and 13 tests, Node 22 and 18, [runs](runs/README.md#without-a-browser) |  |
| Runtime | Real Core, permissions, reset, events, retries | `npm run test:mcp`; `npm run app:verify -- --app apps/visitwise --with examples/apps/mail` | passed: 16 tests and 88 checks, Node 22 and 18 |  |
| Base | The base revision's validator accepts the package | `node runtime/ci/verify-submissions.cjs . <out> <base>`, with the candidate's and the base's own copy | passed with both, base `43bb3f3a` |  |
| Mail | Six delivery cases against the real Mail 1.3.0 | `examples/deliver-to-mail.cjs`; `tests/mcp/mail.test.cjs` | passed: two delivered once, four refused or unknown as they should be, [mail-booking.md](dependencies/mail-booking.md) |  |
| Browser | The whole suite, the control sweep, accessibility | `tests/browser/`; `runs/README.md` | passed: 89 different tests in three lanes, 97 passes, none failed, [runs](runs/README.md#browser) |  |

## 3. Workflows

Each has a browser test and, where the App does the work, business tests. Most also have a sequence in [`sequences/`](sequences/README.md): pictures, the App calls of each step and a separate read by an Agent. Changing the answers or the note of a visit, changes by the office, family, care team, messages, sign-up, the Well Guide, sharing and the other accounts have none. "N/A" for the reference means that no page of it was saved, because reaching it needs a real booking or a signed-in patient; what an agent saw of the signed-in pages is in section 5.

| Workflow | Reference | Browser test | Business tests | Other App | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Search, filters, sort, list and map | home, results | search; filters; places; other cities; results on a phone | `search.cjs`, `filters.cjs`, `places.cjs` |  | passed |
| Specialties and the other directories | specialties, specialty in a city | directories; New York; pagers | `directory.cjs`, `listing.cjs` |  | passed |
| Profile, open times, reviews | profile | profile and availability; a care site; a clinician from public records alone; photos; share | `availability.cjs`, `published.cjs` |  | passed |
| Hold and book, for oneself or a dependent | N/A | book for a dependent | `booking.cjs`, `holds.cjs` | Mail: the notice arrives once | passed |
| Refusals while booking: time taken, hold ended, out of network, stale form, sent twice | N/A | slot taken; hold expired; out of network; stale form; duplicate submit; error codes | `booking.cjs`, `events.cjs` |  | passed |
| Reschedule, cancel free, cancel with a fee | N/A | reschedule; cancel free; cancel with a fee | `visits.cjs` |  | passed |
| Change the plan, answers or note of a visit; calendar file | N/A | change a visit; calendar | `visits.cjs` |  | passed |
| Practice-side changes and reminders | N/A | the office changes a visit; independent update | `practice-events.cjs`, `events.cjs` | Mail: plan change delivered, no visit reason | passed |
| Review a visit, edit it | N/A | review | `household.cjs`, `family.cjs` |  | passed |
| Insurance, family, care team, messages | N/A | insurance; family; care team; saved clinicians; a saved doctor; messages | `family.cjs`, `notices.cjs` |  | passed |
| Well Guide: the family's routine visits, and a search for each | N/A | Well Guide | `well-guide.cjs` |  | passed |
| Sign up, log in and out, password, profile, settings | N/A | log out and in; password; profile and settings; account menu; settings in order | `account.cjs` |  | passed |
| Reload, back, direct links, unknown addresses | N/A | navigation; links; unknown addresses; refusals |  |  | passed |
| No management access from the page | N/A | the browser gets no management access | `tests/mcp/core.test.cjs` |  | passed |
| Every account loads | N/A | every seed | `npm run check:seeds` |  | passed |

Every control of the reference, with ours and its status: [functions.md](functions.md), 96 rows: 84 work, 11 say that they are not available here, 1 is left out.

## 4. Data coverage

**A. Time.** Not applicable to the public records (DATA.2). The accounts are synthetic and run from January 2025 to April 2027, with visits in every month: [visits by city and month](data/record-kinds.md#visits-by-city-and-month).

**B. Places.** Record kind: offices. A point is the Census geocoder's exact match for the published address (18 Los Angeles offices have the point on their Zocdoc page). Several offices in one building are one point. Counted from `data/catalog/` by `tools/real-data.cjs`.

| City | Different real points | Synthetic points | Offices | Clinicians and care sites | Search and map |
| :--- | ---: | ---: | ---: | ---: | :--- |
| New York City, NY | 606 | 0 | 705 | 736 | passed: 734 of 736 by specialty, 2 by name, at 554 points |
| Los Angeles, CA | 489 | 0 | 684 | 757 | passed: 755 of 757 by specialty, 2 by name, at 474 points |
| Chicago, IL | 433 | 0 | 622 | 700 | passed: 698 of 700 by specialty, 2 by name, at 416 points |
| Houston, TX | 435 | 0 | 640 | 735 | passed: 735 of 735 by specialty, at 427 points |
| Phoenix, AZ | 411 | 0 | 663 | 729 | passed: 729 of 729 by specialty, at 401 points |
| Philadelphia, PA | 352 | 0 | 580 | 710 | passed: 709 of 710 by specialty, 1 by name, at 338 points |
| San Antonio, TX | 392 | 0 | 632 | 721 | passed: 720 of 721 by specialty, 1 by name, at 381 points |
| San Diego, CA | 350 | 0 | 573 | 723 | passed: 722 of 723 by specialty, 1 by name, at 343 points |
| Dallas, TX | 355 | 0 | 634 | 729 | passed: 729 of 729 by specialty, at 349 points |
| San Jose, CA | 263 | 0 | 492 | 660 | passed: 660 of 660 by specialty, at 259 points |
| **All** | 4,086 | 0 | 6,225 | 7,200 | passed: 7,191 by specialty, 9 by name |

"Search and map" is what an Agent got back from `visitwise.search` through Core, 2,104 searches over every specialty of every city ([city-readback.json](data/city-readback.json), written by `data/city-readback.cjs`). A result stands for one clinician at one office, so the points found are fewer than the points in the file. The 9 who are found by name only are geriatricians, whom the search does not offer a younger patient. The page shows the same list and the same pins: browser tests "search", "other cities" (New York, Chicago, Phoenix) and "every seed" (a search in each city).

**C. Sources, loading, readback.** Sources and terms: [data report](data/record-kinds.md#sources) and `contribution/dataset.json`. Loading each of the 103 accounts through Core and reading it back: [coverage/accounts.md](coverage/accounts.md), passed (2,067 cross-checks, none failed).

## 5. Used by a person

| Who | Commit, account | What they did | What happened | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| Author, side by side with Zocdoc | | author, before resubmission | | not run |
| Reviewer | | | | not run |

Before that, agents used or compared the pages. They are no person, and what they did does not count for TEST.1 to TEST.3.

**As a customer.** An agent that had not built the App used it three times: at `3d4b1635` (eight accounts, five cities), at `176beb78` (the other five cities and both newcomers) and at `27f854d5` the places it had named before. It found 33 faults the first time (everyday words and towns that found nobody, no way to sign up, and so on), 11 new ones the second and 6 the third. They were corrected, with new tests (`tests/browser/cases/walk*.cjs`, `tests/workflows/walk.cjs`, `second-walk.cjs`, `third-look.cjs`). While this evidence was made, a few more came up and were corrected before the commit above: five headings and questions copied from Zocdoc, practice pages that said "No reviews yet" about clinicians who have some, a count of plans shown as a count of insurers, and sentences that named public records as the only source.

**Beside Zocdoc.** On 2027-01-01 an agent went through both sites in the author's own browser: Zocdoc signed in and signed out, and Visitwise at `c9592b19`, for the public pages in adjacent tabs about 1,300 px wide, then once more at a zoom that gives about 390 px. It read the controls and their order. It did not judge colors, photographs or exact measures, and it saved no page. It booked nothing and sent nothing; the one thing it changed on Zocdoc, a saved doctor, it took back.

What it found led to the last changes before the commit above: the order of the account menu and of Settings, the Well Guide, Recently saved, the Share window, Map and List on a phone, and the order of Browse. The browser tests in `signed-in.cjs` cover them. These differences remain:

| Where | Zocdoc | Visitwise |
| :--- | :--- | :--- |
| Signed-in start | A dashboard on a page of its own, with the insurance plans; the home page shows no visits | The dashboard is on the home page, with the next visits; the plans have their own page |
| Account menu | Four entries and the way out; family, notifications and insurance are inside Settings | The same four first, then an entry for each of the other pages, also beside every account page |
| Care assistant | One box to type in, and a button to change the place | Says that it is not available here |
| On the way to results | A care question with five choices, which can be skipped | The results at once, with a row of visit reasons above them |
| Results | Sponsored rows and a row of featured doctors inside the list; 14 days in the header | Neither; 13 days |
| Filters | A calendar and two sliders; several specialties at once; 5 to 50 miles; no choice of order | Boxes with counts for days and times; one specialty; also 1 and 2 miles and the whole city; three orders |
| Suggestions | More readings of a complaint, more places of one name | Fewer, and always a search for the words as typed |
| Profile | Opened as a page of its own; the page saved on 2026-12-18 is a sheet over the results | Always a sheet over the results |
| Choosing a plan | Can look one up by legal name and birth date; names over 10,000 plans | No lookup, which would need an insurer; 68 plans, those nobody in the city takes are marked |
| Booking | A window for the day and time, then a step for the account; the agent stopped there | One page: reason, person, payment, questions, confirmation |
| Insurance page | A table edited in its rows, with a photo of the card | A card for each plan with edit, switch, end and remove; no photo |
| Family | Filled by booking for somebody | Somebody can be added first |
| Notifications | Offers and appointments apart, several kinds of mail, one switch against all marketing mail | Four switches; booking and fee messages always come |
| Specialties | No counts; a specialty's page groups choices and has articles | Counts; a specialty's page lists the clinicians at once and has four short questions |
| Logging in | Email first, or an account with Google or Apple | Email and password together, no other company's account |
| Signing up | Email, legal names, birth date, sex | Also a home ZIP code, a phone number and the terms |

The agent could not see an appointment list with visits in it, a visit's page, moving or canceling, the review form and the later steps of a booking. Ours have nothing of Zocdoc's to be compared with.

## 6. Findings

- **Failed or open:** hours and closures are ours, because no source we may use publishes them; 20,011 of the 33,088 plan links are ours; 7,175 clinicians have no photograph, and only 8, in three cities, have a language listed. No check failed.
- **Open questions for the reviewer:** whether the 25 Zocdoc-sourced clinicians may stay; whether generated portraits are wanted for the others.
- **Not applicable:** DATA.2; layout pairs for booking, visits and the account, because they need a real booking or a signed-in patient.
- **Not done:** the author's own side-by-side use (TEST.1); the optional demonstrations with Calendar, Contacts and Files; a reproduction by someone else.
