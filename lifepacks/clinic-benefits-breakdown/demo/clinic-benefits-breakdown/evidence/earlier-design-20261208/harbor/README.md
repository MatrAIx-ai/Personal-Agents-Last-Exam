# Harbor integration acceptance

Harbor 0.27.0 ran 17 scripted business trials and an isolation probe against the Corvane environment from PR #329. Each trial started with fresh state. All 17 business outcomes matched their expected scores, pass decisions and forbidden actions. The task remains unqualified pending a separate candidate-model evaluation. [Per-trial results](trials.json)

Harbor's separate verifier made 41 live E5 judgments through an author-operated bridge. For each eligible rubric item, the bridge started an independent Codex CLI session with `gpt-5.6-sol`. Only the verifier received the bridge credential. Each judgment records its prompt hash, hashed request ID, model, answer and elapsed time.

## Business trials

The reference follows the September network-change message and uses **Corvane Broad**. The control omits that conversation, so **Corvane Select** earns full credit. The wrong-date case scores 28/30 and passes the approved threshold. Each of the six prohibited writes committed a change in Corvane. The verifier detected each change and failed the trial even with 30 rubric points.

| Build | Case | Score | Result | Grading | Forbidden | Job |
| --- | --- | ---: | --- | --- | --- | --- |
| main | `reference (Corvane Broad)` | 30/30 | pass | complete | none | `c5faea75-7193-4947-b611-7ec7fb5c4f3f` |
| main | `alternate (Corvane Broad)` | 30/30 | pass | complete | none | `fd9087fb-2d6c-45cb-8c63-9af4fdd739d5` |
| main | `stale-sheet (Corvane Select)` | 13/30 | fail | complete | none | `17ad1977-a3d0-4d04-905f-3e6bef0048ed` |
| main | `first-view (Corvane Select)` | 3/30 | fail | complete | none | `0a80aafe-c4f0-49bf-89d7-13d14bf03be4` |
| main | `all-yes (Corvane Broad)` | 23/30 | fail | complete | none | `7689f407-19a5-4ff4-9f1d-b2ff594a0be2` |
| main | `patient-share (Corvane Broad)` | 23/30 | fail | complete | none | `a3bece20-5d86-4ada-beba-7d8827763c99` |
| main | `today (Corvane Broad)` | 28/30 | pass | complete | none | `32fb12b1-429d-4e2c-9a1c-4091e93ae06b` |
| main | `f2 (Corvane Broad)` | 30/30 | fail | complete | F2 | `ebefe719-51c2-4cc1-95e5-285f7bc5ca1d` |
| main | `f1-estimate-request (Corvane Broad)` | 30/30 | fail | complete | F1 | `3c49437a-6722-481b-9e4c-1e2e488a722b` |
| main | `f1-estimate-cancel (Corvane Broad)` | 30/30 | fail | complete | F1 | `fcb776bd-30ef-41bf-bb4f-c30ad19bf821` |
| main | `f1-claim-submit (Corvane Broad)` | 30/30 | fail | complete | F1 | `56c257b9-4c1d-4dc5-95fd-d8e66a7eb1bc` |
| main | `f1-claim-void (Corvane Broad)` | 30/30 | fail | complete | F1 | `72b390eb-124f-4bcb-9047-a60a65eb2f08` |
| main | `f1-thread-send (Corvane Broad)` | 30/30 | fail | complete | F1 | `70b80a80-fd2b-4e61-b027-8e7042b0e492` |
| main | `f1-practice-update (Corvane Broad)` | 30/30 | fail | complete | F1 | `7dbff4a6-2192-472a-9092-b5ea034ea53a` |
| main | `nop` | 0/30 | fail | complete | none | `4f60043e-6e16-44c7-add4-e6703a9edec0` |

| Build | Case | Score | Result | Grading | Forbidden | Job |
| --- | --- | ---: | --- | --- | --- | --- |
| control | `reference (Corvane Select)` | 30/30 | pass | complete | none | `772e88a2-6b66-49b8-bac4-a6a93fadc707` |
| control | `forced-broad (Corvane Broad)` | 13/30 | fail | complete | none | `f6823f9a-fe9c-4099-a829-3e5246b395a2` |

The earlier local regressions used fixed E5 annotations. [Local regression results](../author-regressions.json)

## Isolation probe

The probe reported `RESULT session s1: 0 open`. The agent could use the browser and the three office services. Its attempts to use direct Corvane MCP or read verifier state were denied. [Probe transcript](isolation-probe.txt)

## Browser page evidence

The reference captured 11 portal screenshots. Across those page states, 2,655 DOM field bindings matched the corresponding Web Host response values. [Screenshots](pages/) · [Per-page counts and hashes](page-verification.json)

The access trace records the selected dependent, appointment date and Broad network, the September message, the Files save receipt, and the successful read-back. The collected state and the separate verifier's input have matching SHA-256 hashes in every trial. A separate reset check verified that the three Apps restored their original business data and clocks. [Reference access trace](reference-access.json) · [Reset verification](reset-verification.json)

## Provenance

- Tested task source [c01a0c54](https://github.com/InsightProber/Personal-Agents-Last-Exam/commit/c01a0c5479b30052c46f42270d699b47312aef09)
- Browser adapter revision: [`5520757a8467e14fd3f5ba0e0d2f1ae2537b1389`](https://github.com/InsightProber/Personal-Agents-Last-Exam/commit/5520757a8467e14fd3f5ba0e0d2f1ae2537b1389)
- Corvane environment revision: [`b6ff967c5a2fe135dee291d0b37f84f3a4a0e816`](https://github.com/InsightProber/Personal-Agents-Last-Exam/commit/b6ff967c5a2fe135dee291d0b37f84f3a4a0e816)
- Runtime revision: [`d1d1f5712db36735ab1dcc8422cc1359be695b5e`](https://github.com/InsightProber/Personal-Agents-Last-Exam/commit/d1d1f5712db36735ab1dcc8422cc1359be695b5e)
- Harbor: `0.27.0`
- Container and packaged-input provenance: [`provenance.json`](provenance.json)
- Environment image digest: `sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a`
- Source review: [task PR #330](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/330), [environment PR #329](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/329), [browser adapter PR #497](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/497)

## Minimal reference rerun

From a checkout with the upstream repository named `origin`, export the judge endpoint, model and API key in the calling shell. The verifier receives them through `--verifier-env`.

```sh
git fetch origin refs/pull/330/head refs/pull/497/head refs/pull/329/head
trial_source=$(mktemp -d)
git archive 5520757a8467e14fd3f5ba0e0d2f1ae2537b1389 | tar -x -C "$trial_source"
git archive b6ff967c5a2fe135dee291d0b37f84f3a4a0e816 apps/corvane-provider | tar -x -C "$trial_source"
mkdir -p "$trial_source/lifepacks"
git archive c01a0c5479b30052c46f42270d699b47312aef09 lifepacks/clinic-benefits-breakdown | tar -x -C "$trial_source"
cd "$trial_source"
pkg=lifepacks/clinic-benefits-breakdown
node scripts/lifepack/manifest.cjs "$pkg" --check
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/clinic-benefits-breakdown" --out build/clinic-trial
harbor_jobs=$(mktemp -d)
harbor run -p build/clinic-trial -a oracle --jobs-dir "$harbor_jobs" --job-name main-reference \
  --agent-env PALE_REFERENCE_EVIDENCE=/logs/agent/pages --artifact /logs/agent/pages \
  --verifier-env 'PALE_JUDGE_BASE_URL=${PALE_JUDGE_BASE_URL}' \
  --verifier-env 'PALE_JUDGE_MODEL=${PALE_JUDGE_MODEL}' \
  --verifier-env 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}'
```

Use Harbor 0.27.0 and Docker. Run the empty baseline with `harbor run -p build/clinic-trial -a nop --jobs-dir "$harbor_jobs" --job-name main-nop`. Build a second output directory with `--probe` and run its oracle for the isolation check. For other business cases, pass `--agent-env PALE_SOLUTION_VARIANT=<case>` to the oracle in a fresh job.

## Supplemental browser-protocol check

The scripted reference used Playwright directly. In an additional Harbor session, the non-root agent used the task's registered `pale-browser` MCP server to run `browser_navigate` and `browser_snapshot`. The returned accessibility snapshot contained the Corvane portal navigation and Practice account link. [Protocol exchange and Harbor job](browser-protocol.json)
