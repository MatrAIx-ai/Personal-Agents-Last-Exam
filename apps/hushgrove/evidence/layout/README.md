# Layout comparison with the agency's public pages

All three scored pairs of the plan were measured and scored on 28 December 2026. Their average is **0.73** against the pass mark of 0.50, so the run reads **pass**. The score is a measurement, not the bar; what still differs by eye is listed below with its reason. The report page is [report/index.html](report/index.html). It opens from a checkout, because GitHub shows an HTML file as source.

| File | Contents |
| :--- | :--- |
| `reference.json` | The skill's facts for the three agency pages, with a picture of each in `shots-ref/` |
| `candidate.json` | The same facts for the three Hushgrove pages, with a picture of each in `shots-app/` |
| `layout-compare.txt` | The scorer's output: each pair's score and each compared structure |
| `report/` | The side-by-side report page written by the scorer |
| `manual/` | Pictures of the empty DROP start and status pages, for manual review only |

## How the two sides were measured

Both sides run the skill's own `FACTS` function from `skills/env/skills/gui-layout-compare/scripts/layout_facts.py`, unchanged, at the same viewport, and are scored by the skill's `layout_compare.py`. Two things differ from the procedure the plan describes, and both are recorded here:

- **Live pages instead of saved captures.** The plan has the author save each reference page from her own browser. At her request, the reference side was instead measured on the live public pages in her own Chrome, through Claude in Chrome. Each page was opened in a new tab and left to settle. The skill's test for a bot check or a queue was run on its text, and none was found. The `FACTS` function was then evaluated in it. The skill accepts the live original as a reference. Nothing was saved from the sites except a picture of each page, no account was used, nothing was typed into any field, and no form was submitted. For the `broker` pair, one entry's View details button was pressed, which opens a dialog with the entry's public registry information. On the complaint form, no field was touched. The form carries a reCAPTCHA badge that guards submission only, and it showed no challenge.
- **Viewport 1486 by 734 CSS pixels instead of 1440 by 900.** Her screen is 949 pixels tall, and the tab's page area stayed at 1486 by 734 whatever window size was asked for. Both sides were therefore measured at that size. The Hushgrove side was measured with the skill's own `layout_facts.py` in the installed Google Chrome, headless, through Playwright 1.60.0 for Python, with `--width 1486 --height 734 --settle-ms 1500`.

The reference pictures are screenshots of the window, scaled to 892 by 440 pixels. They illustrate the pages, and the scores come from the facts only. The Hushgrove pictures are the 2,400-pixel page pictures that `layout_facts.py` takes.

The Hushgrove side was measured in a new run of the evaluation account `hushgrove-nell` at its clock, 2026-12-31T18:00:00-08:00, served by `node apps/hushgrove/dev/serve.cjs --run layout-nell --port 8795 --state-dir <temporary folder>`. The `broker` pair uses Pinecrest People Index, `br-07`. The App is the commit that adds this evidence. Before measuring, the main column's largest width was raised from 1,140 to 1,250 pixels in `gui/style.css`, to match the agency's page container. The first measurement, at 1,140 pixels, averaged 0.68 and also passed.

From the repository root, with the GUI started as above:

```sh
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/hushgrove/evidence/layout/candidate.json --width 1486 --height 734 --browser chrome --settle-ms 1500 --shots apps/hushgrove/evidence/layout/shots-app --first "<access link the launcher prints>" registry="http://127.0.0.1:8795/#/brokers" broker="http://127.0.0.1:8795/#/brokers/br-07" complaint="http://127.0.0.1:8795/#/complaints/new"
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/hushgrove/evidence/layout/reference.json apps/hushgrove/evidence/layout/candidate.json --title "Hushgrove and the agency's public pages" > apps/hushgrove/evidence/layout/layout-compare.txt
```

To measure the reference side again, open each page below in Chrome at the same page size, evaluate the `FACTS` string from `layout_facts.py` in it, and store the returned object under the pair's name in `reference.json`.

## The three scored pairs

| Pair | Hushgrove page | Reference page, measured live on 2026-12-28 | Score | Workflows |
| :--- | :--- | :--- | ---: | :--- |
| `registry` | `#/brokers` | California Data Broker Registry, `https://cppa.ca.gov/data_broker_registry/`, with its filters and broker table | 0.79 | 3 |
| `broker` | `#/brokers/br-07` | The same registry page with the first entry's View details dialog open | 0.70 | 3, 6 |
| `complaint` | `#/complaints/new` | The agency's online complaint form, `https://cppa.ca.gov/webapplications/complaint`, empty and not submitted | 0.69 | 8 |

What still differs, from the structure tables in `layout-compare.txt`:

- **Top bar.** The agency's band is 213 pixels: a "DROP is live" strip, the state bar, the agency header with its search box, and the navigation. Hushgrove's band is 138 pixels, with no announcement strip and no search box, because the portal has nothing to announce or search. With the details dialog open, the measured band on the reference shrinks to 150 pixels, so the `broker` pair agrees more on this fact.
- **Content start on `registry` (48 percent).** Hushgrove's table starts with the Delete data check box column, which holds no text, so the page's text starts further right than the agency's, whose first column is the broker's name. The check box column is the plan's own design, taken from DROP's broker list.
- **Rows on `broker` and `complaint`.** On `broker`, the reference is the registry table under a dialog, with 54-pixel rows of five cells. Hushgrove gives each broker a page of its own, as the plan's routes require, so the skill finds its short history rows instead. On `complaint`, the agency's form is a list of 39-pixel field rows, while Hushgrove's form groups its fields into three numbered fieldsets, which the skill reads as 152-pixel rows. The numbered sections follow the agency's form, but group several fields each.
- **Colours.** These are listed but not scored. Hushgrove keeps its own green header, where the agency's header is white with a dark state bar.
- The scorer notes that `registry` is "more alike" the `broker` reference, and `broker` the `complaint` reference. The two registry references are the same page, with and without the dialog, and the agency's pages share one template. Each pair was checked against its pictures and shows the intended page.

## The eight pairs that are not applicable

| Pair | Hushgrove page | Why there is no reference page | Workflows |
| :--- | :--- | :--- | :--- |
| `verify` | `#/verify` | DROP's first step verifies California residency through the California Identity Gateway, which needs a real identity. No invented identity is submitted to the state system. | 1 |
| `profile` | `#/profile` | DROP's "Create your profile" step opens only after residency verification. | 2 |
| `submit` | `#/submit` | DROP's "Submit your request" step, and its broker list with the Delete data column, open only after residency verification. | 3 |
| `status` | `#/status` | DROP shows each broker's status only for the DROP ID that a verified submission receives. The public lookup form is the step before that page, not the page. | 4, 5 |
| `requests` | `#/requests` | Neither DROP nor the agency takes access or correction requests. | 6 |
| `parties` | `#/parties` | DROP has no page that records an authorized party. | 7 |
| `complaints` | `#/complaints` | The agency offers no public page where a consumer follows a filed complaint. | 8 |
| `notices` | `#/notices` | No public DROP page lists messages to a consumer, and the signed-in pages need residency verification. | 9 |

Workflows 1, 2, 4, 5, 7 and 9 are therefore not measured by the comparison. Workflow 6 is measured only at the broker page where a request starts. Their browser tests in `tests/web.browser.cjs` and the ordered sequences in [../gui/README.md](../gui/README.md) cover them.

## The DROP pages for manual review

The empty DROP start page, `https://consumer.drop.privacy.ca.gov/` ([picture](manual/drop-start.jpg)), and its status lookup, `https://consumer.drop.privacy.ca.gov/dropstatus` ([picture](manual/drop-status.jpg)), were opened on the same day without pressing anything. They are not pairs. They show that DROP's own frame has a dark navigation rail on the left with the DROP logo, a title band with a gold rule, and white cards on a grey page. Hushgrove follows the agency site's frame instead: a header band with navigation across the top, as on the registry and complaint pages that are scored. It keeps DROP's step order, its three steps with icons, and its single main column of content. This is an intentional difference, for review by eye.
