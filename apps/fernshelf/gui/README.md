# Fernshelf web page

`index.html` and `src/app.js` are Fernshelf's own page and controller: the account holder's photo library with its albums, sharing, removal requests, storage, activity and trash. The repository's shared Web Host (`runtime/web/server.cjs`) serves them and connects the page to a fixed **Agent** MCP process for one run. The shared `runtime/web/client.js` supplies the session, tool discovery, the MCP call, the New album schema form and text-only DOM helpers; Fernshelf's controller makes its own forms and writes, with the version handling described below. `src/view.js` is the compatible reviewer renderer named by the legacy profile in `contribution/gui.json`.

The page was added after plan approval, because the maintainers asked every Environment for one ([comment on #111](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/111#issuecomment-7123353250)); the approved plan described an MCP-only App. No business schema, tool, event or seed format changed for it.

## Start

From the repository root (Node 18 or later, nothing to install):

```sh
node runtime/web/server.cjs --app fernshelf --registry apps/fernshelf/web.registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. `apps/fernshelf/web.registry.json` is a one-App registry that points at this folder (`"path": "."`) with the package clock (`fixtures/clock.json`), so the Host needs no change and neither does the repository's `apps.registry.json`. The images are the exception: `items.read`, and with it every thumbnail and photo, needs the proposed platform registration `runtime/registrations/fernshelf.json`, which awaits an Infra maintainer's decision; without it the page shows "Image not available" and everything else works ([README](../README.md#registration-dependency)). State goes to the repository's `.state/` unless `--state-dir` is given.

- `--profile sandbox` (on a new run) allows every Agent write. `--profile scenario` allows only the ten reads: the page then shows no write controls, and the Host refuses a forced write.
- Starting a Host on an existing run never resets it or changes its policy. Loading a task, injecting events or moving the clock stays with the separate Infra MCP connection; the page has no route for any of them.
- The same run, registry and state directory let an MCP client and this page observe the same backend. **Refresh** reads it again; reopening the page shows what is committed. The page also reads the whole view again after each of its own writes, and as soon as any of its reads shows that something changed elsewhere.

## Views

The layout follows the reference products (Immich and Google Photos; the screen-by-screen comparison is in [`../evidence/reference-pairs.md`](../evidence/reference-pairs.md)): a wide "Search your photos" bar with a Filters button, Refresh as an icon, the Activity bell and the account's initials at the top; in the sidebar Photos, then a **Library** label before Favourites, the three most recent albums under Albums, and the storage meter ("13.95 GB of 15.00 GB used") at the foot of every page. Below 760 px the sidebar becomes a drawer opened from a one-line top bar (menu, search, account), the grid is the page at full width with no inner scroll box, and the photo panel opens only in the viewer.

| View | What it shows | Reads |
| --- | --- | --- |
| Photos | The library grid grouped by the day items were taken, newest first, each day headed by its date ("Sat, Nov 14, 2026") and, muted, its most common place; tiles keep their aspect ratio in justified rows, and a day with few items sits beside the previous one. Tiles are the picture alone (the caption is the tile's name and tooltip) with small overlays: a heart for favourites, "3 ⧉" for a stack, ▶ for a video, a select circle on hover or focus. An item without a file is a flat neutral tile with a type icon. A rail on the right lists the months and years and jumps to them | `items.search` (all pages), `items.read` for thumbnails |
| Search results | While the search box or a filter is set: the matching items in one justified grid under a row of removable chips ("Caption contains “hall”", "Person: Dana"); no match says "No photos match …" with Clear search. The Filters panel offers what `items.search` accepts: person, place, date range, type, album, favourites only, archived only | `items.search` with those arguments |
| Viewer | Opened by clicking a tile: the picture fitted to the window, previous and next (buttons and the arrow keys) through the order of the view it was opened from, Esc or ← to close, and Info to show or hide the info panel as a right-hand column (a full-screen sheet on a phone) | `items.get`, `items.read` |
| Info panel | Beside the grid on wide screens and in the viewer: Favourite, Edit details, Add to album and a ⋮ menu (Archive, Move to trash); the caption, time and place in the account's time zone; people; details (date with weekday and time, the file line "IMG_20261114_164110.jpg · 12 MP · 4080 × 3060 · 4.8 MB", source and backup, the place with its coordinates); stack versions with thumbnails, the cover marked; the albums it appears in, with covers; **who can see it** (joined members, links, invited people, recorded views and saves, what returns on restore); removal requests and history | `items.get`, `items.read`, `exposure.get`, `account.get` |
| Favourites, Archive | The same day-grouped grid, filtered on the App's flags; an empty view explains itself in one sentence | `items.search` |
| Albums | All / Shared / Private, a sort (most recent, title, oldest first), Create album, and album cards with cover, title, the date range of their items, item count and sharing and link state | `albums.list`, `albums.get` (per card as it scrolls into view) |
| Album page | A large title, the date range and item count, joined members as initials with an invite button, Add items, Create link and a ⋮ menu (Rename, Delete album); members (current and former) with their role on the row and links with state, creation date, expiry, views and saves; items in album order with members' contributions; an empty album shows an "Add photos" card | `albums.get` |
| Sharing | Shared albums as cards, then who sees what (members and active links per album); a "Shared links" view lists every link with its album, state, expiry and views | `albums.list`, `albums.get` |
| Requests | Removal requests, pending first, with requester, message, scope, the named items, members' photos named by who added them, answers and the albums an honour took them down from | `removals.list`, `albums.get` for albums that hold members' photos named in a request |
| Storage | Plan, used and free space, trash, waiting backups, duplicates, bytes by kind and source, a table of items by area (Photos view, Favourites, Archive, Trash), the largest items and the duplicate copies; a duplicate copy opens a side-by-side comparison of the items with the same content | `storage.summary`, `items.get` for a comparison |
| Activity | Notifications about what members, link viewers, requesters and the device did. The last 90 days (counted back from the newest notice) are listed; older notices, back to when the account was opened in January 2025, are folded under **Earlier** | `notifications.list` |
| Trash | A banner with the retention rule, Restore all and Empty trash…, and the trashed items grouped by the day they were moved there, newest first, each tile labelled with its days left (red at three days or fewer) | `items.search` with `state: trashed` (rows carry `trashed_at`, `purge_at` and `days_left`) |

Images are only ever the bytes `fernshelf.items.read` returns on the Agent connection, shown through `blob:` URLs. An item without a file, a video, an item waiting for backup or an item in the trash shows a neutral tile, and a policy that withholds `items.read` leaves every tile neutral. In the reference library 64 of the 428 item records have a file (the most the runtime profile allows), concentrated in the newest months, every album cover and the photos the workflows open.

## Workflows in the page

| Workflow (plan §2) | Controls | Writes |
| --- | --- | --- |
| W2 Organising | Favourite toggle; **Edit details** (caption, favourite, archived, corrected capture time); people chips with remove and **Add person**; **Make cover** in a stack; **Archive**/**Unarchive**; selecting several items (tick their circles, or **Select**) for **Add to album**, **Favourite**, **Archive** or **Unarchive**; **New album** and **Create album**; album **Add items** (picker), **Rename**, **Move earlier/later**, **Remove from album**, **Delete album** (with the option to end access); the album chooser has a search box, New album…, the three most recent albums and covers | `items.update`, `albums.create`, `albums.update`, `albums.delete` |
| W3 Sharing | Album **Invite** (person and role), the member's role on the row (opens **Change role**) and **Remove**, **Create link** (an exact expiry, or the presets Never, in 1 day, in 7 days, in 30 days, in 3 months, in 1 year, counted from the library's own time), **Revoke**, contribution **Save to my library** | `albums.members.invite`, `albums.members.update`, `albums.save_item`, `links.create`, `links.revoke` |
| W4 Removal requests | **Honour…** and **Decline…** with an optional note; the photo panel shows where each named item is visible before answering; after an honour, a summary lists what was taken down, what is not yours, and the views and saves that cannot be called back | `removals.respond` |
| W5 Storage and trash | **Move to trash**, **Restore**, **Delete forever** (with confirmation), on one item or several (selected in the grids); **Restore all** and **Empty trash…** in Trash; Storage lists the largest items and the duplicate copies, and the comparison of a duplicate offers **Move to trash** per copy (and **Make cover** when the copies are versions of one stack) | `items.trash`, `items.restore`, `items.purge`, `items.update` |
| W1 Library (read-only) | All views above | the ten reads |

Every write the App answers with `removal_honored` warnings (adding to a shared album, inviting, creating a link, restoring) opens a notice naming each person, the photo and when their request was honoured. After each of its own writes the page shows a short confirmation banner under the search bar ("Changes saved.", "Moved to the trash.", "Link created."); there is no permanent status line. A refusal is explained in the form or confirmation that caused it (one outside a dialog in a red banner in the same place), in the page's own words for each error code (for example, deleting an album that is still shared without ticking "Also end access" says so; the message only points to what the dialog offers, so a dialog drawn without that box says to cancel and open Delete album again); the App's messages are written for the Agent and name IDs, so the page does not show them. A refused corrected capture time names the rule: the App refuses a capture time later than when the item was added, and since its message is written for the Agent, the page compares the time it sent with the added time it read for the form and says "Corrected capture time must not be later than when the photo was added, …" with that time. The code stays on the error element (`data-code`) for tests. Nothing refused is reported as saved.

The page shows names, titles and dates, never record IDs: links are listed by state and creation date, members' photos by who added them, albums by title (an album deleted since is named as such), stack versions by number, exact capture time and size, and an item's history in words.

All 13 Agent writes are reachable from the page. Not in the page, by design:

- Events by other people (joins, views, saves, contributions, removal requests and withdrawals), new items from the device, the clock, loading a task and resets: these are Infra operations and have no browser route.
- Mail notices: the Infra-run sender (`src/publisher.cjs`) needs a Messaging publisher connection the browser does not have.
- Several-item `albums.update` `order` beyond moving one item earlier or later, and `remove_ids` on several items at once: the page offers per-item moves and removal; the MCP tool accepts the longer forms.

## Forms, versions and what the page keeps

- **Forms.** Each form shows only the fields a person fills in: Rename (title), Edit details (caption, favourite, archived, corrected capture time), Invite (person, role), Change role (role), Create link (expiry), Honour and Decline (a note). The album, member, request and the decision are set by the button that opened the form; no form asks for a record ID. A form is offered only when the live Agent discovery lists its tool; a field a task policy denies is refused by Core (`permission_denied`) and the form says the action is not available. New album is the shared schema form, whose only field is the title.
- **Times in forms are the browser's.** The corrected capture time and a link's expiry are `datetime-local` fields, which show and read the browser's local time to the minute, and the form says so. The Edit details hint ("Currently …") is written in the browser's time zone too, so it matches the field; the time sent is converted from the browser's zone. Everywhere else the page writes times in the account's time zone (America/Los_Angeles for the reference account).
- **First item shown.** The page opens on the newest item that has an image file (the items arrive newest first; with no such item it opens the newest item), which in the reference library is the newest item itself. A selection already made in the tab is kept. The grid keeps its newest-first order.
- **Icon.** The page declares an icon (an empty `blob:` image, set by the controller), so a browser does not ask the Host for `/favicon.ico`, which it answers 404. The Host's content policy allows images only from the page itself and `blob:` URLs, so a `data:` icon in `index.html` would be refused and logged as an error.
- **One version per view.** Core keeps one version for the whole library, and every read answers with it. The page reads a view as one batch: every page of the items, the trash, the account, the albums, the requests, the open album and whatever the open view needs (storage, notifications, the albums behind Sharing and Requests). If the answers carry different versions, because something committed while they were being read, the batch is read again. So everything on screen was read at one version.
- **Several items at once.** Where the tool takes several IDs (Move to trash, Restore, Delete forever, Add to album) one call carries them all (50 at most per call; Restore all and Empty trash split a longer trash into calls of 50). Favourite and Archive on several items call `items.update` once per item: the first call sends the version of the view the person selected in, and each later call sends the version the page's previous call returned. If anything else committed in between, that call is refused as stale, the page says how many changes were saved before it, and reads the view again.
- **Writes carry the version of what the person saw.** A form first reads the record it shows (the item, the album or the requests) and sends the version of that read. A confirmation or chooser drawn from the view (Delete album, Remove member, Revoke, Delete forever, Empty trash, Add to album, Add items, Save to my library) keeps the view's version as it was when it opened and sends that. A plain button (Favourite, Archive, Move to trash, Restore, Restore all, Make cover, Move earlier and later, Remove from the album, adding and removing people, the actions on selected items) sends the view's version as it was when the button was drawn; the duplicate comparison reads the group when it opens and its buttons send that read's version. In the viewer the info column is the page's one panel, moved into the viewer, so its controls are the same controls with the same versions. If anything committed since, Core answers `stale_version`, the dialog (or, for a control outside a dialog, an error banner under the search bar) says "Something changed in the library since this was opened…", and nothing is overwritten. While the view is being read again only forms write; any other control answers with the same message.
- **Reading again.** After each of its own writes the page reads the whole view again. When any later read (an image, "who can see this", an album cover, a form) answers with a newer version than the view's, the view is out of date and the page reads it again, also behind an open dialog. The view then shows the change, and the dialog still sends the version it opened with, so confirming it shows the conflict instead of acting on state it did not show. **Refresh**, the first load and a search do the same.
- **What is kept.** Only image bytes (an item's file never changes, and a purged item is never read again) and the tool schemas are kept between reads. The open view, the search filters, an unsent form and the selection are the only other page state (the open view, the Albums filter and sort and the Sharing tab are kept in `sessionStorage` across a reload).
- **Retries.** An unchanged form or button retried after a failure reuses its request ID, so a write whose answer was lost commits once.
- App text is inserted as text nodes. The page's styles are added to the shared stylesheet through the CSS object model at start-up (the Host serves one stylesheet and its Content-Security-Policy allows no inline styles); one of these rules makes the `hidden` attribute always hide.

## Performance

Each call costs what Core does around it: Core reads the run's whole state, validates it, runs the App, validates the result and writes the state back, and the Agent process answers one call at a time. The stored state of a fresh run of the reference library is about 4.1 MB: the library (about 641 KB compact, mostly the two-year history and its 1,246-row activity log) twice, as the current and the initial data, and the 64 image files (923,050 bytes) twice, base64-encoded. On the real runtime the median of five calls, measured back to back at load average 2.6–2.8 (Linux, 20 cores), was 0.19 s for a read and 0.16 s for a write on Node 22, and 0.21–0.24 s and 0.17 s on Node 18; an image read takes the same as any other read. In a CPU profile of the Agent process (taken with the previous revision's state), most of a call is Core validating the library against the seed schema six times, then Core's check of the image bundle (a hash of every file), copying, parsing and writing the state; the App's own code is under 10 ms. The Host also lists the tools before each call, which reads and validates the state once more.

Correctness comes first, so the page reads the whole view again after every write (see above) instead of keeping lists that could have changed. A load of the Photos view is about 11 calls before the grid is drawn: the Host's list read, both pages of the items (359 rows, 200 to a page), the trash, the account, the albums, the requests and the storage summary (for the sidebar meter on every page), then the selected item and "who can see this"; thumbnails and the covers of the sidebar's recent albums follow. What keeps it from being slower:

- the reads of one view are sent together;
- a dialog closes as soon as its write commits, and the view is read behind it;
- image bytes are read once per page load and reused; the viewer's and the panel's image go ahead of queued thumbnails, and thumbnails load two at a time as they scroll into view;
- album covers are read only for cards and rows on screen;
- the search box refreshes after a pause in typing.

Measured in Chromium 141 against the shared Host on a fresh `sandbox` run of the reference library, three runs on each Node version (the Host on that version), load average 2.6–3.0:

| Action | Node 18 | Node 22 | Calls |
| --- | --- | --- | --- |
| First load: grid drawn | 3.6–4.3 s | 3.6–4.2 s | 11 |
| First load: first thumbnail shown | 5.9–6.1 s | 5.4–5.5 s | 17–18 in all by then |
| Open a photo in the viewer (image already read for the grid) | 0.3–0.4 s | 0.3–0.9 s | 1–2 |
| Refresh button, until the view is drawn again | 5.0 s | 4.5–5.1 s | 14–16, with covers and the panel's reads |

These grew from the previous revision (first load 2.7–3.7 s, Refresh 2.4–2.9 s) because the state now carries 64 larger image files, each load also reads the storage summary for the sidebar meter, and the sidebar's recent albums and the panel's album rows read their covers. Under more load they grow in proportion to the per-call time. No single call came near the Host's request timeout or the runtime client's 6 s limit. The browser test (`npm run test:browser`, 180 checks) takes about 12 minutes at load average 2–3.

## Checks

```sh
node --test tests/web-smoke.cjs     # from apps/fernshelf; real Host, no npm dependency
node tests/web-browser.cjs --out DIR # needs the repository's Playwright and Chromium
node scripts/capture-workflows.cjs   # ordered screenshots of every workflow into ../evidence/gui/ (same needs)
```

See [`../VALIDATION.md`](../VALIDATION.md) for results and [`../evidence/README.md`](../evidence/README.md) for the workflow sequences and the reference comparison.
