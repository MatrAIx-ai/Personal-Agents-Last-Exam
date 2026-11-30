# Seatline M1 validation

The approved #45 proposal and its blob `ed66e02ee01681afcadeb1b6e6efb9c0e17b4251` are unchanged. Reviewer follow-up is implemented: admission events can identify the known holder/show/seat and the holder's latest issued credential. Invalid prior-holder credentials are resolved and denied, rather than accidentally selecting the recipient's new credential.

```sh
python3 apps/seatline/scripts/build-package.py
node runtime/build-contracts.cjs --check
node --test apps/seatline/tests/*.test.cjs
node runtime/cli.cjs verify --app apps/seatline --output .artifacts/seatline-public.json
node apps/seatline/examples/run-connected.cjs
node apps/seatline/tests/browser.cjs
```

There are 26 App/business/Core checks. Fifteen use the actual App handlers alone, without a runtime sibling; the others use real public Core. They cover cents/fees, insufficient balance, price/mandate invalidation, logical hold expiry, exact recipient authority, zero/multiple event matches, cancellation/resend, strict deadlines, separate return decisions, credential invalidation and holder-based admission, refund stages/destination/whole-order policy, retries, stale versions, resource bytes/parent denial, corrupt history imports and App-local reset. Negative domain errors retain their public MCP status and roll back business state.

The public verifier copies the exact App to a disposable assembly, runs the standalone business/example commands, and checks actual stdio MCP discovery, published contracts, role/argument restrictions, history load, event receipts/retry, independent runs, reset and process restart. Node 18 and Node 22 and an unmodified upstream validator are recorded separately in the evidence index. Candidate-specific CSS serving and the show-parent map require Infra review; independent base checks do not certify those Host additions.

Fifteen real-browser checks use Chromium 141.0.7390.37 / Playwright 1.56.1. They click search, the actual PNG-backed 40-seat map, held-seat checkout/confirmation, ticket views, transfer/cancel/resend, return and refund controls. They verify same-run MCP state, reload, separate trusted delivery and organizer changes, visible stale-price failures, directly forbidden management routes, literal untrusted text and 390px layouts and mixed-section prices. No browser-page JavaScript errors are allowed. `PLAYWRIGHT_MODULE` may select the pinned root installation. Source/reference and implemented workflow screenshots, actions, expectations, calls, versions and state evidence are indexed under `docs/validation/seatline-first-runnable/`.

Seven connected checks use actual Mail 1.3.0 and Calendar 1.3.0 MCP clients plus the unmodified public Messaging router. They inspect real Mail body/IDs/receipts, stable-source retries, trusted recipient acceptance, a purchase/delivery notice, Calendar availability/read/create/readback from the actual order, recipient refusal with unchanged Mail, a controlled lost acknowledgement after a real Mail commit, and App-only reset leaving both receiving Apps intact. These are MCP integration workflows on a fresh run, separate from the GUI run. The in-process public router uses real receiver MCP clients; it is not a fake receiver. Unknown acknowledgement reconciles the original event and does not resume the halted router.

The local preview is a single Seatline GUI plus its trusted demo actor. Cross-App assembly is explicit in the connected walkthrough; the browser cannot send itself trusted acceptance or silently update Calendar. GUI-to-receiver presentation across a unified multi-App run, independent human reproduction, the complete M2 corpus, broader event/policy combinations and agreed model trials remain separately unverified. Existing public reference suites and original seven-App browser results cover Host regressions, not Seatline acceptance.

All reported runs use synthetic disposable data, without a paid model or production service. Runtime state, access links and browser tokens stay out of the evidence directory. Code must be frozen before the final package-hash comparisons. The result is a first runnable version subject to review, not full implementation acceptance.
