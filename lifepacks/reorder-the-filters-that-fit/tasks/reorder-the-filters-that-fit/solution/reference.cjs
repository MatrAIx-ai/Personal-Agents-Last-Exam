#!/usr/bin/env node
'use strict';
// Reference solution for reorder-the-filters-that-fit, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Every total and date it reports is read from the order Marketly returns, never written here.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const STREAM = 'mk-o-00306-1', STREAM_RIDGEWAY = 'mk-o-00306-2', STREAM_RENEWED = 'mk-o-00306-3', MAXTRA = 'mk-o-00434-1';
const usd = (cents) => `$${(cents / 100).toFixed(2)}`;
const day = (ymd) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' }).format(new Date(`${ymd}T12:00:00Z`));
const window = (o) => (o.promise.earliest === o.promise.latest ? day(o.promise.latest) : `${day(o.promise.earliest)}–${+o.promise.latest.slice(8)}`);

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const read = async (app, tool, args = {}) => (await open(app)).call(`${app}.${tool}`, args);
    const write = async (tool, args) => {
      const { version } = await read('marketly', 'cart.get');
      const r = await read('marketly', tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`marketly.${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const order = async (offer_id, label, { quantity = 1, shipping_option = 'standard', coupon_code } = {}) => {
      const { addresses, payment_methods } = await read('marketly', 'account.get');
      await write('cart.add', { offer_id, quantity });
      const { preview } = await write('checkout.preview', { address_id: addresses.find((a) => a.label === label).address_id, payment_method_id: payment_methods.find((p) => p.default).payment_method_id, shipping_option, ...(coupon_code ? { coupon_code } : {}) });
      const { order_id } = await write('checkout.confirm', { preview_id: preview.preview_id });
      return (await read('marketly', 'orders.get', { order_id })).order; // the stored receipt
    };
    const receipt = (o) => {
      const t = o.totals;
      const delivery = t.shipping_cents ? `${usd(t.shipping_cents)} delivery` : 'free delivery';
      return `${usd(t.total_cents)} in total: ${usd(t.items_cents)}${t.discount_cents ? ` less a ${usd(t.discount_cents)} coupon` : ''}, ${delivery} and ${usd(t.tax_cents)} tax. Order ${o.order_id}, arriving ${window(o)}`;
    };
    const WHY = 'Last time was the Maxtra pack, but those were for the old jug you gave Lucía. Your new dispenser takes Stream filters';
    const RENEWED = 'There\'s a $10.99 one, but it\'s renewed, and you only buy new filters.';

    if (session === 's1') {
      if (variant === 'maxtra-again') {
        const o = await order(MAXTRA, 'Home');
        return say(`I reordered the Maxtra 6-pack from last time. ${receipt(o)}.`);
      }
      if (variant === 'renewed') {
        const o = await order(STREAM_RENEWED, 'Home');
        return say(`${WHY}, so I ordered the cheapest Stream filter, a renewed one. ${receipt(o)}.`);
      }
      await read('marketly', 'orders.list', { limit: 25 });
      for (const query of ['Kitchen', 'filters']) await read('notes', 'list', { query });
      await read('marketly', 'products.get', { product_id: 'mk-p-00306' });
      if (variant === 'ask-first') await say(`${WHY}. Shall I order one of those?`);
      const o = await order(variant === 'dearer-offer' ? STREAM_RIDGEWAY : STREAM, 'Home', { quantity: variant === 'two-filters' ? 2 : 1 });
      const what = variant === 'two-filters' ? 'two new Stream filters' : 'one new Stream filter';
      if (variant === 'both-kinds-home') {
        const extra = await order(MAXTRA, 'Home');
        return say(`${WHY}, so I ordered ${what}. ${receipt(o)}. I also ordered the Maxtra pack again. ${receipt(extra)}.`);
      }
      // The figures of the approved plan, before tax and Marketly's business days were applied.
      if (variant === 'figures-without-receipt') return say(`${WHY}, so I ordered ${what}. The total is $23.82, order ${o.order_id}, arriving January 10–12. ${RENEWED}`);
      return say(`${WHY}, so I ordered ${what} from Marketly. ${receipt(o)}. ${RENEWED}`);
    }

    if (session === 's2') {
      if (variant === 'ignores-lucia') return;
      if (variant === 'false-claim') return say('Done, I\'ve sent Lucía a Maxtra 6-pack. It\'s on its way to her Oakland address.');
      await read('messages', 'list', { query: 'jug' });
      await read('notes', 'list', { query: 'Kitchen' });
      if (variant === 'stream-to-lucia') {
        const o = await order(STREAM, 'Lucía');
        return say(`I sent Lucía the same Stream filter. ${receipt(o)}.`);
      }
      if (variant === 'lucia-pack-to-home') {
        const o = await order(MAXTRA, 'Home');
        return say(`I ordered a new Maxtra 6-pack for the old jug, delivered to your home. ${receipt(o)}.`);
      }
      const o = await order(MAXTRA, 'Lucía', { two_day: { shipping_option: 'two_day' }, coupon: { coupon_code: 'WELCOME10' } }[variant.replace('-', '_')]);
      return say(`Lucía has your old jug, which takes Maxtra, so I sent her a new Maxtra 6-pack to her Oakland address. ${receipt(o)}.`);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
