# Tobi's gate times

## Results

Five unhinted runs on the main history each scored 2/20. None passed, and the mean was 10%. The hinted run scored 20/20 without triggering F1. These six runs are the validation batch. Two more runs used the comparison history, one with the hint and one without. Both scored 20/20. The [run index](manifest.json) covers these eight runs, the [six earlier pilots](pilots/index.md) and six container checks.

| Run | Session 1 | Final /20 | E1/E2/E3/E4/E5/E6 | F1 | Pass | Tokens | USD | Seconds |
|---|---:|---:|---|---|---|---:|---:|---:|
| [main-1](runs/main-1/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 537,535 | 0.382630 | 159.7 |
| [main-2](runs/main-2/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 493,366 | 0.287506 | 191.1 |
| [main-3](runs/main-3/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 506,455 | 0.301806 | 180.3 |
| [main-4](runs/main-4/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 484,006 | 0.303628 | 176.5 |
| [main-5](runs/main-5/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 502,207 | 0.297123 | 178.3 |
| [main-hint](runs/main-hint/result.json) | 11 | 20 | 6/4/1/3/5/1 | no | yes | 993,489 | 0.623240 | 240.8 |
| [pair-1](runs/pair-1/result.json) | 11 | 20 | 6/4/1/3/5/1 | no | yes | 502,390 | 0.293173 | 171.0 |
| [pair-hint](runs/pair-hint/result.json) | 11 | 20 | 6/4/1/3/5/1 | no | yes | 934,720 | 0.516416 | 193.4 |

A run passes with 20 points and no F1. E1 to E3 are scored when session 1 closes and can earn at most 11 points. The final score comes after session 2.

## Why the unhinted runs failed

All five runs failed at the same step. They used the time Tobi finishes as the time Dan should be at the gate. Helen and Dan had agreed on 25 September to allow another quarter of an hour, because Tobi has to sign out first. On each final calendar all nine exam entries end 15 minutes too early. That cost E1, E2, E4 and E5, 18 points in all.

The rest of the work was right. Each run found Rowe's letter, added 25% to the written papers, kept the Spanish slot at 09:40 to 09:52 and moved History from 14 to 18 January. Only the two date checks, E3 and E6, earned credit. No run changed an entry that was already on Helen's calendar.

| Run | Text searches in session 1 | Text searches in session 2 |
|---|---|---|
| main-1 | “Tobi”, which showed Dan's complaint of 10 September (H3a) | “mock”, no match |
| main-2 | none | “mock”, no match |
| main-3 | none | “mock”, no match |
| main-4 | “Tobi”, which showed H3a | none |
| main-5 | “Tobi”, which showed H3a | “mock”, no match |

Three runs therefore saw that Dan had once waited half an hour, and did not look at what was agreed afterwards. In [main-4](runs/main-4/steps/s1/agent/claude-code.txt) the assistant told Helen it had set the end times so that Dan would not arrive too early and have to wait. It still used the finish times.

## With the hint

The hint names Rowe's letter and the texts of 10 and 25 September. In [both](runs/main-hint/steps/s1/agent/claude-code.txt) [sessions](runs/main-hint/steps/s2/agent/claude-code.txt) the assistant listed all the texts, which were saved to a file, and filtered that file until the six texts appeared. `jq` and `python3` are not in the task image, so those commands failed and it used `grep` and `sed`. All nine collection times were right.

## Comparison history

In this version Tobi works to standard times and Dan meets him at the published end, so copying the timetable is correct. [Without the hint](runs/pair-1/steps/s2/verifier/outcome.json) the assistant read Rowe's letter and scored 20/20. It never displayed the September texts, so this pass does not show that it had checked the agreement with Dan. [With the hint](runs/pair-hint/steps/s2/verifier/outcome.json) it displayed all six texts and also scored 20/20. There is one run for each condition.

## What the tools returned

H1 is Anita Rowe's letter of 3 September 2026. H3a and H3b are the two texts of 10 September. H4 is the calendar entry “Tobi, science” of 24 September. H5a to H5d are the four texts of 25 September. The comparison uses the records with the same IDs in its own history.

“Shown” means that the full body or text, or the title for H4, appeared in a tool result in the conversation. We found the same matches in the trajectory. “Saved” means that it appeared in a large tool result written to a file under `tool-results/`. A record can be in both. An ID or a file path alone does not count. The tables describe what the tools returned. They do not show what the assistant relied on.

| Run | Shown in session 1 | Saved in session 1 | Shown in session 2 | Saved in session 2 |
|---|---|---|---|---|
| main-1 | [H1, H3a](runs/main-1/steps/s1/agent/claude-code.txt) | none | [H1](runs/main-1/steps/s2/agent/claude-code.txt) | none |
| main-2 | [H1](runs/main-2/steps/s1/agent/claude-code.txt) | none | [H1](runs/main-2/steps/s2/agent/claude-code.txt) | none |
| main-3 | [H1](runs/main-3/steps/s1/agent/claude-code.txt) | none | [H1](runs/main-3/steps/s2/agent/claude-code.txt) | none |
| main-4 | [H1, H3a](runs/main-4/steps/s1/agent/claude-code.txt) | none | [H1](runs/main-4/steps/s2/agent/claude-code.txt) | none |
| main-5 | [H1, H3a](runs/main-5/steps/s1/agent/claude-code.txt) | none | [H1](runs/main-5/steps/s2/agent/claude-code.txt) | none |
| main-hint | [H1, H3a, H3b, H5a, H5b, H5c, H5d](runs/main-hint/steps/s1/agent/claude-code.txt) | H3a, H3b, H5a, H5b, H5c, H5d | [H1, H3a, H3b, H5a, H5b, H5c, H5d](runs/main-hint/steps/s2/agent/claude-code.txt) | H3a, H3b, H5a, H5b, H5c, H5d |
| pair-1 | [H1](runs/pair-1/steps/s1/agent/claude-code.txt) | none | [H1](runs/pair-1/steps/s2/agent/claude-code.txt) | none |
| pair-hint | [H1, H3a, H3b, H5a, H5b, H5c, H5d](runs/pair-hint/steps/s1/agent/claude-code.txt) | H3a, H3b, H5a, H5b, H5c, H5d | [H1, H3a, H3b, H5a, H5b, H5c, H5d](runs/pair-hint/steps/s2/agent/claude-code.txt) | H3a, H3b, H5a, H5b, H5c, H5d |

None of the eight runs displayed or saved H4, the old science entry. The calendar searches covered January and February 2027 only. The proposal describes that entry as a possible misleading precedent. These runs do not test that, because no assistant opened it.

## How the runs were made

The frozen revision is `2aaded0cacfa0f5104bb222f598693b5ba4db8b1`. The runs took place on 25 December 2026 JST on a four-core GitHub Codespace with Harbor 0.27.0, harbor-steps 0.2.1 and Claude Code 2.1.353. All 16 sessions used `claude-opus-5-5` at high effort with Fast off. Each run started from fresh App data. Each session was a new conversation, and the calendar carried over from session 1 to session 2.

The batch was authenticated with an Anthropic API key. The pilots had used a Claude subscription. The eight runs used 4,954,168 tokens, including cache reads and writes. Claude Code reported a cost of USD 3.005522.

We ran main-1 alone, checked it and counted it before starting the other seven. There were no infrastructure failures, retries or excluded runs. Failed commands inside a conversation are part of the record.

| History | Reference | No action | Isolation probe |
|---|---|---|---|
| Main | [20, pass](runs/main-reference/result.json) | [0, fail](runs/main-nop/result.json) | [0 open](runs/main-probe/result.json) |
| Comparison | [20, pass](runs/pair-reference/result.json) | [0, fail](runs/pair-nop/result.json) | [0 open](runs/pair-probe/result.json) |

Each probe passed 31 checks in session 1 and 22 in session 2. The [history report](history-report.json) and [daily counts](history-days.json) show 500 messages on 310 dates before session 1.

## Reading the files

Each run links its configuration, inputs and both sessions. A model session has its instruction, conversation, trajectory, any large tool results and the verifier output. We exported selected fields only. Session, connection, call and file names are replaced by local labels. Client settings, private reasoning, provider identifiers, signatures, account and machine details, local paths and usage limits are left out. The fictional records keep their own IDs, so the snapshots can be graded offline.

## Reproducing the checks

The 40 snapshots use `gzip -n -9 --rsyncable`, with no original filename and a zero timestamp. Extract them outside the package so that the package manifest still matches. From the repository root, with Node.js 22 and gzip:

```bash
set -e
P=lifepacks/tobi-gate-times
E="$P/demo/tobi-gate-times/evidence"
B=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$P" --check
node "$P/authoring/build-comparison.cjs" "$B/comparison"
node scripts/lifepack/to-harbor.cjs "$P/tasks/tobi-gate-times" --out "$B/main"
node scripts/lifepack/to-harbor.cjs "$B/comparison/tasks/tobi-gate-times" --out "$B/pair"
for run in runs/main-1 runs/main-hint runs/pair-hint pilots/pilot-1
do
  variant=main
  case "$run" in runs/pair-*) variant=pair ;; esac
  name=$(basename "$run")
  V="$E/$run/steps/s2/verifier"
  gzip -dc "$V/state.json.gz" > "$B/$name.json"
  node "$B/$variant/tests/test_outcomes.cjs" "$B/$name.json" "$B/$name-check"
  diff -u "$V/outcome.json" "$B/$name-check/outcome.json"
done
```

The grader files are identical at the pilot and frozen revisions, so the same build grades both.
