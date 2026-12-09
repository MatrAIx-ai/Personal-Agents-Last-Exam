# Hertz reference GUI (declared, not yet transported)

This directory contains the reference client of the standalone Hertz
mirror Space (React + Vite + TypeScript, `src/App.tsx` and friends),
which implements the same business rules as the Core operations in
`../src/`: search, Pay Now / Pay Later quotes with itemized breakdowns,
booking, manage/modify/cancel flows, and Gold Plus points. One
adaptation was made while carrying it over: the four WebP photographs
were re-encoded as JPEG renditions (the local bundle profile admits
JPEG/PNG only) and the corresponding imports in `src/App.tsx` were
re-pointed from `.webp` to `.jpg`; nothing else was changed.

Status: **declared only**. `contribution/gui.json` declares this
surface with status `declared` and the App does not claim a live GUI. The
client is not wired to the public runtime: it still uses the standalone
Space's per-page server actions, while `contribution/gui.json` names the
`pale.mcp_bridge` adapter used by the repository's reviewer bridge. Open
question for maintainers: how should an App's GUI talk to Core (the
standalone Space used per-page server actions over its own SQLite
state), and how is per-surface state seeded from the task seed?

Note the reference client still shows the standalone mirror's full
catalog (5 locations, 14 classes, generated prices); the Core
operations in this package deliberately ship only the real crawled
WASX10 snapshot (1 location, 11 classes). The GUI is reference material
for the transport discussion, not the v1 data surface.
