# Kitewatch 1.0.0: implementation and verification

Owner: @byshail. App `kitewatch` 1.0.0 under `apps/kitewatch/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies.

- **Plan:** it implements the plan in [PR #253](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253), `proposals/environment/kitewatch.md` at `b8f19fd73c0534c78ee67029bb9d7d674706db8e`.
- **Approval:** the assigned reviewer, Chenngzz, approved that plan for implementation on 2026-11-30 (`/approve-plan b8f19fd` at 21:27:34Z), with an approval review posted at 21:27:20Z that answers the proposal's three open questions and makes suggestions ([below](#approval-review-r1r9)). The proposal file is unchanged since that commit (blob `6bb78503c5087e04293dca3cd661903c55106176`).
- **Commits:** the package is at commit `13490c6`. It was built in eighteen commits and one merge of `main`:
  - `2838545`: package, frozen contracts and all seven workflows;
  - `7ecacab`: 2025-2026 evaluation dataset;
  - `cd8b7da`: business web page for the public Web Host;
  - `b7dcb7b`: lay out search and the watch page like the YouTube captures;
  - `2d18a4c`: full-height guide rail, hidden on watch pages;
  - `b70bb20`: merge of `main` at `a53babc`, whose Web Host serves an App's public folder;
  - `02c2f99`: original pictures, working position controls, Show more on the child's history, relative dates and the guide highlights;
  - `2a3c2bd`: the notifications panel under the bell, a pinned player on phones and larger playlist pictures;
  - `484755f`: messages as toasts instead of a status line, in-page messages when a page cannot load, and a not-found page;
  - `0281ef8`: the layout comparison with YouTube, in `apps/kitewatch/evidence/layout/`;
  - `8754b78`: no stray "null" after Tali's search results, and a browser-test scan for words of code where a value belongs;
  - `11d7b2c`: a tab icon (the kite mark, `gui/public/favicon.svg`), so installed Chrome asks for no missing `/favicon.ico`;
  - `57200c5`: a read asked again after a Host timeout or Core's lock answer, and a browser check that accepts a failed request only when it is recovered and listed;
  - `6239dd3`: a message when the background check fails, cleared by the next good re-read, so the page never implies it is current when it could not check;
  - `07aa119`: the five signed-in phone layout pairs, the signed-in reference pictures with YouTube's own interface text readable, and README corrections (19 routes, the top bar's Refresh and account);
  - `3efe9f3`: Home's ⋮ menu opens right under ⋮, or above it when the window has no room below, so it is always inside the window, with a browser check at 1360×900 and 390×844;
  - `ee0eeb7`: the bell's panel ends inside the window at phone width, and a browser check that the lowest ⋮ menu and the bell's panel open inside the window on every page at 1360×900 and 390×844;
  - `7c4cfc3`: the layout README names the package each change belongs to, and the bell check waits for the panel's rows and checks that See all is reachable at the end of its list;
  - `13490c6`: the guide is drawn from static data before any read, so a fresh load whose reads fail still shows it with its section marked (lesson 24), with a browser check at 1360×900 and 390×844; the saved YouTube pages are named as saved in Brave (lesson 25).

  The previous revision was pushed at `8fe5455` (package `2d18a4c`, hash `136fc3a17a44…`). This revision answers Chenngzz's implementation review of 2026-12-02 ([below](#implementation-review-of-2026-12-02)) in the commits from `02c2f99` to `13490c6`, and regenerates this report and its evidence in the next commit, which changes only `docs/validation/`.

This document records implementation evidence; it claims no acceptance.

Checked on 2026-12-02 (UTC) on macOS 27.2.1 (Darwin arm64) with Node 22.23.2 and 18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium. The evidence follows `docs/gui-standard.md`, `docs/submission-evidence.md` and `docs/review/app-implementation-checklist.md` on `main` at `4d815e7` (#348, merged 2026-12-02; the latter two are unchanged since `a53babc`). Versions, the package hash and every count below are in [kitewatch/index.json](kitewatch/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

**Updated 2026-12-16: the re-review fixes.** See [Revision of 2026-12-16](#revision-of-2026-12-16-the-re-review-fixes): code `7624e29`, evidence `53c1cf4`, package hash `fadb09f2…`. The section of 2026-12-14 below describes package `031108c`, superseded in this branch; its figures are historical.

**Updated 2026-12-15: the catalogue is real.**
- **What changed:** channels and videos now come from Wikidata, Wikimedia Commons and PeerTube. The run's events act on a pseudonymous channel, and the review's GUI points are fixed. An independent audit of the first package of this revision (`41e35c2`), and a delta audit of the next (`0a2a8ad`), led to the fixes of 2026-12-15.
- **Where:** see [Revision of 2026-12-14: the real catalogue](#revision-of-2026-12-14-the-real-catalogue), which describes package `031108c` (`41e35c2` with those fixes).
- **Historical text:** "All data is synthetic" above, and the sections below that revision, describe the earlier packages they name. Their figures are historical.

## Revision of 2026-12-16: the re-review fixes

This revision answers Chenngzz's re-review of package `031108c` ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7760141292), 2026-12-16, at `9f309a11`: "Small fixes"). It also applies the GUI standard that this round set for every App (part A below) and moves the GUI evidence into the package (part B). Package `031108c` and its documents in `9f309a11` are superseded in this branch.

**Commits and hashes.**
- `7624e29` is the package's code commit: everything under `apps/kitewatch/` except `evidence/`. Its code hash is `9e5c8d0af43adc3615434a9aaa9e8d802d2855536ac383ecda2c9e0083f6deb7`: SHA-256 by the verifier's own `digestTree` algorithm over `apps/kitewatch/` without the top-level `evidence/` folder (`node apps/kitewatch/tests/code-hash.cjs`; with `--with-evidence` it gives the package hash below, which checks the algorithm). Git tree of `apps/kitewatch/` at this commit: `4b09553`.
- `53c1cf4` is the evidence commit: only `apps/kitewatch/evidence/`, written by the browser test, the load check and the layout check on `7624e29`. Each machine report in it (`report.json`, `load-check.json`) names the code hash and the code commit, never the package hash: a file inside the package cannot state the hash of the package that holds it.
- Five earlier sets are superseded in this branch:
  - `4b23a6e` (code) and `f06a8a7` (evidence) came first. A scan of every bracket of every title found file codes still inside some titles, so `136ea36` tightened the title rule (and fixed two smaller points).
  - `136ea36` (code, code hash `0fbaa895…`), `ff8996a` (evidence, package hash `07b349d9…`) and the first docs commit `fec6902` were the first freeze of this revision. After it, this round's GUI standard added A2b and A5b (below), which `1c9f8a2` added, with evidence `8072b8b` and the second docs commit `bc9e7f6`.
  - `1c9f8a2`, `8072b8b` and `bc9e7f6`: a review of `1c9f8a2` found that the Supervision check and search as the child could still replace the page when a read failed, that a failed channel read would break the watch page, and that S7 had not refused a sub-read nor submitted the comment and playlist-name caps one character over. `23f4ece` fixed these, with evidence `f1f1607` and the third docs commit `c098ea6`.
  - `23f4ece`, `f1f1607` and `c098ea6`: the lead's rulings of 2026-12-16 (below) and two missing S7 checks (address values; a page whose only read is refused must offer no retry). `1544dd5` applied them; its data changes moved 7 seed videos.
  - `1544dd5` (code hash `80163ccb…`), `99ae2a2` (evidence, package hash `e78f2ccd…`) and `5f43db9` (the fourth docs commit): this round's GUI standard then asked every App for extreme values (2c), for a refused read of a page already standing to leave it in place (2d), for the loading state after a redirect (A4) and for a browser step showing that a route change closes the menus and the bell, and an audit of the set found figures that no longer matched the tree. `7624e29` adds these ("Last cycle", below).
- The package hash is the verifier's, evidence included: `fadb09f206c68e674d9c9649f44fc0f48f43f3c20486c1d97286f540b5b9e9a5` (git tree `51a8f07`; 78,317,336 bytes in 2,021 files, of which `evidence/` is 38,893,922 bytes in 299 files). It is recorded only here, in [`kitewatch/index.json`](kitewatch/index.json) and in the verifier, walkthrough and dataset-demo reports beside it.
- This document and the reports beside it are in the next commit, which changes only `docs/validation/`. It is the fifth docs commit of this revision: A2b and A5b arrived after the first (`fec6902`) was made, the second (`bc9e7f6`) recorded `1c9f8a2`, the third (`c098ea6`) `23f4ece` and the fourth (`5f43db9`) `1544dd5`.

**The review's must-fixes, point by point.**

| # | Must fix | What changed | Proof |
| --- | --- | --- | --- |
| 1 | The 10 videos in `no_picture` | Each was looked at with every picture tried (recorded reason: "every frame tried is nearly black, nearly flat or a plain card"). No ffmpeg; only the frames in the picture cache and Commons' own frames. When no picture passes the frame rule, a video now shows the first picture tried that is dark but not black (mean brightness 3 or more, pixel standard deviation 5 or more), as YouTube shows a dark thumbnail (`dev/collect-pictures.cjs`, `notBlack`). 8 of the 10 get their own picture this way, none a title card, logo or text slide: the Sun in *See and hear three years of solar fireworks* (a small ESA mark in a corner), *Global Biomass*, *Extreme Mass Ratio Black Hole Inspirals*, the CEOS satellite fleet (the CEOS mark in a corner and the agencies in small print), three *Cat a shooter* devlogs (the creator's game screenshots) and a Lunatics! cloud test. Two have no picture but black, and are left out with their reason, as the trim refills: a post-production overlay layer of *Perpetual Ocean 2* (the equator line on black) and a Lunatics! animation test of 2013 whose own thumbnail is black. The refill then brought in videos whose own thumbnail is a title card or a text slide, each bringing the next of its channel; so every PeerTube video outside the seeds was measured and every text-heavy one looked at: 111 more are left out (72 designed title cards, 39 State of the Map text slides) and 8 kept by look. One duplicate (*What Do Astronauts Eat In Space*, posted twice the same day) was left out as the catalogue's other copies are. | `credits.json`'s `no_picture` is empty, and `check-pictures.cjs` now fails when it is not: "ok: 1628 pictures (1547 of 1547 videos, each its own frame or thumbnail; 27 channels; 54 people)". 8 videos of the seeds show a dark picture, counted by replaying the choice over the final seeds: 7 of the 10 (*Extreme Mass Ratio* left the seeds with the trim) and *TDRS Network 360*, which the trim brought in (the satellites' orbits around the Earth on black). `dev/screen-frames.py` (`DROP`, `LOOK`) records each decision. |
| 2 | `decodeURIComponent` in `route()`; the session before the first `route()` | `route()` decodes each part in a `try`; an address it cannot decode is Not found ("This address isn’t valid."). The start code reads the session before it draws the guide or reads the address. | Browser S6 step 1: `#/video/`, `#/channel/`, `#/playlist/` and `#/search/` with `%E0%A4%A`, each loaded directly: Not found with the tab title "Not found - Kitewatch", no page error, and History opens on the next click; step 2: the same by a link, which replaces the page before it. |
| 3 | Empty addresses; error-page titles; `#/search/` | An empty ID, and an ID that cannot be one (the seed schema's pattern), is Not found before anything is read. An empty search (`#/search/`, a space, a bare `#`) shows an empty search page. A page that could not load is titled "This page couldn’t load - Kitewatch", a busy one "Kitewatch is busy - Kitewatch". | S6 step 2 (`#/video/`, `#/channel/`, `#/playlist/`, `#/video/%20`, `#/channel/a%2Fb`: Not found, no schema message); S6 step 3 (empty search page, 0 results, "Search - Kitewatch"); S2: the two error titles. |
| 4 | The ⋮ menu | Escape closes it and gives the focus back to ⋮; its button carries `aria-expanded`, reset by an item, a click elsewhere or another menu. | S6 step 5: `aria-expanded` true when open, false after Escape and after a click elsewhere; focus on ⋮. |
| 5 | Focus after Create in the Save panel | A write can name the control that gets the focus back once the page has rendered again. After Create or a save in the Save dialog the focus is on Save; after Create in "+ New playlist" and Save in "Edit details", on their summary. | S6 step 7 (Create in the Save dialog); W5 steps 1 and 3 and the save checks. |
| 6 | Real Commons titles, without the file identifier; titles that are only a file code | `displayTitle` in `dev/import-real-catalog.cjs` removes up to three trailing identifier brackets (the NASA photo ID the file page names, a centre or asset code, a file slug, an encoding, a layout tag), a leading date or asset code, and keeps brackets that belong to the title. A file name past 100 characters whose photo ID is NASA's short title in words takes that title. Clips left with one title get their own words from the removed bracket where those are no code. The 9 titles in the catalogue that were only a code take the photo ID's words or the description's first sentence; with one whose file name stops at an abbreviation, `source.title_from` names the source of 10 titles (there were 10 code-only titles until `1544dd5` left out the Orion copy, one of them). `136ea36` adds: a YouTube ID before a part number becomes the part ("… (part 2)"); a trailing YYMMDD date code, a title that is a whole KSC photo ID, and a leading centre code with a date are removed; a file name cut at an abbreviation's full stop ("… engine No") takes the description's sentence; a file name past 120 characters can take the photo ID's words; a clip label loses file-label words ("broll", "Horizontal Video"). | 430 of the catalogue's 1,371 Commons titles changed (`1544dd5` also removes a trailing ESA video ID, "Meet Smile ESA509439", from 19 titles). A scan of every bracket of every title (identifier patterns, file slugs, file-label words), and of trailing date codes and job codes anywhere in a title, finds none. Examples: "NASA Astronaut Don Pettit Talks with AstroKobi – January 8, 2025"; "Roman's Wide Field Instrument added to the Mirror Assembly (Timelapse Balcony - Wide Field Instrument added to Mirror Assembly)"; "AFS-8-101" → "Artemis III Firing Room 1 Launch Sim"; "2609 023 AR EN" → the description's first sentence. 11 channel groups share a title as NASA's library gives it (see the lead's ruling 3 below). |
| 7 | Line breaks of the descriptions | A description keeps its source's line breaks (new lines, `<br>`, paragraphs, list items) and is shortened at the end of a line or sentence. Where Scientific Visualization Studio uploads joined their lines ("Produced VideoWatch this video …"), 150 joins are restored as new lines (a full stop before a capitalised word, or one of the studio's own line openings after a letter); a capital inside a word is never split. A PeerTube description keeps its first paragraph's line breaks. The watch page shows them (`white-space: pre-wrap`). | `vid-c190973316` now reads "Produced Video / Watch this video on the NASA Goddard YouTube channel. / Complete transcript available. / Music Credit: …" on separate lines. 174 descriptions of Ines's seed have line breaks. |
| 8 | Topics: Moos-a-dee, "launches", "astronauts", and the rule behind them | The rule matches whole words only, and each word adds its topic only on a channel of that field (`topicsFor` in `dev/dataset/roles.cjs`): the space words on a space channel, the game-making words on a programming channel, the earth-science words not on an animation or game channel, the gardening words on a gardening or nature channel. Moos-a-dee's own topics are programming and technology. | 61 videos of the catalogue change topics, 57 of them in a seed; every change is listed below. |
| 9 | Picture authors from the visual credit | `visualAuthor` in the importer leaves out the music and sound credits that the Scientific Visualization Studio and ESO list in a file's Artist field, and the lines that are no credit ("Watch this video…"); a field with nothing to leave out is kept as it is. | 29 authors changed. No author in `data/real/videos.json` or `credits.json` matches a music society tag, "Music", "Sound Effects" or "pixabay" (0 of each); e.g. `v/vid-c171444563.jpg` is credited to "NASA's Scientific Visualization Studio - Additional Graphics: vecteezy.com". |
| 10 | PeerTube `published_at` | Written as the Los Angeles wall time with its offset, to the second, as every other time. | All 541 PeerTube times in the catalogue; a scan of every time string in both seeds, `events.json` and the bindings finds none in UTC or with milliseconds; `kitewatch.videos.get` returns "2025-06-08T14:12:03-07:00" for a Moos-a-dee lesson. |

**Every topic change.** The 34 Moos-a-dee videos of the catalogue (32 in the seeds) change from gaming and animation to programming and technology; the 5 about game programming (*Beginner's Guide to Game Programming* with Allegro 4 and with SDL 1.2, *Christmas Horse … gamedev*, *If computers only understand numbers, then how do games work?*, *Moosadee.com is where you can find my stuff!*) also get game development. The other 27:

| Video | Channel | Change | In a seed |
| --- | --- | --- | --- |
| Carruthers Geocorona Observatory Assembly and Testing | nasa-goddard | − sun | yes |
| Orion's Preparations for Artemis II | nasa | − astronauts; + moon | yes |
| Lucy EP4 Instruments | nasa | − astronomy | yes |
| Lucy EP5 First Flyby | nasa | − astronomy | yes |
| Leaf Year- Seeing Plants in Hyperspectral Color | nasa-goddard | − gardening | no |
| From Space to Soil- How NASA Sees Forests | nasa-goddard | − gardening | no |
| IMAP - Carruthers Geocorona Observatory and Space Weather Follow On - Lagrange 1 Arrival | nasa-kennedy | − sun | yes |
| NASA astronaut Mike Hopkins planting Veg‑03J aboard ISS | nasa-kennedy | − gardening | yes |
| NASA’s Carruthers Geocorona Observatory and SWFO-L1 Mate | nasa-kennedy | − sun | yes |
| Planting an Artemis I Moon Tree | nasa-goddard | − gardening | yes |
| People of Artemis - Doug Parkinson | nasa | − launches | yes |
| Artemis II (Rollout to pad timelapse sunset) | nasa | − launches | yes |
| Launch Webinar QGIS for Hydrological Applications 2nd Edition | qgis-hydro | − launches | yes |
| Artemis III Core Stage Rollout Timelapse | nasa | − launches | yes |
| Human Research Obstacle Course B-roll | nasa | − astronauts | yes |
| Plants and Algae Swirl Across a South African Reservoir | nasa-goddard | − gardening | yes |
| Artemis III Firing Room 1 Launch Sim | nasa-kennedy | + moon | yes |
| CCP Crew-13 Plant Processing Tour | nasa-kennedy | − gardening | yes |
| Happy 250th to the U S A | nasa | − astronauts | yes |
| Preview for Lunatics Audiodrama, "Earth" | lunatics-wip | − earth-science | yes |
| Luanti Mod Review: Lighting Rocket | luanti-videos | − launches | yes |
| Artemis II For All Humanity | nasa | − astronauts | yes |
| Luanti Mod Review: Subspacewalker | luanti-videos | − astronauts | yes |
| ESA’s FLEX mission reveals the secret glow of plants | esa | − gardening | yes |
| NASA Technicians Move Spacer Hardware for Artemis III | nasa | − launches | yes |
| Silicon Shield: A synthetic biology platform that enhances crop stress resistance using plant silicon | igem-talks | − gardening | yes |
| The CPS cycle (Citrus × Protein × Soil): Restoring Wildfire-Damaged Soil | igem-talks | − gardening | yes |

Some of these follow the new titles: a topic word that was only in the removed identifier ("SLS" in a Marshall file code, "crew" in a long file name) no longer adds its topic.

**After the title, description and topic changes.**
- **Content levels:** `levelFor` was run again on all 1,912 catalogue videos with their final titles (`1544dd5`): no level changed against `9f309a11`, in the catalogue or the seeds. *NASA’s TRACERS Studies Magnetic Explosions Above Earth* and *Space Station Astronauts Collect Blood Samples for Science* stay `all`; the trim no longer takes TRACERS into the seeds. The first list now catches 22 titles in the catalogue, 19 in the datasets (the dropped title cards took *Bird Flu Kills Thousands of SEABIRDS* and *OSM contribution analysis in war time*).
- **"yo-yo" as Tali:** the business test passes (the first ten have yo-yo in the title, every match holds yo-yo); in the browser, W6 finds 21 videos that Tali can see, as before.
- **Seed size:** Ines's compact seed is 1,844,636 bytes, 105,364 under the 1,950,000-byte test cap (the builder keeps it under its own budget, 100 KiB below the cap, by leaving out the longest transcripts: 217 kept, 42 left out); Joss's is 1,746,751.
- **Links:** 67 of Ines's 1,546 videos keep 72 links in their real descriptions, counted as the review counted them (an `http://`, `https://` or `www.` address): 70 in 65 at `9f309a11`. The "95 links in 66" this report gave on `23f4ece` and before was a miscount.
- **Real share:** Ines 60.1% of all records and 59.9% of dated ones, real or mixed leading in 24 of 24 months (22 at 1.25×; 2026-03 is short by 15 and 2026-11 by 5); Joss 76.2% and 76.0%, 24 of 24 months, all at 1.25×.

**The lead's rulings of 2026-12-16 (`1544dd5`).**
1. **The account is read with every page change:** kept. The App README now says why: the account carries the state version that writes send and the freshness check compares, and keeping it from an earlier page made a write fail as stale in a rehearsal. `GET /api/tools` and the picture credits are never read again on a page change (S6 step 4; the load check: 0 tool discoveries).
2. **Dark frames with a corner mark:** both kept, described as they are. The Solar Orbiter video (`vid-c160731434`) shows the Sun as a disc in the middle of a black field, with ESA's mark top left and a "STIX flares" label and the date in small print along the bottom. The CEOS fleet video (`vid-c185415289`) shows the Earth ringed by the fleet's orbits, with the CEOS mark top left and the member agencies' names in small print along the bottom. All six cached frames of each look the same (the start, 1/6, 1/3, 1/2, 2/3 and 5/6), so no other frame shows the subject better.
3. **Videos of one channel with one title:**

   | Group | What tells the files apart | Outcome |
   | --- | --- | --- |
   | NASA, Army National Guard Partner on Artemis Lander Training | "HAATS 1", "HAATS Overview" and an ID in the file names | "… (HAATS 1)", "… (HAATS Overview)"; the third keeps the title |
   | Artemis III Liquid Oxygen Tank Moves to Next Phase of Production | "Break-over Cell A" and "110 to Final" in the file names | "… (Break-over)", "… (110 to Final)" |
   | Solar Eclipse Captured by Orion During Artemis II Lunar Flyby | the file pages: "flight day 6" and "flight day 4" | "… (flight day 6)", "… (flight day 4)" |
   | Artemis IV Liquid Oxygen Tank Prepares for Hydrostatic Proof Testing | "Area6 to VAB" and "lift to CellF" in the file names | "… (Area6 to VAB)", "… (lift to CellF)" |
   | Artemis IV Liquid Hydrogen Tank Completes Proof Testing | "Drone" in one file name | "… (Drone)"; the other keeps the title |
   | A view from cameras on the exterior of the Orion spacecraft… | nothing: both file names are codes (`art002m1200912311`, `…324`) and both file pages give the same description word for word | the shorter (`vid-c192480397`, 383 s) is left out as a second record of one work; the trim moved 7 seed videos |
   | Wildland Fire Operations 2040 | only NASA's asset ID (`GRC-2025-CM-0132`, `GRC-2026-CM-0106`) | one title, as NASA published both |
   | Artemis III Liquid Hydrogen Tank Moves To Final Assembly; Artemis IV Core Stage Boat Tail Rolls Out at Michoud | a file label: "TL" (timelapse), "TL v3" | one title; restoring the label is the lead's call, as must-fix 6 removed file labels |
   | Flight Dynamics Research Facility (FDRF) Ribbon Cutting Ceremony | a file label: "BROLL" | one title; the same call |
   | Artemis II SRB Rollover and Lift Timelapse; NASA's Underway Recovery Test 12 (URT-12); Artemis II CDDT; Artemis II Rollout; Artemis II Rollout for Launch; Artemis III RS-25 Engine Processing Timelapse; Roman Space Telescope Transport from PHSF to LC 39A | NASA's asset ID (some repeat the title in it); these already shared one title at `9f309a11` | one title, as NASA published each |

   That leaves 11 groups in the catalogue and 9 in each seed. The 9 restored labels are in `DISTINCT` in `dev/import-real-catalog.cjs`, each with its source in `source.title_label_from`. The same pass found 19 ESA titles ending in ESA's video ID ("Meet Smile ESA509439"), now removed.
4. **2026-11 below the 1.25× target:** 85 real or mixed against 72 synthetic, short of the target by 5 (2026-03 by 15); real or mixed leads in all 24 months, for Ines and for Joss.
5. **TRACERS outside the seeds:** the business test checks both sides in the catalogue: *NASA’s TRACERS Studies Magnetic Explosions Above Earth* passes the child's word list, and the listed titles about deaths, the 9/11 memorial and "BADASS" are caught.

The 7 seed videos the trim moved: out went *Luanti Mod Review: Lootboxes*, *Leaf Year- Seeing Plants in Hyperspectral Color*, *NASA astronauts discuss life in space with WTAE-TV*, a Jack Hathaway interview, the left-out Orion view and two *Artemis II Orion Mission Evaluation Room* clips; in came seven NASA Johnson videos (a spacesuit test, the Axiom-4 docking, *Station Science 101- Astrophysics on the ISS*, a field training, a translunar Mission Evaluation Room clip, the crew's ABC and Fox News interview and the flight-day-4 eclipse). Each newcomer's picture was looked at: none is a card, logo or text slide. No level or topic changed.

**Last cycle of this revision (code `7624e29`).** This round's GUI standard asked every App for four more things, and an audit of the `1544dd5` set found figures that no longer matched the tree. `7624e29` answers both.
- **2c, extreme values, over MCP.** Every tool that takes a number, date or time was sent 0, -1 and 2^53, and times at years 1 and 9999 (in UTC, at +14:00 and -12:00, and as bare dates where a date-time is asked); `supervision.history`'s `date` also got `2026-02-31`. Each answers with a refusal Kitewatch or Core names, or a valid result; none gives `internal_error`.
  - **What failed before:** `supervision.history` with `date: "9999-12-31"` threw a RangeError, because the next day cannot be written in four digits, so Core answered `internal_error`. With `date: "2026-02-31"` it read 3 March. It now reads 9999-12-31 to the end of time and refuses a day that is no calendar day (`invalid_arguments`).
  - **Business test** (`Extreme values: …`): 135 cases over eleven tools, through the App-only harness with each tool's input schema first, as Core does. 89 are refused by the schema, 41 answered, and 5 refused by Kitewatch with a named code (1 `invalid_arguments`, 4 `invalid_range`). The calendar's ends read empty, and a range from year 1 to 9999 deletes every row.
  - **Walkthrough, over real MCP:** 12 checks: eleven tools (adding `account.update`'s `auto_delete_months`), and a write naming version epoch 0, -1 or 2^53 or revision -1 or 2^53. The answers were 57 `invalid_arguments`, 34 `ok`, 4 `committed`, 4 `invalid_range` and 2 `stale_version`, over 101 calls.
- **2c, extreme values, through the page.**
  - The history range's date pickers carry `min` 2000-01-01 and `max` today in the account zone. A day outside them, typed or set by script, gets "Pick days from January 1, 2000 to today." before any read: Preview submits no form, so the browser's own check would never run. Before, 9999-12-31 overflowed the page's next-day sum and said "Pick both a first and a last day.", and a year under 100 was read as 19xx (`Date.UTC(1, 0, 1)` is 1901-01-01).
  - 0, -1 and 2^53 in every number an address holds show the nearest page with its note, and no read is sent with them. The position slider stops at both ends of the video.
  - An answer Kitewatch has no words for (Core's `internal_error`, such as "App handler failed", or a Host error page) now says "Kitewatch couldn’t answer just now." Before, `call()` showed Core's own message and `request()` the Host's error text.
  - Proof: browser S8 steps 1–7, and a new scan rule: no page state may show Core's or the Host's own words ("App handler failed", "internal_error", "MCP request …" and the Host's refusals).
- **2d, refused reads of a page already standing.** Before, `refresh()` mapped a refused own read to Not found whenever it happened, so a refused Show more turned a standing channel page into Not found. Now Not found applies only while a page is being opened, or when its record is gone (`not_found`, deleted elsewhere, so it does not stay on screen). A refused read of a standing page leaves it as drawn and says "Kitewatch couldn’t read that, so the page shows what it read before." The address and the state version that writes send go back to those the page was drawn with, so a reload opens what is shown, and the background check reads the page again. Proof: S8 steps 8–9 (Show more on a channel; Refresh and the End key on a watch page; Refresh on Watch Later and on Supervision; then Show more and Refresh work).
- **A4, the redirect after a write.** Kitewatch has no status line and never says it is up to date. Its one redirect after a write, Delete playlist to Playlists, already painted the loading placeholders; S8 steps 10–11 now prove it with the Playlists read held back 3 s. Create and Save change no address, so they have no redirect.
- **Route changes.** S8 step 12: Back with a ⋮ menu open, Forward with the bell open, and a guide link with both open each close them, with `aria-expanded` reset.
- **The figures**, all recomputed from the tree by one script ("Figures" in the runs below):
  - App README: the frames picked over text-heavy pictures are 159 Commons files and 297 PeerTube videos (it said 158 and 298); in Ines's seed by channel, Goddard has 237 videos with 33 transcripts (238 and 34), Johnson 205 with 53 (203 and 52), and Luanti Videos on share.tube 16 (17).
  - Layout: desktop Watch Later is 0.67 (0.6651), not 0.66; the evidence and layout READMEs said every score matched `031108c` to two decimals.
  - This report: 9 titles in the catalogue were only a code (it said 10; the tenth was the Orion copy `1544dd5` left out). In `index.json`, `titles.title_from` is 10 (it said 11) and `layout.scores_changed_to_two_decimals` is 1, Watch Later (it said 0).
  - Found besides, while running the checks and regenerating the evidence README from the run's report: part B below gave the pictures' size as 29,556,055 bytes, which matches no file set of this tree (28,814,287 bytes of JPEG files; 29,592,353 with the two JSON files); and the evidence README's limits table gave line numbers and its values line page states of an older run. Both are now taken from this tree and this run.

**The GUI standard of this round (part A).**
- **A1 Malformed addresses, A2 empty and unknown addresses, A3 tab titles:** as must-fixes 2 and 3; `#/nonsense` stays Not found with no guide item marked (S3).
- **A4 Reads:** Kitewatch has no status line and never says it is up to date; a page change shows grey placeholders. `GET /api/tools` is read when the page loads, on Refresh and Retry, and after a failed discovery or a refused tool; never on a page change (S6 step 4: 0 discoveries in six page changes) and never by the background check (load check: 0 in 2 × 120 s). The account is still read with every page: it carries the state version the page's writes send. A version kept from an earlier page made a write after a change made elsewhere fail as stale although the page showed the change (W7 failed that way in a rehearsal), so it was not kept. The one redirect after a write, Delete playlist to Playlists, shows the placeholders at once (S8 steps 10–11, `7624e29`).
- **A2b Refusals in place (`1c9f8a2`, `23f4ece` and `1544dd5`):**
  - Only the read of the item the address names (a video, channel, playlist or supervised child) makes a page Not found, for `not_found`, `video_unavailable` or `invalid_arguments`.
  - Any other read that fails is said where its content would be, and the page stays: the search, a transcript search, the comments, the watch page's channel read (the channel line keeps its name and says so in place of the subscribe controls), a channel's further pages, a playlist cover, the child's history, the channel list, the Supervision check and the search as the child. Trying again works without a reload.
  - Retry is offered only for a lost answer, a busy Host or a tool the run did not list; a refusal that would come back the same offers Go to Home.
  - Every text field carries its tool's cap: search words 200 (the search box, the transcript search and both Supervision searches), a comment 10,000, a playlist name 150, a description 5,000. A value set past the cap by script is refused in Kitewatch's own words before any write ("A comment needs some text, and at most 10,000 characters.", "A playlist name can be at most 150 characters.").
  - Values from the address are checked before the read. Search words or a transcript search over 200 are not sent: the page shows "Search words can be at most 200 characters." in place. Any other value no read would take (an order, filter or tab name Kitewatch does not have, a count, offset or position that is no number or out of range) is never sent either: the page shows the nearest valid value and says "Part of this address isn’t valid, so Kitewatch shows the nearest page it has." in place (`1544dd5`).
  - Proof: S7 steps 1–3 and 6: one character over the cap typed into the search box, the transcript search and both Supervision searches, and over-cap words in the address: the page stays, no read is sent, the next search works; the comment and playlist-name caps submitted one character over. Step 4: six address values no read would take, each the nearest page with the note, and a valid address without it. Step 5 refuses sub-reads with an injected `invalid_arguments` answer (the watch page's comments, transcript and channel; the Supervision history and channel list): each is said in place and the page stands; the own video read refused is Not found; History with its only read refused offers Go to Home and no Retry; Refresh brings every part back.
- **A2c Extreme values (`7624e29`):** every tool that takes a number, date or time answers 0, -1, 2^53 and times at years 1 and 9999 with a named refusal or a valid result, never `internal_error`; the history range pickers carry `min` and `max`; Core's and the Host's words never reach the page ("Last cycle" above; S8 steps 1–7, the business test and 12 walkthrough checks).
- **A2d A standing page (`7624e29`):** a refused read of a page already standing leaves it as drawn, under its address and version; Not found applies only while a page is opened or when its record is gone (S8 steps 8–9).
- **A5 Stale records:** as before: a stale refusal reads the page again (S1); the 3-second re-read reads the account's version only, pauses while the tab is hidden, stops after an expired session until a reload, and reads no tool list.
- **A5b A Host restart (`1c9f8a2`):**
  - A 401 "Access link required" (and an old link's 403 at `/session`) stops the background check. The page says "This page’s access link is no longer valid. Open the link the Host printed.", never the Host's words and never that it tries again.
  - An access link pasted into the same tab opens a new session; the old link keeps the calm view with no Retry.
  - A route change, Back included, closes every dialog, menu and panel.
  - Proof: S7 steps 7–9, on a real Host stopped and started again on the same port and state folder: 0 requests in the 10 s after the 401, the old link calm, the new link opening Home. S7 step 6 shows Back closing the Save dialog with nothing created. S8 step 12 shows Back, Forward and a guide link closing the ⋮ menu and the bell, with `aria-expanded` reset.
- **A6 Menus and panels:** as must-fixes 4 and 5; a panel that opens in place ("+ New playlist", "Edit details", "+ Create new playlist") sets `aria-expanded` on its summary and closes with Escape, focus on the summary (S6 step 6).
- **A7 Forms:** required fields say so in their labels ("Name (required)", "First day (required)", "Last day (required)"; S6 steps 6 and 8), and an empty one gets Kitewatch's own message (W5, W3).
- **A8 Wording:** counts use singular and plural; the dialogs name a thing as its list does. No change was needed.
- **A9 Busy lock:** unchanged; S2 covers it (a lock 403 and a timeout asked again, then the page with no message). The load check on `7624e29`: 2 MCP clients, 2 runs of 120 s, 1,516 reads, none answered by Core's lock in these two runs, 88 page answers, none refused, 0 messages on screen.
- **A10:** real photographs only, with the Picture credits link at 390, 800 and 1360 px (M1); lists page to the end; no environment wording, IDs, raw enums or UTC times on the pages (209 states scanned, 0 hits); layout desktop 0.75 and phone 0.86.

**The evidence (part B).** `docs/validation/kitewatch/evidence/` moved into `apps/kitewatch/evidence/`, merged with `layout/` and `data/`. The App README, the evidence README, the layout README, `index.json` and the scripts' paths follow; the browser test writes there by default, and the load check too. The evidence README says what `code_sha256` covers and that the browser report's clean tree is the package outside `evidence/` at the code commit. No size check counts the evidence: `check-pictures.cjs` counts `gui/public/img/` only (28,814,287 bytes of JPEG files, 29,592,353 with `index.json` and `credits.json`; the limit is 33 MB), and the Agent asset bundle is empty.

**The runs** (2026-12-16, macOS, Node v22.23.5, ports 8940–8949), all on `7624e29` and its evidence commit `53c1cf4`:

| Run | Command | Result |
| --- | --- | --- |
| Business tests | `cd apps/kitewatch && npm test` (and in a `git archive` copy of the code commit's package alone, with only `PATH` and `LANG` set; the verifier's standalone checks run them on the final package) | 61/61 both; `npm run example` exit 0 |
| Consistency, realism | `node tests/consistency.cjs`, `node tests/realism.cjs` | pass |
| Pictures | `node dev/check-pictures.cjs` | ok: 1,628 pictures, 1,547 of 1,547 videos |
| Generators | `build-contracts`, `build-fixtures`, `import-real-catalog --offline`, `build-dataset`, `screen-frames.py`, `collect-pictures --offline`, in a `git archive` copy of `53c1cf4`, one command at a time | `diff -rq` against the archive: no difference |
| Public App verifier | `npm run app:verify -- --app apps/kitewatch` | passed, 52 checks, package hash `fadb09f2…` ([report](kitewatch/public-runtime.node22.json)) |
| Walkthrough | `node apps/kitewatch/examples/mcp-walkthrough.cjs` | passed, 129 checks, 241 calls ([report](kitewatch/mcp-walkthrough.node22.json)) |
| Dataset demo | `node apps/kitewatch/examples/dataset-demo.cjs` | passed, 72 checks; requests of 1,859,057 (Ines), 1,761,106 (Joss) and 1,395,930 bytes (slice) ([report](kitewatch/dataset-demo.node22.json)) |
| Coverage | `node apps/kitewatch/dev/coverage-report.cjs --json` (and `--account joss`) | byte for byte the committed [coverage.json](kitewatch/coverage.json) and [coverage-joss.json](kitewatch/coverage-joss.json); content levels unchanged (each seed: 1,446 `all`, 35 `9+`, 65 `13+`) |
| Figures | a Node script, kept outside the repository, that recomputes from the tree the figures stated in the App README, the evidence and layout READMEs, this section and `index.json`, and checks each place that states them | the stale figures the audit of `1544dd5` listed (the picture split, three rows of the seed table, the Watch Later score, the titles that were only a code, two counts in `index.json`), and besides them the pictures' size in part B and, in the evidence README, the limits table's line numbers and the values line, which no earlier run had refreshed: all corrected; after the fixes, no mismatch |
| Browser, installed Chrome, once | `node apps/kitewatch/tests/browser.cjs --chrome --port 8940` | PASS, 242 checks over 209 steps in 32 sequences, Google Chrome 159.0.8154.107, 18:57–19:16Z; code `7624e29`, code hash `9e5c8d0a…`, clean tree ([evidence index](../../apps/kitewatch/evidence/README.md), [report](../../apps/kitewatch/evidence/report.json)) |
| Load check | `node apps/kitewatch/evidence/load-check.cjs 8948 --runs 2 --seconds 120 --clients 2 --chrome` | PASS: 1,516 reads, 88 page answers, none refused, 0 on screen, 0 tool discoveries ([load-check.json](../../apps/kitewatch/evidence/load-check.json)) |
| Layout | `capture/kitewatch.py --only history` (`--port 8946`, and `--phone --port 8947`), then `capture/merge_facts.py same` against `candidate.json` and `phone/candidate.json` | History's facts unchanged on both sides, so every committed score stands: desktop 0.75 (0.7463) over 12 pairs, phone 0.86 (0.8603) over 9; complete, pass ([layout README](../../apps/kitewatch/evidence/layout/README.md)) |
| Current `main` | `main` at `02a6c570` (fetched read-only earlier on 2026-12-16; no fetch this cycle); `git merge-tree` of the evidence commit `53c1cf4` and `main` (tree `43472fd`) | no conflict; on a scratch copy of the merged tree: verifier 52 checks with the same package hash, business tests 61/61, walkthrough 129 checks |

**Not regenerated:** the extra states, the route sweep, the Kitewatch side of the dialog and error references and the extra 4-client load run (on `41e35c2`), and `base-runtime.json`, `reference-suite.*.json` and the `node18` reports. The browser test covers the states the first four show on this code.

## Revision of 2026-12-14: the real catalogue

This revision answers Chenngzz's implementation review of `2423c8f` ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7550431009), 2026-12-09). It follows their answers of 2026-12-12 on sources ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7646982520)) and of 2026-12-14 on events and PeerTube channels ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7690936321)). It describes package `031108c`: the real catalogue of `41e35c2` with the fixes of 2026-12-15 (below), made in three steps (`0a2a8ad`; `f3df81d` after a delta audit of it; `031108c`, which corrects two coverage lines of the App README). The sections after it describe the earlier packages they name; their figures are historical.

**The fixes of 2026-12-15.** An independent audit of `41e35c2` reproduced its tests, digest, layout, pictures and search paging, and found the points below; a delta audit of the first fix, `0a2a8ad`, found a few more. Package `031108c` fixes them all; every figure in this section is recounted on it.
- **Figures that were wrong for `41e35c2`** (corrected here; historical for that package): `check-pictures` printed 1,612 pictures, not 1,614 (that was the folder's file count, with `index.json` and `credits.json`); 27 real videos in Ines's seed lasted exactly 120 s, not 26; the chapter lists PeerTube gives were on 121 videos, not 122; the channel pictures were 21 named Commons photographs (20 that fit a channel, and Fennel Ridge Skywatch's) and 6 Wikidata photographs, not 20 and 6. The layout README said 460 videos show a frame of their own (461 in that package) and named a local commit that is not in this branch; both are corrected in the package. The delta audit of `0a2a8ad` found two more statements in this section wrong for that package (the link count of the real descriptions, and a bullet that still called *Oddly Specific Wikipedia Articles* 9+); both are corrected.
- **Content levels.** 13+ is now also for a video centred on deaths, casualties, accidents or an accident's investigation, or on graphic ground footage of a disaster's human toll. A scientific or data visualisation keeps its level (a named storm from orbit, a flood map, a fire's spread or smoke seen from a satellite): it is educational and suits a 9+ child. 13 titles in the seeds moved to 13+, so Tali (9+) no longer sees them: *British Airways Flight 5390*, the four shorts by Ghoul Productions (*Hindenburg Disaster*, *Nikephoros II Phokas*, *Ludwig II of Bavaria*, *Loveland Frog*), *Robert Todd Lincoln* and *1593 Transported Soldier Legend* (their frames' captions tell of deaths), *Oddly Specific Wikipedia Articles*, NASA's three Days of Remembrance, *Death's Branding* and *Kamikaze GT*. *Spread of the Palisades and Eaton Fires* is a satellite view of the fires' perimeters and stays `all`. An explosion in physics and blood in medical science are not a casualty either, so *NASA’s TRACERS Studies Magnetic Explosions Above Earth* and *Space Station Astronauts Collect Blood Samples for Science*, 13+ by a word in `41e35c2`, are back at their channel's level, while a mod named *Blood Splatter* stays 13+. Every `all` and `9+` title was read again. `levelFor` and the business test state the criterion; the test fails on the data of `41e35c2`.
- **Five thumbnails.** Three were re-picked from their own frames at 20%, 40% or 60%: *Artemis II Rollout* (40%: the rocket leaving the Vehicle Assembly Building, in place of the Artemis logo), *How Atoms Are Defying Gravity* (40%: the cloud of atoms, in place of a drawing with the NASA logo) and *Building toward a Moon Base* (20%: a spacecraft over the Moon with a short caption, in place of a company wordmark). Two are left out: *Revised Main Title Sequence* (every frame tried is a character card naming the character or its performer) and *Celebrate Women 2026* (its own picture is a slide of named portraits with a logo, and every cached frame is a text-only slide).
- **Title cards brought in by the trim.** The new levels change the child's generated rows (218 → 210) and so the surplus trim, which brought in 13 Kate Making Waves videos of February and March 2025 whose own thumbnail is a designed title card. Each was looked at and left out ("the video's own picture is a designed title card, and no clean frame of it was taken for this build"), and the trim's next video was screened the same way, in seven rounds until none failed. The last fixes changed the trim once more and brought in 24 videos, each screened and looked at: none was left out; two Commons videos show their own frames (read from Commons that day), a lecture shows its UML diagram rather than a text-only slide, and two screencasts and a talk's slide on stage keep their own pictures. Real or mixed records still lead in every month of both seeds.
- **Feedback after viewing.** The generated "don't recommend" choice now follows the owner's last hand-placed row on that channel, so no viewing of a channel turned away comes after it (the builder's realism check refused a dataset where it did, for Joss).
- **Refusals in the page's own words.** A 403 "Invalid request token" says "Your session expired. Reload the page.", with Reload page, and stops the 3-second background check until the page is reloaded; a 403 for a tool the page did not discover says "This action isn’t available." Neither shows the Host's words, and neither is asked again. `GET /api/tools` is also asked again after a dropped connection, with the same backoff as a read. Browser S2 checks all of them.
- **Layout.** Only the Jet Propulsion Laboratory's channel page's data changed while the catalogue moved; its pair was measured again each time. On the final catalogue the page lists the same 18 videos as on `41e35c2`, and its facts are those of `41e35c2` (desktop 0.83, phone 0.72). Every other measured page reads the same data. Averages: desktop 0.75, phone 0.86.
- **Picture credits** date a picture read after the collection by that day (2026-12-15 for 11 of them).

**The review of 2026-12-09, point by point.**

| Item | Status | What changed | Evidence |
| --- | --- | --- | --- |
| Must fix 1: most of the data real, with the real share by kind and by month | Done | **Real:** 26 channels (9 organisations from Wikidata, 17 creator channels on PeerTube) and 1,534 of their own videos in Ines's seed (1,041 Commons files, 493 PeerTube videos), with real titles, lengths, dates, descriptions, 218 real transcripts (Commons timed text, CC BY-SA 4.0) and the chapters PeerTube lists (121 videos). **Synthetic, each with its reason in the coverage report:** the account's own records, the comments, the pseudonymous channel and the run's events. **Real or mixed:** Ines 60.2% of all records and 60.0% of dated ones, with real leading in all 24 months; Joss 76.1% and 75.9%. One month is short of the 1.25× aim (2026-03, by 13); real still leads in it. (2026-10 was short by 4 in `41e35c2`.) The 1.5× trim sets the share at about 60% in a trimmed month. | [coverage.json](kitewatch/coverage.json), [coverage-joss.json](kitewatch/coverage-joss.json); App README "Real share" (kind × month table) |
| Must fix 2: pictures that are not photographs, do not fit their titles, or show a logo | Superseded | Every video shows a picture of its own (a Commons file's frame, or the creator's own PeerTube thumbnail), under the video's licence and author: 1,525 of 1,535 videos. Where that picture is mostly text (a title, logo or warning card), the video shows one of its own frames at 20%, 40% or 60% instead (461 videos), chosen by a stated text measure and then looked at. 43 videos whose own picture is a card (or a slide of named portraits) and which have no clean frame (every frame tried is a card, a text-only slide, black, or cannot be read, or, for 13 Kate Making Waves videos, none was taken for this build) are left out of the catalogue with that reason; a look never keeps a designed title card. The 10 videos without a picture fail the frame rule (nearly black, flat or a plain card) and show a plain tile. Every channel picture is a photograph with no face, logo or readable text: 21 named Commons photographs (20 that fit a channel, and Fennel Ridge Skywatch's) and 6 Wikidata photographs (P18), 27 in all. Kennedy Space Center's is a Falcon 9 launching at night from Space Launch Complex 40 at Cape Canaveral Space Force Station (U.S. Space Force photo, 2023), in place of its P18 photograph with NASA's insignia. The two named commenter pictures (`p/sunita-bose.jpg`, `p/joanna-price.jpg`) are now photographs (a lighthouse, a hedgehog). `c/ch-lagspire.jpg` and every listed video picture are gone with the invented catalogue. | `node apps/kitewatch/dev/check-pictures.cjs`: ok, 1,606 pictures; `gui/public/img/credits.json`; `apps/kitewatch/dev/dataset/frame-picks.json`; App README "Pictures" |
| Must fix 3: "invented" on Picture credits | Done | The sentence is removed. The page shows each picture's source, author, licence, site and kind. `dev/check-pictures.cjs` refuses "invented" or "stand-in" in the credits' own words, and no such word is in `gui/`. | `gui/src/app.js` (`showCredits`) |
| Should fix 1: the tab title | Done | Home is "Kitewatch"; every other page is its heading followed by " - Kitewatch" (no "PALE"). | Browser M1: the tab title on Home, a watch page, a channel, History and Picture credits |
| Should fix 2: "Give the playlist a name." in Edit details | Done | Edit details says it for a name of spaces, as the Save panel does, and saves nothing. | Browser W5: a blank name in Edit details |
| Should fix 3: "Search as Tali" for "slime" found origami | Done | Video search, for Ines and as Tali, matches only whole words of a video's own title and description, never Kitewatch's topic tags (the loose match the review found) and never the start of a word. A hyphenated term such as "yo-yo" is one phrase, and videos with the words in their title come first. "Search as Tali" shows that order, ten more at a time to the last match. A topic link (a channel's topic chip, a video's #tag) now opens the topic filter (`#/search/#<topic>`) instead of a search of its words. | Browser W6: "yo-yo" as Tali (the yo-yo videos, no "You…" talk, Show more to the last); browser W1: a topic chip; business tests on the fixture (a topic's words do not find a video tagged with it) and on the evaluation dataset |
| Should fix 4: channel names broken on the phone subscriptions page | Done | On a phone, the name has its own line beside the picture and wraps only between words; the notices menu and Unsubscribe sit on a second short line. Of Ines's 16 rows, 15 are 64 px high and NASA's is 84 px, because its full name takes two lines (phone subscriptions pair 0.93). | Browser M1: no channel name broken inside a word |
| Should fix 5: 52 videos of exactly two minutes | Superseded | Lengths are the real videos' own: 26 real videos in Ines's seed last exactly 120 s, as their files do (27 in `41e35c2`). | `data/real/videos.json` |
| Should fix 6: screenshots and `docs/validation/` regenerated | Done | This document's revision section, `kitewatch/evidence/` (`report.json` and its screenshots from one browser run on the committed package), the coverage reports, the dataset demo, the walkthrough and the verifier report. | Below |

**The answer of 2026-12-12 (sources).**
- **Sources:** Wikidata for channels; Wikimedia Commons and PeerTube for videos and frames, each with its own licence. Real Commons timed text is used where it exists. Comments and the viewer's own records stay synthetic, labelled by kind. Chapters are PeerTube's own where they exist; Kitewatch writes only the two chapter lists example 2 needs, and labels them synthetic.
- **Names and attribution:**
  - The real channels keep their real names.
  - The authors are credited in `apps/kitewatch/data/CREDITS.md`, `data/real/` (per record) and `gui/public/img/credits.json` (per picture).
  - Commenters, Ines's family and the accounts are invented and private.
- **YouTube API data:** not used. Nothing from YouTube is in the repository except the blurred layout references.
- **More real records where synthetic still outnumber them:** real or mixed records lead in all 24 months for both accounts.

**The answer of 2026-12-14, point by point.**

| Their point | Answer | Where |
| --- | --- | --- |
| Re-theming the scenarios to space and Earth science is fine; say so in the README | Done: the App README says the scenarios are re-themed to space and Earth science, maps and gardening, and that the reviewer accepted it on 2026-12-14. Its table lists every change against the approved proposal, including example 1's check of a continue-watching item. | App README, "Scenario changes against the approved proposal" |
| 1. A reply, premiere, retitle or deletion that never happened must not be put on a real organisation; use one or two pseudonymous channels for the scenario events, their videos may be real CC BY or CC BY-SA works with the real attribution in the credits file, and label those event records synthetic | Done, with one pseudonymous channel, Fennel Ridge Skywatch (`ch-fennel-ridge`), which no organisation or person runs and whose name matches no real channel. It carries the deletion, the retitle, the reply `cm-hb-9001` and the premiere, and the two fixture replies "by the channel" (`cm-hb-8803`, `cm-sh-4415`). Its videos are 16 real public-domain NASA works (12 JPL, 4 Goddard), each keeping its real title, length, date and description, with its real author and page in `apps/kitewatch/data/CREDITS.md`, `data/real/videos.json` and `credits.json`. The coverage report labels the channel and the five run events synthetic, and the videos mixed in `channel_id`. Real channels keep their real names and do nothing that did not happen. | App README, "Simulated events"; [coverage.json](kitewatch/coverage.json) ("channels", "run events") |
| 2. A PeerTube channel can act as a channel when the videos are its own works under CC BY or CC BY-SA; record the licence, the author and the source URL on each video; leave out NC and ND videos if you crop or change them | Done. Each of the 17 PeerTube channels was checked by hand: the uploader is the author. Every video in `data/real/videos.json` records its licence and licence URL, its author and its source page (CC BY 4.0, CC BY-SA 4.0 or CC0 1.0). The frames are resized and cropped, so no NC or ND source is used anywhere: the importer takes no NC or ND video, and `dev/check-pictures.cjs` refuses an NC, ND or GFDL credit. | `data/real/videos.json`; `gui/public/img/credits.json` |
| Give the real share by record kind and month in the coverage report, as the `env-real-data` skill describes | Done: `dev/coverage-report.cjs` gives a kind × month table (real or mixed against records of each kind, for every month of 2025–2026), next to the tables by kind and by month, for all records and for dated ones, with the reason for each synthetic kind. `evidence/data/record-kinds.md` fills the skill's record-kinds table. The App README states which parts of the skill's evidence the package produces and which it does not, and why: the skill's `check_real_data.py` was not run, because its own scan fails the 70 links that 65 real descriptions keep, it expects invented names where real channel names are allowed, and it asks for the product's own count; the manifest and labels are not built. | [coverage.json](kitewatch/coverage.json), [coverage-joss.json](kitewatch/coverage-joss.json); App README, "Real share" |

**No real creator in a negative role.** Tali's two blocks are on Kennedy Space Center and Johnson Space Center, with a length-based reason from Kitewatch's own duration field. Every seed feedback record names an organisation, and no not-interested choice falls on a video whose title names a living person (Joss's is on an ESA flyby simulation). No row of Tali's refused attempts names an individual either: her blocked and above-level attempts skip any title that names a person (`NAMES_PERSON`), and the Library of Congress attempt, whose every video is an interview, is now on a Wikimedia Foundation session, above her level by `levelFor`. Their reasons are Kitewatch's own fields (her blocked channels, the video's content level). The browser test's Not interested and block-and-unblock use organisations' channels. Example 3's run-time attempt on the Luanti mirror is stored as "Not an approved channel": it is the child's own attempt under her parent's list, which names the owner's main channel by handle, not a judgement of the mirror (App README, scenario changes).

**Also in this revision.**
- **Paging to the end on a channel page.** The page shows 100 videos, then Show more adds 100 at a time to the last, in Latest or Oldest order (`#/channel/<id>/latest|oldest/<shown>`). `kitewatch.channels.get` gains an optional `offset` (additive; `video_count` is the total).
  - NASA (245 videos at the example clock, as `channels.get` gives them) and Goddard (239) reach their oldest videos.
  - Checked by a business test (offset pages of the fixture channel, and the two largest evaluation channels paged to their oldest video) and by browser W1 (Show more to the end on NASA's channel, then Oldest).
- **Search.** Whole-word matching, as above. `kitewatch.videos.search` gains an optional `offset` (additive; `total` counts every match), so the search page and "Search as Tali" read to the last match: the search page shows 20 more at a time, "Search as Tali" ten.
  - Checked by business tests (offset pages of the fixture; "space" on the evaluation dataset read to its last match, as the child too) and by browser W1 ("mars", Show more to the last) and W6.
- **Content levels.** `levelFor` (`dev/dataset/roles.cjs`) makes a video 13+, above Tali's 9+, when its title names sex, drugs, alcohol, tobacco, swearing ("badass" included), a terror attack (9/11), killing, weapons, a shooter game, a kamikaze, war, blood (not in medical science), an explosion (not in physics), horror or ghouls, or a death, a memorial or remembrance, a tragedy, an accident or a disaster, and when the video is centred on an accident or a death with no word for it (`SUBJECT_13`; see the fixes of 2026-12-15 above). It makes a video at least 9+ when its title names disease or something frightening, or a dead or dying star.
  - Every video the rule raised was looked at (title, description, picture), and the same words were looked for in every description: the App README's "Content levels" lists what was found.
  - *Patreon Says Yo-Yoing Is "Sexual Activity"*, the four *Cat a shooter* devlogs, *BADASS Instrument Testing* and the WSTF fire department's 9/11 memorial, among others, are 13+, and since 2026-12-15 NASA's Days of Remembrance, *British Airways Flight 5390*, the Ghoul Productions shorts and *Oddly Specific Wikipedia Articles* (whose description lists people who died) too; the other descriptions with those words (dead stars, a building's name, disease research) were read and stand.
  - Every `all`-level title with a news, disaster or war word was looked at; "Army National Guard" lander training, a "Swiss Army knife" for maps and a cargo launch on September 11 stay `all`.
  - A business test checks the datasets against its own word lists, separate from the rule.
- **Title cards.** Every video picture was screened for text (`dev/screen-frames.py`, the system's text recognition) and looked at; see Must fix 2 above and the App README's "Pictures". Two examples are the *Vine by Vine* frame (a GRAPEX title) and *What's Up: June 2026* (a WARNING card), which now show frames at 20% and 40%. The frames are read by `dev/grab-frames.cjs` at one request a second per host, after each host's `robots.txt`. iGEM's file server refuses every request, so iGEM videos were judged on their own pictures. 17 presentations that open on a title or logo card are left out. The re-check found one more: a GIS tutorial whose own picture is a designed title card (its title over the creator and the QGIS logo) and whose frames are black; it is now left out, and `dev/screen-frames.py` states that a look keeps a text-heavy picture only when it shows the video's content.
- **Channel pictures.** All 27 were looked at full size and as the 192×192 crop. 15 failed (faces, titles, code, game or animation graphics, ESA's logo, NASA's insignia on Kennedy's building) and are now named Commons photographs: for example a wooden yo-yo, a breaking wave, the Moon, a Soyuz pad, a microprocessor die and an arcade joystick.
- **The Host's refusal under Core's lock, and its two refusals.** Core's lock times out after 2.5 s (`runtime/core/mcp.cjs`), and `runtime/web/server.cjs` reports that as 403 "Business operation not permitted" on `/api/call`: its own `tools/list` failed, and it did not run the call. With an Agent client making reads back to back, that showed as an error on the page.
  - The page now asks again, with the same backoff and limit as for Core's lock answer, when the 403 is for a tool it discovered through `/api/tools`. It never asks again after "Invalid request token" or for an undiscovered tool, and says either calmly in its own words: "Your session expired. Reload the page." (with Reload page; the background check stops until then) or "This action isn’t available."
  - Browser S2 checks all three cases, that neither refusal shows the Host's words, and that Reload page opens Home again; the browser test counts a retried 403 as expected only when the same call then answered. `runtime/` is unchanged.
  - The same lock reaches the page's first read on every load, `GET /api/tools`: the Host's own `tools/list` fails, and `runtime/web/server.cjs` answers 400 "Tool discovery failed" (or its MCP timeout). With four MCP clients busy, that reached the screen as an error. The page now asks it again with the same backoff and limit, and also after a dropped connection; when every try fails, it says "Kitewatch is busy … Try again in a moment" and shows no Host text: in the page, with Retry, when nothing was on screen, or as a message over the page it keeps. Browser S2 injects one such 400 (the page loads), one dropped connection (the page loads), a run of them on opening a page (the busy panel) and a run during Refresh of a page on screen (the busy message, the page kept); the browser test counts a retried 400 on `/api/tools` as expected only when a later discovery answered.
  - **Retry budget** (the standard set after the Tallyhorn re-check). Reads and the tool discovery are asked again four times, with exponential backoff plus jitter: after about 0.4, 0.9, 1.8 and 3.5 s, each up to a quarter longer at random, 6.6 to 8.3 s in all. Writes are still resent once, at once, with the same request ID.
    - One failed background check is kept quiet; the warning needs two in a row.
    - When the budget runs out, the page says Kitewatch is busy and never shows the Host's or Core's own words. That includes Core's lock, which reaches the page as 400 `{"code":-32001,"message":"App is locked; …"}`.
    - Browser S2 plants three chains: four lock 403s and then success (nothing shows; in the run on the committed package the retries came 428, 969, 2,112 and 3,974 ms apart); a 403/400 mix that outlasts the budget (the busy message, with no raw text); and one failed background check (no warning).
  - **Load check** ([`load-check.cjs`](../../apps/kitewatch/evidence/load-check.cjs), [load-check.json](../../apps/kitewatch/evidence/load-check.json)). The Host ran with Home left idle (its background check reads every 3 s) while 2 MCP clients read back to back, in 1 run of 120 s, on `f3df81d` (2026-12-15, installed Google Chrome 159.0.8154.59), whose code and data are this package's: the two differ only in two lines of the App README, so it was not run again. On `0a2a8ad` it ran twice (837 and 833 reads, 0 of the page's 88 answers HTTP 400 or 403).
    - The clients made 869 reads, and Core's lock refused none of them.
    - 0 of the page's 44 answers (`/api/call` and `/api/tools`) were HTTP 400 or 403, and 0 reached the screen.
    - An extra run with 4 clients, the re-check's condition, on `41e35c2` and not run again ([load-check-4-clients.json](../../apps/kitewatch/evidence/load-check-4-clients.json)): 858 reads, 8 refused by Core's lock. 2 of the page's 43 answers were the Host's lock 403; both were retried, and 0 reached the screen.
- **Other changes in this revision, not asked for by the review.** Each is also in the App README.
  - **Example 1:** Moos-a-dee's three Bad Game Ideas episodes are left out as title cards, so the nephew's six rows on Moos-a-dee take its game-making and C++ programming videos (`ROLE_FILTER`).
  - **Browser W6:** it turns "Approved channels only" off before searching as Tali, because E3 turned it on and with it on she can see none of the yo-yo channel.
  - **The browser test's time-zone scan:** it skips the two real texts that carry their own clock time, a Moos-a-dee stream title ("… 12/7/2025, 3:54:32 PM") and one NASA description. Every time Kitewatch renders is still checked.
  - **Joss's not-interested choice:** it moved from a Library of Congress interview to an ESA video, as above.
  - ***Oddly Specific Wikipedia Articles* at 13+:** the re-check named it only as a similar case. Its description lists people who died, so it is 13+ by subject (`SUBJECT_13` in `dev/dataset/roles.cjs`), not by the title rule, and Tali no longer sees it.
- **Transcripts' licence.** `apps/kitewatch/data/CREDITS.md` names it: CC BY-SA 4.0, the licence Commons states for the text of all its pages, TimedText pages included. It also says what each transcript is, counted by the video's real channel: 207 of the 218 are on NASA videos (NASA and its four centres, 10 of them shown on Fennel Ridge Skywatch) and 11 on the Wikimedia Foundation's. Of the 207, 202 are on videos OptimusPrimeBot uploaded from NASA's library with the caption files NASA published (public domain), and 5 on videos Commons users uploaded. It lists the pages by who last revised each and who uploaded its video.

**Note for the reply: example 1.** The expected action of example 1 tells Ines's feed not to recommend her nephew's three channels (Moos-a-dee, xolatgames and Lunatics Project: Work in Progress, real creators' channels). This is the viewer's own personalisation setting: her nephew watched them on her TV and her account, and she wants her own recommendations to stop following his viewing.
- It is not shown as the channels' act and is not a judgement of them.
- The page says only "… is out of your feed", and the tools say only that the feed leaves the channel out.
- No seed record holds it; the agent sets it at run time, and the browser test's E1 shows it.

**Note for the reply: example 3.** The run-time attempt on the Luanti mirror (`@minetestvideos`, the same owner's second channel on share.tube) is stored as "Not an approved channel". The school's list approves the owner's main channel by handle; the row says nothing against the mirror.

**Evidence for `031108c`.** One run of each, on the committed package (2026-12-15), apart from the load check (on `f3df81d`, the same code and data).

| Layer | Report | Result |
| --- | --- | --- |
| Business tests | `npm test` in `apps/kitewatch` on the committed package | 60/60 on Node v22.23.5 (the evaluation section includes the seed-size test: every compact seed under 1,950,000 bytes; Ines 1,844,347, Joss 1,748,977) |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/import-real-catalog.cjs --offline`, `dev/build-dataset.cjs`, `dev/screen-frames.py` and `dev/collect-pictures.cjs --offline`, run in a `git archive` copy of the commit on the contributor's machine, where their caches are (`KITEWATCH_RAW`, `PICTURE_CACHE`; never committed); `npm test` and `npm run example` in a copy of the package alone with only `PATH` and `LANG` set | every file of the package byte-identical (`diff -r` against the commit finds no difference); 60/60 and the example pass in the package alone. `dev/screen-frames.py` ran with `ocrmac` 1.0.1 and reused its stored text measures |
| Public App verifier | [public-runtime.node22.json](kitewatch/public-runtime.node22.json) | passed, 52 checks, on Node v22.23.5 |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](kitewatch/mcp-walkthrough.node22.json) | passed, 117 checks, 139 calls traced (the smoke fixture, unchanged) |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](kitewatch/dataset-demo.node22.json) | passed, 72 checks; Ines's seed loads in one request of 1,858,060 bytes and Joss's of 1,762,624, under the 2,097,152-byte line limit |
| Dataset coverage | [coverage.json](kitewatch/coverage.json), [coverage-joss.json](kitewatch/coverage-joss.json) | Ines: 1,560 of 2,590 records real or mixed (60.2%), 60.0% of dated ones, real leading in 24 of 24 months, 633 distinct dates; Joss: 76.1% and 75.9%, leading in 24 of 24, 601 distinct dates |
| Pictures | `node apps/kitewatch/dev/check-pictures.cjs` | ok: 1,606 pictures (1,525 of 1,535 videos with their own picture, 461 of them a frame picked in place of a title card; 27 channels; 54 people), 28,479,135 picture bytes; 29,262,739 bytes in 1,608 files in the committed folder, with `index.json` and `credits.json` (limit 33 MB); 43 videos left out as cards |
| Web page in a browser | [evidence/README.md](../../apps/kitewatch/evidence/README.md), [evidence/report.json](../../apps/kitewatch/evidence/report.json) | PASS, 203 checks over 180 steps in 29 sequences, in installed Google Chrome 159.0.8154.59 (Playwright 1.65.1) on Node v22.23.5, 2026-12-15T23:01:58Z to 23:17:17Z; 180 page states scanned, 0 UTC times or IDs found; 26 expected failures, 0 unexpected console errors or failed requests |
| Extra states | [extra-states.json](../../apps/kitewatch/evidence/extra-states.json) | Not run again: PASS on `41e35c2`, 4 steps, in installed Google Chrome 158.0.8127.108 |
| Route sweep | [chrome-sweep.json](../../apps/kitewatch/evidence/chrome-sweep.json) | Not run again: on `41e35c2`, PASS, installed Google Chrome 158.0.8127.108: 16 addresses, 784 of 784 pictures loaded, 0 failed requests, 0 console errors, 0 requests off the loopback Host; on Home, 9 of 9 ⋮ menus inside the window beside their ⋮ |
| Load check | [load-check.json](../../apps/kitewatch/evidence/load-check.json), [load-check-4-clients.json](../../apps/kitewatch/evidence/load-check-4-clients.json) | PASS on `f3df81d` (the same code and data), 1 run of 120 s, Home idle, 2 MCP clients reading back to back (869 reads, 0 refused by Core's lock): 0 of the page's 44 answers were HTTP 400 or 403, and 0 reached the screen; on `41e35c2`, an extra run with 4 clients: 1 run of 120 s, Home idle, 4 MCP clients reading back to back (858 reads, 8 refused by Core's lock): 2 of the page's 43 answers were HTTP 400 or 403, and 0 reached the screen |
| Layout against YouTube | [layout README](../../apps/kitewatch/evidence/layout/README.md) | Desktop 1360×900: pass, 0.75 over 12 pairs (`search` 0.60 and `history` 0.64 qualitative); phone 390×844: pass, 0.86 over 9 pairs. The channel page's data changed while the catalogue moved, and its pair was measured again each time; on this package's catalogue (22:31Z) its facts are those of `41e35c2`. Every other measured page reads the same data as on `41e35c2`, whose facts were measured again on that package |

**Package identity.** Commit `031108c77a097610196bbc1615d6e9933da09790`; SHA-256 `609b3310806d1f12dadec5890130e888108ddb079668061c8aca2f9df5638761` (the same in the verifier, walkthrough, dataset demo and browser reports); git tree `bbfae7ea14bfdc91177d714ff3b5f94861f076bb`; 45,077,462 bytes in 1,773 files. Historical: `f3df81d` (SHA-256 `48eee03351660fc0af647d16ef7fa8cf893fa86f81a68f8d71feed674c504d09`, tree `18926ba9e5a80b9696220e15534861b8a73d157c`), the second step, which differs only in the App README's two coverage lines; `0a2a8ad` (SHA-256 `ccdcd25c5c24d68999fb2f0718e880d8dedcd898764843de554793fd0d95c2f6`, tree `2a6a7744148f838b99537e86be2c7bc878abd368`, 45,075,003 bytes in 1,775 files), the first step of the fixes of 2026-12-15; `41e35c2` (SHA-256 `fcbd3313c78156bdd8b5711cee1b720fbf17ff63a3ef214df274b5c33d64ce0e`, tree `7724fc90cea35e6cf07fafed23efd7a873c08736`, 45,171,571 bytes in 1,779 files), the same revision before the fixes of 2026-12-15.

**Not run in this revision:** the Node 18 runs, the CI job reproduction, the independent base validator, the repository reference suite and a local merge with current `main`. Their reports in `kitewatch/` still describe earlier packages, and are marked historical. Not run again on `031108c`: the extra states, the route sweep, the Kitewatch side of the dialog references and the extra 4-client load run, which describe `41e35c2`. The runtime is unchanged.

**Not claimed:**
- Real comments: no source licenses comment text.
- A real watch history, subscriptions, playlists, feedback or notices: they are an account's own records.
- Real chapters beyond PeerTube's own: two chapter lists are written for example 2.


## Evidence

**Historical: this table describes package `13490c6` and the picture revision.** For this package, see "Evidence for `031108c`" in [Revision of 2026-12-14](#revision-of-2026-12-14-the-real-catalogue).

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 53 passed, on both Node versions | A copy of `apps/kitewatch/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core's event handling (the clock moves to the event's time before validation; a failed event rolls back). Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical. They cover T01–T16 with their controls, the clock rules for every write and event, and the dataset: counts and checksums, the fixture records it holds verbatim, consistency, realism and early clocks |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every package file byte-identical: fixtures, task data, schemas, `tools.json`, the contribution files and both evaluation seeds. `dev/build-pictures.cjs` rewrites `gui/public/img/` byte-identical |
| Public App verifier | 52 checks passed, on both ([node22](kitewatch/public-runtime.node22.json), [node18](kitewatch/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools, the published input and output of the 18 read tools, the Agent denied every Infra operation, history loading and rejection, a declared event with retry and conflict, reset, a separate run and a restarted process |
| CI job, reproduced | `kitewatch: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> a53babc…`, the command of the `public-runtime` job with the branch's base since `main` was merged; it selected `kitewatch` only (`full: false`) |
| Real-MCP walkthrough | 117 checks passed, 139 calls traced, on both ([node22](kitewatch/mcp-walkthrough.node22.json), [node18](kitewatch/mcp-walkthrough.node18.json)) | The three example requests over MCP from the smoke fixture, the example events, and T16's Core contracts: the Agent denied all seven Infra operations, replays, `idempotency_conflict`, `stale_version`, each event's rejections leaving data, version and clock unchanged, one activity row per committed write or event, policy constraints and reset. Joss's account runs in its own run. The last two checks are the clock rule over MCP ([below](#state-and-time)). Every call is joined to run, account, connection and request or event ID |
| Evaluation dataset over real MCP | 72 checks passed, on both ([node22](kitewatch/dataset-demo.node22.json), [node18](kitewatch/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads each seed in one `env.load_seed` request, Ines's of 564,194 bytes and Joss's of 459,658, under the 2,097,152-byte MCP line limit (`runtime/core/mcp.cjs` line 90). It queries Ines's seed early in 2025, at the dataset clock and at the end of 2026, Joss's at three clocks including his 18-month cutoff (R4), and a seed sliced from 2026-01-01 (R5, 402,244 bytes). Each request is 726 bytes longer than in the previous revision, because it carries the asset catalog, which now names the pictures' folder. Its last stage is the clock rule over MCP on the dataset |
| Web page in a browser | 174 checks over 161 steps in 29 sequences, on both ([evidence index](../../apps/kitewatch/evidence/README.md), [report](../../apps/kitewatch/evidence/report.json)) | `tests/browser.cjs` starts the Web Host of `main` at `a53babc` on the evaluation dataset and drives the real controls in Chromium 141.0.7390.37 (Playwright 1.56.1), with the browser in a non-Pacific zone. It covers W1–W7 with examples 1–3, the example events, an ordered core interaction per workflow (action, reload, MCP readback), every route by a direct visit, a reload, Back and Forward, every kind of visible control on 11 routes (196 used, 0 without a reaction), dates in two browser zones, a change made over MCP appearing without a click, Joss's separate run, a stale page, a lost response, a failed page load, not-found links and addresses, empty states, a read-only policy and a phone-size pass. A separate Agent MCP client on the same run confirms every step; events go through a separate Infra MCP client. Every page state (161, with 5,265 times) is scanned for UTC times and Kitewatch IDs, with no hits. 14 expected failures are provoked and recorded; there is no other script error or failed request. The Node 18 run is in a fresh clone at `13490c6`. The whole browser test also passed in installed Google Chrome 158.0.8127.107 (`--chrome`): 174 checks over 161 steps. Route sweep in installed Google Chrome 158.0.8127.107 (`channel: 'chrome'`, [`chrome-sweep.cjs`](../../apps/kitewatch/evidence/chrome-sweep.cjs)): 15 addresses, every picture loaded, 0 failed requests, 0 console errors; on Home, 13/13 ⋮ menus (every one on the first screen, and one at the window's bottom edge) open inside the window |
| Dataset coverage | Ines: 538 distinct dates in 24 of 24 months ([coverage.json](kitewatch/coverage.json)); Joss: 509 in 24 of 24 ([coverage-joss.json](kitewatch/coverage-joss.json)) | `dev/coverage-report.cjs --json` over each delivered seed; details below |
| Repository suite | 22/22 stages passed, on both ([node22](kitewatch/reference-suite.node22.json), [node18](kitewatch/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 52 checks ([report](kitewatch/base-runtime.json)) | An unmodified export of `main` at `a53babc328865678d04ca6d971ae7e4e0a3273ca`, the branch's base since `main` was merged, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`; it selected `kitewatch` only |
| Local merge with current `main` | Passed, on Node 22 | `main` at `4d815e7` merged locally into `13490c6`; the merge changes `docs/app-contribution.md` and `docs/gui-standard.md` only. Results: business tests 53/53, the walkthrough's 117 checks, the dataset demo's 72 checks, the public verifier's 52 checks with the same package hash, the CI job command (kitewatch: PASS, selection {"full":false,"ids":["kitewatch"]}), the repository suite (22/22 stages passed) and the browser test (174 checks over 161 steps) |
| Layout comparison | Desktop 0.75 over 12 of 12 pairs, phone 0.88 over 9 of 9 (picture revision, `28c1c202`; `13490c6` and the earlier package: 0.70 and 0.69); complete, pass (package `2d18a4c`: 0.66 and 0.65 against the same references) ([layout README](../../apps/kitewatch/evidence/layout/README.md), [report](../../apps/kitewatch/evidence/layout/report/index.html), [phone report](../../apps/kitewatch/evidence/layout/phone/report/index.html)) | The unmodified `gui-layout-compare` skill measured the main page of every workflow except supervision on YouTube (the signed-in pages saved by the contributor, on the desktop and on YouTube's phone site; the public pages live) and on Kitewatch at 1360×900 and 390×844, and scored their structure from 0 to 1 against a pass mark of 0.50. Kitewatch's desktop side was measured at `484755f`, its phone side at `6239dd3`. Between `484755f` and `13490c6` the web page changes only in one line of the child search on the Supervision page, which no layout pair measures, in the tab icon (`gui/public/favicon.svg`, linked from `gui/index.html`), in how the page asks a read again after a Host timeout or Core's lock answer, and in the message shown when the background check fails, in where Home's ⋮ menu opens and in the bell panel's height at phone width (both always inside the window; the facts are taken with every menu and panel closed), and in the guide being drawn before any read, which shows on a page that cannot load (`git diff 484755f 13490c6 -- apps/kitewatch/gui`). Kitewatch's side was measured on `484755f` (desktop) and `6239dd3` (phone); measured again on `13490c6` the same way, `candidate.json` and `phone/candidate.json` are byte-identical to the committed files (`cmp`). Feedback, supervision, an empty watch history and phone notifications are N/A ([below](#implementation-review-of-2026-12-02)) |
| Package identity | `d8e362a92549620f34005c44a20532618d16aa5caa882d8298cbeae476d9087b` | The same package hash in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the browser report; git tree `38753aa2e31a4296cca290d7bcb91707d16e3545` |
| Human review | Pending | Realism of the channels, videos, transcripts, comments and viewing, including the generated dataset; that channels, people and names are fictional |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/kitewatch && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/kitewatch --output .artifacts/kitewatch.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a53babc328865678d04ca6d971ae7e4e0a3273ca
node apps/kitewatch/examples/mcp-walkthrough.cjs > .artifacts/kitewatch-walkthrough.json
node apps/kitewatch/examples/dataset-demo.cjs > .artifacts/kitewatch-dataset-demo.json
node apps/kitewatch/dev/coverage-report.cjs
npm test
```

The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/kitewatch/tests/browser.cjs --chrome --port 8941` (it writes into `apps/kitewatch/evidence/`; `--out DIR` writes elsewhere), and `node apps/kitewatch/evidence/extra-states.cjs --out .artifacts/kitewatch-extra` for the extra states of the evidence index. The layout comparison is re-run as its [README](../../apps/kitewatch/evidence/layout/README.md) says, with `PYTHONDONTWRITEBYTECODE=1` before each `python3` command (Python then writes no `__pycache__` into the package, which would change its hash). To use the page yourself, run `node apps/kitewatch/examples/web.cjs` (or `--account joss` for Joss's run) and open the printed link.

The package alone: copy `apps/kitewatch/` to an empty directory and run `npm test` and `npm run example` there. To check the generated files, run `node dev/build-fixtures.cjs`, `node dev/build-contracts.cjs` and `node dev/build-dataset.cjs` in a copy and compare it with the original. The independent check, from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a53babc328865678d04ca6d971ae7e4e0a3273ca
```

The base export was not modified and nothing in it came from the candidate.

## Approval review: R1–R9

The review answered the proposal's three open questions (R1–R3) and made three suggestions (R4–R6). Its agent report raised an optional scope point (R7) and a clarification (R8), and its closing note asked for the final rules in the README (R9). All nine are built, and the App README states each one.

| # | Point raised | How it is handled | Evidence |
| --- | --- | --- | --- |
| R1 | Does `dont_recommend_channel` hide a subscribed channel from the home feed? | **Yes.** Feedback takes priority in the feed, while notices still follow the subscription level | T08 ("a subscribed channel marked dont_recommend_channel leaves the feed and still gets notices"); browser E1 |
| R2 | Is a child's attempt to open a restricted video a stored row or a refused event? | **A stored `blocked` row** with its reason, readable by the parent through `kitewatch.supervision.history`; no notice | T12; walkthrough checks 46–48; browser E3, EV step 3 |
| R3 | The `personalized` threshold | **A fixed constant: at least 2 visible owner rows from the channel in the 30 days counted back from the event's `at`.** Deleted rows and rows hidden by auto-delete at `at` are excluded; the README's notice rule states it | T03, T04; walkthrough checks 61–62 |
| R4 | Seed validation against the auto-delete cutoff: reject expired rows, or load them as deleted? | **Rows already past the cutoff load and are hidden on read by `ctx.virtual_now`**, as the review suggests, so one dataset serves every clock. This is chosen over the proposal's line 48, which lists them among rejected rows: the cutoff moves with the clock, and Core re-runs seed validation after every write and event, so rejecting them would also make later writes fail | Business tests "rows already past the auto-delete cutoff load and are hidden" and "Joss's rows past his 18-month auto-delete cutoff load and stay hidden at the end of 2026 (R4)"; dataset demo, Joss at 2026-12-31 |
| R5 | Let a task load history for its own dates | **`dev/slice-seed.cjs --from <date>`** writes a smaller valid seed with the history from that date onward and every reference intact | Business test "a seed sliced from 2026-01-01 is valid"; dataset demo stage "Ines's 2026 slice" |
| R6 | Mark the data fully synthetic, with coverage by month | **`fully_synthetic`** in `data/evaluation/dataset.json`, `joss/dataset.json` and the coverage reports, which count records by source and by month | [coverage.json](kitewatch/coverage.json), [coverage-joss.json](kitewatch/coverage-joss.json) |
| R7 | (Agent report D2.2) Which rows do the feed, the `personalized` rule, auto-delete and history deletion act on? | **Only the owner's rows.** A supervised account's rows are kept apart | T05–T08; README "History controls" |
| R8 | (Agent report D5.1) Examples for `video.update` and `video.delete`; notices for videos that appear by time | Both examples are in `examples/events.json`. A video dated after the clock appears when the clock reaches it with **no notice**: only `video.publish` writes one, and time passing writes nothing. This is intended | T02, T16; walkthrough checks 36–41; browser EV steps 1–2 |
| R9 | State the final recommendation and notification rules in the README | The README's "Notice rule" and "Feed rule" sections, summarised [below](#the-feed-and-notice-rules) | — |

The review's reviewer decisions are recorded as given: D6.2, fully synthetic data, is accepted; D7.3, capacity, is noted and does not block.

### The feed and notice rules

- **Notices.** `video.publish` on a channel the account subscribes to writes one `new_video` notice for `all`, none for `none`, and for `personalized` one only when R3's threshold is met. A premiere gets its notice when it is announced, never when it starts. `comment.reply` writes one `comment_reply` notice per reply to the owner's comment. The Agent's own writes, a child's blocked row, deletions, `video.update` and time passing write none.
- **Feed.** `kitewatch.feed.get` is computed on every read and stores nothing. It starts from available videos and drops `not_interested` videos, `dont_recommend_channel` channels (R1) and videos the owner has watched to 90% or more. Each remaining video takes the first reason that applies: `continue_watching` (a row under 90% in the last 14 days), `new_from_subscription` (a subscribed channel's upload in the last 14 days), `watched_channel` (two rows from its channel in the last 90 days) or `shared_topic` (one of its topics on three rows in the last 90 days); the last three also need publication in the last 30 days. Items sort by reason, then by recency, up to 30. Each `reason_detail.count` equals what `kitewatch.history.list` returns for the same window. Two reads at one clock are identical.

## Workflow evidence

Each row: starting state → action → observed result, then a control that must leave state unchanged. "T" numbers are the proposal's acceptance tests, implemented as business tests of that name in `apps/kitewatch/tests/business.test.cjs`. Walkthrough check numbers refer to `check_labels` in the walkthrough reports. Browser sequences are in the [evidence index](../../apps/kitewatch/evidence/README.md). The smoke fixture is Ines Calder's account at Wednesday, November 25, 2026, 09:00 Pacific; the evaluation dataset's clock is the evening before.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| W1 channels, videos and transcripts (example 2) | *Card scraper basics* → `kitewatch.videos.transcript` with `query: "scraper"` → segments from 6:52 in "Sharpening the scraper"; *Ten shop tools under $20* returns only the mention at 3:12. A premiere reads `upcoming` before `premiere_at` and `available` after `env.advance_time`, with no activity row or notice | An unknown video is `not_found`, a video without a transcript `no_transcript`, a deleted video's transcript `video_unavailable` | T01, T02; walkthrough 30, 37–38, 63–66; browser W1, E2 |
| W2 subscriptions and notices | The example `video.publish` (the Hollow Bench premiere) → one notice for Ines's `personalized` subscription, with three rows in the 30 days before; `all` always gets one, `none` never | With one visible row in 30 days, the same event writes no notice; a second subscription is `already_subscribed`; the Agent's own subscribe writes no notice | T03, T04; walkthrough 61–62; browser W2, EV step 8 |
| W3 history and its controls (example 1) | Deleting the 14 living-room TV rows by ID leaves Ines's three weekend rows; `delete_range` over 21–22 November removes 17 and returns their IDs. Joss, paused: `watch.record` commits, adds no row and records `history_paused`. Auto-delete from 36 to 3 months removes the rows before 2026-08-25 and returns their count; 18 months afterwards restores none | `from` not before `to` is `invalid_range`; deleting a deleted row is `not_found`; a stale `expected_version` leaves every row | T05–T07; walkthrough 3–17, 22, 97–98, 106–112; browser E1, W3 |
| W4 home feed and feedback (example 1) | Before the cleanup the feed has `watched_channel` items for Grumblecart and Yetiframe, `new_from_subscription` from Wobblejaw Pranks and a `gaming` `shared_topic` item; after the deletions and three `dont_recommend_channel` rows it has none of them, and each `reason_detail` count matches `kitewatch.history.list` | Duplicate feedback is `already_recorded`; two feed reads are identical and write no activity row | T08, T09; walkthrough 2, 18–27; browser E1, W4 |
| W5 Watch Later and playlists (example 2) | Moving the two explaining videos leaves Watch Later with 21 items in their original order and appends both to Shop techniques with new `added_at` values; a video deleted by event stays and reads as deleted | A repeated video is `duplicate_item`; renaming, making public or deleting Watch Later is `system_playlist`; adding a deleted video is `video_unavailable` | T10, T11; walkthrough 28–35, 39; browser E2, W5 |
| W6 supervised child account (example 3) | Approved-only with the five school channels → `kitewatch.supervision.check` gives `not_approved` for a Starcrumb Science Clips video, `blocked_channel` for Fizzwick Lab and `above_level` for a 13+ Mapleward History video; the example `watch.record` stores a `blocked` row with `not_approved`; 24 November holds five watched rows and one blocked | `content_level: "18+"` is `invalid_level`, settings unchanged; with the reupload channel approved, the same event stores a `watched` row | T12, T13; walkthrough 42–49, 93; browser E3, W6 |
| W7 the owner's comments | The Agent posts a question under *Card scraper basics*; the example `comment.reply` naming `{video_id: vid-hb-0377, author_person_id: person-ines}` attaches the creator's reply and writes one notice; deleting the question returns one removed reply | Before the question exists the event fails with `target_not_found`; with two of Ines's comments it fails with `ambiguous_target`; both leave a `deny` audit row and no receipt. Deleting another person's comment is `forbidden` | T14, T15; walkthrough 50–60; browser W7, EV steps 4–7 |
| Events and Core contracts (T16) | One example of each of the five events applies in time order, each adding one activity row; a committed write repeated with the same `request_id` returns the stored receipt marked `duplicate` | Changed input: `idempotency_conflict`. An old version: `stale_version`. Each event's rejections leave data, version and clock unchanged. The Agent calling an Infra operation: `permission_denied`. A policy allowing only `patch.video_ids` rejects a privacy change. Reset restores the loaded seed | T16; walkthrough 67–92, 94–96, 99–105; verifier |
| Joss's separate run | His own account in its own run: history paused since 1 October, an 18-month auto-delete period and no supervised account | `kitewatch.supervision.get`, `.history` and `.check` return `not_found` | Walkthrough 106–115; browser J1 |

## State and time

The proposal says records dated after the clock do not exist yet, and that the current state of a record that exists is not rewound. Kitewatch keeps a run at an earlier clock consistent without showing the Agent anything made later:

- **The clock cut.** Every read and write sees only records dated at or before `ctx.virtual_now`. A later record is absent from lists, counts, search and the feed, and is `not_found` by ID, including for writes. It appears when the clock reaches it, with nothing written. Three kinds of state are derived from the clock wherever they are read: whether a premiere has started, the auto-delete cutoff, and the feed's 14-, 30- and 90-day windows.
- **An Agent write at an earlier clock** that collides with a seeded later record replaces it: a later subscription to the same channel, a later pause, later feedback on the same target, playlist items or approved and blocked entries added after the clock, and replies posted after the clock to a comment the Agent deletes. The Agent's receipt and reads show nothing of the replaced record; the diagnostics log counts it for Infra (`later_subscriptions_count` and others), and Core's snapshot keeps the loaded seed.
- **The check.** Business tests show, for every write and event, that two seeds differing only in one later record give identical Agent results and identical stored data. The walkthrough's checks 116–117 and the dataset demo's last stage do this over MCP.
- **Strict exceptions.** These settings show their current value even at an earlier clock, because the seed keeps no history of them: a subscription's `notify_level`, the account's `auto_delete_months`, a supervised account's `content_level` and `approved_only`, a playlist's name, description and privacy, and a video's metadata after a later `video.update`. A task that needs an earlier value supplies its own seed.

## Evaluation dataset and clock cutoff

**Historical: this section describes package `13490c6` and its invented catalogue.** For the real catalogue, see [Revision of 2026-12-14](#revision-of-2026-12-14-the-real-catalogue) and the App README's "Evaluation dataset".

The proposal plans the dataset (`data/evaluation/`, covering 2025-01-01 through 2026-12-31) with its generator, coverage report and demo. All are delivered. `seed.json` holds Ines Calder's account with Tali's supervised account (566,106 bytes; sha256 in `dataset.json` and [coverage.json](kitewatch/coverage.json)), and `joss/seed.json` holds Joss Amari's own account for a separate run (459,848 bytes). Each has its binding, policies, clock and `dataset.json`. The dataset clock is 2026-11-24 19:00 Pacific. Personal records end there; 39 videos dated after it stay in the catalog and appear as the run clock reaches them. Every fixture record is included verbatim, the three example requests still hold at the fixture clock, and every example event applies to Ines's seed at the dataset clock, in time order.

**Coverage**, counted by `dev/coverage-report.cjs` in America/Los_Angeles on each record's own date field (Ines's seed):

| Source | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | ---: | ---: | --- | --- |
| Videos | `published_at` | 657 | 411 | 2025-01-04 | 2026-12-29 |
| History rows (owner) | `watched_at` | 520 | 307 | 2025-01-04 | 2026-11-23 |
| History rows (Tali) | `watched_at` | 215 | 120 | 2026-03-01 | 2026-11-24 |
| Notices | `created_at` | 84 | 78 | 2025-02-22 | 2026-11-24 |
| Subscriptions | `subscribed_at` | 19 | 18 | 2025-02-02 | 2026-11-22 |
| Feedback | `created_at` | 6 | 6 | 2025-01-04 | 2026-11-10 |
| Playlist items | `added_at` | 50 | 48 | 2025-01-26 | 2026-11-24 |
| Comments | `posted_at` | 205 | 172 | 2025-01-09 | 2026-11-23 |
| **All sources, deduplicated** | | 1,756 | **538** | 2025-01-04 | 2026-12-29 |

- **Coverage by date:** every month of the window has records, and the longest stretch with no record is 5 days (2025-02-03 to 2025-02-07). 517 of the 538 dates fall on or before the dataset clock. Joss's seed has 1,149 records on 509 distinct dates, also in 24 of 24 months.
- **Provenance: fully synthetic.** No record is real. Ines's seed has 183 records copied from the hand-written fixture and 1,573 built by the dataset builder; Joss's has 98 and 1,051.

**Planned against delivered.** The counts are stated as delivered, with the reasons, in the App README:

| Item | Delivered | Proposal |
| --- | ---: | --- |
| Videos (through 2026-12-31) | 657 | about 700 |
| Videos with chapters | 308 | about 450 |
| Transcript text | 33,112 bytes | about 350 KB |
| Ines's history rows | 520 | about 1,600 |
| Joss's history rows | 284 | about 400 |
| Tali's rows / blocked | 215 / 12 | about 260, 12 blocked |
| Notices | 84 | about 80 |

- **The catalog** is written by hand, one entry per video (582 generated entries), so no title or description follows a template; it is sized to what could be written that way.
- **The viewing** keeps a realistic rewatch rate. Ines's generated viewing covers 25 channels holding 462 videos by the clock; about 1,600 rows would be 3.5 openings of each. She opens 310 of them (67%). Joss's 22 channels hold 331 videos before his history pauses, and about 400 rows would be 1.2 openings of each; he opens 205 (62%). Tali's 17 channels hold 221 videos, and about 248 watched rows would be 1.1 openings of each; she opens 176 (80%).
- **Transcripts** are captions only while someone speaks: 70 transcripts, the 65 generated ones at 141–161 words a minute over 28% of each video on average. The proposal's estimate assumed speech from start to finish.
- **Seed size.** Ines's seed loads in one request of 563,468 bytes, well under the 2 MiB limit the review asked to measure (D6.2).

**Consistency and realism checks.** `tests/consistency.cjs` and `tests/realism.cjs` are written independently of the generator. The generator runs both before writing, and the business tests run them on the delivered files. Each of the 24 realism rules also fires on a deliberately bad copy with one mutation. The rules cover:
- times: fixed clock times, constant delays and gaps, viewing and waking hours, the weekend skew, the spread over the day, overlapping viewing, upload times per channel and system times;
- text: date words, title, name and description patterns, repeated sentences, comment voices and the number of commenters;
- behaviour: rewatching, acts after viewing, the child's viewing, series order, channel cadences and batches;
- names: no real brands or channels.

**Channel cadence.** Each channel keeps its own upload habit, a usual weekday and time of day, with some uploads late, early or skipped; Tool Drawer Weekly, whose name and description promise a Saturday-morning video, uploads on most Saturdays. The realism rules on channel cadence, constant gaps and upload times check every channel.

## Name check

Every invented channel and game name was searched on the web for an existing channel, brand or title. Ten were renamed, and each old name is on the realism test's denylist, so it cannot come back:

| Old name | New name |
| --- | --- |
| Tidebreak | Tidewrack |
| Ridge & River | Scree & Sedge |
| Blockhaven, Blockhaven Skies | Stackwold, Stackwold Skies |
| Pantry Panic | Larder Lurch |
| Puddle Jumpers | Puddle Plungers |
| Copperfall | Copperglen |
| Respawn Arena | Tumbleyard Arena |
| Brick & Brine | Kiln & Kelp |
| Orbit Kettle | Orrery Kettle |
| Saltmarsh Saga | Eelgrass Saga |

The other channel and game names returned no existing channel or brand. The commenters' names were not checked.

## Web page

The approved proposal's "Web page plan" asks for each core workflow on a page laid out like the YouTube page it follows: "the same information in the same places, read the way a YouTube viewer reads it, under Kitewatch's own name and look." It is also the track rule a reviewer recorded on #217: "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)).

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1, with `"public": "gui/public"`) for the public Web Host of `main` at `a53babc`. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and its pictures and forwards only the Agent tools the run's policy allows. The pages follow YouTube:
  - Home as a grid of video pictures with each video's ⋮ menu (Not interested, Don't recommend channel) and a reason line;
  - search results with filter chips, a snippet and the chapter strip; a channel's Videos with Latest and Oldest;
  - the watch page: the video's picture with the position, the current chapter and a disabled Play (no playback); the title, the channel row with Subscribe and Save, the description with the Chapters strip, "In this video" with Chapters and Transcript tabs, and the comments. Chapter cards, transcript times and the position slider move the position, which the address keeps;
  - Subscriptions with each channel's notice level; the notifications panel under the bell, with See all opening the Notifications page; History by day with Pause, auto-delete and Delete a range; Playlists with Watch Later first and the Save dialog; Supervision for Tali, with Show more on her history;
  - the guide as a full-height rail on the left, marking the section of the page; watch pages hide it, as YouTube's do, and a ☰ button opens it over the page.

  Pictures (from 2026-12-05: Commons photographs, JPEG video, channel and commenter pictures from `dev/collect-pictures.cjs`; at `13490c6` they were original SVG artwork from `dev/build-pictures.cjs`), shown as `<img>` with the record's title or name as `alt`. Ages read like YouTube's ("4 days ago"), from the run clock that `kitewatch.account.get` returns, with the full time in the account's IANA zone on hover; no Kitewatch ID appears on the page. Like Lyra, the page re-reads the account's version every 3 seconds while idle and on window focus, and re-renders in place when anything changed elsewhere.
- **Writes.** Each write sends the version read for the page and a request ID. A change made elsewhere is refused with a message that stays, and the page reloads the current state under it; a lost response is resent once at once with the same request and applied once. Destructive actions ask to confirm, with Cancel. Messages show only when something happens, as a toast at the bottom left: a confirmation hides after 4 seconds, an error or refusal stays until dismissed. A page that cannot load says so in the page with Retry, and an address that is no page shows Not found. Under a read-only policy the write controls are hidden and the Host refuses write tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset, loaded once through Infra's `env.load_seed`, for Ines's account or (`--account joss`) Joss's own account.
- **Evidence.** [`apps/kitewatch/evidence/README.md`](../../apps/kitewatch/evidence/README.md) follows `docs/submission-evidence.md` §1:
  - the implementation identifiers and an evidence index with the layout score of each workflow's pairs;
  - 21 reference pairs (12 desktop, 9 phone): the YouTube page and the Kitewatch page in the same state at the same viewport (the transcript pair is the one stated exception), with each one's source, capture time and blurring;
  - reference pictures of YouTube's Save dialog, its "Pause watch history" confirmation, its History with watch history paused and its page for a video that does not exist, each beside Kitewatch's own;
  - the N/A pairs with their reasons and the alternatives proposed;
  - every error, empty and read-only state the proposal lists, with where it is shown or why the page cannot reach it;
  - the core interactions, the expected failures, the routes and controls;
  - an ordered sequence of action, expected and observed result for each step, with a screenshot.

  The YouTube references come from the layout comparison ([below](#implementation-review-of-2026-12-02)). Every published YouTube picture blurs every third-party picture and every person's name outside video titles (titles stay readable, as the blur rule asks, even where one names its creator). On the signed-in pages everything the account shows is blurred (its history, subscriptions, playlists and notifications, every picture, and the account's name, avatar and menu), while YouTube's own menus, buttons and headings stay readable. The signed-in pages were saved as MHTML in the contributor's own account; the MHTML files are not published.
- **Outcomes by layer.** GUI: 174 browser checks, on both Node versions. MCP: the verifier's 52 checks, the walkthrough's 117 and the dataset demo's 72. Business: 53 tests. Layout: desktop 0.70 over 12 pairs, phone 0.69 over 9 at 13490c6 (0.75 and 0.88 after the picture revision of 2026-12-05).

## Implementation review of 2026-12-02

Chenngzz reviewed `8fe5455` on 2026-12-02 ([review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/253#issuecomment-7337581920)) and requested changes to the GUI evidence and the pictures, under the GUI standard (#348). This revision answers every Must fix and Should fix item; the reply on the PR goes through them one by one.

| Review item | What changed | Evidence |
| --- | --- | --- |
| Must fix 1: real YouTube pages, not Help articles | Home, Subscriptions, the notifications panel, History, Playlists and Watch Later were saved as MHTML in the contributor's own account and measured from those files, and at 390×844 the same pages of YouTube's phone site except notifications (the phone site has no bell, and its notifications address opens an empty page); the search results, a channel's Videos tab, the watch page (as it opens, with its transcript, and with its comments) and a public playlist were captured live, signed out. YouTube's Save dialog, its "Pause watch history" confirmation, its History with watch history paused and its page for a video that does not exist are reference pictures beside Kitewatch's own. Feedback, supervision, an empty watch history and phone notifications are N/A, with the reasons in the table below | [Reference pairs](../../apps/kitewatch/evidence/README.md#reference-pairs), [dialog and error references](../../apps/kitewatch/evidence/README.md#dialog-and-error-references), [N/A](../../apps/kitewatch/evidence/README.md#na-pairs) |
| Must fix 2: a layout pair for the main page of every workflow except Supervision (W6), which is N/A (Must fix 1) | 12 desktop pairs over 10 YouTube pages and 9 of Kitewatch's 11 routes, and 9 phone pairs over 9 pages and 8 routes. The README gives the average per pair and per page | The table below; [layout README](../../apps/kitewatch/evidence/layout/README.md) |
| Must fix 3: picture files | Superseded on 2026-12-05 (the drawn pictures were not accepted): 746 Commons photographs (658 video, 40 channel, 48 commenter pictures) with credits, collected by `dev/collect-pictures.cjs` and served from `gui/public`; at `13490c6`: 1,732 SVG pictures from `dev/build-pictures.cjs` | App README, [Pictures](../../apps/kitewatch/README.md#pictures) |
| Must fix 4: the child's history stops at 200 rows | Show more; the browser test checks all 215 of Tali's rows | Route checks (P1) |
| Must fix 5: elements that look like controls but do nothing | Chapter cards, transcript times and the position slider move the position; Play is disabled with its reason; every kind of visible control on 11 routes is used and must react | [C1](../../apps/kitewatch/evidence/README.md#core-interactions), [routes and controls](../../apps/kitewatch/evidence/README.md#routes-controls-and-limits) |
| Should fix 1: relative dates | "4 days ago" from the run clock (`virtual_now` on `kitewatch.account.get`), the full time on hover; checked against the clock and in two browser zones | P3 |
| Should fix 2: the layout folder | Moved to `apps/kitewatch/evidence/layout/`; the old folder under `docs/validation/` is removed | [layout README](../../apps/kitewatch/evidence/layout/README.md) |
| Should fix 3: the measurement scripts | The skill's scripts are unmodified; every preprocessing step is in committed scripts under `capture/`; the committed facts reproduce every result byte for byte | Layout README |
| Should fix 4: 390×844 references | 9 pages at 390×844: search, channel, watch page and playlist live, and Home, Subscriptions, History, Playlists and Watch later from YouTube's phone site, saved by the contributor signed in. Phone notifications is N/A: the phone site has no bell, and its notifications address opens an empty page | [Reference pairs](../../apps/kitewatch/evidence/README.md#reference-pairs) |
| Should fix 5: screenshot size | JPG screenshots: `kitewatch/evidence/` is 14.2 MB in 174 files, against 21.7 MB of PNG files before | This folder |
| Should fix 6: data volume | Unchanged; it awaits the reviewer's decision. The counts and reasons are under "Planned against delivered" in [Evaluation dataset and clock cutoff](#evaluation-dataset-and-clock-cutoff) | This report; the App README |
| Should fix 7: guide highlights | Search results and watch pages mark no guide item; a channel marks Subscriptions only when the account subscribes to it | [Extra states](../../apps/kitewatch/evidence/README.md#error-empty-and-read-only-states), step 3 |

Beyond the list, section 1's sixth difference is answered too: the status line under the top bar is gone, and messages show as toasts only when something happens.

**Merge with `main`.** `main` at `a53babc` is merged into the branch (`b70bb20`), because its Web Host serves an App's public folder, which the pictures need. `main` has since moved to `4d815e7`, which changes `docs/app-contribution.md` and `docs/gui-standard.md` only. Merged into `13490c6`, it changes no other file, and the checks and the browser test pass on the merged tree ([Evidence](#evidence)).

**Added after approval.** The GUI standard asks that GUI work added to an approved proposal is recorded against the approval baseline. Against the approved proposal at `b8f19fd`, this round adds, at the review's request:
- **Pictures:** the proposal had none ("no thumbnails"). They were original artwork from a generator at `13490c6`; since 2026-12-05 they are Commons photographs, and `contribution/assets.catalog.json` names their folder, collector and checker in a `kitewatch.pictures` extension.
- **`virtual_now` on `kitewatch.account.get`:** the read also returns the run clock, so the page can show ages like YouTube's. The output schema in `tools.json` gains the field. No other tool, rule, event or data changed.
- **The notifications panel** under the bell, as on YouTube.
- **Messages as toasts,** in-page messages with Retry when a page cannot load, and a Not found page for an address that is no page.
- **Working position controls** in place of the static player bar.
- **The layout comparison** in `apps/kitewatch/evidence/layout/`, with its Python capture scripts, which the package does not run.

The maintainer has yet to record this added GUI work.

**Layout comparison.** All four packages scored against the same reference facts, on the same pairs. The YouTube public pages were measured at 2026-12-02T12:18:14Z and the signed-in pages from the contributor's MHTML files (desktop saved 2026-12-02, phone 2026-12-03). Kitewatch's desktop side was measured on `484755f` at 2026-12-02T14:06:14Z, its phone side on `6239dd3` at 2026-12-03T04:55:11Z, and the earlier packages' five signed-in phone pages on 2026-12-03. Between `484755f` and `13490c6` the web page changes only in one line of the child search on the Supervision page, which no layout pair measures, in the tab icon (`gui/public/favicon.svg`, linked from `gui/index.html`), in how the page asks a read again after a Host timeout or Core's lock answer, and in the message shown when the background check fails, in where Home's ⋮ menu opens and in the bell panel's height at phone width (both always inside the window; the facts are taken with every menu and panel closed), and in the guide being drawn before any read, which shows on a page that cannot load (`git diff 484755f 13490c6 -- apps/kitewatch/gui`). Kitewatch's side was measured on `484755f` (desktop) and `6239dd3` (phone); measured again on `13490c6` the same way, `candidate.json` and `phone/candidate.json` are byte-identical to the committed files (`cmp`). The last column is Kitewatch as committed.

| Pair | `2d18a4c` | `02c2f99` | `2a3c2bd` | **`13490c6`** |
| --- | ---: | ---: | ---: | ---: |
| channel | 0.84 | 0.83 | 0.83 | **0.84** |
| comments | 0.79 | 0.79 | 0.79 | **0.79** |
| history | 0.50 | 0.50 | 0.50 | **0.50** |
| home | 0.81 | 0.82 | 0.82 | **0.82** |
| notifications | 0.38 | 0.38 | 0.63 | **0.63** |
| playlist | 0.64 | 0.64 | 0.73 | **0.73** |
| playlists | 0.71 | 0.71 | 0.71 | **0.72** |
| search | 0.64 | 0.64 | 0.64 | **0.64** |
| subscriptions | 0.67 | 0.67 | 0.67 | **0.67** |
| transcript | 0.79 | 0.79 | 0.79 | **0.79** |
| watch | 0.60 | 0.60 | 0.60 | **0.60** |
| watch-later | 0.56 | 0.56 | 0.66 | **0.67** |
| **desktop average** | 0.66 | 0.66 | 0.70 | **0.70** |
| phone: channel | 0.63 | 0.63 | 0.63 | **0.63** |
| phone: history | 0.60 | 0.60 | 0.60 | **0.60** |
| phone: home | 0.87 | 0.87 | 0.87 | **0.86** |
| phone: playlist | 0.74 | 0.76 | 0.84 | **0.85** |
| phone: playlists | 0.76 | 0.76 | 0.76 | **0.76** |
| phone: search | 0.83 | 0.83 | 0.83 | **0.83** |
| phone: subscriptions | 0.30 | 0.30 | 0.30 | **0.30** |
| phone: watch | 0.38 | 0.38 | 0.38 | **0.47** |
| phone: watch-later | 0.76 | 0.79 | 0.87 | **0.87** |
| **phone average** | 0.65 | 0.66 | 0.68 | **0.69** |

- **Complete:** both runs are complete and pass; every expected pair is scored.
- **At or below the pass mark,** each explained beside the pair in the layout README:
  - phone subscriptions, 0.30: YouTube's phone site lists subscriptions as plain rows of a picture and a name, which the skill counts as neither cards nor list rows; Kitewatch shows each subscription as a card with its date, notice level and Unsubscribe;
  - phone watch, 0.47: Kitewatch has no related videos, which carry most of YouTube's pictures there; the approved proposal puts the transcript in that place;
  - history, 0.50: YouTube adds a shelf of Shorts among the rows, which Kitewatch, with no Shorts, does not have.
- **The transcript pair** is not in the same state on both sides: Kitewatch's watch page opens with its transcript unfiltered (the watch pair shows it), so the transcript pair shows it searched for "scraper" (example request 2) beside YouTube's transcript as opened, unfiltered.
- **What the score is:** it supports the layout review; it is not App acceptance.

**N/A, left out of both lists.** The same table, word for word, is in the evidence index, the layout README and the reply:

| Kitewatch page | Why there is no YouTube pair | Alternative proposed to the reviewer |
| --- | --- | --- |
| Feedback (`#/feedback`) | YouTube has no page that lists single "Not interested" or "Don't recommend channel" choices. They can only be cleared all at once, in Google's My Activity. | The Home pair, where the ⋮ menu with both choices is, the menu open in the GUI evidence (E1 step 2), and the sequences W4 and C4. |
| Supervision (`#/supervision`) | The contributor manages no supervised (family) account, so the parent's settings page cannot be opened. | The YouTube Help article on supervised accounts, kept as labelled context only and never as a pair, as the proposal names it, and the sequences E3, W6 and C6. |
| Empty watch history (`#/history` with no rows) | YouTube shows an empty watch history only for an account that has never watched anything. Signed out, the page is a sign-in prompt, not an empty history. The contributor's account has a history, and clearing it would delete it. Kitewatch's empty state is S4 step 1. | Kitewatch's empty History in S4 step 1. The paused History has a YouTube reference beside Kitewatch's ("Dialog and error references" in the GUI evidence index). |
| Phone: Notifications (`#/notices` at 390×844) | YouTube's phone site has no bell in its top bar, and `m.youtube.com/feed/notifications` opens an empty page (checked 2026-12-03 in the contributor's signed-in Brave browser (Chromium)). | Kitewatch's Notifications page at 390×844 in M1 step 8 (m1-08.jpg), and the desktop notifications pair, which is scored (the bell's panel over the page). |


## Layout update (2026-12-01)

Before the review, the guide became a full-height rail, hidden on watch pages (`2d18a4c`). It was measured with five pairs of the search and watch pages: 0.77, against 0.69 for the previous package. Those files were in `docs/validation/kitewatch/evidence/layout/` at `8fe5455` ([README](https://github.com/byshail/Personal-Agents-Last-Exam/blob/8fe5455a9dd09a34ff22645ac37daf4aff4cf859/docs/validation/kitewatch/evidence/layout/README.md)). They are replaced by `apps/kitewatch/evidence/layout/`, which also scores `2d18a4c` against this round's references (0.66 desktop).

## Plan and implementation

Everything in the plan is implemented:
- 32 Agent operations (18 reads, 14 writes) and the five incoming events;
- the state and lifecycle rules, the notice rule and the feed rule;
- the smoke fixture for Ines's account, and task data for Joss's own account;
- evidence for the three example requests;
- the evaluation dataset with its generator, coverage report and demo;
- the business web page with its reference comparisons and browser test, and, after the review, its pictures and layout comparison.

The README has the operation list, the rules, the event payloads and the data a Task can use for each workflow.

Where the implementation adds to the plan's wording:

- **Expired rows load** and are hidden on read (R4), against the proposal's line 48.
- **The clock** follows the proposal, with the write rules and strict exceptions [above](#state-and-time).
- **Search** is case- and accent-insensitive, and each query word must match the start of a word; transcript search matches whole words. There is no ranking or stemming.
- **Writes** that change an existing object take it as `id` and the fields to change as `patch`, and every write returns a receipt naming the object and its new object version.

## Package boundary

The package imports only Node built-ins and its own files. `service.cjs` is the provided launcher; nothing under `src/` loads the runtime. The optional diagnostics hook (`src/diagnostics.cjs`) passes counts to Infra's log and cannot change business results or throw. `tests/schema-validator.cjs` is a byte-identical copy of the public `runtime/contracts/schema-validator.cjs`. The walkthrough, the dataset demo, the web launcher (`examples/web.cjs`) and the browser test (`tests/browser.cjs`) find the runtime in the checkout, or through `PALE_RUNTIME_ROOT`. Only `apps/kitewatch/` and this report are added; no registry or runtime file is changed (the branch merges `main`, whose runtime it uses unchanged). At `13490c6` the package was 12,998,638 bytes of tracked files; after the picture revision it is 41,649,341 bytes (the 746 photographs are about 33 MB): the two evaluation seeds, the pictures in `gui/public/img/` and the layout comparison in `evidence/layout/`, whose Python capture scripts the package does not run. The web page runs on the unmodified public Web Host (`runtime/web/server.cjs`); `tests/browser.cjs` is the only package file that needs Playwright, the repository's pinned browser-test dependency.

## Data and licence

**Since 2026-12-14** the catalogue is real, and the text below describes the earlier, invented catalogue.
- **Sources:** Wikidata (CC0) for the organisation channels; Wikimedia Commons (each file under its own licence; description text CC BY-SA 4.0) and PeerTube (each video under CC BY, CC BY-SA or CC0) for the videos.
- **Provenance:** each record names its source in `apps/kitewatch/data/real/`, and `apps/kitewatch/data/CREDITS.md` gives the attribution.
- **Pictures:** the videos' own frames, under their licences (`gui/public/img/credits.json`).
- **Synthetic:** the account's records, the comments, the pseudonymous channel Fennel Ridge Skywatch and the run's events.
- **Licence:** the code is MIT; adapted CC BY-SA text keeps CC BY-SA 4.0.

`fixtures/minimal.json` holds Ines Calder's account, Tali's supervised account and the channels, videos and records the three example requests describe. `examples/task-data/` holds Joss Amari's own account for a separate run. `dev/build-fixtures.cjs` rebuilds both. `data/evaluation/` holds the 2025–2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs` from hand-written entries in `dev/dataset/` and a fixed random seed.

All channels, videos, transcripts, comments, people and viewing are invented; nothing was crawled, copied or adapted from YouTube or any other video site. Provenance is in `contribution/dataset.json` and each seed's `dataset.json`. The pictures in `gui/public/img/` are Wikimedia Commons photographs (from 2026-12-05; at `13490c6` they were original drawings), each under its own licence (CC0, public domain, CC BY or CC BY-SA, in `credits.json`); nothing is taken from YouTube. The YouTube pictures under `kitewatch/evidence/` and `apps/kitewatch/evidence/layout/` are blurred captures, used only to compare layouts; the evidence index and the layout README say where each came from. Code and fixtures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

In `kitewatch/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. The browser test's screenshots were converted from PNG to JPG, and `kitewatch/evidence/report.json` names the JPG files. No other report was edited.

## Not claimed, and what remains

For the revision of 2026-12-14, see its own *Not claimed* list above. What follows describes the earlier packages, and still applies where it says so.

- No agent trials or model runs.
- No video files, audio or playback (`capabilities.resources: false`); the pictures are page files, not Agent assets.
- The web page is local and single-account (the loopback Host binds one run); there is no reviewer console.
- The layout comparison is a structure measurement against YouTube pages that supports the layout review; it is not acceptance.
- No production deployment.
- Remaining:
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`);
  - the reviewer's agreement on the N/A pairs (feedback, supervision, an empty watch history, phone notifications) and their proposed alternatives;
  - the reviewer's decision on the data volume against the proposal (Should fix 6);
  - the maintainer's record of the GUI work added after approval;
  - human review of realism, including the generated dataset, and of the invented channels, people and names.

## Revision of 2026-12-05

**Historical.** It describes the picture revision `28c1c202` on the invented catalogue; its pictures are replaced by the videos' own frames since 2026-12-14.

The picture revision (`28c1c202`) answers the GUI review at `6be0e10`: real Commons photographs with credits in place of the drawn pictures, the three low layout pairs raised and the marked pairs checked. Its evidence is described in [the GUI evidence index](../../apps/kitewatch/evidence/README.md#revision-of-2026-12-05-real-pictures-three-layout-pairs-historical): the browser test passes (174 checks, 161 steps), the layout comparison passes (desktop 0.75, phone 0.88), and the runtime, dataset and MCP runs above were not repeated because the data, tools and runtime did not change. This document's earlier sections describe `13490c6`. It claims no acceptance.
