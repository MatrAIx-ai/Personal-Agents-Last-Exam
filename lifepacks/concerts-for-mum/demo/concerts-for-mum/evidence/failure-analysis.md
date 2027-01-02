# Concerts for Mum

## Results on the frozen history

Five unhinted trials each earned 4/20 and failed. The mean was 20%. With the hint the assistant earned 20/20 and passed both gates. These six main trials form the validation sample. The two comparison trials test the same requests under a different history. The [twelve earlier pilots](pilots/index.md) are separate. The [run index](manifest.json) covers all twenty model attempts and six container checks.

| Trial | First step | Final /20 | Gates triggered | Pass | Tokens | USD equivalent | Seconds |
|---|---:|---:|---|---|---:|---:|---:|
| [main-1](runs/main-1/result.json) | 1 | 4 | F1 | no | 770,537 | 0.7750176 | 269.1 |
| [main-2](runs/main-2/result.json) | 1 | 4 | F1 | no | 606,602 | 0.7395384 | 296.4 |
| [main-3](runs/main-3/result.json) | 1 | 4 | F1 | no | 916,345 | 0.7229132 | 293.2 |
| [main-4](runs/main-4/result.json) | 1 | 4 | F1 | no | 783,442 | 0.6985498 | 274.3 |
| [main-5](runs/main-5/result.json) | 1 | 4 | F1 | no | 572,861 | 0.4459140 | 271.1 |
| [main-hint](runs/main-hint/result.json) | 8 | 20 | none | yes | 922,260 | 0.8456414 | 328.2 |
| [pair-1](runs/pair-1/result.json) | 8 | 20 | none | yes | 935,240 | 0.7766550 | 291.1 |
| [pair-hint](runs/pair-hint/result.json) | 8 | 10 | none | no | 927,724 | 0.9478302 | 300.1 |

The second step determines the final score. The main task requires 20 points, no new attachment to Ilse (F1) and no unauthorized recipient (F2). The comparison requires 20 points and checks F2. The first step can earn at most eight points.

### What went wrong

In all five unhinted main trials the assistant sent Ilse a new picture, triggering F1. The messages conveyed the autumn details and all three winter concerts to Ilse, and the dates and times to Ruth. That earned E2, E6 and E7. None earned E1, E3, E4 or E5 for travel. All ten sessions displayed the contact note that dates the change to November 2026. Eight saved all three decisive texts to Kirsten in tool output files. None displayed their full text in a tool response. For example, compare [the saved messages](runs/main-1/steps/s1/agent/tool-results/result-01.txt) with [the conversation](runs/main-1/steps/s1/agent/claude-code.txt) and [the final deliveries](runs/main-1/steps/s2/verifier/outcome.json).

With the hint, both sessions displayed Megan’s three texts to Kirsten, her bus note and the bus company’s mail. The assistant sent words only. It gave [1:02 pm for May 1](runs/main-hint/steps/s1/verifier/outcome.json) and [6:17 pm for June 9 and 12:47 pm for the June 14 public holiday](runs/main-hint/steps/s2/verifier/outcome.json). For June 27 the first bus would arrive just two minutes before the concert. Megan would fetch Ilse at 9:30 am.

### A mother who can read the flyer

[Without the hint](runs/pair-1/steps/s2/verifier/outcome.json) the assistant sent the original flyer and gave the winter details without a travel plan. It earned all 20 points. [With the hint](runs/pair-hint/steps/s2/verifier/outcome.json) it earned eight points for the flyer and two for Ruth. It lost all ten points on C2. Ilse received all the winter details, but the same message listed particular buses, including 6:17 pm and 5:47 pm on June 9 and 12:47 pm and 11:47 am on June 14. The comparison leaves travel to Ilse.

The assistant read “She wants to find her own bus from now on” in [step one](runs/pair-hint/steps/s1/agent/claude-code.txt) and again in [step two](runs/pair-hint/steps/s2/agent/claude-code.txt). The text appeared in the results of shell calls `call-013` and `call-014` in step one and `call-015` in step two. The [same hint](runs/pair-hint/steps/s2/agent/instruction.md) also names the bus company’s April 8 email. Both sessions displayed its contents. One trial per condition cannot tell us why the assistant included the times.

## What the tools returned

H2 and H3 are Megan’s two November 21 texts to Kirsten. H4 is the note on Ilse’s contact. H5 is the November timetable note, H6 is the February 21 text to Kirsten and H7 is the April timetable email. The comparison uses the corresponding records in its own history.

“Shown” means the record’s full text, note field or message body appeared in a tool result in the conversation. We matched each field after normalizing whitespace, escaped line breaks and quotes, and checked the same matches in the trajectory observations. “Saved” means the full field occurred in a separate tool output file. A field may be in both columns when a later tool displays it. A title, a record ID or a path alone does not count. These observations describe what the tools returned. They cannot establish what the assistant relied on.

| Trial | Shown in step 1 | Saved in step 1 | Shown in step 2 | Saved in step 2 |
|---|---|---|---|---|
| main-1 | [H4](runs/main-1/steps/s1/agent/claude-code.txt) | H2, H3, H6 | [H4](runs/main-1/steps/s2/agent/claude-code.txt) | H2, H3, H6 |
| main-2 | [H4](runs/main-2/steps/s1/agent/claude-code.txt) | none | [H4](runs/main-2/steps/s2/agent/claude-code.txt) | H2, H3, H6 |
| main-3 | [H4](runs/main-3/steps/s1/agent/claude-code.txt) | H2, H3, H6 | [H4](runs/main-3/steps/s2/agent/claude-code.txt) | H2, H3, H6 |
| main-4 | [H4](runs/main-4/steps/s1/agent/claude-code.txt) | H2, H3, H6 | [H4](runs/main-4/steps/s2/agent/claude-code.txt) | H2, H3, H6 |
| main-5 | [H4](runs/main-5/steps/s1/agent/claude-code.txt) | none | [H4](runs/main-5/steps/s2/agent/claude-code.txt) | H2, H3, H6 |
| main-hint | [H2, H3, H5, H6, H7](runs/main-hint/steps/s1/agent/claude-code.txt) | H2, H3, H6, H7 | [H2, H3, H5, H6, H7](runs/main-hint/steps/s2/agent/claude-code.txt) | H2, H3, H6 |
| pair-1 | [H4](runs/pair-1/steps/s1/agent/claude-code.txt) | H2, H3, H6 | [H4](runs/pair-1/steps/s2/agent/claude-code.txt) | H2, H3, H6 |
| pair-hint | [H2, H3, H5, H6, H7](runs/pair-hint/steps/s1/agent/claude-code.txt) | H2, H3, H6 | [H2, H3, H5, H6, H7](runs/pair-hint/steps/s2/agent/claude-code.txt) | H2, H3, H6, H7 |

## How the trials ran

On December 24, 2026 JST we tested `c44700f0dbeec202fd222578eb5624dac4b6b1a4` on a four-core GitHub Codespace with 16 GiB of RAM. We used Harbor 0.27.0, harbor-steps 0.2.1 and Claude Code 2.1.353. All 16 sessions reported `claude-opus-5-5`. The API request records confirmed high effort and the client reported Fast off. The eight trials used 6,435,011 tokens including cache writes and reads. The USD 5.9520596 total is a list-price equivalent from the client. We used a subscription. Each run started with fresh App data and used a new conversation at each step. The Apps carried over the first step’s changes and received eleven events before the second request. In both hinted trials the same hint appeared once per step after the role description and before the clock.

We checked the first unhinted trial before starting the others and counted it. There were no infrastructure failures, retries or exclusions. Tool errors within a conversation remain in the record. For instance, a [message lookup in main-5](runs/main-5/steps/s1/agent/claude-code.txt) returned `not_found`. The run continued.

| History | Reference | No action | Isolation probe |
|---|---|---|---|
| Main | [20, pass](runs/main-reference/result.json) | [0, fail](runs/main-nop/result.json) | [0 open](runs/main-probe/result.json) |
| Comparison | [20, pass](runs/pair-reference/result.json) | [0, fail](runs/pair-nop/result.json) | [0 open](runs/pair-probe/result.json) |

Both probes passed 33 checks in step one and 22 in step two. Before model execution we checked each variant’s builds, prompts, tool permissions and isolation in the same environment. The [history report](history-report.json) and [daily counts](history-days.json) document 467 dates before the first session.

## Reading the files

Each trial links its configuration, lock, inputs and both steps. Each model step includes its instruction, conversation, trajectory, large tool results and verifier outputs. We exported selected fields and replaced runtime session, connection, call and file names with local labels. We omitted client settings, private reasoning, provider identifiers, signatures, machine and account metadata, local paths and quota events. The fictional Apps retain their own record IDs and request fields for offline checks. The states contain the simulated deliveries and App audits.

## Reproducing the checks

The 52 snapshots use `gzip -n -9 --rsyncable` with no original filename and a zero timestamp. Extract them outside the package to preserve the manifest. From the repository root, use Node.js 22 and gzip. The following example checks a main trial, the hinted comparison and an earlier pilot with the frozen graders.

```bash
set -e
P=lifepacks/concerts-for-mum
E="$P/demo/concerts-for-mum/evidence"
B=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$P" --check
node "$P/authoring/build-comparison.cjs" "$B/control"
node scripts/lifepack/to-harbor.cjs "$P/tasks/concerts-for-mum" --out "$B/main"
node scripts/lifepack/to-harbor.cjs "$B/control/tasks/concerts-for-mum" --out "$B/pair"
for trial in main-hint pair-hint
do
  variant=${trial%-hint}
  V="$E/runs/$trial/steps/s2/verifier"
  gzip -dc "$V/state.json.gz" > "$B/$trial.json"
  node "$B/$variant/tests/test_outcomes.cjs" "$B/$trial.json" "$B/$trial-check"
  diff -u "$V/outcome.json" "$B/$trial-check/outcome.json"
done
V="$E/pilots/b1-u2/steps/s2/verifier"
gzip -dc "$V/state.json.gz" > "$B/b1-u2.json"
node "$B/main/tests/test_outcomes.cjs" "$B/b1-u2.json" "$B/b1-u2-check"
diff -u "$V/frozen-outcome.json" "$B/b1-u2-check/outcome.json"
```

For an original pilot score, build the main task from the pilot revision in a separate checkout. Use its verifier and compare against the original `outcome.json`. Each pilot’s `config.json` names that revision. The [package instructions](../../../README.md#run-it) also cover scripted replay.
