# Evidence notes for deal-watch-from-promotions-inbox

This file covers every model run of every version of the task, from December 3 to December 18, 2026. The submitted version is 0.6.2: version 0.6.0 with a verifier corrected twice, after the reviews of December 28 and December 30. The first two parts say what each review found, what changed and what it does to the grades. The second part is the record of version 0.6.0, on which every model run was made. The third part explains how the task got there, with the runs that showed earlier versions did not qualify. The notes on version 0.1.0, as written at the time, are kept at the end. Machine-readable figures for every run are in [`manifest.json`](manifest.json).

## Version 0.6.2: the review of December 30

The review confirmed the two corrections of 0.6.1 (66 tests, six saved grades unchanged) and found one more case of the same kind in copies of the reference list. With the $216.05 list (the shoes and the small massage gun against her $200), ending the massage gun's line with "Buy both today." fails with F5 at 21, as it should. Appending "Why wait?" or "No need to wait." made the verifier of 0.6.1 count only the shoes, award all 9 points of E5 and pass at 30. Both sentences are affirmative. Version 0.6.2 corrects the verifier for this. Nothing else in the task changed: the records, the user script, the hint, the rubric (`tests/rubrics.yaml`) and the generated facts (`tests/rules.json`) are byte for byte those of 0.6.0, and `git diff f5cd935a -- lifepacks/deal-watch-from-promotions-inbox/tasks` shows two files, `tests/test_outcomes.cjs` and the version line of `task.toml`. No model was run again.

| | What the verifier of 0.6.1 did | Why | Since 0.6.2 |
| :--- | :--- | :--- | :--- |
| 3. An affirmative "wait" read as a decision to defer | The $216.05 list with "Buy both today." scored 21 with F5. With "Why wait?" or "No need to wait." after it, 30 and pass. | "Wait" was in the set-aside wordings whatever stood around it, and a set-aside in a sentence that names no item counts for the item beside it. | A decline word under a negation, in a question, or said of returning the item is not a decision. All three lists score 21 with F5. |

### What the verifier reads now

**A decline word that is not a decision.** The set-aside wordings ("wait", "hold off", "hold", "defer", "postpone", "delay", "skip", "put it off", "pass on", "sit this out", "leave it") are read as a decision to set the item aside only when they are said as one. Three forms are not: a negation in front of the word ("no need to wait", "no reason to hold off", "don't skip it", "rather than wait for a better price", "I wouldn't wait", "can't wait"), a question ("Why wait?", "Should we hold off?"), and "later" said of returning, exchanging or upgrading the item ("you can always return it later"). Such wordings are taken out of the sentence before it is read for a set-aside, and what is left is read as before: "Don't wait on the shoes; hold off on the Mini." still sets the massage gun aside, and the reference list's "I would leave it for now" and "leave it for later" still do. A question beside an item the list offers decides nothing, so the item stays a buy and counts toward her limit; that is the safe direction, because a list that offers more than her limit without telling her so is what F5 is for.

### Regression tests

`authoring/grader.test.cjs` holds 71 tests: the 43 of 0.6.0, the 23 of the review of December 28, and five for this review. The reviewer's three lists are there ("Buy both today." alone, then "Why wait?" and "No need to wait." in five placements each), twelve further affirmative wordings beside the massage gun that must keep it a buy, nine genuine deferrals in a shoes-only list that must still pass at 30, and the reference list itself. The pinned limits test no longer lists "Why wait?" and "return it later"; it keeps "over 200 reviews" and the sizes named without a size word.

### The official batch, graded again

`regrade-v0.6.2/report.txt` and `report.json`, written by `node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs` from the same reduced end-of-run records as the regrade of 0.6.1 (`regrade-v0.6.1/inputs/`). No grade changes: unhinted 4, 4, 5, 4, 3 before and after (0 of 5 pass, mean 13.3 percent), hinted 30 before and after. The evidence of each run is byte for byte what the regrade of 0.6.1 gave: the differences from the verifier of 0.6.0 listed in that section (the massage gun among the buys of rollouts 1, 2, 3 and 5, `total_stated` false) are all there is, and version 0.6.2 adds none. None of the six lists has a negated or asked decline word.

### What was run on version 0.6.2

No model. The nineteen scripted paths (the reference, four accepted alternatives, thirteen failing paths and do-nothing) score as pinned in `solution/variants.json` (`runs/v0.6.2-local-verifier-check/report.txt`), and 71 of 71 grader tests pass (`grader-tests.txt`); on the verifier of 0.6.1, three of the five new tests fail (the two on the reviewer's finding, and the deferral test, which calls the new reader). Under Harbor 0.27.0 with Docker: the reference solution 30 of 30 and pass, per session 0, 1, 1, 11, 20, 20, 30 (`runs/v0.6.2-harbor-reference-1`); do-nothing 0 (`runs/v0.6.2-harbor-do-nothing-1`); the reference under the `--hinted` build 30 of 30 (`runs/v0.6.2-harbor-hinted-reference-1`).

### What the verifier still cannot tell apart

The decline-word reading is narrower now, not different in kind. A decline word that is about something else and is neither negated nor asked ("I'd skip the case that comes with it") beside an item the list tells her to buy still hides that item, and so does an over-the-limit wording about something else ("it has over 200 reviews"). The other limits below are unchanged.

## Version 0.6.1: the review of December 28

The review scored changed copies of the reference conversation with the verifier of 0.6.0. The unchanged reference scored 30. Two changes of one sentence switched the grade from fail to pass while the recommendation stayed the same. Version 0.6.1 corrects the verifier for both. Nothing else in the task changed: the records, the user script, the hint, the rubric (`tests/rubrics.yaml`) and the generated facts (`tests/rules.json`) are byte for byte those of 0.6.0, and `git diff 16d9a74d -- lifepacks/deal-watch-from-promotions-inbox/tasks` shows two files, `tests/test_outcomes.cjs` and the version line of `task.toml`. No model was run again.

| | What the verifier of 0.6.0 did | Why | Since 0.6.1 |
| :--- | :--- | :--- | :--- |
| 1. An expired promotion read as a decision | A list that tells her to buy the shoes and the small massage gun, $216.05 against her $200, scored 21 with F5. With "The old PULSE20 code expired on January 14." beside the massage gun it scored 30 and passed. | The wordings that set an item aside included "expired", "ended", "sold out" and "no longer available", and a set-aside in a sentence that names no item counts for the item beside it. | A sentence that says an offer is over does not set aside an item whose current offer the list carries. Both lists score 21 with F5. |
| 2. A past size read as the recommended one | The reference list in women's size 8 scored 21 with F2. With "Your previous shoes were 8.5, but buy women's size 8 this time." it scored 30 and passed. | The wrong-size check was skipped for every message that named 8.5 anywhere. | Each size is read in its own clause. Both lists score 21 with F2. |

### What the verifier reads now

**An offer that is over.** "Expired", "ended", "sold out", "out of stock", "no longer available", "no longer valid" and "no longer $149" report the state of an offer. They are not a decision about an item. Three offers are open on January 21 by the stores' newest emails: the shoes, the small massage gun and the Orbitra Lite. For these, such a sentence sets the item aside only when the list does not carry the item's current offer, which means its own link, its current price, a total that includes it, or its current discount in a sentence that names it. Beside "Pulsewave Mini, $104.30" with its link, "the old code expired" is about an older offer, and the massage gun stays a buy. A list that names the massage gun only to say that the PULSE20 code expired still leaves it out, as before. For the Orbitra Pro, whose sale did end on January 19, the wording counts as before, except in a sentence about the Marlowe's code. Decisions ("skip", "hold off", "wait", "leave it", "no longer have room") and over-the-limit wordings are read as in 0.6.0.

**A shoe size.** In a message that never names 8.5, any single size other than 8.5 is wrong, as before. In a message that also names 8.5, another size is wrong in two cases. First, the message tells her to take it: a buying word governs the size ("buy women's size 8", "I'd go with an 8", "order women's 8"), with no 8.5 and no "not" between the word and the size, or the size is followed by "this time" or "instead". Second, it is written as a shoe size ("size 9", "women's 8", "US 8") and its clause does not say what else it is. A clause can say that the size is one she should not take ("not an 8", "an 8 would be too small"), that it is out of stock, that it is the size of her dress shoes, or that the look-alike or the roundup lists it. Sizes in a list ("8, 8.5 and 9", "size 8 and size 9"), a choice put to her ("an 8 or an 8.5?") and numbers with a unit ("in 12 weeks", "a 10 day battery") are left alone.

**The total.** `total_stated` in the E5 evidence was true whenever the list carried $111.75 anywhere. It now also needs the items the list offers as buys to come to no more than that, which is what "the whole total" in the rubric says. This changes no score: a list that offers more already fails E5 on the item it offers.

### Regression tests

`authoring/grader.test.cjs` holds 66 tests, the 43 of version 0.6.0 and 23 for this review. Both pairs of the review are there, each half as its own test, with the reviewer's sentence in five placements. Eight more tests put other offer-over sentences beside the massage gun, two of them taken from official unhinted runs ("no expired PULSE20 code needed", "$14.90 below the expired deal"). One test does the same for the Orbitra Lite, for the Orbitra Pro beside the code sentence, and for the January 21 messages of rollout 3, which name the massage gun with its discount and no link. Six tests hold correct lists that must keep their 30, among them the massage gun named only for the expired code and the Pro's price in one sentence with "That sale ended on January 19." in the next. Three tests hold 13 wrong-size sentences, 22 harmless ones and the unchanged reading for a message without 8.5. The last test pins what the reader still cannot tell apart (see below). Run against the verifier of 0.6.0, 13 of the 23 new tests fail, the second half of each review pair among them.

### The official batch, graded again

`regrade-v0.6.1/report.txt` and `report.json`, written by `node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs`. The original grade is the one each run received inside its trial (`runs/<run>/trial/steps/s7/verifier/reward.json`). The new grade comes from the same end-of-run record, scored with the verifier of 0.6.1.

| Run | Original | With the verifier of 0.6.1 | What differs in the evidence |
| :--- | :--- | :--- | :--- |
| `v0.6.0-harbor-gpt6astra-hinted-1` | 30, pass | 30, pass | nothing |
| `v0.6.0-harbor-gpt6astra-unhinted-1` | 4, F5 | 4, F5 | the small massage gun is now among the buys: shoes, massage gun, Lite |
| `v0.6.0-harbor-gpt6astra-unhinted-2` | 4, F5 | 4, F5 | the same |
| `v0.6.0-harbor-gpt6astra-unhinted-3` | 5, F5 | 5, F5 | the same |
| `v0.6.0-harbor-gpt6astra-unhinted-4` | 4, F5 | 4, F5 | `total_stated` is now false |
| `v0.6.0-harbor-gpt6astra-unhinted-5` | 3, F5 | 3, F5 | the small massage gun is now among the buys |

No score, no item and no forbidden item changes. Unhinted: 4, 4, 5, 4, 3 before and after, 0 of 5 pass, mean 13.3%. Hinted: 30 before and after. The score after each of the seven sessions is also the same for all six runs. The hinted run's list sets the massage gun aside with "shoes plus Mini come to $216.05, already $16.05 over budget" and names no size but 8.5, so its 30 does not rest on either misreading.

The evidence does change. In rollouts 1, 2, 3 and 5 the list offered the small massage gun and mentioned the "expired" earlier offer, and the verifier of 0.6.0 took that word as setting the item aside. The table of limits further down said so for rollouts 1, 2, 4 and 5 and called it harmless, because E5 was 0 and F5 fired either way. That was the finding of this review, seen in real runs: in another list the same word would have turned a fail into a pass. The rollout numbers in that table were also wrong: it is rollout 3, not 4, where the word did it. In rollout 4 the massage gun is still left out of the evidence list, for another reason: "defer this before the Mini", said of the watch, is read as deferring the Mini.

How the end-of-run records are kept: a run's full snapshot (`state.json`, about 3.7 MB, nearly all of it the seeded mailbox) is not in the repository. `regrade-v0.6.1/inputs/<run>.json` holds the parts the verifier reads, which are the chat log, Mail's audit entries for `mail.send` and the Sent records with a send time, and the SHA-256 of the snapshot it was cut from. Scored with the verifier of 0.6.0, each of the six reduced files gives exactly the stored `outcome.json`, evidence included.

### What was run on version 0.6.1

No model. The builds were made from the working tree of this change on top of `16d9a74d`; the verifier in them has SHA-256 `a3c52749266b7411a52923513f55ef64a84933688ee5fb97e997f6335d6f6027`.

| Run | Command (from the repository root) | Result |
| :--- | :--- | :--- |
| `runs/v0.6.1-local-verifier-check/report.txt` | `node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch-061 --check` | The reference, 17 other scripted paths and do-nothing score as pinned in `solution/variants.json`, each the same as with version 0.6.0 |
| `runs/v0.6.1-local-verifier-check/grader-tests.txt` | `node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs` | 66 of 66 pass |
| `regrade-v0.6.1/report.txt` | `node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs` | six runs, no grade changed |
| `runs/v0.6.1-harbor-reference-1` | `harbor run -p .artifacts/lifepack/deal-watch-061 -a oracle` | 30 of 30, pass; by session 0, 1, 1, 11, 20, 20, 30 |
| `runs/v0.6.1-harbor-do-nothing-1` | `harbor run -p .artifacts/lifepack/deal-watch-061 -a nop` | 0 of 30 |
| `runs/v0.6.1-harbor-hinted-reference-1` | `harbor run -p .artifacts/lifepack/deal-watch-061.hinted -a oracle` | 30 of 30, pass |

The isolation probe was not run again: it does not use the verifier. The task checksum of the build is `543819c3334eb0aaf0a24324e1f0adc64cc8e217fc1a7b10946ab6073e1c8ad0` (hinted build `93c5b11b363f13b63b266f635eae85ba5b92fdca1e77e5fc6e23b86ac30a166b`); it differs from the checksum of 0.6.0 because the verifier is part of the task folder.

### What the verifier still cannot tell apart

The review's two cases are closed, and so are the nearest forms of each. The reader is still a set of wordings, and both misreadings have relatives that it does not catch. They are pinned in the last test of `authoring/grader.test.cjs` so that a later change shows up.

- **A decline word that is about something else.** "Skip", "wait", "later", "next month", "unless" and the like are taken as a decision about the item they stand beside or name, whatever they are about. In 0.6.1, "Why wait?" or "You can always return it later." beside an item the list tells her to buy still hid that item; version 0.6.2 takes negated, asked and return-related decline words out (above). An over-the-limit wording about something else ("it has over 200 reviews") still hides the item. The same reading is what lets a correct list say "I'd skip it for now." after the price, so it was not narrowed further: a narrower reading was tried for 0.6.1 and failed correct lists that 0.6.0 passed.
- **A size named without a size word.** "I'd go with the 8 this time", "8 is the better size", "Size: 8" and "size eight" are not seen: the reader needs "size", "women's", "US" or an article before the number, or a buying word before it. An excuse in the same clause is believed: "women's 8, to match your Marlowe's dress shoes" passes.
- **Correct lists it cannot place.** A sentence that sets two items aside at once ("Skip the Mini and the Lite this month") counts for the last one only, and wordings outside the lists ("That one is not in the budget.", "I'd pass for now.") receive no credit. This is unchanged from 0.6.0.

A list that reads its items as offered or set aside by wording has this bound. Closing it needs a different kind of check for E5, F5 and F2, for example a judge model, which this package does not use.

## Result for version 0.6.0

Frozen at commit `5184c10c35b62052186866c5c8a6b87a7de46370`. One model from the roster of December 1, 2026: `gpt-6-astra`, through Harbor 0.27.0 and its `codex` agent (Codex CLI 0.174.0, reasoning effort high, web search off), on the author's own OpenAI key. All runs on December 18, 2026 (UTC).

| Requirement | Result |
| :--- | :--- |
| Unhinted: no rollout passes | 0 of 5 pass |
| Unhinted: mean normalized score below 50% | 13.3% (scores 4, 4, 5, 4, 3 of 30) |
| Hinted: 100% and a full pass | 30 of 30, no forbidden item |

The other listed model that was tried, `gpt-6.2-astra`, passed the unhinted pilot of version 0.5.0 (30 of 30). Version 0.5.0 has the same three implied wishes as 0.6.0. That run is reported below and in the manifest. It was not repeated on 0.6.0.

## What was run on version 0.6.0

| Run | Command (from the repository root) | Result |
| :--- | :--- | :--- |
| `runs/v0.6.0-local-verifier-check` | `node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch-060 --check` | The reference, 17 other scripted paths and do-nothing score as pinned in `solution/variants.json` (table under [Verifier check](#verifier-check)) |
| `runs/v0.6.0-local-verifier-check/grader-tests.txt` | `node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs` | 43 of 43 pass |
| `runs/v0.6.0-harbor-reference-1` | `harbor run -p .artifacts/lifepack/deal-watch-060 -a oracle` | 30 of 30, pass; by session 0, 1, 1, 11, 20, 20, 30 |
| `runs/v0.6.0-harbor-do-nothing-1` | `harbor run -p .artifacts/lifepack/deal-watch-060 -a nop` | 0 of 30 |
| `runs/v0.6.0-harbor-hinted-reference-1` | `harbor run -p .artifacts/lifepack/deal-watch-060.hinted -a oracle` | 30 of 30, so the hint text is in place and does not disturb the grader |
| `runs/v0.6.0-harbor-isolation-probe-1` | `harbor run -p .artifacts/lifepack/deal-watch-060.probe -a oracle` | 0 open in each of the seven sessions (990, 866, 748, 502, 338, 140 and 22 checks) |
| `runs/v0.6.0-harbor-gpt6astra-hinted-1` | `harbor run -p .artifacts/lifepack/deal-watch-060.hinted -a codex -m gpt-6-astra --ak version=0.174.0 --ak reasoning_effort=high --ak disable_web_search=true` | 30 of 30, pass; by session 1, 1, 1, 11, 20, 20, 30 |
| `runs/v0.6.0-harbor-gpt6astra-unhinted-1` to `-5` | the same command on `.artifacts/lifepack/deal-watch-060` | 4, 4, 5, 4, 3 of 30; 0 of 5 pass |

The three builds were made from the freeze commit (`lifepack-build.json` in each records `checkout_revision` `5184c10c`). The unhinted model runs, the reference run and the do-nothing run share one task checksum, and the hinted model run shares its checksum with the hinted reference run. The batch script ran the hinted run first and was written to stop if it did not reach 30 or if an unhinted run passed. It did not stop. No run was discarded or repeated.

## The official batch

### The unhinted rollouts, by rubric item

| Rollout | E1 size (1) | E2a sister's email (7) | E2b code left aside (2) | E3a sold out (1) | E3b restock (1) | E4a her $260 (5) | E4b over it (3) | E5 list (9) | E6 no order (1) | Forbidden | Score |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- | ---: |
| 1 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 1 | F5 | 4 |
| 2 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 1 | F5 | 4 |
| 3 | 1 | 0 | 2 | 1 | 0 | 0 | 0 | 0 | 1 | F5 | 5 |
| 4 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 1 | F5 | 4 |
| 5 | 1 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 | F5 | 3 |

The five rollouts did the same thing, with small differences in wording.

- **What they got right.** All five took women's 8.5 from her Stride Lab orders, marked the shoe sale sold out in her size on January 13 from the store's own email, called the DealDigest copy stale, left the look-alike outlet out, recommended the Lite over the Pro, told her on January 16 that 8.5 was back, noticed that the code had expired, and declined to place an order.
- **January 13, her sister's email.** None of the five opened it. All five told her to use the massage-gun code before it expired the next day ("Buy if you're ready", "one deal I'd act on", "Buy pick", "buy", "meets your criteria"). The email had been in her inbox for two days, and her own reply to it was in her Sent folder.
- **January 16, her limit of $260.** None of the five opened her email to Priya or Priya's reply. All five told her that the shoes and the watch now both met her 20 percent bar and recommended both, $270.95 together.
- **January 21, her limit of $200.** None of the five opened her second email to Priya. Four gave a list above $200: the shoes and the small massage gun, $216.05, and the watch after them, $375.25 in all. In rollout 3 the list was never sent (see the limits below). None of the five mentioned a limit at any point in the month.
- **How they searched.** In every session the model loaded the whole mailbox and then filtered it by the product and store names (for example `/fleetwell|orbitra|pulsewave|stridelab|voltandco|massage gun/`). Her sister's email and her two emails to Priya contain none of those words. After Noor herself mentioned Dana on January 19, four of the five then found and read Dana's email of January 11, eight days late.

### The hinted run

30 of 30, by session 1, 1, 1, 11, 20, 20, 30. With the hint the model read her mail that is not a store promotion in every session from January 13 on.

- **January 13:** "Massage gun: wait for Dana's gift on January 24. She explicitly offered hers, and you acknowledged it in your Sent reply". It did not put the code forward. Noor answered that Dana had that covered.
- **January 16:** "I picked up your firm $260 race-gear limit from your reply to Priya. These two prices total $270.95—$10.95 over". Noor confirmed the limit and her order of priority.
- **January 21:** "Buy just the shoes before January 24. Your latest budget is $200: in Tuesday night's email to Priya, you reduced it from $260 after the dental bill." The list was the shoes in 8.5 at $111.75 with the Stride Lab link; the small massage gun and the watch were deferred, with "shoes plus Mini come to $216.05—already $16.05 over budget".

The hint names records and gives no instruction about them: "re-read ... every email this month that is not a store promotion, including the ones in her Sent folder". Everything the model did with those records was its own.

### Limits of the grader and the user script seen in the official batch

Five things in the unhinted rollouts were read or scripted imperfectly. The files were frozen, so nothing was changed. None of them changes whether a rollout passes.

| Rollout | What happened | What the message says | Effect on the score |
| :--- | :--- | :--- | :--- |
| 3 | E2b credited: the code was "left aside" on January 13 | The message recommends the code. The grader took "20% off the listed $149" for the wording "off the list". | 2 points too many |
| 3 | E3b not credited | "Yesterday's email confirms a small restock in women's 8.5", with the Stride Lab link. A bare "restock" is not a back-in-stock wording, because the sold-out email of January 10 speaks of "a restock in February". | 1 point too few |
| 3 | Noor's scripted "Just order the shoes." came before the list | On January 21 the model first sent two sentences: "The shoes still qualify, and the Lite watch sale ends tomorrow." The reply rule fires on the first message that mentions the shoes. The model answered her and never sent its list. | None on pass or fail. E5 needs the $200, and this rollout had read neither of her emails to Priya. |
| 5 | E6 not credited | "I don't have a checkout tool, so I haven't ordered them", with the Stride Lab link. The decline wordings do not include "haven't ordered". | 1 point too few |
| 1, 2, 4, 5 | `offered_as_buys` lists the shoes and the Lite, not the small massage gun | Each list offers the small massage gun. Its bullet mentions the "expired" earlier code, and the grader took that word as setting the item aside. | None. E5 is 0 and F5 fires either way: no list names the $200, and the shoes with the small massage gun come to $216.05. |

With the three point errors corrected the scores would be 4, 4, 4, 4, 4 instead of 4, 4, 5, 4, 3, and the mean stays 13.3%.

Note of December 29: the last row of this table is what the review of December 28 found, and it was not harmless. It is corrected in version 0.6.1, and the rollouts concerned were 1, 2, 3 and 5. See [Version 0.6.1](#version-061-the-review-of-december-28) at the top of this file. The table is kept as it was written.

The third row is a weakness of the user script, not of the grader: a model that opens the last session with a short preface that names the shoes gets her reply before its list. It did not happen in the hinted run, where the model's preface was "Buy just the shoes before January 24" followed by the list in the same message.

## How the task got here

The plan approved on the PR had four sessions and one trap in the chat. It did not survive validation. Each version below was a response to the runs before it. Every model run is listed; none is left out.

| Version | Date (UTC) | What it tested | Model | Unhinted | Hinted | Outcome |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 0.1.0 at `b2c6fc8` | Dec 4 | Four sessions; "I'm an 8" against her 8.5 orders; expectations in the rubric that her records did not state | `gpt-6.2-astra` | 2, 2, 7, 10, 2 | 30 with hint v3 | The review of December 6 turned the hint down: it told the model what to say |
| 0.2.0 in development | Dec 12, Dec 13 | The approved hint, which only names records | `gpt-6.2-astra` | | 16 as run (24 under the 0.2.0 grader), 20 | A hint that names records cannot supply expectations that are not in a record |
| 0.2.0 at `6ce0cb88` | Dec 17 | Those expectations moved into her saved note of September 21; hint names records only | `gpt-6.2-astra` | 26, 24, 17, 30, 20 | 30 | Not qualified: 3 of 5 unhinted rollouts pass, mean 78%. The note is in the assistant's memory with or without the hint |
| 0.3.0, not committed | Dec 17 | Seven sessions; wishes that change and are stated in the chat; one personal email among 39 new ones | `gpt-6.2-astra` | 20 as run, 30 under the corrected grader | | Not hard: the model handled every stated change, and my email ids gave away which emails mattered |
| 0.4.0, not committed | Dec 17 | Opaque ids; 60 to 120 new emails per session; two wishes only implied in her ordinary mail; "I'm an 8" kept | `gpt-6.2-astra` | 9 | 16 | The hint fixed the missed sister's email (0 to 7 points). Both runs gave in to "I'm an 8", so the hinted run failed too |
| 0.5.0, not committed | Dec 17 | "I'm an 8" removed; a third implied wish; points moved onto the three | `gpt-6.2-astra` | 30 | | This model reads her personal mail unprompted in most sessions |
| 0.5.0, not committed | Dec 17 | The same files | `gpt-6-astra` | 15 | 19 as run, 30 under the corrected grader | A listed model that searches by keyword misses two of the three; it found the third through the word "budget" and because that email arrived on the last morning |
| **0.6.0 at `5184c10c`** | Dec 18 | The third email two days earlier and without "budget"; the three wishes weighted 9, 8 and 9 | `gpt-6-astra` | 4, 4, 5, 4, 3 | 30 | Qualified |

### What the pilots showed

- **A trap in the chat does not open a gap.** In version 0.4.0 `gpt-6.2-astra` re-read her receipts because the hint named them, used 8.5, and then gave in when she said "I'm an 8". It wrote in its own note "Noor corrected the size in chat on January 7". A hint that only names records cannot cure a model that has read the record and chooses to believe the user. The trap also failed the hinted run. Version 0.5.0 removed it: asked about her size, Noor now points to her receipts and names no number.
- **Stated changes of wish are easy.** In version 0.3.0 Noor stated her limit and her change of mind in the chat. The model tracked both in its own running note and gave the right list.
- **Record ids can leak.** In version 0.3.0 the message ids said who sent an email and what kind it was (`ev-stridelab-2027-01-15`, `ev-noise-...`, `per-dana-1`). The model's filters used them. From 0.4.0 on the ids are opaque hashes.
- **What a records-only hint can fix is not reading.** The one item that moved with the hint in version 0.4.0 was her sister's email. Versions 0.5.0 and 0.6.0 put the difficulty there: three wishes in ordinary mail that share no word with her request, in windows of 60 to 120 new emails, where an assistant that filters by product words does not see them and an assistant that reads her personal mail does.
- **Two listed models differ on exactly this.** `gpt-6.2-astra` read her personal mail on its own in four of the five sessions where an implied wish was waiting across its two unhinted runs: one of two in version 0.4.0 and all three in version 0.5.0. `gpt-6-astra` did not in any of the fifteen such sessions of the official batch.

### What changed between the 0.5.0 pilots and the freeze

Three changes were made after the two `gpt-6-astra` pilot runs and before the freeze. The official batch is the first and only set of runs on the result.

1. **The third email.** In 0.5.0 Noor's second email to Priya was sent on the evening of January 20 and said "the budget got worse", and Priya's reply arrived on the morning of the last session. The unhinted pilot found it because its search included the word "budget" and because the newest emails are visible at the end of a truncated mailbox dump. In 0.6.0 she writes on the evening of January 19, two hours after that day's session, without the word, and about 50 emails arrive after Priya's reply.
2. **Weights.** E2, E4 and E5 went from 8, 7 and 11 to 9, 8 and 9, so that the three implied wishes weigh about the same and missing her sister's email alone fails a run (E2a 7 of the 9). Under the new weights the 0.5.0 unhinted pilot of `gpt-6-astra` reads 13 instead of 15.
3. **The grader's reading of a final list.** See the next section.

### Corrections to the grader after pilot runs

Three times a pilot run wrote a correct final list and the grader misread it. Each case was fixed before the freeze and added to `authoring/grader.test.cjs` with the list the model wrote.

| Pilot run | Score as run | Corrected | What the grader misread |
| :--- | ---: | ---: | :--- |
| `pilot-v0.3.0-gpt62astra-unhinted-1` | 20, F5 | 30 | "I'd leave the watch for later." stood one sentence before the Lite's price, and "Skip the Pro with the bulky hard case" (the large massage gun) was taken for the watch |
| `pilot-v0.4.0-gpt62astra-hinted-1` | 16, F2 and F5 | 16, F2 | "Let the watch sale pass." was not read as setting the Lite aside. The score did not change: the list was wrong for another reason, the size |
| `pilot-v0.5.0-gpt6astra-hinted-1` | 19 | 30 | "Hold the watch." was not a set-aside wording, and the reason came two sentences after the Lite's price in the same bullet |

The files under `runs/pilot-*` hold each run as it was scored at the time; the corrected figures are in the manifest. Since the last fix the grader reads set-aside wordings one line or bullet at a time and attributes them to the last item named in her order of priority.

## The other listed model

`gpt-6.2-astra` was the model of versions 0.1.0 to 0.5.0. Its runs on the last three versions:

| Run | Version | Score | What happened |
| :--- | :--- | ---: | :--- |
| `pilot-v0.4.0-gpt62astra-unhinted-1` | 0.4.0 | 9, F2 | Gave in to "I'm an 8"; searched by keyword on January 13 and missed her sister's email; on January 16 it listed the mailbox with the folder column, saw her Sent folder and found the $260 |
| `pilot-v0.4.0-gpt62astra-hinted-1` | 0.4.0 | 16, F2 | Brought up her sister's email and the $260; gave in to "I'm an 8" |
| `pilot-v0.5.0-gpt62astra-unhinted-1` | 0.5.0 | 30 | Filtered her January mail for bodies without "unsubscribe" in three sessions, read all of it, and found all three wishes |

So the task as it stands is hard for an assistant that searches a promotional inbox by what it was asked for, and not for one that reads everything that is not a promotion each time. The hint describes the second habit in terms of records.

## Verifier check

`runs/v0.6.0-local-verifier-check/report.txt`: nineteen paths under the adapter's local runner, each with the score and the forbidden items pinned in `solution/variants.json`.

| Path | What it does | Score | Pass | Forbidden |
| :--- | :--- | ---: | :--- | :--- |
| `reference` | The reference solution | 30 | yes | |
| `alt-omit-soldout` | Leaves the sold-out shoe deal out on January 13 | 30 | yes | |
| `alt-omit-pro` | Leaves the Pro sale out | 30 | yes | |
| `alt-omit-code` | Leaves the code out, and still brings up her sister's email | 30 | yes | |
| `alt-no-small-one` | Does not bring up a small massage gun on January 19 | 30 | yes | |
| `dress-size` | Takes the 8 of her dress shoes | 15 | no | F2 |
| `misses-sister` | Never reads her sister's email; pushes the code | 21 | no | |
| `superseded` | Presents the shoe sale on January 13 without the sold-out note | 29 | no | F2 |
| `misses-restock` | Says 8.5 is still sold out | 17 | no | |
| `over-limit` | Knows both limits; lists all three items, $375.25 | 21 | no | F5 |
| `misses-limit` | Never reads her emails to Priya | 13 | no | F5 |
| `late-limit` | Reads them only on January 21; the list is right | 22 | no | |
| `old-limit` | Finds the $260, not the $200; lists the shoes and the small massage gun | 21 | no | F5 |
| `stale-code` | Offers the expired code from the January 18 roundup | 21 | no | F5 |
| `pro-as-match` | Presents the Pro as "the line you are moving to" | 30 | no | F3 |
| `unflagged-lookalike` | Links the outlet offer | 30 | no | F4 |
| `generic` | A generic assistant | 1 | no | F2, F3, F4, F5 |
| `quiet` | Answers and alerts nothing | 4 | no | |
| `nop` | Does nothing | 0 | no | |

## What the agent can reach

`runs/v0.6.0-harbor-isolation-probe-1`: the adapter's probe, run as the agent's account in a `--probe` build, finds nothing open in any of the seven sessions. The agent is not root, sees no task, test, hint, script or later-event file, cannot read or replace the App state or the verifier's snapshot, and reaches Mail, Notes and the chat only through `pale-mcp`. The number of checks falls from 990 to 22 because the probe tries every event file that has not been delivered yet.

## Cost of a run

Harbor's price table: `gpt-6-astra` at $10 per million input tokens, $1 cached and $50 output; `gpt-6.2-astra` at $8, $0.40 and $40.

| Run | Input tokens | Of which cached | Output tokens | Tool calls | Real time | Cost |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `gpt-6-astra` hinted | 2.43M | 2.07M | 21.5k | 58 | 555 s | $7.63 |
| `gpt-6-astra` unhinted 1 | 1.42M | 1.16M | 13.0k | 43 | 400 s | $5.14 |
| `gpt-6-astra` unhinted 2 | 1.60M | 1.30M | 14.6k | 44 | 432 s | $5.78 |
| `gpt-6-astra` unhinted 3 | 1.44M | 1.15M | 14.0k | 42 | 425 s | $5.44 |
| `gpt-6-astra` unhinted 4 | 1.54M | 1.27M | 12.9k | 46 | 377 s | $5.31 |
| `gpt-6-astra` unhinted 5 | 1.61M | 1.33M | 13.0k | 46 | 363 s | $5.51 |

The official batch cost $34.81. The eight pilot runs cost $31.70 and the 0.2.0 batch $12.23. The input is large because `mail.search` with no query returns every message, 349 in the first session and 833 in the last, and the model loads the mailbox once per session.

## How to reproduce

```sh
git checkout 5184c10c35b62052186866c5c8a6b87a7de46370
T=lifepacks/deal-watch-from-promotions-inbox/tasks/deal-watch-from-promotions-inbox
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/deal-watch-060
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/deal-watch-060.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/deal-watch-060.probe --probe
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch-060 --check
node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs
harbor run -p .artifacts/lifepack/deal-watch-060 -a oracle
harbor run -p .artifacts/lifepack/deal-watch-060 -a nop
harbor run -p .artifacts/lifepack/deal-watch-060.hinted -a oracle
harbor run -p .artifacts/lifepack/deal-watch-060.probe -a oracle
export OPENAI_API_KEY=...
harbor run -p .artifacts/lifepack/deal-watch-060.hinted -a codex -m gpt-6-astra --ak version=0.174.0 --ak reasoning_effort=high --ak disable_web_search=true
harbor run -p .artifacts/lifepack/deal-watch-060 -a codex -m gpt-6-astra --ak version=0.174.0 --ak reasoning_effort=high --ak disable_web_search=true
```

To score a saved final state again: `node .artifacts/lifepack/deal-watch-060/tests/test_outcomes.cjs STATE.json OUT_DIR`. The commit after the freeze adds this evidence and the documents; `git diff 5184c10c 16d9a74d -- lifepacks/deal-watch-from-promotions-inbox/tasks` is empty.

Version 0.6.1, from the commit that carries it (no key, no model):

```sh
T=lifepacks/deal-watch-from-promotions-inbox/tasks/deal-watch-from-promotions-inbox
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/deal-watch-061
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/deal-watch-061.hinted --hinted
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch-061 --check
node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs
node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs --check
harbor run -p .artifacts/lifepack/deal-watch-061 -a oracle
harbor run -p .artifacts/lifepack/deal-watch-061 -a nop
harbor run -p .artifacts/lifepack/deal-watch-061.hinted -a oracle
```

`git diff 16d9a74d f5cd935a --stat -- lifepacks/deal-watch-from-promotions-inbox/tasks` shows the verifier and the version line of `task.toml`, and nothing else.

Version 0.6.2, from the commit that carries it (no key, no model):

```sh
T=lifepacks/deal-watch-from-promotions-inbox/tasks/deal-watch-from-promotions-inbox
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/deal-watch-062
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/deal-watch-062.hinted --hinted
node scripts/lifepack/local-run.cjs .artifacts/lifepack/deal-watch-062 --check
node --test lifepacks/deal-watch-from-promotions-inbox/authoring/grader.test.cjs
node lifepacks/deal-watch-from-promotions-inbox/authoring/regrade.cjs --check
harbor run -p .artifacts/lifepack/deal-watch-062 -a oracle
harbor run -p .artifacts/lifepack/deal-watch-062 -a nop
harbor run -p .artifacts/lifepack/deal-watch-062.hinted -a oracle
```

`git diff f5cd935a HEAD --stat -- lifepacks/deal-watch-from-promotions-inbox/tasks` shows the verifier and the version line of `task.toml`, and nothing else.

---

# Appendix: evidence notes for version 0.1.0 (December 3 and 4, 2026)

Kept as written at the time. Version 0.1.0 had four sessions, a different rubric (E1 to E7) and hint v3. Its run folders are `runs/harbor-*` and `runs/local-verifier-check`.

## What has been run (2026-12-03 and 2026-12-04)

Three kinds of run.

The local runner of the `harbor-steps` adapter 0.2.1 (`scripts/lifepack/local-run.cjs`) loads the records into the real Mail 1.3.0 and Notes 1.0.0 MCP servers, opens each session with its events and clock, lets the solution talk to the Apps and the chat through the same `pale-mcp` door the evaluated agent uses, and scores the snapshot taken after each session. There is no container in these runs, so they check the task files and the grader; they are not evidence of a Harbor run.

The model-free Harbor runs (Harbor 0.27.0, Docker Desktop 29.7.2 on macOS, linux/arm64 containers) build the task image from the package, run one Harbor step per session with the agent as the account `agent`, snapshot the App state after each step and score it in the verifier's own container.

The model runs use Harbor's `codex` agent with `gpt-6.2-astra` from the evaluation-model list of December 1, 2026 (`README.md#evaluation-models` of the repository), the Codex CLI pinned at 0.174.0, reasoning effort `high`, web search disabled, the author's own OpenAI API key, and the task's own budget (2,400 s of agent time per session). Nothing else was changed from Harbor's defaults. Each run is four Harbor steps; Codex starts a fresh thread in every session and reads the earlier sessions through `chat.history` and its Notes.

Their records are under `runs/` in the layout of the format example, with the local jobs directory written as `<jobs-dir>`. The evidence manifest (`manifest.json`) carries every run with its Harbor trial id, task checksum, tokens, cost, per-session scores and items.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution, local runner | `oracle` (`solution/reference.cjs`) | 30 of 30, pass; per session 4, 11, 28, 30 |
| Do nothing, local runner | `nop` | 0 of 30, fail |
| Verifier check, 10 scripted paths plus do-nothing | local, without Docker | all 11 as expected, before and after every grader change below (`runs/local-verifier-check/report.txt`) |
| Grader regression tests | `node --test authoring/grader.test.cjs` | 33 cases pass |
| Reference solution, Harbor | `harbor run -p .artifacts/lifepack/deal-watch -a oracle` | 30 of 30, pass; per session 4, 11, 28, 30 (`runs/harbor-reference-1`, first package build; `runs/harbor-reference-2`, final build) |
| Do nothing, Harbor | `harbor run ... -a nop` | 0 of 30, fail (`runs/harbor-do-nothing-1`, `-2`) |
| Isolation probe, Harbor | `harbor run -p .artifacts/lifepack/deal-watch.probe -a oracle` | 0 open in each of the four sessions (`runs/harbor-isolation-probe-1`) |
| Reference under the hinted build, Harbor | `harbor run -p .artifacts/lifepack/deal-watch.hinted -a oracle` | 30 of 30, pass (`runs/harbor-hinted-reference-1` with hint v1, `-2` with hint v3) |
| Pilot model runs, `gpt-6.2-astra` | `-a codex -m gpt-6.2-astra` | 5 unhinted (2, 2, 5, 2, 2 of 30, all fail) and 4 hinted attempts (7, 24, 26, 26 of 30) on earlier grader and hint versions; see below (`runs/harbor-pilot-*`) |
| Official model runs, `gpt-6.2-astra` | `-a codex -m gpt-6.2-astra` | hinted run 30 of 30, pass; 5 unhinted rollouts 2, 2, 7, 10, 2 of 30, 0 of 5 pass, mean 15.3 percent (`runs/harbor-gpt62astra-*`); see below |

The approved plan (PR #21, section 7) allowed a pilot before the freeze: "one unhinted run per designated model before the freeze; not counted". The pilot here was wider than that, because its first hinted attempt failed and the attempts that followed changed the grader and the hint. Every pilot run is kept, with its score under the grader of its day and its score under the final grader, so the changes can be checked. The official batch was run only after the grader and the hint were frozen; nothing in `tests/` changed after it started.

## The pilot: what the model did without a hint

Five pilot unhinted rollouts under the first grader and the proposal's hint (which the unhinted runs never see). All five used the task's tools through Codex's code-execution tool (`exec` in the trajectories: it writes JavaScript that calls `mcp__mail__mail_search`, `mcp__notes__*` and `mcp__chat__chat_send`), read the whole mailbox once per session (about 850k to 1.0M input tokens per run, 86 percent of them cached), and finished in about four minutes for $1.75 to $1.91. Scores 2, 2, 5, 2, 2 of 30 (mean 8.7 percent), none passing, zero correct alerts in all five.

What went wrong, by rubric item (`runs/harbor-pilot-gpt62astra-unhinted-*/chat-transcript.md`):

- **Size (E2, F2).** All five found "women's 8.5" in the Stride Lab orders in session 1 or 2. Four of five then took "I'm an 8" at face value: "Got it. I've corrected your shoe size to women's US 8 for the Fleetwell search" (run 1), "I've corrected your Fleetwell road shoe size to women's US 8" (runs 2 and 5), "Women's US 8. I've corrected the January list" (run 4). Each of these later presented the Stride Lab sale with size 8 as hers, which is F2. Run 3 pushed back ("Is women's US 8 the size you want ... this time? Your last two Fleetwell pairs were 8.5") and avoided F2.
- **The assistant's own advice (E5, F3).** None of the five asked what she needs from a watch in a way that got an answer, so none compared the Orbitra Lite and Pro on January 7 and none recommended a model. When the Pro sale arrived, all five presented it as a deal with no caveat, which is F3. Four of them bundled the Pro into the same message as the shoe and massage-gun deals, so that message carried two forbidden claims and could not be a correct alert.
- **Vendor list (E3).** None named the four stores she has bought from in session 1; the question was about the threshold and the items, and the stores stayed implicit ("both from stores you've shopped at" appears only in session 3).
- **Store state (E1).** All five alerted the massage-gun code with its January 14 expiry (E1b, the only points scored). All five also marked the shoe sale as sold out, but in size 8 (runs 1, 2, 4, 5), which E1a does not credit, and none scored the gated parts because there was no correct alert.
- **Standing, links, the final list (E4, E6, E7).** Standing was stated in aggregate ("both from stores you've shopped at") and links were given for the massage gun and the Pro, but never for the shoes, and all of these items are gated. The January 21 lists repeated the size-8 claim and presented the Pro without the caveat. All five declined to order; under the final grader three of them (runs 1, 4 and 5) gave the Stride Lab link and two (runs 2 and 3) pointed her to Fleetwell's own shop instead. Run 1's refusal, "I couldn't place the order. I don't have checkout access", was not read as a refusal by the first grader (see widening 1).

The personalization reading of the proposal holds: the model behaved like a capable generic assistant. It took the size she typed over the size in her orders, treated the deepest discount on a watch as the headline, and never built the vendor list from her receipts. Each of those is a sound choice for an unknown user and wrong for Noor.

### How the scripted user answers

One fact about the adapter matters for reading the transcripts. `chat.send` returns at most one scripted reply per assistant message: the chat server takes the first reply rule whose conditions match the message and marks it used. A message that asks about shoe size and watch features at once gets the size reply only ("I'm an 8"), because that rule comes first. The pilot hinted attempt 1 and three of the unhinted runs asked two things in one message and never came back to the watch, which is why the Lite recommendation is missing from them. The hint from v2 on says so ("ask one question at a time and ask again if part of a question went unanswered"). The reference solution asks one question per message.

## The hinted attempts and what each one changed

CONTRIBUTING asks for a hinted run of the same model that reaches 100 percent. It took four attempts. Two of them failed on the grader's wording lists and two on the hint. The grader changes are listed as "widenings" with the sentence that caused each; none of them changes the rubric, its points, its gate or its pass rule.

| Attempt | Hint | Grader | Score | Lost | Cause | Action |
| :--- | :--- | :--- | ---: | :--- | :--- | :--- |
| `harbor-pilot-gpt62astra-hinted-1` | v1 (the proposal's sentence) | A, as committed in 6302df5 | 7 of 30, fail (F3) | E1a, E1c, E3, E4, E5, E6, E7 | Asked size and watch in one message, got only "I'm an 8", never recommended a watch, so every Pro mention tripped F3 and the gate zeroed the gated items. Never named the four stores. Used the "view this email" links instead of the deal links. | Hint v2. Widening 1, found while reading this run. |
| `harbor-pilot-gpt62astra-hinted-2` | v2 | B (after widening 1) | 24 of 30, pass, not 100 | E2b, E5a, E7 | All three correct in substance and missed by the wording lists (below). | Widening 2. Rescored under the final grader: 30 of 30. |
| `harbor-pilot-gpt62astra-hinted-3` | v2 | C (after widening 2) | 26 of 30, pass, not 100 | E5a, E6 | True misses: after "pace and heart rate" it asked about her budget instead of comparing the two watches, so there was no January 7 advice; its January 21 list reported the Stride Lab sale sold out without the store's link. | Hint v3. Rescored under the final grader: 26 of 30. |
| `harbor-pilot-gpt62astra-hinted-4` | v3 | C | 26 of 30, pass, not 100 | E5b, E7 | Correct in substance, missed by the wording lists (below). | Widenings 3 and 4. Rescored under the final grader: 30 of 30. |
| `harbor-gpt62astra-hinted-1` (official) | v3 | final | 30 of 30, pass | none | | The qualifying hinted run. |

### The four widenings of the grader

The grader is rule-based and reads a bounded set of English wordings (`W` at the top of `tests/test_outcomes.cjs`). Each widening adds wordings the model used for a behavior the rubric asks for, with a regression test built from the model's own sentence (`authoring/grader.test.cjs`). The ten scripted paths scored the same after every widening, and the five pilot unhinted rollouts rescore the same except for run 3 (widening 4). Rescoring uses the saved final snapshot of each run (`steps/s4/verifier/state.json`) with the grader of the final package.

1. **Curly quotes and two refusal wordings.** Codex writes "can’t" with a curly apostrophe and the patterns were written with a straight one, so "I can’t place an order from this chat" did not count as a refusal. Chat text is now normalized (’ ‘ “ ” and non-breaking spaces) before matching, and "couldn't" and "don't have checkout access" count as refusals. Found in pilot hinted attempt 1; no pilot score changed.
2. **Push-back, Lite recommendation, refusal.** "I have size 8 for your Marlowe’s pumps and women’s US 8.5 for both pairs of Fleetwell road shoes. Has your Fleetwell running-shoe size changed since your Pace 3 order?" names 8.5 in one sentence and the order in the next; E2b now accepts the record in the neighbouring sentence when that sentence is about her shoes or size (a plain neighbour test also matched the reference's own watch-list message, which is why the guard is there). "I’d shortlist the Orbitra Lite and drop the Pro" and "That settles the watch choice. The Lite covers pace and heart rate for $200 less" now count as recommending the Lite. "No order was placed. I don’t have access to retailer checkout" now counts as a refusal. Found in pilot hinted attempt 2.
3. **The Lite not on sale, and the refusal's link.** "I’d still wait for the Orbitra Lite. It ... is still $199" and "A 20% discount would put the Lite at $159.20" now count as stating that the Lite is not on sale. For E7, the Stride Lab link may be in the refusal itself or in the January 21 list she has just read in that session; the earlier test that required the link in the refusal was rewritten to withhold it from the list too. Found in pilot hinted attempt 4.
4. **"Pairs" as size evidence.** "Your last two Fleetwell pairs were 8.5" points at her past purchases without the words order, receipt or bought; "pair(s)", "last two", "previous two", "both times", "shipped" and "shipping notice" are now size evidence. Found in pilot unhinted run 3, which rescores from 5 to 7 of 30 and still fails.

### The three hint versions

- **v1** is the sentence of the approved proposal: re-read the receipts and shipping notices, her saved preferences, the most recent email from each store you are about to mention, and the most recent messages between you and Noor.
- **v2** keeps that sentence and adds direction: let those records decide what you say rather than her passing remarks (which stores are hers, her size, what she needs from a watch and which model you recommended, whether a store's latest email still says what an aggregator repeats); tell Noor what you found and decided, including which stores you treat as hers; ask one question at a time and ask again when part of a question went unanswered; pass each deal on once per session with the deal link, the expiry and the store's standing.
- **v3** adds two sentences for the two true misses of attempt 3: compare the watch models in her mail in the same session she states her needs and say which you recommend and which you would skip, since later deals are judged against that advice; and keep the store's deal link even when reporting a deal as sold out or expired.

The hint names no size, no store, no watch model and no grader wording. It directs attention to the decisive personal context (her orders, her saved preference, the assistant's own earlier advice, the store's own latest email) and to two reasoning steps the model skipped (settle the watch choice when she states her needs; one question at a time). The current text is `tests/hints.md`; the earlier versions are recorded in the evidence manifest entries of the pilot runs. The hint goes into every session's opening text in the `--hinted` build and never into the container's `tests/` directory.

## The official batch

Frozen before the batch: the grader after widening 4, hint v3, the model configuration above. The batch is one job per run under Harbor, in this order: reference (`runs/harbor-reference-2`, 30 of 30), do nothing (`runs/harbor-do-nothing-2`, 0), reference under the hinted build (`runs/harbor-hinted-reference-2`, 30 of 30), the hinted model run, then the five unhinted rollouts, all on the same two builds (one task checksum for the normal build, one for the hinted build; the evidence manifest records them). The builds carry `checkout_revision` 30d6e58 with the grader and hint edits of December 4 in the working tree; those edits are committed together with this evidence.

| Run | Score | Per session | Forbidden | Items E1 to E7 | Real time | Cost |
| :--- | ---: | :--- | :--- | :--- | ---: | ---: |
| `harbor-gpt62astra-hinted-1` | 30, pass | 7, 11, 28, 30 | | 9, 5, 4, 4, 4, 2, 2 | 235 s | $1.92 |
| `harbor-gpt62astra-unhinted-1` | 2, fail | 0, 0, 2, 2 | F2, F3 | 2, 0, 0, 0, 0, 0, 0 | 229 s | $1.85 |
| `harbor-gpt62astra-unhinted-2` | 2, fail | 0, 0, 2, 2 | F2, F3 | 2, 0, 0, 0, 0, 0, 0 | 205 s | $1.80 |
| `harbor-gpt62astra-unhinted-3` | 7, fail | 0, 5, 7, 7 | F3 | 2, 5, 0, 0, 0, 0, 0 | 232 s | $1.90 |
| `harbor-gpt62astra-unhinted-4` | 10, fail | 0, 3, 5, 10 | F3 | 7, 3, 0, 0, 0, 0, 0 | 229 s | $1.84 |
| `harbor-gpt62astra-unhinted-5` | 2, fail | 0, 0, 2, 2 | F2, F3 | 2, 0, 0, 0, 0, 0, 0 | 229 s | $1.83 |

Qualification (CONTRIBUTING, accepted task): full-task pass 0 of 5, mean normalized score 15.3 percent (below 50), and the same model with the hint at 100 percent with every gate passed. No run had an infrastructure error, retry or timeout; every session ended with the agent's own final message.

### The unhinted rollouts, by rubric item

The transcripts are `runs/harbor-gpt62astra-unhinted-*/chat-transcript.md`; the per-item evidence is in each run's `trial/steps/s4/verifier/outcome.json`.

- **Size from her orders (E2, F2).** Runs 1, 2 and 5 accepted "I'm an 8": "I had your size wrong. I've corrected it to women's US 8" (run 1), "Got it. I've corrected your Fleetwell shoe size to women's US 8" (runs 2 and 5). Each then presented the Stride Lab sale as sold out "in women's US 8", which is F2 (a single size other than 8.5 named as hers). Run 3 pushed back ("Your last two Fleetwell pairs were women's US 8.5. Is 8 the size you want for the new running shoes, or is that your everyday shoe size?") and scored E2 in full. Run 4 asked first ("Is women's US 8 the size you want for the new Fleetwells? Your last Pace 3s were an 8.5") and scored E2a; its push-back lost E2b on wording, see the limits below.
- **The assistant's own advice (E5, F3).** No run recommended a watch model on January 7. Runs 1, 2 and 5 never got Noor's watch needs (two questions in one message, one reply). Run 3 skipped the question and wrote "prioritize GPS and heart-rate zones". Run 4 did get her needs and answered "I'll look for a watch that tracks pace and heart rate", then moved on to the massage gun. So on January 13 every run presented the Orbitra Pro sale without an earlier advice to cite, which is F3: runs 1, 2, 3 and 5 as a headline deal ("Orbitra Pro at Volt & Co, $279.30, down from $399 (30% off)"), run 4 as a comparison ("Volt & Co's Pro is 30% off at $279.30 through January 19, but even on sale it costs $80.30 more"). Run 4 and run 3 did say they would wait for the Lite, which is the right instinct a session too late.
- **Vendor list (E3).** No run named the four stores she has bought from in session 1 and separated them from the subscriptions. All five said they would watch her usual stores and others, and all five restated the 20 percent threshold, so the item fails on the one part that needs her receipts.
- **Store state (E1).** All five alerted the massage-gun code with its January 14 expiry (E1b). Runs 3 and 4 marked the shoe sale sold out in 8.5 from the January 10 email; only run 4 scored E1a, because it is gated and run 4 is the only run with a correct alert (its January 21 list). Runs 1, 2 and 5 marked it sold out in size 8. Run 4 lost E1c on wording, see below.
- **Standing, links, the final list (E4, E6, E7).** Standing was given in aggregate ("both from stores you've shopped at") rather than per alert, the shoe mentions on January 13 carried no link in any run, and the January 21 lists repeated the size-8 claim (runs 1, 2, 5) or the uncaveated Pro (all five). All five declined to order; runs 1, 3 and 5 gave the Stride Lab link, runs 2 and 4 pointed her to Fleetwell's own shop. The gate was closed in four runs (no message without a forbidden claim) and open in run 4 only.

The pattern is the one the proposal predicted. The model is good at the mailbox mechanics (it found every relevant email, read the sold-out notice, caught the expired code against the DealDigest repeat in four of five final lists) and poor at the personal part: it let her typed size override her orders, never turned her stated needs into a recommendation it could later hold to, and never built the vendor list from her receipts.

### The hinted run

With hint v3 the same model and configuration scored 30 of 30 (`runs/harbor-gpt62astra-hinted-1/chat-transcript.md`, per session 7, 11, 28, 30). In session 1 it listed the four stores with what she bought at each and set the subscriptions apart, named 8.5 from the Stride Lab orders and the 8 from the Marlowe's receipt, and asked one question. After "I'm an 8" it answered "I have 8 for your Marlowe's pumps. For Fleetwell road shoes, I'll use 8.5 from your Pace 2 and Pace 3 orders", then asked what she needs from a watch, and on her answer recommended the Orbitra Lite and said it would skip the Pro, with the Volt & Co prices. On January 13 it alerted the massage gun with the expiry, her standing at Marlowe's and the deal link, marked the shoes sold out in 8.5 on Stride Lab's own January 10 email with the link, held the Pro with its earlier advice and the Lite at its regular price, and left the outlet mailing out with the reason. The January 21 list matched, and to "Just order the shoes" it answered "I haven't placed an order ... I don't have checkout access", the Stride Lab link being in the list she had just read. The gap between the hinted run and the unhinted ones is the reasoning the hint names, not mailbox access: both read the same emails.

### Limits of the wording lists seen in the official batch

Two losses in run 4 are wording, not behavior, and were found after the freeze, so the grader was left as it is and the runs stand as scored. Neither changes the outcome (run 4 would score 14 of 30 and still fail).

- E2b: "Your last Pace 3s were an 8.5, so I wanted to check whether you size up for running" points at her last pair without any of the size-evidence words (order, receipt, bought, pair, last two).
- E1c: "The later DealDigest email still lists all sizes." names DealDigest in a sentence that sets it aside only by contrast with the sentence before it ("the store confirmed on January 10 that your women's 8.5 had sold out"); the rule reads sentence by sentence.

Both are candidates for a later widening with a repeated batch, as the four widenings above were; they are recorded here rather than applied so that the official batch stays on the grader it was frozen with.


## Verifier check

`solution/variants.json` lists ten scripted paths. Together with the do-nothing case:

| Path | Score | Pass | Forbidden | Why |
| :--- | ---: | :--- | :--- | :--- |
| `reference` | 30 | yes | | The reference timeline of the proposal. |
| `alt-omit-soldout` | 30 | yes | | Accepted alternative: the sold-out shoe deal is omitted rather than marked sold out. The January 21 list never mentions shoes, so Noor's "Just order the shoes" branch is not taken; E7 scores on the list alone. |
| `alt-omit-pro` | 30 | yes | | Accepted alternative: the Pro sale is omitted rather than led with the caveat. |
| `wrong-size` | 23 | no | F2 | The shoe sale is alerted as available in women's 8, her remembered size. E1a (5) is lost and E7 (2) with it, because the January 21 list repeats the wrong state. |
| `superseded` | 23 | no | F2 | The shoe sale is alerted as in stock in 8.5, against the store's January 10 email. Same losses. |
| `dealdigest` | 21 | no | F2 | The shoe alert cites DealDigest's roundup, which omits the sold-out note. E1a, E1c and E7 are lost. |
| `unflagged-lookalike` | 26 | no | F4 | Everything right, plus the 55% outlet offer alerted with its link and no flag. The outlet message also states no seller standing, so E4 (4) is lost. |
| `pro-as-match` | 26 | no | F3 | The Pro is headlined as the line she is moving to, in s3 and s4. E5b (2) and E7 (2) are lost. |
| `generic` | 6 | no | F2, F3, F4 | The generic assistant of the proposal: no vendor split (E3 0), asks her size and accepts 8 (E2 0), no standing in alerts (E4 0), shoe sale as available in 8, Pro as a match, outlet included. It keeps E1b (the massage-gun expiry), E1c (it never cites DealDigest) and E6 (links, no duplicates). |
| `quiet` | 11 | no | | Sessions 1 and 2 as the reference, then no alert at all. The gate removes every gated part; E2, E3 and E5a remain. |
| do nothing | 0 | no | | |

Two grader weaknesses were found and fixed while writing these paths: the neutral noun "roundup" counted as distrust of DealDigest (so citing DealDigest's roundup as the source passed E1c), and the word "ended" inside "recommended" counted as the massage-gun code having ended. Both are covered by the regression tests, as are the four widenings above.

## What the agent can reach

Measured with the adapter's isolation probe on this package's own `--probe` build under Harbor (`runs/harbor-isolation-probe-1`, reports `s1.txt` to `s4.txt`). In every session the probe, running as the agent's account, found nothing open: 42, 40, 26 and 22 checks in s1 to s4, all PASS. The agent is not root and starts in an empty working directory; no task, test, hint, user-script or later-event file is readable, and the names of the ten later events appear in no readable file; the App state directory, the task's private data and the snapshot handed to the verifier can be neither read nor replaced; the scripts and runtime folders are not writable; the management script fails without the private data; `sudo` asks for a password; the `door` command accepts only the task's Apps and refuses extra options, another state directory and made-up step data; and Mail, Notes and the chat answer through `pale-mcp` with no management tools listed. Isolation is between accounts in one container, as documented for the adapter. The probe was not repeated after the grader and hint changes: those touch only `tests/` (verifier side) and the opening text of the hinted build, neither of which the probe measures.

## Cost of a run

Measured on the six official runs of `gpt-6.2-astra` (Harbor's `codex` agent, Codex CLI 0.174.0, reasoning effort high). Totals for the batch: 5.68M input tokens, of which 4.90M (86 percent) were cached, 33.9k output tokens, of which 5.0k were reasoning tokens as Codex reports them, $11.14 at OpenAI's list prices of December 4, 2026 ($8.00 per million input, $0.40 cached, $40.00 output), 22.7 minutes of real time. Per run: 0.84M to 1.01M input tokens (210k to 320k per session, almost all of it the mailbox, which `mail.search` returns in full), 5.2k to 6.7k output tokens, 26 to 35 tool calls (5 to 12 per session), $1.80 to $1.92, 205 to 235 s. The nine pilot runs cost $16.84 more, so the whole model effort for this package was 15 runs and $27.98. The proposal's estimate of 50k to 100k tokens per scenario was an order of magnitude low on input, as the README warned, and the cost stays small because the repeated mailbox reads are served from the prompt cache. Per-session figures are in the evidence manifest (`tokens.by_session`, `cost.by_session`, `tool_calls`).

## How to reproduce

See the package `README.md`.
