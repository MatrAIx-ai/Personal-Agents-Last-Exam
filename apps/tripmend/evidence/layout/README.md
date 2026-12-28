# Layout comparison with Allianz Travel Insurance

**Status: incomplete.** Seven of the nine scored pairs are measured, with an average of 0.82 against a pass mark of 0.50. The quote results and traveler information pages are not yet saved: Allianz's site refused them to an automated browser with an "Access Denied" page from its bot protection, so the author saves them by hand. Until they are measured, the run is incomplete. The report page is [report/index.html](report/index.html), which opens from a checkout; the text output is [layout-compare.txt](layout-compare.txt), and the measured facts are in [reference.json](reference.json) and [candidate.json](candidate.json).

The score is a measurement, not the review's verdict. The table below records, for each pair, what still differs when the two pages are set side by side, and why.

## How the run was made

- **App:** Tripmend 1.0.0, served by the public runtime 1.6.0 Web Host through `node apps/tripmend/dev/layout.cjs candidate`, which starts the Host on a new run of the okonjo evaluation account at its clock, 2026-12-31T18:00:00-06:00, seen as Chidi Okonjo.
- **Browser:** Google Chrome, driven by Playwright for Python through the skill's `layout_facts.py`. The viewport is 1440 by 900, and each page settles for 1,500 milliseconds before it is measured.
- **Allianz's side:** seven public pages saved and measured, and the claim tool's first step saved but not measured, all on 28 December 2026 between 07:55 and 08:06 UTC, without signing in. At the author's request, Claude saved them in Google Chrome on the author's machine, with a fresh profile driven by Playwright, using the DevTools command `Page.captureSnapshot`. That command writes the same single-file MHTML as Chrome's "Save as, Webpage, Single File", which the skill accepts. The plan asked for captures from the author's own browser; the two pages still missing are to be saved that way. Cookie notices were closed without accepting anything, and the claim tool's tutorial was closed with its own "Skip guided tour" link. No account was made, nothing was bought and no claim was filed. The saved pages were searched for personal data before measuring; the only addresses in them are Allianz's public customer-service mailbox and a form placeholder.
- **Where the saved pages are:** outside the repository, in the author's folder `tripmend-sources/allianz-pages`. `reference.json` names each by its file name under `file:///tripmend-sources/allianz-pages/`, not by a local path. The pictures that the measurement takes stay in `shots-ref/` and `shots-app/` beside the facts, which are not committed; the report keeps its own copies.

From the repository root, with Python 3.9 or newer and Playwright for Python (set `LAYOUT_PYTHON` to that interpreter):

```sh
node apps/tripmend/dev/layout.cjs candidate
node apps/tripmend/dev/layout.cjs reference <folder of the saved Allianz pages>
node apps/tripmend/dev/layout.cjs compare
```

The pages were changed after the first measurement to follow Allianz's layout more closely, without copying its brand or text: the header now sits in the content column, which is 946 pixels wide as Allianz's is; the home page's headline moved into the quote card, followed by a panel of five reasons to protect a trip; the plan summary moved into the plan page's hero; the alert page gained a picture banner and an article in sections; the alert list shows one block per event; the checklist gives four cells per row; and the plans page shows only its plan cards, as the plan describes it. The first measurement averaged 0.52 over the same seven pairs.

## The fifteen pairs

Reference paths are on `https://www.allianztravelinsurance.com/` unless a full address is given. The plan lists ten scored pairs and five that are not applicable. One planned scored pair, `claim_start`, is recorded as not applicable, as the author decided on 28 December 2026, so nine pairs are scored and six are not. This changes the approved plan's count of scored pairs, and the reviewer is asked to accept it.

| Pair | Tripmend page | Allianz page | Workflows | Score | What still differs by eye, and why |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `home` | `#/` | Home page with its quote form, `/` | 2 | 0.64 | Allianz's home page has a list of three-cell rows further down, 596 pixels wide, which Tripmend has no counterpart for, and a second photograph band; Tripmend's second band is drawn, not a photograph, so its picture share is 43% against 57%. |
| `results` | `#/quote?regions=PT&…` | Quote results, step 1, reached from the quote form with the made-up trip | 2 | pending capture | Saved by hand; Allianz refused the page to an automated browser. |
| `travelers` | `#/buy?…&plan=plus` | Traveler Information, step 2, `/buy/traveler-info` | 2 | pending capture | Saved by hand; Allianz refused the page to an automated browser. |
| `complete` | `#/buy/complete/<id>` | N/A. Purchase Complete, step 4, `/buy/purchase-complete`, shows a policy only after a real purchase. | 2 | N/A | |
| `plans` | `#/plans` | Our Plans, `/find-a-plan` | 1 | 0.86 | Allianz's plans page opens with a full-width photograph; Tripmend's opens with a plain band, because the plan gives this page no hero picture, so its picture share is 11% against 30%. |
| `plan` | `#/plans/plus` | OneTrip Prime plan page, `/find-a-plan/onetrip-prime.htm` | 1 | 0.94 | Allianz's hero card is a second quote form; Tripmend's card summarizes the plan's four main benefits and links to the quote. |
| `alerts` | `#/alerts` | Coverage Alerts, `/coverage-alerts` | 1 | 0.93 | Each Tripmend alert block carries its date, its effect and a link, so it is taller, 177 against 105 pixels. |
| `alert` | `#/alerts/<newest>` | One coverage alert, `/coverage-alerts/war-in-middle-east-surrounding-region.htm`, or another alert listed at capture time | 1 | 0.87 | Allianz's alert article runs in longer sections, 128 against 79 pixels, and its banner is shorter, so its picture share is lower. |
| `account` | `#/account` | N/A. My Account, `/account/home`, needs a sign-in, and its tables fill only with real policies and claims. | 1, 3, 4 | N/A | |
| `policy` | `#/policies/<id>` | N/A. Manage a Policy opens a policy only for a real policy number or an account that holds one. | 1, 3 | N/A | |
| `claims` | `#/claims` | Claims Center, `/claims-center.htm` | 4 | 0.84 | Tripmend's claims center lists the account's claims in a table of five cells per row; Allianz's claims center, seen without signing in, has no claims to list. |
| `checklist` | `#/claims/checklist` | Claim document checklist, `https://www.myallianzinsurance.com/claims/document-checklist` | 1, 4 | 0.69 | Allianz's checklist is on its separate claims site, with its own full-width bar at the top. Tripmend keeps one header on every page, so the main navigation stays visible. |
| `claim_start` | `#/claims/new` | N/A. The online claim tool at its first step, `https://www.myallianzinsurance.com/claims/file-a-claim`, was saved twice, as the plan-type choice and as the policy lookup that follows the choice of a single-trip plan, before any policy number is entered. Neither screen has the twelve pieces of text that the measure needs, so the skill cannot score the pair. Both saved pages are kept with the others for a comparison by eye. | 4 | N/A | Tripmend's page is step 1 of its claim, the choice of policy, followed by the claim details; Allianz's first step also asks which plan was bought and then looks the policy up. |
| `claim_steps` | `#/claims/<id>/edit` | N/A. The claim tool's later steps open only after a real policy number is accepted. | 4 | N/A | |
| `claim` | `#/claims/<id>` | N/A. An existing claim opens only for a real claim or policy number. | 4, 5 | N/A | |

Workflows 3 and 5 have no scored pair, and neither do the claim tool's first and later steps and the claim page of workflow 4, because Allianz shows those pages only for a real policy, purchase or claim. Notices, workflow 6, have no page. The ordered sequences in [../gui/](../gui/) and the browser tests cover all of them.
