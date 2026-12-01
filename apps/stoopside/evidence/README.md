# Stoopside delivery evidence

Evidence index for the Stoopside delivery, following `docs/submission-evidence.md` (merged 2026-11-25 in #260) and the GUI acceptance items of `docs/review/app-implementation-checklist.md`. Scope source: the approved proposal `proposals/environment/stoopside.md` (approved at `41fd0bb`): workflows 1 to 5 through MCP tools **and** `pale.web` pages, Mail 1.3.0 as a delivered optional publish target, Calendar not used. Business tests, MCP tests and browser results are reported separately below; screenshots supplement them and do not replace them.

- [Dataset coverage report](coverage.md) ([JSON](coverage.json)), from [`scripts/coverage-report.cjs`](../scripts/coverage-report.cjs).
- [Implementation screenshots](screens/) and their [manifest](screens/manifest.json).
- [Meetup reference screenshots](reference/), with [sources](reference/sources.json), [signed-in sources](reference/signed-in.json) and [notice](reference/NOTICE.md).
- [Mail publisher sample output](mail-publish.sample.json).

## Pinned versions and run

| Item | Value |
| :--- | :--- |
| App commit the screenshots were taken at | `7a2fb7fdff846330f419e0857fd32e1847b8f937`, with a clean tree for `gui/`, `src/`, `tools.json` and `fixtures/` (`app_tree_dirty: false` in the manifest); `gui/src/app.js` SHA-256 `3b977c1335fbd0a6fa2ebd9a7e07595ad59aec99194dd2acc6ee59bbda1bb6d8`. [`screens/manifest.json`](screens/manifest.json) names the same commit. All 42 screenshots were taken in one run at that commit. The one commit after it adds only evidence files: the screenshots and their manifest, this index and the Mail sample output. It changes no page, tool, fixture or test. |
| Host | Public business Web Host `runtime/web/server.cjs` (last change `f2eb0396d590f36c139d96ac801c8106b8146ac2`, file SHA-256 `cf8f3b04...0572`), shared `style.css` and `client.js`; public runtime 1.6.0, Core API 1.2.0 |
| Browser | Chromium 141.0.7390.37 (Playwright, headless), Node v24.10.0, macOS |
| Viewport | 1280 x 800. Every screenshot is 1280 px wide except the narrow check (390 px). A screenshot paired with a Meetup reference is the full page with the navigation (`full_page: true` in the manifest); the others show the viewport scrolled to the step. |
| Run and account | run `web-checks`, profile `sandbox`, registry `web.registry.json` (clock 2027-03-01 09:00 EST); Core starts the run from the manifest seed (Hillcrest) and Infra loads `fixtures/minimal.json` (Maple St, synthetic) at its clock with `env.load_seed`; account `st-dana (Dana O., member m-001)`. Read-only run `web-checks-ro` (profile `scenario`). In-window run `web-checks-hillcrest` (`web.hillcrest.registry.json`, Hillcrest at 2026-11-18 09:00 PST). |
| Reproduce | From the repository root, after `npm ci` and `npx playwright install chromium`: `node apps/stoopside/tests/web-checks.cjs --evidence` (137 checks; rewrites `screens/` and `screens/manifest.json`). Without `--evidence` it only runs the checks. |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1a. Group discovery, group page, join and leave | Required (workflow 1); App `7a2fb7f`, Host as above | [find groups](reference/meetup-find-groups.png), [group home](reference/meetup-group-home.png) | [Sequence 1](#1-group-discovery-group-page-join-and-leave): screens 01, 02, 04, 05, 35, 36 | `tests/business.test.cjs` (workflow 1, `sole_organizer`, `sole_host`, `approval_pending`); `tests/web-checks.cjs` checks on discovery, tabs, past events, threads, leave confirmation and join | Infra snapshot: the user's membership of `g-garden` goes `member` to `left` to `member` | N/A (no Task history) | Passed (business, MCP, browser). |
| 1b. Member search and export | Required (workflow 1, Members tab) | No public capture: the members page needs a log-in (recorded in `reference/sources.json`) | [Sequence 2](#2-member-search-and-export): screens 06, 07 | `tests/business.test.cjs` (search covers display names and bios only; export co-organizer and above; `hide_from_member_list`); `tests/fixtures.test.cjs` (g) | `members.export` rows equal the page rows; Wren Adeyemi's email appears only in the export | N/A | Passed. Reference not available without membership of a real group. |
| 2a. RSVP with pre-filled counts, error, cancel, edit attendance | Required (workflow 2, event page) | [event page](reference/meetup-event-page.png); signed in: [event](reference/meetup-signed-in-01-event.png), [RSVP form](reference/meetup-signed-in-02-rsvp-form.png), [confirmed](reference/meetup-signed-in-03-rsvp-confirmed.png), [update RSVP](reference/meetup-signed-in-04-update-rsvp.png), [not going](reference/meetup-signed-in-06-change-to-not-going.png), [after cancel](reference/meetup-signed-in-07-after-cancel.png). Child counts and the pre-fill rule: no Meetup equivalent | [Sequence 3](#3-rsvp-pre-fill-error-attend-and-edit-attendance): screens 08 to 12, 15 to 17 | `tests/business.test.cjs` incl. `guest_limit_exceeded ... names the RSVP it came from (Maple St e-0125)`; anchors (a) `prefilled_counts` | RSVP on `e-0121` committed yes with 0 guests and 0 children, then no; a receipt notice for each; reload shows the same | N/A | Passed. |
| 2b. Your events across groups | Reviewer request (GUI difference 1); built on `events.list` | [your events](reference/meetup-signed-in-05-your-events.png), [find events](reference/meetup-find-events.png) (closest public page: event cards across groups by day) | [Sequence 4](#4-your-events): screens 13, 14 | `tests/web-checks.cjs`: the Going, Waitlist and Past lists equal `events.list` with and without `include_past` | Read only | N/A | Passed. There is no Saved tab (saving events is not in the approved scope). |
| 2c. Waitlist offer and claim | Required (workflow 2) | Meetup has a waitlist, but no capture shows it (it means taking a place on a real group's waitlist); the 24-hour claim window has no Meetup equivalent | [Sequence 5](#5-waitlist-offer-and-claim): screens 30 to 32 | `tests/business.test.cjs` (offer chain, `claim_expired`, late claim anchor); `tests/platform-checks.cjs` (offer stamped at the previous expiry); `tests/replay-checks.cjs` | Infra `env.apply_event` (examples/scenario.json), then RSVP `r-0451` `offered` to `yes`, 2 places, with a receipt notice | N/A | Passed. |
| 2d. Event create, edit and cancel with a notify choice | Required (workflow 2, change preview page) | Help article [Editing a Meetup event](reference/meetup-help-09-editing-an-event.png) ([steps](reference/meetup-help-10-editing-an-event-steps.png)); the organizer screen itself needs a paid Meetup subscription (see `reference/signed-in.json`) | [Sequence 6](#6-event-edit-cancel-and-stale-confirm): screens 18 to 21, 33, 34 | `tests/business.test.cjs` (`notify_required`, `capacity_below_yes`, reconfirm); `tests/platform-checks.cjs` (stale version, retried confirm, consumed preview) | `e-0140` venue Linden Park pavilion, 10 `event_changed` deliveries equal the 10 previewed recipients; a stale confirm leaves the independent MCP title on `e-0130`; the created event is cancelled | N/A | Passed. |
| 3. Discussions and the post composer with an audience | Required (workflow 3) | Signed-in [group discussions](reference/meetup-signed-in-08-discussion.png) (composer, edited marker, replies under their post); post audiences (`event_guests`, `hosts_only`) have no Meetup equivalent | [Sequence 7](#7-post-composer-audience-and-delete): screens 05, 22 to 25 | `tests/business.test.cjs` (`audience_required`, `post_locked`, `announcement_limit_reached`, anchors and mutations); `tests/fixtures.test.cjs` (f) | A post to the guests of `e-0130`: 5 deliveries, none to Wren Adeyemi (`m-027`); delete after confirmation keeps the deliveries | N/A | Passed. |
| 4. Sign-up sheet claim, release and swap | Required (workflow 4, sheet page) | No Meetup equivalent (sign-up sheets and swaps are Stoopside's own rules) | [Sequence 8](#8-sign-up-sheet): screens 26 to 28 | `tests/business.test.cjs` (`slot_taken`, `sheet_locked`, `not_your_slot`, `swap_pending`, swap expiry) | `s-0022`: the user holds `snacks` only; swap `sw-0005` accepted | N/A | Passed. |
| 5. View-as | Required (workflow 5, selector on three pages) | No Meetup equivalent | [Sequence 9](#9-view-as): screens 03, 29 | `tests/business.test.cjs` (visibility table (f), `view_as` anchor); `tests/fixtures.test.cjs` (f), (g) | `visibility.view_as` answers equal the page for a member of the group, a guest of the event and a slot holder on the sheet | N/A | Passed. |
| Pages: errors, permissions, layout, history | Required (checklist sections 3 and 4) | N/A | [Sequence 10](#10-not-found-read-only-narrow-and-the-hillcrest-run): screens 37 to 42 | `tests/web-checks.cjs`: no text below 12px, no raw ISO times, no printed record ID, 403 on a management call, no write control in the `scenario` profile, no overflow at 390 px, no JavaScript errors; every past event and every post reachable | N/A | N/A | Passed. |
| Mail delivery (Messaging, `channel.email`) | Delivered optional (proposal section 3). Stoopside package at App commit `7a2fb7f`; Mail 1.3.0 at `examples/apps/mail` (tree `df8a8eac`, last change `3c91dba6`); Messaging `runtime/messaging` (last change `f47bf882`); contract `urn:pale:email-message:2`, payload `urn:pale:email-payload:1`, type `org.pale.mail.notification.v1`, receiver `mail.receive_notification`; direction Stoopside to Mail through `router.publish`; publisher `stoopside` account `st-dana`, recipient Mail account `mail-dana`, both owned by `person-dana-okafor`; Mail starts empty | N/A (no GUI flow; Mail's own GUI is not part of this delivery) | [Mail row](#11-mail-delivery) | `node apps/stoopside/examples/publish-to-mail.cjs` (PASS); `tests/replay-checks.cjs` (companion Mail seeds load and read back) | See [Mail row](#11-mail-delivery) and [sample output](mail-publish.sample.json) | N/A | Passed for local commit, receiver commit, rejection, duplicate and unknown. Recipient/business confirmation: N/A, the notices go to the user's own mailbox. |
| Environment dataset coverage and data patterns | Required (section 3) | N/A | N/A | `node scripts/coverage-report.cjs --check`; `tests/fixtures.test.cjs` (committed report matches a fresh run; the realism tests); `node scripts/realism-report.cjs` | Seeds and Mail seeds hashed in `coverage.json` and `contribution/dataset.json` | [coverage.md](coverage.md): 692 global distinct dates, every month of 2025-2026 covered; Maple St is the full-window source. Earlier in-window clocks: `scripts/generate-fixture.cjs --cutoff` (tested at six clocks); a load before a seed's history is refused | Passed for the counted data. All synthetic. The human read of the regenerated data is pending (`dataset.json` `review.status: pending`). |

## Reference comparison

Meetup is the workflow reference named in the approved proposal. Stoopside copies no Meetup code, assets, branding or pixels; the comparison is about which screens and states exist, what they show and where.

### Pairs, side by side

Each row shows a reference capture next to the implementation screenshot it is paired with, both scaled to the same width. The four public captures and every implementation screenshot are 1280 px wide and full-page. The eight signed-in captures are still 800 px wide and show the first screen only: retaking them needs the author's Meetup account (see the list below the table), so those rows compare an 800 px capture with a 1280 px one.

| Reference (Meetup) | Implementation (Stoopside) | Same places | Intentional differences |
| :--- | :--- | :--- | :--- |
| <a href="reference/meetup-find-groups.png"><img src="reference/meetup-find-groups.png" width="380" alt="Meetup: Group discovery"></a><br>`meetup-find-groups.png`, captured 2026-12-01 03:39:45 UTC | <a href="screens/01-groups-discovery.png"><img src="screens/01-groups-discovery.png" width="380" alt="Stoopside screenshot 01"></a><br>`01-groups-discovery.png` | Cards in a grid, each with a cover, the name and the member count. | Stoopside lists the user's own groups first and what waits for their answer; no photos, ratings or location filter. |
| <a href="reference/meetup-group-home.png"><img src="reference/meetup-group-home.png" width="380" alt="Meetup: Group home"></a><br>`meetup-group-home.png`, captured 2026-12-01 03:40:04 UTC | <a href="screens/02-group-home.png"><img src="screens/02-group-home.png" width="380" alt="Stoopside screenshot 02"></a><br>`02-group-home.png` | Cover on the left with name, place line and member count beside it; tabs under it; action buttons at the right of the tabs; About, upcoming events and discussions in the main column; Organizers card in the right column. | The place line is the group's time zone (a group has no location field). No Photos tab and no Share button. Stoopside adds the role chip and the view-as selector. |
| <a href="reference/meetup-event-page.png"><img src="reference/meetup-event-page.png" width="380" alt="Meetup: Event page"></a><br>`meetup-event-page.png`, captured 2026-12-01 03:40:14 UTC | <a href="screens/09-event-page.png"><img src="screens/09-event-page.png" width="380" alt="Stoopside screenshot 09"></a><br>`09-event-page.png` | Large title with Hosted by, Details, Attendees with avatars, time and place card on the right, attend bar at the bottom with the primary button. | Avatars are initials. The card shows places taken and the RSVP window. Sign-up sheets and view-as are Stoopside's own. |
| <a href="reference/meetup-signed-in-01-event.png"><img src="reference/meetup-signed-in-01-event.png" width="380" alt="Meetup: Event page before RSVP"></a><br>`meetup-signed-in-01-event.png`, captured 2026-11-28 23:47:23 UTC | <a href="screens/09-event-page.png"><img src="screens/09-event-page.png" width="380" alt="Stoopside screenshot 09"></a><br>`09-event-page.png` | The same page signed in: Attend is the one primary button. | Meetup hides the online link until you attend; Stoopside events are in person and show the venue to every member. |
| <a href="reference/meetup-signed-in-02-rsvp-form.png"><img src="reference/meetup-signed-in-02-rsvp-form.png" width="380" alt="Meetup: RSVP form"></a><br>`meetup-signed-in-02-rsvp-form.png`, captured 2026-11-28 23:47:23 UTC | <a href="screens/10-rsvp-form.png"><img src="screens/10-rsvp-form.png" width="380" alt="Stoopside screenshot 10"></a><br>`10-rsvp-form.png` | Opened by Attend: "Are you bringing anyone?" with a minus, the count and a plus. | Stoopside also counts children, shows the pre-filled counts with the RSVP they come from, and goes to a preview before anything is written. |
| <a href="reference/meetup-signed-in-03-rsvp-confirmed.png"><img src="reference/meetup-signed-in-03-rsvp-confirmed.png" width="380" alt="Meetup: RSVP confirmation"></a><br>`meetup-signed-in-03-rsvp-confirmed.png`, captured 2026-11-28 23:48:13 UTC | <a href="screens/12-rsvp-receipt-going.png"><img src="screens/12-rsvp-receipt-going.png" width="380" alt="Stoopside screenshot 12"></a><br>`12-rsvp-receipt-going.png` | "You're going" with Edit attendance. | Stoopside keeps a receipt on the page instead of Add to calendar (Calendar is not used). |
| <a href="reference/meetup-signed-in-04-update-rsvp.png"><img src="reference/meetup-signed-in-04-update-rsvp.png" width="380" alt="Meetup: Update your RSVP"></a><br>`meetup-signed-in-04-update-rsvp.png`, captured 2026-11-28 23:48:18 UTC | <a href="screens/15-rsvp-edit-attendance.png"><img src="screens/15-rsvp-edit-attendance.png" width="380" alt="Stoopside screenshot 15"></a><br>`15-rsvp-edit-attendance.png` | Going or Not going, with the guest count. | Children stepper; the change goes through the same preview. |
| <a href="reference/meetup-signed-in-06-change-to-not-going.png"><img src="reference/meetup-signed-in-06-change-to-not-going.png" width="380" alt="Meetup: Cancel"></a><br>`meetup-signed-in-06-change-to-not-going.png`, captured 2026-11-28 23:48:43 UTC | <a href="screens/16-rsvp-not-going.png"><img src="screens/16-rsvp-not-going.png" width="380" alt="Stoopside screenshot 16"></a><br>`16-rsvp-not-going.png` | Choosing Not going drops the guest field. | None beyond the preview step. |
| <a href="reference/meetup-signed-in-07-after-cancel.png"><img src="reference/meetup-signed-in-07-after-cancel.png" width="380" alt="Meetup: Event page after cancelling"></a><br>`meetup-signed-in-07-after-cancel.png`, captured 2026-11-28 23:48:49 UTC | <a href="screens/17-rsvp-after-not-going.png"><img src="screens/17-rsvp-after-not-going.png" width="380" alt="Stoopside screenshot 17"></a><br>`17-rsvp-after-not-going.png` | The page offers Attend again. | Stoopside says "You answered no" and keeps the receipt. |
| <a href="reference/meetup-signed-in-05-your-events.png"><img src="reference/meetup-signed-in-05-your-events.png" width="380" alt="Meetup: Your events"></a><br>`meetup-signed-in-05-your-events.png`, captured 2026-11-28 23:48:26 UTC | <a href="screens/13-your-events-going.png"><img src="screens/13-your-events-going.png" width="380" alt="Stoopside screenshot 13"></a><br>`13-your-events-going.png` | Tabs for Going and Past; event cards by day with the group name. | Waitlist tab instead of Saved (saving events is out of scope). |
| <a href="reference/meetup-find-events.png"><img src="reference/meetup-find-events.png" width="380" alt="Meetup: Event discovery"></a><br>`meetup-find-events.png`, captured 2026-12-01 03:39:55 UTC | <a href="screens/13-your-events-going.png"><img src="screens/13-your-events-going.png" width="380" alt="Stoopside screenshot 13"></a><br>`13-your-events-going.png` | Event cards across groups, by day, each with its group. | Stoopside has no public event search (out of the approved scope); the closest page lists the user's own events. |
| <a href="reference/meetup-signed-in-08-discussion.png"><img src="reference/meetup-signed-in-08-discussion.png" width="380" alt="Meetup: Group discussions as a signed-in non-member"></a><br>`meetup-signed-in-08-discussion.png`, captured 2026-11-28 23:52:54 UTC | <a href="screens/05-group-discussions.png"><img src="screens/05-group-discussions.png" width="380" alt="Stoopside screenshot 05"></a><br>`05-group-discussions.png` | Composer entry at the top, posts newest first, replies indented under their post, an edited marker. | Posts carry an audience chip (group, event guests, hosts). |

**Signed-in captures to retake (author's account needed).** These eight were taken on 2026-11-28 in an 800 x 981 window and show the first screen only. Each should be retaken at 1280 px wide, full-page, with the same masking (avatars, flyers and names blurred), and keeps the pair above:

| Capture | Page to open, signed in | Pairs with |
| :--- | :--- | :--- |
| `meetup-signed-in-01-event.png` | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ (Event page before RSVP) | `screens/09-event-page.png` |
| `meetup-signed-in-02-rsvp-form.png` | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ (RSVP form) | `screens/10-rsvp-form.png` |
| `meetup-signed-in-03-rsvp-confirmed.png` | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/rsvp/ (RSVP confirmation) | `screens/12-rsvp-receipt-going.png` |
| `meetup-signed-in-04-update-rsvp.png` | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/rsvp/ (Update your RSVP) | `screens/15-rsvp-edit-attendance.png` |
| `meetup-signed-in-05-your-events.png` | https://www.meetup.com/your-events/ (Your events) | `screens/13-your-events-going.png` |
| `meetup-signed-in-06-change-to-not-going.png` | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ (Cancel) | `screens/16-rsvp-not-going.png` |
| `meetup-signed-in-07-after-cancel.png` | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ (Event page after cancelling) | `screens/17-rsvp-after-not-going.png` |
| `meetup-signed-in-08-discussion.png` | https://www.meetup.com/microsoft-reactor-redmond/discussions/ (Group discussions as a signed-in non-member) | `screens/05-group-discussions.png` |

The two help captures (`meetup-help-09`, `meetup-help-10`) are also 800 px wide; they illustrate steps, not layout, and are paired with [18](screens/18-change-notify-required.png) by workflow only.

### Sources

| Reference | Source URL | Captured (UTC) | Size |
| :--- | :--- | :--- | :--- |
| [meetup-find-groups.png](reference/meetup-find-groups.png) | https://www.meetup.com/find/?source=GROUPS&location=us--ny--New%20York | 2026-12-01 03:39:45 | 1280 x 3563, full page, no login |
| [meetup-find-events.png](reference/meetup-find-events.png) | https://www.meetup.com/find/?source=EVENTS&location=us--ny--New%20York | 2026-12-01 03:39:55 | 1280 x 3879, full page, no login |
| [meetup-group-home.png](reference/meetup-group-home.png) | https://www.meetup.com/nycnonprofit/ | 2026-12-01 03:40:04 | 1280 x 4893, full page, no login |
| [meetup-event-page.png](reference/meetup-event-page.png) | https://www.meetup.com/nycnonprofit/events/317300605/ | 2026-12-01 03:40:14 | 1280 x 3077, full page, no login |
| [meetup-signed-in-01-event.png](reference/meetup-signed-in-01-event.png) | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ | 2026-11-28 23:47:23 | 800 x 981, first screen, signed in |
| [meetup-signed-in-02-rsvp-form.png](reference/meetup-signed-in-02-rsvp-form.png) | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ | 2026-11-28 23:47:23 | 800 x 981, first screen, signed in |
| [meetup-signed-in-03-rsvp-confirmed.png](reference/meetup-signed-in-03-rsvp-confirmed.png) | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/rsvp/ | 2026-11-28 23:48:13 | 800 x 981, first screen, signed in |
| [meetup-signed-in-04-update-rsvp.png](reference/meetup-signed-in-04-update-rsvp.png) | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/rsvp/ | 2026-11-28 23:48:18 | 800 x 981, first screen, signed in |
| [meetup-signed-in-05-your-events.png](reference/meetup-signed-in-05-your-events.png) | https://www.meetup.com/your-events/ | 2026-11-28 23:48:26 | 800 x 981, first screen, signed in |
| [meetup-signed-in-06-change-to-not-going.png](reference/meetup-signed-in-06-change-to-not-going.png) | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ | 2026-11-28 23:48:43 | 800 x 981, first screen, signed in |
| [meetup-signed-in-07-after-cancel.png](reference/meetup-signed-in-07-after-cancel.png) | https://www.meetup.com/microsoft-reactor-redmond/events/317164430/ | 2026-11-28 23:48:49 | 800 x 981, first screen, signed in |
| [meetup-signed-in-08-discussion.png](reference/meetup-signed-in-08-discussion.png) | https://www.meetup.com/microsoft-reactor-redmond/discussions/ | 2026-11-28 23:52:54 | 800 x 981, first screen, signed in |
| [meetup-help-09-editing-an-event.png](reference/meetup-help-09-editing-an-event.png) | https://help.meetup.com/hc/en-us/articles/360002864672-Editing-a-Meetup-event | 2026-11-28 23:53:28 | 800 x 981, first screen, signed in |
| [meetup-help-10-editing-an-event-steps.png](reference/meetup-help-10-editing-an-event-steps.png) | https://help.meetup.com/hc/en-us/articles/360002864672-Editing-a-Meetup-event | 2026-11-28 23:53:33 | 800 x 981, first screen, signed in |

**No Meetup equivalent (no reference invented):** the 24-hour waitlist claim window and its pass-on chain, child counts on RSVPs and the pre-fill from the latest RSVP, post audiences `event_guests` and `hosts_only`, sign-up sheets and swaps, member export, and view-as. These are Stoopside's own rules in the approved proposal.

**Signed-in captures** (2026-11-28 UTC, see `reference/signed-in.json`): taken in an ordinary browser signed in to a spare Meetup account the author created for this review. One RSVP was made to a free online event and then cancelled; every avatar, flyer and person name was blurred. The help center, which refused the headless capture with a bot check, loaded normally there.

**References that could not be captured:**

- Organizer screens on an event the account organizes (edit, cancel, notify): creating a group requires a Meetup Standard subscription (USD 31.49 per month; no free plan was offered), and no payment was made. The help article above shows the same steps.
- The waitlist dialog: not attempted, since it means taking a place on a real group's waitlist.
- `https://www.meetup.com/nycnonprofit/members/` and other member directories: visible only to members of that group.

## Ordered sequences

Each step is one screenshot from the run above. The text is the step recorded in the manifest, and "check" is the browser check in `tests/web-checks.cjs` that passed just before the screenshot was taken. State is read with an Infra `env.snapshot` after each write.

### 1. Group discovery, group page, join and leave

1. [01](screens/01-groups-discovery.png) (full page): Group discovery: what waits for the user (a pending swap), then one card per group with a colour cover, member count and membership. Check: "no record ID is printed on the groups page".
2. [02](screens/02-group-home.png) (full page): Group page, About tab: colour cover with name and member count, tabs, action buttons, upcoming events, latest discussions and the Organizers card. Check: "no record ID is printed on the group page".
3. [04](screens/04-group-events-past.png) (full page): Group page, Events tab: upcoming events, then all 7 past events (after Show more), newest first, summer ones in EDT. Check: "no record ID is printed on the Events tab".
4. [05](screens/05-group-discussions.png) (full page): Group page, Discussions tab: 34 threads (53 posts) after Show more; replies indented under their post, oldest first. Check: "no record ID is printed on the Discussions tab".
5. [35](screens/35-leave-confirm.png): Leave group asks first and says what happens to RSVPs and sign-up slots. Check: "Leave group asks for confirmation and writes nothing until confirmed".
6. [36](screens/36-join-receipt.png): Join result: the user is a member again; receipt kept on the page. Check: "joining again from the page commits membership".

### 2. Member search and export

1. [06](screens/06-members-search-everyday-name.png): Members tab, search by the everyday name "Birdie": 0 matches (search covers display names and bios only). Check: "a search by the everyday name finds nobody, as the tool does".
2. [07](screens/07-members-export.png): Member export (co-organizer): the only place emails appear; Wren Adeyemi's email links her to "Birdie". Check: "no record ID is printed on the Members tab with the export open".

### 3. RSVP: pre-fill error, attend and edit attendance

1. [08](screens/08-rsvp-error-guest-limit.png): RSVP error path: Book fair volunteers allows 0 guests; the stepper shows the 1 guest pre-filled from the Pi Day bake sale RSVP, so the preview fails with guest_limit_exceeded and says where the guest came from. Check: "the failed preview wrote nothing".
2. [09](screens/09-event-page.png) (full page): Event page before RSVP: title, Hosted by, details, attendees with initials avatars, the time and place card, and the attend bar with a primary Attend button. Check: "no record ID is printed on the event page".
3. [10](screens/10-rsvp-form.png) (full page): RSVP form, opened by Attend: "Are you bringing anyone?" stepper at 1 guest and children at 2, pre-filled from the Pi Day bake sale RSVP, with the source named. Check: "the plus and minus buttons change the guest count by one".
4. [11](screens/11-rsvp-preview-prefilled.png): RSVP preview: party of 4 pre-filled from the year-old Pi Day bake sale RSVP (guests 1, children 2), with Confirm and Cancel. Check: "no record ID is printed on the RSVP preview".
5. [12](screens/12-rsvp-receipt-going.png) (full page): RSVP result: receipt kept on the page; "You're going" above the title and in the attend bar, with Edit attendance. Check: "after the RSVP the page says "You're going", the form is closed again and the button reads Edit attendance".
6. [15](screens/15-rsvp-edit-attendance.png) (full page): Edit attendance: Going or Not going, and the steppers at the RSVP's current counts. Check: "Edit attendance opens Going and Not going with the party the RSVP has now".
7. [16](screens/16-rsvp-not-going.png) (full page): Edit attendance with Not going chosen: the steppers disappear. Check: "choosing Not going hides the guest and children steppers".
8. [17](screens/17-rsvp-after-not-going.png) (full page): After changing to Not going: receipt kept, "You answered no", and the attend bar offers Attend again. Check: "Not going commits no; the page drops "You're going" and offers Attend again".

### 4. Your events

1. [13](screens/13-your-events-going.png) (full page): Your events, Going: 3 upcoming events in 2 groups, by day, each with its group. Check: "no record ID is printed on Your events".
2. [14](screens/14-your-events-past.png) (full page): Your events, Past: the 11 events the user went to in every group, newest first, back to 2025. Check: "the Past tab reaches every past event the user went to, newest first, back to 2025".

### 5. Waitlist offer and claim

1. [30](screens/30-waitlist-offer.png) (full page): Waitlist offer: after an Infra scenario event (a guest dropped out), the event shows the offer, its claim deadline and a Claim your place button. Check: "a refresh shows the waitlist offer an Infra event created, with the claim deadline in EST".
2. [31](screens/31-waitlist-claim-preview.png): Waitlist claim preview: claims the offered place for 2 before the deadline. Check: "the claim form shows the party the offer is for".
3. [32](screens/32-waitlist-claim-receipt.png): Waitlist claim result: the RSVP is yes for 2 places; receipt kept on the page. Check: "claiming the offer from the page commits yes for 2 places".

### 6. Event edit, cancel and stale confirm

1. [18](screens/18-change-notify-required.png): Event change error path: venue moved with "Nobody" selected; notify_required shown next to the form, nothing written. Check: "moving the venue with no notify choice shows notify_required next to the form, in page wording".
2. [19](screens/19-change-preview-recipients.png): Event change preview: venue Elm Ave lot to Linden Park pavilion, every open RSVP notified, the yes RSVPs must reconfirm, 10 named recipients. Check: "the change preview names the old and new venue as a sentence and lists each recipient by name only".
3. [20](screens/20-change-receipt.png) (full page): Event change result: the event page with the kept receipt (10 members notified), the user asked to reconfirm, and the Changes list. Check: "the receipt is still visible after Refresh on the same page".
4. [21](screens/21-change-stale.png): Event change stale path: an independent MCP edit renamed the event after this preview; Confirm fails with stale_version, the MCP value stays. Check: "confirming after an independent MCP edit shows stale_version next to the preview and keeps the MCP value".
5. [33](screens/33-cancel-preview.png): Event cancel preview: says it cannot be undone and sheets lock; nobody has an open RSVP, so no email goes out. Check: "the cancel preview of an event nobody answered says no email goes out, and nothing says otherwise (follow-up review, minor)".
6. [34](screens/34-cancel-receipt.png): Event cancel result: the event shows Cancelled, offers no Attend button, and the receipt is kept on the page. Check: "cancelling from the page commits the cancellation and keeps the receipt".

### 7. Post composer, audience and delete

1. [22](screens/22-post-audience-required.png): Post error path: no audience chosen; audience_required shown next to the composer, nothing written. Check: "a post with no audience shows audience_required next to the composer, in page wording, and writes nothing".
2. [23](screens/23-post-preview-recipients.png): Post preview: audience is the planning meeting's guests and hosts; every notified member is listed by name. Check: "no record ID is printed on the post preview".
3. [24](screens/24-post-receipt.png): Post result: the Discussions tab keeps the receipt (5 members notified) and shows the post as the newest thread; Wren Adeyemi is not among those notified. Check: "the publish receipt stays on the Discussions tab after navigation, and the new post is the first thread".
4. [25](screens/25-post-delete-confirm.png): Delete asks for confirmation inline: the post is hidden from now on, nothing delivered is recalled. Check: "the publish receipt stays on the Discussions tab after navigation, and the new post is the first thread".

### 8. Sign-up sheet

1. [26](screens/26-sheet-start.png) (full page): Sheet start: full slots show Full and no Claim; the user's slots offer Release; the pending swap offers Accept and Decline. Check: "no record ID is printed on the sign-up sheet".
2. [27](screens/27-sheet-release-receipt.png): Sheet result: carpool seat released, receipt kept on the page. Check: "the release receipt is kept on the page".
3. [28](screens/28-sheet-swap-accepted.png): Sheet result: the swap is accepted; the user now holds Snacks and the other member the coffee urn. Check: "sheet actions commit the release and the accepted swap".

### 9. View-as

1. [03](screens/03-view-as-group.png): View-as on the group page: Wren Adeyemi sees the group now; as-of time in EST. Check: "the view-as selector lists members by display name only".
2. [29](screens/29-view-as-sheet.png): View-as on the sheet: the other member sees the sheet now, with their slots after the swap. Check: "view-as on the sheet page shows the member's slots from the tool, by label".

### 10. Not found, read-only, narrow and the Hillcrest run

1. [37](screens/37-not-found.png): not_found: an unknown event address; the page title changes to Not found. Check: "a not_found page says so in its title and the document title, without repeating the ID".
2. [38](screens/38-narrow-event.png) (full page): Narrow viewport (390 px): the event page stacks its columns and has no horizontal overflow. Check: "narrow viewport has no horizontal overflow on #/compose/g-block".
3. [39](screens/39-read-only-profile.png) (full page): Read-only scenario profile: no Attend or Edit attendance button, no edit, cancel or post controls; the page says why. Check: "the read-only event page says RSVPs cannot be changed here".
4. [40](screens/40-hillcrest-choir-events.png) (full page): Hillcrest run at its clock (2026-11-18 09:00 PST, inside 2025-2026): the choir's Events tab with its upcoming events and the latest six of 98 past events (weekly Tuesday rehearsals among them), with Show more. Check: "the Hillcrest run (clock 2026-11-18 09:00 PST, inside the coverage window) shows its own groups and times in PST".
5. [41](screens/41-hillcrest-choir-discussions.png) (full page): Hillcrest: the choir's 43 posts as threads, after Show more. Check: "on Hillcrest, the choir's Discussions tab reaches every post".
6. [42](screens/42-hillcrest-your-events-past.png) (full page): Hillcrest: Your events, Past, across the choir, the dog park and the library. Check: "on Hillcrest, the choir's Discussions tab reaches every post".

**Clocks.** The manifest seed is Hillcrest, at the shared registry time 2026-11-18 09:00 PST, and a seed never loads at a clock earlier than its history. Sequences 1 to 9 run on Maple St at its clock, 2027-03-01 09:00 EST, because the proposal's examples and anchor tasks are set in March 2027; Infra loads it into the run with `env.load_seed`. Maple St events after 2027-03-14 are shown in EDT. The Hillcrest run in sequence 10 is in the coverage window, `npm run web` starts the pages on it, and `scripts/generate-fixture.cjs --cutoff` builds any fixture at an earlier in-window clock (see the package README, Data).

### 11. Mail delivery

Command: `node apps/stoopside/examples/publish-to-mail.cjs` (from the repository root). It needs the repository-level `examples/registry.mail.json` (Mail 1.3.0 at `examples/apps/mail`), which the Router's trusted config and the Mail clients name. Output of one run: [mail-publish.sample.json](mail-publish.sample.json); the run ID is random, so Router event IDs differ per run.

| Case | Request | Result in Stoopside | Result in Mail |
| :--- | :--- | :--- | :--- |
| Rejected | `router.publish` with request `offer-no-grant`, CloudEvents `id` `st-notice-0001` (waitlist offer), config without a grant for `mail-dana` | `rejected` / `recipient_not_authorized`; Stoopside data hash unchanged, notice not marked published | Mail data and version unchanged |
| Committed | request `offer-1`, same CloudEvent | local commit: notice `st-notice-0001` stored with the offer; receipt `status: committed`, `event_id` `router-...` | receiver commit: `mail.get` with the `event_id` returns the message with the notice's title and text (`thread_id` `st-notice-0001`) |
| Committed (claim receipt) | request `receipt-1`, CloudEvent `st-notice-0002` after the Agent claims `r-0451` | RSVP `r-0451` yes, 1 place | `mail.get` returns the receipt; RSVP ID, counts and start time agree with the RSVP |
| Duplicate | request `receipt-retry`, same CloudEvent `st-notice-0002` | none | `duplicate: true`, same `event_id`; still one message for the notice |
| Unknown | request `fling-receipt-1`, CloudEvent `st-notice-0003`; staged fault: the Router's receipt log is replaced by a directory so it cannot record the acknowledgement after Mail commits (nothing under `runtime/` changed) | the new RSVP on `e-0121` (yes) stays; the publisher does not mark the notice delivered; a later publish answers `halted` / `run_halted` | reconciliation: `mail.get` with the reported `event_id` finds exactly one message for the notice; the run is stopped and not scored |

Recipient/business confirmation: **N/A**. Every notice goes to the user's own Mail account (`mail-dana`, owned by the same person as `st-dana`); no other person or business has to confirm anything. A committed receipt proves receiver commit only. Deliveries to other members stay in Stoopside's history and are not sent anywhere.

## Commands and results for this delivery

Package tests: `cd apps/stoopside && npm test` (65 tests); fixture checker: `node apps/stoopside/scripts/check-fixtures.cjs` (11 checks per fixture); browser: `node apps/stoopside/tests/web-checks.cjs` (137 checks); platform, replay and Mail scripts as listed in the App README. The PR description has the full reproduction table.
