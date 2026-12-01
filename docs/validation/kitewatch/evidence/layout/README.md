# Kitewatch layout comparison

This is a measured comparison of Kitewatch's web page with YouTube, made with the `pale-env:gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/` on `main` at `a53babc`).
- **What it measures:** the structure the browser laid out (top bar, side rail, columns, cards, list rows, picture share) on both sides, scored from 0 to 1.
- **What it is not:** an App acceptance result. It does not replace the reference and implementation screenshots in the [GUI evidence index](../README.md).
- **The report page:** [`report/index.html`](report/index.html) shows each pair side by side with its structure table. GitHub shows an HTML file as source, so open it from a checkout.

## Result

**Pass: average 0.77 over 5 of 5 pairs at package `2d18a4c`, against the pass mark of 0.50.** Every requested pair was measured and scored. The same YouTube capture scores the previous package, `b7dcb7b`, at 0.69.

| Pair | Evidence screenshots | YouTube page and state | Kitewatch page and state | Before (`b7dcb7b`) | After (`2d18a4c`) |
| --- | --- | --- | --- | ---: | ---: |
| search | reference-w1-01 / w1-01 | Results for "card scraper sharpening", after scrolling through the first 2400 px and back so the result thumbnails load | `#/search/card scraper` | 0.49 | **0.66** |
| watch | reference-w1-02 / s3-04 | Watch page `zsIf7zoJEiA` as it opens | `#/video/vid-hb-0377` (*Card scraper basics*) as it opens | 0.72 | **0.79** |
| transcript | reference-w1-03 / e2-03 | The same page after "more", then "Show transcript": "In this video", Transcript tab | The same video with the transcript searched for "scraper" (3 matches of 15 segments) | 0.75 | **0.79** |
| chapters | reference-w1-04 / w1-05 | The same page after "more": the expanded description with its Chapters strip | The same video after the "Chapters" tab | 0.76 | **0.80** |
| comments | reference-w1-02 / w7-01 | The same page scrolled until the comments load (60 threads), then back at the top | The same video after Ines posts her question ("3 Comments") | 0.74 | **0.79** |
| **average** | | | | **0.69** | **0.77** |

- **Files:**
  - [`layout-compare.txt`](layout-compare.txt): every structure row of every pair, for `2d18a4c`;
  - [`layout-compare-before.txt`](layout-compare-before.txt): the same for `b7dcb7b`;
  - `reference.json`, `candidate.json` and `candidate-before.json`: the facts files.
- **What changed between the two packages:** the guide became a full-height rail on the left, and watch pages hide it (validation report, "Layout update").

## The live pages change between loads

YouTube's pages are live and lazy-loaded, so two captures of one page differ. On a first, unpublished capture at 18:37Z the same two packages scored:

| Pair | Before | After |
| --- | ---: | ---: |
| search | 0.49 | 0.68 |
| watch | 0.54 | 0.59 |
| transcript | 0.75 | 0.79 |
| chapters | 0.76 | 0.80 |
| comments | 0.71 | 0.76 |
| **average** | **0.65** | **0.72** |

- **Why the scores moved:**
  - **watch:** on the first capture YouTube had already rendered its comments when the facts were taken, so their list rows were compared and Kitewatch, with two comments, had none to match. In the published capture they rendered only while the picture was taken, so the picture shows them but the facts do not.
  - **search:** this capture scrolls first, so all result thumbnails are loaded; its picture share is 44%, against 20% on the first capture.
- **What holds across both captures:** the change raises every pair, and the average by 0.07–0.08.
- **Why the first capture is not published:** its pictures were not blurred.

## N/A pairs

The skill does not count a help article as the page of a step, so these evidence pairs are N/A and are left out of both lists. Each YouTube Help article stands in for a screen that shows the account's own viewing, behind a sign-in. No signed-in page was measured.

| Evidence pair | Help article (reference) | Signed-in YouTube page it stands in for | Layout |
| --- | --- | --- | --- |
| W2 subscriptions and notices | reference-w2-01, "Manage YouTube notifications" | Subscriptions management, notifications | N/A: needs a sign-in; a help article is not that page |
| W3 watch history | reference-w3-01, "View, delete, or turn on or off watch history" | History | N/A: the same |
| W4 home feed and feedback | reference-w4-01, "Manage your recommendations and search results" | Home feed with its ⋮ menu | N/A: the same |
| W5 Watch Later and playlists | reference-w5-01, "Create and manage playlists" | Watch Later, a playlist, the Save dialog | N/A: the same |
| W6 supervised child account | reference-w6-01, "What is a supervised kid account on YouTube?" | A parent's supervised-account settings | N/A: the same; it also needs a family account |

The evidence sequences EV, S1–S5, J1 and M1 have no reference page.

## What was measured, and how

| Item | Value |
| --- | --- |
| Skill scripts | `layout_facts.py`, `layout_compare.py` and `layout_report.py` from the skill. `layout_facts.py` carries a local bot-check patch, so that iframe challenge pages are caught and a bot check is reported before any click. No YouTube page showed a bot check or a consent wall. |
| Python and browser | Python 3.13.7 with Playwright 1.65.2; installed Google Chrome 158.0.8127.88, headless |
| Viewport and settle time | 1360×900 on both sides, the desktop viewport of the GUI evidence; settle time 1200 ms |
| YouTube | The live public pages, signed out, headless, measured at 2026-12-01T20:10:54Z. URLs: `https://www.youtube.com/results?search_query=card+scraper+sharpening` and `https://www.youtube.com/watch?v=zsIf7zoJEiA` (the same pages as reference-w1-01 to reference-w1-04, captured 2026-12-01). |
| Kitewatch | Package `2d18a4c` (git tree `6f87f8c`), clean checkout, measured at 2026-12-01T20:08:07Z. Started with `node apps/kitewatch/examples/web.cjs --run layout-kw-v2 --clock 2026-11-25T09:00:00-08:00`: Ines Calder's account on the evaluation dataset, at the example requests' clock. Its access link went to `--first`; the link is left out of every file here. URLs: `http://127.0.0.1:<port>/#/search/card%20scraper` and `#/video/vid-hb-0377`. |
| Before | Package `b7dcb7b`, measured the same way at 2026-12-01T18:38:19Z (`candidate-before.json`) |
| States by `--click` | Kitewatch `chapters`: "Chapters" |
| States by script | Some states need more than `--click`; a script reaches them with the skill's own `FACTS`, `load`, `click`, `shoot` and `shot_name`, and writes the same JSON shape. **YouTube:** `search` scrolls through the first 2400 px and back; `transcript` clicks "more", then "Show transcript"; `chapters` clicks "more"; `comments` scrolls until the comment threads load, then back to the top. **Kitewatch:** `transcript` fills the transcript search with "scraper" and clicks Find; `comments` posts Ines's question, as w7-01 does. |
| Blurring | The YouTube pictures are blurred like the published references, following the approval review's suggestion for third-party thumbnails and channel names (D6.3). The blur changes the pictures only, never the facts. **In the page**, after the facts are taken, the script blurs every image except the watched video's own frames; channel names, avatars and handles, including those in the description; the other search results' titles and summaries; and comment authors, avatars and text. Stylesheet rules also blur anything YouTube adds while the picture is taken. **On the saved pictures**, a second pass then blurred three more things: the related videos' column beside the watch page (titles included; in the transcript state, below the "In this video" panel); the description's links (subscribe, shop and social); and its music credit. Their positions were read from the same page states, loaded again, and checked against the pictures. The capture script now blurs these three in the page as well. The Kitewatch pictures are synthetic and are not blurred. |

**Commands** (step 2 and step 3 of the skill):

```sh
python3 scripts/layout_facts.py cand-main.json --width 1360 --height 900 --shots shots-app --first "<access link>" \
  search="http://127.0.0.1:<port>/#/search/card%20scraper" watch="http://127.0.0.1:<port>/#/video/vid-hb-0377" \
  chapters="http://127.0.0.1:<port>/#/video/vid-hb-0377" --click chapters="Chapters"
# the scripted states, as described above, on both sides; the parts are merged into reference.json and candidate.json in pair order
python3 scripts/layout_compare.py reference.json candidate.json --title "Kitewatch and YouTube" > layout-compare.txt
python3 scripts/layout_compare.py reference.json candidate-before.json --title "before (b7dcb7b)" > layout-compare-before.txt
```

Rerunning step 3 from these facts files gives the same scores. The pictures are kept only in `report/shots/`, so a rerun's report has no pictures.

## Why these files are here and not in `apps/kitewatch/evidence/layout/`

The skill suggests `apps/<app>/evidence/layout/`. Here the layout evidence sits with the rest of Kitewatch's GUI evidence, in `docs/validation/kitewatch/evidence/`, because a file under `apps/kitewatch/` would change the package hash that this evidence certifies (`136fc3a17a44…`). `docs/submission-evidence.md` (section 1) asks for the evidence index in the App README or a linked `evidence/README.md`, and treats review evidence as separate from the App's runtime assets; Kitewatch's linked index is `docs/validation/kitewatch/evidence/README.md`.
