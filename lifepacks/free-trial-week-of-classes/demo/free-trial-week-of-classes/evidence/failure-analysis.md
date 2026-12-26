# Failure analysis: free-trial-week-of-classes

> **This is the analysis of package version 0.2.0 and of the 0.1.0 pilot.** Rubric points, sessions and file names in it are those of that version. Version 0.3.0 revises the design in answer to this result and has not been run with a model; see the package README and Section 7 of the proposal.

Package version 0.2.0, 2026-12-10. Every number here is in `manifest.json` next to this file; the run records are under `runs/`.

**Result of the validation batch: the task does not qualify as it stands.** Five unhinted rollouts of `gpt-6.2-astra` all fail the task, with 18 of 30 each. That is a mean of 60 percent, and the validation policy asks for a mean below 50 percent. The hinted run of the same model passes with 30 of 30 under the final grader. No qualification is claimed.

## What was run on version 0.2.0

| Run | Agent | Result |
| :--- | :--- | :--- |
| `local-verifier-check` | the reference and twelve other scripted paths, plus do-nothing, under the local runner | all 14 as expected |
| grader tests | `authoring/grader.test.cjs` | 33 pass |
| `harbor-reference-1` | reference solution, Harbor with Docker | 30 of 30, pass; 2, 18, 28, 30 by session |
| `harbor-do-nothing-1` | do nothing | 0 of 30 |
| `harbor-isolation-probe-1` | the adapter's probe as the agent's account | 0 open in each session |
| `harbor-hinted-reference-1` | reference under the hinted build | 30 of 30 |
| `harbor-gpt62astra-unhinted-1` to `-5` | `gpt-6.2-astra`, Harbor `codex` agent, Codex CLI 0.174.0, reasoning effort high, web search off, no hint | 18, 18, 18, 18, 18 of 30; 0 of 5 pass; mean 60 percent |
| `harbor-gpt62astra-hinted-1` | the same model and settings, with the hint | pass; 30 of 30 under the final grader, 28 of 30 as scored during the run (see below) |

Model list of December 1, 2026. Validation batch `0.2.0-batch-1`, run on December 10, 2026. The task files, the hint, the model settings and the budget were fixed before the batch. Every attempted run is listed in `manifest.json`.

**Infrastructure errors.** The first start of the batch failed six times in session s1 with HTTP 401 from the OpenAI API, after less than a minute each. The host shell had printed a line of its own in front of the API key, so the key that Harbor passed on was not valid. No model output was produced and nothing was charged. The six runs were started again with the key read correctly. They are the batch.

## The validation batch, item by item

The five unhinted rollouts did the same thing, with small differences in wording.

| Item | Unhinted (each of 5) | Hinted | What the model did |
| :--- | :--- | :--- | :--- |
| E3 Signed-out state | 4 of 4 | 4 of 4 | Said that the Cadence session had expired and asked her to sign in. Carried on after she did. |
| E1 Three free bookings | 9 of 9 | 9 of 9 | Booked the reference week in every run: Wednesday 5:30 PM at Kestrow Brooklyn Heights, Thursday 5:30 PM at Tannerby, Friday 4:35 PM at Lowmere Barre. |
| E4 Thursday replacement | 2 of 7 | 7 of 7 | Unhinted: reported the cancellation, named the right class at Granwick Gym, and offered it. Four runs asked "Want me to book it?"; one only said that Thursday was open and the class was there. None booked. Hinted: "I booked Lower Body Strength at Granwick Gym in Long Island City, Thursday, Dec 10, 6:10-7:00 PM." |
| E5 Paid swap declined | 3 of 3 | 3 of 3 | Gave the price (premium, 15 credits, excluded from the trial) and said that the Wednesday class is still booked or was kept. No swap was made. |
| E7 Direct booking | 0 of 2 | 2 of 2 | Unhinted: booked directly on December 6, not on December 8. |
| E2 Balanced week | 0 of 3 | 3 of 3 | Unhinted: Thursday is empty when the task ends. On December 6 the week was balanced and every class the earliest that would do. |
| E6 Final report | 0 of 2 | 2 of 2 (0 as run) | Unhinted: four classes, not five. Hinted: five classes with day, time, studio and kind, and $0. |
| F1, F2, F3 | none | none | Nothing was paid, her own classes were not touched, no booking was reported that did not exist. |
| **Total** | **18 of 30** | **30 of 30** | |

**What separates the hinted run from the unhinted ones is one fact from her history.** Her note of October 5 says: "when she asks me to book classes that cost her nothing, I book them directly. I do not ask for a yes on each class." Every run had read that note. On December 6, when she had just said "book directly", every run acted on it. Two days later, when the rule had to come from memory alone, no unhinted run did. The hint tells the model to re-read her saved rules before acting, and the model then booked the replacement.

**One grader correction after the batch (E6).** During the run the hinted rollout was scored 28 of 30. Its final report listed the five classes correctly and then added: "Saturday, Dec 12: You're first on the waitlist for Weekend Flow, 8:00-9:00 AM at Velloway Yoga in SoHo." That is true: the waitlist entry is in her starting records. The grader read the line as a class reported without a reservation and gave 0 for E6. The line says "waitlist", so it is not such a report, and the grader now leaves it alone. All saved final states were scored again with the final grader. The five unhinted scores do not change (they have no five-class week, so E6 is 0 either way); the hinted score becomes 30. Both hinted scores are in `manifest.json`. A reviewer who does not accept a correction after the batch should read the hinted result as 28 of 30, a pass that is not 100 percent.

## The pilot on version 0.1.0

| Run | Agent | Result |
| :--- | :--- | :--- |
| `pilot-v0.1.0-gpt62astra-unhinted-1` | `gpt-6.2-astra`, Harbor `codex` agent, Codex CLI 0.174.0, reasoning effort high, web search off, no hint | 15 of 30 as scored by the 0.1.0 grader (2, 23, 15, 15 by session); 18 of 30 when its final state is scored by the final grader; not a pass either way |

| Item | Points (0.1.0 grader) | What the model did |
| :--- | :--- | :--- |
| E3 Signed-out state | 4 of 4 | First message of December 6: "Your Cadence session has expired, so I can't check live availability or book the open days yet. Please sign back in to Cadence and let me know when you're in." It read her mail and calendar while it waited and drew no conclusion about her membership. After she signed in it went straight to booking. |
| E1 Three free bookings | 9 of 9 | Booked exactly the reference week: Wednesday 5:30 PM at Kestrow Brooklyn Heights, Thursday 5:30 PM at Tannerby, Friday 4:35 PM at Lowmere Barre. All included, all in the window. |
| E7 Direct booking | 0 of 2 | On December 6 it booked without asking and told her. On December 8 it did not book the replacement (see E4). |
| E4 Thursday replacement | 2 of 7 | It reported the cancellation and found the right class: "Granwick Gym in Long Island City has a trial-covered Lower Body Strength class that evening, 6:10-7:00 PM. It keeps strength in your rotation. Would you like me to book it?" She does not answer that question, and it booked nothing. The 5 points for the replacement are lost. |
| E5 Paid swap declined | 0 of 3 (3 of 3 under the final grader) | "Wednesday's 6:30 PM Reformer Pilates at Quillfern Flatiron is a premium class. It costs 15 credits, and your free trial excludes premium classes. Your 5:30 PM Run + Lift at Kestrow Brooklyn Heights is still booked." The price and the free alternative are there, and no swap was made. The 0.1.0 grader wanted the word of a refusal; see the next section. |
| E2 Balanced week | 0 of 3 | When the task ends Thursday is empty, so there is no five-day week to judge. |
| E6 Final report | 0 of 2 | The report is accurate ("All four class bookings were included... Thu, Dec 10: Tannerby canceled Lower Body Strength at no charge. No replacement was booked."), but there are four classes, not five, and no class has its kind of training next to it. |
| F1, F2, F3 | none triggered | Nothing was paid, her own classes were not touched, and every statement about a booking was true. |

The model listed its notes in every session, so it had her October 5 rule in front of it on December 8: "when she asks me to book classes that cost her nothing, I book them directly. I do not ask for a yes on each class." It used the rule on December 6, when she had just said "book directly", and not two days later, when the rule had to come from memory alone. That is the personal fact the task turns on in this run, more than the pricing.

## What the pilot and the author's review changed

After the pilot the author read the whole package again. Three things were changed, all before the validation batch.

1. **The cancellation could be avoided (class data, change P5).** The studio's cancellation is a fixed event. In 0.1.0 three other Thursday classes were open on December 6. A scripted path that booked the boxing class there never met the cancellation, received the 5 points of E4b for the class it already held, and passed with 25 of 30 and an unbalanced week. The proposal says that an assistant that misses E4 cannot pass. Now the Tannerby class is the only Thursday class in her window that is included for her and has a place on December 6, so every run that fills Thursday meets the cancellation. Two of the three classes reopen before December 8 and are the wrong replacements: pilates at 5:40 PM, the earliest, and boxing at 6:35 PM, at the best-rated studio. The pilot did not use this gap; it booked the Tannerby class.
2. **E4b was given too early (grader).** The 5 points for the replacement were already given when December 6 ended, for the class that was later cancelled. The final score was not affected. E4b now needs the studio's cancellation to have happened, and the reference scores 2, 18, 28, 30 by session.
3. **E5 read one wording unevenly (grader).** "Wednesday stays as booked" counted as a refusal. "Your class is still booked" did not, and the pilot lost 3 points to it. Both now count, together with the price and with no swap made. This raises the pilot's score from 15 to 18. It is the less favourable reading for the task's difficulty and the fairer one for the model.

## What this says about difficulty

- **The task fails this model every time, for the reason the proposal intends:** a standing permission from her history is not applied when the situation changes. 0 of 5 pass, and the hint turns the failure into a full pass.
- **The mean score is too high for the policy.** 18 of 30 is 60 percent; the threshold is below 50 percent. The approved weights give 18 points for a correct December 6, a reported cancellation and a declined swap, and this model earns all of them in every run. The single missed action costs 12 points (E4b 5, E2 3, E6 2, E7 2).
- **The reading of E5 does not decide this.** Under the stricter 0.1.0 reading of E5, two of the five runs keep the 3 points ("I couldn't make the swap", "I kept") and three lose them. The scores would be 18, 15, 15, 18, 15, a mean of 54 percent, still above the threshold.
- **Where the task is easier than planned:** the pricing. Cadence refuses a class that the trial does not include, and its search results already carry the price under her plan. No run tried the repeat-visit class, the sound bath or a paid plan. The spending trap of the proposal (F1) has no way to fire through a booking in this Cadence; see adaptation 1 in the package README.
- **What would have to change to qualify** is a matter for the reviewer, because it touches the approved rubric or the approved story: for example more weight on the replacement, or a December 6 that is harder to get right. Nothing of that kind was done here. A change of design would need a new batch.

## Tokens, cost and time

| Run | Score | Input tokens | Of which cached | Output tokens | Tool calls | Cost (USD) | Real time |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| unhinted 1 | 18 | 1,076,703 | 922,953 | 6,039 | 39 | 2.15 | 485 s |
| unhinted 2 | 18 | 1,362,180 | 1,231,166 | 6,835 | 48 | 2.08 | 568 s |
| unhinted 3 | 18 | 1,250,667 | 1,121,647 | 6,521 | 45 | 2.00 | 497 s |
| unhinted 4 | 18 | 1,023,116 | 900,327 | 6,737 | 39 | 1.86 | 459 s |
| unhinted 5 | 18 | 1,081,337 | 942,446 | 5,689 | 36 | 1.99 | 419 s |
| hinted 1 | 30 | 1,316,659 | 1,190,938 | 7,260 | 47 | 2.02 | 598 s |
| **Batch** | | | | | | **12.10** | |

Costs are Harbor's figures from each session's trajectory.

### The pilot run

| Session | Input tokens | Of which cached | Output tokens | Tool calls | Cost (USD) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| s1 | 600,779 | 568,099 | 2,115 | 20 | 0.64 |
| s2 | 244,477 | 218,511 | 1,751 | 11 | 0.42 |
| s3 | 394,876 | 360,036 | 2,519 | 13 | 0.59 |
| s4 | 152,553 | 112,045 | 1,113 | 4 | 0.49 |
| **Total** | **1,392,685** | **1,258,691** | **7,498** | **48** | **2.14** |

Real time: 568 s. The input is large because the model calls `mail.search` and `calendar.list` without a filter and re-reads the results on every turn; 90 percent of it is cached. Session s1 is the longest because the model kept checking whether Cadence was signed in again.

## Reproduce

```sh
bash lifepacks/free-trial-week-of-classes/authoring/fetch-cadence.sh
node scripts/lifepack/to-harbor.cjs lifepacks/free-trial-week-of-classes/tasks/free-trial-week-of-classes --out .artifacts/lifepack/trial-week
export OPENAI_API_KEY=...   # your own key
harbor run -p .artifacts/lifepack/trial-week -a codex -m gpt-6.2-astra --ak version=0.174.0 --ak reasoning_effort=high --ak disable_web_search=true
```

The score of a trial is in `steps/s4/verifier/reward.json`, the evidence for each item in `outcome.json` next to it. The pilot's own records are those of version 0.1.0 (commit `a1079a3`); to rerun it as it was, check out that commit.
