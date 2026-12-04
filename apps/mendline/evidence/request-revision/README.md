# Revising saved quote conditions

Previously the customer could update a request's prose but could not revise its
saved price, part or removed-material filters through the GUI. The update form
now includes an explicit “Change saved quote conditions” control. It starts off,
so ordinary text edits preserve the existing conditions. Enabling it exposes
prefilled values and explains how to remove each filter. Any existing method
filter remains unchanged and is disclosed when present.

Saving uses the existing public `intake.update` operation. The form explains
before submission that earlier offers become superseded and existing work
approval is cleared. A new offer and separate ticket approval are still required.
The control is absent during production and after completion/cancellation;
after-start scope changes continue to use the existing reassessment workflow.
No business handler, price, dataset, authorization rule or dependency pin changed.

## Actual browser evidence

`browser.json` records seven checks in Chrome 158.0.8127.108, with independent
Infra snapshots. The newly covered sequence starts with an approved ticket,
changes its budget to $1, verifies its approval is cleared and old offers are no
longer actionable, then observes unmatched-alternative and production rejections
with unchanged state. After reload, the customer revises the budget to $85 and
material condition to hold, obtains matching offers and separately accepts and
approves the new scope. Explicitly clearing all three editable filters removes
them and invalidates consent again. Existing assessment-only and brief-only edit
checks remain passing.

`workflows.json` records 23 passing broader browser regression checks, including
revision conflicts, custody/payment/cases, reopening, expiry and reassessment.
This regression preceded only a checkbox-label alignment CSS correction; the
seven-check intake suite and screenshots were rerun on the final CSS.

The 390- and 1440-pixel screenshots were visually inspected. Controls remain
readable without horizontal overflow, and the checkbox stays adjacent to its
label. These are local functional UI evidence, not public-reference layout pairs
or independent acceptance.

```sh
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/intake-browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
```
