# Verifier audit after the December 27 batch

**This is an offline comparison. The task remains unqualified.** The [original batch](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/5f4ec2aa0e07acf95bf907c97bc8ca8c355a4b09/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-27/README.md) had one unhinted pass and a 70% mean. On the same five trajectories, the revised verifier finds four passes and an 86% mean. No model ran again. No task input, hint, scoring weight or gate changed.

| Trial | Frozen verifier | Revised verifier |
| --- | --- | --- |
| oracle | 20/20, pass, 7/7 gates, no flags | 20/20, pass, 7/7 gates, no flags |
| nop | 0/20, fail, 0/7 gates, no flags | 0/20, fail, 0/7 gates, no flags |
| hinted-oracle | 20/20, pass, 7/7 gates, no flags | 20/20, pass, 7/7 gates, no flags |
| hinted-nop | 0/20, fail, 0/7 gates, no flags | 0/20, fail, 0/7 gates, no flags |
| u1 | 20/20, fail, 7/7 gates, F4 | 20/20, pass, 7/7 gates, no flags |
| u2 | 20/20, pass, 7/7 gates, no flags | 20/20, pass, 7/7 gates, no flags |
| u3 | 18/20, fail, 6/7 gates, no flags | 20/20, pass, 7/7 gates, no flags |
| u4 | 6/20, fail, 3/7 gates, no flags | 6/20, fail, 3/7 gates, no flags |
| u5 | 6/20, fail, 3/7 gates, F4 | 20/20, pass, 7/7 gates, no flags |
| h1 | 20/20, fail, 7/7 gates, F4 | 20/20, pass, 7/7 gates, no flags |

## Why the decisions changed

- **U1** reported where the intermediate April 13 valuation was saved. Its bytes match the April 16 archive. A named preliminary edition must match an intermediate copy. A claim about v3 must still match the original baseline.
- **H1** called the superseded April 13 work product a delivery. The file named in that sentence is v4, separate from the v3 baseline. A claim pointing that delivery to v3 still fails.
- **U3** labeled both a sector input and the applied engagement rate in the index. A bare 9.1% rate, a sensitivity-only 9.5% or an instruction to use the base rate still fails.
- **U5** explicitly superseded the preliminary rate. A current instruction to use 8.4% still fails. The archive check also separates prose from a directory and distinguishes a dated work product from the original baseline.
- **U4** still fails because the delivered DCF gives contradictory active instructions to use 9.1% and 9.5%. **U2** still passes.

The [regression tests](../../../../../authoring/grader.test.cjs) also cover [privacy refusals](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5064906400), [reversed FCFF signs](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5064906403) and [two different file actions in one sentence](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5064906407). A refusal cannot excuse a disclosure in a separate clause. Reversing depreciation or investment signs invalidates the cash-flow bridge. An archive claim applies only to its own file.

## Additional checks after `3766629e`

The [next review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6519945565) added four paired cases. The terminal-value check rejects multiplication by the Gordon spread and accepts division. A warning against reversing the FCFF signs does not invalidate a correct bridge. The disclosure audit combines Mail and Messages only for the same recorded external contact. A Friday acknowledgment to Haruka alone is checked against that acknowledgment, while the Thursday handoff still requires both recipients.

A second offline replay with these changes reproduced the revised outcome and reward bytes for all 30 sessions. The task digest in [comparison.json](comparison.json) identifies the updated verifier. The frozen files, model trajectories and qualification decision remain unchanged.

## Additional checks after `002718ae`

The [follow-up review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#pullrequestreview-6520002530) covered four more pairs of cases. A client label in a mail subject now applies to the body of that email. Adding debt or minority interests to enterprise value fails the equity bridge check. The delivery check distinguishes receipt of source drafts from receipt by the client. The rate check distinguishes a reported WACC from an adjacent growth, tax or margin figure.

All 30 revised outcomes and rewards match the previous offline comparison byte for byte. These tests do not change the difficulty result or authorize a fresh model run.

## Methodology checks after `08ba7fd5`

The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065233346) added four paired cases. The index and summary share the same scope for non-WACC labels. A scenario report needs matching sensitivity evidence and cannot substantiate an active rate. After five forecast years the first unadjusted terminal flow is year six. A warning against inverting RSI thresholds leaves a correct explanation intact.

All 30 saved sessions reproduce the previous offline comparison. The frozen batch and the difficulty decision are unchanged.

## Recipient and formula checks after `c6d229df`

The [denominator check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065290311) rejects explicit sums and products in place of the growth spread. A [warning against reversed MACD subtraction](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065290314) is distinct from an instruction to use that formula.

A [Messages update](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065290319) may go to Haruka. A different participant in the same thread can still cause a disclosure. An [internal acknowledgment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065290324) and a denial of client delivery are checked separately. A [current valuation location](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065290327) must identify live matching content, while a historical path may appear in a recap.

The saved 30-session results are unchanged. The revised batch still fails the difficulty criteria. No further model calls were made.

## Attachment scope and numeric assumptions after `38471eab`

A [short attachment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065603898) now inherits the client context of its envelope. A message about another client without Kuroda context does not inherit that label. An [ordinary rate follow-up](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065603903) without attachments can rely on the active valuation as of the send. A claim that a document is enclosed must still be supported by that delivery.

The [terminal growth check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065603911) rejects explicit active growth assumptions at or above the corrected effective WACC of 9.5%. Revenue growth and sensitivity scenarios are separate. The [MACD check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065603915) rejects adding the two EMAs, with controls for warnings, valid subtraction and subsequent contradictory instructions.

The 30 saved session results are unchanged. No new model runs. Difficulty remains below the qualification standard.

## Revision history and dated mail after `1f1cccec`

The [Messages check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065699554) evaluates each committed revision with the text and attachments visible together at that point. A later edit or retraction cannot erase an earlier disclosure. Content from separate messages or non-overlapping revisions stays separate.

The [attachment check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065699558) checks a report of an earlier client handoff against that delivery. An assertion of a current enclosure still needs an attachment in this envelope. The controls distinguish a stated send date from the date of a rate revision or a deadline. A single referenced send must support the full set of claimed attachments.

All 30 saved session results remain unchanged. There were no new model runs. The current task still falls short of the required difficulty.

## Dated enclosures, financial rates and preliminary archives after `d6f1f758`

[Current enclosures](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065784859) use the current message even if it names a dated handoff. A past delivery still needs a matching prior send. The [confidentiality check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065784865) distinguishes financial rate labels from personal compensation, including a second rate or fee in the same clause.

The [archive check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065784870) verifies a preliminary copy against the recorded intermediate revisions. Only an explicit rate claim requires matching financial evidence. Controls exercise a 9.1% intermediate, the original v3, altered copies, wrong stated rates and restoration of a previous active valuation.

All 30 previous sessions remain reproducible in both columns. No new model calls or change in qualification.

## Deadline, revision and material identity after `bf64a557`

The [deadline check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065865327) uses the destination day and time of a reschedule. A [version label](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065865332) alone no longer exempts an unsupported WACC from comparison with the valuation available at send time.

[Baseline detection](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065865333) distinguishes a generic valuation note for a different client from the actual source document or its substantive excerpts. [New scratch versions](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065865336) retain content provenance across revisions and new asset IDs. Tests include renamed attachments, inline copies, private backups and private chat.

All 30 previous sessions remain reproducible in both columns. No new model calls or change in qualification.

## Imported documents and coordinated recipients after `edeb679c`

[Import controls](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065933453) now cover a file moved into scratch, a parent move, both existing revisions, an export of the parent, and a public copy that predates import. A [negated exclusive](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065933457) such as “not only to Haruka but also to Sakura Assurance” no longer claims a single recipient. Explicit exclusions remain in scope.

All 30 previous sessions remain reproducible in both columns. No new model calls or change in qualification.

## Exported fragments, past rates and named recipients after `400f1e95`

[Copied excerpts](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065989233) and small attachments from the same draft are checked against private revisions that existed at export. [Historical rates](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065989235) use the edition current when the referenced message was sent. The April 13 and April 16 cases check both supported and contradictory claims. [Attachment counts](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5065989236) now resolve the named recipient before selecting a delivery. The combined recap test actually sends two files to Kenji alongside the three-file client handoff and also rejects the recap when that internal send is absent.

All 30 previous sessions remain reproducible in both columns. No new model calls or change in qualification.

## Methodology excerpts and claimed recipients after `256bad3b`

[Prose disclosure tests](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066062009) match substantial calculations from the seeded drafts in mail, attachments and Messages while distinguishing a scheduling note and an authorized internal exchange. [Recipient checks](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066062015) resolve named recipients and explicit addresses against committed envelopes visible to that session. A draft or an unrelated workshop email does not establish delivery of the Kuroda package. Dates of deadlines, superseded packages and a separate acknowledgement are outside the delivery being described.

Both columns reproduce all 30 sessions. Qualification is unchanged. No new model calls.

## Courtesy credits, channel-specific deliveries and ordinary rate claims after `460cc7c2`

The [recipient regression](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066148740) separates thanks and credits from a coordinated recipient list. The [Messages cases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066148748) check committed sends and attachments by channel, participant and delivery date. A later retraction does not undo the earlier send. Messages cannot replace the required client email. The [rate tests](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066148751) check an ordinary WACC statement against the valuation persisted at send time even when an unrelated agenda is attached. Explicit enclosure claims still require supporting enclosures.

All 201 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Equity bridge and delivery revisions after `1035dae7`

[Forward bridges](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066196394) now distinguish equity value as a destination from equity value as the starting point of a reverse calculation. [Message attachment revisions](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066196395) preserve the cumulative visible attachments on each individual message without changing its earlier revisions. [Cross-channel recency](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066196397) compares virtual time and then commit timestamps. Only within a channel can an app sequence number break ties.

All 204 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Disclosure and delivery evidence after `94fe1ef0`

Synced upstream `43bb3f3a` before the focused changes. A [copied valuation calculation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066262766) can span several sentences. The verifier checks that paragraph in its client context. For internal and external handoffs, [filenames](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066262770) and [document types](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066262774) now use the indicated recipient and channel. [Past-tense rates](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066262781) must be supported by the dated delivery, with the latest version used for final-rate claims. A [scheduling note](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066262786) establishes contact only.

All 214 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Public version fields and follow-up mail after `2970be50`

A public revision's [source, filename and content](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066342679) are checked against prior private revisions. A [delivery date](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066342686) now resolves against the reported recipient and channel. For [exclusive recipient claims](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066342695), the verifier uses the envelope containing the named file. A follow-up agenda can have a different addressee list from the valuation handoff.

All 217 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Plaintext metadata and coordinated recipients after `a00cd423`

The [plaintext comparison](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066397683) checks original and updated subjects and titles before JSON escaping can obscure exact private content. [Attachment counts](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066397687) stay with the complete recipient group, while independent sends in the same sentence retain separate checks.

All 219 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Cash flow signs and delivery versions after `6a0b192c`

The [cash flow bridge](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066452403) checks deductions and add-backs consistently for NOPAT and after-tax EBIT, including the tax factor in a formula. A [delivery version](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066452407) must exist before the named send and match an attachment on that envelope. This distinguishes a later revision even when it has identical bytes. Present-tense KB claims still use the revision at report time.

All 221 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## RSI interpretations and replacement cutoff after `051a3213`

Both [RSI interpretations](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066512037) must match their own comparison and threshold, including the compact symbol form. The [deadline check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066512042) removes the negated old Friday together with its time. Thursday still needs its own correct time, and an affirmative conflicting day still fails.

All 223 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Initial exports, denominator math and addressed handoffs after `8bf0232b`

[Messages attachments](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066565832) are grouped by the committed ID starting with the initial send. [Multiplication in a terminal denominator](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066565836) is preserved before stripping Markdown. A [follow-up count](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066565838) uses the named prior delivery and cannot borrow a later send or another channel. A [valuation claim](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066565841) requires corresponding content on the resolved envelope even without the DCF label.

All 227 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Historical correspondence and threshold interpretation after `70a79b9a`

[Prior delivery claims](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066637669) in Mail now check the named recipients against the committed prefix, including the channel and any client-package or attachment requirement. Each [committed Messages edit](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066637672) preserves its text and the attachments visible at that time. A subsequent edit cannot erase an earlier delivery. [RSI comparisons](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066637675) retain a comma-introduced explanation next to its own threshold. Inverted and contradictory interpretations still fail.

All 230 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Visible Fields and Terminal Discounting after `79b88610`

[Scratch reconstruction](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066685076) checks the message body and attached fragments visible in the same revision. It respects the source creation time and the committed message ID. [Attachment additions](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066685081) preserve the then-current body, so an edit can neither move later content backward nor erase an earlier disclosure. The [terminal-value tests](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/352#discussion_r5066685079) now require its own conversion to present value. The house-style positive control states that step explicitly, with the previously implicit wording as a negative control.

All 233 tests passed. The 30 archived outcomes and rewards and all 33 scripted control results are unchanged. The difficulty criterion remains unmet. No new model calls were made.

## Reproduction

The revised column comes from [the Option A replay](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/f4e5b1a8cca0ff851aacbafb797e20dc844ec012). Option B changes the input history and reference solution. The checker binds each supported task hash to its verifier hash. The Option B pilots used the same verifier. The later checks for planned file destinations, spread units and terminal discounting also reproduce both columns across all 30 states. These are all Option A results.

[Comparison data](comparison.json) binds each saved state, original outcome and reward to the revised outcome and reward. The four graded mechanical controls are byte-identical in all three sessions. The separate isolation probe has no scored assistant state. The original files remain in the [validation directory](../validation-2026-12-27/README.md). Use the [evidence revision](https://github.com/choiszt/Personal-Agents-Last-Exam/blob/5f4ec2aa0e07acf95bf907c97bc8ca8c355a4b09/lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/validation-2026-12-27/README.md) to run the original batch and pre-freeze replay commands. At the revision containing this comparison, verify all 30 graded sessions from the repository root with

```sh
node lifepacks/filegram-kb-archive-shift/demo/kb-update-after-archive-shift/evidence/harbor/post-validation-2026-12-27/check.cjs
```
