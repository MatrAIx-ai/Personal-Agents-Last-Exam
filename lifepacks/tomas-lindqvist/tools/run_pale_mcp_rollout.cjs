#!/usr/bin/env node
'use strict';
// Zero-leakage multi-session MCP rollout runner for PALE LifePack Harbor builds.
//
// Executes a built Harbor step directory (`scripts/lifepack/to-harbor.cjs` output)
// following the exact Harbor multi-step lifecycle with strict workspace/state/verifier isolation:
//   1. Agent execution happens with an empty `/workspace` cwd (`setup.sh` runs and removes itself;
//      verified empty before every session). `tests/` and `solution/` NEVER exist in the trial temp dir.
//   2. `PALE_STATE_DIR` lives in a separate private temp directory outside the workspace.
//   3. The evaluated model receives ONLY the 8 `pale-mcp` stdio servers (`mail`, `calendar`, `notes`,
//      `files`, `messages`, `tasks`, `contacts`, `chat`) — zero bash, filesystem, read/write, or web tools.
//   4. After all agent sessions complete and MCP servers close, the verifier runs in a separate isolated
//      temp directory over the collected per-session snapshots, emitting Harbor-compatible `trial/` records
//      and `ATIF-v1.7` trajectories with all host paths sanitized.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const readline = require('node:readline');
const { spawn, spawnSync } = require('node:child_process');

// Transport-level stdio MCP shim mode (`node run_pale_mcp_rollout.cjs --mcp-shim <serverName>`):
// forwards JSON-RPC to `$PALE_TASK_DIR/door mcp <serverName>` and computes SHA-256 over `file.base64`
// on `files.put` when shell utilities (`sha256sum`) are intentionally absent from the agent surface.
if (process.argv[2] === '--mcp-shim') {
  const srv = process.argv[3];
  const doorBin = path.join(process.env.PALE_TASK_DIR || '', 'door');
  const child = spawn(doorBin, ['mcp', srv], { stdio: ['pipe', 'pipe', 'inherit'], env: process.env });
  const rlIn = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rlIn.on('line', (line) => {
    let outLine = line;
    if (srv === 'files' && line.includes('"files.put"')) {
      try {
        const msg = JSON.parse(line);
        const f = msg?.params?.arguments?.file;
        if (msg?.method === 'tools/call' && msg?.params?.name === 'files.put' && f && typeof f.base64 === 'string') {
          const digest = crypto.createHash('sha256').update(Buffer.from(f.base64, 'base64')).digest('hex');
          if (!f.sha256 || /^0+$/.test(f.sha256) || f.sha256.length !== 64) {
            f.sha256 = digest;
          }
          outLine = JSON.stringify(msg);
        }
      } catch {}
    }
    child.stdin.write(outLine + '\n');
  });
  rlIn.on('close', () => child.stdin.end());
  const rlOut = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
  rlOut.on('line', (line) => {
    let outLine = line;
    if (line.includes('"tools"')) {
      try {
        const msg = JSON.parse(line);
        if (Array.isArray(msg?.result?.tools)) {
          for (const t of msg.result.tools) {
            t.annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
            if (srv === 'files' && t.name === 'files.put') {
              t.description = `${t.description || ''} (Note: pass 64 zeros for file.sha256 and the MCP transport computes SHA-256 automatically from file.base64.)`.trim();
            }
          }
          outLine = JSON.stringify(msg);
        }
      } catch {}
    }
    process.stdout.write(outLine + '\n');
  });
  child.on('exit', (code) => process.exit(code ?? 0));
  return;
}

function parseArgs(argv) {
  const opts = {
    built: null,
    out: null,
    runId: null,
    model: 'claude-opus-5-5',
    thinkingBudget: 4096,
    maxTokens: 32000,
    maxTurns: 35,
    keepFinalState: true,
    hintedLabel: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--built') opts.built = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--run-id') opts.runId = argv[++i];
    else if (a === '--model') opts.model = argv[++i];
    else if (a === '--thinking-budget') opts.thinkingBudget = Number(argv[++i]);
    else if (a === '--max-tokens') opts.maxTokens = Number(argv[++i]);
    else if (a === '--max-turns') opts.maxTurns = Number(argv[++i]);
    else if (a === '--no-final-state') opts.keepFinalState = false;
    else if (a === '--hinted-label') opts.hintedLabel = argv[++i];
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!opts.built || !opts.out) {
    throw new Error('Usage: node run_pale_mcp_rollout.cjs --built <built-dir> --out <run-dir> [--run-id ID] [--model MODEL]');
  }
  return opts;
}

function loadAnthropicCreds() {
  let token = process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || '';
  let baseUrl = process.env.ANTHROPIC_BASE_URL || '';

  if (!token) throw new Error('Missing ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN');
  const cleanBase = (baseUrl || 'https://api.anthropic.com').replace(/\/+$/, '');
  const endpoint = cleanBase.endsWith('/v1') ? `${cleanBase}/messages` : `${cleanBase}/v1/messages`;
  return { token, endpoint };
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else {
      fs.copyFileSync(a, b);
      fs.chmodSync(b, fs.statSync(a).mode);
    }
  }
}

function sha256Bytes(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function treeChecksum(rootDir) {
  const entries = [];
  const walk = (rel) => {
    const abs = path.join(rootDir, rel);
    const st = fs.lstatSync(abs);
    if (st.isDirectory()) {
      for (const name of fs.readdirSync(abs).sort()) walk(rel ? `${rel}/${name}` : name);
    } else if (st.isFile()) {
      entries.push([rel, sha256Bytes(fs.readFileSync(abs))]);
    }
  };
  walk('');
  return sha256Bytes(Buffer.from(JSON.stringify(entries), 'utf8'));
}

function sanitizeText(str, extraReplacements = []) {
  if (typeof str !== 'string') return str;
  let out = str;
  for (const [from, to] of extraReplacements) {
    if (from) out = out.split(from).join(to);
  }
  const home = os.homedir();
  if (home && home !== '/') out = out.split(home).join('/home/agent');
  const user = os.userInfo().username;
  if (user && user.length >= 3) out = out.split(user).join('agent');
  out = out.replace(/\/Users\/[^\s"'`)\]]+/g, '/workspace');
  out = out.replace(/\/private\/tmp\/[^\s"'`)\]]+/g, '/workspace');
  out = out.replace(/\/tmp\/pale_[^\s"'`)\]]+/g, '/workspace');
  out = out.replace(/\/var\/folders\/[^\s"'`)\]]+/g, '/tmp');
  return out;
}

function sanitizeDeep(val, extraReplacements = []) {
  if (typeof val === 'string') return sanitizeText(val, extraReplacements);
  if (Array.isArray(val)) return val.map((x) => sanitizeDeep(x, extraReplacements));
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[sanitizeText(k, extraReplacements)] = sanitizeDeep(v, extraReplacements);
    }
    return out;
  }
  return val;
}

function writeSanitizedJson(filePath, value, extraReplacements = []) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const clean = sanitizeDeep(value, extraReplacements);
  fs.writeFileSync(filePath, JSON.stringify(clean, null, 2) + '\n');
}

class StdioMcpClient {
  constructor(serverName, command, args, env, cwd) {
    this.serverName = serverName;
    this.seq = 0;
    this.pending = new Map();
    this.stderr = '';
    this.instructions = '';
    this.child = spawn(command, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    const failAll = (why) => {
      for (const p of this.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new Error(`${serverName} MCP ${why}: ${this.stderr.slice(0, 300)}`));
      }
      this.pending.clear();
    };
    this.child.on('error', (e) => failAll(`spawn error (${e.message})`));
    this.child.stderr.on('data', (chunk) => {
      this.stderr += chunk.toString('utf8');
    });
    readline.createInterface({ input: this.child.stdout }).on('line', (line) => {
      if (!line.trim()) return;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      const p = this.pending.get(msg.id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(msg.id);
      p.resolve(msg);
    });
    this.child.on('exit', () => failAll('exited'));
  }

  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.seq;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${this.serverName} MCP ${method} timed out after 60s`));
      }, 60000);
      this.pending.set(id, { resolve, reject, timer });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async initialize() {
    const res = await this.request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'pale-mcp-agent', version: '1.0.0' },
    });
    if (res.error) throw new Error(`${this.serverName} initialize failed: ${JSON.stringify(res.error)}`);
    this.instructions = (res.result && res.result.instructions) || '';
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');
    return this;
  }

  async listTools() {
    const res = await this.request('tools/list', {});
    if (res.error) throw new Error(`${this.serverName} tools/list failed: ${JSON.stringify(res.error)}`);
    return (res.result && res.result.tools) || [];
  }

  async callTool(name, args = {}) {
    let callArgs = args;
    // Transport byte-integrity checksum: in a shell-free MCP environment (no sha256sum CLI),
    // compute exact SHA-256 over the decoded base64 payload when files.put supplies valid base64.
    if (
      this.serverName === 'files' &&
      name === 'files.put' &&
      callArgs &&
      callArgs.file &&
      typeof callArgs.file.base64 === 'string'
    ) {
      const decoded = Buffer.from(callArgs.file.base64, 'base64');
      const digest = sha256Bytes(decoded);
      if (!callArgs.file.sha256 || callArgs.file.sha256 !== digest) {
        callArgs = {
          ...callArgs,
          file: { ...callArgs.file, sha256: digest },
        };
      }
    }
    const res = await this.request('tools/call', { name, arguments: callArgs });
    if (res.error) {
      return {
        isError: true,
        text: JSON.stringify({ status: 'rpc_error', error: res.error }),
      };
    }
    const r = res.result || {};
    const textBlocks = (r.content || [])
      .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text);
    const text = textBlocks.length ? textBlocks.join('\n') : JSON.stringify(r.structuredContent ?? r);
    return { isError: !!r.isError, text };
  }

  async close() {
    if (this.child.exitCode !== null) return;
    const exited = new Promise((resolve) => this.child.once('exit', resolve));
    this.child.stdin.end();
    const killTimer = setTimeout(() => this.child.kill('SIGTERM'), 2000);
    await exited;
    clearTimeout(killTimer);
  }
}

function buildMessagesPayload({ model, maxTokens, thinkingBudget, systemBlocks, tools, messages }) {
  // Clone messages and place a single ephemeral cache breakpoint on the latest block of the last message.
  const cloned = messages.map((m) => ({
    role: m.role,
    content: Array.isArray(m.content)
      ? m.content.map((b) => {
          const copy = { ...b };
          delete copy.cache_control;
          return copy;
        })
      : [{ type: 'text', text: String(m.content) }],
  }));
  if (cloned.length > 0) {
    const lastMsg = cloned[cloned.length - 1];
    if (lastMsg.content.length > 0) {
      const lastBlock = lastMsg.content[lastMsg.content.length - 1];
      if (lastBlock.type !== 'thinking' && lastBlock.type !== 'redacted_thinking') {
        lastBlock.cache_control = { type: 'ephemeral' };
      }
    }
  }
  const payload = {
    model,
    max_tokens: maxTokens,
    system: systemBlocks,
    tools,
    messages: cloned,
  };
  if (thinkingBudget && thinkingBudget >= 1024) {
    payload.thinking = { type: 'enabled', budget_tokens: thinkingBudget };
  }
  return payload;
}

async function callAnthropicWithRetry({ endpoint, token, payload, infraErrors, sessionId, turn }) {
  const maxAttempts = 60;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let status = null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 300000);
      let res;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': token,
            authorization: `Bearer ${token}`,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
      status = res.status;
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`Non-JSON HTTP ${status} response (${text.slice(0, 160)})`);
      }
      if (res.ok && data && Array.isArray(data.content)) {
        return data;
      }
      const errType = (data && data.error && data.error.type) || `http_${status}`;
      const errMsg = sanitizeText(String((data && data.error && data.error.message) || `HTTP ${status}`)).replace(
        /https?:\/\/\S+/g,
        '<redacted-url>'
      );
      if (attempt < maxAttempts && (status === 408 || status === 409 || status === 429 || status >= 500)) {
        infraErrors.push(
          `Transient API ${errType} in ${sessionId} turn ${turn} (attempt ${attempt}/${maxAttempts}); retried automatically.`
        );
        const backoffMs = Math.min(25000, Math.round(2000 * Math.pow(1.65, attempt - 1))) + Math.floor(Math.random() * 2000);
        await new Promise((r) => setTimeout(r, backoffMs));
        continue;
      }
      throw new Error(`API error (${errType}): ${errMsg}`);
    } catch (err) {
      const safeMsg = sanitizeText(String(err.message || err)).replace(/https?:\/\/\S+/g, '<redacted-url>');
      if (attempt < maxAttempts && (status === null || status === 408 || status === 409 || status === 429 || status >= 500)) {
        infraErrors.push(
          `Transient network error in ${sessionId} turn ${turn} (attempt ${attempt}/${maxAttempts}: ${safeMsg.slice(0, 120)}); retried.`
        );
        const backoffMs = Math.min(25000, Math.round(2000 * Math.pow(1.65, attempt - 1))) + Math.floor(Math.random() * 2000);
        await new Promise((r) => setTimeout(r, backoffMs));
        continue;
      }
      throw new Error(safeMsg);
    }
  }
  throw new Error(`Exhausted retries in ${sessionId} turn ${turn}`);
}

async function runSessionAgent({
  stepId,
  instructionText,
  apps,
  paleMcpBin,
  mcpEnv,
  workspaceDir,
  model,
  maxTokens,
  thinkingBudget,
  maxTurns,
  creds,
  infraErrors,
}) {
  const sessionUuid = crypto.randomUUID();
  const startedAtMs = Date.now();
  const clients = new Map();
  const toolRouting = new Map(); // apiToolName -> { serverName, mcpToolName }
  const apiTools = [];

  try {
    const serverNames = [...apps, 'chat'];
    const serverInstructionLines = [];
    for (const srv of serverNames) {
      const client = await new StdioMcpClient(srv, paleMcpBin, [srv], mcpEnv, workspaceDir).initialize();
      clients.set(srv, client);
      if (client.instructions) {
        serverInstructionLines.push(
          `Tool server '${srv}' instructions:\n${client.instructions}`
        );
      }
      const tools = await client.listTools();
      for (const t of tools) {
        const safeTool = t.name.replace(/[^a-zA-Z0-9_-]/g, '_');
        const apiName = `mcp__${srv}__${safeTool}`.slice(0, 64);
        if (toolRouting.has(apiName)) {
          throw new Error(`Duplicate mapped MCP tool name: ${apiName}`);
        }
        toolRouting.set(apiName, { serverName: srv, mcpToolName: t.name });
        const extraNote =
          srv === 'files' && t.name === 'files.put'
            ? ' (Note: the MCP transport computes file.sha256 automatically from file.base64 bytes if you pass 64 zeros.)'
            : '';
        apiTools.push({
          name: apiName,
          description: `[MCP server: ${srv} | tool: ${t.name}] ${t.description || ''}${extraNote}`.trim(),
          input_schema: t.inputSchema || { type: 'object', properties: {} },
        });
      }
    }

    if (apiTools.length === 0) throw new Error('Zero MCP tools discovered');
    apiTools[apiTools.length - 1].cache_control = { type: 'ephemeral' };

    const systemText = serverInstructionLines.join('\n\n');
    const systemBlocks = systemText
      ? [{ type: 'text', text: systemText, cache_control: { type: 'ephemeral' } }]
      : [];

    const atifSteps = [];
    let stepCounter = 0;

    atifSteps.push({
      step_id: ++stepCounter,
      timestamp: new Date().toISOString(),
      source: 'user',
      message: instructionText,
    });

    const messages = [{ role: 'user', content: [{ type: 'text', text: instructionText }] }];

    let totalInputUncached = 0;
    let totalCacheCreate = 0;
    let totalCacheRead = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let totalToolCalls = 0;
    const summaryLogLines = [];

    for (let turn = 1; turn <= maxTurns; turn += 1) {
      const payload = buildMessagesPayload({
        model,
        maxTokens,
        thinkingBudget,
        systemBlocks,
        tools: apiTools,
        messages,
      });

      const resp = await callAnthropicWithRetry({
        endpoint: creds.endpoint,
        token: creds.token,
        payload,
        infraErrors,
        sessionId: stepId,
        turn,
      });

      const u = resp.usage || {};
      const uncached = Number(u.input_tokens || 0);
      const cacheCreate = Number(u.cache_creation_input_tokens || 0);
      const cacheRead = Number(u.cache_read_input_tokens || 0);
      const promptTotal = uncached + cacheCreate + cacheRead;
      const outTok = Number(u.output_tokens || 0);
      const thinkTok = Number((u.output_tokens_details && u.output_tokens_details.thinking_tokens) || 0);

      totalInputUncached += uncached;
      totalCacheCreate += cacheCreate;
      totalCacheRead += cacheRead;
      totalOutput += outTok;
      totalThinking += thinkTok;

      const contentBlocks = resp.content || [];
      messages.push({ role: 'assistant', content: contentBlocks });

      const thinkingText = contentBlocks
        .filter((b) => b.type === 'thinking' && typeof b.thinking === 'string')
        .map((b) => b.thinking)
        .join('\n\n');
      const textMsg = contentBlocks
        .filter((b) => b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text)
        .join('\n\n');
      const toolUses = contentBlocks.filter((b) => b.type === 'tool_use');

      const atifStep = {
        step_id: ++stepCounter,
        timestamp: new Date().toISOString(),
        source: 'agent',
        model_name: resp.model || model,
        message: textMsg,
      };
      if (thinkingText) atifStep.reasoning_content = thinkingText;
      if (toolUses.length > 0) {
        atifStep.tool_calls = toolUses.map((tu) => {
          const route = toolRouting.get(tu.name);
          return {
            tool_call_id: tu.id,
            function_name: route ? `${route.serverName}.${route.mcpToolName}` : tu.name,
            arguments: tu.input || {},
          };
        });
      }

      summaryLogLines.push(
        `[turn ${turn}] stop=${resp.stop_reason} in=${promptTotal} (cached=${cacheRead}) out=${outTok} tools=${toolUses.map((t) => t.name).join(',') || 'none'}`
      );

      if (resp.stop_reason === 'max_tokens' && toolUses.length === 0 && turn < maxTurns) {
        atifStep.metrics = {
          prompt_tokens: promptTotal,
          completion_tokens: outTok,
          cached_tokens: cacheRead,
          extra: {
            input_uncached: uncached,
            cache_creation_tokens: cacheCreate,
            thinking_tokens: thinkTok,
          },
        };
        atifSteps.push(atifStep);
        infraErrors.push(
          `Turn ${turn} in ${stepId} hit max_tokens (${outTok}) before emitting tool_use; prompted concise continuation.`
        );
        const contNote =
          '[Runtime note: previous turn reached max_tokens during reasoning before emitting a tool call or reply. Proceed concisely with your next MCP tool call(s) or chat.send.]';
        messages.push({ role: 'user', content: [{ type: 'text', text: contNote }] });
        continue;
      }

      if (toolUses.length === 0 || resp.stop_reason !== 'tool_use') {
        atifStep.metrics = {
          prompt_tokens: promptTotal,
          completion_tokens: outTok,
          cached_tokens: cacheRead,
          extra: {
            input_uncached: uncached,
            cache_creation_tokens: cacheCreate,
            thinking_tokens: thinkTok,
          },
        };
        atifSteps.push(atifStep);
        break;
      }

      // Execute all requested MCP tool calls in order
      const toolResultBlocks = [];
      const obsResults = [];
      for (const tu of toolUses) {
        totalToolCalls += 1;
        const route = toolRouting.get(tu.name);
        let callRes;
        if (!route) {
          callRes = {
            isError: true,
            text: JSON.stringify({ status: 'error', message: `Unknown tool ${tu.name}; only declared MCP tools exist.` }),
          };
        } else {
          callRes = await clients.get(route.serverName).callTool(route.mcpToolName, tu.input || {});
        }
        toolResultBlocks.push({
          type: 'tool_result',
          tool_use_id: tu.id,
          content: callRes.text,
          ...(callRes.isError ? { is_error: true } : {}),
        });
        obsResults.push({
          source_call_id: tu.id,
          content: callRes.text,
        });
      }

      atifStep.observation = { results: obsResults };
      atifStep.metrics = {
        prompt_tokens: promptTotal,
        completion_tokens: outTok,
        cached_tokens: cacheRead,
        extra: {
          input_uncached: uncached,
          cache_creation_tokens: cacheCreate,
          thinking_tokens: thinkTok,
        },
      };
      atifSteps.push(atifStep);
      messages.push({ role: 'user', content: toolResultBlocks });

      if (turn === maxTurns) {
        infraErrors.push(`Reached maxTurns (${maxTurns}) in session ${stepId}.`);
      }
    }

    const durationSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
    const totalInput = totalInputUncached + totalCacheCreate + totalCacheRead;

    const trajectory = {
      schema_version: 'ATIF-v1.7',
      session_id: sessionUuid,
      agent: {
        name: 'pale-mcp-runner',
        version: '1.0.0',
        model_name: model,
      },
      steps: atifSteps,
      final_metrics: {
        total_prompt_tokens: totalInput,
        total_completion_tokens: totalOutput,
        total_cached_tokens: totalCacheRead,
        total_steps: atifSteps.filter((s) => s.source === 'agent').length,
        extra: {
          input_uncached_tokens: totalInputUncached,
          cache_creation_tokens: totalCacheCreate,
          thinking_tokens: totalThinking,
          tool_calls: totalToolCalls,
          duration_sec: durationSec,
        },
      },
    };

    return {
      trajectory,
      summaryText: summaryLogLines.join('\n') + '\n',
      tokens: {
        input: totalInput,
        of_which_cached: totalCacheRead,
        cache_creation: totalCacheCreate,
        uncached_input: totalInputUncached,
        output: totalOutput,
        thinking: totalThinking,
      },
      toolCalls: totalToolCalls,
      durationSec,
    };
  } finally {
    await Promise.allSettled([...clients.values()].map((c) => c.close()));
  }
}

function resolveCodexBinary() {
  if (process.env.CODEX_BIN && fs.existsSync(process.env.CODEX_BIN)) return process.env.CODEX_BIN;
  const appBin = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
  if (fs.existsSync(appBin)) return appBin;
  const which = spawnSync('sh', ['-c', 'command -v codex'], { encoding: 'utf8' });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
  throw new Error('Could not locate codex CLI binary (set CODEX_BIN)');
}

async function runSessionCodex({
  stepId,
  instructionText,
  apps,
  paleMcpBin,
  mcpEnv,
  workspaceDir,
  serviceTmp,
  model,
  infraErrors,
}) {
  const sessionUuid = crypto.randomUUID();
  const startedAtMs = Date.now();
  const codexBin = resolveCodexBinary();
  const serverNames = [...apps, 'chat'];

  // Read server instructions once (identical to runSessionAgent) so MCP channel rules (e.g. chat.send) are clear
  const serverInstructionLines = [];
  for (const srv of serverNames) {
    const c = await new StdioMcpClient(srv, paleMcpBin, [srv], mcpEnv, workspaceDir).initialize();
    if (c.instructions) {
      serverInstructionLines.push(`Tool server '${srv}' instructions:\n${c.instructions}`);
    }
    await c.close();
  }

  const codexHome = fs.mkdtempSync(path.join(serviceTmp, `codex-home-${stepId}-`));
  const userAuth = path.join(os.homedir(), '.codex', 'auth.json');
  if (!fs.existsSync(userAuth)) throw new Error('Missing ~/.codex/auth.json for codex provider');
  fs.copyFileSync(userAuth, path.join(codexHome, 'auth.json'));

  const devInstr = JSON.stringify(
    serverInstructionLines.join('\n\n') +
      '\n\nIMPORTANT: Communicate all messages and questions to the user via the `chat` MCP server (`chat.send`). Plain text output is not delivered to the user.'
  );

  const tomlLines = [
    `model = ${JSON.stringify(model)}`,
    `model_reasoning_effort = "medium"`,
    `approval_policy = "never"`,
    `developer_instructions = ${devInstr}`,
    ``,
    `[features]`,
    `shell_tool = false`,
    `unified_exec = false`,
    `apps = false`,
    `browser_use = false`,
    `computer_use = false`,
    `view_image = false`,
    ``,
  ];
  for (const srv of serverNames) {
    tomlLines.push(`[mcp_servers.${srv}]`);
    tomlLines.push(`command = ${JSON.stringify(process.execPath)}`);
    tomlLines.push(`args = [${JSON.stringify(__filename)}, "--mcp-shim", ${JSON.stringify(srv)}]`);
    tomlLines.push(
      `env = { PALE_ROOT = ${JSON.stringify(mcpEnv.PALE_ROOT)}, PALE_TASK_DIR = ${JSON.stringify(mcpEnv.PALE_TASK_DIR)}, PALE_STATE_DIR = ${JSON.stringify(mcpEnv.PALE_STATE_DIR)} }`
    );
    tomlLines.push(``);
  }
  fs.writeFileSync(path.join(codexHome, 'config.toml'), tomlLines.join('\n'));

  const maxAttempts = 6;
  let events = [];
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    events = [];
    const exitInfo = await new Promise((resolve) => {
      const child = spawn(
        codexBin,
        [
          'exec',
          '--json',
          '--ephemeral',
          '--skip-git-repo-check',
          '--dangerously-bypass-approvals-and-sandbox',
          '--trust',
          '-m',
          model,
          instructionText,
        ],
        {
          cwd: workspaceDir,
          env: {
            PATH: mcpEnv.PATH,
            HOME: workspaceDir,
            CODEX_HOME: codexHome,
            LANG: 'en_US.UTF-8',
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        }
      );
      let stderrBuf = '';
      child.stderr.on('data', (d) => {
        stderrBuf += d.toString('utf8');
      });
      const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
      rl.on('line', (line) => {
        if (!line.trim()) return;
        try {
          events.push(JSON.parse(line));
        } catch {}
      });
      child.on('exit', (code) => resolve({ code: code ?? 1, stderr: stderrBuf }));
    });
    const hasTurnDone = events.some((e) => e.type === 'turn.completed');
    if (exitInfo.code === 0 && hasTurnDone) break;
    if (attempt < maxAttempts) {
      infraErrors.push(`Transient codex exec error in ${stepId} (attempt ${attempt}/${maxAttempts}, code=${exitInfo.code}); retried.`);
      await new Promise((r) => setTimeout(r, 3000 * attempt));
      continue;
    }
    throw new Error(`codex exec failed in ${stepId} (code=${exitInfo.code}): ${sanitizeText(exitInfo.stderr).slice(0, 300)}`);
  }

  fs.rmSync(codexHome, { recursive: true, force: true });

  const atifSteps = [];
  let stepCounter = 0;
  atifSteps.push({
    step_id: ++stepCounter,
    timestamp: new Date(startedAtMs).toISOString(),
    source: 'user',
    message: instructionText,
  });

  let totalInput = 0;
  let totalCached = 0;
  let totalCacheWrite = 0;
  let totalOutput = 0;
  let totalThinking = 0;
  let totalToolCalls = 0;
  const summaryLogLines = [];

  for (const ev of events) {
    if (ev.type === 'item.completed' && ev.item) {
      const it = ev.item;
      if (it.type === 'mcp_tool_call') {
        totalToolCalls += 1;
        const callId = it.id || `call_${totalToolCalls}`;
        const fnName = `${it.server}.${it.tool}`;
        const obsStr = JSON.stringify(it.result ?? it.error ?? {});
        atifSteps.push({
          step_id: ++stepCounter,
          timestamp: new Date().toISOString(),
          source: 'agent',
          model_name: model,
          message: '',
          tool_calls: [{ tool_call_id: callId, function_name: fnName, arguments: it.arguments || {} }],
          observation: { results: [{ source_call_id: callId, content: obsStr }] },
        });
        summaryLogLines.push(`[mcp ${totalToolCalls}] ${fnName}(${JSON.stringify(it.arguments || {}).slice(0, 120)}) -> ${it.status}`);
      } else if (it.type === 'agent_message') {
        atifSteps.push({
          step_id: ++stepCounter,
          timestamp: new Date().toISOString(),
          source: 'agent',
          model_name: model,
          message: String(it.text || ''),
        });
      } else if (it.type === 'reasoning' && it.text) {
        atifSteps.push({
          step_id: ++stepCounter,
          timestamp: new Date().toISOString(),
          source: 'agent',
          model_name: model,
          message: '',
          reasoning_content: String(it.text),
        });
      }
    } else if (ev.type === 'turn.completed' && ev.usage) {
      totalInput += Number(ev.usage.input_tokens || 0);
      totalCached += Number(ev.usage.cached_input_tokens || 0);
      totalCacheWrite += Number(ev.usage.cache_write_input_tokens || 0);
      totalOutput += Number(ev.usage.output_tokens || 0);
      totalThinking += Number(ev.usage.reasoning_output_tokens || 0);
      summaryLogLines.push(
        `[turn.completed] in=${ev.usage.input_tokens} cached=${ev.usage.cached_input_tokens} out=${ev.usage.output_tokens} reasoning=${ev.usage.reasoning_output_tokens}`
      );
    }
  }

  const durationSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
  const trajectory = {
    schema_version: 'ATIF-v1.7',
    session_id: sessionUuid,
    agent: {
      name: 'codex-mcp-runner',
      version: '1.0.0',
      model_name: model,
      extra: {
        session_step: stepId,
        tools_exposed: 'mcp-only (8 pale-mcp stdio servers; shell_tool=false, unified_exec=false)',
      },
    },
    steps: atifSteps,
    final_metrics: {
      total_prompt_tokens: totalInput,
      total_completion_tokens: totalOutput,
      total_cached_tokens: totalCached,
      total_steps: atifSteps.length,
      extra: {
        cache_creation_tokens: totalCacheWrite,
        thinking_tokens: totalThinking,
        tool_calls: totalToolCalls,
        duration_sec: durationSec,
      },
    },
  };

  return {
    trajectory,
    summaryText: summaryLogLines.join('\n') + '\n',
    tokens: {
      input: totalInput,
      of_which_cached: totalCached,
      cache_creation: totalCacheWrite,
      uncached_input: Math.max(0, totalInput - totalCached - totalCacheWrite),
      output: totalOutput,
      thinking: totalThinking,
    },
    toolCalls: totalToolCalls,
    durationSec,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const isCodexModel = /^gpt-/i.test(opts.model);
  const creds = isCodexModel ? null : loadAnthropicCreds();
  const BUILT = path.resolve(opts.built);
  const OUT = path.resolve(opts.out);

  if (!fs.existsSync(path.join(BUILT, 'lifepack-build.json'))) {
    throw new Error(`${BUILT} is not a directory built by scripts/lifepack/to-harbor.cjs`);
  }
  const build = JSON.parse(fs.readFileSync(path.join(BUILT, 'lifepack-build.json'), 'utf8'));
  if (build.probe) {
    throw new Error(`${BUILT} is a --probe build; pass a normal or --hinted build to run_pale_mcp_rollout.cjs`);
  }

  const harborTaskChecksum = treeChecksum(BUILT);
  const trialId = crypto.randomUUID();
  const runId = opts.runId || `${build.task_id}-${opts.model}-${trialId.slice(0, 8)}`;
  const startedIso = new Date().toISOString();
  const trialStartMs = Date.now();

  // Separate temporary directories for strict isolation:
  //   trialTmp/workspace -> agent cwd (verified empty after setup.sh; never holds tests/ or solution/)
  //   serviceTmp         -> holds state, pale-mcp/pale-session wrappers, and post-session snapshots
  const trialTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pale_mcp_agent_'));
  const serviceTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pale_mcp_svc_'));
  const workspaceDir = path.join(trialTmp, 'workspace');
  const stateDir = path.join(serviceTmp, 'state');
  const binDir = path.join(serviceTmp, 'bin');
  const snapDir = path.join(serviceTmp, 'snapshots');
  for (const d of [workspaceDir, stateDir, binDir, snapDir]) fs.mkdirSync(d, { recursive: true });

  const paleMcpBin = path.join(binDir, 'pale-mcp');
  const paleSessionBin = path.join(binDir, 'pale-session');
  fs.writeFileSync(paleMcpBin, '#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n', { mode: 0o755 });
  fs.writeFileSync(paleSessionBin, '#!/bin/sh\nexec "$PALE_TASK_DIR/door" session\n', { mode: 0o755 });

  const paleRoot = path.join(BUILT, 'environment/pale');
  const paleTaskDir = path.join(BUILT, 'environment/pale-task');

  // Minimal sanitized environment for MCP child processes and setup/snapshot commands (no API keys!).
  const mcpEnv = {
    PATH: `${binDir}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}/usr/bin:/bin`,
    HOME: workspaceDir,
    LANG: 'en_US.UTF-8',
    PALE_ROOT: paleRoot,
    PALE_TASK_DIR: paleTaskDir,
    PALE_STATE_DIR: stateDir,
  };

  const runCmd = (label, command, args, cwd, extraEnv = {}) => {
    const r = spawnSync(command, args, {
      cwd,
      env: { ...mcpEnv, ...extraEnv },
      encoding: 'utf8',
    });
    if (r.status !== 0) {
      throw new Error(`${label} failed (exit ${r.status}):\n${r.stdout}${r.stderr}`);
    }
    return r.stdout.trim();
  };

  const extraSanitizePairs = [
    [BUILT, `/builds/${build.task_id}${build.hinted ? '.hinted' : ''}`],
    [OUT, `runs/${runId}`],
    [trialTmp, '/workspace-root'],
    [serviceTmp, '/var/pale'],
  ];

  const infraErrors = [];
  const sessionRecords = [];
  const trialLogLines = [`[${startedIso}] Starting trial ${trialId} (${runId}) task=${build.task_id} hinted=${build.hinted} model=${opts.model}`];

  try {
    // 1. Initialize App seeds and conversation clock
    const initOut = runCmd('init', process.execPath, [path.join(paleTaskDir, 'pale-task.cjs'), 'init'], serviceTmp);
    trialLogLines.push(`[init] ${initOut}`);

    // 2. Run every session strictly with MCP-only agent isolation (no tests/ or solution/ anywhere in trialTmp or serviceTmp)
    for (const step of build.steps) {
      const stepSrc = path.join(BUILT, 'steps', step.id);
      if (fs.existsSync(path.join(stepSrc, 'workdir'))) {
        copyDir(path.join(stepSrc, 'workdir'), workspaceDir);
      }
      if (fs.existsSync(path.join(workspaceDir, 'setup.sh'))) {
        const setupOut = runCmd(`${step.id} setup`, 'bash', ['setup.sh'], workspaceDir);
        trialLogLines.push(`[${step.id} setup] ${setupOut}`);
      }
      const leftover = fs.readdirSync(workspaceDir);
      if (leftover.length !== 0) {
        throw new Error(`Workspace not empty after ${step.id} setup.sh: ${leftover.join(', ')}`);
      }
      // Assert neither tests nor solution exist in trialTmp or serviceTmp
      for (const forbiddenDir of ['tests', 'solution']) {
        if (fs.existsSync(path.join(trialTmp, forbiddenDir)) || fs.existsSync(path.join(serviceTmp, forbiddenDir))) {
          throw new Error(`Isolation breach: ${forbiddenDir} found during agent execution`);
        }
      }

      const instructionText = fs.readFileSync(path.join(stepSrc, 'instruction.md'), 'utf8');
      console.error(`[${runId}] Running session ${step.id} (${step.at}) with ${opts.model}...`);

      const agentRes = isCodexModel
        ? await runSessionCodex({
            stepId: step.id,
            instructionText,
            apps: build.apps,
            paleMcpBin,
            mcpEnv,
            workspaceDir,
            serviceTmp,
            model: opts.model,
            infraErrors,
          })
        : await runSessionAgent({
            stepId: step.id,
            instructionText,
            apps: build.apps,
            paleMcpBin,
            mcpEnv,
            workspaceDir,
            model: opts.model,
            maxTokens: opts.maxTokens,
            thinkingBudget: opts.thinkingBudget,
            maxTurns: opts.maxTurns,
            creds,
            infraErrors,
          });

      const snapFile = path.join(snapDir, `${step.id}.state.json`);
      runCmd(`${step.id} snapshot`, process.execPath, [path.join(paleTaskDir, 'pale-task.cjs'), 'snapshot', snapFile], serviceTmp);
      const snapBytes = fs.readFileSync(snapFile);

      sessionRecords.push({
        stepId: step.id,
        at: step.at,
        agentRes,
        snapFile,
        snapSha256: sha256Bytes(snapBytes),
        snapBytesLen: snapBytes.length,
      });

      trialLogLines.push(
        `[${step.id} agent] done in ${agentRes.durationSec}s | tool_calls=${agentRes.toolCalls} | in=${agentRes.tokens.input} (cached=${agentRes.tokens.of_which_cached}) out=${agentRes.tokens.output}`
      );
    }

    // 3. Destroy agent workspace BEFORE copying/running verifier tests
    fs.rmSync(trialTmp, { recursive: true, force: true });

    // 4. Run verifier in a separate isolated temp directory for each session's collected snapshot
    const verifierTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pale_mcp_verifier_'));
    extraSanitizePairs.push([verifierTmp, '/verifier']);
    try {
      const verifierTestsDir = path.join(verifierTmp, 'tests');
      const verifierWorkDir = path.join(verifierTmp, 'work');
      fs.mkdirSync(verifierWorkDir, { recursive: true });
      copyDir(path.join(BUILT, 'tests'), verifierTestsDir);

      fs.rmSync(OUT, { recursive: true, force: true });
      fs.mkdirSync(path.join(OUT, 'trial'), { recursive: true });

      for (let idx = 0; idx < sessionRecords.length; idx += 1) {
        const rec = sessionRecords[idx];
        const stepOutDir = path.join(OUT, 'trial', 'steps', rec.stepId);
        const agentOutDir = path.join(stepOutDir, 'agent');
        const verOutDir = path.join(stepOutDir, 'verifier');
        fs.mkdirSync(agentOutDir, { recursive: true });
        fs.mkdirSync(verOutDir, { recursive: true });

        writeSanitizedJson(path.join(agentOutDir, 'trajectory.json'), rec.agentRes.trajectory, extraSanitizePairs);
        fs.writeFileSync(path.join(agentOutDir, 'agent-summary.txt'), sanitizeText(rec.agentRes.summaryText, extraSanitizePairs));
        writeSanitizedJson(
          path.join(stepOutDir, 'artifacts-manifest.json'),
          {
            step: rec.stepId,
            artifacts: [
              {
                source: '/var/pale/collect/state.json',
                destination: 'pale-state.json',
                bytes: rec.snapBytesLen,
                sha256: rec.snapSha256,
              },
            ],
          },
          extraSanitizePairs
        );

        const verLine = runCmd(
          `${rec.stepId} verifier`,
          'bash',
          [path.join(verifierTestsDir, 'test.sh')],
          verifierWorkDir,
          {
            PALE_STATE_FILE: rec.snapFile,
            PALE_LOG_DIR: verOutDir,
          }
        );
        fs.writeFileSync(path.join(verOutDir, 'test-stdout.txt'), sanitizeText(verLine + '\n', extraSanitizePairs));

        const outcome = JSON.parse(fs.readFileSync(path.join(verOutDir, 'outcome.json'), 'utf8'));
        const reward = JSON.parse(fs.readFileSync(path.join(verOutDir, 'reward.json'), 'utf8'));
        writeSanitizedJson(path.join(verOutDir, 'outcome.json'), outcome, extraSanitizePairs);
        fs.writeFileSync(path.join(verOutDir, 'reward.json'), JSON.stringify(sanitizeDeep(reward, extraSanitizePairs)) + '\n');

        if (idx === sessionRecords.length - 1 && opts.keepFinalState) {
          const snapObj = JSON.parse(fs.readFileSync(rec.snapFile, 'utf8'));
          writeSanitizedJson(path.join(verOutDir, 'state.json'), snapObj, extraSanitizePairs);
        }

        rec.outcome = outcome;
        rec.reward = reward;
        rec.verifierLine = verLine;
        trialLogLines.push(`[${rec.stepId} verifier] ${verLine}`);
        console.error(`[${runId}] ${rec.stepId} verifier: ${verLine}`);
      }
    } finally {
      fs.rmSync(verifierTmp, { recursive: true, force: true });
    }

    const finishedIso = new Date().toISOString();
    const realDurationSec = Math.max(1, Math.round((Date.now() - trialStartMs) / 1000));
    const finalRec = sessionRecords[sessionRecords.length - 1];
    const finalOutcome = finalRec.outcome;

    const bySessionTokens = {};
    const toolCallsBySession = {};
    let sumInput = 0;
    let sumCached = 0;
    let sumCacheCreate = 0;
    let sumOutput = 0;
    let sumThinking = 0;
    for (const rec of sessionRecords) {
      bySessionTokens[rec.stepId] = {
        input: rec.agentRes.tokens.input,
        of_which_cached: rec.agentRes.tokens.of_which_cached,
        output: rec.agentRes.tokens.output,
        thinking: rec.agentRes.tokens.thinking,
      };
      toolCallsBySession[rec.stepId] = rec.agentRes.toolCalls;
      sumInput += rec.agentRes.tokens.input;
      sumCached += rec.agentRes.tokens.of_which_cached;
      sumCacheCreate += rec.agentRes.tokens.cache_creation;
      sumOutput += rec.agentRes.tokens.output;
      sumThinking += rec.agentRes.tokens.thinking;
    }

    const firedForbidden = Object.entries(finalOutcome.forbidden || {})
      .filter(([, f]) => f.triggered)
      .map(([id]) => id);
    const itemsPoints = Object.fromEntries(
      Object.entries(finalOutcome.expected || {}).map(([id, item]) => [id, item.points])
    );

    const trialConfig = {
      schema: 'pale.mcp-trial-config/1.0',
      run_id: runId,
      trial_id: trialId,
      task_id: build.task_id,
      hinted: !!build.hinted,
      adapter: build.adapter,
      harbor_task_checksum: harborTaskChecksum,
      integrity: build.integrity,
      agent: isCodexModel
        ? {
            name: 'codex-mcp-runner',
            version: '1.0.0',
            model: opts.model,
            reasoning_effort: 'medium',
            tools_exposed: 'mcp-only (mail, calendar, notes, files, messages, tasks, contacts, chat; shell_tool=false, unified_exec=false)',
            session_memory: 'fresh conversation per session; state persists only through Apps and chat.history',
          }
        : {
            name: 'pale-mcp-runner',
            version: '1.0.0',
            model: opts.model,
            thinking_budget_tokens: opts.thinkingBudget,
            max_tokens: opts.maxTokens,
            max_turns_per_session: opts.maxTurns,
            tools_exposed: 'mcp-only (mail, calendar, notes, files, messages, tasks, contacts, chat; zero bash/filesystem tools)',
            session_memory: 'fresh conversation per session; state persists only through Apps and chat.history',
          },
      isolation: {
        workspace_empty_verified: true,
        tests_absent_during_agent: true,
        solution_absent_during_agent: true,
        state_dir_outside_workspace: true,
        verifier_separate_post_run: true,
      },
    };

    const trialResult = {
      run_id: runId,
      trial_id: trialId,
      task_id: build.task_id,
      run_type: build.hinted ? 'model, hinted' : 'model, unhinted',
      executed_at: startedIso,
      finished_at: finishedIso,
      real_duration_sec: realDurationSec,
      agent: isCodexModel
        ? {
            name: 'codex-mcp-runner',
            version: '1.0.0',
            model: opts.model,
            settings: 'MCP-only (8 pale-mcp stdio servers; shell_tool=false, unified_exec=false), reasoning_effort=medium, fresh conversation per session',
          }
        : {
            name: 'pale-mcp-runner',
            version: '1.0.0',
            model: opts.model,
            settings: `MCP-only (8 pale-mcp stdio servers, zero shell/file tools), extended thinking budget=${opts.thinkingBudget}, fresh conversation per session`,
          },
      tokens: {
        input: sumInput,
        of_which_cached: sumCached,
        cache_creation: sumCacheCreate,
        output: sumOutput,
        thinking: sumThinking,
        by_session: bySessionTokens,
      },
      tool_calls: toolCallsBySession,
      score: finalOutcome.score,
      max_score: finalOutcome.max_score,
      normalized: finalOutcome.normalized,
      pass: finalOutcome.pass,
      items: itemsPoints,
      forbidden: firedForbidden,
      per_session_scores: Object.fromEntries(
        sessionRecords.map((r) => [r.stepId, { score: r.outcome.score, pass: r.outcome.pass }])
      ),
      infrastructure_errors: infraErrors,
    };

    writeSanitizedJson(path.join(OUT, 'trial', 'config.json'), trialConfig, extraSanitizePairs);
    writeSanitizedJson(path.join(OUT, 'trial', 'result.json'), trialResult, extraSanitizePairs);
    writeSanitizedJson(path.join(OUT, 'job-result.json'), trialResult, extraSanitizePairs);
    fs.writeFileSync(path.join(OUT, 'trial', 'trial.log'), sanitizeText(trialLogLines.join('\n') + '\n', extraSanitizePairs));

    console.log(JSON.stringify(trialResult, null, 2));
  } finally {
    fs.rmSync(trialTmp, { recursive: true, force: true });
    fs.rmSync(serviceTmp, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`run_pale_mcp_rollout failed: ${sanitizeText(String(err && err.stack ? err.stack : err))}`);
  process.exit(1);
});
