# Initial Codex tool visibility

[Sanitized records](session-startup.json) · [Inspection code](../../../authoring/session-startup.cjs)

The stock adapter advertised only chat at the first request in all six
sessions. Requiring all seven servers without coordinating startup then
failed in sessions 1, 2, 3 and 6. The first named server was mail in
session 1 and files in the other three failures. Harbor returned
`reward_valid=true` despite four `NonZeroAgentExitCodeError` step records.
Only two requests reached the fixture. A separate concurrent initialization
probe saw the shared conversation lock time out while connecting files.
This is a possible cause, not a diagnosis of every failed handshake.

[ReadyCodex](../../../authoring/session_ready.py) lets one server at a
time initialize and list tools. A shell takes an advisory lock on the
Agent home directory. A Node process forwards the normal `pale-mcp`
traffic unchanged and releases the lock after the first tool list.
The lock times out at 90 seconds and the client startup limit is 105
seconds within the session budget. This does not alter the service's
conversation lock, App data, prompt or permissions. Each session on
the serialized run advertised all seven services. A separate check
completed 42 direct reads, with 44 tools listed in each session.

All three Harbor attempts used the same unhinted build. The two startup
policies used separate directories with the same adapter import name.
For reproduction the intermediate policy is named `parallel_ready`.
The records identify it separately, including failed sessions. The
original runs overlapped on the same host. Startup failures can depend
on load and need not recur during sequential reproduction.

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
for variant in stock parallel ready
do
  (
    d="$OUT/$variant"
    mkdir -p "$d"
    adapter=codex
    if [ "$variant" = ready ]; then adapter=session_ready:ReadyCodex; fi
    if [ "$variant" = parallel ]; then adapter=parallel_ready:ReadyCodex; fi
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
  done' > "$OUT/parallel/roster.log"
node authoring/session-startup.cjs --export "$OUT/stock" "$OUT/ready" "$OUT/parallel"
```

Timing and initial server lists can vary across machines. Run
`node authoring/session-startup.cjs` for summary consistency alone.
For a separately authorized unhinted pilot, first discard the fixture
environment and review the startup adapter with maintainers. Supply the installation report generated by `check-install.cjs` for the
same unhinted build. The earlier transport fixture checksum applies only
to those archived requests. The
`--inspect JOB INSTALLATION.json` mode expects the proposed ready adapter, rejects a
configured endpoint override and requires all seven initial names.
It is a startup check only. Provider identity, budget, real tool calls,
grading and every attempted run still need independent review.

## Session history and rewards

CloudLab replayed the two completed startup runs above and three separate
lesson-note controls (exchange, refund first and no-op). All 30 session
artifacts matched the scheduled Chicago clock. The current checkpoint
matched the active state, and each earlier checkpoint remained unchanged.
The verifier reward matched Harbor at each step and at the trial boundary.
Only session six reported grading complete. The failed parallel startup
remains in the report and is excluded from the 30 completed sessions.

The startup export was byte-identical to the archived report. All 18
control rows matched [the trial archive](piano-notes-trials.json), including
their snapshot digests. These checks keep the two build revisions separate.
They do not measure model performance.

Use the startup export above with the original directories. For the three
lesson-note runs, set JOBS to their Harbor jobs directory and run the
following from the package directory.

```sh
node --test authoring/*.test.cjs
node authoring/harbor-record.cjs "$JOBS/exchange" "$JOBS/refund" "$JOBS/nop"
node authoring/check-matched.cjs --notes
```

The raw directories are needed to compare earlier artifacts with later
checkpoints. The archived summaries alone cannot establish that history.
