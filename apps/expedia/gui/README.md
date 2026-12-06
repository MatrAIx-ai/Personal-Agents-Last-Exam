# Expedia reference GUI (declared, not yet transported)

This directory contains the reference client of the standalone Expedia
mirror Space (React + Vite + TypeScript, `src/App.tsx` and friends),
which implements the same business rules as the Core operations in
`../src/`: search over the real snapshot, the three rate plans,
DC hotel tax, cancel preview = applied refund, changes with difference
settlement, and OneKeyCash earn/clawback. One visual caveat, stated
plainly: the reference client's photographs show the standalone
mirror's sixteen generated properties, while this package's bookable
dataset is the five real crawled anchor properties; the photos are
reference-client dressing, not dataset content.

Status: **declared only**. `contribution/gui.json` declares this
surface with status `declared` and the App does not claim a live GUI. The
client is not wired to the public runtime: it still uses the standalone
Space's per-page server actions, while `contribution/gui.json` names the
`pale.mcp_bridge` adapter used by the repository's reviewer bridge. Open
question for maintainers: how should an App's GUI talk to Core (the
standalone Space used per-page server actions over its own SQLite
state), and how is per-surface state seeded from the task seed?
