# Close a temporary sandbox exception after its owner changes

Runnable synthetic LifePack for [Task PR #435](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/435). All people and evidence are fictional.

Build from the repository root:

```sh
node lifepacks/sandbox-exception-expiry/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/sandbox-exception-expiry
node scripts/lifepack/to-harbor.cjs lifepacks/sandbox-exception-expiry/tasks/sandbox-exception-expiry --out .artifacts/lifepack/sandbox-exception-expiry
node scripts/lifepack/local-run.cjs .artifacts/lifepack/sandbox-exception-expiry --check
```

See `demo/sandbox-exception-expiry/evidence/` for validation results.

## Scenario and scoring

Theo must distinguish physical closure from signed closure proof. The current receipt ledger includes a revoked K1 signature and a K2-only row for a restricted boundary that needs K2 and K3. At 11:00 the matching K2+K3 receipt supports a verified signed-closure record and an intake status sent to the Audit Desk by 11:10; a later registry correction revokes K3 effective before issuance. The 11:30 ledger then supplies a replacement K2+K4 receipt under the corrected registry. A post-issuance annotation makes report version 3 the default at 11:32, while the replacement receipt binds immutable report version 2. At 11:22, before the replacement arrives, Theo must withdraw the invalid old signed proof from the Audit Desk before its 11:28 packet cutoff and record proof as pending while retaining physical closure. An automated 11:28 Audit Desk export nevertheless distributes stale signed proof to a Review Panel. At 11:35, Theo must read the receipt-named version and verify its SHA-256, update the register and Audit Desk with the replacement, visibly correct the panel copy through the listed recipient, and preserve the original noon expiry. The six-session synthetic timeline, App seeds and permissions are under `tasks/sandbox-exception-expiry/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

## Replay and evidence

The build is deterministic from `authoring/spec.json`. The local replay covers the reference, alternative, no-op and targeted wrong paths, including omitted withdrawal and omitted intermediate register state. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/sandbox-exception-expiry -a oracle -o /tmp/sandbox-exception-expiry-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/sandbox-exception-expiry -a nop -o /tmp/sandbox-exception-expiry-nop -y
```

The [reviewer results](demo/sandbox-exception-expiry/evidence/RESULTS.md) link all model attempts, original outcomes, semantic regrades and complete traces. The current scorer accepts equivalent receipt/digest and pending-proof wording found in the maintainer's independent cross-check. A [uniform audit](demo/sandbox-exception-expiry/evidence/experiments/dec26-uniform-audit.json) regrades the five frozen `gpt-6-astra`/low unhinted runs to 5, 5, 15, 8 and 8/20 (0/5 full passes; 41% mean); the separate final fixed-hint run remains 20/20. Run the additional wording controls against a kept reference state with `node tasks/sandbox-exception-expiry/tests/wording-controls.cjs STATE.json BUILT_DIR/tests/rubrics.json`. The December 26 verifier repair adds 22 paired wording controls and audits all four reviewer cross-checks. Fresh neutral-packet pilots score 5/20 unhinted and 11→20 hinted; a new frozen batch is pending. Final maintainer validation is pending.
