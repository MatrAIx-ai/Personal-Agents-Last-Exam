# Kinodex 1.0.0: implementation and verification

Owner: @byshail. App `kinodex` 1.0.0 under `apps/kinodex/`; public runtime 1.6.0, Core API 1.2.0, no App dependencies. It implements the plan in [PR #226](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226), `proposals/environment/kinodex.md` at `907cc505306baeca5250f4fadbf50cbed2024659`. The reviewer Chenngzz approved that commit for implementation on 2026-11-24 (`/approve-plan` at 07:08:04 UTC), after a review that recommended scope approval and left three items to resolve during implementation. The proposal file is unchanged since that commit (blob `7eb7aef8ce1cdad0096fa8436e6512c37b65d16c`). The package is at commit `7808750`; this report is updated in the next commit, which changes only `docs/validation/`. The first submission was `cfb382e` (package `e2f9deb`). The second, `95f5307` (package `c3031bf`), added the clock cutoff and the [evaluation dataset](#evaluation-dataset-and-clock-cutoff-added-after-plan-approval-260) required since #260. The third, `c4051eb` (packages `535c364` and `59ce97c`), answered the implementation review of 2026-11-28, as described under [Review of 2026-11-28](#review-of-2026-11-28). The fourth, `d578dbe` (package `eeadf8f`), answered the re-review of that head, as described under [Re-review of 2026-11-28](#re-review-of-2026-11-28). The fifth, `a6a1c86` (package `a88c624`), answered the follow-up review of `d578dbe`, as described under [Follow-up review of 2026-11-28](#follow-up-review-of-2026-11-28). The sixth, `f99627c` (package `d2ae0ac`), added a business web page. No reviewer had asked for one on #226; a track reviewer recorded on #217 that "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)), and the GUI scope is offered for the maintainer to record ([Web page](#web-page-added-2026-11-30)). This one (package `7808750`) answers the re-review of `f99627c` on 2026-11-30, as described under [Re-review of 2026-11-30](#re-review-of-2026-11-30). This document records implementation evidence; it claims no acceptance.

Checked on 2026-12-01 (UTC) on macOS 27.2.1 (Darwin arm64) with Node v22.23.2 and v18.20.8. All data is synthetic. The runs used temporary directories and local stdio MCP, with no network, credentials or model API. The browser acceptance used the loopback Web Host and headless Chromium. Versions, the package hash and every count below are in [kinodex/index.json](kinodex/index.json), next to the raw reports.

**Automated outcome: passed.** Independent reproduction, official CI on the implementation commit and human review are still to come.

**Updated 2026-12-06.** The GUI was revised after the review of the GUI (pictures, a Picture credits page, a search fix and new browser checks); see [GUI revision of 2026-12-06](#gui-revision-of-2026-12-06). The tables below describe package `7808750` unless that section says otherwise.

**Updated 2026-12-12: the catalog is real.** Titles, episodes, people and credits now come from Wikidata, English Wikipedia and TVmaze, and the review's GUI points are fixed; see [Revision of 2026-12-12: the real catalog](#revision-of-2026-12-12-the-real-catalog), which describes package `b92f537`. "All data is synthetic" above, and the tables below, describe the earlier packages they name.

**Updated 2026-12-14: film and series genres.** Each film's genres now follow its Wikipedia lead, main genre first, and each series' genres follow its Wikipedia lead, then TVmaze; see [Revision of 2026-12-14: film and series genres](#revision-of-2026-12-14-film-and-series-genres), which describes package `57cab3e`. The figures of the 2026-12-12 section describe package `b92f537` and are historical where this revision gives new figures.

**Updated 2026-12-16: synopses, review texts and the round's GUI checks.** The re-review's six must-fixes are done, the page meets the GUI checks of the round of 2026-12-16, and the GUI evidence moved into the package; see [Revision of 2026-12-16](#revision-of-2026-12-16-synopses-review-texts-and-the-gui-checks-of-the-round), which describes code commit `71d02b1a` and package `455bab69…` (commit `a060b60c`). The figures of the earlier sections describe earlier packages.

**Updated 2026-12-16, second cycle: the audit's findings.** The independent audit of the first cycle (NOT READY) found three must-fixes and four nits; they are answered, with further GUI checks of that day; see [Revision of 2026-12-16, second cycle](#revision-of-2026-12-16-second-cycle-the-audits-findings-and-further-gui-checks), which describes code commit `f2d61607` and package `e43b7432…` (commit `e85b3202`). The first cycle's commits `71d02b1a`, `a060b60c` and `617cb603` are superseded in this branch.

**Updated 2026-12-16, third cycle: "Add to a list" shows that it is loading.** The audit of the second cycle found one more must-fix: "Add to a list" waited on its reads with "Up to date." on the line. It is answered; see [Revision of 2026-12-16, third cycle](#revision-of-2026-12-16-third-cycle-add-to-a-list-shows-that-it-is-loading), which describes code commit `8e8fa187` and package `e3da7f8c…` (commit `20b564f8`). The second cycle's package commits `f2d61607` and `e85b3202` are superseded in this branch.

**Updated 2026-12-18: GUI checks from the review of PR #216.** The re-review of PR #216 (Tidepool Audio) on 2026-12-17 found GUI faults that apply to any App; Kinodex was checked for each. The session wording is plain, Lists, Corrections and "Add to a list" read one call each, two made-up episode synopses are gone, and people without a portrait show a silhouette; see [Revision of 2026-12-18](#revision-of-2026-12-18-gui-checks-from-the-review-of-pr-216), which describes code commit `eea4658a` and package `2abbe090…` (commit `20839999`). Upstream `main` is now `2fab224d`. The third cycle's package commits `8e8fa187` and `20b564f8` are superseded in this branch, and so are this revision's earlier evidence and docs commits `c09c5551`, `ea25eac9`, `92949683`, `b5de92db`, `05dd0906`, `ff290143` and `1d5e5d74`.

**Updated 2026-12-22: the re-review of 2026-12-20.** The re-review of 2026-12-20 found one fault: an edit form open while something changed elsewhere was drawn anew, and its save could undo the other change. It is fixed, and each fault of the same kind was looked for across the App: price alerts and their region, offers before a release, the watchlist after logging, the correction amend form, a page drawn with an account that changed elsewhere, checkboxes, and the places where the original pages show a picture. See [Revision of 2026-12-20](#revision-of-2026-12-20-open-edit-forms-and-faults-of-the-same-kind), which describes code commit `fbaa3e5f` and package `2bdbbdce…` (commit `270282c9`). Upstream `main` is now `a5d737b5`. This revision's code commits `855b9438` and `709de703` are replaced by `809d225e`, and `4e162e2a` and `a4702050` by `fbaa3e5f`; the browser report, load check and screenshots of `20839999` are replaced by those of `270282c9`.

**Updated 2026-12-24: the re-review of 2026-12-24.** The re-review of 2026-12-24 found that, outside the US, the pages showed "null" as the certificate of a title with no release in the account's region, and three picture places: members showed initials, the services two letters, and the title page had no Photos area. All four are done; the person page gets the same Photos area and a photograph on each credit row, and the picture check now pins every picture's bytes. See [Revision of 2026-12-24](#revision-of-2026-12-24-certificates-outside-the-us-member-pictures-service-logos-and-photos-rows), which describes code commit `534dffb6` and package `a681e777…` (commit `888013f9`). Upstream `main` is still `a5d737b5`.

## Revision of 2026-12-24: certificates outside the US, member pictures, service logos and Photos rows

The re-review of 2026-12-24, on the docs commit `b29f42b6`, found one fault and three picture places. In the UK and CA regions a title with no release there showed the raw value "null" as its certificate ("Certified null in UK", "TV Series · 2025– · null", an empty slot in "2021 · · 1h 30m"). Member pictures were initials, the streaming services showed two letters instead of logos, and the title page had no Photos area. All four are done. Each fault of the same kind was then looked for across the App: a picture place that shows letters or nothing, a picture area the original pages show and Kinodex leaves out, a value that can be missing for some region, account or record, a card that leaves out a record's effects, and a time check at the same instant as the record it follows.

**Commits.** On `b29f42b6`:
1. `1e905974`, code (15 files: `gui/src/app.js`, `tests/browser.cjs`, `dev/check-pictures.cjs`, `dev/collect-pictures.cjs`, `dev/pictures/descriptions.json`, `gui/public/img/credits.json` and `index.json`, the six logos in `gui/public/img/s/`, the App README and `gui/README.md`): the certificate outside the US, the member pictures, the service logos and the title page's Photos row, with their browser steps and a scan of every page for empty values.
2. `f231df3c`, code (`gui/src/app.js`, `tests/browser.cjs`, the App README and `gui/README.md`): the person page's Photos row and a photograph on each credit row, with a browser step.
3. `534dffb6`, code (8 files: the picture check and collector, `credits.json`, `index.json`, `gui/src/app.js`, `tests/browser.cjs` and the two READMEs): every picture's sha256 and size pinned in its credit, a licence link required for every licence but public domain, captions that say what each photograph on a person page shows, seven places with a "+N" tile, and a plainer sentence on Picture credits.
4. `888013f9`, evidence on `534dffb6`: `apps/kinodex/evidence/` only (the browser report and step screenshots, the screens of this revision at 1360 and 390 px, the load check, the layout re-measure and the evidence README).
5. This commit, docs: `docs/validation/` only (this section, `kinodex/index.json`, and the verifier, walkthrough and dataset reports).

**Two hashes.**
- **Code hash** `2c0c9224909989aafe7471d5cd3d2a66302e8ffe957e88ba75b0fbae8bcecf65`: `apps/kinodex/` without its top-level `evidence/` folder (`node apps/kinodex/dev/code-hash.cjs`); named by the browser report and the load check with code commit `534dffb6`. The same hash comes from a fresh `git archive 534dffb6`.
- **Package hash** `a681e7770220e8388c39ae356e9ddfb5e18460b121df3b954477c959d1036ae6`: the verifier's, with `evidence/` included, at `888013f9`; recorded here, in `kinodex/index.json` and in the verifier, walkthrough and dataset reports.

| Check | In Kinodex | What changed | Evidence |
| --- | --- | --- | --- |
| A certificate outside the US | The tools return `certification: null` for a title with no release in the account's region (182 of the 207 titles in the UK, all of them in CA), and the page printed that value | The title header, the search rows and the side card of a title's other pages leave the certificate out, with its dot. The Parents guide summary names the certificate that exists, with its region ("Certified TV-MA in US"), as the full guide page already did. The tools are unchanged: `certification` stays `null` there | Browser G4 steps 1 and 2 (Ines in the UK, Dana moved to CA, at 1360 and 390 px); the screens of this revision |
| A value missing for some region, account or record | Only the certificate. Prices, dates, ratings and runtimes already leave an empty value out | The browser test now reads every page it opens for "null", "undefined", "NaN", an empty slot or a stray dot | None on the 194 pages of the browser test. A scripted pass over 49 routes at 1360 and 390 px, for both accounts in US, UK and CA, found none; on the code before it found 290, 376, 286 and 372 (Dana UK, Dana CA, Ines UK, Ines CA) |
| Member pictures | The household, the reviewers and the account owner showed coloured initials tiles | Kinodex's own silhouette, the one people without a portrait already show, in a round frame and named for the person: beside "List by", in the member bar over Diary, Lists and Watchlist, beside every reviewer and in the header | Browser G2 step 17 at 1360 and 390 px |
| Service logos | The six services, written for Kinodex, showed two letters | Each shows a free picture from Wikimedia Commons chosen for it (Twemoji by Twitter, CC BY 4.0), used as the 330 px PNG Commons renders, unchanged (`gui/public/img/s/<service id>.png`, 89,737 bytes in all): in the Streaming box, the Where to watch rows and search tiles, and the Account services, each with alt text naming the service. Picture credits lists the six with their Commons page, author and licence | Browser G4 steps 3 and 6; `dev/check-pictures.cjs` |
| The title page's Photos area | None | A Photos row under the hero: the title's photograph, then the portraits of the people credited on it, in billing order, each picture once, each with its Credit link. Only pictures already in the package: 119 titles have one picture there, 50 two, 20 three, 12 four, 5 five and 1 six | Browser G4 step 4 |
| A picture area of the same kind | IMDb's person page has a Photos row and a small poster on each credit row; Kinodex's person page had neither | A Photos row under the name: the person's portrait, then the photograph of each of their titles (by best billing, then the newest), each picture once. Each is captioned with who or what it shows, from its own credit, and the title under it ("Naomie Harris" over "Skyfall"). The row holds seven places; past that, the seventh is a "+N" tile that opens the rest in place. Each credit row shows its title's photograph small | Browser G4 step 5 |
| Picture places with letters or nothing | Every place where an original page shows a picture was compared with Kinodex's pages | None left. The header's service names, the "Your services" line on Where to watch, the Account household list and the diary's "with" names are text, and no capture shows a picture there | The captures in `apps/kinodex/evidence/layout/` |
| The picture check | `dev/check-pictures.cjs` read only a picture's header, so a changed byte, a cut file or another picture under a file's name passed, and it checked a licence link only when there was one | Every credit pins its file's sha256 and size, and the bytes on disk must match them. Every credit whose licence is not public domain must link its licence over https (the nine public-domain photographs have no link). A logo must be credited as Twemoji by Twitter. `index.json` gives each title picture's subject, which must equal its credit's. `dev/collect-pictures.cjs` writes the pins | On a scratch copy each of these is refused: a flipped byte in a logo and in a JPEG, cut files, another 330×330 PNG under a logo's name, two swapped logos, a changed logo author, a CC BY credit with no licence link, a removed pin and a changed subject. The unchanged copy and the public-domain credits pass |
| Effects a card leaves out | Corrections show each decision with its note, triggered and expired alerts their trigger or end, and logging a watchlist film says it left the watchlist | None. An approved guide correction's card does not link the guide version it published (its notice does), and a decision without a note would show no reason; both are kept as they are | Business tests and the browser test, unchanged |
| A time check at the same instant | Every check accepts a record at the same instant as the one it follows (`catalog.cjs`, `model.cjs`, `rules.cjs`) and refuses an end equal to now (`operations.cjs`), as the alert status reads it | None | Business tests, unchanged |
| Upstream `main` | `main` is still `a5d737b532bbe3713d831ac755a0a163953011ff`, checked with `git ls-remote` on 2026-12-24 | None | Merge, CI command and base validator below |

**Load time.** The logos are six small files loaded once each and only when they come into view. The Photos rows use files the page already loads for its posters and portraits, and a person page's row loads at most seven pictures until "+N" is opened. Nothing else is read.

**Layout.** All 14 Kinodex pages were measured again on a Host from `534dffb6` (a fresh clone of that commit; `capture/measure.py app`, then `layout_compare.py`, unmodified). Three pairs changed score; the average is 0.58 (0.5788 unrounded, against 0.5748):

| Pair | Before | After | What changed |
| --- | ---: | ---: | --- |
| `title` | 0.56 | 0.57 | The Photos row: picture share 9.7% to 10.3%, content start 75 to 64 px |
| `title-series` | 0.54 | 0.55 | The Photos row: picture share 9.7% to 10.3% |
| `person` | 0.53 | 0.58 | The Photos row and the credit rows' photographs: picture share 1.4% to 7.1%, content width 684 to 816 px |

The other eleven pairs score as before. `reviews` stays 0.65 (similarity 0.635 to 0.633): the reviewers' silhouettes are drawn inline, so the tool does not count them as pictures. The layout README's rows for `title`, `title-series`, `person` and `reviews` describe the new pages.

### Runs on the final package

Node v22.23.5 on macOS (Darwin 27.2.0, arm64). Every command ran once, on the commits named.

| Run | Command | Result |
| --- | --- | --- |
| Business tests | `cd apps/kinodex && npm test` | 63/63. From the package alone (`git archive 888013f9:apps/kinodex`, run with only `PATH` and `LANG`): 63/63, and `npm run example` exits 0 |
| Public App verifier | `node runtime/cli.cjs verify --app apps/kinodex --output …` | Passed, 52 checks, package `a681e777…` ([report](kinodex/public-runtime.node22.json)) |
| Real-MCP walkthrough | `node apps/kinodex/examples/mcp-walkthrough.cjs` | Passed, 119 checks, 198 calls, package `a681e777…` ([report](kinodex/mcp-walkthrough.node22.json)) |
| Evaluation dataset over real MCP | `node apps/kinodex/examples/dataset-demo.cjs` | 36 checks, 0 failed; one load request of 1,926,220 bytes; package `a681e777…` ([report](kinodex/dataset-demo.node22.json)) |
| Realism | `node apps/kinodex/tests/realism.cjs` | PASS every realism limit |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 title photographs (7,315,346 bytes), 183 person portraits, 6 service logos (89,737 bytes); every file matches the sha256 and size pinned in its credit |
| Size | the business tests' seed-size test and the picture check | Pass with `evidence/` in the package (260 files, 24,081,366 bytes; the package 555 files, 40,116,754 bytes); neither reads it |
| Coverage | `node apps/kinodex/dev/coverage-report.cjs --json` | Not regenerated: its input, the seed, did not change, and the output is byte-identical to [coverage.json](kinodex/coverage.json) |
| Generators | On a fresh archive of `888013f9`, with every network call blocked: `node dev/build-contracts.cjs`, `node dev/build-fixtures.cjs`, `node dev/build-dataset.cjs` | 0 files differ from the commit. The real-catalog importer was not run: its cache of 2026-12-12 is no longer on this machine, and without it the importer needs the network |
| Browser test | `node apps/kinodex/tests/browser.cjs --channel chrome --port 8950`, from a fresh clone of `534dffb6` whose files are identical to `git archive 534dffb6` | PASS: 533 checks over 194 steps in 29 sequences, 0 failed files, 1 read cancelled by the test's own reload, 0 unexpected console entries, 194 pages scanned with nothing found; 652 icon requests, all `/favicon.svg`, all answered 200 |
| Load check | `node apps/kinodex/tests/load-check.cjs 8958 … --idle-runs 1 --navigate-runs 1 --lock-runs 1 --seconds 120 --clients 2 --lock-clients 8 --chrome`, from the same copy | PASS: 216 page answers; 6 busy answers (4 lock 403s, 2 Core `-32001`), all asked again with success; nothing on screen; 94 background checks |
| Layout | `capture/measure.py app` on a Host from `534dffb6`, then `layout_compare.py` | 0.58 over 14 pairs, pass mark 0.50; the three changes above |
| Merge with `main` | Upstream `main` `a5d737b5` (`git ls-remote`, 2026-12-24); `git merge-tree --write-tree a5d737b5 888013f9`; the verifier and the business tests on a scratch copy of that tree | Clean (tree `6f31cdd1`); verifier 52 checks with package `a681e777…`; business 63/63 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> a5d737b532bbe3713d831ac755a0a163953011ff`, the command of the `public-runtime` job | `kinodex: PASS`; it selected `kinodex` only (`full: false`); 52 checks, package `a681e777…` |
| Base validator from `main` | From an unmodified export of `main` at `a5d737b5`: `node runtime/ci/verify-submissions.cjs <the candidate checkout> <out> a5d737b532bbe3713d831ac755a0a163953011ff` | `kinodex: PASS`; `kinodex` only; 52 checks, package `a681e777…` |
| Not run | | Node 18, the repository suite and the real-catalog importer |

## Revision of 2026-12-20: open edit forms, and faults of the same kind

The re-review of 2026-12-20, on the docs commit `88e41a91`, found one fault: an edit form that was open when something changed elsewhere was drawn anew by the background check, so the form could show values the person had not chosen, and its save could undo the other change without a word. It is fixed, and each fault of the same kind was then looked for across the App: a record that keeps a value of the account it was made in (price alerts and their region), a catalog fact that a write could break (offers before a release), a list that a write should update (the watchlist after logging), a page that stops following changes (the correction amend form), a page drawn with an account that changed elsewhere, checkboxes that sit alone on their line, and the places where the original pages show a picture and Kinodex did not.

**Commits.** On `88e41a91`, the docs commit of 2026-12-18:
1. `b7b93db2`, code (3 files: `gui/src/app.js`, `tests/browser.cjs`, the App README): open edit forms are not drawn anew, and success messages name what the write returned; G3 step 8.
2. `53faf336`, code (the same 3 files): a correction's amend form opens in an "Amend" panel.
3. `b0df0954`, code (17 files, among them `src/`, the generators, `tools.json`, `schemas/seed.schema.json`, the seed and the fixtures): price alerts keep their region and currency, offers never start before the release in a run, a logged film leaves the watchlist, and the README's note on the guide bounds; four business tests.
4. `6323b54e`, code: only price alerts keep a region and currency; "my services" alerts follow the account's current region.
5. `855b9438`, code: the page follows a change of region made elsewhere with a second, background draw. **Replaced in this branch** by commit 7.
6. `709de703`, code: that background draw waits for a check in flight. **Replaced in this branch** by commit 7.
7. `809d225e`, code (`gui/src/app.js`, `tests/browser.cjs`, the App README): the account is read again inside the same draw; G3 steps 10 and 11.
8. `b08b8882`, code, test only: the checkbox step (G2 step 15).
9. `61e9b73e`, code (`gui/src/app.js`, `tests/browser.cjs`, the App README): the title page's backdrop, the list banner and the initials tiles; G2 steps 16 and 17.
10. `4e162e2a`, code: a backdrop on Where to watch showing one title, in place of the title page's. **Replaced in this branch** by commit 12.
11. `a4702050`, code: the backdrop on both the title page and Where to watch, and the credit line's backing. **Replaced in this branch** by commit 12, which keeps the backing.
12. `fbaa3e5f`, code (the same 3 files): the title page's backdrop and the list banner only, and a dark backing for the banner's credit line. Its `gui/src/app.js` is that of commit 9 with one style rule added.
13. `270282c9`, evidence on `fbaa3e5f`: `apps/kinodex/evidence/` only (the browser report and the screenshots of the screens that changed, the load check, the evidence README and the layout re-measure).
14. `8ee49dfd`, docs: `docs/validation/` only (this section, `kinodex/index.json`, `kinodex/coverage.json`, and the verifier, walkthrough and dataset reports). **Corrected in this branch** by commit 15, in place.
15. This commit, docs: this section's list of commits and its heading, and `kinodex/index.json`.

**Two hashes.**
- **Code hash** `05758a4d6c118f3856f95b190193920e04f0b07643193740684a29d6602cd946`: `apps/kinodex/` without its top-level `evidence/` folder (`node apps/kinodex/dev/code-hash.cjs`); named by the browser report and the load check with code commit `fbaa3e5f`. The same hash comes from a fresh `git archive fbaa3e5f`.
- **Package hash** `2bdbbdce6e93bb6a7f8b4dc6966c6a06438caef0824c693387f2476199d6a91f`: the verifier's, with `evidence/` included, at `270282c9`; recorded here, in `kinodex/index.json` and in the verifier, walkthrough and dataset reports.

| Check | In Kinodex | What changed | Evidence |
| --- | --- | --- | --- |
| An edit form open while something changes elsewhere | The background check drew the page anew with an edit form open: a diary entry's editor, the Account page's region and services, an alert's Change panel, a correction's amend form. The form then showed values the person had not chosen, and its save carried the newest version, so it went through over the other change | An edit form filled from a stored record is not drawn anew while it is open, and a redraw never puts its old values back. Its save carries the version the form was opened with, so a change made elsewhere meanwhile is refused with "Something changed since this page was loaded (…). The page now shows the current state: check it, then try again.", and the form then shows the record as it now is; saved again, the person's change is applied on top | Browser G3 step 8, for each of the four forms: the change made over MCP stays, the page's save is refused, then saved on top |
| Success messages | Some messages repeated what the form had sent | Each names what the write returned: the region saved, and the title of the entry, alert or correction | Browser G3 steps 8 and 9 ("Saved: Brightreel, Northcast in UK.") |
| A page that stops following changes | A correction's amend form held the whole Corrections page still whenever Infra had asked for more information | The form is in an "Amend" panel: closed, the page follows changes; open, it holds like any edit form | Browser G3 step 8 (both states) and W11 step 3 |
| A value taken from the account when a record is made | A price alert stored no region: after the account moved to the UK, a US alert compared its dollar threshold with UK prices in pounds | A price alert keeps the region and currency it was set in, is shown in them ("$3.50 in US"), and fires only on offers in that region; two price alerts on one title and offer type are a duplicate only in the same region. A "my services" alert follows the account's current region and names it. The seed's four price alerts (`al-03`, `al-04`, `al-13`, `al-14`; two in the fixture) gain `region` "US" and `currency` "USD"; nothing else in the seed changed | Business test (US 3.99 and UK £2.99 against a $3.49 threshold); browser G3 step 9 |
| A catalog fact a write could break | The README says no offer starts before its title's release, but `offer.publish`, `title.update` and the approval of a release-date correction did not check it | Each is refused when an offer would start before the release in its region (the US release where the region has none), with the offer, its start, the title and the release named; the README's catalog facts are checked on the run's state after each case | Two business tests: the three paths, and a release-date correction refused for a diary entry, then for offers, staying open |
| A list a write should update | Logging a film left it on the watchlist | Logging a film takes it off the watchlist ("Removed from your watchlist."); the watchlist version goes up, the activity history has the removal, and `kinodex.diary.log` returns `removed_from_watchlist` | Business test; browser S1 steps 5 and 8 (watchlist version 4; 13 titles) |
| A fact stated as a rule | The README called the guide's bounds by certificate a rule | The README says the bounds are a property of the delivered data, which Kinodex does not enforce at runtime | App README, "Consistency" |
| A page drawn with an account that changed elsewhere | The page read the account again only when it had already seen a newer version: opened just after the account moved to the UK elsewhere, Alerts kept "US" in the header and in its "my services" alerts until another page was opened | After a page's reads, if they saw a newer version than the account the page was drawn with, the account is read again in the same draw; if it differs (region, services, time zone or people), the page is drawn once more before the draw ends, so nothing is drawn later under the person's hand. The 3-second check draws a current page anew only when the account itself differs | Browser G3 step 10 (Alerts and Account each show the new region when their draw ends) and step 11 (one draw after a change elsewhere that leaves the account as it was) |
| Checkboxes alone on their line | Every checkbox is inside a label with its own width rule (`.check input{width:auto}`); the Account page's service tiles have one of their own | None needed: no checkbox sits apart from its words. Kinodex has no radio | 242 boxes measured on 12 pages and the "Add to a list" dialog at 1280 and 390 px; browser G2 step 15 at 1360 and 390 px |
| Places where the original pages show a picture | Every layout pair's picture places were compared with Kinodex's pages | **Added:** the title page shows the title's photograph, the file already in its poster slot, cropped wide, blurred and darkened behind the title's name (IMDb's title header is a dark band); a list page shows the same for its first title as a banner, with a line naming that title and its credit on a dark backing (at least 10.2:1 over any picture); the household and the reviewers, who are invented, show initials tiles beside "List by", in a member bar over Diary, Lists and Watchlist, and on every review. **Left as they are:** the services are invented, so they keep their drawn two-letter tiles; IMDb's trailer, videos and photos have no counterpart, because Kinodex keeps no videos or stills; Where to watch has no backdrop, because there it lowered both Where to watch pairs and fell on any search with one result | Browser G2 steps 16 and 17 at 1360 and 390 px; the layout re-measure below |
| Upstream `main` | `main` is now `a5d737b532bbe3713d831ac755a0a163953011ff` (PR #647). It changed nothing under `apps/kinodex/`, `runtime/` or `docs/validation/kinodex*` since `2fab224d` | None | Merge, CI command and base validator below |

**On the code before.** The four new business tests, run on `53faf336` (the code before them), all fail there; the other 59 pass. A page opened just after a move to the UK, on `6323b54e`: the header still said "US" 5 s after Alerts was opened, and the account was not read again; on `809d225e` the header said "UK" 0.76 s after the click.

**Load time.** No page reads anything new when nothing changed elsewhere: the backdrop is the poster's own file, the tiles are drawn, and the account is read again only when the page's reads saw a newer version (G3 step 11). The load-time figures of 2026-12-18 stand.

**Layout.** All 14 Kinodex pages were measured again on a Host from `fbaa3e5f` (`capture/measure.py app`, then `layout_compare.py`, unmodified). Four pairs changed score; the average stays 0.57 (0.5748 unrounded, against 0.5692):

| Pair | Before | After | What changed |
| --- | ---: | ---: | --- |
| `title` | 0.55 | 0.56 | The backdrop: picture share 2% to 10% |
| `title-series` | 0.52 | 0.54 | The backdrop: picture share 2% to 10% |
| `list` | 0.66 | 0.71 | The banner: picture share 16% to 35% |
| `watchlist` | 0.82 | 0.81 | The member bar: picture share 27% to 26% |

The other ten pairs score as before; `watch-search` 0.49 and `watch-title` 0.28 are unchanged because Where to watch has no backdrop. The `title` pair's picture, which still showed initials in Top cast from before the silhouette, is replaced with the others.

### Runs on the final package

Node v22.23.5 on macOS (Darwin 27.2.0, arm64). Every command ran once on the commits named; the browser test ran twice, from the worktree and from a fresh archive.

| Run | Command | Result |
| --- | --- | --- |
| Business tests | `cd apps/kinodex && npm test` | 63/63 (four new). From the package alone (`git archive 270282c9:apps/kinodex`, run with only `PATH` and `LANG`): 63/63, and `npm run example` exits 0 |
| Public App verifier | `node runtime/cli.cjs verify --app apps/kinodex --output …` | Passed, 52 checks, package `2bdbbdce…` ([report](kinodex/public-runtime.node22.json)) |
| Real-MCP walkthrough | `node apps/kinodex/examples/mcp-walkthrough.cjs` | Passed, 119 checks, 198 calls, package `2bdbbdce…` ([report](kinodex/mcp-walkthrough.node22.json)) |
| Evaluation dataset over real MCP | `node apps/kinodex/examples/dataset-demo.cjs` | 36 checks, 0 failed; one load request of 1,926,220 bytes (124 more: the price alerts' region and currency); package `2bdbbdce…` ([report](kinodex/dataset-demo.node22.json)) |
| Realism | `node apps/kinodex/tests/realism.cjs` | PASS every realism limit |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 title photographs (7,315,346 bytes), 183 person portraits, no drawn pictures |
| Size | the business tests' seed-size test and the picture check | Pass with `evidence/` in the package (228 files, 21,542,704 bytes); neither reads it |
| Coverage | `node apps/kinodex/dev/coverage-report.cjs --json` | The new [coverage.json](kinodex/coverage.json): against the one before, only the seed's hash (`07b1e251…` to `579e9549…`) and size (1,956,402 to 1,956,526 bytes) changed |
| Generators and importer | On a fresh copy of `270282c9`: `KINODEX_RAW=<the import/ folder of the 2026-12-12 cache> node dev/import-real-catalog.cjs` with every network call blocked, then `node dev/build-contracts.cjs`, `node dev/build-fixtures.cjs`, `node dev/build-dataset.cjs` | 0 files differ from the commit; the cache holds 244 files before and after; no network call was attempted |
| Browser test | `node apps/kinodex/tests/browser.cjs --channel chrome --port 8950` from the worktree, and `--port 8860` from a fresh `git archive fbaa3e5f`, on `fbaa3e5f` | PASS both times: 526 checks over 188 steps in 28 sequences, 0 failed files, 1 read cancelled by the test's own reload, 0 unexpected console entries, 188 pages scanned with nothing found; 611 and 613 icon requests, all `/favicon.svg`, all answered 200 |
| Load check | `node apps/kinodex/tests/load-check.cjs 8958 --idle-runs 1 --navigate-runs 1 --lock-runs 1 --seconds 120 --clients 2 --lock-clients 8 --chrome`, on `fbaa3e5f` | PASS: 222 page answers; 23 busy answers, all in the lock run (15 timeouts, 6 Core `-32001`, 2 lock 403s), all asked again with success; nothing on screen; 89 background checks |
| Layout | `capture/measure.py app` on a Host from `fbaa3e5f`, then `layout_compare.py` | 0.57 over 14 pairs, pass mark 0.50; the four changes above |
| Merge with `main` | Upstream `main` still `a5d737b5` (`git ls-remote`); `git merge-tree --write-tree a5d737b5 270282c9`; the verifier and the business tests on a scratch copy of that tree | Clean (tree `e336e0ff`); verifier 52 checks with package `2bdbbdce…`; business 63/63 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> a5d737b532bbe3713d831ac755a0a163953011ff`, the command of the `public-runtime` job | `kinodex: PASS`; it selected `kinodex` only (`full: false`); 52 checks, package `2bdbbdce…` |
| Independent base validator | From an unmodified export of `main` at `a5d737b5`: `node runtime/ci/verify-submissions.cjs <the candidate checkout> <out> a5d737b532bbe3713d831ac755a0a163953011ff` | `kinodex: PASS`; `kinodex` only; 52 checks, package `2bdbbdce…` |
| Not run | | Node 18 and the repository suite |

## Revision of 2026-12-18: GUI checks from the review of PR #216

The re-review of PR #216 (Tidepool Audio) on 2026-12-17 found GUI faults that are not particular to that App: words about the system on the page, a missing page icon, a malformed link shown as raw text, slow pages, a line made from a record's own fields standing in for missing source text, letter tiles in place of faces, and numbering. Kinodex was checked for each. Four needed a change: the session wording, the reads of Lists, Corrections and "Add to a list", two made-up episode synopses, and initials in place of faces. Three were already right: the page icon, malformed links and numbering. A later check across the track found that a write and a page change could overlap and give the page back early; that is fixed too. A list of rules for pending writes, applied to every App of the track, then asked for more, and that is done as well: while a write runs every control that can start one and every field is held, a late background answer is ignored, a write asked for again is never dropped in silence, and a session that expires keeps the controls off (the row "Pending writes" below). The third cycle's package commits `8e8fa187` and `20b564f8` are **superseded in this branch** by the commits below; the [third cycle](#revision-of-2026-12-16-third-cycle-add-to-a-list-shows-that-it-is-loading)'s fix stands.

**Commits.** On `23fba2d6`, the third cycle's docs commit:
1. `3713764d`, code: `apps/kinodex/` without `evidence/` (16 files).
2. `d92506e8`, evidence on `3713764d`: the browser report and its screenshots, the load check, the evidence README, and the layout re-measure. Its browser report and load check name the code hash of `3713764d`, which the next two commits change; they were replaced by commit 5, and that in turn by commit 8. Its layout files stand: the re-measure on `e8b7d498` gave the same facts.
3. `2aa9887c`, code: `dev/coverage-report.cjs` leaves out an episode with no synopsis. The coverage report, run on the package of commit 2, stopped on the two null synopses.
4. `6846ed1e`, code: the browser test's real-restart sequence lets the Lists posters finish loading before it stops the Host. Lists now draws after one read, and one of five runs on the new code recorded a poster cut by the stop (`net::ERR_CONNECTION_RESET`) as a file error. Test only.
5. `c09c5551`, evidence on `6846ed1e`. **Superseded in this branch:** its browser report and load check name the code hash of `6846ed1e`, which commit 7 changes; they are replaced by commit 8.
6. `ea25eac9`, docs: the first version of this section. **Superseded in this branch** by commit 9, which updates this section in place.
7. `e8b7d498`, code (3 files: `gui/src/app.js`, `tests/browser.cjs`, the App README). A later check across the track found one more sentence about the system: an operation the Host does not permit said "That action is not available in this run."; it now says "That action isn't available here.". The browser test's wording scan is wider, and the silhouette is drawn as an inline SVG instead of two CSS shapes. The App README no longer says that people without a portrait show initials.
8. `92949683`, evidence on `e8b7d498`. **Superseded in this branch:** its browser report and load check name the code hash of `e8b7d498`, which commits 10 and 11 change; they are replaced by commit 12. Its layout README note stands.
9. `b5de92db`, docs: the second version of this section. **Superseded in this branch** by commit 13, which updates this section in place.
10. `5e041f0c`, code (3 files: `gui/src/app.js`, `tests/browser.cjs`, the App README): a write and a page change that overlap keep the page busy until both end (the row "A write and a page change that overlap" below), and the browser test's G3 step 4.
11. `84fec2a4`, code, test only: G3 step 4 reads the write's whole window. Its 20 ms sampling can stop one tick before the write's confirmation; the check then found no end to the window and failed on a run from a fresh archive of `5e041f0c`, although every sample was right.
12. `05dd0906`, evidence on `84fec2a4`. **Superseded in this branch:** its browser report and load check name the code hash of `84fec2a4`; they are replaced by commit 19. Its layout README note stands.
13. `ff290143`, docs: the third version of this section. **Superseded in this branch** by commit 20, which updates this section in place.
14. `390d55d6`, code, test only: G3 step 5, the write and refresh matrix (the header Refresh then a write at the redraw; Add to a list, a correction and a review, each with the header Refresh and a tab; the background check during a write; and a write with a tab at 390 px).
15. `1d5e5d74`, evidence on `390d55d6`. **Superseded in this branch:** its browser report and load check name the code hash of `390d55d6`; they are replaced by commit 19.
16. `3a733517`, code (3 files: `gui/src/app.js`, `tests/browser.cjs`, the App README): the pending-write rules (the row "Pending writes" below), "by your assistant", and G3 step 6 (d) to (g).
17. `4bd12fea`, code (the same 3 files): a write asked for again while one runs says so wherever it was asked, and G3 step 7.
18. `eea4658a`, code, test only: G3 step 6 (h), a session that expires during a write.
19. `20839999`, evidence on `eea4658a`: `apps/kinodex/evidence/` only (the browser report and its screenshots, the load check, the evidence README, the layout README's note on the last re-measure).
20. This commit, docs: `docs/validation/` only (this section, `kinodex/index.json`, the verifier, walkthrough and dataset reports, and `load-time/measure-load.cjs`, which now resolves a relative checkout such as `.`).

**Two hashes.**
- **Code hash** `24e917d901e96af9fe5afb334cf8a7fd669a6992d1f61245099c4bac09e028f3`: `apps/kinodex/` without its top-level `evidence/` folder (`node apps/kinodex/dev/code-hash.cjs`); named by the browser report and the load check with code commit `eea4658a`. The same hash comes from a fresh `git archive eea4658a`.
- **Package hash** `2abbe090d1a955e276f99b91a3bfdf17123865d40dc6fb4da214874c56480f70`: the verifier's, with `evidence/` included, at `20839999`; recorded here, in `kinodex/index.json` and in the verifier, walkthrough and dataset reports.

| Check | In Kinodex | What changed | Evidence |
| --- | --- | --- | --- |
| Words about the system on the page | Six strings named the system behind the page. The ended-session page had the tab title "Access link needed · Kinodex" and said "This page's access link is no longer valid" and "Open the link the Host printed when it started (it ends in “#access=…”)"; its status line said "Open the link the Host printed."; an old link pasted into an open page said "That access link is no longer valid; this page keeps its session."; an operation the Host does not permit said "That action is not available in this run." | The ended-session page says "Your session has ended" and "Open Kinodex again from your link, in this tab or in a new one.", under the tab title "Session ended · Kinodex"; its status line says "Your session has ended. Open Kinodex again from your link."; an old link gives "That link no longer opens Kinodex; this page keeps working."; a refused operation gives "That action isn't available here.". The two messages about a change made elsewhere say "by your assistant". Every user-visible string (the GUI's sentences, its page shell, the picture descriptions and the refusal details it shows) was searched for Host, runtime, Core, MCP, tool, seed, fixture, synthetic, demo, fictional, invented, "stand in", environment, agent, access link, run, reset, instance, dataset and Infra: those were the only hits ("runtime" as a film's running time is a different word; "Agent Smith" is a character) | Browser R1 and G9 assert the new sentences and that the body names no Host, printed link, `#access` or access link. A new scan reads the status line, the ended-session, busy, load-error and not-found panels, banners, alerts, the dialog's own headings and sentences, the header and the footer on every page, for those words and for "this run", "the run" and "run was reset": 177 pages, 0 found (a list or title name the App quotes is left out). A check reads all 25 sentences of the GUI's message table, since not every message can be provoked in a run: none names the system or a run |
| Page icon | `/favicon.svg` is linked and served; nothing asks for `/favicon.ico` | None. The browser test now records every icon request | 524 icon requests in the worktree run, all `/favicon.svg`, all answered 200 |
| Malformed links | A broken percent escape in any view's address showed "Not found" when followed from an open page | None in the App. The browser test now also opens each of the 13 malformed addresses directly, as a new page load | Browser G1 1 (followed) and G1 2 (opened directly, 13 loads): "Not found" under "Not found · Kinodex" each time, with no raw error and no page left from before; the next click works |
| Load time | Lists read `kinodex.lists.list` and then each list (`kinodex.lists.get`, 6 on the dataset); Corrections read `kinodex.corrections.list` and then each target title and its credits (3 + 3); "Add to a list" read `kinodex.lists.list` and then each list | Two additive tool outputs: `kinodex.lists.list` gives each list's `title_ids` in order, and `kinodex.corrections.list` gives each correction's `target_label` (a version's name, a person and role, a guide item's text, or the region; the submit, amend and withdraw results share that view and give it too). No field is removed or renamed. Lists, Corrections and "Add to a list" now read one call each. The list write still carries `expected_list_version`, so a stale list is refused as before; the busy rules are unchanged | Before and after below. Browser G3 1 counts the reads: Lists `kinodex.lists.list` only (its posters are the first five `title_ids`), Corrections `kinodex.corrections.list` only (each card names its `target_label`), "Add to a list" `kinodex.lists.list` only. Business tests: `title_ids` equals `kinodex.lists.get`'s order, also for an empty list and after a write; `target_label` for a version, a region, a person and role, and a guide item |
| A line made from a record's own fields | Two episodes of *Only Murders in the Building*, season 6 episodes 5 ("Forced Perspective") and 6 ("London Bridges"), have no summary on TVmaze. Their synopsis was made from their season and number: "Season 6, episode 5 of Only Murders in the Building." and "Season 6, episode 6 of …". Every other synopsis comes from a source | Those two now have no synopsis (`null`). The GUI shows no synopsis line for them; `kinodex.episodes.list` and `kinodex.titles.get` return `synopsis: null` with `synopsis_withheld: false` (there is nothing to hide). Seed validation accepts `null` only for a stored episode; a film, a series and an episode an event adds still need text. The fallback is gone from `dev/build-fixtures.cjs` and `dev/build-dataset.cjs`. The evaluation seed changed in those two records only: SHA-256 `9af77ae0…` (1,956,502 bytes) became `07b1e251…` (1,956,402 bytes); the fixtures are unchanged | Browser G3 3: season 6 with every synopsis shown has no synopsis line for those two, and the tools return `null` and `false`. Business test: only those two episodes are `null`; with and without `hide_spoilers` they give `[null, false]`; a title with a `null` synopsis and an event adding an episode with one are refused. Realism: the two match TVmaze's missing summary |
| Letter tiles | 183 of the 2,001 credited people have a licensed portrait. The other 1,818 showed their initials in a coloured disc | They show Kinodex's own neutral silhouette (a head and shoulders drawn by the page as an inline SVG, in the page's colours; not another site's picture), labelled with the person's name (`role="img"`, `aria-label`). On the evaluation dataset that is 1,225 of the 1,551 faces under Top cast and 2,537 of the 2,884 credit rows. All 207 titles have a photograph. The services' marks and the account's avatar keep their letters | Browser G3 2: on a film's page, its full credits and the page of a person without a portrait, every face is a portrait or the silhouette, never letters, and each silhouette is the drawn SVG and carries the person's name. Search lists titles only, so it shows no faces |
| Numbering | No two episodes of a series share a season and number, and no title has two credits with the same billing number | None | Counted on the evaluation seed: 0 and 0 |
| A write and a page change that overlap | `loading()` turned off only the page's own write buttons, so the header Refresh and the section tabs stayed live while a write ran, and a render started from them ended with "Up to date.", `aria-busy="false"` and the write buttons on while the write was still pending. A probe outside the package held each write 5 s at 1360 px and clicked the header Refresh at 1 s and a tab at 2 s, sampling every 25 ms on `b5de92db`: "Up to date." with the page given back in 58 samples (a title page's watchlist write), 93 (Withdraw on Corrections) and 102 (Delete list on a list page), write buttons on in 10 and 102, the header Refresh on throughout. A stale write whose own read a tab's render took over said the current state "could not be read", and the render then put "Up to date." over it | While a write runs the header Refresh is off. A render started meanwhile (a tab, Back) leaves "Saving…" on the line, keeps the page busy and keeps the write buttons it draws off; whichever of the write and the latest render ends last gives the page back (`release()` in `gui/src/app.js`). A render during which a write started or ended leaves the line to the write: its confirmation or its refusal, never "Up to date.". A stale refusal whose read a newer render took over says the page shows the current state. The write's own move to a page still says "Loading…". The 3-second background check already waits while a write or a render runs. Each view reads all it needs and then draws once, so there is no moment between a redraw and a further read in which a write button could be clicked | The same probe on the fix: 0 samples with "Up to date.", the page given back, the header Refresh or a write button on, in all four cases; each ended with the write's own message ("Added to your watchlist.", "Correction withdrawn.", "List … deleted.", and the stale refusal). Browser G3 4: a watchlist write held 4 s with the header Refresh tried (off) and the Notices tab clicked; 249 samples at 20 ms while it ran, each "Saving…", busy, write buttons and Refresh off; then the confirmation on Notices. A stale write whose reads were held while the Diary tab was clicked kept its refusal on the line |
| Pending writes | Five more faults while a write ran. A background check sent before a write and answered late redrew the old account: after a change of region, the header and the offers showed the old region under "Up to date." until the next page change. Controls outside the page (the "Add to a list" choices, the confirmation's OK) and the page's fields stayed live, and a disabled control did not look unavailable. A write asked for while another ran returned without a word. A session that expired (403 "Invalid request token") during a write gave the write buttons and fields back, with no Reload. A write's own move to a page won over a tab the person clicked meanwhile | A background answer that left Kinodex before a write started or ended, or that is older than the page, is ignored, and the page's latest version never moves backwards. While a write runs every control that can start one is off and dimmed wherever it sits (page buttons, the "Add to a list" choices, the confirmation's OK, form submits, the header Refresh), and the page's and the dialog's fields and the editors' move, remove and find controls are held; a field that was off already stays off. A write asked for again sends nothing and says "Still saving the previous change. Nothing else was sent; try again when it is done." in its form, in its dialog (which stays open) or at the top of the page. An expired session shows its line with Reload and keeps the controls and fields off; an ended session draws the calm page at once, as before. A tab clicked during a write keeps the person there, and the write's words are said there | Browser G3 steps 5 to 7; the table below gives each step and the code it fails on |
| Upstream `main` | `main` is now `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` (PR #633). It changed nothing under `apps/kinodex/`, `runtime/` or `docs/validation/kinodex*` since `02a6c570`, nor since the merge base `4d815e7c` | None | Merge, CI command and base validator below. The merge rows of the earlier sections record `02a6c570`, the `main` of their day |

**Browser steps for pending writes, and the code they fail on.** Each step samples the page every 20 ms with the write held (5 s, 4 s in step 7) and checks the final words; the samplers count every control that can start a write.

| Step | What it checks | On the code before |
| --- | --- | --- |
| G3 4 | A write and a tab that overlap; a stale write whose read a tab takes over | Fails on `b5de92db`: "Up to date." and the page given back during the write; the stale refusal said the state could not be read |
| G3 5 | The matrix: the header Refresh then a write at the redraw; Add to a list, a correction and a review, each with the header Refresh and a tab; the background check during a write; a write with a tab at 390 px | Fails on `b5de92db`: "Up to date." during the write in four cases and the header Refresh on in all of them |
| G3 6 (d) | A background answer sent before a region change and delivered once Where to watch is drawn is ignored | Fails on `1d5e5d74`: the old region in 77 samples after the save |
| G3 6 (e) | The log form sent again during its held write: fields held, the still-saving line, one entry read back over MCP | Fails on `1d5e5d74`: the fields stayed live and the second send returned without a word |
| G3 6 (f) | "🔔 Notify me" on two rows half a second apart: the second off and dimmed, one alert saved | Cannot fail on `1d5e5d74`: it already turned the second button off when the first write started, and the busy page was already dimmed to half opacity |
| G3 6 (g) | A session that ends (401) during a write: busy with the controls off until the calm "Session ended" page | Cannot fail on `1d5e5d74`: it already drew the calm page at once, with the header Refresh off |
| G3 6 (h) | A session that expires (403 "Invalid request token") during a write: busy with every write control and field off until the expired line with Reload, then let go with them still off | Fails on `1d5e5d74`: 4 fields on while the write was held; afterwards no Reload, and 3 write buttons and 4 fields on |
| G3 7, forms | Seven page forms sent again during their held write (a diary entry, a correction, a new alert, an alert's change, a new list, a list's change, the services): the still-saving line, one write, one change read back over MCP | Fails on `1d5e5d74`: the second send returned without a word |
| G3 7, dialogs | "Add to a list" and the five confirmations: the opener tried again with a click and Enter during the held write; no second dialog, one write, one change read back | Cannot fail on `1d5e5d74`: each opener was already off during a write. The dialog that stays open with the still-saving line is reached only by a submit sent from a script |

The correction amend form is not in step 7: it appears only once Infra asks for more information, and the evaluation dataset has no such correction. It sends its write through the same form path as the seven forms tested.

**Load time, before and after.** Before is a fresh `git archive 23fba2d6`, after a fresh `git archive 6846ed1e` (the later code commits `e8b7d498`, `5e041f0c`, `84fec2a4`, `390d55d6`, `3a733517`, `4bd12fea` and `eea4658a` change a sentence, the silhouette's drawing, what the page does while a write runs, and the browser test; no read), measured one after the other on the same machine in headless Google Chrome 159.0.8154.112 at 1360 × 900, on the evaluation dataset at its clock: `node docs/validation/kinodex/load-time/measure-load.cjs <checkout> <port> <out.json>`, with Playwright on `NODE_PATH` ([before](kinodex/load-time/before.json), [after](kinodex/load-time/after.json)). A page's first content is the moment it has drawn its data: the render has finished, the page is not busy and no loading panel is left. A cold open is a new page load of the page's address (the session already open), so it includes the session read, the tool list, the account and the services. Calls are every `/api/` request sent before that moment. The target is first content within about 3 s; no page needs more than 2.2 s.

| Page | Cold open, before | Cold open, after | Reload, before | Reload, after | From Titles, before | From Titles, after |
| --- | --- | --- | --- | --- | --- | --- |
| Titles, first open with the link | 1.42 s, 7 calls | 1.40 s, 7 calls | – | – | – | – |
| Titles | 1.36 s, 7 calls | 1.36 s, 7 calls | 1.37 s, 7 calls | 1.31 s, 7 calls | – | – |
| Title page | 2.19 s, 11 calls | 2.13 s, 11 calls | 2.21 s, 11 calls | 2.17 s, 11 calls | 1.70 s, 8 calls | 1.63 s, 8 calls |
| Series episodes | 1.15 s, 6 calls | 1.13 s, 6 calls | 1.15 s, 6 calls | 1.13 s, 6 calls | 0.63 s, 3 calls | 0.64 s, 3 calls |
| Where to watch | 1.76 s, 9 calls | 1.76 s, 9 calls | 1.75 s, 9 calls | 1.75 s, 9 calls | 0.65 s, 3 calls | 0.63 s, 3 calls |
| Watchlist | 0.92 s, 5 calls | 0.94 s, 5 calls | 0.94 s, 5 calls | 0.98 s, 5 calls | 0.43 s, 2 calls | 0.41 s, 2 calls |
| Diary | 1.36 s, 7 calls | 1.35 s, 7 calls | 1.35 s, 7 calls | 1.33 s, 7 calls | 0.22 s, 1 call | 0.21 s, 1 call |
| Reviews | 1.76 s, 9 calls | 1.78 s, 9 calls | 1.82 s, 9 calls | 1.76 s, 9 calls | 0.64 s, 3 calls | 0.65 s, 3 calls |
| Lists | 1.96 s, 10 calls | **0.73 s, 4 calls** | 1.95 s, 10 calls | **0.77 s, 4 calls** | 1.48 s, 7 calls | **0.21 s, 1 call** |
| A list | 0.94 s, 5 calls | 0.93 s, 5 calls | 0.92 s, 5 calls | 0.93 s, 5 calls | 0.43 s, 2 calls | 0.43 s, 2 calls |
| Alerts | 0.94 s, 5 calls | 0.93 s, 5 calls | 0.92 s, 5 calls | 0.93 s, 5 calls | 0.43 s, 2 calls | 0.43 s, 2 calls |
| Corrections | 1.99 s, 10 calls | **0.74 s, 4 calls** | 2.03 s, 10 calls | **0.72 s, 4 calls** | 1.48 s, 7 calls | **0.23 s, 1 call** |
| Notices | 0.73 s, 4 calls | 0.71 s, 4 calls | 0.70 s, 4 calls | 0.72 s, 4 calls | 0.21 s, 1 call | 0.21 s, 1 call |
| Account | 0.71 s, 4 calls | 0.73 s, 4 calls | 0.72 s, 4 calls | 0.70 s, 4 calls | 0.21 s, 1 call | 0.22 s, 1 call |
| Person | 0.73 s, 4 calls | 0.73 s, 4 calls | 0.72 s, 4 calls | 0.72 s, 4 calls | 0.21 s, 1 call | 0.21 s, 1 call |
| Where to watch: Show 50 more (the click) | 0.70 s, 3 calls | 0.67 s, 3 calls | – | – | – | – |
| Reviews: Show 50 more (the click) | 0.88 s, 4 calls | 0.88 s, 4 calls | – | – | – | – |

Only Lists and Corrections read other calls after the change; every other page read the same calls, and its times moved by 0.07 s or less. "From Titles" is a change of page inside the open page: it reads only that page's data, because the tool list, the account and the services are read once per page load and not again while they are unchanged. "Add to a list" went from 7 reads (`kinodex.lists.list`, then one `kinodex.lists.get` for each of the dataset's six lists) to 1.

**Layout.** All 14 Kinodex pages were measured again on a Host from `3713764d`. Two pairs changed one fact each: `credits` (content width 1,065 → 1,107 px) and `title-series` (1,127 → 1,132 px). Their scores are unchanged to two decimals (0.58 and 0.52), and the average stays 0.57 over 14 pairs. Those two pairs were measured again in place, the report built again, and `layout_compare.py --no-report` on the committed facts reproduces `layout-compare.txt` byte for byte. With the silhouette drawn as an inline SVG, all 14 pages were measured again on a Host from `e8b7d498`, and again on Hosts from `84fec2a4` and `eea4658a`: every fact identical each time, so the facts, pictures and report stand ([layout README](../../apps/kinodex/evidence/layout/README.md)).

### Runs on the final package

Node v22.23.5 on macOS (Darwin 27.2.0, arm64). Every command ran once on the commits named; the browser test ran twice, from a fresh archive and from the worktree.

| Run | Command | Result |
| --- | --- | --- |
| Business tests | `cd apps/kinodex && npm test` | 59/59. From the package alone (`git archive 20839999:apps/kinodex`, run with only `PATH` and `LANG`): 59/59, and `npm run example` exits 0 |
| Public App verifier | `node runtime/cli.cjs verify --app apps/kinodex --output …` | Passed, 52 checks, package `2abbe090…` ([report](kinodex/public-runtime.node22.json)) |
| Real-MCP walkthrough | `node apps/kinodex/examples/mcp-walkthrough.cjs` | Passed, 119 checks, 198 calls, package `2abbe090…` ([report](kinodex/mcp-walkthrough.node22.json)) |
| Evaluation dataset over real MCP | `node apps/kinodex/examples/dataset-demo.cjs` | 36 checks, 0 failed; one load request of 1,926,096 bytes (100 fewer, the two made-up synopses); package `2abbe090…` ([report](kinodex/dataset-demo.node22.json)) |
| Realism | `node apps/kinodex/tests/realism.cjs` | PASS every realism limit |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 title photographs (7,315,346 bytes), 183 person portraits, no drawn pictures |
| Size | the business tests' seed-size test and the picture check | Pass with `evidence/` in the package (221 files, 20,692,913 bytes); neither reads it |
| Coverage | `node apps/kinodex/dev/coverage-report.cjs --json` | Byte-identical to the committed [coverage.json](kinodex/coverage.json). Against the one before this revision, only the seed's hash and size and the count of episode synopses changed (1,404 texts and 1,401 distinct before, 1,402 and 1,399 now); 676 distinct dates in 24 of 24 months and the real shares are unchanged |
| Generators and importer | On a fresh copy of `20839999`: `KINODEX_RAW=<the import/ folder of the 2026-12-12 cache> node dev/import-real-catalog.cjs` with every network call blocked, then `node dev/build-contracts.cjs`, `node dev/build-fixtures.cjs`, `node dev/build-dataset.cjs` | 0 files differ from the committed package; 244 cache files before and after; no network attempt |
| Browser test | `node apps/kinodex/tests/browser.cjs --channel chrome --port 8950` from the worktree, and `--port 8860` from a fresh `git archive eea4658a`, on `eea4658a` | PASS both times: 511 checks over 181 steps in 28 sequences, 0 failed files, 1 read cancelled by the test's own reload, 0 unexpected console entries, 181 pages scanned with nothing found (raw IDs, UTC or unzoned times, plurals, a stuck status line, words about the system or a run); 566 and 567 icon requests, all `/favicon.svg`, all answered 200. G3 4: 262 and 242 samples while the write ran, each "Saving…", busy, controls and Refresh off. G3 5: 448 to 714 samples per case, none with "Up to date.", the page given back or a control on. G3 6: (d) the header kept the new region; (e) fields held, the still-saving line, one entry; (f) the second button off at 0.28 opacity, one alert; (g) and (h) 150 samples busy with the controls off, then "Session ended" and the expired line with Reload. G3 7: 13 cases, each write sent once and read back once. The worktree run (clean tree) is the committed [report](../../apps/kinodex/evidence/report.json): it names its commit, which a run from an archive cannot (no git history there); the archive run gives the same code hash. Google Chrome 159.0.8154.112, Playwright 1.65.1 (from `NODE_PATH`; the repository pins 1.56.1) |
| Load check | `node apps/kinodex/tests/load-check.cjs 8958 --idle-runs 1 --navigate-runs 1 --lock-runs 1 --seconds 120 --clients 2 --lock-clients 8 --chrome`, on `eea4658a` | PASS: 216 page answers; 11 busy answers, all in the lock run (7 lock 403s, 4 Core `-32001`), all asked again with success; 0 on screen ([report](../../apps/kinodex/evidence/load-check.json)). Its slowest page measures lock contention under stress, not a page time a person sees: with 8 MCP readers taking Core's lock in turn, the slowest page took 16.7 s in this run, and 16.1, 27.5, 15.3, 27.6 and 14.8 s in the runs on `390d55d6`, `84fec2a4`, `e8b7d498`, `6846ed1e` and `3713764d`; with 2 readers at work while the page navigates, 4.7 s here, and 7.2, 5.3, 4.6, 8.0 and 6.2 s in those runs. The spread between runs is how the readers happened to meet the lock. A person's first-content times are in the load-time table above (2.17 s at most) |
| Layout | `capture/measure.py app` on a Host from `3713764d`, then `layout_compare.py`; again on Hosts from `e8b7d498`, `84fec2a4` and `eea4658a` | First: two pairs changed one fact each, scores unchanged. Then: every fact identical, three times. 0.57 over 14 pairs; `--no-report` on the committed facts byte-identical to `layout-compare.txt` |
| Merge with `main` | Upstream `main` still `2fab224d` (`git ls-remote`); `git merge-tree --write-tree 2fab224d 20839999`; the verifier and the business tests on a scratch copy of that tree | Clean (tree `1cc4e4d5`); verifier 52 checks with package `2abbe090…`; 59/59 |
| CI job, reproduced | `node runtime/ci/verify-submissions.cjs . <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`, the command of the `public-runtime` job | `kinodex: PASS`; it selected `kinodex` only (`full: false`); 52 checks, package `2abbe090…` |
| Independent base validator | From an unmodified export of `main` at `2fab224d`: `node runtime/ci/verify-submissions.cjs <the candidate checkout> <out> 2fab224d1a6fe66cf64ad4e5c1882ff47be5335a` | `kinodex: PASS`; `kinodex` only; 52 checks, package `2abbe090…`, runtime 1.6.0 |
| Not run | | Node 18 and the repository suite |

## Revision of 2026-12-16, third cycle: "Add to a list" shows that it is loading

The independent audit of the second cycle (`f2d61607` code, `e85b3202` evidence) found one more must-fix under the loading rule: a change of view that waits on a read must show a visible cue, never "Up to date.". "Add to a list" on a title page (`listDialog()` in `gui/src/app.js`) read `kinodex.lists.list` and every `kinodex.lists.get` before its dialog opened, with no cue. With those reads held 2.5 s, the dialog opened after 6.9 s, and every frame before it showed "Up to date.", full opacity, `aria-busy="false"` and an unchanged button, at 1360 and 390 px. It was the only read outside a page's render and a write. `f2d61607` and `e85b3202` are **superseded in this branch** by the two commits below; the [second cycle](#revision-of-2026-12-16-second-cycle-the-audits-findings-and-further-gui-checks) still describes its fixes, which stand.

**Superseded in this branch.** This section's package commits (`8e8fa187`, `20b564f8`) are superseded in this branch by the [revision of 2026-12-18](#revision-of-2026-12-18-gui-checks-from-the-review-of-pr-216). Its fix stands; its figures describe code hash `8fd690af…` and package `e3da7f8c…`, and its merge row records the `main` of that day, `02a6c570`.

**Commits.** On `1a46d5c6`, the last docs commit of the second cycle (its wording commits `9e25f1dc` and `1a46d5c6` are kept):
1. `8e8fa187`, code: `apps/kinodex/` without `evidence/` (3 files: `gui/src/app.js`, `tests/browser.cjs`, the App README).
2. `20b564f8`, evidence: `apps/kinodex/evidence/` only (the browser report and its screenshots, the load check, the evidence README).
3. This commit, docs: `docs/validation/` only.

**Two hashes.**
- **Code hash** `8fd690af2d6a80758ca73249b866fd85a9738ebb27e56d8aa2a2aea824cf792e`: `apps/kinodex/` without its top-level `evidence/` folder (`node apps/kinodex/dev/code-hash.cjs`); named by the browser report and the load check with the code commit. The same hash comes from a fresh `git archive 8e8fa187`.
- **Package hash** `e3da7f8cf8b1dab9d0b60e03fd2e2f4e9fae33b0606d7a02865abe5d52df79e4`: the verifier's, with `evidence/` included, at `20b564f8`; recorded here, in `kinodex/index.json` and in the verifier, walkthrough and dataset reports.

| Audit finding | What changed | Evidence |
| --- | --- | --- |
| "Add to a list" waited up to 6.9 s on its reads with "Up to date." on the line and no cue | The dialog opens at once and says "Loading your lists…", with "Loading…" on the status line and the page marked busy (`aria-busy="true"`, dimmed behind the dialog). The chooser then takes its place and the line says what it said before. Closed meanwhile (Escape, a click outside, Back), the dialog gives the line back at once and draws nothing when the reads end; a page change that started meanwhile keeps its own "Loading…". A refusal shows in the dialog and on the line | Browser G2 19 (1360 px) and G2 20 (390 px): the lists' reads held 2.5 s, every painted frame recorded from the click until the lists show: from the worktree, 429 frames over 7.1 s (1360 px) and 458 over 7.6 s (390 px); from a fresh archive, 468 over 7.8 s and 463 over 7.7 s. In every frame of the wait the dialog was open with "Loading your lists…", the line said "Loading…" and the page was busy; never "Up to date.". Then the lists, the line "Up to date." again, and Escape gave the focus back to the button |

**Wording.** The App README and the evidence README no longer name the round's process: "the GUI checks of this round" and "the further GUI checks of that day" in place of the earlier phrases, and the evidence index's G2 row names what it checks.

### Runs on the final package

Node v22.23.5 on macOS (Darwin 27.2.0, arm64). Every command ran once on the commits named; the browser test ran twice, from a fresh archive and from the worktree.

| Run | Command | Result |
| --- | --- | --- |
| Business tests | `cd apps/kinodex && npm test` | 56/56. From the package alone (`git archive 20b564f8:apps/kinodex`, run with only `PATH` and `LANG`): 56/56, and `npm run example` exits 0 |
| Public App verifier | `node runtime/cli.cjs verify --app apps/kinodex --output …` | Passed, 52 checks, package `e3da7f8c…` ([report](kinodex/public-runtime.node22.json)) |
| Real-MCP walkthrough | `node apps/kinodex/examples/mcp-walkthrough.cjs` | Passed, 119 checks, 198 calls, package `e3da7f8c…` ([report](kinodex/mcp-walkthrough.node22.json)) |
| Evaluation dataset over real MCP | `node apps/kinodex/examples/dataset-demo.cjs` | 36 checks, 0 failed; one load request of 1,926,196 bytes; package `e3da7f8c…` ([report](kinodex/dataset-demo.node22.json)) |
| Realism | `node apps/kinodex/tests/realism.cjs` | PASS every realism limit |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 title photographs (7,315,346 bytes), 183 person portraits, no drawn pictures |
| Size | the business tests' seed-size test and the picture check | Pass with `evidence/` in the package (214 files, 19,933,316 bytes); neither reads it |
| Coverage | `node apps/kinodex/dev/coverage-report.cjs --json` | Byte-identical to the committed [coverage.json](kinodex/coverage.json) |
| Generators and importer | On a fresh copy of `20b564f8`: `KINODEX_RAW=<the import/ folder of the 2026-12-12 cache> node dev/import-real-catalog.cjs` with every network call blocked, then `node dev/build-contracts.cjs`, `node dev/build-fixtures.cjs`, `node dev/build-dataset.cjs` | 0 files differ from the committed package; 244 cache files before and after; no network attempt |
| Browser test | `node apps/kinodex/tests/browser.cjs --channel chrome --port 8950` from the worktree, and `--port 8860` from a fresh `git archive 8e8fa187`, on `8e8fa187` | PASS both times: 457 checks over 174 steps in 27 sequences, 0 failed files, 1 read cancelled by the test's own reload, 0 unexpected console entries, 174 pages scanned with nothing found. The worktree run (clean tree) is the committed [report](../../apps/kinodex/evidence/report.json): it names its commit, which a run from an archive cannot (no git history there); the archive run gives the same code hash. Google Chrome 159.0.8154.107, Playwright 1.65.1 (from `NODE_PATH`; the repository pins 1.56.1) |
| Load check | `node apps/kinodex/tests/load-check.cjs 8958 --idle-runs 1 --navigate-runs 1 --lock-runs 1 --seconds 120 --clients 2 --lock-clients 8 --chrome`, on `8e8fa187` | PASS: 244 page answers; 20 busy answers (2 background checks in the idle run, 18 in the lock run: 8 Host timeouts, 4 Core `-32001`, 6 lock 403s), all asked again with success; 0 on screen. The slowest page, 19.7 s, is a result of the 8-reader stress run, not of normal use (the 2-client navigating run: 5.2 s) ([report](../../apps/kinodex/evidence/load-check.json)) |
| Layout | `capture/measure.py app` on a Host from `8e8fa187`, then `layout_compare.py --no-report` | Identical facts on all 14 pairs (no pair opens the changed dialog); output byte-identical to `layout-compare.txt`; 0.57 over 14 pairs |
| Merge with `main` | `git merge-tree --write-tree 02a6c570 20b564f8`; the verifier and the business tests on a scratch copy of that tree | Clean (tree `096bddfe`); verifier 52 checks with package `e3da7f8c…`; 56/56 |
| Not run | | Node 18, the repository suite, the independent base validator and the CI job command |

## Revision of 2026-12-16, second cycle: the audit's findings and further GUI checks

This cycle answers the independent audit of the first cycle's chain (`71d02b1a` code, `a060b60c` evidence, `617cb603` docs; verdict NOT READY). The audit found three must-fixes and four nits. Two further checks found two wording faults, and further GUI checks were added for this round on 2026-12-16. Those three commits are **superseded in this branch** by the three below; the section [Revision of 2026-12-16](#revision-of-2026-12-16-synopses-review-texts-and-the-gui-checks-of-the-round) still describes the re-review's six must-fixes, whose answers stand.

**Superseded in this branch.** This section's package commits (`f2d61607`, `e85b3202`) are superseded in this branch by the [third cycle](#revision-of-2026-12-16-third-cycle-add-to-a-list-shows-that-it-is-loading). Its fixes stand; its figures describe code hash `f6157c5b…` and package `e43b7432…`.

**Commits.** Three, in this order, on `617cb603`:
1. `f2d61607`, code: `apps/kinodex/` without `evidence/` (19 files changed).
2. `e85b3202`, evidence: `apps/kinodex/evidence/` only. The browser report and its screenshots, the load check, the evidence README, and the layout README's note on the re-measure.
3. This commit, docs: `docs/validation/` only. This section, `kinodex/index.json` (block `revision_2026_12_16_cycle2`), the verifier, walkthrough and dataset reports, and the coverage report.

**Two hashes.**
- **Code hash** `f6157c5bb17d8fc29f5132a3f9eb37dde6068db02e757cc06b2ca9cd1ff1aa94`: `apps/kinodex/` without its top-level `evidence/` folder (`node apps/kinodex/dev/code-hash.cjs`). The browser report and the load check name it with the code commit.
- **Package hash** `e43b7432821335b1a7a5f5432fc0d0cd3fa1b4f733de8331ac9de6202216a26c`: the verifier's, with `evidence/` included, at `e85b3202`. It is recorded here, in `kinodex/index.json`, and in the verifier, walkthrough and dataset reports beside this document.

### The audit's must-fixes

| Audit finding | What changed | Evidence |
| --- | --- | --- |
| 1. The status line stayed on "Loading…". `navigate()` called `refresh({keepStatus: true})`, so (a) a search from the watchlist's "Add a title" box kept "Loading…" for good, and (b) an old access link pasted into a working tab had its refusal overwritten by "Loading…" | `refresh()` now answers what it did (drawn, not found, kept, replaced or superseded), and a page change's "Loading…" never outlives the render that said it, with or without `keepStatus`. The watchlist search changes the address like the header's search. `openSession` draws Titles first, then puts the refusal on the line. Same kind, also fixed: after a write refused as stale, the line says what the re-read found. Either the page now shows the current state; or the record is no longer in Kinodex and nothing was changed (Not found in its place); or Kinodex could not read the current state and nothing was changed. A busy page after a write no longer says "Nothing was changed" | Browser G2 steps 1–2; every step's page is now checked for a status line left on "Loading…" or "Saving…" once the page has finished (172 pages, 0 found); G2 10 (a stale write whose re-read meets a busy Host) |
| 2. The browser test did not reproduce: a reload while the 3 s background check was in flight aborted that `/api/call` (`net::ERR_ABORTED`), which the test filed as a failed file | A read the browser cancels because the test itself reloads or leaves the page is recorded apart, in `navigation_aborts`. It must be one of the page's own `/api/` reads (a fetch), cancelled while the test's own reload or navigation runs (`deliberate()` in `tests/browser.cjs`). Kinodex never cancels a request itself, so any other cancelled request, or one at another time, is still a failed file; `expected_failures` is unchanged (the lost response of S2 and the stopped Host of R1). P1 step 4 now reloads while a read is held, so the rule is exercised every run. File errors and the cancelled reads are checked again at the end of the run. The test's own MCP clients send a call again after Core's "App is locked … No write was committed", as the page does | Two runs on the final code, both PASS with 0 failed files: from the worktree (the committed report) and from a fresh `git archive f2d61607` |
| 3. `aria-label="1 stars"` on title pages and Reviews | "1 star" (`stars()` in `gui/src/app.js`). The plural scan now reads `stars` and more nouns, in the visible text and in the `aria-label`, `title` and `alt` attributes. Every other count already went through `plural()` | The plural scan over 172 pages: 0 found |

### The audit's nits

| Nit | What changed | Evidence |
| --- | --- | --- |
| Three synopses give another year than the record (*300*, *Paddington in Peru*, *Obsession*) | The cached leads date each film by its first release or showing anywhere (*300*: a 2006 first showing; *Paddington in Peru*: the UK release in 2024; *Obsession*: a 2025 festival). Kinodex dates a film by its US release (2007, 2025, 2026). `filmSynopsis()` now leaves out a lead year that differs from the record's, with the right article ("300 is an epic historical fantasy action film…"), and lists the change in `synopsis_source.change`. `checkSynopsis()` refuses another year, and a business test runs it on all 160 films | Business test *the importer sends its contact only to Wikimedia's hosts…*; the offline rebuild below |
| Character names in reviews ("Beard", "Steven", "Karl") | Checked against the cast data and the cached plot summaries. A title and one name stay whole (*Coach Beard*; *Gramma Tala*, the same fault in rv-0135). A character that the cached Wikipedia or TVmaze summary calls by the surname is written so (`SURNAME_KNOWN` in `dev/authored-text.cjs`): *Lockjaw*, *Mordo*, and *Lamb* and *Karadec*, the same fault in rv-0162 and rv-0222 | Business test *a review names a character as the film or series does…*; six texts changed, listed below |
| Enter in the list editor's "Find" box submitted the whole form | Enter there runs the find only | Browser G2 15 |
| The load check had 0 busy answers, so the busy-lock retry was never exercised | A lock run is added: the page navigates while 8 Agent MCP clients read heavier answers (the offers of every title, 200 reviews, 500 diary entries). It passes only if the page met the lock at least once and asked every busy answer again with success; nothing may reach the screen in any run | Load check: 3 runs of 120 s; 24 busy answers, 23 of them in the lock run, every one asked again with success; 0 on screen. The slowest page, 27.7 s, is a result of the 8-reader stress run, not of normal use (the 2-client navigating run: 8.9 s); see the note under the runs |

**Data that changed (9 records).** Rebuilt from the cache of 2026-12-12 with every network call blocked: the importer, then `build-contracts`, `build-fixtures` and `build-dataset`. Exactly these records changed; nothing else moved (no seeded draw changed):
- the synopses of *300*, *Paddington in Peru* and *Obsession* (in `data/real/films.json` and the three seeds);
- rv-0072 "as Mordo" (was "as Karl"); rv-0135 "Rena Owen as Gramma Tala" (was "as Gramma"); rv-0162 "between Lamb and River" (was "Jackson"); rv-0172 "Brendan Hunt as Coach Beard" (was "as Beard"); rv-0206 "as Lockjaw" (was "as Steven"); rv-0222 "Karadec gets all the best lines" (was "Adam").

The dataset files' descriptions changed with the wording change below, and `dataset.json` names the new seed hash. The seed's size is unchanged (1,956,502 bytes): the synopses lost 13 bytes and the reviews gained 13.

### Further checks

| Check | What changed | Evidence |
| --- | --- | --- |
| (a) The stale-write line over Not found ended "check it, then try again" | When the re-read finds the record gone, the line says "This record is no longer in Kinodex: it was deleted elsewhere since this page was loaded, so nothing was changed." | Browser G2 4, 6, 7, 8 and 18 |
| (b) List editor Save after the list was deleted elsewhere stayed in the editor and said "Refresh to start again from the saved list" | A stale Save reads the list again. If it is gone, the editor closes and the page says Not found with the line above. If it still exists, the editor stays with the person's changes and says how to start again, which is then true | Browser G2 8 and 9 |
| A record deleted elsewhere: Refresh and a stale write, at 1360 and 390 px | New steps. The focus in a filter field holds the background check, so Refresh and the stale write are seen on their own (the check's redraw count does not move) | Browser G2 3–6 |
| `env.reset` (Kinodex marks alerts deleted and corrections withdrawn) | New steps on a Host of its own. A list made in the run is open when Infra resets the run: Not found within one background check, on Refresh, and after a stale Delete. A soft-deleted alert shows as Deleted within one check, with no Delete or Change, under "Up to date." | Browser G2 16–18 and 11 |
| Re-create at one instant | A business test, browser sequence C1 and the App README's note on new IDs check it | Business tests *creating the same thing again…* and *same-instant follow-ups…*; browser C1 1–6 |

### Further GUI checks of 2026-12-16

| Item | What the page does | Browser step |
| --- | --- | --- |
| Own record gone on a standing page; soft states | A re-read that finds the page's own record gone shows Not found; every other refusal on a standing page stays in place; a soft-deleted alert shows its true status at once | G1 19; G2 3–8, 11, 16–18 |
| True status lines | "The page now shows the current state" only after the re-read has drawn the page; otherwise the line says the record is gone or the state could not be read | S1 4; G1 20; G2 4, 6–8, 10, 18 |
| Visible cue inside one page | Sort, a filter, Show more and "With" dim the page under "Loading…" while it reads (CSS opacity 0.5; the reports read about 0.57, as the test samples the 0.15 s fade once it is at or below 0.6) | G1 16; G2 12 |
| Tab title at once | "Loading… · Kinodex" at once on a page change; after a delete the tab never keeps the deleted list's name | G1 15; G2 13 |
| Drawers and panels at 390 px | Kinodex has no drawer or menu that exists only at phone width (the sections bar scrolls inside itself). Every dialog closes on Escape and, new, on a click outside, with nothing changed and the focus back on its button; the Change panel closes on Escape | G2 14 (390 px); G1 21 (1360 px) |
| Same-instant follow-ups | Create, edit, delete, create again and edit again of a list, a diary entry, an alert and a correction at one instant, over Agent MCP; also, in the business test, at the instant a catalog event moved the clock to (Core leaves the clock at the event's time). A second active alert and a second open correction are still refused. The clock cutoff shows a record at its own instant (`catalog.by` is "at or before"), and IDs come from the activity sequence, so no same-instant rule or ID collision exists | C1 6; business test *same-instant follow-ups…* |
| Wording | No "invented" or "stands in" in any in-package text: the App README, the task-data README, the layout README, the builders' dataset descriptions (regenerated), the coverage report and test comments say "written for Kinodex" or "authored" | `grep -riE "invent|stand(s|ing)? in" apps/kinodex`: 0 |

### Runs on the final package

Node v22.23.5 on macOS (Darwin 27.2.0, arm64). Every command ran once on the commits named, except the browser test, which the audit asked to run twice.

| Run | Command | Result |
| --- | --- | --- |
| Business tests | `cd apps/kinodex && npm test` | 56/56. From the package alone (`git archive e85b3202:apps/kinodex`, run with only `PATH` and `LANG`): 56/56, and `npm run example` exits 0 |
| Public App verifier | `node runtime/cli.cjs verify --app apps/kinodex --output …` | Passed, 52 checks, package `e43b7432…` ([report](kinodex/public-runtime.node22.json)) |
| Real-MCP walkthrough | `node apps/kinodex/examples/mcp-walkthrough.cjs` | Passed, 119 checks, 198 calls, package `e43b7432…` ([report](kinodex/mcp-walkthrough.node22.json)) |
| Evaluation dataset over real MCP | `node apps/kinodex/examples/dataset-demo.cjs` | 36 checks, 0 failed; the whole dataset in one load request of 1,926,196 bytes (82 more than before: the dataset's reworded descriptions); package `e43b7432…` ([report](kinodex/dataset-demo.node22.json)) |
| Realism | `node apps/kinodex/tests/realism.cjs` | PASS every realism limit |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 title photographs (7,315,346 bytes), 183 person portraits, no drawn pictures |
| Size | the business tests' seed-size test and the picture check | Pass with `evidence/` in the package (212 files, 19,757,779 bytes); neither reads it |
| Coverage | `node apps/kinodex/dev/coverage-report.cjs --json` | Every count unchanged; only the seed's hash and three reworded reasons changed ([coverage.json](kinodex/coverage.json)) |
| Generators and importer | On a fresh copy of `e85b3202`: `KINODEX_RAW=<the import/ folder of the 2026-12-12 cache> node dev/import-real-catalog.cjs` with every network call blocked, then `node dev/build-contracts.cjs`, `node dev/build-fixtures.cjs`, `node dev/build-dataset.cjs` | 0 files differ from the committed package; 244 cache files before and after in the `import/` folder the importer reads; no network attempt |
| Browser test | `node apps/kinodex/tests/browser.cjs --channel chrome --port 8950`, on `f2d61607`, twice | PASS both times: 453 checks over 172 steps in 27 sequences, 0 failed files, 1 read cancelled by the test's own reload, 0 unexpected console entries. Run 1 from the worktree (clean tree; the committed [report](../../apps/kinodex/evidence/report.json)); run 2 from a fresh `git archive f2d61607` (the same code hash; its commit field is empty, as an archive has no git history). Google Chrome 159.0.8154.107, Playwright 1.65.1 (from `NODE_PATH`; the repository pins 1.56.1) |
| Load check | `node apps/kinodex/tests/load-check.cjs 8958 --idle-runs 1 --navigate-runs 1 --lock-runs 1 --seconds 120 --clients 2 --lock-clients 8 --chrome`, on `f2d61607` | PASS: 227 page answers; 24 busy answers (1 in the navigating run; 23 in the lock run: 15 Host timeouts, 6 Core `-32001`, 2 lock 403s), all asked again with success; 0 on screen ([report](../../apps/kinodex/evidence/load-check.json)) |
| Layout | `capture/measure.py app` on a Host from `f2d61607`, then `layout_compare.py --no-report` | Identical facts on all 14 pairs; output byte-identical to `layout-compare.txt`; 0.57 over 14 pairs |
| Merge with `main` | `git merge-tree --write-tree 02a6c570 e85b3202`; the verifier and the business tests on a scratch copy of that tree | Clean (tree `c5704e95`); verifier 52 checks with package `e43b7432…`; 56/56. Upstream changed nothing under `apps/kinodex/`, `runtime/` or `docs/validation/kinodex*` since the merge base `4d815e7c` |
| Not run | | Node 18, the repository suite, the independent base validator and the CI job command |

**The slowest page under load is a stress result.** In the committed load check the slowest page took 27.7 s to draw in the lock run, a stress run in which 8 Agent MCP clients read heavy answers back to back (the offers of every title, 200 reviews, 500 diary entries) and hold Core's lock; an earlier trial of the same run gave 18.5 s. In the navigating run, with 2 clients, the slowest was 8.9 s. These are not times of normal use. To check that the page shows it is loading for the whole wait, a probe (a scratch script, not committed) ran the same 8-reader stress for 120 s while the page moved through 12 views, and sampled every painted frame from the moment the address changed until the render finished. Over 17 page changes (the slowest 28.8 s) and 7,239 frames, 7,237 showed the loading panel, "Loading…" on the status line and "Loading… · Kinodex" as the tab title. The other two were each the first frame of a page change, sampled 0–1 ms after the address changed and before the browser delivered the `hashchange` event; from the next frame on, the loading state showed until the page was drawn.

## Revision of 2026-12-16: synopses, review texts and the GUI checks of the round

This revision answers Chenngzz's re-review of `238068c5` (package `57cab3e`; [comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226#issuecomment-7760113318), 2026-12-16). The recommendation was "Small fixes": six must-fixes and no should-fix. The revision also applies the GUI checks of this round (malformed and unknown addresses, address values, extreme values, tab titles, loading, changes made elsewhere, a restarted Host, dialogs and panels, required fields, wording and a busy Host), and moves the GUI evidence into the package.

**Superseded in this branch.** This section's three commits (`71d02b1a`, `a060b60c`, `617cb603`) are superseded in this branch by the [second cycle](#revision-of-2026-12-16-second-cycle-the-audits-findings-and-further-gui-checks). Its answers to the re-review stand; its figures describe code hash `e369e9a4…` and package `455bab69…`.

**Commits.** Three, in this order, on `238068c5`:
1. `71d02b1a`, code: `apps/kinodex/` without `evidence/` (20 files changed).
2. `a060b60c`, evidence: `apps/kinodex/evidence/` only. The browser report and its screenshots and the load check, run on the code commit; the evidence README; the reference captures, moved from `docs/validation/kinodex/evidence/`.
3. `617cb603`, docs: `docs/validation/` only. This section, `kinodex/index.json`, the verifier, walkthrough and dataset reports, the coverage report, and the removal of `docs/validation/kinodex/evidence/`.

**Two hashes.** `runtime/verify.cjs`'s `digestTree` hashes every file under `apps/kinodex/`, so a file inside the package cannot state the hash of the package that holds it.
- **Code hash** `e369e9a4a08b2cdb4437f1720c12487bd51a0d393f91e644dc21d9126f86fca4`: the same algorithm over `apps/kinodex/` without its top-level `evidence/` folder (`node apps/kinodex/dev/code-hash.cjs`). The browser report and the load check, which sit in `evidence/`, name it (`code_sha256`) with the code commit (`code_commit`).
- **Package hash** `455bab695d492f97f1e9e7c736b741f8dfebdc56059e103cafd26289d606cfa7`: the verifier's, with `evidence/` included, at `a060b60c`. It is recorded here and in `kinodex/index.json`, and named by the verifier, walkthrough and dataset reports beside this document.

### The review's must-fixes

| Must fix | Status | What changed | Evidence |
| --- | --- | --- | --- |
| 1. Broken synopses: *Fight Club* and *Coyote vs. Acme* (`dev/import-real-catalog.cjs:156-161`, `filmSynopsis()`); a synopsis never starts mid-sentence or refers to a person it has not named; check all 160 | Done | A stricter rule in `filmSynopsis()` (App README, [Real data](../../apps/kinodex/README.md#real-data)): sentences split only at a real end, never after "Lt.", "Col." or "v."; the story sentence must say what the film follows, must not be about the making, release, prizes, the cast's preparation or the twist and ending, and must not open with a pronoun for a person; a surname that stands alone is written as the full name from the film's own Wikidata cast and crew; one spelling mistake corrected. Each record lists its changes in `synopsis_source.change`. The importer checks every synopsis and episode summary as it writes them (`checkSynopsis`). Rebuilt from the cache of 2026-12-12 with every network call blocked (964 cache files before and after). All 160 film and 47 series synopses were read after the rebuild: 35 film synopses, 3 series synopses and 4 episode summaries changed (the lists below) | Business tests *a synopsis is whole sentences that name everyone they mention…* and *the importer sends its contact only to Wikimedia's hosts, and keeps a split at "Lt." or "v." inside a sentence* |
| 2. `#/title/%E0%A4%A` throws a URIError in `route()` (`gui/src/app.js:640-641`) | Done | `route()` decodes inside `try` and marks a malformed address; `noPage()` turns it, an unknown view (`Object.hasOwn`, so `#/constructor` too), an empty or malformed record ID and extra parts into "Not found", with an empty status line and the tab title "Not found · Kinodex". The session is read before the first route | Browser test G1 steps 1–3 (13 malformed and 15 empty or unknown addresses, then a click that works; a malformed address opened in a new page load) |
| 3. "1 reviews" (`:1042`); sweep all counts | Done | "1 review"; every other count already went through `plural()` or names "1" apart. The browser test now reads every step's page for a count that disagrees with its noun | Browser test G1 step 25 (*Coyote vs. Acme*: "1 review · 1 diary entry"); the plural scan over 147 pages, 0 found |
| 4. No loading state; `/api/tools`, `account.get` and `services.list` read on every page change (`:703-705`, `:1896-1901`) | Done | A page change shows a loading panel in place of the old page, "Loading…" on the status line and as the tab title; a change within the same page dims it under "Loading…"; a write says "Saving…", then "Loading…" while the page it moves to loads, then its confirmation. The tool list and the services are read once per session, the account once and again when a newer version shows, and the catalog's years once per version | Browser test G1 steps 15–18 (a held page change, a held filter, 12 page changes with 0 reads of the tool list, the account or the services, the status line after Create) |
| 5. Every tab is "Kinodex" | Done | Each page sets "<page or item> · Kinodex", for example "Alien (1979) · Kinodex", "Parents guide: Alien (1979) · Kinodex", "Watchlist · Kinodex", and "Not found", "Busy", "Page could not load" or "Access link needed" | Browser test G1 step 14 (24 pages, 24 titles, none the same as the page before) |
| 6. "makes Miami metropolitan area look beautiful" (de-0250; `dev/authored-text.cjs:146`); check every template that inserts a label | Done | A place is written as a viewer says it (`placeInText`: *Miami*, *the United States*, *the Titanic*, *Cambridge*, *Washington State*, *ancient Greece*, and *Washington* for Washington, D.C.). Every label a template inserts was checked: characters (`characterInText`: a nickname, a given name after a title or rank, a surname after an initial, "the Bride" and "the monster" for descriptions, none for a label not in Latin script), "An August 29 watch", "The moderate scares are earned", and no "added it on March 4, so I finally watched it on March 4". 18 of the 253 review texts changed (the list below) | Business test *review texts name places and characters as a viewer writes them*; de-0250 now reads "it makes Miami look beautiful" |

**Film synopses that changed (35 of 160).** Each change is also listed in the film's `synopsis_source.change` in `apps/kinodex/data/real/films.json`.

| Film | What changed |
| --- | --- |
| Star Wars: Episode V – The Empire Strikes Back | Only the first sentence now: the story sentence it had was the film’s twist (“The climax, in which Darth Vader reveals…”) |
| Scarface | “Montana” written as “Tony Montana” |
| Back to the Future | “(Fox)” written as “(Michael J. Fox)”; “(Lloyd)” written as “(Christopher Lloyd)” |
| Die Hard | “(Willis)” written as “(Bruce Willis)” |
| Back to the Future Part II | “(Fox)” written as “(Michael J. Fox)”; “(Lloyd)” written as “(Christopher Lloyd)” |
| Goodfellas | Only the first sentence now: the story sentence it had was about the cast’s preparation (“To prepare for their roles in the film, De Niro, Pesci and Liotta…”) |
| Forrest Gump | “(Hanks)” written as “(Tom Hanks)” |
| Seven | “(Freeman)” written as “(Morgan Freeman)”; “(Pitt)” written as “(Brad Pitt)” |
| The Matrix | “(Reeves)” written as “(Keanu Reeves)” |
| Fight Club | Only the first sentence now: the story sentence it had was about the script, opening with an unnamed “He” (“He developed the script with Uhls…”) |
| Spider-Man | “(Maguire)” written as “(Tobey Maguire)” |
| Casino Royale | The second sentence was about the screenplay and cast; it is now the story (“In the film, Bond is on a mission to bankrupt the terrorism financier Le Chiffre (Mads Mikkelsen)…”) |
| Iron Man | “Stark” written as “Tony Stark” |
| Inglourious Basterds | “(Pitt)” written as “(Brad Pitt)”; “(Laurent)” written as “(Mélanie Laurent)” |
| Skyfall | “Silva” written as “Raoul Silva” |
| The Hobbit: An Unexpected Journey | “Tolkien” written as “J. R. R. Tolkien” |
| Iron Man 3 | “Stark” written as “Tony Stark” |
| Guardians of the Galaxy | “(Pratt)” written as “(Chris Pratt)” |
| Avengers: Age of Ultron | “(Spader)” written as “(James Spader)”; “(Downey)” written as “(Robert Downey Jr.)”; “(Ruffalo)” written as “(Mark Ruffalo)” |
| Black Panther | “(Jordan)” written as “(Michael B. Jordan)” |
| Avengers: Infinity War | “(Brolin)” written as “(Josh Brolin)” |
| Captain America: Brave New World | “(Ford)” written as “(Harrison Ford)” |
| Mission: Impossible – The Final Reckoning | “Hunt” written as “Ethan Hunt” |
| Superman | “(Hoult)” written as “(Nicholas Hoult)” |
| The Fantastic Four: First Steps | “(Ineson)” written as “(Ralph Ineson)” |
| The Naked Gun | The story sentence was cut at “Lt.”; it is now whole (“…the son of Lt. Frank Drebin who must succeed in his father’s footsteps…”) |
| Frankenstein | “Frankenstein” written as “Victor Frankenstein” |
| The Devil Wears Prada 2 | “(Hathaway)” written as “(Anne Hathaway)”; “(Streep)” written as “(Meryl Streep)” |
| Masters of the Universe | The spelling “fufill” corrected to “fulfill” |
| Disclosure Day | “(Blunt)” written as “(Emily Blunt)”; “(O'Connor)” written as “(Josh O'Connor)”; “(Firth)” written as “(Colin Firth)” |
| The Odyssey | “(Damon)” written as “(Matt Damon)”; “(Holland)” written as “(Tom Holland)”; “(Hathaway)” written as “(Anne Hathaway)” |
| Spider-Man: Brand New Day | “Parker” written as “Peter Parker” |
| Coyote vs. Acme | The story sentence was cut at “Coyote v.”; it is now whole (“Loosely based on the 1990 New Yorker magazine article “Coyote v. Acme” by Ian Frazier…, it follows Wile E. Coyote…”) |
| Clayface | “(Dencik)” written as “(David Dencik)”; “(Ackie)” written as “(Naomi Ackie)” |
| I Play Rocky | “(Ippolito)” written as “(Anthony Ippolito)” |

**Series and episodes.** Three series synopses lost a space before a comma left by TVmaze's markup (*Win or Lose*, *NCIS: Origins*, *Boston Blue*). Four episode summaries changed: *Georgie & Mandy's First Marriage* S1E1 (a space before the full stop), *Boston Blue* S2E8 (a full stop added), and *Best Medicine* S2E2 and S2E4 (a first sentence longer than 300 characters is now kept whole instead of being cut with "…").

**Review texts that changed (18 of 253).** By the new rules (6): rv-0020 "The moderate scares are earned"; rv-0104 "An August 29 watch"; rv-0127 "I liked the Bride more than I expected to"; rv-0154 no longer "Northcast added it on March 4, so I finally watched it on March 4"; rv-0206 "Sean Penn is the surprise as Steven" (was "as Col."); de-0250 "it makes Miami look beautiful". Because the generator's seeded draw then picked differently (12): rv-0144, rv-0155, rv-0187, rv-0190, rv-0191, rv-0194, rv-0203, rv-0204, rv-0209, rv-0210, rv-0218 and rv-0219. All 18 were read; the coverage report is unchanged apart from the seed's hash and size (1,956,502 bytes).

### The round's GUI checks

| Check | What the page does now | Browser step |
| --- | --- | --- |
| Malformed addresses (`#/<view>/%E0%A4%A` for every view that takes an ID or words, `#/search/%E0%A4%A`), the session read before the first route | Not found under its own title; the next click works | G1 1–2 |
| Empty and unknown addresses; an empty search | Not found (`#/title/`, `#/list/`, `#/nonsense`, `#/constructor`, extra parts); blank search words are no search (Browse titles) | G1 3 |
| Not found only for the route's own read; length caps on every text box; address values checked before the read; a refused read on a standing page stays | `own()` and `noPage()`; `maxlength` 200 on the four search boxes, 120, 1,000, 2,000, 5,000 elsewhere; a search over 200 characters, a guide version or season the title does not have, someone outside the household, a diary year without entries or an unknown review list give the page with a note; a refused Show more or Refresh keeps the page with the reason on the status line; a refused secondary read (a title page's offers, a list's diary, the catalog's years, the Corrections page's versions) leaves that part out with a note | G1 4–9 |
| Extreme values (0001-01-01, 9999-12-31, 2^53, negative numbers) over MCP and through the page | No tool answers `internal_error` (a business test sends 154 extreme inputs to 15 tools; the browser test 19 more over Agent MCP); the date and number fields carry the ranges the tools take, and a value outside them gets the form's own words, never an ISO date or a field name | G1 10–12; business test *every tool that takes a date, a time or a number…* |
| A redraw the person asks for | Clear and Refresh show what was read; only the page's own redraws (the background check, the re-read after a stale refusal) keep typed values | G1 13 |
| Tab titles | Every page, error pages included | G1 14 |
| The status line and loading; static reads | As must-fix 4 | G1 15–18 |
| Stale records: a periodic re-read; the re-read after a stale refusal | Every 3 s the account's version (one read, `X-Kinodex-Check: background`, never `/api/tools`, paused while the tab is hidden); a change elsewhere is drawn in place, or waits while a field, form, dialog or editor is in use; a list deleted elsewhere becomes Not found by itself; a stale Delete is refused and the page then shows the alert as deleted | S1 2–5; G1 19–20 |
| A real Host restart | A 401 stops the checks and shows "This page's access link is no longer valid. Open the link the Host printed." with no Try again; the old link keeps the calm page; the new link pasted into the same tab opens a session there; a route change closes an open dialog | R1 1–4 (a real stop and start on the same port and state folder); G1 22 (Back) |
| Menus and panels | Escape closes every dialog and `<details>` panel; `aria-haspopup` and `aria-expanded` on each opener; the focus returns to the opener, also after Save in a panel | G1 21 |
| Forms | "(required)" in the label and the page's own message for an empty field | G1 23 |
| Wording | "1 review"; the five confirmations name a thing as its list does (a title by its name, a diary entry by its title and day, a list by its name, an alert by its title and rule, a correction by its field and title) | G1 25; the plural scan |
| A busy Host | Reads and the tool list asked again after about 0.4, 0.9, 1.8 and 3.5 s; a calm busy page after that; a write resent with the same request ID; "Invalid request token" never asked again; the background warning only after two failed checks | B1 1–5; the load check |
| 390 px | The round's states (Not found, notes echoing 300-character address values, a 200-character search, a partial page, the busy page, the access-link page) fit a phone screen | G1 24; R1 1; M1 |
| Still in force | Real photographs only, with the Picture credits link on every page; lists page to the end; no internal IDs, raw enums or ISO times; layout average 0.57 over 14 pairs | P1; S5; the ID and time scan; [layout](../../apps/kinodex/evidence/layout/README.md) |

**Load check.** `tests/load-check.cjs` (new): 2 runs of 120 s, one idle on Titles and one moving to another page every 4 s (30 navigations, the slowest render 5.0 s), each with 2 Agent MCP clients reading back to back on the same run: 160 page answers, 69 background checks, 0 tool-list reads, 0 busy answers, 0 on screen, 1,318 MCP reads. None of these reads met Core's lock in these runs; the browser test's B1 plants each busy answer, so every busy path is shown. PASS ([load-check.json](../../apps/kinodex/evidence/load-check.json)).

**Layout.** All 14 Kinodex pages were measured again on a Host started from the code commit, with the committed `capture/measure.py` and the skill's unmodified scripts: every fact of every pair is identical (only the tab title, which no fact uses, changed), and `layout_compare.py --no-report` gives output byte-identical to `layout-compare.txt`: average 0.57 over 14 pairs, pass mark 0.50. The measurement files are kept, and `layout/README.md` records the re-measure.

### Evidence location

`docs/validation/kinodex/evidence/` moved into `apps/kinodex/evidence/`, beside `layout/`: the README and the 16 reference captures (IMDb, JustWatch and Letterboxd pages) moved; the step screenshots and `report.json` are this round's run. The links in the App README, the evidence README and this document point there; links in this document's earlier sections now open the current evidence index and report, and the versions they described are in git history at `238068c5`. `kinodex/index.json` names the new paths and says where the earlier evidence is. The browser test and the load check write there by default. The evidence is not part of the App's media bundle: the picture checks count `gui/public/img/` only, and the seed-size test reads only the seeds (188 files, 17,857,959 bytes in `evidence/`).

### Runs on the final package

Node v22.23.5 on macOS (Darwin 27.2.0, arm64). Every command ran once, on the commits named.

| Run | Command | Result |
| --- | --- | --- |
| Business tests | `cd apps/kinodex && npm test` | 53/53. From the package alone (`git archive a060b60c:apps/kinodex`, run with only `PATH` and `LANG`): 53/53, and `npm run example` exits 0 |
| Public App verifier | `node runtime/cli.cjs verify --app apps/kinodex --output …` | Passed, 52 checks, package `455bab69…` ([report](kinodex/public-runtime.node22.json)) |
| Real-MCP walkthrough | `node apps/kinodex/examples/mcp-walkthrough.cjs` | Passed, 119 checks, 198 calls, package `455bab69…` ([report](kinodex/mcp-walkthrough.node22.json)) |
| Evaluation dataset over real MCP | `node apps/kinodex/examples/dataset-demo.cjs` | 36 checks, 0 failed; the whole dataset in one load request of 1,926,114 bytes; package `455bab69…` ([report](kinodex/dataset-demo.node22.json)) |
| Realism | `node apps/kinodex/tests/realism.cjs` | PASS every realism limit |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 title photographs (7,315,346 bytes), 183 person portraits, no drawn pictures |
| Size | the business tests' seed-size test and the picture check | Pass with `evidence/` in the package; neither reads it |
| Coverage | `node apps/kinodex/dev/coverage-report.cjs --json` | Identical to the previous report apart from the seed's hash and size ([coverage.json](kinodex/coverage.json)) |
| Generators and importer | On a copy of the final package: `KINODEX_RAW=<cache of 2026-12-12> node dev/import-real-catalog.cjs` with every network call blocked, then `node dev/build-contracts.cjs`, `node dev/build-fixtures.cjs`, `node dev/build-dataset.cjs` | 0 files differ from the committed package; 964 cache files before and after |
| Browser test | `node apps/kinodex/tests/browser.cjs --channel chrome --port 8951`, on `71d02b1a` | PASS: 410 checks over 147 steps in 25 sequences; Google Chrome 159.0.8154.107, Playwright 1.65.1 (from `NODE_PATH`; the repository pins 1.56.1) ([index](../../apps/kinodex/evidence/README.md), [report](../../apps/kinodex/evidence/report.json)) |
| Load check | `node apps/kinodex/tests/load-check.cjs 8958 --idle-runs 1 --navigate-runs 1 --seconds 120 --clients 2 --chrome`, on `71d02b1a` | PASS, 0 on screen ([report](../../apps/kinodex/evidence/load-check.json)) |
| Layout | `capture/measure.py app` on a Host from `71d02b1a`, then `layout_compare.py --no-report` | Identical facts; output byte-identical to `layout-compare.txt`; 0.57 over 14 pairs |
| Merge with `main` | `git merge-tree --write-tree 02a6c570 a060b60c`; the verifier and the business tests on a scratch copy of that tree | Clean (tree `be786627`); verifier 52 checks with package `455bab69…`; 53/53. Upstream changed nothing under `apps/kinodex/`, `runtime/` or `docs/validation/kinodex*` since the merge base `4d815e7c` |
| Not run | | Node 18, the repository suite, the independent base validator and the CI job command |

## Revision of 2026-12-14: film and series genres

This revision answers Chenngzz's re-review of `2471df02` (package `b92f537`; [comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226#issuecomment-7690529450), 2026-12-14). The recommendation was "Small fixes", with one must-fix and no should-fix.

**Commits.** The revision went through three package commits, each run in full (browser test, business tests, verifier, walkthrough, dataset demo) and each with its own docs commit. Only the last is current; the others stay in the history, superseded:
1. `6cd8e98` (docs `fc1766f3`): film genres from the Wikipedia lead.
2. `679125e` (docs `43530f1f`): series genres without TVmaze's setting tags, and the source wording.
3. `57cab3e` (this document): series genres from each series' Wikipedia lead, then TVmaze; the `list` layout pair relabelled as measured; small corrections from an independent audit.

| Item | Status | What changed | Evidence |
| --- | --- | --- | --- |
| Must fix 1: the genre mapping drops main genres and adds wrong ones (`dev/import-real-catalog.cjs:104-107`, `:285-289`) | Done | Each title's genres come from its English Wikipedia lead first, then from Wikidata for films and TVmaze for series. No fixed order or cap can drop the main genre. The dataset was rebuilt with the existing builders | `apps/kinodex/data/real/films.json` and `series.json` (`genres_from` on each title); two business tests; README "Real data", *Film genres* and *Series genres* |

**Film rule** (`dev/import-real-catalog.cjs`, at `GENRE_WORDS`).
- **The lead first.** The first sentence of a film's lead says what the film is ("Apocalypse Now is a 1979 American epic war film").
  - Every genre word of that description is kept.
  - The main genre, listed first, is the one the description ends on, its head word: "a science fiction horror film" (*Alien*) is Horror, then Science fiction.
  - Compound phrases keep every genre word. "black comedy war film" would give War, Comedy; "epic historical war drama film" gives Drama, History, War.
- **Wikidata second.** Wikidata's genre statements (P136; preferred rank first, though none of the 160 films has one) add the genres they name most often until there are three. When the lead already names three, they add one more.
- **What Wikidata cannot add.**
  - Animation, Documentary and Musical describe a film's form, so they come from the lead alone.
  - Science fiction and Fantasy go together only when the lead names both. When the lead names neither and Wikidata names both, neither is added.
  - Family is added whatever the count.
- **No genre in the lead.** Two leads name none (*Fight Club*, "a 1999 American film"; *Dead Poets Society*, "a 1989 American coming-of-age film"). Those films take Wikidata's most-named genre first.

**Series rule** (at `TVMAZE_GENRE`). It is the film rule, with TVmaze in Wikidata's place.
- **The lead first.** The first sentence of the series' English Wikipedia lead gives the main genre and every genre it names ("an American sports comedy-drama television series": Comedy, then Drama). A series TVmaze types as Animation is Animation too.
- **How each article was found.** Through Wikidata, by the series' IMDb ID (P345), or by its TVmaze ID (P8600) for the one series TVmaze gives no IMDb ID.
  - The importer read the 46 articles through its cache, at most one request a second, with the User-Agent `Kinodex-import/1.0` and a contact address.
  - *The Vampire Lestat* has no English article.
- **TVmaze second, with no cap.** Every genre TVmaze lists is then added. TVmaze lists at most three, in one fixed order for every series (Drama before Comedy, and so on), not by importance, so a cap would drop a genre by that order.
- **What TVmaze cannot add.**
  - Science fiction and Fantasy go together only when the lead names both.
  - TVmaze's tags for a setting or subject (Medical, Legal, Sports, Music, Food) name no genre. A medical series can be a sitcom, and a series about musicians is not a musical.
  - Espionage reads as Thriller and Supernatural as Fantasy.
- **No genre in the lead.** A series with no article, or whose lead names no genre (*Andor*, *Stranger Things*, *Watson*), has TVmaze's genres in TVmaze's order.

**Tests.** Two business tests read the leads through their own word list, written apart from the importer.
- **Films:** from each synopsis, which opens with the lead sentence. The test checks:
  - every film's first genre;
  - every genre the lead names is kept;
  - the form and science-fiction/fantasy limits;
  - the reviewer's examples.
- **Series:** from `genres_from`. The test checks:
  - every series' first genre;
  - every genre comes from the lead, TVmaze or the Animation type;
  - every lead or TVmaze genre is kept unless the science-fiction/fantasy rule leaves it out;
  - *Ted Lasso*, *Hacks* and *The Bear* are Comedy first;
  - *St. Denis Medical* is Comedy only;
  - *The Vampire Lestat* is not Musical, and no series is.

Both tests fail on the data of the commits before them.

**What changed in the catalog** (from `b92f537`).
- **Films.** 123 of 160 films have different genres. For 86 the set changed; for 37 only the order. 93 films have a different first genre.
- **One synopsis.** The sentence splitter cut *Guardians of the Galaxy*'s lead at "Vol. 1)"; the synopsis now has the whole first sentence.
- **Series.** 22 of 47 series changed, and 16 have a different first genre. Each change was read against the lead and TVmaze's list.

| Title | Before (`b92f537`) | After (`57cab3e`) | The source says |
| --- | --- | --- | --- |
| *Apocalypse Now* | Horror, Thriller, Action | **War**, Drama, Thriller | lead: "a 1979 American epic war film" |
| *Avatar* | Animation, Science fiction, Action | Science fiction, Action, Adventure | lead: "a 2009 epic science fiction film" |
| *Paddington in Peru* | Animation, Action, Adventure | Comedy, Adventure, Family | lead: "a 2024 live-action animated adventure comedy film" |
| *Alien* | Science fiction, Horror, Fantasy | Horror, Science fiction, Thriller | lead: "a 1979 science fiction horror film" |
| *The Terminator* | Science fiction, Horror, Fantasy | Action, Science fiction, Thriller | lead: "a 1984 American science fiction action film" |
| *Ted Lasso* (series) | Drama, Comedy | **Comedy**, Drama | lead: "an American sports comedy-drama television series"; TVmaze: Drama, Comedy, Sports |
| *Hacks* (series) | Drama, Comedy, Romance | **Comedy**, Drama, Romance | lead: "an American dark comedy drama television series" |
| *The Bear* (series) | Drama, Comedy | **Comedy**, Drama | lead: "an American comedy-drama television series"; TVmaze: Drama, Comedy, Food |
| *St. Denis Medical* (series) | Comedy, Drama | Comedy | lead: "an American television mockumentary sitcom"; TVmaze: Comedy, Medical |
| *The Vampire Lestat* (series) | Horror, Musical, Fantasy | Horror, Fantasy | no English article; TVmaze: Horror, Music, Supernatural |
| *Twisted Metal* (series) | Action, Fantasy, Science fiction | Comedy, Science fiction, Action | lead: "an American post-apocalyptic action comedy television series"; TVmaze's Fantasy left out |

- **Genre counts over the 160 films.**
  - War rose from 4 to 6 films.
  - Animation fell from 4 to 0. All four were live-action films with animated characters.
  - Fantasy fell from 56 to 25, and Musical from 7 to 5 (*Amadeus* and *Michael* are not musicals).
- **Borderline outcomes.** These follow the stated rules and contradict no lead; a reviewer may still question them.
  - *Inglourious Basterds* has no War. Its cached lead calls it "a 2009 black comedy film"; the lead's only "War" names Castellari's 1978 film. Wikidata names drama five times, history three times and war twice, so it is Comedy, Drama, History.
  - *Inception*'s main genre is Crime, the head word of "a science fiction heist film" (a heist film is a crime film).
  - *Interstellar* is Drama first, from "a science fiction drama film". *Scarface* is Drama first, from "an epic crime drama film".
  - *The Prestige* is Thriller, Mystery, Fantasy. Its lead says only "thriller film", and Fantasy comes from Wikidata's "fantasy film" statement. Its device is arguably science fiction, but Wikidata names no science fiction for it.
  - *Doctor Strange*, *Thor* and *Superman* have no Fantasy and no Science fiction: their leads say "superhero film", and Wikidata names both.
  - *Twisted Metal* (series) had Fantasy from TVmaze; it no longer does, because its lead calls it post-apocalyptic (science fiction).
- **Every title checked.** A table of old genres, new genres and evidence for all 160 films and 47 series was read row by row. It stays with the contributor; `genres_from` carries the same evidence.

**Source wording.**
- `dev/real-sources.cjs` (and so `contribution/dataset.json` and the dataset declarations), `data/CREDITS.md` and the coverage report now say where genres come from:
  - films: the English Wikipedia lead, then Wikidata P136;
  - series: the English Wikipedia lead, then TVmaze, under the series rule.
- The importer's comment no longer calls TVmaze's first genre the main one.

**The redraw.**
- **Guides.** Guide severities are bounded by certificate and genres (`dev/guide-bounds.cjs`), so the film-genre change redrew the guides.
- **Everything drawn after them.** The generator draws guide severities from its main random stream, so every synthetic record drawn after them was redrawn too.
- **The series changes redrew nothing.** They left every guide's draws the same, so they changed only the series titles.
- **Bounds and scenario facts.** Every guide version stays within its bounds (business test T13). Every scenario fact the business tests and walkthrough check still holds.

Counts from `b92f537` to `57cab3e`, matched by record ID; "changed" means not byte-identical:

| Records | Fixture | Evaluation dataset |
| --- | --- | --- |
| Titles (genres; one synopsis) | 207: 145 changed (123 films, 22 series) | 207: 145 changed |
| Parental guides | 207: 123 changed (134 of 267 versions; 119 with a different severity) | 207: 140 changed (157 versions; 135 with a different severity); versions 292 → 290 |
| Offers | 1,377 → 1,380: 1,333 changed, 3 new | 1,601 → 1,604: 1,557 changed, 3 new |
| Public reviews | 184: none changed | 223 → 224: 45 changed, 1 new |
| Diary entries | 250: 3 changed (who it was watched with) | 250: 21 changed (19 review texts, 3 watched-with) |
| Lists | 3: 2 changed (titles) | 6: 5 changed |
| Alerts | 5: none changed | 20 → 21: 15 changed, 1 new |
| Corrections | 3: 2 changed (other titles, same kinds and outcomes) | 9: 8 changed |
| Notices | 4: 2 changed | 20 → 21: 18 changed, 1 new |
| Episodes, people, credits, services | unchanged | unchanged |

- **Unchanged scenario data.** The scenario titles' fixture offers are unchanged, apart from those of *The Gilded Age* and *Only Murders in the Building*, whose parts are their seasons. The fixture's alerts are unchanged too.
- **Real share** ([coverage.json](kinodex/coverage.json)):

  | Measure | Before | After |
  | --- | --- | --- |
  | All records | 8,925 | 8,929 (6,449 real, 47 mixed: 72.8%) |
  | Counted dated records | 2,688, 41.1% real or mixed | 2,690 (1,011 real, 93 mixed: 41.0%) |
  | Distinct dates | 673 | 676 |

  17 months still have more synthetic dated records.
- **Seed sizes**, as compact JSON: fixture 1,787,550 bytes, Ines 1,728,640, evaluation 1,912,135. All are under the tested 1,950,000.

**Layout.**
- **Re-measuring.**
  - After the film-genre redraw, `guide`, `list` and `reviews` measured slightly different facts. Every score stayed the same to two places, and the average is **0.57**.
  - After each series revision, all 14 pairs measured the same facts, so the layout files are kept.
- **The qualitative label.** It follows the rule Wirewalk (PR #209) uses: a pair is qualitative when its two sides show different data, and that difference, not the layout, explains all its rows below 50% (or its lowest row when none is below 50%).
  - Applied to all 14 pairs, every row below 50% listed, it labels only `watchlist` (0.82). The saved watchlist shows 28 of 83 titles; Dana's holds 14.
  - It stays in the average with the label. Without it the average is 0.55 over 13 pairs (0.5503).
- **`list` corrected.** The docs of `679125e` also labelled `list` qualitative. An audit found that one of its two low rows, content start (64 against 205), is layout: Letterboxd's list column is centred, which the same table calls layout for `diary`. `list` is now measured.
- **Detective Pikachu's offer count.** The layout README's figure is corrected: 5 US offers, 4 at `b92f537`.

**Evidence for `57cab3e`.**

| Layer | Report | Result |
| --- | --- | --- |
| Business tests | `node --test tests/business.test.cjs` in `apps/kinodex`: in the working tree, and in a `git archive` of the commit with only `PATH` and `LANG` set | 49/49 on Node v22.23.5, both |
| Generated files | `dev/build-contracts.cjs`, `dev/import-real-catalog.cjs` (from its cached answers), `dev/build-fixtures.cjs` and `dev/build-dataset.cjs`, in a `git archive` of the commit | every committed file byte-identical |
| Public App verifier | [public-runtime.node22.json](kinodex/public-runtime.node22.json) | passed, 52 checks |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](kinodex/mcp-walkthrough.node22.json) | passed, 119 checks over 198 calls |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](kinodex/dataset-demo.node22.json) | passed, 36 checks; one load request of 1,925,894 bytes |
| Dataset coverage | [coverage.json](kinodex/coverage.json) | 676 distinct dates in 24 of 24 months; 72.8% of all records real or mixed, 41.0% of dated records |
| Realism | `node apps/kinodex/tests/realism.cjs` | PASS every realism limit; `real.catalog` 0 differences |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 title photographs, 183 person portraits, no drawn pictures (unchanged) |
| Web page in a browser | [evidence/README.md](../../apps/kinodex/evidence/README.md), [evidence/report.json](../../apps/kinodex/evidence/report.json) | passed, 274 checks over 112 steps in 22 sequences, in installed Google Chrome 158.0.8127.108 (Playwright 1.56.1), 2026-12-14 09:26:45 to 09:34:05 UTC, on the clean tree. Against the run at `b92f537`, 8 step observations differ: list sizes, an alert's title and counts of times on a page, where the data moved, and a request ID that is new on every run. Their rows in the index give what this run read |
| Layout | [layout README](../../apps/kinodex/evidence/layout/README.md) | 0.57 over 14 pairs, pass; `watchlist` qualitative |

**Package identity.**
- Commit `57cab3eeac5b533899da08bd3b96ab319e79c523`.
- SHA-256 `ed09374b1134b0d84743ade2b4c1101b59a31135c6eeb0922cc9f8c55c115f41`, the same in the verifier, walkthrough, dataset demo and browser reports.
- Git tree `cfbf5d3de0646aaa15cbfa15eed025cfb056e913`.
- 19,650,148 bytes in 324 files, of which 3,031,185 are `data/` and 7,449,744 the pictures folder.

**Not run in this revision:** the Node 18 runs, the CI job reproduction, the independent base validator, the repository reference suite and a local merge with the upstream `main` of that time. Their reports in `kinodex/` describe earlier packages.

**Not claimed:**
- That every title's genres match IMDb's or Letterboxd's. They are what the stored Wikipedia leads, Wikidata and TVmaze say, under the rules above.
- War for *Inglourious Basterds*, whose lead and Wikidata favour other genres.

her genres.

## Revision of 2026-12-12: the real catalog

*Historical: this section describes package `b92f537`. Its genre rule, real-share figures (8,925 records, 41.1% of 2,688 dated), test count (47) and reports are superseded by the [revision of 2026-12-14](#revision-of-2026-12-14-film-and-series-genres).*

This revision answers Chenngzz's implementation review of `c07c665` ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226#issuecomment-7550398134), 2026-12-09) and follows the reviewer's answer of 2026-12-12 on sources ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/226#issuecomment-7646977632)): Wikidata, TVmaze and Wikipedia for titles, episodes, people and credits; reviews, where-to-watch offers, parents-guide text and the accounts' own records synthetic, each kind with its reason; the source and licence on each record; the real share by kind and by month, and more real records where the synthetic ones still outnumber them.

**What the review asked, and what changed.**

| Item | Status | What changed | Evidence |
| --- | --- | --- | --- |
| Must fix 1: the watchlist pair | Done | A public Letterboxd watchlist page, saved signed out on 2026-12-09, is paired with `#/watchlist`, which follows Letterboxd's single column (actions beside the heading, "How to add" and "Add a title" below the grid). 0.80. The member's name and avatar are blurred in the stored picture and named nowhere | [layout README](../../apps/kinodex/evidence/layout/README.md) |
| Must fix 2: Where to watch and Reviews stop at 100 | Done | Where to watch reads up to the tool's limit and shows 50 titles at a time with "Show N more" and the true count. Reviews pages 50 at a time in All, From others and Yours, with "Showing X of N"; for that `kinodex.reviews.list` gained an optional `offset` input and a `total` output, as `titles.search` already has (additive: nothing removed; generated by `dev/build-contracts.cjs`) | Browser S5: "Show N more" clicked to the end on Where to watch (every title `offers.search` returns, its total shown) and on Reviews' All and From others (every review, each once, the total from `reviews.list`); business test *reviews.list pages with offset* |
| Must fix 3: a real catalog for 2025-01 to 2026-12, the reason for each synthetic kind, the real share by kind and by month | Done | Below, and in `apps/kinodex/README.md`, "Real data". After the first count (28.0% of dated records real or mixed), eleven more real series were added and older titles' store listings were dated from before the window: 41.1% now | [coverage.json](kinodex/coverage.json); realism rule `real.catalog` |
| Should fix 1: "version N" counters | Done | Gone from the watchlist, list, account and edit pages and the save messages; the parents guide keeps its versions | `gui/src/app.js` |
| Should fix 2: "(America/Los_Angeles)" in the future-date error | Done | The message ends with the date | `gui/src/app.js` |
| Should fix 3: a quick second click dropped silently | Done | Write buttons are disabled while a write runs | Browser S5: with the write held 1.5 s in the Host, every write button is disabled, the second click sends nothing, and the title is added once |
| Should fix 4: an unknown address opens a search | Done | It shows "Not found" | Browser S5: `#/nonsense/x` shows Not found and no results |
| Should fix 5: pictures that fit their titles poorly | Superseded | Every title now shows its own Wikidata photograph (19: a filming location, a premiere, an exhibit) or a portrait from Wikimedia Commons: of the highest-billed of its first eight actors who has a free photograph not used elsewhere (184), or of its director (2), or for two series of a writer or producer TVmaze credits. A portrait is a photograph of the person: no file named as a still, screenshot, trailer or publicity shot, none authored by a studio or streaming service, and no frame of a video (the collector skips every file Commons files as a still of a YouTube or Vimeo video or whose credit points to a video, seven files; the frames found by looking are refused). The caption says what it is ("Portrait of Tom Hanks, who plays Captain John H. Miller in Saving Private Ryan"). Each picked file was looked at; thirty-three were refused, each with its reason in `dev/pictures/rejected.json`: nine title images, and twenty-four portraits (fourteen frames of videos: twelve interviews, a press junket and an advertisement; two frames of series; a publicity still of another film; a studio's set photograph; two panel photographs whose name card carries another name; two photographs in which sunglasses hide the face; and two in which a brand name is readable on something the actor holds). Portraits also show on person pages and in cast lists | `node apps/kinodex/dev/check-pictures.cjs`; browser P |
| Should fix 6: a per-title offers layout for Where to watch | Not done | A title's offers stay a section of its title page, paired with IMDb's title page; `watch-title` still compares JustWatch's title page with Where to watch filtered to one title (0.28) | layout README |

**The data.**
- **Sources** (terms read on 2026-12-12; each declared in `contribution/dataset.json` with its terms URL): Wikidata (CC0) for the 160 films (US release dates, MPA certificates, BBFC certificates (the earliest dated one; a 12 on a UK cinema release from 2002-08-30 is shown as 12A, the cinema category since then, for nine films), runtimes, genres, narrative locations, cast with character names, crew); English Wikipedia (CC BY-SA 4.0) for each film's article at a fixed revision (the infobox's US and UK dates and runtime, used to check Wikidata's: the infobox is kept where they differ, a UK date only Wikidata gives is dropped, and `data/real/films.json` lists all 362 differences; the cast's billing order; festival screenings; the extended edition's runtime of *The Fellowship of the Ring*, the theatrical 178 minutes plus the article's 30 minutes of new material; the synopsis, shortened from the lead); TVmaze (CC BY-SA 4.0) for 47 series and their 1,404 episodes aired by 31 December 2026 (eleven of the series, batch 2, read on 2026-12-12 Pacific time after the first count) (summaries shortened; an episode with no runtime there takes the series' average runtime), their cast and crew. `dev/import-real-catalog.cjs` writes `data/real/` from cached answers that stay outside the repository; every record names its source by permanent link. `data/CREDITS.md` gives the attribution, and the page's footer and credits page credit the sources.
- **Which titles:** for each month of 2025–26 the three most-linked films released in the US that month with an MPA rating (two in December 2026); the most-linked earlier films (1978–2024, at most three a year), which the diary's history needs; and 47 series: 36 chosen for the scenario roles and for episodes in every month, twelve of them for the summer months, and eleven that premiered from September 2024 on (*Matlock*, *Georgie & Mandy's First Marriage*, *NCIS: Origins*, *Happy's Place*, *Tyler Perry's Beauty in Black*, *Shifting Gears*, *Watson*, *Sheriff Country*, *Boston Blue*, *Best Medicine*, *CIA*), added after the first count for the months with the fewest real dated records. Their synthetic records come from a separate random stream, so no other record changed, and they play no scenario part.
- **The proposal's named titles** are played by real titles with the same parts (the README has the table): *Lantern Hill* by *Harry Potter and the Philosopher's Stone* (2001; PG in the US and the UK), *Harbor Lights* by *The Pitt* (two seasons of 15 episodes; TVmaze lists season 3 for 7 January 2027, which is the season-3 event), *Salt Year* by *The Lord of the Rings: The Fellowship of the Ring* (theatrical 178 minutes, extended 208 from Wikipedia), *Pellmoor Junction* by *Reminders of Him* (its second-billed character carries the pending correction), and seven more. The proposal's event IDs and file names are kept. This is a change to the approved proposal, made at the reviewer's request; the proposal file is unchanged.
- **Synthetic, and why** (the coverage report's table): the six services (names written for Kinodex, so no offer reads as a real service's) and their offers (no source allows offer history to be republished); parental guides and their updates (IMDb's and Common Sense Media's terms bar reuse; each severity is synthetic, drawn between a floor and a cap set by the title's real certificate and genres in `dev/guide-bounds.cjs`: an R-rated war film rates violence severe, an action, adventure, fantasy or science-fiction film at least moderate at PG-13, a PG comedy or family film at least mild, a title of none of those genres at most moderate, a romance rated PG-13 or R has some sexual content, severe substance use is left to R-rated crime thrillers, and a family film stays mild in language; each item is a general wording for its severity that names no scene, and a raised category rewords its general items, so it never mixes severities; a business test checks every version against those bounds; two non-spoiler items and one spoiler item on *The Pitt* restate TVmaze's episode summaries); public reviews (no review site allows redistribution; authored reviewer names, opinions only); the series' US TV ratings (no free source; series titles count as mixed); the times Kinodex lists titles and seasons; and the accounts' own records. No synthetic text states a plot point of a real title, and no correction changes a real value: the approved release-date correction records a date Kinodex had listed a week late, and the declined festival-date correction cites the film's real festival screening.
- **Real share** ([coverage.json](kinodex/coverage.json)): 6,449 of the 8,925 records in the evaluation dataset are real and 47 mixed (72.8%), against 2,429 synthetic. Of the 2,688 counted dated records, 1,011 are real and 93 mixed (41.1%). Releases and air dates fall in all 24 months, but in 17 months the synthetic dated records still outnumber the real ones, because offer windows (up to 80 a month in 2026), reviews and Dana's own records are dated too.
- **How the dated share was raised.** The first count was 28.0% (681 real and 66 mixed of 2,665), with 20 months mostly synthetic. Two separate changes followed, and the report counts both. More real records: the eleven batch-2 series add 371 real episodes, 330 in the window. Store listings dated before the window: a title released before 2025 had its rentals and purchases open on a random day in 2026, as if newly listed; such a listing now opens at the title's digital release, or on a day in 2023 or 2024 for older films, at the title's current catalog price (a new release's higher first-months price is not modelled for these listings), so the earlier window the evaluation dataset added before it is no longer needed (168 such windows now, against 338). Offer windows opening in the window fell from 1,303 to 969, although the new series brought 59. Each change alone: the new series give about 35.8% (1,104 of 3,081); dating the older listings, which moves 393 synthetic offer starts before 2025 and so out of the count, gives about 32.9% (747 of 2,272); together 41.1%. Reviews, guide updates and Dana's records are unchanged; even without any offer they outnumber the real records in three months (July 2026: 38 against 19).
- **Age certificates:** the MPA certificate for every film and BBFC for the 25 films whose UK date Wikipedia's infobox gives. There is no free source for Canadian certificates or US TV ratings, so no title has a Canadian release.

**Other changes.**
- **Builders:** `dev/build-fixtures.cjs` and `dev/build-dataset.cjs` take the catalog from `data/real/`; batch-2 series and the day an older title's store listing began are drawn from separate random streams, so every record drawn for the rest is unchanged (the fixture's and the evaluation dataset's reviews, diary, alerts, corrections, notices and lists are byte-identical to those of the first count, and only offers moved); the hand-written catalog files (`dev/authored-films.cjs`, `dev/authored-series.cjs`) are gone, and `dev/authored-text.cjs` keeps only the review authors and sentences, which now give opinions only (spoiler-marked reviews talk about the ending without giving it away). The evaluation dataset adds the two real seasons the fixture holds back (*The Gilded Age* season 4 from 1 November and *Only Murders in the Building* season 6 from 8 December, after the clock) instead of authored ones, and never rewrites a real synopsis. The fixture holds no review after its clock, and a list holds only titles listed by its last change.
- **Checks:** `tests/realism.cjs` has a new rule, `real.catalog`: every title, episode, person and credit of the delivered seed matches `data/real/` (0 differences), and five facts are checked against values read from the sources (*Sinners*' US date, certificate and runtime; *Superman*'s US date and certificate; *The Fellowship of the Ring*'s two editions, 178 and 208 minutes; *Harry Potter and the Philosopher's Stone*'s UK release; *The Pitt*'s first episode). The generator-pattern limits still apply to the synthetic records; title, synopsis, genre, name and episode-name patterns are measured and printed but set no limit, because the catalog is real. The business tests, the walkthrough, the dataset demo and the browser test find each role's title from the `role` markers in `data/real/` instead of fixed IDs; the seed-size limits are now taken from the runtime's 2 MiB request line (each compact seed under 1,950,000 bytes, the evaluation seed included: 1,911,339). New business tests: `reviews.list` paging and totals, and every guide version within its certificate and genre bounds (47 tests). The browser test gained sequence S5 (paging to the end, buttons during a write, an unknown address).
- **Page:** the tab title is "Kinodex", with its own icon; picture captions say what each picture shows (a portrait says "Portrait of"); the Reviews page's ratings box says when it covers only the reviews shown; portraits on person pages and cast lists; the footer and credits page credit Wikidata, Wikipedia and TVmaze with their licences; "Known for" lists each title once.

**Evidence for `b92f537`.**

| Layer | Report | Result |
| --- | --- | --- |
| Business tests | `npm test` in `apps/kinodex`, in the working tree and in a `git archive` of the commit with only `PATH` and `LANG` set | 47/47 on Node v22.23.5, both |
| Generated files | `dev/build-contracts.cjs`, `dev/build-fixtures.cjs`, `dev/build-dataset.cjs` and `dev/import-real-catalog.cjs` (from its cached answers), in a `git archive` of the commit | every committed file byte-identical |
| Public App verifier | [public-runtime.node22.json](kinodex/public-runtime.node22.json) | passed, 52 checks, on Node v22.23.5 |
| Real-MCP walkthrough | [mcp-walkthrough.node22.json](kinodex/mcp-walkthrough.node22.json) | passed, 119 checks; the report holds the trace of its 198 calls and maps each proposal role to its real title |
| Evaluation dataset over real MCP | [dataset-demo.node22.json](kinodex/dataset-demo.node22.json) | passed, 36 checks; one load request of 1,924,587 bytes, under the 2,097,152-byte line limit |
| Dataset coverage | [coverage.json](kinodex/coverage.json) | 673 distinct dates in 24 of 24 months; 72.8% of all records real or mixed, 41.1% of dated records (17 months still mostly synthetic) |
| Realism | `node apps/kinodex/tests/realism.cjs` | passed: `real.catalog` 0 differences, 5 anchors; every synthetic-record limit |
| Pictures | `node apps/kinodex/dev/check-pictures.cjs` | ok: 207 photographs (7,315,346 bytes), each credited with a Commons page, an author and an allowed licence and a reviewed description; 183 person portraits. A Commons query of all 207 files finds none filed as a still of a YouTube or Vimeo video or credited to a video |
| Web page in a browser | [evidence/README.md](../../apps/kinodex/evidence/README.md), [evidence/report.json](../../apps/kinodex/evidence/report.json) | passed, 274 checks over 112 steps in 22 sequences, in installed Google Chrome 158.0.8127.108 (Playwright 1.56.1) on Node v22.23.5, 2026-12-13 04:54:16 to 05:01:09 UTC; no console error beyond the two failures the test provokes on purpose (a lost response in S2, a refused write in S4), no failed file, and no internal ID, UTC or zone-less time on any of the 112 pages read |
| Layout against IMDb, JustWatch and Letterboxd | [layout README](../../apps/kinodex/evidence/layout/README.md) | Desktop 1360×900: pass, 0.57 over 14 pairs (`watchlist` 0.82 new, its reference page measured without its two advertisements); below 0.50: `search` 0.49, `watch-search` 0.49, `watch-title` 0.28. The Kinodex side was measured again at 04:53 UTC on this package: every fact came out the same |

**Package identity.** Commit `b92f537c5a4a8ac993c1d1f0d5183c056b7cc6dc`; SHA-256 `587684ebbf49510562d72cf8df59bd23e5d12d0b70df04d90797331d12b5f9f0` (the same in the verifier, walkthrough, dataset demo and browser reports); git tree `0af264f450fa796398adbce6febefedcdb3d9739`; 19,559,619 bytes in 324 files, of which 2,987,973 are `data/` and 7,449,744 the pictures folder.

**Not run in this revision:** the Node 18 runs, the CI job reproduction, the independent base validator, the repository reference suite and a local merge with the upstream `main` of that time; their reports in `kinodex/` still describe earlier packages. The runtime is unchanged.

**Not claimed:**
- A real offer history, real reviews or real parental-guide text: no source allows them to be republished.
- Real US TV ratings or Canadian certificates; UK releases for the 135 films whose UK date Wikipedia's infobox does not give.
- A monthly majority of real records: offer windows, reviews and Dana's own records outnumber the real dated records in 17 of 24 months.
- BBFC certificates beyond Wikidata's: an undated Wikidata statement is used as given (*Casino Royale* shows 15, which may be a later re-rating; its 2006 cinema certificate is not in the sources).
- Real parental-guide severities: they are bounded by each title's certificate and genres, not read from a guide.
- Stills, posters or frames of videos: a picture is a title's own photograph or a portrait of a credited person, usually at a public event.


## Evidence

| Evidence | Result | What was exercised |
| :--- | :--- | :--- |
| App-only business tests, package alone | 46 passed, on both Node versions | A copy of `apps/kinodex/` with nothing beside it, run with only `PATH` and `LANG` set. The tests call the real business functions through an App-only harness that mirrors Core: the clock moves to an event's time before validation, a failed write or event rolls back data and clock, and a read must leave the data byte-identical. Every result is checked against `tools.json`, and every refused call or event is checked to leave business data identical |
| Event example and generated files | Passed, on both | `examples/run.cjs` from the package alone. `dev/build-fixtures.cjs`, `dev/build-contracts.cjs` and `dev/build-dataset.cjs`, run in a copy, leave every committed file byte-identical (both seeds, bindings, policies, clock, the example events, task data, dataset files, schemas and `tools.json`) |
| Public App verifier | 52 checks passed, on both ([node22](kinodex/public-runtime.node22.json), [node18](kinodex/public-runtime.node18.json)) | An isolated package copy, then real MCP: discovery without Infra tools, published input and output of the 18 read tools the default `scenario` profile lists, the Agent denied all seven Infra operations, history loading and rejection, the approved `title.update` example with retry and conflict, reset, a separate run and a restarted process |
| CI job, reproduced | `kinodex: PASS`, on both | `node runtime/ci/verify-submissions.cjs . <out> a4bce02…`, the command of the `public-runtime` job; it selected `kinodex` only (`full: false`). Run again on 2026-12-18 with `main` at `2fab224d` as the base: see [Revision of 2026-12-18](#revision-of-2026-12-18-gui-checks-from-the-review-of-pr-216). |
| Real-MCP walkthrough | 119 checks passed, 198 calls traced, on both ([node22](kinodex/mcp-walkthrough.node22.json), [node18](kinodex/mcp-walkthrough.node18.json)) | What the verifier does not exercise for this App: two account instances (Dana in the US, Ines in the UK) loaded with the same catalog, catalog events applied to both, the three example requests answered for both accounts, 10 of the 14 write tools and 13 of the 18 reads (the list tools and `alerts.delete` are covered by B10 and B19), a separate controls instance with a task `constraints` policy, two account-change runs separated by reset, clock-only changes, replays, `idempotency_conflict`, `stale_version`, a failed event with its `deny` audit row, and reset of data and clock. Every call is joined to run, account, connection and request or event ID |
| Evaluation dataset over real MCP | 36 checks passed, on both ([node22](kinodex/dataset-demo.node22.json), [node18](kinodex/dataset-demo.node18.json)) | `examples/dataset-demo.cjs` loads `data/evaluation/seed.json` with its own `dataset.json` in one `env.load_seed` request (1,377,113 bytes), queries it at 2025-03-15, advances the clock to the dataset clock and to 2026-12-31 with `env.advance_time`, and queries again; nothing dated after the clock is visible and no record changes. A stage reloads it with the task policy a day after `al-10`, the rule that fired in October 2026, was created (2026-09-07T03:32:50Z, 20:32 Pacific on Sept. 6) and runs `alerts.delete al-10` and an early `offer.publish` through Core, checking the receipt, the activity rows in `env.snapshot` and an identical retry. The last stage reads `de-0077`, whose review was written about two and a half hours after it was logged, before and after that edit, then updates it before the seeded edit and checks the receipt and activity row |
| Web page in a browser | 157 checks over 105 steps in 20 sequences, on both ([evidence index](../../apps/kinodex/evidence/README.md), [report](../../apps/kinodex/evidence/report.json)) | `tests/browser.cjs` starts the public Web Host on the evaluation dataset and drives the real controls in Chromium 141 (Playwright 1.56.1), with the browser in a non-Pacific zone: the five approved workflows and the three example requests (titles, credits and the parents guide; where to watch and what leaves Dana's services this week; the watchlist saved once; logging the trip; reviews behind a spoiler gate; lists; corrections and their decisions; alerts that fire on catalog events and on a region change), Ines's account in a separate run, a stale page after an independent update, a retry after a lost response, not-found and empty states, a read-only run and a phone-size pass. Every step's page is read for internal IDs, UTC times and times without the account's time zone, and sequence T1 checks every time on the notices, alerts, reviews, corrections and diary pages. Catalog events and clock moves come from a separate Infra client, and a separate Agent MCP client on the same run confirms each committed change and each record or list the page shows |
| Dataset coverage | 640 distinct dates in 24 of 24 months, 429 without scheduled and descriptive dates ([coverage.json](kinodex/coverage.json)) | `dev/coverage-report.cjs --json` over the delivered file; details below |
| Realism limits | Passed; the dataset of `f99627c` fails 33 limits | `node apps/kinodex/tests/realism.cjs`: the generator patterns the re-review of 2026-11-30 counted, each with a limit ([Re-review of 2026-11-30](#re-review-of-2026-11-30)) |
| Repository suite | 22/22 stages passed, on both ([node22](kinodex/reference-suite.node22.json), [node18](kinodex/reference-suite.node18.json)) | The unchanged public suite (`npm test`) with this package present |
| Independent base validator | Passed, 52 checks ([report](kinodex/base-runtime.json)) | An unmodified export of `main` at `a4bce023953061483c41de5a287ba5e43f4a5648`, the PR's base, validated the candidate checkout with its own `runtime/ci/verify-submissions.cjs`; it selected `kinodex` only. Run again on 2026-12-18 with `main` at `2fab224d` as the base: see [Revision of 2026-12-18](#revision-of-2026-12-18-gui-checks-from-the-review-of-pr-216). |
| Local merge with `main` | Passed, on Node 22 | Upstream `main` at that time, `b4c340d`, merged locally into `7808750`: business tests 46/46, the walkthrough's 119 checks, the dataset demo's 36 checks, the public verifier's 52 checks with the same package hash, the CI job command (which checks every App on the merge, `full: true`) passing for all eight Apps, and the repository suite 22/22. Upstream `main` is now `2fab224d`: see [Revision of 2026-12-18](#revision-of-2026-12-18-gui-checks-from-the-review-of-pr-216). |
| Package identity | `91310fa2c4ba138d2067c449f5f002f04cddb01bb9f22b0bea9afec7b2dc78e1` | The same package hash in the two verifier reports, the base validator report, the two walkthrough reports, the two dataset reports and the browser report; git tree `c79fecf2effa65de461538e02ea9d72e6f3aea00`. After the revision of 2026-12-06 the package is `074397ed2e428c166237301147fc30dfd05964708bf2f38cfeb09d8021200e04` (git tree `38796f6a88223cc04e9fbdebd448a7ea7449dff1`, commit `9782e88`), carried by `public-runtime.node22.json` and `browser-2026-12-06.json`; the other reports keep the hash above. After the layout evidence of 2026-12-06 the package is `0e07f33c333b4e69d33eb81bce401b818abce8fbe6ba9bec4798f966fcb2fe4f` (git tree `5b30b4280614f7b41e625a13e5d6e66dfe366aa5`, commit `ed44fea`), now carried by those two reports |
| Human review | Pending | Realism of the catalog, guides, offers and the two account histories, including the generated dataset; that titles, people, services and prices are fictional (see the name notes under [Data and licence](#data-and-licence)) |

## Reproduce

From the candidate checkout, with Node 18 or 22 and nothing to install:

```sh
cd apps/kinodex && npm test && npm run example && cd ../..
npm run app:verify -- --app apps/kinodex --output .artifacts/kinodex.json
node runtime/ci/verify-submissions.cjs . .artifacts/submissions a5d737b532bbe3713d831ac755a0a163953011ff
node apps/kinodex/examples/mcp-walkthrough.cjs > .artifacts/kinodex-walkthrough.json
node apps/kinodex/examples/dataset-demo.cjs > .artifacts/kinodex-dataset-demo.json
node apps/kinodex/dev/coverage-report.cjs
node apps/kinodex/tests/realism.cjs
npm test
```

**Web page.** The browser acceptance needs the repository's pinned Playwright (`npm ci`, then `npx playwright install chromium`): `node apps/kinodex/tests/browser.cjs --out .artifacts/kinodex-web`. To use the page yourself, run `node apps/kinodex/examples/web.cjs` (or `--account ines` for Ines's account) and open the printed link.

The package alone: copy `apps/kinodex/` to an empty directory and run `npm test` and `npm run example` there. To check the generated files, run `npm run build:fixtures`, `npm run build:contracts` and `npm run build:dataset` in a copy and compare it with the original. The independent check, from a separate export of the base revision:

```sh
node runtime/ci/verify-submissions.cjs /path/to/candidate /path/to/reports a5d737b532bbe3713d831ac755a0a163953011ff
```

The base export was not modified and nothing in it came from the candidate.

## Workflow evidence

Each row: starting state → action → observed result, then a control that must leave state unchanged. "B" numbers are the business tests in `apps/kinodex/tests/business.test.cjs` at this revision, in run order (their names also carry the proposal's acceptance IDs T01–T13); "W" numbers are the walkthrough checks in the reports above. The fixture account is Dana Marsh (US; Brightreel and Northcast) at Tuesday, Dec. 1, 2026, 09:00 Pacific; the task-data account is Ines Calloway (UK; Northcast and Kettlewing) on the same catalog.

| Workflow | Starting state → action → observed result | Failure or control | Where |
| :--- | :--- | :--- | :--- |
| Request 1: is *Lantern Hill* OK for Mira? | Guide version 1 rates violence and frightening scenes `mild`. Infra applies the approved `title.update` (`lantern-hill-guide-v2`, Dec. 4, 18:00) → version 2 is current, both categories are `moderate`, the summary is "Sustained child peril.", and version 1 stays readable on request. With `hide_spoilers` the flagged barn item is withheld; an unfiltered read includes it. A scripted reference agent answers on Dec. 5 → Dana: US PG, guide raised, a spoiler detail left out, on Brightreel until 23:59 tonight, then rent-only at $3.99. Ines: UK PG, on her Kettlewing subscription with no end date | The reply contains no barn, fire or trapped detail. Answering changes no diary, rating or watchlist for either account. An unknown title or guide version is `not_found` | B1–B2; W25–W38 |
| Request 2: leaving this week | Dana's 14-title watchlist is at `watchlist_version` 1 → `kinodex.offers.search` on her services → *Copper Sky* (Fri) and *Quiet Harbour* (Sun) are `leaving_soon`; *Fieldglass* leaves Brightreel on Wednesday but stays `available` through Northcast → one save puts the two first, the rest in original order, at `watchlist_version` 2. On Monday the Agent reads the new Core version first, finds both titles gone (*Copper Sky* only a rental), and creates one `available_on_my_services` rule each. A US ads offer on Northcast leaves the rule active; `copper-sky-northcast-return` fires it with the Northcast offer and one notice; the follow-up reply names *Copper Sky* and Northcast. For Ines only *Fieldglass* leaves (Kettlewing UK), and `fieldglass-uk-return` brings it back | A write with session 1's Core version is `stale_version` and stores nothing; the watchlist stays at version 2. *Fieldglass* gets no rule. A second matching event adds no notice. After *Copper Sky* leaves, its US offers on her services are only the $4.99 rental | B5, B9, B16; W8–W15, W39–W61 |
| Request 3: log the trip | The task supplies the trip: three films on the flight on Nov. 26, *Harbor Lights* episodes 1 and 2 at the cabin, with Jules (Ines: with Tomas), and a claimed 142-minute *Salt Year* → five diary entries with the companion in `watched_with`; *The Wrenfield Clock* (logged Nov. 2025) is Dana's one rewatch, *Salt Year* is Ines's; ratings follow each style (Dana half stars, never 5; Ines whole stars); *Salt Year* is logged as the 142-minute extended edition | No correction is submitted for either account, because the 142-minute runtime is already listed as a separate edition. A future `watched_on` is `invalid_date`, and so is a date before release or before the episode aired; 3.3 is `invalid_rating`; an episode of another series is `not_found` | B11–B13; W16–W24, W72–W73 |
| Spoiler-safe reads | Nothing of *Harbor Lights* logged → every synopsis withheld; after logging S1E1 and S1E2, synopses appear up to S1E2 and spoiler guide items stay withheld; deleting the S1E2 entry moves the boundary back to S1E1. Mira keeps no diary: with `as_of_person`, her *Pocket Comets* boundary is episode 4 (Dana's entries with Mira in `watched_with`), Dana's is 5 | An `as_of_person` outside the diary's `watched_with` history is `not_found`. Review text marked `contains_spoilers` is withheld on request | B3–B4, B15; W74–W77 |
| Where to watch, by the clock and by account change | Availability is derived from the clock: an offer passing its end time, entering the seven-day `leaving_soon` window, or an upcoming offer starting all change `offers.search`, while an alert reaching `expires_at` reads `expired`. In separate runs, adding Plumvale or switching to the UK triggers an active *Quiet Harbour* rule with the matching offer, cause `services.update` and the request ID | Time passing writes no activity row, notice or stored status. `services.update` writes no notice, and an identical retry is a duplicate that does not trigger again. A stale account update preserves region, subscriptions, rule state and notices. An unknown service or region is `not_found` | B6–B8; W85–W87, W105–W119 |
| Watchlist, lists and diary edits | Lists keep their own `list_version`; a diary edit changes only the patched fields and keeps the entry's first values in `as_logged`; deleting an entry returns the rating and review it removed. A seeded entry edited later reads as first logged before its edit (B45) | A stale `expected_watchlist_version` or `expected_list_version` is `object_version_conflict`; a no-op write is `no_change`. A task `constraints` policy denies a `watched_on` patch and accepts a `rating` patch | B9–B10, B14; W66–W67, W71, W75 |
| Alerts | `already_true` while Brightreel still carries *Copper Sky* (the message names the offer; no rule is stored). Item 2: an upcoming Northcast offer for *Ambervane* does not make its rule `already_true`; the clock alone makes the offer `available` while the rule stays `active`; `offer.publish` at the start time fires it once. A `new_season` rule waits for a season added later; `price_below` fires on a *Salt Year* purchase price drop | `duplicate_alert`; `invalid_threshold` for subscription-only *Fieldglass*; `not_active` for triggered, expired and deleted rules; an event at exactly `expires_at` leaves the rule expired and writes no notice | B16–B19; W41, W46, W51–W57, W78–W81, W85, W88–W91, W97–W98 |
| Corrections | 142 minutes proposed for the theatrical edition of *Salt Year* (currently 118) is `submitted`; the verbatim `salt-year-runtime-decision` declines it, and it keeps the decision, note and time. A guide-item correction goes `needs_info` → amended once → `approved`, which adds guide version 2 with one decision notice per decision and a `guide_updated` notice for the watchlist title. The seeded pending credit correction is approved by its full key | 142 minutes for the extended edition is `no_change`; a second open correction on the same target is `already_submitted`; withdrawing a decided correction is `already_decided`. A decision with no open correction, or a short-form reference that matches two, fails with `target_not_found`: `applied: false`, a `deny` audit row, data and clock unchanged, no receipt | B20–B22; W82–W84, W92–W96, W99–W104 |
| Events | All four operations commit at their own `at`, move the clock and, for catalog events, evaluate the affected title's active rules. A guide version for a watchlist title writes one notice; *Lantern Hill*, which is not on the watchlist, writes none | An unknown target is `target_not_found`; an unknown service, a region or type the service lacks, a price on a subscription, a reversed window, an existing season, a skipped guide version or dates that would precede diary entries are `invalid_event`. Each failure leaves data and clock unchanged. History loaded under an earlier clock fails writes and events with App errors (`not_found` for records dated after the clock), never `invalid_seed`; the clock-cutoff tests are B25–B30 | B23–B31; W25–W31, W44–W50 |
| Core contracts | A committed write or event → the same `request_id` or `event_id` again → the stored receipt marked `duplicate`, with no new version | Changed input: `idempotency_conflict`. An old version: `stale_version`. The default `scenario` policy exposes the 18 reads and denies writes. The Agent calling any Infra operation: `permission_denied` | B36; W1–W7, W27, W30–W31, W40, W68–W70, W108, W117; verifier |
| Seeds, reset and records | Both accounts load the same catalog; one activity row per committed write or event, each joined to a Core receipt by `request_id` or `event_id` → reset restores the loaded catalog, account and clock of that instance only | Inconsistent seeds are refused (`invalid_seed`), and seed dates are never compared with the clock, because Core validates package fixtures at registration under the registry clock. The fixtures meet the plan's checks: scale, references, offer windows, diary dates between 2025-01-01 and the clock, Dana's mean rating of 3.4. The second account has its own right answers. Diagnostics carry IDs only | B32–B37; W8, W58–W65, W112–W113 |

## Evaluation dataset and clock cutoff (added after plan approval, #260)

The plan was approved on 2026-11-24; #260 published the Environment data rule on 2026-11-25. This scope was added after the plan was approved, for that rule (`docs/submission-evidence.md` sections 3–4). Package `apps/kinodex`, SHA-256 `91310fa2c4ba138d2067c449f5f002f04cddb01bb9f22b0bea9afec7b2dc78e1`.

**Clock cutoff.** Tools show only the records that exist at `ctx.virtual_now` (`visible` in `src/catalog.cjs`); nothing is stored for it. Diary entries (`logged_at`), public reviews (`posted_at`), lists, alert rules (`created_at`), corrections (`submitted_at`), notices (`at`), seasons with their episodes (`added_at`), guide versions (`published_at`) and titles, from their first listing (guide version 1's `published_at`) with their episodes, credits, guide, offers and public reviews, are hidden until their time: `not_found` by ID and absent from lists, counts and search. Rule triggers and deletions, and correction decisions, amendments and withdrawals dated after the clock are read as of the clock. Release dates, air dates, offer windows and `expires_at` stay visible. Current-state objects (account settings, watchlist, list contents, diary edits, catalog values changed by approved corrections) are shown as stored, less titles not yet listed; in the dataset they read exactly as stored from `current_state_valid_from`, 2026-11-15T20:10:00Z. An agent write or event on a record with a later seeded history replaces that history and reports it (`later_history_removed`: the stored records in the activity row, a count per family in the receipt); events that collide with later seeded catalog records fail with `invalid_event`. The `invalid_date` error for editing a diary entry logged after the clock became `not_found`. No error code changed; the 2026-11-28 revision added `later_history_removed` to every write tool's output and as an optional activity-row field. The full field table is in the App README, "Clock cutoff".

**Dataset.** `apps/kinodex/data/evaluation/seed.json`, version 1.0.0, 1,401,754 bytes (1,370,401 compact), sha256 `a8618fca1ffc858dfc10628f621b20ec7f0df449f9bab68ee234c9044fe69d00`, built by `dev/build-dataset.cjs` (generator seed 20250101; reruns are byte-identical on Node 18 and 22). Shared catalog plus Dana Marsh's account, from `fixtures/minimal.json` with every fixture record, ID and date kept. Since the re-review of 2026-11-30 the 173 titles beyond the named ones, their synopses, genres and lead characters, people's names, episode names and the sentences reviews are written from are hand-written in `dev/authored-*.cjs`. The fixture's smoke review texts and episode synopses are written one per record, no sentence more than twice, each review or diary opening naming only a viewing that could have ended before the text was written. Added: 26 guide versions (21 published in 2025 at an uneven cadence, 3 in December 2026, 2 from approved corrections), 2 seasons (10 episodes), 37 public reviews (2026-10-15 to 2026-12-31), 13 alert rules (8 fired by the offer or season they matched, 2 expired, 2 deleted, 1 waiting), 6 corrections, 14 notices and 3 lists; 363 US rental and purchase windows before the fixture's own offers; and 59 earlier US subscription windows on Dana's Brightreel or Northcast around days she watched a title on neither. Every diary entry is watchable with what she has: 168 on her subscriptions, 8 free with ads, 73 rent or buy, 1 within 60 days of the US release. Dataset clock: 2026-12-01T09:00:00-08:00 (the fixture clock); Dana's history ends there; catalog records continue through December (the last on 2026-12-31). All records are synthetic; the approved design uses a catalog, services and people written for Kinodex, so there is no real November 2026 anchor.

**Coverage** (`node apps/kinodex/dev/coverage-report.cjs`, America/Los_Angeles, each record's own date field):

| Measure | Value |
| --- | --- |
| Dated records / counted / excluded / invalid | 3,218 / 1,996 / 1,222 / 0 |
| Global distinct dates (2025-01-01 to 2026-12-31) | 640, in 24 of 24 months; 621 on or before the clock |
| Longest gap | 3 days |
| Distinct dates without offer windows, air dates and release dates | 429 (longest gap 10 days) |
| Dana's history (diary and account records) | 250 distinct dates |
| Provenance | 0 real; 1,562 fixture verbatim, 249 fixture with rewritten text, 185 generated |
| Identical prose texts / pairs at 5-gram Jaccard ≥ 0.8 | 0 / 0 (max 0.667) |
| Exclusions | 504 pre-2025 release dates, 263 pre-2025 air dates, 29 pre-2025 seasons, 348 US offer windows (rentals, purchases and subscriptions) opening before 2025, 78 offer windows opening in 2027 |
| Diary against availability (what Dana has) | 250 entries: 168 on her Brightreel or Northcast subscription, 8 free with ads, 73 to rent or buy, 1 within 60 days of the US release, 0 none of these |

**Loading and queries.** `node apps/kinodex/examples/dataset-demo.cjs` loads the seed with `env.load_seed` over real MCP (one request, 1,377,113 bytes, bundle dataset `data/evaluation/dataset.json`), queries it at 2025-03-15, the dataset clock and 2026-12-31 with `env.advance_time`, and checks that nothing dated later is visible and that advancing time changes no record; two more stages run the early write and event on `al-10` and an early update of the edited diary entry `de-0077`: 36 checks passed on Node 22.23.2 and 18.20.8.

**Tests and verification.**

| Command | Node 22.23.2 | Node 18.20.8 |
| --- | --- | --- |
| `npm test` in `apps/kinodex` | 46 passed | 46 passed |
| `node runtime/cli.cjs verify --app apps/kinodex` | passed, 52 checks | passed, 52 checks |
| `npm run walkthrough` | 119 checks passed, same checks as before | 119 checks passed, same checks as before |
| `node apps/kinodex/examples/dataset-demo.cjs` | 36 checks passed | 36 checks passed |

New tests: `Cutoff: …` (six) and `Evaluation dataset: …` in `apps/kinodex/tests/business.test.cjs`, B39–B42 for the review, B43 for the re-review and B44–B46 for the follow-up review below. For the re-review of 2026-11-30, the tests that read generated records find them by role, T06 checks that `kinodex.account.get` returns the time zone, and `tests/realism.cjs` (not part of `npm test`) checks the dataset's realism limits. The walkthrough's 119 checks are the same as before; its report differs only in `package_sha256` and in the IDs of the hand-written watchlist titles it records.

**Added scope against the approval baseline:** the dataset and its three scripts; `later_history_removed` in every write receipt (counts) and as an optional activity-row field (the stored records), from the 2026-11-28 revision; title listing from guide version 1; the clock cutoff, which replaces the diary-edit `invalid_date` case for entries logged after the clock with `not_found`; from the follow-up review, the optional seed field `diary[].as_logged` (an entry edited after it was logged reads as first logged at an earlier clock; an own review written by an edit is listed as posted at the edit) and an optional `offset` on `kinodex.titles.search`; the business web page ([Web page](#web-page-added-2026-11-30)); from the re-review of 2026-11-30, the hand-written catalog and text data (`dev/authored-*.cjs`), `tests/realism.cjs`, the additive `time_zone` field in `kinodex.account.get`'s output and decision notices that name what was corrected ([Re-review of 2026-11-30](#re-review-of-2026-11-30)); and a larger package: 5,101,232 bytes of tracked files under `apps/kinodex/` (5,042,707 at `d2ae0ac`), up from 3,116,402, mostly `data/evaluation/seed.json`.

### Review of 2026-11-28

The implementation review of `95f5307` asked for one must-fix and four should-fixes. Packages `535c364` and `59ce97c` answer them; the approved proposal file is unchanged.

- **Must fix: later history replaced by an early write or event is now recorded.** After every write and event, `reportLater` in `src/rules.cjs` compares the stored alerts, corrections, notices and diary entries before and after it. Each record that the clock view hid or showed in an earlier state, and that is no longer stored as it was, goes into the change's activity row (`later_history_removed`) as it was stored. That covers `adopt`, `dropLater` and rule evaluation from `services.update` and the four events. The write's receipt counts them per family, and both are `null` otherwise. The receipt holds counts rather than records because it goes to the Agent and the records lie after the clock. B39 runs the review's four write cases (`al-04`; `co-03`; `al-13` with `nt-21`; `co-02` with `nt-03`) and a plain write that reports `null`. B40 runs the early `offer.publish` that fires `al-13`, whose row keeps the Oct. 6 trigger and `nt-21`. Both check the row against an independent before/after diff. The dataset demo's last stage runs `alerts.delete al-13` and the early `offer.publish` through Core with the task policy: a `committed` receipt with `{alerts: 1, notices: 1}`, the activity row in `env.snapshot` holding `al-13` and `nt-21` as the seed stored them, and an identical retry returning the stored receipt marked duplicate. `replaced` keeps the value as the clock showed it.
- **Should fix 1.** `dataset.json` records `current_state_valid_from: 2026-11-15T20:10:00Z` under the generated source's `generation.parameters`; the README and the coverage report state that a Task starting earlier supplies its own watchlist, list and settings state. A title now exists from its first listing (guide version 1 `published_at`). Before then it and its episodes, credits, guide, offers and public reviews are hidden, and the watchlist and lists leave it out but keep it when the Agent saves (B41). At 2025-03-15, `titles.search {year_from: 2026}` returns only listed titles and `guide.get tt-pellmoor-junction` is `not_found` until 2026-04-15.
- **Should fix 2.** The dataset adds 313 US rental and purchase windows from a separate random stream. Each opens at the title's digital release (45 days after the US release) or, for older titles, between January 2023 and August 2024, and closes when the title's first fixture US rental or purchase opens, or in October or early November 2026. The generator checks that every diary entry is watchable on its date (249 with an open US offer, 1 within 60 days of release, 0 neither) and that no seeded rule could match a window. The coverage report repeats the check. Against the previous seed only the 313 offers and the text of `rv-0001` differ. The windows close before the dataset clock and ended offers are not listed by default, so the December requests read as before.
- **Should fix 3.** B42 tests `kinodex.services.list` before and after a `services.update`.
- **Should fix 4.** The opener's article now follows the month ("an October 17 screening").
- **Short-form `correction_ref`:** kept as built, as the review agreed.

### Re-review of 2026-11-28

The re-review of `c4051eb` found the review items resolved and asked for one should-fix. Package `eeadf8f` answers it; the approved proposal file, the evaluation seed (sha256 `1a008f66…fa92`) and every fixture are unchanged.

- **Should fix: a seed that `validateSeed` accepted could make a list tool fail with `internal_error`.** An alert, correction, notice or diary entry dated before its title's first listing was shown while the title was hidden, so `alerts.list`, `corrections.list`, `reviews.list` and `diary.list` could not name the title. A diary entry logged before the season of one of its episodes was added failed the same way in `diary.list` and the spoiler boundary of `titles.get`. `validateSeed` (`src/model.cjs`) now rejects both with `invalid_seed`. Writes and events cannot produce such records: they date records at the clock and see only listed titles and added seasons, and a guide version on an unlisted title fails with `invalid_event` because it must follow version 1. B43 runs the review's repro (`invalid_seed` at load), each record family one second before and exactly at the listing, the season case, and the guide event.
- **Optional: tool descriptions.** The write tools' descriptions no longer mention the loaded data or the clock; the README explains `later_history_removed`. `tools.json` changes only those 14 descriptions; no schema, error code or event changed.

### Follow-up review of 2026-11-28

The follow-up review of `d578dbe` (09:25 UTC) verified the re-review item fixed and asked for two data-realism must-fixes and ten should-fixes. Package `a88c624` answers them; the approved proposal file is unchanged.

- **Must fix 1: diary logging time.** `dev/build-fixtures.cjs` now dates each entry's logging in the owner's time zone (Dana: America/Los_Angeles; Ines: Europe/London). The viewing starts on a weekday evening or on a weekend afternoon or evening, earlier when Mira watches, and lasts the edition's or episodes' runtime. Dana logs 132 of her 250 entries the same day, straight after the viewing, 66 the next day, 44 two to six days later and 8 one to three weeks later, at 249 different times across 16 hours of the day; Ines's 60 entries are spread the same way. Twelve of Dana's entries (6 ratings changed, 5 reviews written later, 1 review shared more widely) and three of Ines's were edited after they were logged.
  - So that an edit never shows before it happened, a new optional seed field, `diary[].as_logged`, keeps the edited fields as first logged. Until `updated_at` the entry reads with those values and `updated_at` = `logged_at` (`diaryAsOf` in `src/catalog.cjs`), so the cutoff check that no later `updated_at` reaches the Agent still holds.
  - `kinodex.diary.update` writes `as_logged` on an entry's first edit. An edit or deletion before a seeded edit replaces it and reports it in `later_history_removed`, like other later history. `validateSeed` requires `as_logged` on a seed entry whose `updated_at` is after its `logged_at`. Release-date changes from events now also check first-logged dates. An own review written by an edit is listed as posted at that edit.
  - B45 reads a rating changed later and a review written later before and after the edit, runs an early update and deletion, and the Agent's own first and second edit. Over Core, the dataset demo's last stage reads `de-0058` (review written five days after logging) before and after its edit and runs one early update, checking the receipt and the activity row.
- **Must fix 2: review posting time against the text.** The fixture's public reviews are posted at varied times in US Pacific time (109 of 205 between 19:00 and midnight, 27 after midnight, 28 in the morning, 41 between 11:00 and 19:00), and a review dated on the title's release day is posted that evening. In the dataset a review's opening describes a viewing on the posting day or up to six days before, never before the US release, and only an opening whose time of day fits the posting time is used. A diary review's opening fits when it was logged, or when it was written for a review added by a later edit.
  - B44 reads each text on its own: the day it names (a date, a holiday, "yesterday" or "last night") and the time of day its words imply. It then checks that the viewing could have ended before the timestamp, in the fixture, Ines's seed and the dataset.
  - Against the seeds of `d578dbe` it flags 165 dataset public reviews, among them `rv-0003`, `rv-0006` and `rv-0012`; against this package, none. `rv-0006`, posted on Sunday, Feb. 15, 2026 at 17:14, now opens "Wednesday night pick, February 11."
  - B44 also checks the spread of times: at least 12 hours of the day and about half logged the same day; no more than three reviews share a time of day.
- **Should fixes done.**
  - **Watchability.** 62 earlier Brightreel or Northcast subscription windows in the US, around days when Dana watched a title that was on neither service. 148 of her 250 entries now fall on a day when the title was on her subscriptions (80 before), 17 more when it was free with ads, 84 more when she could rent or buy it, and 1 within 60 days of release. No seeded rule could match an added window (checked), and all close by 2026-11-10.
  - **Rewatch ratings.** A rewatch is rated within half a star of Dana's first viewing (within a star for Ines). The rewatch swapped ratings with a title seen once, so her ratings, and their 3.4 mean, are unchanged.
  - **Episode names.** The fixture's name list grew from 16 to 90 names, with one draw per episode as before, so the 14 most common names now cover 76 of 308 episodes (was 178).
  - **Text variety.** Openings have more forms and about a fifth of reviews have none: the five commonest first sentences now open 80 of 244 reviews (was 138 of 246). "Fine for older kids; the guide lists nothing worse than mild material." is gone (it was in 19 reviews), and no sentence now appears in more than 7 reviews.
  - **Times.** Person-made times now carry minutes and seconds: 13 of the dataset's 791 diary, review, rule, correction, list and watchlist stamps are on the hour, all hand-written fixture records. Most of the remaining on-the-hour times are scheduled offer windows (2,229 of 2,317), which open and close at a set time. 2025 has 15 published guide updates at an uneven cadence (none in January, February or October, up to three in a month), in Pacific office hours.
  - **Policies, paging, units.** The README says, next to the loading command, that `data/evaluation/policies.json` allows only the 18 reads under `scenario`. `kinodex.titles.search` takes an optional `offset` (B46). The coverage report's monthly table labels its units: `records_after_clock`, plus `monthly_units` in the JSON.
- **Should fixes not done.**
  - The 2026-01-02 rental batch and the offers that start and end at 08:00Z in every region. Offer dates decide which arrivals and price drops the dataset's alert history is built on, and the rule that only the named titles change availability between 2026-11-15 and 2026-12-31. Moving them would rebuild that history and recheck the December requests, so they are left as the README explains them.
  - 19 of 24 series with 13 episodes; weekdays drawn uniformly; 21 series started and none finished; and 77 of Dana's 188 film entries being rewatches (111 distinct films). These come from the fixture's main random stream, which also draws the offers, diaries, lists and corrections that follow. Changing them would redraw most of the fixture that the December requests, tests and walkthrough rely on.
- **Account history redrawn.** The dataset's texts now have their own random stream, so the structural records were drawn once more. The account history has the same shape (17 rules: 12 fired, 2 expired, 2 deleted, 1 waiting; 6 corrections; 18 notices; 3 lists) but other titles and times.
  - `al-13` is still *Sallowmere* on Brightreel (`of-01148`, triggered 2026-10-06, `nt-21`), but it is now created on 2026-09-10, so the review's 2026-09-01 repro returns `not_found` for it.
  - B39, B40 and the dataset demo now take their clock from `al-13`'s creation, a day later: 2026-09-12T03:59:00Z (20:59 Pacific on Sept. 11).

## Web page (added 2026-11-30)

The plan was approved as MCP only, and no reviewer has asked for a GUI on #226. On 2026-11-29 a track reviewer recorded on #217 that "A GUI or website is required of every Environment in this track" ([comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/217#issuecomment-7264763096)). `d2ae0ac` adds the page for that requirement; its scope is offered here for the maintainer to record:

- **Page.** `gui/index.html` and its controller `gui/src/app.js`, declared in `contribution/gui.json` (`pale.web` version 1) for the unmodified public Web Host. Its styles are one constructed stylesheet, since the Host's CSP refuses style attributes and style elements. The Host serves the page and forwards only the Agent tools the run's policy allows. Each page follows the reference product the approved proposal names for that job, under Kinodex's own name, mark and colours:
  - IMDb: the title page (year, certification and runtime under the name; ratings; Director, Writers and Stars; a Streaming column; top cast; a parents guide summary; versions; release dates; "Contribute to this page"), full cast and crew, people, episodes with spoiler-safe synopses for the owner or a household member, the parents guide by category with its severity bar and a separate Spoilers section, and Suggest an edit with the person's corrections (amend once, withdraw);
  - JustWatch: where to watch as offer rows by type with leaving strips and the person's services marked; a search with Stream, Free, Rent and Buy tiles, My services, My watchlist and Leaving soon filters, and Notify me; the region and services settings; alerts;
  - Letterboxd: the diary by month; Log a watch in the order of Letterboxd's "I watched…" dialog (date and rewatch, version, episodes, a review with a spoiler flag, watched with, half-star rating); edit and delete; reviews behind a "contains spoilers" gate; a ratings histogram; the watchlist with its count, filters and sort above the poster grid, side actions and an ordered editor saved once; and lists, each with a ranked grid, filters and sort, and "You've watched N of M" at the side.

  Notices list alerts that fired, correction decisions and guide updates. Since the re-review of 2026-11-30, every time is shown in the account's time zone with its abbreviation, posters are drawn on a canvas (superseded on 2026-12-06: no poster is drawn any more, each title shows a Commons photograph, see below), and no internal ID appears in the page's text; dates such as `watched_on` stay calendar dates.
- **Writes.** Each write sends the version read for the view (an editor keeps the version from when it opened) and a request ID. A change made elsewhere is reported, not overwritten; a retry after a lost response resends the same request and is applied once. Remove, Delete and Withdraw ask to confirm, with Cancel. Every App and Core refusal has plain wording. Under the read-only `scenario` policy the write controls are hidden and the Host refuses write tools.
- **Launcher.** `examples/web.cjs` starts the Host with the evaluation dataset for Dana, or (`--account ines`) Ines's task data in a separate run, loaded once through Infra's `env.load_seed`.
- **Evidence.** [`kinodex/evidence/README.md`](../../apps/kinodex/evidence/README.md) follows `docs/submission-evidence.md` §1: the implementation identifiers, an evidence index, and an ordered sequence of action, expected and observed result with a screenshot for each step. It covers the five approved workflows and the three example requests in Dana's run, whose clock moves forward from Dec. 1 to Dec. 11 through catalog events and `env.advance_time` from a separate Infra client; Ines's run; a region change in its own run; and the stale, lost-response, not-found, empty, read-only and phone-size cases. IMDb, JustWatch and Letterboxd reference screenshots sit beside the matching Kinodex screens. All were captured on 2026-11-30 without signing in: the JustWatch pages by a scripted Chromium, the IMDb and Letterboxd pages in the contributor's Chrome, with reviewer names, avatars and review text blurred on the Letterboxd reviews page. A Letterboxd Help article is the reference in place of a member's diary. For the re-review of 2026-11-30, seven more pages were captured signed in on 2026-12-01: the Letterboxd and IMDb watchlists, filled and empty; the Letterboxd "I watched…" dialog; and a Letterboxd list page, header and grid. The account and other members were blurred, and the films added for the filled watchlists were removed afterwards.
- **Outcomes by layer.** GUI: 157 browser checks, on both Node versions. MCP: the verifier's 52 checks, the walkthrough's 119 and the dataset demo's 36. Business: 46 tests. None of the earlier checks changed.

`d2ae0ac` changed no tool, schema, business rule or data; `gui/`, `contribution/gui.json` and the `gui_ref` that names it, `examples/web.cjs`, `tests/browser.cjs`, the README, the `web` and `test:browser` scripts and the manifest's `ui` and limitations were its whole package change. The changes of `7808750` are listed under [Re-review of 2026-11-30](#re-review-of-2026-11-30).

## Re-review of 2026-11-30

The re-review of `f99627c` (package `d2ae0ac`) by Chenngzz asked for three must-fixes and three should-fixes. It numbered its points as GUI 1–6 and data 1–8. Package `7808750` answers them; the approved proposal file is unchanged.

The data figures are `node apps/kinodex/tests/realism.cjs` run on the dataset of `f99627c` (before) and of `7808750` (after). The test is new; it exits with an error above each limit. On the earlier dataset 33 limits fail; on this one none do.

| Point | What changed | Before → after |
| :--- | :--- | :--- |
| GUI 1: internal IDs in notices | Correction-decision notices name what was corrected in words. They are written that way in the dataset and by the App's own `correction.decision` handler (`decisionText` in `src/rules.cjs`): the version, the region, the person and part, or the guide item. The page also removes Kinodex IDs from refusal and not-found text and from tooltips, and no longer shows the account ID or raw correction targets. Only the notice wording changed; which notices are written, and when, did not | "…The Juniverthorpe Choir (cr-01130) was declined" → "…Paperweight (Octavia Murphy as Sava Saarinen) was declined" (`nt-16`; the names are authored). The browser test now reads every step's page (text, form values, placeholders, labels, tooltips) for Kinodex IDs: 0 on 105 pages, on both Node versions |
| GUI 2: UTC and three time zones on one page | `kinodex.account.get` now returns the account's IANA `time_zone`. This is an additive output field; nothing else in the tool's input or output changed (`tools.json`; test T06). The page shows every time in that zone with its abbreviation, whatever the record's offset or the browser's zone. An alert's end is 23:59 on the chosen day in that zone. Dana's account is `America/Los_Angeles` and Ines's is `Europe/London` | Notices "Oct 6, 2026, 8:00 AM UTC", and "PDT" and "UTC" side by side on reminders → every time in PST or PDT for Dana and GMT or BST for Ines. Browser sequence T1 checks 44 times on Notices, 33 on Alerts, 200 on Reviews and 26 on Corrections. The scan of every page finds 0 UTC or `Z` times and 0 times without the zone |
| GUI 3: no posters (superseded on 2026-12-06: the canvas posters are gone and each title shows a Commons photograph, see the GUI revision below; this row records the 2026-11-30 page) | Each title's poster is painted on a `<canvas>` from its ID and name: a palette and motif from the title's words, layered gradients and shapes, grain, the title in a system font and a billing block. There are no image files, SVG, data URLs or `style` attributes | Coloured blocks with initials → drawn posters, the same for a title on every page |
| GUI 4: no reference screenshots for watchlist, lists and diary editing | Seven signed-in captures were added as references (`reference-w3-04` to `reference-w3-10`; provenance in the [evidence index](../../apps/kinodex/evidence/README.md)). The watchlist, the list page and the log form now follow them: the count above the grid; filter and sort controls; actions and help at the side; the ranked grid with numbers; and the "I watched…" field order | Watchlist, lists and diary editing "not captured" → references and matching screens paired in the evidence index |
| GUI 5: the first catalog screen shows generated data | The 173 titles beyond the named ones were written by hand (`dev/authored-films.cjs`, `dev/authored-series.cjs`) | First page: "A Winter in …" ×7, then "Far from …" ×6 → no opening twice ("A Field Guide to Leaving", "A Good Year for Plums", "A Thousand Paper Birds", "After the Flood", …) |
| GUI 6: `gui.json` top level | `status: implemented`, `surface_id: kinodex-web`, `entrypoint {kind: local_web, location: "#example"}`, `audience: ["reviewer"]`. The runtime accepts only a reviewer audience at the top level (`runtime/core/contribution.cjs:50`, "Reference GUI is reviewer-only"), so `agent` cannot be declared there; the `pale.web` extension declares the business page and its agent and user audience | `declared`, `kinodex-reviewer` → as above; the public verifier passes 52 checks |
| Data 1: titles from templates | Every title is written individually; one-word titles, names and questions are included | Titles in a pattern used three or more times: 165 of 184 → 0. Worst prepositional frame: "the X of X" ×17 → ×2. Shared place-name stem: "quarr" in 13 titles → at most 2. Title lengths by word count (1/2/3/4/5+): 3/57/93/24/7 → 51/71/35/19/8. Questions: 0 → 2 |
| Data 2: joined synopses with grammar errors | Each synopsis is written for its title, with named characters who are the title's first two credits | Most common opening (names masked): "in _ a" ×151 → ×2. A repeated sentence: 31 uses → 1. Plural subject with a singular verb: 22 → 0. Length: 14–23 words → 16–41 |
| Data 3: random genre combinations | Genres are assigned by hand with each certification. Animation is family fare, and no documentary is a thriller | Comedy 39, Thriller 36 … Adventure 22, nearly flat → Drama 90, Comedy 58, Family 29 … Western 7. Implausible pairs: 31 → 0 |
| Data 4: offers in batches | Offers open on their own days at the times stores use: local midnight, a minute after, or the early-morning feed. They usually close at 23:59 local. Each store has its own price points (99 cents, 49 cents or whole units), dearer in a title's first months, with cheaper SD rentals and dearer 4K purchases | Busiest start day: 556 offers on 2026-01-02 → 12; busiest end day 220 → 12. Most common start time: 08:00:00Z for 1,543 of 1,605 → 07:00:00Z (midnight Pacific in summer) for 265 of 1,701. Distinct local start times: 6 → 290. Price endings .99 ×1,005 and .49 ×2 → .99 ×524, .49 ×211 and .00 ×348. Rent price points: 17 → 40. SD rentals: 0 → 138 |
| Data 5: system times on the hour | Listings, seasons, guide updates and decisions fall in Pacific office hours with minutes and seconds. An offer rule fires on the catalog feed's first morning run after the offer starts | Notices on the hour: 22 of 22 → 0 of 18 (all between 06:00 and 17:00 Pacific). Guide versions: 246 of 264 → 0 of 270. Correction decisions: 8 of 8 → 0 of 8 |
| Data 6: evenly spread ratings, 20 authors, template sentences | Ratings scatter around each title's own standing. 72 authors write with their own habits. Every review sentence is used at most twice, counted by source and by its masked shape; the quoted sentences are gone | Mean 2.96 → 3.37; median 3 → 3.5. Rating spread within a title: 0.96 → 0.32 (overall 1.33 → 0.68). Authors: 20 → 64. Most-used sentence: 19 → 2. Texts with a quoted template sentence: 63 → 0 |
| Data 7: viewing | Dana watches series in sittings until a season is done, or drops them. She leans towards Friday to Sunday. About one film entry in eight is a rewatch, spread across the period. Episode counts per season are set per series | Rewatches: 77 of 250 → 26. Saturday and Sunday: 77 → 107. Seasons logged in full: 0 → 9. Sittings of three or more episodes: 0 → 9. Median days between episodes: 64 → 0. Series with 13 episodes: 19 of 24 → 1. Episodes per season: 4–8 → 3–26 |
| Data 8: names | 326 given names and 354 surnames, written by hand | Distinct first names: 60 → 327 (most common: 22 uses → 8). Surnames built from syllables: 379 → 0 |
| Must fix 1 | GUI 1 and 2, above | As above |
| Must fix 2 | Data 1–7, above | As above |
| Must fix 3 | GUI 4, above. The new references were captured signed in on 2026-12-01. The account name, handle and avatar, other members' names and the account's own ratings and history were blurred. Four films were added to each watchlist for the filled captures and removed afterwards | 9 → 16 reference screenshots |
| Should fix 1 | GUI 3, above | As above |
| Should fix 2 | GUI 6, above, with the runtime constraint | As above |
| Should fix 3: evidence outside the package | The evidence stays under `docs/validation/`, as the evidence standard allows; we ask the maintainers to confirm the location | Unchanged |

The page changes are in `gui/src/app.js`. The data changes are in `dev/authored-films.cjs`, `dev/authored-series.cjs` and `dev/authored-text.cjs`, which are new, and in the rewritten `dev/build-fixtures.cjs` and `dev/build-dataset.cjs`. `tests/realism.cjs` is new.

The tests that read generated data now find their records by role (the October arrival rule, Pellmoor's credit, the region-change rule), not by fixed ID. B39, B40 and the dataset demo's early write and event now use the October arrival rule `al-10` (*The Road to Tamworth* on Brightreel, triggered 2026-10-07, `nt-17`). The browser test gained sequence T1, the page scan and a W5 step that shows the "Edit diary entry" form beside the Letterboxd log dialog: 157 checks over 105 steps in 20 sequences, up from 136 over 98 in 19. Ines's seed and the package fixture keep the short smoke texts for reviews and episode synopses; the evaluation dataset writes them one per record.

## GUI revision of 2026-12-06

The review of PR #226 asked for the GUI to follow the GUI standard (`docs/gui-standard.md` at `main` `4d815e7`): the original product's layout and pictures on a page per workflow, and every control working. `main` at `4d815e7` was merged locally first (the Web Host serves an App's `root` and `public` folders since `a53babc`). Package commit `9782e88`, git tree `38796f6a88223cc04e9fbdebd448a7ea7449dff1`, package sha256 `074397ed2e428c166237301147fc30dfd05964708bf2f38cfeb09d8021200e04`.

**What changed**

- **Pictures.** (As of commit `9782e88`; the counts changed in the follow-up below.) The drawn canvas posters are gone. Each of the 184 titles has one stock photograph from Wikimedia Commons (`apps/kinodex/gui/public/img/t/`, 360×540; 113 CC BY-SA, 39 CC BY, 20 public domain, 12 CC0), shown wherever IMDb, JustWatch and Letterboxd show a poster, with a reviewed alt description. A photograph shows the kind of subject a title names, not the authored title, and the title page and the new **Picture credits** page (`#/credits`, footer link on every page) say so. People and services are initials. Raw downloads stay outside the repository. Faces were screened with an OpenCV Haar-cascade detector and every file by eye on contact sheets (218 Commons titles rejected, recorded in `dev/pictures/rejected.json`); small lettering or a distant figure can still have been missed. `contribution/gui.json` declares the `root` and `public` folders, `assets.catalog.json` names the pictures, and `LICENSE` carves the photographs out.
- **Where to watch.** With My watchlist on (the default), the words typed in the search box did nothing, because `kinodex.offers.search` ignores a query when `title_ids` is given. The page now narrows the watchlist by the words.
- **Smaller.** Initials beside each name on Full cast & crew, a poster in each diary row, and London's winter time written `GMT` where Chromium 159 writes `GMT+0`.
- **Tests.** `tests/browser.cjs` has a new sequence P: 23 routes by direct link and reload, then Back and Forward through all of them, return the same page with every picture loaded and described; the watch search; no failed file request on any page (the one provoked lost response of S2 is recorded apart); the Picture credits page lists every photograph. It takes `--port` so the Hosts use a chosen range.

No tool, schema, business rule, `service.cjs`, `src/`, fixture or dataset file changed.

**Checked on 2026-12-06, Node v22.23.5 only** (Node 18 is not installed here), Chromium 159 with Playwright 1.65.2; the repository pins 1.56.1 (Chromium 141):

| Check | Result |
| :--- | :--- |
| `npm test` in the App | 46 passed |
| `node dev/check-pictures.cjs` | 184 photographs, 8,427,211 bytes, each with an allowed licence, its own Commons page and a reviewed description |
| `npm run app:verify -- --app apps/kinodex` | 52 checks passed ([report](kinodex/public-runtime.node22.json)) |
| `node apps/kinodex/tests/browser.cjs` on the clean commit | PASS, 265 checks over 108 steps in 21 sequences ([report](kinodex/browser-2026-12-06.json), no unexpected console message or failed request) |

**Not rerun, so not claimed for the new package:** everything on Node 18; the walkthrough, the dataset demo, the repository suite, the base validator, the local merge with `main`, the CI job command and the realism limits (their reports carry package `91310fa2…` of `7808750`; the changed files are the page, pictures, tests, scripts and documents, so these results are expected to hold); the screenshots and sequence tables in [`kinodex/evidence/`](../../apps/kinodex/evidence/README.md), which show `7808750` with painted posters. The `gui-layout-compare` pairs and scores (part 3 of the standard) were produced afterwards: see [Layout evidence of 2026-12-06](#layout-evidence-of-2026-12-06).

### Audit follow-up of 2026-12-06

A delta audit of the revision above found nothing blocking and four items to fix; they are fixed in later local commits.

- **Credits wording.** The Picture credits page showed some raw Commons author lines (whole sentences, a derivative-work note, places and dates, "Unknown author" twice, "CC BY 3.0 us"). Each is now the creator's name or Commons username, from the file page; the file's source link and licence are unchanged. The mapping is `AUTHORS` in `dev/collect-pictures.cjs`, which also writes `credits.json`.
- **Pictures.** Four files that showed feet, legs or a statue (`tt-where-did-the-summer-go`, `tt-the-neighbour-s-cat`, `tt-ruby-slippers`, `tt-who-took-the-pier`) were replaced; the old Commons titles and the candidates rejected on the way are in `dev/pictures/rejected.json` (now 236 titles). Counts after the change: 184 files, 8,404,294 bytes; 113 CC BY-SA, 37 CC BY, 20 public domain, 14 CC0; 170 distinct authors. The README's Pictures section no longer says every person, part of a person and readable text was excluded: it says what was screened and lists the files whose subject carries incidental lettering.
- **Credit link.** The title page's Credit link opens `#/credits/<title id>`: the whole credits list with that title's entry marked and scrolled into view.
- **Superseded wording.** The older "canvas posters" sentences above and in the README are marked as superseded.

Checked after these changes: `node dev/check-pictures.cjs` passes (184 photographs, 8,404,294 bytes). A browser probe on Chromium (1360 and 390 px wide) of the title page Credit link, the marked entry in view, `#/credits` and `#/titles` shows no page error, failed request or Kinodex ID in the text. **Not rerun:** the full `tests/browser.cjs` suite and the package hash; both were refreshed after the layout evidence was added (next section), so the package sha256 above is that of `9782e88`, not of these changes.

### Layout evidence of 2026-12-06

Part 3 of the GUI standard: the `gui-layout-compare` skill run against saved pages of IMDb, JustWatch and Letterboxd, committed in [`apps/kinodex/evidence/layout/`](../../apps/kinodex/evidence/layout/README.md) (facts, `layout-compare.txt`, the report page `report/index.html` with each Kinodex screenshot beside the original's and its score, the capture scripts and a README). Local commits `40bc024` (GUI) and `662b8fd` (evidence).

**Result: 13 pairs scored, average 0.56 against the pass mark of 0.50 (a pass, complete).** Scores: title 0.54, title-series 0.52, credits 0.61, person 0.53, search 0.4996 (prints 0.50), guide 0.65, episodes 0.496 (prints 0.50), watch-search 0.49, watch-title 0.28, diary 0.71, lists 0.59, list 0.66, reviews 0.65. Nine pairs are at or above 0.50 by the unrounded score; four are below it, each explained in the README: `search` (0.4996, similarity 0.485 over the ceiling 0.97; prints 0.50 after rounding but is below), `episodes` (0.496, short synopsis rows against IMDb's tall ones), `watch-search` (0.49, one column and the top bar) and `watch-title` (0.28, the lowest: Kinodex's Where to watch page for one title is a card of tiles in one column, where JustWatch's title page is rows beside an "About the movie" column; not changed). The first measurement averaged 0.46 (fail); two pairs were state errors (`search`, `watch-title`) and were corrected by choosing a search word with several results (`#/titles/light`) and turning two Where to watch filters off, as recorded in the README.

**GUI changes (`40bc024`, `gui/src/app.js` only):** the cast & crew, parents guide and episode pages open with a title band and sit beside a "More to explore" column (the title's picture, genres, synopsis and links to its own other pages), as IMDb's do; the reviews page shows its numbers (reviews shown, yours, from others, behind a spoiler warning, the ratings histogram) in a column at the right, as Letterboxd's does. No tool, schema, rule, data or picture changed.

**Pairs with no original (N/A), as the README and the [evidence index](../../apps/kinodex/evidence/README.md#layout-comparison-with-the-original-pages) record:** the watchlist (not collected; Letterboxd's watchlist uses the poster-grid layout of its list pages), the member profile (saved, but no Kinodex page matches it), and the log, correction, alert, account, notice and editor pages, the diary entry and the picture credits (no public original).

**Privacy:** the Letterboxd pages were saved from a signed-in session. In every stored reference picture the signed-in account's name and avatar, the diary's "YOU" column, the list page's "You've watched" panel, JustWatch's "My Services" line, service chips, region picker and account icon, IMDb's "Recently viewed", every picture and the list and reviewer names are blurred or taken off; each of the 13 stored reference pictures was viewed at full size. The facts, cleaning file, report and documents were searched for the contributor's name, the account name, local paths and e-mail addresses (none found). The MHTML files stay on the contributor's machine, outside the repository.

**Checked on the final clean package commit `ed44fea` (apps/kinodex tree clean, Node v22.23.5 only):**

| Check | Result |
| :--- | :--- |
| `node apps/kinodex/tests/browser.cjs` (Node 22, Chromium 159.0.8154.6, Playwright 1.65.2) | PASS, 265 checks over 108 steps in 21 sequences ([report](kinodex/browser-2026-12-06.json), refreshed) |
| `npm test` (repository) | 22/22 stages passed |
| `npm run app:verify -- --app apps/kinodex` | 52 checks passed, business stage 46/46 ([report](kinodex/public-runtime.node22.json), refreshed); package sha256 `0e07f33c333b4e69d33eb81bce401b818abce8fbe6ba9bec4798f966fcb2fe4f` |

**Not rerun, so not claimed:** everything on Node 18 (not installed); `node dev/check-pictures.cjs` (no picture changed); the walkthrough, the dataset demo, the base validator, the local merge with `main`, the CI job command and the realism limits (their reports keep package `91310fa2…`); the screenshots and sequence tables in `kinodex/evidence/` (they show `7808750`, and the browser run wrote its pictures outside the repository); only the `watch-title` Kinodex picture was measured again for the layout evidence (the other pairs keep their measurement of 22:40 UTC; no score changed); the layout pairs were not measured on a phone viewport (the standard asks for the desktop pair; no mobile references were collected).

## Plan and implementation

Everything in the plan's first version is implemented:

- the 32 operations it lists (18 reads, 14 writes);
- the four events `offer.publish`, `offer.end`, `title.update` and `correction.decision`;
- the state, lifecycle, notice and activity-row rules;
- the fixture for Dana at the stated scale (184 titles, 300 episodes, 900 people, 2,432 credits, 244 guide versions, 6 services, 1,279 offers, 250 diary entries);
- task data for a second account with a different region and services;
- evidence for the three example requests against both accounts.

The README has the operation list, the error codes, the rules, the data a task can use for each workflow and an acceptance-row-to-evidence table.

The approval review left three items to resolve during implementation:

1. **Versions.** `expected_version` on every write is Core's instance `{epoch, revision}`. The watchlist, list and account-settings versions are App fields (`watchlist_version`, `list_version`, `settings_version`), returned in reads and receipts. The optional per-object checks use their own arguments (`expected_watchlist_version`, `expected_list_version`, `expected_settings_version`) and their own error, `object_version_conflict`. The proposal's "version 2" is `watchlist_version` 2, and the Monday session reads the new Core version before writing (W39–W40).
2. **Clock-driven offers.** In v1, rules are evaluated only by catalog events on the rule's title and by `kinodex.services.update`. An upcoming offer that starts by the clock alone fires no alert and writes nothing; a task delivers it with `offer.publish` at its start time, and the README says so for task authors. This is the most conservative reading: stored state never disagrees with the snapshot, reads stay pure, and example request 2 still works because *Copper Sky* returns by event. "Expired" means `expires_at` was reached with no recorded trigger, and an event at exactly `expires_at` fires nothing (B17, B19; W85–W90, W97–W98).
3. **Correction target.** A correction is identified by `{title_id, field, target}`, where `target` is the `edition_id`, `region`, `credit_id` or guide `item_id`. `correction_ref` uses the same key, the one-open-correction rule counts on it, and `no_change` compares against that target's current value. 142 minutes for the theatrical edition of *Salt Year* is accepted; for the extended edition it returns `no_change` (B20; W82–W83).

The review's answers are followed:

- Spoiler-safe reads default to the bound person's diary, and `as_of_person` stays.
- Mira's and Jules's boundaries come from Dana's entries whose `watched_with` includes them, and T02 has the Mira example (B4; W77).
- A certification correction is allowed with the required evidence note.
- The fixtures are MIT.

The suggestion on time coverage is followed: offers, guide versions, alerts and corrections cover 2026 onward, and the seed accepts any history.

Where the implementation adds to the plan's wording:

- The optional per-object version arguments and `object_version_conflict` (item 1).
- `no_change` for any write whose patch changes nothing; for `services.update`, the order of services does not matter. The plan names `no_change` for corrections only.
- A `withdrawn` correction status, a single `needs_info` round, and `current_value` stored on each correction at submission.
- `already_true` also on `alerts.update`; `already_submitted` when amending a correction that is already submitted; `alerts.delete` limited to active rules, like updates.
- `invalid_date` also for an `expires_at` that is not in the future and an episode watched before it aired. A diary entry logged after the clock is `not_found`, so editing it fails with `not_found` (this replaced the first submission's `invalid_date` case).
- App-level `invalid_arguments` for shape errors the schema cannot express, and `invalid_event` beside the plan's `target_not_found` for event payload errors.
- Each account records an IANA `time_zone` in its seed, used to decide "today" for `watched_on`. The same instant gives the same answer however Infra spells the clock (B13). Since the re-review of 2026-11-30, `kinodex.account.get` also returns it, an additive output field, so the web page can show every time in the account's zone; nothing else in the approved tool contracts changed.
- A derived per-title `my_subscriptions` summary in offer searches; back-to-back windows count as continuous, so a title is "leaving" only when that coverage ends within seven days.
- `kinodex.account.get` lists the people in the diary's `watched_with`, so the Agent can find valid `as_of_person` values.
- Writes that change an existing object take `{id, patch}`, and deletes and withdraw take `{id}`, so Core's `constraints.ids` and `constraints.fields` apply directly (W66–W67).
- The walkthrough's reference replies are evidence for the data and tools, not model trials. Code assembles every reply from tool output, using fixed sentence templates; checks compare each reply's facts with what that account saw.

Open item kept as built: the short-form `correction_ref`. The approved example event names its correction by `{title_id, field}` only. Kinodex accepts that short form only when exactly one open correction matches the title and field; otherwise it fails with `target_not_found` and asks for the target (B22). It was kept so that the approved example applies verbatim (W99), while the full key `{title_id, field, target}` remains the documented form and can never reach the wrong correction.

## Package boundary

The package imports only Node built-ins and its own files. `service.cjs` is the provided launcher and the only file that loads the runtime. The optional diagnostics adapter carries IDs and counts only and cannot change business results (B37). `tests/schema-validator.cjs` is a byte-identical copy of the public validator. The walkthrough finds the runtime by walking up to the checkout, or through `PALE_RUNTIME_ROOT`. Only `apps/kinodex/` and this report are added; no registry or runtime file is changed. The web page runs on the unmodified public Web Host, `runtime/web/server.cjs`. The launcher, `examples/web.cjs`, finds the runtime the same way as the walkthrough; the browser test, `tests/browser.cjs`, uses the checkout's `runtime/` or `PALE_RUNTIME_ROOT`. Both use `runtime/prepare.cjs` and `runtime/client.cjs`, and `tests/browser.cjs` is the only file that needs Playwright, the repository's pinned browser-test dependency.

## Data and licence

**Since 2026-12-12** the catalog is real and the text below describes the earlier catalog, written for Kinodex. Today: Wikidata (CC0), English Wikipedia (CC BY-SA 4.0) and TVmaze (CC BY-SA 4.0) for titles, episodes, people and credits, each record with its source in `apps/kinodex/data/real/` and the attribution in `apps/kinodex/data/CREDITS.md`; the code is MIT and the adapted synopses and summaries keep CC BY-SA 4.0. The services, offers, guides, reviews and the accounts are synthetic. The proposal-fixed names below are no longer used: real titles play their parts. See [Revision of 2026-12-12](#revision-of-2026-12-12-the-real-catalog).

`data/evaluation/` holds the 2025-2026 evaluation dataset described above, rebuilt by `dev/build-dataset.cjs` from the fixture below.

`fixtures/minimal.json` (1,210,588 bytes, one record per line) holds the public catalog:

- 160 films and 24 series, 40 of them with two editions;
- regional certifications for the US, UK and CA;
- versioned parental guides;
- 6 services written for Kinodex, and their offers.

It also holds Dana's account: watchlist, 250 diary entries, 3 lists, 5 alerts, 3 corrections and 4 notices. Its compact JSON stays under the runtime's 2 MB MCP request line.

`examples/task-data/` holds Ines's seed (1,149,817 bytes, same catalog), binding, policies and dataset. `dev/build-fixtures.cjs` rebuilds both from the hand-written catalog, names and text in `dev/authored-films.cjs`, `dev/authored-series.cjs` and `dev/authored-text.cjs` and the hand-authored named records, with the generator seed `20261201`. Their review texts and episode synopses are short smoke texts; the evaluation dataset writes them one per record. `contribution/dataset.json` records that as `method: scripted` with that seed.

All text is original and fictional; nothing was crawled, copied, translated or adapted. There are no media assets. `apps/kinodex/evidence/` also holds sixteen screenshots of IMDb, JustWatch and Letterboxd pages, kept as review references for the web page only; they are not part of the package. Code and fixtures are under the repository's MIT License. The code, fixtures and this report were prepared with AI assistance (Claude); the author reviews them and is accountable for them.

Some titles fixed by the approved proposal share names with real works or products:

- *Lantern Hill*: a 1990 TV film.
- *Copper Sky*: a 1957 Western.
- *Harbor Lights*: a 1963 film and a song.
- *Fieldglass*: a software product.

They are kept as approved, and the README lists them for a decision. A web search on 2026-11-24 found no exact match for the other named titles, services and places (among them Kinodex, Brightreel, Northcast, Kettlewing, Plumvale, Tinlark Store, Openfern, *Salt Year*, *Quiet Harbour*, *Ambervane*, *The Wrenfield Clock* and *Pocket Comets*). People's names were not searched one by one. The 173 titles written for the re-review of 2026-11-30 were checked against general knowledge only, without a web search; some may share a name with a real work, and the README lists them for a decision.

In `kinodex/reference-suite.node*.json`, report paths inside stage commands were rewritten from a local temporary directory to `.artifacts/`. No other report was edited.

## Not claimed, and what remains

For the revision of 2026-12-12, see its own *Not claimed* list above; what follows describes the earlier packages and still applies where it says so.

- **Model-agent runs:** deferred for v1. No task uses Kinodex yet; designated-model rollouts with a failure analysis will be attached to those tasks or to this PR.
- **Interface:** no reviewer console. The web page is local and single-account (the loopback Host binds one run). MCP remains the declared interface, as approved; the maintainer has yet to record the added GUI scope.
- **Deployment:** no production deployment.
- **Remaining:**
  - independent maintainer reproduction and acceptance;
  - official PR CI on the implementation commit (`public-runtime (18)`, `public-runtime (22)`, `base-runtime-compatibility`), which awaits maintainer approval of the fork's workflow run;
  - human review of realism (including the hand-written catalog, the generated dataset and the measures under [Re-review of 2026-11-30](#re-review-of-2026-11-30)) and of the titles, people, services and names written for Kinodex, including the proposal-fixed namesakes above;
  - a decision on the short-form `correction_ref`.
