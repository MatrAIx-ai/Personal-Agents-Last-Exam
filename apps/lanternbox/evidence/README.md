# Lanternbox evidence index

What a reviewer needs to compare the page with the original and to follow each workflow step by step. Nothing in this folder is loaded by the App.

- **Implemented screenshots:** `screens/*.png`, written by `node apps/lanternbox/tests/web.browser.cjs --evidence` during the same run that makes the browser checks. `screens/index.json` lists each file with the App revision it was taken at.
- **Build:** the implementation commit named in the PR's `/submit-implementation` comment, run on `main` at `ee1be4b` (runtime 1.6.0).
- **Browser and viewport:** Chromium 158, 1280 × 900 (390 × 800 and 390 × 844 for the two narrow ones). `w4-01` and `w1-11` show the whole page; the others show the first screen.
- **Account:** `lanternbox-okoro`, the synthetic account of `fixtures/minimal.json`, starting at the fixture clock (18 November 2026, 12:00 PM New York time). Every person and every viewing in the screenshots is invented; the films, their pictures and their credits are real (see `data/` and the Credits page).
- **Readback:** after every write the test reads the stored record through a separate Infra MCP connection (`env.snapshot`); the check named in each step below is that readback.

## Reference pages, pairing and layout scores

The page follows the original platform (Netflix). Each workflow's main page is paired with the original's page for the same step, in the same state and at the same viewport, 1280 × 900, and measured with `pale-env:gui-layout-compare`. Files, commands and versions are in [`layout/README.md`](layout/README.md); the report page is [`layout/report/index.html`](layout/report/index.html) (open it from a checkout).

| Workflow | Original page (measured 6 December 2026, signed out) | Lanternbox screenshot | Layout | Note |
| :--- | :--- | :--- | :--- | :--- |
| W1 The catalog | https://www.netflix.com/browse/genre/34399 (a catalog page) | `w1-01-catalog.png` | 0.94 | Worst row: picture share, 58% against 23%. Lanternbox's pictures are all loaded; the original loads its pictures as the page is scrolled. |
| W1, W2 A title with its episodes | https://www.netflix.com/title/80057281 (a series) | `w1-03-series-as-sana.png` | 0.99 | Worst row: rail height, 369 against 321. |
| W4 Change plan | https://www.netflix.com/signup/planform, after "Next" (the plans side by side; public, no account) | `w4-03-pending-downgrade.png` | 0.83 | Worst rows: the original's plan page has no top bar (Lanternbox keeps its bar on every page), and its cards are 686 px tall against 640. |
| W3 Profiles | Manage Profiles | `w3-03-profile.png` | N/A | The original shows it only to a signed-in paying member. |
| W3 Viewing history and devices | Viewing activity; Manage access and devices | `w3-04-hidden-viewing.png` | N/A | As above; a capture would also show a real member's history. |
| W4 Plan and billing | Membership | `w4-01-plan-and-billing.png` | N/A | As above. |
| W1 Notifications | the bell's list | `w1-06-notifications.png` | N/A | As above. |

Result: [layout 0.92 -> pass](layout/report/index.html), three pairs measured and four N/A. The four N/A pages need a signed-in, paying member's session; they can be measured the same way if a reviewer agrees to a capture from such a session.

For the four N/A pages the approved plan names these help articles; they describe the steps and are not used as layout references, because a help article is not the page of the step it describes.

| Flow | Help article | Lanternbox view |
| :--- | :--- | :--- |
| Profiles and maturity levels | https://help.netflix.com/en/node/10421 | Profiles: New profile, Edit profile, Delete profile |
| Viewing history and device activity | https://help.netflix.com/en/node/101917 | Profiles, "Viewing history" with Hide and Unhide; Plan and billing, "Devices" with Sign out |
| Cancelling | https://help.netflix.com/en/node/407 | Plan and billing: Cancel plan, Undo pending change |

Both pictures of each measured pair are side by side in the report page: the original's three public pages were captured signed out, at the same viewport, and are kept in `layout/report/shots/` as evidence only. No picture is kept for the four N/A pages. Lanternbox reuses no text, title, artwork, name or code of the original, and its rules are its own.

What is the same and what differs:

- **Same frame.** A dark page; one bar across the top with the name, the sections, search and who is watching; a billboard for one title; then the catalog as rails of pictures, five across, moved by arrows. A title has its own page: a strip of anchors under the bar, the billboard, the facts, and each season as a rail of episode cards, three across.
- **Same pages.** The catalog (with its search and filters), a title, a profile, plan and billing, the plans side by side, notifications and credits each have their own address. Reload, back, forward and a pasted link return the same page.
- **Pictures.** Every title and every episode has a real picture: one frame of the film itself, kept as a file in `gui/public/pics/` (112 files) with its source, second and SHA-256 in `data/catalog/pictures.json`. The films are in the public domain in the United States or under a Creative Commons license; the Credits page of the App (`w1-09-credits.png`) lists the basis for each. Nothing is drawn or generated. A rail card sets the title's name over its picture, and a profile's picture is a square cut of one of the freely licensed animated films.
- **Different on purpose.** There is no player: a position is set in a form (minutes:seconds), because what a task changes is the stored position. "Viewing as" can also be nobody, which shows the whole catalog, because the account holder's agent acts for every profile. Each plan says in words whether a move is possible now and why not, which the original shows only after the attempt. The catalog is a small one of freely licensed films, most of them old, so the pictures are mostly black and white. Every title is in one rail, the one of its first genre.

## Ordered sequences

Each step: where it starts → the control → what the form or page confirms → the stored result, with the browser check that asserts it and the App revision after the step.

### W1 Catalog and viewing state (read-only)

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | the access link | open it | status line names the plan, the status and the time with its zone in words | "The page opens on the catalog as the account holder and names the account" (0) | `w1-01-catalog.png` |
| 2, empty | Home | search "zeppelin" | "No titles match.", count 0 | "A search with no match says so" (0) | `w1-02-empty-search.png` |
| 3 | Home, viewing as Sana | select Private Snafu | "Next up: nothing new to watch" | "As Sana, every released episode is watched: nothing is next" (0) | `w1-03-series-as-sana.png` |
| 4 | the same title | Viewing as → Dele | "Next up: Season 2, episode 4 · A Lecture on Camouflage" | "As Dele, the same series is next up at season 2, episode 4" (0) | `w1-04-series-as-dele.png` |
| 5 | Home | Viewing as → Timi (kids) | 19 titles, none above 7+ | "As the kids profile the catalog leaves out everything above 7+" (4) | `w1-05-kids-catalog.png` |
| 6 | Infra applies `examples/scenario.json` (a new episode) | Notifications | the notice, newest first, with its label and the episode's still beside it | "The event's notification appears after a refresh" (16); "Each notice about a title shows its picture, and only those" | `w1-06-notifications.png` |
| 7 | Plan and billing | resize to 390 px | nothing overflows | "At 390 px nothing overflows sideways" (21) | `w1-07-narrow.png` |
| 7a | a title page | resize to 390 px | the billboard text and its tags stay inside the page | "At 390 px the billboard text and its tags stay inside the page" (19) | `w1-10-title-narrow.png` |
| 7b | Home, No longer available | read | each name under a card is shown whole | "On expired titles the name under the card is shown whole" | `w1-11-expired-cards.png` |
| 7c | a series, Episodes | resize to 390 px; scroll each row to its start, middle and end | no arrow on the left at the start or on the right at the end; no arrow over a card's title, year, "watched" or "Set position" | "At 390 px no left arrow shows on a row of episodes at its start"; "At 390 px no arrow covers the first episode card, its title, year, \"watched\" or \"Set position\""; the same for the poster rows on Home | `w1-12-episodes-narrow.png` |
| 7d | Caminandes, Chaplin: The Mutual Comedies and Private Snafu, Episodes | resize to 390 px, then 768 px | each episode card fits its row and its text is whole ("· not started", "2 min") | "At 390 px every episode card of ttl-caminandes as prof-sana fits its row and no text on it is cut" and the same for the other titles, profiles and 768 px | `w1-13-episodes-narrow-whole.png` |
| 7e | a profile, Viewing history | read | the "Show hidden viewings" box sits beside its label | "The \"Show hidden viewings\" box sits beside its label" | `w3-08-history-toggle.png` |
| 7f | Home, scrolled, offline | the Notifications link | "The connection was lost …" at the foot of the window, in view, with Try again; after the connection is back, Try again opens Notifications | "Offline, a menu link says at once and in view that the connection was lost, with Try again"; "Try again reads the page once the connection is back, and the message goes" | `w1-12-connection-lost.png` |
| 7g | Profiles at 390 px | a profile tile | the chosen profile's details are in view, and its name has the keyboard | "At 390 px, choosing a profile brings its details into view and gives them the keyboard" | `w1-13-profile-narrow.png` |
| 8 | a run under the read-only policy | open the page | no write button anywhere | "Under the read-only profile the page offers no write button" (0) | `w1-08-read-only.png` |

### W2 Lists, progress and history, per profile

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1, confirmation | Private Snafu as Dele | Mark watched on season 2, episode 4 | "Mark … as watched for Dele? This is recorded as marked by hand; it adds no viewing to the history." | — | `w2-01-mark-watched-confirm.png` |
| 2 | the form | Mark watched | episode reads "watched (marked by hand)" | "Mark watched stores the progress as set by hand and adds no viewing" (1) | — |
| 3 | episode 5 | Set position → 2:00 | the form takes minutes:seconds | — | `w2-02-set-position-form.png` |
| 4 | the form | Save | episode reads "at 2:00 of 5 min (set by hand)" | "Set position stores the position for that profile only" (2) | `w2-03-progress-after.png` |
| 5, refused | episode 5 | Set position → "ten minutes" → Save | the form asks for minutes:seconds; no request is made | "A position that is not minutes:seconds is refused in the form before any request" (2) | — |
| 6, refused | episode 5 | Set position → 999:59 → Save | the form stays open and says the position must be between 0:00 and the length of the episode | "A refused write stays visible in the form and changes nothing" (2) | `w2-04-refused-position.png` |
| 7 | The Kid as Dele | Add to watchlist → Add | the button becomes Remove from watchlist | "Add to watchlist stores the entry on the chosen profile" (3) | — |
| 8 | the same title | Remove from watchlist → Remove | — | "Remove from watchlist removes it" (4) | — |
| 9 | Profiles, Sana | Hide on the newest viewing | the row leaves the default list | "Hide stores the flag and takes the viewing out of the default list" (8) | — |
| 10 | the same profile | tick "Show hidden viewings" | the row is back, marked hidden, with Unhide | — | `w3-04-hidden-viewing.png` |
| 11 | the hidden row | Unhide | — | "With hidden viewings shown, Unhide restores it" (9) | — |

### W3 Profiles and devices

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1, not possible | Profiles (4 of 4) | New profile | the button is disabled, and beside it: "New profile is not possible now: the Standard plan allows 4 profiles. Delete one, or move to a plan with more." | "With four of four profiles New profile cannot be pressed, and the page says why beside it" (4) | `w3-01-refused-fifth-profile.png` |
| 1a | Auntie Bisi | read Continue Watching | each title in progress shows its still with a bar filled to the share watched, and the line of text under it | "Continue Watching shows a still of its own for each title in progress"; "Each still has a bar filled to the share watched" | `w3-07-continue-watching.png` |
| 2, confirmation | Auntie Bisi | Delete profile | "This removes 31 viewings, 9 watched or started episodes and films, and 4 titles in My List. It cannot be undone." | "The delete form says what it will remove" (4) | `w3-02-delete-profile-confirm.png` |
| 3 | the form | Delete profile | — | "Delete profile removes the profile with its rows and records the counts" (5) | — |
| 4 | Profiles (3 of 4) | New profile → Kids → Create | the new profile has the 7+ ceiling | "New profile creates a kids profile with the 7+ ceiling" (`prof-r1`, 6) | — |
| 5, refused then saved | the new profile | Edit profile → ceiling 13+ → Save; then 7+, name Ola, autoplay Off → Save | first the form says a kids profile cannot go above 7+, then saved | "Edit profile refuses a kids ceiling above 7+ and then saves the corrected form" (7) | — |
| 6 | Profiles | select Sana | settings, watchlist, Continue watching, Viewing history | — | `w3-03-profile.png` |
| 7 | Plan and billing | Sign out on Sana's phone | the device reads "Signed out" and has no button | "Sign out is stored and the button goes away" (10) | — |
| 6a | Profiles, Sana | Show more under Viewing history | 60 rows instead of 30 | "Show more reaches the older viewings" (4) | `w3-06-history-more.png` |
| 6b | Profiles (3 of 4) | New profile → Create with no name | the form opens as Adult with the 18+ ceiling; "Enter a name."; nothing is sent | "A new profile starts as an adult one with the highest ceiling"; "An empty name is refused by the form itself, in plain words" (5) | — |
| 6c | Profiles | read | the picker of faces is at the top, above the profile | "The profile picker leads the Profiles page, above the profile it shows" | — |
| 6d | after Delete profile | read the address | it names the profile now shown | "After a delete the address names the profile now shown" | — |
| 8, stale | Dele, Edit profile open | Infra applies an event, then Save | the form stays open, says something changed after the page was read, and offers Read again | "A form opened before another change reports the conflict and saves nothing"; "The conflict offers Read again in the form" (17) | `w3-05-stale-form.png` |
| 9, stale delete | Timi, page read before an Infra event | Delete profile → Delete profile | the form shows what the page showed, so the delete is refused and nothing is removed | "Delete profile on a page read before another change is refused and deletes nothing" (18) | — |
| 9b, stale then done | Mark watched open on an episode, the same episode marked from outside | Save, then Read again | no form opens; "That was already done, or it is no longer here, so no form was opened." | "When the episode was marked from outside, Read again opens no form and says it was already done" | `w2-07-read-again-done.png` |
| 9a, stale then kept | Set position open with 1:30, an Infra event in between | Save, then Read again | the same form opens on the current state with 1:30 and "What you entered is kept"; Save stores 1:30 | "After Read again, Set position opens on the current state with the typed 1:30"; "Saving it then stores 1:30" | `w3-09-read-again-kept.png` |
| 10 | Timi | Edit profile → Save with nothing changed | "Nothing was changed." beside the plan and time line; no write, no activity row | "Saving Edit profile with nothing changed writes nothing" (18) | — |
| 11 | Timi | Edit profile → Autoplay → Save | "Saved." beside the plan and time line; focus is back on Edit profile | "Edit profile sends only what changed, and \"Saved.\" sits beside the plan and time line"; "When a dialog closes, focus returns to the button that opened it" (19) | — |

### W4 Plan and billing

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Plan and billing | read, then Change plan | status, devices, the last 12 charges; Change plan opens the plans side by side at `#/plans`, each with why a move is or is not possible | "Change plan opens the plans page at its own address" | `w4-01-plan-and-billing.png` |
| 2, not possible | the plans | Move to Standard with ads | the button is disabled, and under it: "Not possible now: the account has 4 profiles and this plan allows 2." | "A downgrade the plan cannot take is not offered: its button is disabled and the reason is beside it" (10) | `w4-02-refused-downgrade.png` |
| 3, confirmation | the plans | Move to Premium | "Premium starts at once, Nov 18, 2026, 12:00 PM. Its price, $26.99 a month, is charged from the next period, starting Dec 3, 2026, 12:00 AM." | "The upgrade form says the new price and when it starts and is charged" | `w4-06-upgrade-confirm.png` |
| 3a | the form | Confirm | "Premium · $26.99 a month" | "An upgrade takes effect at once" (11) | — |
| 4 | the plans | Move to Standard → Confirm | "Pending change: downgrade to Standard at Dec 3, 2026, 12:00 AM"; the plan is still Premium | "A downgrade is stored as pending and shown with its date" (12) | `w4-03-pending-downgrade.png` |
| 4a, confirmation | the plans | Move to Standard | "Standard starts on Dec 3, 2026, 12:00 AM, when the paid period ends. From then it costs $19.99 a month. Until then you keep Premium." | "The downgrade form says when Standard starts, what it costs and that Premium is kept until then" | `w4-08-downgrade-confirm.png` |
| 5 | Account | Undo pending change → Keep Premium | the form: "Keep your Premium plan? The move to Standard on Dec 3, 2026, 12:00 AM will not happen."; then "Pending change: none" | "Undoing a pending downgrade names the change it undoes", "Undo pending change clears it" (13) | — |
| 6, confirmation | Account | Cancel plan | "The account stays active until Dec 3, 2026, 12:00 AM." | — | `w4-04-cancel-confirm.png` |
| 7 | the form | Cancel plan | "cancellation at Dec 3, 2026, 12:00 AM"; status still active | "Cancel plan stores a pending cancellation and the account stays active" (14) | — |
| 7a, confirmation | Account | Undo pending change → Keep Premium | "Keep your Premium plan? The cancellation on Dec 3, 2026, 12:00 AM will not happen." | "Undoing a pending cancellation names it" | `w4-07-undo-confirm.png` |
| 8 | Infra moves the clock to 3 December | Plan and billing | status "past due", "Suspends at Dec 10, 2026, 12:00 AM" | "After the clock passes paid_through the page reads past due and says when the account suspends" (21) | `w4-05-past-due.png` |
| 8a | with a downgrade to Standard pending, the same clock move | Plan and billing | "Plan: Standard", "Pending change: none", no Undo button | "A downgrade whose date has passed reads as done: Standard, nothing pending, and no Undo offered" | — |
| 8b, confirmation | past due | Cancel plan | "The paid period ended on Dec 3, 2026, 12:00 AM, so the account ends now. This cannot be undone."; closed with Keep plan | "After the paid period, the Cancel plan form says the account ends now and cannot be undone" | `w4-09-cancel-after-period.png` |
| 8c, confirmation | past due | Change plan → Move to Premium | "The paid period ended on Dec 3, 2026, 12:00 AM, so the unpaid period from then is charged at $26.99 a month."; the note under the plans says a downgrade or cancellation applies at once | "After the paid period, the upgrade form charges the unpaid period, not a next period that has passed" | `w4-10-upgrade-after-period.png` |

The refused case over MCP for each workflow (every error code) is in `tests/business.test.cjs` T05–T14, and the stale and replayed writes in `tests/mcp.integration.cjs`.

### W5 Addresses and the controls of the bar and the rails

No screenshot of its own; each step is a browser check of `tests/web.browser.cjs`.

| Step | Start | Control | Result (browser check) |
| :--- | :--- | :--- | :--- |
| 1 | any page | paste `#/title/ttl-private-snafu` | "A direct link opens that title’s page" |
| 2 | a title | "Episodes" in the strip under the bar | "The strip under the bar moves the page to the episodes" |
| 3 | Home | the right and left arrows of "Dramas" | "The arrows of a rail move its posters forward and back" |
| 4 | Home | kind → Films | "The kind filter is in the address and narrows the catalog" |
| 5 | Home | "More info" on the billboard | "“More info” on the billboard opens the title" |
| 6 | that title | Back, Forward, Reload | "Back, forward and reload return the same page" |
| 7 | any page | paste an unknown address, `#/title` with no title, or one that cannot be decoded (`#/title/%E0%A4%A`) | the not-found page, with a button to Home: "An address that names no page shows a not-found page"; "An address that cannot be decoded shows the not-found page and no script error"; "A title page without a title is not found"; "An unknown address shows the not-found page, and its button opens Home" |
| 7-1 | Home, after a search | paste `#/browse?q=nosferatu&kind=bogus&availability=gone` | "An unknown filter value is dropped and the address corrected" |
| 7-2 | Home | a search of 500 characters | "The search box takes at most 200 characters, and the filter uses the words of the cards"; "A search that is too long is cut to 200 characters and shows its own result, not the last one" |
| 7-3 | Timi's profile, then Home | Profiles in the bar, then Reload | "The Profiles link names the profile shown, so a reload shows the same one" |
| 7-4 | Nosferatu | read the facts | "Genres on a title page use the names of the rails" |
| 7-5 | the plans, a cancellation pending | read | "While a cancellation is pending no plan change is offered: every Move button is disabled, with the reason beside it" |
| 7a | Home | read the cards | "Every title on the catalog has a picture of its own, served by the Host" |
| 7b | a series | read the episode cards and the facts | "Every episode has a still of its own, and the title names its year, director and source" |
| 7c | the foot of any page | Credits and licenses, then Reload | "The footer opens the credits page, which gives a license and a source for every title's pictures"; "The credits page survives a reload and no picture or file was missing" (`w1-09-credits.png`) |
| 8 | the whole run | read the browser console | "The browser console shows no error except the two this test causes on purpose" (a dropped response and a refused management request) |

Added after the re-review of 28 December 2026, each a browser check: a double tap on Delete profile at 390 px (120 ms and 400 ms apart), a double click on Mark watched, on Cancel over another title's poster and on a Home poster; Refresh, Back and a save keep the scroll, the rails and the rows opened with Show more; every episode button whole at 900, 1100 and 1280 px; "Saved." in view; a new profile saved after an unrelated change; Notifications newest first with its count; focus after a search, a filter, Refresh, Show more and opening a title; a title with no genre; write controls disabled with the reason on an expired title and on a suspended account.

Added after the review of 9 December 2026, each a browser check: "A new page starts at its top, with the title in view"; "The tab title is the page and the App name only"; "Show more reaches the older charges" (Billing History, 12 then 24); "A notice for one profile names that profile"; "The Cancel plan form offers "Keep plan" and "Cancel plan"". Every refusal check also asserts that the message holds no code. Added after the re-review of 12 December 2026: "Show more goes on, past one page of the list tool, until every viewing is shown"; "While a cancellation is pending the plans page offers no "Keep" and says why in words"; "A plan change while a cancellation is pending is refused in words, with no tool name"; and the kids catalog check now requires the rating to read "All".

## Other evidence

- Date coverage: [`../COVERAGE.md`](../COVERAGE.md), reproduced by `node scripts/coverage.cjs --check`.
- Tests and commands: [`../README.md`](../README.md), "Run it" and "Workflow-to-test mapping".
