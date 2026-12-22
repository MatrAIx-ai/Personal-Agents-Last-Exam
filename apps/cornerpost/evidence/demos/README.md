# Cornerpost Ordered GUI Workflow Demonstrations

Captured by `apps/cornerpost/scripts/gui-demos.cjs` on `2026-12-19` using Chromium 141.0.7390.37 at `1280x900` against `runtime/web/server.cjs (PALE 1.6.0)` (synthetic run `cornerpost-demo-evidence`).

| Step | Workflow | Route | Action | Observed result | MCP / version check | Screenshot |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | W1 | `/` | Start on Cornerpost home page | Search bar, 3 categories, and featured listings visible | — (e1r0) | [w1-01-home.jpg](w1-01-home.jpg) |
| 2 | W1 | `/search?q=Harbor+Auto+Transport` | Search "Harbor Auto Transport" | Two near-identical listings appear with distinct phone numbers, areas, and review counts | places.search returned 2 listings (e1r0) | [w1-02-search-similar.jpg](w1-02-search-similar.jpg) |
| 3 | W1 | `/places/pl-01` | Open Harbor Auto Transport (pl-01) | Full details, hours, phone +1-555-0101, linked Harbor Dispatch carrier record, and photo review loaded | places.get(pl-01) matches (e1r0) | [w1-03-place-detail.jpg](w1-03-place-detail.jpg) |
| 4 | W2 | `/places/pl-01?sort=newest` | Switch review sort to Newest First on pl-01 | Recent 1-2 star price-dispute run surfaces at top despite high overall average | reviews.list(sort=newest) top 8 all <=2 stars (e1r0) | [w2-01-sort-newest.jpg](w2-01-sort-newest.jpg) |
| 5 | W2 | `/places/pl-01/not-recommended` | Open separate Not-Recommended Reviews page | 14 not-recommended reviews shown outside rating average (11 with 1-2 stars) | reviews.list(section=not_recommended) total=14 (e1r0) | [w2-02-not-recommended.jpg](w2-02-not-recommended.jpg) |
| 6 | W2 | `/reviewers/u-073` | Open reviewer profile from not-recommended review | Shows recent join date and single-review history | — (e1r0) | [w2-03-reviewer-profile.jpg](w2-03-reviewer-profile.jpg) |
| 7 | W3 | `/lists` | Open Saved Lists page | Two seeded lists visible with creation form | — (e1r0) | [w3-01-lists-index.jpg](w3-01-lists-index.jpg) |
| 8 | W3 | `/lists/lst-3` | Create list, add pl-02 with private note, and reload | Listing and private note persist across reload | lists.get(lst-3) note="Binding enclosed quote $960" (e1r2) | [w3-02-list-saved-reloaded.jpg](w3-02-list-saved-reloaded.jpg) |
| 9 | W3 | `/lists` | Attempt to create duplicate list name "February Auto Carriers" | Inline error shown; list count unchanged | already_exists rejection preserves state (e1r2) | [w3-03-duplicate-list-denied.jpg](w3-03-duplicate-list-denied.jpg) |
| 10 | W3 | `/lists` | Delete saved list "February Auto Carriers" | List removed from /lists and MCP | lists.get(lst-3) returns not_found (e1r3) | [w3-04-list-deleted.jpg](w3-04-list-deleted.jpg) |
| 11 | W4 | `/places/pl-02/review` | Fill Write a Review form for pl-02 with 5 stars and JPEG photo | Form ready with photo file and caption | — (e1r3) | [w4-01-write-review-form.jpg](w4-01-write-review-form.jpg) |
| 12 | W4 | `/places/pl-02` | Submit review | Review visible on pl-02 with recomputed rating count and Edit Your Review button | my_review_id=rv-455 (e1r4) | [w4-02-review-posted.jpg](w4-02-review-posted.jpg) |
| 13 | W4 | `/places/pl-02` | Edit own review from 5★ to 4★ | Edited badge and expandable edit history appear | edit_history.length=1 (e1r5) | [w4-03-review-edited.jpg](w4-03-review-edited.jpg) |
| 14 | W4 | `/places/pl-02` | Delete own review from Edit page | Review removed and Write a Review CTA restored | places.get(pl-02).my_review_id=null (e1r6) | [w4-04-review-deleted.jpg](w4-04-review-deleted.jpg) |
| 15 | W4 | `/places/pl-02` | Open Report Review dialog | Reason and optional details filled | — (e1r6) | [w4-05-report-dialog.jpg](w4-05-report-dialog.jpg) |
| 16 | W4 | `/places/pl-02` | Submit report | Review shows Reported: Spam or promotional content · Open with Withdraw button | — (e1r7) | [w4-06-report-open.jpg](w4-06-report-open.jpg) |
| 17 | W4 | `/places/pl-02` | Withdraw open report | Report status withdrawn cleanly | — (e1r8) | [w4-07-report-withdrawn.jpg](w4-07-report-withdrawn.jpg) |
| 18 | W5 | `/places/pl-02` | Open Ask a Question dialog on pl-02 | Public question filled | — (e1r8) | [w5-01-ask-dialog.jpg](w5-01-ask-dialog.jpg) |
| 19 | W5 | `/places/pl-02` | Infra applies cornerpost.question.answered event -> focus refresh | Dated owner answer appears live in Q&A thread | question qn-31 has answer an-demo-gui-1 (e1r10) | [w5-02-question-answered-event.jpg](w5-02-question-answered-event.jpg) |
| 20 | W5 | `/places/pl-02` | Attempt GUI write after out-of-band MCP write | Visible stale_version warning banner with Refresh now button; no false success | Stale write rejected without mutating state (e1r11) | [w5-03-stale-version-banner.jpg](w5-03-stale-version-banner.jpg) |
| 21 | W5 | `/places/pl-02` | Click Refresh now to recover version, then delete own question | Question deleted cleanly after version refresh | questions.list(pl-02) excludes qn-31 (e1r12) | [w5-04-recovered-question-deleted.jpg](w5-04-recovered-question-deleted.jpg) |
