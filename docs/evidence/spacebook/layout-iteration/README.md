# SpaceBook: layout coverage, routes and GUI/MCP evidence

This iteration addresses [the review of 10f332c](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-7336833983). It retains the tested mobile confirmation and outage-replacement sequence and adds route restoration and independent Agent MCP readback. The approved proposal, business domain, data, public runtime and shared workflow are unchanged.

## Deliverables and limits

- [HTML coverage companion](../../../../apps/spacebook/evidence/layout/index.html): all 26 observed states, with corresponding reference availability or explicit N/A, role/state/viewport and qualitative mobile documentation where relevant.
- [Unmodified #319 HTML report](../../../../apps/spacebook/evidence/layout/report/index.html): **Incomplete; 0 eligible measured pairs; no average score**. Open from a full checkout; GitHub displays HTML source.
- [Tool commands, pinned source, coverage table and N/A explanations](../../../../apps/spacebook/evidence/layout/README.md).
- [Live anonymous Envoy access check](../../../../apps/spacebook/evidence/layout/access-check.json): company-email login gate and sales-demo form. No forms were submitted; no authorized employee session was available.

Help imagery remains qualitative. The implementation is not scored against a tablet room display, login page, sales page, screenshot-derived DOM or Lyra. An authenticated employee view or authorized live-page MHTML is needed for genuine measured pairs. The N/A reasons require reviewer assessment; this submission does not claim layout or final GUI acceptance.

## Revision and validation

Source/capture revision: `9dbff3f158041cb48cda8eac0d3dce2baeef915e`. Adding layout artifacts only produced package revision `49ec89fc10b11f85906c6825755df5f821b97a28`. Executable code is identical between those revisions. The subsequent evidence commit affects only this external evidence directory and its parent index.

Final distributable package SHA-256: `9f19c16ff2889b3a77fe845876c208b14c01196407325da7c799afae1cee1395`.

| Check | Final result | Report |
| --- | --- | --- |
| Browser actions, routes, mobile outcomes and independent Agent MCP readback | 48 checks passed, 26 captured states | [Final package browser report](final-browser/browser.json) |
| Real MCP replay, replacement, isolation and persisted state | 35 checks passed | [Integration](integration.json) |
| Business/history tests | 18 passed | [TAP](business.log) |
| Current checkout public verifier | 40 passed | [Verifier](common.json) |
| Independently extracted latest main verifier | 40 passed; source `a53babc328865678d04ca6d971ae7e4e0a3273ca` | [Base report](base-main.json) |
| HTML rendering | Both reports opened in Chromium; 28 companion images loaded, zero broken images | Companion and raw report above |
| Layout similarity | Incomplete / N/A; no eligible measured pairs | [Raw tool result](../../../../apps/spacebook/evidence/layout/result.json) |

The four final JSON verification reports identify the same final package hash. The initial [layout capture](capture-browser.json), also exposed as [browser.json](browser.json) for the companion, identifies pre-artifact package hash `8a1c4846125810528fc35d16d9d4e6b620a99bbbab98d497134ddc6dd692936f`. It is retained with its own screenshots and FACTS v9 observations. A final browser run after packaging is stored separately under `final-browser/`, including its own screenshots; no earlier result has been relabeled with a new hash.

Node 22.16.0, public Host/runtime 1.6.0 / Core API 1.2.0, Playwright 1.56.1 and Chromium 141.0.7390.37. Captured December 2 UTC / December 1 Los Angeles. Desktop 1360 × 900, mobile 390 × 844. Fresh synthetic sandbox `browser-spacebook`, using the package's bound employee. Full-page captures may exceed viewport height; mobile final-status checks independently assert above-the-fold visibility.

## Ordered core interaction and MCP readback

Run `node apps/spacebook/tests/browser.cjs` to reproduce the full sequence. Each report sequence includes `route`, `viewport`, `version`, stored bookings/holds and `mcp_readbacks`. These readbacks come from a separately initialized **Agent** MCP process, not an Infra snapshot relabeled as an Agent read. At capture time they must match persisted booking IDs, statuses, resources, reciprocal links and epoch/revision. There are 35 recorded booking readbacks across the 26 states.

| Actual interaction | Final-package screenshot | Persisted / public MCP result |
| --- | --- | --- |
| My bookings → Find a room → Search availability → Cedar | [Empty](final-browser/00-empty-bookings.png), [search](final-browser/01-search.png), [room](final-browser/02-resource.png) | Synthetic initial state 1:0; no booking |
| Hold this room → Team planning + Camera One → Create hold → reload hold → Confirm booking | [Form](final-browser/03-hold-form.png), [hold](final-browser/04-hold-review.png), [confirmed](final-browser/05-confirmed.png) | `booking-1` confirmed at 1:2 |
| Reload booking route; navigate to search; browser Back/Forward; directly visit saved booking URL | [Restored route](final-browser/05-route-reloaded.png), [mobile confirmed](final-browser/05-mobile-confirmed.png) | Same booking and state; no write triggered by navigation |
| Open Change booking; independent Infra outage; stale submit → close → refresh | [Stale](final-browser/06-stale.png), [disrupted](final-browser/07-disrupted.png), [mobile](final-browser/07-mobile-disrupted.png) | `booking-1` disrupted at 1:3; fresh Agent read agrees |
| Attempt Cedar replacement; then choose Willow and save | [Rejected](final-browser/08-unavailable.png), [mobile recovery controls](final-browser/08-mobile-unavailable.png), [replacement](final-browser/09-replaced.png) | Failed attempt leaves all business data unchanged; success yields `booking-2` confirmed, `booking-1` superseded at 1:4 |
| Reload; View previous booking; View replacement booking | [Reload](final-browser/09-reloaded.png), [mobile current](final-browser/09-mobile-reloaded.png), [old replaced](final-browser/09-mobile-superseded.png) | Exactly one active linked booking; Agent readbacks agree after reload |
| Cancel → confirm → reload; open notice → Mark read → reload; View booking → Back | [Cancelled](final-browser/10-cancelled.png), [mobile cancelled](final-browser/10-mobile-cancelled.png), [notice](final-browser/11-notices.png) | Cancelled at 1:5; read at 1:6; notice link and Back restore the expected page |
| Lost acknowledgement → retry once; advance virtual time; attempt confirmation | [Expired](final-browser/12-expired.png) | One hold for retry; expired hold cannot be confirmed |
| Mobile unavailable room → choose another → hold Willow → confirm → reload; Back to list | [Search](final-browser/13-mobile.png), [unavailable room](final-browser/14-mobile-room-unavailable.png), [hold](final-browser/15-mobile-hold.png), [saved booking](final-browser/16-mobile-booking-reloaded.png) | `booking-3` confirmed at 1:12 and read through Agent MCP |

The browser also checks search-interval persistence, unknown-route recovery, explicit release and untrusted-title text rendering. The real MCP integration separately retains historical receipt replay after outage. The GUI exposes no administrative controls.

## Lyra quality reference and preserved evidence

The unchanged Lyra example from latest main `a53babc...` was launched with its own public Host and its browser suite passed [all 12 checks](lyra-baseline.json), including shared persisted order state, lost-response recovery, reload and independent updates. This informed behavior checks; it is not SpaceBook's visual reference or evidence of SpaceBook passing any check.

Reproduction used an archive of that main revision and `NODE_PATH` pointing at the repository's existing Playwright installation; that baseline run did not copy main files into the candidate branch. Main was subsequently merged for the integration check below. Earlier dataset, model trials and GUI evidence remain in the parent index with their original revisions. They were not rerun solely for this routing/evidence change.

## Remaining review work

Review the N/A rationale and determine whether authorized employee reference access is available or the documented qualitative alternative is sufficient for the approved standalone App. Assess the interactive UI and the workflow evidence independently of the unscored layout report. Final maintainer acceptance and merge remain pending.

## Main integration follow-up

Merged upstream main `a53babc328865678d04ca6d971ae7e4e0a3273ca` in `cb249b31cfe937b5e9716a0f00423924e0bb182b`. The new LifePack CI pins all App sources, so adding SpaceBook invalidated its existing `pale-apps` dependency snapshot. Updated only that dependency's version, source revision/URL and computed source hash in the offer-start-date manifest; integrity validation remains enabled. The snapshot matches the merged source tree.

- [LifePack tests](lifepack-tests.log): 39 passed.
- [Built LifePack scripted paths](lifepack-paths.log): all 7 expected outcomes passed, including intentionally unsuccessful tasks.
- [SpaceBook on the merged main Host](merged-main-browser/browser.json): 48 checks passed, with captures retained alongside the report.
- Manifest package file check: 101 files valid.

The SpaceBook package remains `9f19c16ff2889b3a77fe845876c208b14c01196407325da7c799afae1cee1395`; this integration update changes no SpaceBook App files or approved proposal content.
