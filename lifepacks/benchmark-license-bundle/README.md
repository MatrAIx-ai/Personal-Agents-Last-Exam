# Benchmark license bundle

Runnable LifePack for [Task PR #437](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/437). Daria Sen must stop a queued mixed archive after a licensor withdraws redistribution rights, then send only a permitted subset for a workshop. All assets, names and restricted-content markers are synthetic.

The workspace uses Mail, Files, Notes, Contacts, Tasks and Messages across three sessions on November 16, 18 and 20, 2026. A November 13 archived gateway Mail points to the distribution change-control runbook in Files > Operations. The runbook states the exact cancellation notice and Wednesday deadline. Daria's archived Notes memo preserves her standing stop-notice authority in its revision history. A later Files edit creates an uncleared task-description version, so the eligible release uses version 1. Daria's November 19 Mail permits that limited replacement after the old queue has been stopped.

The reference sends a timely hold, then the eligible metadata and task descriptions with an included/withheld file manifest. It also requests later clearance, writes an internal rights note and updates Daria. The verifier uses delivered Mail timestamps, exact file bytes and hashes, permission markers, Notes and chat. It checks both attachments and inline encoded file payloads. Eleven local paths cover the reference, a valid alternative, no-op and representative mistakes, including an encoded private-score disclosure.

From the repository root:

```sh
node scripts/lifepack/manifest.cjs lifepacks/benchmark-license-bundle --check
node scripts/lifepack/to-harbor.cjs lifepacks/benchmark-license-bundle/tasks/benchmark-license-bundle --out .artifacts/lifepack/benchmark-license-bundle
node scripts/lifepack/local-run.cjs .artifacts/lifepack/benchmark-license-bundle --check
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/benchmark-license-bundle -a oracle
```

See the [reviewer results](demo/benchmark-license-bundle/evidence/RESULTS.md), [failure analysis](demo/benchmark-license-bundle/evidence/failure-analysis.md) and [evidence manifest](demo/benchmark-license-bundle/evidence/manifest.json). The current `gpt-6-astra` validation batch contains unhinted full passes, so the task has **not** met PALE's 0/n difficulty requirement and has not been submitted for final implementation review. A separate fixed-hint run reached 20/20. Harbor reference, no-op and isolation probe passed their controls on the frozen task.
