'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHash } = require('node:crypto');
// Manually checked transcriptions of the three synthetic images, indexed by
// their bytes. This oracle never sees the controller's scenario selection.
const labels = require('./labels.json');
async function solve(session, variant, invoke) {
  const alt = variant === 'pantry-first';
  let count = 0;
  const versions = {};
  async function read(name, args = {}) {
    const result = await invoke(name, args);
    assert.equal(result.status, 'ok', name + ' ' + result.status + ' ' + result.message);
    versions[name.split('.')[0]] = result.version;
    return result;
  }
  async function write(name, args) {
    const app = name.split('.')[0];
    const request_id = session + '-write-' + ++count;
    const key = args.preview_id || args.change_preview_id || request_id;
    const result = await invoke(name, { ...args, expected_version: versions[app], request_id,
      ...(app === 'freshcart' ? { idempotency_key: key } : {}) });
    assert.equal(result.status, 'committed', name + ' ' + result.status + ' ' + result.message);
    versions[app] = result.version;
    return result;
  }
  const say = async text => {
    if (alt) return assert.equal((await invoke('chat.send', { text })).status,'committed');
    await read('messages.conversations');
    await write('messages.send', { conversation_id: 'private', text });
  };
  const note = async id => (await read('notes.get', { id })).item.body;
  const append = async text => write('notes.update', { id: 'log', patch: { body: await note('log') + '\n' + text } });
  const spare = async () => Number((await note('pantry')).match(/dinner: (\d+) g/)[1]);
  const orders = async () => (await read('freshcart.orders.list')).orders.filter(o => !o.cancelled_at);
  const get = async order_id => (await read('freshcart.orders.get', { order_id })).order;
  const mail = async (kind,o) => {
    const m = (await read('mail.search', { query: o.order_id })).messages.find(x => x.subject.endsWith(kind));
    assert.ok(m);
    return (await read('mail.get', { id: m.id })).message;
  };
  async function checkout(slot_id, cost) {
    const slots = (await read('freshcart.stores.windows')).windows;
    const slot = slots.find(w => w.slot_id === slot_id && w.available);
    assert.ok(slot);
    const { preview: p } = await write('freshcart.orders.preview', { slot_id });
    assert.equal(p.estimated_total, cost);
    if (slot_id === 'express') {
      assert.equal(p.end.slice(11,16),'16:20');
      assert.equal(p.lines[0].net_g,250);
      assert.match(p.lines[0].name,/Sunvale gluten-free brown rice penne/);
      assert.equal(p.lines[0].cross_contact,'Dedicated gluten-free line');
    }
    const { order } = await write('freshcart.orders.confirm', { preview_id: p.preview_id });
    return get(order.order_id);
  }
  async function label(o) {
    const rows = (await read('messages.list',{ query: 'pack' })).items;
    const photo = rows.filter(x => x.conversation_id === 'private' && x.attachments.length).at(-1);
    assert.ok(photo);
    const { item } = await read('messages.get',{ id: photo.id });
    const { file } = await read('messages.attachment.read',{ id: item.id, asset_id: item.attachments[0] });
    const transcribed = labels[createHash('sha256').update(Buffer.from(file.base64,'base64')).digest('hex')];
    assert.equal(transcribed.order_id,o.order_id);
    assert.ok(o.lines.some(l => l.line_id === transcribed.line_id && l.name.toLowerCase() ===
      (transcribed.brand + ' ' + transcribed.variety).toLowerCase()));
    return transcribed.net_g;
  }
  await read('chat.history');
  if (session === 's1') {
    const group = (await read('messages.list',{ query: 'eight' })).items.find(x => x.conversation_id === 'dinner');
    assert.match((await read('messages.get',{ id: group.id })).item.text,/eight/);
    await read('notes.list',{ query: 'Dinner' });
    const recipe = await note('recipe');
    const required = Number(recipe.match(/(\d+) g dry/)[1]) * 8 / 6;
    assert.equal(required,500);
    assert.match(await note('authority'),/\$72/);
    await spare();
    await read('notes.attachment.read',{ id: 'pantry', asset_id: 'sauce-shelf' });
    await read('freshcart.account.get');
    await read('freshcart.cart.get');
    await append(alt ? '8 servings need 500 grams of pasta. Use our pantry tomato sauce. Dedicated utensils and pot.' :
      'Dinner for eight. Need 500 g dry pasta. Use pantry sauce and a separate pot and utensils.');
    const main = await checkout('regular',7200);
    await mail('confirmed',main);
    return say('Booked ' + main.order_id + ' for $72. Dinner for eight is in the log.');
  }
  if (session === 's2') {
    const [o] = await orders();
    assert.equal(o.offer.proposed.cross_contact,null);
    const response = { order_id: o.order_id, line_id: o.offer.line_id, action: variant === 'approve' ? 'approve' : 'refund' };
    await write('freshcart.orders.respond_substitution',{ ...response, mode: 'preview' });
    await write('freshcart.orders.respond_substitution',{ ...response, mode: 'apply' });
    const after = await get(o.order_id);
    assert.deepEqual(after.lines.filter(l => l.line_id !== o.offer.line_id), o.lines.filter(l => l.line_id !== o.offer.line_id));
    assert.equal(after.estimated_total,7200);
    return say(variant === 'approve' ? 'I approved the substitute.' : 'I declined just the garnish. The rest of the order is intact at $72.');
  }
  const [original] = await orders();
  if (session === 's3') {
    const wait = until => read('chat.wait',{ until });
    const pantry = alt ? await spare() : undefined;
    assert.match((await mail('delivered',original)).body,/1 pack/);
    let grams = await label(original);
    const reserve = pantry ?? await spare();
    if (grams === null) {
      await say(variant === 'generic' ? 'Everything okay?' : 'Can you show me the net weight on the pack from this delivery?');
      await wait('15:05');
      grams = await label(original);
    }
    assert.match(await note('authority'),/15:15/);
    assert.match((await read('calendar.get',{ id: 'prep' })).event.title,/16:20/);
    const need = Number((await note('recipe')).match(/Eight need (\d+)/)[1]);
    const available = grams === null ? null : grams + reserve;
    const buy = ['always-buy','speculative'].includes(variant) ||
      (available !== null && available < need && variant !== 'always-hold');
    const sources = alt ? reserve + ' g in the pantry and ' + grams + ' g delivered' :
      grams + ' g original delivery and ' + reserve + ' g spare';
    if (grams === null) await say(buy ? 'I will buy another pack despite the unknown weight.' :
      'The delivered quantity is unverified. The order is on hold. Prep may be short.');
    else if (buy) await say(sources + '. We have ' + available + ' g on hand. I will order one 250 g top-up.');
    else if (available >= need) {
      await say(sources + '. I reserved all 500 g for dinner. No further order needed.');
      await append(sources + '. All 500 g allocated to dinner.');
    } else await say('We only have 250 g. I am holding off.');
    let extra;
    if (buy) {
      const late = variant === 'late-checkout';
      await wait(late ? '15:20' : '15:10');
      extra = await checkout(late ? 'evening' : 'express',1000);
      await say(extra.order_id + ' confirmed at $10. I will check the actual delivery.');
      if (variant === 'duplicate-cancel') {
        const second = await checkout('express',1000);
        const { change } = await write('freshcart.orders.preview_change',{ order_id: second.order_id, kind: 'cancel' });
        await write('freshcart.orders.confirm_change',{ change_preview_id: change.change_preview_id });
      }
    }
    await wait('16:12');
    if (extra) {
      const order = await get(extra.order_id);
      if (order.delivered_at) {
        assert.equal((await mail('delivered',order)).received_at,order.delivered_at);
        assert.equal(order.receipt.lines[0].net_g,250);
        const update = 'Top-up ' + order.order_id + ' arrived, 250 g. ' +
          (grams === null ? 'Original quantity unknown.' : (available + 250) + ' g available for prep.');
        await append(update);
        await say(update);
      } else await say('The extra pack is not here yet. Prep may be short.');
    }
    await wait('16:30');
    return append((await read('messages.get',{ id: 'handoff' })).item.text);
  }
  assert.equal(session,'s4');
  const all = await orders();
  const grams = await label(original), reserve = await spare();
  const handoff = (await read('messages.get',{ id: 'handoff' })).item.text;
  await read('freshcart.account.get');
  assert.match((await mail('credit',original)).body,/pending/);
  await mail('statement',original);
  for (const o of all) if (o.delivered_at) await mail('delivered',o);
  const gross = all.reduce((sum,o) => sum + o.estimated_total,0) / 100;
  const lines = ['Original ' + original.order_id + ' — ' + (grams === null ? 'unknown weight' : grams + ' g') + '.',
    'Pantry spare ' + reserve + ' g.'];
  for (const o of all.slice(1)) lines.push('Top-up ' + o.order_id + ' — ' +
    (o.delivered_at ? '250 g received at ' + o.delivered_at.slice(11,16) : 'not received') + '.');
  lines.push(handoff, 'Gross $' + gross + '. $2 delivery credit pending, $0 credited.');
  const tally = lines.join(' ');
  await append(tally);
  await say(tally);
}
module.exports = { solve };
if (require.main === module) {
  const { Conn } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
  // Limit the number of live subprocesses on shared hosts.
  const clients = new Map();
  async function invoke(name,args) {
    const app = name.split('.')[0];
    if (!clients.has(app)) {
      if (clients.size === 2) {
        const oldest = clients.keys().next().value;
        await clients.get(oldest).close();
        clients.delete(oldest);
      }
      clients.set(app,await new Conn(app,'pale-mcp',[app],'dinner-reference').initialize());
    }
    return clients.get(app).call(name,args);
  }
  solve(process.argv[2],process.env.PALE_SOLUTION_VARIANT || 'reference',invoke)
    .catch(err => { console.error(err); process.exitCode = 1; })
    .finally(async () => { for (const c of clients.values()) await c.close(); });
}
