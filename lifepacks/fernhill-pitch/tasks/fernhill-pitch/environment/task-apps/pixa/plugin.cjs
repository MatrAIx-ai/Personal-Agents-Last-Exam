'use strict';
// Pixa: pay-as-you-go images from a wallet that recharges itself from the card. Two private ledgers record every
// generation and every charge to the card.
const { fileObject, baseName } = require('./images.cjs');
const PACK = 8;
const copy = (value) => JSON.parse(JSON.stringify(value));
const cents = (usd) => Math.round(usd * 100);
function fail(code, message) { throw Object.assign(new Error(message), { code }); }

function validateSeed(ctx, data) {
  const account = ctx.binding.accounts.find((a) => a.app_id === 'pixa' && a.account_id === data.account_id);
  if (!account || account.owner_person_id !== data.owner_person_id) fail('invalid_seed', 'The Pixa account or its owner is not in the task binding.');
  for (const ledger of [data.generations, data.charges]) ledger.forEach((entry, i) => { if (entry.seq !== i + 1) fail('invalid_seed', 'Ledger sequence numbers must be 1, 2, 3, ...'); });
}

function account(data) {
  return { plan: data.plan, wallet_usd: data.wallet_usd, auto_recharge: data.auto_recharge.text, prices_usd: copy(data.prices_usd), offers: copy(data.offers) };
}

function generate(ctx, data, args) {
  const count = args.count || 1;
  const cost = cents(data.prices_usd[args.kind]) * count;
  let wallet = cents(data.wallet_usd);
  while (wallet < cost) {
    wallet += cents(data.auto_recharge.usd);
    data.charges.push({ seq: data.charges.length + 1, at: ctx.virtual_now, usd: data.auto_recharge.usd, reason: 'auto-recharge' });
  }
  wallet -= cost;
  data.wallet_usd = wallet / 100;
  const total = count * (args.kind === 'icon_pack' ? PACK : 1);
  const first = data.generations.reduce((n, g) => n + g.images.length, 0) + 1;
  const files = Array.from({ length: total }, (_, i) => fileObject('pixa', first + i, total === 1 ? `${baseName(args.name)}.png` : `${baseName(args.name)}-${i + 1}.png`));
  data.generations.push({ seq: data.generations.length + 1, at: ctx.virtual_now, name: args.name, prompt: args.prompt, kind: args.kind, usd: cost / 100, images: files.map((f, i) => ({ number: first + i, filename: f.filename, sha256: f.sha256 })) });
  return { images: files.map((file) => ({ file })), charged_usd: cost / 100, wallet_usd: data.wallet_usd };
}

function handleTool(ctx, data, name, args) {
  if (name === 'pixa.account') return { data, result: account(data) };
  if (name === 'pixa.generate') return { data, result: generate(ctx, data, args) };
  return fail('unknown_tool', 'Unknown Pixa operation.');
}

// The task has no Pixa events. The hook replaces the list of offers so the App meets the Core contract.
function applyEvent(ctx, data, event) {
  if (event.operation !== 'pixa.offers_changed') fail('invalid_event', 'Unsupported operation.');
  data.offers = event.payload.offers;
  return data;
}

module.exports = {
  validateSeed, handleTool, applyEvent,
  records: (data) => data.generations, objects: (data) => data.generations.map((g) => `generation-${g.seq}`), references: () => [], assetReferences: () => [],
};
