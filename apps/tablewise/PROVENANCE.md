# Tablewise data sources

The revised [scope for PR #40](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-8132512394) calls for published restaurant identities and product facts. Tablewise keeps the real business information in `venue.listing`. A separate local simulation handles booking, cancellation, payment and the diner's private account. No booking or payment was made to collect this material.

## What the archive contains

The [file index](fixtures/source-manifest.json) covers 71 archived inputs. Each has a public URL, capture date, byte size and SHA-256 digest. The index also gives the digest of the sorted filename and size list. Raw HTML, text extracts and intermediate JSON Lines remain outside the package.

* The [Los Angeles directory](https://www.opentable.com/open/los-angeles), area pages and profile text were collected on December 17, 2026 UTC (December 16 in Los Angeles). Nine directory files and 59 profile files include repeated captures. An additional public search extract contributes one dated Factory Kitchen rating.
* Two earlier desktop images in the repository's [capture log](../../docs/validation/tablewise-review/reference/captures.json) record a signed-out search and the Javier's DTLA page on December 8 local time. The images supply the published time buttons and eight reviews with explicit visit dates. Extraction is pinned to each image's digest.
* The parser normalizes accents, punctuation, directory badges and a trailing city suffix for matching. It retains the source's display name. The first pass found 201 distinct names. Another 21 come from ranked lists with an explicit neighborhood, cuisine, star rating and count. The December 8 search adds 14 previously unseen businesses. Both seeds include all **236** listings with the original 55 complete records first. The other 181 have no verified profile link or street address. They retain the public facts available on each card. The [record table](evidence/data/record-kinds.md) compares each filter with the captured sample.

A search result joins an existing record only if its business name, area and cuisine agree. The Hollywood and Downtown La Nena locations and the Beverly Hills and Downtown H&H locations stay separate. The Los Angeles, Beverly Hills and West Covina Fogo de Chão cards likewise remain distinct. Dunsmoor appeared in two neighborhoods under the same name. The retained record uses its Glassell Park card. The parser leaves out the conflicting Eagle Rock snapshot.

### Business facts

Profile text supplies the name, address, neighborhood, cuisine, price band, hours, business contacts, menus, event rules and room limits. The structured directory supplies the original coordinates, restaurant IDs and public profile photo links for 24 venues. Its aggregate review and booking statistics take priority over repeated text cards. For partial profiles on the December 8 search page all figures come from that page together. Counts and booking totals are absent when the page omitted them. The text-only area dumps display the same four dollar signs at every price tier, so 156 cards have no assigned price band. No coordinates are estimated. The 53 phones are public business contact fields. Private event staff contacts are excluded. Business websites retain their published paths with query strings and fragments removed.

**Rating and price gaps.** A listing includes an aggregate only when its rating and count appeared together on one card. Casa Madera, Crossroads Kitchen, Drago Centro, Leona’s, Somerville and The Wine Station lack such a pair in these extracts. The instant-book section in `ot0.txt` shows 4.6 for Leona’s alongside a party-size range. It gives no review count. Seven cards explicitly pair a rating with zero text reviews. The first parsed Katsumura row in `ot1.txt` gives 5.0 with zero reviews. A different snapshot in `ot6.txt` gives 4.3 with one review. The collector keeps the first complete pair together. Neither a missing aggregate nor an unknown price band is a zero value.

Ratings use tenths of a star. Counts are snapshot totals and can change across captures. The December 8 Javier's breakdown and its original count of 632 appear in `listing.rating_snapshot` from that date onward. Its later count is 644. The 13 individual ratings include nine sets of food, service and ambience scores. Each `listing.reviews[].text` is a short editorial summary of the visible review. Eight come from the archived Javier’s profile, four from the Hollywood area page and one from The Factory Kitchen. The summaries omit reviewer names and personal details. They include no quotations. The package omits staff names and copied restaurant descriptions. Dated reviews remain hidden until after the observed visit date. Parking summaries condense published facts.

Amounts use USD cents. The 1,367 priced lines cover 23 menus. The importer retains per-person amounts, per-party amounts and ranges separately. It preserves explicit cancellation windows, quoted fees and refund deadlines. An absent price or policy is unknown. For Redbird's Christmas Eve private room the event title and body both set a 12–40 guest range, so those more specific terms take precedence over the generic selector's 1–40. Drago Centro's reception-only room is excluded from seated capacities. The source data includes 83 rooms, 50 experiences and seven offers. The selection of an experience for a sandbox sitting does not establish that the restaurant offered it at that time.

### Availability and private history

The [December 8 transcription](fixtures/observed-times.json) retains 234 enabled time buttons on 50 cards for two diners. All 50 cards match separate venue IDs, including 25 with full profiles and 25 partial listings. Their 234 sitting records preserve the observed restaurant, date, time, party size and image digest. Capacity, opening time for reservations, occupancy and duration are local controls, so each record is labelled `mixed`. No button represents a guaranteed booking. Other inventory is synthetic. The remaining 156 cards have no time observations or generated service calendar. The December 16 archive returned 24 cards with no selectable times, which are retained only as negative observations in the local counts.

The [full-page desktop results](../../docs/validation/tablewise-review/reference/opentable-search.jpg) at 7 pm are the sole source for the search cards. The 751-result view includes 12 badges, nine notices about remaining times, eight offer or experience titles and 49 bonus-point labels. Each row has five `buttons` entries. A null value represents a disabled placeholder. The observed booking count is absent for Umaya. The `stars`, `count` and `booked` values differ from the broader directory on four, 22 and 24 cards respectively. Another [desktop viewport](evidence/layout/shots/reference-search.jpg) showed 667 results and 35 bookings for Budonoki, compared with 34 bookings in the full-page capture.

The [mobile list](../../docs/validation/tablewise-review/reference/opentable-search-mobile.jpg) displayed December 8, 8 pm for two, with 691 results. The capture log's URL retains 7 pm. Both Katsuya and Budonoki showed 7:45, 8 and 8:15 pm in this different state. The [map](../../docs/validation/tablewise-review/reference/opentable-search-mobile-map.jpg) showed extra time buttons for Javier’s, but it omits the query controls. Those mobile observations stay outside the seed and the 7 pm count. A time shown in the default selector on an individual restaurant page is also insufficient evidence of an available sitting.

The earlier default clock uses `filled` business profiles drawn from the later snapshot. At the evaluation clock those public attributes are observed. Whole venue rows are labelled `mixed` because they also contain scenario limits and local default terms. Account actions, grants, reservations, receipts and refunds are authored. Their source is `authored` in [dataset.json](contribution/dataset.json). The separate history report checks the dated evaluation window and loading behavior.

### Rewards and payment methods

OpenTable's [points redemption guide](https://help.opentable.com/s/article/redeempoints?language=en_US) and [OpenTable Regulars announcement](https://www.opentable.com/blog/press/page/opentable-regulars/) inform the rewards workflow. The default award is 100 points after a completed visit. A final sitting matching one of the 49 bonus labels by source, branch, local date, time and party earns 2,000 points in total. The simulator awards nothing for a hold or a cancelled reservation. Its [diner rules](src/diner.cjs) set the simulated redemption thresholds and values. The masked cards, point balance, rewards and any gift delivery belong only to the local account.

### Remaining source gaps

Coverage is limited to Los Angeles. Forty-four of the 54 cuisine values and 34 of 48 neighborhoods have fewer than five listings. All three price bands have at least five. The seed covers one positive search for two guests, no verified searches for groups of four or eight, and sparse reviews. The full data collection requested in review remains incomplete.

The 24 original image URLs remain links. Redistribution rights for OpenTable gallery images are unverified. The local [photo catalog](scripts/photos.json) contains 14 Wikimedia Commons photographs of seven exact branches. [Credits and checks](scripts/PHOTOS.md) include the author, source, permissions and branch match for each image. The site shows location information or a text-only result where no image is available.

The [three-city supplement](evidence/metro-sample/README.md) contains SnagRes observations of restaurants it identifies as using OpenTable. It covers 69 distinct names in Chicago, New York and San Francisco. The source gives aggregate availability over a window. It cannot establish official listing IDs, street addresses or selectable times. These observations stay out of both seeds and the official record counts.

The map's road layer comes from the 2025 U.S. Census Bureau TIGER/Line [Los Angeles County roads](https://www2.census.gov/geo/tiger/TIGER2025/ROADS/tl_2025_06037_roads.zip) and [California primary and secondary roads](https://www2.census.gov/geo/tiger/TIGER2025/PRISECROADS/tl_2025_06_prisecroads.zip).

## Reproducing the report

The [Markdown](evidence/data/real-data-report.md) and [HTML](evidence/data/real-data-report.html) files contain the stock `env-real-data` checker output for the evaluation seed. The [examples](evidence/data/examples) pair the checker's deterministic draw with archived business facts. They are supplemental data evidence. The layout comparison and signed-in workflow review are separate.

The stock checker reports phone-pattern matches inside SHA-256 strings. [The digest audit](evidence/data/verified-digests.json) lists every flagged archive reference and synthetic receipt hash. The audit verifies each reference against the published file index and recomputes each receipt digest over the original UTF-8 text. The report preserves the checker's failure. The independent scan for retained non-public identifiers had zero terms and zero hits.

Use Python 3.10 or later from `apps/tablewise`. The commands below assume the target repository's `env-real-data` scripts are available. Set `SKILL` to their directory in a separate checkout of main when using an older branch. The first command validates both seeds against the published facts and reruns the check with its default thresholds.

```sh
SKILL=../../skills/env/skills/env-real-data/scripts
python3 scripts/report-directory.py --skill "$SKILL"
```

For a contributor with the original local captures, `ARCHIVE` names a flat folder containing the files listed in the source manifest. The collector reads only those local files. The optional example renderer uses Node, Playwright and a local Chrome installation with an offline browser context.

```sh
python3 scripts/collect-directory.py "$ARCHIVE"
python3 scripts/build-package.py
python3 scripts/report-directory.py --skill "$SKILL" --archive "$ARCHIVE" --examples
```

Keep raw material outside the package. To extend coverage, use only permitted public captures or authorized exports. Respect the source's [terms](https://www.opentable.com/c/legal/terms-and-conditions/) and [access rules](https://www.opentable.com/robots.txt). Record the public link, UTC capture time, local service date, party size and displayed result count. Separate businesses by branch, omit disabled time buttons, remove personal and session details and establish reuse rights before adding any material. Collection requires no reservation, checkout or account credentials.
