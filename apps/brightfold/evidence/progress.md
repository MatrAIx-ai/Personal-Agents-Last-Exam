# Delivery progress log

Newest first. Times are UTC. The first submission was App commit `a24c726c4d06b9194c842526663195224b19fa2d` and evidence commit `ca7d0b65f9649e1150d19283f24bd3b2fb2337cf` (2026-12-02).

## 2026-12-04 (review round 2)

- Read the [implementation review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7395360625) of 2026-12-03 through the API (7 issue comments, no formal reviews, no inline threads). Reproduced its three findings on the unchanged code: Back from Dry Cleaning to Wash & Fold kept the old heading; `#/notices` on the delivered data was 88,134 px with 715 rows and `#/orders` 14,956 px with 118 cards, each row ending in an order ID; body text was 14 px and the hero heading 60 px.
- Routes: `applyRoute` redraws whenever the address differs from the page on screen. While checking it, found a second way for the two to disagree. A Back or typed hash that arrives while a request is in flight was dropped, and the finishing action could navigate over it. Both are fixed: such a route is now applied once the request finishes.
- Long lists: notices are paged 12 at a time under day headings, and past orders 8 at a time under month headings. Page and filter are in the route. Orders are named by service and pickup day, and order, quote, invoice and pricebook IDs are no longer shown.
- Type: the body is 20 px, and the hero heading is 88 px in condensed capitals; the headline copy is shortened to fit. Public-page copy is 17–20 px, and signed-in pages use a 17 px reading size.
- `tests/browser.cjs`: added route checks (Back, Forward and a typed hash between the tabs) and a third run on `data/evaluation.json` (steps 28–30). The walkthrough now has 30 steps.
- `tests/layout.cjs`: added `LAYOUT_REFERENCE=recorded`. It re-measures the BrightFold pages against the 2026-12-02 Rinse facts without loading rinse.com again. Result: 1.00, 0.96 and 0.96, an average of 0.98. The type rows now match (20 / 20, 88 / 88).
- Added `tests/side-by-side.cjs` and `evidence/side-by-side/`, and recorded the judgement in `comparison.md`. The side-by-side look showed drawn artwork standing where Rinse shows photographs.
- The index now says plainly that W2–W4 are unmeasured and how many structures each pair compares.
- Committed the fixes as `e63317a`, then merged public `main` `4d815e7` (`79c65d9`) for the Host's App root and icon. The runtime tree is the same as at `a53babc`.
- Photographs (`7b6c15d`): `pale.web` declares `root: gui` and `icon: gui/favicon.svg`. Twelve freely licensed Wikimedia Commons photos, one per slot, replace the canvas scenes; they are credited in `gui/media/credits.json` and in the footer. The page links `/favicon.svg`, so the `favicon.ico` 404 is gone and no console error remains. The walkthrough checks that every photo loads with alt text and that the icon is served.
- Regenerated the walkthrough, the layout run (1.00, 0.96, 0.96; average 0.98) and the side-by-side pictures on `7b6c15d`, then the manifest. Committed as `bce2d75`.
- Pre-submission re-check against the review. Five internal IDs were still visible, all in App messages: a cancelled order's note, the expired-quote banner (with a raw ISO timestamp), the denial of a foreign order and the "Delivered" notice's invoice number. `29c4193` shows App messages and notices without internal IDs, enum names, revisions or raw timestamps, while MCP results keep them. The walkthrough now asserts this for every step. A scan of 209 page states on the delivered data found no internal ID, raw timestamp or console error. The evidence was regenerated on `29c4193`. Nothing was pushed.

## 2026-12-02 (commit)

- Pre-submission check against `docs/submission-evidence.md` and `docs/review/app-implementation-checklist.md`. Added:
  - the delivery evidence index in the documented format, and the evidence-policy revision;
  - `tests/revision.cjs`, so the evidence records the App commit;
  - the decision to keep the dataset fully synthetic.
- Privacy pass. Pixelated the visitor ZIP code Rinse shows in its header and the photos of real customers and staff in R01, R02 and the layout reference pictures. `tests/redact.cjs` is now part of `tests/reference.cjs` and `tests/layout.cjs`.
- Created branch `brightfold-v1` from the PR head `bb07cc9` and committed the App without `evidence/` (`a24c726c4d06b9194c842526663195224b19fa2d`). On that commit, re-ran the MCP suite (98/98), the browser walkthrough (27 steps) and the layout run (1.00, 0.95, 0.96; average 0.97, pass), then committed the evidence alone.

## 2026-12-02

- Refreshed PR #230 through the API: one new issue comment, the [GUI note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7330158114). There are still no formal reviews or inline threads. Fetched public `main` `a53babc`, which brings the layout skill (#319), Lyra (#328) and optional Host static roots (unused here).
- Measured the existing GUI against the live Rinse pages with `pale-env:gui-layout-compare`: average 0.34, a fail. Kept it in `evidence/layout/baseline/`.
- Rebuilt the GUI on Rinse's structure, keeping BrightFold's own branding:
  - a 70 px header and a site footer;
  - home with a full-height hero, the Pickup / Where entry and the upcoming-order badge;
  - Services & Pricing with a tab bar, a two-column hero, bag cards, question cards, "How it works" and Dry Cleaning price cards;
  - hash routes for every page;
  - canvas-drawn original illustrations;
  - a sticky status banner, so a conflict raised while scrolled down stays visible.
  Business rules and tools are unchanged.
- Added `tests/layout.cjs`. It measures both sides, retries reference pages and logs every attempt, probes the sign-in wall, and writes `evidence/layout/`. Result: 1.00, 0.96 and 0.96, an average of 0.97, a pass. Four account-only pairs are N/A with the reason.
- Rewrote the W1 part of `tests/browser.cjs` (home → Wash & Fold → Dry Cleaning → "Add to a pickup" → windows → quote). Every step now records its route, and the run has 27 steps.
- Added MCP checks for the `scenario` and `sandbox` profiles (98 checks).
- Re-checked overlap at the current head SHAs and added Mendline #274. Re-ran the data generators and coverage count, with identical output. Revised the plan to 14–17.5 person-days and rewrote the reply draft.
- New platform finding: `runtime/web/host.test.cjs` on `main` creates a symlink, which this Windows account may not do (EPERM). It is reproduced without BrightFold.

## 2026-11-30

- Rebuilt the business layer.
  - Multi-line itemized orders with explicit reservation records.
  - Stored quotes bound to owner, action, order revision and pricebook revision.
  - Amendment scope covering the cutoff, post-pickup return-only changes and the closure exception.
  - Cancellation fee bases, the three provider events and a full-state validator. Notices are written in the same transaction.
  - Deterministic Pacific time helpers, so persisted notice text does not depend on the ICU build.
- Schemas and the tool catalog are now generated from one source (`schemas/build.cjs`, with a drift check). The seed schema is fully inlined because Core embeds it in `env.load_seed`. Output schemas are compact, about 32 KB for all tools.
- The three smoke fixtures and the 2025–2026 evaluation seed are now generated by replaying actions through the App handlers (`data/replay.cjs`, `data/generate.cjs`). Early-start slicing returns staged provider events, and `data/count.cjs` produces the coverage report.
- Tests:
  - 23 App-only business tests.
  - A 95-check real-MCP suite, including full-history and early-start loading and a reset after an alternative history.
  - A 25-step Playwright walkthrough with an MCP cross-check at each step and direct forbidden requests to the Host.
- Replaced the record-list GUI with four product views. The new GUI has a window picker, itemized quote, tracker with reservation history, and notices with a simulated invoice. It uses an App-owned constructed stylesheet that works under the Host CSP, keeps the observed version on forms, offers a recheck-quote path, and supports deep links.
- Captured 13 public Rinse references (pages and App Store listing images) with URL, date and hash. The signed-in screens are documented as inaccessible, with an alternative pending reviewer acceptance.
- Re-checked the neighbouring PRs at their head SHAs (`overlap.md`) and revised the plan (`plan.md`).
- Platform finding: a Windows checkout with `core.autocrlf=true` fails 18 of 22 shared stages on CRLF-converted reference assets, and `contracts:check` fails on Mail's generated copy. This is reproduced without BrightFold. Clean LF exports are used for the authoritative runs (`reproduction.md`).

## Earlier draft (superseded)

An earlier local draft had single-item orders, a record-list GUI, FAQ-only references and a 48-order dataset. It was replaced by the work above. The approved proposal file was never modified.
