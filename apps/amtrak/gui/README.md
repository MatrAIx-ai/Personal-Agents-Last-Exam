# Amtrak GUI — declared, reference source only

`contribution/gui.json` declares this surface with status **declared**. The
React client under this directory is the exact UI of the verified standalone
Amtrak package (search → fare selection → passenger details → simulated
payment → confirmation → My Trips → cancel with refund preview → change),
carried over as reference source so reviewers can inspect the implemented
workflows. It is **not** wired to the public runtime: the standalone client
talks to a Hatch Space action transport (`src/api.ts`), and the repo's GUI
contract expects the reviewer-bridge / `pale.mcp_bridge` shape used by the
reference Apps. Re-pointing the client's data calls to that transport, and
whether the React build or a bridge-shaped renderer is the accepted shape,
is the open GUI question flagged for maintainer confirmation in the proposal
review — it is intentionally not guessed here.

Two asset notes: the photos in `src/assets/` are the same downscaled JPEG
renditions as the package `assets/` directory (see `../assets/README.md`);
the standalone originals `deal-group.webp` and `deal-observation.webp` were
WebP, so their imports in `App.tsx` still name `.webp` files and need the
extension updated when the client is re-pointed.

Everything the GUI demonstrates is independently executable through the
App's MCP tools and covered by `tests/business.test.cjs` and
`examples/run.cjs`; no business behavior exists only in the UI.
