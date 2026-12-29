# Seatline · December 24 review

I set the clock to December 5, 2026 at 02:30 Pacific and moved the Hong Kong show to December 12 at 20:00 local time. I then changed the venue. The December 4 refund cutoff had passed. Both [Activity notices](closed-notices.png) say “Refunds are currently closed.” A [second MCP client](closed.json) read both notices and got `refund_closed` for ticket A11.

1. **Refund deadline.** The [browser test](../../../../apps/seatline/tests/browser.cjs#L193-L215) also checks that A11 has no Refund button. The [policy tests](../../../../apps/seatline/tests/business.test.cjs#L73-L100) cover one second before the cutoff, equality, the reviewer's time, an explicit extension and a disabled policy. The [Mail test](../../../../apps/seatline/tests/matinee-mail.test.cjs) reads a venue change at the exact cutoff from the receiving mailbox.
2. **Avatar.** The same [local person icon](../../../../apps/seatline/gui/public/avatar.svg) appears in the [desktop header](vienna-wallet.png) and the [phone header](card-wallet.png). The adjacent name identifies the account on desktop.
3. **Order photos.** [Chicago and Hong Kong](closed-wallet.png) use their respective event photos. The [390 px test](../../../../apps/seatline/tests/browser-matinee.cjs#L41-L78) decodes every order image, compares the new order with its listing and checks horizontal overflow. The two theatre orders use the same stage curtain as their event pages.

## Reproduction

From the PR root, with the [Seatline prerequisites](../../../../apps/seatline/README.md), Node 22.22.0, Playwright 1.56.1 and Chrome 159:

```sh
mkdir -p .artifacts/dec27
node runtime/cli.cjs verify --app apps/seatline --output .artifacts/dec27/public.json
cd apps/seatline
export SEATLINE_ARTIFACT_DIR=../../.artifacts/dec27
export PLAYWRIGHT_CHANNEL=chrome
node --test tests/business.test.cjs tests/runtime.test.cjs tests/matinee*.test.cjs
node examples/run-connected.cjs
node tests/browser.cjs
node tests/browser-matinee.cjs
```

[61 public checks](public.json), [42 tests](tests.tap), [21 browser checks](report.json), the [mobile matinee flow](readback.json) and [seven connected checks](connected.json) passed. The verifier and desktop report record the same App package hash. The [fresh layout comparison](../../../../apps/seatline/evidence/layout/README.md) covers discovery and seat selection against existing signed-out references. The wallet screenshots show local behavior only.

[Previous evidence](../followup/README.md) covers the six earlier points. The registration and evidence outside the App still need Infra review. I did not re-audit source URLs, settle the conflicting Chicago performance times or run the history and postponed fixtures in a browser.
