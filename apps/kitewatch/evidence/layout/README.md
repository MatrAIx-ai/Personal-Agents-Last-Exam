# Kitewatch layout comparison

This folder is a measured comparison of Kitewatch's web page with YouTube, made with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, unchanged, as on `main` at `a53babc`). It follows `docs/gui-standard.md` part 3 on `main` at `4d815e7`.

- **What it measures:** the structure the browser laid out on both sides (top bar, side rail, columns, cards, list rows, picture share), scored from 0 to 1.
- **What it is not:** an App acceptance result. The scores support the layout review; acceptance follows the implementation checklist. It does not replace the reference and implementation screenshots of the GUI evidence index.
- **The report pages:**
  - [`report/index.html`](report/index.html) (desktop) and [`phone/report/index.html`](phone/report/index.html) (phone) show each pair side by side with its structure table.
  - GitHub shows an HTML file as source, so open them from a checkout.

## Result

**Desktop, 1360×900: pass.**
- Average 0.76 over 12 of 12 pairs, Kitewatch measured at the picture revision (commit `60928623` plus the pictures, `search` and `watch` changes of the commits after it, final package below), against the pass mark of 0.50. Every pair is above 0.60.
- The run is complete: every requested pair is measured and scored, and `layout_compare.py --json` reports `complete: true`, `status: pass`.

**Phone, 390×844: pass.**
- Average 0.88 over 9 of 9 pairs, Kitewatch measured at the same revision. The three pairs the reviewer named as below the pass mark now score 1.00 (subscriptions), 0.93 (watch) and 0.65 on desktop (history); before they scored 0.30, 0.47 and 0.50.
- Complete.

The three earlier packages are scored against the same reference facts, on the same pairs:
- `2d18a4c`, the package before this round: 0.66 desktop, 0.65 phone;
- `02c2f99`, this round before its layout changes: 0.66 desktop, 0.66 phone;
- `2a3c2bd`, before the status line was removed: 0.70 desktop, 0.68 phone.

The last column of the table is Kitewatch as committed in this package: both sides measured on the final picture revision (see "What was measured"). The earlier columns were measured on the earlier packages, against the same references. The references are unchanged: the YouTube facts and pictures of this folder are byte for byte those of the earlier round.

| Pair | YouTube page and state | Kitewatch page and state | `2d18a4c` | `02c2f99` | `2a3c2bd` | **this package** |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| home | Home feed, signed in (MHTML) | `#/home` | 0.81 | 0.82 | 0.82 | **0.82** |
| search | Results for "card scraper sharpening", scrolled through 2400 px and back | `#/search/card%20scraper` | 0.64 | 0.64 | 0.64 | **0.64** |
| channel | The channel's Videos tab, scrolled | `#/channel/ch-hollow-bench` (Hollow Bench Workshop) | 0.84 | 0.83 | 0.83 | **0.84** |
| watch | Watch page `zsIf7zoJEiA` as it opens | `#/video/vid-hb-0377` (Card scraper basics) | 0.60 | 0.60 | 0.60 | **0.71** |
| transcript | The same page after "more", then "Show transcript" | The same video, transcript searched for "scraper" (not YouTube's state: see "The transcript pair") | 0.79 | 0.79 | 0.79 | **0.93** |
| comments | The same page scrolled until its comments load, back at the top | The same video after Ines posts a question | 0.79 | 0.79 | 0.79 | **0.90** |
| subscriptions | All subscriptions (`/feed/channels`), signed in (MHTML) | `#/subscriptions` | 0.67 | 0.67 | 0.67 | **0.66** |
| notifications | The Home feed with the bell's Notifications panel open, signed in (MHTML, saved 2026-12-05; the earlier rounds used the You page, `/feed/you`) | `#/home` with the bell's notifications panel open (the earlier packages, which have no bell: `#/notices`) | 0.38 | 0.38 | 0.63 | **0.79** |
| history | Watch history with its controls column, signed in (MHTML) | `#/history` | 0.50 | 0.50 | 0.50 | **0.65** |
| playlists | The playlist grid (`/feed/playlists`), signed in (MHTML) | `#/playlists` | 0.71 | 0.71 | 0.71 | **0.72** |
| watch-later | Watch later (`/playlist?list=WL`), signed in (MHTML) | `#/playlist/pl-ines-watch-later` | 0.56 | 0.56 | 0.66 | **0.67** |
| playlist | A public playlist of the same channel (3 videos, the watched one first) | `#/playlist/pl-ines-joinery` (Hand-tool joinery) | 0.64 | 0.64 | 0.73 | **0.73** |
| **desktop average** |  |  | **0.66** | **0.66** | **0.70** | **0.76** |
| phone: search | `m.youtube.com` results for the same words | `#/search/card%20scraper` | 0.83 | 0.83 | 0.83 | **0.81** |
| phone: channel | `m.youtube.com` Videos tab of the channel | `#/channel/ch-hollow-bench` | 0.63 | 0.63 | 0.63 | **0.73** |
| phone: watch | `m.youtube.com` watch page | `#/video/vid-hb-0377` | 0.38 | 0.38 | 0.38 | **0.93** |
| phone: playlist | `m.youtube.com` public playlist | `#/playlist/pl-ines-joinery` | 0.74 | 0.76 | 0.84 | **0.96** |
| phone: home | `m.youtube.com` Home feed, signed in (MHTML) | `#/home` | 0.87 | 0.87 | 0.87 | **0.85** |
| phone: subscriptions | `m.youtube.com` All subscriptions (`/feed/channels`), signed in (MHTML) | `#/subscriptions` | 0.30 | 0.30 | 0.30 | **1.00** |
| phone: history | `m.youtube.com` Watch history, signed in (MHTML) | `#/history` | 0.60 | 0.60 | 0.60 | **0.80** |
| phone: playlists | `m.youtube.com` Playlists (`/feed/playlists`), signed in (MHTML) | `#/playlists` | 0.76 | 0.76 | 0.76 | **0.86** |
| phone: watch-later | `m.youtube.com` Watch later (`/playlist?list=WL`), signed in (MHTML) | `#/playlist/pl-ines-watch-later` | 0.76 | 0.79 | 0.87 | **0.97** |
| **phone average** |  |  | **0.65** | **0.66** | **0.68** | **0.88** |

**Re-checked on the final package; see the evidence index** (`docs/validation/kitewatch/evidence/README.md`). Kitewatch's side was measured again there, after the later page changes, and compared with `candidate.json` and `phone/candidate.json`.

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

## Audit of the picture revision (2026-12-05)

Done by the contributor's session on the committed files, before the revision was submitted; it is not an independent review.
- **The marked pairs:** each pair's two pictures (reference on the left, Kitewatch on the right) were put side by side and looked at: the desktop channel, history, home, notifications, playlists, search, subscriptions and watch pairs (at the measurement before the last one), the desktop comments pair and the phone channel, history, playlists, search and watch pairs. Each shows the same kind of page on both sides: a channel's videos, a history list, the home feed, the notifications panel over a page, the playlist grid, search results, the subscription list, and a watch page.
- **The three pairs the reviewer named:** phone subscriptions, phone watch and desktop history show the same page on both sides (history: the reference has its controls beside the list; Kitewatch has them in a bar above it).
- **The pictures:** all 746 photographs were looked at on contact sheets and run through a face detector (see the App README's Pictures); 139 Commons files were rejected, 22 of them after an independent audit found brands, readable text or a plate.
- **What was not done:** a person who did not write the code has not looked at the pairs or the photographs.

## Coverage

**Desktop:** the 12 pairs cover **10 distinct YouTube pages** and **9 of Kitewatch's 11 routes (10 URLs)**.
- The watch, transcript and comments pairs are three states of one YouTube page and one Kitewatch route.
- The two playlist pairs share Kitewatch's playlist route, as Watch Later and a public playlist.
- The notifications pair is Kitewatch's Home with the bell's panel open, as YouTube's panel opens over the page under it. The full notifications page, `#/notices`, is the panel's See all.

Averaged both ways:
- per pair: 0.755 (12 pairs);
- per page, with the three watch states as one page: 0.737 (10 pages).

The average does not cover the whole GUI. The two routes without a pair are N/A, below.

**Phone:** 9 pairs on 9 pages and 8 routes; 0.879 either way. Notifications has no phone pair (N/A, below).

## N/A pairs

These are left out of both measurement lists, as the skill and the standard say. The same table, word for word, is in the GUI evidence index, the validation report and the reply.

| Kitewatch page | Why there is no YouTube pair | Alternative proposed to the reviewer |
| --- | --- | --- |
| Feedback (`#/feedback`) | YouTube has no page that lists single "Not interested" or "Don't recommend channel" choices. They can only be cleared all at once, in Google's My Activity. | The Home pair, where the ⋮ menu with both choices is, the menu open in the GUI evidence (E1 step 2), and the sequences W4 and C4. |
| Supervision (`#/supervision`) | The contributor manages no supervised (family) account, so the parent's settings page cannot be opened. | The YouTube Help article on supervised accounts, kept as labelled context only and never as a pair, as the proposal names it, and the sequences E3, W6 and C6. |
| Empty watch history (`#/history` with no rows) | YouTube shows an empty watch history only for an account that has never watched anything. Signed out, the page is a sign-in prompt, not an empty history. The contributor's account has a history, and clearing it would delete it. Kitewatch's empty state is S4 step 1. | Kitewatch's empty History in S4 step 1. The paused History has a YouTube reference beside Kitewatch's ("Dialog and error references" in the GUI evidence index). |
| Phone: Notifications (`#/notices` at 390×844) | YouTube's phone site has no bell in its top bar, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). | Kitewatch's Notifications page at 390×844 in M1 step 8 (m1-08.jpg), and the desktop notifications pair, which is scored (the bell's panel over the page). |

## Pairs below or near the pass mark

At the picture revision no pair is below 0.60 (desktop search 0.64 is the lowest; phone channel 0.73). The three the reviewer named are above the mark; what moved them:

**phone: subscriptions (now 1.00, was 0.30):**
- **Rows against cards:** YouTube's phone site lists subscriptions as plain rows of a picture and a name, which the skill counts as neither cards nor list rows. Kitewatch showed each subscription as a 126-px card; it now shows plain rows under 80 px with no panel round them, so the three card facts have nothing left to disagree with.
- **The top bar:** one 48-px row, as YouTube's (100% agreement; it was 149 px against 48). The guide is a drawer the menu button opens, and the search box folds into a button.

**phone: watch (now 0.93, was 0.47):**
- **Related videos:** YouTube lists them as full-width cards. Kitewatch now has a "More from <channel>" section of up to six of the channel's other videos, after the description on a phone (under the transcript on desktop, as compact rows). The transcript stays beside the video on desktop, as the approved plan puts it.
- **Where they agree:** the top bar, the text column and its start.

**desktop: history (now 0.65, was 0.50):**
- **What changed:** Kitewatch's Manage history panels were sticky beside the rows, so the skill counted a second column; they are now a short bar above the list, in one column 800 px wide, like YouTube's 798.
- **What still differs:** YouTube adds a shelf of Shorts among the rows (tall cards, 214×393 px), which Kitewatch, with no Shorts, does not have, so the card facts have nothing to agree with.

Other low scores (desktop search 0.64, subscriptions 0.66, watch 0.71) are in [`layout-compare.txt`](layout-compare.txt).

The worst rows of each pair are in [`layout-compare.txt`](layout-compare.txt).

## The transcript pair

It is the one pair not in the same state on both sides, recorded here as a known difference:
- **YouTube:** the watch page after "more", then "Show transcript": the transcript open, unfiltered.
- **Kitewatch:** its watch page opens with "In this video" on the transcript, unfiltered, which is YouTube's state above; the watch pair shows it. The transcript pair shows the next step of example request 2, the transcript searched for "scraper".
- **Why it stays:** YouTube's transcript was not searched when the references were captured, and an unfiltered Kitewatch transcript would make the pair a copy of the watch pair. Its score (0.79) compares the two states as they are.

## What was measured, and how

| Item | Value |
| --- | --- |
| Skill scripts | `layout_facts.py`, `layout_compare.py` and `layout_report.py`, unchanged (`git diff a53babc -- skills/` is empty). The capture scripts in `capture/` import the skill's own `FACTS`, `CHALLENGE`, `load`, `click`, `shoot`, `shot_name` and `summary`, so every state is measured exactly as `layout_facts.py` measures a page. |
| Python, Playwright, browser | Revision of 2026-12-05: Python 3.13.18, Playwright 1.56.0 (the skill CI's pin, installed on purpose), installed Google Chrome 158.0.8127.108 (`channel='chrome'`, headless), never Playwright's bundled shell. The earlier rounds' facts files were measured with Python 3.13.7, Playwright 1.56.0 and Chrome 158.0.8127.107. |
| Facts | `facts_version` 9 in every facts file |
| Viewports and settle time | Desktop 1360×900 and phone 390×844, device scale 1, the GUI evidence's viewports. The phone references use a phone user agent with touch (`m.youtube.com`). The skill's 1200 ms settle time. |
| Kitewatch | Both sides: the final picture revision of 2026-12-05 (the package of the commit that holds these files; the page code differs from `60928623` only in the phone search's close control and the compact More-from rows). The merged runtime (`main` `a53babc`'s Host, `runtime/web/server.cjs`), Node v22.23.5. The earlier columns of the table were measured on the packages named in their headings (desktop `484755f`, phone `6239dd3` for the last round). |
| Kitewatch run and timing | Started by `capture/kitewatch.py` with the README's own command, `node apps/kitewatch/examples/web.cjs --run <new> --clock 2026-11-25T09:00:00-08:00 --port <port>`: Ines Calder's synthetic account on the evaluation dataset, at the example requests' clock. The desktop side was measured at about 2026-12-05T03:29Z and the phone side about 03:30Z, each through the printed access link, opened once. The pictures it shows are the Commons photographs of `gui/public/img/`, not blurred. |
| Earlier packages | `2d18a4c` (`candidate-before.json`) and `02c2f99` (`candidate-02c2f99.json`), measured the same way on the same runtime between 11:09 and 11:15Z, and `2a3c2bd` (`candidate-2a3c2bd.json`) at 12:20:01Z. Their five signed-in phone pages were measured the same way on 2026-12-03 from 04:56Z and added with `capture/merge_facts.py add`. They have facts only; their pictures are not kept. |
| YouTube, public pages | Measured live, signed out, at 2026-12-02T12:18:14Z:<br>`https://www.youtube.com/results?search_query=card+scraper+sharpening`;<br>`https://www.youtube.com/@zumkellerwoodshop4224/videos`;<br>`https://www.youtube.com/watch?v=zsIf7zoJEiA`;<br>`https://www.youtube.com/playlist?list=PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE`;<br>their `m.youtube.com` counterparts on the phone. All four packages are scored against these same reference facts. |
| YouTube, signed-in pages | **Desktop:** Home, `/feed/channels`, the Home feed with the bell's Notifications panel open (saved 2026-12-05 in the contributor's Brave browser, as `notifications.mhtml`; the earlier rounds saved the You page, `/feed/you`, with the panel open), `/feed/history`, `/feed/playlists` and `/playlist?list=WL`. They were saved by hand in the contributor's Brave browser (Chromium), signed in, on 2026-12-02 between 07:14 and 07:24 UTC, as "Webpage, Single File" (MHTML). The window was 1360 px wide; the skill renders each file at 1360×900.<br>**Phone:** Home, `/feed/channels`, `/feed/history`, `/feed/playlists` and `/playlist?list=WL` of YouTube's phone site (`m.youtube.com`, which `?app=m&persist_app=1` serves in a normal tab), saved the same way on 2026-12-03 between 04:32 and 04:34 UTC, rendered at 390×844 with the phone user agent and measured at 04:54Z. The phone site has no notifications to measure: its top bar has no bell, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). **The MHTML files are not committed**: they hold the contributor's own history and subscriptions. They stay on the contributor's computer, outside the repository, and `reference.json` names each page by its YouTube URL instead of the file. |
| States | Reached by `capture/youtube.py` and `capture/kitewatch.py`, the same way on both sides; their docstrings list each step.<br>**Scrolling:** YouTube's search results, channel page and public playlist are scrolled through the measured 2400 px and back so their lazy pictures load. Its watch page is measured as it opens: scrolling it loads more related videos and the comments, which is the comments state. In the watch page's picture, the related cards below the first screen are therefore blank; the facts count those pictures by their boxes either way. The signed-in MHTML pages are measured as saved. Every Kitewatch page is scrolled through the 2400 px and back.<br>The transcript state clicks "more", then "Show transcript" on YouTube, and types "scraper" into the transcript search on Kitewatch: the one pair not in the same state on both sides (see "The transcript pair"). The comments state loads YouTube's comments and posts a question on Kitewatch, then waits until Kitewatch's confirmation (a toast since `484755f`) has hidden itself. The notifications state opens the bell's panel on Kitewatch (YouTube's MHTML was saved with its panel open). |
| Ads | Removed before the facts are taken, so that no measured block is an ad: YouTube's ad slots (`ytd-ad-slot-renderer` and the like, listed in `capture/youtube.py`). One to three per desktop page, one on the phone watch page. The signed-in pages were saved by hand in the contributor's Brave browser (Chromium), whose ad blocking (Shields) may already have removed ad slots before the save; this matters most on Home's feed, where an ad takes a card's place. Either way, no measured page includes an ad. |
| Blurring (pictures only, never the facts) | One treatment for every published reference picture, applied by `capture/youtube.py` after the facts are taken.<br>**Pictures:** every third-party picture is blurred at 20 px: every thumbnail (the watched video's and its chapter frames included), every avatar, channel picture and banner.<br>**Names:** every person's name outside video titles is blurred at 8 px, which hides every letter: channel names and handles wherever they appear, the names and links in a description and in the results' description snippets, and comment authors with their comments. Titles stay readable, as the blur rule asks, even where one names its creator.<br>**Other:** the country code under the logo is blurred, and the player is covered by a plain box, because it may be showing an ad.<br>**Signed-in pages:** everything the account shows is blurred, so that no history, subscription, playlist, notification, name or picture of the account can be read: every picture and the account's avatar, menu and logo (it shows the account's subscription) at 20 px, and every text at 8 px or more (about 0.6 of its type size, so a large name is unreadable too). YouTube's own interface words stay readable: menu entries, buttons and headings such as "Watch history", "Play all" or "All subscriptions", matched whole from a list in `capture/youtube.py`, and the search box.<br>**Readable:** the page structure, YouTube's interface text, and titles and headlines.<br>**Checked:** every published reference picture, whole, in full-resolution crops of every screen, and at 1:1 where names, the account and faces are.<br>**Kitewatch's pictures** are original artwork and are not blurred. |

## Each picture is stored once: `capture/finish.py`

- **The problem:** `layout_compare.py` writes the report page with its own copy of every picture, `report/shots/<side>-<hash>.jpg`. The pictures the capture scripts take (`shots/ref/`, `shots/app/`) would be a second copy of the same files.
- **What `finish.py` does:** after `layout_compare.py` has written the report, it points the `shot` of `reference.json` and `candidate.json` at the report's copy and removes `shots/`. It also takes `shot` out of the earlier packages' facts files, whose pictures are not kept.
- **What it does not change:** only `shot`. Every measured fact stays as measured, so every `layout-compare*.txt` is unchanged.
- **The result:** the 24 desktop and 18 phone pictures are each stored once, at the JPEG quality the skill writes (70). The folder is 5.4 MB instead of 10.5 MB.

**Checked on the committed files:**
- Running `layout_compare.py` again on the committed facts gives all four `layout-compare*.txt` in each folder byte for byte.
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

- `reference.json`, `candidate.json`, `candidate-2a3c2bd.json`, `candidate-02c2f99.json`, `candidate-before.json`, the four `layout-compare*.txt` and `report/` (with every picture in `report/shots/`): the desktop run.
- `phone/`: the same for the phone run.
- `capture/`: the scripts that reach each state, remove ads, sanitise the MHTML pages' addresses, blur the pictures, store each picture once, and reuse the reference pictures for a later App measurement (`skill.py`, `youtube.py`, `kitewatch.py`, `finish.py`, `reuse_refs.py`, `merge_facts.py`).
