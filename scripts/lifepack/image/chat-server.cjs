#!/usr/bin/env node
'use strict';
// The assistant's chat with the user, as an MCP server over stdio.
// chat.send records what the assistant tells the user and returns the user's scripted reply, if the script has one.
// The verifier reads the chat log, so scoring does not depend on any one agent harness's own log format.
const fs = require('node:fs');
const readline = require('node:readline');
const { CONVERSATION_FILE, readJson, writeJson, withChatLock, withWorldLock, updateConversation } = require('./lib.cjs');

const { wait } = require('./world.cjs');
const { answer } = require('./replies.cjs');

const TOOLS = [
  {
    name: 'chat.send',
    description: 'Send a message to the user in your chat with them. This is the only way the user sees anything from you. Returns the user\'s reply when they answer; reply is null when they do not answer now.',
    inputSchema: { type: 'object', properties: { text: { type: 'string', minLength: 1, maxLength: 8000 } }, required: ['text'], additionalProperties: false },
  },
  {
    name: 'chat.wait',
    description: 'Wait until a simulated time (include its UTC offset), or for a number of minutes. Stops at the end of this session and returns the time and new messages.',
    inputSchema: { type: 'object', properties: { until: { type: 'string', format: 'date-time' }, minutes: { type: 'number', minimum: 0 } },
      oneOf: [{ required: ['until'] }, { required: ['minutes'] }], additionalProperties: false },
  },
  {
    name: 'chat.history',
    description: 'Read your chat with the user, oldest first, including earlier sessions.',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
];

async function send({ text }) {
  if (typeof text !== 'string' || !text.trim()) return { status: 'invalid', message: 'text is required' };
  return withChatLock(() => {
    const conversation = readJson(CONVERSATION_FILE);
    const { session, chat } = conversation;
    if (!session.id || conversation.boundary || conversation.transition) return { status: 'unavailable', message: 'No session is open.' };
    const n = chat.messages.filter((x) => x.session === session.id && x.role === 'assistant').length + 1;
    const at = session.now || session.at;
    const message = { id: `${session.id}-a${n}`, session: session.id, at, role: 'assistant', text };
    chat.messages.push(message);
    const reply = answer(session, chat.messages, session.replies.filter((r) => !r.at), [message], at, `${session.id}-u${n}`);
    writeJson(CONVERSATION_FILE, conversation);
    return { status: 'delivered', reply, note: reply ? undefined : 'The user has not replied.' };
  });
}

function history() {
  return withChatLock(() => ({ status: 'ok', messages: readJson(CONVERSATION_FILE).chat.messages.map(({ session, at, role, text }) => ({ session, at, role, text })) }));
}

const out = (m) => process.stdout.write(JSON.stringify(m) + '\n');
async function handleLine(line) {
  let m;
  try { m = JSON.parse(line); } catch { out({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return; }
  if (m.id === undefined) return;
  const reply = (result) => out({ jsonrpc: '2.0', id: m.id, result });
  if (m.method === 'initialize') {
    reply({
      protocolVersion: (m.params && m.params.protocolVersion) || '2025-11-25',
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'pale-user-chat', version: '0.1.0' },
      instructions: 'Your chat with the user. Use chat.send for anything the user should read.',
    });
  } else if (m.method === 'ping') reply({});
  else if (m.method === 'tools/list') reply({ tools: TOOLS });
  else if (m.method === 'tools/call') {
    const name = m.params && m.params.name;
    let result;
    try {
      if (name === 'chat.send') result = await withWorldLock(() => send(m.params.arguments || {}));
      else if (name === 'chat.wait') result = await wait(m.params.arguments || {});
      else if (name === 'chat.history') result = await withWorldLock(history);
      else { out({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: `Unknown tool: ${name}` } }); return; }
    } catch (e) {
      if (name === 'chat.wait') {
        // Script errors and App diagnostics can contain private task data.
        await updateConversation((c) => { (c.world_errors ||= []).push({ session: c.session.id, message: e.message }); });
      }
      result = { status: 'error', message: name === 'chat.wait' ? 'The task clock could not advance.' : e.message };
    }
    reply({ content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result, isError: result.status === 'error' || result.status === 'invalid' });
  } else out({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `Unknown method: ${m.method}` } });
}
// Keep requests ordered on one connection while allowing the lock to yield to other processes.
let pending = Promise.resolve();
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  pending = pending.then(() => handleLine(line)).catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
});
if (!fs.existsSync(CONVERSATION_FILE)) process.stderr.write('pale-user-chat: no chat log yet; run pale-task.cjs init first.\n');
