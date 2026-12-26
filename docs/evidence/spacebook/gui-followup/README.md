# SpaceBook GUI delivery follow-up

Responds to [the November 29 reviewer request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-7263494893). The interactive GUI remains delivered through the unchanged public Host. This revision improves presentation and GUI navigation; business rules, MCP contracts, synthetic data, approved proposal and repository workflow are unchanged.

## Version and capture provenance

- Tested App/controller/test revision: `47ea05e455359d29a42d2ec17b98197d1d1741c0`. The subsequent evidence commit changes only `docs/evidence/spacebook/`; the submission comment pins its delivered SHA and every image URL.
- Package SHA-256: `a73431675181eacfd816ee2f98cd55841bc0b1366ad120e3e3301a0d240c2f02` (all three JSON reports below agree).
- Capture: 2026-11-30 00:50 UTC / November 29 16:50 Los Angeles. Node 22.16.0; public Host/runtime 1.6.0, Core API 1.2.0; Playwright 1.56.1 / Chromium 141.0.7390.37.
- Desktop viewport 1360 × 900; mobile viewport 390 × 844. Screenshots are full-page captures, so exported height can exceed viewport height. Each sequence records the actual viewport; mobile status checks additionally assert that the entire status panel fits inside the initial viewport without scrolling. The error dialog capture is deliberately scrolled to its error/recovery controls.
- Fresh disposable synthetic run `browser-spacebook`, package sandbox account binding; no real bookings or personal account data. IDs, versions and persisted booking/hold rows accompany each screenshot in [browser.json](browser.json).
- Reference: [Envoy employee room booking documentation](https://envoy.help/en/articles/6812624-booking-checking-into-and-releasing-rooms-for-employees), publicly captured November 27, 2026. [Original provenance](../reference/sources.json) records document viewport 1440 × 1000, browser, timestamps and image source URLs. Embedded product image viewports are not published by Envoy; their native sizes are retained. These are actual public product images, including captured frames of documentation animations, not reconstructions or generated mockups. Selected images contain no private customer account details; no additional redaction was needed. Images retain Envoy's rights and are review evidence only.

## Reference and implementation side by side

The reference shows workflows on a room display and mobile app. SpaceBook uses a responsive browser interface, with equivalent room selection, availability inspection, time selection and visible booking outcome. This is a workflow comparison, not a claim of pixel or full-product parity.

| Matching purpose/state | Envoy public reference | SpaceBook implemented GUI |
| --- | --- | --- |
| Find a room on mobile | ![Envoy mobile room selection](../reference/booking-product-5.png) | ![SpaceBook mobile room search](13-mobile.png) |
| Inspect an available room and book action | ![Envoy room availability](../reference/booking-product-1.png) | ![SpaceBook available room with primary hold action](02-resource.png) |
| Set room/time and save | ![Envoy room and time form](../reference/booking-product-2.png) | ![SpaceBook room, time and equipment form](03-hold-form.png) |
| Successful reservation on mobile | ![Envoy successful mobile booking, right panel](../reference/booking-product-5.png) | ![SpaceBook confirmed mobile booking after reload](16-mobile-booking-reloaded.png) |

Intentional differences: SpaceBook adds explicit five-minute room/equipment holds, whole-bundle failure/release, replay receipts and atomic linked replacement. It does not provide Envoy's maps, visitors, invitations, check-in, email/push delivery or branding. Envoy's success toast is compared with SpaceBook's persistent status panel. The public reference does not establish equivalent outage/replacement states; the following real browser sequence is the proposed comparison alternative for those original rules, subject to reviewer approval. No inaccessible state has been invented or represented as an Envoy screenshot.

## Ordered functional evidence and short reproduction

Run from repository root with Node 18+ and installed Playwright Chromium:

```sh
SPACEBOOK_REPORT_DIR=/tmp/spacebook-gui-review node apps/spacebook/tests/browser.cjs
node runtime/web/server.cjs --app spacebook --registry apps/spacebook/registry.json --run spacebook-gui-review --profile sandbox
```

The first command reproduces all actions, independent MCP updates, assertions, persisted state and screenshots automatically. The second launches an interactive fresh run; open its printed access link. The default meeting interval is December 8, 2026, 14:00–15:00 America/Los_Angeles. For manual outage/expiry reproduction, use the exact public Infra calls in [browser.cjs](../../../../apps/spacebook/tests/browser.cjs), including an observed version and [scenario.json](../../../../apps/spacebook/examples/scenario.json). Administrative event injection is intentionally outside the user GUI.

| Workflow and actual actions | Screenshots in order | Expected and observed persisted result |
| --- | --- | --- |
| Open **My bookings**, then **Find a room** → **Search availability** → Cedar | [Empty bookings](00-empty-bookings.png) → [search](01-search.png) → [room](02-resource.png) | Empty state offers a useful next step. Cedar shows capacity, accessibility, video, selected interval and no conflicts. Version 1:0. |
| **Hold this room** → title “Team planning” → Camera One → **Create hold** → **Confirm booking** → confirm dialog | [Form](03-hold-form.png) → [hold review](04-hold-review.png) → [confirmed](05-confirmed.png) → [mobile confirmed](05-mobile-confirmed.png) | `hold-1` at 1:1; `booking-1` confirmed at 1:2. The actual saved outcome opens automatically; a hold alone is not called a reservation. |
| Open **Change booking**; external MCP applies Cedar outage; submit stale form → close → refresh → open booking | [Stale form](06-stale.png) → [disrupted](07-disrupted.png) → [mobile unavailable](07-mobile-disrupted.png) | Stale write rejected. `booking-1` disrupted at 1:3; room and equipment released. GUI explains the consequence and recovery action. |
| **Change booking** → leave Cedar → **Save replacement**; then select Willow and save | [Unavailable](08-unavailable.png) → [mobile error and recovery controls](08-mobile-unavailable.png) → [replacement](09-replaced.png) | Rejected replacement preserves **all business data**, asserted by exact snapshot equality. Valid replacement commits at 1:4: old `booking-1` superseded, new `booking-2` confirmed, reciprocal links. |
| Reload → **My bookings** → new booking → **View previous booking** → **View replacement booking** | [Reloaded](09-reloaded.png) → [mobile current booking](09-mobile-reloaded.png) → [previous booking](09-previous-replaced.png) → [mobile replaced status](09-mobile-superseded.png) | Exactly one confirmed linked replacement remains at 1:4. UI provides working links rather than exposing internal IDs. |
| **Cancel booking** → confirm → reload → reopen; **Activity & notices** → notice → **Mark read** → confirm | [Cancelled after reload](10-cancelled.png) → [mobile cancelled](10-mobile-cancelled.png) → [read notice](11-notices.png) | `booking-2` stays cancelled at 1:5. Explicit notice read persists at 1:6. |
| Hold Willow with title “Retry hold”; response is dropped after commit; retry; open confirmation and advance virtual time to expiry | [Expired hold](12-expired.png) | Retry creates one hold, not two. Expired hold cannot be confirmed. Clock advances via public Infra, not browser time. |
| On mobile, select unavailable Cedar → **Choose another room** → Willow → **Hold this room** → “Mobile team catch-up” → create → confirm → reload → reopen | [Search](13-mobile.png) → [unavailable room](14-mobile-room-unavailable.png) → [hold](15-mobile-hold.png) → [confirmed after reload](16-mobile-booking-reloaded.png) | Complete controls exercised at 390 × 844. Unavailable room offers recovery instead of a misleading hold action. `booking-3` confirmed at 1:12 after reload. |

The browser test also exercises explicit hold release and text-only rendering of an untrusted title. For duplicate historical confirmation receipts after outage, see the independently rerun [real MCP report](integration.json); this is not inferred from a screenshot.

## UI polish and verification

Primary search, hold, confirm and change actions are visually emphasized. Selected rows are marked; forms have grouped spacing, readable checkbox controls and clear failure explanations. Successful writes open the actual saved item. Reservation status panels distinguish confirmed, unavailable, replaced, cancelled and expired outcomes. Navigation wraps on small screens; selecting an item opens its details with **Back to list**, keeping final status above the fold rather than beneath the collection. Error messages scroll into view and recovery buttons remain reachable.

| Verification | Result |
| --- | --- |
| [Real browser report](browser.json) | 36 checks passed; 25 ordered screenshots; desktop and mobile workflows, error/recovery, reload and no JavaScript errors |
| [Real MCP report](integration.json) | 35 checks passed, including original receipt replay and unchanged data on failed replacement |
| [Business/history TAP](business.log) | 18 tests passed |
| [Official verifier](common.json) | 40 checks passed |

Earlier model and dataset reports remain in the parent evidence index with their original package hashes; those trials were not rerun for a GUI-only change. Technical CI, independent human browser review, approval of the documented reference gap, and final maintainer acceptance remain separate. This evidence does not claim GUI sign-off on the reviewer's behalf.
