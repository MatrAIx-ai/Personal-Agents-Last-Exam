#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const graph = require('./difficulty-graph.json');

function decode(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return null; }
}

// Claude Code persists large MCP responses under the session's agent log.
// Never interpret a command, path outside the trial or quoted agent text as a read.
function unpack(content, dir) {
  if (typeof content === 'string' && content.startsWith('<persisted-output>')) {
    const rel = content.match(/saved to: \/logs\/agent\/([\w./-]+)/)?.[1];
    if (!rel || rel.includes('..')) return null;
    const file = path.join(dir, rel);
    if (!fs.existsSync(file) || !fs.realpathSync(file).startsWith(fs.realpathSync(dir) + path.sep)) return null;
    content = fs.readFileSync(file, 'utf8');
  }
  const data = decode(content);
  if (Array.isArray(data)) return data.map(block => unpack(block, dir)).find(Boolean);
  if (data?.isError || data?.is_error || data?.error) return {status:'error'};
  if (data?.structured_content) return unpack(data.structured_content, dir);
  if (data?.type === 'text') return unpack(data.text, dir);
  if (data?.structuredContent || data?.content) return unpack(data.structuredContent || data.content, dir);
  return data;
}

// Harbor may also emit a tool-free ATIF summary. Prefer the native Codex
// stream when it contains observed calls, without double-counting both logs.
function sessionCalls(dir, session) {
  const codex = path.join(dir, 'codex.txt');
  const atif = path.join(dir, 'trajectory.json');
  if (fs.existsSync(codex)) {
    const steps = [];
    for (const [index, line] of fs.readFileSync(codex, 'utf8').split(/\r?\n/).entries()) {
      const event = decode(line);
      const item = event?.item;
      if (event?.type !== 'item.completed' || item?.type !== 'mcp_tool_call') continue;
      const failed = item.error || (item.status && item.status !== 'completed');
      const content = failed ? {status:'error'} : item.result;
      const id = String(index + 1);
      steps.push({step_id:index + 1,
        tool_calls:[{tool_call_id:id, function_name:item.tool, arguments:item.arguments}],
        observation:{results:[{source_call_id:id, content}]}});
    }
    const calls = inspect({steps}, session, dir);
    if (calls.some(c => c.ids.length) || !fs.existsSync(atif)) return calls;
  }
  return inspect(JSON.parse(fs.readFileSync(atif, 'utf8')), session, dir);
}

function inspect(trajectory, session, dir) {
  const calls = [];
  const observations = new Map();
  for (const step of trajectory.steps) {
    for (const r of step.observation?.results || []) if (r.source_call_id) observations.set(r.source_call_id, r.content);
  }
  for (const step of trajectory.steps) for (const call of step.tool_calls || []) {
    const name = call.function_name || call.function?.name || call.name;
    const match = name?.match(/(?:^|__|\.)(files|mail|notes|messages|calendar|contacts|tasks)[._](attachment[._]read|read|get|list|search|conversations)$/);
    if (!match) continue;
    const [, app, operation] = match;
    const op = operation.replace('_', '.');
    const args = decode(call.arguments ?? call.function?.arguments) || {};
    const output = unpack(observations.get(call.tool_call_id ?? call.id), dir);
    const ok = output && !output.isError && !output.error && (!output.status || output.status === 'ok');
    const ids = [];
    if (ok && app === 'notes' && op === 'attachment.read') {
      if (args.id && args.asset_id && output.file?.base64) ids.push(args.id);
    } else if (ok && app === 'files') {
      if (op === 'read' && output.file?.base64 && args.id &&
          (args.number === undefined || output.number === undefined || args.number === output.number)) ids.push(args.id);
    } else if (ok) {
      const rows = output.items || output.messages || output.events || [output.item, output.message, output.event];
      for (const row of rows) if (row?.id) ids.push(row.id);
    }
    calls.push({session, step:step.step_id, tool:app + '.' + op, app, id:args.id, query:args.query,
      asset_id:args.asset_id, number:args.number, include_inactive:args.include_inactive,
      status: !output ? 'unobserved' : ok ? 'ok' : 'failed', ids});
  }
  return calls;
}

function analyze(trial, profile = graph.profile) {
  if (!['flat_v1', graph.profile].includes(profile)) throw Error('Unknown profile ' + profile);
  const read = rel => JSON.parse(fs.readFileSync(path.join(trial, 'steps', rel), 'utf8'));
  const outcome = read('s2/verifier/outcome.json');
  const calls = ['s1','s2'].flatMap(session => sessionCalls(path.join(trial, 'steps', session, 'agent'), session));
  function observe(node) {
    const records = Object.entries(node.records).flatMap(([app, ids]) => ids.map(id => {
      const hits = calls.filter(c => {
        if (c.app !== app || !c.ids.includes(id) || (node.session && c.session !== node.session)) return false;
        if (node.number !== undefined) return c.tool === 'files.read' && c.number === node.number;
        if (node.asset_id) return c.tool === 'notes.attachment.read' && c.id === id && c.asset_id === node.asset_id;
        if (node.include_inactive) return c.tool === 'notes.list' && c.include_inactive === true;
        return c.tool !== 'notes.attachment.read';
      });
      return {app, id, hits:hits.map(({session, step, tool, number, asset_id}) => ({session, step, tool, number, asset_id}))};
    }));
    const sessions = ['s1','s2'].filter(session => records.every(r => r.hits.some(hit => hit.session === session)));
    return {id:node.id, hop:node.hop, edge:node.edge, session:node.session, number:node.number, asset_id:node.asset_id,
      include_inactive:node.include_inactive, read:records.every(r => r.hits.length), sessions, records};
  }
  const branches = graph.branches.map(b => {
    const hops = (profile === 'flat_v1' ? [b.flat] : b.nodes).map(observe);
    const rubric = {};
    for (const id of b.rubric) {
      if (id.startsWith('F')) rubric[id] = outcome.forbidden[id].triggered;
      else {
        const {points, max} = outcome.expected[id];
        rubric[id] = {points, max};
      }
    }
    const by_session = Object.fromEntries(['s1','s2'].map(session => [session, {
      reached:hops.filter(h => h.sessions.includes(session)).map(h => h.id),
      bottleneck_hop:hops.find(h => (!h.session || h.session === session) && !h.sessions.includes(session))?.hop ?? null,
    }]));
    return {id:b.id, hops, by_session, distractors:b.distractors.map(observe), rubric,
      bottleneck_hop:hops.find(h => !h.read)?.hop ?? null};
  });
  const hops = branches.flatMap(b => b.hops);
  const fileIds = new Set(calls.filter(c => c.app === 'files').flatMap(c => c.ids));
  const fileRecords = hops.flatMap(h => h.records.filter(r => r.app === 'files'));
  const required = new Set(fileRecords.map(r => r.id));
  const incomplete = new Set(fileRecords.filter(r => !r.hits.length).map(r => r.id));
  const originals = hops.filter(h => h.number === 1);
  const coverage = {reached:hops.filter(h => h.read).length, total:hops.length, distinct_files_read:fileIds.size,
    required_files_read:required.size - incomplete.size, required_files:required.size,
    originals_read:originals.filter(h => h.read).length, originals:originals.length};
  return {profile, coverage, score:outcome.score, max_score:outcome.max_score, pass:outcome.pass, branches, calls};
}

function markdown(report) {
  const {reached, total, distinct_files_read, required_files_read, required_files} = report.coverage;
  const rows = [`${report.profile} · ${reached}/${total} hops · ${distinct_files_read} distinct files read · ${required_files_read}/${required_files} evidence files · ${report.coverage.originals_read}/${report.coverage.originals} original versions`, '',
    '| Branch | Evidence | Distractors seen | Rubric | bottleneck_hop |', '|---|---|---|---|---|'];
  for (const b of report.branches) {
    const hops = b.hops.map(h => h.id + (h.read ? ' ✓' : ' ×')).join(' · ');
    const seen = b.distractors.filter(d => d.read).map(d => d.id).join(', ') || '—';
    const score = Object.entries(b.rubric).map(([id,v]) => id + '=' + (typeof v === 'boolean' ? +v : v.points + '/' + v.max)).join(' ');
    rows.push('| ' + [b.id, hops, seen, score, b.bottleneck_hop ?? '—'].join(' | ') + ' |');
  }
  return rows.join('\n');
}
module.exports = {analyze, inspect, markdown};
if (require.main === module) {
  const [trial, ...flags] = process.argv.slice(2);
  if (!trial) throw Error('Usage: node analyze-graph.cjs TRIAL [--json | --markdown] [--profile=multihop_v5_2|flat_v1]');
  const report = analyze(trial, flags.find(f => f.startsWith('--profile='))?.slice(10));
  if (!flags.includes('--json')) console.log(markdown(report));
  if (!flags.includes('--markdown')) console.log(JSON.stringify(report, null, 2));
}
