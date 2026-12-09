# Draft reply on PR #230, review round 3 (local, not posted)

> Before posting:
> - Done locally: App commits `f061df1`, `1444c42`, `416d503` and `a99f5536507b0003b5e1a9f79d2c65aa4ec519c1`, with the evidence regenerated on `a99f553` and committed alone after it.
> - After pushing, replace `<EVIDENCE>` with the evidence commit SHA (`git log -1 --format=%H`), then post the submit command alone in its own comment.

---

Thank you for the re-review and the two follow-ups. Everything from all three comments is in; the App is at `a99f553` and the evidence at `<EVIDENCE>`. The index has a [round-3 table](apps/brightfold/evidence/README.md#review-round-3-comments-7512452304-7518865045-7523819440) with a check for each item.

**The three small things**

1. `.bf-prow b` is `white-space: nowrap` and the label wraps instead. I don't have Avenir Next here, so the walkthrough narrows the Dry Cleaning cards to 260 px, which makes long labels wrap with any face, and checks that all 17 amounts stay on one line (`ui-5`).
2. `when()` now goes through `withYear`. On the delivered data, a January 2025 order shows "Booked Sun, Jan 5, 2025, 7:53 AM", every timeline stamp with the year, and "Issued Wed, Jan 8, 2025" (`ui-6`).
3. `comparison.md` and `reference/captures.json` now record that you accepted the App Store images and FAQ pages on 12-03.

**Pictures, header and the four controls**

- Pictures: BrightFold's own Wash & Fold bag is in the Home hero; the Full and Flex bags are in the bag cards; BrightFold's garment bag is on Dry Cleaning; and people wear a shirt, jeans and a dress in the price-card headers. The overlays are lighter. These are licensed Wikimedia Commons photos (CC0, CC BY 2.0, CC BY-SA 4.0) with BrightFold's label added to the bags, each credited with its change. They are not my own photography.
- Header: the clock is plain small text and Refresh is an icon. On Home the navigation sits in white over the hero photograph and turns white once you scroll.
- Controls:
  - a compact Pickup / Where pill joins the header on the service pages once the page's own pill scrolls away;
  - each bag card is a carousel with arrows and four dots;
  - "Compare Wash & Fold bags" compares the Full and Flex bags on the page;
  - the garment cards have no buttons, and you book from the pill.
- The walkthrough checks each one (`ui-1` to `ui-4`, plus `photo_checks` for all 21 photos). Layout re-measured against the 12-02 facts: 1.00 / 0.97 / 0.96, average 0.98. The side-by-side pictures now include Dry Cleaning.

**Real data (your 13:43 and 16:39 notes)**

The services, price book, fees, turnaround times and service areas now come from Rinse's San Francisco Bay Area market:
- Internet Archive captures of its market page (20) and of its San Francisco dry-cleaning (18) and laundry (23) pages, December 2024 to November 2026, read from the visible text and from the pages' schema.org "Dry Cleaning Price List";
- 5 captures of the public pricing endpoint the pages call (April to October 2026, ZIP codes 94102, 94103, 94118);
- the 11-30 captures;
- the live endpoint and FAQ.

`data/public-sources.json` keeps each source's URL, archive URL, dates and SHA-256. Only prices, fees, turnaround, service hours and cities are extracted; reviews, testimonials and customer statistics are not. The raw pages stay on my machine as excerpts.

`data/catalog.cjs` builds five price book revisions under BrightFold's name, each marking which values are real:
- From April 2026 everything Rinse publishes is real: Full $75, Flex $45, garments from $5.95, pickup & delivery, service fee, rush $9.95, $30 minimum.
- Before that, the garment prices are real too: the San Francisco dry-cleaning page and the pages' structured price list give the full 2025 list (jacket $14.95, skirt $11.95, coat $24.95, changing to $16.95, $11.95 and $34.95 by 2025-12-28, with pants and dresses). Only the pickup & delivery and service fees appear on no San Francisco page before April 2026; they carry back their first real value and are marked synthetic. The Full bag uses Rinse's per-bag Repeat rate ($50, then $59) until per-bag pricing for everyone appears.

Turnaround is the published 3–4 days (72 h), with next-day rush for Wash & Fold only, and the 66 cities served are real. The coverage report gives the real share by record kind and month:
- price points 51 of 62;
- services 2/2;
- service areas 66/66;
- the account's 1,849 records synthetic, as you said.

The $5 late fee stays BrightFold's own rule (Rinse's FAQ says it has no cancellation penalties) and is marked synthetic.

This departs from the approved plan (`:109` "No crawling", `:54` prices and 24/48 h turnaround, `:110` the single bag, `:134` actual pricing). Each departure is recorded under "Changed work against the approval baseline" in the evidence index; the proposal file is unchanged.

**Checks at `a99f553`**
- business tests 26/26 and the example on Node 18, 20 and 22;
- real MCP 99/99;
- `app:verify` 44/44;
- `contracts:check` clean;
- `verify-submissions.cjs` PASS, run locally against `4d815e7` with full history;
- walkthrough: 30 steps and 6 UI checks, no internal IDs, no browser errors.

As you expected, the fork's `example-tests (18)`, `example-tests (22)` and `harbor-smoke` jobs may fail on the LifePack lock's `pale-apps: source integrity mismatch`; that comes from the new directory under `apps/`, not from the package.

---

Submit command (alone in its own comment, after pushing):

```
/submit-implementation <EVIDENCE> https://github.com/JunbinLu2000/Personal-Agents-Last-Exam/blob/<EVIDENCE>/apps/brightfold/evidence/README.md
```
