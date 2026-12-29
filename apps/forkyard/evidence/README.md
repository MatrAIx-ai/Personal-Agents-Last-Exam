# Forkyard GUI evidence

The approved proposal had a read-only renderer. This revision adds the interactive GUI at reviewer request. The captured workflows follow Tomás Reyes (`tomasreyes`, account `fy-tomasreyes`) in the synthetic `gui-demo` seed, run `forkyard-gui`, under the sandbox policy. Browser writes and independent Agent reads share that run. The seed clock starts at `2026-11-18T09:00:00-08:00`.

The repository and profile captures use the GUI at commit `87596a83`. They ran on December 7, 2026 with Forkyard 1.0.0, Host runtime 1.6.0, Core API 1.2.0 and Google Chrome 156.0.8078.47. Each viewport starts with its own copy of the seed.

## Sources

- The repository header, file list and pull conversation use the public p-map repository as a visual reference. Tidewater files, accounts, reviews and writes are synthetic and stay in the local Host. [Reference repository](https://github.com/sindresorhus/p-map) · [Pull request 92](https://github.com/sindresorhus/p-map/pull/92) · [p-map MIT license](https://github.com/sindresorhus/p-map/blob/main/license)
- The repository, file, folder, star, fork, branch, commit, code, issue, pull and discussion glyphs use GitHub’s Primer Octicons 19.18.0 under MIT. The SVG paths ship with the App. [Octicons package](https://www.npmjs.com/package/@primer/octicons/v/19.18.0) · [Bundled copyright and license](../gui/OCTICONS-LICENSE.txt)
- The Forkyard mark and remaining interface icons are local artwork under the App’s MIT license. Avatars are geometric patterns generated in the browser from synthetic account IDs. [Mark](../gui/public/mark.svg) · [Icon and avatar source](../gui/src/icons.js) · [App license declaration](../app.json)

## Reproduce the run

From the repository root, install the pinned dependencies with `npm ci` and set the Chrome executable for the browser commands.

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
node apps/forkyard/scripts/serve-demo.cjs --seed gui-demo --port 8080
```

Open the access URL printed by the launcher. In another terminal, run the capture below. It starts a separate Host with fresh state, uses the GUI controls, reads back the affected records, and writes the ordered viewport PNGs and run record to `evidence/workflows/`. The browser suite uses its own fresh runs and writes its screenshots to `.artifacts/forkyard/` at the repository root. [Launcher](../scripts/serve-demo.cjs) · [Workflow capture](../scripts/capture-workflows.cjs) · [Browser suite](../tests/browser.cjs)

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
node apps/forkyard/scripts/capture-workflows.cjs
node apps/forkyard/tests/browser.cjs
```

## December 3 layout comparison

The signed-out GitHub reference was captured live on Dec 3, 2026 at 1280x900. The reference repository is sindresorhus/p-map. The branches page uses expressjs/express because p-map has one branch. Forkyard keeps its signed-in header and omits repository tabs such as Actions and Insights for which it has no data. The December 3 score averaged 0.77 over 16 desktop pairs. A current score awaits matched GitHub captures at both sizes. [Capture commands](layout/README.md) · [Side-by-side report](layout/report/index.html) · [Score output](layout/layout-compare.txt) · [Reference facts](layout/reference.json) · [App facts](layout/candidate.json)

| Pair | Reference URL | App route | Screenshots | Score | Differences kept |
| --- | --- | --- | --- | ---: | --- |
| repo-code | [https://github.com/sindresorhus/p-map](https://github.com/sindresorhus/p-map) | `/tidewater/tidewater` | [Reference](layout/shots-ref/repo-code-ad419d0de87cc55649e1a93a08267dbbb1e2c7f949174208202133dbc39e84aa.jpg) · [App](layout/shots-app/repo-code-ad419d0de87cc55649e1a93a08267dbbb1e2c7f949174208202133dbc39e84aa.jpg) | 0.70 | The signed-in header gives access to the account and its repositories. The sidebar shows the demo’s contributors and releases. GitHub adds a signed-out marketing header and more repository navigation. |
| file-view | [https://github.com/sindresorhus/p-map/blob/main/index.js](https://github.com/sindresorhus/p-map/blob/main/index.js) | `/tidewater/tidewater/blob/main/src/parse_tz.js` | [Reference](layout/shots-ref/file-view-a2cfbba5784c5c16299eee9af7864f524d1342b2ba0e31c9a48265aed459c1d2.jpg) · [App](layout/shots-app/file-view-a2cfbba5784c5c16299eee9af7864f524d1342b2ba0e31c9a48265aed459c1d2.jpg) | 0.81 | Both pages have a file tree. The small parse_tz.js file has eight source lines and a wide editing pane. The reference shows the longer index.js with line annotations. |
| issues-list | [https://github.com/sindresorhus/p-map/issues?q=is%3Aissue](https://github.com/sindresorhus/p-map/issues?q=is%3Aissue) | `/tidewater/tidewater/issues` | [Reference](layout/shots-ref/issues-list-1692d854c3bd1662dbe498b85d72187b786620bf66f04cbc621b2793b4457624.jpg) · [App](layout/shots-app/issues-list-1692d854c3bd1662dbe498b85d72187b786620bf66f04cbc621b2793b4457624.jpg) | 0.90 | Both have a 256 px rail and nearly equal row heights. Forkyard exposes author, state and mention filters and uses state pills on the Tidewater issues. |
| issue-thread | [https://github.com/sindresorhus/p-map/issues/93](https://github.com/sindresorhus/p-map/issues/93) | `/tidewater/tidewater/issues/12` | [Reference](layout/shots-ref/issue-thread-344453f2fd7c0d066279fe8ab6a1fc0add2fc9c99a3861aa86d82a761ae314a1.jpg) · [App](layout/shots-app/issue-thread-344453f2fd7c0d066279fe8ab6a1fc0add2fc9c99a3861aa86d82a761ae314a1.jpg) | 0.83 | The signed-in thread includes reaction buttons and a reply form. Its two short comments and participant list produce different row heights from issue #93. |
| pulls-list | [https://github.com/sindresorhus/p-map/pulls?q=is%3Apr](https://github.com/sindresorhus/p-map/pulls?q=is%3Apr) | `/tidewater/tidewater/pulls` | [Reference](layout/shots-ref/pulls-list-7183cc3afb6bb706d5bce73220d22895f9ab31c34f76315ff589020373ffcfa4.jpg) · [App](layout/shots-app/pulls-list-7183cc3afb6bb706d5bce73220d22895f9ab31c34f76315ff589020373ffcfa4.jpg) | 0.83 | The All, Open and Closed filters sit above rows with explicit state badges. GitHub has more list controls and a taller header on this page. |
| pull-conversation | [https://github.com/sindresorhus/p-map/pull/92](https://github.com/sindresorhus/p-map/pull/92) | `/tidewater/tidewater/pull/40` | [Reference](layout/shots-ref/pull-conversation-695266475fece5e06271d11d2d4de22fb8ef3bee4831148769ef0d9260545d35.jpg) · [App](layout/shots-app/pull-conversation-695266475fece5e06271d11d2d4de22fb8ef3bee4831148769ef0d9260545d35.jpg) | 0.64 | The demo pull has a short review, a reviewer rail, check results and a comment form. The GitHub thread has a longer description, more sidebar metadata and a sign-in prompt. |
| pull-files | [https://github.com/sindresorhus/p-map/pull/92/files](https://github.com/sindresorhus/p-map/pull/92/files) | `/tidewater/tidewater/pull/40/files` | [Reference](layout/shots-ref/pull-files-250daab664b46f0d9492e06e61c86506fc03af3996ade484396dd445073ce629.jpg) · [App](layout/shots-app/pull-files-250daab664b46f0d9492e06e61c86506fc03af3996ade484396dd445073ce629.jpg) | 0.89 | Forkyard uses compact unified diff rows for two files with a filter and collapsible cards. The GitHub patch has taller rows and different file content. |
| commit-history | [https://github.com/sindresorhus/p-map/commits/main](https://github.com/sindresorhus/p-map/commits/main) | `/tidewater/tidewater/commits/main` | [Reference](layout/shots-ref/commit-history-877915b18d268501ebc3ffb89a13eaa436da4f69e7245c22b22bb80b3a6072d9.jpg) · [App](layout/shots-app/commit-history-877915b18d268501ebc3ffb89a13eaa436da4f69e7245c22b22bb80b3a6072d9.jpg) | 0.95 | Forkyard lists subject, author, date and short SHA. The p-map history groups commits by date and includes more row controls. |
| commit-detail | [https://github.com/sindresorhus/p-map/commit/d61b6a33](https://github.com/sindresorhus/p-map/commit/d61b6a33) | `/tidewater/tidewater/commit/78a86274e0bc6265d688e9d01ba0add74366548b` | [Reference](layout/shots-ref/commit-detail-41848de62cb29a5e0b91a39f2f5f9adb933a8a4bb420ee7cfd1e03518a3b06b0.jpg) · [App](layout/shots-app/commit-detail-41848de62cb29a5e0b91a39f2f5f9adb933a8a4bb420ee7cfd1e03518a3b06b0.jpg) | 0.99 | Both have three-cell diff rows. The App includes a Checks section and the Tidewater change covers more files than the p-map version bump. |
| branches | [https://github.com/expressjs/express/branches](https://github.com/expressjs/express/branches) | `/tidewater/tidewater/branches` | [Reference](layout/shots-ref/branches-dce1905351040e792f97d8bba6273802f9053551866071596763170bc5331e12.jpg) · [App](layout/shots-app/branches-dce1905351040e792f97d8bba6273802f9053551866071596763170bc5331e12.jpg) | 0.56 | The 256 px rail matches. Forkyard groups branches by age and shows the SHA and Compare action. The Express reference includes activity and ahead/behind columns. |
| tags | [https://github.com/sindresorhus/p-map/tags](https://github.com/sindresorhus/p-map/tags) | `/tidewater/tidewater/tags` | [Reference](layout/shots-ref/tags-978c2f8941354cf552831bb8b5b648bb3748e83f5d0a69e3301569af01e1de93.jpg) · [App](layout/shots-app/tags-978c2f8941354cf552831bb8b5b648bb3748e83f5d0a69e3301569af01e1de93.jpg) | 0.90 | Both have a 296 px publishing rail. Forkyard shows the tag message, author, date and commit. GitHub includes source archive links. |
| releases | [https://github.com/sindresorhus/p-map/releases](https://github.com/sindresorhus/p-map/releases) | `/tidewater/tidewater/releases` | [Reference](layout/shots-ref/releases-20195541dc5dea5603773149612ec32f159351afae65c7ee53a915acd2d8b8e9.jpg) · [App](layout/shots-app/releases-20195541dc5dea5603773149612ec32f159351afae65c7ee53a915acd2d8b8e9.jpg) | 0.84 | Forkyard lists named Tidewater releases with notes and stored asset metadata. The different notes and asset lists give the release cards different heights. |
| release-detail | [https://github.com/sindresorhus/p-map/releases/tag/v7.1.1](https://github.com/sindresorhus/p-map/releases/tag/v7.1.1) | `/tidewater/tidewater/releases/tag/v0.9.0` | [Reference](layout/shots-ref/release-detail-54051ccfd7dd0d2e6d6e6da9535dd15c699a964912387fe734ee450afae54dd1.jpg) · [App](layout/shots-app/release-detail-54051ccfd7dd0d2e6d6e6da9535dd15c699a964912387fe734ee450afae54dd1.jpg) | 0.78 | The Tidewater release includes file sizes, SHA-256 digests and a downloadable publication receipt. The reference has a short release note and two source archives. |
| compare | [https://github.com/sindresorhus/p-map/compare/v7.1.0...v7.1.1](https://github.com/sindresorhus/p-map/compare/v7.1.0...v7.1.1) | `/tidewater/tidewater/compare/v0.8.0...v0.9.0` | [Reference](layout/shots-ref/compare-1241626eb8ca542931d74f9ac0f6b294e791ff041ab106789b514331e74c9830.jpg) · [App](layout/shots-app/compare-1241626eb8ca542931d74f9ac0f6b294e791ff041ab106789b514331e74c9830.jpg) | 0.61 | Forkyard centers the branch selectors, ahead/behind totals, commits and pull request form. The signed-out GitHub comparison devotes more space to the inline diff. |
| profile | [https://github.com/sindresorhus](https://github.com/sindresorhus) | `/ihalvorsen` | [Reference](layout/shots-ref/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg) · [App](layout/shots-app/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg) | 0.55 | Ingrid owns two repositories in the demo. Her overview has a synthetic avatar, repository cards and a chronological activity list. The reference includes a profile README, images and a contribution calendar. |
| profile-repositories | [https://github.com/sindresorhus?tab=repositories](https://github.com/sindresorhus?tab=repositories) | `/tomasreyes?tab=repositories` | [Reference](layout/shots-ref/profile-repositories-d972ecb50b346268a4859a0d4cae70f6d651bf1d7230a1be2dfd19a3420fb584.jpg) · [App](layout/shots-app/profile-repositories-d972ecb50b346268a4859a0d4cae70f6d651bf1d7230a1be2dfd19a3420fb584.jpg) | 0.55 | Tomás owns two repositories at capture time. Both fit beside his profile without pagination. The reference has a much longer list with language and popularity metadata. |

### Not compared

| Page or form | Comparison | Reason |
| --- | --- | --- |
| Dashboard | Not compared | The personal activity feed requires a signed-in GitHub account. |
| Notifications | Not compared | The notification inbox requires a signed-in GitHub account. |
| New release draft | Not compared | Opening the draft form requires a signed-in GitHub account with repository write access. |
| Release edit | Not compared | Editing a draft requires a signed-in GitHub account with repository write access. |
| New issue | Not compared | Creating an issue requires a signed-in GitHub account. Forkyard’s GUI supports reading and commenting on issues. |
| Profile edit | Not compared | Editing profile fields requires the profile owner’s signed-in GitHub account. |

## Workflow sequence

For the short click-through, use frames 02 to 07 for Star, reload, profile Stars, Unstar and Fork. Frames 09 to 15 continue from the README through editing, comparing and opening the upstream pull request. Both runs request a reviewer after opening the pull. The readback client verified that the CLI repository went from three stars to four and back to three.

Both columns link to actual viewport PNGs. Each record includes the route, title, viewport, action, outcome and any independent MCP readback. The capture checks for horizontal overflow and browser errors at every frame. [Run record](workflows/run.json) · [Capture script](../scripts/capture-workflows.cjs)

| Action | Desktop 1280 × 900 | Narrow 390 × 844 |
| --- | --- | --- |
| Open the access link as Tomás Reyes. | [01 entry dashboard](workflows/desktop/01-entry-dashboard.png) | [01 entry dashboard](workflows/mobile/01-entry-dashboard.png) |
| Open tidewater/tidewater-cli. | [02 fork source](workflows/desktop/02-fork-source.png) | [02 fork source](workflows/mobile/02-fork-source.png) |
| Click Star. | [03 starred](workflows/desktop/03-starred.png) | [03 starred](workflows/mobile/03-starred.png) |
| Reload the repository. | [04 star reload](workflows/desktop/04-star-reload.png) | [04 star reload](workflows/mobile/04-star-reload.png) |
| Open Your stars from the account menu. | [05 profile stars](workflows/desktop/05-profile-stars.png) | [05 profile stars](workflows/mobile/05-profile-stars.png) |
| Click Starred to remove the star. | [06 unstarred](workflows/desktop/06-unstarred.png) | [06 unstarred](workflows/mobile/06-unstarred.png) |
| Click Fork. | [07 fork created](workflows/desktop/07-fork-created.png) | [07 fork created](workflows/mobile/07-fork-created.png) |
| Return to the upstream repository and open Your fork. | [08 existing fork](workflows/desktop/08-existing-fork.png) | [08 existing fork](workflows/mobile/08-existing-fork.png) |
| Open README.md from the file list. | [09 browse file](workflows/desktop/09-browse-file.png) | [09 browse file](workflows/mobile/09-browse-file.png) |
| Edit the README, name the commit and enter docs/watch-input. | [10 edit branch](workflows/desktop/10-edit-branch.png) | [10 edit branch](workflows/mobile/10-edit-branch.png) |
| Click Commit changes. | [11 commit saved](workflows/desktop/11-commit-saved.png) | [11 commit saved](workflows/mobile/11-commit-saved.png) |
| Reload the file on docs/watch-input. | [12 commit reload](workflows/desktop/12-commit-reload.png) | [12 commit reload](workflows/mobile/12-commit-reload.png) |
| Click Compare changes. | [13 compare branches](workflows/desktop/13-compare-branches.png) | [13 compare branches](workflows/mobile/13-compare-branches.png) |
| Enter a title and description for the upstream pull request. | [14 pull form](workflows/desktop/14-pull-form.png) | [14 pull form](workflows/mobile/14-pull-form.png) |
| Click Open pull request. | [15 pull opened](workflows/desktop/15-pull-opened.png) | [15 pull opened](workflows/mobile/15-pull-opened.png) |
| Type a field note in Add a comment. | [16 pull comment form](workflows/desktop/16-pull-comment-form.png) |  |
| Click Comment. | [17 pull comment posted](workflows/desktop/17-pull-comment-posted.png) |  |
| Open Edit comment and revise the note. | [18 pull comment edit](workflows/desktop/18-pull-comment-edit.png) |  |
| Click Save comment. | [19 pull comment updated](workflows/desktop/19-pull-comment-updated.png) |  |
| Click the eyes reaction on the comment. | [20 pull reaction](workflows/desktop/20-pull-reaction.png) |  |
| Open the comment editor again and enter a station-code note. | [21 stale edit form](workflows/desktop/21-stale-edit-form.png) |  |
| Save a competing correction through the second Agent client, then click Save comment. | [22 stale edit refused](workflows/desktop/22-stale-edit-refused.png) |  |
| Reload the conversation. | [23 stale edit reload](workflows/desktop/23-stale-edit-reload.png) |  |
| Open Delete comment. | [24 pull delete confirm](workflows/desktop/24-pull-delete-confirm.png) |  |
| Confirm deletion. | [25 pull comment deleted](workflows/desktop/25-pull-comment-deleted.png) |  |
| Open Request review and choose Ravi Nair. | [26 pull review form](workflows/desktop/26-pull-review-form.png) | [16 pull review form](workflows/mobile/16-pull-review-form.png) |
| Click Request reviewer. | [27 pull review requested](workflows/desktop/27-pull-review-requested.png) | [17 pull review requested](workflows/mobile/17-pull-review-requested.png) |
| Open Close pull request and enter the reason. | [28 pull close confirm](workflows/desktop/28-pull-close-confirm.png) |  |
| Click Confirm close. | [29 pull closed](workflows/desktop/29-pull-closed.png) |  |
| Click Reopen pull request. | [30 pull reopened](workflows/desktop/30-pull-reopened.png) |  |
| Choose the same fork branch again. | [31 existing pull link](workflows/desktop/31-existing-pull-link.png) |  |
| Open the existing pull request. | [32 existing pull opened](workflows/desktop/32-existing-pull-opened.png) |  |
| Open Tidewater issues and select issue #12. | [33 issue thread](workflows/desktop/33-issue-thread.png) |  |
| Type a reply about the November watch sheet. | [34 issue comment form](workflows/desktop/34-issue-comment-form.png) |  |
| Click Comment. | [35 issue comment saved](workflows/desktop/35-issue-comment-saved.png) |  |
| Open pull request #40. | [36 pull reviewed](workflows/desktop/36-pull-reviewed.png) |  |
| Click linmei in the pull request byline. | [37 profile overview](workflows/desktop/37-profile-overview.png) |  |
| Click Follow. | [38 profile followed](workflows/desktop/38-profile-followed.png) |  |
| Click Unfollow. | [39 profile unfollowed](workflows/desktop/39-profile-unfollowed.png) |  |
| Open Your profile in the account menu. | [40 profile own](workflows/desktop/40-profile-own.png) |  |
| Open Edit profile and enter a new bio. | [41 profile edit](workflows/desktop/41-profile-edit.png) |  |
| Click Save profile. | [42 profile saved](workflows/desktop/42-profile-saved.png) |  |
| Click the notification bell. | [43 notifications inbox](workflows/desktop/43-notifications-inbox.png) |  |
| Click Unread. | [44 notifications unread](workflows/desktop/44-notifications-unread.png) |  |
| Mark the first unread notification as read. | [45 notification read](workflows/desktop/45-notification-read.png) |  |
| Open Tags in the new fork. | [46 tags empty](workflows/desktop/46-tags-empty.png) |  |
| Enter v0.2.0, the saved commit SHA and a tag message. | [47 tag form](workflows/desktop/47-tag-form.png) |  |
| Click Create tag. | [48 tag created](workflows/desktop/48-tag-created.png) |  |
| Open Releases. | [49 releases empty](workflows/desktop/49-releases-empty.png) |  |
| Open a new release draft and enter its title and notes. | [50 release draft form](workflows/desktop/50-release-draft-form.png) |  |
| Click Save draft. | [51 release draft created](workflows/desktop/51-release-draft-created.png) |  |
| Open Edit draft and type a temporary title. | [52 release cancel form](workflows/desktop/52-release-cancel-form.png) |  |
| Click Cancel. | [53 release edit canceled](workflows/desktop/53-release-edit-canceled.png) |  |
| Edit the draft title and notes. | [54 release edit form](workflows/desktop/54-release-edit-form.png) |  |
| Click Save changes. | [55 release draft updated](workflows/desktop/55-release-draft-updated.png) |  |
| Click Publish release, then download the receipt. | [56 release published](workflows/desktop/56-release-published.png) |  |
| Start a second draft named Spare watch draft. | [57 draft delete form](workflows/desktop/57-draft-delete-form.png) |  |
| Click Save draft. | [58 draft delete start](workflows/desktop/58-draft-delete-start.png) |  |
| Open Delete draft. | [59 draft delete confirm](workflows/desktop/59-draft-delete-confirm.png) |  |
| Click Confirm deletion. | [60 draft deleted](workflows/desktop/60-draft-deleted.png) |  |
| At 390 by 844, open tidewater/tidewater from the dashboard. | | [18 mobile repository](workflows/mobile/18-mobile-repository.png) |
| Open pull request #40 from the mobile pull list. | | [19 mobile pull](workflows/mobile/19-mobile-pull.png) |

## December 7 verification

| Command | Observed result |
| --- | --- |
| `npm run contracts:check` | Shared contracts and contribution declarations matched. |
| `node runtime/cli.cjs verify --app apps/forkyard --output .artifacts/forkyard.json` | 56 checks passed. Both standalone stages passed. |
| `node --test apps/forkyard/tests/business.test.cjs` | 13 passed. |
| `node --test apps/forkyard/tests/*.test.cjs` | 16 passed, including the business tests. |
| `node --test apps/forkyard/tests/public-regressions.cjs` | 10 passed. |
| `node apps/forkyard/tests/browser.cjs` | 35 checks passed, including the pending star and stale response at the repository header. |
| `node apps/forkyard/scripts/capture-workflows.cjs` | 60 desktop PNGs and 19 narrow PNGs. Both runs recorded zero console or page errors. |
| `node apps/forkyard/tests/runtime.cjs` | Three denied rows, successful replay, reset epochs 2 and 3. |
| `node apps/forkyard/tests/mail-integration.cjs` | One Mail message added. Duplicate handling, recipient denial and the halted run passed. |
| `npm test` | All 22 repository stages passed. |

The package digest and individual verifier checks are in the [verification report](../../../docs/forkyard-v1-verification.json). The new paired GitHub shots and video are pending reviewer capture.

## December 21 follow-up: no-change compare view and data evidence

### Compare view with no new commits

In `tomasreyes/tidewater`, comparing base `old/fix` against `main` (0 commits ahead, 1 behind) previously still displayed the **Open pull request** form. The compare view now hides the form and displays "No changes to propose: A pull request requires new commits ahead of the base branch." Server-side `forkyard.pulls.open` also refuses equal or behind heads with `no_diff` and leaves the pull request list unchanged, while comparisons with a new commit ahead of base still open a pull request.

| Step | Capture |
| --- | --- |
| Before: `old/fix...main` (0 ahead, 1 behind) still showed Open pull request | [before no new commits](workflows/compare-no-change/before-no-new-commits.png) |
| After: `old/fix...main` hides Open pull request and explains why | [after no new commits](workflows/compare-no-change/after-no-new-commits.png) |
| After: `main...old/fix` (1 ahead) still offers Open pull request | [after with new commit](workflows/compare-no-change/after-with-new-commit.png) |

### Data evidence (#531 / #633 checker)

All five package and task-data seeds in `contribution/dataset.json` contain private-only synthetic records matching the approved proposal (`Data and image collection: N/A`). Checked with `skills/env/skills/env-real-data/scripts/check_real_data.py` from upstream `main` (`a5d737b532bbe3713d831ac755a0a163953011ff`, last `env-real-data` commit `bee10649a9adefc1de29aff8569aa24dfd859f14` from PR #633): PASS across all 13 record kinds (635 synthetic records, 0 leak scan hits).

- Manifest: [real-data.json](data/real-data.json)
- Labels: [labels.json](data/labels.json)
- Report: [real-data-report.html](data/real-data-report.html) · [real-data-report.md](data/real-data-report.md) · [real-data-check.json](data/real-data-check.json)
