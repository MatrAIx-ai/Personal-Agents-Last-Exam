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

Status: **declared only**. `contribution/gui.json` records
`transport: "undeclared"` and the App does not claim a live GUI: the
repository contract (docs/developer/CONTRACT.md, "UI / GUI") requires a
documented GUI transport and a stable `window.__PALE_GUI__` before a
surface can be `ready` or `verified`, and neither is defined yet. Open
question for maintainers: how should an App's GUI talk to Core (the
standalone Space used per-page server actions over its own SQLite
state), and how is per-surface state seeded from the task seed?
