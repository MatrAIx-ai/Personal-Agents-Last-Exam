# Forkyard GUI evidence

The approved proposal had a read-only renderer. This revision adds the interactive GUI at reviewer request. The captured workflows follow Tomás Reyes (`tomasreyes`, account `fy-tomasreyes`) in the synthetic `gui-demo` seed, run `forkyard-gui`, under the sandbox policy. Browser writes and independent Agent reads share that run. The seed clock starts at `2026-11-18T09:00:00-08:00`.

App commit: 68494256 (GUI and capture script). The layout pairs were measured at a4995c2, before the page-title change.

The Host is the repository’s `runtime/web/server.cjs`, runtime 1.6.0 with Core API 1.2.0. The App is Forkyard 1.0.0. The workflow browser was Google Chrome 156.0.8078.47 at 1280x900 on desktop and 390x844 on mobile.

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
npm run test:forkyard:browser
```

## Layout comparison

The signed-out GitHub reference was captured live on Dec 3, 2026 at 1280x900. The reference repository is sindresorhus/p-map. The branches page uses expressjs/express because p-map has one branch. Forkyard keeps its signed-in header and omits repository tabs such as Actions and Insights for which it has no data. The score averages 0.77 over 16 pairs, above the 0.50 pass mark. The measurements precede the document-title change. [Capture commands](layout/README.md) · [Side-by-side report](layout/report/index.html) · [Score output](layout/layout-compare.txt) · [Reference facts](layout/reference.json) · [App facts](layout/candidate.json)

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

Each row links to a viewport capture after the named action. The run record includes the starting state, route, document title, viewport, observed outcome and console errors for each step. After each browser write, a second Agent MCP client reads the affected record. Its tool arguments, version and returned fields are in the same entry. Form-only and navigation steps generally have no readback. [Run record](workflows/run.json) · [Reproducible interactions and assertions](../scripts/capture-workflows.cjs)

| Screenshot | Action | Visible outcome |
| --- | --- | --- |
| [01-entry-dashboard.png](workflows/01-entry-dashboard.png) | Open the access link as Tomás Reyes. | The dashboard shows recent activity and repository links. |
| [02-fork-source.png](workflows/02-fork-source.png) | Open tidewater/tidewater-cli. | The upstream file list offers Fork. |
| [03-fork-created.png](workflows/03-fork-created.png) | Click Fork. | The new tomasreyes/tidewater-cli repository shows the copied files. |
| [04-fork-conflict.png](workflows/04-fork-conflict.png) | Return to the upstream repository and click Fork again. | Fork tomasreyes/tidewater-cli already exists. |
| [05-browse-file.png](workflows/05-browse-file.png) | Open README.md from the file list. | The source view shows the CLI instructions and Edit file. |
| [06-edit-branch.png](workflows/06-edit-branch.png) | Edit the README, name the commit and enter docs/watch-input. | The editor holds the change and its destination branch. |
| [07-commit-saved.png](workflows/07-commit-saved.png) | Click Commit changes. | The fork shows the new README line and a Compare changes link. |
| [08-commit-reload.png](workflows/08-commit-reload.png) | Reload the file on docs/watch-input. | The saved line remains on the same branch and route. |
| [09-compare-branches.png](workflows/09-compare-branches.png) | Click Compare changes. | The fork branch is one commit ahead of upstream main. |
| [10-pull-form.png](workflows/10-pull-form.png) | Enter a title and description for the upstream pull request. | The completed form is ready to open. |
| [11-pull-opened.png](workflows/11-pull-opened.png) | Click Open pull request. | The upstream conversation shows an open pull from the fork. |
| [12-pull-comment-form.png](workflows/12-pull-comment-form.png) | Type a field note in Add a comment. | The note is ready to post. |
| [13-pull-comment-posted.png](workflows/13-pull-comment-posted.png) | Click Comment. | The conversation displays the field note. |
| [14-pull-comment-edit.png](workflows/14-pull-comment-edit.png) | Open Edit comment and revise the note. | The editor shows the two-reading correction. |
| [15-pull-comment-updated.png](workflows/15-pull-comment-updated.png) | Click Save comment. | The comment now mentions both readings. |
| [16-pull-reaction.png](workflows/16-pull-reaction.png) | Click the eyes reaction on the comment. | The selected reaction shows a count of one. |
| [17-stale-edit-form.png](workflows/17-stale-edit-form.png) | Open the comment editor again and enter a station-code note. | The new text is pending in the browser. |
| [18-stale-edit-refused.png](workflows/18-stale-edit-refused.png) | Save a competing correction through the second Agent client, then click Save comment. | The browser keeps the unsaved text and reports “The observed version is stale; read the current state before retrying.” |
| [19-stale-edit-reload.png](workflows/19-stale-edit-reload.png) | Reload the conversation. | The independent correction appears in the comment. |
| [20-pull-delete-confirm.png](workflows/20-pull-delete-confirm.png) | Open Delete comment. | Confirm deletion is visible beside the saved comment. |
| [21-pull-comment-deleted.png](workflows/21-pull-comment-deleted.png) | Confirm deletion. | A deletion entry replaces the comment. |
| [22-pull-review-form.png](workflows/22-pull-review-form.png) | Open Request review and choose Ravi Nair. | The reviewer selector shows Ravi Nair. |
| [23-pull-review-requested.png](workflows/23-pull-review-requested.png) | Click Request reviewer. | Ravi appears in the reviewer list. |
| [24-pull-close-confirm.png](workflows/24-pull-close-confirm.png) | Open Close pull request and enter the reason. | The closing note and Confirm close are visible. |
| [25-pull-closed.png](workflows/25-pull-closed.png) | Click Confirm close. | The pull is closed and offers Reopen pull request. |
| [26-pull-reopened.png](workflows/26-pull-reopened.png) | Click Reopen pull request. | The pull is open for review again. |
| [27-duplicate-pull-form.png](workflows/27-duplicate-pull-form.png) | Choose the same fork branch in New pull request and enter its title. | The compare form targets the branch of the open pull. |
| [28-duplicate-pull-refused.png](workflows/28-duplicate-pull-refused.png) | Click Open pull request again. | tomasreyes/tidewater-cli:docs/watch-input already has pull request #1. |
| [29-issue-thread.png](workflows/29-issue-thread.png) | Open Tidewater issues and select issue #12. | The discussion asks how to show both calendar dates. |
| [30-issue-comment-form.png](workflows/30-issue-comment-form.png) | Type a reply about the November watch sheet. | The reply is ready to post under the discussion. |
| [31-issue-comment-saved.png](workflows/31-issue-comment-saved.png) | Click Comment. | The watch-sheet reply is visible in issue #12. |
| [32-pull-reviewed.png](workflows/32-pull-reviewed.png) | Open pull request #40. | The Conversation count includes the review shown on this pull request. |
| [33-profile-overview.png](workflows/33-profile-overview.png) | Click linmei in the pull request byline. | Mei Lin’s profile offers Follow. |
| [34-profile-followed.png](workflows/34-profile-followed.png) | Click Follow. | The profile offers Unfollow and shows the updated follower count. |
| [35-profile-unfollowed.png](workflows/35-profile-unfollowed.png) | Click Unfollow. | The profile offers Follow again. |
| [36-profile-own.png](workflows/36-profile-own.png) | Open Your profile in the account menu. | Tomás can edit his own profile. |
| [37-profile-edit.png](workflows/37-profile-edit.png) | Open Edit profile and enter a new bio. | The profile form shows the updated bio. |
| [38-profile-saved.png](workflows/38-profile-saved.png) | Click Save profile. | The saved bio appears below the account handle. |
| [39-notifications-inbox.png](workflows/39-notifications-inbox.png) | Click the notification bell. | The inbox shows the All and Unread filters. |
| [40-notifications-unread.png](workflows/40-notifications-unread.png) | Click Unread. | The unread list includes “The Puerto Williams fixture landed on main.” |
| [41-notification-read.png](workflows/41-notification-read.png) | Mark the first unread notification as read. | The notification leaves the unread list and the count drops by one. |
| [42-tags-empty.png](workflows/42-tags-empty.png) | Open Tags in the new fork. | The repository has no tags and offers to create its first one. |
| [43-tag-form.png](workflows/43-tag-form.png) | Enter v0.2.0, the saved commit SHA and a tag message. | The tag form points to the README commit. |
| [44-tag-created.png](workflows/44-tag-created.png) | Click Create tag. | The tag list shows v0.2.0 and its target commit. |
| [45-releases-empty.png](workflows/45-releases-empty.png) | Open Releases. | The new fork has no releases. |
| [46-release-draft-form.png](workflows/46-release-draft-form.png) | Open a new release draft and enter its title and notes. | The draft form uses v0.2.0. |
| [47-release-draft-created.png](workflows/47-release-draft-created.png) | Click Save draft. | The preview is labeled Draft and offers Edit draft. |
| [48-release-cancel-form.png](workflows/48-release-cancel-form.png) | Open Edit draft and type a temporary title. | The editor offers Cancel before saving. |
| [49-release-edit-canceled.png](workflows/49-release-edit-canceled.png) | Click Cancel. | The releases list still shows Watch input preview. |
| [50-release-edit-form.png](workflows/50-release-edit-form.png) | Edit the draft title and notes. | The form contains the final guide title and release notes. |
| [51-release-draft-updated.png](workflows/51-release-draft-updated.png) | Click Save changes. | The draft shows the revised notes and offers Publish release. |
| [52-release-published.png](workflows/52-release-published.png) | Click Publish release, then download the receipt. | The published release displays its dated receipt. Its download matches the MCP receipt. |
| [53-draft-delete-form.png](workflows/53-draft-delete-form.png) | Start a second draft named Spare watch draft. | The temporary draft is ready to save. |
| [54-draft-delete-start.png](workflows/54-draft-delete-start.png) | Click Save draft. | The temporary draft offers Delete draft. |
| [55-draft-delete-confirm.png](workflows/55-draft-delete-confirm.png) | Open Delete draft. | Confirm deletion appears on Spare watch draft. |
| [56-draft-deleted.png](workflows/56-draft-deleted.png) | Click Confirm deletion. | The releases list contains only the published Watch input guide. |
| [57-mobile-repository.png](workflows/57-mobile-repository.png) | At 390 by 844, open tidewater/tidewater from the dashboard. | The repository header and file rows fit the mobile viewport. |
| [58-mobile-pull.png](workflows/58-mobile-pull.png) | Open pull request #40 from the mobile pull list. | The title, Conversation tab and discussion fit the mobile viewport. |

## Checks

The checks ran from the repository root with `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome`.

| Command | Observed result |
| --- | --- |
| `node runtime/cli.cjs verify --app apps/forkyard` | Passed all 55 verifier checks. |
| `npm run test:forkyard:browser` | Passed all 32 browser checks, including console and uncaught-error checks for each session. |
| `node --test apps/forkyard/tests/*.test.cjs` | 14 passed, 0 failed. |
| `node apps/forkyard/tests/runtime.cjs` | Passed stale-version, denial, replay and reset checks. The run recorded three denied rows and reset epochs 2 and 3. |
| `node apps/forkyard/tests/mail-integration.cjs` | Passed. Mail gained one message. The run confirmed duplicate handling, recipient denial and a halted run. |
| `npm run test:web` | 5 Host tests passed, 0 failed. |
