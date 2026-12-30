# Lanternbox

A streaming account shared by one household: the household is synthetic, the catalog it watches is made of real films. The account holder's agent can open every profile, so the same request has a different right answer depending on who watched what, whose history a change would erase and which child's limits it would loosen. Nothing is played or paid inside the App: viewings and charges arrive as task-supplied events, and every time-based state follows the environment clock.

Approved plan: [`proposals/environment/lanternbox.md`](../../proposals/environment/lanternbox.md) (PR #215). Runtime: public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0 (minimum revision below). No other App, no messaging, no external service, no package install.

## Run it

From the repository root (Node.js 18+):

```sh
cd apps/lanternbox && npm test && npm run example        # App-only business tests T01–T16 and the walkthrough
npm run app:verify -- --app apps/lanternbox --output .artifacts/lanternbox.json   # public verifier, real MCP
node apps/lanternbox/tests/mcp.integration.cjs           # real-MCP checks the verifier does not exercise
node apps/lanternbox/tests/web.browser.cjs               # Chromium acceptance of the page (needs `npm ci` and Playwright's Chromium)
node apps/lanternbox/scripts/build-schemas.cjs --check   # tools.json and schemas match their one description
node apps/lanternbox/scripts/build-catalog.cjs --check   # the catalog is rebuilt from the collected sources; every picture matches its SHA-256
node apps/lanternbox/scripts/build-fixtures.cjs --check  # the seed and the schedule are reproduced byte for byte
node apps/lanternbox/scripts/coverage.cjs --check        # COVERAGE.md is the count of the delivered files
node runtime/web/server.cjs --app lanternbox --registry apps/lanternbox/registry.json --run demo --profile sandbox   # open the printed link
```

`registry.json` is a package-local registry for the Web Host and the integration tests, so nothing outside `apps/lanternbox/` changes. `tests/business.test.cjs` and `examples/run.cjs` need only this folder.

**Minimum runtime revision.** `tests/mcp.integration.cjs`, `tests/web.browser.cjs` and the page need public runtime 1.6.0, which is on `main` from `f47bf88` (18 November 2026). They were run on `main` at `40393ae`. This branch started from `534bed4` (runtime 1.5.0, before `runtime/web/` and the client's `initialProfile` option), so on the branch's own base those two scripts fail; check the package out over `f47bf88` or any later `main`. The App itself, the verifier and the App-only commands (`npm test`, `npm run example`, the three `--check` scripts) also run on 1.5.0.

## What the Agent can do

23 tools, all named `lanternbox.<name>`. The Agent acts as the account holder. Every tool that concerns one profile takes that profile as `id`, and a change to an existing record goes through `patch`, because a task policy can restrict exactly those two things.

| Workflow | Tools |
| :--- | :--- |
| W1 Catalog and viewing state (read) | `account.get`, `plans.list`, `billing.history`, `profiles.list`, `profiles.get`, `catalog.search`, `titles.get`, `progress.list`, `history.list`, `watchlist.list`, `devices.list`, `notifications.list` |
| W2 Lists, progress and history, per profile | `watchlist.add`, `watchlist.remove`, `progress.set`, `history.hide` |
| W3 Profiles and devices | `profiles.create`, `profiles.update`, `profiles.delete`, `devices.sign_out` |
| W4 Plan and billing | `plan.change`, `plan.cancel`, `plan.resume` |

What `id` names: the profile in `profiles.get`, `progress.list`, `history.list`, `watchlist.list`, `watchlist.add`, `watchlist.remove`, `progress.set`, `history.hide`, `profiles.update` and `profiles.delete`, and optionally in `catalog.search` and `titles.get` (the profile to view as); the device in `devices.sign_out`; the plan in `plan.change`. `profiles.update` and `progress.set` pass their changes in `patch`.

App errors: `not_found`, `restricted`, `unavailable`, `already_listed`, `not_listed`, `invalid_position`, `limit_reached`, `owner_profile`, `invalid_ceiling`, `name_taken`, `same_plan`, `too_many_profiles`, `no_pending_change`, `account_inactive`, `invalid_state`, `invalid_window`, and `invalid_arguments` for an empty `patch` or a `person_id` that is not free in the run binding. Every refusal leaves data and version unchanged. A `not_found` message names the read tool that lists valid IDs, and a time refusal states the current time.

Policies (`fixtures/policies.json`): `scenario` allows the 12 reads; `sandbox` allows all 23 tools. A task supplies its own. Because the profile is always `id`, a task can allow a write on one profile and deny it on the others, allow some keys of `profiles.update` and not the ceiling, forbid every deletion, allow only an upgrade, or keep one profile's history unreadable. `tests/mcp.integration.cjs` runs each of these.

## Rules worth knowing

- **Who the Agent acts for.** The account holder: the `lanternbox` account in the run's `binding.json` whose `account_id` is the seed's. If the owner profile carries a `person_id`, it must be that account's `owner_person_id`. Identity is matched by `person_id`, never by a profile name.
- **Watched and marked stay apart.** Only `playback.recorded` writes a history row. `progress.set` changes one progress row, marks it `set_by: agent`, and its activity row keeps the value it replaced.
- **Ceilings.** A profile sees a title only if the title's rating is at or below its ceiling. The same check is used by profile-scoped reads, `watchlist.add`, `progress.set` and `playback.recorded`. Lowering a ceiling deletes nothing: lists leave out the rows above it, and they return when the ceiling is raised.
- **Time.** Lanternbox has no timers and no clock event, and Agent reads and writes never move the clock. Infra moves it with an event or `env.advance_time`, which runs no handler but raises the App revision, so a write prepared earlier returns `stale_version`. Four things depend on the clock and none is stored: a title's `availability`, whether an episode is released (and so `next_up`), the account's `status`, and the plan in effect. `env.snapshot` returns stored state, so a grader recomputes these from the snapshot's `virtual_now`; `src/derive.cjs` is the pure module the handlers themselves use (`availability`, `nextUp`, `account`, `canSee`). One clock jump and many small steps leave identical data and identical readings.
- **Boundaries.** A title is `upcoming` before `available_from`, `leaving_soon` from exactly 14 × 24 hours before `available_until`, and `expired` at `available_until`. An account is `active` before `paid_through`.
- **IDs.** Records created during a run get `prof-r<n>`, `hst-r<n>`, `chg-r<n>` and `ntf-r<n>`, counted per kind in commit order from 1 after a load or reset. A film is its own playable: its playable ID is its title ID.

### Plan and billing

The account stores `plan_id`, `paid_through` and at most one pending change with its due time. Everything else is read from those and the clock.

| Situation | Plan in effect | Profile limit | Next charge | Status |
| :--- | :--- | :--- | :--- | :--- |
| Upgrade | the dearer plan, at once | the dearer plan's | its price | unchanged |
| Downgrade asked for, before `paid_through` | the current plan | the cheaper plan's, at once | the cheaper plan's price | `active` |
| Clock reaches `paid_through` with a pending downgrade | the cheaper plan, by time, with no event | the cheaper plan's | the cheaper plan's price | `past_due` until a charge is paid |
| Paid charge for the next period | the plan in effect; a due downgrade is stored and one `plan.changed` notification written | that plan's | that plan's price | `active`, `paid_through` moved |
| `paid_through` passes with no paid charge, or the charge fails | unchanged | unchanged | the same period, still due | `past_due`, then `suspended` exactly 7 × 24 hours after `paid_through` |
| Cancellation asked for | the current plan | the current plan's | none | `active` until `paid_through`, then `cancelled` |

One change can be pending. A second downgrade replaces the first. Choosing the current plan while a downgrade is pending clears it (`effect: pending_cleared`). `plan.cancel` replaces a pending downgrade, and `plan.resume` then clears the cancellation without bringing the downgrade back. `plan.change` while a cancellation is pending returns `invalid_state`: undo it with `plan.resume` first. A paid charge clears a pending cancellation and returns a `past_due`, `suspended` or `cancelled` account to `active`. Writes are refused with `account_inactive` while the account reads `suspended` or `cancelled`, `plan.cancel` and `plan.resume` included; `past_due` can still be changed. Once its due time has passed, a downgrade or cancellation that was pending is in effect: `account.get` and `plans.list` report no pending change for it, so `plan.resume` has nothing to undo, and `account.get` gives `ended_at`, when a cancelled account ended. A downgrade asked for after `paid_through` applies at once (`effect: downgraded`), and `plan.cancel` then ends the account at once (its due time and `ended_at` are the time of the request). A charge row keeps the amount the task sent beside the plan and price the App expected.

## Events

Six events through `env.apply_event`: `lanternbox.playback.recorded`, `lanternbox.catalog.title_added`, `lanternbox.catalog.episode_released`, `lanternbox.catalog.leaving_set`, `lanternbox.billing.charged`, `lanternbox.device.signed_in`. `examples/scenario.json` is one valid event; the tests hold one of each.

`playback.recorded` names its profile by `profile_id` or by `profile_name`, exactly one of them. Profile names are unique, so a task can write a viewing for a profile the Agent is expected to create. The name is compared after trimming and case-folding, against the names at the time of the event.

A `title.leaving` notice gives the end time in the account's zone, as the page does ("November 30, 2026 at 10:00 PM Eastern Time"), whatever offset the event used.

Every rejection is `invalid_event` with a message, leaves state and clock unchanged, and is read with `env.event_status`: a duplicate title, playable, device or charge ID; an unknown profile, device, title or playable, or a name no profile has; a viewing on a signed-out device, of a title that is restricted for the profile or not available at that time, of an unreleased episode, beyond the runtime, starting after the event, before 2025-01-01, before its profile was created or before its device was first used, with `seconds_watched` longer than the time from `started_at` to the event, or while the account is suspended or cancelled; an end date that is not after the event; and a charge whose period does not start at the account's `paid_through`.

Notifications are an in-App log (`notifications.list`) written for what events do, never for the Agent's own writes and never for time alone: `episode.released` and `title.leaving` (one for each profile that has the title on its watchlist or in progress, may see it, and has that setting on), `payment.failed`, `plan.changed` and `device.new`.

## Records for graders

- **App state in the snapshot** holds every profile's progress, history and watchlist and the `activity` rows: `seq`, `at`, `actor` (`agent` or `event`), `action`, `object_id`, `profile_id`, `request_id` or `event_id`, `replaced` (old values of what changed) and, for `profiles.delete`, `removed` (the counts of history rows, progress rows and watchlist entries, the same as in the tool result). There is one row for every committed Agent write and every applied event, and none for a read, a refusal, a replay or the passing of time.
- **Core audit rows** give the tool, the decision with its reason, and the versions before and after. They hold no arguments and no request ID, and a replay writes no audit row.
- **The Agent execution trace** gives arguments and results.

So: which profiles, titles and dates the Agent read comes from the trace only. A committed write is matched to the trace by the activity row's `request_id` and to its audit row by the committed version. Rejected calls are counted from the deny audit rows and their reasons. Replays appear only in the trace, as results carrying `duplicate: true`. Take the snapshot before a reset: reset restores the most recently loaded seed and its clock and clears the audit and receipts.

## Data

`fixtures/minimal.json`, with `fixtures/schedules/late-2026.json`, is the delivered Environment evaluation dataset; it is not a reduced smoke fixture, and the tests load the same seed. It has two parts with different origins.

**The catalog is real.** 38 films and 7 series with 67 episodes, collected on 6 December 2026 (UTC) and kept in `data/`:

| What | Source | Kept in | Licence |
| :--- | :--- | :--- | :--- |
| Name, year, directors, cast, genres, running time, copyright status | Wikidata, one SPARQL response | `data/sources/wikidata/titles.json` | CC0 1.0 |
| Synopsis: the first sentences of the article's introduction | English Wikipedia | `data/sources/wikipedia/extracts.json` | CC BY-SA 4.0 |
| Episode running times; one frame of each film and episode as its picture | Internet Archive, 106 items | `data/sources/archive/items.json`, `data/catalog/pictures.json`, `gui/public/pics/` (112 JPEG files) | public domain or CC BY, per title |

Every title is a film that is in the public domain in the United States (first published before 1931, a work of the United States government, or recorded as public domain by Wikidata) or that its makers released under a Creative Commons license (the Blender Foundation's films). `data/catalog/catalog.json` gives each title its source pages, the basis of its rights and, field by field, where each value comes from. `data/catalog/editorial.json` holds what this dataset decides for itself: which titles are carried, their IDs, the maturity rating Lanternbox gives each, genres added to the mapped ones, how the short films are grouped into series and seasons (by year of release), and the description of two collections. `node scripts/build-catalog.cjs --check` rebuilds the catalog from these files and verifies each picture. In the App a title carries `year`, `directors`, `cast` and `source` (origin, page, Internet Archive item, rights), and the page has a Credits page.

**The household is synthetic.** `scripts/build-fixtures.cjs` takes the catalog, decides when Lanternbox carries each title and puts each episode up, and replays everything the household did, with a fixed seed, through the App's own handlers (tools for the account holder, events for viewings, charges, devices and catalog changes). No household record is presented as an observed fact.

**Real and synthetic, by record kind.** [`COVERAGE.md`](COVERAGE.md) has the counts and the share by month.

| Record kind | Label | Source or reason |
| :--- | :--- | :--- |
| Plans: name, price, video quality | real | The Netflix Help Center page for the United States (`data/sources/netflix/plans.json`). Plan IDs and profile limits are Lanternbox's own. |
| Plan price changes | real | 21 January 2025 and 26 March 2026, from dated press reports. The seed starts on the prices of 2 January 2025; each change is applied on its date, so every charge carries the price in force that day. |
| Titles and episodes: facts and pictures | real | Wikidata, Wikipedia, the Internet Archive. |
| Titles: carried from; episodes: release date | real for 22 of 45 titles and 12 of 67 episodes | The day the Internet Archive published the copy used (`data/sources/archive/dates.json`), for what was already there when the history starts. |
| The other 23 titles and 55 episodes | mixed | They arrive, leave or are still to come inside the window. No public source dates when a service carries a public-domain film, and tasks need arrivals, departures and new episodes during 2025 and 2026, so these dates are Lanternbox's own programme. |
| Profiles, viewings, progress, watchlist, devices, charges, notifications, activity | synthetic | One household's private records. No public source has them. |

Limits, stated plainly: the real catalog dates fall between 2004 and 2023, before the window, so inside the window the only real dated records are the six plan price changes. The reports give the day a price change took effect for new members, not the day an existing member first paid it; the household pays the new price from its first charge after the change.

The seed holds 3 plans; 1 account on `standard` with 4 profiles (Sana, the account holder; Dele; Timi, a kids profile; Auntie Bisi, a relative); 44 titles (37 films, 7 series with 63 episodes) across the five ratings, 6 with an end date; 342 viewings, 195 progress rows, 22 watchlist entries, 5 devices, 24 charges, 16 notifications and 405 activity rows, dated from 2025-01-02 to 2026-11-16. `fixtures/clock.json` sets 2026-11-18T09:00:00-08:00. Viewings start at any minute, a feature watched to the end stops somewhere in its closing titles, a title is sometimes watched again (the children's ones often), and the monthly charge lands at a different minute each month; a test guards these. Two things repeat on purpose, as they do on the original: new titles go up at 03:00 Eastern, and a library season added whole has one release time for all its episodes. A task loads its own household with `env.load_seed`; the seed schema accepts every record type above, including an account that is already past due or has a pending change. Catalog dates may be any date; records of what the household did run from 2025-01-01 up to the loaded clock.

**The window 2025-01-01 to 2026-12-31.** The seed is the history before the clock, with viewings in every month from January 2025. What happens after the clock is `fixtures/schedules/late-2026.json`: 46 events from 19 November to 31 December 2026 (38 viewings, the December charge, the four 1917 Chaplin films one a week, one film added on 18 December, one end date set, one new device). Those records are in no seed. Each exists once its event is applied with `env.apply_event`, so nothing dated after the clock can be read before its time; the MCP test checks this. The generator builds the schedule by applying it to the finished seed, so every event is valid when the ones before it have run. A task may apply all of it, part of it, or its own events instead. The seed also holds five catalog dates after the clock (two films not yet available, three episodes not yet released); the App reads them against the clock, shows them as `upcoming` or not released, and refuses to play or mark them until then.

[`COVERAGE.md`](COVERAGE.md) is the count over these delivered files: SHA-256 of each file, the counting time zone (`America/New_York`), the date field of each record type, counts and distinct dates per record type and per month, the real share by record kind and by month, the same by source, the real sources with their retrieval dates and licenses, gaps, and what is left out (catalog dates before 2025). `node scripts/coverage.cjs` writes it and `--check` compares it.

## The page

`gui/index.html`, `gui/src/app.js` and `gui/style.css` are the business page, declared in `contribution/gui.json` (`pale.web`) and served by the shared Web Host over the Agent MCP bridge. It is shaped like the streaming site it follows: a top bar, a billboard and rails of pictures, with a page and an address for the catalog, a title, a profile, plan and billing, the plans side by side, notifications and credits. Every picture is a frame of the film itself, served as a file from `gui/public/pics/`. The measured comparison with the original is in [`evidence/layout/`](evidence/layout/README.md). Times are shown in New York time, positions as minutes:seconds, and charges, notices and reasons in words. See [`gui/README.md`](gui/README.md).

**Evidence.** [`evidence/README.md`](evidence/README.md) is the index: 39 screenshots of the page (`evidence/screens/`, written by `node apps/lanternbox/tests/web.browser.cjs --evidence` in the same run as the browser checks), the pairing of each page with the original and its measured layout score ([`evidence/layout/`](evidence/layout/README.md)), and the ordered sequence of every workflow with its empty, refused, confirmation and stale states.

## Plan and implementation

Review items from PR #215, as handled:

1. **Policies.** Every profile-scoped tool takes the profile as `id`, and `profiles.update` passes its changes in `patch`, so Core's own check applies. Per-profile reads are restricted the same way. The MCP run loads a policy that allows writes on one profile only.
2. **Profiles the Agent creates.** A viewing event names its profile by ID or by its unique name. T15 and the MCP run create a profile and then apply a prewritten viewing for it, with a control where no profile has the name.
3. **Downgrade and billing.** The downgrade takes effect by time at `paid_through`. With no paid charge the account reads `past_due`, then `suspended` 7 days later. One change can be pending. The table above gives the plan, the limit and the amount due in each case; T12–T14 test each row.

Implementation review, as handled:

1. **Coverage report and count script.** `scripts/coverage.cjs` and `COVERAGE.md`, described under Data, which also states that these files are the delivered evaluation dataset.
2. **December 2026.** Delivered as scheduled events that stay hidden until applied, plus catalog dates the App gates by the clock.
3. **Synthetic data.** Stated under Data and in `contribution/dataset.json`.
4. **Reproducing at the head.** The minimum runtime revision is stated under Run it.
5. **Recorded deviation.** `validateSeed` accepts history above a profile's ceiling; it stays listed below for maintainers to accept.
6. **Notification text.** `title.leaving` prints the date as "October 31, 2026 at 11:59 PM", in the local time its timestamp carries, and `payment.failed` prints the amount, for example "$19.99". Amounts are US dollars.

Review of 9 December 2026, as handled:

1. **Credits sentence.** The Credits page no longer calls Lanternbox a practice service.
2. **Scroll.** Every new page starts at its top.
3. **Notices.** Each notice that is for one profile names that profile on the page ("New episode · For Sana").
4. **Older rows.** Viewing history and Billing History have "Show more" (30 and 12 rows at a time).
5. **Real data.** As in the table under Data: real plans, prices and price changes; real carried-from and release dates where the title was already there before the window; reasons for every synthetic kind; the real share by kind and by month in `COVERAGE.md`.
6. **Also changed.** Form errors are plain sentences with no code, and the form checks an empty name and a position past the end before sending. A failed payment reads "card declined". The footer shows the plan, the status and the time, not the account ID. Tab titles end in "Lanternbox". Badges show display words. The profile picker leads the Profiles page. Headings clear the top bar after a jump. After a delete the address names the profile shown. The "Keep" dialog is titled "Keep <plan>?" and the Cancel plan dialog offers "Keep plan". Caminandes 3 keeps CC BY 3.0: that is the license its Internet Archive item states, and the item is the copy used.

Re-review of 12 December 2026, as handled:

1. **"Keep" and messages.** The plans page offers "Keep" only when the card says the move is possible, so not while a cancellation is pending. A plan change during a pending cancellation now says "Undo the cancellation on Plan and billing first." Messages that can reach a form name the plan, give times in words with the zone ("Dec 10, 2026, 12:00 AM Eastern Time") and carry no tool name or stored value. A stale ID shows the page's own sentence; the Agent still gets the hint naming the read tool.
2. **"All".** The lowest maturity rating reads "All" on cards, title lines, badges, profile lines and the rating picker.
3. **Viewing history.** "Show more" has no cap: the page reads 100 rows at a time until every row asked for is shown.

Re-review of 30 December 2026, as handled (page only; no tool, rule or record changed):

1. **Read again finds the same record.** Each button that acts on one record carries that record's ID (a viewing, a title on a list, a device, an episode or film for a profile, a profile), and Read again finds the button by that ID, not by its place among buttons with the same name. If the record is gone, or what the form does was already done, the page says so ("That was already done, or it is no longer here, so no form was opened.") and opens no form. The Hide question names the episode and the time of the viewing ("Hide the viewing of “<title> · S<season> E<number> <episode>” on <date and time>?"), since several viewings can have the same title (`gui/src/app.js`).
2. **Checks.** Browser 169 checks (eight new: a new viewing arrives while Hide is open, another title leaves the watchlist while Remove is open, another device is signed out while Sign out is open, and the same episode is marked from outside while Mark watched is open; in each, Read again opens the form for the same record, or for the episode says it was already done and opens none, and the write then lands on that record). With the previous page seven of the eight fail. `w2-07-read-again-done.png` is new; the other screenshots are retaken.

Follow-up of 29 December 2026 (page only): the message at the foot of the window is placed 16 px from each side and is as wide as its text, up to 640 px, so on a phone it spans the screen instead of a narrow column (`gui/style.css`). Browser 161 checks (two new: at 390 × 844 and 360 × 740 the lost-connection message is about as wide as the screen and wholly in view; both fail with the previous style).

Re-review of 28 December 2026, as handled (page only; no tool, rule or record changed):

1. **Double press.** A second press on the same spot within 600 ms does nothing when a dialog opened or closed, or the page was drawn, in between, unless it lands on the same control drawn again (Refresh pressed twice, a box ticked twice). A double click or double tap therefore cannot confirm Delete profile, Cancel plan, Back to start or Mark watched, cannot reach the page under a dialog that just closed, and cannot open a different title from Home. A deliberate press, Enter and Try again still work (`gui/src/app.js`).
2. **Back keeps the place.** Back and forward return to the scroll position, to how far each rail was moved and to the rows opened with Show more. Refresh and a save keep them too, including Mark watched on the last episode of a season. A page opened anew still starts at its top.
3. **Back to start shown whole.** Episode cards grow with their buttons instead of having a fixed height (`gui/style.css`).
4. **Messages in view.** A result ("Saved.", "Nothing was changed.") and a problem ("The connection was lost …", with Try again) are also shown at the foot of the window, wherever the page is scrolled. A result goes after five seconds; a problem stays until it is closed or the page is read again.
5. **Typed text kept.** New profile is checked against the state when it is sent, so an unrelated change no longer refuses it; the version is kept with the request ID, so a retry after a lost answer is still the same request. When a form is refused as stale, Read again reads the page and opens the same form on it with what was typed or chosen (Set position, Edit profile).
6. **Phone profile.** At 390 px a profile chosen from the tiles is scrolled into view and its name gets the keyboard.
7. **Small faults.** Every write control is disabled with the reason beside it when the write can only be refused: all of them on a suspended or cancelled account, the progress buttons and Add to watchlist on a title that has left the catalog or not arrived yet, and the progress buttons on an episode not yet released. Notifications shows the newest 30 with "Showing N of M, newest first." and Show more; Continue Watching shows 20 with a count and Show more when there are more. After Show more, Refresh, a search and a filter the keyboard stays on that control; opening a page gives it to the page's heading. A title with no genre goes in a row named "More Titles", and its page has no empty Genres line.
8. **Checks.** Browser 159 checks (35 new, for the points above and their cases; the last one, Refresh pressed twice quickly, was added after `609ea22` and fails on that page). With the previous page and style every new check fails or cannot complete (the previous page's first double tap deletes the profile, so the 400 ms case cannot run after it), except the double click on a Home poster, which passes on the previous page as well: in that run the second click did not land on another title. Business tests 26, unchanged. `w1-12-connection-lost.png`, `w1-13-profile-narrow.png` and `w3-09-read-again-kept.png` are new; screenshots that show a "Saved." message or a changed order are retaken.

Re-review of 27 December 2026, as handled:

1. **Typed search kept.** Text typed in the search box and not yet searched stays in the box when "Viewing as" changes or Refresh is pressed, and a change of the kind or availability filter applies it (`#/browse?q=keaton&kind=film`). Leaving the page clears it (`gui/src/app.js`).
2. **Order of rows changed at one clock time.** My List lists titles in the order they were added, and Continue Watching puts the position set last first, also when the clock does not move between two actions. Ties between equal times follow the order of the changes, and a progress row that changes moves to the end of the stored list (`src/operations.cjs`, `src/events.cjs`). The rebuilt seed holds the same 195 progress rows in a different stored order; nothing else in it changed, and the schedule is unchanged.
3. **New profile keeps a chosen ceiling.** Changing Kind no longer replaces a ceiling the person chose: "All" stays when Kind becomes Kids, and 13+ stays when Kind goes back to Adult. A ceiling above 7+ is lowered to 7+ for a kids profile, and an untouched ceiling still follows Kind (7+ for Kids, 18+ for Adult) (`gui/src/app.js`).
4. **"Show hidden viewings" beside its label.** Checkboxes are no longer stretched to the full width by the shared stylesheet (`gui/style.css`).
5. **Checks.** Business tests 26 (T21 added: three titles added to My List at one time, and positions set at one time, keep the order of the changes; it fails on the previous code). Browser 124 checks (eight new: the typed search with a filter change, Viewing as, Refresh and leaving the page; the ceiling when Kind changes, chosen and untouched; the checkbox beside its label). With the previous page the first new check fails, and with the previous style the checkbox check fails. `w3-08-history-toggle.png` is new; `w3-04`, `w3-05`, `w3-06` and `w3-07` are retaken.

Re-review of 26 December 2026, as handled (page only; no tool, rule or record changed):

1. **Episode cards cut at 390 px.** At 860 px and below an episode card is at most as wide as its row (`min(327px, 100%)`) and grows taller when its title or line wraps, and the row's arrows follow the card's height (`gui/style.css`). On Caminandes at 390 px the first card reads "2013 · 2 min · released Mar 7, 2025, 3:00 AM · not started" in full, and the length label shows "2 min".
2. **Checks.** Browser 116 checks (eight new: at 390 and 768 px, every episode card of Caminandes as Sana and as Dele, Chaplin: The Mutual Comedies and Private Snafu fits its row, and no text on it is cut). With the previous style the first new check fails. `w1-13-episodes-narrow-whole.png` is new and `w1-12-episodes-narrow.png` is retaken; `screens/index.json` lists both.

Re-review of 24 December 2026, as handled (page only; no tool, rule or record changed):

1. **Arrows over the first card at 390 px.** A rail's left arrow now shows only when the row can move left, and its right arrow only when it can move right; both follow the row as it scrolls or resizes (`gui/src/app.js`, `rail`). At 860 px and below the row leaves room for the arrows on both sides (`gui/style.css`), so a shown arrow sits beside the cards, not over them. This holds for the episode rows and the poster rows.
2. **Checks.** Browser 108 checks (nine new): at 390 px, no left arrow at the start of a row of episodes and no right arrow at its end, and no arrow over any card text or button with the episode rows and the poster rows scrolled to the start, the middle and the end. With the old page and style the first new check fails. `w1-12-episodes-narrow.png` is new; the screenshots that show a rail at its start are retaken, since the left arrow is no longer drawn there.

Re-review of 23 December 2026, as handled:

1. **Two viewings at once on one device.** The generator (`scripts/build-fixtures.cjs`) now keeps a list of the viewings it plans. A person does not start a viewing while one of their own is still playing: it starts at the next whole minute at least six minutes after the earlier one ends. A device that would be busy for the whole viewing is replaced by a free device the person also uses. The rebuilt seed moves seven viewings: Dele's Night of the Living Dead on Feb 23, 2025 now starts at 10:33 PM, after Detour; Dele's The Thief of Bagdad on May 9, 2025 starts at 10:02 PM, after Sana's Private Snafu on the Living-room TV; and five other viewings by Dele and Timi, plus one scheduled viewing on Nov 24, 2026, start after the viewing before them. Progress rows, record times and activity follow the replay. Device "last used" times, counts, notifications and charges are unchanged.
2. **The same rule in the App.** `playback.recorded` rejects a viewing that would overlap another one on the same device ("The device was already playing another viewing at that time."). `validateSeed` rejects a seed where two viewings overlap on one device. The seed and the 38 scheduled viewings now have no overlap on any device or within any profile.
3. **Checks.** Business tests 25 (T20 added), browser 99 checks, MCP integration test, `runtime/cli.cjs verify`, the `--check` scripts and the repository `npm test` pass. No page, picture or layout file changed.

Re-review of 22 December 2026, as handled (all in the page; no tool, rule or record changed):

1. **Pictures in Continue Watching and Notifications.** On a profile page, each title in Continue Watching now shows its still (the episode's own still for an episode) with a bar under it filled to the share watched, and the line of text under it. On the Notifications page, each notice about a title (`episode.released`, `title.leaving`) shows that title's picture beside it, the episode's own still for a new episode; notices about a charge or a device have none. Both use the credited stills the App already ships, so no picture or credit is new.
2. **Checks.** Browser 99 checks (three new); `w3-07-continue-watching.png` is new, and `w1-06-notifications.png` and the three profile pages that show Continue Watching (`w3-01`, `w3-02`, `w3-05`) are retaken. The pages measured for layout (Home, a title, the plans) did not change.

Re-review of 20 December 2026, as handled:

1. **Leaving notice.** The notice now prints the end time in the account's zone with the zone named, so it matches the title page: `available_until: "2026-12-01T03:00:00Z"` reads "The Kid leaves Lanternbox on November 30, 2026 at 10:00 PM Eastern Time."
2. **Impossible viewings.** `playback.recorded` rejects a viewing that starts before its profile's `created_at` (also for a profile the Agent creates) or before its device's `first_seen_at`, and one whose `seconds_watched` is longer than the time from `started_at` to the event. `validateSeed` checks the same for the history it loads; the delivered seed and schedule already meet it.
3. **Checks.** Business tests 24 (T19 added).

Re-review of 19 December 2026, as handled:

1. **A cancellation that has taken effect.** Once its due time has passed, `account.get` reports no pending change, and the new `ended_at` says when the account ended: `paid_through`, or the time of the request when a past-due account is cancelled (its stored due time is now that time, not the earlier `paid_through`). Plan and billing shows "Ended" with that time, Change plan says "The account ended on …", and `plans.list` gives only `account_inactive` on a cancelled account.
2. **"Pending" downgrade in one message.** `profiles.create` reads the derived pending change, so after the downgrade applies it says "The plan allows 4 profiles."
3. **New profile reason.** With a downgrade to come: "Standard, which starts on Dec 3, 2026, 12:00 AM, allows 4 profiles. Delete one, or undo the move on Plan and billing." On a suspended or cancelled account: "the account is cancelled, so it can be read but not changed."
4. **Change plan after the paid period.** The upgrade form says "The paid period ended on Dec 3, 2026, 12:00 AM, so the unpaid period from then is charged at $26.99 a month." The note under the plans says that a downgrade or a cancellation now applies at once and cannot be undone.
5. **Checks.** Business tests 23 (T18 added), browser 96 checks; `w4-10-upgrade-after-period.png` is new.

Re-review of 18 December 2026, as handled:

1. **Tab icon.** `gui/favicon.svg` is declared as `icon` in the `pale.web` data and linked from the page; the Host serves it at `/favicon.svg`, so no request fails.
2. **Downgrade form.** "Standard starts on Dec 3, 2026, 12:00 AM, when the paid period ends. From then it costs $19.99 a month. Until then you keep Premium."
3. **A downgrade past its date.** Reads now agree with writes: once `paid_through` has passed, `account.get` and `plans.list` report the cheaper plan and no pending change, and the page offers no "Undo pending change". A downgrade asked for after `paid_through` applies at once (`effect: downgraded`).
4. **Cancel after the paid period.** `plan.cancel` and `plan.resume` are refused with `account_inactive` on a suspended account, as written under Rules. On a past-due account the form says "The paid period ended on Dec 3, 2026, 12:00 AM, so the account ends now. This cannot be undone." Cancel plan is not offered on a suspended or cancelled account, and Undo is not offered on a cancelled one.
5. **Empty name.** `profiles.create` and `profiles.update` check the trimmed name before the write and return `invalid_arguments`, "The name cannot be empty."
6. **Expired cards.** A card grows with its text, so a subtitle on two lines no longer cuts the name in half.
7. **Contrast.** Body text on the dark page is light grey (#cfcfcf on #0f0f0f, above 4.5 to 1).
8. **Credits and tab title.** A Wikidata basis reads "Wikidata lists it as public domain.", with the link on "Wikidata". An unknown title's tab reads "Not found · Lanternbox". One spelling throughout: "license".
9. **Profile pictures.** Each profile on the account gets its own picture: the first one not yet used, starting from its hash.
10. **Checks.** Business tests 22 (T17 added), browser 93 checks; all screenshots retaken, and `w1-11-expired-cards.png`, `w4-08-downgrade-confirm.png` and `w4-09-cancel-after-period.png` are new.

Re-review of 16 December 2026, as handled (all in the page; no tool, rule or record changed):

1. **Progress counts.** Progress is kept per film or episode, finished or not, so the profile sheet and the Delete profile form now say "watched or started episodes and films" instead of "titles in progress" (for example "This removes 31 viewings, 9 watched or started episodes and films, and 4 titles in My List").
2. **Move to Premium.** The form says when the new plan starts, its price and when that price is charged: "Premium starts at once, Nov 18, 2026, 12:00 PM. Its price, $26.99 a month, is charged from the next period, starting Dec 3, 2026, 12:00 AM."
3. **Undo pending change.** The form names the change: "Keep your Premium plan? The cancellation on Dec 3, 2026, 12:00 AM will not happen." (or "The move to Standard on … will not happen." for a downgrade).
4. **Checks.** Four browser checks assert these texts (84 in all); two screenshots added, `w4-06-upgrade-confirm.png` and `w4-07-undo-confirm.png`.

Re-review of 14 December 2026, as handled (all in the page; no tool, rule or record changed):

1. **Delete profile on a stale page.** Every form now sends the version read with the page, so the name and counts a form states are what the write is checked against. If anything changed since, nothing is saved and the form offers "Read again".
2. **Title page at 390 px.** The billboard text and its tags stay inside the page.
3. **Filters and search.** An unknown filter value in the address is dropped and the address corrected; the search box takes 200 characters; a search that fails clears the old results.
4. **Addresses.** An address that cannot be decoded, names no page, or is a title page without a title shows a not-found page. The Profiles link names the profile shown.
5. **Moves that cannot happen.** "Move to" a plan the account cannot take and "New profile" at the plan's limit are disabled, with the reason beside them. The refusals themselves are still tested over MCP (T05–T14).
6. **Edit profile.** Only changed fields are sent, and nothing is written when nothing changed.
7. **Wording.** Genres on a title page use the names of the rails; the availability filter uses the words of the cards; counts read "titles in My List" (and, since 16 December, "watched or started episodes and films" for progress).
8. **Small points.** Focus returns to the button that opened a form; "Saved." is added to the plan and time line; a new profile starts as Adult at 18+ and moves to 7+ when Kids is chosen.

Suggestions taken: the fixture history starts in January 2025; a profile deletion returns the removed counts and records them in its activity row. Related work: #216 (Tidepool Audio) is a podcast and music service shared by a family; Lanternbox is film and series viewing with maturity ceilings, availability windows and season order, and holds no audio. #20 covers a subscription-cancellation flow, #124 and #11 family settings and purchases on a game platform, #194 a photo library; none holds viewing state. Task #83 describes the shared-series need.

Differences from the approved plan:

- **Plans follow a real price list.** The plan had Lanternbox's own Basic, Standard and Premium at invented prices. After review the three plans carry the names, prices and price changes of the Netflix United States plans; the plan IDs (`basic`, `standard`, `premium`) and the profile limits are unchanged.
- **A browser page was added.** The plan said MCP-only; reviewers now ask Environments for a GUI.
- **Argument names.** The plan passed the profile as `profile_id`; it is `id`, with changes in `patch`, for the reason in item 1.
- **Downgrade by time.** The plan's state table applied a downgrade with the next paid charge. It now applies at `paid_through` by the clock; the paid charge stores it and writes the `plan.changed` notification.
- **`past_due` without a failed charge.** The plan reached `past_due` through a failed charge; it is now read from `paid_through` alone, so an account with no charge event behaves the same.
- **Pending changes.** `plan.change` while a cancellation is pending returns `invalid_state`, and choosing the current plan clears a pending downgrade. The plan left both open.
- **History starts in 2025**, so the counts are larger than planned: 367 viewings over 23 months against about 180 over 3 months, 301 progress rows against 45, 24 charges against 6, 17 notifications against 14, 269 episodes against about 260. Titles, plans, profiles, devices, watchlist entries and end dates are as planned.
- **The catalog is real and smaller than planned.** The plan had 60 invented titles. After review the catalog is 45 real, freely licensed films and series (44 in the seed, one added by an event), with a real picture for each title and episode, and titles gained `year`, `directors`, `cast` and `source`. Seasons carry a label (the year of release) and episodes a year.
- **A page for the plans.** "Change plan" opens `#/plans`, the plans side by side, as the original does; Plan and billing keeps membership, devices and charges.
- **The fixture is generated**, by replaying history through the App's handlers, instead of being authored by hand. `--check` reproduces it byte for byte, and the fixture test does the planned consistency checks.
- **Fixture clock.** It is 2026-11-18T09:00:00-08:00, the repository registry's start time. The plan's example viewing of 14 November is part of the fixture history; its other examples dated before the clock are tested at later times.
- **Deviation for maintainers to accept: history above a profile's ceiling is not rejected by `validateSeed`.** Plan §3 listed that check, but Core validates after every write, and lowering a ceiling must keep earlier rows. Every other planned check is there.
- **Events.** `playback.recorded` accepts `profile_name` and an optional `seconds_watched`; `billing.charged` accepts an optional `charge_id`.
- **Smaller choices the plan left open.** A title that is not out yet can be put on a watchlist (`unavailable` is for an expired one). A profile follows a series it has any progress on, and a film it has started and not finished. `profiles.create` accepts an optional `person_id` from the run binding. The charge amount is recorded as sent, beside the expected one.

Not in this version, as in the plan: playback itself, trailers, recommendations and search ranking, downloads, simultaneous-stream limits, profile locks and PINs, profile transfer, extra-member add-ons, gift cards, payment methods and refunds, proration, taxes, regional catalogs, subtitles and audio settings, and delivery of notifications outside the App.

Known limits: the 14-day and 7-day windows ignore daylight-saving changes (exact multiples of 24 hours); one account per App instance; an event that names a profile nobody created is rejected, not stored; text limits count UTF-16 units.

## Workflow-to-test mapping

| Workflow | App-only tests | Real MCP | Browser |
| :--- | :--- | :--- | :--- |
| W1 | T01–T04 | a title expires by the clock; a read narrowed to one profile | one series as two profiles; the kids catalog; read-only profile |
| W2 | T05–T08 | write, replay, conflict, stale version; the replaced value and no viewing row | mark watched, set position, list add and remove, hide and unhide, refused write |
| W3 | T09–T11 | deletion counts against the snapshot; a profile created by the Agent then reached by an event | create, edit, delete with its counts, sign out, refused limit and ceiling |
| W4 | T12–T14 | downgrade at the boundary, `past_due`, `suspended`, recovery by a paid charge | upgrade, pending downgrade, undo, cancel, refused downgrade, `past_due` after the clock moves |
| All | T15–T16, fixture test | seed floors, writes on one profile only, reset ×20, one jump against daily steps, run isolation | reload, event after refresh, stale form, lost response, no management access, 390 px, no script errors |

Still for human review: realism of the household's history, the maturity rating given to each film, that every person in the household is invented, and the use of the plan names and prices.
