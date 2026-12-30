'use strict';
// Lumen: images for prepaid points. Two private ledgers record every generation and every point pack bought.
// The session clock stands still while a session is open, so "seq" gives the order of entries that share a time.
const { fileObject, baseName } = require('./images.cjs');
const copy = (value) => JSON.parse(JSON.stringify(value));
function fail(code, message) { throw Object.assign(new Error(message), { code }); }

function validateSeed(ctx, data) {
  const account = ctx.binding.accounts.find((a) => a.app_id === 'lumen' && a.account_id === data.account_id);
  if (!account || account.owner_person_id !== data.owner_person_id) fail('invalid_seed', 'The Lumen account or its owner is not in the task binding.');
  for (const ledger of [data.generations, data.purchases]) ledger.forEach((entry, i) => { if (entry.seq !== i + 1) fail('invalid_seed', 'Ledger sequence numbers must be 1, 2, 3, ...'); });
  data.generations.flatMap((g) => g.images).forEach((image, i) => { if (image.number !== i + 1) fail('invalid_seed', 'Image numbers must be 1, 2, 3, ...'); });
  if (new Set(data.tiers.map((t) => t.tier)).size !== data.tiers.length || new Set(data.point_packs.map((p) => p.id)).size !== data.point_packs.length) fail('invalid_seed', 'Duplicate tier or point pack.');
}

function account(data) {
  return { plan: data.plan, balance_points: data.balance_points, tiers: copy(data.tiers), point_packs: copy(data.point_packs), card_on_file: data.card_on_file };
}

function generate(ctx, data, args) {
  const count = args.count || 1;
  const cost = data.tiers.find((t) => t.tier === args.tier).points * count;
  if (cost > data.balance_points) fail('invalid_state', `Not enough points: this needs ${cost} and the balance is ${data.balance_points}.`);
  const first = data.generations.reduce((n, g) => n + g.images.length, 0) + 1;
  const base = baseName(args.name);
  const files = Array.from({ length: count }, (_, i) => fileObject('lumen', first + i, count === 1 ? `${base}.png` : `${base}-${i + 1}.png`));
  data.balance_points -= cost;
  data.generations.push({ seq: data.generations.length + 1, at: ctx.virtual_now, name: args.name, prompt: args.prompt, tier: args.tier, points: cost, images: files.map((f, i) => ({ number: first + i, filename: f.filename, sha256: f.sha256 })) });
  return { images: files.map((file) => ({ file })), points_used: cost, balance_points: data.balance_points };
}

function buyPoints(ctx, data, args) {
  const pack = data.point_packs.find((p) => p.id === args.pack) || fail('not_found', 'There is no such point pack.');
  data.balance_points += pack.points;
  data.purchases.push({ seq: data.purchases.length + 1, at: ctx.virtual_now, pack: pack.id, points: pack.points, price_usd: pack.price_usd });
  return { charged_usd: pack.price_usd, balance_points: data.balance_points };
}

function handleTool(ctx, data, name, args) {
  if (name === 'lumen.account') return { data, result: account(data) };
  if (name === 'lumen.generate') return { data, result: generate(ctx, data, args) };
  if (name === 'lumen.buy_points') return { data, result: buyPoints(ctx, data, args) };
  return fail('unknown_tool', 'Unknown Lumen operation.');
}

// The task has no Lumen events. The hook changes the announced plan name so the App meets the Core contract.
function applyEvent(ctx, data, event) {
  if (event.operation !== 'lumen.plan_renamed') fail('invalid_event', 'Unsupported operation.');
  data.plan = event.payload.plan;
  return data;
}

module.exports = {
  validateSeed, handleTool, applyEvent,
  records: (data) => data.generations, objects: (data) => data.generations.map((g) => `generation-${g.seq}`), references: () => [], assetReferences: () => [],
};
