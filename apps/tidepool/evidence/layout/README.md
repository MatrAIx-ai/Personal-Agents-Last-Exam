# Tidepool Audio and the original platforms: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill. The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` (PR #319, `main` commit `f0c22ed2`; that skill is not yet in this branch's base `a4bce023`, so it was run from a checkout of `main`). The measurement follows the GUI standard, part 3, which is `docs/gui-standard.md` of PR #348 (that file is not on this branch, so it is cited by its PR, not linked): Tidepool's business pages are compared with the pages of Spotify, Apple Podcasts and Pocket Casts that the contributor saved.

- **How it measures:** both sides are opened in a real browser at 1360 x 900, and the structure the browser laid out is compared: top bar, side rail, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review. It is not App acceptance and does not replace the screenshots of the GUI evidence index.
- **The report:** [`report/index.html`](report/index.html) shows each Tidepool screenshot beside the original's, with the score and the structure table. GitHub shows HTML as source, so open it from a checkout. It loads nothing from elsewhere.

## Result

**Desktop, 1360 x 900: below the pass mark of 0.50, and incomplete.** Average **0.47** over the 12 scored pairs (`status: incomplete`, `complete: false`). Of the 14 pairs, 12 are scored, `podcasts` cannot be scored (reason below; that alone makes the run incomplete) and `plans` is N/A (not scorable; reason below). Five pairs reach 0.50 or more (album, artist, track, new-releases, playlist).

| Pair | Original page and state | Tidepool route | Before | **Score** |
| --- | --- | --- | ---: | ---: |
| album | Spotify album "20 Años" (Luis Miguel), top of the page with its track list, signed in | `#/album/alb-saltline-1` | 0.64 | **0.64** |
| artist | Spotify artist page (Luis Miguel): picture header, Popular tracks | `#/artist/art-saltline` | 0.28 | **0.63** |
| track | Spotify song page "Ahora Te Puedes Marchar", with lyrics | `#/track/tr-saltline-01` | 0.58 | **0.58** |
| new-releases | Pocket Casts New Releases: four episodes of one followed show | `#/notifications` | 0.53 | **0.53** |
| upnext | Pocket Casts Up Next panel open: 3 episodes, "2h 51m total time remaining", Clear all | `#/upnext` | 0.49 | **0.49** |
| home | Spotify Home: Your Library sidebar, Getting started, shelves | `#/home` | 0.47 | **0.47** |
| search-all | Spotify search "harbor", filter All: top result, then typed rows | `#/search/harbor` | 0.47 | **0.47** |
| show | Apple Podcasts show page (The Daily), signed out | `#/show/show-fieldnotes` | 0.39 | **0.39** |
| search-shows | Spotify search "harbor", Podcasts & Shows: a grid of five shows, then episodes | `#/search/a/podcasts` (was `#/search/harbor/podcasts`) | 0.10 | **0.37** |
| episode | Apple Podcasts episode page (Topic 287), signed out | `#/episode/ep-fieldnotes-112` | 0.29 | **0.29** |
| plan | Spotify account overview, "Your plan: Spotify Free", signed in | `#/family` | 0.28 | **0.28** |
| playlist | Spotify playlist "Today's Top Hits" (a populated public playlist: 50 songs, 4 rows in the saved page), signed in | `#/playlist/pl-family-car` | 0.25 (the earlier, empty playlist capture) | **0.53** |
| podcasts | Pocket Casts Podcasts: a grid of 4 followed shows, signed in | `#/library/podcasts` | unscored | **unscored** |
| plans | Spotify Premium page (`#/plan`) | | 0.14 | **N/A** (not scorable) |
| **Average (12 scored)** | | | | **0.47** |

"Before" is the package of `44311c4`, measured the same way; there is no "before" average, because the earlier 13-pair average (0.38 at `44311c4`, 0.43 at `d2204ff`) counted `plans` (0.14) and the empty-playlist capture (0.25), which are replaced or removed. The changes that moved scores are listed under [What was changed](#what-was-changed); the episode pair is unchanged, and the playlist's move from 0.25 to 0.53 comes from the new capture, not from a page change. No original page was captured live: all 14 pairs' originals are MHTML files saved by the contributor on 2026-12-06 from live sessions (`playlist` and `podcasts` re-saved the same day as `playlist-new.mhtml` and `podcasts-new.mhtml`). Pairs that cannot reach 0.50 for a reason on the original's side say so in [Reading the pairs](#reading-the-pairs).

## What was changed

Only where the Tidepool page was really unlike the original, not to tune a metric. The Tidepool pages of the other pairs are unchanged; for each pair below 0.50 the cause is on the original's side or in the shared two-column frame (see Reading the pairs), not a missing element, except where noted:
- **Artist: a Popular list (0.28 to 0.63).** Spotify's artist page puts the artist's most-played songs under the header. Tidepool's artist page went straight to the discography. It now has a Popular table of up to five songs (the member's most-played, catalog order breaking ties) with the album thumbnail, the explicit badge, album and length, above Discography. `showArtist` in `gui/src/app.js`; no tool or data changed.
- **Search, Podcasts & Shows (0.10 to 0.37): a different query, no page change.** The capture list lets any search that gives the state serve. "harbor" matches one show in Tidepool's small invented catalog, so it has no grid; "a" matches four shows, so the pair is measured at `#/search/a/podcasts`. The page itself is unchanged.

- **No page was changed for the two new captures, and none for the pairs still below 0.50.** The new playlist and podcasts captures changed the original, not Tidepool. For each pair below 0.50 the cause (below) is the shared two-column frame or the original's own structure; none shows a missing element that a real improvement would add, so no page was changed to raise a score.

## Reading the pairs

- **Two facts cost every pair: columns and widest column (0 percent each).** Tidepool's sidebar and main area are read as two columns. Spotify's own layout (a library pane, the main pane and a collapsed pane, with gaps between) and the Apple and Pocket Casts pages (a rail on the left edge) are not read as columns, so the skill compares "2 columns" with none. Tidepool follows Spotify's arrangement, so this stays; flattening it to match the measurement would be tuning to the metric.
- **plans: N/A, not scorable.** The saved Spotify Premium page (`plans-a.mhtml` and `plans-b.mhtml`, two saves of the same page) is a long marketing page, about 15,300 px tall. Its plan cards (Individual, Student, Duo, Family) sit about 13,000 px down (the "Join the party with Premium." block starts at 12,984 px), outside the first 2,400 px the skill measures, and the top of the page is a marketing hero (a rotating headline "The ultimate home for music / artists / fans / live events / videos", a trial offer, a 123 px top bar). A score of that top part would compare Tidepool's plan cards with a hero, so the pair is recorded as N/A and has no entry in `reference.json`, `candidate.json` or the report. The 0.14 of the earlier run is withdrawn. It was a Spotify Premium page after all: an earlier note that it was a different Spotify page (for artists) was wrong; the headline cycles through those words.
- **playlist, 0.53:** the saved page is Spotify's "Today's Top Hits", a populated public playlist (header, 50 songs, the table's first four rows in the first window), saved signed in. Tidepool's page is a populated playlist too (6 rows of 56 px, 7 cells; the original's 56 px rows have 5). Row width and height agree 95 and 100 percent, content width 91, content start 50 (34 against 84 px), cells 71, picture share 8 (the original's header picture fills 38 percent of the window). It is flagged as more alike the album reference, the same Spotify player frame.
- **plan, 0.28:** Spotify's account overview is a centred column 767 px wide starting at 300 px under a 123 px blue and black top bar; Tidepool's Family plan is the app's two-column page starting at 34 px. The top bar is Spotify's account site, not its player.
- **episode, 0.29:** Apple's notes column is 653 px wide beside a 260 px rail; Tidepool's page is 1,139 px wide because its hero, progress card and chapters span the page.
- **show, 0.39:** Apple's show page has a 260 px left rail and a coloured header with four 270 px artwork cards; the page's pictures are 54 percent of the first window, against 1 percent for Tidepool. Row width, height and cells agree at 97, 96 and 100 percent.
- **search-shows, 0.37:** Tidepool shows 4 show cards 186 px wide (Spotify's 5 are 192 px) and then an episode list whose rows are 129 px; Spotify's episode rows are not read as a list (their image blocks differ).
- **home, 0.47 and search-all, 0.47:** home agrees 96 to 100 percent on cards, content start and width, and loses on the columns and the episode list below the cards. search-all agrees on rows (95 percent) and content width (92 percent), and loses on the columns and on content start (34 against 84 px).
- **upnext, 0.49:** the original's Up Next panel is a centred column 963 px wide with no sidebar, and its rows are 72 px; Tidepool's page keeps its sidebar and its rows are 92 px (they carry the show, the time left at 1x and a Download button). The saved page is the Up Next panel open with three queued episodes, as asked (it is a podcast page of 99% Invisible with the panel open, so it is scored).
- **podcasts: unscored.** The saved page is the followed-podcasts grid with four shows, in Pocket Casts' small grid view: tiles 116 px wide. The skill reads a card grid only for blocks 150 to 520 px wide (and no list or content column is on the page), so it reports "unscored" and the run is incomplete. The cause is the tile size of the saved view, not the number of shows. Saving the page again in a larger grid or list view of Pocket Casts, if it offers one, would give something the skill can read; no change to Tidepool's page was made (its cards are 153 px). Both pictures are in the report, beside the reason.
- **Flagged "more alike another reference page" (10 pairs):** the skill flags a pair when its Tidepool page resembles another original more than its own. The flags come from shared frames: the Spotify player pages share one frame (library pane, header, table), so album, playlist, search-all and search-shows score alike one another; Apple's show and episode pages share a rail and header; Pocket Casts' pages share a rail and a list. Flags: album, episode, home, new-releases, plan, playlist, search-all, search-shows, show and upnext. Each pair's two pictures were compared side by side in the earlier run (the same pictures for the eight pairs whose capture did not change); for the new playlist and podcasts captures the Tidepool and original pictures were viewed here. This is the contributor's and the builder's own check, not an independent one.
- **Pairs that are Tidepool pages with no original:** see [Pairs not measured](#pairs-not-measured-na-with-the-reasons).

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
| Picture credits (`#/credits`) | Tidepool's own page; the original platforms have none. |
| Account menu and the member list | A small dialog in Tidepool; no matching page. |
| Not-found, empty, read-only and phone-size states | Tidepool's own states; screenshots are in `docs/validation/tidepool/evidence/`. No phone references were saved, so no phone pairs are measured. |

## Privacy: what was covered in the reference pictures

Eleven of the 13 stored originals (all but the two Apple Podcasts pages, saved signed out) were saved from the contributor's signed-in sessions. A reference picture never shows the account's personal or personalised areas. After measuring, and before the picture is taken (so no fact or score changes), `capture/measure.py`:
- **blurs** every third-party photo and piece of artwork (`img`, `picture`, `video`, `canvas`, `iframe`, and elements with a background image) and every element whose text, `aria-label`, `title` or `alt` carries the account holder's name (the name is given on the command line of the capture and is not stored);
- **covers with an opaque flat box** (not a blur): Spotify's Your Library sidebar with its entries; the account button (Spotify's and Pocket Casts'); the Home shelves made for the account ("New releases for you", "Recents", "Episodes you might like" and any heading with "for you", "recent", "your", "made for", "jump back", "because you", "based on", "continue", "more like"); a Following or Saved button; on Spotify's account overview the plan card and the account, payment, security and advertising groups; on Pocket Casts the followed shows' tiles, the queue's and new releases' episode rows and thumbnails, and the player bar at the bottom (what is playing).

`reference.cleaning.json` records, per page, what was removed (Pocket Casts' cookie bar), what was blurred and what was covered. The pictures were regenerated on 2026-12-06 for all 13 pairs (the facts are identical to the earlier run's for the 11 pairs whose capture did not change). The earlier blur-only pictures were replaced; they are not part of the history that would be pushed (the unpushed commits were squashed and the old pictures are reachable only from a local backup tag, which is never pushed).

**Viewing.** After the final regeneration each of the 13 stored reference pictures was viewed at full size, one by one, in the files as stored under `report/shots/` (not a sample), by the builder; and the facts files, the report, this README and the whole branch diff were searched for the account holder's name, e-mail addresses and home-directory paths (none left). The earlier claim that every stored picture had been looked at at full size referred to the previous regeneration, not to the final one; this section replaces it. The saved pages hold no e-mail address, phone number, card or billing detail in the measured 2,400 px except in the covered account overview groups. The playlist's own page address is not recorded (`measure.py` lists it as a placeholder), because it carries an account identifier. The MHTML files stay outside the repository.

## How it was measured

From the repository root, with Playwright 1.56.0 (Python 3.13.18), installed Google Chrome 158.0.8127.108 (`channel="chrome"`, headless), Node v22.23.5, and the public Web Host of this branch.

```sh
L=apps/tidepool/evidence/layout
S=<checkout of main>/skills/env/skills/gui-layout-compare/scripts      # the skill, unmodified
node apps/tidepool/examples/web.cjs --run layout --port 8863              # evaluation dataset, Priya's account, default clock; prints the access URL
LAYOUT_SCRIPTS=$S PRIVATE_NAME_RE='<the account holder's name>' python3 $L/capture/measure.py ref $L/reference.json $L/shots-ref --mhtml <folder of the .mhtml files>
LAYOUT_SCRIPTS=$S python3 $L/capture/measure.py app $L/candidate.json $L/shots-app "$ACCESS_URL"
sh $L/capture/slim.sh $L/shots-*/*.jpg
python3 $S/layout_compare.py $L/reference.json $L/candidate.json --title "Tidepool Audio and the original platforms (1360 x 900)" > $L/layout-compare.txt   # also writes $L/report/
python3 $L/capture/finish.py $L
```

- **Tidepool's state:** the evaluation dataset (`apps/tidepool/data/evaluation/`, fully synthetic) at its clock, Nov. 24, 2026, 7:00 PM Pacific, in Priya's account. Each route is opened directly; a page is measured once `#app` reports a finished render (`aria-busy="false"`), 1,500 ms after the skill's own load wait.
- **Reference side:** each saved page is opened from its file at 1360 x 900 and measured 2,500 ms after the skill's load wait. `capture/measure.py` removes Pocket Casts' cookie bar (it changed the Up Next content from 983 to 963 px), measures again, and then blurs and covers as in the Privacy section. The pair `playlist` is read from `playlist-new.mhtml` and `podcasts` from `podcasts-new.mhtml` (the `FILES` table in `measure.py`); `plans` has no entry. Every facts file has `facts_version` 9. A page named only by its file name is recorded as `<NAME>.mhtml`.
- **Pictures:** the skill saves JPEG at quality 70 (first 2,400 px); `capture/slim.sh` optimises them losslessly; `capture/finish.py` stores each once under `report/shots/` and, for an unscored pair, copies both pictures into its card in the report (the skill's report shows only the reason).
- **Measured:** on 2026-12-06 (UTC). The 11 pairs whose capture did not change keep the facts of the earlier run (evening of 2026-12-06, on the package with the artist page's Popular list; an inline style on the episode notes, tried and reverted because the page's Content Security Policy blocks inline styles, never took effect); all 13 reference pictures were regenerated with the covers, and the references' facts were measured again and found identical for those 11 pairs. `playlist` and `podcasts` were measured again on both sides (`measure.py ... --only playlist`, then `--only podcasts`) against the same, unchanged Tidepool pages. The references were saved on 2026-12-06, from 13:56 local time; the three replacement captures later the same day.
- **History:** the commits of this package that were not yet pushed were squashed after this fix, to drop the earlier reference pictures from what would be pushed. The tests of the package ran once, on the final tree after the squash (`docs/validation/tidepool-v1.0.0.md` has the commit and counts).
- **Reproducing:** `layout_compare.py ... --no-report` on the committed facts files reproduces `layout-compare.txt` byte for byte; its text does not depend on the pictures.

## The files

| File | What it is |
| --- | --- |
| `reference.json`, `candidate.json`, `layout-compare.txt`, `report/index.html` | The facts of both sides, the scores and the side-by-side report |
| `reference.cleaning.json` | For each reference page: what was removed, the facts that removal changed, and what was blurred |
| `report/shots/` | The 26 measured pictures (13 originals, 13 Tidepool pages), stored once; the facts' `shot` paths point here |
| `capture/measure.py`, `capture/slim.sh`, `capture/finish.py` | The capture, cleaning and blur script; the lossless picture slimmer; the step that stores each picture once |
