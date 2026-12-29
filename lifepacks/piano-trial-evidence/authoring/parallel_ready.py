"""Harbor 0.27.0 Codex startup policy for the seven task MCP servers."""
from importlib.metadata import version

from harbor.agents.installed.codex import Codex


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
            server.update(required=True, startup_timeout_sec=45)
        return config
