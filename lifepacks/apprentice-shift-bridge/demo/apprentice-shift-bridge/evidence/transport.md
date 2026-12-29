## Four-session Codex startup check

Run the CPU overlay on Linux with Harbor 0.27.0 and the CLI pinned to
0.179.0. The [transport report](transport.json) lists every Harbor attempt.
A temporary local HTTP fixture returned a single message in each session
with a random receipt ID and fixed usage (11 input, 7 output). No model
answered. Codex first attempted WebSockets and fell back to HTTP. The CLI
can report a model ID, token counts and estimated costs even in this setup.
None of these records measures model access, task difficulty or billing.

| Attempt | Result |
| --- | --- |
| 1 | A root-owned session directory prevented Harbor from moving the first trajectory. The report reads the surviving file from the trial root. |
| 2 | The user running Docker could not write to the previous Buildx cache. No session started. |
| 3 | An isolated writable Docker configuration and Docker client running with the job owner's UID allowed all four steps to archive. Each initial tool list advertised only chat and mail. |
| 4 | The same task and CLI with all six MCP servers required at startup. Every initial system context advertised bridge, calendar, chat, mail, messages and notes. |

The first attempt advertised calendar and chat. A separate simultaneous
`initialize` and `tools/list` check as the Agent in a fresh copy of the
same image returned 16 bridge, 11 calendar, 2 chat, 11 mail, 11 messages and
7 notes tools. The HTTP body's top-level tools array was absent even when
the system context declared MCP namespaces. We therefore inspect the initial
system context in the ATIF record. An advertised server alone does not
demonstrate successful tool use.

[ReadyCodex](../../../scripts/cpu/apprentice_ready.py) extends Harbor's Codex
agent. It verifies the six expected commands and arguments, then marks
each server required with a 45-second startup timeout. No prompts, task
files, service permissions or grading rules change. The startup budget
is inside the existing session limit. The extension depends on a private
Harbor method and checks the Harbor version before use.

### Reproduce the transport comparison

Use an isolated Linux runner with the default Docker bridge at 172.17.0.1,
Python 3, zstd, a user-writable Docker configuration and no provider
credentials. Set BASE to the absolute path of the prepared unhinted CPU
build. Use an empty directory for OUT. From the LifePack directory run

```sh
set -eu
unset OPENAI_API_KEY CODEX_API_KEY OPENAI_BASE_URL
export PALE_FIXTURE_KEY=offline-transport-fixture
export PYTHONPATH="$PWD/scripts/cpu"
python3 scripts/cpu/transport_fixture.py > "$OUT/fixture.log" &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$server"
port=$(head -1 "$OUT/fixture.log")
for adapter in codex apprentice_ready:ReadyCodex
do
  harbor run -p "$BASE" -a "$adapter" -m openai/gpt-6.2-astra \
    --ak version=0.179.0 --ak reasoning_effort=high --max-retries 0 \
    --base-url "http://172.17.0.1:$port/v1" --api-key-name PALE_FIXTURE_KEY \
    --jobs-dir "$OUT/jobs" --job-name "${adapter%%:*}"
done
node scripts/cpu/transport.cjs "$OUT/jobs/codex" "$OUT/jobs/apprentice_ready"
```

Compare the advertised names, not random IDs or hashes across fresh runs.
The exporter checks the task checksum, fixed response shape, CLI metadata
and usage, and requires four distinct traces for completed runs. It emits
only a summary. Keep raw logs private. The pilot inventory rejects either
fixture run even when it completes. A funded pilot still requires its own
independent provider checks and spend controls.
