# Customer GUI

Launched by the public Web Host using `contribution/gui.json`. Customer workflows are menu selection, private gathering/candidate editing, quote comparison and confirmation, order list/detail, amendments, cancellation and notices. `gui/src/app.js` owns the UI and styles; the shared runtime is unchanged.

All calls go through the fixed Agent MCP bridge. The GUI has no Infra routes or hidden merchant controls. All untrusted text uses DOM text nodes. Page refresh retrieves persisted App state. The implementation has browser workflow checks; original-product comparisons and layout scoring are still pending.
