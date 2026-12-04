# Draft reply on PR #230 (local, not posted)

> Before posting:
> - Done locally: App commit A = `a24c726c4d06b9194c842526663195224b19fa2d`, with the evidence regenerated on A and committed alone as B.
> - After pushing, replace `<B>` with the evidence commit SHA (`git log -1 --format=%H`).
> - Confirm the CI results, and update the PR description (draft at the end).
>
> This answers the delivery review (comment 7264858615) and the GUI note (comment 7330158114) in one comment.

Thanks, Jasonya. The approved proposal at `bb07cc902bdf396402a796458599bcf7d63c6d9a` is unchanged. The delivery lives in `apps/brightfold/`, and the evidence index is `apps/brightfold/evidence/README.md`.

**GUI note (resemblance and measurement).** I rebuilt the pages on Rinse's structure, keeping BrightFold's own wordmark, palette and drawn illustrations. Every page has:

- a header in the same order;
- a full-height home hero with the **Pickup / Where** entry, showing the next open window from `slots.list` and the saved address;
- Services & Pricing with the service tab pill, a two-column hero, per-bag cards, question cards and "How it works" steps;
- Dry Cleaning price cards three across;
- a site footer.

Inside the account, the scheduler, order tracker and invoice follow the App Store screens: date cards, "Services & delivery" with Added, the stop-by-stop track, and the highlighted driver note. Pages and MCP tools share the same run state and clock.

Measured with `pale-env:gui-layout-compare` (skill at `main` `a53babc`, Chromium 141, 1280 × 900, live pages, the default sandbox run). The outputs are in `apps/brightfold/evidence/layout/`; the report opens from a checkout.

| Pair | Score |
| --- | --- |
| `W1-home` (rinse.com) | 1.00 |
| `W1-wash-fold` | 0.95 |
| `W1-dry-cleaning` | 0.96 |
| **Average** | **0.97 (pass; all requested pairs scored)** |

Before the rebuild, the same pairs scored 0.50, 0.34 and 0.18, an average of 0.34; that run is kept in `layout/baseline/`. The remaining worst rows are explained in the layout README: shorter price cards, because the approved catalog has six garments, and equal-width question cards.

Four pairs are **N/A**: scheduling, review and confirm, change and cancel, and tracking with the receipt. Rinse shows them only inside an account. Its public Pickup / Where widget and `/customers/start/` both lead to `/customers/signup/`, as `layout/probe.json` records, and the proposal excludes creating production accounts. For those states I compare against the vendor's App Store images and the FAQ pages in `evidence/comparison.md`. **Please confirm that the N/A reason and these visual references work for you.** Please also say whether the third-party screenshots should stay in the repo or move to PR attachments. In them I pixelated the visitor ZIP code and the photos of real customers and staff.

1. **Dataset coverage.** `data/evaluation.json` is a separate evaluation seed: one fictional household from January 2025 to December 2026. It holds 118 orders, 166 quotes, 715 timeline entries and notices, 117 invoices or fee records, three pricebook revisions, delays, closures, amendments and late cancellations, all replayed through the App's own handlers.
   - The counting zone is `America/Los_Angeles`, with one authoritative date field per record type (`data/README.md`).
   - `node data/count.cjs` gives 332 deduplicated dates from 2025-01-05 to 2026-12-31, bookings in all 24 months and 0 exclusions. The report has monthly and per-source counts, hashes, and the generator seed and parameters.
   - Every record is synthetic; Rinse is a workflow reference only. `docs/submission-evidence.md` §3 asks for a real November 2026 anchor when a website's earlier data cannot be retrieved. Here the records are one fictional household's private orders with a fictional provider. The approved proposal supplies them from synthetic records and excludes real account data, production accounts and Rinse's pricing (`brightfold.md:36`, `:109`, `:134`), so the dataset stays fully synthetic by design and I read the anchor clause as not applicable. **Please confirm that this satisfies the coverage requirement for a fictional-provider Environment.**
   - The seed loads through `env.load_seed` under its own clock (2026-12-31T22:00-08:00). Later provider events are staged in `data/evaluation.events.json`. An earlier clock is rejected, and an early-start slice replays its later events.
   - The three fixtures remain smoke fixtures.
2. **GUI evidence.**
   - `evidence/reference/` holds 13 Rinse captures with URL, date and hash, and `layout/` adds the live pages measured on 2026-12-02.
   - `evidence/comparison.md` maps each reference to the implemented state, with its layout score or N/A.
   - It lists 27 ordered browser steps covering W1–W4, edit and cancel, invalid input, expiry, a stale form and a stale clock, the $5 late fee, the closure waiver and a denied foreign order. Each step is cross-checked through MCP and records the route.
3. **Evidence index.** `evidence/README.md` links every proposal and review item to its implementation, checks and results: coverage, comparison and layout scores, the browser sequence, MCP, verifiers, the clean-checkout and base-validator reproduction, and the overlap check.
4. **Reset.** `contribution.json` declares `reset_scope: app_instance`. The real-MCP check restores the loaded baseline and initial clock, and leaves Notes in the same run unchanged.
5. **Overlap.** `evidence/overlap.md` was re-checked on 2026-12-02 against current head SHAs:
   - Home Repair Slots #5 and Homegrid #170 have moved, with the same findings.
   - Hearth #31 is unchanged.
   - I added Mendline #274 (textile repair), the only other PR mentioning laundry. It has custody, quotes and a free-form return window, but no pickup reservation, capacity, cleaning or turnaround rule.

Mechanical items:

- `fixtures/policies.json` has both `scenario` and `sandbox` profiles. The MCP suite checks both: the same ten tools, and App-enforced account scoping under each.
- Account scoping is enforced in `src/domain.cjs` against the trusted binding, and foreign IDs are indistinguishable from missing ones.

Interpretations recorded in the README, which I'm happy to adjust:

- Dry Cleaning orders can hold several garment lines (still one service per order).
- A new pickup window is bookable until its 2-hour cutoff.
- The address of a booked order is fixed.
- The late-fee amount is fixed at booking.
- Reads add `as_of`, and `orders.get` adds `options` with what can change now and the cancellation fee.

The revised effort is 14–17.5 person-days, up from 11.25–14.25, mostly for the GUI rebuild and its measurement. Milestones are in `evidence/plan.md`.

Local results, from a clean export of public `main` (`a53babc`) plus the App on Windows:

- App tests 23/23 and real MCP 98/98 on Node 18 and 22.
- The public verifier passed on Node 18 and 22. Verifiers from `main` and from this PR's original base also passed.
- `contracts:check` and `test:web:browser` passed, as did the layout skill's own unit and browser checks.
- The shared suite passed 20/22 stages on Node 18 and 22. `app-diagnostics` needs POSIX file modes, and `business-web-host` (also `test:web`) hits a symlink this Windows account cannot create (a test new on `main`). Both fail identically in a `main` export without BrightFold (`evidence/reproduction.md`).

CI has not run yet. App commit: `a24c726c4d06b9194c842526663195224b19fa2d`; evidence commit: `<B>`.

---

## PR description update (paste into the PR body; not part of the comment)

Per `proposals/templates/pr-summary.md` and step 4 of the layout skill:

- **Stage:** `Implementation` (or `Ready for validation` once CI passes).
- **Progress and evidence:** tick "Implementation complete" and "Validation evidence attached".
- **Evidence:**

  > Implementation in `apps/brightfold/` (App commit `a24c726c4d06b9194c842526663195224b19fa2d`, evidence commit `<B>`). Evidence index: `apps/brightfold/evidence/README.md`, which holds the requirement matrix, the delivery evidence index, the GUI pairs with layout scores, MCP, verifiers and reproduction. Measured layout comparison: `apps/brightfold/evidence/layout/`; 3/3 pairs scored, average 0.97, pass; 4 account-only pairs N/A with reason. The report is `evidence/layout/report/index.html`; GitHub shows HTML as source, so open it from a checkout. GUI sequence: `evidence/comparison.md` and `evidence/browser/`. Data coverage: `evidence/coverage.md`. Platform failures, each reproduced without BrightFold: `evidence/reproduction.md`.
