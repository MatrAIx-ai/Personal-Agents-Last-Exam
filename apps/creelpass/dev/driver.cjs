'use strict';
// Builds household history by running the App's own handlers at past times, so
// every seeded purchase, card, entry and report passed the same checks as a live call.
const path = require('node:path');
const plugin = require('../plugin.cjs');
const t = require('../src/time.cjs');
const tools = require('../tools.json');
const {compile} = require('../tests/schema-validator.cjs');
const root = path.resolve(__dirname, '..');
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
function driver(data, binding, {validate = true, schema = true} = {}) {
  let seq = 0, now = null;
  const ctx = () => ({app_id: 'creelpass', role: 'agent', binding, virtual_now: now});
  const check = d => {
    if (!validate) return;
    if (schema && !seedValid(d)) throw Error('Seed schema rejected the data after step ' + seq);
    plugin.validateSeed(ctx(), d);
  };
  return {
    get data() { return data; },
    at(instant) { if (now && Date.parse(instant) < Date.parse(now)) throw Error('Time moved backwards to ' + instant); now = instant; return this; },
    call(name, args = {}) {
      const tool = tools.find(t => t.name === name);
      if (!tool) throw Error('Unknown tool ' + name);
      const full = tool.read_only ? args : {expected_version: {epoch: 1, revision: seq}, request_id: 'seed-' + (++seq), ...args};
      const out = plugin.handleTool(ctx(), structuredClone(data), name, structuredClone(full));
      check(out.data);
      if (!tool.read_only) data = out.data;
      return out.result;
    },
    event(operation, payload, id) {
      const out = plugin.applyEvent({...ctx(), role: 'infra'}, structuredClone(data), {event_id: id || 'seed-evt-' + (++seq), at: now, operation, payload});
      check(out);
      data = out;
      return data;
    },
    deliver(member_id, card_kind, license_year) {
      return this.event('creelpass.card.delivered', {member_id, card_kind, license_year, delivered_at: t.plusMinutes(now, -30)});
    },
    sale(dealer_label, items) {
      return this.event('creelpass.store_sale.recorded', {sale_id: 'sale-' + now.slice(0, 10) + '-' + (++seq), sold_at: t.plusMinutes(now, -2), dealer_label, items});
    },
    report(member_id, kind, license_year) {
      const card = data.cards.find(c => c.member_id === member_id && c.kind === kind && c.license_year === license_year && !c.report);
      if (!card) throw Error('No unreported ' + kind + ' card for ' + member_id + ' in ' + license_year);
      const p = this.call('creelpass.cards.report_preview', {card_id: card.card_id}).preview;
      return this.call('creelpass.cards.report', {preview_id: p.preview_id});
    },
    buy(items) {
      this.call('creelpass.cart.set', {items});
      const q = this.call('creelpass.purchases.quote').quote;
      return this.call('creelpass.purchases.checkout', {quote_id: q.quote_id});
    }
  };
}
module.exports = {driver};
