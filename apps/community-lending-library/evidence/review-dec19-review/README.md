# PALE #50 local review handoff

Base: `8d564817d16100907b5475fd6b28ce8f48a0b777`. The review changes apply to that base. See [test outputs and mobile screenshots](PALE-50-evidence.zip).

1. Checkout, return and cancellation now return the same receipt projection as Activity, including catalog item, copy, accession, and lifecycle fields, without exposing another member’s state.
2. Hold preview does not claim there is a pending checkout when there is none. The item screen labels the current viewer's active hold and expiry rather than generically describing it.
3. The current viewer's overdue loan is explicit in item detail, catalog and loans, including when another copy of the item is available. Other viewers do not see a personal due field.
4. Current loans and Activity use focusable, contained, horizontally scrollable tables at 390 CSS pixels. Dates wrap at ordinary word boundaries and app/document width stays within the viewport.
5. Two mismatched photographs were replaced by correctly depicted, attributed and hashed representative photographs:
   - [Foldable table easel in Tuntorp 1.jpg](https://commons.wikimedia.org/wiki/File:Foldable_table_easel_in_Tuntorp_1.jpg), W.carter, CC BY 4.0.
   - [Kubb.jpg](https://commons.wikimedia.org/wiki/File:Kubb.jpg), Kiker99, CC BY-SA 3.0.
   Both were resized and re-encoded as JPEG; the filed assets and license links are in both JSON credit manifests and the accessible in-app credits page.

Validation on Linux, Node 24.24.0, Chrome 156.0.8078.79, and documented PALE runtime pin `ee1be4bf7f991443a531f49180a6b27f900ba746`. See complete official verifier JSON, official host check, browser test logs, and 390px frames. The suite does not substitute for reviewer acceptance or a rerun on the eventual remote head.
