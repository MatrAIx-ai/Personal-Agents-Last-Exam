# Seatline follow-up on the December 22 review

I bought E1–E3 for June 19 on the matinee card at 390 px, requested the $285 refund and checked the payment from a separate MCP client. [The record](readback.json) shows one posted refund to `card-rhea`. The available amount goes from $715 back to $1,000. The [previous evidence](../revision/README.md) covers the earlier review.

## Checks in review order

1. **Icon.** The document links the registered [SVG](../../../../apps/seatline/gui/public/favicon.svg). The [browser check](readback.json) fetched it with HTTP 200.
2. **Labels and mail.** [Purchase](preview.png) shows the card. The [refund page](refund-link.png) uses the order number. In the [Mail test](../../../../apps/seatline/tests/matinee-mail.test.cjs), I read the seed notice for SL-0001 and the changed performance for SL-0002 with Pacific Daylight Time from the receiving App. The [browser test](../../../../apps/seatline/tests/browser.cjs) checks Hong Kong Standard Time on the other seed.
3. **Card refund.** [Wallet](card-wallet.png) → [review](card-review.png) → [requested](card-request.png) → [paid](card-paid.png) → [activity](card-activity.png). The Mail test also checks both refund notices. The separate balance purchase and refund still pass in [the main run](browser.json).
4. **Transfers.** The [matinee tickets](card-wallet.png) have no Transfer button. For an eligible ticket I checked the action before the cutoff, then [at the exact cutoff](deadline.png) after refresh. MCP rejected the same attempt with `transfer_closed`. [An open invitation](05-transfer-pending.png) cannot start a second transfer.
5. **Event photo.** The [desktop](02-seat-map.png) and [mobile](11-mobile-seats.png) headers reuse the event card photo. Fresh candidate captures against the existing signed-out references scored 0.6681 for discovery and 0.7004 for the seat map. [Layout report and exclusions](../../../../apps/seatline/evidence/layout/README.md).
6. **Status.** [January 10, 2025](past-event.png) is marked as past. After the venue changes, [My tickets](entry-paused.png) and [View ticket](entry-detail.png) both show paused entry.

## Reproduction

Run from the PR root with the [App prerequisites](../../../../apps/seatline/README.md), Node 22.22.0, Playwright 1.56.1 and Chrome 159. The [public verifier](public.json) and [browser report](browser.json) identify the same App package. All 61 public checks, [41 tests](tests.tap), [20 main browser checks](browser.json), the [matinee workflow](../../../../apps/seatline/tests/browser-matinee.cjs) and [seven connected checks](connected.json) passed.

```sh
mkdir -p .artifacts/final45
node runtime/cli.cjs verify --app apps/seatline --output .artifacts/final45/public.json
cd apps/seatline
export SEATLINE_ARTIFACT_DIR=../../.artifacts/final45
export PLAYWRIGHT_CHANNEL=chrome
node --test tests/business.test.cjs tests/runtime.test.cjs tests/matinee*.test.cjs
node examples/run-connected.cjs
node tests/browser.cjs
node tests/browser-matinee.cjs
```

The connected run used local Mail and Calendar Apps. No external messages, payments or admissions took place. The layout scores cover two public views. I did not recheck every source URL or resolve the conflicting December 20 Chicago performance times. The registration and evidence outside the App still need Infra review.
