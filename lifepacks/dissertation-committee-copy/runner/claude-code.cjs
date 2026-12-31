'use strict';
// The evaluated-agent harness used for this task's validation runs: Claude Code in non-interactive mode, in an
// isolated Apptainer container, one fresh process per session. Frozen before the official batch; see README.md,
// "Agent harness".
//
// What the agent has: a full shell in an empty working directory (Bash, Read, Grep, Glob, Write, Edit), the six
// Apps and the user chat as MCP servers, and nothing else: no web access tools, no project settings, no slash
// commands, no saved sessions. The container sees only its own home and working directory (both new for every
// session), the broker socket, the CLI and Node.js. Each session ends when the agent stops or after 25 minutes.
//
// Settings, all from the environment:
//   CLAUDE_CLI        path of the Claude Code binary (validation runs: 2.1.346)
//   PALE_AGENT_IMAGE  Apptainer image (validation runs: docker://nvidia/cuda:12.2.0-base-ubuntu22.04)
//   PALE_CREDENTIALS  credentials file copied into the session's home (default ~/.claude/.credentials.json)
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const APPS = ['mail', 'calendar', 'files', 'messages', 'contacts', 'notes'];
const TOOLS = 'Bash,Read,Grep,Glob,Write,Edit';
const SESSION_LIMIT_MS = 25 * 60e3;

async function waitForFreshToken(file, label) {
  // A copied credential cannot be refreshed from inside the container; wait until the host has a fresh one.
  for (let n = 0; ; n++) {
    const left = JSON.parse(fs.readFileSync(file, 'utf8')).claudeAiOauth.expiresAt - Date.now();
    if (left > 35 * 60e3) return;
    if (n % 10 === 0) console.log(new Date().toISOString(), label, 'waiting for the host credential to refresh');
    await new Promise((r) => setTimeout(r, 60e3));
  }
}

async function run(ctx) {
  const cli = process.env.CLAUDE_CLI, image = process.env.PALE_AGENT_IMAGE;
  if (!cli || !image) throw Error('set CLAUDE_CLI and PALE_AGENT_IMAGE');
  if (!ctx.model) throw Error('--model is required for claude-code');
  const creds = process.env.PALE_CREDENTIALS || path.join(process.env.HOME, '.claude/.credentials.json');
  const box = path.join(ctx.run, 'agent', ctx.session.id);
  const home = path.join(box, 'home'), work = path.join(box, 'work');
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  fs.mkdirSync(path.join(work, '.tmp'), { recursive: true });
  await waitForFreshToken(creds, ctx.session.id);
  fs.copyFileSync(creds, path.join(home, '.claude/.credentials.json'));
  fs.chmodSync(path.join(home, '.claude/.credentials.json'), 0o600);
  const servers = {};
  for (const a of [...APPS, 'chat']) servers[a] = { command: '/opt/node/bin/node', args: ['/pale/client.cjs', a] };
  fs.writeFileSync(path.join(home, 'mcp.json'), JSON.stringify({ mcpServers: servers }));
  const nodeDir = path.dirname(path.dirname(process.execPath));
  const args = ['exec', '--containall', '--cleanenv', '--no-mount', 'tmp',
    '--home', home + ':/home/wen', '--bind', work + ':/workspace', '--bind', ctx.sockDir + ':/pale/sock',
    '--bind', path.join(__dirname, 'box-client.cjs') + ':/pale/client.cjs:ro',
    '--bind', path.dirname(cli) + ':/opt/cli:ro', '--bind', nodeDir + ':/opt/node:ro', '--pwd', '/workspace',
    '--env', 'PATH=/opt/node/bin:/usr/local/bin:/usr/bin:/bin,TERM=dumb,MCP_TIMEOUT=60000,TMPDIR=/workspace/.tmp,PALE_SOCK=/pale/sock/' + path.basename(ctx.sock),
    image, '/opt/cli/' + path.basename(cli), '-p', ctx.prompt, '--model', ctx.model,
    '--setting-sources', '', '--strict-mcp-config', '--mcp-config', '/home/wen/mcp.json',
    '--tools', TOOLS, '--allowedTools', ...[...APPS, 'chat'].map((a) => 'mcp__' + a), ...TOOLS.split(','),
    '--dangerously-skip-permissions', '--disable-slash-commands', '--no-session-persistence',
    '--system-prompt', ctx.system, '--output-format', 'stream-json', '--verbose'];
  const logFile = path.join(ctx.dir, 'agent.jsonl');
  // The copied credential does not stay in the run directory, whether or not the session succeeds.
  try {
    await new Promise((resolve, reject) => {
      const p = spawn('apptainer', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      const out = fs.createWriteStream(logFile);
      p.stdout.pipe(out);
      p.stderr.on('data', (d) => fs.appendFileSync(logFile + '.err', d));
      const timer = setTimeout(() => { fs.appendFileSync(logFile + '.err', '\n[runner] session time limit reached\n'); p.kill(); }, SESSION_LIMIT_MS);
      p.on('exit', (code) => { clearTimeout(timer); out.end(() => (code === 0 ? resolve() : reject(Error('claude exited ' + code + ': ' + lastError(logFile))))); });
    });
  } finally { fs.rmSync(path.join(home, '.claude/.credentials.json'), { force: true }); }
}

function lastError(logFile) {
  try {
    const lines = fs.readFileSync(logFile, 'utf8').trim().split('\n').reverse();
    for (const l of lines) { const m = JSON.parse(l); if (m.type === 'result') return (m.result || m.subtype || '').slice(0, 200); }
  } catch { /* no result line */ }
  return '';
}

module.exports = { run, TOOLS, SESSION_LIMIT_MS };
