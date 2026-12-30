# Runner of the official batch

The Harbor agent that drives Claude Code through the task's own tools, with `claude-opus-5-5` at medium effort, 600 tool calls and 3,500 active seconds. These are the files on disk at the freeze.

- `claude_probe.py`: the Harbor agent (`claude_probe:ClaudeProbeAgent`). It gives the client only the task's tools. With `PALE_PROVIDER=bedrock` it calls the model through Amazon Bedrock, and it stops a run whose model or provider is a different one.
- `mcp_server.py`: the one MCP server the client sees. It forwards to `surface.py`.
- `surface.py`: the task's tools, taken from the servers that the task declares, and a scratch container without a network.
- `skill_guard.py`: the macOS sandbox profile that keeps the client out of its user's settings, the runner's folder and the protected folders.
- `native_agent.py`: the base system prompt and the limits. Its other code is not used.
- `run.sh`: one run. It expects `bin/run.sh`, `runner/` and `builds/` in one folder, and Harbor in `harbor-env/`. It also calls two helpers that are not part of a run and are not included: `bin/summarize.py`, which prints the result, and `bin/smoke.sh`, a connection test.

Cleaned for publication, with no other change:

- the folders that the client is denied are named in `PALE_RUNNER_PROTECT`, not in the code (`claude_probe.py`, `skill_guard.py`)
- the scratch folder is written as `/tmp` (`claude_probe.py`)
- the folder of Node.js is named in `PALE_NODE_BIN` (`run.sh`)
- one comment about the host's proxy is shorter (`claude_probe.py`)

`official-batch/freeze.json` in the evidence folder holds the SHA-256 of each file as it runs and as it is published here.

Requirements: macOS (`sandbox-exec`), Docker, Harbor 0.27.0 and Claude Code 2.1.358.
