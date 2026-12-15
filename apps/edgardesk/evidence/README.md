# EdgarDesk delivery evidence

Scope follows [the approved proposal](../../../proposals/environment/edgardesk.md), blob `d4c94a9641d4f8558f38797f6a29d3db011da565`, including the partial amendment at d0de156a. Runtime, documentation and reviewer tools are pinned to `ee1be4bf7f991443a531f49180a6b27f900ba746`. The implementation and this evidence share a package tree. See [verification records](verification.json) for the reviewed implementation revision, runtime hash, package hash, Node versions and checks. The final evidence-only commit changes the package hash. Rerun the commands below to hash that exact checkout.

## Workflow review

| Mode and scope | Verdict | Actions and observed evidence |
|---|---|---|
| Public package and business behavior | Passed | [13 standalone cases](../tests/business.test.cjs), [example](../examples/run.cjs), [19 tools](../tools.json), [three events](../schemas/events.schema.json). No sibling import in the business suite. |
| Core MCP and isolation | Passed | [History run](data/coverage.json) covers three clocks, two reset epochs, retry, conflict, stale write, raw-resource denial and business fallback. [Browser trace](sequence/trace.json) contains the HTTP 403 for an attempted snapshot. |
| W1 search and fact inspection | Passed | [Start](sequence/01-search.jpg) → [AAPL](sequence/03-ticker.jpg) → [filtered annual reports](sequence/04-annual-results.jpg) → [Assets pin](sequence/05-fact-pinned.jpg). A separate [PDF download](sequence/18-verified-download.jpg) checks actual browser bytes. [Public layouts](layout/README.md) passed. |
| W2 compare versions | Passed | [Original](sequence/06-original.jpg) → [three pins](sequence/07-three-pins.jpg) → [partial amendment](sequence/09-partial-amendment.jpg) → [later correction](sequence/14-later-amendment.jpg). An unrelated lineage fails in standalone tests. No public SEC equivalent for this authored comparison. |
| W3 controls and conflicts | Passed | [Watch saved](sequence/02-watch-saved.jpg) → [alert](sequence/08-alert.jpg) → [acknowledged and corrected](sequence/11-draft-reload.jpg). Check [recusal denial](sequence/16-recusal-denial.jpg), [concurrent edit](sequence/17-stale-edit.jpg) and [excluded pin](sequence/19-excluded-citation.jpg). Private controls are N/A for scoring. |
| W4 citation integrity | Passed | [Revenue replacement](sequence/10-revenue-repinned.jpg) → [draft reload](sequence/11-draft-reload.jpg) → [missing evidence](sequence/12-blocked.jpg) → [stale pin](sequence/13-stale-after-recovery.jpg) → [repinned and certified](sequence/15-certificate-reload.jpg). [Mobile error](mobile-block.jpg) also checked at 390×844. |
| W5 real Mail delivery | Passed | [Watch alert](sequence/08-alert.jpg) → [Mail reader](mail.jpg). The trace's visible_mail entry pairs the local envelope with its real router receipt. [Dependency results](dependencies.json) cover the grant, retry and reconciliation paths separately. No human confirmation inferred. |
| All optional Apps | Passed | [Driver](../scripts/dependencies.cjs) and [requests and results](dependencies.json), pinned versions, empty synthetic recipient records and a shared person binding. See below. |
| Evaluation history and provenance | Passed with advisory notes | [Record kinds and rebuild](data/record-kinds.md), [HTML data report](data/real-data-report.html), [labels](data/labels.json), [collection manifest](data/real-data.json), [source ledger](data/sources.json), [load counts](data/coverage.json). |
| Layout and human review | Automated checks passed, maintainer decision pending | [Ten public measurements](layout/layout-compare.txt), [review notes](layout/README.md), [report](layout/report/index.html). Raw SEC screenshots remain local due to rights limits. Workspace N/A. Final usability, distribution and approval decisions belong to maintainers. |

### Kestrel readback

The [Playwright driver](../scripts/workflow.py) uses the public Web Host. Its [trusted companion](../scripts/host.cjs) establishes a new stdio client on every independent read or event. The ordered [trace](sequence/trace.json) binds screenshots, actions, responses and Core audit rows to the research run. Each pin comparison checks accession, section ID, excerpt, SHA-256, citation status and replacement status.

At epoch 2 revision 7, all three clips point to 000604. The first event preserves the original $148.2M and supplies $134.6M in 000812. The old Risk Factors pin remains byte-identical. At revision 11 both normal and historical finalization return `missing_replacement_evidence`. Fresh reads show the identical draft at brief revision 7 and no certificate. After 000913 arrives, the old MD&A still returns `superseded_citation_present`. Removing that pin alone, adding the corrected MD&A and signing produces the certificate at Core revision 15. Reload and event replay preserve the exact 000604, 000812 and 000913 sources.

Correlate the browser request ID and source operation with the returned receipt, run, version and the matching Core connection and sequence in the audit. An identical replay counts once. It returns the original receipt plus duplicate and adds no audit row. Rejections leave the version unchanged and have a deny row. Host audit includes reads, separate from the App's persisted business records. This is browser automation and actual MCP execution, with no model-agent score.

### Real integrations

The dependency driver uses Mail and Calendar 1.3.0, Notes, Files and Tasks 1.0.0. The main browser and history runs work without these packages enabled for EdgarDesk. In the isolated assembly, Notes supplies an exclusion through list and get. A matching 8-K produces zero alerts and notices. A subsequent eligible 10-Q/A survives a refused Mail grant, with unchanged receiver data. Unknown recipients and a malformed schema are rejected. An authorized delivery and retry have the same receiver event ID. For a second real delivery, a directory temporarily occupies the disposable router receipt-log path. The failed audit write returns unknown with stop_run. The next publish halts, and Mail event status and message body independently confirm the commit.

Files rejects a corrupted digest before accepting the verified PDF. A read of the stored version reproduces the original SHA-256. The trace replaces base64 strings with byte counts and hashes. Calendar receives a 15-minute event starting at the historical synthetic DEF 14A cutoff. A certified proxy extract is exported to Notes and pinned through update. A supplementary Tasks follow-up references the same record. Each result is inspected at the receiver.

## Reproduction

From the repository root with Node 18 or 22, Python 3.12, Chrome and Playwright 1.56.0. The live reference and collection commands are separate in the two linked guides. These checks need no live SEC access.

```sh
mkdir -p .artifacts
A=apps/edgardesk
node --test "$A/tests/business.test.cjs"
node "$A/examples/run.cjs"
npm run contracts:check
node "$A/scripts/verify.cjs"
node "$A/scripts/dependencies.cjs"
python3 "$A/scripts/workflow.py"
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app "$A"
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py "$A/evidence/layout/reference.json" "$A/evidence/layout/candidate.json" --no-report
npm run app:verify -- --app "$A"
node runtime/ci/verify-submissions.cjs . .artifacts/submissions "$(git rev-parse origin/main)"
```

The CI selector requires a hexadecimal base and compares committed trees only. A literal origin/main argument fails before selection. Check selection.json for edgardesk. Generated run state and paired original screenshots are deliberately outside this package.
