# Forkyard GUI evidence

The approved proposal had a read-only renderer. This revision adds the interactive GUI at reviewer request. The captured workflows follow Tomás Reyes (`tomasreyes`, account `fy-tomasreyes`) in the synthetic `gui-demo` seed, run `forkyard-gui`, under the sandbox policy. Browser writes and independent Agent reads share that run. The seed clock starts at `2026-11-18T09:00:00-08:00`.

The current layout comparison and click-through use the GUI at commit `4f5d3e88cde0d088dd794636459f10b360102b1b`, captured on December 29, 2026 with Forkyard 1.0.0, Host runtime 1.6.0, Core API 1.2.0 and Google Chrome 157.0.8103.78. Each viewport starts with its own copy of the seed. The longer [workflow sequence](#workflow-sequence) further down was captured on December 7, 2026 at commit `87596a83` with Chrome 156.0.8078.47.

## Sources

- GitHub pages are a visual reference only. The current comparison uses the public mitt repository. Tidewater files, accounts, reviews and writes are synthetic and stay in the local Host. [Reference repository](https://github.com/developit/mitt) · [mitt MIT license](https://github.com/developit/mitt/blob/main/LICENSE) · [Record kinds](data/record-kinds.md)
- The repository, file, folder, star, fork, branch, commit, code, issue, pull and discussion glyphs use GitHub’s Primer Octicons 19.18.0 under MIT. The SVG paths ship with the App. [Octicons package](https://www.npmjs.com/package/@primer/octicons/v/19.18.0) · [Bundled copyright and license](../gui/OCTICONS-LICENSE.txt)
- The Forkyard mark and remaining interface icons are local artwork under the App’s MIT license. Avatars are geometric patterns generated in the browser from synthetic account IDs. [Mark](../gui/public/mark.svg) · [Icon and avatar source](../gui/src/icons.js) · [App license declaration](../app.json)

## Reproduce the run

From the repository root, install the pinned dependencies with `npm ci` and set the Chrome executable for the browser commands.

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
node apps/forkyard/scripts/serve-demo.cjs --seed gui-demo --port 8080
```

Open the access URL printed by the launcher. In another terminal, run a capture below. Each starts a separate Host with fresh state, uses the GUI controls and reads back the affected records. `capture-final-pass.cjs` writes to `evidence/final-pass/` and `capture-workflows.cjs` writes to `evidence/workflows/`. The browser suite uses its own fresh runs and writes its screenshots to `.artifacts/forkyard/` at the repository root. [Launcher](../scripts/serve-demo.cjs) · [Workflow capture](../scripts/capture-workflows.cjs) · [Browser suite](../tests/browser.cjs)

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome
node apps/forkyard/scripts/capture-final-pass.cjs
node apps/forkyard/scripts/capture-workflows.cjs
node apps/forkyard/tests/browser.cjs
```

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Search and repository navigation | Added GUI scope, Forkyard 1.0.0 | [desktop 0.75 -> pass](layout/desktop/report/index.html) · [mobile 0.79 -> pass](layout/mobile/report/index.html) | [Steps 1 to 7](#final-click-through) | [Browser suite](../tests/browser.cjs) | N/A | N/A | Passed |
| Star and unstar | Added GUI scope | N/A: starring needs a GitHub sign-in. The Stars list is compared. | [Steps 8 to 10](#final-click-through) | [Business tests](../tests/business.test.cjs) | N/A | N/A | Passed |
| Compare states and pull request creation | Approved tools, added GUI | [desktop 0.75 -> pass](layout/desktop/report/index.html) · [mobile 0.79 -> pass](layout/mobile/report/index.html) | [Steps 11 to 14 and 22 to 23](#final-click-through) | [Business tests](../tests/business.test.cjs) | N/A | N/A | Passed |
| Comments, reactions, confirmations, follow | Approved tools, added GUI | N/A for the writes, which need a GitHub sign-in. Threads are compared. | [Steps 15 to 21](#final-click-through) | [MCP regressions](../tests/public-regressions.cjs) | N/A | N/A | Passed |
| Closure notice to Mail | Optional, Mail 1.3.0 | N/A: no GUI | N/A | [Mail tests](../tests/mail-integration.cjs) | [Mail run](../contribution/mail-run.json) | N/A | Passed |
| Dataset | Approved synthetic scope | N/A | N/A | [Verification notes](../contribution/verification.md) | N/A | [Coverage](../contribution/coverage.md) · [Data report](data/real-data-report.html) | Passed |

## Layout comparison

`pale-env:gui-layout-compare` against live signed-out GitHub on December 29, 2026. Desktop averages **0.75** and mobile **0.79**, with all 20 pairs scored at each size. [Capture details and commands](layout/README.md) · [desktop 0.75 -> pass](layout/desktop/report/index.html) · [mobile 0.79 -> pass](layout/mobile/report/index.html)

Forkyard keeps its signed-in header and leaves out tabs such as Actions and Insights, which have no data here. The comparator notes that some pages resemble another reference page more closely. The screenshots for each pair show the same kind of page in the same state.

| Pair | State | GitHub path | App route | Desktop | Mobile | Desktop shots | Mobile shots | Differences kept |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| repo-code | Repository home | [/developit/mitt](https://github.com/developit/mitt) | `/tidewater/tidewater` | 0.64 | 0.39 | [GitHub](layout/desktop/shots-ref/repo-code-ad419d0de87cc55649e1a93a08267dbbb1e2c7f949174208202133dbc39e84aa.jpg) · [App](layout/desktop/shots-app/repo-code-ad419d0de87cc55649e1a93a08267dbbb1e2c7f949174208202133dbc39e84aa.jpg) | [GitHub](layout/mobile/shots-ref/repo-code-ad419d0de87cc55649e1a93a08267dbbb1e2c7f949174208202133dbc39e84aa.jpg) · [App](layout/mobile/shots-app/repo-code-ad419d0de87cc55649e1a93a08267dbbb1e2c7f949174208202133dbc39e84aa.jpg) | File rows match (40 px against 41 px, three cells). GitHub's sidebar has more sections, which the comparator counts as cards, and its README has badge images. On narrow screens Forkyard shows the description above the files and keeps releases, tags and contributors below. Its two-line file rows count as cards. |
| file-view | Source file on the default branch | [/developit/mitt/blob/main/src/index.ts](https://github.com/developit/mitt/blob/main/src/index.ts) | `/tidewater/tidewater/blob/main/src/parse_tz.js` | 0.84 | 0.86 | [GitHub](layout/desktop/shots-ref/file-view-a2cfbba5784c5c16299eee9af7864f524d1342b2ba0e31c9a48265aed459c1d2.jpg) · [App](layout/desktop/shots-app/file-view-a2cfbba5784c5c16299eee9af7864f524d1342b2ba0e31c9a48265aed459c1d2.jpg) | [GitHub](layout/mobile/shots-ref/file-view-a2cfbba5784c5c16299eee9af7864f524d1342b2ba0e31c9a48265aed459c1d2.jpg) · [App](layout/mobile/shots-app/file-view-a2cfbba5784c5c16299eee9af7864f524d1342b2ba0e31c9a48265aed459c1d2.jpg) | Both have a file tree of about 320 px. The Tidewater file is shorter than the reference file. |
| issues-list | Open issues | [/developit/mitt/issues?q=is%3Aissue+is%3Aopen](https://github.com/developit/mitt/issues?q=is%3Aissue+is%3Aopen) | `/tidewater/tidewater/issues?state=open` | 0.91 | 0.88 | [GitHub](layout/desktop/shots-ref/issues-list-1692d854c3bd1662dbe498b85d72187b786620bf66f04cbc621b2793b4457624.jpg) · [App](layout/desktop/shots-app/issues-list-1692d854c3bd1662dbe498b85d72187b786620bf66f04cbc621b2793b4457624.jpg) | [GitHub](layout/mobile/shots-ref/issues-list-1692d854c3bd1662dbe498b85d72187b786620bf66f04cbc621b2793b4457624.jpg) · [App](layout/mobile/shots-app/issues-list-1692d854c3bd1662dbe498b85d72187b786620bf66f04cbc621b2793b4457624.jpg) | Both have a 256 px rail. Forkyard filters by author, state and mentions. |
| issue-thread | Open issue with comments | [/developit/mitt/issues/210](https://github.com/developit/mitt/issues/210) | `/tidewater/tidewater/issues/12` | 0.98 | 0.86 | [GitHub](layout/desktop/shots-ref/issue-thread-344453f2fd7c0d066279fe8ab6a1fc0add2fc9c99a3861aa86d82a761ae314a1.jpg) · [App](layout/desktop/shots-app/issue-thread-344453f2fd7c0d066279fe8ab6a1fc0add2fc9c99a3861aa86d82a761ae314a1.jpg) | [GitHub](layout/mobile/shots-ref/issue-thread-344453f2fd7c0d066279fe8ab6a1fc0add2fc9c99a3861aa86d82a761ae314a1.jpg) · [App](layout/mobile/shots-app/issue-thread-344453f2fd7c0d066279fe8ab6a1fc0add2fc9c99a3861aa86d82a761ae314a1.jpg) | The signed-in thread has reaction buttons and a reply form. GitHub shows more sidebar metadata. |
| pulls-list | Open pull requests | [/developit/mitt/pulls?q=is%3Apr+is%3Aopen](https://github.com/developit/mitt/pulls?q=is%3Apr+is%3Aopen) | `/tidewater/tidewater/pulls?state=open` | 0.82 | 0.89 | [GitHub](layout/desktop/shots-ref/pulls-list-7183cc3afb6bb706d5bce73220d22895f9ab31c34f76315ff589020373ffcfa4.jpg) · [App](layout/desktop/shots-app/pulls-list-7183cc3afb6bb706d5bce73220d22895f9ab31c34f76315ff589020373ffcfa4.jpg) | [GitHub](layout/mobile/shots-ref/pulls-list-7183cc3afb6bb706d5bce73220d22895f9ab31c34f76315ff589020373ffcfa4.jpg) · [App](layout/mobile/shots-app/pulls-list-7183cc3afb6bb706d5bce73220d22895f9ab31c34f76315ff589020373ffcfa4.jpg) | The demo has three open pull requests against fourteen on GitHub. GitHub's header measures taller on this page. |
| pull-conversation | Open pull request from a fork | [/developit/mitt/pull/214](https://github.com/developit/mitt/pull/214) | `/tidewater/tidewater/pull/43` | 0.76 | 0.87 | [GitHub](layout/desktop/shots-ref/pull-conversation-695266475fece5e06271d11d2d4de22fb8ef3bee4831148769ef0d9260545d35.jpg) · [App](layout/desktop/shots-app/pull-conversation-695266475fece5e06271d11d2d4de22fb8ef3bee4831148769ef0d9260545d35.jpg) | [GitHub](layout/mobile/shots-ref/pull-conversation-695266475fece5e06271d11d2d4de22fb8ef3bee4831148769ef0d9260545d35.jpg) · [App](layout/mobile/shots-app/pull-conversation-695266475fece5e06271d11d2d4de22fb8ef3bee4831148769ef0d9260545d35.jpg) | Columns match. On desktop the comparator reads GitHub's list lines (25 px) and Forkyard's comment cards (183 px) as rows. Check results sit in the status box. |
| pull-closed | Closed, unmerged pull request | [/developit/mitt/pull/225](https://github.com/developit/mitt/pull/225) | `/tidewater/tidewater/pull/21` | 0.78 | 0.92 | [GitHub](layout/desktop/shots-ref/pull-closed-54f8258fd9f0c20edfe433a5d875c3cea3deb35c0e0467eebc426253693ebe2c.jpg) · [App](layout/desktop/shots-app/pull-closed-54f8258fd9f0c20edfe433a5d875c3cea3deb35c0e0467eebc426253693ebe2c.jpg) | [GitHub](layout/mobile/shots-ref/pull-closed-54f8258fd9f0c20edfe433a5d875c3cea3deb35c0e0467eebc426253693ebe2c.jpg) · [App](layout/mobile/shots-app/pull-closed-54f8258fd9f0c20edfe433a5d875c3cea3deb35c0e0467eebc426253693ebe2c.jpg) | Same layout as the open thread. Forkyard offers Reopen to the author. |
| pull-files | Files changed on the same open pull request | [/developit/mitt/pull/214/files](https://github.com/developit/mitt/pull/214/files) | `/tidewater/tidewater/pull/43/files` | 0.52 | 0.93 | [GitHub](layout/desktop/shots-ref/pull-files-250daab664b46f0d9492e06e61c86506fc03af3996ade484396dd445073ce629.jpg) · [App](layout/desktop/shots-app/pull-files-250daab664b46f0d9492e06e61c86506fc03af3996ade484396dd445073ce629.jpg) | [GitHub](layout/mobile/shots-ref/pull-files-250daab664b46f0d9492e06e61c86506fc03af3996ade484396dd445073ce629.jpg) · [App](layout/mobile/shots-app/pull-files-250daab664b46f0d9492e06e61c86506fc03af3996ade484396dd445073ce629.jpg) | Forkyard keeps the file tree beside the diff, which the comparator reads as two columns. GitHub hides its tree for this one-file change. |
| commit-history | Commit history of the default branch | [/developit/mitt/commits/main](https://github.com/developit/mitt/commits/main) | `/tidewater/tidewater/commits/main` | 0.87 | 0.92 | [GitHub](layout/desktop/shots-ref/commit-history-877915b18d268501ebc3ffb89a13eaa436da4f69e7245c22b22bb80b3a6072d9.jpg) · [App](layout/desktop/shots-app/commit-history-877915b18d268501ebc3ffb89a13eaa436da4f69e7245c22b22bb80b3a6072d9.jpg) | [GitHub](layout/mobile/shots-ref/commit-history-877915b18d268501ebc3ffb89a13eaa436da4f69e7245c22b22bb80b3a6072d9.jpg) · [App](layout/mobile/shots-app/commit-history-877915b18d268501ebc3ffb89a13eaa436da4f69e7245c22b22bb80b3a6072d9.jpg) | Forkyard lists subject, author, date and short SHA in one list. GitHub groups commits by date. |
| commit-detail | One commit | [/developit/mitt/commit/b240473b5707857ba2c6a8e6d707c28d1e39da49](https://github.com/developit/mitt/commit/b240473b5707857ba2c6a8e6d707c28d1e39da49) | `/tidewater/tidewater/commit/78a86274e0bc6265d688e9d01ba0add74366548b` | 0.99 | 0.86 | [GitHub](layout/desktop/shots-ref/commit-detail-41848de62cb29a5e0b91a39f2f5f9adb933a8a4bb420ee7cfd1e03518a3b06b0.jpg) · [App](layout/desktop/shots-app/commit-detail-41848de62cb29a5e0b91a39f2f5f9adb933a8a4bb420ee7cfd1e03518a3b06b0.jpg) | [GitHub](layout/mobile/shots-ref/commit-detail-41848de62cb29a5e0b91a39f2f5f9adb933a8a4bb420ee7cfd1e03518a3b06b0.jpg) · [App](layout/mobile/shots-app/commit-detail-41848de62cb29a5e0b91a39f2f5f9adb933a8a4bb420ee7cfd1e03518a3b06b0.jpg) | Both have three-cell diff rows. Forkyard adds a Checks section. |
| branches | All branches | [/expressjs/express/branches/all](https://github.com/expressjs/express/branches/all) | `/tidewater/tidewater/branches?view=all` | 0.55 | 0.39 | [GitHub](layout/desktop/shots-ref/branches-dce1905351040e792f97d8bba6273802f9053551866071596763170bc5331e12.jpg) · [App](layout/desktop/shots-app/branches-dce1905351040e792f97d8bba6273802f9053551866071596763170bc5331e12.jpg) | [GitHub](layout/mobile/shots-ref/branches-dce1905351040e792f97d8bba6273802f9053551866071596763170bc5331e12.jpg) · [App](layout/mobile/shots-app/branches-dce1905351040e792f97d8bba6273802f9053551866071596763170bc5331e12.jpg) | The 256 px rail and content width match. GitHub's table rows are not detected as a list, so Forkyard's rows count against it. GitHub also shows check and ahead/behind columns. |
| tags | Tag list | [/developit/mitt/tags](https://github.com/developit/mitt/tags) | `/tidewater/tidewater/tags` | 0.91 | 0.93 | [GitHub](layout/desktop/shots-ref/tags-978c2f8941354cf552831bb8b5b648bb3748e83f5d0a69e3301569af01e1de93.jpg) · [App](layout/desktop/shots-app/tags-978c2f8941354cf552831bb8b5b648bb3748e83f5d0a69e3301569af01e1de93.jpg) | [GitHub](layout/mobile/shots-ref/tags-978c2f8941354cf552831bb8b5b648bb3748e83f5d0a69e3301569af01e1de93.jpg) · [App](layout/mobile/shots-app/tags-978c2f8941354cf552831bb8b5b648bb3748e83f5d0a69e3301569af01e1de93.jpg) | Both have a 296 px rail. Forkyard shows the tag message, author, date and commit. |
| releases | Release list | [/developit/mitt/releases](https://github.com/developit/mitt/releases) | `/tidewater/tidewater/releases` | 0.86 | 0.88 | [GitHub](layout/desktop/shots-ref/releases-20195541dc5dea5603773149612ec32f159351afae65c7ee53a915acd2d8b8e9.jpg) · [App](layout/desktop/shots-app/releases-20195541dc5dea5603773149612ec32f159351afae65c7ee53a915acd2d8b8e9.jpg) | [GitHub](layout/mobile/shots-ref/releases-20195541dc5dea5603773149612ec32f159351afae65c7ee53a915acd2d8b8e9.jpg) · [App](layout/mobile/shots-app/releases-20195541dc5dea5603773149612ec32f159351afae65c7ee53a915acd2d8b8e9.jpg) | Release cards differ in height with their notes and asset lists. |
| release-detail | Latest published release | [/developit/mitt/releases/tag/3.0.1](https://github.com/developit/mitt/releases/tag/3.0.1) | `/tidewater/tidewater/releases/tag/v0.9.0` | 0.85 | 0.90 | [GitHub](layout/desktop/shots-ref/release-detail-54051ccfd7dd0d2e6d6e6da9535dd15c699a964912387fe734ee450afae54dd1.jpg) · [App](layout/desktop/shots-app/release-detail-54051ccfd7dd0d2e6d6e6da9535dd15c699a964912387fe734ee450afae54dd1.jpg) | [GitHub](layout/mobile/shots-ref/release-detail-54051ccfd7dd0d2e6d6e6da9535dd15c699a964912387fe734ee450afae54dd1.jpg) · [App](layout/mobile/shots-app/release-detail-54051ccfd7dd0d2e6d6e6da9535dd15c699a964912387fe734ee450afae54dd1.jpg) | The Tidewater release lists file sizes, digests and a publication receipt. |
| compare | Comparison with commits ahead | [/developit/mitt/compare/3.0.0...3.0.1](https://github.com/developit/mitt/compare/3.0.0...3.0.1) | `/tidewater/tidewater/compare/v0.8.0...v0.9.0` | 0.82 | 0.94 | [GitHub](layout/desktop/shots-ref/compare-1241626eb8ca542931d74f9ac0f6b294e791ff041ab106789b514331e74c9830.jpg) · [App](layout/desktop/shots-app/compare-1241626eb8ca542931d74f9ac0f6b294e791ff041ab106789b514331e74c9830.jpg) | [GitHub](layout/mobile/shots-ref/compare-1241626eb8ca542931d74f9ac0f6b294e791ff041ab106789b514331e74c9830.jpg) · [App](layout/mobile/shots-app/compare-1241626eb8ca542931d74f9ac0f6b294e791ff041ab106789b514331e74c9830.jpg) | Forkyard centers the selectors and shows the pull request form to the signed-in user. GitHub shows an inline diff. |
| compare-no-change | Reversed comparison with nothing ahead | [/developit/mitt/compare/3.0.1...3.0.0](https://github.com/developit/mitt/compare/3.0.1...3.0.0) | `/tidewater/tidewater/compare/v0.9.0...v0.8.0` | 0.69 | 0.90 | [GitHub](layout/desktop/shots-ref/compare-no-change-95db8361198a4345ced6770e4c45790db9e309df54f003d1b9a9d9766db39a98.jpg) · [App](layout/desktop/shots-app/compare-no-change-95db8361198a4345ced6770e4c45790db9e309df54f003d1b9a9d9766db39a98.jpg) | [GitHub](layout/mobile/shots-ref/compare-no-change-95db8361198a4345ced6770e4c45790db9e309df54f003d1b9a9d9766db39a98.jpg) · [App](layout/mobile/shots-app/compare-no-change-95db8361198a4345ced6770e4c45790db9e309df54f003d1b9a9d9766db39a98.jpg) | Both explain that there is nothing to compare. Forkyard's centered column starts further right on desktop. |
| profile | Another person's profile | [/developit](https://github.com/developit) | `/ihalvorsen` | 0.53 | 0.82 | [GitHub](layout/desktop/shots-ref/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg) · [App](layout/desktop/shots-app/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg) | [GitHub](layout/mobile/shots-ref/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg) · [App](layout/mobile/shots-app/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg) | Columns match. Ingrid owns two repositories, and the comparator needs three cards to detect a grid. GitHub adds a contribution calendar and achievements. |
| profile-repositories | Another person's repositories | [/developit?tab=repositories](https://github.com/developit?tab=repositories) | `/ihalvorsen?tab=repositories` | 0.56 | 0.46 | [GitHub](layout/desktop/shots-ref/profile-repositories-d972ecb50b346268a4859a0d4cae70f6d651bf1d7230a1be2dfd19a3420fb584.jpg) · [App](layout/desktop/shots-app/profile-repositories-d972ecb50b346268a4859a0d4cae70f6d651bf1d7230a1be2dfd19a3420fb584.jpg) | [GitHub](layout/mobile/shots-ref/profile-repositories-d972ecb50b346268a4859a0d4cae70f6d651bf1d7230a1be2dfd19a3420fb584.jpg) · [App](layout/mobile/shots-app/profile-repositories-d972ecb50b346268a4859a0d4cae70f6d651bf1d7230a1be2dfd19a3420fb584.jpg) | Columns match. Two repositories are below the three-row minimum the comparator uses for a list. |
| profile-stars | Another person's starred repositories | [/developit?tab=stars](https://github.com/developit?tab=stars) | `/linmei?tab=stars` | 0.61 | 0.49 | [GitHub](layout/desktop/shots-ref/profile-stars-b3b6a8ced00edec6316e395f96532d4f99e90107222912db8e1f69869e1cfedb.jpg) · [App](layout/desktop/shots-app/profile-stars-b3b6a8ced00edec6316e395f96532d4f99e90107222912db8e1f69869e1cfedb.jpg) | [GitHub](layout/mobile/shots-ref/profile-stars-b3b6a8ced00edec6316e395f96532d4f99e90107222912db8e1f69869e1cfedb.jpg) · [App](layout/mobile/shots-app/profile-stars-b3b6a8ced00edec6316e395f96532d4f99e90107222912db8e1f69869e1cfedb.jpg) | Columns match. Mei Lin starred two repositories, below the same three-row minimum. |
| search | Repository search results | [/search?q=mitt&type=repositories](https://github.com/search?q=mitt&type=repositories) | `/search?q=tidewater&type=repositories` | 0.58 | 0.80 | [GitHub](layout/desktop/shots-ref/search-2419329067823cab5b4e5ac5dd18a6abf1f57f45e753f5fc934292f3085a3717.jpg) · [App](layout/desktop/shots-app/search-2419329067823cab5b4e5ac5dd18a6abf1f57f45e753f5fc934292f3085a3717.jpg) | [GitHub](layout/mobile/shots-ref/search-2419329067823cab5b4e5ac5dd18a6abf1f57f45e753f5fc934292f3085a3717.jpg) · [App](layout/mobile/shots-app/search-2419329067823cab5b4e5ac5dd18a6abf1f57f45e753f5fc934292f3085a3717.jpg) | Both have a filter rail. GitHub adds a sponsor column and more filters, which narrows its results. |

### Not compared

| Page or form | Comparison | Reason |
| --- | --- | --- |
| Star, Fork, comment and pull request form | N/A | These actions require a signed-in GitHub account. The click-through covers them in Forkyard. |
| Dashboard | N/A | The personal activity feed requires a signed-in GitHub account. |
| Notifications | N/A | The notification inbox requires a signed-in GitHub account. |
| New release draft | N/A | Opening the draft form requires a signed-in GitHub account with repository write access. |
| Release edit | N/A | Editing a draft requires a signed-in GitHub account with repository write access. |
| New issue | N/A | Creating an issue requires a signed-in GitHub account. Forkyard’s GUI supports reading and commenting on issues. |
| Profile edit | N/A | Editing profile fields requires the profile owner’s signed-in GitHub account. |

## Final click-through

The same 23 steps ran at 1280 × 900 and 390 × 844 on commit `4f5d3e88cde0d088dd794636459f10b360102b1b`. Steps 1 to 21 use `gui-demo`. Steps 22 and 23 repeat the earlier no-change regression on the `minimal` seed. Each write is checked after a reload and through a separate Agent MCP client. Neither run had console errors or horizontal overflow. Forkyard has no modal dialogs. Destructive actions open an inline confirmation, and the trace checks that nothing changes until it is confirmed. [Full trace](final-pass/trace.json) · [Script](../scripts/capture-final-pass.cjs)

| # | Action | Visible result | MCP readback | Screenshots |
| ---: | --- | --- | --- | --- |
| 1 | Open the access link. | The dashboard loads. |  | [desktop](final-pass/desktop/01-dashboard.jpg) · [mobile](final-pass/mobile/01-dashboard.jpg) |
| 2 | Search for "tidewater" from the header. | The results match the MCP search. | `forkyard.repos.search` `["tidewater/tidewater","tomasreyes/tidewater","tidewater/tidewater-cli"]` | [desktop](final-pass/desktop/02-search.jpg) · [mobile](final-pass/mobile/02-search.jpg) |
| 3 | Filter to Repositories and reload. | The filter and the same results persist. | `forkyard.repos.search` `["tidewater/tidewater","tomasreyes/tidewater","tidewater/tidewater-cli"]` | [desktop](final-pass/desktop/03-search-filter.jpg) · [mobile](final-pass/mobile/03-search-filter.jpg) |
| 4 | Search for a word with no match. | The empty state offers Clear search. | `forkyard.repos.search` `[]` | [desktop](final-pass/desktop/04-search-empty.jpg) · [mobile](final-pass/mobile/04-search-empty.jpg) |
| 5 | Open the repository, the src folder and parse_tz.js, then reload. | The file shows the content MCP returns. | `forkyard.repos.files.read` `{"path":"src/parse_tz.js","sha":"824cc952e0659ffaf2dc3805bb2e0d88a2ecea70","first_line":"import { readClock...` | [desktop](final-pass/desktop/05-file.jpg) · [mobile](final-pass/mobile/05-file.jpg) |
| 6 | Go back to Code, open the history and select the newest commit. | The commit page is the tip MCP reports. | `forkyard.commits.list` `{"sha":"824cc952e0659ffaf2dc3805bb2e0d88a2ecea70","message":"Keep the station name beside a copied offset"}` | [desktop](final-pass/desktop/06-commit.jpg) · [mobile](final-pass/mobile/06-commit.jpg) |
| 7 | Open Branches from the code toolbar. | The branch list loads. | `forkyard.repos.get` `["main","station-corpus","trim-clock","watch-handover","text-input","release-0.8"]` | [desktop](final-pass/desktop/07-branches.jpg) · [mobile](final-pass/mobile/07-branches.jpg) |
| 8 | Click Star and reload. | Starred with 7 stars. | `forkyard.repos.get` `{"starred_by_me":true,"stargazers_count":7}` | [desktop](final-pass/desktop/08-starred.jpg) · [mobile](final-pass/mobile/08-starred.jpg) |
| 9 | Open Your stars from the account menu. | The repository is listed. | `forkyard.stars.list` `["tidewater/tidewater","tomasreyes/tidewater"]` | [desktop](final-pass/desktop/09-stars-list.jpg) · [mobile](final-pass/mobile/09-stars-list.jpg) |
| 10 | Click Starred to unstar and reload. | Star with 6 stars again. | `forkyard.repos.get` `{"starred_by_me":false,"stargazers_count":6}` | [desktop](final-pass/desktop/10-unstarred.jpg) · [mobile](final-pass/mobile/10-unstarred.jpg) |
| 11 | Open New pull request, choose station-corpus and reload. | 0 ahead. No form, and the page says why. | `forkyard.commits.compare` `{"ahead_by":0,"behind_by":34}` | [desktop](final-pass/desktop/11-compare-no-change.jpg) · [mobile](final-pass/mobile/11-compare-no-change.jpg) |
| 12 | Choose text-input. | The page links to the open pull request #40. | `forkyard.pulls.get` `{"number":40,"state":"open","head":"text-input"}` | [desktop](final-pass/desktop/12-compare-existing.jpg) · [mobile](final-pass/mobile/12-compare-existing.jpg) |
| 13 | Choose release-0.8 and fill in the form. | 1 ahead and the form is available. | `forkyard.commits.compare` `{"ahead_by":1,"behind_by":16}` | [desktop](final-pass/desktop/13-compare-ahead.jpg) · [mobile](final-pass/mobile/13-compare-ahead.jpg) |
| 14 | Click Open pull request and reload. | The new pull request is open. | `forkyard.pulls.get` `{"number":45,"title":"Bring the maintenance line back to main","state":"open","base":"main","head":"release...` | [desktop](final-pass/desktop/14-pull-created.jpg) · [mobile](final-pass/mobile/14-pull-created.jpg) |
| 15 | Post a comment and reload. | The comment is in the conversation. | `forkyard.pulls.get` `{"comment_id":"cmt-43","body":"I compared the maintenance fix with the November log.","deleted":false,"reac...` | [desktop](final-pass/desktop/15-comment.jpg) · [mobile](final-pass/mobile/15-comment.jpg) |
| 16 | Add a thumbs-up reaction and reload. | The reaction stays selected with a count of 1. | `forkyard.pulls.get` `{"comment_id":"cmt-43","body":"I compared the maintenance fix with the November log.","deleted":false,"reac...` | [desktop](final-pass/desktop/16-reaction.jpg) · [mobile](final-pass/mobile/16-reaction.jpg) |
| 17 | Open Delete comment. | An inline confirmation appears and nothing is deleted yet. | `forkyard.pulls.get` `{"comment_id":"cmt-43","body":"I compared the maintenance fix with the November log.","deleted":false,"reac...` | [desktop](final-pass/desktop/17-delete-confirm.jpg) · [mobile](final-pass/mobile/17-delete-confirm.jpg) |
| 18 | Confirm the deletion and reload. | A deletion entry replaces the comment. | `forkyard.pulls.get` `{"comment_id":"cmt-43","body":"I compared the maintenance fix with the November log.","deleted":true,"react...` | [desktop](final-pass/desktop/18-comment-deleted.jpg) · [mobile](final-pass/mobile/18-comment-deleted.jpg) |
| 19 | Open Close pull request and enter a reason. | An inline confirmation appears and the pull request is still open. | `forkyard.pulls.get` `{"number":45,"title":"Bring the maintenance line back to main","state":"open","base":"main","head":"release...` | [desktop](final-pass/desktop/19-close-confirm.jpg) · [mobile](final-pass/mobile/19-close-confirm.jpg) |
| 20 | Confirm the close and reload. | The pull request is closed. | `forkyard.pulls.get` `{"number":45,"title":"Bring the maintenance line back to main","state":"closed","base":"main","head":"relea...` | [desktop](final-pass/desktop/20-pull-closed.jpg) · [mobile](final-pass/mobile/20-pull-closed.jpg) |
| 21 | Search for Mei Lin, open her profile, click Follow and reload. | The profile offers Unfollow. | `forkyard.people.get` `{"viewer_follows":true,"follower_count":2}` | [desktop](final-pass/desktop/21-followed.jpg) · [mobile](final-pass/mobile/21-followed.jpg) |
| 22 | Open old/fix...main on the minimal seed and send the same request over MCP. | No form. MCP answers no_diff and the pull count is unchanged. | `forkyard.pulls.open` → `no_diff`; `forkyard.pulls.list` `{"pulls":0}` | [desktop](final-pass/desktop/22-regression-no-change.jpg) · [mobile](final-pass/mobile/22-regression-no-change.jpg) |
| 23 | Open main...old/fix, create the pull request and reload. | The pull request exists and the count is one higher. | `forkyard.pulls.list` `{"pulls":1}` | [desktop](final-pass/desktop/23-regression-created.jpg) · [mobile](final-pass/mobile/23-regression-created.jpg) |

## Workflow sequence

This longer sequence is from December 7, 2026. It predates the no-change compare fix and the December 29 layout changes.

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

## December 29 verification

Run on Node v24.24.0. The LifePack rows use the commands from `.github/workflows/lifepack-example.yml` on a local merge of this branch with `main` at `43bb3f3ab`.

| Command | Observed result |
| --- | --- |
| `npm run contracts:check` | Passed. |
| `node --test apps/forkyard/tests/business.test.cjs` | 15 passed. |
| `node --test apps/forkyard/tests/*.test.cjs` | 18 passed, including the business tests. |
| `node --test apps/forkyard/tests/public-regressions.cjs` | 10 passed. |
| `node apps/forkyard/tests/runtime.cjs` | Three denied rows, successful replay, reset epochs 2 and 3, clock advanced. |
| `node apps/forkyard/tests/mail-integration.cjs` | Passed. |
| `node apps/forkyard/examples/coverage-report.cjs --load` | Passed. |
| `node apps/forkyard/tests/browser.cjs` | 36 checks passed. |
| `node apps/forkyard/scripts/capture-final-pass.cjs` | 23 steps at each viewport, no console errors. |
| `npm test` | All 22 repository stages passed. |
| `node tests/lifepack/pinned-sources.cjs ...` | All three locked sources come from their pinned revisions. |
| `node --test tests/lifepack/*.test.cjs` | 44 passed. |
| `to-harbor.cjs` and `local-run.cjs --check` | Build passed, 7 of 7 scripted paths passed, probe build passed. |

The package digest and verifier checks are in the [verification report](../../../docs/forkyard-v1-verification.json).

## December 21 follow-up: no-change compare view and data evidence

### Compare view with no new commits

In `tomasreyes/tidewater`, comparing base `old/fix` against `main` (0 commits ahead, 1 behind) previously still displayed the **Open pull request** form. The compare view now hides the form and displays "No changes to propose: A pull request requires new commits ahead of the base branch." Server-side `forkyard.pulls.open` also refuses equal or behind heads with `no_diff` and leaves the pull request list unchanged, while comparisons with a new commit ahead of base still open a pull request.

| Step | Capture |
| --- | --- |
| Before: `old/fix...main` (0 ahead, 1 behind) still showed Open pull request | [before no new commits](workflows/compare-no-change/before-no-new-commits.png) |
| After: `old/fix...main` hides Open pull request and explains why | [after no new commits](workflows/compare-no-change/after-no-new-commits.png) |
| After: `main...old/fix` (1 ahead) still offers Open pull request | [after with new commit](workflows/compare-no-change/after-with-new-commit.png) |

### Data evidence (#531 / #633 checker)

The approved proposal sets data collection to N/A, and Forkyard has no public catalogue. Every record kind is synthetic. [record-kinds.md](data/record-kinds.md) gives the reason for each kind. Checked with `check_real_data.py` from `main` at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` (`env-real-data` revision `bee10649a9adefc1de29aff8569aa24dfd859f14`): PASS across 13 record kinds (635 synthetic records, 0 leak scan hits).

- Manifest: [real-data.json](data/real-data.json)
- Labels: [labels.json](data/labels.json)
- Report: [real-data-report.html](data/real-data-report.html) · [real-data-report.md](data/real-data-report.md) · [real-data-check.json](data/real-data-check.json)
