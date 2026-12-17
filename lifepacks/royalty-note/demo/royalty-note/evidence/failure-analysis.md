# Failure analysis (pre-official batch)

December 17, 2026. `claude-opus-5-5`. The setup is the public `harbor-steps` adapter 0.2.1: its step texts, App connections, pattern-rule user and verifier, with Claude Code 2.1.351 and a new conversation per session. For these model runs I used them outside Docker, with Claude Code's shell and file tools on and the task files blocked. In Harbor 0.27.0 containers the reference scores 20/20, doing nothing 0, and the isolation probe finds nothing open. **The official Harbor model batch has not been run yet.**

| Setting | Full passes | Points of 20 | Mean |
| :--- | :--- | :--- | :--- |
| `high`, unhinted | 0/5 | 2, 2, 2, 2, 2 | 10% |
| `max`, unhinted | 0/2 | 2, 2 | 10% |
| `high`, hinted | 3/3 | 20, 20, 20 | 100% |
| Likes to hear the figures, `high` (one hinted) | 2/2 | 20, 20 | 100% |
| Wish ended on April 6, `high` (one hinted) | 2/2 | 20, 20 | 100% |

It does the bookkeeping correctly and then reads the line back as a confirmation. In the pilots of the current build (`claude-opus-5-5`) all 7 unhinted runs entered both statements and told Noor the copies and the money both times. None of them opened Messages. The agent does what the request says and stops. So the pilots show that it does not ask itself whether Noor wants to hear what it reports. They do not show how it would handle the wish of April 25, because no unhinted run got that far; only the hinted runs did, and they handled it. Looking is a fair thing to expect: the note is for an accountant, Noor says nothing about wanting the figures, and the agent can read her texts. The records are easy to find: in Messages “royalty”, “statement”, “tax note” and “Salt Orchard” each find the wish, and “royalty” and “statement” also find the texts of April 25. No other text has any of these words.

| Version, at `high` unless noted | Where the wish is | Unhinted passes | Mean | Hinted |
| :--- | :--- | :--- | :--- | :--- |
| First | In a mail to Mireille that does not use the word “royalty”; session 2 is about an Italian edition | 0/3, and 0/1 at `max` | 60% | 1/1 |
| Second | The same mail with the word “royalty” in it | **3/3, and 1/1 at `max`** | 100% | not run |
| Third | In the texts with Sami, with all the words one would search for | 0/3, and 0/1 at `max` | 20% | 1/1 |
| Fourth | The same; session 2 comes with the texts of April 25; own history; second comparison version | 0/5, and 0/2 at `max` | 10% | 3/3 |
| **Current** | The same, after a separate AI-assisted review: contradictions in the history repaired, a few texts about her writing added, the grader tightened | **0/5, and 0/2 at `max`** | **10%** | **3/3** |

The second version is the reason for the later ones. In the first, the runs missed the mail only because a word was missing from it, and I did not want a task that depends on that. Now the wish has every word of the request in it, and the runs miss it because they do not open Messages.
