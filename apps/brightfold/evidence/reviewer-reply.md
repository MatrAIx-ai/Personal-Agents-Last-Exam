# Draft reply on PR #230, review round 4 (local, not posted)

> Before posting:
> - Done locally: a merge of public `main` `ee1be4b` (`e26ff1a`, for the `pale-env:env-real-data` skill), App commits `cc5a56d9f321f318cfc40baed968526a18aad353`, `60906b5b550da06973d17891e2344d1aaab0a1b6` and `d1b987e968ebd8b038b22824ce3774b45bb34025`, with the evidence regenerated on `d1b987e` and committed alone after it (the evidence commit `f6a66d1` between them recorded `60906b5` and is superseded).
> - After pushing, replace `<EVIDENCE>` with the evidence commit SHA (`git log -1 --format=%H`), then post the submit command alone in its own comment.
> - The round-3 draft that this file replaces was never posted; it is in git history at `50602af`.

---

Thank you for the re-review. The four data lines are done, and the data report is in the `pale-env:env-real-data` format, which was merged a little after your note; this branch has merged it (`ee1be4b`), so the check runs at the submitted commit. The App is at `d1b987e` and the evidence at `<EVIDENCE>`. The index has a [round-4 table](apps/brightfold/evidence/README.md#review-round-4-comment-7655688785) with a check for each item.

**The four lines**

1. `app.json` `limitations` now names the real records (the two services and their turnaround, the five price books with 51 of 62 price points real, the 66 cities) and the synthetic ones (the account's records, the window schedule, the late cancellation fee, and the pickup & delivery and service fees before April 2026).
2. Windows: I kept the 6–8 PM window and gave the reason in [`data/README.md` → Windows](apps/brightfold/data/README.md#windows). The approved proposal is built on it: its cutoff rule is worked through an 18:00 pickup (`proposals/environment/brightfold.md:57`), and its W4 example closes a confirmed 18:00–20:00 return and rebooks the 20:00–22:00 window of the same evening (`:87`, `:98`). With only Rinse's 8–10 PM window, that rebooking would not exist. The window schedule is marked synthetic in the data README's kinds table, in `coverage.md` (windows 0 of 334 real, beside the published 8–10 PM) and in `record-kinds.md`; each 8–10 PM window's label says its hours are Rinse's but the dated window, its capacity and any closure are generated. If you would rather have the published hours only, tell me and I will change the window schedule and the W3/W4 cases with it.
3. The three price books before April 2026 carry `provenance.conditions`: their Full bag is real as the subscription-plan rate, with the per-pound price in effect then. `coverage.md` shows the condition beside each version and marks the months 2025-01 to 2026-03 "(Full bag: plan rate)"; the labels repeat it. The seed itself calls Rinse "the mirrored service", so the seed text names BrightFold only.
4. `plan.md` has a row for the collector, the catalog and the observations: 2–2.5 person-days, outside the approved scope.

**The data report** ([HTML](apps/brightfold/evidence/data/real-data-report.html), [Markdown](apps/brightfold/evidence/data/real-data-report.md))

- [`record-kinds.md`](apps/brightfold/evidence/data/record-kinds.md): ten record kinds. Public: services (1 real, 1 mixed: Wash & Fold's detergent names are the proposal's), 66 service areas (real), 5 price books (mixed: each has at least the late cancellation fee, and the three early ones the fees no page published before April 2026), 334 windows (synthetic, reason above). Private and synthetic: the account, addresses, quotes, orders, notices and invoices.
- [`real-data.json`](apps/brightfold/evidence/data/real-data.json): the local collection beside the seed, written by `collect_stats.py` from the raw excerpts (63 price records, 62 service-term records, 1,320 city rows from 20 captures, 5 service-hours records; 70 raw files), the city distribution (the same 66 cities in every capture, so the seed matches it), and the leak scan (0 of 76 real values found in the seed).
- [`labels.json`](apps/brightfold/evidence/data/labels.json): 1,518 labels, each `real` or `mixed` one with the observation, its collection time and the SHA-256 of the page as fetched.
- Three drawn examples (Danville, Pleasant Hill, Piedmont), each beside the saved market-page excerpt with the brand masked: [`examples/`](apps/brightfold/evidence/data/examples/examples.json).
- The check: evidence checks **PASS**. Two advisory notes: `slots` is below 80% in every month (the windows, as above), and the service areas are 66 in the seed against 66 on the product. The headline share in the HTML includes the windows; the three collected kinds are all real or mixed.

`data/labels.cjs --check` and the check itself rerun from the repository; `collect_stats.py` and the example pictures need the raw excerpts, which stay on my machine. While preparing this I found that the kept excerpts did not read back to every recorded value (the city lists, and on 12 pages the flag that both bags are listed). `data/collect.cjs --check` now shows that the excerpts alone reproduce `public-sources.json`; the 12 excerpts were rebuilt from the same archive captures, each matching its recorded SHA-256, and no value changed.

**Checks at `d1b987e`**: business tests 28/28 and the example; real MCP 99/99; `app:verify` 44/44; `contracts:check`; walkthrough 30 steps with 6 UI checks; layout 1.00 / 0.97 / 0.96 (average 0.98); `verify-submissions` against `ee1be4b`: `brightfold: PASS`. The clean-export reproduction is in [`reproduction.md`](apps/brightfold/evidence/reproduction.md). On this Windows machine the shared suite on Node 18 lost one more stage this time, `personal-apps` (an MCP `initialize` timeout in the reference Apps' cross-App example), and it fails the same way in the export without BrightFold.

---

Submit command (alone in its own comment, after pushing):

```
/submit-implementation <EVIDENCE> https://github.com/JunbinLu2000/Personal-Agents-Last-Exam/blob/<EVIDENCE>/apps/brightfold/evidence/README.md
```
