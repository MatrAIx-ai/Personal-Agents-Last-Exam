"""Harbor 0.27.0 Codex startup policy for the seven task MCP servers."""
from importlib.metadata import version

from harbor.agents.installed.codex import Codex


# Only sequence the initial handshakes. Forward all bytes in both directions.
# fd 3 is an advisory lock on the agent's own home directory. No file is created.
_LAUNCH = 'exec 3<"$HOME" && flock -w 90 3 && exec node -e "$1" "$2"'
_FORWARD = r"""
const fs=require('node:fs'),{spawn}=require('node:child_process');
const child=spawn('pale-mcp',[process.argv[1]],{stdio:['pipe','pipe','inherit']});
let pending='';
function observe(chunk){
 pending+=chunk.toString('utf8');
 const lines=pending.split('\n');
 pending=lines.pop();
 for(const line of lines){
  if(!line.trim())continue;
  if(Array.isArray(JSON.parse(line).result?.tools)){
   child.stdout.off('data',observe);
   fs.closeSync(3);
   pending='';
   return;
  }
 }
}
child.stdout.on('data',observe);
child.stdout.pipe(process.stdout);
process.stdin.pipe(child.stdin);
child.on('exit',code=>{process.stdin.unpipe(child.stdin);process.stdin.pause();process.exitCode=code??1;});
"""


class ReadyCodex(Codex):
    def _build_effective_config(self, openai_base_url=None):
        if version("harbor") != "0.27.0":
            raise RuntimeError("Revalidate this adapter with the installed Harbor version")
        config = super()._build_effective_config(openai_base_url)
        servers = config.get("mcp_servers", {})
        if set(servers) != {"notes", "mail", "messages", "files", "calendar", "marketly", "chat"}:
            raise ValueError("Expected exactly the seven task MCP servers")
        for name, server in servers.items():
            if server != {"command": "pale-mcp", "args": [name]}:
                raise ValueError("Unexpected MCP server configuration")
            server.update(command="sh", args=["-ec", _LAUNCH, "mcp-start", _FORWARD, name],
                          required=True, startup_timeout_sec=105)
        return config
