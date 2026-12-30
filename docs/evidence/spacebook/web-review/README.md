# SpaceBook implementation review

[December 29 feedback](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-8170155281) · [Original approval baseline](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/958b33ff436cc52f148ff0a0ad1522113dbcd988/proposals/environment/spacebook.md) · [Earlier delivery and dataset evidence](../README.md).

The main-branch data checker passed on all 1,806 evaluation records. Eight ordinary-user pairs measured against a fresh LibreBooking session passed the structural comparison on both viewports. Open the HTML files from a checkout. Review of visual fidelity and final acceptance remains with the maintainer.

## Private data

[Record kinds](../../../../apps/spacebook/evidence/data/record-kinds.md) · [Manifest](../../../../apps/spacebook/evidence/data/real-data.json) · [Record labels](../../../../apps/spacebook/evidence/data/labels.json) · [Data report](../../../../apps/spacebook/evidence/data/real-data-report.md) · [HTML report](../../../../apps/spacebook/evidence/data/real-data-report.html).

The fictional office has 10 internal resources, 480 holds, 482 bookings, 44 maintenance blocks and 790 notices. Every record is synthetic. No employee bookings were collected. The [unchanged coverage calculation](../../../../apps/spacebook/datasets/coverage.json) covers 466 distinct activity dates across all 24 months in America/Los_Angeles. The [dataset replay](dataset.json) verifies loading, ownership, queries and reset. The evaluation clock at 2027-01-01 08:00 UTC exposes the complete history. The separate interactive office seed starts on December 8, 2026 to allow new bookings.

## Matched web screens

The [LibreBooking public demo](https://librebooking-demo.fly.dev/Web/) was replayed on December 29, 2026 UTC, build v8.0.0-203-gd91087390. [Workflow trace](reference/workflow.json) lists exact URLs, times and DOM facts. A public demo employee and an isolated SpaceBook employee each worked on their own synthetic reservation. Both searched a future one-hour interval. Clocks, inventory, titles and available equipment differ. Public Envoy documentation remains qualitative because authenticated employee views were unavailable.

| Stage | Desktop reference → SpaceBook | Mobile reference → SpaceBook | Observed difference |
| --- | --- | --- | --- |
| Find an available room | [Find A Time](reference/01-search.png) → [Rooms](candidate/01-search.png) 0.7885 | [Find A Time](reference/01-search-mobile.png) → [Rooms](candidate/01-mobile-search.png) 0.8457 | The date and time buttons sit under the room on desktop and next to it on mobile. SpaceBook exposes six rooms, built-in video, capacity and access. |
| Enter booking details | [Create](reference/02-create.png) → [Enter details](candidate/03-hold-form.png) 0.9935 | [Create](reference/02-create-mobile.png) → [Enter details](candidate/03-mobile-hold-form.png) 0.8490 | The time interval precedes room and equipment. Duration and selected equipment update before submission. SpaceBook requires a separate hold confirmation. |
| Edit confirmed booking | [Edit](reference/05-edit.png) → [Edit](candidate/05-edit-form.png) 0.9935 | [Edit](reference/05-mobile-edit.png) → [Edit](candidate/05-mobile-edit-form.png) 0.9137 | Mobile actions stay within reach. SpaceBook replaces atomically and retains the previous record. No participants or recurrence were added. |
| Confirm cancellation | [Delete prompt](reference/08-cancel-confirmation.png) → [Cancel prompt](candidate/09-cancel-confirmation.png) 0.9826 | [Delete prompt](reference/08-cancel-confirmation-mobile.png) → [Cancel prompt](candidate/09-mobile-cancel-confirmation.png) 0.9926 | SpaceBook identifies the meeting, room, interval and equipment. Keep booking dismisses without writing. Confirming preserves history. |

[Desktop 0.9395 pass](../../../../apps/spacebook/evidence/layout/web-review/desktop/report/index.html) · [Mobile 0.9002 pass](../../../../apps/spacebook/evidence/layout/web-review/mobile/report/index.html) · [Unmatched states and source mapping](../../../../apps/spacebook/evidence/layout/web-review/coverage.json).

The mobile reference itself extends beyond the viewport. SpaceBook keeps all controls inside it. Measured mobile search text spans 340 versus 245 px. Desktop search rows measure 105 versus 38 px and two text columns versus one. Mobile form content starts at 16 versus 28 px. Several mobile screens resemble the cancellation page by text geometry alone. Their titles, controls and workflow trace confirm the pairings. High scores on sparse forms measure few structural facts. The demo changed since the [previous comparison](../desktop-completion/README.md), so the scores are separate runs.

## Ordered interaction evidence

1. Choose Tomorrow, select eight seats, built-in video and step-free access. [Cedar remains](candidate/01-mobile-filtered.png) after reload. A 20-seat query gives an empty state. Clear filters restores six rooms. Selecting a time opens a prefilled form. Dismissing it leaves allocations unchanged.
2. Open [Cedar](candidate/02-resource.png), enter Team planning and select Camera One. [Hold](candidate/04-hold-review.png) → confirm → [persisted booking](candidate/05-route-reloaded.png). LibreBooking creates directly and shows the [saved reservation](reference/04-persisted-list.png).
3. Open edit, then apply an independent outage. [Stale save](candidate/06-stale.png) → [disrupted record](candidate/07-disrupted.png) → [unavailable replacement](candidate/08-unavailable.png) with unchanged state → select Willow → [reloaded replacement](candidate/09-reloaded.png) → [previous record](candidate/09-previous-replaced.png). LibreBooking verifies its [updated title and end time](reference/07-update-reloaded.png). Fault handling and linked history are SpaceBook-only evidence.
4. Keep booking, reopen the prompt and cancel. Inspect [retained cancellation](candidate/10-cancelled.png) and [notices](candidate/11-notices.png). LibreBooking [removes the demo reservation](reference/10-delete-reloaded.png). Separate mobile replay covers [unavailable Cedar](candidate/14-mobile-room-unavailable.png), [Willow hold](candidate/15-mobile-hold.png) and [saved confirmation](candidate/16-mobile-booking-reloaded.png).

[Browser test](../../../../apps/spacebook/tests/browser.cjs) · [33-state capture and independent MCP readbacks](candidate/browser.json). The [first live capture](failed-reference/workflow.json) stopped before creating anything because the newer demo replaced the nested date link with a time button. The revised [capture script](capture-reference.cjs) completed all five checks and removed its own synthetic booking. MHTML remains outside the checkout in /tmp/sb-review/live-mhtml. No account sessions are included.

## Verification and reproduction

Measured source b1958991e1540b82ae47cc5e9cac6849389498bf. Final App package 741c58d952ff782189cfb39d0e71eae98646a5b5, SHA-256 62b0989020d5a72d741f1aadda4d0ca81763340e5b10947ad2823e7c30553fb6. Final packaging adds the comparison and documentation. The source lock covers the committed App tree. Public runtime 1.6.0, Node 22.16.0, Playwright 1.56.1, Chromium 141.0.7390.37, 1360×900 and 390×844. The reference waits for fonts and 1200 ms. Candidate capture waits for controls and Host readiness. Facts v9, pass mark 0.5 and ceiling 0.97 are unchanged.

[75 browser checks](final-candidate/browser.json) · [40 public checks](common.json) · [18 business/history tests](business.log) · [35 MCP checks](integration.json) · [14 dataset checks](dataset.json) · [39 LifePack tests](lifepack.log) · [16 report images decoded](html-check.json).

Run from the repository root with the [validation map](../../../../apps/spacebook/VALIDATION.md). The checker is extracted from main including #633. Its Markdown and HTML outputs match the committed files byte for byte.

```sh
node apps/spacebook/scripts/dataset.cjs --check
node apps/spacebook/scripts/data-evidence.cjs --check
review_dir=$(mktemp -d)
git archive 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca skills/env/skills/env-real-data | tar -x -C "$review_dir"
python3 "$review_dir/skills/env/skills/env-real-data/scripts/check_real_data.py" --app apps/spacebook --html "$review_dir/data.html" > "$review_dir/data.md"
cmp "$review_dir/data.md" apps/spacebook/evidence/data/real-data-report.md
cmp "$review_dir/data.html" apps/spacebook/evidence/data/real-data-report.html
node --test apps/spacebook/tests/business.test.cjs apps/spacebook/tests/history.test.cjs
node apps/spacebook/tests/integration.cjs
node apps/spacebook/tests/dataset.cjs
node runtime/cli.cjs verify --app apps/spacebook --output "$review_dir/common.json"
node --test tests/lifepack/*.test.cjs
python3 docs/evidence/spacebook/web-review/build-layout.py
```

The builder reads committed captures. For a fresh replay in a clean demo cycle, export the comparator's FACTS function unchanged and write the new observations outside the repository. The public demo resets periodically.

```sh
python3 -c 'import ast,pathlib; tree=ast.parse(pathlib.Path("skills/env/skills/gui-layout-compare/scripts/layout_facts.py").read_text()); print(next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and getattr(n.targets[0],"id",None)=="FACTS"),end="")' > "$review_dir/facts.js"
SPACEBOOK_LAYOUT_FACTS="$review_dir/facts.js" SPACEBOOK_REPORT_DIR="$review_dir/candidate" node apps/spacebook/tests/browser.cjs
node docs/evidence/spacebook/web-review/capture-reference.cjs "$review_dir/reference" "$review_dir/facts.js" "$review_dir/mhtml"
```
