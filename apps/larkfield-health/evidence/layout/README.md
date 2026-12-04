# Layout measurement: N/A for every pair

The repository's GUI layout comparison ([`skills/env/skills/gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md)), which [`docs/gui-standard.md`](../../../../docs/gui-standard.md) section 3 asks for, measures, in a real browser, the structure of an App page and of the original product's page in the same state, and scores each pair. Its reference side must be the live original page or an MHTML saved from a live session of it; screenshots don't work as inputs. This folder lists one pair per web workflow of Larkfield. **No pair is measured, so none is scored, and this folder has no facts files, comparison text or report.**

## Versions

| Item | Value |
| --- | --- |
| App | `apps/larkfield-health` 1.0.0, in the commit of the pull request that carries this file; App load digest `4e47bd9591e86f92848983ff44493df7ba6948a48ba2604a9e86903af3f970c8` (`node apps/larkfield-health/evidence/tools/digest.cjs`, the same digest as every capture in [`../`](../README.md)) |
| Host | the shared Web Host `runtime/web/server.cjs` of public runtime 1.6.0 (runtime tree `7b2cb05fd841e0b8ab12206757f5f47e61e51a98d285ee0f79662bfb41b90ab9`), Core API 1.2.0 |
| Browser | Chromium 141.0.7390.37 through the repository's pinned Playwright 1.56.1 |
| Viewports | 1280 × 900 and 390 × 844, the viewports of every capture of Larkfield's pages in this evidence |

## Why every pair is N/A

Every page that Larkfield's workflows follow is a page of the reference product's member account: the member's Home, cards, claims and one claim, prior authorizations, appeals, plan balances, the other-coverage question and family access. They show a member's private health-plan records and open only for a member enrolled in one of the reference insurer's plans, and no such account was used. No page was saved, so nothing from the original product is kept outside the repository either. The approved proposal named the reference product's member web portal, and the pages follow its member app instead, for the same reason (the portal opens only for an enrolled member, and the publisher's store images show the app); this change of reference is the third item awaiting the maintainer's agreement, with the alternative proposed for each pair below and the exception for the November 2026 real-source anchor ([`../../dataset/COVERAGE.md`](../../dataset/COVERAGE.md)).

## The pairs, and the alternative proposed for each

Each pair would be measured at both viewports. The Larkfield side of each pair is a page of the [workflow sequences](../gui/README.md) or the [page states](../states/README.md), opened by its address; [`../dataset/`](../dataset/README.md) shows the same main pages filled from the delivery dataset. In place of the measurement, the evidence index compares each page by eye ([`../README.md`](../README.md#references-and-pages-by-workflow)), with the publisher's covered store images ([`../store-images/`](../store-images/)) where one shows the workflow. Those images are phone and tablet screens: the phone images support the arrangement of the 390 px pages, and the tablet images are the basis for keeping the 1280 px pages one centred column with the bar at the bottom, but no image is 1280 px wide, so none is a comparison at that viewport. **Each alternative below needs the reviewer's agreement, workflow by workflow.**

| Pair | Larkfield page and state | Reference page | Status | Proposed alternative |
| --- | --- | --- | --- | --- |
| `home` | Home (`#/home`, states `home`, `home-costs`) | The member's Home, signed in | N/A: private record, no member account | By eye against Google Play 10 (Home on a tablet: band, tile card, rows, tab bar) and App Store 2 (the spending box), for the 390 px page; at 1280 px the tablet image is the basis for the single centred column, not a comparison at that viewport |
| `cards` | Member cards (`#/member-cards`, state `cards`) | The member's ID cards, signed in | N/A: private record, no member account | By eye against Google Play 15 and App Store 3 (the dark card and its labelled fields), for the 390 px page |
| `claims` | Claims (`#/claims`, state `claims`) | The member's claims list, signed in | N/A: private record, no member account | By eye against App Store 8 (phone) and Google Play 11 (tablet): band, tabs, count and filter, cards with a status strip |
| `claim` | One claim (`#/claims/cl-14`, state `claim-one-denied`) | One claim, signed in | N/A: private record, no member account | No store image shows one claim; only the help pages 02 to 06 (text). Proposed: accept the page on those texts and on the claims list's style |
| `pas` | Prior authorizations and one request (`#/prior-authorizations`, states `pas`, `pa-pending`) | The member's prior authorizations, signed in | N/A: private record, no member account | No store image shows one (two pharmacy menus show only a row naming them); help pages 09 and 10 (text). Proposed: as for `claim` |
| `appeals` | Appeals and one appeal (`#/appeals`, states `appeals`, `appeal-open`) | The member's appeals, signed in | N/A: private record, no member account. Help page 11 is public, but it is the start page of the plan's separate appeal and grievance request form, not a page of the account: it lists what the form will ask for (the submitter's, subscriber's and patient's details, the service and the claim or pre-service number) above a Start request button, and shows no appeal, status, due date or statement. Past that button the form files a real request with the plan, which this work did not do (nothing was filled in or submitted). So it cannot be opened in the state of Larkfield's list or appeal page, and a score against it would compare a form's cover with a different page | No store image; help pages 11 and 12 (text). Proposed: as for `claim` |
| `coverage` | The other-coverage question on Plan & costs (`#/plan?year=2027`, steps 12.1 to 12.4 of the [workflow sequences](../gui/README.md#other-coverage-for-2027)) | The member's coordination-of-benefits question, signed in | N/A: private record, no member account | No store image; help pages 07 and 08 (text). Proposed: as for `claim` |
| `plan` | Plan & costs (`#/plan?year=2026`, state `plan-2026`) | The member's plan balances, signed in | N/A: private record, no member account | By eye against App Store 5 (the switch on the band), App Store 2 (labels and bars for each limit) and Google Play 9 (boxes with a pale lower part), for the 390 px page |
| `family` | Family access (`#/family-access`, state `family`) | The member's family access settings, signed in | N/A: private record, no member account. Help page 01 is public, but it is the start page of the plan's form for a release of health information or a power of attorney, not the account's family access settings: it lists what the form will ask for (the member's ID, group number and date of birth, and who the information is released to) above a Start new form button, and lists no member, no access given and nothing to change. Past that button the form is completed for a member and filed with the plan, which this work did not do (nothing was filled in or submitted). So it cannot be opened in the state of Larkfield's Family access (the members, their grants and Give access), and a score against it would compare a form's cover with a different page | No store image; help page 01 (text). Proposed: as for `claim` |

## Commands

None was run, because no pair has a measurable reference. If a reference page becomes measurable, each pair is measured with the skill's two commands at each viewport, the Larkfield side in its state on a local run of the shared Web Host (the access link that the Host prints comes first), and the results go into this folder as the skill describes:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py reference.json --width 1280 --height 900 --shots shots-ref <NAME>=<reference page or saved file>
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py candidate.json --width 1280 --height 900 --shots shots-app --first "<access link printed by the Host>" <NAME>=<Larkfield page>
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "Larkfield and the reference product" > layout-compare.txt
```
