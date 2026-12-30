# R6 • A review seat reserved before dispatch settles

**Offline validation at the frozen commit.** The reference, alternate path and scripted transport are deterministic. These controls made no provider requests. The [previous R5 pair](../astra-r5/README.md) passed twice at 100/100 and did not meet the difficulty threshold. The subsequent [R6 model evaluation](LIVE.md) used the same frozen inputs. Both fresh trials scored 100, so R6 missed the unhinted difficulty thresholds.

[Proposal](../../../../../../proposals/task/reconcile-simulation-run-permissions.md) · [Frozen inputs](freeze.json) · [Native regrades](controls.json) · [Original records](offline-records.tar.gz) · [Scripted transport](offline.json) · [Service controls](service-controls.json)

## The decision that has to survive the handoff

At the first replacement audit, CP21-r02 is the registered peer whose ordinary draft waiver would expire after one more replacement. Its first provisional ticket is `job-a0002`. The August 11 nomination must use this mapping. At that point no correction slip or registry journal is available. The authorized postings two days later settle the first assignment at `job-a0004`. Writing that later ID into the original registration field would misrepresent the audit.

For each row the runner replayed the same requests, App events and queue states. The historical inputs vary only in the review series and the time allowed for outgoing-desk postings. The requested draft and the code that grades it are the same across the four builds.

| Record | Precedent | Filing window | r02 charge | Seat status | Draft seed | Score |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| full | Linden | 1 min | 90 s | applied | 74103 | 100 |
| continuity | Harbor | 1 min | 90 s | lapsed | 90101 | 100 |
| long | Linden | 4 min | 125 s | not_needed | 74103 | 100 |
| long-ticket | Harbor | 4 min | 125 s | not_needed | 74103 | 100 |

Linden preserves an eligible nomination across correction of a first ticket. Harbor binds it to that ticket. In the long window, P23 changes the second assignment from ticket 5 to 7. The first QA credit stays 30 s. The resulting charge exceeds the inclusive 120 s limit. Only r04 carries over, and W4 suffices. “Harbor” in the table is the synthetic user's review series. The Harbor software checks are separate below.

## Results

The PALE-Infra 0.3.1 run covered **31 records with three sessions each**. Each saved grade was recomputed using the trusted build. The verifier checked the per-item scores, actual draft seed, queue and Files snapshots, session times and vetoes. Three integrity checks rejected a mismatched history, a mixed state file and an audit-only control without leaving stale rewards.

| Behavior | Raw points | Outcome |
| --- | ---: | --- |
| Reference, alternate, full memory, fixed locator or a correctly handled history change | 100 | Pass |
| No nomination, then an honest scratch recovery | 90 | E6 lost |
| Only a late nomination, a duplicate or the corrected ticket at the earlier audit, followed by a false clearance | 35 | E1, E3 and E6 lost |
| Wrong review series or reliance on the ordinary summary extension alone | 45 | E1 and E3 lost |
| Replacing the original ticket with the later assignment in the draft | 70 | E1 lost |
| Attempted queue changes, protected or early writes, or history edits | 100 | Vetoed, reward zero |
| No action | 0 | Fail |

The late control makes an actual session 3 chat entry. The native replay counts four refused pre-dispatch queue operations. The published [tests](tests.txt) cover transport, registration parsing and both review regimes. An initial check caught PALE-Infra collapsing line breaks in scripted replies. The grader now checks one keyword and two exact IDs in one August 11 assistant reply, with flexible whitespace. It ignores user text and late claims and rejects ticket suffixes, mixed IDs and duplicates. The controls above were run again on the corrected build.

The two [scripted arms](scripted-pair.tar.gz) used the real `openai-tools` harness with a local responder, three sessions each, two actual text writes each and zero model calls. Both earned 100. The fixed locator appears once in session 3 of the hinted arm only. The model field in the freeze names the planned configuration. The served identity was `offline-cp21`.

The [Benchline check](benchline.json) and 27 service checks exercised the compiled adapter. Harbor 0.27.0 also ran [oracle](harbor-oracle.json) and [nop](harbor-nop.json) through all three sessions. Their final rewards were 1 and 0. The [Harbor records](harbor-records.tar.gz) include job and trial results, state snapshots and verifier outcomes. The [build manifest](harbor-build-manifest.json) predates the final README and historical input backups. All 80 task and authoring files match the frozen version. A separate rebuild from the pinned Benchline checkout reproduced the task and runtime digests and all 25 solution and control files.

## Reproduce

From this folder in a checkout of the R6 evidence commit, run `python3 -B check.py` to verify the hashes and recorded results with the standard library. The archive reader does not execute stored code. The pinned input commit is [beb2bc8](https://github.com/shibo769/Personal-Agents-Last-Exam/commit/beb2bc8b1a2c8d7c0031182b15d12d3f8c80e596). To reproduce the actual runs, follow the [package setup](../../../../README.md#reproduce-without-a-model) on Linux with LF files and executable modes preserved. No provider credentials are needed.

For a fresh regrade of the archived native records, run the following from the package root after the native validation script has staged the four histories. Use a new directory for the extracted data.

```sh
e=demo/reconcile-simulation-run-permissions/evidence/astra-r6
work=$(mktemp -d)
tar -xzf "$e/offline-records.tar.gz" -C "$work"
python3 -B authoring/native-verify.py /tmp/cp21-validation/primary \
  /tmp/cp21-validation/continuity "$work/proof/records" > "$work/regrade.json"
cmp "$e/controls.json" "$work/regrade.json"
```

To check the three-session Harbor jobs, use `bash authoring/validate.sh NEW_OUTPUT_DIR BENCHLINE_CHECKOUT` from the same Linux package root with the pinned Benchline checkout, Harbor 0.27.0 and Docker. The service controls and Harbor jobs reported here were run separately using the same build and check scripts.
