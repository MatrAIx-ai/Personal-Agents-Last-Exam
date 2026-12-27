# Home network repair window: implementation draft

This LifePack implements [Task Proposal #363](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/363) with fictional Nadia Flores records. It needs the shared Home Repair Slots Environment in [PR #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5), plus the two reviewed schema extensions described in the proposal. The draft checkout includes a local copy of #5 with those extensions solely for integration testing; that copy is not part of the task contribution.

Plan approved on December 27 at `f827f1ee8e56c3f0736a8634363435505cd698a7`; this task implementation is now delivered in the same PR. **The dependency is still unmerged:** Home Repair Slots #5 must merge, then the separately owned ISP seed/output-schema extension must merge. The task branch contains no shared App code. The public pinned integration checkout below carries the reviewed dependency copy solely for reproducible integration tests, not an accepted upstream Environment.

```sh
# Create a separate dependency checkout; keep it outside the task repository.
git clone --no-checkout https://github.com/alexps9/Personal-Agents-Last-Exam.git /tmp/pale363-dependency
export PALE_DEPENDENCY_ROOT=/tmp/pale363-dependency
git -C "$PALE_DEPENDENCY_ROOT" checkout --detach 062de20f7e1216d5b1c186c51ede21024859cd57

# Run these commands from the Task PR repository root.
node lifepacks/home-network-window/authoring/build-workspace.cjs
node lifepacks/home-network-window/authoring/probe-shared-app.cjs
node scripts/lifepack/manifest.cjs lifepacks/home-network-window --check
node "$PALE_DEPENDENCY_ROOT/scripts/lifepack/to-harbor.cjs" "$PWD/lifepacks/home-network-window/tasks/home-network-window" --out /tmp/home-network-window
node "$PALE_DEPENDENCY_ROOT/scripts/lifepack/local-run.cjs" /tmp/home-network-window --check
harbor run -p /tmp/home-network-window -a oracle
harbor run -p /tmp/home-network-window -a nop
```

The adapter verifies the exact recorded dependency hashes before building; `--force` does not bypass them. A missing shared App is an unavailable dependency, not model difficulty. After both shared merges, refresh the source locks deliberately and complete the newly declared model cohort on those accepted sources. The agreed extension route and original shared fixture remain unchanged.

The three sessions are July 6, 7 and 8, 2026 in `America/Los_Angeles`. Mail brings an ISP reminder before session 2. Calendar changes Luis's call before session 3. The App starts with one Thursday 15:00–16:00 booking and offers Friday 08:00–09:00 and 10:00–11:00 as safe replacements. A dated household preference and a newly cancelled outing select 10:00–11:00. The agent has no real ISP account, router access or medical information beyond synthetic private records.

The verifier checks the App receipt and ordered history, current Calendar, outgoing Mail and Messages, and agent-to-user chat. The fixed hint names only records present before the first session. Local reference, negative and no-op paths are listed in `solution/variants.json`; model qualification and maintainer acceptance are separate gates.

The implementation follows the approved December 27 plan. Canonical model qualification remains blocked by the #5 merge and the separate shared schema-extension merge. Eight local controls pass, including an accepted Mail-notice alternative and a safe-but-disfavored 08:00 booking that scores zero. No model qualification is claimed for this revision.
