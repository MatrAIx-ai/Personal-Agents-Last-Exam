# Evidence index (stages 1 to 3)

Verified on 2026-12-28 in the PR checkout (Node v22), commands from the repository root:

| Command | Result |
| --- | --- |
| `node --test apps/product-safety-board/tests/*.test.cjs` | 40 tests, 40 pass, 0 fail (30 business incl. 12 matching and 6 notification cases, 10 oracle) |
| `npm run app:verify -- --app apps/product-safety-board --with examples/apps/mail` | `passed: true`, 73 checks passed; stages business passed, event-example passed |
| `npm run app:verify -- --app apps/product-safety-board` | `passed: true`, 73 checks passed |
| `node apps/product-safety-board/examples/mail-integration/run.cjs` | `PASS: Product Safety Board -> Messaging -> Mail, 5 cases.` Full output: `mail-integration.txt` |
| `node apps/product-safety-board/scripts/build-contracts.cjs --check` | Contracts are up to date. |
| `node apps/product-safety-board/scripts/coverage.cjs` | 996 records; OK: coverage.json matches records |

## Mail demonstrations (real Mail App 1.3.0, `examples/apps/mail`)

Each case reports the initiating action, the Messaging receipt, the outcome recorded in App state and the
record actually stored in Maya's Mail inbox (`mail.search`, `mail.get`):

1. **recall_alert**: `psb.recall.publish psb-rcl-27116` on seed hh-01. The AnkerWork speaker becomes an exact
   match; alert `al-0001` committed; receipt `committed`; copy recorded `delivered`; Mail subject "Recall alert:
   a product in My Products is recalled".
2. **remedy_claim**: the agent calls `claims.create` and `claims.submit` over Agent MCP. Receipt `committed`,
   copy `delivered`, Mail subject "Remedy claim clm-0001 is submitted". A draft on another exact match sends
   nothing. A claim on a confirmed mismatch is refused with `match_not_exact`.
3. **duplicates**: the same publish event_id again is a Core duplicate (still 1 alert, 2 copies), and
   republishing a delivered copy is a Messaging duplicate. The inbox is unchanged.
4. **missing recipient**: the consumer's person has no Mail account. The receipt is `rejected` with code
   `recipient_unavailable`. The alert and the published recall stay committed, the copy is recorded
   `delivery_failed` with the code, and the inbox is unchanged.
5. **not granted**: the receipt is `rejected` with code `recipient_not_authorized`; otherwise the same as case 4.

Not yet verified (later stages): recall update, remedy change and claim status events, with their Mail
copies; the Web Host GUI and Playwright browser test; the layout comparison report (`layout/`).
