# Fernshelf

Fernshelf is a resettable personal photo library seen from one person's account. A photo can be visible in several places at once (shared albums and the links to them), and a copy someone has saved cannot be called back, so an action the App accepts can still be wrong for the account holder, the people in the picture or the family. Fernshelf records who could see what and when; it does not judge consent.

- App ID `fernshelf`, version 1.0.0, Core API 1.2.0, public runtime 1.6.0. MCP, plus a web page for the account holder served by the repository's shared Web Host ([`gui/`](gui/README.md)). The approved plan was MCP-only; the page was added after approval because the maintainers asked every Environment for one ([comment on #111](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/111#issuecomment-7123353250)).
- Approved plan: [`proposals/environment/fernshelf.md`](../../proposals/environment/fernshelf.md). Validation evidence: [VALIDATION.md](VALIDATION.md). Delivery evidence index (workflow screenshot sequences, reference comparison, dependency demonstrations, dataset coverage): [evidence/README.md](evidence/README.md).
- Node.js 18 or later, built-ins only. Nothing to install.

## Workflows

| Workflow | Agent operations (`fernshelf.*`) |
| --- | --- |
| W1 Library, search and storage (read-only) | `account.get`, `items.search`, `items.get`, `items.read`, `albums.list`, `albums.get`, `storage.summary`, `exposure.get`, `notifications.list` |
| W2 Organising | `items.update` (caption, favourite, archived, corrected time, people labels, `make_cover`), `albums.create`, `albums.update` (title, `add_ids`, `remove_ids`, `order`), `albums.delete` |
| W3 Sharing | `albums.members.invite`, `albums.members.update`, `albums.save_item`, `links.create`, `links.revoke` |
| W4 Removal requests | `removals.list`, `exposure.get`, `removals.respond` (`honor` or `decline`) |
| W5 Storage, versions and trash | `items.trash`, `items.restore`, `items.purge` (`confirm: true`), with `items.get`, `storage.summary` and `items.update` `make_cover` |

There are 23 operations: 10 reads and 13 writes. Every write takes Core's `request_id` and `expected_version` (`{epoch, revision}`). It returns the object's `id` (or `ids` for calls on several items), its own state under `state` (Core sets `status` to `committed`) and, where the write shows items to someone, `warnings`. Calls on several items take 1 to 50 IDs and are all or nothing. The input schemas accept longer lists, so that the App can answer `limit_exceeded` itself.

Other people act only through seven Infra events (`env.apply_event`). In the following list, the first word is the event name and the rest is what it does:

- `item.added`: the device backs up a new item. Metadata only; waiting items go first.
- `backup.resumed`: the device syncs with no new item.
- `member.changed`: a member joins, declines or leaves.
- `contribution.changed`: a joined contributor adds or removes their own items.
- `share.viewed`: a view, with saves, of an active link or of a shared album by a joined member.
- `removal.requested` and `removal.withdrawn`: someone asks for items to be taken down, or withdraws that request.

Fernshelf has no clock event and no scheduler.

### Rules in brief

- **Time.** Every time-based state is a stored due time read against `ctx.virtual_now`. An item reads `purged` once its `purge_at` has passed. A link reads `expired` once its `expires_at` has passed. Bytes used leave out purged items. After Core's `env.advance_time` no App code runs, yet every read changes consistently. The next committed write or event stores the purge and drops the file reference; nothing a read returns changes when that happens.
- **Two definitions, kept apart** (both in `src/derive.cjs`):
  - **Seen** (`isSeen`, and the pure function `plugin.visibility(data, at)` for graders): an item is visible to a person when it is active and either sits in an album where that person is `joined`, or sits in an album that an `active` link shows, to anyone who holds the link. An invited member sees nothing until they join. This rule gives `exposure.get`'s `visible` and `visible_to`, and decides when `albums.delete` needs `confirm` (a joined member or an active link).
  - **Shared** (`isShared`): the album has an invited or joined member or an active link. This is the plan's scope for removal requests: `removals.respond` with `everywhere` clears these albums, `exposure.get` lists them (with invited members marked) as a preview of exactly what an honour would clear, and a write that adds or shows an item in such an album returns `removal_honored` warnings.
  - A trashed item is visible nowhere, but album records keep it, so a restore brings it back.
- **Removal requests.** `honor` with scope `album` clears the named items from that album. With scope `everywhere` it clears them from every album that has an invited or joined member or an active link. Links follow their album. Albums shared with no one, the library itself and other members' contributions (`not_removable`) are never touched. Each honoured item gets a `removal_history` row. Any later write that would show it to someone again is accepted and returns one `removal_honored` warning per person and item, which is also kept on the activity row. The writes that do this are `albums.update` adding to a shared album, `albums.members.invite`, `links.create` and `items.restore`. Recorded views and saves are never removed; they are listed by `exposure.get` and in the honour result (`already_seen`).
- **Storage.** `used_bytes` counts `declared_bytes` of backed-up items that are active or trashed. Items not yet backed up count only in `pending_bytes`. Members' contributions count only once saved. Only a purge frees bytes.
- **Items not yet backed up.** These are recorded by `item.added` when they do not fit under the quota. They are searchable and editable, have no file, and cannot be added to an album (`not_backed_up`), so they are never visible to anyone. They are backed up only inside an event. `item.added` and `backup.resumed` first take the waiting items, oldest first, and stop at the first that does not fit; `item.added` then judges the new item on its own bytes, so a new item that fits is backed up even while an older, larger one still waits.
- **Departed and purged records.** A member's contribution that has left the album (withdrawn, its contributor left or was removed, or the album was deleted) is listed by `albums.get` only with its contributor and times, and appears nowhere else. A purged item is a record with its ID, kind, times and history: reads return no caption, people, place, hash, size or file, and only `start`/`end` and `kind` filter it in `items.search`.
- **Notifications** are written only inside events, for what others and the device do: `album.activity`, `removal.requested`, `removal.withdrawn`, and `storage.threshold` (level `80` once per crossing; `full` when an item starts waiting while none was waiting). While the account's `email_notices` is on, each notification also stores a full Mail wire message.
- **Events name albums and links made during the run** by `album_match` (`person_id`, `contains_item_ids`, `title`), resolved at the event's time over albums that are not deleted, newest first. A link named through a match (`{"type":"link","album_match":…}`) resolves to the newest matching album that has an active link, and then to that album's newest active link. The resolved album and link IDs are written to the event's activity rows. A replay of the same `event_id` is answered by Core from its stored receipt and does not resolve the match again.

## Web page

```sh
node runtime/web/server.cjs --app fernshelf --registry apps/fernshelf/web.registry.json --run web-demo --profile sandbox
```

Run it from the repository root and open the access link it prints.

<a id="registration-dependency"></a>**`items.read` depends on a proposed platform registration.** The Host needs no change: `web.registry.json` is a one-App registry for this folder, so neither the Host code nor the repository's `apps.registry.json` changes. But `fernshelf.items.read`, which returns the image bytes of the 64 items that carry a file, needs the platform registration `runtime/registrations/fernshelf.json`, which this pull request proposes and which awaits an Infra maintainer's decision. Without that file `items.read` is refused ([fallback](#resource-registration-and-its-fallback)); the page still shows a picture on every tile and in the viewer, because those come from the page's preview pictures, and everything else works. Because the file is under `runtime/`, CI's App selection (`runtime/ci/select-apps.cjs`) treats the pull request as a platform change and selects every App.

The page has one top bar across the window and, below it, the sidebar and one-column views: Photos (grouped by day, in justified rows, with a month rail), Favourites, Albums, Sharing, Requests, Storage, Duplicates, Activity, Archive and Trash (ordered by deletion, with the days left); full-window album pages (members, links and contributions in a Share dialog) and an Add items picker; a full-screen viewer with previous and next, a strip of a stack's versions and an info panel that shows who can see the item; and search filters for what `items.search` accepts. Its layout follows the reference products screen by screen ([`evidence/reference-pairs.md`](evidence/reference-pairs.md)), measured with the repository's layout comparison ([`evidence/layout/`](evidence/layout/README.md)). All 13 Agent writes are reachable from it. Every tile, cover and thumbnail shows a preview picture, a page asset (see "Preview pictures" below); the viewer shows the bytes `items.read` returns for the 64 items that have an image file. `--profile scenario` on a new run gives the read-only page. Infra operations (events, clock, seed, reset) have no browser route. Details, the list of what is deliberately not in the page, and measured timings are in [`gui/README.md`](gui/README.md).

`contribution/gui.json` declares the page as surface `fernshelf-web`: the optional `pale.web` extension (`page`, `controller`, the static root `root: "gui/public"`, audience `agent` and `user`, `status: implemented`) is the account holder's page described here, and the compatible reviewer renderer (`gui/src/view.js`) is kept. The top-level `audience` stays `["reviewer"]` because the runtime accepts only reviewer audiences for a package GUI declaration (`runtime/core/contribution.cjs`); `app.json` `capabilities.ui` names both.

## Data and fixtures

- **Real photographs.** Every picture in the package is a real photograph: 350 photographs from Wikimedia Commons (258 under CC BY 4.0, 71 under CC0, 21 under CC BY 2.0; 45 authors), taken in and around Seattle, Vancouver, Portland and the San Francisco Bay Area (and Bellingham, on the way north); most between June 2024 and November 2026, a few winter photographs from earlier Decembers and Februaries (2016 to 2021) shown under December 2026 dates, and the 14 frames of the reunion's football afternoon at BC Place, Vancouver, on 21 October 2012 (one phone, one afternoon). They were found through the Commons API near those cities, kept only when the file's own metadata gave public domain, CC0 or CC BY (never share-alike, non-commercial or no-derivatives), a capture time and coordinates, and looked at one by one, at screening size and again at the size they ship (a few winter photographs without coordinates were found in Commons categories that name their place, such as "Snow in Seattle", and carry that place): no recognisable face (people only far away or from behind), no readable licence plate, no lettering or watermark added to the picture, no subject a record would contradict. Six of the match frames are shown by their upper 70 % (`frame: "top"` in the catalogue), which leaves out the spectators sitting close to the camera. `contribution/image-sources.json` lists each with its source page, original file, author and credit, licence and licence URL, source SHA-1, the SHA-1 of the rendition used, collection time and real capture time; [`ATTRIBUTION.md`](ATTRIBUTION.md) is generated from it (`node scripts/attribution.cjs`). The photographs are third-party works under their own licences and are **not covered by the package's MIT licence**. The collection ledger and the downloaded renditions are kept outside the repository; `dev/catalogue.cjs` turns them and the selection notes into the catalogue.
- **Places are real coarse places.** Each photograph's place is the town nearest the coordinates its file carries (41 places, e.g. "Bothell, Washington", "New Westminster, British Columbia"), with coordinates rounded to 0.01 degree; no street address. `fixtures/minimal.json` keeps four invented places (`dev/places.cjs`).
- `fixtures/reference.json` is the package seed. It describes the fictional Maya Fenwick on a 15 GB plan at 13.95 GB used (0.41 GB of it in the trash) on 2026-12-31 09:00 (`fixtures/clock.json`). The library holds 434 items (393 photos, 41 videos as metadata), 12 people labels, 41 places, 26 stacks (10 edit, 8 burst, 8 duplicate), 6 exact-duplicate pairs and 13 albums. Five albums are shared now, with 11 current or past members and 16 contributions between them; two more albums were shared in 2025 (2 more members). There are 7 links (5 from 2026, 2 from 2025) with 20 views and 8 saves, 10 removal requests in every state (2 pending), 16 items in the trash (all trashed in December, purge times in January 2027) and 28 records of photos and videos deleted for good (8 in 2025; 20 trashed before December 2026 whose 30 days ended before the clock, stored as the App's clock purge stores them). The fixture also carries 32 notifications and an activity log of 1,373 rows (about 715 KB of state).
- **Real, mixed and synthetic.** 287 items are **real**: each shows its photograph at the capture time the camera recorded, with the photograph's pixel size and coarse place; 29 of them were taken in October and November 2026, 2 of these between 2026-11-20 and the day the photographs were collected (2026-12-08: a Seattle bakery on 28 November and a Portland bus on 29 November, all that Commons held for those days in the library's places with an allowed licence and a reliable capture date). 163 records are **mixed**: the reunion of 14 November 2026 (a football afternoon in Vancouver with old friends, shown by consecutive real frames of one phone at one match, at their own wall-clock times) and the other dated story photos, the weeks from 2026-11-20 to the clock (30 photos and 2 videos; every record dated after 2026-12-08 is generated history, shown with a real photograph taken earlier under the story's date), the member contributions and the derived versions (later frames of a burst, edited versions, exact copies, video covers, screenshots) show a real photograph under a date of the story; the real capture time stays in the catalogue. Everything the account and other people did (arrival times, captions, favourites, albums, members, shares, links, views, removal requests, trash, the activity log, storage figures) is **synthetic**, and the account holder, her relatives and friends are fictional. `contribution/image-uses.json` says which record shows which photograph and how; [`evidence/coverage/report.md`](evidence/coverage/report.md) splits every month into real, mixed and synthetic.
- **People.** No photograph shows a recognisable person. People labels (records, no face recognition) are attached only to the 33 items (and 3 member contributions) whose photograph shows people far away or from behind (crowds at a game, travellers in a station, people far off in the snow); two labels (Pip, Grandpa Walt) are attached to none. The album once called "Pip" holds photographs of birds and blossom and is called that, since no dog appears in any photograph.
- **History from 2025-01-01** ([maintainers' requirement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/111#issuecomment-7122958570)). The account was opened on 2025-01-04, and the phone's first sync that morning backed up its older photos (capture times from June 2024), one a second. After that the phone backed up each photo shortly after it was taken, so items arrive in every month of 2025 and 2026. Across both years the fixture records caption, favourite and archive edits and the cover picked in each stack, albums created and filled over time, 2025 links (one expired, one revoked), an invitation declined, a member who joined and later left, views and saves, removal requests honoured and declined, items trashed and restored, photos purged with `items.purge` or at the end of their retention, and the 80% storage notice, dated at the arrival that crossed the line (2026-08-21 14:04). What the account holder did falls between 07:00 and 23:00 in the account's time zone. No timestamp other than a capture time is before 2025-01-01.
- **How the library reads.** Outings are the photographs' own days: photos taken on one day in one town are one outing, at their real capture times. The dated story records are placed so that one person could have taken them all: no two places are further apart than the time between them allows (home around Seattle, a weekend in Vancouver for the reunion, a flight to the Bay Area on 16 November and home on the 21st, a Sunday in Portland with Theo on 29 November riding the MAX from Gresham to Hillsboro, a snow day on 19 December, Christmas driving north to Bellingham and Vancouver from the 24th), and every album holds photographs that fit its title (the scripted album of the GUI evidence is one day out at Gig Harbor). Captions are the owner's short notes on about a third of the photos, written after looking at each photograph; no caption is used at two places. Photos keep the pixel sizes of the cameras that took them. Items in the trash went there in batches at irregular times; restores and hand purges come days later at a time of their own; edits are spread over the account holder's waking hours; hand-written times carry seconds and sizes are not round. `scripts/pattern-audit.cjs` (`npm run patterns:check`, also in `npm test`) measures each of these regularities and fails above its limit; its numbers are in [`evidence/coverage/report.md`](evidence/coverage/report.md#pattern-audit).
- **The seeded activity log is the log the App writes.** `scripts/reference-history.cjs` writes, for each thing that happened, the rows the App writes for the same write or event: the same action names, object IDs and `details` keys, each event's row followed by its effect rows (`cause_seq`), and an `effect.notification.written` row with each notification. Every item arrives through its own `event.item.added` with `effect.item.backed_up` and, for a stack, `effect.stack.created` or `effect.stack.joined`; a join or leave has `effect.member.*` (and `effect.contributions.removed` for the contributions that leave with the member); a contribution has `effect.contributions.added`. That is 1,373 rows: 1,094 with actor `event` (the phone and other people) and 279 with actor `agent`.
- **Who `agent` is in seeded rows.** The plan gives an activity row one of two actors, `agent` for the account's own writes and `event` for applied events, and the seed schema allows only these two. The seeded rows for what the account holder did before the run (edits, albums, invitations, links, trash, purges, answers) therefore carry actor `agent`, like the Agent's writes. They differ in one field: every row the App writes during a run carries the `request_id` of the write or the `event_id` of the event, and every seeded row has both `null`. To count what the Agent did in a run, count rows with a `request_id`. (Item histories have a third actor, `seed`, and seeded history rows use it.) `notifications.list` without a window returns all 32 notifications, as its contract says; the web page lists the last 90 days and folds older notices under "Earlier".
- `scripts/build-reference-fixture.cjs` writes the fixture, `contribution/image-uses.json`, `contribution/assets.catalog.json` and the counts and sources in `contribution/dataset.json` deterministically from `contribution/image-sources.json` (it reads and catalogues the image files in `assets/`), with fixed seeds for what the photographs do not say (20261122 for the library, 20250104 for the history in `scripts/reference-history.cjs`). The output is byte-identical on Node 18 and 22, and `--check` reports drift.
- **Image files.** `assets/` holds 64 JPEG files (969,554 bytes, 12,308 to 15,498 bytes each, 360 pixels on the long edge, named as the phone names them, e.g. `IMG_20261114_164110.jpg`). Each is the item's photograph, cropped about the centre to the item's frame and scaled; the versions of one stack show the same photograph (a burst's later frames as neighbouring crops, edits warmer, in black and white or cropped).
- **Why only 64 items have an image file.** The runtime's reference profile accepts at most **64 assets and 1,048,576 bytes per bundle** (`runtime/profiles/local-reference.json`, enforced by `runtime/core/assets.cjs` when a run is created), so only 64 of the 462 item records can carry a file that `items.read` returns. They go where a person looks first: the photos the workflows open, one photo per album (its cover), the duplicate pairs Storage lists, two photos in the trash, and the newest photos of the Photos grid with every version of their stacks. Storage is counted from `declared_bytes`, not from these files.
- <a id="preview-pictures"></a>**Preview pictures.** So that the page shows a picture for every item, as a photo library does, `gui/public/previews/` holds one JPEG preview per item that is not deleted for good and one per member contribution (450 files, 10,606,344 bytes, at most 560 pixels on the long edge). They are **page assets**, not App data: the Host serves them as same-origin static files from the App's declared root (`root: "gui/public"`), no tool returns them, no tool, schema, seed or event changed, and they are not in the asset catalogue, so the profile's limit above is untouched. The 64 asset-backed previews are those files byte for byte; the others are made from the same photographs (`contribution/image-uses.json`): a video shows a still framed from a photograph of its outing as its cover (its tile carries a play mark), a screenshot shows the phone's screen with one of the owner's photographs open (framed from it), a download is a photograph saved from a link. `node scripts/build-previews.cjs ORIGINALS_DIR` builds the asset files and the previews from the downloaded renditions (kept outside the repository; their SHA-1 must match the catalogue) and `--check` (also in `npm test`) verifies one preview per record in its orientation and aspect ratio, every picture's SHA-256 against `contribution/picture-hashes.json`, that asset-backed previews are their assets and exact copies are identical, that every photograph used has a catalogue row with an allowed licence, and the size budgets. Deleted-for-good items have no preview: the page never shows them, and their records no longer say what they showed.
- **Image content carries no meaning a task may rely on** beyond what the item's fields say, for the image files and the previews alike; captions, places, people labels, dates and the other metadata are the information an item carries.
- `fixtures/minimal.json` is a small hand-authored library that most business tests start from.
- `scripts/check-fixtures.cjs` applies the same rules to every record of both fixtures, whether written by hand or generated: references, `purge_at` against the retention, storage against the rule, honoured requests against the albums, dates (nothing other than `taken_at` before 2025-01-01 or before the account was opened, nothing after the clock except due times), the history as of each date (item histories in a valid order, member and contribution times, views only through a link active then or by a member joined then, of items the album showed then, answers after requests, honours only on what was shared then, storage never over the quota), image hashes, sizes, types, dimensions and orientation, the runtime profile's file and byte limits, each item's `removal_history` in time order (as the App appends it), wire messages and the reference counts above. For a fixture with an activity log (the reference) it also checks the log row by row against what the App writes: every row has an action, actor and `details` keys the App writes (the table in the script; `tests/log-shapes.test.cjs` checks that table against the rows the App wrote in the business tests, both ways); effects follow their event; seeded rows carry no request or event ID; every recorded change has its rows at its time (each arrival with its backup and stack effects, each member change and contribution with its effects, each cover choice); every album item entered the album after it was added and before anything showed it there; the account holder's rows fall in waking hours; and the notifications are exactly those the App writes for the events recorded (including the arrival that crossed 80%).
- A task loads its own library, people, albums, shares, history, clock and image files with `env.load_seed` through the same seed schema.

## Commands

From this folder (`apps/fernshelf`):

```sh
npm test                     # business tests (node --test tests/business.test.cjs)
npm run example              # walkthrough on the reference library (examples/run.cjs)
npm run contracts:check      # tools.json and seed/events/state schemas match scripts/build-contracts.cjs
npm run fixtures:check       # fixture consistency
node scripts/build-reference-fixture.cjs --check
npm run mcp                  # real MCP checks on the public runtime (scripts/real-mcp.cjs)
npm run mail-flow            # Fernshelf -> Mail on real processes (scripts/mail-flow.cjs)
npm run test:web             # the page on the real shared Web Host, no npm dependency (tests/web-smoke.cjs)
npm run test:browser         # clicks in Chromium (tests/web-browser.cjs); needs the repository's Playwright
npm run coverage:check       # evidence/coverage/report.* match the fixture (also part of npm test)
npm run patterns:check       # the library shows none of the measured regularities (also part of npm test)
npm run previews:check       # pictures: one preview per record, hashes, licences, asset-backed previews equal their assets (also part of npm test)
node scripts/attribution.cjs --check # ATTRIBUTION.md matches contribution/image-sources.json (also checked by npm test)
npm run coverage:query       # the counted records read back through the App's tools on the public runtime
npm run evidence:dependencies # Mail and items.read demonstrations with transcripts (evidence/dependencies/)
npm run evidence:dependencies:check # regenerate both transcripts twice and compare with the committed files
npm run evidence:capture     # workflow screenshot sequences in Chromium (evidence/gui/); needs the repository's Playwright
```

From the repository root:

```sh
npm run app:verify -- --app apps/fernshelf --output .artifacts/fernshelf.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions <base-sha>
npm test
```

The business tests and the example need only this folder. `scripts/real-mcp.cjs`, `scripts/mail-flow.cjs`, `scripts/dependency-evidence.cjs`, `scripts/capture-workflows.cjs`, `coverage:query` and the two web tests look upwards for a public checkout. From a copy of the package alone, pass `--runtime DIR` (and `--mail DIR` for the Mail flow).

## Resource registration and its fallback

`items.read` returns an item's image bytes through Core's `ctx.assets.read`, under the parent item. This needs the platform registration `runtime/registrations/fernshelf.json` (`{"app_id":"fernshelf","resource_access":{"item":"fernshelf.items.get"}}`), proposed with this package and awaiting an Infra maintainer's decision ([what depends on it](#registration-dependency)). A task policy still decides access: for example, a constraint on `fernshelf.items.get` to some IDs limits whose bytes can be read.

If maintainers decline the registration, delete that one file. Every other operation is unchanged, and `items.read` is then refused by Core with `not_available`. To withhold the tool from discovery as well, load `fixtures/policies.metadata-only.json` (the same profiles without `fernshelf.items.read`) as the task policy. `scripts/real-mcp.cjs` checks both on a runtime copy without the registration.

A trashed item's file is not offered to Core (`assetReferences` lists active items only), because Core asks for those references without a clock. `items.read` answers `in_trash`, and Core's generic `resources/read` refuses, until the item is restored.

## Mail notices (optional)

Fernshelf declares one `messaging.publishes` entry: `channel.email` with Mail 1.3.0's wire schema `urn:pale:email-message:2`. The schema is copied byte for byte into `schemas/router-message.schema.json`. Fernshelf builds no inbox.

`src/publisher.cjs` is the Infra-run sender. Infra runs it with its own Fernshelf Infra connection and a Messaging publisher connection. It reads a notification's stored wire message through `env.snapshot` and calls `router.publish` with a request ID derived from the run epoch and the notification ID. It never writes back into Fernshelf.

The wire message ID is `fernshelf-<notification ID>-<digest>`, where the digest covers the notification's event, time, kind, object, title and body. Notification IDs restart after a Fernshelf-only reset, while the router and Mail deduplicate on the CloudEvents source and ID. With the digest, a different notification that reuses an ID is a new Mail message, and the same notification produced again by the same event after a reset is still delivered once.

`scripts/mail-flow.cjs` shows the following on real processes:

- the received Mail record and its committed receipt;
- an identical retry, and a re-run under a new request ID, each answered from the first receipt with one inbox record;
- a second sender process refused for the same run;
- after a Fernshelf-only reset, a different notification that reuses the delivered notification ID delivered as a new Mail message, and the identical notification rebuilt by the same event answered from the first receipt;
- no message while email notices are off;
- a rejected delivery without an Infra grant, which leaves no Mail record and Fernshelf unchanged.

## Files

| Path | Contents |
| --- | --- |
| `plugin.cjs` | Core hooks (`validateSeed`, `handleTool`, `applyEvent`, `records`, `objects`, `references`, `assetReferences`) and `visibility` |
| `src/derive.cjs` | Clock-derived states, the visibility rule, storage, warnings, `settle` |
| `src/reads.cjs`, `src/library.cjs`, `src/albums.cjs`, `src/removals.cjs`, `src/events.cjs` | W1 reads; item edits and trash; albums, members, saving and links; answering removal requests; the seven events |
| `src/model.cjs` | Seed validation, records, objects and media references |
| `src/notify.cjs`, `src/publisher.cjs` | Notifications with their wire messages; the Infra-run Mail sender |
| `schemas/` | Generated seed (definitions inlined), events and state schemas; copies of the shared platform schemas and of Mail's wire schema |
| `scripts/` | Contract and fixture builders, consistency checks, the pattern audit (`pattern-audit.cjs`), real-MCP and Mail-flow scripts; `coverage-report.cjs`, `dependency-evidence.cjs` and `capture-workflows.cjs` for the delivery evidence |
| `dev/` | `catalogue.cjs` (writes `contribution/image-sources.json` from the collection ledger, the selection notes and the downloaded renditions; verifies each licence from the API row), `places.cjs` (the four invented places of `fixtures/minimal.json`) and `encode-previews.py` (the authoring-time encoder `build-previews.cjs` calls; Python 3 with Pillow) |
| `assets/` | The 64 image files (JPEG, made from the photographs), named as the phone names them |
| `ATTRIBUTION.md`, `contribution/image-sources.json`, `contribution/image-uses.json`, `contribution/picture-hashes.json` | Credits for every photograph; the photograph catalogue (source, author, licence, hashes, real capture time); which record shows which photograph and how; the SHA-256 of every picture |
| `evidence/` | Delivery evidence index (`README.md`), the screen-by-screen comparison with the reference products (`reference-pairs.md`), workflow screenshot sequences (`gui/`), dependency transcripts (`dependencies/`) and the dataset coverage report (`coverage/`); review material, not runtime assets |
| `tests/` | Business tests (`business.test.cjs` loads them all, including `coverage.test.cjs` and `evidence.test.cjs`, which check the committed delivery evidence), App-only harness, verifier inputs (`cases.json`); `web-smoke.cjs` and `web-browser.cjs` for the page |
| `gui/` | `index.html`, `src/app.js` (the page's controller), `src/view.js` (reviewer renderer), `public/previews/` (the preview pictures, the page's only static files), `README.md` |
| `web.registry.json` | One-App registry used to start the shared Web Host for this package |
| `examples/` | `run.cjs` walkthrough and `scenario.json` (Dana's removal request) |

## Limitations

These follow the approved plan:

- The web page is the account holder's view only. There is no reviewer console or view for other people.
- One account per instance, and every album is the account holder's.
- There is no face recognition, visual search or pixel-level duplicate detection.
- Only 64 item records carry an image file that `items.read` returns, the runtime profile's limit (see "Image files" above); the page's previews are page assets, not records.
- The Agent cannot upload or edit pixels. Videos are metadata only (the page shows a still as their cover).
- People labels, the plan, the quota and preferences are seed data.
- There are no payments.
- There is no outbox or cross-App transaction for Mail notices.

Deferred to a later version: partner sharing, albums owned by others, links to loose items, conversion to a smaller quality, memories, and creating or renaming people labels.
