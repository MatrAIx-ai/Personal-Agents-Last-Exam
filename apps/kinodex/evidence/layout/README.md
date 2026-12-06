# Kinodex and IMDb, JustWatch and Letterboxd: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill, for part 3 of the reviewer's request on PR #226 (the GUI standard, `docs/gui-standard.md`). The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` (the checkout's `main` base, `a4bce02`). It compares Kinodex's web pages with the original products' pages (IMDb, JustWatch and Letterboxd, saved by the contributor from live sessions).
- **How it measures:** both sides are opened in a real browser at the same viewport, and the structure the browser laid out is compared: top bar, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review; it is not App acceptance.

**Status: complete.** All 13 expected pairs are scored, at 1360 x 900 on both sides. Every other original page or Kinodex page is N/A, with its reason in [Pairs not measured](#pairs-not-measured-na-with-the-reasons).

## Result

**Desktop, 1360 x 900: a pass.** Average **0.56** over 13 pairs against the pass mark of 0.50 (`complete: true`). Nine pairs are at or above 0.50, by the unrounded score. Four are below: `search` 0.4996 (similarity 0.485 over the ceiling 0.97), `episodes` 0.4958, `watch-search` 0.49 and `watch-title` 0.28. `search` and `episodes` both print as 0.50 after rounding, but neither reaches 0.50 (`episodes` is 0.496; the report marks it with a footnote).

| Pair | Original page (as saved) | Kinodex route and state | Score |
| --- | --- | --- | ---: |
| `title` | IMDb, The Shawshank Redemption: title page | `#/title/tt-lantern-hill`: a film (the same page holds Where to watch and Reviews) | 0.54 |
| `title-series` | IMDb, Breaking Bad: title page | `#/title/tt-harbor-lights`: a series (seasons, episode count) | 0.52 |
| `credits` | IMDb, Shawshank: Full cast & crew | `#/title/tt-lantern-hill/credits` | 0.61 |
| `person` | IMDb, Tim Robbins | `#/person/pp-0019` | 0.53 |
| `search` | IMDb, Find: titles for "lighthouse" | `#/titles/light` (see [the search pairing](#the-search-pairing)) | 0.4996 (prints 0.50) |
| `guide` | IMDb, Shawshank: Parents guide | `#/title/tt-lantern-hill/guide` | 0.65 |
| `episodes` | IMDb, Breaking Bad: Episode list, season 1 | `#/title/tt-harbor-lights/episodes/1` | 0.496 (prints 0.50) |
| `watch-search` | JustWatch: search results for "shawshank" | `#/watch/copper`: one search result with Stream, Rent and Buy tiles, My services and My watchlist on | 0.49 |
| `watch-title` | JustWatch: the Shawshank Redemption title page | `#/watch/tidewater` with My services and My watchlist turned off: Kinodex's Where to watch page for one title (see [the watch-title pairing](#the-watch-title-pairing)) | 0.28 |
| `diary` | Letterboxd: a member's diary, by month | `#/diary` | 0.71 |
| `lists` | Letterboxd: a member's lists index | `#/lists` | 0.59 |
| `list` | Letterboxd: a ranked list, header then poster grid | `#/list/ls-01` | 0.66 |
| `reviews` | Letterboxd: reviews of the Shawshank Redemption | `#/reviews` | 0.65 |

The numbers are in [layout-compare.txt](layout-compare.txt); the report page [report/index.html](report/index.html) shows each pair's two pictures side by side with its score and structure table. It opens from a checkout, because GitHub shows HTML as source; it loads nothing from elsewhere.

### What was changed in Kinodex for this measurement

The first measurement (the package of `068b7f8`) averaged 0.46 and failed. Two pairs were state errors and three were layout gaps; only the pairs below 0.50 were measured again after each change.

- **State, not layout:** `search` scored 0.24 because "lighthouse" matches one Kinodex title, so there is no list of results; `watch-title` showed an empty page because Where to watch keeps its filters in the page (My services, My watchlist, both on) and the watchlist did not hold the title. See the two pairings below.
- **Layout (commit `40bc024`):**
  - The cast, parents guide and episode pages (`credits` 0.37 to 0.61, `guide` 0.37 to 0.65, `episodes` 0.26 to 0.496) now open with a title band (the title's picture, its name and the page heading) and put the page beside a "More to explore" column, as IMDb's three pages do. The column holds only what the page already loads: the title's picture, genres, synopsis and links to its other pages (title, cast & crew, parents guide, episodes, where to watch, reviews).
  - The reviews page (`reviews` 0.48 to 0.65) keeps the list on the left and shows numbers about it in a column on the right (reviews shown, yours, from others, behind a spoiler warning, the ratings histogram), as Letterboxd's reviews page does with its poster and counts. Every figure is computed from the reviews the page lists.
  - No other page was changed. Existing `data-` attributes, classes and routes of those pages are kept.

### Pairs below 0.50

- **`search`, 0.4996:** prints 0.50 after rounding but is below the pass mark by 0.0004 (similarity 0.485 over the ceiling 0.97). The pairing is described in [the search pairing](#the-search-pairing).
- **`episodes`, 0.496:** two columns on both sides (100%), widest column 816 against 856, list row width 778 against 808. What is left: the top bar (101 against 270: IMDb's dark title band touches its header, Kinodex's status line sits between header and band, so the skill counts the header only), the list row height (101 against 243: IMDb's rows hold a picture, a synopsis of three lines, a rating and two links; Kinodex's six rows hold a one-line synopsis or the "hidden to avoid spoilers" line, because Kinodex hides the synopses after the last episode a person watched) and cells per row (2 against 6). Not changed further: making a row taller or adding cells to match would be padding, not a better page.
- **`watch-search`, 0.49:** the Kinodex page lists one title with Stream, Rent and Buy tiles, as the saved JustWatch page does, and both are one column. The worst rows: top bar (101 against 216: JustWatch's search heading and its filter bar are two more full-width bars under the header), content start (64 against 286: JustWatch's result text starts to the right of a 200 px poster; Kinodex's page text, heading, search field and chips, starts at the page edge) and content width (507 against 953: JustWatch's tiles fill the row; Kinodex's page text is narrower). The saved JustWatch page shows one result, "Castle Rock", for the search "shawshank": the contributor's account had "My Services" on, which hides every title not on their own services (the line is blurred in the picture). That is why the original shows one result for "shawshank" and not the film.
- **`watch-title`, 0.28:** see [the watch-title pairing](#the-watch-title-pairing).

### The flagged pairs

The skill prints "more alike the reference page X: check that this pair shows the same page" when a Kinodex page measures closer to another original page than to its own. Each was looked at in the report's side-by-side. In each case the pair is the right page; the flag comes from structure that two different pages of one product share (a two-column page with rows) or from a Kinodex page that has no counterpart structure.

| Pair | More alike | Why it is the same page |
| --- | --- | --- |
| `credits` (0.61), `episodes` (0.496), `guide` (0.65) | `watch-title` (0.78 / 0.78 / 0.75) | Each pair is IMDb's sub-page of a title (full cast, episode list, parents guide) against the Kinodex page of the same name: title band, the page in a main column, "More to explore" at the right. The JustWatch title page is also main column plus a right column of rows, which is why their structure agrees; it is not the page these pairs show. |
| `title` (0.54), `title-series` (0.52) | `watch-title` (0.79 / 0.77) | Both are a title page against a title page. JustWatch's title page (the offers list with a side column "About the movie") is the same kind of page as Kinodex's title page, which holds Where to watch beside the synopsis and cast; the score against the IMDb page is lower because Kinodex's title page has no trailer or photo strip. |
| `person` (0.53) | `title` (0.54) | The Kinodex person page is a heading, a Known for row of cards and a filmography; the IMDb person page opens like its title page (a hero, then cards and lists), so the IMDb title page happens to be one point closer. The pair shows a person page on both sides. |
| `list` (0.66) | `title-series` (0.84) | Both pages are a header and a poster grid, with the Letterboxd list's side column of actions and tags beside Kinodex's list actions. The IMDb series page measures closer because its photo and cast strips are grids of cards. The pair shows a ranked list page on both sides. |
| `reviews` (0.65) | `search` (0.94) | Both are a column of rows (a picture, a heading, text) with a right column. Letterboxd's page lists the reviews of one film; Kinodex's lists the account's and the public's reviews of every title with the same side column of numbers. The pair shows a reviews page on both sides; the difference is that Kinodex has no single-film reviews page (reviews of one film are on its title page). |
| `search` (0.4996) | `diary` (0.63) | Both are results as rows with a side column or a filter bar; the picture shows IMDb's title results against Kinodex's, filter bar and rows. |
| `watch-title` (0.28) | `watch-search` (0.49) | See [the watch-title pairing](#the-watch-title-pairing). |

### The search pairing

The saved search is for "lighthouse". Kinodex's catalog is fictional and holds one title with that word ("Harbor Lights" matches by synopsis), so `#/titles/lighthouse` shows a heading, a filter panel and one row: there is no list to compare (measured first: 0.24). The same Titles results page for a word that matches several titles is the pair: `#/titles/light` (Borrowed Light, Harbor Lights, Northern Lights Café). It is the same page, a title search with filters and rows, and the picture shows it.

### The watch-title pairing

JustWatch's title page (`watch-title`) is a title page: the film's header, then **Watch Now**, one row for every service with its offer type, price and quality, and an "About the movie" column. Kinodex has no separate per-title page for offers: the offers of one title are a section of its title page, which is paired once with IMDb (`title`), and Where to watch (`#/watch/<words>`) is a search page that lists matching titles, each with tiles for Stream, Rent and Buy. As the reviewer asked, `watch-title` is paired with Kinodex's Where to watch page for one title: `#/watch/tidewater` (Tidewater, one of the two films with the most US offers in the dataset, nine windows), with **My services** and **My watchlist** turned off by two clicks (the pointer is then moved off the page and the focus released, so that no chip is drawn as hovered; the first picture showed My watchlist tinted by the pointer resting on it, not switched on; they are on by default and are not in the address; with them on, the page shows "No offers found" for a title that is not on the watchlist). It scores 0.28 and is the lowest pair: Kinodex shows the offers as one row of tiles in a card, one column, where JustWatch shows rows in a main column beside an "About the movie" column (columns, list row width and height and cells per row all agree 0%). The skill finds it more alike `watch-search` (0.49), which is the other Where to watch pair. Not changed in Kinodex: matching it would mean a second page layout for one title in Where to watch (offer rows and an "About" column), which this round did not do; the offers for a title are shown in full on its title page.

## Files

| File | What |
| --- | --- |
| `reference.json`, `candidate.json` | The measured facts of the original pages and of Kinodex's, `facts_version` 9; each `shot` points at the report's copy of the picture |
| `layout-compare.txt` | The scores and, for each page, the compared structures |
| `report/index.html`, `report/shots/` | The report page and the 26 pictures it shows (13 pairs), stored once |
| `reference.cleaning.json` | For each original page: what was removed before measuring, the facts it changed, and what was blurred in its picture |
| `capture/measure.py` | The capture script: the pair list, the removal and the blur on the reference side, the clicks of the two states |
| `capture/slim.sh`, `capture/finish.py` | The lossless picture slimmer; the step that stores each picture once |

## How it was measured

From the repository root, with Playwright 1.56.0 (Python 3.13) and installed Google Chrome 158.0.8127.108 (`channel="chrome"`, headless). The Kinodex side ran on the public Web Host (`runtime/web/server.cjs`) through `apps/kinodex/examples/web.cjs`, at the package commit `40bc024fbdf29b4e7106d7a852914024f659cd91` (the GUI revision of this round). Only `apps/kinodex/evidence/` and `docs/validation/` differ between that commit and the one that holds this folder.

```sh
L=apps/kinodex/evidence/layout
node apps/kinodex/examples/web.cjs --run layout-kx --port 8830      # prints the access link, ACCESS_URL
python3 $L/capture/measure.py ref $L/reference.json $L/shots-ref --mhtml DIR   # DIR: the 13 saved pages (outside the repository)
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
- **When:** the pages were saved on 2026-12-06 between 22:04 and 22:13 UTC; both sides were measured on 2026-12-06 at about 22:40 UTC. Afterwards only `watch-title` on the Kinodex side was measured again (at about 22:58 UTC, `--only watch-title`) after the pointer fix in `capture/measure.py`: its facts and every score are unchanged, only its picture changed. The other 12 Kinodex pairs and all reference pages were not measured again.
- **Kinodex's state:** Dana Marsh's account in the evaluation dataset (`apps/kinodex/data/evaluation/`, fully synthetic) at its clock, Tuesday 1 December 2026, 09:00 Pacific, US, Brightreel and Northcast. A new run (`--run layout-kx`) in a temporary state folder.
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
| `profile.mhtml` | "FilmShogun's profile - Letterboxd" | `https://letterboxd.com/<member>/` | Yes, but not paired: no Kinodex page matches it (below). |

## Cleaning: what was removed from the reference pages, and the facts it changes

`capture/measure.py` removes only what is not the page, before measuring, and records each removal in `reference.cleaning.json` with the facts it changed:
- **IMDb's advertising slots** (`.nas-slot`: a 250 px black band under the top bar on every IMDb page, and further slots down the page) and the fixed adhesion ad at the foot of the window. They are not content. Removing them changes `top`, `content`, `cards` or `pictures` on six pages (the file lists them).
- **A browser-extension overlay:** a shadow-DOM host appended to `<body>` is removed if present. None of the 14 saved pages has one (checked: no shadow root in `<body>` on any page), so nothing was removed for it.
- No cookie banner, consent layer or sign-in wall is in any saved page. JustWatch and Letterboxd saved nothing to remove.

## Privacy

The Letterboxd pages were saved from a signed-in session, so they carry the contributor's account in the top bar, and the diary has the account's own mark on each film. Before any reference picture is stored, the picture (not the facts, which are measured first and hold no text) is treated with one CSS filter, `blur(10px)`, or has a background taken off (`capture/measure.py`, `BLUR`; the counts are in `reference.cleaning.json`):
- **The account:** the signed-in Letterboxd name and avatar in the top bar of the five Letterboxd pages; the "YOU" column of the diary (the account's own watched, liked and review marks on each row); the "You've watched N of M" panel on the list page.
- **Personalised areas:** on JustWatch, the "Filter by services: My Services" line, the selected-services chips and filters, the region picker and the account icon; on IMDb, the "Recently viewed" section.
- **Names and pictures:** every picture (`<img>`, `<picture>`, `<video>`, `<canvas>`, `<iframe>`, background pictures: posters, stills, avatars, service logos); the names of list authors and of reviewers on Letterboxd. The page's own member handle on a public Letterboxd page (the diary's and lists' owner, a public handle) and the interface text, titles, dates, ratings and prices stay readable. A background picture behind text (a page backdrop or hero) is taken off instead of blurred, because blurring it would blur everything on it.
- **Checked:** each of the 13 stored reference pictures was viewed at full size (1360 px wide, in 800 px tiles). The account name is not readable anywhere. The facts, the cleaning file, the report, this README and the validation documents were searched for the contributor's name and surname, the Letterboxd account name, local home paths and any e-mail address: none was found. The page URLs in the facts are the saved pages' file names, and Kinodex's are routes without the Host's port or access token.
- **Not sent anywhere:** no name, address or page was sent to an outside service. The MHTML files and the raw captures stay in `~/PALE-captures/kinodex`.
- Kinodex's pages show only the synthetic dataset; its pictures are Wikimedia Commons photographs of kinds of subjects and are not treated.

## Pairs not measured (N/A), with the reasons

Following the skill and the GUI standard, these are in neither measurement list.

| Kinodex page or step | Original page it would pair with | N/A reason |
| --- | --- | --- |
| Watchlist (`#/watchlist`) | Letterboxd's watchlist (`watchlist`) | **Not collected:** no capture of it exists. Letterboxd's watchlist uses the same poster-grid layout as its list pages, which are measured (`list`, 0.66). |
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
