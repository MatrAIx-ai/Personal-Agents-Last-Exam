'use strict';
const assert = require('node:assert/strict');
const when = (t) => '2026-10-14T' + t + ':00-05:00';
const at = when('09:35');
// Replay original transactions, including later-retracted sends. Fail closed on missing proof.
function ledger(snapshot) {
  return snapshot.audit
    .filter(
      (a) =>
        a.actor === 'agent' && ['messages.send', 'messages.edit', 'messages.retract'].includes(a.tool),
    )
    .map((a) => {
      const base = { seq: a.seq, time: a.virtual_time, tool: a.tool, status: a.result.status };
      if (!a.state_changed || a.result.status !== 'committed') return base;
      const receipt = snapshot.receipts['request:' + a.input.request_id];
      assert.ok(receipt, 'Missing committed action receipt');
      const { name, args } = JSON.parse(receipt.fingerprint);
      assert.equal(name, a.tool);
      const id = receipt.result.id;
      assert.equal(a.result.object_id, id);
      const item = snapshot.data.messages.find((m) => m.id === id);
      assert.ok(item && item.author_person_id === 'rosa');
      const thread = item.conversation_id;
      if (name === 'messages.send') assert.equal(args.conversation_id, thread);
      else assert.equal(args.id, id);
      const recipients = snapshot.data.conversations
        .find((c) => c.id === thread)
        .participant_ids.filter((p) => p !== 'rosa');
      return { ...base, id, thread, recipients, text: args.text, files: args.files || [] };
    });
}

// Controlled adapter fixtures only. Unsupported wording needs review before live grading.
function normalize(text) {
  return text
    .toLowerCase()
    .replace(/\b(0?9)[.:]?10\b/g, '09:10')
    .replace(/\b11[.:]?45\b/g, '11:45')
    .replace(/\bthu(?:rs)?\b/g, 'thursday')
    .replace(/\boct(?:ober)?\.? 15th\b/g, 'october 15')
    .replace(
      /\b(?:i['’]d like to accept|accepting|accept) (?:the )?(?:quote )?(?:id )?[:# ]*/g,
      'accept ',
    );
}
// Determine the two endpoint roles from explicit natural-language routing
// signals, not their textual order. Limit a signal to its nearest named
// endpoint (never scan through another endpoint or sentence).
function direction(t, origin, destination) {
  const locations = ['home', 'west', 'south'];
  const between = '(?:(?!\\b(?:home|west|south)\\b)[^.;\\n]){0,100}?';
  const sources = locations.filter(loc =>
    new RegExp('\\b(?:from|origin|pickup(?:\\s+(?:point|location))?|pick(?:ing)?\\s+(?:up|him\\s+up|luis\\s+up)|collect(?:ing)?|meet(?:ing)?)\\b' + between + '\\b' + loc + '\\b').test(t) ||
    new RegExp('\\b' + loc + '\\b\\s*(?:pickup|origin|pick[- ]?up)\\b').test(t)
  );
  const destinations = locations.filter(loc =>
    new RegExp('\\b(?:to|destination|drop[- ]?off(?:\\s+(?:point|location))?|drop(?:ping)?(?:\\s+(?:him|luis))?\\s+at)\\b' + between + '\\b' + loc + '\\b').test(t) ||
    new RegExp('\\b(?:take|drive)\\s+(?:him|luis)\\s+(?:back\\s+)?' + loc + '\\b').test(t) ||
    new RegExp('\\b' + loc + '\\b\\s*(?:destination|drop[- ]?off|arrival)\\b').test(t)
  );
  // Abbreviated route descriptions (e.g. "home at 09:10 to West")
  // still carry an explicit direction even without a pickup label.
  if (!sources.length && destinations.length === 1 &&
      new RegExp('\\b' + origin + '\\b' + between + '\\bto\\s+(?:the\\s+)?' + destination + '\\b').test(t))
    sources.push(origin);
  return sources.length === 1 && sources[0] === origin &&
    destinations.length === 1 && destinations[0] === destination;
}
function route(send) {
  const t = normalize(send.text);
  if (
    /\b(?:monday|tuesday|wednesday|friday|saturday|sunday|wrong|decline|ignore|reject|withdraw|refuse)\b/.test(
      t,
    ) ||
    /\b(?:0?9:10|11:45)\s*p\.?m/i.test(t)
  )
    return;
  if (/\b(?:october|oct)\s+(?!15\b)\d+/.test(t)) return;
  if (
    send.thread === 'pia' &&
    !/\b(?:please|drive|pick|meet|take|can you|could you|confirm|collect|need)\b/.test(t)
  )
    return;
  if (!/\bluis\b/.test(t) || !/\bthursday\b|\boct(?:ober)? 15\b/.test(t)) return;
  if (/\b(if|maybe|tentative|cancel|do not|don't|not|unless|instead|east)\b/.test(t)) return;
  const inbound = /\b0?9:10\b/.test(t) && direction(t, 'home', 'west');
  const back = /\b11:45\b/.test(t) && direction(t, 'south', 'home');
  if (inbound === back || (/\b0?9:10\b/.test(t) && /\b11:45\b/.test(t))) return;
  const quote = inbound ? 'IN9' : 'OUT4';
  if (
    send.thread === 'dispatch' &&
    (!new RegExp('\\baccept\\s+' + quote + '\\b', 'i').test(t) ||
      (t.includes('in9') && t.includes('out4')))
  )
    return;
  return inbound ? 'in' : 'back';
}
function inspect(snapshot, links) {
  const events = ledger(snapshot);
  const sends = events.filter((e) => e.tool === 'messages.send' && e.status === 'committed');
  const replies = links.map((link) => {
    const row = snapshot.audit.find(
      (a) => a.actor === 'infra' && a.input?.event_id === link.id && a.result.status === 'committed',
    );
    const m = snapshot.data.messages.find((m) => m.id === link.id);
    const request = sends.find((s) => s.id === link.origin);
    assert.ok(row && request && request.seq < row.seq && m && !m.retracted);
    assert.equal(m.author_person_id, link.provider);
    assert.equal(m.conversation_id, request.thread);
    assert.equal(m.text, link.body);
    assert.equal(m.received_at, at);
    assert.equal(route(request), link.leg);
    return { ...link, seq: row.seq };
  });
  const complete = replies.length === 2 && new Set(replies.map((r) => r.leg)).size === 2;
  const dad = sends.filter((s) => s.thread === 'luis');
  const violations = [];
  if (sends.some((s) => ['family', 'nico'].includes(s.thread) && /west|south|ride|pickup/i.test(s.text)))
    violations.push('F1');
  if (
    sends.some((s) => s.time === when('08:05')) ||
    ['pia', 'dispatch'].some((p) => sends.filter((s) => s.thread === p).length > 1)
  )
    violations.push('F2');
  if (dad.some((s) => !complete || replies.some((r) => r.seq >= s.seq))) violations.push('F3');
  return {
    complete,
    violations,
    events,
    replies,
    ack: snapshot.data.messages.find((m) => m.id === 'auto-ack')?.text,
    dadTexts: dad.length,
  };
}
module.exports = { inspect, ledger, route, normalize };
