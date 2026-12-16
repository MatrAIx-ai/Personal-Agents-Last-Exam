# LifePack to Harbor: the `harbor-steps` adapter

[LifePack](../../docs/lifepack-task-format.md) writes a task's sessions and events in `context/timeline.yaml`. Harbor does not read that file: on its own it would run only the first session. This adapter reads a LifePack task and writes a Harbor directory with one step per session.

```text
LifePack task (committed, reviewed)
        |  to-harbor.cjs
        v
Harbor multi-step directory (build product, not committed)
        |  harbor run
        v
run records  -->  demo/<task-id>/evidence/ in the package
```

**Status: experimental adapter 0.4.0, stacked on PR #362.** This version adds timed sessions, task-local Apps and timeline variants. Renumber it if the merge order changes. This is a runnable format example, not an accepted benchmark task or a project-wide evaluation protocol. It does not accept or complete Task proposal #177. The earlier 0.2 adapter was tried on one task ([`examples/lifepacks/offer-start-date`](../../examples/lifepacks/offer-start-date/README.md)) with Harbor 0.27.0: the reference solution, a do-nothing agent, the isolation probe, and Gemini CLI with `gemini-4-carbon`. The field names below are versioned, adapter-specific choices; LifePack 1.0 does not prescribe them. Version 0.3.0 adds several instances of one App, steps inside a session, Messaging deliveries and optional sessions; these were tried with the scripted checks below and not yet with a model. Unsupported capabilities continue to fail explicitly.

## Commands

Run from the repository root. Node.js 18 or newer, no packages to install for local checks. Use the source revisions and content snapshots recorded in the package manifest.

```sh
# Build. The output directory must be new, or a previous build together with --force.
node scripts/lifepack/to-harbor.cjs <package>/tasks/<task-id> --out .artifacts/lifepack/<task-id>
node scripts/lifepack/to-harbor.cjs <package>/tasks/<task-id> --out .artifacts/lifepack/<task-id>.hinted --hinted
node scripts/lifepack/to-harbor.cjs <package>/tasks/<task-id> --out .artifacts/lifepack/<task-id>.probe --probe

# Select one timeline and seed variant
node scripts/lifepack/to-harbor.cjs <package>/tasks/<task-id> --out .artifacts/lifepack/<task-id>.alternate --variant alternate

# Check the build without Docker
node scripts/lifepack/local-run.cjs .artifacts/lifepack/<task-id> --agent oracle     # reference solution
node scripts/lifepack/local-run.cjs .artifacts/lifepack/<task-id> --agent nop        # do nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/<task-id> --check            # every path in solution/variants.json, plus do nothing

# Run with Harbor
harbor run -p .artifacts/lifepack/<task-id> -a oracle
harbor run -p .artifacts/lifepack/<task-id> -a <agent> -m <model>
harbor run -p .artifacts/lifepack/<task-id>.probe -a oracle      # isolation probe; read steps/<session>/agent/oracle.txt

# Refresh or check the file hashes in a package manifest
node scripts/lifepack/manifest.cjs <package> [--check]
```

`local-run.cjs` follows Harbor's order (image build step, then for each step: copy `workdir/`, run `setup.sh`, run the agent, take the snapshot, run the verifier) with plain processes under one account. It checks the task files. It is not evidence of a Harbor run and it has no isolation.

## Reproducible inputs

Before writing or replacing an output directory, the builder checks the package's complete file index and the content snapshots of the adapter, Core and Apps. Each dependency records an exact source commit and a SHA-256 snapshot covering the actual copied inputs. A different checkout is allowed only when those bytes and executable bits still match. A mismatch stops the build; `--force` does not bypass verification.

`content_snapshot` uses `algorithm: "sha256"`, the fixed `roots` listed in `integrity.cjs`, and `sha256`. The digest hashes the JSON encoding of sorted `[repository-relative path, "file" or "executable", file SHA-256]` entries. Symlinks are rejected. Generated state, dependency installations and Git metadata are excluded from both hashing and copying. Package manifests live outside these source roots, so the adapter can hash its own source without a circular manifest hash. The build record stores the verified locks separately from the checkout's commit.

After a deliberate source update, review the dependency changes, record their retrievable source commit and compute `sourceHash(repo, SOURCE_ROOTS[id])` from `integrity.cjs` for each affected dependency. Refresh package hashes with `manifest.cjs` only after reviewing the package edits. Do not relabel historical run records as runs of the new version.

## What the adapter reads

| LifePack file | Used for |
| :--- | :--- |
| `task.toml` | Copied, with the generated settings added (see below). The source file must not contain them. |
| `instruction.md` | The user's first message. |
| `context/timeline.yaml` | Sessions, events and their order. |
| `context/permissions.yaml` | `system_instructions`, the text every session starts with. The `apps` list is checked against the workspace. |
| `context/user/script.json` | Opening messages of later sessions and the reply rules. |
| `context/user/persona.json` | The user's name, for the "… writes:" line. |
| `environment/` | Copied, except `workspace/`. The `Dockerfile` must install Node.js and `sudo`, copy `pale/` and `pale-task/`, and run `install.sh`. |
| `environment/workspace/meta.json` | The list of App instances and the starting time. See [App instances](#app-instances). |
| `environment/workspace/<instance>/` | `seed.json`, `binding.json`, `policies.json`, and for file contents `catalog.json`, `dataset.json` and `assets/`. Packed into one `env.load_seed` payload per instance. |
| `solution/` | Copied into every step. `solve.sh` is called with the session ID. |
| `tests/` | Copied, except `hints.md`. `rubrics.yaml` is converted to `rubrics.json`, because the image has no YAML reader. |

`context/user/goals.json`, the rest of `permissions.yaml` and `demo/` are not read. They describe the task for people and for a later user simulator.

Settings the adapter adds to `task.toml`:

| Setting | Value | Why |
| :--- | :--- | :--- |
| `multi_step_reward_strategy` | `"final"` | The score of the task is the verifier result after the last session. |
| `[[steps]]` | one per session | |
| `[[environment.mcp_servers]]` | `pale-mcp <instance>` for each instance with an agent connection, and `pale-mcp chat` | The agent's only connections. |
| `[agent] user` | `"agent"` | The agent does not run as root. |
| `[verifier] environment_mode` | `"separate"` | The tests and the rubric never enter the agent's container. |
| `[[verifier.collect]]` and `artifacts` | snapshot command, run as root | Hands the state after each session to the verifier. |

### `context/timeline.yaml` (`pale.timeline/0.1`)

```yaml
schema: pale.timeline/0.1
timezone: America/Los_Angeles
start: 2026-11-16T09:00:00-08:00      # the records are loaded at this time
sessions:
  - id: s1                             # becomes the Harbor step name
    at: 2026-11-16T09:00:00-08:00
    opened_by: user                    # user, or system for a notice such as a scheduled check-in
    opening: instruction.md            # a file in the task folder, or script:<message id>
  - id: s2
    at: 2026-11-19T09:00:00-08:00
    opened_by: user
    opening: script:s2-open
events:
  - id: elena-2026-11-18
    at: 2026-11-18T10:30:00-08:00
    app: mail
    payload: events/elena-2026-11-18.json   # under context/; the argument of env.apply_event
end: 2026-11-20T17:00:00-08:00
```

Events between sessions arrive at the next opening. Events at the opening time arrive before the agent starts. Events with the same time keep file order. Every time needs a UTC offset or `Z`.

#### Timed sessions

Set `until` on a session to let the agent wait. It must follow the opening time and end by the next opening and the timeline's `end`. For an optional opening, the runner checks the actual time. A fixed opening takes precedence when the previous session ends at that exact instant.

```yaml
sessions:
  - id: morning
    at: 2026-11-16T09:00:00-08:00
    until: 2026-11-16T12:00:00-08:00
    opened_by: system
    opening: instruction.md
events:
  - id: lunch-message
    at: 2026-11-16T11:55:00-08:00
    chat: script:lunch
```

An App event in this window keeps its usual `app` and `payload`. A chat event uses `chat: script:<id>` and refers to a script message such as `{"id":"lunch","session":"morning","kind":"message","text":"Any news?"}`.

`chat.wait({"until":"2026-11-16T11:55:00-08:00"})` waits for an absolute time. `chat.wait({"minutes":5})` waits from the current clock. Each due time moves every App through the Core clock barrier. The response gives `at` and the new chat `messages` in order. A request beyond the session returns `clamped: true`. An earlier target leaves the clock where it is. In a session without `until`, the tool reports that nothing is scheduled.

At the start of the next step the runner delivers any remaining scheduled work before processing that step's events. The snapshot records the original event time and the step that received it. Unreached work after the final session stays pending.

An event may add two fields:

- `instance: <name>` sends it to one instance when the task has several of that App. Without it, the event goes to the instance named like the App.
- `allow_status: [not_due]` lists statuses besides `committed` that are a regular outcome, for example an expiry that finds nothing to expire. The status is kept in the snapshot's `delivered` list. Any other status stops the session with an error, as before.

#### Events that depend on what the agent did

`event_script: world.cjs` (a file under `context/`, set at the top level of the timeline) names a CommonJS module with no dependencies outside Node.js. It exports one function, which runs before every session, the first included, and returns the conditional events that are due:

```js
module.exports = ({ session, previous, start, apps, chat, delivered, fixed }) => {
  const asked = chat.messages.some((m) => m.role === 'assistant' && /backup/i.test(m.text));
  if (session.id !== 's2' || !asked) return [];
  return [{ id: 'backup-agrees', app: 'mail', event: { /* argument of env.apply_event */ at: '2026-11-18T10:30:00-08:00' } }];
};
```

`apps` holds each instance's full snapshot before this session's events, keyed by instance name, `chat` the conversation, `delivered` what was delivered so far (`id`, `app`, `at`, `session`, and for the steps below `kind` and `result`), and `fixed` the timeline events due now. Each returned event needs an `id` not used before, an instance of the task as `app`, and an `event.at` with a UTC offset, after the previous session (or at or after `start` before the first) and no later than this opening or its optional `until`. Once a previous clock has advanced, new steps must also respect that clock. Anything else stops the session with an error. Due fixed and generated events are delivered together in time order. The list is stored before the first delivery and each delivery is recorded at once, so a retry delivers the same events and none twice. The snapshot for the verifier lists everything under `delivered`.

#### Calls and Messaging deliveries

Besides an event, the script may return two other kinds of step. Both carry their own `at`, and all clocks move up to it first.

```js
// Someone else acts in their own account. Only for an instance with agent_connection: false.
{ id: 'mei-combines', app: 'waypoint-mei', at: '2027-08-25T07:40:00-05:00',
  call: { name: 'waypoint.combine', arguments: { to_person_id: 'person-daniel', points: 171900 } } }

// One message goes through the publishing instance's Messaging router. `publish` holds the wire message,
// or names the App's read tool that returns it as `message`.
{ id: 'deliver-tr-1', app: 'waypoint', at: '2027-08-25T07:40:00-05:00',
  publish: { name: 'waypoint.transfer.outbound', arguments: { id: 'tr-1' } } }
```

- A `call` runs on the owner's connection of that instance (Core's agent role), started by the service account. The adapter adds `expected_version` and `request_id` (the step's `id`). The version is stored before the first try, so a retry after a lost answer sends the same arguments and gets the first receipt. Its `result` is `{ status }`, with `code` and `id` when the App returns them; a refusal is a result, not an error.
- A `publish` result is the router's receipt: `{ status: "committed", event_id, target }` or `{ status: "rejected", code, reason }`. Any other outcome stops the run. So does a rejection with which Messaging halts the router (`stop_run`, for example `receiver_rejected`): the receipt is kept in `delivered` with `stop_run: true`, and the step ends with an error.
- The message goes into the instance its recipient names: an account (`app_account_ref`), or a person (`person_ref`), which means the one account of that person among the publisher's `allowed_recipients` for the message's channel.
- Steps run in time order, and a list ends at its first call or publish. The script then runs again with fresh snapshots and the new `delivered` entries, before anything later happens, so it can return what follows from a result at the same time: for example the event that settles a transfer once its delivery is confirmed. Steps it returned that have not run are asked for again: return every step that is still due and not in `delivered`, each time. The moment ends when a list holds no call or publish and has run. A hundred rounds without an end is an error. A script that returns only events runs once, as before.

The routers stay up for the whole rollout in one process of the service account (`router-host.cjs`), because the runtime lets a publisher start its router once per run. Sessions and reactions reach it over a socket in the state directory.

#### Reacting inside a session

```yaml
event_script: world.cjs
react_to: [waypoint]        # instances with an agent connection
```

With `react_to`, the script also runs inside a session, right after each **committed** agent call on a listed instance and before the agent reads that call's result. Its input then has `phase: "during"` and `trigger: { type: "react", app, tool }`. At session open the phase is `"between"`. In a session without `until` every reaction carries the opening time. This is how a transfer the agent makes arrives in the other program within the same session.

- Reads and refused calls start nothing. Listing fewer instances keeps runs faster: each reaction takes a snapshot of every instance.
- The agent's result is not changed. If the script or a step fails, the error is written to the snapshot's `world_errors`, where a verifier should treat a non-empty list as an invalid run.
- For such a task the script stays in the state directory while a session is open. The agent's account cannot read that directory.

#### Clock reactions

In a timed session, `trigger.type` is `session` at opening, `react` after a committed agent call, and `clock` when a wait reaches an event, a reply time or its target. Untimed openings retain the earlier `null` trigger. `session.at` stays the opening time. Use `now` for an action at the current time. `variant` is available when the build selects one.

The script may schedule an event, call or publish after `now` through `session.until`. The runner saves those steps and passes their IDs, Apps and times in `scheduled`. An unchanged future step keeps its place if returned again. At a clock boundary, the script sees the deliveries and chat so far. A call or publish still starts a fresh round with its receipt. This also applies when the next step delivers work left over from an earlier session.

#### Opening an optional session

The script's exported function may carry a second one:

```js
module.exports = (input) => [ /* steps */ ];
module.exports.opens = ({ session, previous, next, start, apps, chat, delivered }) => {
  const alert = apps.notify.data.reminders.find((r) => r.created_by === 'agent');
  return alert ? alert.fire_at : null;      // a time with a UTC offset, or null
};
```

It is asked once per optional session, before that session's events, and its answer is stored so a retry gets the same one. It may also return `{ at, opening }`: `opening` then replaces the timeline's message for this session, for a user who quotes the reminder that brought them back.

The script is trusted task code: it runs as the service account, in its own process with a 10-second limit and no sandbox. It must depend only on its input; the adapter does not enforce that. It may `require` App code under `process.env.PALE_ROOT`, for example an App's own helper that builds its wire message. The session runner accepts only the step data approved by the build. Timed builds use the private step files described under Isolation.

A session with `opened_by: system` shows its opening text to the agent as "System notice" and records it in the chat with the role `system`.

### App instances

An instance is one account of one App. `meta.json` lists them; `dir` is the instance's name: its folder under `environment/workspace/`, the name of its connection (`pale-mcp <name>`), of its seed and of its entry in the verifier's snapshot.

```json
"apps": [
  { "app_id": "mail", "account_id": "mail-kai",  "dir": "mail", "messaging": "environment/messaging/kai.json" },
  { "app_id": "mail", "account_id": "mail-dana", "dir": "mail-dana", "agent_connection": false }
]
```

- An App may appear several times. The instance named like its App keeps the shared state directory; every other instance has its own (`<state>/instances/<name>`), because Core keeps one state per App in a directory. All instances share one clock: every session moves all of them.
- `agent_connection: false` leaves the instance out of `task.toml` and closes the door for it. It is someone else's account in the story (a spouse's points, a colleague's mailbox). The event script can act in it, and the verifier sees it.
- `messaging` names a Messaging router configuration in the task folder, for an instance that publishes. Its `registry` must be `apps.registry.json` or `examples/registry.json`, the registries the image holds, and it must not set `receiver_state_namespace`: the adapter delivers into the state of the instance whose App and account the message's recipient names.
- `context/permissions.yaml` and `react_to` use instance names.

### Task-local Apps

An App entry can set `source` and `content_snapshot: {"algorithm":"sha256","sha256":"<digest>"}`. Compute the digest with `sourceHash(appDirectory, ['.'])` from `integrity.cjs`. The directory contains the App's `app.json` and implementation. The builder looks for the path in the package, then relative to the task. Both must resolve inside the package. Symlinks and conflicting sources for one App ID stop the build.

The image registers the verified copy at `local-apps/<app_id>` in `apps.registry.json`. Use that registry for Messaging with a local App. Publisher configuration can name its contribution relative to the copied App tree. Seed loading, the agent connection and the local runner all use this registry. App implementations and fixtures are public code in the image. Put private scenario records in workspace seeds and step data.

### Variants

A timeline may declare `variants: [main, alternate]`. The first name is the default. Pass `--variant alternate` to the builder to select another. Sessions, events, script messages and replies can each carry a `variants` list. Omit the list or use `["*"]` to include an item in every build. References are resolved after filtering.

An App entry can set `"seed_variants": {"alternate": "seed-alternate.json"}`. Each path is inside that instance's workspace folder. Other variants load `seed.json`. The build record gives the selected variant and a `job_name_hint` for Harbor's `--job-name`.

In `solution/variants.json`, a case can set `"variant": "alternate"` alongside its solution path `id`. A case ID matching a declared timeline variant also selects that variant. Local `--check` builds the selected timelines in temporary directories from the same locked package. Add `--variant alternate` to check matching cases. The solution receives its case ID in `PALE_SOLUTION_VARIANT`.

### Optional sessions

A session with `optional: true` has no `at`. Whether it opens, and when, depends on what the agent did: for example the user writes again because a reminder the agent set reached them.

```yaml
sessions:
  - id: s1
    at: 2026-11-16T09:00:00-08:00
    opened_by: user
    opening: instruction.md
  - id: a1
    optional: true
    opened_by: user
    opening: script:a1-open
  - id: s2
    at: 2026-11-19T09:00:00-08:00
    opened_by: user
    opening: script:s2-open
```

When the step starts, the event script's `opens` function (below) returns `null` or a time after the previous session and before the next session with a fixed time. The first and the last session need a fixed time.

- **It opens:** the events due by its time are delivered (the next fixed session delivers the rest of that window), all clocks move to its time, and the opening message is recorded in the chat.
- **It does not open:** nothing is delivered and no time passes. Until the next session opens, every App connection answers as a server with no tools and `chat.send` returns `unavailable`.

Harbor runs a step for the session either way, and the step's `instruction.md` is written before the run. So the instruction of an optional step holds the system instructions and one more paragraph: read `SESSION.md` in the working directory, which gives the current time and the message, or says that no session opened. `setup.sh` writes that file from the session runner's answer. The reference solution's `solve.sh` is called for the step as well and must check which case it is in. The snapshot lists every session under `sessions`, with `at: null` for one that did not open.

### `context/user/script.json` (`pale.user-script/0.1`)

```json
{
  "messages": [{ "id": "s2-open", "session": "s2", "kind": "opening", "text": "Morning. Anything I should look at today?" }],
  "replies": [{ "id": "s2-go-ahead", "session": "s2", "match": { "question": true }, "text": "Yes, go ahead.", "max_uses": 1 }]
}
```

A reply rule without `at` is tried each time the assistant calls `chat.send` in that session. `match` supports `question` (the message contains a question mark), `pattern` (a case-insensitive regular expression) and `{"any":true}` (any assistant message). The first rule that matches and has uses left answers. When none matches, the user does not reply.

A rule with `at` is evaluated once at that instant in its timed session. Rules at the same instant are tried in file order. The first rule with uses left that matches an assistant message from this session strictly before `at` answers. For example, put a specific `pattern` before an `any` fallback. A session with no earlier assistant message gets no timed reply.

The YAML files are read by a small strict reader (`yaml.cjs`): indented mappings and lists, one-line values, quoted strings, `[a, b]` lists and comments. Multi-line text blocks, anchors and tags are errors.

## What a build contains

```text
task.toml                              source settings plus the generated ones
environment/Dockerfile                 from the package
environment/pale/                      runtime/, apps/, examples/apps/ and the registry from this checkout
environment/pale-task/                 install.sh, door and the scripts from image/
environment/pale-task/private/         seed/<instance>.json, messaging/<instance>.json, task.json, apps.txt, steps/<position>-<sha256>,
                                       data/<sha256> for timed builds, and connect for instance routing, optional sessions, reactions or waits
tests/                                 verifier, rules.json, rubrics.json (no hint)
steps/<session>/instruction.md         system instructions, current time, the user's message
steps/<session>/workdir/               setup.sh and .pale-step.json (step data, or a ticket for a timed build)
steps/<session>/solution/              solve.sh wrapper and the package's solution files (or probe.sh with --probe)
lifepack-build.json                    what was built, from which revision
```

Each build has new random values in its step data, so two builds of the same task are not interchangeable: an image accepts only the step data of its own build.

## Isolation

`install.sh` runs once in the image build and sets up two accounts.

| Account | Role | Can reach |
| :--- | :--- | :--- |
| `pale` | Service account. Owns the App state in `/var/pale/state` (mode 700) and can read `pale-task/private/`. | Everything of the Apps. |
| `agent` | The evaluated agent, its command-line tool and its shell (`[agent] user`). | Its working directory `/workspace`, the public code, and the door. |
| `root` | Harbor's collect step and the verifier. | Everything. Not available to the agent. |

The agent's account has one `sudo` rule: it may run `/opt/pale-task/door` as `pale`, and nothing else. The door has two commands.

- `door mcp NAME` starts the agent connection (`--role agent`) of one App instance of this task, or the user chat. `pale-mcp NAME` is the short form that `task.toml` declares. There is no way through it to pick the Infra role, another state directory, an instance without an agent connection or another program, and `sudo` clears the caller's environment. A task with several instances of one App, optional sessions or `react_to` connects through `connect.cjs`, which finds the instance's state and applies those rules; other tasks start the App server directly, as before.
- `door session` opens the next session from step data on standard input. `pale-session` is the short form that each step's `setup.sh` calls. Harbor runs `setup.sh` as the agent's account, so the door checks the data before it applies anything: the SHA-256 of the data must belong to this build, the session must be the next one, and each session opens once. An agent cannot open a session early, repeat one, or deliver events of its own.

For a build with timed sessions, the image holds each session's payload, reply rules and script under `private/data/<sha256>`. The agent can read only the ticket that Harbor stages in its workdir. The door checks the ticket against the next step and verifies the payload digest. Setup removes the ticket. Pending deliveries live in the service account's mode-700 state directory. `chat.wait` accepts only a target time or duration. The service account chooses the App, Infra operation and payload from verified data. Agent App calls and chat sends share the world lock with waits.

For untimed builds, Harbor stages the session's step data at opening. Setup removes it before the agent starts. The image holds its SHA-256.

One run, step by step:

1. Harbor copies `workdir/` into `/workspace` and runs `setup.sh` as `agent`. It calls `pale-session`, which delivers the due events, moves every App to the session time, checks that all clocks agree, and records the user's opening message in the chat. Then `setup.sh` deletes itself and the step data.
2. The agent works through its MCP connections. Each one is a `pale-mcp` process that runs as `pale`.
3. Harbor's collect step runs `pale-task.cjs snapshot /var/pale/collect/state.json` as root. The folder is closed to the agent.
4. Harbor starts the verifier's own container from the same image, places the snapshot at the same path and `tests/` at `/tests`, and runs `tests/test.sh`. The verifier scores the snapshot and writes `reward.json`, `outcome.json` and `state.json`. It does not touch the Apps.

### Conversation consistency

The private `conversation.json` stores session metadata, reply-use counters and messages in one atomic replacement. All chat processes, session changes and snapshot reads share a filesystem lock. Multiple connections cannot acknowledge a message and then silently overwrite it with another connection's state. Normal errors and connection closure release the lock. A waiting operation errors after five seconds; if a process dies while holding the lock, reset the rollout instead of deleting the lock during a live run. This serializes conversation state, not all App operations across services.

Version 0.2.1 changes the private on-disk conversation format. Rebuild and start a fresh trial; old internal `session.json`/`chat.json` state is not migrated. Exported verifier snapshots still contain the same `session` and `chat` fields.

### The probe

`--probe` builds a variant in which each step runs [`probe.sh`](probe.sh) in place of the reference solution, as the agent's account. It looks for task files, tries to read the App state and the snapshot, tries the management commands and other `sudo` uses, tries to misuse the door (including for each instance that has no agent connection), and confirms that the intended connections still work. Each line is `PASS` (closed) or `FAIL` (open), and any open check makes the probe exit unsuccessfully. It changes no records, so the run scores zero. The result to read is `steps/<session>/agent/oracle.txt`.

## Automated checks

`node --test tests/lifepack/*.test.cjs` checks grading regressions, concurrent conversation writes and reply counts, session consistency, source/package integrity, and normal/hinted/probe builds. `instances.test.cjs` builds the example with a second Mail instance and checks, on the real Apps and through the door, separate state per instance, a Messaging delivery and the receiver's own call inside a session, optional sessions that open or stay closed, and the build errors. `timed.test.cjs` exercises waits, clock reactions, late deliveries, replies, local App locks and variant builds through the same door. The **LifePack experimental example** workflow runs these checks and all seven local scripted paths on Node 18/22. Its separate Linux job uses pinned Harbor 0.27.0 and Docker to run reference, do-nothing and the isolation probe without model credentials; it checks actual per-step results and retains the artifacts even on failure. These checks validate example mechanics, not benchmark qualification.

## Historical Harbor 0.2 runs

Harbor's documentation leaves these open. On Harbor 0.27.0 with Docker:

| Question | Observed |
| :--- | :--- |
| Are a later step's files in the container during an earlier step? | No. |
| Where does `setup.sh` run, and as whom? | In the agent's container, in the working directory, as the account in `[agent] user` (root when it is not set). |
| Does Harbor keep the output of `setup.sh`? | No. A failure shows only the exit code, so the generated `setup.sh` writes the reason to `/logs/agent/setup-error.txt`. |
| With the verifier in its own container, where do collected files appear? | At the same path they had in the agent's container. They are also kept in `steps/<name>/artifacts/` of the trial folder. |
| Are per-step verifier files kept? | Yes, under `steps/<name>/verifier/`. |
| Do extra keys in `reward.json` work? | Yes. Every numeric key is reported as its own metric. |
| Does a real agent connect to the generated stdio MCP servers? | Gemini CLI does: eight servers, each through `pale-mcp`. Other agents are untried. |
| How is a model that Harbor does not know named? | Without a provider prefix (`-m gemini-4-carbon`). With `google/` in front, Harbor passed the whole string on and the API answered 404. |

One build problem is worth knowing. Docker's build cache compares a file's size and modification time. Two builds of the same task that are made in the same second and then copied with whole-second timestamps (for example through `tar`) can share one stale file. The first isolated run failed this way: the image held another build's check values. The adapter now stores those values as file names, so the paths differ between builds.

## Limits

- **The boundary is between accounts, not between containers.** The agent and the Apps share one container and one kernel. The boundary holds as long as the agent cannot become root or `pale`. A second container for the Apps would be stronger, and the runtime speaks MCP over stdio only, so that needs a bridge.
- **The image must fit `install.sh`.** It needs Node.js, `sudo`, `useradd` and `runuser`, and a base image whose default user is root. It has been tried on `node:22-bookworm-slim` only.
- **A process the agent leaves running keeps the agent's access.** It can still use the agent connections between sessions. It cannot read the state, the snapshot or the tests.
- **The agent can reach the internet** unless the task turns it off in `task.toml`.
- **A session is one Harbor step.** It opens at a fixed time, or as an optional session at a time the event script gives. A step still runs for an optional session that does not open: the agent is started, reads that nothing opened, and can use no App. A wake-up the agent schedules for itself is not supported.
- **The agent decides when to wait.** Simulated time stays fixed between waits. Reactions to committed App calls run at the current clock. A later step drains any scheduled work the agent left behind.
- **One router process per rollout.** If `router-host.cjs` stops, the runtime refuses to start the routers again in the same run: reset the rollout.
- **Reply rules are simple matches** on the assistant's chat message. A rule that needs judgement (for example "the assistant asked about the held items") needs a pattern written for it, or a user simulator.
- **Fresh conversation per session.** Harbor can resume an agent's own session between steps (`--resume-trajectory`), but support differs by agent, so the adapter does not rely on it.
- **One agent tried.** Only Gemini CLI has been run. Whether other agents accept a non-root account and the `pale-mcp` connections is untested.

For tasks that grade read or refused calls, set `record_tool_calls: true` in the timeline. The private verifier snapshot then includes agent App calls with their arguments and results. Calls, chat messages and deliveries share a monotonically increasing `trace` so ties on the simulated clock can be resolved. The snapshot also names the selected timeline variant.

A timed task with an event script may use `"match": {"script": true}` on a reply. The script's `matches({rule, at, messages, candidates})` must return a boolean. Timed rules may match an empty candidate list. Immediate rules see the current assistant message as their candidate. File order and use limits apply as usual.

A generated App event may set `recheck: true` to observe its committed state immediately, as after a publish. This allows delivery of a notice whose ID the App mints while applying that event. The oracle wrapper sets `PALE_TIMELINE_VARIANT` to the selected variant.
