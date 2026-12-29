# Kinodex and IMDb, JustWatch and Letterboxd: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill, for part 3 of the reviewer's request on PR #226 (the GUI standard, `docs/gui-standard.md`). The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` (the checkout's `main` base, `a4bce02`). It compares Kinodex's web pages with the original products' pages (IMDb, JustWatch and Letterboxd, saved by the contributor from live sessions).
- **How it measures:** both sides are opened in a real browser at the same viewport, and the structure the browser laid out is compared: top bar, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review; it is not App acceptance.

**Status: complete.** All 14 expected pairs are scored, at 1360 x 900 on both sides (measured again on 2026-12-12 for the real catalog, with the watchlist pair added, on 2026-12-13 after the guide revision, again on 2026-12-13 after eleven real series were added, and on 2026-12-14 after the film genres were revised; see [Revision of 2026-12-12](#revision-of-2026-12-12) and [Revision of 2026-12-14](#revision-of-2026-12-14-film-genres)). On 2026-12-16 the Kinodex side was measured again after the round's GUI changes, with identical facts ([Revision of 2026-12-16](#revision-of-2026-12-16-the-guis-loading-state-titles-and-texts)), and on 2026-12-22 and 2026-12-24 after the picture changes of those days ([Re-measure of 2026-12-24](#re-measure-of-2026-12-24)). Every other original page or Kinodex page is N/A, with its reason in [Pairs not measured](#pairs-not-measured-na-with-the-reasons).

## Result

**Desktop, 1360 x 900: a pass.** Average **0.58** over 14 pairs against the pass mark of 0.50 (`complete: true`). Eleven pairs are at or above 0.50. Three are below: `search` 0.49, `watch-search` 0.49 and `watch-title` 0.28. One pair, `watchlist`, is labelled **qualitative** under [one rule](#one-rule-for-the-qualitative-label): the two sides show different data, and that difference explains its lowest-agreeing row. It stays in the average with the label; its score compares the laid-out structure only.

| Pair | Original page (as saved) | Kinodex route and state | Score | Label |
| --- | --- | --- | ---: | --- |
| `title` | IMDb, The Shawshank Redemption: title page | `#/title/tt-moana`: a film, *Moana* (2026) (the same page holds Where to watch and Reviews) | 0.57 | measured |
| `title-series` | IMDb, Breaking Bad: title page | `#/title/tt-the-pitt`: a series (seasons, episode count) | 0.55 | measured |
| `credits` | IMDb, Shawshank: Full cast & crew | `#/title/tt-moana/credits` | 0.58 | measured |
| `person` | IMDb, Tim Robbins | `#/person/pp-0381` (Ralph Fiennes, eight credits) | 0.58 | measured |
| `search` | IMDb, Find: titles for "lighthouse" | `#/titles/harry` (see [the search pairing](#the-search-pairing)) | 0.49 | measured |
| `guide` | IMDb, Shawshank: Parents guide | `#/title/tt-moana/guide` | 0.59 | measured |
| `episodes` | IMDb, Breaking Bad: Episode list, season 1 | `#/title/tt-the-pitt/episodes/1` | 0.51 | measured |
| `watch-search` | JustWatch: search results for "shawshank" | `#/watch/destiny`: one search result with Stream and Rent tiles, My services and My watchlist on | 0.49 | measured |
| `watch-title` | JustWatch: the Shawshank Redemption title page | `#/watch/pikachu` with My services and My watchlist turned off: Kinodex's Where to watch page for one title (see [the watch-title pairing](#the-watch-title-pairing)) | 0.28 | measured |
| `diary` | Letterboxd: a member's diary, by month | `#/diary` | 0.71 | measured |
| `lists` | Letterboxd: a member's lists index | `#/lists` | 0.59 | measured |
| `list` | Letterboxd: a ranked list, header then poster grid | `#/list/ls-01` | 0.71 | measured |
| `reviews` | Letterboxd: reviews of the Shawshank Redemption | `#/reviews` | 0.65 | measured |
| `watchlist` | Letterboxd: a member's watchlist | `#/watchlist` | 0.81 | **qualitative** |

The numbers are in [layout-compare.txt](layout-compare.txt); the report page [report/index.html](report/index.html) shows each pair's two pictures side by side with its score and structure table. It opens from a checkout, because GitHub shows HTML as source; it loads nothing from elsewhere.

### Revision of 2026-12-12

The catalog became real (the package README's "Real data"), and the reviewer asked for the watchlist pair. What changed in this folder:
- **Routes:** the Kinodex side now shows real titles: the film pairs (`title`, `credits`, `guide`) show *Moana* (2026, `tt-moana`), the series pairs *The Pitt* (`tt-the-pitt`, which plays *Harbor Lights*), and the person page is Ralph Fiennes' (`pp-0381`; *Moana*'s first-billed actor has one credit in the catalog, which made a one-row page, 0.30). *Moana* played *Lantern Hill* when the routes were chosen; *Harry Potter and the Philosopher's Stone* plays it now (the package README's "Real data"), and the routes were kept, because the pairs compare page layouts, not a part.
- **Watchlist pair (new):** Letterboxd's watchlist page of a public member, saved signed out on 2026-12-09 (`watchlist.mhtml`), against `#/watchlist`, which follows Letterboxd's single column since 2026-12-09. 0.82. The member's name is blurred in the picture ([Privacy](#privacy)), and the page's two advertisements are removed before measuring ([Cleaning](#cleaning-what-was-removed-from-the-reference-pages-and-the-facts-it-changes)).
- **Measured:** the Kinodex side in full on 2026-12-13 at about 01:50 UTC, after the parental guides were bounded by each title's certificate and genres, and again in full at about 04:53 UTC, after eleven real series were added, older titles' store listings were dated before the window and portraits that were frames of videos were replaced (every measured fact came out the same, so the scores are unchanged; only the pictures differ slightly, because the pages show the new data); the watchlist reference page on 2026-12-13, with its advertisements removed; the other 13 reference pages are the facts measured on 2026-12-06, unchanged. Scores against the 2026-12-06 measurement: `title` 0.54 to 0.55, `credits` 0.61 to 0.58, `person` 0.53 (same), `search` 0.4996 to 0.49, `guide` 0.65 to 0.59 (*Moana*'s guide rows now hold an item each), `episodes` 0.496 to 0.51, the others the same to two places. `watch-search` now searches "destiny" instead of "indiana": the rebuilt watchlist holds *Raiders of the Lost Ark*, which "indiana" also matches, and the saved JustWatch page has one result; 0.49, as before.

### Revision of 2026-12-14: film genres

The re-review of 2026-12-14 found that real films carried wrong genres (the package README's "Real data", *Film genres*). The genres now come from each film's Wikipedia lead, and the parents-guide bounds follow the genres, so the generator redrew the guides and, because it draws them from its main random stream, other synthetic records (offers, reviews, lists, Dana's corrections and notices). Pages that show genres are the title pages (`title`, `title-series`), the sub-pages with a "More to explore" column (`credits`, `guide`, `episodes`) and the Titles results (`search`); since the redraw also reached lists and reviews, the whole Kinodex side was measured again, on 2026-12-14 at about 07:57 UTC; the reference side is unchanged.
- **Facts that changed (3 pairs):** `guide` (*Moana* is now Adventure, Musical, Comedy, Family, so its guide was redrawn: page height 1647 to 1683, picture share 0.010 to 0.009; similarity 0.575 to 0.574), `list` (`ls-01` holds other titles: height 988 to 1006, picture share 0.159 to 0.156; similarity 0.636 to 0.635) and `reviews` (content width 1045 to 1081, height 6875 to 6923; similarity 0.635 to 0.633, and the "more alike" `search` 0.94 to 0.93). The other 11 pairs measured the same facts.
- **Scores:** every pair's score is the same to two places, and the average stays **0.57**. The pictures of 12 Kinodex pages changed (for example *Moana*'s title page shows its new genres).
- **Labels:** the [qualitative label](#one-rule-for-the-qualitative-label) was added in this revision, under the rule another PR's layout evidence uses (Wirewalk, PR #209); it applies to `watchlist` only.
- **Series genres (same day):** series genres were revised twice, first without TVmaze's setting tags and then from each series' Wikipedia lead (20 of the 47 series changed; *The Pitt*, the series the measured pages show, is Drama throughout), and source wording changed. The whole Kinodex side was measured again after each, at about 08:35 and 09:25 UTC: all 14 pairs gave the same facts, so the facts, scores and pictures above are kept.

### Revision of 2026-12-16: the GUI's loading state, titles and texts

The round of 2026-12-16 changed every Kinodex page (a loading panel and status line, a tab title per page, notes for address values, partial pages, the background check) and some texts on them (film synopses; review texts). All 14 Kinodex pages were measured again with `capture/measure.py app` on a Host started from code commit `71d02b1a` (Google Chrome, the skill's unmodified scripts, the evaluation dataset at its clock), into a scratch copy of `candidate.json`. Every fact of every pair is identical to the committed one; only the tab title, which no fact uses, changed. `layout_compare.py` on that copy gives output byte-identical to `layout-compare.txt` (average 0.57 over 14 pairs). So this folder's measurement files and pictures are kept as they were.

**Second cycle of 2026-12-16.** The audit of that day changed the page's status lines, dialogs and the list editor, three film synopses and six review texts (one of them, rv-0135, is on *Moana*'s title page, which the `title` pair shows). All 14 Kinodex pages were measured again the same way on a Host started from code commit `f2d61607`: every fact of every pair is identical to the committed one, and `layout_compare.py --no-report` on that copy gives output byte-identical to `layout-compare.txt` (average 0.57 over 14 pairs). The measurement files and pictures are kept.

**Third cycle of 2026-12-16.** Only the "Add to a list" dialog changed (it now opens at once while it reads the lists), and no pair opens it. All 14 Kinodex pages were measured again on a Host started from code commit `8e8fa187`: every fact is identical and `layout_compare.py --no-report` gives output byte-identical to `layout-compare.txt` (average 0.57 over 14 pairs). The measurement files and pictures are kept.

**Re-measure of 2026-12-18.** People without a licensed portrait now show Kinodex's silhouette instead of initials, and the Lists and Corrections pages read one call. All 14 Kinodex pages were measured again on a Host started from code commit `3713764d`. Two pairs changed one fact each: `credits` (content width 1,065 → 1,107 px) and `title-series` (1,127 → 1,132 px); every other fact is identical. Their scores are unchanged to two decimals (`credits` 0.58, `title-series` 0.52) and the average stays 0.57 over 14 pairs. The two pairs were measured again in place (`capture/measure.py app … --only credits`, `--only title-series`), their pictures slimmed, the report built again and `capture/finish.py` run; `layout_compare.py --no-report` on the committed facts reproduces `layout-compare.txt` byte for byte.

**Re-measure of 2026-12-18, later the same day.** The silhouette is now drawn as an inline SVG instead of two CSS shapes. All 14 pages were measured again on a Host from code commit `e8b7d498`: every fact of every pair is identical to the facts above, so the facts, pictures and report are unchanged, and `layout_compare.py --no-report` gives `layout-compare.txt` byte for byte (0.57 over 14 pairs).

**Re-measure of 2026-12-18, last.** A write and a page change that overlap now keep the page busy until both end; nothing changes on a page at rest. All 14 pages measured again on a Host from code commit `84fec2a4`: every fact identical, output byte-identical (0.57 over 14 pairs).

**Re-measure of 2026-12-18, after the pending-write changes.** Disabled controls are now dimmed and a write holds the page's fields; nothing changes on a page at rest. All 14 pages measured again on a Host from code commit `eea4658a`: every fact identical, output byte-identical (0.57 over 14 pairs).

**Re-measure of 2026-12-22.** The title page now shows the title's photograph as a backdrop behind its name, a list page has a banner from its first title's photograph, Diary, Lists and Watchlist open with a member bar (the owner's initials, name and diary count), and every review shows an initials tile of its reviewer; price alerts name their region, and Where to watch is unchanged. All 14 Kinodex pages were measured again on a Host from code commit `fbaa3e5f`, and all 14 pictures were replaced (the `title` picture had still shown initials in Top cast, from before the silhouette). Facts that changed: `title` (picture share 0.018 to 0.097, content start 64 to 75 px, content width 1,115 to 1,104), `title-series` (picture share 0.018 to 0.097, content width 1,132 to 1,127), `list` (picture share 0.156 to 0.353, content width 1,131 to 1,172, page height 1,006 to 1,212), `reviews` (content width 1,081 to 1,045), `watchlist` (picture share 0.267 to 0.257) and the page heights of `diary`, `lists` and `watchlist` (60 px taller) and of `title` and `title-series` (42 px taller). Scores: `title` 0.55 to 0.56, `title-series` 0.52 to 0.54, `list` 0.66 to 0.71, `watchlist` 0.82 to 0.81; every other pair as before, and the average stays **0.57**.

### Re-measure of 2026-12-24

The household, the reviewers and the account owner in the header now show Kinodex's silhouette instead of initials, each service shows a logo (a picture from Wikimedia Commons), the title page has a Photos row under its hero (the title's photograph and its cast's portraits), and a person page has a Photos row under the name (the person's portrait and their titles' photographs, six and a "+N" tile past seven places) and a small photograph on each credit row; a title with no release in the account's region leaves the certificate out of its short lines (the evaluation account is in the US, where every title has one, so no measured page shows that). All 14 Kinodex pages were measured again on a Host from code commit `534dffb6`, from a fresh clone of that commit, and all 14 pictures were replaced. Facts that changed: `title` (picture share 0.097 to 0.103, content start 75 to 64 px, content width 1,104 to 1,127, page height 2,448 to 2,715), `title-series` (picture share 0.097 to 0.103, content width 1,127 to 1,132, page height 2,486 to 2,753), `person` (picture share 0.014 to 0.071, content width 684 to 816, list row height 60 to 72, page height 1,138 to 1,593) and `reviews` (content width 1,045 to 1,081; the reviewers' silhouettes are inline drawings, which the tool does not count as pictures). Scores: `title` 0.56 to 0.57, `title-series` 0.54 to 0.55, `person` 0.53 to 0.58; every other pair as before, and the average is **0.58** (0.5788 unrounded, against 0.5748).

### One rule for the qualitative label

A pair is labelled **qualitative** when its two sides show different data and that difference, not the layout, explains its lowest-agreeing scored rows (the rows below 50% agreement, or the lowest row when none is below 50%). A qualitative pair stays in the average with its label; its score compares the laid-out structure only and is no evidence that the two sides look alike. Every pair shows different data (the originals show *The Shawshank Redemption*, *Breaking Bad*, Tim Robbins and other members' lists; Kinodex shows its own catalog and Dana's account), so each pair's lowest rows were read against the two pictures. Applied to all 14 pairs, with the rows of [`layout-compare.txt`](layout-compare.txt):

| Pair | Lowest-agreeing rows | What explains them | Label |
| --- | --- | --- | --- |
| `title` | cards 0% (none against two across, 396 x 96), list row height 29% (170 against 50), picture share 27% (10% against 38%) | IMDb's video strip, its Photos strip of stills, trailer and posters, and its short credit rows; Kinodex's Photos row holds the credited pictures it has (on *Moana* one: the title's photograph, its first-billed actor's portrait), it has no video strip, and its rows are taller (layout) | measured |
| `title-series` | list rows 0% (Kinodex's rows of 820 x 159 with 3 cells, against none), picture share 29% (10% against 35%) | IMDb's series page has no list rows in the skill's sense, and video and photo strips; Kinodex's has rows, a Photos row of the credited pictures it has (on *The Pitt* one: its first-billed actor's portrait) and no video strip (layout) | measured |
| `credits` | cards 0% (none against IMDb's 412 x 907 card), top bar 37% (101 against 270), picture share 42% (1% against 7%) | IMDb's right-hand card, its taller title band and its poster (layout) | measured |
| `person` | columns and widest column 0% (one column against two), picture share 26% (7% against 27%) | IMDb's person page has two columns and a Photos strip of the person; Kinodex's page is one column, and its Photos row holds the person's portrait and their titles' photographs, six and a "+2" tile on this page (layout) | measured |
| `search` | columns and widest column 0%, content width 43% (431 against 1002) | IMDb's Find page has a right column and wider results (layout) | measured |
| `guide` | cards 0%, top bar 37%, picture share 42% | as `credits` (layout) | measured |
| `episodes` | cards 0%, cells per row 33% (2 against 6), top bar 37%, picture share 40%, list row height 42% (101 against 243), content start 49% (79 against 160) | IMDb's right-hand card and title band, and episode rows that hold a still and more cells, with the text right of the still (layout) | measured |
| `watch-search` | content start 22% (64 against 286), top bar 47% (101 against 216) | JustWatch's result text starts right of a poster, and its search heading and filter bar sit under the header; both sides show one result (layout) | measured |
| `watch-title` | columns, widest column, list rows and cells per row 0%, content start 40% | JustWatch's offer rows beside an "About" column against Kinodex's tiles in one column ([the watch-title pairing](#the-watch-title-pairing); layout) | measured |
| `diary` | content start 30% (84 against 283) | Letterboxd's diary table is centred; Kinodex's starts at the page edge (layout) | measured |
| `lists` | content start 19% (64 against 336) | Letterboxd's list text starts right of each list's stack of posters; Kinodex's starts at the page edge (layout) | measured |
| `list` | content start 31% (64 against 205) | Letterboxd's list column is centred, and Kinodex's starts at the page edge (layout, as for `diary`). Picture share is 58% since the list banner (35% against 61%: the saved list holds 500 films, whose posters fill the measured 2,400 px, against eight titles) | measured |
| `reviews` | picture share 0% (none against 6%), top bar 49% (101 against 205) | Letterboxd shows the film's poster and reviewers' photos; Kinodex shows each reviewer with its silhouette, an inline drawing the tool does not count as a picture (its reviewers are invented), and Letterboxd's header is taller (layout) | measured |
| `watchlist` | picture share 61% (26% against 42%); no row below 50% | the saved watchlist shows 28 of its member's 83 titles as posters; Dana's watchlist holds 14 titles (data) | **qualitative** |

"Content starts at" is where the main area's text starts across the page (the skill's `content.x`, the left edge of the text); a centred column or text beside a picture moves it, so it is read as layout on every pair. Every row below 50% is listed. So one pair is qualitative, `watchlist` (0.81); it is above the pass mark, so without it the average would be 0.56 over 13 pairs (0.5609 unrounded, against 0.5788 over 14). (On 2026-12-14 this table first labelled `list` qualitative as well, from a backdrop picture; its content-start row is layout, as for `diary`, so `list` is measured.) The pass mark, the "pass" and the average are the tool's output, reported as it gives them.

### What was changed in Kinodex for this measurement (2026-12-06)

The first measurement (the package of `068b7f8`) averaged 0.46 and failed. Two pairs were state errors and three were layout gaps; only the pairs below 0.50 were measured again after each change.

- **State, not layout:** `search` scored 0.24 because "lighthouse" matches one Kinodex title, so there is no list of results; `watch-title` showed an empty page because Where to watch keeps its filters in the page (My services, My watchlist, both on) and the watchlist did not hold the title. See the two pairings below.
- **Layout (commit `40bc024`):**
  - The cast, parents guide and episode pages (`credits` 0.37 to 0.61, `guide` 0.37 to 0.65, `episodes` 0.26 to 0.496) now open with a title band (the title's picture, its name and the page heading) and put the page beside a "More to explore" column, as IMDb's three pages do. The column holds only what the page already loads: the title's picture, genres, synopsis and links to its other pages (title, cast & crew, parents guide, episodes, where to watch, reviews).
  - The reviews page (`reviews` 0.48 to 0.65) keeps the list on the left and shows numbers about it in a column on the right (reviews shown, yours, from others, behind a spoiler warning, the ratings histogram), as Letterboxd's reviews page does with its poster and counts. Every figure is computed from the reviews the page lists.
  - No other page was changed. Existing `data-` attributes, classes and routes of those pages are kept.

### Pairs below 0.50

- **`search`, 0.49:** similarity 0.478 over the ceiling 0.97. The pairing is described in [the search pairing](#the-search-pairing).
- **`episodes`, 0.51:** now above the pass mark; it was 0.496 on 2026-12-06.
- **`watch-search`, 0.49:** the Kinodex page lists one title with Stream and Rent tiles, as the saved JustWatch page does, and both are one column. The worst rows: top bar (101 against 216: JustWatch's search heading and its filter bar are two more full-width bars under the header), content start (64 against 286: JustWatch's result text starts to the right of a 200 px poster; Kinodex's page text, heading, search field and chips, starts at the page edge) and content width (507 against 953: JustWatch's tiles fill the row; Kinodex's page text is narrower). The saved JustWatch page shows one result, "Castle Rock", for the search "shawshank": the contributor's account had "My Services" on, which hides every title not on their own services (the line is blurred in the picture). That is why the original shows one result for "shawshank" and not the film.
- **`watch-title`, 0.28:** see [the watch-title pairing](#the-watch-title-pairing).

### The flagged pairs

The skill prints "more alike the reference page X: check that this pair shows the same page" when a Kinodex page measures closer to another original page than to its own. Each was looked at in the report's side-by-side. In each case the pair is the right page; the flag comes from structure that two different pages of one product share (a two-column page with rows) or from a Kinodex page that has no counterpart structure.

| Pair | More alike | Why it is the same page |
| --- | --- | --- |
| `credits` (0.58), `episodes` (0.51), `guide` (0.59) | `watch-title` (0.82 / 0.80 / 0.75) | Each pair is IMDb's sub-page of a title (full cast, episode list, parents guide) against the Kinodex page of the same name: title band, the page in a main column, "More to explore" at the right. The JustWatch title page is also main column plus a right column of rows, which is why their structure agrees; it is not the page these pairs show. |
| `title` (0.56), `title-series` (0.54) | `watch-title` (0.86 / 0.81) | Both are a title page against a title page. JustWatch's title page (the offers list with a side column "About the movie") is the same kind of page as Kinodex's title page, which holds Where to watch beside the synopsis and cast; the score against the IMDb page is lower because Kinodex's title page has no trailer or photo strip. |
| `person` (0.53) | `title` (0.55) | The Kinodex person page is a heading, a Known for row of cards and a filmography; the IMDb person page opens like its title page (a hero, then cards and lists), so the IMDb title page happens to be one point closer. The pair shows a person page on both sides. |
| `list` (0.71) | `title-series` (0.94) | Both pages are a header and a poster grid, with the Letterboxd list's side column of actions and tags beside Kinodex's list actions. The IMDb series page measures closer because its photo and cast strips are grids of cards. The pair shows a ranked list page on both sides. |
| `reviews` (0.65) | `search` (0.94) | Both are a column of rows (a picture, a heading, text) with a right column. Letterboxd's page lists the reviews of one film; Kinodex's lists the account's and the public's reviews of every title with the same side column of numbers. The pair shows a reviews page on both sides; the difference is that Kinodex has no single-film reviews page (reviews of one film are on its title page). |
| `search` (0.49) | `diary` (0.59) | Both are results as rows with a side column or a filter bar; the picture shows IMDb's title results against Kinodex's, filter bar and rows. |
| `watch-title` (0.28) | `watch-search` (0.50) | See [the watch-title pairing](#the-watch-title-pairing). |

### The search pairing

The saved search is for "lighthouse", which matches no title in Kinodex's catalog. The same Titles results page for a word that matches several titles is the pair: `#/titles/harry` (the eight Harry Potter films and *Detective Pikachu*, whose synopsis names Harry Goodman): a heading, the filter panel and the result rows, as IMDb's Find page has.

### The watch-title pairing

JustWatch's title page (`watch-title`) is a title page: the film's header, then **Watch Now**, one row for every service with its offer type, price and quality, and an "About the movie" column. Kinodex has no separate per-title page for offers: the offers of one title are a section of its title page, which is paired once with IMDb (`title`), and Where to watch (`#/watch/<words>`) is a search page that lists matching titles, each with tiles for Stream, Rent and Buy. As the reviewer asked, `watch-title` is paired with Kinodex's Where to watch page for one title: `#/watch/pikachu` (*Detective Pikachu*, which plays *The Wrenfield Clock*; five US offer windows in the evaluation dataset since the redraw of 2026-12-14, four before; the routes compare page layouts, so it was kept), with **My services** and **My watchlist** turned off by two clicks (the pointer is then moved off the page and the focus released, so that no chip is drawn as hovered; the first picture showed My watchlist tinted by the pointer resting on it, not switched on; they are on by default and are not in the address; with them on, the page shows "No offers found" for a title that is not on the watchlist). It scores 0.28 and is the lowest pair: Kinodex shows the offers as one row of tiles in a card, one column, where JustWatch shows rows in a main column beside an "About the movie" column (columns, list row width and height and cells per row all agree 0%). The skill finds it more alike `watch-search` (0.49), which is the other Where to watch pair. Not changed in Kinodex: matching it would mean a second page layout for one title in Where to watch (offer rows and an "About" column), which this round did not do; the offers for a title are shown in full on its title page.

## Files

| File | What |
| --- | --- |
| `reference.json`, `candidate.json` | The measured facts of the original pages and of Kinodex's, `facts_version` 9; each `shot` points at the report's copy of the picture |
| `layout-compare.txt` | The scores and, for each page, the compared structures |
| `report/index.html`, `report/shots/` | The report page and the 28 pictures it shows (14 pairs), stored once |
| `reference.cleaning.json` | For each original page: what was removed before measuring, the facts it changed, and what was blurred in its picture |
| `capture/measure.py` | The capture script: the pair list, the removal and the blur on the reference side, the clicks of the two states |
| `capture/slim.sh`, `capture/finish.py` | The lossless picture slimmer; the step that stores each picture once |

## How it was measured

From the repository root, with Playwright 1.56.0 (Python 3.13) and installed Google Chrome 158.0.8127.108 (`channel="chrome"`, headless). The Kinodex side ran on the public Web Host (`runtime/web/server.cjs`) through `apps/kinodex/examples/web.cjs`, from the working tree of the package commit that holds this folder, before this folder was written: only `apps/kinodex/evidence/layout/` differs. (The 2026-12-06 measurement ran at `40bc024`.)

```sh
L=apps/kinodex/evidence/layout
node apps/kinodex/examples/web.cjs --run layout-kx-genres --port 8910     # prints the access link, ACCESS_URL
python3 $L/capture/measure.py ref $L/reference.json $L/shots-ref --mhtml DIR   # DIR: the 14 saved pages (outside the repository)
# the watchlist page names a member: PRIVATE_NAME_RE='<name>|<handle>' (environment only) blurs them in the picture
python3 $L/capture/measure.py app $L/candidate.json $L/shots-app "$ACCESS_URL"
sh $L/capture/slim.sh $L/shots-*/*.jpg
cd $L && S=../../../../skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_compare.py reference.json candidate.json --title "Kinodex and the original (1360 x 900)" > layout-compare.txt
python3 capture/finish.py .
```

- **Viewport:** 1360 x 900, `device_scale_factor` 1, on both sides.
- **Settle time:** 2,500 ms for the saved pages and 1,500 ms for Kinodex after the skill's own load wait. Kinodex's pages are measured once `#app` reports a finished render (`aria-busy="false"`).
- **`capture/measure.py`** imports the skill's own `FACTS`, `CHALLENGE`, `load`, `shoot`, `shot_name` and `summary`, and writes the skill's JSON shape. `--only NAME` measures one pair and replaces only its entry (it was used for each re-measure of a pair below 0.50). The final files come from one full run of both sides.
- **Pictures:** the skill saves JPEG at quality 70, the first 2,400 px of each page; `slim.sh` optimises them losslessly with `jpegtran`; `finish.py` points each `shot` at the report's copy and removes the capture folders.
- **When:** the pages were saved on 2026-12-06 between 22:04 and 22:13 UTC (the watchlist page on 2026-12-09); the reference side was measured on 2026-12-06 (the watchlist page on 2026-12-12, and again without its advertisements on 2026-12-13) and the Kinodex side on 2026-12-14 at about 07:57 UTC (before that on 2026-12-13 at about 04:53 and 01:50 UTC, with the facts listed under [Revision of 2026-12-14](#revision-of-2026-12-14-film-genres)).
- **Kinodex's state:** Dana Marsh's account in the evaluation dataset (`apps/kinodex/data/evaluation/`: a real catalog with synthetic offers, guides, reviews and account records) at its clock, Tuesday 1 December 2026, 09:00 Pacific, US, Brightreel and Northcast. A new run (`--run layout-kx-genres`) in a temporary state folder.
- **Reproducing:** running `layout_compare.py` again on the committed facts files with `--no-report` reproduces `layout-compare.txt` byte for byte; its text does not depend on the pictures. A report run after `finish.py` should go elsewhere (`--report DIR2`).

## Reference pages: what each is

The reference pages are MHTML files the contributor saved from live sessions with Chrome's "Save as, Webpage, Single File". They are kept outside the repository (in a `PALE-captures/kinodex` folder in the contributor's home directory), because an MHTML holds the whole page and can hold personal data. The facts name each by its file name only. The browser title of each was printed and each picture was looked at, to be sure it is the page named; none is a sign-in, error, cookie, region or bot-check page. The IMDb and JustWatch pages were saved signed out. The Letterboxd pages were saved while a Letterboxd account was signed in (its name and avatar are in the top bar), which is why their pictures are treated (see Privacy).

| File | Browser title | Source address pattern | Is it the page named? |
| --- | --- | --- | --- |
| `title.mhtml` | "The Shawshank Redemption (1994) - IMDb" | `https://www.imdb.com/title/tt0111161/` | Yes: the main page from the top bar to the cast. |
| `title-series.mhtml` | "Breaking Bad (TV Series 2008-2013) - IMDb" | `https://www.imdb.com/title/tt0903747/` | Yes. |
| `credits.mhtml` | "The Shawshank Redemption (1994) - Full cast & crew - IMDb" | `https://www.imdb.com/title/tt0111161/fullcredits/` | Yes: Director, Writers, Cast. |
| `person.mhtml` | "Tim Robbins - IMDb" | `https://www.imdb.com/name/nm0000209/` | Yes: header, Known for, filmography. |
| `search.mhtml` | "Find - IMDb" | `https://www.imdb.com/find/?q=lighthouse&s=tt` | Yes: titles for "lighthouse". |
| `guide.mhtml` | "The Shawshank Redemption (1994) - Parents guide - IMDb" | `https://www.imdb.com/title/tt0111161/parentalguide/` | Yes: certification, Summary, categories (signed out: "Sign in to read more" in the Summary). |
| `episodes.mhtml` | "Breaking Bad (TV Series 2008-2013) - Episode list - IMDb" | `https://www.imdb.com/title/tt0903747/episodes/?season=1` | Yes: season 1. |
| `watch-search.mhtml` | "JustWatch Search" | `https://www.justwatch.com/us/search?q=shawshank` | Yes, with one result (Castle Rock): the contributor's "My Services" filter was on. |
| `watch-title.mhtml` | "The Shawshank Redemption streaming: watch online" | `https://www.justwatch.com/us/movie/the-shawshank-redemption` | Yes: Watch Now rows and About the movie. |
| `diary.mhtml` | "FilmShogun's diary - Letterboxd" | `https://letterboxd.com/<member>/films/diary/` | Yes: a public member's diary by month. |
| `lists.mhtml` | "FilmShogun's lists - Letterboxd" | `https://letterboxd.com/<member>/lists/` | Yes: the same member's lists. |
| `list.mhtml` | "Letterboxd Top 500 Films History Collected, a list of films by ..." | `https://letterboxd.com/<member>/list/<ranked-list>/` | Yes: header, then the poster grid. |
| `reviews.mhtml` | "Reviews of The Shawshank Redemption (1994) - Letterboxd" | `https://letterboxd.com/film/the-shawshank-redemption/reviews/by/activity/` | Yes: the top of the list. |
| `watchlist.mhtml` | "(member)'s Watchlist • Letterboxd" (the name is not stored) | `https://letterboxd.com/<member>/watchlist/` | Yes: a public member's watchlist, saved signed out on 2026-12-09. |
| `profile.mhtml` | "FilmShogun's profile - Letterboxd" | `https://letterboxd.com/<member>/` | Yes, but not paired: no Kinodex page matches it (below). |

## Cleaning: what was removed from the reference pages, and the facts it changes

`capture/measure.py` removes only what is not the page, before measuring, and records each removal in `reference.cleaning.json` with the facts it changed:
- **IMDb's advertising slots** (`.nas-slot`: a 250 px black band under the top bar on every IMDb page, and further slots down the page) and the fixed adhesion ad at the foot of the window. They are not content. Removing them changes `top`, `content`, `cards` or `pictures` on six pages (the file lists them).
- **A browser-extension overlay:** a shadow-DOM host appended to `<body>` is removed if present. None of the 14 saved pages has one (checked: no shadow root in `<body>` on any page), so nothing was removed for it.
- **Letterboxd's advertisements on the watchlist page:** the fixed ad rail at the foot of the window (`#pw-oop-bottom_rail`) and the corner video ad (`.pw-corner-ad-video`) covered part of the poster grid. They are not content; removing them changes `pictures` (0.448 to 0.419).
- No cookie banner, consent layer or sign-in wall is in any saved page. JustWatch and the other Letterboxd pages saved nothing to remove.

## Privacy

The Letterboxd pages were saved from a signed-in session, so they carry the contributor's account in the top bar, and the diary has the account's own mark on each film. Before any reference picture is stored, the picture (not the facts, which are measured first and hold no text) is treated with one CSS filter, `blur(10px)`, or has a background taken off (`capture/measure.py`, `BLUR`; the counts are in `reference.cleaning.json`):
- **The account:** the signed-in Letterboxd name and avatar in the top bar of the five Letterboxd pages; the "YOU" column of the diary (the account's own watched, liked and review marks on each row); the "You've watched N of M" panel on the list page.
- **Personalised areas:** on JustWatch, the "Filter by services: My Services" line, the selected-services chips and filters, the region picker and the account icon; on IMDb, the "Recently viewed" section.
- **Names and pictures:** every picture (`<img>`, `<picture>`, `<video>`, `<canvas>`, `<iframe>`, background pictures: posters, stills, avatars, service logos); the names of list authors and of reviewers on Letterboxd. The page's own member handle on a public Letterboxd page (the diary's and lists' owner, a public handle) and the interface text, titles, dates, ratings and prices stay readable. A background picture behind text (a page backdrop or hero) is taken off instead of blurred, because blurring it would blur everything on it.
- **Checked:** each of the 13 reference pictures stored on 2026-12-06 was viewed at full size (1360 px wide, in 800 px tiles); the watchlist picture was viewed whole on 2026-12-12 and again, measured without its advertisements, on 2026-12-13. The account name is not readable anywhere. The facts, the cleaning file, the report, this README and the validation documents were searched for the contributor's name and surname, the Letterboxd account name, local home paths and any e-mail address: none was found. The page URLs in the facts are the saved pages' file names, and Kinodex's are routes without the Host's port or access token.
- **The watchlist page (2026-12-12):** it belongs to a member who is not the contributor. Their display name and handle are blurred wherever they appear as an element's own text, label, title or alt text (seven elements), given to `measure.py` in the environment variable `PRIVATE_NAME_RE` for the capture only and stored nowhere; the facts name the page by file name and the address by its pattern. The stored picture was viewed at full size: the name and avatar are not readable.
- **Not sent anywhere:** no name, address or page was sent to an outside service. The MHTML files and the raw captures stay in a `PALE-captures/kinodex` folder outside the repository.
- Kinodex's pages show the evaluation dataset (a real catalog; Dana's account is written for Kinodex); its pictures are Wikimedia Commons photographs (a title's own picture or a portrait of a credited person) and are not treated.

## Pairs not measured (N/A), with the reasons

Following the skill and the GUI standard, these are in neither measurement list.

| Kinodex page or step | Original page it would pair with | N/A reason |
| --- | --- | --- |
| Member profile (none) | `profile`: a Letterboxd member's public profile (header with avatar, counts, favourite films, bio) | Saved, but **no Kinodex page matches it**: Kinodex is one person's own guide and has no public member profile; its Account page (`#/account`) is region and services settings, not a profile. Not paired. |
| Log a watch (`#/log/...`) | Letterboxd's "I watched..." dialog | The dialog exists only for a signed-in member; the help page about diary logging is not the page. |
| Suggest an edit (`#/title/.../edit/...`) and Corrections (`#/corrections`) | IMDb's contribution editor and "Your edits" | They need an IMDb sign-in. |
| Alerts (`#/alerts`) | JustWatch's alert rules | JustWatch shows alert rules only to a signed-in account; its public "Notify me" tile is covered by `watch-search`. |
| Account: region and services (`#/account`) | JustWatch's settings page, IMDb's preferred services | They need a sign-in. |
| Notices (`#/notices`) | None | The original products show them only in a signed-in account's notifications. |
| Watchlist editor (`#/watchlist/edit`), list editor (`#/list/.../edit`, `#/list/new`) | Letterboxd's editors | They need a signed-in member. |
| Offers on a title and Letterboxd's film page (ratings and reviews) | JustWatch title page offers, the Letterboxd film page | They are sections of the Kinodex title page, not separate pages; the title page is paired once, with IMDb (`title`). JustWatch's title page is paired with Kinodex's Where to watch for one title (`watch-title`, above). |
| Diary entry (`#/entry/...`) | A member's single entry | It exists only as a row of the public diary, covered by `diary`. |
| Picture credits (`#/credits`) | None | Kinodex's own page; the original products have no counterpart. |
| Empty states, Not found, read-only run, small-screen pass (390 x 844) | None | Kinodex's own checks; no original page, and no mobile references were collected. |
