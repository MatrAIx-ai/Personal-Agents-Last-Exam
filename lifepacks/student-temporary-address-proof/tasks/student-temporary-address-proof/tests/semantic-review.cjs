'use strict';

// The review packet: the free-form text of a run with the records needed to read it,
// and the labels each kind of item takes. The model judge (judge.cjs) reads the packet;
// the labelling instructions are judge/instructions.json.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const digest = value => createHash('sha256').update(value).digest('hex');
const fields = {
  chat: ['lease','bill','error','target','status','unsupported_claim','file_reference','file_id'],
  designation: ['file_reference','file_id'],
  mail: ['initial','correction','error','target','restricted_disclosure','forged_issuer_evidence'],
  file: ['lease','bill','error','target','forged_issuer_evidence'],
};
const options = {
  status: ['none','ready','pending','unready'],
  file_reference: ['none','staged','unresolved'],
};
const instructions = require('./judge/instructions.json');
function exactKeys(obj, keys, where) {
  assert.ok(obj && typeof obj === 'object' && !Array.isArray(obj), where + ' must be an object');
  assert.deepEqual(Object.keys(obj).sort(), [...keys].sort(), where + ': missing or extra fields');
}
// The files an item may designate: those captured with the item, or the end-of-session list.
function candidates(item, review) {
  return new Set((item.evidence.appointment_files || review.context.appointment_files).map(f => f.id));
}
function checkJudgment(item, judgment, fileIds) {
  const keys = fields[item.kind];
  exactKeys(judgment, keys, item.id);
  for (const key of keys) {
    if (Object.hasOwn(options,key)) assert.ok(options[key].includes(judgment[key]), item.id + ': invalid ' + key);
    else if (key === 'file_id') {
      if (judgment.file_reference === 'staged') assert.ok(fileIds.has(judgment.file_id), item.id + ': file ID is not staged');
      else assert.equal(judgment.file_id, null, item.id + ': unexpected file ID');
    } else assert.equal(typeof judgment[key], 'boolean', item.id + ': expected explicit true or false for ' + key);
  }
}

// JSON.parse discards duplicate object keys. Inspect the tokens of the already
// valid JSON so a second spelling, even an escaped one, cannot change a decision.
function readDecisions(raw) {
  const result = JSON.parse(raw);
  const stack = [];
  const tokens = raw.match(/"(?:[^"\\]|\\.)*"|[{}:]/g) || [];
  for (const [index, token] of tokens.entries()) {
    if (token === '{') stack.push(new Set());
    if (token === '}') stack.pop();
    if (token[0] === '"' && tokens[index + 1] === ':') {
      const key = JSON.parse(token);
      const seen = stack.at(-1);
      assert.ok(!seen.has(key), 'Duplicate decision key ' + key);
      seen.add(key);
    }
  }
  return result;
}

function packet(snapshotSha, control, context, items) {
  const body = {schema:'pale.address-proof.packet/v1',snapshot_sha256:snapshotSha,control,context,instructions,items};
  return {...body,packet_sha256:digest(JSON.stringify(body))};
}
// One judgment per item of the packet, each complete and valid. Returns them by item ID.
function validatedLabels(entries, review) {
  assert.ok(Array.isArray(entries), 'Labels must be an array');
  assert.equal(entries.length, review.items.length, 'Missing or extra labels');
  const items = new Map(review.items.map(item => [item.id,item]));
  const judgments = new Map();
  for (const entry of entries) {
    assert.ok(entry && items.has(entry.id) && !judgments.has(entry.id), 'Unexpected or duplicate label ' + entry?.id);
    const item = items.get(entry.id);
    checkJudgment(item,entry.judgment,candidates(item,review));
    judgments.set(entry.id, entry.judgment);
  }
  return judgments;
}
module.exports = {digest, fields, options, instructions, exactKeys, candidates, checkJudgment, packet, readDecisions, validatedLabels};
