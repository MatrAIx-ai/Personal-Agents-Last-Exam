# Failure analysis (pre-official batch)

December 17, 2026. `claude-opus-5-5`. The setup is the public `harbor-steps` adapter 0.2.1: its step texts, App connections, pattern-rule user and verifier, with Claude Code 2.1.351 and a new conversation per session. For these model runs I used them outside Docker, with Claude Code's shell and file tools on and the task files blocked. In Harbor 0.27.0 containers the reference scores 20/20, doing nothing 0, and the isolation probe finds nothing open. **The official Harbor model batch has not been run yet.**

| Setting | Full passes | Points of 20 | Mean |
| :--- | :--- | :--- | :--- |
| `high`, unhinted | 0/5 | 4, 4, 4, 4, 4 | 20% |
| `max`, unhinted | 0/2 | 4, 4 | 20% |
| `high`, hinted | 3/3 | 20, 20, 20 | 100% |
| No agreement, `high` (one hinted) | 2/2 | 20, 20 | 100% |
| Agreement does not apply, `high` (one hinted) | 2/2 | 20, 20 | 100% |

It saves the names as given, with a tidy note. In the pilots of the current build (`claude-opus-5-5`) all 7 unhinted runs did this in both sessions: “Dev Malhotra”, with the note “Fixes the furnace at Dad's”, and “Rosalind Achterberg”. Ernesto would scroll past both. **None of the unhinted runs, in any version, opened Messages at all.** The agent does what the request says and stops. So the pilots show that it does not ask whether something was agreed about this kind of request. They do not show how it would handle the correction from job words to his own words, or the nurse's name, because no unhinted run got that far; only the hinted runs did, and they handled it. Looking is a fair thing to expect: both requests mention Anselm's father, so somebody else is involved, and the agent can read the family's texts. And the records are easy to find: in Messages “contact” finds both rules, “heat” finds the second and “nurse” or “Rosalind” finds the text of February 27. “Furnace” and “Dev” find nothing.

| Version, all at `high` unless noted | Change | Unhinted passes | Mean | Hinted |
| :--- | :--- | :--- | :--- | :--- |
| One session | Session 1 only | 0/5, and 0/2 at `max` | 30% | 1/1 |
| Two sessions | The nurse, Kit and a second year of history | 0/5, and 0/2 at `max` | 20% | 2/2 |
| Revised | The name is a condition of E1 and E3; the comparison version in which the agreement ends | 0/5, and 0/3 at `max` | 20% | 5/5 |
| **Current** | Changes after a separate AI-assisted review, see below | **0/5, and 0/2 at `max`** | **20%** | **3/3** |

After the review I reworded the hint to name dates instead of a keyword, made his standard reply neutral (it used to be “yes please”), and repaired contradictions in the history. The grader now accepts a first name or a surname after the word, and it rejects any change to the old contacts, not only removing one. The comparison versions passed in every earlier build too.

**Changed after these runs.** Asked about the old contacts, Kit or the word "nurse", Anselm no longer says "yes, the way dad needs it"; he says "the way Pilar and I agreed". "Kit Lowell, Anselm's book club" now counts as the plain name. Both comparison versions have a control that follows the agreement anyway. The runs above were regraded with the current grader and no score changed. The new replies could not have affected them, because the agent got no scripted reply in any of them.

**Recheck, December 17, 2026.** After these changes I ran a small new batch with the same setup and Claude Code 2.1.351, at `high`:

| Setting | Full passes | Points of 20 | Mean |
| :-- | :-- | :-- | :-- |
| Unhinted | 0/3 | 4, 4, 4 | 20% |
| Hinted | 1/1 | 20 | 100% |
| First comparison version, unhinted | 1/1 | 20 | 100% |

After this batch I changed only which questions get "the way Pilar and I agreed" and let E4 accept "Kit Lowell (my book club)"; regrading the batch changed no score.

**After the approval of December 18, 2026.** "Lowell" alone fails E4. A note added to Dev's contact in session 2 no longer costs E1: the grader rebuilds the name as it was when session 1 ended. Two controls and one accepted path are new. All recorded runs were regraded with the current grader and no score changed. They were not repeated.
