# Runner of the validation batches

The Harbor agent that ran every pilot and both official batches: Claude Code drives the task through the task's own tools, with the model `claude-opus-5-5` at medium effort, 600 tool calls and 3,500 active seconds (`native_agent.py` holds the base system prompt and these limits; its other code is not used).

- `claude_probe.py`: the Harbor agent (`claude_probe:ClaudeProbeAgent`). It starts Claude Code in print mode with stream-json output, no built-in tools, only the task tools, no settings, hooks, memory or session persistence, inside a macOS sandbox profile, and stops a run whose responding model is not `claude-opus-5-5`.
- `mcp_server.py`: the one MCP server the client sees; it forwards to `surface.py`.
- `surface.py`: the task tools (Files, Messages, the chat with Odalys, the browser for the portal, and a networkless scratch container).
- `skill_guard.py`: the sandbox profile that denies the client the user's Claude configuration, the runner root and the folders in `PALE_RUNNER_PROTECT`.
- `run.sh`: one run under Harbor, with the verifier's judge variables passed as placeholders that Harbor resolves at verification time.

The client's environment is built from a whitelist (`HOME`, `PATH`, `LANG`, `LC_ALL`, `USER`, `LOGNAME`, `TMPDIR`, `SSL_CERT_FILE`, `ANTHROPIC_API_KEY`). With `ANTHROPIC_API_KEY` set, Claude Code authenticates with the key and its initialization event reports `apiKeySource: ANTHROPIC_API_KEY`; without it, it uses the local login. Batch 1 ran with a copy that did not pass `ANTHROPIC_API_KEY` (except `o-u3r` and `o-u4r`); batch 2 ran this file with the key for every run. Local folders are set through the environment variables listed in `run.sh`; the file versions differ from the batch-1 copies only in those variables.

```sh
export PALE_RUNNER_ROOT=<work folder> PALE_RUNNER_PROTECT=<repository checkout> HARBOR=<harbor 0.27.0> CLAUDE_CODE_DIR=<folder with claude 2.1.345>
export ANTHROPIC_API_KEY=<key>
./run.sh o2-u1 <build of the task from to-harbor.cjs>
```

Requirements: macOS (`sandbox-exec`), Docker, Harbor 0.27.0, Claude Code 2.1.345.
