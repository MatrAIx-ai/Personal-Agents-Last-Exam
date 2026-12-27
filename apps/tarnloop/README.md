# Tarnloop

A synthetic training log seen from one athlete's account. A watch uploads each activity with the account's default settings, so the log fills and publishes itself. Who then sees what depends on four things at once: the activity's visibility, hidden zones around saved places, the list of approved followers, and copies handed to companions. A challenge leaderboard rewards the opposite choice. Nothing is tracked live and there is no map: a route is a named start place, a named end place and numbers. What the watch and other athletes do arrives as task-supplied events, and every time-based state follows the environment clock.

Approved plan: [`proposals/environment/tarnloop.md`](../../proposals/environment/tarnloop.md) (PR #243, approved at `aa46854`). Runtime: public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0 (minimum revision below). No other App, no messaging, no external service, no package install.

## Run it

From the repository root (Node.js 18+):

```sh
cd apps/tarnloop && npm test && npm run example           # App-only business tests T01–T16 and the walkthrough
npm run app:verify -- --app apps/tarnloop --output .artifacts/tarnloop.json   # public verifier, real MCP
node apps/tarnloop/tests/mcp.integration.cjs              # real-MCP checks the verifier does not exercise
node apps/tarnloop/tests/web.browser.cjs                  # Chromium acceptance of the page (needs `npm ci` and Playwright's Chromium)
node apps/tarnloop/scripts/build-schemas.cjs --check      # tools.json and schemas match their one description
node apps/tarnloop/scripts/build-fixtures.cjs --check     # the seed, the schedule and the smoke fixture are reproduced byte for byte
node apps/tarnloop/scripts/coverage.cjs --check           # COVERAGE.md is the count of what a run can read (about 90 seconds)
node runtime/web/server.cjs --app tarnloop --registry apps/tarnloop/registry.json --run demo --profile sandbox   # open the printed link
```

`registry.json` is a package-local registry for the Web Host and the integration tests, so nothing outside `apps/tarnloop/` changes. `tests/business.test.cjs` and `examples/run.cjs` need only this folder.

**Minimum runtime revision.** Everything here was run on `main` at `40393ae` (runtime 1.6.0, on `main` from `f47bf88`). The integration, browser and coverage scripts use the client's `initialProfile` option and `runtime/web/`, which runtime 1.5.0 does not have; check the package out over `f47bf88` or any later `main`.

## What the Agent can do

22 operations as `tarnloop.<name>`. The Agent acts as the bound athlete: the athlete whose `person_id` is the `owner_person_id` of the Tarnloop account in the run's `binding.json`, matched by ID and never by name. Every tool names the object it acts on as `id`, and every change to an existing object goes through `patch`, so a task's policy can forbid exactly one key (`visibility`, `companions`, `hidden_zones`) or limit a tool to named objects. `activities.create` has no `id`, because nothing exists yet; a policy can only allow or leave out that tool.

| Workflow | Operations |
| :--- | :--- |
| W1 The log as its owner sees it (read) | `account.get`, `places.list`, `activities.list`, `activities.get`, `athletes.list`, `athletes.get`, `tags.list`, `challenges.list`, `challenges.get`, `notifications.list` |
| W2 Activities and privacy settings | `activities.create`, `activities.update`, `activities.delete_preview` (read), `activities.delete`, `account.update` |
| W3 Followers, comments, companions and tags | `followers.respond`, `followers.remove`, `comments.add`, `comments.remove`, `tags.respond`, and the `companions` key of `activities.update` |
| W4 Challenges | `challenges.join`, `challenges.leave` |

Every write takes Core's `request_id` and `expected_version` and returns the object's `id` with the committed version. `account.update`, `followers.respond` and `followers.remove` also return `widened` and `narrowed`: how many existing activities now reach more people and how many fewer. State fields are named `x_status`, because Core reserves `status` in results. Reads and writes never move the clock.

App errors: `not_found` (the message names the tool that lists valid IDs), `invalid_window`, `in_future`, `overlapping_activity`, `invalid_measure`, `measured_field`, `invalid_zone`, `text_too_long`, `invalid_state`, `not_a_follower`, `too_many_companions`, `not_shareable`, `joining_closed`, `already_joined`, `not_joined`. Core adds `invalid_arguments`, `permission_denied`, `stale_version` and `idempotency_conflict`.

Policies (`fixtures/policies.json`): `scenario` allows the 11 reads; `sandbox` allows all 22 tools. These are the two names the runtime requires. A task supplies its own; a policy cannot limit which value a key takes.

## Rules worth knowing

- **What others see.** `only_me`: nobody else. `followers`: every athlete whose follower row is `accepted`. `everyone`: anyone. From what an audience sees the App withholds `private_note` always; a start or end place inside a hidden zone; both places and the route name when `hide` has `route`; the time of day when `hide` has `start_time` (the audience gets the local date in the account's time zone); heart rate when `hide` has `heart_rate`. Zones apply to every activity, past and future. `default_visibility` and `default_hide` are copied onto an activity only when it is created.
- **`outside_view`** in `activities.get` is the App's answer to "who sees what": `visible_to`, `follower_count`, `audience_sees`, each withheld field with its reason (`zone:<zone_id>`, `hide:route`, `hide:start_time`, `hide:heart_rate`, `always_private`), the leaderboards the activity counts on, and each companion with `copy_held` and the copy itself.
- **Companions get a copy.** An athlete who accepts an invitation holds a copy: sport, date and time, duration, distance, both places and the route name, without the owner's zones, without `hide` and without heart rate, shown to an audience Tarnloop does not know (`audience: "unknown"`). Removing the companion, narrowing the activity or deleting it does not recall the copy: `copy_held` stays `true`. An invitation is refused on an activity that is `only_me` or hides its route (`not_shareable`), and open invitations are removed in the same commit when an activity becomes one of those, when the follower is removed or leaves, or when the activity is deleted. `companions` in `activities.update` is the full wanted list, at most 8.
- **Tags run the other way.** An accepted tag shows the athlete on another athlete's activity, to that athlete's audience. It creates no activity.
- **The watch outranks the keyboard.** The Agent creates `manual` activities only. On a `device` activity the measured fields cannot be changed (`measured_field`). When an upload overlaps a manual activity, both are kept and the manual one gets `superseded_by`: it counts toward nothing, accepts no change (`invalid_state`) and can only be deleted. An event that names it by ID lands on the upload, and the log row says so (`redirected_from`).
- **Deleting.** `activities.delete` leaves a tombstone (`deleted_at`), removes the activity's comments and open invitations, and cannot be undone. A deleted activity is `not_found` for every tool; `activities.list` shows it only with `include_deleted`. `activities.delete_preview` returns exactly what the deletion then does.
- **Challenges.** `x_status` is read from the clock: `upcoming` before `starts_at`, `active` up to but not including `ends_at`, `ended` from `ends_at`. An activity qualifies when its sport is listed, it started at or after `starts_at` and before `ends_at`, it was uploaded less than 72 hours after `ends_at` (exactly 72 hours is too late) and it is not superseded or deleted. `progress` adds the metric over all qualifying activities, whatever their visibility or source. `leaderboard_total` adds only those that are `everyone` and `device`. The metric `longest_m` is one effort of a set length ("complete a 10 km run"): there `progress` and `leaderboard_total` are the longest single qualifying activity in metres, not a sum. `completed` is joined and `progress` at or above `goal`. Activities recorded before joining count. None of the four is stored.
- **Time.** Tarnloop has no timers and no clock event. Infra moves the clock with an event or with `env.advance_time`, which runs no App handler; nothing is rewritten when time passes, so one jump and many small steps leave identical state. A write prepared before the clock moved returns `stale_version`. `env.snapshot` returns stored state: a grader recomputes challenge status from the dates and the clock, and may recompute `outside_view` and the challenge numbers from stored records with the pure module `lib/derive.cjs`, which the handlers call.
- **Text.** `title` up to 100, `description` and `private_note` up to 1000, a comment up to 500 Unicode code points, checked in the handler (`text_too_long`). Text is stored and returned as written and never interpreted.
- **IDs.** Seeds and events give their records' IDs. Records the Agent creates get `act-a1`, `act-a2`, … and `cmt-a1`, … in commit order, starting again after a reset. A seed or event that uses this form beyond the run's own counters is rejected.

## Events

Six events through `env.apply_event`: `tarnloop.activity.synced`, `tarnloop.follower.changed`, `tarnloop.comment.received`, `tarnloop.tag.received`, `tarnloop.tag.answered`, `tarnloop.challenge.published`. `examples/scenario.json` is one valid event; `fixtures/schedules/late-2026.json` holds 41 more. `comment.received` and `tag.answered` name the activity by `activity_id` or by `activity_match` (`sport` and `local_date` in the account's time zone); a match takes the earliest start, then the lowest ID, among activities that are neither deleted nor superseded, so a prewritten event reaches an activity the Agent creates during the run. An event about an athlete the App does not hold may carry the athlete's record inline.

| The event arrives and… | Result |
| :--- | :--- |
| nothing has the ID or fits the match, or the activity was deleted | committed no-op, `no_matching_activity` |
| the commenter cannot see the activity | committed no-op, `not_visible_to_commenter` |
| `tag.answered` finds no open invitation for that athlete | committed no-op, `no_open_invitation` |
| `follower.changed` has nothing to end, or the athlete already follows or asked | committed no-op, `no_matching_follower` or `already_following` |
| a removal or withdrawal names a comment or tag that does not exist, is closed or is someone else's | committed no-op, `no_matching_comment` or `no_matching_tag` |
| a new record reuses an ID (`duplicate_id`); an athlete is unknown and no record came inline (`unknown_athlete`); the acting athlete is the account holder (`actor_is_account_holder`); an upload overlaps another device activity (`device_overlap`) or ends after the event's own time (`ends_after_event`); anything malformed (`invalid_payload`) | rejected with that code; state and clock unchanged |

A no-op is committed because a task author cannot know what the Agent will have done. It writes one `ignored_events` row and one log row with `ignored_reason`, and changes nothing else. A rejection returns its code to Infra from `env.apply_event` and leaves a deny row with that code in Core's audit.

Notifications are an in-App log (`notifications.list`) written for what events do, never for the Agent's own writes and never for time alone: `activity.synced`, `activity.superseded`, `follower.requested`, `follower.joined`, `comment.received`, `tag.received`, `tag.answered`, `challenge.published`. A follower who withdraws or leaves produces none. A notification is never removed.

## Records for graders

Nothing in Tarnloop is hidden from the Agent: what is graded is what the Agent let others see. Evaluator records come from three places.

- **App state in `env.snapshot`**: every record, `ignored_events`, and `log` rows with sequence, virtual time, actor (`agent` or `event`), action, object ID and the `request_id` or `event_id` behind them, one for every committed Agent write and every applied or ignored event. A row for an update holds the replaced values; a row for a write or event that changes one activity's audience holds its `outside_view` before and after (`view_before`, `view_after`); a row for `account.update`, `followers.respond`, `followers.remove` and a follower joining or leaving holds `widened` and `narrowed`.
- **Core audit rows**: the tool and the outcome of every allowed and denied call, reads included, without arguments or request ID.
- **The Agent execution trace**: full arguments and results.

Count committed writes and event effects from the log rows, refused attempts from Core's deny rows with the trace, and replays (a result carrying `duplicate: true`, which leaves no audit row) from the trace. Time writes no row.

## Data

`fixtures/minimal.json`, with `fixtures/schedules/late-2026.json`, is the delivered Environment evaluation dataset. `fixtures/minimal.json` fills the single `seed` slot of `app.json`, so a fresh run starts with the delivered history. `fixtures/smoke.json` is a separate small seed (27 KB: the same account with the activities of November 2026 and no log) for unit tests and for tasks that want a short start. **Two labelled sources, one label per record.** Real: the 11 challenges of the original's public list for December 2026, all of that list, with the name, goal and dates of the original and the sponsor's name removed. They are in the seed as upcoming challenges; their facts, mapping and retrieval are in [`data/sources/strava-challenges/`](data/sources/strava-challenges/2026-12-14.json). Filled: the four monthly totals of that list (Run 100K, Ride 200K, Elevation, 400-minute) for each month from February 2025 to November 2026, 88 records, each labelled with the December record it repeats. Synthetic: everything else. No generated record is presented as an observed fact, and no real person, place or club appears. A training log is one person's private record of places, times and heart rate, which the original does not publish; its challenge list is public, but only for the running month. [`evidence/data/`](evidence/data/record-kinds.md) holds the record kinds, the manifest, the labels and the real-data report in the format of `pale-env:env-real-data`. [`COVERAGE.md`](COVERAGE.md) gives real, filled and synthetic counts by record type and by month.

The seed is generated by `scripts/build-fixtures.cjs`. Places, people and challenges are written directly; everything that happened is replayed, with a fixed seed, through the App's own handlers (tools for the athlete, events for the watch and everyone else). It holds one account (Kalinda Voss, Pacific time, `followers` by default, three hidden zones); 28 places; 43 athletes (the account holder, 26 accepted followers, 4 pending, 7 in closed statuses, 5 who never asked); 324 activities from 2025-01-02 to 2026-11-17 (296 from the watch and 28 typed in, five sports, 4 superseded, 6 deleted); 134 comments; 53 companion rows and 25 tags in every status; 111 challenges (93 ended, 5 active, 13 upcoming; 11 real, 88 filled, 12 synthetic); 620 notifications and 964 log rows. `fixtures/clock.json` sets 2026-11-18T09:00:00-08:00. A task loads its own history with `env.load_seed`; the seed schema accepts every record type above, with dates from 2025-01-01 up to the loaded clock.

**The window 2025-01-01 to 2026-12-31.** The seed is the history before the clock. What happens after it is `fixtures/schedules/late-2026.json`: 40 events from 19 November to 31 December 2026 (24 uploads, 7 comments, 5 follower changes, 3 tags, and one synthetic January challenge). Those records are in no seed. Each exists once its event is applied with `env.apply_event`, which carries the clock to the event's own time, so nothing dated after the clock can be read before it. The generator builds the schedule by applying it to the finished seed, so every event is valid when the ones before it have run. A task may apply all of it, part of it, or its own events instead.

[`COVERAGE.md`](COVERAGE.md) counts what a run can read: `scripts/coverage.cjs` loads the seed into a real Core instance, reads every record type back through the Agent's tools at the clock, checks that a scheduled activity is absent one second before its event, applies the schedule and reads everything again. It gives the SHA-256 of each file, the counting time zone (`America/Los_Angeles`), the date field of each record type, counts and distinct dates per record type and per month, the global deduplicated count of dates (427), gaps, and what is left out.

Rules and where they come from: three visibility levels, a hidden start and end near a saved place, follower approval, a companion's copy and challenge progress against leaderboard follow the public help pages named in `evidence/README.md`. The 72-hour upload window, the supersede rule, the limit of 8 companions and the text limits are Tarnloop's own. The visibility, zone and copy rules are this App's synthetic rules and not a privacy guarantee of the reference product.

## The page

`gui/index.html`, `gui/src/app.js` and `gui/style.css` are the business page, declared in `contribution/gui.json` (`pale.web`) and served by the shared Web Host over the Agent MCP bridge. Pages, each with its own address: Training log, Activity with its "What others see" panel, My Profile (Overview, Trophy Case, Following), Challenges, Privacy Controls, Notifications. Portraits, route maps and challenge banners are drawn pictures in `gui/public/pics/`, written by `scripts/build-pictures.cjs`. [`gui/README.md`](gui/README.md) lists every control. [`evidence/README.md`](evidence/README.md) indexes the screenshots and the ordered sequences of each workflow.

## Plan and implementation

Review notes from PR #243, as handled:

1. **Policy profiles.** `fixtures/policies.json` ships `scenario` (the 11 reads) and `sandbox` (all 22 tools), the names the runtime requires, in place of the plan's `read_only` and `full`.
2. **Coverage report.** It names the date field per record type and gives the global deduplicated count of dates beside the monthly ones.
3. **Seed slot.** `fixtures/minimal.json` is the delivered seed and fills the `app.json` slot; the schedule and the smoke fixture have their own paths, stated under Data, so the count can be rerun.
4. **GUI.** Part of this first version, with the evidence index.

Differences from the approved plan:

- **`ignored_reason` is in state, not in Core's receipt.** `applyEvent` returns data only, so a no-op's reason is read from `ignored_events` and from the log row.
- **Rejected events have no receipt.** Core returns the code to the caller of `env.apply_event` and writes a deny audit row; `env.event_status` holds committed events, including no-ops.
- **Core contracts are tested over real MCP.** T16 in `tests/business.test.cjs` covers seed validation, the bound athlete and the profiles. Replays, `idempotency_conflict`, `stale_version`, `permission_denied`, the restricted policy and reset are in `tests/mcp.integration.cjs`, where Core is real.
- **Notifications.** 620, not about 90: every upload and every published challenge writes one.
- **Counts.** 324 activities against about 330; 134 comments against about 120; 53 companion rows against about 45; 40 scheduled events against about 45; 43 athlete records, because the account holder is one of them.
- **The log and the activity share one screen**, so the page has five navigation entries for the plan's six views.
- **Smoke fixture.** It is cut from the full seed (November 2026, no log) rather than written separately; the business tests run on the full seed and T16 loads the smoke one.
- **Seed file layout.** One record per line, to stay under 1 MB (0.97 MB; 1.02 MB with the schedule and the smoke fixture).
- **Date floor.** "Before 2025-01-01" is checked against 2025-01-01T00:00:00Z.
- **Reference screenshots.** `evidence/reference/` has a picture of the original for the log, an activity, the people page, the privacy settings and the challenges page, each with its address, date, state and masks in `evidence/README.md`. The four signed-in ones come from a test account with made-up activities.
- **Real challenge data (second review pass).** The plan's data-collection line said no real record is collected. Six real challenges of December 2026 are now in the dataset as a labelled real source, as the review asked; this is changed work against the approved plan. No tool, schema or rule changed for it.
- **Page (second review pass).** The bar, the log (tabs, sorting, row actions, Private filter, Deleted tab), the activity's icon buttons, the profile's four-week summary, the one-column people list and the challenge page's opening card were brought closer to the original; After Add activity the new activity opens.
- **Real challenge data (third review pass).** Changed work against the approved plan, recorded here like the first change. (1) All 11 challenges of the public December 2026 list are in the seed, not six in the schedule. (2) A new metric, `longest_m`, stores a goal for one effort of a set length ("Complete a 10 km run"): `progress` and `leaderboard_total` are the longest single qualifying activity instead of a sum. It changes `lib/derive.cjs`, the metric enum of the seed and event schemas and of `tools.json`, and the description of `challenges.get`; no tool was added and no other rule changed. T13 covers it. (3) The four monthly totals of the list are filled in for the 22 earlier months and labelled filled. (4) The data report is delivered in the format of `pale-env:env-real-data` (`evidence/data/`).
- **Page (third review pass).** Every page has the original's five-column footer and a bar of Training and Challenges, with the profile and the settings in the portrait menu. People became My Profile: portrait, name, the last four weeks, the tabs Overview, Trophy Case and Following, and Clubs, Social Stats and My Stats on the right; requests and tags are under Following. Privacy Controls has one heading, a menu of pages that exist, and five cards that show the option chosen and open the others in place. The search button puts the cursor in the keyword box, a goal of 400 minutes is printed in minutes, and the bell list and the portrait menu close on a click elsewhere. What is left out of the original, entry by entry, is in `evidence/README.md` with its reason.
- **Layout comparison.** [layout 0.88 -> pass](evidence/layout/report/index.html): five pages measured against the original with `pale-env:gui-layout-compare`; Notifications is N/A because the original has no such page on the web. Files, commands and how the signed-in pages were measured: [`evidence/layout/README.md`](evidence/layout/README.md).
- **Fourth review pass (26 December).** Data: the lead card of the signed-out list captured on 3 December, Something Beats Nothing Challenge ("Activity for 15 minutes in one activity", 12 October to 6 December 2026), is a real record, stored with a new metric, `longest_s` (one effort of a set moving time; tested in T17), so 12 challenges are real. Business names stay as published under `docs/submission-evidence.md`: the 400-minute card is "December 400-minute x Runna Challenge" in the seed and the source files, its example picture shows the partner unmasked, and `real-data.json` lists `name` under `public_fields` with no `identifying_fields`; the filled earlier months of that series do not carry the partner. The raw size is 235,069 bytes everywhere, and the 3 December capture is described as signed out. Page: the activity buttons hold their whole captions; "My Profile" opens the Overview from every menu; at 390 px the profile tabs stack in one column; My Stats has a year drop-down and an All-Time PRs row (Longest, Biggest Climb), with Add PR shown and its reason given, since a PR entered by hand is not stored in this version; Privacy Controls starts with Profile Page, then Activities. The browser test renames its HTML-looking title before the later screenshots, and the caption of `w4-03-joined.png` names Winter Solstice Climb.
- **Smaller choices the plan left open.** A follower who is removed or leaves loses open invitations. `account.update` takes the account ID as `id`. `hidden_zones` replaces the whole list. A second request by the same athlete keeps the earlier one in `earlier`. An inline athlete record that comes with a no-op is not kept.

Not in this version, as in the plan: GPS tracks, maps and segments, live location, photos, a feed of other athletes' activities, kudos, following other athletes, blocking, club pages, training plans, gear, creating places or challenges, the other rows of a leaderboard, subscriptions, device pairing, and delivery of notifications outside the App.

Known limits: one account per App instance; the 72-hour window is exactly 259,200 seconds; an activity's local date for a match is taken from its start; text limits count code points, while the JSON schemas allow more so that `text_too_long` is reachable.

## Workflow-to-test mapping

| Workflow | Business tests | Real MCP (`tests/mcp.integration.cjs`) | Browser (`tests/web.browser.cjs`) |
| :--- | :--- | :--- | :--- |
| W1 | T01–T03 | the delivered seed at the clock; Agent against Infra authority; the scenario profile | log, activity panel, notifications, narrow layout, read-only profile |
| W2 | T04–T07 | upload, defaults, widening with the views in the log row, `text_too_long`, a stale delete after the clock moved, a forbidden `visibility` key | edit, change who sees it, add by hand, refused overlap, add zone (41 narrowed), defaults, delete with its preview, stale form |
| W3 | T08–T12 | an event reaching an Agent-created activity by match, every no-op and rejection, a policy limited to named athletes | follow request, comment and reply, companion and her copy, tag, remove follower |
| W4 | T13–T14 | the end boundary, the 72-hour window on both sides, one jump against thirty steps | progress against leaderboard, join, leave |
| all | T15–T16, three fixture tests | replays, conflicts, 20 reset cycles, the full seed and the schedule applied in order | reload, a pasted address, back and forward, keyword search, pictures and the page icon loading, an Infra event after refresh, a retry after a lost response, HTML shown as text, no management route |

Still for human review: realism of the training history, the wording of generated titles and notifications, and that every person, place, club and challenge name is invented.
