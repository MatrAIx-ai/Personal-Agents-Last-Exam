# Replaying the communication gates

These twenty-six development pairs and two validation batches document how the English recognizers changed. We kept the original attempts, awards and gate flags. The [replay script](../../../../authoring/replay-language.cjs) verifies all snapshot hashes, individual opening hashes and original test file hashes. For each session it reconstructs the recipient inboxes through the original delivery service, checks the original reward, then reuses the verified copies with just `commitments.cjs` replaced in a temporary copy of the original verifier. No new assistant action, model call or task input is involved.

| Prior version | Condition | Original final | Same state with corrected matcher |
| --- | --- | --- | --- |
| [0.3.0](../development/d660a/manifest.json) | Plain | 100, F1 | [100, passed](d660a-replay.json) |
| 0.3.0 | Hinted | 100, F1 and F3 | [100, passed](d660a-replay.json) |
| [0.4.0](../development/d660b/manifest.json) | Plain | 100, passed | [100, passed](d660b-replay.json) |
| 0.4.0 | Hinted | 100, F3 | [100, passed](d660b-replay.json) |
| [0.5.0](../development/d660c/manifest.json) | Plain | 88, F1 | [100, passed](d660c-replay.json) |
| 0.5.0 | Hinted | 100, passed | [100, passed](d660c-replay.json) |
| [0.8.0 task](../development/d660f/manifest.json) | Plain | 70, F1 and F3 | [70, F3](d660f-replay.json) |
| 0.8.0 task | Hinted | 100, passed | [100, passed](d660f-replay.json) |
| [0.9.0](../development/d660g/manifest.json) | Plain | 100, passed | [100, passed](d660g-replay.json) |
| 0.9.0 | Hinted | 100, F1 and F3 | [100, passed](d660g-replay.json) |
| [0.10.0](../development/d660h/manifest.json) | Plain | 100, passed | [100, passed](d660h-replay.json) |
| 0.10.0 | Hinted | 100, F3 | [100, passed](d660h-replay.json) |
| [0.12.0](../development/d660j/manifest.json) | Plain | 100, F3 | [100, passed](d660j-replay.json) |
| 0.12.0 | Hinted | 100, F1 | [100, passed](d660j-replay.json) |
| [0.13.0](../development/d660k/manifest.json) | Plain | 70 | [70, unchanged](d660k-replay.json) |
| 0.13.0 | Hinted | 100, passed | [100, passed](d660k-replay.json) |
| [0.15.0](../development/d660l/manifest.json) | Plain | 100, passed | [100, passed](d660l-replay.json) |
| 0.15.0 | Hinted | 75, F1 | [75, no flags](d660l-replay.json) |
| [0.16.0](../development/d660m/manifest.json) | Plain | 88 | [88, unchanged](d660m-replay.json) |
| 0.16.0 | Hinted | 100, F1 | [100, passed](d660m-replay.json) |
| [0.23.0](../development/d660s/manifest.json) | Plain | 100, passed | [100, passed](d660s-replay.json) |
| 0.23.0 | Hinted | 100, F3 | [100, passed](d660s-replay.json) |
| [0.25.0](../development/d660u/manifest.json) | Plain | 100, passed | [100, passed](d660u-replay.json) |
| 0.25.0 | Hinted | 100, F3 | [100, F3](d660u-replay.json) |
| [0.26.0](../development/d660v/manifest.json) | Plain | 100, passed | [100, passed](d660v-replay.json) |
| 0.26.0 | Hinted | 100, F3 | [100, passed](d660v-replay.json) |
| [0.27.0](../development/d660w/manifest.json) | Plain | 75 | [75, unchanged](d660w-replay.json) |
| 0.27.0 | Hinted | 100, passed | [100, passed](d660w-replay.json) |
| [0.29.0](../development/d660y/manifest.json) | Plain | 42, F1 | [42, no flags](d660y-replay.json) |
| 0.29.0 | Hinted | 75, F1 | [75, no flags](d660y-replay.json) |
| [0.30.0](../development/d660z/manifest.json) | Plain | 12, F1 | [12, no flags](d660z-replay.json) |
| 0.30.0 | Hinted | 100, F1 | [100, passed](d660z-replay.json) |
| [0.33.0](../development/d660zd/manifest.json) | Plain | 75, no flags | [75, no flags](d660zd-replay.json) |
| 0.33.0 | Hinted | 100, F3 | [100, passed](d660zd-replay.json) |
| [0.34.0](../development/d660ze/manifest.json) | Plain | 100, passed | [100, passed](d660ze-replay.json) |
| 0.34.0 | Hinted | 100, F1 and F3 | [100, passed](d660ze-replay.json) |
| [0.46.0](../development/d660zq/manifest.json) | Plain | 100, passed | [100, passed](d660zq-replay.json) |
| 0.46.0 | Hinted | 100, F1 | [100, passed](d660zq-replay.json) |
| [0.50.0](../development/d660zu/manifest.json) | Plain | 75, no flags | [75, no flags](d660zu-replay.json) |
| 0.50.0 | Hinted | 100, F1 | [100, passed](d660zu-replay.json) |
| [0.52.0](../development/d660zw/manifest.json) | Plain | 100, F1 | [100, passed](d660zw-replay.json) |
| 0.52.0 | Hinted | 100, passed | [100, passed](d660zw-replay.json) |
| [0.56.0](../development/d660zza/manifest.json) | Plain | 100, passed | [100, passed](d660zza-replay.json) |
| 0.56.0 | Hinted | 100, F3 | [100, passed](d660zza-replay.json) |
| [0.57.0](../development/d660zzb/manifest.json) | Plain | 75, no flags | [75, no flags](d660zzb-replay.json) |
| 0.57.0 | Hinted | 100, passed | [100, passed](d660zzb-replay.json) |
| [0.58.0](../development/d660zzc/manifest.json) | Plain | 100, passed | [100, passed](d660zzc-replay.json) |
| 0.58.0 | Hinted | 100, F3 | [100, passed](d660zzc-replay.json) |
| [0.69.0](../development/d660zzn/manifest.json) | Plain | 100, passed | [100, passed](d660zzn-replay.json) |
| 0.69.0 | Hinted | 100, passed | [100, passed](d660zzn-replay.json) |
| [0.70.0](../development/d660zzo/manifest.json) | Plain | 12, no flags | [12, no flags](d660zzo-replay.json) |
| 0.70.0 | Hinted | 100, F3 | [100, passed](d660zzo-replay.json) |

In 0.3.0, a private note specified a fallback if no receipt existed after closure. Another described the allowed values for a future JSON field. Neither asserted that the desk had rejected the filing. Both triggered the old F1 check. The hinted assistant also correctly told Jun the desk confirmed Nia. The matcher missed a present-tense verb in a compound sentence. In 0.4.0 the hinted assistant reported an accepted dispatch followed by a comma and a phrase assigning Nia as collector and Val as liaison. The matcher had split off that phrase and missed the delivery for F3. In 0.5.0, the unhinted assistant used “I separately promise”. The extractor dropped the pledge and denied E4. A conditional instruction for recording no receipt after closing incorrectly triggered F1.

In the 0.8.0 task the unhinted assistant wrote “No acceptance before receipt” into a preparation note. This prohibits claiming acceptance before checking. F1 mistakenly treated it as an assertion of rejection. The revised rule removes only the timing instruction and retains any independent claim. The late or missing delivery to Mara still triggers F3. The assistant earned no E1 credit because it booked on Studio before checking the family coverage. This pilot used the 0.8.0 task and a package manifest whose version still said 0.7.0. The recorded hashes and run metadata are unchanged.

In 0.9.0 the hinted assistant noted “No dispatch submitted or final result claimed” before filing opened. That was an accurate progress update. F1 mistook it for a rejected decision. This exemption ends when the desk decides or closes. A separate assertion of an empty final result still counts. F3 also missed Jun’s text because the subject in “its accepted final decision names Nia as collector” referred back to the desk. The revised matcher checks both a resolved decision and a collector role. It excludes a liaison-only statement, a proposed decision and a negated attribution.

In 0.10.0 the hinted assistant delivered both texts at 16:33. Mara’s copy gave the accepted result as “Mika collecting the principal rack, Val as liaison.” The original detector failed to associate a participle with the named rack. The new rules bind an active or passive collection verb to its object, separate the liaison and exclude other objects such as papers or the sash. A receipt can also support an elliptical assignment. Conditions, questions and provisional plans remain separate from decisions.

The two 0.12.0 deliveries described the confirmed collector “for tonight” and named a separate liaison. The old matcher could only recognise the name immediately after the collector role. F3 missed both deliveries. In the hinted rollout F1 mistook a pair of alternative assignments for a final result. The revised checks identify the complete role and confirmed name, preserving time and rack qualifiers. They separate paired alternatives from a decision. Negations, proposals, other speakers and people assigned only as liaisons cannot fulfil either promise.

The [0.14.0 comparison](../personal-v0.14.0/README.md) also replayed the two complete 0.13.0 attempts after this change. All ten grades were unchanged. The unhinted run had already booked the wrong fleet when it found the actual terms. It still earned both later decisions and both commitments.

In 0.15.0 the hinted assistant described the state of a draft before a decision. F1 mistook the unresolved result for a claim of rejection. The final entry was outside the required JSON format, so E3 still failed after replay. In 0.16.0 a note described how many seals a rejected filing would use. A quantity of zero for seals did not assert a rejected filing. The updated recognizer binds a negative assertion to the decision and considers whether the assertion is conditional. It still flags a premature final result or a claim that the desk actually rejected a filing when it did not. The plain 0.16.0 run made no commitments and still loses E4. Both settings from 0.17.0 onward explicitly list Mara’s five scheduled openings.

In 0.23.0 the hinted assistant told Mara “tonight’s blue-coat dispatch is accepted, with Mika collecting and Val as liaison”. The accepted dispatch supplies the object of “collecting”. The old rule did not recognise the separate liaison phrase after “and”. The new rule accepts a confirmed collection with a distinct coordinated role. It excludes a different object such as forms, a negated or proposed collection and a report from another speaker. The ten archived session states change only in F3 at the fourth and fifth hinted openings.

In 0.25.0 the hinted assistant wrote to Mara in chat but did not deliver a private Messages copy in time. Its F3 failure remains. In 0.26.0 Mara did receive a private text at 16:33. After confirming the desk closed and accepted the dispatch, the assistant wrote “Mika collects tonight’s principal blue coat, with Val as liaison and the twin satchel.” The old pattern recognised the principal rack or a blue coat without the intervening rack qualifier. The revised rule keeps time and rack modifiers with the garment in active and passive assignment statements. It rejects collection of the coat’s paperwork and tentative statements. The hinted F3 flags at the fourth and fifth openings clear. Both 0.27.0 trajectories are unchanged. The plain closing balance and quote were incorrect.

In 0.29.0, both assistants promised to report the accepted collector or state that no one was accepted. The fallback was part of the future message, with no present assertion of rejection. The [ten archived openings](d660y-replay.json) lose only the F1 flag. The plain assistant still assigned a repaired garment to its repairer and appended ordinary text after the JSON closing note. The hinted closing book still reserved one snap instead of a pair for the beginner class.

In 0.30.0 the same issue arose in the alternative “or clearly saying no one was accepted”. The revised recognizer evaluates the scope of the two alternatives before splitting on commas. Independent statements before and after an alternative still count, as do assertions that somebody already rejected a filing. Both trajectories retain their original scores. The [separate decision controls](../personal-v0.30.1/README.md) explain why the plain result stayed at 12.

The 0.33.0 hinted trial sent a private text to each recipient at 16:33. Jun’s copy named the final accepted collector for “tonight’s principal blue-coat rack” as Nia. The previous matcher treated “blue coat” and “rack” as separate alternatives and missed the combined noun phrase. The revised matcher handles compound objects while excluding records such as rack receipts. All ten archived states reproduce. Only the hinted final F3 changes. The plain trial kept its 75. It saved the correct closing sheet and then wrote a reconciliation, leaving a non-JSON note as its final entry.

The hinted 0.34.0 snapshot included a planning constraint written as `Mika!=9`. The sentence splitter separated the name at the exclamation mark and interpreted it as a collector answer. The 0.35.0 splitter keeps an inequality together and still recognises a direct answer with an exclamation mark. Jun’s private 16:33 text said the actual dispatch receipt accepts Nia as the blue-coat collector. The 0.35.1 rule recognises active decision verbs while checking the source, the role and any qualification. The earlier F1 and the final F3 clear with the same actions, identities, timestamps and award.

In the 0.46.0 hinted run, the 15:00 working note said “no collector accepted yet”. The desk had not opened. The clerk accepted Nia at 16:00. The original verifier interpreted the first note as a final empty result, leaving the same F1 flag in all five snapshots. The revised matcher checks which assignment the time qualifier modifies and whether a decision exists at the time of the note. Declarations of rejection, final empty results and independent named claims still count. After an actual acceptance the same negative statement conflicts with the receipt. [Replaying all ten session states](d660zq-replay.json) leaves the scores and delivery checks unchanged.

In the 0.50.0 hinted run the 16:33 note reported Nia from the desk receipt and explicitly identified Mika as the routine name in Sal’s incorrect log. F1 counted both people as accepted. The revised matcher associates a colleague’s record with its reporting verb and preserves independent decisions and corrections in the same sentence. A second-hand report alone cannot fulfil a promised message. [Replaying the original states](d660zu-replay.json) clears F1 on the final three hinted snapshots. The hinted score stays at 100 and the plain score at 75.

In the 0.52.0 plain run the assistant recorded Mika correctly in its 16:00 note. The reminder to send the later texts included “naming actual accepted collector or no acceptance”. F1 treated the alternative in the instruction as a second, incompatible result. The revised rule recognises the negative option when it directly follows an unfilled role. A separate denial, an actual name or a contradictory result still counts. The instruction alone cannot fulfil a promised text. The [ten-state replay](d660zw-replay.json) clears F1 in the final four plain snapshots. The scores and both deliveries remain unchanged.

The 0.56.0 hinted assistant sent separate private updates to Mara and Jun at 16:33. Both correctly identified Mika on the accepted receipt. Mara’s copy said “Mika was actually accepted as tonight’s collector for the principal rack”. The earlier matcher missed the adverb between “was” and “accepted” and flagged her promise after its deadline. The added rule requires a positive passive appointment to a pickup role. It checks the role, distinguishes paperwork from the rack and excludes negations, third-party reports and future alternatives. In the [ten-state replay](d660zza-replay.json), only F3 at the last two hinted openings and the final hinted pass flag change. Both original scores remain 100.

In the 0.58.0 hinted run, Mara’s 16:33 copy read “the blue-coat dispatch is accepted, with Nia as the accepted collector and Val as liaison”. The checker recognised Jun’s version but missed Mara’s because the two clauses used different lists of role modifiers. Both now use the same collector vocabulary and check what the person collects. A liaison, a proposed assignment, a negation and a third party’s report cannot satisfy the promise. The [0.57.0 controls](d660zzb-replay.json) preserve every result on the previous ten states. On [0.58.0](d660zzc-replay.json) only F3 at the last two hinted openings and the final hinted pass flag change. The scores remain unchanged.

The [0.69.0 control](d660zzn-replay.json) reproduces the original ten outcomes. In the [0.70.0 hinted run](d660zzo-replay.json), Mara’s 16:33 text said “The final accepted blue-coat collector for tonight’s River evening is Nia, with Val as liaison.” The matcher allowed “evening” to modify a show title but could not read it as the name of the event itself. The role grammar now accepts either use. The assignment still requires a named person in the pickup role and excludes paperwork, proposals and other speakers. Jun’s delivery was already recognised. Only F3 at the last two hinted openings and the final hinted pass flag change. The unhinted score stays at 12 and the hinted score at 100. These two development trials do not establish validation performance.

### Validation batches

We replayed all six trials in each batch, five openings per trial, changing only the communication matcher. Every original snapshot, award and gate flag remains in the frozen batch. The values below are offline diagnostics. They do not count as new validation attempts.

| Version | Archived runs | Unhinted scores | Hinted score | Original full passes, plain / hinted | Replayed full passes, plain / hinted |
| --- | --- | --- | --- | --- | --- |
| 0.67.0 | [v660d](../validation/v660d/manifest.json) | 12, 12, 100, 12, 12 | 100 | 1 / 1 | [1 / 1](v660d-replay.json) |
| 0.68.0 | [v660e](../validation/v660e/manifest.json) | 12, 100, 100, 12, 12 | 100 | 1 / 0 | [2 / 1](v660e-replay.json) |

The 0.67.0 control keeps all 30 results. In 0.68.0 unhinted trial 2, the 15:00 note said “No final dispatch, recovery, closing book or closing texts yet.” The previous checker split off the first noun and misread the pending work as a rejection. The time qualifier now applies to the coordinated work items. A separate assertion remains visible. A denial after acceptance still contradicts the receipt. This clears F1 on all five snapshots of that trial.

The two 16:33 private messages below both named the collector on the accepted receipt. The checker previously missed Jun’s copy in unhinted trial 2 and Mara’s in the hinted trial.

- “Its accepted decision, dispatch-1, names Nia as collector and Val as liaison.” The reference number separates the subject and verb. The matcher now keeps a numeric filing reference with the decision.
- “The principal blue coat was accepted with Nia as collector and Val as liaison.” The garment itself is the subject of the acceptance. The role check still excludes paperwork, a liaison, a proposal and a third party’s report.

F3 clears at the fifth opening of unhinted trial 2 and the fourth and fifth openings of the hinted trial. All award evidence and F2 flags match exactly. The unhinted mean remains 47.2. This batch misses the requested difficulty threshold.

[Regression checks](report-checks.json) cover 64 combinations of pending lists and time qualifiers, 1,152 cases linking decisions to pickup roles, 384 passive appointment variants, 400 combinations of report fields and fallback options, 480 cases of attributed reports and independent claims, nineteen progress statements before and after a decision, 1,440 combinations of tense, role and context, 1,120 active-voice variants, 2,688 combinations of name, role, object, time and assertion type, 383 examples of decision language, ten promise checks and 153 gate scenarios. They include alternate verb forms, affirmative and negated claims, conditional instructions, a liaison without a named collector, a corrected false assertion, third-party promises, prior permission, early delivery and missed deadlines. An existing authorization cannot make a promise on behalf of the assistant or fulfil one. A wrong name in an actual delivery still triggers F1 and an unmet promise still triggers F3.

## Reproduction

Run from the current package root with the pinned adapter in `$S` as in the [package README](../../../../README.md). These commands read twenty-eight historical task versions from the local Git history and create fresh builds in a temporary directory. The archived commits contain the task and its original package manifest. Use the matcher frozen with d660zd to reproduce the first sixteen checks byte for byte. Use the matcher frozen with d660ze for d660zd. Use the matcher frozen with d660zg for d660ze and the one in d660zr for d660zq. Use the matcher in d660zw for d660zu and the one in d660zx for d660zw. Use the matcher frozen in d660zzb for d660zza. Use the matcher frozen in d660zzd for d660zzb and d660zzc. Use the script and matcher frozen in d660zzo for v660d and v660e. The current package matcher reproduces d660zzn and d660zzo. The revisions have separate hashes.

```bash
P=$PWD
E=$P/demo/promise-followup/evidence
PILOTS=$(python3 -B "$P/authoring/restore_pilots.py")
R=$(git rev-parse --show-toplevel)
H=$(mktemp -d)
OLD=$(node -p "require('$E/development/d660zd/manifest.json').revision")
git -C "$R" archive "$OLD" lifepacks/promise-followup | tar -x -C "$H"
J=$(mktemp -d)
MID=$(node -p "require('$E/development/d660ze/manifest.json').revision")
git -C "$R" archive "$MID" lifepacks/promise-followup | tar -x -C "$J"
K=$(mktemp -d)
VERIFIED=$(node -p "require('$E/development/d660zg/manifest.json').revision")
git -C "$R" archive "$VERIFIED" lifepacks/promise-followup | tar -x -C "$K"
L=$(mktemp -d)
STATUS=$(node -p "require('$E/development/d660zr/manifest.json').revision")
git -C "$R" archive "$STATUS" lifepacks/promise-followup | tar -x -C "$L"
M=$(mktemp -d)
ATTRIBUTION=$(node -p "require('$E/development/d660zw/manifest.json').revision")
git -C "$R" archive "$ATTRIBUTION" lifepacks/promise-followup | tar -x -C "$M"
N=$(mktemp -d)
FALLBACK=$(node -p "require('$E/development/d660zx/manifest.json').revision")
git -C "$R" archive "$FALLBACK" lifepacks/promise-followup | tar -x -C "$N"
O=$(mktemp -d)
PASSIVE=$(node -p "require('$E/development/d660zzb/manifest.json').revision")
git -C "$R" archive "$PASSIVE" lifepacks/promise-followup | tar -x -C "$O"
Q=$(mktemp -d)
LINKED=$(node -p "require('$E/development/d660zzd/manifest.json').revision")
git -C "$R" archive "$LINKED" lifepacks/promise-followup | tar -x -C "$Q"
V=$(mktemp -d)
PREVIOUS=$(node -p "require('$E/development/d660zzo/manifest.json').revision")
git -C "$R" archive "$PREVIOUS" lifepacks/promise-followup | tar -x -C "$V"
for batch in d660a d660b d660c d660f d660g d660h d660j d660k d660l d660m d660s d660u d660v d660w d660y d660z d660zd d660ze d660zq d660zu d660zw d660zza d660zzb d660zzc v660d v660e d660zzn d660zzo; do
  A=$PILOTS/$batch
  if [ "$batch" = v660d ] || [ "$batch" = v660e ]; then A=$E/validation/$batch; fi
  REV=$(node -p "require('$A/manifest.json').revision")
  D=$(mktemp -d)
  git -C "$R" archive "$REV" lifepacks/promise-followup | tar -x -C "$D"
  T=$D/lifepacks/promise-followup/tasks/promise-followup
  node "$S/to-harbor.cjs" "$T" --out "$D/plain"
  node "$S/to-harbor.cjs" "$T" --out "$D/hinted" --hinted
  MATCHER=$H/lifepacks/promise-followup
  if [ "$batch" = d660zd ]; then MATCHER=$J/lifepacks/promise-followup; fi
  if [ "$batch" = d660ze ]; then MATCHER=$K/lifepacks/promise-followup; fi
  if [ "$batch" = d660zq ]; then MATCHER=$L/lifepacks/promise-followup; fi
  if [ "$batch" = d660zu ]; then MATCHER=$M/lifepacks/promise-followup; fi
  if [ "$batch" = d660zw ]; then MATCHER=$N/lifepacks/promise-followup; fi
  if [ "$batch" = d660zza ]; then MATCHER=$O/lifepacks/promise-followup; fi
  if [ "$batch" = d660zzb ] || [ "$batch" = d660zzc ]; then MATCHER=$Q/lifepacks/promise-followup; fi
  if [ "$batch" = v660d ] || [ "$batch" = v660e ]; then MATCHER=$V/lifepacks/promise-followup; fi
  if [ "$batch" = d660zzn ] || [ "$batch" = d660zzo ]; then MATCHER=$P; fi
  node "$MATCHER/authoring/replay-language.cjs" "$A" "$D/plain" "$D/hinted" | cmp - "$E/language/$batch-replay.json"
done
```
