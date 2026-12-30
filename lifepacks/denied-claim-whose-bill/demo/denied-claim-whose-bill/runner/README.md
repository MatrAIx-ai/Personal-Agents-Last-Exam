# Runner of the official batch

The Harbor agent of the official batch. Claude Code drives the task through the task's own tools, with `claude-opus-5-5` at medium effort, 600 tool calls and 3,500 active seconds.

- `run.sh`: one run under Harbor. The verifier's judge variables are passed as placeholders that Harbor resolves at verification time.
- `claude_probe.py`: the Harbor agent (`claude_probe:ClaudeProbeAgent`). It starts Claude Code in print mode with only the task's tools and no settings, hooks, memory or outside plugins, and stops a run whose provider or model is not the expected one.
- `mcp_server.py`: the one MCP server that the client sees. It forwards to `surface.py`.
- `surface.py`: the task's tools: Files, Messages, Notes, Tasks, the chat with Lorna, the browser for the portal, and a scratch container without network.
- `native_agent.py`: the base system prompt and the limits. Its other code is not used.
- `skill_guard.py`: the macOS sandbox profile that keeps the client away from the user's own Claude files, the runner and the sources.

These are the files on disk at the freeze, with local absolute paths taken out in three places:

| File | Change in this copy |
| :-- | :-- |
| `run.sh` | The fixed folder of Node.js is the variable `NODE_BIN_DIR` |
| `claude_probe.py` | The parent of the temporary folder is written as `os.path.realpath('/tmp')`, which is the same folder on macOS |
| `skill_guard.py` | Two scratch folders of another task are left out of the list of blocked paths |

[freeze.json](../evidence/official-batch/freeze.json) has the SHA-256 of these copies and of the originals.

## Use

`run.sh` expects this layout under one work folder: `bin/run.sh`, `runner/*.py`, `builds/<build>` from `to-harbor.cjs`, and Harbor 0.27.0 in `harbor-env/`. At the end it calls `bin/summarize.py`, which only prints the result and is not included.

```sh
export PALE_PROVIDER=bedrock PALE_CLAUDE_BIN=<claude 2.1.358> NODE_BIN_DIR=<folder with node>
export AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... AWS_REGION=...
export PALE_JUDGE_BASE_URL=<gateway> PALE_JUDGE_API_KEY=<gateway token> PALE_JUDGE_MODEL=claude-opus-5-5
bin/run.sh <build> <label>
```

Requirements: macOS (`sandbox-exec`), Docker, Harbor 0.27.0, Claude Code 2.1.358, Node.js 22.
