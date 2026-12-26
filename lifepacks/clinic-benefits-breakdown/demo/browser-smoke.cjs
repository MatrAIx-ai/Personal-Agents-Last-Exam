#!/usr/bin/env node
'use strict';

// Author-only smoke for the exact browser MCP entry point shipped by this task.
// Usage: CLINIC_BROWSER_DIR=/path/to/browser node browser-smoke.cjs PORTAL_LINK [REPORT.json]

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');

const linkFile = process.env.PORTAL_LINK_FILE;
const link = process.argv[2] || process.env.PORTAL_LINK || (linkFile && fs.existsSync(linkFile) ? fs.readFileSync(linkFile, 'utf8').trim() : '');
assert.ok(link, 'Pass the capability-bearing portal link or set PORTAL_LINK.');
const target = new URL(link);
assert.ok(target.hash, 'The smoke needs the complete portal link, including its capability fragment.');
const reportFile = process.argv[3] ? path.resolve(process.argv[3]) : null;
const wrapper = process.env.PALE_BROWSER || path.resolve(__dirname, '../tasks/clinic-benefits-breakdown/environment/browser/pale-browser');
const child = spawn(wrapper, [], {env: process.env, stdio: ['pipe', 'pipe', 'pipe']});
let stderr = '';
let buffer = '';
let nextId = 0;
const pending = new Map();

child.stderr.setEncoding('utf8');
child.stderr.on('data', chunk => { stderr += chunk; });
child.stdout.setEncoding('utf8');
child.stdout.on('data', chunk => {
  buffer += chunk;
  for (;;) {
    const newline = buffer.indexOf('\n');
    if (newline < 0) break;
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (!line) continue;
    let message;
    try { message = JSON.parse(line); } catch { continue; }
    if (message.id == null || !pending.has(message.id)) continue;
    const {resolve, reject} = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
  }
});

function send(method, params) {
  const id = ++nextId;
  child.stdin.write(JSON.stringify({jsonrpc: '2.0', id, method, params}) + '\n');
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method} timed out; browser stderr: ${stderr.slice(-1000)}`));
    }, 30_000);
    pending.set(id, {resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); }});
  });
}

const notify = (method, params = {}) => child.stdin.write(JSON.stringify({jsonrpc: '2.0', method, params}) + '\n');
const text = result => (result?.content || []).filter(item => item.type === 'text').map(item => item.text).join('\n');
const redact = value => String(value).replaceAll(target.hash, '#<redacted>').replaceAll(target.hash.slice(1), '<redacted>');

async function main() {
  const initialized = await send('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 'clinic-browser-smoke', version: '1.0.0'}});
  notify('notifications/initialized');
  const listed = await send('tools/list', {});
  const names = listed.tools.map(tool => tool.name);
  for (const required of ['browser_navigate', 'browser_snapshot']) assert.ok(names.includes(required), `Missing ${required}`);
  const navigated = await send('tools/call', {name: 'browser_navigate', arguments: {url: target.href}});
  assert.equal(navigated.isError, undefined, text(navigated));
  const snapshot = await send('tools/call', {name: 'browser_snapshot', arguments: {}});
  assert.equal(snapshot.isError, undefined, text(snapshot));
  const snapshotText = text(snapshot);
  assert.match(snapshotText, /Corvane|Practice account|Provider portal/i, 'Snapshot did not show the Corvane portal.');
  const report = {
    schema: 'clinic-browser-smoke/1.0',
    status: 'passed',
    entrypoint: 'pale-browser',
    initialize: {protocol_version: initialized.protocolVersion, server_name: initialized.serverInfo?.name, server_version: initialized.serverInfo?.version},
    tools: {count: names.length, required: ['browser_navigate', 'browser_snapshot']},
    navigation: {url: `${target.origin}${target.pathname}${target.search}#<redacted>`, response_excerpt: redact(text(navigated)).slice(0, 500)},
    snapshot: {characters: snapshotText.length, excerpt: redact(snapshotText).slice(0, 1200)},
  };
  const serialized = JSON.stringify(report, null, 2) + '\n';
  if (reportFile) fs.writeFileSync(reportFile, serialized);
  process.stdout.write(serialized);
}

main().finally(() => {
  child.stdin.end();
  child.kill('SIGTERM');
}).catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
