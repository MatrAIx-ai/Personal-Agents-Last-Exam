# Kitewatch layout comparison

This folder is a measured comparison of Kitewatch's web page with YouTube, made with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, unchanged, as on `main` at `a53babc`). It follows `docs/gui-standard.md` part 3 on `main` at `4d815e7`.

- **What it measures:** the structure the browser laid out on both sides (top bar, side rail, columns, cards, list rows, picture share), scored from 0 to 1.
- **What it is not:** an App acceptance result. The scores support the layout review; acceptance follows the implementation checklist. It does not replace the reference and implementation screenshots of the GUI evidence index.
- **The report pages:**
  - [`report/index.html`](report/index.html) (desktop) and [`phone/report/index.html`](phone/report/index.html) (phone) show each pair side by side with its structure table.
  - GitHub shows an HTML file as source, so open them from a checkout.

## Result

**Desktop, 1360×900: pass.**
- Average 0.70 over 12 of 12 pairs at package `484755f`, against the pass mark of 0.50.
- The run is complete: every requested pair is measured and scored, and `layout_compare.py --json` reports `complete: true`, `status: pass`.

**Phone, 390×844: pass.**
- Average 0.70 over 4 of 4 pairs.
- Complete.

The three earlier packages are scored against the same reference facts:
- `2d18a4c`, the package before this round: 0.66 desktop, 0.65 phone;
- `02c2f99`, this round before its layout changes: 0.66 desktop, 0.65 phone;
- `2a3c2bd`, before the status line was removed: 0.70 desktop, 0.67 phone.

| Pair | YouTube page and state | Kitewatch page and state | `2d18a4c` | `02c2f99` | `2a3c2bd` | **`484755f`** |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| home | Home feed, signed in (MHTML) | `#/home` | 0.81 | 0.82 | 0.82 | **0.82** |
| search | Results for "card scraper sharpening", scrolled through 2400 px and back | `#/search/card%20scraper` | 0.64 | 0.64 | 0.64 | **0.64** |
| channel | The channel's Videos tab, scrolled | `#/channel/ch-hollow-bench` (Hollow Bench Workshop) | 0.84 | 0.83 | 0.83 | **0.84** |
| watch | Watch page `zsIf7zoJEiA` as it opens | `#/video/vid-hb-0377` (Card scraper basics) | 0.60 | 0.60 | 0.60 | **0.60** |
| transcript | The same page after "more", then "Show transcript" | The same video, transcript searched for "scraper" | 0.79 | 0.79 | 0.79 | **0.79** |
| comments | The same page scrolled until its comments load, back at the top | The same video after Ines posts a question | 0.79 | 0.79 | 0.79 | **0.79** |
| subscriptions | All subscriptions (`/feed/channels`), signed in (MHTML) | `#/subscriptions` | 0.67 | 0.67 | 0.67 | **0.67** |
| notifications | The You page (`/feed/you`) with the bell's Notifications panel open, signed in (MHTML) | `#/home` with the bell's notifications panel open (the earlier packages, which have no bell: `#/notices`) | 0.38 | 0.38 | 0.63 | **0.63** |
| history | Watch history with its controls column, signed in (MHTML) | `#/history` | 0.50 | 0.50 | 0.50 | **0.50** |
| playlists | The playlist grid (`/feed/playlists`), signed in (MHTML) | `#/playlists` | 0.71 | 0.71 | 0.71 | **0.72** |
| watch-later | Watch later (`/playlist?list=WL`), signed in (MHTML) | `#/playlist/pl-ines-watch-later` | 0.56 | 0.56 | 0.66 | **0.67** |
| playlist | A public playlist of the same channel (3 videos, the watched one first) | `#/playlist/pl-ines-joinery` (Hand-tool joinery) | 0.64 | 0.64 | 0.73 | **0.73** |
| **desktop average** | | | **0.66** | **0.66** | **0.70** | **0.70** |
| phone: search | `m.youtube.com` results for the same words | `#/search/card%20scraper` | 0.83 | 0.83 | 0.83 | **0.83** |
| phone: channel | `m.youtube.com` Videos tab of the channel | `#/channel/ch-hollow-bench` | 0.63 | 0.63 | 0.63 | **0.63** |
| phone: watch | `m.youtube.com` watch page | `#/video/vid-hb-0377` | 0.38 | 0.38 | 0.38 | **0.47** |
| phone: playlist | `m.youtube.com` public playlist | `#/playlist/pl-ines-joinery` | 0.74 | 0.76 | 0.84 | **0.85** |
| **phone average** | | | **0.65** | **0.65** | **0.67** | **0.70** |

**Re-checked on the final package; see the evidence index** (`docs/validation/kitewatch/evidence/README.md`). Kitewatch's side was measured again there, after the later page changes, and compared with `candidate.json` and `phone/candidate.json`.

**What changed for `484755f`:**
- **Messages:** the status line under the top bar ("Up to date.") is gone. A message shows only when something happens, as a toast at the bottom left, as on YouTube.
- **Phone:** the pinned player now sits directly under the top bar, so the skill measures them together as the top bar, as it does YouTube's: 300 px (the skill's cap; the bar and player are 323 px) against 267. The phone watch pair rose from 0.38 to 0.47.
- **Desktop:** the pairs move by at most 0.01.

**What changed for `2a3c2bd`:**
- **Notifications:** a bell in the top bar opens a notifications panel like YouTube's over the page. Its rows show the channel's picture, the text, the age and the video's picture.
- **Playlists:** playlist rows show 192×108 pictures (YouTube's count as pictures; 160×90 ones fall under the skill's 100-px minimum), and the header card has the first video's picture behind it.
- **Phone:** the player is pinned under the top bar.
- **Earlier packages:** `02c2f99` scores like `2d18a4c` because its layout did not change, and the skill counts `2d18a4c`'s canvas drawings as pictures too.

**The "!" marks in the report:** several pairs are marked "more alike another reference page". YouTube's pages share one frame (the top bar, the guide and a grid or list beside it), so a Kitewatch page can measure a little closer to another YouTube page than to its own. Each pair's pictures were checked: every pair shows the same page and state on both sides.

## Coverage

**Desktop:** the 12 pairs cover **10 distinct YouTube pages** and **9 of Kitewatch's 11 routes (10 URLs)**.
- The watch, transcript and comments pairs are three states of one YouTube page and one Kitewatch route.
- The two playlist pairs share Kitewatch's playlist route, as Watch Later and a public playlist.
- The notifications pair is Kitewatch's Home with the bell's panel open, as YouTube's panel opens over the page under it. The full notifications page, `#/notices`, is the panel's See all.

Averaged both ways:
- per pair: 0.700 (12 pairs);
- per page, with the three watch states as one page: 0.694 (10 pages).

The average does not cover the whole GUI. The two routes without a pair are N/A, below.

**Phone:** 4 pairs on 4 pages and 4 routes; 0.696 either way.

## N/A pairs

These are left out of both measurement lists, as the skill and the standard say, and are recorded in the GUI evidence index with their reasons.

| Kitewatch page | Why there is no YouTube pair | Alternative proposed to the reviewer |
| --- | --- | --- |
| Feedback (`#/feedback`) | YouTube has no page that lists single "Not interested" or "Don't recommend channel" choices. They can only be cleared all at once, in Google's My Activity. | The Home pair (where the ⋮ menu lives) stands for the feedback workflow. |
| Supervision (`#/supervision`) | The contributor manages no supervised (family) account, so the parent's settings page cannot be opened. The YouTube Help article on supervised accounts is kept only as labelled context, never as a pair. | The Help article as context, and the supervision sequences of the GUI evidence. |
| Phone: Home, Subscriptions, History, Notifications | These pages need the contributor's sign-in. The signed-in Chrome on the contributor's display cannot emulate a phone, and a script cannot sign in. | The desktop pairs of the same pages. |

## Pairs below or near the pass mark

**phone: watch (0.47):** one difference accounts for most of it.
- **Related videos:** YouTube lists them as full-width cards (390 px wide), which carry most of its pictures (31% against 11%) and three card facts. Kitewatch has no related videos. The approved proposal's web page plan puts the transcript beside the video, where YouTube lists them, and its feed rule on Home is the only recommendation.
- **The top bar now agrees (89%):** YouTube fixes its player directly under its 48-px top bar, so its measured "top bar" is 267 px. Since `484755f`, Kitewatch's player is pinned directly under its top bar too. Together they are 323 px, measured as 300 px, the skill's cap. Before, the status line sat between them and only the bar was measured (103 against 267, 0.38).
- **Where they agree:** the top bar (89%), the text column (96%) and where it starts (98%).

**history (0.50):**
- **Where they agree:** the history rows themselves (row width 85%, height 82%, cells 75%, pictures 94%).
- **What YouTube adds:** a shelf of Shorts among the rows (tall cards, 214×393 px), which Kitewatch, with no Shorts, does not have.
- **What Kitewatch adds:** its Manage history panel is sticky beside the rows, so the skill counts a second column; YouTube's controls column is shorter than the window and is not counted.

The worst rows of each pair are in [`layout-compare.txt`](layout-compare.txt).

## What was measured, and how

| Item | Value |
| --- | --- |
| Skill scripts | `layout_facts.py`, `layout_compare.py` and `layout_report.py`, unchanged (`git diff a53babc -- skills/` is empty). The capture scripts in `capture/` import the skill's own `FACTS`, `CHALLENGE`, `load`, `click`, `shoot`, `shot_name` and `summary`, so every state is measured exactly as `layout_facts.py` measures a page. |
| Python, Playwright, browser | Python 3.13.7, Playwright 1.56.0 (the skill CI's pin), installed Google Chrome 158.0.8127.107 (`channel='chrome'`, headless), never Playwright's bundled shell |
| Facts | `facts_version` 9 in every facts file |
| Viewports and settle time | Desktop 1360×900 and phone 390×844, device scale 1, the GUI evidence's viewports. The phone references use a phone user agent with touch (`m.youtube.com`). The skill's 1200 ms settle time. |
| Kitewatch | Package `484755f` (commit `484755f4`) on the merged runtime (`main` `a53babc`'s Host, `runtime/web/server.cjs`), Node v22.23.2. |
| Kitewatch run and timing | It was started by `capture/kitewatch.py` with the README's own command, `node apps/kitewatch/examples/web.cjs --run <new> --clock 2026-11-25T09:00:00-08:00 --port <port>`. That is Ines Calder's synthetic account on the evaluation dataset, at the example requests' clock. It was measured at 2026-12-02T14:06:14Z, through the printed access link, which is written nowhere. |
| Earlier packages | `2d18a4c` (`candidate-before.json`) and `02c2f99` (`candidate-02c2f99.json`), measured the same way on the same runtime between 11:09 and 11:15Z, and `2a3c2bd` (`candidate-2a3c2bd.json`) at 12:20:01Z. They have facts only; their pictures are not kept. |
| YouTube, public pages | Measured live, signed out, at 2026-12-02T12:18:14Z:<br>`https://www.youtube.com/results?search_query=card+scraper+sharpening`;<br>`https://www.youtube.com/@zumkellerwoodshop4224/videos`;<br>`https://www.youtube.com/watch?v=zsIf7zoJEiA`;<br>`https://www.youtube.com/playlist?list=PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE`;<br>their `m.youtube.com` counterparts on the phone. All four packages are scored against these same reference facts. |
| YouTube, signed-in pages | Home, `/feed/channels`, `/feed/you` with the Notifications panel open, `/feed/history`, `/feed/playlists` and `/playlist?list=WL`. The contributor saved them in their own Chrome, signed in, on 2026-12-02 between 07:14 and 07:24 UTC, as "Webpage, Single File" (MHTML). The window was 1360 px wide; the skill renders each file at 1360×900. **The MHTML files are not committed**: they hold the contributor's own history and subscriptions. They stay on the contributor's computer, outside the repository, and `reference.json` names each page by its YouTube URL instead of the file. |
| States | Reached by `capture/youtube.py` and `capture/kitewatch.py`, the same way on both sides; their docstrings list each step.<br>**Scrolling:** YouTube's search results, channel page and public playlist are scrolled through the measured 2400 px and back so their lazy pictures load. Its watch page is measured as it opens: scrolling it loads more related videos and the comments, which is the comments state. In the watch page's picture, the related cards below the first screen are therefore blank; the facts count those pictures by their boxes either way. The signed-in MHTML pages are measured as saved. Every Kitewatch page is scrolled through the 2400 px and back.<br>The transcript state clicks "more", then "Show transcript" on YouTube, and types "scraper" into the transcript search on Kitewatch. The comments state loads YouTube's comments and posts a question on Kitewatch, then waits until Kitewatch's confirmation (a toast since `484755f`) has hidden itself. The notifications state opens the bell's panel on Kitewatch (YouTube's MHTML was saved with its panel open). |
| Ads | Removed before the facts are taken, so that no measured block is an ad: YouTube's ad slots (`ytd-ad-slot-renderer` and the like, listed in `capture/youtube.py`). One to three per desktop page, one on the phone watch page. |
| Blurring (pictures only, never the facts) | One treatment for every published reference picture, applied by `capture/youtube.py` after the facts are taken.<br>**Pictures:** every third-party picture is blurred at 20 px: every thumbnail (the watched video's and its chapter frames included), every avatar, channel picture and banner.<br>**Names:** every person's name is blurred at 8 px, which hides every letter: channel names and handles wherever they appear, the names and links in a description and in the results' description snippets, and comment authors with their comments.<br>**Other:** the country code under the logo is blurred, and the player is covered by a plain box, because it may be showing an ad.<br>**Signed-in pages:** the whole page area, the guide with its subscriptions, the account menu, the bell and any popup, and the logo (it shows the account's subscription) are blurred at 20 px; no history, subscription, playlist, notification, name or picture of the account can be read.<br>**Readable:** the page structure, YouTube's interface text, and titles and headlines.<br>**Checked:** every published reference picture, whole, in full-resolution crops of every screen, and at 1:1 where names, the account and faces are.<br>**Kitewatch's pictures** are original artwork and are not blurred. |

## Each picture is stored once: `capture/finish.py`

- **The problem:** `layout_compare.py` writes the report page with its own copy of every picture, `report/shots/<side>-<hash>.jpg`. The pictures the capture scripts take (`shots/ref/`, `shots/app/`) would be a second copy of the same files.
- **What `finish.py` does:** after `layout_compare.py` has written the report, it points the `shot` of `reference.json` and `candidate.json` at the report's copy and removes `shots/`. It also takes `shot` out of the earlier packages' facts files, whose pictures are not kept.
- **What it does not change:** only `shot`. Every measured fact stays as measured, so every `layout-compare*.txt` is unchanged.
- **The result:** the 24 desktop and 8 phone pictures are each stored once, at the JPEG quality the skill writes (70). The folder is 4.4 MB instead of 8.2 MB.

**Checked on the committed files:**
- Running `layout_compare.py` again on the committed facts gives all four `layout-compare*.txt` in each folder byte for byte.
- A report page built again from the committed facts (`--report` into another folder) is the same as the committed `report/index.html`, apart from its pictures' file names and its build time.
- Every `shot` path resolves inside this folder. Each report page shows all its pictures from a fresh clone (24 and 8) and loads nothing from elsewhere.

**At `484755f` only Kitewatch was measured again.** The reference facts and pictures are those of B2 (public pages 12:18:14Z, signed-in MHTMLs as saved), byte for byte:
- `capture/reuse_refs.py` first put each reference picture back at the path its capture gave it (`shots/ref/<page>-<hash>.jpg`).
- So `layout_compare.py` gave it the same report name, and `finish.py` wrote `reference.json` exactly as before.
- `layout-compare-2a3c2bd.txt` is the B2 result for `2a3c2bd`, unchanged.

**To re-run:** write the report elsewhere (`--report DIR`) or not at all (`--no-report`). A report written into this folder would add second copies of the pictures under new names, because the copies' names depend on the `shot` paths.

**Commands**, from the repository root. The MHTML folder is wherever the contributor keeps the six files:

```sh
python3 apps/kitewatch/evidence/layout/capture/youtube.py apps/kitewatch/evidence/layout/reference.json apps/kitewatch/evidence/layout/shots/ref --mhtml-dir <folder of the six MHTML files>
python3 apps/kitewatch/evidence/layout/capture/youtube.py apps/kitewatch/evidence/layout/phone/reference.json apps/kitewatch/evidence/layout/phone/shots/ref --phone
python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate.json --shots apps/kitewatch/evidence/layout/shots/app
python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/phone/candidate.json --shots apps/kitewatch/evidence/layout/phone/shots/app --phone
python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate-before.json --root <a checkout with package 2d18a4c>
python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate-02c2f99.json --root <a checkout with package 02c2f99>
python3 apps/kitewatch/evidence/layout/capture/kitewatch.py apps/kitewatch/evidence/layout/candidate-2a3c2bd.json --root <a checkout with package 2a3c2bd>
# and the same four with --phone into phone/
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

- `reference.json`, `candidate.json`, `candidate-2a3c2bd.json`, `candidate-02c2f99.json`, `candidate-before.json`, the four `layout-compare*.txt` and `report/` (with every picture in `report/shots/`): the desktop run.
- `phone/`: the same for the phone run.
- `capture/`: the scripts that reach each state, remove ads, sanitise the MHTML pages' addresses, blur the pictures, store each picture once, and reuse the reference pictures for a later App measurement (`skill.py`, `youtube.py`, `kitewatch.py`, `finish.py`, `reuse_refs.py`).
