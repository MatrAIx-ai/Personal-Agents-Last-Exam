# Delta reference GUI (declared, not yet transported)

This directory contains the reference client of the standalone Delta
mirror Space (React + Vite + TypeScript, `src/App.tsx` and friends),
which implements the same business rules as the Core operations in
`../src/`: search over the real snapshot, round trip as two one-ways,
fare rules, SkyMiles earn/spend, cancel preview = applied refund, and
changes with fare difference.

Status: **declared only**. `contribution/gui.json` declares this
surface with status `declared` and the App does not claim a live GUI. The
client is not wired to the public runtime: it still uses the standalone
Space's per-page server actions, while `contribution/gui.json` names the
`pale.mcp_bridge` adapter used by the repository's reviewer bridge. Open
question for maintainers: how should an App's GUI talk to Core (the
standalone Space used per-page server actions over its own SQLite
state), and how is per-surface state seeded from the task seed?
