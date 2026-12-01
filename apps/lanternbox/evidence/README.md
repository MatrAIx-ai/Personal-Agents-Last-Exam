# Lanternbox evidence index

What a reviewer needs to compare the page with its references and to follow each workflow step by step. Nothing in this folder is loaded by the App.

- **Implemented screenshots:** `screens/*.png`, written by `node apps/lanternbox/tests/web.browser.cjs --evidence` during the same run that makes the browser checks. `screens/index.json` lists each file with the App revision it was taken at.
- **Build:** the implementation commit named in the PR's `/submit-implementation` comment, run on `main` at `25d5597` (runtime 1.6.0).
- **Browser and viewport:** Chromium 153, 1280 × 900 (390 × 800 for the narrow one). `w4-01` shows the whole page; the others show the first screen.
- **Account:** `lanternbox-okoro`, the synthetic account of `fixtures/minimal.json`, starting at the fixture clock (18 November 2026, 12:00 PM New York time). Every person, title and number in the screenshots is invented.
- **Readback:** after every write the test reads the stored record through a separate Infra MCP connection (`env.snapshot`); the check named in each step below is that readback.

## Reference pages

The workflows follow the shape of these public help pages, the ones named in the approved plan. Lanternbox reuses no text, title, artwork, name or code from them, and its rules are its own.

| Flow | Reference page | What it describes | Lanternbox view |
| :--- | :--- | :--- | :--- |
| Profiles and maturity levels | https://help.netflix.com/en/node/10421 | Creating, editing and deleting a profile; a kids profile; what deleting a profile removes | Profiles: New profile, Edit profile, Delete profile |
| Viewing history and device activity | https://help.netflix.com/en/node/101917 | The per-profile list of what was watched and when, hiding a row, and the devices that used the account | Profiles, "Viewing history" with Hide and Unhide; Plan and billing, "Devices" with Sign out |
| Cancelling | https://help.netflix.com/en/node/407 | Cancelling leaves the account usable until the end of the paid period | Plan and billing: Cancel plan, Undo pending change |

**Reference captures: which pages are not included, and why.** This commit links the reference pages and does not include image captures of them.

- The three help pages above are third-party pages; the links let a reviewer open each one beside the paired Lanternbox screenshot named below.
- The signed-in pages those articles describe (profile management, viewing activity, membership and billing) can only be reached with a paid account, and a capture would show a real account's data and the service's artwork.
- **Proposed substitute, for review:** the link, the description in the table above and the paired Lanternbox screenshot in each sequence below. If image captures of the help pages are wanted in the repository, they go in `reference/` as `profiles.png`, `viewing-activity.png` and `cancel.png`, each with its URL and capture date.

What is the same and what differs:

- The same information sits in the same places: history, lists and settings belong to a profile; devices, the plan and charges belong to the account; a cancellation shows the date until which the account stays active.
- Lanternbox has no player and no artwork. A title is a name, a rating, dates and a synopsis, and a position is set in a form (minutes:seconds), because what a task changes is the stored position.
- "Viewing as" is added on the catalog, because the account holder's agent acts for every profile and the right answer depends on which one.
- Each plan says in words whether a move is possible now and why not, which the reference shows only after the attempt.

## Ordered sequences

Each step: where it starts → the control → what the form or page confirms → the stored result, with the browser check that asserts it and the App revision after the step.

### W1 Catalog and viewing state (read-only)

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | the access link | open it | status line names the account, plan, status and App time with its zone | "The page opens on the catalog as the account holder and names the account" (0) | `w1-01-catalog.png` |
| 2, empty | Browse | search "zeppelin" | "No titles match.", count 0 | "A search with no match says so" (0) | `w1-02-empty-search.png` |
| 3 | Browse, viewing as Sana | select Harbor Lights | "Next up: nothing new to watch" | "As Sana, every released episode is watched: nothing is next" (0) | `w1-03-series-as-sana.png` |
| 4 | the same title | Viewing as → Dele | "Next up: Season 2, episode 4 · Spring Tide" | "As Dele, the same series is next up at season 2, episode 4" (0) | `w1-04-series-as-dele.png` |
| 5 | Browse | Viewing as → Timi (kids) | 19 titles, none above 7+ | "As the kids profile the catalog leaves out everything above 7+" (4) | `w1-05-kids-catalog.png` |
| 6 | Infra applies `examples/scenario.json` (a new episode) | Notifications | the notice, newest first, with its label | "The event's notification appears after a refresh" (16) | `w1-06-notifications.png` |
| 7 | Plan and billing | resize to 390 px | nothing overflows | "At 390 px nothing overflows sideways" (19) | `w1-07-narrow.png` |
| 8 | a run under the read-only policy | open the page | no write button anywhere | "Under the read-only profile the page offers no write button" (0) | `w1-08-read-only.png` |

### W2 Lists, progress and history, per profile

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1, confirmation | Harbor Lights as Dele | Mark watched on season 2, episode 4 | "Mark … as watched for Dele? This is recorded as marked by hand; it adds no viewing to the history." | — | `w2-01-mark-watched-confirm.png` |
| 2 | the form | Mark watched | episode reads "watched (marked by hand)" | "Mark watched stores the progress as set by hand and adds no viewing" (1) | — |
| 3 | episode 5 | Set position → 10:00 | the form takes minutes:seconds | — | `w2-02-set-position-form.png` |
| 4 | the form | Save | episode reads "at 10:00 of 47 min (set by hand)" | "Set position stores the position for that profile only" (2) | `w2-03-progress-after.png` |
| 5, refused | episode 5 | Set position → "ten minutes" → Save | the form asks for minutes:seconds; no request is made | "A position that is not minutes:seconds is refused in the form before any request" (2) | — |
| 6, refused | episode 5 | Set position → 999:59 → Save | the form stays open with `invalid_position` | "A refused write stays visible in the form and changes nothing" (2) | `w2-04-refused-position.png` |
| 7 | Paper Kites as Dele | Add to watchlist → Add | the button becomes Remove from watchlist | "Add to watchlist stores the entry on the chosen profile" (3) | — |
| 8 | the same title | Remove from watchlist → Remove | — | "Remove from watchlist removes it" (4) | — |
| 9 | Profiles, Sana | Hide on the newest viewing | the row leaves the default list | "Hide stores the flag and takes the viewing out of the default list" (8) | — |
| 10 | the same profile | tick "Show hidden viewings" | the row is back, marked hidden, with Unhide | — | `w3-04-hidden-viewing.png` |
| 11 | the hidden row | Unhide | — | "With hidden viewings shown, Unhide restores it" (9) | — |

### W3 Profiles and devices

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1, refused | Profiles (4 of 4) | New profile → Ola, Kids → Create | the form stays open with `limit_reached` | "A fifth profile on a four-profile plan is refused in the form" (4) | `w3-01-refused-fifth-profile.png` |
| 2, confirmation | Auntie Bisi | Delete profile | "This removes 31 viewings, 9 progress rows and 4 list entries. It cannot be undone." | "The delete form says what it will remove" (4) | `w3-02-delete-profile-confirm.png` |
| 3 | the form | Delete profile | — | "Delete profile removes the profile with its rows and records the counts" (5) | — |
| 4 | Profiles (3 of 4) | New profile → Kids → Create | the new profile has the 7+ ceiling | "New profile creates a kids profile with the 7+ ceiling" (`prof-r1`, 6) | — |
| 5, refused then saved | the new profile | Edit profile → ceiling 13+ → Save; then 7+, name Ola, autoplay Off → Save | first `invalid_ceiling` in the form, then saved | "Edit profile refuses a kids ceiling above 7+ and then saves the corrected form" (7) | — |
| 6 | Profiles | select Sana | settings, watchlist, Continue watching, Viewing history | — | `w3-03-profile.png` |
| 7 | Plan and billing | Sign out on Sana's phone | the device reads "signed out" and has no button | "Sign out is stored and the button goes away" (10) | — |
| 8, stale | Dele, Edit profile open | Infra applies an event, then Save | the form stays open with `stale_version` | "A form opened before another change reports the conflict and saves nothing" (17) | `w3-05-stale-form.png` |

### W4 Plan and billing

| Step | Start | Control | Confirmation | Result (browser check, revision) | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Plan and billing | read | status, the three plans with why a move is not possible, devices, the last 12 charges | — | `w4-01-plan-and-billing.png` |
| 2, refused | the plans | Move to Basic → Confirm | the form stays open with `too_many_profiles` | "A downgrade with too many profiles is refused in the form" (10) | `w4-02-refused-downgrade.png` |
| 3 | the plans | Move to Premium → Confirm | "Premium · $22.99 a month" | "An upgrade takes effect at once" (11) | — |
| 4 | the plans | Move to Standard → Confirm | "Pending change: downgrade to Standard at Dec 3, 2026, 12:00 AM"; the plan is still Premium | "A downgrade is stored as pending and shown with its date" (12) | `w4-03-pending-downgrade.png` |
| 5 | Account | Undo pending change → Undo | "Pending change: none" | "Undo pending change clears it" (13) | — |
| 6, confirmation | Account | Cancel plan | "The account stays active until Dec 3, 2026, 12:00 AM." | — | `w4-04-cancel-confirm.png` |
| 7 | the form | Cancel plan | "cancellation at Dec 3, 2026, 12:00 AM"; status still active | "Cancel plan stores a pending cancellation and the account stays active" (14) | — |
| 8 | Infra moves the clock to 3 December | Plan and billing | status "past due", "Suspends at Dec 10, 2026, 12:00 AM" | "After the clock passes paid_through the page reads past due and says when the account suspends" (19) | `w4-05-past-due.png` |

The refused case over MCP for each workflow (every error code) is in `tests/business.test.cjs` T05–T14, and the stale and replayed writes in `tests/mcp.integration.cjs`.

## Other evidence

- Date coverage: [`../COVERAGE.md`](../COVERAGE.md), reproduced by `node scripts/coverage.cjs --check`.
- Tests and commands: [`../README.md`](../README.md), "Run it" and "Workflow-to-test mapping".
