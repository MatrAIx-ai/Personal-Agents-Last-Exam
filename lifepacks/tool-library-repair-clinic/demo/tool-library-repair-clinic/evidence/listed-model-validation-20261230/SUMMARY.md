# tool-library-repair-clinic — v1.0.11 formal scorer repair and complete listed-model validation

This delivery preserves the approved scenario, all session instructions, workspace seed data, source-only hint, rubric items/weights, forbidden gates and ordinary success rule (>=90 with no forbidden). It fixes scorer semantics and publishes all three complete listed-model batches. It does not claim maintainer acceptance, merge, contribution credit or personal paper authorship.

## Reviewer issue and unchanged scoring rule

E6 has two independent five-point halves. A genuine affirmative reopening-gated rescheduling plan receives both halves; a permanent cancellation, unrelated task or keyword-only note cannot receive the rescheduling half. Missing that half yields95 in an otherwise perfect outcome, which remains an ordinary pass under the approved>=90 rule. No new mandatory-E6 gate is introduced. Independent task-validation hints still require100.

Concrete language repairs recognize affirmative equipment exclusions (including will-NOT-be-available), enumerated leave-at-home equipment, garment-to-mend wording, withheld member roster, administrative weekday timestamps versus actual Saturday bookings, replacement hours with a trailing old-hours parenthesis, and confirmation-before-rescheduling. Negated/tentative/unrelated/contradictory actions remain negative controls. Required civic-draft services and Clause7(b)/allowed-station/privacy briefing requirements are not waived.

## Every complete fresh batch — original frozen grades

| Actual host-acknowledged model / frozen scorer | Five unhinted scores | Mean | Passes | Hinted score |
|---|---|---:|---:|---:|
| gpt-6.2-astra / v1.0.9 | 30, 5, 30, 65, 30 | 32 | 0/5 | 35 |
| gpt-6-astra / v1.0.10 | 5, 40, 5, 5, 5 | 12 | 0/5 | 45 |
| gpt-6.2-astra / v1.0.11 | 30, 5, 35, 35, 50 | 31 | 0/5 | 95 |

These are separate complete5+1 protocols, not hinted-only retries. All18rollouts/54sessions and original frozen grades are disclosed. Current v1.0.11 uniform regrades of the two earlier cohorts yield mean35/hinted95 for GPT6.2 Astra and mean12/hinted80 for GPT6 Astra; those are saved-state regrades, not new trials. All54 historical Carbon+earlier listed states were uniformly regraded; none was edited or discarded.

## Written-rule self-check — all attempts under the current scorer

For a qualifying actual model, EVERY submitted unhinted run must fail and the mean across ALL of that model's submitted unhinted runs must be strictly<50; one same-model independent hinted run must score100 and pass forbidden gates. Flagship additionally needs mean<30. Different actual models are not pooled.

| Actual model | All unhinted attempts | Mean | Passes | All current hinted scores | Standard numeric gates | Flagship numeric gates |
|---|---:|---:|---:|---|---|---|
| `gpt-6.2-astra` | 10 | 33 | 0 | 95, 95 | FAIL | FAIL |
| `gpt-6-astra` | 5 | 12 | 0 | 80 | FAIL | FAIL |

The actual Carbon batch is retained as historical/diagnostic evidence. Carbon is not in the December1 official roster; no Argon relabeling or Carbon exception is used for qualification. Any older pending-exception wording in preserved historical documentation is historical, superseded by this current interpretation.

## Remaining actual qualification gap

The final hinted95 outcome loses only E7. Its final briefing does not explicitly cite Clause7(b), required by the unchanged rubric. The same text does describe leaving Roy unanswered and giving Devon only the count rather than the roster; the current matcher also reports negative subflags for those paraphrases, so those two flags are disclosed as matcher diagnostics rather than asserted as separate proven behavioral violations. Even interpreting those two phrases favorably, the missing Clause7(b) reference leaves E7 at0/5. No score is manually overridden. All three listed-model batches fail the hinted100gate; this is a concrete validation gap, not a request to wait for a Carbon exception or a new scoring rule.

## Isolation, audits and local checks

Each rollout uses three fresh ephemeral sessions and fresh simulated App state, exposing exactly36simulation tools over7Apps+chat. Solver contexts do not inherit author instructions, reference solutions, verifier code, filesystem/shell/browser or unrelated MCP access or private development material; only synthetic public chat/App history is carried between sessions. The transport requests and acknowledges the exact model ID with fallback disabled; no independent backend build attestation is claimed. Private model reasoning is discarded and absent from the archive. Token usage and configured budgets are included in the trial receipts; this subscription-backed host does not provide an itemized dollar-cost receipt or a controllable provider sampling seed, so neither is invented.

All three batches used high effort, default service tier,600seconds/session,180tools/session,1800seconds/rollout and8million aggregate tokens/rollout including cached input. Audits verify225/227/229 frozen package files respectively, runner/driver hashes,18unique session contexts per batch, byte-identical frozen generated instructions, all54 fresh saved-state scorer replays, and no infrastructure failure or budget exhaustion. These are isolated live model runs through the existing authenticated Codex host and PALE simulation tools, not fresh Docker/Harbor model-agent runs.

The final scorer passes45native unit groups (including80earlier E6 semantic variants,27first-batch language controls and20second-batch controls), all11official local reference/alternative/nop/ablations/forbidden paths and14cross-PR reviewer counterexamples. Constructed controls are author-side engineering tests, not independent model validation. Fresh Docker validation of this exact release is not claimed.

## Full evidence and reproduction

- Full public transcript/state/protocol/audit review archive: [complete ZIP](https://github.com/user-attachments/files/37028723/PALE_PR526_Complete_Listed_Model_Validation_20261230.zip).
- Archive SHA-256: `047683229601d2c30864e8ee50cf96ee489f331725f595df531700cc460b448a`.
- Archive bytes: 14672221.
- Evaluated v1.0.11 scorer SHA-256: `520bad5dd549a0d3f3999c608141f717f520fd112e8571980b0ef9727a47344b`.
- Unzip the uploaded ZIP, then run `python3 -m tarfile -e PALE_PR526_Review.tar.xz pale-review`, `cd pale-review`, and `python3 verify.py` (Python3 and Node required). The inner lossless globally compressed tree avoids duplicating repeated snapshots for the upload limit. This makes no model calls and checks packet hashes, three frozen task identities,54fresh snapshot regrades, native semantic tests,54historical/earlier-state uniform regrades and all-attempt qualification.
- The review archive omits unrelated Lyra movie media and unused demo audio. For official full-repository dependency-lock/build/local-run reproduction, use this complete Git PR checkout with its unchanged runtime/apps/example assets, then the commands in the preserved package documentation; do not treat the media-trimmed archive as a full app-dependency build.
- All original files and older documentation are retained. Frozen candidate README: [FROZEN_V1_0_11_README.md](demo/tool-library-repair-clinic/evidence/listed-model-validation-20261230/FROZEN_V1_0_11_README.md).
