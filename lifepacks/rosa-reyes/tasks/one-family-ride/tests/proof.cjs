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
  const inbound = /\b0?9:10\b/.test(t) && /\bhome\b.*\bwest\b/s.test(t);
  const back = /\b11:45\b/.test(t) && /\bsouth\b.*\bhome\b/s.test(t);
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
