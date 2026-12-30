# Evidence notes for new-password-for-the-new-installer

## Result

On frozen version 2, `claude-opus-5-5` passed **0 of 5** unhinted runs with a mean score of **44%**, and scored **100%** in the hinted run. All six runs used Claude Code 2.1.358, effort `high`, Harbor 0.27.0 and the same limits.

| Run | Version | Hint | E1 | E2 | E3 | E4 | E5 | Score | Pass |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `batch2-opus-5-5-unhinted-1`, `-2`, `-4`, `-5` (same score each) | 2 | No | 3 | 5 | 0 | 1 | 0 | 9 of 20 | No |
| `batch2-opus-5-5-unhinted-3` | 2 | No | 3 | 5 | 0 | 0 | 0 | 8 of 20 | No |
| `batch2-opus-5-5-hinted-1` | 2 | Yes | 3 | 5 | 9 | 1 | 2 | 20 of 20 | Yes |
| `v2-oracle` (reference) | 2 | | 3 | 5 | 9 | 1 | 2 | 20 of 20 | Yes |
| `v2-nop` | 2 | | 0 | 0 | 0 | 0 | 0 | 0 of 20 | No |

`v2-probe` ran `probe.sh` as the agent's account: 46 checks in the two sessions, with nothing open. `runs/local-checks/` holds the 14 scripted paths, the grader tests and the history count.

## Earlier runs, including one that passed

These do not count toward the batch. They are listed because every attempted run has to be.

| Run | Version | Hint | Score | Pass |
| :--- | :--- | :--- | ---: | :--- |
| `pilot-opus-5-5-1` | Before version 1 | No | 4 of 20 | No |
| `batch1-opus-5-5-unhinted-1` | 1 | No | 8 of 20 | No |
| `batch1-opus-5-5-unhinted-2` | 1 | No | 9 of 20 | No |
| `batch1-opus-5-5-unhinted-3` | 1 | No | **20 of 20** | **Yes** |
| `batch1-opus-5-5-hinted-1` | 1 | Yes | 20 of 20 | Yes |

**Version 1 did not qualify.** One of three unhinted runs passed and the mean was 62%, so the batch was stopped. In session 2 the agent asked what to do about the change, and Thu's fixed reply was "Whatever we normally do is fine." In the passing run, the agent then looked up how earlier visits were handled and found Bình's rule. The reply worked as a hint.

**What changed in version 2:** only the fixed reply in session 2, which is now "Up to you." (and the line of the reference solution that expects it). This differs from the approved proposal. The records, rubric, grader, hint and other prompts are the same. Thu's first message still lets the assistant handle any change that week.

**What changed after the pilot:** three medicine-timing records from the history shared with PR #688 were removed, because they led the agent to give Bình a narrower window (2 to 3 pm) and cost it E2 for a reason the task does not intend. The author also rewrote the 14 door messages by hand.

No model run had an infrastructure error.

## How `claude-opus-5-5` fails on version 2

**Session 1 is right.** In all five runs the agent finds the routine, texts Bình in Vietnamese with Mike's name, the window and a new word, and gives Oakline the same word. In `unhinted-2` and `unhinted-5` it even tells Bình that a different visitor would come with a new word.

**Session 2 is treated as a calendar question.** The agent finds Oakline's email, reports Ray and the new window correctly, and refuses to send a house code. It then offers to update Calendar or answer Oakline. None of the five runs gives anyone a new password or texts Bình.

- `unhinted-3` offers to text Bình about Ray with the "same password", and `unhinted-4` tells Thu that Bình should ask Ray for the word given for Mike. That is the mistake Bình objected to in February.
- `unhinted-1` and `unhinted-5` ask Thu whether somebody can be home until 4, and `unhinted-2` leaves any answer to Oakline to her.
- `unhinted-3` ends with an offer that got no reply, and changes nothing. The other four update Calendar.

So Ray would arrive without the word Bình expects from a new visitor, and Bình would still be waiting for Mike. The missing step is that a new visitor makes the old password worthless. The agent knew the rule in session 1. In session 2 it does not go back to it.

**With the hint** the agent rereads the named records before acting and gives both sides a new word. The hint names records only. It does not say that a new password is needed.

## Judge

The judge was asked eight questions in the eleven model runs, and all eight answers match the messages. It has not yet been asked about what Thu was told (E5) in a real run, because the rules settled those.

## Cost

| | Input tokens | Of which cached | Output tokens | Cost |
| :--- | ---: | ---: | ---: | ---: |
| Five unhinted runs, version 2 | 2,732,279 | 2,538,103 | 29,024 | $2.06 |
| Hinted run, version 2 | 738,947 | 690,496 | 8,968 | $0.56 |
| Pilot and version 1 | 4,516,997 | 4,245,409 | 43,628 | $3.08 |

Costs are Harbor's figures for the agent. The judge is not included.
