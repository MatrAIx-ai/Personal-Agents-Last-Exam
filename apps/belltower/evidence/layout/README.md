# Belltower: layout comparison with the reference products

Belltower's pages measured against the live pages of the reference products (GOV.UK, ProPublica and Wikinews) with the repository's `gui-layout-compare` skill, `skills/env/skills/gui-layout-compare` at `main` a53babc, in the same states and at the same window size on both sides. It is a layout result, not acceptance; it compares structure, not branding or pixels. Each pair is one screenshot pair of the GUI evidence, and [`../README.md`](../README.md#layout) gives each pair's score beside its screenshots.

| Run | Pairs scored | Average | Result | Files |
| --- | ---: | ---: | --- | --- |
| computer, 1360x960 | 4 of 4 | 0.70 | pass (pass mark 0.50) | [`report/index.html`](report/index.html), [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |
| phone, 390x844 | 4 of 4 | 0.74 | pass (pass mark 0.50) | [`report-phone/index.html`](report-phone/index.html), [`layout-compare-phone.txt`](layout-compare-phone.txt), [`layout-compare-phone.json`](layout-compare-phone.json) |

The report pages show each pair side by side with its table; GitHub shows HTML as source, so open them from a checkout.

## Pages

Every Belltower page is a state of the one page at `http://127.0.0.1:4318/`, reached by the clicks listed (`measure_candidate.py`). The reference pages are the live pages at the addresses listed. Times are UTC, 2 December 2026.

| Run | Name | Score | Belltower: state (evidence step) | Measured | Reference page | Measured | Reference picture: window offsets |
| --- | --- | ---: | --- | --- | --- | --- | --- |
| computer | `list` | 0.97 | News, the list page with its filters, as it opens ([read-mark 3](../README.md#seq-read-mark) shows it after the bridge notice was marked read) | 07:15:00 | [GOV.UK: News and communications](https://www.gov.uk/search/news-and-communications) | 05:39:45 | 0, 960, 1920 |
| computer | `item` | 0.51 | News, open "Kestrel Bridge closed for deck repairs from Wednesday": the notice at its correction ([read-mark 1](../README.md#seq-read-mark)) | 07:15:03 | [ProPublica: a corrected story](https://www.propublica.org/article/data-centers-texas-new-mexico-greenhouse-gas-emissions) | 05:39:55 | 0, 960, 1920 |
| computer | `earlier` | 0.46 | then Read the earlier version: revision 1 ([read-mark 2](../README.md#seq-read-mark)) | 07:15:05 | [Wikinews: a story at an earlier revision](https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City&oldid=5001456) | 05:40:20 | 0, 960, 1470 |
| computer | `withdrawn` | 0.87 | Filters, Status: Retracted, open "Flood siren test planned for Quayside": a retracted item, the publisher's note and no text of its own ([retraction 3](../README.md#seq-retraction) shows the market list retracted during that sequence, the same page) | 07:15:08 | [GOV.UK: a withdrawn publication](https://www.gov.uk/government/publications/covid-19-stay-at-home-guidance) | 05:40:32 | 0, 960, 1920 |
| phone | `list` | 0.98 | the news list ([phone 1](../README.md#seq-phone)) | 07:15:10 | [GOV.UK: News and communications](https://www.gov.uk/search/news-and-communications) | 05:40:53 | 0, 844, 1688 |
| phone | `item` | 0.66 | a tap on the Kestrel Bridge notice: the notice at its correction ([phone 2](../README.md#seq-phone)) | 07:15:13 | [ProPublica: the corrected story](https://www.propublica.org/article/data-centers-texas-new-mexico-greenhouse-gas-emissions) | 05:41:01 | 0, 844, 1688 (CSS px of its 448-px layout) |
| phone | `diff` | 0.50 | then See what changed: the changes section loaded ([phone 3](../README.md#seq-phone)) | 07:15:15 | [Wikinews: the difference between the earlier revision and the correction](https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City&diff=5001601&oldid=5001456) | 05:41:13 | 0, 844, 1354 |
| phone | `earlier` | 0.84 | then Read the earlier version: revision 1 ([phone 4](../README.md#seq-phone)) | 07:15:17 | [Wikinews: a story at an earlier revision](https://en.wikinews.org/w/index.php?title=Musique_Libre_Femmes_plays_for_Women%27s_History_Month_at_Tompkins_Square_Library_in_New_York_City&oldid=5001456) | 05:41:22 | 0, 844, 1688 |

Why the lower pairs differ is in [`../README.md`](../README.md#layout), page by page. In short: Belltower keeps one frame, that of GOV.UK's pages, for every page, because GOV.UK's news list and publication pages are the closest public counterpart of a local feed of official notices and news; ProPublica and Wikinews are the references for the workflow (where a correction is noted, how an earlier revision is marked and what changed), not for the frame. So on a computer the tool finds the item page and the earlier revision more alike GOV.UK's withdrawn publication (0.91) than ProPublica's story (0.51) or Wikinews's page (0.46), and on a phone it finds the item, the changes and the earlier revision more alike GOV.UK's phone list (0.94). Each is the same page as its reference: ProPublica opens a story on a photograph under a tall header and runs long text, while Belltower's items are text only; Wikinews frames a page with the wiki's contents and tools columns and shows a difference as wikitext on a page of its own, where Belltower shows what changed inside the item.

## What was measured, and how

- **App.** `belltower` 1.0.0 at commit `15c6b057c96e6349b62c197c974182b2bec51f9f`; package digest without `evidence/` `7780f08108e0e499290ed6958c1dac9deb15eae382e11157c1fdef687f2575ca`, the same package as the evidence sequences.
- **Host.** The public runtime 1.6.0 Web Host (`runtime/web/server.cjs`) of `main` a53babc on loopback, started with `node apps/belltower/examples/web.cjs --runtime runtime --port 4318`, which serves a copy of the package on a fresh copy of the fixture.
- **Run and account** (synthetic): sandbox profile, `fixtures/minimal.json`, account `belltower-dana` (Dana Reyes), clock 2026-11-17T17:00:00-06:00; browser time zone America/Chicago. Each state is reached in a fresh browser session; none of them writes anything.
- **Belltower's browser.** Google Chrome for Testing 153.0.8010.12, headless, through Python Playwright 1.63.0 (`channel="chrome"`); device scale 1; the phone run is a touch window (`is_mobile`, `has_touch`), and the App lays its pages out by the window's width.
- **The references' browser.** Chrome 156.0.8078.100 in the Claude desktop app 7.37095.0 (its built-in browser pane) on a Mac. The window was emulated at 1360x960, and at 390x844 for the phone run, where the pane poses as a touch phone (user agent Android 14, Pixel 8, Chrome 156 Mobile). ProPublica's story lays itself out 448 CSS px wide in that phone window (the browser shrinks it to fit), so its phone facts are in that layout, as a phone shows it.
- **Window sizes.** 1360x960, the viewport of the evidence sequences, and 390x844, that of the phone sequence; the same on both sides.
- **Settle.** 1200 ms, the tool's default, on both sides. Belltower: once the state's content has loaded (the list's head, or the `data-loaded` mark of the item and of What changed) and the fonts are ready. References: the tool's own load steps (`load()` in `layout_facts.py`): DOMContentLoaded, network idle (waited for up to 20 s), fonts ready, then 1200 ms.
- **Facts.** Version 9, the `FACTS` script of `layout_facts.py` at a53babc on both sides; the copy run in the browser pane was checked against the file.

## Commands

Belltower's pages (step 2). Its states need clicks (an item, its earlier version, What changed, the status filter), so `measure_candidate.py` reaches each with Playwright, then evaluates the tool's own `FACTS` and saves the tool's own picture, in the JSON shape of `layout_facts.py`:

```sh
node apps/belltower/examples/web.cjs --runtime runtime --port 4318      # in a second terminal; prints the access link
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
  item="https://www.propublica.org/article/data-centers-texas-new-mexico-greenhouse-gas-emissions" \
  earlier="$W&oldid=5001456" \
  withdrawn="https://www.gov.uk/government/publications/covid-19-stay-at-home-guidance"
python3 $T/layout_facts.py reference-phone.json --width 390 --height 844 --shots shots-ref-phone \
  list="https://www.gov.uk/search/news-and-communications" \
  item="https://www.propublica.org/article/data-centers-texas-new-mexico-greenhouse-gas-emissions" \
  diff="$W&diff=5001601&oldid=5001456" \
  earlier="$W&oldid=5001456"
```

The workspace that built this evidence cannot reach these sites, so the same steps ran in the browser pane instead: for each page the window size, the page loaded, network idle, fonts ready, 1200 ms, then `FACTS`, as `load()` and `measure()` do. The facts are in `reference.json` and `reference-phone.json` with `measured_at` and the page title. `layout_facts.py` keeps a desktop user agent at 390 px, while the phone references were measured as a phone sees them; to repeat the phone run, give the browser context a phone user agent and touch. The reference pictures are screenshots of the window at the offsets in the table above, stitched into the page's first 2400 px, which is what the tool's own picture covers. As in the other reference captures, the crown in the GOV.UK logo, Wikinews editors' user names and the pictures of people (the concert photographs on Wikinews) are blurred; the ProPublica and Wikinews logos, the Wikimedia badges and the social-media icons are blurred too.

Scores and report pages (step 3):

```sh
python3 $T/layout_compare.py reference.json candidate.json --title "Belltower beside GOV.UK, ProPublica and Wikinews (1360x960)" > layout-compare.txt
python3 $T/layout_compare.py reference.json candidate.json --json --no-report > layout-compare.json
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --title "Belltower beside GOV.UK, ProPublica and Wikinews on a phone (390x844)" --report report-phone > layout-compare-phone.txt
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --json --no-report > layout-compare-phone.json
```

## Pairs not measured (N/A)

They are left out of both measurement lists, as the skill asks, and [`../README.md`](../README.md) says so beside each of them.

- **GOV.UK's sign-up page for a topic** ([follow 1](../README.md#seq-follow); `https://www.gov.uk/email-signup/?link=/health-and-social-care/health-protection-infectious-diseases`) holds a short form. Measured live at 05:40:40 UTC on 2 December 2026, the tool found no content column on it, so the pair cannot be scored.
- **Notify NYC** ([follow 2](../README.md#seq-follow), [follow 8](../README.md#seq-follow), [settings 1](../README.md#seq-settings)): its subscription and account pages are behind an NYC ID sign-in, a state that only exists behind sign-in; its public About page, paired for the kinds of notification and updates by ZIP code, is a description, not the subscription page.
- **A vocabulary and help articles**: schema.org's definition of the `correction` property ([correction 2](../README.md#seq-correction)) and GOV.UK's help article on email updates ([correction 3](../README.md#seq-correction), [clipping 7](../README.md#seq-clipping)) are not pages of the same kind as Belltower's.
- **Sections and pages measured in another pair**: GOV.UK's change notes beside the clipping page (correction 6) are a section of the publication page (`withdrawn`); Wikinews's earlier revision beside revision 1 of the retracted item (retraction 4) is the page measured as `earlier`; ProPublica's list of corrections on a phone, paired with phone 2 for where its corrections are listed, is not the item page, and the story itself is measured as phone `item`.
- **Steps with no reference page**: the other steps of the sequences, the Task-like policy and the full-window dataset.

## Files

- `reference.json`, `reference-phone.json`: the reference pages' facts; `candidate.json`, `candidate-phone.json`: Belltower's.
- `layout-compare.txt`, `layout-compare.json`, `layout-compare-phone.txt`, `layout-compare-phone.json`: the scores, each structure's values and agreement.
- `report/`, `report-phone/`: the report pages with their pictures.
- `shots-ref/`, `shots-ref-phone/`, `shots-app/`, `shots-app-phone/`: the pictures the facts files name.
- `measure_candidate.py`: the script that reaches and measures Belltower's states.

No MHTML was saved: the references were measured live, and nothing of them is kept outside the repository. The facts files and the report pages hold the public pages' addresses and the loopback address of the local Host only, without its access token. The reference pages carry no personal data beyond the bylines and photo credits they publish, and Belltower's pages show the fixture's synthetic account.
