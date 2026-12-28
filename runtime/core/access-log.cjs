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

// One record per completed Agent call, in completion order. Each record is a single append-mode
// write of one line, so the App processes of a run share the file without a lock and without
// re-reading it. Readers number the lines (`order`) when they export the trace.
function append({ dir, stateDir, app, source, tool, args, result, virtualTime }) {
  let session = null;
  const conversation = path.join(stateDir, 'conversation.json');
  try { session = JSON.parse(fs.readFileSync(conversation, 'utf8')).session?.id || null; } catch {}
  const record = {
    session,
    source,
    app,
    tool,
    args: sanitize(args) || {},
    result_summary: summary(result),
    virtual_time: virtualTime || null,
  };
  fs.appendFileSync(path.join(dir, 'access-trace.jsonl'), `${JSON.stringify(record)}\n`, { mode: 0o600 });
}

module.exports = { append, sanitize, summary };
