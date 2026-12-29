# Initial Codex tool visibility

[Sanitized records](session-startup.json) · [Inspection code](../../../authoring/session-startup.cjs)

The stock run advertised chat in the first session, chat and messages in
the second, chat and HomeLink in the third, and chat and messages in the
last. Neither files nor notes appeared in any initial context. The agent
could miss Evelyn's device instructions before proposing a cheaper line.

[ReadyCodex](../../../authoring/session_ready.py) marks all seven declared
servers required with a 45-second startup timeout. It preserves the
original commands, prompts and permissions. All seven were advertised at
the first request in each of four sessions. In a separate direct check,
all 28 reads returned OK. Each session listed 55 tools in total.

CloudLab replayed the original stock and ReadyCodex directories. In all
eight sessions the verifier state matched the saved artifact, the clock
matched HomeLink's schedule and the current checkpoint matched the active
state. Each later session preserved every earlier checkpoint. The export
remained byte-for-byte identical because it omits personal records.
The compact summary alone cannot establish continuity. Use the original
directories with `--export` to check it again.

Run `node --test authoring/session-startup.test.cjs` from the package
directory to check mismatched verifier state, shifted clocks, rewritten
notes, missing history and unexpected future checkpoints with synthetic
records.

The independent read probe used a fresh copy of the image, no networking,
the Agent account and the normal session entry point. It initialized each
server, listed tools and made one read per service in each session. The
report stores the common list only after verifying every session separately.
The read probe used no Codex answers. It does not establish that a model
will use the tools well.

These are CloudLab transport checks with Harbor 0.27.0, Codex CLI 0.179.0
and the installed unhinted task checksum. The fixture accepts only synthetic
task input in this procedure. It sends a single fixed-format reply with a
random receipt per request. Its 11 input and 7 output tokens are invented.
Even a valid Harbor reward in this procedure says nothing about model
difficulty. No listed Agent model was contacted. The audit compares each
initial system tool list with the names observed in the HTTP request,
and checks the saved session IDs, snapshots, trace identity and counters.
Keep the source traces private. The summary contains no prompts or keys.

## Reproduction

Use an isolated Linux Docker host with bridge address 172.17.0.1, Python 3,
zstd, a writable Docker configuration and logs owned by the runner. From
the LifePack directory set BASE to the absolute unhinted build path and
OUT to a fresh absolute output directory. Use no real credentials.

```sh
set -eu
umask 077
unset OPENAI_API_KEY CODEX_API_KEY OPENAI_BASE_URL
export PALE_FIXTURE_KEY=offline-transport-fixture
export PYTHONPATH="$PWD/authoring"
export PYTHONDONTWRITEBYTECODE=1
for variant in stock ready
do
  (
    d="$OUT/$variant"
    mkdir -p "$d"
    adapter=codex
    if [ "$variant" = ready ]; then adapter=session_ready:ReadyCodex; fi
    python3 authoring/session_fixture.py > "$d/stub.log" &
    server=$!
    trap 'kill "$server" 2>/dev/null || true' EXIT
    sleep 1
    kill -0 "$server"
    port=$(head -1 "$d/stub.log")
    harbor run -p "$BASE" -a "$adapter" -m openai/gpt-6.2-astra \
      --ak version=0.179.0 --ak reasoning_effort=high --max-retries 0 \
      --base-url "http://172.17.0.1:$port/v1" --api-key-name PALE_FIXTURE_KEY \
      --jobs-dir "$d/jobs" --job-name wiring
  )
done
```

For the separate read probe, set IMAGE to the image ID of the same Agent
environment. Save it while the Harbor container is running. Only mount
the read script and session inputs in the separate disposable container.

```sh
mkdir "$OUT/probe"
cp authoring/session-reads.cjs "$OUT/probe/list.cjs"
for input in "$BASE"/steps/s*/workdir/.pale-step.json
do
  id=$(basename "$(dirname "$(dirname "$input")")")
  cp "$input" "$OUT/probe/$id.json"
done
chmod 755 "$OUT/probe"
chmod 644 "$OUT"/probe/*
docker run --rm --network none --hostname sessiontest \
  --add-host sessiontest:127.0.0.1 --user agent \
  -v "$OUT/probe:/tmp/check:ro" "$IMAGE" sh -ec '
  for file in /tmp/check/s*.json; do
    pale-session < "$file" >/dev/null
    node /tmp/check/list.cjs "$file"
  done' > "$OUT/ready/roster.log"
node authoring/session-startup.cjs --export "$OUT/stock" "$OUT/ready"
```

Timing and initial server lists can vary across machines. Run
`node authoring/session-startup.cjs` for summary consistency alone.
For a separately authorized unhinted pilot, first discard the fixture
environment and review the startup adapter with maintainers. The
`--inspect JOB` mode expects the proposed ready adapter, rejects a
configured endpoint override and requires all seven initial names.
It is a startup check only. Provider identity, budget, real tool calls,
grading and every attempted run still need independent review.
