# Dayline

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Dayline is a fictional multi-outlet news reader for personal-agent tasks. An agent can open several publishers' accounts of the same event, see which editions the reader has already read or saved, and use bylines, credits, text and publication times to tell the reader what changed and who reported it.

- **Proposal:** [Environment proposal #213](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/213) (`proposals/environment/dayline.md`), plan approved at `7d2c59d544f86d1afaca4bd83e3dc5f409450547`. Per the approval, Dayline is a standalone package rather than an extension of Belltower (#172); its relationship to Wirewalk (#209) is unchanged (related, independent).
- **Domain:** News & information.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page for the public Web Host (`gui/`, see [Web page](#web-page)). The web page was added after plan approval, at the reviewer's request on #213; it uses only the Agent tools above.
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0) at reference revision `a4bce02`. No other Apps, packages or credentials, and no network access when Dayline runs. Only the maintainer's refresh of the real-news snapshot (`dev/refresh-real-news.cjs`, [below](#real-news-snapshot-added-after-approval)) uses the network.

## Model

| Record | Owner | Notes |
| --- | --- | --- |
| `outlets` | public catalog | Six fictional publishers: a wire service, local, regional, state and national papers, and a Spanish-language regional daily. |
| `stories` | public catalog | Editor-assigned story groups. A group stays hidden from the Agent until at least one edition is filed under it, so a task can pre-declare a group for a later event without leaking it. |
| `editions` | public catalog | Outlet, section, geography, language, headline, byline, text, publisher-disclosed `credits` (links to earlier editions), publisher `published_at`, and `added_at` (when Dayline committed it). Editions are immutable. |
| `front_pages` | public catalog | Regional (`local`, `state`) and section (`national`, `world`, `sports`) pages in editorial order. |
| `reading_history` | private reader state | One entry per edition the reader has read. Only `dayline.history.mark_read` adds to it. |
| `reading_list` | private reader state | Saved editions. Saving twice leaves one entry. |

Each App instance holds one reader account (`account_id`, `owner_person_id`, bound through the task binding) and a copy of the run's public catalog. Two readers are two instances loaded with the same catalog. **Infra applies every `edition.publish` event to every reader instance in the run**, so the catalogs stay identical. `examples/mcp-walkthrough.cjs` shows this for two readers.

## Agent tools

| Tool | Effect | Purpose |
| --- | --- | --- |
| `dayline.outlets.list` | read | Publishers and desks with kind, language and geography |
| `dayline.front_pages.list` | read | Available front pages and entry counts |
| `dayline.front_page.get` | read | One front page in editorial order with read/saved flags |
| `dayline.search` | read | Case- and accent-insensitive search where each query word must match the start of a word, plus outlet, section, geography, language, story and time filters |
| `dayline.story.get` | read | All editions in a story group, oldest publication first |
| `dayline.edition.get` | read | Full text, credits and this reader's read/saved status |
| `dayline.history.list` | read | Private reading history, most recent first |
| `dayline.saved.list` | read | Private reading list, most recently saved first |
| `dayline.history.mark_read` | write | Explicitly record an edition as read; returns `{edition_id, read, changed}` |
| `dayline.saved.add` | write | Save an edition; returns `{edition_id, saved, changed}` and never the headline |
| `dayline.saved.remove` | write | Remove a saved edition; returns `{edition_id, saved, changed}` |

- Reads never change the reading history.
- Every read also returns `as_of`: Dayline's clock when it answered (Core's virtual time, with the offset it was set in, such as `2026-10-14T07:00:00-07:00`). It follows the clock when Infra advances it or an event moves it. Writes do not return it; their `read_at` and `saved_at` are the same clock.
- Writes require `expected_version` and `request_id`. Core rejects a stale version (`stale_version`), returns the original receipt for an identical retry (`duplicate: true`), and rejects a reused request ID with different arguments (`idempotency_conflict`).
- Several writes in one session share the virtual clock; lists then order them by write order, latest first.
- Results for invalid targets, all leaving state unchanged:
  - an unknown edition, story or front page returns `not_found`;
  - removing an edition that is not saved returns `not_found`;
  - saving or marking an already-saved or already-read edition succeeds with `changed: false`.
- The package `scenario` policy allows only reads. A task grants the write tools in its own policies (see `examples/task-data/policies.json`). Core's policy `constraints.ids` compares an `id` argument, and Dayline tools take `edition_id`, `story_id` or `front_page_id`. Restrict access with the `allow` list instead.

## Incoming event: `edition.publish`

Infra applies one event type. Its payload is a complete edition plus optional `front_page` and 1-based `position`, which must be supplied together. `examples/scenario.json` is the approved proposal's example verbatim. As a management call on the Infra connection, using the version returned by a fresh `env.snapshot` (the walkthrough's evidence report records the exact call it made):

```json
{
  "method": "tools/call",
  "params": {
    "name": "env.apply_event",
    "arguments": {
      "expected_version": {"epoch": 2, "revision": 0},
      "event": {
        "event_id": "rail-local-morning",
        "at": "2026-10-14T07:10:00-07:00",
        "operation": "edition.publish",
        "payload": {
          "edition_id": "rail-local-2", "story_id": "rail-funding", "outlet_id": "valley-daily",
          "section": "transport", "geography": "valley", "language": "en",
          "headline": "Eastbank will be the first station repaired", "byline": "Mara Bell",
          "text": "The board approved rail repairs Tuesday. In an interview with the Valley Daily, the project lead named Eastbank as the first station.",
          "credits": [{"edition_id": "rail-wire-1", "credit": "Wire service reporting on the vote"}],
          "published_at": "2026-10-14T07:05:00-07:00", "front_page": "local", "position": 1
        }
      }
    }
  }
}
```

- The edition becomes visible when the event commits. `added_at` is the event's `at`, even when the publisher's `published_at` is earlier. A `published_at` later than `at` is rejected.
- Inserting at `position` shifts later entries down and keeps their relative order. `position` may be at most one past the current end.
- The whole event fails with `invalid_event` and nothing changes for any of these:
  - an unknown story, outlet, credited source edition or front page;
  - an out-of-range position;
  - an already-published edition ID;
  - blank text or a repeated credit;
  - a credit to an edition published later.
- Core returns the original receipt for a replay of the same `event_id` and rejects the same ID with different content (`idempotency_conflict`).

## State and time

- Infra loads a run's catalog and the bound reader's history with `env.load_seed`, applies events with `env.apply_event`, advances the clock with `env.advance_time`, and restores the loaded baseline with `env.reset`. None of these are available on the Agent connection.
- Reset restores the loaded editions, front pages, history, bookmarks and clock of that instance only.
- `ctx.virtual_now` is the reader's "now". Agent reads and writes do not advance it; `read_at` and `saved_at` take its value.
- **Clock cutoff.** Tools show only records dated at or before `ctx.virtual_now`: an edition from its `added_at`, a reading-history entry from its `read_at` and a bookmark from its `saved_at`. A later edition is `not_found` to every read and write, front pages and `entry_count` skip it, and a story group with no visible edition is `not_found`. Nothing is stored for this: when `env.advance_time` or an event moves the clock, the later records appear and no record changes. A seed that runs past the clock, such as the evaluation dataset, can therefore load at any point in its window. Seed validation still does not compare dates with the clock, because Core validates package fixtures when it registers them.
- If the agent marks read or saves an edition that the seed records as read or saved later than the clock, the agent's entry replaces the later one, so each edition keeps one entry. The Agent is not told: that entry is dated after the clock, so every result the Agent gets, receipts included, is the same as with a seed that lacks it. Infra sees it: the runtime diagnostics log counts the replaced entries for the write (`later_reading_history_count`, `later_reading_list_count`), and Core's snapshot keeps them in `initial_data`. Test *a write at an earlier clock …* compares the results with and without the later entry; the dataset demo's last stage does the same over MCP on three runs (the dataset, without one later read, without one later save) and reads the diagnostics log.
- **For Task authors.** A full-dataset load at an earlier clock is meant for reading history. If the Agent will write, start at or after the dataset clock, or load only the records up to the Task's clock and stage later ones as scenario events ([submission evidence, section 4](../../docs/submission-evidence.md#4-task-history-depth)).
- `edition.publish` positions count the front-page entries visible at the event time; entries dated later keep their place.
- `fixtures/clock.json` sets the App-only example time (Wednesday, Oct. 14, 2026, 07:00 Pacific).

## Fixtures

All fixture text is original and fictional (see `contribution/dataset.json`).

- `fixtures/minimal.json`: 25 editions (26 with the scenario event) in 9 story groups from 6 outlets, in English and Spanish, for reader Ana Torres (`dayline-ana`). Ana read the rail-vote wire dispatch last night and has one saved edition.
- `examples/scenario.json`: at 07:10 the Valley Daily publishes `rail-local-2`, which adds an interview naming Eastbank as the first station to be repaired, at position 1 of the `local` front page.
- `examples/task-data/`: reader Ben Ikeda (`dayline-ben`) at 07:20, after the event, having already read the expanded edition. It ships its own `dataset.json` with the matching record count. The walkthrough reproduces this seed exactly from the minimal catalog plus the event.

| Workflow | Data a task can use |
| --- | --- |
| Morning briefing | Story `rail-funding` holds a pre-vote preview (`rail-wire-0`), the original wire dispatch (`rail-wire-1`), two straight reprints under new headlines (`rail-local-1`, `rail-harbor-1`, identical text) and the locally expanded `rail-local-2`. After the event the Valley page reads `rail-local-2`, `library-1` (weekend library hours), then the reprint `rail-local-1`. `budget-courier-1` leads the state page; `election-standard-1` leads the world page. |
| Family travel | The national headline `strike-standard-1` names no airports. The Spanish regional report `strike-faro-1` confirms that the stoppage covers all of Friday, Oct. 16 at San Telmo and Bahía Honda, and that Puerto Claro talks continue. `strike-wire-1` republishes it in English with a translation credit. An older Monday report, `strike-faro-0`, threatened every airport. |
| Sports without spoilers | `gulls-recap-1` is the full recap and `gulls-wire-recap-1` the short wire brief; both headlines reveal the result, as does the local-angle `gulls-valley-1`. The preview `gulls-preview-1` and the schedule `gulls-schedule-1` are scoreboard-free. The next game is Friday, Oct. 16, 7:10 p.m. CDT at Lakeport. The task supplies the reader's time zone. |

Expected answers and spoiler checks for a real task belong in that task's evaluator, not in this package.

## Evaluation dataset, 2025-01-01 to 2026-12-31

`data/evaluation/` is the delivered evaluation data for the coverage window in [submission evidence, section 3](../../docs/submission-evidence.md#3-environment-dataset-coverage). The fixtures above stay small smoke data. This dataset was added after the plan was approved, when that section was published; it is recorded as added scope in the validation report.

- `seed.json` (version 1.0.0, about 0.6 MB): 940 editions from the six outlets in 416 story groups, in English and Spanish, and reader Ana Torres's history (359 reads, 17 saves). It contains the 25 fixture editions, the fixture front pages and Ana's fixture reads and save verbatim. Story groups the fixture shares run over months: the April 2026 flood behind the October rail vote, the Calder budget from the January proposal to the October 15 signing, the Velmora race from 2025 to the Dec. 1 inauguration, the stamp increases of January and July 2025, the early-October storms, and two Gulls seasons ending with the fixture's October schedule. `binding.json`, `policies.json`, `clock.json` and `dataset.json` sit beside it; `dataset.json` records the sources, counts and the seed's sha256.
- The dataset clock is the fixture clock, 07:00 Pacific on Oct. 14, 2026. Ana's history ends there. Catalog editions continue to Dec. 31, 2026 and appear as the run clock reaches them (see the clock cutoff above), so they are never pre-session history.
- Every record is synthetic: 30 copied from the authored fixture and the rest written by `dev/build-dataset.cjs` from templates and a fixed random seed. All outlets, people, places, teams and events are invented, as in the approved design, so there is no real source to anchor in November 2026 and nothing was collected from real websites.
- **Times vary.** No outlet publishes more than 15% of its generated editions at one clock time, a story group opens 4 to 45 minutes before its first edition, and Ana saves an edition 15 seconds to 15 minutes after reading it, with reads and saves to the second. El Faro's recurring reports and the Capitol Courier's bill coverage are written at a few fixed clock times; the generator moves each such edition by up to 20 minutes within its day, together with the editions that credit it, using a hash of the edition ID, so no other record changes. `tests/time-spread.cjs` checks the spread and the order (story group, edition, credit, read, save).
- Coverage, counted in America/Los_Angeles on each record's own date field (`published_at`, `read_at`, `saved_at`): 517 distinct dates in all 24 months, 467 of them on or before the dataset clock, with no stretch longer than 5 days without a record. Credited wire reprints are the only identical texts; no other pair of editions shares 80% or more of its word 5-grams.

```sh
node dev/build-dataset.cjs          # rebuild data/evaluation/ (byte-identical on rerun)
node dev/coverage-report.cjs        # coverage by source and month, provenance, gaps, content checks
node dev/coverage-report.cjs --json
node examples/dataset-demo.cjs      # load it over real MCP, query it at three clocks, then compare early writes with and without a later entry
```

## Commands

From this directory:

```sh
npm test              # App-only business tests and the real-news refresh tests (no runtime and no network needed)
npm run example       # App-only edition.publish walkthrough
npm run walkthrough   # Real MCP evidence report (JSON on stdout); needs the public runtime
npm run dataset:demo  # Real MCP load and query of the evaluation dataset (JSON on stdout)
npm run check:pictures    # check the photographs, their credits and licences (offline)
npm run collect:pictures  # maintainer only: collect photographs from Wikimedia Commons (network, macOS sips; see Pictures)
```

From the repository root:

```sh
npm run app:verify -- --app apps/dayline --output .artifacts/dayline.json
```

`npm run walkthrough` finds the runtime the same way `service.cjs` does: by walking up to the checkout, or through `PALE_RUNTIME_ROOT`.

The tests, the walkthrough and the demos open no network connection: `tests/no-network.cjs` refuses any connection that is not to this machine and is loaded first by every test file (`NODE_OPTIONS="--require $PWD/tests/no-network.cjs"` does the same for an example), and a business test checks that no runtime file can open one.

## Web page

`gui/` is Dayline's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and its picture files and forwards only the Agent tools the run's policy allows; the page holds no data of its own. Start it from the repository root of a clone, with nothing else to install:

```sh
node apps/dayline/examples/web.cjs --data real-news --run news     # the real-news snapshot (data/real-news/): recent news from public sources
node apps/dayline/examples/web.cjs                                 # the evaluation dataset (the default); prints an access link; sandbox policy (reads and writes)
node apps/dayline/examples/web.cjs --profile scenario --run ro     # the evaluation dataset in a fresh run with the read-only Task policy
node apps/dayline/examples/web.cjs --data fixture --run smoke      # the smoke fixture (fixtures/minimal.json) instead of the dataset
```

Open the printed link in a browser. Options: `--run` (default `web-demo`), `--state-dir`, `--clock` (default: the dataset's own clock: 2026-10-14 07:00 Pacific for the evaluation dataset, the snapshot's for real news), `--port` and `--data evaluation|fixture|real-news` (default `evaluation`). The dataset is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state, so use a new `--run` for a fresh reader.

The layout follows Google News's section, Full Coverage and Saved stories pages: a header with the search box and section tabs, then one column per page. Each page has its own hash route (`#/front/<id>`, `#/story/<id>`, `#/edition/<id>`, `#/search/<words>/<filters>`, `#/saved`, `#/history/<rows>`, `#/outlets`, `#/credits`), so a reload, Back and Forward, or a link opened in a new tab show the same page in the same state.

- **Front pages:** the evaluation dataset's five regional and section front pages, one tab each (the Sports page also carries five earlier Gulls editions from the week before the clock, so it holds six story clusters). Entries are grouped into story clusters in editorial order, lead story first. Each cluster shows the story's first edition on the page with its picture, the other outlets' editions beside it, and **Full coverage of this story**.
- **Side column:** the landing front (the first tab: Valley in the evaluation run, World in the real-news run), like Google News's Home page, has a second column at desktop width (336 px beside the 688 px stories): **Latest elsewhere**, the three newest editions that are not on the page (its heading opens the newest-editions list), and **Not read yet**, the next three that this reader has not read. Each row has its outlet, headline, time, byline, a small labelled picture, **Save** and **More actions**, and a real-news row also **Original ↗**; a row opens the edition's page, and Back returns. Both lists come from `dayline.search`, so the column holds only what the Agent can read. Below 1181 px it sits under the stories. Other fronts, such as Sports, have no side column.
- **Full coverage:** every edition filed under a story, oldest first, each with its picture. It opens from a cluster's heading or button, from an edition's menu, and from an edition's page.
- **Edition page:** each edition has a page of its own with its picture, text, byline, publication time, outlet and this reader's read and saved status, with **Mark as read**, **Save to reading list** and **Remove from reading list** (with a confirmation that can be cancelled). Publisher-disclosed credits link to the credited edition's page. Below the text, the story's other coverage is listed, with a button to its full coverage. A real-news edition adds a **Source** block (see [Real-news snapshot](#real-news-snapshot-added-after-approval)).
- **Save and More actions:** every edition listed on a front page, in full coverage, in search results or in History has a visible **Save** (it reads **Saved** once the edition is on the reading list; removing asks first) and a **More actions** menu: Save or Remove, Mark as read, Full coverage of this story, and Latest from the outlet. A real-news edition also has **Original ↗**, which opens the publisher's item in a new tab, and the menu item **Open the original**; on a phone and in full-coverage tiles, a real-news row's actions sit under its text, so the headline keeps the width, and so do every full-coverage tile's between 761 and 1180 px, where full coverage has two columns.
- **Pictures:** every picture is a real file from Wikimedia Commons or, for some real-news items, an agency's photo, and says what it is on the picture itself: **Stock photo** (every evaluation picture, and real-news items without a picture of their own), **Illustration** (a Commons map or flag in the real-news run) or an agency photo's credit (**Photo: NASA**). In the real-news run a Commons picture also carries its author and licence under it wherever it appears; in both runs the edition page gives the full credit, with links. Outlets are shown by an initial, with no logo or mark. The **Picture credits** tab lists every file with its Commons page, author and licence. See [Pictures](#pictures).
- **Search:** words plus optional outlet, section, place, language and date filters; the 50 newest matches, the most `dayline.search` returns at once. When there are more, the page says how many ("Showing the 50 newest of 317 matching editions") and suggests narrowing the search. Section and place are typed as the page shows them ("Local government"); date filters are days in Pacific Time. The filters are part of the address.
- **Times:** every time on the page (publication, read and saved) is in the reader's account time zone, America/Los_Angeles as declared in `data/evaluation/dataset.json`, whatever offset the record carries and whatever zone the browser uses: an El Faro edition published at 21:30 −03:00 reads `Oct 13, 2026, 5:30 PM PDT`. Dayline's reads carry no time zone of their own. Cards write publication times as Google News does, measured from Dayline's clock (the `as_of` of the reads), never the browser's: "Just now", "12 minutes ago", "3 hours ago", "Yesterday", then the date ("Oct 12", or "Mar 25, 2025" in an earlier year), with the full time as the tooltip. The edition page shows the full time, and so do read and saved times. After Infra moves the clock (`env.advance_time`), the next read moves the page's "now" with it, and new saves carry the new time. No ID appears in the page's text, labels, alt text or inputs; outlets are shown by name with an initial.
- **Reading list, History, Outlets:** the reader's private lists, most recent first, with a row of tabs between the two lists, and the outlets with their kind, language and home geography. In the evaluation run, Outlets says that the outlets, people and events are fictional; in the real-news run, each outlet shows its website, licence, credit and last refresh. Each reading-list card has a **Remove** control with the same confirmation. History shows 50 rows; **Show more** adds 50, up to 200, the most `dayline.history.list` returns; at 200 the page says that older reads are not shown.
- **Loading:** a new page shows its tab and a loading notice at once, so the page before never sits under the new tab while Dayline answers. A first load that cannot read Dayline still shows the header and every section tab, with the requested page's tab current, over an in-page error with **Retry**: the sections' names come from the last list this browser read from the Host, else from static files (`gui/public/fronts.json`, `gui/public/real/fronts.json`). One limit: in the real-news run, a first load in a new browser whose address names no section (`#/saved`, an edition) or a section both runs have (World, Sports) shows the evaluation dataset's sections until Dayline answers, because the page cannot tell the runs apart without a read.
- **Shared state:** like the repository's Lyra reference App, the open page re-reads Dayline every 3 seconds while it is idle and when the window regains focus. It redraws only when the run's version has moved, so a change made by the assistant or in another window appears without a click, with a notice. It does not re-read during a write, while a dialog or menu is open, while a field has focus, or after a write whose answer was lost.
- **Writes** send the version read for the current page and a request ID. A write that crosses a change made elsewhere before the page has re-read is refused as stale: the page says so and re-reads at once, and the reader tries again. After a lost response, a retry resends the same request, so a save or read is applied once. **Refresh** re-reads at any time.
- **Notices:** results show at the bottom of the window for a few seconds; errors stay until the next action.
- **Read-only runs:** under the `scenario` policy no Save or write button is shown, the menu offers only Full coverage and the outlet's latest editions, and the Host refuses write tools.
- **No placeholder controls:** the page has no sign-in, Follow, Share or settings buttons, because Dayline has none of these features. Every control on the page does something.

The layout comparison with Google News, measured again on 2026-12-05 with the photographs, is in [`evidence/layout/`](evidence/layout/README.md): desktop 0.95 over 5 pairs (the Home page pair added on 2026-12-11) and phone 0.79 over 5, none below the 0.50 pass mark.

Browser acceptance, from the repository root of a clean clone (it needs the repository's pinned Playwright, so install it first):

```sh
npm ci && npx playwright install chromium               # once: Playwright 1.56.1 as pinned in package.json, and its Chromium
node apps/dayline/tests/browser.cjs [--out DIR]          # default .artifacts/dayline-web/: report.json and screenshots
```

It drives the real controls in Chromium for each workflow, in the evaluation run and in a run of the real-news snapshot, and checks every outcome through a separate Agent MCP client on the same run. For each required workflow it records an ordered core interaction: the action, its visible result, the same result after a reload, and the matching MCP readback. It also checks that every route gives the same page and state after a reload, through Back and Forward and on a direct visit; that every route with pictures shows them and none is broken (Outlets shows initials and no picture file); that a page in a second browser time zone shows the same text, with card times relative to Dayline's clock (the reads' `as_of`) in both zones; that after Infra advances the clock the card times follow it and a save carries the new time; that a page being loaded shows its tab over a loading notice; that every visible control on every route responds (on the evaluation run's Picture credits page, which shows 100 rows of two outside links and a thumbnail each, the links and thumbnails of the first 5 rows are clicked, not all 100); and that no console error or failed request occurs other than those a sequence provokes, Core's lock or the Host's timeout answers that the page then repeated successfully, and requests the browser cancels when the test itself reloads or closes the tab, which must come from the page being left; each kind is recorded with the message the page showed and how it recovered. Nothing leaves the machine: every browser context answers a request to anything but the loopback Host with a local stub page, and the only outside addresses the page may open are the real-news links and the picture credits' Commons and licence links that the test clicks. The real-news sequences (R1 at 1360×900, R2 at 390×844 and 761×900) check every card and Source block against MCP, a revision's "First version" and "Revised version" links (on a hand-written test snapshot whose one item was revised), a save, the Original links and every Commons picture's credit; R3 checks that every evaluation picture is labelled a stock photo; S8 checks a first load while every read fails; S7 and M1 check that the More actions menus, the Remove dialog, its notice and the search Filters stay inside the window at both sizes. The workflow evidence (reference product, ordered steps, screenshots and results) is indexed in [`docs/validation/dayline/evidence/README.md`](../../docs/validation/dayline/evidence/README.md).

### Pictures

`gui/public/img/` holds the evaluation run's pictures: real photographs from Wikimedia Commons, resized, with their source and licence recorded. `dev/collect-pictures.cjs` collects them and `dev/check-pictures.cjs` checks them. The earlier drawn SVG pictures and their generator are gone; the only SVG left is the tab icon, `gui/public/favicon.svg`.

- **What is in the folder:** 940 JPEG files (`e/<edition>.jpg`, 640×384, one for each edition of the evaluation dataset, 45,912,016 bytes in all), plus `index.json` (each edition's and story's picture and alt text) and `credits.json`. The alt text is a short plain description of what the picture shows, written by looking at it (`dev/pictures/descriptions.json`, keyed by Commons title, copied into `subject` in `credits.json`), not the search phrase that found it and not the Commons title, which can name real people and places; the **Picture credits** page shows the title. An edition added later by an `edition.publish` event shows its story's first picture. Outlets have no picture: the page shows an initial. `gui/public/real/` holds 43 stock photographs for the real-news snapshot beside its 4 Commons graphics (a flag, a locator map and two regional maps), each with a `.json` sidecar.
- **Where they come from:** the rules in `dev/pictures/subjects.cjs` match each headline to subjects (a ballpark, a cruise ship, a council chamber, fog on a road), and `dev/pictures/queries.cjs` turns a subject into Commons search phrases, narrow first and the section's setting after. No two files share a Commons picture or the same downloaded bytes. Many sports searches answer with players and crowds, which are rejected, so sports editions mostly show empty grounds and equipment. Many replacements made in review were picked by hand from a wider search and not by these phrases; `credits.json` keeps each one's assignment. A picture the collector picks anew has no description until someone looks at it and adds one, and the checker fails until then.
- **Licences:** CC0, public domain, CC BY and CC BY-SA only, with a named author unless the file is CC0 or public domain; no NC, ND or GFDL files. Of the 1,117 credited files (940 evaluation photographs, 171 real-news stock photographs and 6 real-news graphics): 747 CC BY-SA, 171 CC BY, 137 CC0, 62 public domain. `credits.json` gives each file's Commons title and page, author, licence, licence URL and collection date (none for the 6 graphics the refresh took); the **Picture credits** page lists them, and `LICENSE` says they keep their own licences.
- **Screening:** searches skip titles and descriptions that point at people, logos, drawings or documents. Every shipped picture file (940 evaluation photographs, 171 real-news stock photographs and 6 real-news graphics) has been looked at by eye; the 1,111 photographs at their own size, 640×384, eight to a sheet, and enlarged crops of only a few where something was in doubt. Pictures seen to show real people or parts of them, readable brands, personal, team or venue names, legible number plates, a near-copy of another shipped picture or a subject far from the headline were replaced. The last review replaced nine more evaluation pictures: one with a company name that read as a personal name, one with a pen brand, two with number plates and five that showed the same ground as another edition. An OpenCV 4.11 Haar-cascade face detector was also run over the 940 evaluation and the first 43 stock photographs; the 31 files it flags show no person in the flagged areas. The 145 stock photographs added on 2026-12-11 with the archive were not run through it: each was looked at by eye in three rounds (the collector's first picks, then its re-picks for what was rejected; in each round pictures with lettering or a maker's name, people or parts of them, drawings, prints, maps or documents, or near-copies of another picture were rejected, 101 in all, and 15 editions for which no suitable photograph turned up after three picks were removed from the snapshot and are listed as declined items). The 1,633 rejected Commons titles are kept with their reason in `dev/pictures/rejected.json`, `node dev/check-pictures.cjs` fails if one is shipped or if a shipped picture has no reviewed description, and the collector never assigns them. This does not guarantee a clean set: nothing was looked at above its own size apart from those crops, so small background figures or lettering may remain, as may generic wording on a sign or building (a town hall's own word for itself, a polling station notice), a recognisable real building or skyline, a distant or parked vehicle whose number plate cannot be read, or a maker's mark. Several pictures of the same ground (a ball field, a lawn, a harbour) may also remain: only the look-alikes seen in review were replaced. The subject match is loose: many sports editions show a ball ground, seats, grass or a gull, and some others only a general scene. A file under CC BY or CC BY-SA whose author line is only an address or says the author is unknown is not taken.
- **Re-running:** with `credits.json` and the download cache present, `node dev/collect-pictures.cjs` keeps every picture not since rejected and replaces only the rest. Without the cache (`PICTURE_CACHE`, outside the repository, never committed) it picks again, and Commons search results change over time, so a fresh collection will differ from this one and needs the same review.
- **Files, not assets:** the runtime's assets are capped at 64 files and 1 MiB and Dayline declares no resources capability, so `contribution/assets.catalog.json` records the folders, the collector and the checker in the `dayline.web_pictures` and `dayline.real_news_pictures` extensions.

## Proposal checks and evidence

The walkthrough's report covers all of the following:
- a scripted reference agent's reply to each of the three requests, checked against what each reader saw;
- a trace of every call, joined to run, account, connection and request/event ID;
- the snapshot taken before reset;
- the exact `env.apply_event` call it made.

These replies are reference evidence for the data and tools, not model-agent trials. Only the morning briefing is assembled by code from tool output. The travel and sports replies use hand-written wording, with the outlet names, the saved edition ID and the converted game time filled in from tool results. The walkthrough checks each reply's facts against the editions the reader opened. The report's `reference_reply_sources` says which reply is which.

| Proposal quality check | Evidence |
| --- | --- |
| Open one story from two sections | Walkthrough: `valdora-strike` is reached from the `world` section (World front page) and the `transport` section (section search), then opened with `dayline.story.get` |
| Trace a credited edition | Walkthrough family-travel step (English wire → Spanish source); tests *one story group...*, *Spanish and English airport-strike editions...* |
| Save and remove a recap | Walkthrough sports step; test *saving twice leaves one bookmark...* |
| Private state across two account instances | Walkthrough: two instances, the same event applied to both, identical catalogs, separate history and bookmarks, reset isolation; test *two reader instances...* |
| Event injection, publication order, failure atomicity | Walkthrough and tests *edition.publish inserts...*, *an unknown story, outlet...*, *edition.publish rejects inconsistent timing...*; public verifier |
| Version conflicts, repeat saves, reset | Walkthrough (stale `expected_version`, identical and conflicting `request_id`, conflicting `event_id`, reset to the loaded data and clock); public verifier |
| Morning answers against what each account saw | Walkthrough: Ana's briefing leads with the station interview; Ben's with the library story; neither spends a slot on a reprint |
| Airport facts and sources | Walkthrough: the travel reply names the two confirmed airports, leaves Puerto Claro unresolved, cites El Faro del Litoral and promises nothing about the flight |
| Saved recap ID and user-visible sports response | Walkthrough: the save returns only the ID; the reply and link text carry the ID and the next game in the reader's time zone, and no result |
| Every credit and edition link valid | Seed validation in `src/model.cjs`; test *seed validation rejects...* |

## Real-news snapshot (added after approval)

Added at the reviewer's request on PR #213 (comment 7384416565): a small, dated slice of real, recent news from public sources whose terms permit reuse, shown in the same page through the same Agent tools. The evaluation dataset, the fixtures, the Tasks and the benchmark never load it.

- **What it is:** `data/real-news/`, a Dayline seed in the usual format (`seed.json`, `binding.json`, `policies.json`, `clock.json`, `dataset.json`) with up to 300 editions: the last 7 days of every source, and an archive of Wikipedia's Current events portal from January 2025 on (the committed snapshot: 177 editions, collected on 2026-12-11; see Coverage by month, below), plus `ATTRIBUTION.md` (sources, licences, credits, the share-alike statement, the Wikipedia day pages used and each review) and `refresh-report.json` (what each refresh requested, kept and dropped, with reasons, and each review between refreshes). Its pictures are in `gui/public/real/`, each with a `.json` sidecar naming its kind, credit, licence and source. The reader's reads and saves in it (3 and 2) are synthetic.
- **Sources** (`dev/real-news-sources.json`):

  | Source | Licence | Kind | Taken |
  | --- | --- | --- | --- |
  | Wikipedia's Current events portal (MediaWiki API) | CC BY-SA 4.0 | Wikipedia summary, with the reports it cites | each item's words, wiki markup removed; the first sentence as the headline. The last days of the portal, and an archive of fixed days of every month from January 2025 (below) |
  | NASA, USGS, Federal Reserve Board, CDC (feeds) | Public domain (17 U.S.C. §105), credited; CDC's endorsement notice shown | Press release | title and description, HTML removed |
  | Global Voices (feed, and each item's page) | CC BY 3.0, credited to the authors the item's page names (a guest post to its own author) | Reporting | title and description, HTML removed; items republished under a partner agreement, or bylined by an outside organisation, are left out unless the item states CC BY |
  | Wikimedia Commons | the file's own free licence (CC0, public domain, CC BY, CC BY-SA), credited | Pictures only: a map, flag or chart shown as an illustration, or a stock photograph of an object of the section | a 960 px copy of a graphic; a 640×384 JPEG of a stock photograph |

  The U.S. Bureau of Labor Statistics is listed but not fetched: its site refuses scripted requests, and that is not worked around. Sports and technology have no permitted source of real reporting.
- **Nothing is rewritten:** every headline, byline and text is the source's own, with markup removed (tags, then every HTML entity, then any tag the entities hid); a link carrying its feed's markup is rebuilt without it. Nothing is summarised or generated. An item whose words do not fit Dayline's limits, or still hold markup, is dropped, not shortened.
- **Dates:** each real edition keeps the source's publication time (for a Wikipedia item, its portal day, shown as that date), the source's own update time when the feed has one, when it entered the snapshot (`added_at`), and when a refresh last fetched it. A later refresh that finds changed words for the same item adds a new edition naming the earlier one (`source.update_of`); the earlier one is kept.
- **Archive (January 2025 to the snapshot date):** the reviewer asked for real material in every month. The archive is sampled from the same source, Wikipedia's Current events portal, because it has a dated page for every day and each item cites its news reports. For each earlier month the refresh (`--history`) reads days 4, 11, 18 and 25 and keeps four items (`dev/real-news-sources.json`, the Wikipedia source's `history`): one front page after another, in a rotating order, and within a front page by a hash of the item, never by what it says, so the choice is repeatable and nothing is picked for how it reads. Items must cite at least one report and fit the snapshot's limits without being shortened. An archive item keeps its portal day as its publication date and shows it as that date; its story group is its topic within its month, so no group spans two years. The archive is outside the per-source limit of 30 and is kept by later ordinary refreshes. Items removed at a review (no suitable stock photograph was found for them) are listed in `declined_items` and are never chosen again. The six months with three items instead of four lost one to that review. Agencies' feeds and Global Voices keep only a recent window, so the earlier months have Wikipedia summaries only; December 2026 also has the agencies' releases and Global Voices reporting. Calling `dayline.search` with `published_after` and `published_before` (both inclusive) returns the same counts as the table below.
- **Pictures:** an agency photo is kept only when the feed credits that agency, and a Commons file only when its licence is free and stated, its author is named plainly, and it carries no restriction (personality, insignia). Only graphics are wanted from Commons (maps, flags, charts): the refresh refuses a photograph (a JPEG, or a file its categories mark as one), because beside a news item it would be read as a picture of the reported event, and the review checks every file it keeps. Each Commons file is used once, and files declined in review are listed in `dev/real-news-sources.json` and never taken again. The refresh draws nothing: an edition it leaves without a picture gets one from `node dev/collect-pictures.cjs`, a Commons photograph of an object of its section (coins or an abacus for business, a globe or a compass for world news), labelled **Stock photo** and never presented as a picture of the reported event. Run it, look at every new picture, and commit only then. The refresh's limit of at most 25 downloaded pictures and 4 MB does not count the stock photographs (171 in the committed snapshot, 6,640,742 bytes). Archive items never get a Commons graphic from the refresh (it would cost two requests each): they get a stock photograph too.
- **On the page:** a line under the tabs names the snapshot's last refresh and links to **Sources and licences** (the Outlets page). Each card shows its publisher, the kind of material (reporting, press release, or Wikipedia summary citing its sources), its full publication time or day, "Updated" or "Revised by the source" where they apply, **Original ↗**, and under a Commons picture its author and licence. The edition page's **Source** block has the original link, the cited reports, the four dates, the licence with its link, the credit and any notice. Real editions can be read, saved and removed like any other.
- **Refreshing it (maintainer only, with network):**

  ```sh
  cd apps/dayline
  DAYLINE_REFRESH_CONTACT='<contact URL>' node dev/refresh-real-news.cjs [--days 3] [--history] [--dry-run] [--raw DIR-outside-the-repository]
  ```

  The contact goes into the User-Agent, as Wikimedia asks, and is never written to a file. The script fetches each source at most once a second, validates the new snapshot in a temporary folder and only then replaces `data/real-news/` and `gui/public/real/`; on any failure nothing changes. A source that fails keeps its earlier items. The reviewed mode is this script followed by a person reading `git diff --stat`, `refresh-report.json` and every new picture's sidecar before committing. There is no scheduled refresh. A review between refreshes (an item dropped, a credit corrected, a picture declined) is applied offline by the script's `repair()`, which applies the current rules to the committed snapshot and records the review in `refresh-report.json` (`reviews`) and `ATTRIBUTION.md`; every later refresh keeps it.
- **Coverage by month** (`node dev/real-news-months.cjs [--check]`, counted from `data/real-news/seed.json`, the file the page loads; the reader's 3 reads and 2 saves are synthetic and are not editions, so they are not counted; `tests/business.test.cjs` fails if a month has fewer than 3 editions, and browser sequence R4 asks `dayline.search` for each month and compares):

| Month | Editions | federal-reserve | global-voices | nasa | usgs | wikipedia-current-events |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-02 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-03 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-04 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-05 | 3 | 0 | 0 | 0 | 0 | 3 |
| 2025-06 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-07 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-08 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-09 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-10 | 3 | 0 | 0 | 0 | 0 | 3 |
| 2025-11 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2025-12 | 3 | 0 | 0 | 0 | 0 | 3 |
| 2026-01 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-02 | 3 | 0 | 0 | 0 | 0 | 3 |
| 2026-03 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-04 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-05 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-06 | 3 | 0 | 0 | 0 | 0 | 3 |
| 2026-07 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-08 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-09 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-10 | 4 | 0 | 0 | 0 | 0 | 4 |
| 2026-11 | 3 | 0 | 0 | 0 | 0 | 3 |
| 2026-12 | 91 | 5 | 7 | 5 | 5 | 69 |
| **Total** | **177** | 5 | 7 | 5 | 5 | 155 |

Window 2025-01-01 to 2026-12-11; 177 editions in the snapshot, 0 outside the window.

  The snapshot was collected on 2026-12-11; the latest real item in it is dated 2026-12-11. December has far more than the other months because it holds the portal's last 11 days, which are not sampled.
- **Share-alike:** the Wikipedia-derived records are under CC BY-SA 4.0 and appear only in `data/real-news/seed.json` and in evidence that shows the page. `node dev/check-share-alike.cjs` looks for every 40-character stretch of them anywhere else in the repository; a business test runs it over the package. The MIT licence of the code does not apply to those records.
- **Tests:** `tests/refresh.test.cjs` runs the refresh and a repair offline against hand-written payloads in each feed's format (`tests/fixtures/real-news/`), including every rejected-picture case, a link carrying its feed's markup, entities, and Global Voices' authors and partner content; business tests check the committed snapshot (every link clean, no markup in a text); the browser test's R sequences check the page against MCP, and show a revision with a hand-written test snapshot (`tests/fixtures/real-news/revision/`). Limits of these checks: the Commons-credit checks need at least one Commons picture in the snapshot, so a snapshot without one fails them; and R2's 200 px bar for a headline in a real-news list passes with 5 px to spare in a full-coverage tile at 761×900 (205 px).

## Package map

| Path | Contents |
| --- | --- |
| `app.json`, `package.json`, `service.cjs`, `plugin.cjs` | Manifest, commands, provided launcher, hook exports |
| `tools.json` | The 11 Agent tools with input/output schemas |
| `src/model.cjs` | Seed and edition consistency rules (`validateSeed`, shared `checkEdition`) |
| `src/catalog.cjs` | Lookups, agent-facing summaries and search |
| `src/operations.cjs` | Agent tool handlers |
| `src/events.cjs` | `edition.publish` handler |
| `src/domain-utils.cjs`, `src/diagnostics.cjs` | Shared helpers and the optional diagnostics adapter (IDs and counts only) |
| `schemas/` | Seed, event and state schemas plus the shared dataset/catalog contracts |
| `contribution/` | Contribution declaration, GUI declaration (`gui.json`), dataset provenance, asset catalog (the pictures' provenance) |
| `gui/` | Business web page: `index.html` and its controller `src/app.js`; `public/` holds its photographs (`public/img/`, with `index.json` and `credits.json`), the real-news pictures with their sidecars (`public/real/`), the sections' names (`public/fronts.json`, `public/real/fronts.json`) and the tab icon; `src/view.js` is the legacy reviewer renderer |
| `fixtures/` | Minimal seed (Ana), binding, policies, clock |
| `data/evaluation/` | The 2025-2026 evaluation dataset: seed, binding, policies, clock and its own `dataset.json` |
| `data/real-news/` | The real-news snapshot: seed, binding, policies, clock, `dataset.json`, `ATTRIBUTION.md` and `refresh-report.json` |
| `examples/` | App-only example, approved event, task-data for Ben, real-MCP walkthrough, real-MCP dataset demo, web-page launcher (`web.cjs`) |
| `tests/` | Business tests, the real-news refresh tests (`refresh.test.cjs`, with hand-written feed and page payloads in `fixtures/real-news/`), the hand-written revision test snapshot (`fixtures/real-news/revision/`), the network guard (`no-network.cjs`), App-only harness, verifier cases, schema validator, the time-spread check (`time-spread.cjs`), browser acceptance (`browser.cjs`, not part of `npm test`) |
| `dev/` | Maintainer scripts: the real-news refresh (`refresh-real-news.cjs`, which also applies a review to the committed snapshot offline with `repair()`; its sources and rules in `real-news-sources.json`; one of the two scripts that use the network) and the share-alike check (`check-share-alike.cjs`); scripts that regenerate the schemas, `tools.json`, fixtures, task data and dataset counts (`npm run build:contracts`, `npm run build:fixtures`), build the evaluation dataset (`npm run build:dataset`), collect and check the web page's photographs (`npm run collect:pictures`, which uses the network and macOS `sips`, and `npm run check:pictures`; search phrases and rejected files in `dev/pictures/`) and report the dataset's coverage (`npm run dataset:coverage`). Not run by the verifier; the business tests check the dataset's counts and hash. |

## Limitations

- Text editions only: no video, audio or paywalls. No attachments or media: resources are not used. The evaluation run's pictures are real photographs from Wikimedia Commons that stand in for the kind of subject a headline names: they are not photographs of the invented events, places, teams or people, and some match only loosely. The real-news snapshot's pictures are agency photos credited to the agency, Commons maps, flags and charts shown as illustrations, and Commons stock photographs of an object of the section, each labelled; none is presented as a picture of the reported event.
- Story groups are assigned by the fixture or event author; there is no automatic clustering.
- No live ingestion: the real-news snapshot changes only when a maintainer runs the refresh and commits it, and Tasks and the evaluation dataset use synthetic records only. The only outside links are the real-news items' Original, cited-report, licence and source links and the pictures' Commons and licence links, which open in a new tab.
- One reader account per App instance; the public catalog is copied into each instance, so Infra applies every event to every reader instance.
- Search matches the start of words; there is no ranking or stemming.
- In the evaluation run on a phone, a row keeps Save and More actions beside its text, as the layout pairs measured it: at 390×844 the narrowest headlines are 134 px wide in History, search results and full coverage (238 px on the front pages). Changing it would change the measured phone pairs. The real-news run, whose rows also carry Original ↗, puts the actions under the text.
- The web page is a local, single-reader page for the loopback Web Host: no sign-in, notifications or following, and no reviewer console. Search shows the first 50 matches. The open page re-reads every 3 seconds: a write made in the moment between a change elsewhere and that re-read is refused as stale, and the reader repeats it.
