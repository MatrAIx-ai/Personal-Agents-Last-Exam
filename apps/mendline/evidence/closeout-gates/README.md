# Explain why a repair cannot close

The historical unresolved-material screenshot showed an enabled Close repair
button even though the business service would reject it. Completed/cancelled
repairs now disable that control until delivery, recorded settlement, claim
closure and required original-material return are satisfied. The page lists the
actual missing prerequisites and associates the explanation with the button.
The existing service remains authoritative; no mutation gate was relaxed.

The full real-Chrome replay passes 23 checks. It verifies a reopened claim keeps
closure disabled, a promised refund keeps it disabled, settled recovery/refund
permits closure, and a cancelled textile never handed over still closes directly
without a fabricated return. The first revised test accidentally expected a
claim explanation at the refund-pending step. The expectation was corrected to
settlement, and the separate reopened-claim step now checks the claim explanation.

The inspected current historical screenshot is in
`../layout/shots-app/closeout_correction-b7c010a06c72b7f88a0763de6ccb32b4c98e748cc5fed40abb3a44fad8c287c6.jpg`.
It shows the actual unresolved tote case and both remaining prerequisites.
It is a historical state, not a new successful case-resolution run.

```sh
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
```
