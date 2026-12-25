# ReelPulse validation report

Checked December 7, 2026 (America/Los_Angeles). This covers App `reelpulse` **1.0.0** in PR #238 on branch `environment/reelpulse`, based on upstream `main` `40393ae`. Runtime: public runtime **1.6.0**, Core API **1.2.0**. Host: macOS 13.7.8 x86_64.

> Note, 2026-12-16: this report records the 2026-12-07 run. Since then the drawn PNGs were replaced by Wikimedia Commons photographs and a Web GUI was added; current evidence is indexed in `apps/reelpulse/evidence/README.md`.

**Automated outcome: passed (local reproduction).** No approval is claimed. The official `App runtime validation` run on the pushed head still needs a maintainer to approve the fork workflow. Human workflow acceptance, visual review and provenance review are pending.

**package_sha256:** `f4a7859d0f121b0c2c707ed769a23152c3b8110b9a9d0514477de4edbb1d6d86`. It is the same on all three Node runs and in the package-only copy.

## Reproduction and evidence

| Evidence | Node 18.20.6 (npm 10.8.2) | Node 22.18.0 (npm 10.9.3) | Node 23.6.1 (npm 10.9.2) | What was actually exercised |
| --- | --- | --- | --- | --- |
| `npm --prefix apps/reelpulse test` | 16/16 | 16/16 | 16/16 | Real App hooks: posting-slot rule (including DST), 2025 history floor, rejection of facts after the clock, comment and reply integrity, `unpublish` on drafts, scheduling and embargo rollback, ranking; dataset coverage, provenance, comment realism, any-clock truncation |
| `npm --prefix apps/reelpulse run example` | OK | OK | OK | The `sponsor.update` event example |
| `node --test apps/reelpulse/tests/mcp.test.cjs` | 2/2 | 2/2 | 2/2 | Real stdio MCP. Discovery, role limits and stale-version and idempotency handling. `resources/list` returns 20 entries; `resources/read` bytes match the catalog SHA-256; cross-run and unknown URIs are denied; a detached asset is revoked. The 2025–2026 dataset loads through `env.load_seed` at the default clock, is refused at an earlier clock as a full seed, and loads truncated at 2025-01-20, 2025-06-01, 2026-01-01 and 2026-06-15 with nothing later visible to the Agent. |
| `npm run app:verify -- --app apps/reelpulse` | passed, 54/54 | passed, 54/54 | passed, 54/54 | Package, manifest, schemas, seed, references, media, declarations, public MCP lifecycle |
| Root `npm test` | — | — | 22/22 stages | Repository regression suite |
| Package-only copy | — | — | 16/16, 2/2, verify passed (same hash) | A copy holding only `apps/reelpulse`, `runtime/` and the root `package.json`, without `.git`. `build-fixtures.cjs` and `build-history.cjs` regenerate byte-identical JSON. (On 2026-12-07 `render.py` also redrew the PNGs; it was removed on 2026-12-14 when the pictures became Wikimedia Commons photographs, see `apps/reelpulse/evidence/README.md`.) |
| Without `runtime/registrations/reelpulse.json` | — | — | verify passed; MCP test fails | `app:verify` reads no resource, so it still passes. `mcp.test.cjs` fails with "No ReelPulse resources: image access needs runtime/registrations/reelpulse.json (post -> reelpulse.posts.get)". The media path therefore depends on that registration. |
| Human review | Pending | Pending | Pending | Visual key `docs/validation/reelpulse-visual-checks.md`; dataset realism and provenance (`review.status: pending`) |

The Node binaries were the nvm-installed official releases. All test data was synthetic. Tests used temporary directories and local stdio MCP, without private services, user credentials or model APIs.

Run from the candidate checkout:

```sh
node --version
npm --prefix apps/reelpulse test
npm --prefix apps/reelpulse run example
node --test apps/reelpulse/tests/mcp.test.cjs
npm run app:verify -- --app apps/reelpulse --output .artifacts/reelpulse.json
node apps/reelpulse/scripts/coverage.cjs
npm test
```

The workflows, review items and dataset are indexed in [`apps/reelpulse/evidence/README.md`](../../apps/reelpulse/evidence/README.md). The coverage report is in `apps/reelpulse/evidence/coverage.md`.
