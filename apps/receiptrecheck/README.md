# ReceiptRecheck

A shopper buys two 150 g yogurt tubs with a 75¢ reward on each. Only 75¢ arrives. Open **Earnings**, select the December 5 Walmart purchase for $8.31 and inspect the first line. The shopper can claim the missing unit, answer a request for evidence and follow the credit through to settlement.

## Example

From the repository root with Node.js 18 or later, start the public PALE Web Host.

```sh
node runtime/web/server.cjs --app receiptrecheck --registry apps/receiptrecheck/registry.json --profile sandbox --run groceries
```

Open the local access link printed by the host. The same run keeps its state across restarts. Pick a fresh run ID to start the sample again. The `scenario` profile gives the shopper read-only access. No external credentials or network service are needed for the App.

| Page | Try it | Expected result |
| --- | --- | --- |
| Offers | Filter to Walmart, search for hummus, add the 50¢ offer and open Your list. | The saved offer appears on the same account in MCP. Removing it affects future submissions. |
| Receipts | Open the cropped September 8 Walmart photo. Choose **Use clearer photo**, enlarge it, preview the match and confirm. | The $29.02 receipt enters processing. The submitted row links to the purchase. A duplicate MCP submission is rejected. |
| Earnings | Compare the two yogurt sizes on December 4 with the missing unit on December 5. | Processing hides the shortfall. The 100 g tub is excluded. The second 150 g tub qualifies for 75¢. |
| Claims | Preview and file a correction. Open it again, withdraw it or follow the separate review and payment events. | Approval reserves the units. Only an authorized posting changes the balance. See the [partial payment](evidence/screens/27-partial-paid.jpg) for a one-of-two decision. |

Merchant actions are controlled by Infra. The [browser replay](tests/browser.cjs) drives a second real MCP connection to request evidence, approve one unit and post the credit. Its screenshots show the state after each action. A seeded parser supplies the legible lines, tax and residual amount on each photo. The App handles the simulated rewards account only.

## Reproduce the checks

Run from the repository root. The first five commands use only Node. The browser test uses the repository's pinned Playwright development dependency and a local Chromium installation.

```sh
node --test apps/receiptrecheck/tests/business.test.cjs
node runtime/cli.cjs verify --app apps/receiptrecheck
node apps/receiptrecheck/tests/mcp.cjs
node apps/receiptrecheck/tests/history.cjs
node apps/receiptrecheck/evidence/data/coverage.cjs
npm ci
npx playwright install chromium
node apps/receiptrecheck/tests/browser.cjs
```

Set `RECEIPT_BROWSER` to a locally installed Chrome executable to use it instead of bundled Chromium. Add `--write-report` to the MCP, history or browser command to regenerate its evidence. The package-local [registry](registry.json) binds only ReceiptRecheck. External test harnesses can set `PALE_RUNTIME_ROOT` to a compatible public runtime directory.

## Operations and state

The [tool catalog](tools.json) gives input contracts for all ten operations. The Agent reads an overview, opens a protected capture, previews submissions, reconciles purchases and previews claims. Writes require the observed `expected_version` and a retry-stable `request_id`. Core serializes concurrent requests. The Web Host uses the same tools and state. The [event schema](schemas/events.schema.json) covers receipt processing, evidence requests, decisions and postings. The [example](examples/run.cjs) processes a waiting receipt.

The default demo has eight small test cases and seven examples from one shopper. To use the 24-month evaluation data, call [loadHistory](examples/history.cjs) with an Infra client on a fresh run and a shopper ID from `shopper-1` through `shopper-4`. Each import binds one shopper and sets a clock at the end of the history window. The history test demonstrates loading, retrieval and reset across all four runs. A reset restores the run's loaded baseline in a new epoch.

The imported catalog selects the 36 promotions active on December 31, 2026 from the [offer calendar](src/offer-calendar.cjs). Each completed purchase keeps its original terms. Run `node apps/receiptrecheck/tests/browser.cjs --year-end-only` to compare the catalog and the December 31 yogurt credit through the GUI and MCP.

## Evidence and sources

See the [validation index](evidence/README.md), [dataset and licenses](evidence/data/README.md) and [per-photo credits](evidence/data/photos.json). The App code and fictional records use MIT. Individual photographs retain their source licenses. The proposed [capture mapping](../../runtime/registrations/receiptrecheck.json) requires Infra review. The unregistered runtime denies image reads and image-dependent submissions, while the text-based earnings and existing cases remain available.
