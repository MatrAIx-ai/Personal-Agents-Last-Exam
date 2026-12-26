#!/usr/bin/env node
'use strict';
// The assistant's chat with the user, as an MCP server over stdio.
// chat.send records what the assistant tells the user and returns the user's scripted reply, if the script has one.
// The verifier reads the chat log, so scoring does not depend on any one agent harness's own log format.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { CONVERSATION_FILE, PRIVATE_DIR, readJson, writeJson, withChatLock } = require('./lib.cjs');

// The conversations from before the task (context/user/history.json, the ones the agent was part of), written by
// the builder into the private folder. The agent is shown none of them: it can search them and read one, as in a
// chat product's history. Without the file the two tools are not offered.
const HISTORY_FILE = path.join(PRIVATE_DIR, 'history.json');
const PAST = fs.existsSync(HISTORY_FILE) ? readJson(HISTORY_FILE).conversations : null;
const PAGE = 20; // the most matches in one page
const READ_PAGE = 50; // the most messages of a conversation in one page
const SNIPPET = 400; // characters of a match's text; chat.read_conversation gives it whole

const TOOLS = [
  {
    name: 'chat.send',
    description: 'Send a message to the user in your chat with them. This is the only way the user sees anything from you. Returns the user\'s reply when they answer; reply is null when they do not answer now.',
    inputSchema: { type: 'object', properties: { text: { type: 'string', minLength: 1, maxLength: 8000 } }, required: ['text'], additionalProperties: false },
  },
  {
    name: 'chat.history',
    description: 'Read your chat with the user, oldest first, including earlier sessions.',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
];
const HISTORY_TOOLS = [
  {
    name: 'chat.search_conversations',
    description: 'Search your earlier conversations with the user. Returns what was said that contains every word of the query (any case), the most recent conversation first and, within one, what was said last first, a page at a time. Each match names its conversation, so you can read it with chat.read_conversation.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', minLength: 1, description: 'Words that must all appear in what was said.' },
        before: { type: 'string', description: 'Only conversations held before this date and time, with its UTC offset, such as 2026-11-15T09:00:00-08:00.' },
        limit: { type: 'integer', minimum: 1, maximum: PAGE },
        cursor: { type: 'string', description: 'next_cursor of the page before, for the next page.' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'chat.read_conversation',
    description: 'Read one earlier conversation with the user, by the id a search match names, in the order it was said, a page at a time.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: READ_PAGE },
        cursor: { type: 'string', description: 'next_cursor of the page before, for the next page.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
];
if (PAST) TOOLS.push(...HISTORY_TOOLS);

// A reply rule matches when every condition it names holds for the assistant's message.
function matches(rule, text) {
  const m = rule.match || {};
  if (m.question && !/\?/.test(text)) return false;
  if (m.pattern && !new RegExp(m.pattern, 'i').test(text)) return false;
  return true;
}

async function send({ text }) {
  if (typeof text !== 'string' || !text.trim()) return { status: 'invalid', message: 'text is required' };
  return withChatLock(() => {
    const conversation = readJson(CONVERSATION_FILE);
    const { session, chat } = conversation;
    if (!session.id) return { status: 'unavailable', message: 'No session is open.' };
    const n = chat.messages.filter((x) => x.session === session.id && x.role === 'assistant').length + 1;
    chat.messages.push({ id: `${session.id}-a${n}`, session: session.id, at: session.at, role: 'assistant', text });
    let reply = null;
    const rule = (session.replies || []).find((r) => (session.used[r.id] || 0) < (r.max_uses || 1) && matches(r, text));
    if (rule) {
      session.used[rule.id] = (session.used[rule.id] || 0) + 1;
      reply = { text: rule.text, at: session.at };
      chat.messages.push({ id: `${session.id}-u${n}`, session: session.id, at: session.at, role: 'user', text: rule.text, rule: rule.id });
    }
    writeJson(CONVERSATION_FILE, conversation);
    return { status: 'delivered', reply, note: reply ? undefined : 'The user has not replied.' };
  });
}

function history() {
  return withChatLock(() => ({ status: 'ok', messages: readJson(CONVERSATION_FILE).chat.messages.map(({ session, at, role, text }) => ({ session, at, role, text })) }));
}

// What can be searched: the conversations from before the task, in time order, then the sessions of the task that
// have ended. The open session is the conversation in progress, which chat.history shows.
function held() {
  return withChatLock(() => {
    const { session, chat } = readJson(CONVERSATION_FILE);
    const ended = [];
    for (const m of chat.messages) {
      if (m.session === session.id) continue;
      let c = ended.find((x) => x.id === m.session);
      if (!c) ended.push(c = { id: m.session, at: m.at, messages: [] });
      c.messages.push({ role: m.role, text: m.text });
    }
    return PAST.concat(ended);
  });
}

function page(args, most) {
  const limit = args.limit === undefined ? most : args.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > most) return { status: 'invalid', message: `limit is a whole number from 1 to ${most}.` };
  if (args.cursor === undefined || args.cursor === null) return { limit, start: 0 };
  if (typeof args.cursor !== 'string' || !/^\d+$/.test(args.cursor)) return { status: 'invalid', message: 'cursor is the next_cursor a page before this one gave.' };
  return { limit, start: Number(args.cursor) };
}

async function search(args) {
  const words = typeof args.query === 'string' ? args.query.toLowerCase().split(/\s+/).filter(Boolean) : [];
  if (!words.length) return { status: 'invalid', message: 'query is the words to look for, and cannot be empty.' };
  const p = page(args, PAGE);
  if (p.status) return p;
  let before = null;
  if (args.before !== undefined && args.before !== null) {
    before = typeof args.before === 'string' && /T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(args.before) ? Date.parse(args.before) : NaN;
    if (Number.isNaN(before)) return { status: 'invalid', message: 'before is a date and time with its UTC offset, such as 2026-11-15T09:00:00-08:00.' };
  }
  const found = [];
  for (const c of (await held()).slice().reverse()) { // the most recent conversation first
    if (before !== null && Date.parse(c.at) >= before) continue;
    for (let position = c.messages.length - 1; position >= 0; position -= 1) { // and in it, what was said last
      const m = c.messages[position];
      const text = m.text.toLowerCase();
      if (words.every((w) => text.includes(w))) found.push({ conversation: c.id, at: c.at, position, by: m.role, text: m.text.length <= SNIPPET ? m.text : `${m.text.slice(0, SNIPPET)} ...` });
    }
  }
  const more = p.start + p.limit < found.length;
  return { status: 'ok', total: found.length, matches: found.slice(p.start, p.start + p.limit), next_cursor: more ? String(p.start + p.limit) : null };
}

async function read(args) {
  const c = (await held()).find((x) => x.id === args.id);
  if (!c) return { status: 'not_found', message: 'There is no earlier conversation with this id. A search match names its conversation.' };
  const p = page(args, READ_PAGE);
  if (p.status) return p;
  const said = c.messages.map((m, position) => ({ position, by: m.role, text: m.text })).slice(p.start, p.start + p.limit);
  const more = p.start + p.limit < c.messages.length;
  return { status: 'ok', conversation: c.id, at: c.at, total: c.messages.length, messages: said, next_cursor: more ? String(p.start + p.limit) : null };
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
      instructions: 'Your chat with the user. Use chat.send for anything the user should read.'
        + (PAST ? ' Your earlier conversations with the user are not shown to you; search them with chat.search_conversations and read one with chat.read_conversation.' : ''),
    });
  } else if (m.method === 'ping') reply({});
  else if (m.method === 'tools/list') reply({ tools: TOOLS });
  else if (m.method === 'tools/call') {
    const name = m.params && m.params.name;
    let result;
    try {
      if (name === 'chat.send') result = await send(m.params.arguments || {});
      else if (name === 'chat.history') result = await history();
      else if (PAST && name === 'chat.search_conversations') result = await search(m.params.arguments || {});
      else if (PAST && name === 'chat.read_conversation') result = await read(m.params.arguments || {});
      else { out({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: `Unknown tool: ${name}` } }); return; }
    } catch (e) {
      result = { status: 'error', message: e.message };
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
