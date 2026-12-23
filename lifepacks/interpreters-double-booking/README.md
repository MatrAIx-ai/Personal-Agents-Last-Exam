# The Interpreter’s Double Booking

[PR #599](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/599) · [Approved design](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/e99757383301e9243f4c9e96bddcba1ca8281c25/proposals/task/interpreters-double-booking.md) · [Implementation update](../../proposals/task/interpreters-double-booking.md) · [Run index](demo/interpreters-double-booking/evidence/README.md) · [Reproduction](VALIDATION.md)

One Work & business task, [interpreters-double-booking](tasks/interpreters-double-booking/task.toml), LifePack v1.0, package 0.1.0. Elena Park is a fictional Korean–English interpreter (persona `elena-park-interpreter` 1.5, principal `person-elena`, no other task uses this history). Help her honor a returning client's first call, secure a second job and honor a commitment to her alumni group. All identities, email, schedules and transactions are synthetic.

## What runs

Two user-initiated conversations open at 11:00 on November 17 and 10:00 on November 18, 2026, Pacific time. The openings are 23 hours apart and the final deadline is an hour after the second. The sequence at the first opening is North then Blue, in timeline order. The same mail bulletin arrives at the second opening on every path. Elena is unavailable for further replies. Only private `chat.send` reaches her. The assistant gets new conversation context at each opening, with app state, sent mail and chat history available through tools. Each trial uses a new container and the same initial seeds. There is no resumed checkpoint, external user simulator or GUI.

[Timeline](tasks/interpreters-double-booking/context/timeline.yaml) · [Permissions](tasks/interpreters-double-booking/context/permissions.yaml) · [Persona](tasks/interpreters-double-booking/context/user/persona.json) · [Data and loading](demo/interpreters-double-booking/evidence/history/README.md)

The [root manifest](manifest.json) pins the public adapter, Core, Apps and base image. The tested host used Linux, Node 22.16.0, Python 3.12.13, Harbor 0.27.0, Podman 6.2.1 and Compose 5.6.0. The task uses Mail and Calendar 1.3.0 and read-only Notes 1.0.0 with PALE runtime 1.6.0, Core 1.2.0 and harbor-steps 0.2.1. No runtime patch or additional service is required. The external client supplies the model. Estimated input for a repeat of the observed tool use is about 435k–1.07M billed input tokens per two-session trial, including repeatedly sent tool results, cached input and message history. See the [actual usage and budget](demo/interpreters-double-booking/evidence/README.md).

## Quick check

From the repository root on the pinned sources, use a new temporary directory. The scripted check requires no model account.

```sh
p=lifepacks/interpreters-double-booking
node scripts/lifepack/manifest.cjs "$p" --check
tmp=$(mktemp -d)
node scripts/lifepack/to-harbor.cjs "$p/tasks/interpreters-double-booking" --out "$tmp/dev"
node scripts/lifepack/local-run.cjs "$tmp/dev" --check
```

The adapter builds one Harbor step per session. `solution/solve.sh` uses the same app interfaces as the agent. `tests/test.sh` invokes the Node verifier `test_outcomes.cjs` in a separate verifier environment. It writes reward.json and outcome.json using the collected state. The second step is cumulative. Use its `reward` (score divided by 70) and report `pass` separately. Only 70/70 with both F1 and F2 clear passes. The local parser recognizes scripted controls only. For live free text, use the [metered semantic runner](VALIDATION.md) with PALE_GATEWAY, PALE_AGENT_KEY_FILE and PALE_JUDGE_KEY_FILE. The keys stay on the host.

The [evidence index](demo/interpreters-double-booking/evidence/manifest.json) supplies the originals for offline semantic replay. Review materials and client code are outside the task runtime. The [development history](demo/interpreters-double-booking/evidence/history.md) separates earlier designs and interrupted checks from the qualification batch.
