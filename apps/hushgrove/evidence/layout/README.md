# Layout comparison with the agency's public pages

The layout comparison has not been run yet, so its result is **incomplete**. The three scored reference pages must be saved by the author from her own browser, as the approved plan says, and they have not been saved for this first version. The comparison follows as soon as they are. Until then, no score is claimed for any pair.

The plan's eleven pairs are listed below. Three are scored and eight are N/A with the plan's reasons. The implementation screenshot of every Hushgrove page is already in [../gui/README.md](../gui/README.md#one-screenshot-per-page), taken at 1440 by 900.

## Pairs

| Pair | Hushgrove page | Reference page | Status |
| :--- | :--- | :--- | :--- |
| `registry` | `#/brokers` | California Data Broker Registry, `https://cppa.ca.gov/data_broker_registry/`, with its filters and broker table | Scored pair. Waiting for the author's capture. |
| `broker` | `#/brokers/br-07` | The same registry page with one entry's View details open | Scored pair. Waiting for the author's capture. |
| `complaint` | `#/complaints/new` | The agency's online complaint form, `https://cppa.ca.gov/webapplications/complaint`, empty and not submitted | Scored pair. Waiting for the author's capture. |
| `verify` | `#/verify` | N/A. DROP's first step verifies California residency through the California Identity Gateway, which needs a real identity. The author will not submit an invented identity to the state system. | N/A |
| `profile` | `#/profile` | N/A. DROP's "Create your profile" step opens only after residency verification. | N/A |
| `submit` | `#/submit` | N/A. DROP's "Submit your request" step, and its broker list with the Delete data column, open only after residency verification. | N/A |
| `status` | `#/status` | N/A. DROP shows each broker's status only for the DROP ID that a verified submission receives. The public lookup form is the step before that page, not the page. | N/A |
| `requests` | `#/requests` | N/A. Neither DROP nor the agency takes access or correction requests. | N/A |
| `parties` | `#/parties` | N/A. DROP has no page that records an authorized party. | N/A |
| `complaints` | `#/complaints` | N/A. The agency offers no public page where a consumer follows a filed complaint. | N/A |
| `notices` | `#/notices` | N/A. No public DROP page lists messages to a consumer, and the signed-in pages need residency verification. | N/A |

The empty DROP start page and its status lookup page are also to be saved for manual review of DROP's page frame. They are not pairs. The N/A pages are built from the components of the public DROP and agency pages: one header band, a single main column, step headings with three step icons, form fields, and the registry's table and buttons.

## How the run will be made

The saved pages stay in the author's folder outside the repository, `hushgrove-sources/agency-pages/`. The facts files written here name each page by its file name only. Python 3.9 with Playwright is used, as the skill requires. From the repository root, with the Hushgrove GUI started by `node apps/hushgrove/dev/serve.cjs --run layout-nell --port 8795 --state-dir <temporary folder>`:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/hushgrove/evidence/layout/reference.json --width 1440 --height 900 --browser chromium --settle-ms 1500 --shots apps/hushgrove/evidence/layout/report/shots registry=file:///<sources>/agency-pages/registry.mhtml broker=file:///<sources>/agency-pages/broker.mhtml complaint=file:///<sources>/agency-pages/complaint.mhtml
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/hushgrove/evidence/layout/candidate.json --width 1440 --height 900 --browser chromium --settle-ms 1500 --shots apps/hushgrove/evidence/layout/report/shots --first "<access link the launcher prints>" registry="http://127.0.0.1:8795/#/brokers" broker="http://127.0.0.1:8795/#/brokers/br-07" complaint="http://127.0.0.1:8795/#/complaints/new"
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/hushgrove/evidence/layout/reference.json apps/hushgrove/evidence/layout/candidate.json --title "Hushgrove and the agency's public pages" > apps/hushgrove/evidence/layout/layout-compare.txt
```

The report then goes to `report/index.html` beside the facts files, and this README records each pair's score, the capture date of each reference, and what still differs by eye with its reason.
