# Delta reference GUI (declared, not yet transported)

This directory contains the reference client of the standalone Delta
mirror Space (React + Vite + TypeScript, `src/App.tsx` and friends),
which implements the same business rules as the Core operations in
`../src/`: search over the real snapshot, round trip as two one-ways,
fare rules, SkyMiles earn/spend, cancel preview = applied refund, and
changes with fare difference.

Status: **declared only**. `contribution/gui.json` records
`transport: "undeclared"` and the App does not claim a live GUI: the
repository contract (docs/developer/CONTRACT.md, "UI / GUI") requires a
documented GUI transport and a stable `window.__PALE_GUI__` before a
surface can be `ready` or `verified`, and neither is defined yet. Open
question for maintainers: how should an App's GUI talk to Core (the
standalone Space used per-page server actions over its own SQLite
state), and how is per-surface state seeded from the task seed?
