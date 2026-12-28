"""Harbor 0.27.0 agent: Claude Code on the host, with the task's Apps as its only tools.

Claude Code starts one MCP connection per App through `docker exec --user agent CONTAINER pale-mcp APP`, the same
command and account an agent inside the container would use. No model credential enters the container. Built-in tools,
settings files, CLAUDE.md, memory, skills and the host's date and folder are switched off.
"""
import asyncio, hashlib, json, os, re, shutil, signal, subprocess, tempfile, time
from datetime import datetime, timezone
from pathlib import Path

from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.environments.docker.docker import _sanitize_docker_compose_project_name

EFFORT = 'xhigh'
TIMEOUT = 1500
OFF = {'CLAUDE_CODE_DISABLE_CLAUDE_MDS': '1', 'CLAUDE_CODE_DISABLE_AUTO_MEMORY': '1', 'CLAUDE_CODE_DISABLE_ENVIRONMENT_INFO': '1',
       'CLAUDE_CODE_DISABLE_BUNDLED_SKILLS': '1', 'ENABLE_TOOL_SEARCH': 'false'}
KEEP = ('PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'TMPDIR', 'HTTPS_PROXY', 'HTTP_PROXY', 'NO_PROXY', 'CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CONFIG_DIR')
now = lambda: datetime.now(timezone.utc).isoformat(timespec='milliseconds')


def clean(text):
    """Published transcripts carry no account, host path, token or client session ID."""
    text = re.sub(r'[\w.+-]+@(?!(?:[\w-]+\.)*example\b)[\w-]+(?:\.[\w-]+)+', '<email>', text)
    for root in {str(Path.home()), os.path.realpath(tempfile.gettempdir()), tempfile.gettempdir()}:
        text = re.sub(re.escape(root) + r'[^\s"\\),]*', '<host path>', text)
    text = re.sub(r'\bsk-[A-Za-z0-9_-]{8,}', '<token>', text)
    return re.sub(r'\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b', '<id>', text)


def save(path, value):
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def container_of(environment):
    project = _sanitize_docker_compose_project_name(environment.session_id)
    out = subprocess.check_output(['docker', 'ps', '-q', '--no-trunc', '--filter', f'label=com.docker.compose.project={project}',
                                   '--filter', 'label=com.docker.compose.service=main'], text=True).split()
    if len(out) != 1:
        raise RuntimeError(f'expected one container for {project}, found {len(out)}')
    return out[0]


def ask(instruction, model, servers, container, target):
    target.mkdir(parents=True, exist_ok=False)
    binary = Path(shutil.which('claude')).resolve()
    info = {'client': subprocess.check_output(['claude', '--version'], text=True).strip(), 'client_sha256': hashlib.sha256(binary.read_bytes()).hexdigest(),
            'model': model, 'effort': EFFORT, 'timeout_sec': TIMEOUT, 'seed': None, 'servers': servers, 'switches': OFF, 'started': now()}
    (target / 'request.md').write_text(instruction)
    config = {'mcpServers': {s: {'command': 'docker', 'args': ['exec', '-i', '--user', 'agent', container, 'pale-mcp', s]} for s in servers}}
    with tempfile.TemporaryDirectory(prefix='assistant-') as folder:
        work = Path(folder) / 'home'
        work.mkdir()
        save(Path(folder) / 'mcp.json', config)
        command = ['claude', '-p', instruction, '--setting-sources', '', '--model', model, '--effort', EFFORT, '--tools', '',
                   '--mcp-config', str(Path(folder) / 'mcp.json'), '--strict-mcp-config', '--allowedTools', ','.join(f'mcp__{s}' for s in servers),
                   '--output-format', 'stream-json', '--verbose', '--no-session-persistence']
        env = {**{k: os.environ[k] for k in KEEP if k in os.environ}, **OFF}
        start = time.monotonic()
        with open(target / 'raw.jsonl', 'wb') as out, open(target / 'raw.err', 'wb') as err:
            process = subprocess.Popen(command, cwd=work, env=env, stdout=out, stderr=err, stdin=subprocess.DEVNULL, start_new_session=True)
            try:
                process.wait(timeout=TIMEOUT)
                info['status'] = 'completed' if process.returncode == 0 else 'client-error'
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()
                info['status'] = 'timeout'
        info.update(exit=process.returncode, seconds=round(time.monotonic() - start, 1), finished=now())
    result, calls, started = {}, [], None
    with open(target / 'transcript.jsonl', 'w') as out:
        for line in (target / 'raw.jsonl').read_text(errors='replace').splitlines():
            out.write(clean(line) + '\n')
            try:
                event = json.loads(line)
            except ValueError:
                continue
            if event.get('type') == 'result':
                result = event
            if event.get('type') == 'system' and event.get('subtype') == 'init':
                started = event
            if event.get('type') == 'assistant':
                calls += [b['name'] for b in event['message']['content'] if b.get('type') == 'tool_use']
    (target / 'stderr.txt').write_text(clean((target / 'raw.err').read_text(errors='replace')))
    if result.get('is_error') or (info['status'] == 'completed' and not result):
        info['status'] = 'client-error'
        info['error'] = clean(str(result.get('result')))[:400]
    info.update(tools=sorted((started or {}).get('tools', [])), connections={s['name']: s['status'] for s in (started or {}).get('mcp_servers', [])},
                models_served=result.get('modelUsage'), usage=result.get('usage'), turns=result.get('num_turns'), list_price_usd=result.get('total_cost_usd'), calls=calls)
    save(target / 'client.json', info)
    return info


class ClaudeHostAgent(BaseAgent):
    capabilities = AgentCapabilities(mcp_servers=True)

    @staticmethod
    def name():
        return 'claude-code-host'

    def version(self):
        return '1.0.0'

    async def setup(self, environment):
        pass

    async def run(self, instruction, environment, context):
        servers = [s.name for s in self.mcp_servers]
        info = await asyncio.to_thread(ask, instruction, self.model_name, servers, container_of(environment), Path(os.environ['PALE_TRANSCRIPT']))
        usage = info['usage'] or {}
        context.n_input_tokens = sum(usage.get(k) or 0 for k in ('input_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens'))
        context.n_cache_tokens = usage.get('cache_read_input_tokens')
        context.n_output_tokens = usage.get('output_tokens')
        context.metadata = {k: info[k] for k in ('client', 'status', 'turns', 'seconds')}
        if info['status'] == 'client-error' or set(info['connections'].values()) != {'connected'}:
            raise RuntimeError(f"model client failed: {info.get('error')} {info['connections']}")
