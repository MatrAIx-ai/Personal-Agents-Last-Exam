# Belltower: layout comparison with the reference products

Belltower's pages measured against the live pages of GOV.UK, the one product they mirror, and of Wikinews for the two pages GOV.UK does not have (an earlier revision, and two revisions compared), with the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare` at `main` 4d815e7, unchanged since a53babc), in the same states and at the same window size on both sides. Belltower shows the real-world sample (`datasets/real-sample`), so its story, the story's revisions and their correction are the very ones the Wikinews pages show. It is a layout result, not acceptance; it compares structure, not branding or pixels. Each pair is one screenshot pair of the GUI evidence, and [`../README.md`](../README.md#layout) gives each pair's score beside its screenshots.

| Run | Pairs scored | Average | Result | Files |
| --- | ---: | ---: | --- | --- |
| computer, 1360x960 | 5 of 5 | 0.79 | pass (pass mark 0.50) | [`report/index.html`](report/index.html), [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |
| phone, 390x844 | 5 of 5 | 0.84 | pass (pass mark 0.50) | [`report-phone/index.html`](report-phone/index.html), [`layout-compare-phone.txt`](layout-compare-phone.txt), [`layout-compare-phone.json`](layout-compare-phone.json) |

The report pages show each pair side by side with its table; GitHub shows HTML as source, so open them from a checkout.

## Pages

Every Belltower page is a state of the one page at `http://127.0.0.1:4318/`, reached by the clicks listed (`measure_candidate.py`). The reference pages are the live pages at the addresses listed. Times are UTC, 3 December 2026.

| Run | Name | Score | Belltower: state (evidence step) | Measured | Reference page | Measured | Reference picture: window offsets |
| --- | --- | ---: | --- | --- | --- | --- | --- |
| computer | `list` | 0.94 | News, the list page as it opens: Search news and the filters beside the results ([real-sample 1](../README.md#seq-real-sample)) | 23:40:19 | [GOV.UK: News and communications](https://www.gov.uk/search/news-and-communications) | 23:21:03 | 0, 960, 1920 |
| computer | `article` | 0.94 | open "Musique Libre Femmes plays for Women's History Month…": revision 3, the correction, with what changed under the headline and the photograph ([real-sample 2](../README.md#seq-real-sample)) | 23:40:23 | [GOV.UK: a news story with its lead photograph, corrected ("Updated to correctly attribute Nick Gazzard's quote")](https://www.gov.uk/government/news/biggest-shake-up-of-stalking-laws-in-over-a-decade) | 23:21:21 | 0, 960, 1920 |
| computer | `notice` | 0.75 | open "Drawbridge Operation Regulation; Chicago River, Chicago, IL": the Coast Guard's correction, text only ([real-sample 6](../README.md#seq-real-sample)) | 23:40:27 | [GOV.UK: a local notice, amended ("The end date of the consultation has been amended to 18 December 2026")](https://www.gov.uk/government/publications/ca6-4bj-seletia-hw-limited-environmental-permit-application-advertisement-eprbm6026ibv017) | 23:21:30 | 0, 960, 1920 |
| computer | `earlier` | 0.60 (!) | the story, then Revision 2 in the bar of revisions: an earlier revision ([real-sample 4](../README.md#seq-real-sample)) | 23:40:30 | [Wikinews: the same story at revision 5001456, its revision 2](https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City&oldid=5001456) | 23:21:39 | 0, 960, 1470 |
| computer | `diff` | 0.71 (!) | the story, then Compare revisions 2 and 3: the comparison page ([real-sample 5](../README.md#seq-real-sample)) | 23:40:34 | [Wikinews: the same correction, revision 5001456 against 5001601](https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City&diff=5001601&oldid=5001456) | 23:22:12 | 0, 960, 1920 |
| phone | `list` | 0.91 | the news list ([real-sample-phone 1](../README.md#seq-real-sample-phone)) | 23:40:38 | [GOV.UK: News and communications](https://www.gov.uk/search/news-and-communications) | 23:22:35 | 0, 844, 1688 |
| phone | `article` | 0.93 (!) | a tap on the story: revision 3, the correction first ([real-sample-phone 2](../README.md#seq-real-sample-phone)) | 23:40:42 | [GOV.UK: a news story with its lead photograph, corrected ("Updated to correctly attribute Nick Gazzard's quote")](https://www.gov.uk/government/news/biggest-shake-up-of-stalking-laws-in-over-a-decade) | 23:22:42 | 0, 844, 1688 |
| phone | `notice` | 0.99 (!) | a tap on the Coast Guard's notice: the correction first, text only ([real-sample-phone 6](../README.md#seq-real-sample-phone)) | 23:40:45 | [GOV.UK: a local notice, amended ("The end date of the consultation has been amended to 18 December 2026")](https://www.gov.uk/government/publications/ca6-4bj-seletia-hw-limited-environmental-permit-application-advertisement-eprbm6026ibv017) | 23:22:48 | 0, 844, 1688 |
| phone | `earlier` | 0.94 (!) | the story at revision 2, an earlier revision (the step reaches it from the comparison with Read revision 2) ([real-sample-phone 5](../README.md#seq-real-sample-phone)) | 23:40:49 | [Wikinews: the same story at revision 5001456, its revision 2](https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City&oldid=5001456) | 23:22:56 | 0, 844, 1688 |
| phone | `diff` | 0.43 (!) | the story, then Compare revisions 2 and 3 ([real-sample-phone 4](../README.md#seq-real-sample-phone)) | 23:40:53 | [Wikinews: the same correction, revision 5001456 against 5001601](https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City&diff=5001601&oldid=5001456) | 23:23:23 | 0, 844, 1354 |

(!) The tool marks a page that is more alike another reference page than its own and asks to check the pair. Every marked pair here shows the same state on both sides: the same kind of page, and for `earlier` and `diff` the same story at the same revisions.

## Why the lower pairs differ

- **The earlier revision and the comparison on a computer** (`earlier` 0.60, `diff` 0.71). GOV.UK publishes no earlier revisions and no comparisons, so these two states are compared with Wikinews's pages of the same story and the same revisions. Wikinews frames them with its own contents column on the left and appearance column on the right (two columns, content from 121-141 px); Belltower keeps the frame of GOV.UK, which its other pages mirror, so the tool finds both pages more alike GOV.UK's story (0.90 and 0.90) than Wikinews's. The banner of an earlier revision, the bar of revisions (the four-cell row) and the two revisions side by side (rows 960 px wide) are the workflow Wikinews shows, in that frame.
- **The comparison on a phone** (`diff` 0.43). Wikinews's mobile page shows the newer revision's wikitext with the changed words marked, one column of text with no repeated blocks. Belltower shows each changed part as a block, revision 2 above revision 3, then revision 3 as published with its photograph, which the tool counts as a column of cards and a picture. The tool finds the page more alike Wikinews's own earlier revision on a phone (0.94).
- **The notice on a computer** (`notice` 0.75). GOV.UK's notice is a short advertisement whose details are a list of one-line bullets (rows 25 px tall) beside an HTML attachment; the Coast Guard's notice is regulatory text, long paragraphs (rows 323 px) under the before-and-after rows of its correction. Same frame and column, different text.
- **List rows** (`list`, row or card height). Each Belltower row has the tags in words and the opening of the text (up to 220 characters) above the source and date; GOV.UK's rows have a one-line summary. The real stories' openings are long, so the rows are taller.

## What was measured, and how

- **App.** `belltower` 1.0.0; package digest without `evidence/` `c120e00ac14d1ccbcc4ef49591f838cbb57cc30c332a4deda8baed2460f82b3a`, the package of 3 December 2026. What the measured pages are made of (`gui/`, `src/`, the schemas, the records of the real-world sample and the public runtime) is byte for byte the same in the current package, and every evidence picture on the fixture and on the real-world sample is the same as then, so the measurement stands for it.
- **Host.** The public runtime 1.6.0 Web Host (`runtime/web/server.cjs`) of `main` 4d815e7 on loopback, started with `node apps/belltower/examples/web.cjs --runtime runtime --port 4318 --dataset real-sample`, which serves a copy of the package on the real-world sample.
- **Run and account:** sandbox profile, `datasets/real-sample` loaded by Infra at its clock 2026-03-27T09:00:00-04:00, account `belltower-dana`, time zone America/New_York; browser time zone America/New_York. Each state is reached in a fresh browser session; none of them writes anything.
- **Belltower's browser.** Google Chrome for Testing 153.0.8010.12, headless, through Python Playwright 1.63.0 (`channel="chrome"`); device scale 1; the phone run is a touch window (`is_mobile`, `has_touch`), and the App lays its pages out by the window's width.
- **The references' browser.** Chrome 156.0.8078.100 in the Claude desktop app 7.37095.0 (its built-in browser pane) on a Mac. The window was emulated at 1360x960, which the pane draws at 1309x924 (the pictures are scaled back to 1360 px wide), and at 390x844 for the phone run, where the pane poses as a touch phone (user agent Android 14, Pixel 8, Chrome 156 Mobile; device scale 2). GOV.UK and Wikinews serve their phone layouts to it.
- **Window sizes.** 1360x960, the viewport of the evidence sequences, and 390x844, that of the phone sequences; the same on both sides.
- **Settle.** 1200 ms, the tool's default, on both sides. Belltower: once the state's content has loaded (the results head, the `data-loaded` marks of the item and of What changed, or the comparison) and the fonts are ready. References: the tool's own load steps (`load()` in `layout_facts.py`): DOMContentLoaded, network idle (waited for up to 20 s), fonts ready, then 1200 ms.
- **Facts.** Version 9, the `FACTS` script of `layout_facts.py` on both sides; the copy run in the browser pane was checked against the file by its SHA-256 (`0f17f4cbbd8b95d7…`).

## Commands

Belltower's pages (step 2). Its states need clicks (an item, a revision in the bar, Compare revisions), so `measure_candidate.py` reaches each with Playwright, then evaluates the tool's own `FACTS` and saves the tool's own picture, in the JSON shape of `layout_facts.py`:

```sh
node apps/belltower/examples/web.cjs --runtime runtime --port 4318 --dataset real-sample   # in a second terminal; prints the access link
cd apps/belltower/evidence/layout
T=../../../../skills/env/skills/gui-layout-compare/scripts
python3 measure_candidate.py candidate.json shots-app $T --access "http://127.0.0.1:4318/#access=…"
python3 measure_candidate.py candidate-phone.json shots-app-phone $T --access "http://127.0.0.1:4318/#access=…" --phone --width 390 --height 844
```

The reference pages (step 2), from any machine that can reach them:

```sh
W="https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City"
python3 $T/layout_facts.py reference.json --width 1360 --height 960 --shots shots-ref \
  list="https://www.gov.uk/search/news-and-communications" \
  article="https://www.gov.uk/government/news/biggest-shake-up-of-stalking-laws-in-over-a-decade" \
  notice="https://www.gov.uk/government/publications/ca6-4bj-seletia-hw-limited-environmental-permit-application-advertisement-eprbm6026ibv017" \
  earlier="$W&oldid=5001456" diff="$W&diff=5001601&oldid=5001456"
python3 $T/layout_facts.py reference-phone.json --width 390 --height 844 --shots shots-ref-phone \
  list="https://www.gov.uk/search/news-and-communications" \
  article="https://www.gov.uk/government/news/biggest-shake-up-of-stalking-laws-in-over-a-decade" \
  notice="https://www.gov.uk/government/publications/ca6-4bj-seletia-hw-limited-environmental-permit-application-advertisement-eprbm6026ibv017" \
  earlier="$W&oldid=5001456" diff="$W&diff=5001601&oldid=5001456"
```

The workspace that built this evidence cannot reach these sites, so the same steps ran in the browser pane instead: for each page the window size, the page loaded, network idle, fonts ready, 1200 ms, then `FACTS`, as `load()` and `measure()` do. The facts are in `reference.json` and `reference-phone.json` with `measured_at` and the page title. `layout_facts.py` keeps a desktop user agent at 390 px, while the phone references were measured as a phone sees them; to repeat the phone run, give the browser context a phone user agent and touch. The reference pictures are screenshots of the window at the offsets in the table above, stitched into the page's first 2400 px, which is what the tool's own picture covers; Wikinews keeps its contents and appearance columns in view as the page scrolls, and the stitched picture shows them once, at the top, as a page rendered whole does. Before anything was saved, the crown in the GOV.UK logo and the crown and royal arms in its footer, the Getty Images photograph of GOV.UK's story, the Wikinews logo, editors' user names, the photographs of the performers on the Wikinews pages, and the Wikimedia badges and social-media icons were blurred.

Scores and report pages (step 3):

```sh
python3 $T/layout_compare.py reference.json candidate.json --title "Belltower beside GOV.UK and Wikinews (1360x960)" > layout-compare.txt
python3 $T/layout_compare.py reference.json candidate.json --json --no-report > layout-compare.json
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --title "Belltower beside GOV.UK and Wikinews on a phone (390x844)" --report report-phone > layout-compare-phone.txt
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --json --no-report > layout-compare-phone.json
```

## References not measured: qualitative only

These captures stay in the evidence for the workflow they show, and are labelled qualitative there; none is a layout pair, because none is the same kind of page as Belltower's in the same state:

- **ProPublica** (a story with its correction notice; the corrections list): where a newsroom puts a correction. A different product with a different frame; Belltower's story is paired with GOV.UK's story instead.
- **GOV.UK's withdrawn publication**: what a publisher keeps of a page it takes back. A Belltower retraction is a revision with the publisher's note and no text of its own, not a withdrawn page.
- **Notify NYC, GOV.UK's email sign-up pages and schema.org**: what a reader follows and how a correction is described. Notify NYC's subscription pages need an NYC ID account and GOV.UK's sign-up is a help page, and the docs ask that a help page not replace a business page in layout scoring; Belltower's follow, notification and settings pages have no live counterpart to measure (N/A).
