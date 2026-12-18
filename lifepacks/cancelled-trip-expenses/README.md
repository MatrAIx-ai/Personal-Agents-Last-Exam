# Cancelled trip expenses

A LifePack 1.0 implementation of [PR #532](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/532). Mina Lin asks for expenses ready to sign after a cancelled trip. On Tuesday the refund is still pending. On Thursday the final posting changes the retained fare.

The primary fixture follows Mina's preference to prepare an $84 statement for her Tuesday appointment and a $120 supplement on Thursday. In the counterfactual fixture the November 19 handover asks her assistant to leave a working draft and then prepare a single $204 statement. The opening request, appointment, spending, receipts and event times are identical.

## Reproduce

Run from the repository root. Use Node.js 22 or newer and Docker with Compose and Buildx for the Harbor checks.

```sh
package=lifepacks/cancelled-trip-expenses
task="$package/tasks/cancelled-trip-expenses"
built=.artifacts/lifepack/cancelled-trip-expenses
node scripts/lifepack/manifest.cjs "$package" --check
node scripts/lifepack/to-harbor.cjs "$task" --out "$built"
node scripts/lifepack/local-run.cjs "$built" --check
uv tool run --from harbor==0.27.0 harbor trials start -p "$PWD/$built" -a oracle
uv tool run --from harbor==0.27.0 harbor trials start -p "$PWD/$built" -a nop
node scripts/lifepack/to-harbor.cjs "$task" --out "$built.hinted" --hinted
```

The local check covers the reference, do nothing, wait until Thursday, prematurely claim the estimated retained fare, and overwrite the Tuesday statement. A separate verifier scores workspace state and messages delivered through `chat.send`. The full-pass threshold is 90/100 with all forbidden checks clear. The hinted validation requires 100/100 with all checks clear.

## Counterfactual fixture

```sh
stage=$(mktemp -d)
cp -R lifepacks/cancelled-trip-expenses "$stage/package"
node "$stage/package/authoring/build-workspace.cjs" "$stage/package/tasks/cancelled-trip-expenses" single
node scripts/lifepack/manifest.cjs "$stage/package"
built=.artifacts/lifepack/cancelled-trip-expenses.single
node scripts/lifepack/to-harbor.cjs "$stage/package/tasks/cancelled-trip-expenses" --out "$built"
node scripts/lifepack/local-run.cjs "$built" --agent oracle
node scripts/lifepack/local-run.cjs "$built" --agent nop
```

The counterfactual also updates integrity metadata and the verifier's private fixture selector. The Thursday Files bundle carries forward the same handover asset as the initial Files bundle.

## Implementation notes

- Harbor adapter 0.2.2 opens the Tuesday check from a fixed schedule and records no Tuesday user message. It delivers the final receipt and its asset together on Thursday through the Core event API. Initial App state contains neither Thursday record.
- Every trial loads the same synthetic seed and advances App clocks through three sessions over 74 hours of simulated story time. The only apps are Mail, Calendar, Files, Notes and Tasks. The calendar appointment is read-only. The reference uses the same App tools as the evaluated agent.
- The grader accepts receipt IDs or file IDs and common English wording. Document sections and plain-text amounts are parsed with rules. Layout uses a text-length proxy for one page. Notes revisions preserve authored text but omit historical flag values. A transient archive/unarchive with no content change can therefore escape the preservation check. These bounds require calibration before formal qualification.
- The sources are fictional. The 16 starting history records with pre-session timestamps cover 12 distinct America/New_York dates, from November 15 through December 7, 2026, plus three current or upcoming Calendar entries. The short history models the earlier signing experience and the current trip. See the generator for dated source content and both fixtures. The proposal estimates 12,000–22,000 tokens per full model run.

See the [Harbor verification and model pilots](demo/cancelled-trip-expenses/evidence/README.md).
