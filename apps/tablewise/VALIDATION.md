# Tablewise workflow inventory

The [review against a874734](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-8132512394) and the [archived public pages](../../docs/validation/tablewise-review/reference/captures.json) define the comparison below. Account workflows are implemented using PALE's bound diner. Their live counterparts have not been verified in a signed-in OpenTable session. This inventory covers the reviewed flows. It cannot establish parity with every live control.

| Surface | Actions available locally | Check or remaining gap |
| --- | --- | --- |
| Home and header | Choose city or neighborhood, search, browse collections, sign in and out, open profile or rewards | [Home and search replay](tests/browser.cjs). One city. Mobile and business links leave the simulator. English only. Sign-in selects the bound diner. |
| Search | Date, time, party size, restaurant, cuisine, place or dish. Sort by featured, booking volume, rating, first available time, reviews, price or name. Filter by cuisine, price, neighborhood, rating, availability, private rooms, experiences, offers, seating, dining style, outdoor dining, accessibility or features. | [Directory replay](tests/directory.test.cjs). Includes the dated Bonus Points filter, brunch hours and galleries. Romantic and Fun explain missing diner tags. No live distance or natural-language recommendation service. |
| Results and map | Compare the five closest times, inspect bonus offers, page through results, save a listing, open a restaurant, pan or zoom, select a pin, switch map and list on mobile | [Four layout pairs](evidence/layout/README.md). Only 24 restaurants have observed coordinates. The base map is offline. Selecting a pin navigates to the result, including on another page. |
| Restaurant | Navigate overview, experiences, offers, room cards, photos, popular dishes, menus, filtered reviews, contact information, collections and FAQs | [Sources](PROVENANCE.md). The page links to available original pictures. Seven local galleries show credited same-branch photos from Commons. Other branches still need authorized images. Live concierge requires the restaurant service. |
| Reviews | See rating totals and the available distribution. Sort and filter by rating, date or search text. Read dated summaries and post a review after a completed visit. | [Diner workflows](tests/diner.test.cjs). A sample distribution covers only the displayed reviews. Missing public reviewer names are omitted. |
| Booking | Hold a released table, select occasion, add special requests or dietary notes, choose a card for prepaid service and confirm on the review screen | [Booking tests](tests/booking.test.cjs). A simulator hold lasts five virtual minutes. Expiry, spending limits, fresh terms and current capacity are checked at confirmation. |
| Upcoming and past visits | Resume or release a hold, change or cancel, see receipt, download original, filter by year and book again | [Race and receipt replay](tests/browser-audit.cjs). Refund evidence comes from Infra. Unpublished prepayment rules require restaurant contact. |
| Private dining | Select a room, date and party, provide contact, occasion and flexible dates, send inquiry, inspect current and previous quotes | [Browser audit](tests/browser-audit.cjs). A Task can seed a bookable private room separately. |
| Profile and payments | Edit personal details, save and remove restaurants, add or remove masked instruments and change the preferred method | [Account replay](tests/browser-diner.cjs). A deleted card cannot authorize a new room booking. Existing agreements keep their original reference. |
| Alerts and preferences | Watch for availability, choose a time range, follow an opening, remove the alert, change inbox settings | [Availability transitions](tests/diner.test.cjs). Matching uses the simulated clock, occupancy and exact party constraints. No external text is sent. |
| Rewards and gifts | Inspect ordinary and bonus points after attendance, redeem locally, preview and order a gift, inspect pending and issued orders | [Provider-event tests](tests/diner.test.cjs). No payment processor or real gift delivery. |
| Connected tasks | #371 changes service while reserving alternatives. #140 uses a room agreement, contact verification, guaranteed headcount and final settlement | [Chrome replay](tests/browser-dining.cjs), [birthday](tests/birthday.test.cjs), [private dinner](tests/conservatory.test.cjs). Mail and Messages use the local PALE receivers. |

The previous dining plan, participant replies, alternate overlap policy, quiet spaces and room attendance operations have been removed from UI, tools, schema and events. [Negative tests](tests/audit.test.cjs) and [removed room behavior](tests/rooms.test.cjs) cover attempts to use old inputs. Downstream scenarios with those fields need separate migration. The standalone six-restaurant contract fixture only tests arithmetic, access rights and booking boundaries.

## Reproduce

From the repository root, with local dependencies installed and Node 18 or newer, run the following commands. For the four browser tests, use the installed Playwright browser or set `PLAYWRIGHT_CHANNEL=chrome` to use local Chrome. Each run uses its own temporary state.

```sh
mkdir -p .artifacts/tablewise-latest
node apps/tablewise/scripts/build-ui.cjs --check
node --test apps/tablewise/tests/*.test.cjs
node apps/tablewise/examples/run.cjs
node apps/tablewise/examples/run-connected.cjs
node runtime/cli.cjs verify --app apps/tablewise --output .artifacts/tablewise-latest/verify.json
node apps/tablewise/scripts/report-history.cjs > .artifacts/tablewise-latest/history.json
node apps/tablewise/scripts/report-history.cjs --cutoff 2026-06-15T12:00:00-07:00 .artifacts/tablewise-latest/june.json
node apps/tablewise/tests/browser.cjs
node apps/tablewise/tests/browser-audit.cjs
node apps/tablewise/tests/browser-diner.cjs
node apps/tablewise/tests/browser-dining.cjs
```

For the real-data report, see [reproduction notes](PROVENANCE.md). The unmodified scan currently exits with a failure. [All 18 matches](evidence/data/verified-digests.json) are verified parts of SHA-256 values. The report separately flags sparse filters and limited time coverage. The [visual report](evidence/layout/report/index.html) compares four public states only. Local browser checks and layout measurements cannot establish human acceptance, live account parity or rights to display pictures.

Rebuild from the package sources with `python3 apps/tablewise/scripts/build-package.py` followed by `node apps/tablewise/scripts/build-ui.cjs`. This regenerates both public seeds, the schemas, tool catalogue, contributions and controller. Historical evidence for older revisions under `docs/validation` describes those versions only.
