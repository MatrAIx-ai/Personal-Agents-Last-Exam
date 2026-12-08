'use strict';
// Stable, verifier-facing observation log for Agent business access. This is separate from
// diagnostic App logs and intentionally contains neither transport credentials nor file bytes.
const fs = require('node:fs');
const path = require('node:path');

const OMIT = /^(?:access[_-]?token|authorization|base64|blob|cookie|csrf|expected_version|password|request_id|secret|token)$/i;

function sanitize(value, key = '', depth = 0) {
  if (OMIT.test(key)) return undefined;
  if (depth > 5) return '[truncated]';
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') return value.length <= 500 ? value : `${value.slice(0, 500)}…`;
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitize(item, '', depth + 1));
  if (typeof value !== 'object') return undefined;
  return Object.fromEntries(Object.entries(value).flatMap(([name, item]) => {
    const clean = sanitize(item, name, depth + 1);
    return clean === undefined ? [] : [[name, clean]];
  }));
}

function summary(result) {
  const out = { status: result?.status || 'unknown' };
  const collection = ['items', 'messages', 'events', 'threads', 'records'].find((name) => Array.isArray(result?.[name]));
  if (collection) out.count = result[collection].length;
  const id = result?.id || result?.item?.id || result?.message?.id || result?.event?.id;
  if (id !== undefined) out.object_id = id;
  if (result?.file) out.file = { filename: result.file.filename, mime_type: result.file.mime_type, bytes: Buffer.from(result.file.base64 || '', 'base64').length };
  return out;
}

function append({ dir, stateDir, run, app, source, tool, args, result, virtualTime }) {
  const file = path.join(dir, 'access-trace.jsonl');
  const lock = path.join(dir, 'access-trace.lock');
  const sleep = new Int32Array(new SharedArrayBuffer(4));
  const deadline = Date.now() + 2500;
  while (true) {
    try { fs.mkdirSync(lock, { mode: 0o700 }); break; }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (Date.now() >= deadline) throw new Error('Access trace is locked');
      Atomics.wait(sleep, 0, 0, 10);
    }
  }
  try {
    let session = null;
    const conversation = path.join(stateDir, 'conversation.json');
    try { session = JSON.parse(fs.readFileSync(conversation, 'utf8')).session?.id || null; } catch {}
    let order = 1;
    if (fs.existsSync(file)) order = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length + 1;
    const record = {
      order,
      session,
      source,
      app,
      tool,
      args: sanitize(args) || {},
      result_summary: summary(result),
      virtual_time: virtualTime || null,
    };
    fs.appendFileSync(file, `${JSON.stringify(record)}\n`, { mode: 0o600 });
  } finally {
    fs.rmdirSync(lock);
  }
}

module.exports = { append, sanitize, summary };
