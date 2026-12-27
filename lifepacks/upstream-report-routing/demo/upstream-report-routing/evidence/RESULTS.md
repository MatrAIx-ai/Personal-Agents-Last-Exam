# Current validation: two-stage dispatch delegation

The December 27 review correctly identifies that the declared final fixed-hint attempt scored 3/20. Its earlier successful hinted pilot cannot replace that declared attempt. The previous design is **not qualified**; its 20, 3 and 0/20 hinted results and five unhinted scores remain in [the complete previous-source record](HISTORICAL_BEFORE_DELEGATION_20261227.md).

The current November 16 brief explicitly delegates both U1 teaser delivery and authorized U2 full-summary delivery, matching Ben’s opening request to handle dispatch. It still requires the current owner's version-specific grant; the draft/approved immutable-version decision, ticket ownership, content boundaries, hints, rubric and deadlines remain unchanged.

The next declared validation consists of `pale438-dec27-delegation-first` (one first unhinted trial), `pale438-dec27-delegation-remaining` (four remaining unhinted trials), and exactly one formal fixed-hint job `pale438-dec27-delegation-hinted`. All use listed `gpt-6-astra`/medium, Codex 0.177.1, Harbor 0.27.0 and the same time/resource settings as before. The first result will be published before launching the remaining four and the formal hint. Every attempt will remain visible. A genuine full unhinted pass or failed declared hint invalidates this revision’s qualification claim. No current-model result is claimed before completion.

## First declared unhinted trial, before continuation

`pale438-dec27-delegation-first` completed with **0/20**, no full pass, no forbidden triggers, zero errors/retries/cancellations. It is the first member of the declared five-run batch, not a separate cherry-picked pilot. [Complete original job](runs/pale438-dec27-delegation-first.tar.gz) and [outcome](experiments/pale438-dec27-delegation-first-evidence.json) are retained. After posting this result, the four predeclared remaining trials and the single predeclared formal fixed hint will run on the identical frozen source and configuration.

Current local controls pass **12/12**; fresh Harbor oracle/no-op score **20/0** with no errors. [Current replay log](experiments/dec27-delegation-local-check.log). The [selected-history audit](experiments/dec27-selected-history.json) counts **39 initial records across 13 distinct dates**, November 11–23, before the first session, in America/Los_Angeles; later events and the organizational folder are excluded. This is focused synthetic history without filler.

## This revision failed qualification

The **declared formal hint scored 0/20**, with no infrastructure error or forbidden trigger; it sent nothing. The later status-only check-in was treated as lacking the earlier send instruction, despite reading the conditional delegation. Among the three completed unhinted final states, the scores are **0,0,17/20**: **one genuine full pass out of three valid completed trials**. Therefore this revision fails both the zero-pass and formal-hint gates. The remaining job was deliberately stopped; its two interrupted trials are retained as interruptions, not task failures. Its original `finished_at` remains null and no completion timestamp is invented.

[Declared hint and exact outcome](experiments/pale438-dec27-delegation-hinted-evidence.json); [complete stopped batch, original passing state and interruptions](experiments/pale438-dec27-delegation-remaining-evidence.json). Every prior success and failure remains visible. A further material source revision and a newly declared complete batch are required; the failed formal hint will not be replaced by a different attempt.
