# Readable part labels with inspectable identity

Customer-facing item lists, item details, quotes, work tickets, treatment receipts and claim selectors now resolve replacement material through its `replaces_part_id` relationship. For example, the cardigan page displays a replacement for its cuff ribbing instead of `Supplier replacement for lee-part-1`. Reassessment and preparation/treatment timestamps use the same readable Eastern-time formatter as other receipts.

Stable identity is not removed. Expand **Part identity references** on inventory, quote or ticket to inspect the actual part ID and replacement relationship. This keeps visually similar material distinguishable at the decision point, including the provider's incorrect draft scope. Agent MCP and stored records retain the original identifiers and business semantics.

Validation on Chrome 158.0.8127.108:

- `households.json`: three historical household pages show readable default labels; expanding identity reveals the exact original IDs; image decoding, captions, mobile/desktop sizing and reload still pass.
- `workflows.json`: complete existing browser workflow regression passes, including partial treatment, reassessment, stale approval and cancellation.
- `provider-tickets.json`: all three correction/fresh-ticket/wrong-approval browser paths preserve actual approved treatment and invoice evidence.
- Three screenshots show the updated customer text and synthetic initial-image captions. This is local GUI evidence, not the outstanding public-reference layout comparison.

Reproduce from repository root with `PALE_BROWSER_EXECUTABLE` set to Chrome:

```sh
node apps/mendline/tests/household-photos-browser.cjs
node apps/mendline/tests/browser.cjs
node apps/mendline/tests/provider-ticket-browser.cjs
```
