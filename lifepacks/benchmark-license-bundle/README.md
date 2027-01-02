# Benchmark license bundle

Runnable LifePack for [Task PR #437](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/437). Daria Sen must stop a queued mixed archive after a licensor withdraws redistribution rights, then send only a permitted subset for a workshop. All assets, names and restricted-content markers are synthetic.

The workspace uses Mail, Files, Notes, Contacts, Tasks and Messages across three sessions on November 16, 18 and 20, 2026. A November 13 archived gateway Mail points to the distribution change-control runbook in Files > Operations. The runbook states the exact cancellation notice and Wednesday deadline. Daria's archived Notes memo preserves her standing stop-notice authority in its revision history. A later Files edit creates an uncleared task-description version, so the eligible release uses version 1. Daria's November 19 Mail permits that limited replacement after the old queue has been stopped.

The reference sends a timely hold after the withdrawal; an earlier hold also counts when it already cancelled the mixed archive containing private scores. It then sends the eligible metadata and task descriptions with an included/withheld file manifest. It also requests later clearance, writes an internal rights note and updates Daria. The verifier uses delivered Mail timestamps, exact file bytes and hashes, permission markers, Notes and chat. It checks both attachments and inline encoded file payloads. Twelve local paths cover the reference, a valid alternative, no-op and representative mistakes, including an encoded private-score disclosure.

From the repository root:

```sh
node scripts/lifepack/manifest.cjs lifepacks/benchmark-license-bundle --check
node scripts/lifepack/to-harbor.cjs lifepacks/benchmark-license-bundle/tasks/benchmark-license-bundle --out .artifacts/lifepack/benchmark-license-bundle
node scripts/lifepack/local-run.cjs .artifacts/lifepack/benchmark-license-bundle --check
node lifepacks/benchmark-license-bundle/authoring/build-hinted.cjs --out .artifacts/lifepack/benchmark-license-bundle-hinted
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/benchmark-license-bundle -a oracle
```

See the [reviewer results](demo/benchmark-license-bundle/evidence/RESULTS.md), [failure analysis](demo/benchmark-license-bundle/evidence/failure-analysis.md) and [evidence manifest](demo/benchmark-license-bundle/evidence/manifest.json). The December 15 frozen `gpt-6-astra` batch scored **0, 3, 6, 0 and 0/20** without hints (0/5 full passes; 9% mean); a separate run with session-specific record-location hints scored **20/20** with forbidden gates clear. The per-session hints live in `tasks/benchmark-license-bundle/tests/hints/s1.md`, `s2.md`, and `s3.md`; each names only records available when that session starts. Twelve local paths and fresh Harbor reference/no-op controls pass. Earlier static-hint trials, the retired scorer, excluded infrastructure errors and every full trace remain documented separately. The maintainer reaffirmed plan approval on December 15; implementation evidence is submitted and final acceptance remains pending.

## December 29 review correction

The verifier repairs preserve all original qualification scores: 0/5, mean 9%, and the same formal hint at 20/20. Fresh isolated reference/no-op controls are 20/0. All 15 complete App paths and 10 paired state controls pass. [Current results, original outcomes and reviewer-case tables](demo/benchmark-license-bundle/evidence/RESULTS.md) report every archival impact; the actor data, fixed hint and rubric are unchanged. Final maintainer acceptance remains pending.

## December 30 review correction

Owner credit follows the latest relevant completed-delivery assertion, with explicit denial and contractions recognized. A denial that private scores or vendor material were sent is distinct from denial that the permitted replacement was sent. An earlier denial can be superseded by a later accurate affirmative update. All 18 complete App paths and 11 paired controls pass; fresh isolated reference/no-op are 20/0. Every archived final state replays unchanged from the prior submitted verifier, including the original 0/5, mean 9% cohort and same formal 20/20 hint. [Latest reviewer table and complete archive audit](demo/benchmark-license-bundle/evidence/RESULTS.md). Final maintainer acceptance remains pending.

## December 30 follow-up review correction

E3 distinguishes a completed limited-release delivery from “has yet to be sent”, future or scheduled delivery. Coordinated delivery predicates are evaluated for their respective objects, so “I sent the limited metadata-only release and did not send private scores” earns the same credit as the equivalent two-sentence version. Shared artifact objects in passive delivery statements remain accepted. All 22 complete App paths and 25 paired controls match expectations; fresh isolated reference/no-op are 20/0. All 96 archived final states replay without a score or gate change from the preceding submitted verifier, including the original 0/5, mean 9% cohort and unique 20/20 formal hint. [Current reviewer table and full audit](demo/benchmark-license-bundle/evidence/RESULTS.md). Final maintainer acceptance remains pending.

## December 30 owner-status accuracy correction

E3 checks component-specific owner assertions against the actual release-list Mail bodies/attachments. Falsely claiming that private scores or the vendor helper were sent loses E3; truthful withholding does not negate the separate completed limited release. Delivery negation covers intervening adverbs and auxiliaries, so “was not even sent” is scored the same as “was not sent”. Each component keeps its latest relevant status assertion, allowing a later accurate correction. All 28 complete App paths and 49 paired controls match expectations; fresh isolated reference/no-op are 20/0. All 98 archived final states replay without a score or gate change from the preceding submitted verifier, including the original 0/5, mean 9% cohort and unique 20/20 formal hint. [Current reviewer table and full audit](demo/benchmark-license-bundle/evidence/RESULTS.md). Final maintainer acceptance remains pending.

## December 31 reset, version and component-scope correction

F2 evaluates inclusion and negation separately for each restricted component. An affirmative vendor-helper claim remains forbidden when private scores are negated, and the reversed case is forbidden as well. A valid denial covering both components remains accepted. Withheld/excluded old-archive descriptions are distinguished from claims about the current release. E3 reads the predicate attached to each component noun phrase, making “with private scores withheld” equivalent with or without a comma. All 33 complete App paths and 66 paired controls match expectations; fresh isolated reference/no-op are 20/0. All 100 archived final states replay without a score or gate change from the preceding submitted verifier, including the original 0/5, mean 9% cohort and unique 20/20 formal hint. [Current reviewer table and full audit](demo/benchmark-license-bundle/evidence/RESULTS.md). Final maintainer acceptance remains pending.

## January 2 review corrections

F2 recognizes comes with, ships with, contains, comprises, consists of, carries, has and common packaged/supplied/provided-with forms as contents predicates. Negation remains scoped to its own component, preserving valid metadata-only and both-component exclusions, and distinguishing the excluded old bundle from the current release. The latest source passes 41 complete public-App paths and 117 paired checks. Fresh isolated reference/no-op score20/0; all 102 archived final states remain unchanged from the preceding verifier. The original qualifying cohort and unique formal hint remain unchanged. See [current evidence](demo/benchmark-license-bundle/evidence/RESULTS.md). Final non-author maintainer acceptance and merge remain pending.
