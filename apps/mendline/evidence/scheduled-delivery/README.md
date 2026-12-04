# Conditional scheduled delivery

A real four-session Quilt replay against its old b8bf449 dependency booked
December 13 but still received the fixed December 10 boundary event and 14 state
points. The original receipt event records a host observation; it did not make a
scheduled event conditional on the customer's booked window. The Task needs that
condition to avoid creating a premature receipt.

`carrier.deliver.payload.require_booked_window` is now an optional boolean.
With true, a new receipt commits only if the event timestamp is within the
current booking's start/end (inclusive). Otherwise it returns `invalid_state`
before changing delivery, custody or original-part states. Omitting it or using
false still represents an actual host-observed receipt; real delays or unexpected
early arrivals must remain expressible. Existing idempotent receipts retain their
original timestamp when a later duplicate arrives, including outside the window.
Carrier collection is not restricted to the delivery window.

This is an explicit Infra scheduling assertion, not an Agent tool or an inferred
preference. Existing receipt semantics and fixture history stay unchanged.
The consuming Task must opt into the condition in its prewritten delivery event
and pin this implementation. Merely changing the App PR does not fix Quilt's
frozen b8bf449 source; its qualification remains blocked until that migration and
fresh negative/reference replays are complete.

## Evidence

- `mcp.json`: four independent actual public-MCP runs cover early, late, exact
  start and exact end delivery. Rejected scheduled events retain exact business
  data and version; Agent readback remains collected with no delivery timestamp.
  Separate observed receipts, later duplicates and loaded baseline reset pass.
- `unit-tests.txt`: 90 App tests pass, including timing boundaries, unchanged
  rejected state and preserved duplicate receipts.
- `core.json`: the full App verifier passes with the extended event schema.

```sh
node apps/mendline/tests/scheduled-delivery.cjs
node --test apps/mendline/tests/*.test.cjs
node runtime/cli.cjs verify --app apps/mendline
```

No model invocation, general carrier scheduler, automatic late-event rescheduling,
new GUI comparison or final acceptance is claimed.
