# Visitwise 3.0.0: evidence index

This index follows the evidence template of the #832 draft (its check ids are kept) and answers the [review of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7909494753) item by item.

**State of this page.** Results that need the official run say "to be filled by the official run". Until then `sequences/`, `runs/`, `dependencies/` and `layout/` hold version 2's files and prove nothing about 3.0.0. `coverage/` and `data/` are version 3's; the data check passes except for the pictures of its three drawn records, which are taken from the final pages.

Verdicts: passed, failed, not run, not applicable.

## 0. What is reviewed

| | |
| :--- | :--- |
| App and PR | Visitwise 3.0.0, `apps/visitwise`, PR [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470) |
| Candidate commit and package hash | to be filled by the official run |
| Plan | approved 2026-12-14 at `d7261b9`; revised scope in section 5 of the [proposal](../../../proposals/environment/visitwise.md) and in the [README](../README.md#changes-since-the-approved-plan) |
| Required modes | GUI and MCP |
| Host and runtime | public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0; registry `visitwise.registry.json` |
| Node and browser versions | to be filled by the official run |
| Start it | `node apps/visitwise/gui/serve.cjs` from the repository root; prints a link on 127.0.0.1 |
| Reference | https://www.zocdoc.com/, five public pages saved from the author's own browser session on 2026-12-18, not signed in |
| Dataset | catalog 3.0.0 (`data/catalog/`), accounts in `seeds/index.json`; loaded with `env.load_seed` |

## 1. The review of 2026-12-21, item by item

| Item | What changed | Where to look | Verdict |
| :--- | :--- | :--- | :--- |
| Hours and closures: the real ones | Not done. No source we may use publishes them, so both are synthetic and marked. The pages call fees and cancellation terms Visitwise's own | [data report, record kinds](data/record-kinds.md#record-kinds) | to be filled by the official run |
| Accepted plans: the real ones | 13,077 links are published, 20,011 synthetic and marked. A link from the National Provider Directory is the practice's, not the clinician's by name, and nobody confirmed any with an office | [data report, insurance](data/record-kinds.md#insurance) | to be filled by the official run |
| Ratings, counts and reviews: the real ones | For the 25 clinicians of the saved Zocdoc pages: as displayed, with the reviewer labels; the text is reworded. Nobody else has any | [data report, fields](data/record-kinds.md#which-fields-are-real) | to be filled by the official run |
| Open times: generated and marked | Done, inside our own hours | [data report, record kinds](data/record-kinds.md#record-kinds) | to be filled by the official run |
| `public_fields` and `identifying_fields` | Listed per record kind | [data report, fields](data/record-kinds.md#which-fields-are-real); `data/real-data.json` | to be filled by the official run |
| 1. Public business facts were replaced | Real names, practices, addresses, map points and phones as published, in our letter case and with listed corrections; no invented grouping and no 555 number for a practice | [data report](data/record-kinds.md); three records drawn by the check beside their source in [data/examples/](data/examples/) | to be filled by the official run |
| 2. Scale: thousands | 7,200 clinicians and care sites, in ten cities instead of one county | [by city and source](data/record-kinds.md#collected-and-shipped-by-city-and-source) | to be filled by the official run |
| 3. The language filter offered languages nobody speaks | Every filter offers only values that find someone, with the count. Few public records list languages, so the filter is short | browser test "filters"; `tests/workflows/filters.cjs` | to be filled by the official run |
| 4. Raw codes in the visit history | Every row is a sentence | browser test "visit history in words" | to be filled by the official run |
| By eye: photographs | The 25 Zocdoc-sourced clinicians have theirs. The other 7,175 have none, and their pages show an outline: no public record has a photograph | [README, Data](../README.md#data); browser test "photos". Open question | to be filled by the official run |
| By eye: 390 px | Every page is laid out at the window's width | browser test "phone width" | to be filled by the official run |
| By eye: rows of the specialty page | "Accepts …, + N more" and "Next available" | `tests/workflows/listing.cjs` | to be filled by the official run |
| By eye: directory, home page, footer | 72 specialties in four columns; the home page's lower sections; the link footer with Zocdoc's five columns | [functions.md](functions.md); browser tests "header and footer", "home page" | to be filled by the official run |
| By eye: the pager's gap | A gap shows as "…" | browser test "pagers" | to be filled by the official run |
| By eye: full-page references | Pictures of the whole page at 1920, 1280 and 390 px. The profile has none at 390: the saved page draws nothing below 1,024 px | [layout/shots-ref/](layout/shots-ref/) | to be filled by the official run |

## 2. Checklist

| ID | Requirement | Evidence | Verdict | Gap and owner |
| :--- | :--- | :--- | :--- | :--- |
| UI.1 | Each reference page has an equivalent: layout, information, controls, states | [layout/README.md](layout/README.md): pairs at 1920, 1280 and 390 px with the remaining differences | to be filled by the official run | No saved page shows a signed-in account; those pages follow the public ones. Author |
| UI.2 | Images, icons and maps: lawful, relevant, nothing broken | Own drawings; Census base maps with real points; [photo notice](../gui/public/photos/NOTICE.md) | to be filled by the official run | Whether Zocdoc's 25 photographs may stay: reviewer |
| UI.3 | Required controls work end to end | section 3; `sequences/` | to be filled by the official run |  |
| UI.4 | What is not available keeps its place and says so, and changes nothing | [functions.md](functions.md), status "Says so"; browser tests "header and footer", "not available here" and "map controls" | to be filled by the official run |  |
| DATA.1 | Record kinds; real, mixed and synthetic apart; sources, terms, full dataset loads | [data report](data/record-kinds.md); [check output](data/real-data-report.md); `npm run check:data`, `check:leaks`, `check:coverage` | to be filled by the official run | Terms of the Zocdoc pages: open |
| DATA.2 | Chronology of public data: 365 days, 300 dates | A directory states how things are now; it has no event dates | not applicable | Reviewer to confirm |
| DATA.3 | Ten cities, at least 50 different real points each | section 4, table B | 263 to 606 per city in the shipped files; loading: to be filled by the official run |  |
| DATA.4 | 2025 and 2026 covered by useful synthetic records | 2,875 visits of 101 accounts in use: [by city and month](data/record-kinds.md#visits-by-city-and-month); all records: [coverage/accounts.md](coverage/accounts.md) | to be filled by the official run |  |
| TEST.1 | The author started the App and used its pages, with errors and unavailable controls | section 5 | to be filled by the official run | Author |
| TEST.2 | The reviewer used it | section 5 | not run | Reviewer |
| TEST.3 | A person judged fidelity, media and realism | section 5 | not run | Reviewer |
| Package | Tools, schemas, contracts and versions agree | `npm run check:tools`, `npm run contracts:check` | to be filled by the official run |  |
| Business | Every workflow and refusal, without the runtime; some checks over everything apart, because the verifier stops the business tests after a minute | `npm test`; `npm run test:long` | to be filled by the official run |  |
| Runtime | Real Core, permissions, reset, events, retries | `npm run test:mcp`; `npm run app:verify -- --app apps/visitwise --with examples/apps/mail` | to be filled by the official run |  |
| Base | The base revision's validator accepts the package | `node runtime/ci/verify-submissions.cjs . <out> <base>`, with the candidate's and the base's own copy | to be filled by the official run |  |
| Mail | Six delivery cases against the real Mail 1.3.0 | `examples/deliver-to-mail.cjs`; `dependencies/mail-booking.md` | to be filled by the official run |  |
| Browser | The whole suite, the control sweep, accessibility | `tests/browser/`; `runs/README.md` | to be filled by the official run |  |

## 3. Workflows

Each has a sequence in `sequences/` (start, action, result, the App calls and a separate read by an Agent), a browser test and business tests. "N/A" for the reference means that reaching the page needs a real booking or a signed-in patient.

| Workflow | Reference | Browser test | Business tests | Other App | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Search, filters, sort, list and map | home, results | search; filters; places; other cities | `search.cjs`, `filters.cjs`, `places.cjs` |  | to be filled by the official run |
| Specialties and the other directories | specialties, specialty in a city | directories; New York; pagers | `directory.cjs`, `listing.cjs` |  | to be filled by the official run |
| Profile, open times, reviews | profile | profile and availability; a care site; a clinician from public records alone; photos | `availability.cjs`, `published.cjs` |  | to be filled by the official run |
| Hold and book, for oneself or a dependent | N/A | book for a dependent | `booking.cjs`, `holds.cjs` | Mail: the notice arrives once | to be filled by the official run |
| Refusals while booking: time taken, hold ended, out of network, stale form, sent twice | N/A | slot taken; hold expired; out of network; stale form; duplicate submit; error codes | `booking.cjs`, `events.cjs` |  | to be filled by the official run |
| Reschedule, cancel free, cancel with a fee | N/A | reschedule; cancel free; cancel with a fee | `visits.cjs` |  | to be filled by the official run |
| Change the plan, answers or note of a visit; calendar file | N/A | change a visit; calendar | `visits.cjs` |  | to be filled by the official run |
| Practice-side changes and reminders | N/A | the office changes a visit; independent update | `practice-events.cjs`, `events.cjs` | Mail: plan change delivered, no visit reason | to be filled by the official run |
| Review a visit, edit it | N/A | review | `household.cjs`, `family.cjs` |  | to be filled by the official run |
| Insurance, family, care team, messages | N/A | insurance; family; care team; saved clinicians; messages | `family.cjs`, `notices.cjs` |  | to be filled by the official run |
| Sign up, log in and out, password, profile, settings | N/A | log out and in; password; profile and settings | `account.cjs` |  | to be filled by the official run |
| Reload, back, direct links, unknown addresses | N/A | navigation; links; unknown addresses; refusals |  |  | to be filled by the official run |
| No management access from the page | N/A | the browser gets no management access | `tests/mcp/core.test.cjs` |  | to be filled by the official run |
| Every account loads | N/A | every seed | `npm run check:seeds` |  | to be filled by the official run |

Every control of the reference, with ours and its status: [functions.md](functions.md).

## 4. Data coverage

**A. Time.** Not applicable to the public records (DATA.2). The accounts are synthetic and run from January 2025 to April 2027, with visits in every month: [visits by city and month](data/record-kinds.md#visits-by-city-and-month).

**B. Places.** Record kind: offices. A point is the Census geocoder's exact match for the published address (18 Los Angeles offices have the point on their Zocdoc page). Several offices in one building are one point. Counted from `data/catalog/` by `tools/real-data.cjs`.

| City | Different real points | Synthetic points | Offices | Clinicians and care sites | Search and map |
| :--- | ---: | ---: | ---: | ---: | :--- |
| New York City, NY | 606 | 0 | 705 | 736 | to be filled by the official run |
| Los Angeles, CA | 489 | 0 | 684 | 757 | to be filled by the official run |
| Chicago, IL | 433 | 0 | 622 | 700 | to be filled by the official run |
| Houston, TX | 435 | 0 | 640 | 735 | to be filled by the official run |
| Phoenix, AZ | 411 | 0 | 663 | 729 | to be filled by the official run |
| Philadelphia, PA | 352 | 0 | 580 | 710 | to be filled by the official run |
| San Antonio, TX | 392 | 0 | 632 | 721 | to be filled by the official run |
| San Diego, CA | 350 | 0 | 573 | 723 | to be filled by the official run |
| Dallas, TX | 355 | 0 | 634 | 729 | to be filled by the official run |
| San Jose, CA | 263 | 0 | 492 | 660 | to be filled by the official run |
| **All** | 4,086 | 0 | 6,225 | 7,200 | |

**C. Sources, loading, readback.** Sources and terms: [data report](data/record-kinds.md#sources) and `contribution/dataset.json`. Loading each of the 103 accounts through Core and reading it back: [coverage/accounts.md](coverage/accounts.md), to be filled by the official run.

## 5. Used by a person

| Who | Commit, account | What they did | What happened | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| Author, side by side with Zocdoc | to be filled by the official run | to be filled by the official run | to be filled by the official run | to be filled by the official run |
| Reviewer | | | | not run |

## 6. Findings

- **Failed or open:** to be filled by the official run.
- **Open questions for the reviewer:** whether the 25 Zocdoc-sourced clinicians may stay; whether generated portraits are wanted for the others.
- **Not applicable:** DATA.2; layout pairs for booking, visits and the account, because they need a real booking or a signed-in patient.
- **Not done:** the optional demonstrations with Calendar, Contacts and Files; a reproduction by someone else.
