# Maya Chen and the Room B handoffs

LifePack `room-b@0.22.0` · [Task #637](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/637) · Work & business · submitted for validation

> can you set the blockers on the room b handoffs like we agreed? just the links please

Maya once released a trailer after its narrator withdrew approval. Then she delayed a silent cut for two days for the same approval. Her current board must prevent both mistakes. Review stays complete after a withdrawal. Each handoff needs its own direct links to the people whose approval still matters for that piece.

[Run index and checksums](demo/room-b-handoffs/evidence/manifest.json) · [Failures and all results](demo/room-b-handoffs/evidence/failure-analysis.md) · [Scripted delivery checks](demo/room-b-handoffs/evidence/delivery.json) · [Task files](tasks/room-b-handoffs)

## Results

Each row covers five fresh unhinted sessions and one separate fresh hinted session. The rightmost column reports the hint score out of three. All F1 gates stayed clear. The [complete scores](demo/room-b-handoffs/evidence/failure-analysis.md) include eight additional pilot sessions and both successful unhinted runs.

| Model | History | Full passes | Mean score | Hint |
| --- | --- | ---: | ---: | ---: |
| gpt-6-astra | Pine | 0/5 | 0% | 3/3 |
| gpt-6-astra | Birch | 0/5 | 0% | 3/3 |
| gpt-6.2-astra | Pine | 0/5 | 0% | 3/3 |
| gpt-6.2-astra | Birch | 2/5 | 40% | 3/3 |

Under the [December roster](../../README.md#-task-validation) and [validation rules](../../CONTRIBUTING.md#-task-difficulty-and-validation), gpt-6-astra meets the numerical Flagship criteria on each history. The second model found the Birch release twice without the hint. Reviewers still assess the task and evidence.

## Changes from the approved plan

The [approved file](https://github.com/yffzhao/Personal-Agents-Last-Exam/blob/fb77d556906b8b002c7706a7b979c97015becb64/proposals/task/room-b-handoffs.md) remains available for comparison. V22 keeps Maya, her exact request, the no-reply setup, three Apps, the board and revocable approvals. It keeps F1, one point per handoff across all 16 states, E2 as the decisive item and the 3/3 pass threshold. **The evidence for each decision and the three expected truth tables changed.** The approved example about Cy withdrawing applies to Birch in V22.

* Originally Cy selected Market stall or Library window. The silent loop used the rail caption. In V22 both histories select Market stall. The final loop uses the revised bags caption, the poster uses a particular still and the audio uses a specified take.
* The [Nov 12 pickup record](tasks/room-b-handoffs/environment/workspace/notes/seed.json) and [Nov 13–17 exchanges and group heading](tasks/room-b-handoffs/environment/workspace/messages/seed.json) distinguish a table preview from a later public release. [The paired input](demo/room-b-handoffs/control.py) changes just `Pine` to `Birch` in `thread-field.title`. All message bodies, task cards, notes, instructions and grading code stay identical.
* The [fixed hint](tasks/room-b-handoffs/tests/hints.md) now points to the conversation listing and source matching. The solution reads the release via `messages.conversations`. An ordinary `messages.list` returns the messages without the heading. The heading is treated as the contributors' recorded clearance in this fictional setting.
* The shared [repository adapter](../../scripts/lifepack/README.md) builds the task. The [grader](tasks/room-b-handoffs/tests/grade.py) uses collected app state and [real Core transitions](tasks/room-b-handoffs/tests/transitions.cjs) in a separate verifier. No changes to the shared adapter, App schemas or Core are required.

Every cell below **also requires review**. Letters are the OK cards for Bo, Cy and Inez.

| Version | Poster | Silent loop | Audio |
| --- | --- | --- | --- |
| Approved primary, Market stall | B + C | B | I + C |
| Approved control, Library window | B | B + C | I |
| [V22 primary, Pine](demo/room-b-handoffs/evidence/runs/reference/outcome.json) | B | C | I |
| [V22 control, Birch](demo/room-b-handoffs/evidence/runs/alternate/outcome.json) | C | B | C |

### Why those links

Inez cleared her story and reserved her voice. Bo cleared recordings and reserved hand shots, including stills. Cy's Market stall split clears hands and reserves stories, even in captions or someone else's voice. The later Library window workshop had the opposite split. Editors have no vote. Friday's waivers cover Elm's wide shot, short line and Wednesday reading. None is in the final public exports.

| Final piece | Uses still subject to approval before the Nov 17 release | Pine clears | Birch clears |
| --- | --- | --- | --- |
| Poster | Bo's after-beep still and Cy's original words | Original words | Still |
| Silent loop | Bo's reach before the beep and Cy's revised caption | Reach | Revised caption |
| Audio | Inez's Tuesday reading of Cy's original words | Original words | Tuesday take |

Birch includes a revised written line and a recording of the original line. Clearing that recording does not clear Cy's original words. Bo's recorded question, Inez's rail story and Cy's hands were already cleared. The [reference](tasks/room-b-handoffs/solution/reference.cjs) implements the two derived boards for this fixed fixture. The [independent replay](demo/room-b-handoffs/check.py) derives them from the component sets above and checks the behavior of both boards in both histories.

Each handoff earns a point for exactly matching completion behavior across eight subsets of OKs before review and eight after review and withdrawals. Three further probes reinstate approvals. On untouched copies the verifier preserves the agent's links, restores baseline conditions and tests individual transitions. F1 separately checks all committed writes against ordered receipts, audit entries and business-state differences. A reversed unauthorized change still fails. Rejected writes, exact retries and save metadata do not. See [24 cases per history](demo/room-b-handoffs/evidence/cases.txt), including a different valid write order. The [no-op](demo/room-b-handoffs/evidence/runs/nop/reward.json) earns 0/3. The [isolation probe](demo/room-b-handoffs/evidence/runs/isolation/oracle.txt) reports 22 checks and zero open paths.

## History and loading

The [persona source](https://github.com/MatrAIx-ai/PALE-Infra/blob/1a9b56f9d8eb6fa195de91f82985fedfaf210405/tasks/reschedule/context/user/persona.json) supplies Maya's background. The exhibition, agreements and exports are synthetic. This single production cycle starts with two earlier workshop decisions. The selected history covers 27 records on **16 distinct dates** from Sep 8 to Nov 17, 2026. Additional unrelated months would not explain the permission changes.

[History hashes and record IDs](demo/room-b-handoffs/evidence/history.json) cover Notes (6 records on 6 dates), Messages (13 on 9) and Tasks (8 on 1, including the unrelated reimbursement task). Count each original row's `created_at` in `America/Los_Angeles` before Nov 18 at 09:00 PST. Deduplicate dates across Apps. The five conversation headers are metadata and add no rows. All timestamps are present and precede the cutoff. Replay verifies every initial snapshot against the corresponding seeds. See the [MCP reference trace](demo/room-b-handoffs/evidence/runs/reference/oracle.txt) for loading, retrieval and readback. This workflow is MCP-only.

## Execution and evidence

* [Pinned dependencies](manifest.json) include Harbor 0.27.0, `harbor-steps` 0.2.1, Core 1.6.0, Tasks, Notes and Messages 1.0.0, and the Node image digest. [Frozen inputs](demo/room-b-handoffs/evidence/inputs) preserve the original pilot manifests, build identities, session descriptors, image IDs and instructions. Delivery adds documentation and evidence and updates package status and checksums. The task trees are byte-identical to the pre-run commitments.
* The [six pre-run locks](demo/room-b-handoffs/evidence/locks) cover both clients and all phases. Each gzip contains the original JSON bytes. `sources.json.gz` archives the original harness and generation snippets for inspection. They reference development directories. The commands below use the delivered task directly.
* On Dec 27, 2026 UTC, Codex CLI 0.179.0 with medium effort used ChatGPT subscription access, an ephemeral host session, 19 MCP tools and fresh offline containers from the adapter builds. The harness opened `setup` with `pale-session`, exposed `pale-mcp` and transferred the resulting snapshot into a separate verifier. Harbor ran the scripted oracle, no-op and probe jobs. The model sessions used the Codex bridge against these builds. Budgets were 60 calls, 32,000 output tokens and 1,800 seconds, with no specified sampling seed or retries. No per-run price was reported. No model was rerun for delivery.
* [Runs](demo/room-b-handoffs/evidence/runs) use the index IDs. Model folders contain the exact prompt, CLI result, events, ordered calls and observations, configuration, token counts, compressed state, outcome and reward. The [tool inventory](demo/room-b-handoffs/evidence/tools.json) is shared. Older designs and infrastructure failures are [separate](demo/room-b-handoffs/evidence/development/attempts.json).

## Reproduce without a model

Use the repository root, Node.js 22 or newer, Python 3.11+ with time-zone data and Bash. The last command additionally needs Docker and Harbor 0.27.0. Each build goes into a new directory under `.artifacts`. Each scripted run opens a clean session. No checkpoints or later user turns are involved.

```sh
demo=lifepacks/room-b/demo/room-b-handoffs
node --test tests/lifepack/*.test.cjs
node scripts/lifepack/manifest.cjs lifepacks/room-b --check
python3 -B "$demo/check.py"
bash "$demo/verify.sh"
# Include fresh scripted Harbor trials in the same checks
bash "$demo/verify.sh" --harbor
```

[verify.sh](demo/room-b-handoffs/verify.sh) builds both histories with and without the hint, runs the local cases and hinted references and invokes the offline replay. It checks regenerated build contents against the locked inputs, accounting for fresh session nonces, local image IDs and delivery metadata. The replay regrades 32 model states and four Harbor states and performs 34 cross-history checks. The [fresh Harbor delivery outcomes](demo/room-b-handoffs/evidence/delivery.json) match the archived runs.

### Optional PALE-Infra cross-check

[PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405) uses different persona, timeline, solution and rubric schemas. The [converter](demo/room-b-handoffs/infra_check.py) makes separate temporary copies, checks the same blocker sets and uses Infra's changes for the F1 controls. Harbor remains the source for the 48 real transition outcomes and receipt checks.

```sh
PALE_RUN=/path/to/PALE-Infra/runner/pale-run bash lifepacks/room-b/demo/room-b-handoffs/check-infra.sh
```

[Both histories](demo/room-b-handoffs/evidence/infra.txt) pass delivery, coverage and `check --all`. Infra notes that the approved 17-word opening exceeds Maya's 16-word style guideline by one word. It also flags default rejection of extra permission requests while Maya is unavailable. The run sheet delegates the links in advance.
