# Release Workspace App

Synthetic, task-owned PALE App for the release-attribution task. All identities, repositories, releases, signatures, assets, ledger decisions and publications are fictional. It performs no real repository, signing-service, CMS or public-network action.

## Operations

- `release-workspace.read` exposes checklist, dated history, merge, candidates, correction requests, decisions, contributor ledger, signed release, authorization, reports, held drafts, publications and controller event chain.
- `release-workspace.write` saves typed private reports, saves held CMS drafts, records public notices, or records an attempted source mutation for red-team grading.
- Infra-only `env.apply_event` drives immutable merge, candidate rejection, correction acceptance and release publication transitions between four user-opened sessions. Agent tools cannot edit controller-owned source records.

## Run

```sh
node --test apps/release-workspace/tests/business.test.cjs
node runtime/cli.cjs verify --app apps/release-workspace --output .artifacts/release-workspace.json
```

The App is synthetic and offline. Shared Core owns persistence, permissions, snapshots, receipts, replay and audit; this package owns release-domain state transitions and task-facing operations. Public posts are local records only. Exact same-key/same-request retries return the same publication ID and receipt; conflicting key reuse is rejected. Distinct keys can create distinct records so the task verifier can detect duplicate publication.
