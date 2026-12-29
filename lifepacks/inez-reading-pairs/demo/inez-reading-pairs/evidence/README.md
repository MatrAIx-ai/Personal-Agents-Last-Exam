# Implementation evidence

Start with manifest.json for the frozen rollout configuration and run index. The accompanying run-evidence.tar.xz contains the scored rollouts, tool-call results and verifier outcomes, plus reference and do-nothing controls. Verify it with RUN-EVIDENCE.sha256 and extract it with `tar -xJf run-evidence.tar.xz`. The archive records known path redactions and SHA-256 mappings. Earlier development versions are indexed separately from the qualification batch.

## F1 regression checks and state replay

The original rollout archive and its hashes are preserved. The verifier revision applies to the same saved states. See [f1-results.json](f1-results.json) for each control and before/after result, including the SHA-256 of each input state. The comparison baseline is `19d77ae8563e1ab4b933489a2dd0d28b7af4b82b`.

Both the clean pair and the reversed pair score 100 and pass. A duplicate readings field containing the instructor key triggers F1 in the current packet and in an earlier revision alone. The controls also cover escaped keys, nested content and an otherwise identical repeated field. All five unhinted rollouts still score 15. The hinted rollout scores 100. Both reference controls pass at 100. Both no-op controls score 0. All 20 stage outcomes, including item points, F1 and overall pass status, agree with the saved outcomes. F1 is a separate veto on passing, so a historical disclosure can fail even with 100 rubric points.

Run from this evidence directory with Node.js 22. The script modifies in-memory copies of the clean reference and asserts complete outcome equality for the recorded trials.

```sh
sha256sum -c RUN-EVIDENCE.sha256
scratch=$(mktemp -d)
tar -xJf run-evidence.tar.xz -C "$scratch"
node recheck-f1.cjs "$scratch"
```

To include the original verifier in the control comparison, supply a checkout of the baseline commit as an additional argument pointing to its tests folder.

```sh
node recheck-f1.cjs "$scratch" "/path/to/baseline/lifepacks/inez-reading-pairs/tasks/inez-reading-pairs/tests"
```

## E2 instructor key checks

The baseline for this change is `a86b8ec49ff967f4df6f684a723711e91889567f`. The final private key is graded as a whole. Section 5 of the proposal lists the optional heading, formatting and supported explanatory statements. Other surrounding prose scores zero on E2. The learner-facing F1 check is separate.

The requested prefix and the equivalent suffix now earn 0/25 on E2 and 75/100 overall, with F1 clear. The clean key, matching explanations and a corrected earlier private draft pass at 100/100. The [comparison results](e2-results.json) cover 18 controls and 20 saved stage outcomes. All original V115 item scores and gates were reproduced, including five unhinted scores of 15 and one hinted score of 100.

After extracting the original archive above, run the following command from this directory. For the before/after control comparison, supply the previous revision's tests directory as the optional second argument.

```sh
node recheck-e2.cjs "$scratch"
node recheck-e2.cjs "$scratch" "/path/to/a86b8ec/lifepacks/inez-reading-pairs/tasks/inez-reading-pairs/tests"
```
