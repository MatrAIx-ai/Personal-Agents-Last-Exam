# Termwatch v1 · run evidence

[**Second review**](paging/README.md) · [Paris before and after](paging/README.md#current-terms) · [Eight click pairs on each version](paging/clicks.json) · [Six test configurations](paging/paging.json)

[**First review**](review/README.md) · The [five reported issues](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8148278072) have a [two-width regression test](../tests/navigation.cjs), [screenshots and results](review/README.md) and [new runs on the revised code](runs/matrix.json).

Start with [the Paris diff](steps/04-diff.jpg). A peer marks the edit, then another changes a different term. The first undo attempt is stale. The second succeeds but loses its reply. [Retrying the identical request](steps/15-undo-saved.jpg) leaves exactly one inverse, preserves the other term and keeps the original patrol mark. [Run locally](../README.md) · [Screenshots in order](#ordered-browser-run) · [Reproduce](#reproduce) · [Failures and limits](#failures-and-limits)

## 1. Scope and package

The three workflows use six [browser routes](../gui/README.md). Search results have their own Places route. The ten Agent tools share the same data with those views. The App and evidence occupy about 9 MiB on disk. The separate local Linux tests exceeded the original working space estimate because they also kept Node distributions, browser binaries and checkouts. None of these ship with the App.

- [Approved plan at 1bb2542](https://github.com/infinityscroll/Personal-Agents-Last-Exam/blob/1bb254276c4c7932f2f41d1f4b5615dffabb9281/proposals/environment/termwatch.md) and [review decisions](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8139363463). No additional integrations. Peer patrol targets a **seeded revision**. It cannot mark a new edit. A volunteer can mark a new revision.
- [App and test commit](https://github.com/infinityscroll/Personal-Agents-Last-Exam/commit/5e22e83019397082092062c08a09efe980a9b692) `5e22e83019397082092062c08a09efe980a9b692`, Termwatch 1.0.0. This revision of the report changes only evidence. The verifier hashes every file. Check out the linked code commit to reproduce the recorded package hash.
- [Policy, Host and base validator](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca) `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. Core 1.2.0 and public runtime 1.6.0. [Evidence contract](../../../docs/submission-evidence.md) · [Review checklist](../../../docs/review/app-implementation-checklist.md).
- [Matrix of clean runs](runs/matrix.json) from 29 December 2026. The validator selects only Termwatch. Candidate and base each passed 41 checks and both standalone stages on Node 18 and 22. Reports for macOS arm64 are [candidate 18](runs/candidate-18.json), [base 18](runs/trusted-18.json), [candidate 22](runs/candidate-22.json) and [base 22](runs/trusted-22.json). Additional runs used offline Debian 12.15 containers on native arm64 and emulated x64. The x64 runs cover package verification only.

## 2. Business behavior and data

[13 standalone tests](../tests/business.test.cjs) and [the two-event example](../examples/run.cjs) passed without a runtime sibling. The example fixes the French label, preserves the new French description and leaves the peer’s mark on its original revision. The tests include a later edit that restores the same text, missing and removed values, invalid targets, mismatched inverses, unauthorized writes and watches expiring between reads.

The full seed loaded **506 records**, including 360 selected edits across 24 cities and 122 language codes. Each city has 14–16 edits. Editor names are invented. The 482 dated rows cover **305 distinct UTC dates**. Observed changes, simulated watches and simulated patrols are counted separately. [Seed hashes](runs/fixtures.sha256) · [Monthly distribution and sampling](data/record-kinds.md) · [53 MCP pages, file hashes, gaps and cutoff](data/coverage.json) · [Data checker](data/real-data-report.md) · [Visual samples](data/real-data-report.html)

## 3. Runtime and interaction

[Two independent Agent clients and Infra](../tests/mcp.cjs) used real stdio connections. The [MCP report](runs/mcp.json) has 45 transition or race observations for each seed, including before/after versions, hashes, request and event IDs, receipts and selected audit rows. Only one of two competing requests committed. Identical retries replayed the original result. Reset cleared receipts and invalidated old forms. A separately bound volunteer inherited no watches.

The [browser driver](../tests/browser.cjs) ran 40 steps on **each** seed with Chromium 141.0.7390.37, Firefox 142.0.1 and WebKit 26.0 on Node 22.14.0. Chromium also ran on macOS Node 18.20.8 and Debian arm64 Node 22.24.0. Playwright for Node was 1.56.1. All ten flows completed with zero unexpected network, console or page errors. [Startup tests](../tests/startup.cjs) invoked the actual CLI for both seeds in both profiles, followed links, validated dates and stopped each process cleanly. See the [matrix](runs/matrix.json).

### Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Find and review a revision | Required, versions above | [Feed](layout/shots-ref/changes-d0b4ba2311b3e84977dc4bb320fe72cd85426f5cf14b487a4c5352ae3ad8cb37.jpg), [history](layout/shots-ref/history-259aa8ef98a8b91de574cd904138ef643240c23080cf24da4793a6f10a43fa9d.jpg), [diff](layout/shots-ref/diff-df087996d45b03e7eb8c133c0298fd98d35113fca26aaba58612fef3cc212cad.jpg) · [layout 0.95 → pass](layout/report/index.html) | [01–04](#ordered-browser-run), then [05–07](steps/07-peer.jpg) and [17](steps/17-patrolled.jpg) | [Review and race](../tests/business.test.cjs) · [MCP](runs/mcp.json) | [Browser calls](runs/browser.json), `peer-review` | [Source mapping](data/sources.json) | Passed locally. Privileged controls N/A for live comparison. |
| Undo one term | Required, versions above | [Same diff](layout/shots-ref/diff-df087996d45b03e7eb8c133c0298fd98d35113fca26aaba58612fef3cc212cad.jpg) · [layout 0.96 → pass](layout/report/index.html) · confirmation N/A | [08](steps/08-undo-preview.jpg)–[16](steps/16-superseded.jpg), [33](steps/33-reconcile.jpg)–[34](steps/34-redo.jpg) | [Inverse checks](../tests/business.test.cjs) · [MCP](runs/mcp.json) | [Browser calls](runs/browser.json), `during-preview` and `undo-362` | [Anchor and cutoff](data/coverage.json) | Passed locally. No language-quality judgment. |
| Follow, change and remove | Required, versions above | N/A, private watchlist needs sign-in. [Layout 0.95 → pass](layout/report/index.html) covers the public views only. | [18](steps/18-place.jpg)–[30](steps/30-unwatched.jpg) and [37](steps/37-private-only.jpg) | [Expiry and isolation](../tests/mcp.cjs) | [Browser calls](runs/browser.json), `another-tab` and `exact-expiry` | [Private generation](data/record-kinds.md) | Passed locally. No external notifications. |
| Reset and permissions | Required, versions above | N/A for Infra. [Restricted alternatives agreed](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8139363463) | [35](steps/35-restricted.jpg)–[37](steps/37-private-only.jpg) | [MCP](runs/mcp.json) | [Direct denials](runs/browser.json) and fresh reads | [Run clocks](data/coverage.json) | Passed locally. Cross-App, file transfer and Messaging N/A. |

### Screenshot pairs

| Public reference | Termwatch | Layout | Main difference, implementation vs reference |
| --- | --- | ---: | --- |
| [Recent changes](layout/shots-ref/changes-d0b4ba2311b3e84977dc4bb320fe72cd85426f5cf14b487a4c5352ae3ad8cb37.jpg) | [Feed](layout/shots-app/changes-d0b4ba2311b3e84977dc4bb320fe72cd85426f5cf14b487a4c5352ae3ad8cb37.jpg) | 0.94 | Content starts at 55 vs 94 px. Shorter rows omit live user tools. |
| [Paris history](layout/shots-ref/history-259aa8ef98a8b91de574cd904138ef643240c23080cf24da4793a6f10a43fa9d.jpg) | [Selected history](layout/shots-app/history-259aa8ef98a8b91de574cd904138ef643240c23080cf24da4793a6f10a43fa9d.jpg) | 0.94 | 7 vs 12 detected cells per row. One change per diff link. |
| [Revision 2567952526](layout/shots-ref/diff-df087996d45b03e7eb8c133c0298fd98d35113fca26aaba58612fef3cc212cad.jpg) | [Same revision](layout/shots-app/diff-df087996d45b03e7eb8c133c0298fd98d35113fca26aaba58612fef3cc212cad.jpg) | 0.96 | 3 vs 2 detected table cells per row. Both panels retain the term values. |

[Source URLs, timestamps, route checks, attribution and layout commands](layout/README.md). Open the HTML from a checkout. The reviewer agreed that watchlist, undo confirmation and patrol controls can use the ordered local evidence in place of restricted live captures.

### Ordered browser run

These screenshots use `termwatch-full`, fictional account `atelier`, 1280 × 900 except step 32 at 390 × 844. The browser timezone was Asia/Kolkata. The App uses UTC. The demo rolls into January 2027 to test expiration. Actions after loading are excluded from the dataset coverage. The [Chromium trace](runs/browser.json) contains both seeds. For each step, `runs[1].actions` includes route, visible feedback, before/after data hashes, clock and counts. `call_range` indexes `runs[1].calls` from zero, end exclusive. The table gives each observed version as epoch.revision.

| Screenshot | Action | Expected and observed | Version after | Calls |
| --- | --- | --- | --- | --- |
| [01-feed](steps/01-feed.jpg) | Open Recent changes. | Newest edits have invented editor names, per-revision status and diff links. | 2.0 | 0 |
| [02-filter](steps/02-filter.jpg) | Limit to Paris, the selected language and field, unreviewed in November 2026. | Exactly the target edit remains. | 2.0 | 1–7 |
| [03-history](steps/03-history.jpg) | Choose hist. | Paris history includes other languages and a link for each diff. | 2.0 | 8 |
| [04-diff](steps/04-diff.jpg) | Read the old and new values and check current terms. | Target matches the seed. No writes. | 2.0 | 9–27 |
| [05-patrol-dialog](steps/05-patrol-dialog.jpg) | Double-click Mark as patrolled. Wait until the guard expires. | One confirmation is visible. The target still has no mark. | 2.0 | — |
| [06-patrol-cancel](steps/06-patrol-cancel.jpg) | Dismiss with Escape, reopen and cancel. | No status change. | 2.0 | — |
| [07-peer](steps/07-peer.jpg) | Let a peer patrol before clicking Confirm patrol. | The form is stale. Refresh shows the single peer mark and unchanged text. | 2.1 | 28–32 |
| [08-undo-preview](steps/08-undo-preview.jpg) | Double-click Preview undo. | Only the inverse appears. The changed term becomes the left side. | 2.1 | 33–34 |
| [09-reason-required](steps/09-reason-required.jpg) | Leave the reason empty and press Review correction. | The form requires a reason and writes nothing. | 2.1 | — |
| [10-undo-dialog](steps/10-undo-dialog.jpg) | Edit the reason. Double-click Review correction. | The confirmation stays open. No new revision. | 2.1 | — |
| [11-undo-cancel](steps/11-undo-cancel.jpg) | Cancel the dialog and return to the original diff. | No revision was created. | 2.1 | 35–36 |
| [12-undo-stale](steps/12-undo-stale.jpg) | A second editor changes a different term. Confirm the old preview. | No undo commits. The reason stays visible and the preview must be regenerated. | 2.2 | 37–39 |
| [13-undo-fresh](steps/13-undo-fresh.jpg) | Refresh the preview after the conflict. | The inverse and saved reason are ready for another review. | 2.2 | 40 |
| [14-lost-reply](steps/14-lost-reply.jpg) | Confirm again. Drop the browser response after the server commits. | The dialog reports uncertainty and offers the identical retry. | 2.3 | 41 |
| [15-undo-saved](steps/15-undo-saved.jpg) | Retry the identical payload. Read from a separate MCP process. | One linked inverse, the other term and the original peer mark all persist. | 2.3 | 42–47 |
| [16-superseded](steps/16-superseded.jpg) | Go back to the original edit. | It retains its mark. A later revision prevents a second undo. | 2.3 | 48–55 |
| [16b-local-dialog](steps/16b-local-dialog.jpg) | Open the latest revision and choose Mark as patrolled. | The confirmation identifies the new edit and its two values. | 2.3 | 56–57 |
| [17-patrolled](steps/17-patrolled.jpg) | Confirm a patrol on the new revision. | The new revision alone gains a volunteer mark. | 2.4 | 58–61 |
| [18-place](steps/18-place.jpg) | Search for q90. | Only Paris matches, with the hollow star. | 2.4 | 62–64 |
| [19-invalid](steps/19-invalid.jpg) | Choose a date earlier than the simulated clock. | No save, with a visible validation error. | 2.4 | — |
| [20-watch-preview](steps/20-watch-preview.jpg) | Choose a permanent watch and press Save watch. | Confirm or cancel the private setting. | 2.4 | — |
| [21-watch-saved](steps/21-watch-saved.jpg) | Save and confirm a permanent watch. | The star is filled. A separate client sees permanent expiry. | 2.5 | 65–67 |
| [22-watchlist](steps/22-watchlist.jpg) | Open Watchlist and reload. | The active row survives reload with its edits. | 2.5 | 68–69 |
| [23-cancel-setting](steps/23-cancel-setting.jpg) | Propose a one-week expiry and cancel. | The watch is still permanent. | 2.5 | — |
| [24-watch-stale](steps/24-watch-stale.jpg) | Change the watch in another process before confirming. | Stale edit blocked. The other expiry remains. | 2.6 | 70–73 |
| [25-new-expiry](steps/25-new-expiry.jpg) | Choose an explicit UTC timestamp one hour ahead. | The field contains the new time. | 2.6 | 74–75 |
| [26-last-instant](steps/26-last-instant.jpg) | Refresh one millisecond before expiry. | Paris is still watched. | 2.8 | 76–80 |
| [27-expired](steps/27-expired.jpg) | Advance to exact expiry and refresh. | Paris leaves the active list. The mark and edit history survive. | 2.9 | 81–84 |
| [28-watch-history](steps/28-watch-history.jpg) | Filter watch history to Paris. | Expiry preserves the earlier actions and the place name. | 2.9 | 85–86 |
| [29-remove-dialog](steps/29-remove-dialog.jpg) | Start a one-week watch, then choose Remove watch. | Removal needs confirmation. | 2.10 | 87–92 |
| [30-unwatched](steps/30-unwatched.jpg) | Confirm removal. | The star clears. The change history still exists. | 2.11 | 93–95 |
| [31-plain](steps/31-plain.jpg) | Inject a peer edit containing literal markup and refresh. | The first item in history displays the markup as text. | 2.12 | 96–98 |
| [31b-plain-diff](steps/31b-plain-diff.jpg) | Open that peer edit from the top row. | The right-hand diff cell also contains the literal markup. | 2.12 | 99–100 |
| [32-mobile](steps/32-mobile.jpg) | Open a right-to-left term at 390 × 844. | Both sides are readable, with no page-wide horizontal overflow. | 2.12 | 101–111 |
| [32b-lost-check](steps/32b-lost-check.jpg) | Undo the peer markup, drop the reply and choose Close and check state. | The original diff is superseded and offers a link to the latest edit. | 2.13 | 112–119 |
| [33-reconcile](steps/33-reconcile.jpg) | Follow the latest revision. | One saved inverse appears even without a retry. | 2.13 | 120–122 |
| [34-redo](steps/34-redo.jpg) | Preview and confirm the inverse of that local undo. | The original peer value returns as plain text on a new, linked revision. | 2.14 | 123–126 |
| [35-restricted](steps/35-restricted.jpg) | Reset into the watch-only policy. | The original diff returns with public actions disabled and an explanation. | 3.0 | 127–129 |
| [36-denied](steps/36-denied.jpg) | Open an undo URL with the watch-only account. | Host denies the direct call. The view reports a permission error. | 3.0 | 130 |
| [37-private-only](steps/37-private-only.jpg) | Save a watch under the restricted policy. | A private change is allowed. Public history remains unchanged. | 3.1 | 131–143 |

## Reproduce

From a clean repository checkout with Node installed, run these commands at the top level. The verbose package reports here correspond to the App commit above. To validate the submission including all evidence, leave HEAD at the submitted revision. Generated versions, timestamps, race winners and request UUIDs can differ. Compare effects and the returned versions within a run.

```sh
base=43bb3f3ab2cf2c48863205ce97470c325d1ab6ca
app=apps/termwatch
out=$(mktemp -d)
git diff --check "$base"...HEAD
node runtime/build-contracts.cjs --check
node "$app/scripts/contracts.cjs" --check
node --test "$app/tests/business.test.cjs"
node "$app/examples/run.cjs"
npm run app:verify -- --app "$app" --output "$out/verify.json"
node runtime/ci/verify-submissions.cjs . "$out/candidate" "$base"
mkdir "$out/base"
git archive "$base" runtime | tar -xf - -C "$out/base"
node "$out/base/runtime/ci/verify-submissions.cjs" . "$out/trusted" "$base"
node "$app/tests/mcp.cjs" > "$out/mcp.json"
node "$app/scripts/coverage.cjs" > "$out/coverage.json"
python3 "$app/scripts/check_sources.py"
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app "$app" \
  --html "$out/data.html" > "$out/data.md"
npm ci
npx playwright install chromium firefox webkit
node "$app/tests/startup.cjs" > "$out/startup.json"
SHOTS="$out/steps" node "$app/tests/browser.cjs" > "$out/browser.json"
BROWSER=firefox node "$app/tests/browser.cjs" > "$out/firefox.json"
BROWSER=webkit node "$app/tests/browser.cjs" > "$out/webkit.json"
node "$app/tests/navigation.cjs" > "$out/navigation.json"
SHOTS="$out/paging" node "$app/tests/paging.cjs" > "$out/paging.json"
```

Repeat in a fresh directory for the other Node version. See the [layout commands](layout/README.md) to measure the pages separately. For a direct manual walkthrough, use [the demo](../gui/README.md). The CLI starts an isolated, disposable run. The real public Web Host and stdio processes also back the automated tests. No mock server, external service, model or paid API is needed.

## 4. Human workflow acceptance

The [first review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8148278072) requested five changes. The [second review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/790#issuecomment-8176543400) confirmed those five fixes and requested two more. The [word wrapping and paging changes](paging/README.md) await maintainer review. The public runtime checks and these local browser exercises do not establish human acceptance. No production service was deployed. No cross-App dependency or Messaging flow was proposed. No external integrations remain to be implemented for the approved scope.

### Failures and limits

- In an intermediate patch, handling page turns with `pushState` reproduced a WebKit crash on a later diff reload. The previous version passed the same sequence. Keeping native links and restoring position on the hash change resolved the failure in the full workflow. See the [paging checks](paging/README.md).
- [Review fixes and replays](review/README.md) cover list position, draft retention, language labels, invalid dates and failed connections. The first repeated history traversal on WebKit lost its position. Each new fragment now uses manual restoration. A narrow-screen replay also caught a date warning below the viewport.
- An early same-instant rewatch collided with duplicate-record detection. Each action now links to its predecessor, so a legitimate watch after removal is distinct. Reusing the same request still replays one receipt.
- Three intentional stale submissions cover patrol, preview and settings. At step 14 the server commits and the driver interrupts the reply. The same ID returns the stored result at step 15. Step 32b exercises the alternative readback path. Neither adds another revision. The watch form now preserves milliseconds supplied by another process.
- WebKit initially crashed on a later reload after a committed preview. Replacing the spent preview in history fixed the reproduction. Playwright 1.56.1 injects an inline style on WebKit screenshots. The Host blocks it. The WebKit runs use interaction checks only. Chromium supplies the 40 ordered images. Early test selectors also matched text from a prior screen. Step 31b now waits specifically for the new diff cell.
- The intentional response losses and direct forbidden requests are listed separately from unexpected errors. The restricted Host returned 403 to six forbidden tool probes and 404 to four private paths. The independent snapshot was unchanged. The direct undo page also received a denial. Ordinary watches continued to work.
- The Linux replay originally mixed two npm installations and then changed a mounted shell script during a separate run. Those attempts were discarded. Fresh unmodified runners with separate installation directories passed. The Linux runs are local reproductions of package checks. GitHub Actions status is separate.
- Early data checks flagged public revision numbers and initially lacked three sample images. Numeric IDs were checked against the source and explicitly mapped, then all three examples were captured. The initial layout scored 0.74. Adjusting list width and the legend yielded 0.94. The latest three-page average is 0.95. Sparse languages, the static catalogue, redacted reference areas and restricted live screens remain documented limitations. See [data notes](data/record-kinds.md) and [layout differences](layout/README.md).
