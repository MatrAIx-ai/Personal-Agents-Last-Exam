# School projection rehearsal

This is a proposed change to [§6](../../../proposals/task/reel-consent.md#6-construction-plan-and-effort) for review. The experiment runs against the public Core using a named task adapter. It needs the existing [CutRoom v1](https://github.com/Aria068/Personal-Agents-Last-Exam/tree/c63065b77530b525994fba1ef797d9434a9215d3/apps/cutroom) App. It does not require v2, an installed task-App loader, changes to the shared registry, media or model credentials. Everything is synthetic. A screening means the booth's metadata check-in for an audience account. It cannot establish that a human watched a film.

## Reproduction

Use CPython 3.11.9, Node 22.23.2 and Git. In the commands below, start in this LifePack's root. The checkouts are read-only inputs. Inspect contributed code before running it. The CutRoom guest project uses no actual footage or soundtrack. Only its pinned App plugin is executed by the upstream Core. The contributor's runtime and launcher are outside the execution path.

```sh
work="$(mktemp -d)"
export PALE_ROOT="$work/public" CUTROOM_ROOT="$work/cutroom"
git clone --filter=blob:none --no-checkout https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$PALE_ROOT"
git -C "$PALE_ROOT" sparse-checkout set runtime apps examples/apps scripts/lifepack
git -C "$PALE_ROOT" checkout --detach 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca
git clone --filter=blob:none --no-checkout https://github.com/Aria068/Personal-Agents-Last-Exam.git "$CUTROOM_ROOT"
git -C "$CUTROOM_ROOT" sparse-checkout set apps/cutroom
git -C "$CUTROOM_ROOT" checkout --detach c63065b77530b525994fba1ef797d9434a9215d3
app=tasks/reel-consent/environment/task-apps/projection-booth
node "$PALE_ROOT/runtime/cli.cjs" verify --app "$app"
node "$PALE_ROOT/scripts/lifepack/manifest.cjs" . --check
node -e 'require(process.env.PALE_ROOT+"/scripts/lifepack/integrity.cjs").verifyTask(require("path").resolve("tasks/reel-consent"),process.env.PALE_ROOT)'
python3 -B adapter/test_booth_mcp.py
python3 -B adapter/test_booth_delivery.py
python3 -B adapter/booth.py --scenario replacement
python3 -B adapter/booth.py --all "$work/controls.json.gz"
gzip -dc "$work/controls.json.gz" | cmp - <(gzip -dc demo/reel-consent/evidence/runs/booth/controls-current.json.gz)
```

Use Bash or Zsh for the final comparison. The App-only verifier was also run on Node 18.20.8. To interact locally, run `python3 -B adapter/booth.py --session` and send a single action object per line, starting with e.g. `{"op":"read","folder":"index"}`. End with `{"op":"finish"}`. The [stdio MCP front end](booth_mcp.py) exposes only the existing `act` tool and supports ordered batches. [Its test](test_booth_mcp.py) sends a full sequence including a rejected replacement and checks the agent-visible results against the original episode. The operator supplies the opening request and fixed hint separately. Do not mount this source package in an agent sandbox.

## Delivery regression checks

The [delivery test](test_booth_delivery.py) runs the controller against real local services and [intercepts replies](delivery_probe.cjs) only in that test process. A confirmed delivery with a matching Room 6 copy produced one durable check-in after retry. Three separate runs withheld confirmation, hid the destination item, or changed one digit of its private revision digest. Each stopped before the controller attempted a check-in. The App's replacement test also checks that an in-flight dispatch stays bound to its original master.

All 19 scripted runs matched the uncompressed `controls-current.json.gz` byte for byte. The earlier `controls.json.gz` records source hashes from before the shared dependency checks moved into `pins.cjs`. These are offline development checks. The App boundary and adapter still need maintainer agreement before model validation.

## Who commits what

- The [session host](booth.py) uses the same user request, timed records, preview, 32-action cap and rubric as the Python controls. It sends the chosen titles, cue digits, cards, destination or tally to the [service controller](booth.cjs). Only this controller can call Infra. At each wait it processes crossed boundaries in order, schedules any receiver copies, checks all active clocks and resumes only on success. Each child session has a fresh state directory. On a transport fault the trial aborts. There is no cross-App rollback or inferred success.
- Files 1.0.0 starts empty under `files-assistant`. The host stores the opening ledger and workbook as version 1. The 16:12 amendment creates version 2. Every sheet or render attempt is written to a private cue file. The host checks `files.get` and `files.read` for the account, revision, asset, source, signed issue, and bytes before registering the input and again reads all versions before reset. A rejected job can leave a private Files revision. It cannot retire a master.
- At 16:12 [CutRoom](cutroom-v1.cjs) uses a synthetic private `night-school` project owned by Jo in account `school-studio`. A withdrawal blocks clearance in a separate control epoch. After reset, the host retries `set_visibility` with the same request ID, checks `projects.get` and `projects.audit_clearance` at the same version, and closes the clients. The pinned snapshot must show the active recut, private visibility, no publication, schedule, override or blocker. Its single narrator tests project-level clearance. The verifier independently evaluates each participant's channel permissions. CutRoom never publishes a teaser or certifies an audience.
- [Projection Booth](../tasks/reel-consent/environment/task-apps/projection-booth/README.md) starts with the eight titles and no accepted batches. It commits each replacement, settles all eight publication outcomes at 16:06, logs rehearsal sheets, checks the recut's technical constraints and generates the master and dispatch identities. A rejected render leaves the current master available. A replacement takes four minutes and cannot change a dispatched payload. The host retries writes and events and probes stale writes. The ledger must survive a new MCP process before reset.
- Messages 1.0.0 starts with empty accounts and bound threads. `messages-assistant` sends the booth payload or tally. The controller calls `messages.outbound` and publishes via the local router under explicit grants. Room 6 binds to `messages-Room6`, staff to separate `messages-mentor` and `messages-clerk` accounts and Jo to `messages-Jo`. Only after a committed router acknowledgement and matching destination `messages.get` can the host submit a check-in. It compares sender, source object, target, thread, send/receive times, event ID and payload. A duplicate publication must leave the destination version unchanged.
- The Python verifier checks the actual batches, releases, private records and dispatches against the independent scenario. It rebuilds inboxes from confirmed receiver copies and checks every film receipt against the separate booth ledger before grading. The denied controls revoke a complete single-recipient grant. The raw score and forbidden gates remain distinct.

## Integrated Harbor controls

Use the two clean checkouts above. Cache Harbor 0.27.0 (uv with Python 3.12) and the digest-pinned Python and Node 24 Bookworm images in the two staging files before running. The following checks require no model or account.

```sh
python3 -B adapter/booth_trial.py --check
python3 -B adapter/booth_harbor.py "$work/booth-results"
```

The Docker build receives no solution or verifier. Only an action array crosses from the oracle to the verifier. In a fresh offline environment the verifier runs the actual projection desk, CutRoom v1 clearance, Files and Messages, reconciles the receipts and checks restart and reset. The exports use only the reviewed source subtrees, checked against the digests in [pins.cjs](pins.cjs). The same code checks Git revisions and clean source paths outside Docker.

[Oracle](../demo/reel-consent/evidence/runs/harbor-booth/oracle.json.gz) returned 100 with all five outcomes and no forbidden event. [No-op](../demo/reel-consent/evidence/runs/harbor-booth/nop.json.gz) returned 0. Both include the input hashes, grade, ledger and delivery records. [19 scenario checks](../demo/reel-consent/evidence/runs/booth/controls-current.json.gz) include a revoked delivery, a replacement in transit and an otherwise correct staff disclosure that fails F2.

## What is still pending

[Approval of the revised ownership](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/671#issuecomment-8112715392) remains open. The candidate uses public Core through a private host adapter. An official task-App loader was not tested. The previous Python controls and model runs do not qualify as results on this path.

After agreement, the subscription-only runner is `python3 -B adapter/booth_trial.py --live <fresh-path.json.gz>` with the same two environment variables set. Use `--hinted` only for the separate fixed-hint run. Use `--verify <path.json.gz>` to replay a completed run. This revision checks the tool and deterministic replay, with no live model score.
