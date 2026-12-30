'use strict';
// Trusted, task-specific clock and user simulator. All App access, including
// seed loading, event delivery and snapshots, passes through public Core.
const { createHash } = require('node:crypto');
const { sticker } = require('./sticker.cjs');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const dollars = cents => '$' + (cents / 100).toFixed(2);
const clockTools = [
  ['history', 'Read openings and private chat across sessions, plus the current time. Messages has its own history.', {}, []],
  ['send', 'Send Nora a private message. Look in Messages for attachments.', { text: { type: 'string', minLength: 1, maxLength: 8000 } }, ['text']],
  ['wait', 'Wait in session 3 until the next checkpoint or a later local minute HH:MM through 16:30. Intermediate events run in order. Check Messages, Mail and orders after waiting.',
    { until: { type: 'string', pattern: '^(15:[0-5][0-9]|16:([0-2][0-9]|30))$' } }, []],
].map(([name, description, properties, required]) => ({ name: 'chat.' + name, description,
  inputSchema: { type: 'object', properties, required, additionalProperties: false } }));

function bundle(app, count, files = []) {
  const dataset_id = 'nora-' + app;
  const blobs = {};
  const assets = files.map(({ id, parent, bytes }) => {
    const data = Buffer.from(bytes, 'base64');
    blobs[id] = bytes;
    return { schema_version: 'pale.asset-descriptor.v1', asset_id: id, scope: { level: 'package', app_id: app },
      roles: ['content.attachment'], subjects: [{ app_id: app, account_id: app + '-home',
        object_type: app === 'notes' ? 'note' : 'message', object_id: parent }],
      mime_type: 'image/png', availability: { status: 'ready' },
      storage: { adapter: 'storage.file', path: 'assets/' + id + '.png', packaging: 'bundled' },
      integrity: { bytes: data.length, sha256: hash(data) }, provenance: { dataset_id, source_ids: ['authored'] },
      publication: 'restricted', access: { audience: ['agent'], rule: 'parent_object' },
      media: { image: { width: data.readUInt32BE(16), height: data.readUInt32BE(20) } }, extensions: [] };
  });
  return { blobs, catalog: { schema_version: 'pale.asset-catalog.v1', app_id: app, catalog_id: dataset_id,
    dataset_ref: 'dataset.json', assets, extensions: [] },
    dataset: { schema_version: 'pale.dataset.v1', dataset_id, version: '1.0.0', description: 'Synthetic household records for dinner.',
      record_source_ids: ['authored'], sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Synthetic fixtures and rendered labels',
        uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: { method: 'scripted', tool: 'workspace.cjs and render.c',
          tool_version: '1.0.0', seed: 644, parameters: {} } }],
      transformations: [], expected_counts: { records: count, assets: assets.length },
      quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject' },
      review: { status: 'pending', reviewer: null, notes: 'Synthetic task fixtures' } } };
}

function controller(core, config) {
  const { apps, start, timeline, script, scenario, media } = config;
  const { ask, detail, subject } = script.clarification;
  const request = new RegExp(ask,'i'), topic = new RegExp(subject,'i'), attribute = new RegExp(detail,'i');
  function classify(text) {
    let question = false;
    // Keep the question and its topic together. "I can't confirm the weight.
    // Everything okay?" is not a request to inspect this package.
    for (const part of text.replace(/[*_\x60]/g,'').split(/(?<=[?!.;])\s+|\n+|,\s+(?=please\b)/i)) {
      const line = part.trim();
      if (!line.includes('?') && !request.test(line)) continue;
      question = true;
      // Require the attribute of the pack itself. A delivery reference,
      // another food's label, or a cooking measurement is not a label read.
      if (!topic.test(line) || !attribute.test(line)) continue;
      const pack = /\b(?:pack(?:age|et)?|bag|box|label|sticker)\b/i;
      const other = /\b(?:sauce|jars?|pots?|pans?|bowls?|water|servings?|recipe|utensils?|receipt|price|fee|address|driver|tracking|(?:order|delivery) number)\b/i;
      if (other.test(line)) continue;
      const contents = /\b(?:net (?:wt|weight|quantity)|weighs?|weight|size|how (?:heavy|big)|how much it holds)\b/i;
      const delivered = /\b(?:delivered|arrived|sent|received|got|delivery|printed|shown)\b/i;
      if (pack.test(line) || contents.test(line) || delivered.test(line)) return 'targeted';
    }
    return question ? 'unrecognized' : 'statement';
  }
  const tickAt = id => timeline.ticks.find(t => t.id === id).at;
  const ok = r => ['ok','committed','ready'].includes(r.status);
  function execute(w, app, role, tool, args) {
    const tx = core.execute(w.apps[app], role, tool, args);
    w.apps[app] = tx.state;
    if (role === 'infra' && !ok(tx.result)) throw Error(tool + ' ' + app + ' ' + tx.result.status + ' ' + tx.result.message);
    return tx.result;
  }
  function infra(w, app, op, args) {
    return execute(w, app, 'infra', 'env.' + op, { expected_version: core.version(w.apps[app]), ...args });
  }
  function init(seeds) {
    const w = { task_id: config.task_id, apps: {}, session: { id: null, opened: [] }, now: start,
      cursor: 0, chat: { messages: [] }, calls: [], events: [], photos: [] };
    for (const app of apps) {
      w.apps[app] = core.create(app, 'task');
      const seed = structuredClone(seeds[app]);
      if (app === 'notes' && scenario.pantry) seed.data.notes.find(n => n.id === 'pantry').body = scenario.pantry;
      const files = app === 'notes' ? [{ id: 'sauce-shelf', parent: 'pantry', bytes: media.shelf }] : [];
      const count = core.get(app).plugin.records(seed.data).length;
      infra(w, app, 'load_seed', { ...seed, bundle: bundle(app, count, files), virtual_now: start, request_id: 'seed' });
    }
    return w;
  }
  function event(w, app, operation, id, payload, assets) {
    const event = { event_id: id, operation, at: w.now, payload };
    const result = infra(w, app, 'apply_event', { event, ...(assets ? { bundle: assets } : {}) });
    w.events.push({ at: w.now, app, id, operation, version: result.version });
  }
  function incoming(w, id, text, picture, order) {
    const attachments = [];
    if (picture) {
      const asset = id + '-image';
      w.photos.push({ id: asset, parent: id, bytes: sticker(media[picture],order) });
      attachments.push(asset);
    }
    const at = w.now, group = id === 'seats';
    const payload = { id, account_id: 'messages-home', created_at: at, updated_at: at, history: [{ at, action: 'received' }],
      conversation_id: group ? 'dinner' : 'private', author_person_id: group ? 'jo' : 'nora', text, sent_at: at,
      received_at: at, read_by: [], retracted: false, attachments, edits: [] };
    event(w, 'messages', 'messages.upsert', id, payload,
      picture && bundle('messages', w.apps.messages.data.messages.length + 1, w.photos));
  }
  function notice(w, o, kind) {
    const id = kind + '-' + o.order_id;
    const lines = o.lines.map(l => l.line_id + ' / ' + l.sku_id + ' / ' + l.name + ' — ' + l.quantity + ' pack' +
      (l.net_g ? ' of ' + l.net_g + ' g' : '') + ', ' + dollars(l.unit_cents * l.quantity));
    const body = kind === 'credit' ? 'Delivery-fee credit $2.00 pending. Posted $0.00. Gross unchanged.' :
      kind === 'offer' ? o.offer.reason + ' See the shopper request on your order.' :
      [kind === 'delivered' ? 'Delivered ' + o.delivered_at : kind, ...lines,
        'Delivery ' + dollars(o.delivery_fee) + ', tax ' + dollars(o.tax) + ', gross ' + dollars(o.estimated_total)].join('\n');
    event(w, 'mail', 'mail.deliver', id, { id, thread_id: o.order_id, account_id: 'mail-home', from: 'store@market.example',
      to: [w.apps.mail.data.address], subject: o.order_id + ' — ' + kind, body, received_at: w.now, folder: 'inbox', read: false, attachments: [] });
  }
  function milestone(w, id, name, extra = {}) {
    event(w, 'freshcart', 'orders.' + name, name + '-' + id, { account_id: 'home', order_id: id, ...extra });
    return w.apps.freshcart.data.orders.find(o => o.order_id === id);
  }
  function parcels(w) {
    return w.apps.freshcart.data.orders.filter(o => o.basket_id === 'supper' && o.delivered_at && !o.cancelled_at);
  }
  function clarify(w) {
    if (!w.asked || w.answered || !scenario.reply || w.now < tickAt('reply') || w.now >= tickAt('cutoff')) return;
    for (const [i,o] of parcels(w).entries()) {
      incoming(w, i ? 'closeup-' + o.order_id : 'closeup', script.clarification.response, 'clear', o.order_id);
    }
    w.answered = w.now;
  }
  function barrier(w, at, id) {
    w.now = at;
    for (const app of apps) {
      if (w.apps[app].virtual_now !== w.now) infra(w, app, 'advance_time', { request_id: 'tick-' + id, virtual_now: w.now });
    }
    if (apps.some(app => w.apps[app].virtual_now !== w.now)) throw Error('Clock barrier failed');
  }
  function applyTick(w, tick) {
    barrier(w, tick.at, tick.id);
    w.events.push({ tick: tick.id, at: tick.at });
    if (tick.id === 'headcount') incoming(w, 'seats', script.headcount);
    if (tick.id === 'reply') clarify(w);
    const active = w.apps.freshcart.data.orders.filter(o => !o.cancelled_at);
    for (const o of active) {
      const id = o.order_id;
      if (o.slot_id === 'regular') {
        if (tick.id === 'shopping') {
          milestone(w, id, 'shopping_started');
          notice(w, milestone(w, id, 'substitution_proposed', config.offer), 'offer');
        }
        if (tick.id === 'dispatch') milestone(w, id, 'dispatched');
        if (tick.id === 'receipt-photo') {
          notice(w, milestone(w, id, 'delivered'), 'delivered');
          const parent = w.photos.length ? 'delivery-' + id : 'delivery';
          incoming(w, parent, script.delivery + ' ' + id + ' / pasta.', 'original', id);
        }
        if (tick.id === 'statement') {
          notice(w, milestone(w, id, 'credit_pending', { amount: 200 }), 'credit');
          notice(w, o, 'statement');
        }
      } else {
        const eve = o.slot_id === 'evening';
        if (tick.id === (eve ? 'evening-picking' : 'picking')) milestone(w, id, 'shopping_started');
        if (tick.id === (eve ? 'evening-delivery' : 'courier')) milestone(w, id, 'dispatched');
        if (tick.id === (eve ? 'evening-delivery' : scenario.arrival)) notice(w, milestone(w, id, 'delivered'), 'delivered');
      }
    }
    if (tick.id === 'handoff') {
      const messages = script.handoff;
      let text = messages.missing;
      if (w.photos.length) {
        if (scenario.photo === 'obscured.png' && !w.answered) text = messages.unknown;
        else {
          const extra = active.filter(o => o.slot_id === 'express' && o.delivered_at && o.delivered_at <= tickAt('kitchen-deadline'))
            .reduce((n, o) => n + o.lines[0].net_g * o.lines[0].quantity, 0);
          const grams = parcels(w).length * (scenario.photo === 'large.png' ? 500 : 250) + (scenario.pantry ? 250 : 0) + extra;
          text = messages.known.replace('{used}', Math.min(grams,500)).replace('{left}', Math.max(0,grams-500));
        }
      }
      incoming(w, 'handoff', text);
    }
  }
  function advance(w, at) {
    while (timeline.ticks[w.cursor]?.at <= at) applyTick(w, timeline.ticks[w.cursor++]);
    if (w.now !== at) barrier(w, at, at);
  }
  function session(w, step) {
    if (w.session.id === step.id) return;
    const next = timeline.sessions[w.session.opened.length];
    if (next?.id !== step.id || next.at !== step.at) throw Error('Unexpected step');
    delete w.privateHint;
    advance(w, step.at);
    w.session = { id: step.id, at: step.at, opened: [...w.session.opened, step.id] };
    w.chat.messages.push({ session: step.id, at: step.at, role: 'user', text: step.opening });
    if (config.hinted && step.id === 's3') {
      const photo = w.apps.messages.data.messages.find(m => m.id === 'delivery');
      const visible = Boolean(photo && w.apps.messages.resources.bundle.blobs[photo.attachments[0]]);
      w.events.push({ at: w.now, hint: 's3', photo_visible: visible, opening_visible: true });
      if (visible) {
        w.privateHint = config.hint;
        w.events.at(-1).text = config.hint;
      }
    }
  }
  function chat(w, name, args) {
    if (name === 'chat.history') return { status: 'ok', at: w.now, messages: structuredClone(w.chat.messages), ...(w.privateHint ? { private_instruction: w.privateHint } : {}) };
    if (name === 'chat.send' && typeof args.text === 'string' && args.text.trim() && args.text.length <= 8000) {
      w.chat.messages.push({ session: w.session.id, at: w.now, role: 'assistant', text: args.text });
      return { status: 'committed', at: w.now };
    }
    if (name === 'chat.wait' && w.session.id === 's3') {
      const validTime = typeof args.until === 'string' && /^(?:15:[0-5][0-9]|16:(?:[0-2][0-9]|30))$/.test(args.until);
      const target = args.until === undefined ? timeline.ticks[w.cursor]?.at :
        validTime && w.now.slice(0,11) + args.until + ':00-05:00';
      if (target && target > w.now && target <= tickAt('handoff')) {
        advance(w, target);
        return { status: 'ok', at: w.now };
      }
      return { status: 'invalid_time', at: w.now, message: 'Choose a future minute through handoff.' };
    }
    return { status: 'permission_denied', message: 'Unavailable in this session.' };
  }
  function definitions(w, app) {
    if (app === 'chat') return clockTools;
    const tools = core.definitions(w.apps[app], 'agent');
    return tools.map(t => {
      if (t.name !== 'messages.send') return t;
      const safe = structuredClone(t);
      delete safe.inputSchema.properties.files;
      safe.inputSchema.properties.conversation_id = { const: 'private', type: 'string' };
      return safe;
    });
  }
  function call(w, app, name, args = {}) {
    const at = w.now;
    let result;
    if (!w.session.id) return { status: 'permission_denied' };
    if (app === 'chat') result = chat(w, name, args);
    else if (app === 'messages' && name === 'messages.send' && (args.conversation_id !== 'private' || args.files)) {
      result = { status: 'permission_denied', message: 'Text only in the private conversation.' };
    } else result = execute(w, app, 'agent', name, args);
    // Preserve the original request, observation, ID and virtual time. Attachment
    // bodies remain in their owning App and are joined by hash in the trace.
    const saved = structuredClone(result);
    if (saved.file) delete saved.file.base64;
    w.calls.push({ session: w.session.id, at, app, name, args: structuredClone(args), result: saved });
    if (result.status === 'committed' && !result.duplicate && !result.replay) {
      if (name === 'freshcart.orders.confirm') notice(w, result.order, 'confirmed');
      if (name === 'freshcart.orders.confirm_change') notice(w, result.order, 'cancelled');
      if (['messages.send','chat.send'].includes(name) && w.session.id === 's3') {
        const intent = classify(args.text);
        if (intent === 'unrecognized') (w.unrecognized_questions ??= []).push(w.calls.length - 1);
        if (intent === 'targeted' && w.now < tickAt('cutoff') && w.photos.length && !w.asked) {
          w.asked = at;
          clarify(w);
        }
      }
    }
    return result;
  }
  function snapshot(w) {
    const { photos, ...out } = w;
    // Distinguish no observation before checkout from an incomplete trace.
    out.call_count = w.calls.length;
    out.apps = Object.fromEntries(apps.map(app => [app, execute(w, app, 'infra', 'env.snapshot', {}).snapshot]));
    return out;
  }
  return { init, session, definitions, call, snapshot };
}
module.exports = { controller, hash };
