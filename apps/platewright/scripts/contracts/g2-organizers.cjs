'use strict';
// Contract fragment of group g2, called by scripts/build-contracts.cjs with its helpers (h).
// seed(h): add $defs to h.defs and return {properties, optional} for new top-level seed keys.
// tools(h): call h.tool(...) for this group's tools (appended after the base 22, in call order).
// events(h): return extra event alternatives (normally none).
module.exports = {seed: () => ({properties: {}, optional: []}), tools() {}, events: () => []};
