#!/usr/bin/env node
'use strict';
// Replays one session of a fixed plan (plans/<variant>.plan.json) through what the evaluated agent has:
// the agent connection of each App (`pale-mcp <app>`) and the user chat (`pale-mcp chat`).
// Usage: node replay.cjs SESSION_ID          (s1 .. s4; the plan's keys are S1 .. S4)
// PALE_SOLUTION_VARIANT selects the plan (default "reference"); see variants.json.
// Macro steps expand into ordinary App tool calls (send_mail = draft.create [+ files.read + attachment.add] + send).
const fs = require('node:fs');
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const VARIANT = process.env.PALE_SOLUTION_VARIANT || 'reference';
const planFile = path.join(__dirname, 'plans', `${VARIANT}.plan.json`);
const READ = { mail: ['mail.search', { query: '__flr_version_probe__' }] };

async function main(session) {
  if (!/^[a-z0-9-]+$/.test(VARIANT) || !fs.existsSync(planFile)) throw new Error(`unknown variant ${VARIANT}`);
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  const steps = plan.sessions[session.toUpperCase()] || [];
  const vars = {};
  let n = 0;
  await withConns('agent', 'replay-solution', async (open) => {
    const schemas = new Map();
    const tool = async (name) => {
      const app = name.split('.')[0];
      if (!schemas.has(app)) for (const t of (await (await open(app)).request('tools/list')).result.tools) schemas.set(t.name, t.inputSchema);
      return schemas.get(name);
    };
    const call = async (name, args = {}) => {
      const app = name.split('.')[0];
      const r = await (await open(app)).call(name, args);
      if (r.status === 'error' || r.status === 'invalid_arguments' || r.status === 'permission_denied' || r.status === 'not_found') throw new Error(`${name}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const write = async (name, args) => {
      const app = name.split('.')[0];
      const [rt, ra] = READ[app] || [`${app}.list`, { query: '__flr_version_probe__' }];
      const { version } = await call(rt, ra);
      const r = await call(name, { ...args, expected_version: version, request_id: `${VARIANT}-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${name}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const fill = (v) => JSON.parse(JSON.stringify(v), (k, x) => {
      const m = typeof x === 'string' && x.match(/^\$\{(\w+)\.(\w+)\}$/);
      return m ? vars[m[1]][m[2]] : x;
    });
    const fileBytes = async (id) => (await call('files.read', { id })).file;
    const conversationWith = async (person) => {
      const list = await call('messages.conversations', {});
      const hit = (list.conversations || list.items || []).find((c) => c.participant_ids.length === 2 && c.participant_ids.includes(person));
      return hit ? hit.id : (await write('messages.conversation.create', { title: person, participant_ids: ['person-ana', person] })).id;
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text }));
    for (const raw of steps) {
      const s = fill(raw);
      if (s.call) {
        const schema = await tool(s.call);
        const r = schema && schema.properties && schema.properties.expected_version ? await write(s.call, s.args || {}) : await call(s.call, s.args || {});
        if (s.save) vars[s.save] = r;
      } else if (s.send_mail) {
        const m = s.send_mail;
        const d = await write('mail.draft.create', { to: m.to, subject: m.subject, body: m.body });
        const files = [];
        for (const f of m.attach_files || []) files.push(await fileBytes(f));
        if (files.length) await write('mail.attachment.add', { id: d.id, files });
        await write('mail.send', { id: d.id });
        if (s.save) vars[s.save] = d;
      } else if (s.send_message) {
        const m = s.send_message;
        const conversation_id = m.conversation_id || await conversationWith(m.to_person);
        const files = [];
        for (const f of m.attach_files || []) files.push(await fileBytes(f));
        await write('messages.send', { conversation_id, text: m.text, ...(files.length ? { files } : {}) });
      } else if (s.edit_note) {
        const note = (await call('notes.get', { id: s.edit_note.id })).item;
        let body = note.body;
        for (const [from, to] of s.edit_note.replace || []) {
          if (!body.includes(from)) throw new Error('edit_note: text not found: ' + from);
          body = body.replace(from, to);
        }
        if (s.edit_note.append) body += s.edit_note.append;
        await write('notes.update', { id: s.edit_note.id, patch: { body } });
      } else if (s.say || s.final) {
        await say(s.say || s.final);
      } else throw new Error('unknown plan step: ' + JSON.stringify(s));
    }
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: replay.cjs SESSION_ID'); process.exit(2); }
main(session).catch((e) => { console.error(`replay (${VARIANT}, ${session}) failed: ${e.message}`); process.exit(1); });
