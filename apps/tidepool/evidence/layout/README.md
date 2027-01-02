# Tidepool Audio and the original platforms: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill. The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` (PR #319, `main` commit `f0c22ed2`; the same scripts are on `main` at `ee1be4bf` and at `a5d737b5`, whose copies the run of 2026-12-24 used). The measurement follows the GUI standard, part 3, which is `docs/gui-standard.md` of PR #348 (that file is not on this branch, so it is cited by its PR, not linked): Tidepool's business pages are compared with the pages of Spotify, Apple Podcasts and Pocket Casts that the contributor saved. Since 2026-12-14 Tidepool's catalogue is real (MusicBrainz, NASA's podcasts and Hacker Public Radio; see the App README's Real data), so every Tidepool page was measured again on the real-data seed, and the `plans` pair was added.

- **How it measures:** both sides are opened in a real browser at 1360 x 900, and the structure the browser laid out is compared: top bar, side rail, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review. It is not App acceptance and does not replace the screenshots of the GUI evidence index.
- **The report:** [`report/index.html`](report/index.html) shows each Tidepool screenshot beside the original's, with the score and the structure table. GitHub shows HTML as source, so open it from a checkout. It loads nothing from elsewhere.

## Result

**Desktop, 1360 x 900: passes** Average **0.51** (0.51081 before rounding) over the 14 scored pairs (`status: pass`, `complete: true`). Every score is the 1360 x 900 screen it is presented for; no phone score is claimed.

| Pair | Original page and state | Tidepool route | 2026-12-08 | 2026-12-22 | **2026-12-24** | Label |
| --- | --- | --- | ---: | ---: | ---: | --- |
| album | Spotify album "20 Años" (Luis Miguel), top of the page with its track list, signed in | `#/album/alb-saltline-1` | 0.64 | 0.62 | **0.62** | layout |
| artist | Spotify artist page (Luis Miguel): the artist's photograph behind the name, Popular tracks | `#/artist/art-saltline` | 0.63 | 0.53 | **0.53** | layout |
| track | Spotify song page "Ahora Te Puedes Marchar", with lyrics | `#/track/tr-saltline-01` | 0.58 | 0.58 | **0.58** | layout |
| search-all | Spotify search "harbor", filter All: top result, then typed rows | `#/search/HAIM` (was `#/search/harbor`) | 0.56 | 0.60 | **0.60** | layout |
| new-releases | Pocket Casts New Releases: four episodes of one followed show | `#/notifications` | 0.53 | 0.53 | **0.53** | layout |
| playlist | Spotify playlist "Today's Top Hits" (50 songs, 4 rows in the saved page), signed in | `#/playlist/pl-family-car` | 0.53 | 0.53 | **0.53** | layout |
| podcasts | Apple Podcasts Library, Shows: a grid of the followed shows, signed in | `#/library/podcasts` | 0.52 | 0.52 | **0.52** | layout |
| upnext | Pocket Casts Up Next panel open: 3 episodes, "2h 51m total time remaining", Clear all | `#/upnext` | 0.51 | 0.51 | **0.51** | layout |
| plan | Spotify Premium Family page (public, signed out; the plan, its price and what it includes) | `#/family` | 0.48 | 0.48 | **0.52** | layout |
| home | Spotify Home: Your Library sidebar, Getting started, shelves | `#/home` | 0.47 | 0.47 | **0.47** | layout |
| episode | Apple Podcasts episode page (Topic 287), signed out | `#/episode/ep-fieldnotes-112` | 0.45 | 0.43 | **0.43** | layout |
| show | Apple Podcasts show page (The Daily), signed out | `#/show/show-fieldnotes` | 0.41 | 0.41 | **0.41** | layout |
| search-shows | Spotify search "harbor", Podcasts & Shows: a grid of five shows, then episodes | `#/search/a/podcasts` | 0.37 | 0.41 | **0.41** | layout |
| plans | Spotify Premium page, the plan chooser (`#plans`; the sections above it removed), signed in, profile button covered | `#/plan` | new | 0.37 | **0.47** | layout |
| **Average** | | | 0.51 (13 pairs) | 0.50 (14 pairs) | **0.51** (14 pairs) | |

"2026-12-08" is the run on the package with the earlier, synthetic catalogue (`03d94b9`). "2026-12-24" is one run of all 14 pairs on the package of this revision (`642b80a`), with a freshly started Host: `plan` goes from 0.4815 to 0.5222 and `plans` from 0.3726 to 0.4713, because Tidepool's Family plan page now has a promo card with a photograph and its Change plan page a photograph across the page, as the two originals do; only their picture share moved (`plan` 5% against the original's 14%, `plans` 33% against 38%), and the other 12 pairs measure the same facts as on 2026-12-22. The average goes from 0.50085 to 0.51081. "2026-12-22" is one run of all 14 pairs on the package of this revision, with a freshly started Host; every pair measures the same facts as in the run before it, which was made on the night of 2026-12-21 Pacific time (its date here was given as 2026-12-21; it ran at about 05:50 UTC on 2026-12-22). Against the run of 2026-12-18, two pairs moved: `home` 0.4680 to 0.4694 and `new-releases` 0.5298 to 0.5262 (each notice now starts with its show's picture and has its date in a column of its own, as on Pocket Casts' New Releases); the average goes from 0.501007 to 0.50085. On 2026-12-18, against the run of 2026-12-15, three pairs moved: `episode` 0.4276 to 0.4328 (the feed's own notes and their credit), `playlist` 0.5387 to 0.5341 (its rows carry their albums, and the catalogue holds only artists with a portrait) and nothing else visibly; `home` measures 0.4680 as before. The average goes from 0.500964 to 0.501007.

## Qualitative pairs: the rule

**A pair is qualitative when its two sides show different data, and that difference, not the layout, explains its lowest-agreeing rows.** The rows that the shared two-column frame costs every pair (`columns`, `widest column`; see [Reading the pairs](#reading-the-pairs)) are not counted as lowest, since they are the same on every pair. A qualitative pair keeps its score and stays in the average; its label says what the data difference is.

Every pair's lowest rows, apart from the two frame rows, and the label they give:

| Pair | Same kind of data on both sides? | Lowest rows (Tidepool / original) | Label |
| --- | --- | --- | --- |
| plan | No. The original is Spotify's public marketing page for the Family plan; Tidepool's `#/family` is the family's own plan, members and invoices. | top bar (none / 123 px), list row height (89 / 445 px), content start (34 / 120 px), picture share (5% / 14%), page and text colour | layout: the marketing site's header, its white page and its promotional sections (read as rows 445 px tall, each a text beside a picture) give these rows, the same frame as `plans`, not the difference in data |
| home | No. The original account is new: Spotify shows "Getting started" and generic radio shelves, with its own shelves covered. The Raman-Ellis family has nearly two years of listening. | list rows (Tidepool's new-episodes list / none), picture share (11% / 2.5%) | layout: the list rows are Tidepool's choice of a list where Spotify uses shelves; only the picture share follows from the data, so the data alone does not explain the lowest rows |
| search-shows | Yes: shows, then episodes, on both | list rows (129 px rows / none read) | layout: Spotify's episode list sits in an inner scroll pane, so the skill reads no rows there |
| show | Yes: a show header, then its episodes | side rail, cards (none / 4 x 270) | layout: Apple reaches its "You might also like" shelf after a few episodes; Tidepool lists the show's episodes first, so its shelf is below the window |
| plans | Yes: plan cards with prices on both | top bar (none / 123 px), content start (32 / 135 px), card height (410 / 123 px), colours | layout: the marketing site's header and the chooser's narrower column |
| artist | Yes | cards across (5 / none), heading size | layout: Spotify's discography is below its inner scroll pane |
| episode, podcasts, new-releases, upnext | Yes | side rail, page and text colour, then content width, heading size or picture share | layout: Apple's and Pocket Casts' left rail and the page colour the skill reads |
| album, track, playlist, search-all | Yes | heading size, content start, picture share | layout |

Applied the same way to all 14 pairs, the rule labels none qualitative. `plan` and `home` are the pairs whose sides show different data (`plans` shows the same kind on both: plan cards with prices), and in each the lowest rows come at least partly from the frame or a layout choice. All 14 stay in the average.

## What was changed

On 2026-12-24, after the re-review of 2026-12-24 (promo pictures on the Family and Premium plans pages):
- **The pages changed.** Tidepool's Family plan page (`plan`) has a promo card with a photograph in place of the drawn "Change plan" tile, laid out as the promotional sections of Spotify's Premium Family page are (a heading and text beside a picture); its Change plan page (`plans`) has a photograph across the page with the heading over it and the plan cards below, as Spotify's Premium page has its picture behind the heading above the plan chooser. Both are CC0 photographs from Wikimedia Commons, credited on the Credits page.
- **One run of all 14 pairs** on the package of this revision (`642b80a`), with a freshly started Host (port 8905), into `candidate.json`, then `slim.sh`, `layout_compare.py` and `finish.py`, with Playwright 1.56.0 (Python 3.13) and the skill's scripts as on `main` at `a5d737b5`: `plan` 0.4815 to 0.5222 and `plans` 0.3726 to 0.4713, from their picture share alone (0 to 5% and 0 to 33%); the other 12 pairs measure the same facts. Average 0.50085 to 0.51081. The `plan` and `plans` pictures show the new pages; the other pictures were kept, since the new ones differed only in their bytes (the `search-shows` one in 15 pixels of one glyph).
- **No change was made to move a score.** The layout follows the two original pages; the photographs, their size and place were chosen by eye against the reference pictures at 1360 x 900 and 390 x 844, before this run.

On 2026-12-22, after a check of every picture place on the original pages against Tidepool's (the artist's picture before the artist's name on the album and song pages, as on Spotify's; the show's picture before the show's name on the episode page, as on Apple Podcasts'):
- **One run of all 14 pairs** on the package of this revision, with a freshly started Host (port 8905), into `candidate.json`, then `slim.sh`, `layout_compare.py` and `finish.py`, with Playwright 1.56.0 (Python 3.13): every pair measures the same facts as in the run before, so `candidate.json` and `layout-compare.txt` are unchanged and the average stays 0.50085. The new pictures are 24 px, below the 100 x 100 px from which the skill counts a picture. The `album`, `track` and `episode` pictures show the new headers; the `playlist` and `plan` pictures differ from the earlier ones only in their bytes.

On 2026-12-21 Pacific time (about 05:50 UTC on 2026-12-22), after the review of 2026-12-20 (pictures in place of symbols on Downloads, in the notices and in the songs found under "Add songs"; the device check-in rule; collaborators only on a collaborative playlist):
- **One run of all 14 pairs** on the package of this revision, with a freshly started Host (port 8905), into `candidate.json`, then `slim.sh`, `layout_compare.py` and `finish.py`, with Playwright 1.56.0 (Python 3.13) in a fresh environment: `home` and `new-releases` measure differently (the notices on both pages); the other 12 pairs measure the same facts as on 2026-12-18. `home` 0.4680 to 0.4694, `new-releases` 0.5298 to 0.5262, average 0.501007 to 0.50085, above the pass mark.
- **Why each notice has its date in a column of its own.** With the show's picture in place of a drawn mark, a notice row held one column of text (the mark had been one), and `new-releases` fell to 0.49 (average 0.4979, below the pass mark). Pocket Casts' New Releases rows show the date beside the episode, so each notice now does the same (at 390 px the date sits under the text); `new-releases` returns to 0.53.

On 2026-12-18, after the review of 2026-12-17 (the catalogue trimmed to artists with a licensed photograph, the feeds' own show and episode text with its credit, season labels, the Credits page, reads per page):
- **One run of all 14 pairs** on the package of this revision, with a freshly started Host (port 8905), into `candidate.json`, then `slim.sh`, `layout_compare.py` and `finish.py`: `episode` 0.4276 to 0.4328 and `playlist` 0.5387 to 0.5341; the other 12 scores are unchanged. Average 0.501007 (0.500964 before), above the pass mark.

Later on 2026-12-16, after the pre-push audit of that day's GUI round ("Loading…" after a write's move to another page, See all on a standing show page, extreme values, calm wording for unknown refusals, "Resume from (min:sec) (required)", `aria-expanded` on the confirmation buttons):
- **All 14 pairs were measured again** on the changed page, in one run with a freshly started Host (port 8900), into a scratch file: every fact of every pair is the same as committed, so every score and the average (0.5010; 0.500964 before rounding) are unchanged.
- **The `episode` pair's picture was taken again** (`measure.py ... --only episode`, then `slim.sh`, `layout_compare.py` and `finish.py`), because its page now shows "(required)" after "Resume from (min:sec)". Its facts are unchanged, so `candidate.json` and `layout-compare.txt` are byte-identical; `report/index.html` changes only in its build time. The other pictures show no visible change and were kept.

On 2026-12-16, in the GUI round of that day (Not found for addresses that are no page, tab titles, a loading state, the page's 3 s re-read of changes made elsewhere, menus, required fields; App README, Web page):
- **All 14 pairs were measured again** on the changed page, in one run with a freshly started Host, into a scratch file: every fact of every pair is the same as committed, so every score and the average (0.5010) are unchanged. The loading placeholders are gone before a page is measured (`measure.py` waits until the page is no longer busy), and nothing else that changed is in a measured fact.
- **The `plan` pair's picture was taken again** (`measure.py ... --only plan`, then `slim.sh`, `layout_compare.py` and `finish.py`), because its page now shows "Person (required)" in the invite form. Its facts are unchanged, so `candidate.json` and `layout-compare.txt` are byte-identical; `report/index.html` changes only in its build time. The other pictures show no visible change and were kept.

On 2026-12-15, after an independent audit of the revision of 2026-12-14:
- **The `playlist` pair is measured again.** The 2026-12-14 entry for `playlist` (content width 1235 px, no picture in the window) did not reproduce. The audit's three re-measures, and this run, read 1277 px and a 4% picture share: the cover's mosaic of three portraits (The Milk Carton Kids, Sabrina Carpenter, Laufey) and the sidebar's playlist mosaics. The shot committed on 2026-12-14 showed music-note glyphs in their place.
- **The likely cause.** It is not established. The likeliest is the page's own cover loader: at first load it read every sidebar playlist's first songs at once (up to 65 calls queued behind Core's lock) and remembered a failed read as "no pictures" for the session. The loader now reads a few at a time and does not remember a failed read, so the next render asks again (`loadPlaylistArt` in `gui/src/app.js`). This changes when the covers load, not the layout.
- **One run of all 14 pairs** on the package of this revision, with a freshly started Host: 13 pairs measure the same facts as on 2026-12-14, and `playlist` goes from 0.53 to 0.54 (0.5282 to 0.5387). The average goes from 0.5002 to 0.5010. No layout change was made in this revision, and none to move a score. The 26 portraits refused in this revision (App README, Web page, Pictures) are on none of the 14 measured pages: no measured page links to or shows any of their artists, albums or songs (checked in Chrome on the final package), so refusing them moves no measured fact.
- **The `playlist` flag** is now `album (0.61)`, not `artist (0.58)`, and the flag table below follows this run.

On 2026-12-14, after the #216 re-review of 2026-12-09:
- **The `plans` pair is measured** (the re-review's must-fix 1). Tidepool's `#/plan`, the plan cards, is set against Spotify's Premium page (`https://www.spotify.com/us/premium/#plans`).
  - **The capture.** The reference is the contributor's own capture, `plans-a.mhtml`, saved from the browser on 2026-12-06. No headless capture of Spotify was made. Spotify's User Guidelines (`https://www.spotify.com/us/legal/user-guidelines/`, read on 2026-12-14) forbid crawling or scraping the Services by automated means, including bots, scrapers and spiders. Its `robots.txt` does not disallow `/us/premium/`, but the guidelines apply.
  - **The trim.** The page's plan chooser sits about 13,000 px down a marketing page, outside the first 2,400 px the skill measures. `capture/measure.py` therefore removes the sections inside `<main>` that come before the chooser (`#plans`): the hero and the feature sections, 2 elements. The site's top bar stays, and so does the background laid behind the chooser.
  - **What the trim changed.** Recorded in `reference.cleaning.json`: the chooser's three 353 px cards come into the window, content width goes from 751 to 997 px, and picture share goes from 0 to 38% (the background picture laid behind the chooser comes into the window; it is one of the pair's lowest rows). This is an edit of the reference, made only to bring the asked-for section into the measured window. Nothing on Tidepool's side changed for the trim.
  - **Covering.** The page was saved signed in, so its profile button is covered in the picture.
- **Tidepool's plan cards fill the row.** The grid's `auto-fill` left an empty fourth column beside the three cards; `auto-fit` lets the three cards share the row, as Spotify's do (`.plan-cards` in `gui/src/app.js`).
- **`measure.py`'s addresses** for `podcasts` (Apple Podcasts' Library, Shows) and `plan` (Spotify's Premium Family page) are the pages used (the re-review's should-fix 1). The comment that called `plans` N/A is gone.
- **`search-all` is measured at `#/search/HAIM`** (it was `#/search/harbor`). The real catalogue has a single song with "harbor" in its title, so that search has no result list; "HAIM" gives a top result and a list of songs and albums, the state of Spotify's search page. The capture list lets any search that gives the state serve.
- **Pictures.** Artists show free portraits from Wikimedia Commons, and an album shows its artist's portrait, so the picture share of the album, artist, track and home pages moved.
- **A footer** with the credits link ends every page. It sits below the measured window on all but the shortest pages.
- **The artist page's header carries the artist's portrait.** The portrait, enlarged and blurred, sits behind the name, as Spotify's artist page puts the artist's photograph behind the name and as Tidepool's show page already did with its artwork (`showArtist` in `gui/src/app.js`).
- **Two changes came after a score was seen**, and are named here with their figures:
  - **The plan cards.** They were changed after the first `plans` measurement (0.35). The reference picture shows Spotify's plan cards three to a row, filling its width (Individual, Student and Duo, with Family below); Tidepool's grid left an empty fourth column beside its three. In this run the pair scores 0.37.
  - **The artist header.** It was changed after a full run averaged 0.4968 (artist 0.47), below the pass mark. The reference picture shows the artist's photograph across Spotify's header, behind the name; Tidepool's header had only a round picture beside the name. That run used an earlier seed and picture set (439 portraits for 809 artists; the final set has 267 for 937). Re-measured alone in that run, artist went to 0.53 and the average to 0.5006. A later run of all 14 pairs on 2026-12-14 gave artist 0.53 and average 0.5002; its `playlist` entry did not reproduce, and the run of 2026-12-15 above replaces it (artist still 0.53).
  - Each change follows the original page. No other change was made to raise a score.
  - Other changes made after scores were seen were not about layout: MusicBrainz's full artist credit on album and song pages, the artist bios, "Show more" at the end of long lists, history pictures from `context_id`, the pictures the screen refused, Single and EP labels on releases, the artist bio's wording, playlist covers that no longer repeat a picture, the removed-episode banner's wording, and no number shown for an episode whose feed gives none. The real catalogue (data) and the GUI rules (credits, tab titles, footer) account for the rest. The fresh run measured all of them.

Earlier changes (2026-12-06 and 2026-12-07; the show, episode, search and Up Next pages, the podcasts and plan references) are recorded in the validation report's earlier sections and in this folder's history.

## Reading the pairs

- **Two facts cost every pair: columns and widest column (0 percent each).** Tidepool's sidebar and main area are read as two columns. Spotify's own layout (a library pane, the main pane and a collapsed pane, with gaps between) and the Apple and Pocket Casts pages (a rail on the left edge) are not read as columns, so the skill compares "2 columns" with none. Tidepool follows Spotify's arrangement, so this stays; flattening it to match the measurement would be tuning to the metric.
- **The page colour costs some pairs their colour rows.** Apple Podcasts, Pocket Casts' New Releases and Spotify's Premium Family page are white; Tidepool is dark, as Spotify's web player is. The text and page colour rows agree at 0.06 and 0.07 on the `episode`, `podcasts`, `new-releases` and `plan` pairs. On `upnext` and `plans` they agree as little although the original looks dark: the skill reads the page body's colour, which is white behind Pocket Casts' dark Up Next panel and behind Spotify's dark plan chooser.
- **Inner scroll panes hide part of Spotify's pages.** Spotify scrolls its main pane inside the page, so a saved page shows only its first screen. The artist's discography and the episode list of a podcast search fall below it, where the skill reads nothing; Tidepool's page scrolls as a whole, so the same parts are inside the 2,400 px window.

## The skill's "more alike" flags

The skill flags a pair when Tidepool's page agrees better with a different original than with its own ("more alike the reference page X: check that this pair shows the same page"). In this run 13 of the 14 pairs carry the flag, all but `track`. A side-by-side check of all 14 pairs (each original beside Tidepool's page, the top of the measured picture, viewed on 2026-12-14, and the `playlist` pair again on 2026-12-15) shows that every pair puts the same kind of page on both sides: album against album, show against show, and so on. Each flag comes from a few rows that the other original happens to share. The rows below are the ones that agree at least 0.25 better with that other original (the layout rows, and the style rows where no layout row moves that much):

| Pair (score) | More alike | Score there | Rows that agree better there (own / other) | Why |
| --- | --- | ---: | --- | --- |
| album (0.62) | artist | 0.63 | content start (0.50 / 0.98), cells per row (0.75 / 1.00) | Spotify's artist page starts its content and lays out its Popular rows as Tidepool's album table does; Spotify's album page starts further right with three cells a row |
| artist (0.53) | show | 0.53 | cards across, card width and height (0 / 0.66-0.80) | Apple's show page has a card shelf inside the window, as Tidepool's discography is; Spotify's discography is below its inner scroll pane |
| episode (0.43) | track | 0.57 | content width (0.60 / 0.94) | Spotify's song page is as wide as Tidepool's main pane; Apple's episode notes sit in a 653 px column |
| home (0.47) | show | 0.55 | list rows (0 / 0.45-1.00) | Apple's episode list is read as rows, like Tidepool's new-episodes list; Spotify's Home, for a new account, has only shelves |
| new-releases (0.53) | search-all | 0.59 | content width (0.64 / 0.99) | Spotify's search page spans the main pane as Tidepool's notifications do; Pocket Casts' New Releases is a narrower column |
| plan (0.52) | album | 0.62 | list rows (0.20-0.70 / 0.63-0.98), cells per row (0.50 / 0.75), picture share (0.35 / 0.97) | Spotify's album rows are nearer Tidepool's member rows than the Premium Family page's promotional sections, read as rows 445 px tall across the page; the album page's picture share (4.7%) is near the Family plan page's (5%) |
| plans (0.47) | home | 0.48 | content start (0.24 / 0.96) | Spotify's Home starts its content near the edge of the main pane, as Tidepool's Change plan does; Spotify's plan chooser starts 135 px in |
| playlist (0.53) | album | 0.59 | picture share (0.08 / 0.95) | Spotify's album page shows about as much picture in its window as Tidepool's playlist page (4.7% against 2.9%: one cover and small thumbnails); Spotify's playlist page has a large header picture (38%) |
| podcasts (0.52) | home | 0.63 | page colour (0.07 / 0.92), text colour (0.06 / 0.76), heading size (0 / 0.53) | Spotify's Home is dark like Tidepool; Apple's library is white |
| search-all (0.60) | album | 0.64 | picture share (0 / 0.61) | The skill reads no pictures on Spotify's search page; its album page has a share near Tidepool's |
| search-shows (0.41) | show | 0.55 | content start, list rows (0-0.50 / 0.50-0.97) | Apple's episode list is read as rows, like Tidepool's episode results; Spotify's are in an inner scroll pane |
| show (0.41) | plan | 0.66 | columns, widest column, picture share (0-0.27 / 0.66-1.00) | The Premium Family page is read with a column layout and a picture share close to Tidepool's show page; Apple's show page is a rail and one column |
| upnext (0.51) | search-all | 0.58 | page colour (0.07 / 0.92), text colour (0.06 / 0.76) | Spotify's search page is dark like Tidepool; the skill reads Pocket Casts' page body as white |

## Pairs not measured (N/A, with the reasons)

These Tidepool pages have no original page that can be captured, and are in neither measurement list. The reasons are the capture list's.

| Tidepool page or step | Reason |
| --- | --- |
| Your Library as a full page (`#/library/playlists`, `#/library/albums`, `#/saved`) | On Spotify the library is the sidebar of Home, already in the `home` pair; it has no page of its own. |
| History with Continue listening (`#/history`) | No page of Pocket Casts' or Apple Podcasts' web player was confirmed to match; the existing evidence also records it as having no captured reference. |
| Downloads (`#/downloads`): storage per device, the 30-day offline check, Clean up | Neither Spotify's nor Pocket Casts' web player has a downloads page (downloads exist only in their phone apps). The Pocket Casts help article on automatic downloads is the rule's source, but a help page must not replace the business page in layout scoring. |
| Family management: members, invitations, per-member explicit filter (`#/family` lower half, `#/member/<id>`) | Spotify's Family management page needs a Family plan, which the capturing account does not have. The explicit-content filter is a setting inside Spotify's apps; its help page is not a business page. |
| Plan change preview and confirm (`#/plan/duo`) | Needs a real plan change and payment details on Spotify. |
| Create and edit a playlist (`#/playlist-new`, `#/playlist/<id>/settings`) | A modal over the playlist page on Spotify, not a page of its own. |
| Credits (`#/credits`) | Tidepool's own page; the original platforms have none. |
| Account menu and the member list | A small dialog in Tidepool; no matching page. |
| Not-found, empty, read-only and phone-size states | Tidepool's own states; screenshots are in `docs/validation/tidepool/evidence/`. No phone references were saved, so no phone pairs are measured. |

## Privacy: what was covered in the reference pictures

Eleven of the 14 stored originals (all but the two Apple Podcasts pages and the Spotify Premium Family page, saved signed out) were saved from the contributor's signed-in sessions. A reference picture never shows the account's personal or personalised areas. After measuring, and before the picture is taken (so no fact or score changes), `capture/measure.py`:
- **blurs** every third-party photo and piece of artwork (`img`, `picture`, `video`, `canvas`, `iframe`, and elements with a background image) and every element whose text, `aria-label`, `title` or `alt` carries the account holder's name (the name is given on the command line of the capture and is not stored);
- **covers with an opaque flat box** (not a blur): Spotify's Your Library sidebar with its entries; the account button (Spotify's and Pocket Casts'); the Home shelves made for the account ("New releases for you", "Recents", "Episodes you might like" and any heading with "for you", "recent", "your", "made for", "jump back", "because you", "based on", "continue", "more like"); a Following or Saved button; on Spotify's account overview the plan card and the account, payment, security and advertising groups; on Pocket Casts the followed shows' tiles, the queue's and new releases' episode rows and thumbnails, and the player bar at the bottom (what is playing).

- **Apple Podcasts, signed in (the Library page of `podcasts`):** each followed show's tile (picture, title and update time) is covered with an opaque flat box, the account's name and picture at the foot of the rail are blurred and covered, and the saved page's own pictures are blurred; the text of the navigation (Search, Home, Library, Shows) and the page's footer are the only text left. The rule applies only when the account menu is present, so the public Apple show and episode pages are left as saved.

`reference.cleaning.json` records, per page, what was removed (Pocket Casts' cookie bar), what was blurred and what was covered. The pictures were regenerated on 2026-12-06 for all 13 pairs (the facts are identical to the earlier run's for the 11 pairs whose capture did not change). On 2026-12-07 the `plan` reference (a public page; nothing covered) and all 13 Tidepool pictures were taken again. The earlier blur-only pictures were replaced; they are not part of the history that would be pushed (the unpushed commits were squashed and the old pictures are reachable only from a local backup tag, which is never pushed).

**Viewing.** The new `plan` reference picture (Spotify Premium Family, signed out) was viewed at full size on 2026-12-07: it shows the public page's header with "Sign up" and "Log in", no name, e-mail address, avatar or account area. The new `podcasts` reference picture (Apple Podcasts Library, signed in) was viewed at full size as stored: seven opaque boxes where the shows were, no title, no name, only the page's navigation and footer; the account's picture shows as a sliver of a default avatar under a dark blur. After the 2026-12-06 regeneration each of the 13 stored reference pictures was viewed at full size, one by one, in the files as stored under `report/shots/` (not a sample), by the builder; and the facts files, the report, this README and the whole branch diff were searched for the account holder's name, e-mail addresses and home-directory paths (none left). The earlier claim that every stored picture had been looked at at full size referred to the previous regeneration, not to the final one; this section replaces it. The saved pages hold no e-mail address, phone number, card or billing detail in the measured 2,400 px except in the covered account overview groups. The playlist's own page address is not recorded (`measure.py` lists it as a placeholder), because it carries an account identifier. The MHTML files stay outside the repository.


**The `plans` reference (2026-12-14).** Spotify's Premium page was saved signed in. Its profile button (an icon, no name) is covered with an opaque disc. The page's pictures and the blurred background video are blurred. No name, e-mail address or account area is in the measured window. The picture was viewed at full size on 2026-12-14. It shows the language bar, Spotify's header (Premium plans, Support, Download, an opaque disc over the profile button, "Try 3 months for $0"), the page's heading and the four plan cards: Individual, Student and Duo in a row, Family below. No name, e-mail address or account area is visible.

## How it was measured

From the repository root, with Playwright 1.56.0 (Python 3.13), installed Google Chrome (`channel="chrome"`, headless), Node v22.23.5, and the public Web Host of this branch.

```sh
L=apps/tidepool/evidence/layout
S=skills/env/skills/gui-layout-compare/scripts                            # the skill, unmodified (as on main)
node apps/tidepool/examples/web.cjs --run layout --port 8889 --state-dir <empty folder>   # a fresh Host: evaluation dataset, Priya's account, default clock; prints the access URL
python3 $L/capture/measure.py ref $L/reference.json $L/shots-ref --mhtml <folder of the .mhtml files> --only plans   # the new pair; the other 13 references are as committed
python3 $L/capture/measure.py app $L/candidate.json $L/shots-app "$ACCESS_URL"
sh $L/capture/slim.sh $L/shots-*/*.jpg
python3 $S/layout_compare.py $L/reference.json $L/candidate.json --title "Tidepool Audio and the original platforms (1360 x 900)" > $L/layout-compare.txt   # also writes $L/report/
python3 $L/capture/finish.py $L
```

- **Tidepool's state:** the evaluation dataset (`apps/tidepool/data/evaluation/`: the real catalogue and the synthetic family) at its clock, Nov. 24, 2026, 7:00 PM Pacific, in Priya's account. Each route is opened directly. A page is measured once `#app` reports a finished render (`aria-busy="false"`), 1,500 ms after the skill's own load wait.
- **Reference side:** each saved page is opened from its file at 1360 x 900 and measured 2,500 ms after the skill's load wait. The other 13 references keep the facts measured on 2026-12-06 and 2026-12-07. `plans` was measured on 2026-12-14 from `plans-a.mhtml`, after the trim above.
- **Pictures:** the skill saves JPEG at quality 70 (first 2,400 px); `capture/slim.sh` optimises them losslessly; `capture/finish.py` stores each once under `report/shots/`.
- **Measured:** Tidepool's 14 pages on 2026-12-24 (UTC) on the package of this revision (`642b80a`), in one run with a freshly started Host (a new state folder, port 8905).
- **Reproducing:** `layout_compare.py ... --no-report` on the committed facts files reproduces `layout-compare.txt` byte for byte; its text does not depend on the pictures.

## The files

| File | What it is |
| --- | --- |
| `reference.json`, `candidate.json`, `layout-compare.txt`, `report/index.html` | The facts of both sides, the scores and the side-by-side report |
| `reference.cleaning.json` | For each reference page: what was removed (the cookie bar; for `plans`, the sections above the chooser), the facts that removal changed, and what was blurred and covered |
| `report/shots/` | The 28 measured pictures (14 originals, 14 Tidepool pages), stored once; the facts' `shot` paths point here |
| `capture/measure.py`, `capture/slim.sh`, `capture/finish.py` | The capture, cleaning, trim and blur script; the lossless picture slimmer; the step that stores each picture once |
