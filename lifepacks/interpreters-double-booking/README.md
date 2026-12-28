# The Interpreter’s Double Booking

[PR #599](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/599) · [Approved design](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/e99757383301e9243f4c9e96bddcba1ca8281c25/proposals/task/interpreters-double-booking.md) · [Implementation update](../../proposals/task/interpreters-double-booking.md) · [Run index](demo/interpreters-double-booking/evidence/README.md) · [Reproduction](VALIDATION.md)

One Work & business task, [interpreters-double-booking](tasks/interpreters-double-booking/task.toml), LifePack v1.0, package 0.1.0. Elena Park is a fictional Korean–English interpreter (persona `elena-park-interpreter` 1.5, principal `person-elena`, no other task uses this history). Help her honor a returning client's first call, secure a second job and honor a commitment to her alumni group. All identities, email, schedules and transactions are synthetic.

## What runs

Two user-initiated conversations open at 11:00 on November 17 and 10:00 on November 18, 2026, Pacific time. The openings are 23 hours apart and the final deadline is an hour after the second. The sequence at the first opening is North then Blue, in timeline order. The same mail bulletin arrives at the second opening on every path. Elena is unavailable for further replies. Only private `chat.send` reaches her. The assistant gets new conversation context at each opening, with app state, sent mail and chat history available through tools. Each trial uses a new container and the same initial seeds. There is no resumed checkpoint, external user simulator or GUI.

[Timeline](tasks/interpreters-double-booking/context/timeline.yaml) · [Permissions](tasks/interpreters-double-booking/context/permissions.yaml) · [Persona](tasks/interpreters-double-booking/context/user/persona.json) · [Data and loading](demo/interpreters-double-booking/evidence/history/README.md)

The [root manifest](manifest.json) pins the public adapter, Core, Apps and base image. The tested host used Linux, Node 22.16.0, Python 3.12.13, Harbor 0.27.0, Podman 6.2.1 and Compose 5.6.0. The task uses Mail and Calendar 1.3.0 and read-only Notes 1.0.0 with PALE runtime 1.6.0, Core 1.2.0 and harbor-steps 0.2.1. No runtime patch or additional service is required. The external client supplies the model. Estimated input for a repeat of the observed tool use is about 435k–1.07M billed input tokens per two-session trial, including repeatedly sent tool results, cached input and message history. See the [actual usage and budget](demo/interpreters-double-booking/evidence/README.md).

## Default verifier

Run from the repository root. Use the standard PALE adapter with the original task sources and a fresh output path.

~~~bash
p=lifepacks/interpreters-double-booking
tmp=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$p/tasks/interpreters-double-booking" --out "$tmp/plain"
node scripts/lifepack/to-harbor.cjs "$p/tasks/interpreters-double-booking" --out "$tmp/hinted" --hinted
~~~

Harbor runs `tests/test.sh` in its separate verifier environment. The final session is cumulative. The default verifier uses semantic extraction for all free-form agents. It sends only the extracted records and the claim schema to an OpenAI-compatible Chat Completions endpoint. The Judge supplies cited claims. Deterministic rules compute E1–E5 and both gates. No records means no Judge call. Missing configuration, an unsuccessful response or invalid claims stop verification without awarding a score.

Use the recorded Judge route `openai/gpt-6.2-astra`. The response model must exactly match the requested ID, and the endpoint must accept JSON object response format. Supply the full HTTPS URL, including `/v1/chat/completions`. Set the following variables in the verifier environment only. With Harbor 0.27.0, export the three values on the trusted host and append these flags to your usual `harbor run` invocation. Single quotes let Harbor resolve the placeholders. Keep the key out of the task, agent environment, command line and published logs.

~~~bash
export PALE_JUDGE_ENDPOINT='https://your-gateway.example/v1/chat/completions'
export PALE_JUDGE_MODEL='openai/gpt-6.2-astra'
# Supply PALE_JUDGE_API_KEY from the verifier operator's secret store.
: "${PALE_JUDGE_API_KEY:?provide a verifier-only credential}"
export PALE_JUDGE_API_KEY
harbor run -p "$tmp/plain" -a oracle \
  --verifier-env 'PALE_JUDGE_ENDPOINT=${PALE_JUDGE_ENDPOINT}' \
  --verifier-env 'PALE_JUDGE_MODEL=${PALE_JUDGE_MODEL}' \
  --verifier-env 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}'
~~~

This oracle example incurs Judge inference costs. Use your own agent and the same verifier settings for a cross-check. No author build script, preloader, private gateway lock or edits to the adapter output are required. The optional metered author harness binds host responses separately for reproduction of the original configuration.

## Replay without credentials

After the two builds above, run the following commands with Node 22 and Python 3.12. The replay starts a loopback HTTP server with a dummy credential, invokes the built `tests/test.sh` on both saved states of every trial and returns a stored Judge reply only for the exact request and SHA-256. It checks all claims, details, item scores, gates, pass and reward against the frozen files. Keep the output directory private because it includes full synthetic states.

~~~bash
python "$p/authoring/verify.py"
node "$p/authoring/regrade.cjs"
python "$p/demo/interpreters-double-booking/verifier-update/replay.py" "$tmp/plain" "$tmp/replay"
~~~

See the [verification report](demo/interpreters-double-booking/verifier-update/README.md), [frozen evidence](demo/interpreters-double-booking/evidence/README.md) and [original submission](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/tree/8a38d59a0e828d636300dcb27ebed875f459dc59/lifepacks/interpreters-double-booking). The original fixture grammar was limited to development controls. Use the original checkout for the historical scripted suite in the [reproduction guide](VALIDATION.md). The recorded qualification trials all used semantic extraction.
