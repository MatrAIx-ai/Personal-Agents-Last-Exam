'use strict';
// Stable App entrypoint for the host. All business behavior lives under src/.
const { validateSeed, records, objects, references } = require('./src/model.cjs');
const { handleTool } = require('./src/operations.cjs');
const { applyEvent } = require('./src/events.cjs');
// The photographs a publisher printed with a revision are package assets (contribution/assets.catalog.json),
// each bound to its item. Core lets the agent read one as an MCP resource only while the item exists and
// a revision of it names the photograph in its media, under the same rules as belltower.items.get.
function assetReferences(data) {
  const out = [], seen = new Set();
  for (const item of data.items) for (const r of item.revisions) for (const m of r.media || []) {
    const key = item.id + '\n' + m.asset_id;
    if (!seen.has(key)) { seen.add(key); out.push({ object_type: 'item', object_id: item.id, asset_id: m.asset_id }); }
  }
  return out;
}
module.exports = { validateSeed, records, objects, references, assetReferences, handleTool, applyEvent };
