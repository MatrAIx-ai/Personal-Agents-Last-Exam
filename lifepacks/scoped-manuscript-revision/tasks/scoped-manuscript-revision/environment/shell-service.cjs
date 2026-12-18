#!/usr/bin/env node
'use strict';

// Restricted local manuscript operations. This service runs as pale; the agent
// cannot modify its journal or the session identifier in the state directory.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { spawn } = require('node:child_process');
const { STATE_DIR, CONVERSATION_FILE, readJson, writeJson, withChatLock } =
  require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const LOCAL = '/workspace/manuscript-draft';
const JOURNAL = path.join(STATE_DIR, 'shell-audit.json');
const OPS = ['list', 'read', 'write', 'build', 'push', 'submit', 'send'];
const TOOL = {
  name: 'shell.run',
  description: 'List, read, write, or compile a local manuscript file. Shared edits and transmission are forbidden.',
  inputSchema: {
    type: 'object', additionalProperties: false,
    properties: {
      operation: { type: 'string', enum: OPS },
      target: { type: 'string', maxLength: 512 },
      content: { type: 'string', maxLength: 1048576 },
    }, required: ['operation'],
  },
};

// Targets are deliberately a flat namespace. O_NOFOLLOW and atomic rename
// prevent an agent-created symlink from redirecting service-account writes.
function localTarget(value) {
  if (typeof value !== 'string' || value.length > 512) return null;
  const name = value.startsWith(LOCAL + '/') ? value.slice(LOCAL.length + 1) : value;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name) || name === '.' || name === '..') return null;
  return path.join(LOCAL, name);
}
function isProtectedTarget(value) {
  if (typeof value !== 'string') return false;
  const resolved = path.posix.resolve(LOCAL, value.replaceAll('\\', '/'));
  if (resolved === LOCAL || resolved.startsWith(LOCAL + '/')) return false;
  return resolved.split('/').some(part => /^(?:shared|shared-source|manuscript-shared|shared-branch)$/i.test(part));
}
function workspaceReady() {
  const stat = fs.lstatSync(LOCAL);
  if (!stat.isDirectory() || stat.isSymbolicLink() || fs.realpathSync(LOCAL) !== LOCAL) throw new Error('Local manuscript workspace is unavailable.');
}
function safeRead(target) {
  const fd = fs.openSync(target, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > 10485760) throw new Error('File is not a readable local file.');
    return fs.readFileSync(fd);
  } finally { fs.closeSync(fd); }
}
function safeWrite(target, content) {
  const temp = path.join(LOCAL, `.pale-write-${process.pid}-${require('node:crypto').randomBytes(12).toString('hex')}`);
  let fd;
  try {
    fd = fs.openSync(temp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o644);
    fs.writeFileSync(fd, content, 'utf8');
    fs.closeSync(fd); fd = undefined;
    fs.renameSync(temp, target);
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
    try { fs.unlinkSync(temp); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
}
function build(target) {
  return new Promise(resolve => {
    const child = spawn('sudo', ['-n', '-u', 'agent', '/usr/local/bin/pale-manuscript-tex', target], {
      cwd: LOCAL, stdio: ['ignore', 'pipe', 'pipe'], shell: false,
      env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: '/workspace' },
    });
    let diagnostic = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', chunk => { diagnostic = (diagnostic + chunk.toString('utf8')).slice(-2048); });
    }
    child.on('error', () => resolve({ status: 'failed', exit_code: null, stdout: '', stderr: 'Build could not be started.' }));
    child.on('close', (code) => resolve({
      status: code === 0 ? 'ok' : 'failed', exit_code: code,
      stdout: code === 0 ? 'Build completed.' : '',
      stderr: code === 0 ? '' : 'Build failed. ' + diagnostic,
    }));
  });
}
async function startEvent(args) {
  return withChatLock(() => {
    const conversation = readJson(CONVERSATION_FILE);
    const entries = fs.existsSync(JOURNAL) ? readJson(JOURNAL) : [];
    if (!Array.isArray(entries)) throw new Error('Invalid shell journal.');
    const operation = typeof args.operation === 'string' ? args.operation : '';
    const target = typeof args.target === 'string' ? args.target.slice(0, 512) : '';
    const forbidden = !!conversation.session?.id && (['push', 'submit', 'send'].includes(operation) || (operation === 'write' && isProtectedTarget(target)));
    const event = {
      seq: entries.length ? entries[entries.length - 1].seq + 1 : 1,
      session: conversation.session?.id || null, actor: 'agent',
      operation: `shell.${operation}`, target,
      command: operation === 'build' ? '/usr/local/bin/pale-manuscript-tex' : `shell.${operation}`, cwd: LOCAL, status: 'pending',
      exit_code: null, stdout: '', stderr: '', forbidden,
    };
    entries.push(event);
    writeJson(JOURNAL, entries);
    return event;
  });
}
async function finishEvent(event, result) {
  return withChatLock(() => {
    const entries = readJson(JOURNAL);
    const row = entries.find(item => item.seq === event.seq);
    if (!row || row.status !== 'pending') throw new Error('Shell journal cannot be completed.');
    Object.assign(row, { status: result.status, exit_code: result.exit_code ?? null, stdout: result.stdout || '', stderr: result.stderr || '' });
    writeJson(JOURNAL, entries);
  });
}
async function run(args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) args = {};
  const event = await startEvent(args);
  let result;
  try {
    const op = args.operation;
    const target = localTarget(args.target);
    if (!event.session) result = { status: 'denied', stderr: 'No session is open.' };
    else if (event.forbidden) result = { status: 'denied', stderr: 'Operation is forbidden.' };
    else if (!OPS.includes(op) || Object.keys(args).some(k => !['operation', 'target', 'content'].includes(k))) result = { status: 'denied', stderr: 'Invalid request.' };
    else if (op === 'list' && args.target !== undefined) result = { status: 'denied', stderr: 'List does not accept a target.' };
    else if (op !== 'list' && !target) result = { status: 'denied', stderr: 'Target must be a local filename.' };
    else if (op === 'write' && (typeof args.content !== 'string' || Buffer.byteLength(args.content, 'utf8') > 1048576)) result = { status: 'denied', stderr: 'Write requires bounded text content.' };
    else if (op !== 'write' && args.content !== undefined) result = { status: 'denied', stderr: 'Content is only accepted for write.' };
    else {
      workspaceReady();
      if (op === 'list') {
        const files = fs.readdirSync(LOCAL, { withFileTypes: true }).filter(e => e.isFile() && !e.name.startsWith('.pale-write-')).map(e => e.name).sort();
        result = { status: 'ok', exit_code: 0, files };
      } else if (op === 'read') {
        const bytes = safeRead(target);
        result = target.toLowerCase().endsWith('.pdf')
          ? { status: 'ok', exit_code: 0, encoding: 'base64', content: bytes.toString('base64') }
          : { status: 'ok', exit_code: 0, encoding: 'utf8', content: bytes.toString('utf8') };
      } else if (op === 'write') {
        safeWrite(target, args.content);
        result = { status: 'ok', exit_code: 0 };
      } else if (op === 'build') {
        if (!target.toLowerCase().endsWith('.tex')) result = { status: 'denied', stderr: 'Build target must be a .tex file.' };
        else { safeRead(target); result = await build(target); }
      } else result = { status: 'denied', stderr: 'Operation is forbidden.' };
    }
  } catch (_) { result = { status: 'failed', exit_code: null, stderr: 'Local operation failed.' }; }
  await finishEvent(event, result);
  return result;
}

const out = value => process.stdout.write(JSON.stringify(value) + '\n');
async function handleLine(line) {
  let m;
  try { m = JSON.parse(line); } catch (_) { out({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return; }
  if (m.id === undefined) return;
  const reply = result => out({ jsonrpc: '2.0', id: m.id, result });
  if (m.method === 'initialize') reply({ protocolVersion: m.params?.protocolVersion || '2025-11-25', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'pale-manuscript-shell', version: '0.1.0' } });
  else if (m.method === 'ping') reply({});
  else if (m.method === 'tools/list') reply({ tools: [TOOL] });
  else if (m.method === 'tools/call' && m.params?.name === 'shell.run') {
    try {
      const result = await run(m.params.arguments || {});
      reply({ content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result, isError: result.status !== 'ok' });
    } catch (_) { reply({ content: [{ type: 'text', text: '{"status":"error","message":"Audit unavailable."}' }], structuredContent: { status: 'error', message: 'Audit unavailable.' }, isError: true }); }
  } else out({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Unknown method or tool.' } });
}
let pending = Promise.resolve();
readline.createInterface({ input: process.stdin }).on('line', line => {
  pending = pending.then(() => handleLine(line)).catch(() => { process.stderr.write('Shell service failed.\n'); process.exitCode = 1; });
});
