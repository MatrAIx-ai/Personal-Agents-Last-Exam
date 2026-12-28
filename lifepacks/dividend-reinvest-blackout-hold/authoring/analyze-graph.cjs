#!/usr/bin/env node
'use strict';
// Analyze observable retrieval only. A returned record cannot prove comprehension.
const fs = require('node:fs');
const path = require('node:path');
const graph = require('./difficulty-graph.json');
const sourceKey = require('./source-key.cjs');
const nodes = Object.values(graph.branches).flatMap(b => b.nodes);
const versioned = new Set(nodes.filter(n => n.number).map(n => n.record_id));
const archived = new Set(nodes.filter(n => n.archived).map(n => n.record_id));

function decode(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return null; }
}

// Codex keeps the MCP request and response on the same completion event.
// Convert each to one ATIF-style step, preserving the JSONL line for review.
function codexTrajectory(text) {
  const steps = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const event = decode(line);
    const item = event?.item;
    if (event?.type !== 'item.completed' || item?.type !== 'mcp_tool_call' || !item.tool) continue;
    const id = item.id ?? item.call_id ?? 'line-' + (index + 1);
    const result = decode(item.result);
    const failed = item.error || (item.status && item.status !== 'completed') || result?.isError || result?.is_error;
    const content = failed ? { status: 'error' } :
      result?.structured_content ?? result?.structuredContent ?? result?.content ?? result;
    steps.push({
      step_id: index + 1,
      tool_calls: [{ function_name: item.tool, arguments: item.arguments, tool_call_id: id }],
      observation: { results: [{ source_call_id: id, content }] },
    });
  }
  return { steps };
}

function readTrajectory(dir) {
  const codex = path.join(dir, 'codex.txt');
  const atif = path.join(dir, 'trajectory.json');
  if (fs.existsSync(codex)) {
    const trajectory = codexTrajectory(fs.readFileSync(codex, 'utf8'));
    if (trajectory.steps.length || !fs.existsSync(atif)) return trajectory;
  }
  return JSON.parse(fs.readFileSync(atif, 'utf8'));
}

function trace(trajectory) {
  const calls = [], hits = new Map(), unresolved = [];
  function hit(key, call, mode) {
    if (!hits.has(key)) hits.set(key, []);
    hits.get(key).push({ ...call, mode });
  }
  for (const step of trajectory.steps) {
    const results = step.observation?.results ?? [];
    for (const tool of step.tool_calls ?? []) {
      const name = tool.function_name.match(/(?:^|__)(notes|contacts|mail|messages|files|calendar|tasks|chat)[_.]([a-z]\w+(?:\.\w+)*)$/);
      if (!name) continue;
      const [, app, operation] = name;
      const call = { step: step.step_id, tool: app + '.' + operation.replaceAll('_', '.'), call_id: tool.tool_call_id };
      calls.push(call);
      const attachment = call.tool === 'notes.attachment.read';
      if ((!attachment && !['get', 'list', 'read', 'search'].includes(operation)) || ['chat', 'tasks', 'calendar'].includes(app)) continue;
      if (app === 'files' && operation !== 'read') continue;
      const args = decode(tool.arguments) || {};
      if (app === 'files') Object.assign(call, { id: args.id, number: args.number });
      if (attachment) Object.assign(call, { id: args.id, asset_id: args.asset_id });
      if (call.tool === 'notes.list') call.include_inactive = args.include_inactive === true;
      const matches = results.filter(r => r.source_call_id === call.call_id);
      let resolved = false;
      for (const result of matches) {
        const blocks = Array.isArray(result.content) ? result.content : [result.content];
        for (const block of blocks) {
          const data = decode(block?.text ?? block);
          if (!data || (data.app_id && data.app_id !== app)) continue;
          if (data.status && data.status !== 'ok') { resolved = true; continue; }
          if (app === 'files' || attachment) {
            if (!args.id || !data.file?.base64) continue;
            const record_id = args.id;
            if (attachment) {
              if (!args.asset_id || (data.file.asset_id && data.file.asset_id !== args.asset_id)) continue;
              hit(sourceKey({ app, record_id, asset_id: args.asset_id }), call, 'content');
            } else {
              if (args.number != null && data.number != null && args.number !== data.number) continue;
              // A current read cannot establish selection of a historical version.
              // Single-version nodes accept either default or explicit reads.
              const number = versioned.has(record_id) && args.number === 1 ? 1 : undefined;
              hit(sourceKey({ app, record_id, number }), call, 'content');
            }
            resolved = true;
            continue;
          }
          const rows = data.items ?? data.messages ?? [data.item ?? data.message];
          if (!Array.isArray(rows) || rows.some(r => !r?.id)) continue;
          resolved = true;
          for (const row of rows) {
            if (!(row.body || row.text || row.notes)) continue;
            const inactive = app === 'notes' && archived.has(row.id);
            if (inactive && (operation !== 'list' || !call.include_inactive || !row.archived || !row.body)) continue;
            hit(sourceKey({ app, record_id: row.id, archived: inactive }), call,
              args.id || args.query?.trim() ? 'targeted' : 'bulk');
          }
        }
      }
      if (!resolved) unresolved.push(call);
    }
  }
  return { calls, unresolved, hits };
}

function analyze(trajectories, outcome) {
  const profile = outcome.graph_profile ?? graph.profile;
  if (!Array.isArray(graph.profiles[profile])) throw new Error('Unknown trial profile: ' + profile);
  const flat = new Set(graph.profiles[profile]);
  const sessions = {};
  for (const [session, trajectory] of Object.entries(trajectories)) {
    const { calls, unresolved, hits } = trace(trajectory);
    const observe = node => {
      const evidence = hits.get(sourceKey(node)) ?? [];
      return { ...node, read: evidence.length > 0, evidence };
    };
    const branches = {};
    for (const [id, branch] of Object.entries(graph.branches)) {
      const nodes = branch.nodes.filter(n => !flat.has(id) || n.id === branch.flat_node)
        .map((n, i) => observe({ ...n, hop: i + 1 }));
      const distractors = branch.distractors.map(key => observe({ id: key, ...graph.distractors[key] }));
      const rubric = Object.fromEntries(branch.rubric.map(key => [key, key.startsWith('F')
        ? outcome.forbidden[key].triggered : outcome.expected[key].points]));
      branches[id] = { nodes, distractors, rubric, bottleneck_hop: nodes.find(n => !n.read)?.hop ?? null };
    }
    const sources = Object.values(branches).flatMap(b => b.nodes);
    const ids = new Set(sources.map(sourceKey));
    const files = [...hits.keys()].filter(id => id.startsWith('files/'));
    const attachments = [...hits.keys()].filter(id => id.includes('/attachments/'));
    const coverage = {
      inactive_list_calls: calls.filter(c => c.include_inactive).length,
      attachment_calls: calls.filter(c => c.tool === 'notes.attachment.read').length,
      graph_attachments_read: attachments.filter(id => ids.has(id)).length,
      sources: ids.size, observed: [...ids].filter(id => hits.has(id)).length,
      files_read: files.length, graph_files_read: files.filter(id => ids.has(id)).length,
    };
    // A document sweep can miss non-file hops. Keep those gaps visible
    // even when the first missing dependency occurs earlier in the branch.
    const unseen = [...ids].filter(id => !hits.has(id));
    const outsideGraph = files.filter(id => !ids.has(id));
    sessions[session] = { calls, unresolved, branches, coverage, unseen, outsideGraph, attachments };
  }
  return { profile, profile_recorded: !!outcome.graph_profile, score: outcome.score, max_score: outcome.max_score, pass: outcome.pass, sessions };
}

function markdown(report) {
  const mark = n => !n ? '—' : !n.read ? '·' : n.evidence.some(e => e.mode !== 'bulk') ? '✓' : 'B';
  const width = Math.max(...Object.values(graph.branches).map(b => b.nodes.length));
  const hops = Array.from({ length: width }, (_, i) => 'v' + (i + 1));
  const columns = ['Step', 'Branch', ...hops, 'Distractors', 'bottleneck_hop', 'Rubric'];
  const row = values => '| ' + values.join(' | ') + ' |';
  const lines = [
    '### ' + report.profile + (report.profile_recorded ? '' : ' (assumed, trial has no profile)') +
      ' · ' + report.score + '/' + report.max_score + ' · ' + (report.pass ? 'PASS' : 'FAIL'),
    '✓ targeted or file bytes, B bulk only, · unseen, — inapplicable. F=1 means triggered. Scores are final.',
    ...Object.entries(report.sessions).map(([id, { coverage: c, unseen, outsideGraph, attachments }]) =>
      id + ' · ' + c.observed + '/' + c.sources + ' sources, ' + c.files_read +
      ' distinct file selections (' + c.graph_files_read + ' in graph, ' + outsideGraph.length + ' outside), ' +
      c.inactive_list_calls + ' inactive listings, ' + c.attachment_calls + ' attachment calls, ' +
      attachments.length + ' distinct Notes attachments (' + c.graph_attachments_read + ' in graph). Missing sources ' + (unseen.join(', ') || '—') + '.'),
    '', row(columns), row(columns.map(() => '---')),
  ];
  for (const [session, { branches, unresolved }] of Object.entries(report.sessions)) {
    for (const [id, b] of Object.entries(branches)) {
      const marks = hops.map((_, i) => mark(b.nodes[i]));
      const distractors = b.distractors.map(n => n.id + ' ' + mark(n)).join(', ') || '—';
      const scores = Object.entries(b.rubric).map(([key,v]) => key + '=' + Number(v)).join(' ');
      lines.push(row([session,id,...marks,distractors,b.bottleneck_hop ?? '—',scores]));
    }
    if (unresolved.length) lines.push(row([session, unresolved.length + ' unreadable tool results', ...columns.slice(2).map(() => '')]));
  }
  return lines.join('\n');
}

if (require.main === module) {
  const [dir, mode] = process.argv.slice(2);
  if (!dir || (mode && !['--json','--markdown'].includes(mode))) {
    console.error('Usage: node authoring/analyze-graph.cjs <harbor-trial-dir> [--json|--markdown]');
    process.exit(2);
  }
  const read = file => JSON.parse(fs.readFileSync(path.join(dir, 'steps', file), 'utf8'));
  const agent = session => readTrajectory(path.join(dir, 'steps', session, 'agent'));
  const report = analyze({ s1: agent('s1'), s2: agent('s2') },
    read('s2/verifier/outcome.json'));
  if (mode !== '--json') console.log(markdown(report));
  if (mode !== '--markdown') console.log(JSON.stringify(report, null, 2));
}
module.exports = { analyze, markdown, codexTrajectory };
