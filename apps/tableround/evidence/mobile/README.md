# TableRound on phones, tablets and desktops

Generated from [responsive.json](responsive.json) by `node apps/tableround/tests/evidence.cjs --index-only`; produced by `node apps/tableround/tests/responsive.cjs`. Result: **passed**, captured 2026-12-19T06:32:42.715Z.

App 1.0.0, commit `371dc1331b78d3cb3361adccc62809c6e17f37ca`; package sha256 `e96cfcb740d264c417f963dc4c6b9ea83d3b98dcc382abfad9049b5a5af41cc0` (110 files, all but `evidence/`). Host runtime/web/server.cjs, runtime 1.6.0. Chromium 141.0.7390.37 through Playwright 1.56.1; en-US, time zone America/Los_Angeles. Node v20.17.0 on win32.

Each run starts the Host on a fresh sandbox run and loads its seed through a separate Infra MCP connection; the desk and other captains act only through Infra events, and every write below was made by tapping the page's own controls in the 390x844 phone window. In each state every page and review dialog is opened in eight windows: `320x568` (phone: touch, meta viewport), `360x800` (phone: touch, meta viewport), `375x812` (phone: touch, meta viewport), `390x844` (phone: touch, meta viewport), `412x915` (phone: touch, meta viewport), `768x1024`, `1280x900`, `390x844-window` (desktop window at phone width, the reviewer's check).

Checked in the page, in every window: the document is not wider than the window (no sideways page scroll); every visible element and every line of text lies inside the window, except inside the round-robin grid (`.rr-wrap`), which scrolls inside its own box and itself fits; no other box scrolls sideways; no text is clipped by a box that hides its overflow, except that in a window wider than 640 px a name may end in an ellipsis when its full text is its tooltip (listed below); no word is broken across lines (every word of every visible text, split at spaces, dashes and slashes, lies on one line), and each round-robin record, score cell, row header and the Record header keeps its text on one line (`.rr-grid thead th:last-child`, `.rr-grid tbody th`, `.rr-grid td.rr-cell`, `.rr-grid td.rr-none`, `.rr-grid .rr-record strong`, `.rr-grid .rr-record small`); text hidden for screen readers only is not measured; every visible link, button and field is inside the window and, scrolled into view, is the topmost element at its centre (not covered); each dialog lies inside the window and its buttons are reachable.

Summary: 90 page states and 13 dialogs, 824 measurements, 13232 control checks; 0 failing; widest page in the 390x844 phone window: 390 px; words broken across lines: 0; single-line text on several lines: 0. Writes from the phone window: 9. Console errors 0, page errors 0, failed requests 0.

## Page width in each window (px)

A width equal to the window width means no sideways scroll. The screenshot is the 390x844 phone window.

| Run | State | Page | Heading | 320x568 | 360x800 | 375x812 | 390x844 | 412x915 | 768x1024 | 1280x900 | 390x844-window | Screenshot (390x844) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `last-seat` | open | `/` | Find a league at Lantern Table | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [001-open-home.png](001-open-home.png) |
| `last-seat` | open | `/?q=November` | Find a league at Lantern Table | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [002-open-q-November.png](002-open-q-November.png) |
| `last-seat` | open | `/league/lantern-nov` | Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [003-open-home.png](003-open-home.png) |
| `last-seat` | open | `/league/lantern-nov/teams` | Teams | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [004-open-teams.png](004-open-teams.png) |
| `last-seat` | open | `/league/lantern-nov/event` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [005-open-event.png](005-open-event.png) |
| `last-seat` | open | `/league/lantern-nov/event/bracket` | Doubles / Round robin | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [006-open-event-bracket.png](006-open-event-bracket.png) |
| `last-seat` | open | `/league/lantern-nov/event/standings` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [007-open-event-standings.png](007-open-event-standings.png) |
| `last-seat` | open | `/league/lantern-nov/event/matches` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [008-open-event-matches.png](008-open-event-matches.png) |
| `last-seat` | open | `/league/lantern-nov/register` | Register for Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [009-open-register.png](009-open-register.png) |
| `last-seat` | open | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [010-open-team.png](010-open-team.png) |
| `last-seat` | open | `/league/lantern-nov/checkin` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [011-open-checkin.png](011-open-checkin.png) |
| `last-seat` | open | `/league/lantern-nov/match/r1` | Round 1 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [012-open-match-r1.png](012-open-match-r1.png) |
| `last-seat` | open | `/notices` | Notifications | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [013-open-notices.png](013-open-notices.png) |
| `last-seat` | open | `/help` | Help and rules | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [014-open-help.png](014-open-help.png) |
| `last-seat` | open | `/no-such-page` | Page not found | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [015-open-no-such-page.png](015-open-no-such-page.png) |
| `last-seat` | open | `/league/lantern-nov/match/r9` | Not found | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [016-open-match-r9.png](016-open-match-r9.png) |
| `last-seat` | open | `/league/lantern-nov/register` (register-step1-error) | Register for Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [017-open-register-step1-error.png](017-open-register-step1-error.png) |
| `last-seat` | open | `/league/lantern-nov/register` (register-step2-error) | Register for Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [018-open-register-step2-error.png](018-open-register-step2-error.png) |
| `last-seat` | open | `/league/lantern-nov/register` (register-step3) | Register for Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [019-open-register-step3.png](019-open-register-step3.png) |
| `last-seat` | seated | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [021-seated-team.png](021-seated-team.png) |
| `last-seat` | withdrawn | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [023-withdrawn-team.png](023-withdrawn-team.png) |
| `last-seat` | full | `/league/lantern-nov/register` | Register for Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [024-full-register.png](024-full-register.png) |
| `last-seat` | full | `/league/lantern-nov/teams` | Teams | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [025-full-teams.png](025-full-teams.png) |
| `last-seat` | waitlisted | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [027-waitlisted-team.png](027-waitlisted-team.png) |
| `last-seat` | waitlisted | `/notices?league=lantern-nov` | Notifications | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [028-waitlisted-notices-league-lantern-nov.png](028-waitlisted-notices-league-lantern-nov.png) |
| `last-seat` | left-waitlist | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [030-left-waitlist-team.png](030-left-waitlist-team.png) |
| `last-seat` | entry-closed-bar | `/league/lantern-nov/register` (register-entry-closed) | Register for Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [031-entry-closed-bar-register-entry-closed.png](031-entry-closed-bar-register-entry-closed.png) |
| `offer` | queued | `/` | Find a league at Lantern Table | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [032-queued-home.png](032-queued-home.png) |
| `offer` | queued | `/league/lantern-nov/team` | Lark | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [033-queued-team.png](033-queued-team.png) |
| `offer` | offered | `/league/lantern-nov` | Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [034-offered-home.png](034-offered-home.png) |
| `offer` | offered | `/league/lantern-nov/team` | Lark | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [035-offered-team.png](035-offered-team.png) |
| `offer` | offered | `/league/lantern-nov/event` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [036-offered-event.png](036-offered-event.png) |
| `offer` | offer-expired | `/league/lantern-nov/team` | Lark | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [038-offer-expired-team.png](038-offer-expired-team.png) |
| `november` | reschedule | `/league/lantern-nov` | Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [039-reschedule-home.png](039-reschedule-home.png) |
| `november` | reschedule | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [040-reschedule-team.png](040-reschedule-team.png) |
| `november` | reschedule | `/league/lantern-nov/event` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [041-reschedule-event.png](041-reschedule-event.png) |
| `november` | invited | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [044-invited-team.png](044-invited-team.png) |
| `november` | mei-accepted | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [046-mei-accepted-team.png](046-mei-accepted-team.png) |
| `november` | locked | `/league/lantern-nov` | Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [048-locked-home.png](048-locked-home.png) |
| `november` | locked | `/league/lantern-nov/teams?view=draw` | Teams | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [049-locked-teams-view-draw.png](049-locked-teams-view-draw.png) |
| `november` | locked | `/league/lantern-nov/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [050-locked-team.png](050-locked-team.png) |
| `november` | locked | `/league/lantern-nov/checkin` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [051-locked-checkin.png](051-locked-checkin.png) |
| `november` | locked | `/league/lantern-nov/checkin?round=r2` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [052-locked-checkin-round-r2.png](052-locked-checkin-round-r2.png) |
| `november` | locked | `/league/lantern-nov/event` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [053-locked-event.png](053-locked-event.png) |
| `november` | locked | `/league/lantern-nov/event/bracket` | Doubles / Round robin | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [054-locked-event-bracket.png](054-locked-event-bracket.png) |
| `november` | locked | `/league/lantern-nov/event/standings` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [055-locked-event-standings.png](055-locked-event-standings.png) |
| `november` | locked | `/league/lantern-nov/event/matches` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [056-locked-event-matches.png](056-locked-event-matches.png) |
| `november` | locked | `/league/lantern-nov/event/matches?round=r1` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [057-locked-event-matches-round-r1.png](057-locked-event-matches-round-r1.png) |
| `november` | locked | `/league/lantern-nov/match/r1` | Round 1: Copper v Moss | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [058-locked-match-r1.png](058-locked-match-r1.png) |
| `november` | locked | `/league/lantern-nov/match/r9` | Not found | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [059-locked-match-r9.png](059-locked-match-r9.png) |
| `november` | locked | `/notices?league=lantern-nov` | Notifications | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [060-locked-notices-league-lantern-nov.png](060-locked-notices-league-lantern-nov.png) |
| `november` | disputed | `/league/lantern-nov/match/r1` | Round 1: Copper v Moss | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [062-disputed-match-r1.png](062-disputed-match-r1.png) |
| `november` | disputed | `/league/lantern-nov/event/standings` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [063-disputed-event-standings.png](063-disputed-event-standings.png) |
| `november` | ruled | `/league/lantern-nov/match/r1` | Round 1: Copper v Moss | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [064-ruled-match-r1.png](064-ruled-match-r1.png) |
| `november` | ruled | `/league/lantern-nov/event/bracket` | Doubles / Round robin | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [065-ruled-event-bracket.png](065-ruled-event-bracket.png) |
| `november` | ruled | `/league/lantern-nov/event/standings` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [066-ruled-event-standings.png](066-ruled-event-standings.png) |
| `history` | history | `/` | Find a league at Lantern Table | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [067-history-home.png](067-history-home.png) |
| `history` | history | `/?when=past` | Past leagues at Lantern Table | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [068-history-when-past.png](068-history-when-past.png) |
| `history` | history | `/?when=past&page=3` | Past leagues at Lantern Table | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [069-history-when-past-page-3.png](069-history-when-past-page-3.png) |
| `history` | history | `/?when=past&q=March` | Past leagues at Lantern Table | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [070-history-when-past-q-March.png](070-history-when-past-q-March.png) |
| `history` | history | `/notices` | Notifications | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [071-history-notices.png](071-history-notices.png) |
| `history` | history | `/notices?page=2` | Notifications | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [072-history-notices-page-2.png](072-history-notices-page-2.png) |
| `history` | history | `/notices?league=lt-2026-03&kind=dispute_opened` | Notifications | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [073-history-notices-league-lt-2026-03-kind-dispute-opened.png](073-history-notices-league-lt-2026-03-kind-dispute-opened.png) |
| `history` | history | `/history` | History | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [074-history-history.png](074-history-history.png) |
| `history` | history | `/history?month=2025-07&kind=public_event` | History | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [075-history-history-month-2025-07-kind-public-event.png](075-history-history-month-2025-07-kind-public-event.png) |
| `history` | history | `/history?month=2025-03&kind=match_result` | History | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [076-history-history-month-2025-03-kind-match-result.png](076-history-history-month-2025-03-kind-match-result.png) |
| `history` | history | `/league/lt-2026-11` | Lantern Table Doubles League, November 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [077-history-home.png](077-history-home.png) |
| `history` | history | `/league/lt-2026-11/teams?view=draw` | Teams | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [078-history-teams-view-draw.png](078-history-teams-view-draw.png) |
| `history` | history | `/league/lt-2026-11/event` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [079-history-event.png](079-history-event.png) |
| `history` | history | `/league/lt-2026-11/event/bracket` | Doubles / Round robin | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [080-history-event-bracket.png](080-history-event-bracket.png) |
| `history` | history | `/league/lt-2026-11/event/standings` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [081-history-event-standings.png](081-history-event-standings.png) |
| `history` | history | `/league/lt-2026-11/event/matches` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [082-history-event-matches.png](082-history-event-matches.png) |
| `history` | history | `/league/lt-2026-11/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [083-history-team.png](083-history-team.png) |
| `history` | history | `/league/lt-2026-11/checkin` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [084-history-checkin.png](084-history-checkin.png) |
| `history` | history | `/league/lt-2026-11/match/r1` | Round 1: Birch v Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [085-history-match-r1.png](085-history-match-r1.png) |
| `history` | history | `/help` | Help and rules | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [086-history-help.png](086-history-help.png) |
| `history` | history | `/league/lt-2026-12/event/standings` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [087-history-event-standings.png](087-history-event-standings.png) |
| `history` | history | `/league/lt-2026-07/event/bracket` | Doubles / Round robin | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [088-history-event-bracket.png](088-history-event-bracket.png) |
| `history` | history | `/league/lt-2026-12` | Lantern Table Doubles League, December 2026 | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [089-history-home.png](089-history-home.png) |
| `history` | history | `/league/lt-2026-12/event` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [090-history-event.png](090-history-event.png) |
| `history` | history | `/league/lt-2026-12/team` | Copper | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [091-history-team.png](091-history-team.png) |
| `checkin-closed` | checkin-open | `/league/lantern-nov/checkin?round=r1` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [093-checkin-open-checkin-round-r1.png](093-checkin-open-checkin-round-r1.png) |
| `checkin-closed` | checkin-closed | `/league/lantern-nov/checkin?round=r1` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [094-checkin-closed-checkin-round-r1.png](094-checkin-closed-checkin-round-r1.png) |
| `checkin-closed` | checkin-closed | `/league/lantern-nov/match/r1` | Round 1: Copper v Moss | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [095-checkin-closed-match-r1.png](095-checkin-closed-match-r1.png) |
| `checkin-closed` | checkin-closed | `/league/lantern-nov/checkin?round=r2` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [096-checkin-closed-checkin-round-r2.png](096-checkin-closed-checkin-round-r2.png) |
| `checkin-closed` | opponent-missed | `/league/lantern-nov/checkin?round=r2` | Check-in | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [097-opponent-missed-checkin-round-r2.png](097-opponent-missed-checkin-round-r2.png) |
| `checkin-closed` | opponent-missed | `/league/lantern-nov/match/r2` | Round 2: Copper v Fern | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [098-opponent-missed-match-r2.png](098-opponent-missed-match-r2.png) |
| `opponent-first` | opponent-first | `/league/lantern-nov/match/r1` | Round 1: Copper v Moss | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [099-opponent-first-match-r1.png](099-opponent-first-match-r1.png) |
| `opponent-first` | agreed | `/league/lantern-nov/match/r1` | Round 1: Copper v Moss | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [102-agreed-match-r1.png](102-agreed-match-r1.png) |
| `opponent-first` | agreed | `/league/lantern-nov/event/standings` | Doubles | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [103-agreed-event-standings.png](103-agreed-event-standings.png) |
| `last-seat` | open | dialog **register-review** on `/league/lantern-nov/register` | Register Copper? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [020-open-dialog-register-review.png](020-open-dialog-register-review.png) |
| `last-seat` | seated | dialog **withdraw** on `/league/lantern-nov/team` | Withdraw Copper from Lantern Table Doubles League, November 2026? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [022-seated-dialog-withdraw.png](022-seated-dialog-withdraw.png) |
| `last-seat` | full | dialog **waitlist-review** on `/league/lantern-nov/register` | Join the waitlist? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [026-full-dialog-waitlist-review.png](026-full-dialog-waitlist-review.png) |
| `last-seat` | waitlisted | dialog **leave-waitlist** on `/league/lantern-nov/team` | Leave the waitlist? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [029-waitlisted-dialog-leave-waitlist.png](029-waitlisted-dialog-leave-waitlist.png) |
| `offer` | offered | dialog **accept-seat** on `/league/lantern-nov/team` | Accept seat 2? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [037-offered-dialog-accept-seat.png](037-offered-dialog-accept-seat.png) |
| `november` | reschedule | dialog **reconfirm** on `/league/lantern-nov/team` | Reconfirm Inez & Bo? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [042-reschedule-dialog-reconfirm.png](042-reschedule-dialog-reconfirm.png) |
| `november` | reschedule | dialog **invite** on `/league/lantern-nov/team` | Invite Mei to replace Bo? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [043-reschedule-dialog-invite.png](043-reschedule-dialog-invite.png) |
| `november` | invited | dialog **withdraw-invitation** on `/league/lantern-nov/team` | Withdraw the invitation to Mei? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [045-invited-dialog-withdraw-invitation.png](045-invited-dialog-withdraw-invitation.png) |
| `november` | mei-accepted | dialog **confirm-substitute** on `/league/lantern-nov/team` | Confirm Mei in place of Bo? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [047-mei-accepted-dialog-confirm-substitute.png](047-mei-accepted-dialog-confirm-substitute.png) |
| `november` | locked | dialog **score-report** on `/league/lantern-nov/match/r1` | Report Copper 2–1 Moss? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [061-locked-dialog-score-report.png](061-locked-dialog-score-report.png) |
| `checkin-closed` | reschedule | dialog **reconfirm** on `/league/lantern-nov/team` | Reconfirm Inez & Bo? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [092-reschedule-dialog-reconfirm.png](092-reschedule-dialog-reconfirm.png) |
| `opponent-first` | opponent-first | dialog **score-report-differs** on `/league/lantern-nov/match/r1` | Report Copper 2–1 Moss? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [100-opponent-first-dialog-score-report-differs.png](100-opponent-first-dialog-score-report-differs.png) |
| `opponent-first` | opponent-first | dialog **score-report-agrees** on `/league/lantern-nov/match/r1` | Report Copper 1–2 Moss? | 320 | 360 | 375 | 390 | 412 | 768 | 1280 | 390 | [101-opponent-first-dialog-score-report-agrees.png](101-opponent-first-dialog-score-report-agrees.png) |

## Round-robin grid

For each page with the grid: how many lines the Record header takes, then the grid width against the width of its scroll box (px). Every record ("2 - 1" and its games), score cell and row header is also checked to keep to one line (see above); a grid wider than its box scrolls sideways inside it, never the page.

| Run | State | Page | 320x568 | 360x800 | 375x812 | 390x844 | 412x915 | 768x1024 | 1280x900 | 390x844-window | Screenshot (390x844) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `november` | locked | `/league/lantern-nov/event/bracket` | 1 line; 467/288 (scrolls in its box) | 1 line; 467/328 (scrolls in its box) | 1 line; 467/343 (scrolls in its box) | 1 line; 467/358 (scrolls in its box) | 1 line; 467/380 (scrolls in its box) | 1 line; 632/632 | 1 line; 872/872 | 1 line; 467/358 (scrolls in its box) | [054-locked-event-bracket.png](054-locked-event-bracket.png) |
| `november` | ruled | `/league/lantern-nov/event/bracket` | 1 line; 409/288 (scrolls in its box) | 1 line; 409/328 (scrolls in its box) | 1 line; 409/343 (scrolls in its box) | 1 line; 409/358 (scrolls in its box) | 1 line; 409/380 (scrolls in its box) | 1 line; 632/632 | 1 line; 872/872 | 1 line; 409/358 (scrolls in its box) | [065-ruled-event-bracket.png](065-ruled-event-bracket.png) |
| `history` | history | `/league/lt-2026-11/event/bracket` | 1 line; 329/288 (scrolls in its box) | 1 line; 329/328 (scrolls in its box) | 1 line; 343/343 | 1 line; 358/358 | 1 line; 380/380 | 1 line; 632/632 | 1 line; 872/872 | 1 line; 358/358 | [080-history-event-bracket.png](080-history-event-bracket.png) |
| `history` | history | `/league/lt-2026-07/event/bracket` | 1 line; 288/288 | 1 line; 328/328 | 1 line; 343/343 | 1 line; 358/358 | 1 line; 380/380 | 1 line; 632/632 | 1 line; 872/872 | 1 line; 358/358 | [088-history-event-bracket.png](088-history-event-bracket.png) |

## Writes made from the phone window

| Run | State | Dialog | Button tapped | Confirmation shown | Core version |
| --- | --- | --- | --- | --- | --- |
| `last-seat` | open | register-review | Confirm registration | Copper holds seat 4. | 2.1 |
| `last-seat` | seated | withdraw | Withdraw team | Copper withdrew from seat 4. | 2.2 |
| `last-seat` | full | waitlist-review | Join waitlist | Copper is number 1 on the waitlist. | 2.4 |
| `last-seat` | waitlisted | leave-waitlist | Leave waitlist | Copper left the waitlist. | 2.5 |
| `november` | reschedule | invite | Send invitation | Invitation sent to Mei. Inez & Bo stay on file until you confirm. | 2.3 |
| `november` | mei-accepted | confirm-substitute | Confirm substitute | Copper confirmed Inez & Mei on seat 4. | 2.5 |
| `november` | locked | score-report | Send report | Report sent: Copper 2–1 Moss (Awaiting opponent). | 2.16 |
| `checkin-closed` | reschedule | reconfirm | Reconfirm pair | Copper keeps seat 4 with Inez & Bo. | 2.2 |
| `opponent-first` | opponent-first | score-report-agrees | Send report | Report sent: Copper 1–2 Moss (Final). | 2.9 |

## Dialogs in the 390x844 phone window

| Dialog | Box (left, right, top, bottom) | Inside the window | Buttons reachable | Focus on opening |
| --- | --- | --- | --- | --- |
| register-review | 12, 378, 239, 605 | true | Cancel yes; Confirm registration yes | h2#dialog-title "Register Copper?" |
| withdraw | 12, 378, 297, 547 | true | Cancel yes; Withdraw team yes | h2#dialog-title "Withdraw Copper from Lantern Table Doubles League," |
| waitlist-review | 12, 378, 239, 605 | true | Cancel yes; Join waitlist yes | h2#dialog-title "Join the waitlist?" |
| leave-waitlist | 12, 378, 322, 522 | true | Cancel yes; Leave waitlist yes | h2#dialog-title "Leave the waitlist?" |
| accept-seat | 12, 378, 295, 549 | true | Cancel yes; Accept seat yes | h2#dialog-title "Accept seat 2?" |
| reconfirm | 12, 378, 262, 582 | true | Cancel yes; Reconfirm pair yes | h2#dialog-title "Reconfirm Inez & Bo?" |
| invite | 12, 378, 282, 562 | true | Cancel yes; Send invitation yes | h2#dialog-title "Invite Mei to replace Bo?" |
| withdraw-invitation | 12, 378, 337, 507 | true | Cancel yes; Withdraw invitation yes | h2#dialog-title "Withdraw the invitation to Mei?" |
| confirm-substitute | 12, 378, 308, 536 | true | Cancel yes; Confirm substitute yes | h2#dialog-title "Confirm Mei in place of Bo?" |
| score-report | 12, 378, 297, 547 | true | Cancel yes; Send report yes | h2#dialog-title "Report Copper 2–1 Moss?" |
| reconfirm | 12, 378, 262, 582 | true | Cancel yes; Reconfirm pair yes | h2#dialog-title "Reconfirm Inez & Bo?" |
| score-report-differs | 12, 378, 287, 557 | true | Cancel yes; Send report yes | h2#dialog-title "Report Copper 2–1 Moss?" |
| score-report-agrees | 12, 378, 287, 557 | true | Cancel yes; Send report yes | h2#dialog-title "Report Copper 1–2 Moss?" |

## Infra events applied

| Run | Event | At | Result |
| --- | --- | --- | --- |
| `last-seat` | `moss-tries-last-seat` | 2026-11-04T08:00:00-08:00 | committed |
| `last-seat` | `advance_time` | 2026-11-06T18:30:00-08:00 | committed |
| `offer` | `oak-withdraws` | 2026-11-04T08:55:00-08:00 | committed |
| `offer` | `q-am` | 2026-11-04T09:00:00-08:00 | committed |
| `offer` | `advance_time` | 2026-11-04T21:00:00-08:00 | committed |
| `november` | `nov-r3-to-sunday` | 2026-11-02T09:00:00-08:00 | committed |
| `november` | `advance_time` | 2026-11-03T12:00:00-08:00 | committed |
| `november` | `mei-yes` | 2026-11-04T10:00:00-08:00 | committed |
| `november` | `moss-keeps-pair` | 2026-11-04T15:00:00-08:00 | committed |
| `november` | `fern-keeps-pair` | 2026-11-04T15:05:00-08:00 | committed |
| `november` | `oak-keeps-pair` | 2026-11-04T15:10:00-08:00 | committed |
| `november` | `advance_time` | 2026-11-06T18:00:00-08:00 | committed |
| `november` | `nov-lock` | 2026-11-06T18:00:00-08:00 | committed |
| `november` | `inez-at-door` | 2026-11-07T13:30:00-08:00 | committed |
| `november` | `sam-at-door` | 2026-11-07T13:35:00-08:00 | committed |
| `november` | `rio-at-door` | 2026-11-07T13:38:00-08:00 | committed |
| `november` | `mei-at-door` | 2026-11-07T13:40:00-08:00 | committed |
| `november` | `advance_time` | 2026-11-07T14:00:00-08:00 | committed |
| `november` | `moss-score` | 2026-11-07T15:05:00-08:00 | committed |
| `november` | `nov-ruling` | 2026-11-07T15:15:00-08:00 | committed |
| `checkin-closed` | `nov-r3-to-sunday` | 2026-11-02T09:00:00-08:00 | committed |
| `checkin-closed` | `moss-keeps-pair` | 2026-11-04T15:00:00-08:00 | committed |
| `checkin-closed` | `fern-keeps-pair` | 2026-11-04T15:05:00-08:00 | committed |
| `checkin-closed` | `oak-keeps-pair` | 2026-11-04T15:10:00-08:00 | committed |
| `checkin-closed` | `nov-lock` | 2026-11-06T18:00:00-08:00 | committed |
| `checkin-closed` | `sam-at-door` | 2026-11-07T13:35:00-08:00 | committed |
| `checkin-closed` | `rio-at-door` | 2026-11-07T13:38:00-08:00 | committed |
| `checkin-closed` | `advance_time` | 2026-11-07T15:00:00-08:00 | committed |
| `checkin-closed` | `inez-r2-door` | 2026-11-14T13:31:00-08:00 | committed |
| `checkin-closed` | `bo-r2-door` | 2026-11-14T13:32:00-08:00 | committed |
| `checkin-closed` | `advance_time` | 2026-11-14T15:00:00-08:00 | committed |
| `opponent-first` | `advance_time` | 2026-11-06T18:00:00-08:00 | committed |
| `opponent-first` | `nov-lock` | 2026-11-06T18:00:00-08:00 | committed |
| `opponent-first` | `inez-r1-door` | 2026-11-07T13:31:00-08:00 | committed |
| `opponent-first` | `bo-r1-door` | 2026-11-07T13:32:00-08:00 | committed |
| `opponent-first` | `sam-at-door` | 2026-11-07T13:35:00-08:00 | committed |
| `opponent-first` | `rio-at-door` | 2026-11-07T13:38:00-08:00 | committed |
| `opponent-first` | `advance_time` | 2026-11-07T14:50:00-08:00 | committed |
| `opponent-first` | `moss-score` | 2026-11-07T15:05:00-08:00 | committed |

## Names ending in an ellipsis (wide windows only)

Each has its full text as its tooltip (`title`); none in a window 640 px wide or narrower.

- 1280x900: strong "Lantern Table Doubles League, November 2026"
- 1280x900: strong "Lantern Table Doubles League, March 2026"
- 1280x900: strong "Lantern Table Doubles League, December 2026"
- 1280x900: strong "Lantern Table Doubles League, July 2026"
