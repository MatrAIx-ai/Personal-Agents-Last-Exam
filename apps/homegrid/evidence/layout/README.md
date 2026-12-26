# Homegrid layout comparison

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, added in #319) against the live pages of the product Homegrid's web site models: PG&E's customer site and Outage Center. Open [`report/index.html`](report/index.html) from a checkout (GitHub shows it as source) to see each pair side by side with its structure table.

**Result: pass, average 0.91 over 4 scored pairs (pass mark 0.50), every requested pair scored.**

| Pair | Homegrid page | Reference page (live, signed out) | Score | Worst rows and why |
| :--- | :--- | :--- | ---: | :--- |
| `outages` | `/outages` | PG&E Outage Center, `https://pgealerts.alerts.pge.com/` | 0.99 | Picture share 9% vs 6% (67%): the photograph beside the latest outage is the same size as PG&E's (527 × 300), but the area map is drawn from Homegrid's own addresses and is larger than PG&E's wildfire-map thumbnail. Card height 478 vs 456. Top bar 155 vs 156: the page now has PG&E's Outage Center sub-site header (wordmark, Home and Outage Tools, no account controls). |
| `outage-report` | `/outages/report` | PG&E Report an Outage, `https://pgealerts.alerts.pge.com/outage-tools/report-an-outage/` | 0.73 | Top bar 202 vs 204 under the same Outage Center header. Content start 240 vs 80 (33%): PG&E's footer is not a `<footer>` element, so its full-width footer text at x = 80 counts as page content; Homegrid's footer is a `<footer>` and is left out, so only the centred 800 px form counts. The form, notice card and link card sit in the same places. The comparison notes this page is slightly more alike `start-service` (0.77): both are a centred single column under the header. |
| `service-requests` | `/services` | PG&E Start/Stop/Transfer Service, `https://www.pge.com/en/account/service-requests/start-stop-transfer-service.html` | 0.97 | List row height 36 vs 28: Homegrid's open-order rows carry a status chip. Card width 307 vs 363: three request cards in a 1000 px column instead of 1040 px. The History accordions now carry PG&E's Show all | Hide all pair. |
| `start-service` | `/services/start` (step 1 of a request) | PG&E Start Service, `https://myaccount.pge.com/myaccount/s/start-service-start-page?language=en_US` | 0.98 | Top bar 111 vs 124. |

## Pages with no scored pair (N/A)

Homegrid has fourteen routes (`contribution/gui.json`); four are scored above. The reference has to be the live page or an MHTML of it, and a help article does not stand in for a business page (`docs/gui-standard.md` §3), so these have no scored pair:

| Homegrid page | Reason |
| :--- | :--- |
| `/` account home | PG&E's account home (myaccount.pge.com) opens only after sign-in; pge.com's public home is a marketing page with a different job. |
| `/billing` billing & payment history | Inside PG&E's My Account only; the history lists one customer's bills and payments. |
| `/billing/bills/<bill>` a bill | A bill is one customer's statement (name, address, usage), shown only in My Account; the public help page `pge-bill-layout` shows a sample for review by eye. |
| `/usage` | PG&E's usage charts read one customer's meter data and appear only in My Account; the help page `pge-compare-usage` describes them. |
| `/services/orders/<order>` an order and its installation window | Exists only after a signed-in customer has placed a request; PG&E has no public order or appointment page. |
| `/notices` | PG&E's alert history and preferences belong to a signed-in account; the help page `pge-outage-alerts` describes the alerts. |
| `/account` profile & alerts | One customer's contact details, addresses and payment methods, shown only after sign-in. |
| `/billing/pay` Pay bill | Its public counterpart, PG&E Guest Bill Pay (`https://myaccount.pge.com/myaccount/s/guestbillpay?language=en_US`), was captured and measured ([`reference-unscored.json`](reference-unscored.json), picture [`shots-ref/pay-bill-live.jpg`](shots-ref/pay-bill-live.jpg)), but the skill cannot score it: the page has fewer than 12 pieces of text below its header, so it has no content column, and no card grid or list either ("A reference with no content column, card grid or list is unscored"). Listing it would make the run incomplete without telling anything about the layout, so it is left out of both measurement lists and compared by eye: both are a centred white form panel on grey under the header, title, required-field note, inputs, a full-width submit button and a Cancel link. |
| `/search` | Site search results; not a workflow page. |
| `/credits` | Photo credits; not a workflow page. |

The reviewer agreed to this N/A set on 2026-12-04. No signed-in customer account is captured to close it. If PG&E ever offers a demo or sandbox account, those rows become measurable pairs. The workflows left **unmeasured** are therefore account home, billing history and a bill, pay bill, usage, order and installation window, notices, and profile & alerts. The layout scores above speak only for the start/stop/move and outage pages and for the frame every page shares.

## How it was measured

- **App commit:** the submitted commit of this round (the Outage Center sub-site header, Show all | Hide all on the History accordions, and the seeds on real rates and real outage records). All four pages were re-measured on it against the unchanged reference facts: 0.99, 0.73, 0.97 and 0.98, average 0.91. The earlier measurement (at `553ca50`) gave 0.99, 0.72, 0.97 and 0.98.
- **Host:** `runtime/web/server.cjs` from `main` at `4d815e7` (runtime 1.6.0, Core API 1.2.0), Node 22.23.2, run `look`, sandbox profile, seed `fixtures/minimal.json` (account `homegrid-sam`, virtual now 2026-12-08 10:00 EST), fresh state.
- **Browser:** Playwright 1.56.0 (Python) with its Chromium 141.0.7390.37 headless (`--browser chromium`; Google Chrome is not installed here). The reference captures use Playwright 1.56.1 (Node) with the same Chromium build and a desktop Chrome 141 user agent.
- **Viewport:** 1280 × 900, device scale 1, the viewport of the GUI evidence. Settle time 1200 ms for Homegrid, 1500 ms for the MHTML files.
- **References:** each page was opened live and signed out on 2026-12-02 (22:32 UTC), optional cookies were declined (Reject All) so the consent banner does not cover the page, and the page was saved as MHTML with CDP `Page.captureSnapshot`. The MHTML files are kept on the contributor's machine outside the repository; [`reference-captures.json`](reference-captures.json) records each source URL, final URL, HTTP status, title, capture time and the MHTML's sha256. They were measured from the MHTML because PG&E's account pages are built inside shadow DOM, which the measuring script does not enter on the live page but which the MHTML stores flattened. No personal data is shown on any reference page, and nothing was masked.
- **Reference pictures:** Chromium's screenshot never returns for the two Salesforce-built MHTML files, so the reference pictures are the live page captured at the same moment as its MHTML ([`shots-ref/`](shots-ref/)); `attach-shots.cjs` writes their paths into `reference.json`.

Commands, from the repository root (Python 3.11 venv with `pip install -r tests/gui_layout_compare/requirements.txt`; Node Playwright from `npm ci`):

```sh
SK=skills/env/skills/gui-layout-compare/scripts; L=apps/homegrid/evidence/layout; M=<local MHTML folder>
# 1. references: live page -> MHTML + picture
node $L/capture-reference.cjs $M outages=https://pgealerts.alerts.pge.com/ \
  outage-report=https://pgealerts.alerts.pge.com/outage-tools/report-an-outage/ \
  service-requests=https://www.pge.com/en/account/service-requests/start-stop-transfer-service.html \
  start-service='https://myaccount.pge.com/myaccount/s/start-service-start-page?language=en_US' \
  pay-bill='https://myaccount.pge.com/myaccount/s/guestbillpay?language=en_US'
(cd $L && python3 ../../../../$SK/layout_facts.py reference.json outages=file://$M/outages.mhtml outage-report=file://$M/outage-report.mhtml \
  service-requests=file://$M/service-requests.mhtml start-service=file://$M/start-service.mhtml pay-bill=file://$M/pay-bill.mhtml \
  --browser chromium --width 1280 --height 900 --settle-ms 1500 && node attach-shots.cjs)
# pay-bill is then moved from reference.json to reference-unscored.json (see N/A above)
# 2. Homegrid: start the Host on a registry listing apps/homegrid, then with the access link it prints
(cd $L && python3 ../../../../$SK/layout_facts.py candidate.json outages=$ORIGIN/outages outage-report=$ORIGIN/outages/report \
  service-requests=$ORIGIN/services start-service=$ORIGIN/services/start --first "$ACCESS_URL" \
  --browser chromium --width 1280 --height 900 --shots shots-app)
# 3. score and write report/
(cd $L && python3 ../../../../$SK/layout_compare.py reference.json candidate.json --title "Homegrid and the PG&E customer pages" > layout-compare.txt)
```

## Files

- `reference.json`, `candidate.json`: the measured facts (facts version 9).
- `reference-unscored.json`: the Guest Bill Pay facts, unscorable as explained above.
- `layout-compare.txt`: the scores and structure tables.
- `report/`: the side-by-side report page and its pictures.
- `shots-ref/`, `shots-app/`: the pictures the facts files point to.
- `reference-captures.json`, `capture-reference.cjs`, `attach-shots.cjs`: how the references were captured.

Branding is not copied: Homegrid uses its own name, logo, icons and phone numbers, and no PG&E logo, name or image appears on its pages. Where PG&E shows a photograph (the line crew beside the outage information), Homegrid shows a real, freely licensed photograph credited in [`../../gui/assets/CREDITS.md`](../../gui/assets/CREDITS.md). The reference pictures here are evidence for review only and are not served by the App.
