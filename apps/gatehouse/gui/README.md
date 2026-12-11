# Gatehouse Web App

The business page is served by the public Web Host and connects to the same
Agent-authorized Gatehouse tools and persisted state as MCP. No browser route
exposes Infra seed, event, reset or snapshot operations.

From the repository root:

```sh
node runtime/web/server.cjs --app gatehouse --run web-demo --profile sandbox
```

The interface includes account overview, sign-in activity with date filters,
session review, forwarding-rule create/update/remove, connected-app grant
review and recovery summaries. Revoke/remove actions require confirmation in
the operation dialog. All pages are local synthetic workflows; this Host does
not implement production identity-provider authentication.
