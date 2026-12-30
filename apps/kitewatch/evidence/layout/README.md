# Kitewatch layout comparison

This folder is a measured comparison of Kitewatch's web page with YouTube, made with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, unchanged, as on `main` at `a53babc`). It follows `docs/gui-standard.md` part 3 on `main` at `4d815e7`.

- **What it measures:** the structure the browser laid out on both sides (top bar, side rail, columns, cards, list rows, picture share), scored from 0 to 1.
- **What it is not:** an App acceptance result. The scores support the layout review; acceptance follows the implementation checklist. It does not replace the reference and implementation screenshots of the GUI evidence index.
- **The report pages:**
  - [`report/index.html`](report/index.html) (desktop) and [`phone/report/index.html`](phone/report/index.html) (phone) show each pair side by side with its structure table.
  - GitHub shows an HTML file as source, so open them from a checkout.

## Result

**This code (`3b961f8`: the Save dialog, typed words, removed videos, descriptions, lost answers, focus and presses, with `db5e595` and `55d8548`).** No pair was captured again. The 21 measured pages, 12 desktop and 9 phone, were opened on `504f94d` and on `3b961f8`: the same elements in the same places, with the same sizes, text, colours and reads. Four watch pages gain a `data-draft` attribute on the transcript search box, and after a transcript search the focus ring now shows on its button. Every score stands: desktop 0.75 (0.7476) over 12 pairs, phone 0.86 (0.8603) over 9.

**Code `0327f50` (records made at one instant keep the order they were made, unsaved input stays when the page is drawn again, and a panel closed without saving gives up what was typed, with `31f52ba` and `e5f19bd`; superseded in this branch by `3b961f8`).** No measured page changed, so no pair was captured again. At rest every page draws the same markup and styles: the page's fields only gain a `data-draft` attribute, and the new behaviour acts only when a page is drawn again or a panel is closed. Every list read on Ines's evaluation seed at its clock gives the same records in the same order as before (one SHA-256 over every affected read, on the code before and after). So every facts file, score, report and picture stands: desktop 0.7476, phone 0.8603.

**Code `9b4c9b2` (channel banners and the guide's subscriptions, with `fccdb21` and `7c46f60`; superseded in this branch by `0327f50`).** Two changes reach measured pages. The guide now lists the subscribed channels under its first items, on every desktop page that shows the guide; the channel page shows a banner above the channel's picture and name, at both widths. So the 9 desktop pairs whose Kitewatch page shows the guide, and the phone channel pair, were captured again with their pictures from a clean copy of `9b4c9b2` (a detached git worktree), with that copy's unchanged `capture/kitewatch.py --shots` (`--only home,search,channel,subscriptions,notifications,history,playlists,watch-later,playlist --port 8946`, and `--phone --only channel --port 8947`, into a folder outside the package), Python 3.13.18, Playwright 1.56.0 and installed Google Chrome 159.0.8154.113.
- **Facts:** `capture/merge_facts.py same` finds 8 of the 9 desktop pages unchanged: the skill measures the side rail by its width (240 px), which the list does not change. The channel page changed, desktop and phone: it is taller (desktop 1695 to 1880 px, phone 6277 to 6344 px) and its picture share moved (desktop 34.6% to 40.6%, against YouTube's 49%; phone 57.0% to 52.3%). Its two entries in `candidate.json` and `phone/candidate.json` now hold these facts, with their `shot` unchanged.
- **Scores:** desktop channel 0.83 to 0.84 (0.8287 to 0.8444), desktop average 0.7463 to 0.7476, still 0.75 over 12 pairs; phone channel stays 0.72 (0.7228), phone average 0.86 (0.8603). Every other score stands. `layout-compare.txt` and `phone/layout-compare.txt` are `layout_compare.py --no-report`'s output, and differ from the earlier ones only in the channel pair.
- **Pictures:** the 9 desktop pictures and the phone channel picture of `report/shots/` and `phone/report/shots/` show the guide's list or the banner, and replace the old ones under the same names. The 3 watch-page pairs (no guide there) and the other 8 phone pairs (the guide is a closed drawer) did not change, and keep their facts and pictures.
- **Report pages:** `report/index.html` and `phone/report/index.html` were built again by `layout_compare.py --report` into a folder outside the package, with their titles, and their picture links point at the committed copies, as `capture/finish.py` points the facts files. They differ from the earlier pages only in the build time and the channel pair.

**Code `60a7cfb` (superseded in this branch).** It changes which read may draw the page, never what a page draws: no markup and no style changed since `0e415e4` (next paragraph), so every facts file, score and picture stands: desktop 0.7463, phone 0.8603.

**Code `0e415e4` (superseded in this branch).** It dims a disabled write control. At rest, only a playlist's first "Move up" and last "Move down" are disabled; the browser already drew them grey, and now their border is lighter too. Every page of every pair, 12 desktop and 9 phone, was captured again with its picture (`capture/kitewatch.py --shots`, `--port 8947`, and `--phone --port 8948`, outside the package). The facts of all 21 pages are identical to `candidate.json` and `phone/candidate.json`, the address aside, so every score stands: desktop 0.7463, phone 0.8603. 11 pictures are byte-identical. The other 10 differ by at most 39 of 255 on at most 472 pixels: the noise of photographs encoded again and, on the playlist and Watch Later pages, those two buttons' lighter border. None was replaced.

**Code `9efa964` (superseded in this branch).** It changes the read-only banner (no measured page is read-only), how the page holds its busy state while reads and writes are out, and a catalogue field no page reads. Every page of every pair, 12 desktop and 9 phone, was captured again with its picture (`capture/kitewatch.py --shots`, `--port 8946`, and `--phone --port 8947`, outside the package). The facts of all 21 pages are identical to `candidate.json` and `phone/candidate.json`, the address aside, so every score stands: desktop 0.7463, phone 0.8603. 12 pictures are byte-identical, and the other 9 differ by at most 39 of 255 on at most 367 pixels; none was replaced.

**Code `3582573` (superseded in this branch).** It changes how the search, Playlists and watch pages read their rows (from the list tools, not one read per row), not what they draw, and the 17 PeerTube channels lose a description that no measured page shows. Every page of every pair, 12 desktop and 9 phone, was captured again with its picture (`capture/kitewatch.py --shots`, `--port 8946`, and `--phone --port 8947`, outside the package). The facts of all 21 pages are identical to `candidate.json` and `phone/candidate.json`, the address aside, so every score stands: desktop 0.7463, phone 0.8603. 12 pictures are byte-identical, and the other 9 differ by at most 39 of 255 on at most 205 pixels, the noise of photographs encoded again; none was replaced.

**Code `dea2d2c` (superseded in this branch).** It changes the browser test and one description that no measured page shows: its video is not in the measured search or channel, is not the measured watch page, and is the 539th of Ines's 545 History rows. So every committed facts file, score and picture stands: desktop 0.7463, phone 0.8603.

**Code `21da1c8` (superseded in this branch).** Every page of every pair, 12 desktop and 9 phone, was captured again with its picture (`capture/kitewatch.py --shots`, `--port 8946`, and `--phone --port 8947`, into a folder outside the package). The facts of all 21 pages are identical to `candidate.json` and `phone/candidate.json`, the address aside, so every score stands: desktop 0.7463, phone 0.8603. Compared pixel by pixel with the committed pictures, 10 are byte-identical, and in the other 11 no pixel differs by more than 39 of 255 in any colour, on at most a few hundred pixels: the noise of photographs encoded again, not a changed title. So the committed pictures stand, and none was replaced.

**Code `d32222c` (superseded in this branch).** The channel and History pairs, whose Kitewatch lists held two titles this code writes anew ("Mars PIA26551 zoom and pan", "Happy 250th to the U.S.A."), were measured again with their pictures, desktop and phone (`capture/kitewatch.py --only channel,history --shots`, `--port 8946`, and `--phone --port 8947`). `capture/merge_facts.py same` finds their facts unchanged (2 of 2 pages, each side), so every score stands: desktop 0.7463, phone 0.8603. The new History pictures are byte-identical to the committed ones. The two channel pictures in `report/shots/` (`app-49fac404….jpg`, desktop and phone) now show the new title and replace the old ones under the same names; `candidate.json` is unchanged.

**Code `caa3a2b` (superseded in this branch).** Its changes reach pages a pair measures: titles, descriptions and topics in the data (the watch page shows the topics as hashtags), a hidden loading bar under the top bar, and the guide drawer's Escape and outside click. So every page of every pair, 12 desktop and 9 phone, was measured again on `caa3a2b` with `capture/kitewatch.py` (`--port 8946`, and `--phone --port 8947`, into files outside the package), and `capture/merge_facts.py same` found the facts of `candidate.json` and `phone/candidate.json` unchanged: 12 of 12 pages and 9 of 9. So every facts file, score, report and picture in this folder stands as measured on `1544dd5` (below): desktop 0.7463, phone 0.8603.

**Code `7624e29` (superseded in this branch).** Only the History page changed in a way a pair could see: its two date pickers gained `min` and `max`. It was measured again on `7624e29`, desktop and phone, with `capture/kitewatch.py --only history` (`--port 8946`, and `--phone --port 8947`, into files outside the package), and `capture/merge_facts.py same` found the facts of `candidate.json` and `phone/candidate.json` (1 of 1 page the same, each side). So every facts file, score, report and picture in this folder stands as measured on `1544dd5` (next paragraph). The other changes of `7624e29` show only in error states, input bounds and a redirect, which no pair measures.

**Code `1544dd5` (the re-review fixes of 2026-12-16).** Kitewatch's side of every pair, 12 desktop and 9 phone, was measured again on 2026-12-16 on the code commit `4b23a6e`, again on `136ea36`, which changed 16 titles, and again on `1c9f8a2` and `23f4ece`, which add refusals in place and a Host restart (error states and input caps, which no pair shows), with the same facts all four times, and again on `1544dd5`, whose data changes (titles, and 7 videos the trim moved) changed only the Watch Later page's facts, desktop and phone (desktop 0.6641 to 0.6651) (`capture/reuse_refs.py`, then `capture/kitewatch.py` with `--port 8946` and, `--phone`, `--port 8947`, then `layout_compare.py` and `capture/finish.py`, as under "Commands"), against the committed YouTube facts and pictures, which are unchanged. The fixes changed titles (identifiers removed), descriptions (line breaks), which videos the trim keeps and their pictures, so the facts of 11 pages changed (desktop: home, search, history, Watch Later, playlist; phone: search, channel, playlist, home, history, Watch Later). Every page's score is the same as before to two decimals except desktop `watch-later`, which went from 0.66 to 0.67 (0.6641 to 0.6651) on `1544dd5`: desktop 0.7463 (0.7454 before), phone 0.8603 (0.8601 before). `candidate.json`, `phone/candidate.json`, both `layout-compare.txt`, both reports and the Kitewatch-side pictures are from this run; the older packages' files are unchanged. The text below describes the earlier measurements of this revision.

**This package (revision of 2026-12-14, the real catalogue, with the fixes of 2026-12-15).** Kitewatch's side of every pair was measured again on Ines Calder's evaluation seed, which now holds the real catalogue, against the committed YouTube facts. The fixes of 2026-12-15 changed the data of one measured page, the Jet Propulsion Laboratory's channel, whose pair was measured again on the final catalogue (see "What was measured, and how"): its facts are those of the package of 2026-12-14. The references are unchanged: every reference fact and picture is byte for byte that of the earlier rounds (see "Each picture is stored once").

**Desktop, 1360×900: pass.**
- Average 0.75 over 12 of 12 pairs, against the pass mark of 0.50 (0.7476 unrounded on `9b4c9b2`, `0327f50` and `3b961f8`; 0.7463 on `1544dd5` to `60a7cfb`; 0.7462 on `136ea36` to `23f4ece`). The lowest pair is `search`, 0.60.
- The run is complete: every requested pair is measured and scored, and `layout_compare.py --json` reports `complete: true`, `status: pass`.

**Phone, 390×844: pass.**
- Average 0.86 over 9 of 9 pairs. The lowest pair is `channel`, 0.72. Complete.

**Qualitative pairs.** A pair is labelled *qualitative* when its two sides show different data, and that difference, not the layout, explains its lowest-agreeing rows. A qualitative pair stays in the average. The rule was applied to every pair, desktop and phone:
- **`search` (desktop, 0.60): qualitative.** The YouTube results for "card scraper sharpening" include a shelf of Shorts. Its tall cards (202×380 px, five across) give the pair's three lowest rows: cards across, card width and card height, 0% each. Kitewatch's catalogue holds no Shorts, so its results have no such shelf. The two sides also search different words ("card scraper sharpening" on YouTube, "skywatching" on Kitewatch), so their rows and snippets differ.
- **`history` (desktop, 0.64): qualitative.** The reference account's watch history includes a shelf of Shorts (tall cards, 214×393 px), which gives the same three lowest rows at 0%. Kitewatch's history has no Shorts to show.
- **No other pair is qualitative.** Their lowest rows come from the layout:
  - the chip row under YouTube's top bar on Home and the notifications page;
  - YouTube's three cards across against Kitewatch's four;
  - large channel avatars and descriptions in YouTube's subscription list;
  - the related videos in YouTube's watch-page column, where Kitewatch starts with chapters and the transcript;
  - the playlist pages' header panel;
  - full-width cards against compact rows on the phone channel page.

  Each pair's worst rows are in `layout-compare.txt` and `phone/layout-compare.txt`.
- **Without the two qualitative pairs,** the desktop average would be 0.77. It is reported with them, as the rule says.

**What changed for this measurement:**
- **The data:** Ines's evaluation seed is now real: channels from Wikidata and PeerTube, and their own videos and frames from Wikimedia Commons and PeerTube.
  - The pages measured follow the scenario: search results for "skywatching"; the Jet Propulsion Laboratory's channel page; the watch page of *What's Up: November 2026* (as it opens, with its transcript searched for "meteors", and after Ines posts a question); and the public playlist Night-sky guides (`pl-ines-joinery`).
  - The signed-in pages (Home, Subscriptions, the bell's panel, History, Playlists, Watch Later) are Ines's.
- **The page:**
  - card, row and search-result titles take at most two lines, as on YouTube;
  - the phone subscription rows keep each channel name whole: the picture sits beside the name, with the notices menu and Unsubscribe on a second short line. Measured on Ines's 16 subscriptions, 15 rows are 64 px high and NASA's is 84 px, because its full name takes two lines. The pair scores 0.93.
  - The page also has a footer with the Picture credits link, and per-page tab titles. The skill does not measure these.
  - The channel page shows 100 videos, then Show more to the last; the Jet Propulsion Laboratory's channel, the one measured, has fewer than 100, so it shows no Show more.
  - **The pictures (revision of the audit, 2026-12-14):** every channel picture is now a photograph with no face, logo or readable text: 21 named Commons photographs (20 that fit a channel, and Fennel Ridge Skywatch's) and 6 Wikidata photographs, 27 in all. 461 videos show one of their own frames in place of a title, logo or warning card (the App README's Pictures). Search matches whole words. Every pair scores what it scored on the package of 2026-12-14, to two decimals. A few facts moved with the content: the page heights of Home and the notifications panel, and the playlist pages' height and picture share.
- **The tools:** Python 3.13.18, Playwright 1.56.0 (the skill CI's pin, in a fresh virtual environment) and installed Google Chrome 158.0.8127.108 (`channel='chrome'`, headless). The skill's scripts are unchanged.

**Every score is that of the screen it is shown with.** The report pages (`report/index.html`, `phone/report/index.html`) show this package's Kitewatch pictures, taken in the same run as its facts. The validation documents and the GUI evidence index quote the scores of `layout-compare.txt` and `phone/layout-compare.txt`.

| Pair | YouTube page and state | Kitewatch page and state (this package) | `2423c8f` (reviewed package, authored catalogue) | **this package** |
| --- | --- | --- | ---: | ---: |
| home | Home feed, signed in (MHTML) | `#/home` | 0.82 | **0.81** |
| search | Results for "card scraper sharpening", scrolled through 2400 px and back | `#/search/skywatching` | 0.64 | **0.60** (qualitative) |
| channel | The channel's Videos tab, scrolled | `#/channel/ch-nasa-jpl` (Jet Propulsion Laboratory) | 0.84 | **0.84** |
| watch | Watch page `zsIf7zoJEiA` as it opens | `#/video/vid-c202766198` (*What's Up: November 2026*) | 0.71 | **0.70** |
| transcript | The same page after "more", then "Show transcript" | The same video, transcript searched for "meteors" (not YouTube's state: see "The transcript pair") | 0.93 | **0.93** |
| comments | The same page scrolled until its comments load, back at the top | The same video after Ines posts a question | 0.90 | **0.90** |
| subscriptions | All subscriptions (`/feed/channels`), signed in (MHTML) | `#/subscriptions` | 0.66 | **0.66** |
| notifications | The Home feed with the bell's Notifications panel open, signed in (MHTML, saved 2026-12-05) | `#/home` with the bell's notifications panel open | 0.79 | **0.77** |
| history | Watch history with its controls column, signed in (MHTML) | `#/history` | 0.65 | **0.64** (qualitative) |
| playlists | The playlist grid (`/feed/playlists`), signed in (MHTML) | `#/playlists` | 0.72 | **0.72** |
| watch-later | Watch later (`/playlist?list=WL`), signed in (MHTML) | `#/playlist/pl-ines-watch-later` | 0.67 | **0.67** |
| playlist | A public playlist of the same channel (3 videos, the watched one first) | `#/playlist/pl-ines-joinery` (Night-sky guides) | 0.73 | **0.72** |
| **desktop average** |  |  | **0.75** | **0.75** |
| phone: search | `m.youtube.com` results for the same words | `#/search/skywatching` | 0.81 | **0.82** |
| phone: channel | `m.youtube.com` Videos tab of the channel | `#/channel/ch-nasa-jpl` | 0.73 | **0.72** |
| phone: watch | `m.youtube.com` watch page | `#/video/vid-c202766198` | 0.93 | **0.95** |
| phone: playlist | `m.youtube.com` public playlist | `#/playlist/pl-ines-joinery` | 0.96 | **0.89** |
| phone: home | `m.youtube.com` Home feed, signed in (MHTML) | `#/home` | 0.85 | **0.84** |
| phone: subscriptions | `m.youtube.com` All subscriptions (`/feed/channels`), signed in (MHTML) | `#/subscriptions` | 1.00 | **0.93** |
| phone: history | `m.youtube.com` Watch history, signed in (MHTML) | `#/history` | 0.80 | **0.79** |
| phone: playlists | `m.youtube.com` Playlists (`/feed/playlists`), signed in (MHTML) | `#/playlists` | 0.86 | **0.86** |
| phone: watch-later | `m.youtube.com` Watch later (`/playlist?list=WL`), signed in (MHTML) | `#/playlist/pl-ines-watch-later` | 0.97 | **0.94** |
| **phone average** |  |  | **0.88** | **0.86** |

The `2423c8f` column is the package Chenngzz reviewed on 2026-12-09, on the catalogue authored for Kitewatch before the real one: its Kitewatch facts are `candidate-2423c8f.json` and `phone/candidate-2423c8f.json`, scored in `layout-compare-2423c8f.txt` and `phone/layout-compare-2423c8f.txt` against the same references.

**Pairs the tool marks "more alike another reference page" in this package: 14 (9 desktop, 5 phone).** The `!` marks are the same 14 as in the layout files of an earlier local amend of this revision (not in this branch), measured on its working tree on 2026-12-14. Against `2423c8f`, phone `playlist` is newly marked and phone `watch` no longer is. YouTube's pages share one frame (the top bar, the guide, and one grid or list beside it), so a Kitewatch page can measure a little closer to another YouTube page than to its own. Each pair's two pictures were looked at side by side, and each shows the same page on both sides.

| Pair | Own score | Nearest other reference | Why it is nearer |
| --- | ---: | --- | --- |
| channel | 0.84 | playlists (0.91) | Both are grids of cards beside the guide; both channel pages have a banner, and YouTube's adds tabs above its grid. |
| comments | 0.90 | watch (0.92) | The same watch page; posting a comment changes only the column under the player. |
| history | 0.64 | playlist (0.88) | A list of rows with a side column, like the playlist page; the reference's Shorts shelf lowers its own score (qualitative). |
| home | 0.81 | playlists (0.89) | Both are card grids under the top bar; YouTube's Home has a chip row and three cards across, Kitewatch four. |
| notifications | 0.77 | playlists (0.89) | The Home grid behind the open panel, as above. |
| playlists | 0.72 | history (0.75) | Both sides are card grids beside the guide. YouTube's grid sits under a title and a sort menu and has paler cards, and the two scores differ by 0.03. |
| search | 0.60 | watch-later (0.89) | Result rows of picture and text, like Watch later's rows; the reference's Shorts shelf lowers its own score (qualitative). |
| subscriptions | 0.66 | watch-later (0.75) | A list of rows; YouTube's subscription rows carry large avatars and descriptions. |
| watch | 0.70 | transcript (0.92) | The same watch page; the transcript state differs only in its column. |
| phone: channel | 0.72 | home (0.89) | Kitewatch's phone channel page lists full-width cards like Home; YouTube's uses compact rows. |
| phone: history | 0.79 | channel (0.92) | Both are one-column lists of video rows. |
| phone: playlist | 0.89 | watch-later (0.91) | The public playlist and Watch Later are the same page on the phone; the gap is 0.02. |
| phone: playlists | 0.86 | home (0.92) | Full-width cards in one column, as on Home. |
| phone: search | 0.82 | home (0.91) | Full-width result cards in one column, as on Home. |

## Historical results

The rest of this section describes the earlier rounds, kept for history. Their facts and scores are in the `candidate-*.json` and `layout-compare-*.txt` files of this folder. They were measured on the authored catalogue against the references of their day. Those are today's references, except the desktop notifications pair, which was then scored against YouTube's You page with the panel open (see "Checked on the committed files"):
- `2d18a4c`, the package before the picture revision: 0.66 desktop, 0.65 phone;
- `02c2f99`: 0.66 desktop, 0.66 phone;
- `2a3c2bd`: 0.70 desktop, 0.68 phone;
- `2423c8f` (the picture revision of 2026-12-05 and its follow-ups): 0.75 desktop, 0.88 phone.

**What changed in the picture revision (`60928623`):**

- **Pictures:** every video, channel and commenter picture is a real photograph from Wikimedia Commons (see the App README's Pictures). The pictures of this page are not blurred in the report, as before.
- **Phone top bar:** one 48 px row (menu, name, search, bell, Refresh) like YouTube's, with the search box behind a button and the guide as a drawer the menu opens. It was 103 px with the guide row under it.
- **Phone subscriptions:** plain rows under 80 px, with no panel round them. This pair rose from 0.30 to 1.00.
- **Watch page:** a "More from <channel>" section of up to six videos, under the transcript on desktop and after the description on a phone. The phone watch pair rose from 0.47 to 0.93.
- **History:** one column, with the management panels as a short bar above the list, 800 px wide. The desktop pair rose from 0.50 to 0.65.
- **Notifications reference:** the YouTube side of the notifications pair is now the Home feed with the bell's panel open (two notifications, everything personal blurred), saved again on 2026-12-05. Its facts and picture replaced the You page's; only that pair's reference changed, and the pair rose from 0.63 to 0.79. The saved page stays outside the repository.
- **Warnings:** the tool marks 14 of the 21 pairs "more alike another reference page" (9 desktop, 5 phone), against 15 before.

**What changed in `3efe9f3` and `ee0eeb7`:** where Home's ⋮ menu opens (right under ⋮, or above it when the window has no room below; `3efe9f3`) and the bell panel's height at phone width (`ee0eeb7`). The facts are taken with every menu and panel closed, and Kitewatch's side measured again on `ee0eeb7` is byte-identical to `candidate.json` and `phone/candidate.json` (lesson 14; see the evidence index).

**What changed in `07aa119`:** Kitewatch's page was unchanged.
- **Phone:** the phone run gains five signed-in pairs: Home, Subscriptions, History, Playlists and Watch later of YouTube's phone site, saved by the contributor. YouTube's phone site has no bell, and its notifications address opens an empty page, so Notifications has no phone pair (N/A, below).
- **Pictures:** the six desktop signed-in pictures are taken again from the same files, with a treatment that keeps YouTube's own menus, buttons and headings readable; their facts are unchanged.
- **Scripts:** `capture/youtube.py` and `capture/kitewatch.py` take `--only`, and `capture/merge_facts.py` adds pages to a facts file (or checks that pages measured again have the same facts), so pages are added without measuring the others again.

**What changed for `484755f`:**
- **Messages:** the status line under the top bar ("Up to date.") is gone. A message shows only when something happens, as a toast at the bottom left, as on YouTube.
- **Phone:** the pinned player now sits directly under the top bar, so the skill measures them together as the top bar, as it does YouTube's: 300 px (the skill's cap; the bar and player are 323 px) against 267. The phone watch pair rose from 0.38 to 0.47.
- **Desktop:** the pairs move by at most 0.01.

**What changed for `2a3c2bd`:**
- **Notifications:** a bell in the top bar opens a notifications panel like YouTube's over the page. Its rows show the channel's picture, the text, the age and the video's picture.
- **Playlists:** playlist rows show 192×108 pictures (YouTube's count as pictures; 160×90 ones fall under the skill's 100-px minimum), and the header card has the first video's picture behind it.
- **Phone:** the player is pinned under the top bar.
- **Earlier packages:** `02c2f99` scores like `2d18a4c` because its layout did not change, and the skill counts `2d18a4c`'s canvas drawings as pictures too.

**The "!" marks in the report:** several pairs are marked "more alike another reference page". YouTube's pages share one frame (the top bar, the guide and a grid or list beside it), so a Kitewatch page can measure a little closer to another YouTube page than to its own. The pictures of every pair are in the report; the audit of this revision (below) looked at them.

**The 14 marked pairs at the picture revision:** each pair's own score against the nearest other reference page. Every gap is the frame the pages share (top bar, guide, one grid or list). The contributor put each pair's two pictures side by side and looked at them (see the audit below).

| View | Pair | Own score | Nearest other page | Its score |
| --- | --- | ---: | --- | ---: |
| desktop | channel | 0.84 | playlists | 0.92 |
| desktop | comments | 0.90 | watch | 0.91 |
| desktop | history | 0.65 | playlist | 0.87 |
| desktop | home | 0.82 | playlists | 0.91 |
| desktop | notifications | 0.79 | playlists | 0.91 |
| desktop | playlists | 0.72 | history | 0.75 |
| desktop | search | 0.64 | playlist | 0.82 |
| desktop | subscriptions | 0.66 | watch-later | 0.75 |
| desktop | watch | 0.71 | transcript | 0.93 |
| phone | channel | 0.73 | home | 0.92 |
| phone | history | 0.80 | channel | 0.94 |
| phone | playlists | 0.86 | home | 0.92 |
| phone | search | 0.81 | home | 0.90 |
| phone | watch | 0.93 | search | 0.97 |

## Audit of the picture revision (2026-12-05, historical)

This audit describes the earlier package `2423c8f` and its photographs. Done by the contributor's session on the committed files, before the revision was submitted; it is not an independent review.
- **The marked pairs:** each pair's two pictures (reference on the left, Kitewatch on the right) were put side by side and looked at: the desktop channel, history, home, notifications, playlists, search, subscriptions and watch pairs (at the measurement before the last one), the desktop comments pair and the phone channel, history, playlists, search and watch pairs. Each shows the same kind of page on both sides: a channel's videos, a history list, the home feed, the notifications panel over a page, the playlist grid, search results, the subscription list, and a watch page.
- **The three pairs the reviewer named:** phone subscriptions, phone watch and desktop history show the same page on both sides (history: the reference has its controls beside the list; Kitewatch has them in a bar above it).
- **The pictures:** all 746 photographs were looked at on contact sheets and run through a face detector (see the App README's Pictures); 139 Commons files were rejected, 22 of them after an independent audit found brands, readable text or a plate.
- **What was not done:** a person who did not write the code has not looked at the pairs or the photographs.

## Coverage

**Desktop:** the 12 pairs cover **10 distinct YouTube pages** and **9 of Kitewatch's 11 routes (10 URLs)**.
- The watch, transcript and comments pairs are three states of one YouTube page and one Kitewatch route.
- The two playlist pairs share Kitewatch's playlist route, as Watch Later and a public playlist.
- The notifications pair is Kitewatch's Home with the bell's panel open, as YouTube's panel opens over the page under it. The full notifications page, `#/notices`, is the panel's See all.

Averaged both ways, on this package:
- per pair: 0.746 (12 pairs);
- per page, with the three watch states as one page: 0.725 (10 pages).

The average does not cover the whole GUI. The two routes without a pair are N/A, below.

**Phone:** 9 pairs on 9 pages and 8 routes; 0.860 either way. Notifications has no phone pair (N/A, below).

## N/A pairs

These are left out of both measurement lists, as the skill and the standard say. The same table, word for word, is in the GUI evidence index, the validation report and the reply.

| Kitewatch page | Why there is no YouTube pair | Alternative proposed to the reviewer |
| --- | --- | --- |
| Feedback (`#/feedback`) | YouTube has no page that lists single "Not interested" or "Don't recommend channel" choices. They can only be cleared all at once, in Google's My Activity. | The Home pair, where the ⋮ menu with both choices is, the menu open in the GUI evidence (E1 step 2), and the sequences W4 and C4. |
| Supervision (`#/supervision`) | The contributor manages no supervised (family) account, so the parent's settings page cannot be opened. | The YouTube Help article on supervised accounts, kept as labelled context only and never as a pair, as the proposal names it, and the sequences E3, W6 and C6. |
| Empty watch history (`#/history` with no rows) | YouTube shows an empty watch history only for an account that has never watched anything. Signed out, the page is a sign-in prompt, not an empty history. The contributor's account has a history, and clearing it would delete it. Kitewatch's empty state is S4 step 1. | Kitewatch's empty History in S4 step 1. The paused History has a YouTube reference beside Kitewatch's ("Dialog and error references" in the GUI evidence index). |
| Phone: Notifications (`#/notices` at 390×844) | YouTube's phone site has no bell in its top bar, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). | Kitewatch's Notifications page at 390×844 in M1 step 8 (m1-08.jpg), and the desktop notifications pair, which is scored (the bell's panel over the page). |

## Pairs below or near the pass mark

On this package no pair is below 0.60. The lowest are desktop `search` (0.60) and `history` (0.64), both qualitative (above), then desktop `subscriptions` (0.66) and `watch-later` (0.67) and phone `channel` (0.72). The worst rows of each pair are in [`layout-compare.txt`](layout-compare.txt) and [`phone/layout-compare.txt`](phone/layout-compare.txt).

**Phone subscriptions (0.93; 1.00 on `2423c8f`):** the review asked that channel names stay whole there.
- **The cost:** a first fix let the row wrap onto a second line, which made each row 103 px tall. The skill then counted the rows as cards, and the pair fell to 0.42.
- **What the page does now:** the picture sits beside two short lines, the whole name, then the notices menu and Unsubscribe. Each row is 64 px high, or 84 px where a long name takes two lines (NASA's), a plain list row like YouTube's.
- **What still differs:** the content's left edge and width, because the rows are narrower than YouTube's.

**The three pairs the reviewer named in the earlier round** keep their scores on the real data: phone subscriptions 0.93 (it was 0.30 before the picture revision), phone watch 0.95 (0.47) and desktop history 0.64 (0.50).

## The transcript pair

It is the one pair not in the same state on both sides, recorded here as a known difference:
- **YouTube:** the watch page after "more", then "Show transcript": the transcript open, unfiltered.
- **Kitewatch:** its watch page opens with "In this video" on the transcript, unfiltered, which is YouTube's state above; the watch pair shows it. The transcript pair shows the next step of example request 2, the transcript searched for "meteors".
- **Why it stays:** YouTube's transcript was not searched when the references were captured, and an unfiltered Kitewatch transcript would make the pair a copy of the watch pair. Its score (0.93) compares the two states as they are.

## What was measured, and how

| Item | Value |
| --- | --- |
| Skill scripts | `layout_facts.py`, `layout_compare.py` and `layout_report.py`, unchanged (`git diff a53babc -- skills/` is empty). The capture scripts in `capture/` import the skill's own `FACTS`, `CHALLENGE`, `load`, `click`, `shoot`, `shot_name` and `summary`, so every state is measured exactly as `layout_facts.py` measures a page. |
| Python, Playwright, browser | This package (2026-12-14): Python 3.13.18, Playwright 1.56.0 (the skill CI's pin, in a fresh virtual environment), installed Google Chrome 158.0.8127.108 (`channel='chrome'`, headless), never Playwright's bundled shell. The channel pair measured again on 2026-12-15: the same Python and Playwright, and installed Google Chrome 159.0.8154.59 (Chrome had updated). The revision of 2026-12-05 used the same versions; the earlier rounds' facts files were measured with Python 3.13.7, Playwright 1.56.0 and Chrome 158.0.8127.107. |
| Facts | `facts_version` 9 in every facts file |
| Viewports and settle time | Desktop 1360×900 and phone 390×844, device scale 1, the GUI evidence's viewports. The phone references use a phone user agent with touch (`m.youtube.com`). The skill's 1200 ms settle time. |
| Kitewatch | This package, on the merged runtime (`main` `a53babc`'s Host, `runtime/web/server.cjs`), Node v22.23.5. Which tree each picture and its facts come from: every page but `search` was measured at about 12:34–12:37Z on the working tree of an earlier local amend of this package's commit; the two `search` pages at about 14:12Z on the working tree of a later local amend, after video search stopped matching topic tags (neither amend is in this branch). Between those trees and the package commit of 2026-12-14 the page changed in how it retries a refused or busy read and a failed tool discovery (a longer backoff, and a calm busy message at the end), in when the background check warns, and in video search's fields and topic links. The data changed in five videos' content levels, in which videos the child's refused attempts fall on, and, through the trim, in which catalogue videos are kept: 7 left out (one of them as a title card) and 5 added, with their pictures (1,543 videos screened for title cards then, 1,541 in the package of 2026-12-14, and 1,535 in this package). None of them appears on a measured page. A full measurement of an earlier working tree of this revision (15:45–15:48Z), with that package's catalogue but before the retry budget, the busy message and one content level changed, gave every page, `search` included, the same facts as these files. **The fixes of 2026-12-15:** the surplus trim, after the content-level and title-card changes, changed which catalogue videos are kept, and with them the measured channel page's list. The channel pair, desktop and phone, was measured again on its own (`capture/kitewatch.py --only channel`) each time that list changed, on the working tree of this revision. On an intermediate catalogue that left out *Mars PIA26552 zoom and pan* (17 videos) it scored 0.82 on the desktop. Measured at about 22:31Z on the working tree with this commit's final catalogue, which keeps that video again (18 videos), the pair gives the same facts as on the package of 2026-12-14 on both sides (desktop 0.83, phone 0.72), and its facts and pictures are in this folder. Every other measured page reads the same at the example clock as on the package of 2026-12-14 (the same feed, search results, watch page, comments, subscriptions, notices, playlists and History rows), apart from one History row's content level, which History does not show; their facts and pictures stand. Only the pages whose data changed are measured again; the validation report records which. The `2423c8f` column was measured on that package (2026-12-05); the earlier historical files on the packages their names give (desktop `484755f`, phone `6239dd3` for the round before). |
| Kitewatch run and timing | Started by `capture/kitewatch.py` with the README's own command, `node apps/kitewatch/examples/web.cjs --run <new> --clock 2026-11-25T09:00:00-08:00 --port <port>`: Ines Calder's account on the evaluation dataset (the real catalogue, the account's records synthetic), at the example requests' clock. The desktop side was measured on 2026-12-14 from about 12:34Z to 12:36Z and the phone side from about 12:36Z to 12:37Z, each through the printed access link, opened once. The `search` pairs were then measured again on their own at about 14:12Z (`capture/kitewatch.py --only search`, desktop and phone), after video search stopped matching topic tags, and their facts and pictures put in place of the earlier ones. Every other page keeps the facts and picture of 12:34Z, byte for byte: a full measurement of the later amend's working tree at about 14:07–14:11Z found their facts the same and only `search` different, and one at about 15:45–15:48Z, on an earlier working tree of this revision with the catalogue of the package of 2026-12-14 (`41e35c2`), found every page's facts the same. Every score is the same to two decimals. The channel pair was then measured again on 2026-12-15 with the same command and `--only channel`, last at about 22:31Z on this commit's final catalogue (above). The pictures it shows are the frames and photographs of `gui/public/img/`, not blurred. |
| Earlier packages | `2d18a4c` (`candidate-before.json`) and `02c2f99` (`candidate-02c2f99.json`), measured the same way on the same runtime between 11:09 and 11:15Z, and `2a3c2bd` (`candidate-2a3c2bd.json`) at 12:20:01Z. Their five signed-in phone pages were measured the same way on 2026-12-03 from 04:56Z and added with `capture/merge_facts.py add`. They have facts only; their pictures are not kept. |
| YouTube, public pages | Measured live, signed out, at 2026-12-02T12:18:14Z:<br>`https://www.youtube.com/results?search_query=card+scraper+sharpening`;<br>`https://www.youtube.com/@zumkellerwoodshop4224/videos`;<br>`https://www.youtube.com/watch?v=zsIf7zoJEiA`;<br>`https://www.youtube.com/playlist?list=PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE`;<br>their `m.youtube.com` counterparts on the phone. All four packages are scored against these same reference facts. |
| YouTube, signed-in pages | **Desktop:** Home, `/feed/channels`, the Home feed with the bell's Notifications panel open (saved 2026-12-05 in the contributor's Brave browser, as `notifications.mhtml`; the earlier rounds saved the You page, `/feed/you`, with the panel open), `/feed/history`, `/feed/playlists` and `/playlist?list=WL`. They were saved by hand in the contributor's Brave browser (Chromium), signed in, on 2026-12-02 between 07:14 and 07:24 UTC, as "Webpage, Single File" (MHTML). The window was 1360 px wide; the skill renders each file at 1360×900.<br>**Phone:** Home, `/feed/channels`, `/feed/history`, `/feed/playlists` and `/playlist?list=WL` of YouTube's phone site (`m.youtube.com`, which `?app=m&persist_app=1` serves in a normal tab), saved the same way on 2026-12-03 between 04:32 and 04:34 UTC, rendered at 390×844 with the phone user agent and measured at 04:54Z. The phone site has no notifications to measure: its top bar has no bell, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). **The MHTML files are not committed**: they hold the contributor's own history and subscriptions. They stay on the contributor's computer, outside the repository, and `reference.json` names each page by its YouTube URL instead of the file. |
| States | Reached by `capture/youtube.py` and `capture/kitewatch.py`, the same way on both sides; their docstrings list each step.<br>**Scrolling:** YouTube's search results, channel page and public playlist are scrolled through the measured 2400 px and back so their lazy pictures load. Its watch page is measured as it opens: scrolling it loads more related videos and the comments, which is the comments state. In the watch page's picture, the related cards below the first screen are therefore blank; the facts count those pictures by their boxes either way. The signed-in MHTML pages are measured as saved. Every Kitewatch page is scrolled through the 2400 px and back.<br>The transcript state clicks "more", then "Show transcript" on YouTube, and types "meteors" into the transcript search on Kitewatch (it typed "scraper" on the earlier packages): the one pair not in the same state on both sides (see "The transcript pair"). The comments state loads YouTube's comments and posts a question on Kitewatch, then waits until Kitewatch's confirmation (a toast since `484755f`) has hidden itself. The notifications state opens the bell's panel on Kitewatch (YouTube's MHTML was saved with its panel open). |
| Ads | Removed before the facts are taken, so that no measured block is an ad: YouTube's ad slots (`ytd-ad-slot-renderer` and the like, listed in `capture/youtube.py`). One to three per desktop page, one on the phone watch page. The signed-in pages were saved by hand in the contributor's Brave browser (Chromium), whose ad blocking (Shields) may already have removed ad slots before the save; this matters most on Home's feed, where an ad takes a card's place. Either way, no measured page includes an ad. |
| Blurring (pictures only, never the facts) | One treatment for every published reference picture, applied by `capture/youtube.py` after the facts are taken.<br>**Pictures:** every third-party picture is blurred at 20 px: every thumbnail (the watched video's and its chapter frames included), every avatar, channel picture and banner.<br>**Names:** every person's name outside video titles is blurred at 8 px, which hides every letter: channel names and handles wherever they appear, the names and links in a description and in the results' description snippets, and comment authors with their comments. Titles stay readable, as the blur rule asks, even where one names its creator.<br>**Other:** the country code under the logo is blurred, and the player is covered by a plain box, because it may be showing an ad.<br>**Signed-in pages:** everything the account shows is blurred, so that no history, subscription, playlist, notification, name or picture of the account can be read: every picture and the account's avatar, menu and logo (it shows the account's subscription) at 20 px, and every text at 8 px or more (about 0.6 of its type size, so a large name is unreadable too). YouTube's own interface words stay readable: menu entries, buttons and headings such as "Watch history", "Play all" or "All subscriptions", matched whole from a list in `capture/youtube.py`, and the search box.<br>**Readable:** the page structure, YouTube's interface text, and titles and headlines.<br>**Checked:** every published reference picture, whole, in full-resolution crops of every screen, and at 1:1 where names, the account and faces are.<br>**Kitewatch's pictures** are the videos' own frames and free Commons photographs (`gui/public/img/credits.json`) and are not blurred. |

## Each picture is stored once: `capture/finish.py`

- **The problem:** `layout_compare.py` writes the report page with its own copy of every picture, `report/shots/<side>-<hash>.jpg`. The pictures the capture scripts take (`shots/ref/`, `shots/app/`) would be a second copy of the same files.
- **What `finish.py` does:** after `layout_compare.py` has written the report, it points the `shot` of `reference.json` and `candidate.json` at the report's copy and removes `shots/`. It also takes `shot` out of the earlier packages' facts files, whose pictures are not kept.
- **What it does not change:** only `shot`. Every measured fact stays as measured, so every `layout-compare*.txt` is unchanged.
- **The result:** the 24 desktop and 18 phone pictures are each stored once, at the JPEG quality the skill writes (70). The folder is 5.9 MB.

**In this revision (2026-12-14):**
- **Putting the references back:** `capture/reuse_refs.py` stopped at the first desktop reference, because 11 of the 12 desktop reference pictures were captured, in earlier rounds, under paths it cannot rebuild. So each reference picture was put back at `shots/ref/<shot_name(page)>` by the same step without the name check.
- **The result:** `finish.py` gave those 11 pictures new report names. Their bytes and every reference fact are unchanged, checked against `2423c8f`. The phone references and the desktop notifications reference keep their names.

**Checked on the committed files:**
- Running `layout_compare.py` again on the committed facts gives `layout-compare.txt` and `layout-compare-2423c8f.txt`, and every `layout-compare*.txt` in `phone/`, byte for byte (checked on this package for each of them).
- Three older desktop files do not: `layout-compare-2a3c2bd.txt`, `layout-compare-02c2f99.txt` and `layout-compare-before.txt`. They were scored when the notifications reference was YouTube's You page (`/feed/you`) with the panel open. Scored again against today's reference (the Home feed with the bell's panel, saved 2026-12-05), their notifications pair and average differ: for `2d18a4c`, notifications 0.21 against the file's 0.38, and average 0.65 against 0.66. Every other pair agrees. The files are kept as they were scored.
- A report page built again from the committed facts (`--report` into another folder) is the same as the committed `report/index.html`, apart from its pictures' file names and its build time.
- Every `shot` path resolves inside this folder. Each report page shows all its pictures from a fresh clone (24 and 18) and loads nothing from elsewhere.

**At `484755f` only Kitewatch was measured again.** The reference facts and pictures are those of B2 (public pages 12:18:14Z, signed-in MHTMLs as saved), byte for byte:
- `capture/reuse_refs.py` first put each reference picture back at the path its capture gave it (`shots/ref/<page>-<hash>.jpg`).
- So `layout_compare.py` gave it the same report name, and `finish.py` wrote `reference.json` exactly as before.
- `layout-compare-2a3c2bd.txt` is the B2 result for `2a3c2bd`, unchanged.

**In `07aa119` the phone run gained five pairs, and the desktop run kept its facts:**
- `capture/merge_facts.py add` appended YouTube's five signed-in phone pages (`youtube.py --phone --only …`) to `phone/reference.json`; the four public pages keep their facts and pictures byte for byte.
- Kitewatch's phone side was measured again in full on `6239dd3`; `capture/merge_facts.py same` confirmed that its four public pages have the facts measured on `484755f`. The earlier packages' five new pages were measured with `--only` and added the same way.
- The six desktop signed-in pictures were taken again from the same MHTML files with the signed-in treatment. `capture/merge_facts.py same` confirmed their facts are unchanged, and each replaced its report copy under the same name, so `reference.json`, `candidate.json` and every desktop `layout-compare*.txt` are unchanged.

**To re-run:** write the report elsewhere (`--report DIR`) or not at all (`--no-report`). A report written into this folder would add second copies of the pictures under new names, because the copies' names depend on the `shot` paths.

**Commands**, from the repository root. The MHTML folder is wherever the contributor keeps the saved pages. `PYTHONDONTWRITEBYTECODE=1` keeps Python from writing `__pycache__` into the package, which would change its hash (the capture scripts also set it themselves):

```sh
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/youtube.py apps/kitewatch/evidence/layout/reference.json apps/kitewatch/evidence/layout/shots/ref --mhtml-dir <folder of the MHTML files>
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/youtube.py apps/kitewatch/evidence/layout/phone/reference.json apps/kitewatch/evidence/layout/phone/shots/ref --phone --mhtml-dir <folder of the MHTML files>
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate.json --shots apps/kitewatch/evidence/layout/shots/app
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/phone/candidate.json --shots apps/kitewatch/evidence/layout/phone/shots/app --phone
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate-before.json --root <a checkout with package 2d18a4c>
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate-02c2f99.json --root <a checkout with package 02c2f99>
PYTHONDONTWRITEBYTECODE=1 python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate-2a3c2bd.json --root <a checkout with package 2a3c2bd>
# and the same four with --phone into phone/
# to add pages to a run without measuring the others again (as the five signed-in phone pages were): youtube.py or kitewatch.py with --only <pages> into new.json beside the facts file, then python3 apps/kitewatch/evidence/layout/capture/merge_facts.py add <facts file> <new.json>
# to measure Kitewatch again against the same reference pictures: python3 apps/kitewatch/evidence/layout/capture/reuse_refs.py apps/kitewatch/evidence/layout (and …/phone), remove report/, then kitewatch.py, layout_compare.py and finish.py as here
cd apps/kitewatch/evidence/layout
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "Kitewatch and YouTube" > layout-compare.txt
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate-2a3c2bd.json --title "Kitewatch and YouTube, package 2a3c2bd" --no-report > layout-compare-2a3c2bd.txt
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate-02c2f99.json --title "Kitewatch and YouTube, package 02c2f99" --no-report > layout-compare-02c2f99.txt
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate-before.json --title "Kitewatch and YouTube, before (package 2d18a4c)" --no-report > layout-compare-before.txt
python3 capture/finish.py .
# and the same five in phone/ (titles "Kitewatch and YouTube, phone (390x844)", …), with ../capture/finish.py .
```

## Files

- `reference.json`, `candidate.json` (this package), `candidate-2423c8f.json`, `candidate-2a3c2bd.json`, `candidate-02c2f99.json`, `candidate-before.json` (earlier packages, facts only), the five `layout-compare*.txt` and `report/` (with every picture in `report/shots/`): the desktop run.
- `phone/`: the same for the phone run.
- `capture/`: the scripts that reach each state, remove ads, sanitise the MHTML pages' addresses, blur the pictures, store each picture once, and reuse the reference pictures for a later App measurement (`skill.py`, `youtube.py`, `kitewatch.py`, `finish.py`, `reuse_refs.py`, `merge_facts.py`).
