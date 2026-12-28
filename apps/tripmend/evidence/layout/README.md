# Layout comparison with Allianz Travel Insurance

**Status: incomplete.** Tripmend's side of the ten scored pairs is measured in [candidate.json](candidate.json). Allianz's side waits for the reference captures, which the author saves in her own browser with Chrome's "Webpage, Single File", as the plan requires. Until `reference.json`, `layout-compare.txt` and `report/` are added, the layout run has no score and does not pass.

## How the run is made

- **App:** Tripmend 1.0.0, served by the public runtime 1.6.0 Web Host through `node apps/tripmend/dev/layout.cjs candidate`, which starts the Host on a new run of the okonjo evaluation account at its clock, 2026-12-31T18:00:00-06:00, seen as Chidi Okonjo.
- **Browser:** Google Chrome, driven by Playwright for Python through the skill's `layout_facts.py`. The viewport is 1440 by 900, and each page settles for 1,500 milliseconds before it is measured.
- **Allianz's side:** the ten pages in the table below, saved as single-file pages. The saved pages stay outside the repository, in the author's folder `tripmend-sources/allianz-pages`. `reference.json` names each by its file name under `file:///tripmend-sources/allianz-pages/`, not by a local path. The trip typed into Allianz's quote form is made up: Portugal, 5 to 14 March 2027, two travelers insuring $4,800 in all, resident in Illinois. No account is made, nothing is bought and no claim is filed.

From the repository root, with Python 3.9 or newer and Playwright for Python (set `LAYOUT_PYTHON` to that interpreter):

```sh
node apps/tripmend/dev/layout.cjs candidate
node apps/tripmend/dev/layout.cjs reference <folder of the saved Allianz pages>
node apps/tripmend/dev/layout.cjs compare
```

The last command writes `layout-compare.txt` and the report page `report/index.html`, which opens from a checkout.

## The fifteen pairs

Reference paths are on `https://www.allianztravelinsurance.com/` unless a full address is given. Ten pairs are scored and five are not applicable, as the plan lists.

| Pair | Tripmend page | Allianz page | Workflows | Score | What still differs by eye, and why |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `home` | `#/` | Home page with its quote form, `/` | 2 | pending capture | |
| `results` | `#/quote?regions=PT&…` | Quote results, step 1, reached from the quote form with the made-up trip | 2 | pending capture | |
| `travelers` | `#/buy?…&plan=plus` | Traveler Information, step 2, `/buy/traveler-info` | 2 | pending capture | |
| `complete` | `#/buy/complete/<id>` | N/A. Purchase Complete, step 4, `/buy/purchase-complete`, shows a policy only after a real purchase. | 2 | N/A | |
| `plans` | `#/plans` | Our Plans, `/find-a-plan` | 1 | pending capture | |
| `plan` | `#/plans/plus` | OneTrip Prime plan page, `/find-a-plan/onetrip-prime.htm` | 1 | pending capture | Prime is Allianz's middle single-trip plan, as Plus is Tripmend's. |
| `alerts` | `#/alerts` | Coverage Alerts, `/coverage-alerts` | 1 | pending capture | |
| `alert` | `#/alerts/<newest>` | One coverage alert, `/coverage-alerts/war-in-middle-east-surrounding-region.htm`, or another alert listed at capture time | 1 | pending capture | |
| `account` | `#/account` | N/A. My Account, `/account/home`, needs a sign-in, and its tables fill only with real policies and claims. | 1, 3, 4 | N/A | |
| `policy` | `#/policies/<id>` | N/A. Manage a Policy opens a policy only for a real policy number or an account that holds one. | 1, 3 | N/A | |
| `claims` | `#/claims` | Claims Center, `/claims-center.htm` | 4 | pending capture | |
| `checklist` | `#/claims/checklist` | Claim document checklist, `https://www.myallianzinsurance.com/claims/document-checklist` | 1, 4 | pending capture | |
| `claim_start` | `#/claims/new` | Online claim tool at its first step, `https://www.myallianzinsurance.com/claims/file-a-claim` | 4 | pending capture | |
| `claim_steps` | `#/claims/<id>/edit` | N/A. The claim tool's later steps open only after a real policy number is accepted. | 4 | N/A | |
| `claim` | `#/claims/<id>` | N/A. An existing claim opens only for a real claim or policy number. | 4, 5 | N/A | |

Workflows 3 and 5 have no scored pair, and neither do the claim tool's later steps and the claim page of workflow 4, because Allianz shows those pages only for a real policy, purchase or claim. Notices, workflow 6, have no page. The ordered sequences in [../gui/](../gui/) and the browser tests cover all of them.
