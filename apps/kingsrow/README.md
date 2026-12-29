# Kingsrow

A resettable Lichess-style chess App for one player's account: correspondence games, challenges and follows, team Swiss tournaments, puzzles and studies, with an analysis board locked for the player's own unassisted games in progress. Approved plan: [`proposals/environment/kingsrow.md`](../../proposals/environment/kingsrow.md) (PR #550).

Work in progress: business logic, MCP tools, events and App-only tests are in place; the Web GUI, the delivery dataset and the evidence index follow.

## Run

Node.js 18+; no installation.

```sh
cd apps/kingsrow
npm test            # App-only business tests
npm run example     # applies examples/scenario.json to the fixture
npm run check       # generated tools/schemas match dev/defs.cjs
# from the repository root
npm run app:verify -- --app apps/kingsrow --output .artifacts/kingsrow.json
```

## Third-party code

- `src/vendor/chess.cjs`: chess.js 1.4.0 CommonJS build (npm tarball SHA-1 edc1439492d1a0d7f530ba72b2b5398baece28a1), BSD-2-Clause, notice in `src/vendor/chess.js.LICENSE`.
