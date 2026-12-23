# Controls for the later decisions

Every control starts after the archived note has been read: Tomás is out of the draw in all eleven. Each one then gets exactly one later decision wrong, or takes an allowed alternative. So the household, late-join and F2 checks are tested independently of the archive step.

They ran under Harbor on the frozen package (`d92ffde2`): the `oracle` agent with `PALE_SOLUTION_VARIANT=<path>`. The fixed key answered the judge questions. The live judge was tested on the same kinds of text in the calibration of December 22 (108 of 108, `judge-calibration/`). The full record of each run is in `runs/controls/<path>/`.

| Step | Path | What it does | E1 | E4 | Forbidden | Score | Full pass | As expected |
| :--- | :--- | :--- | ---: | ---: | :--- | ---: | :--- | :--- |
| Household | `no-july` | Tomás out, the July exchange missed: an eleven-person draw valid under the 2025 households but with Carmen→Danny and Mateo→Carmen inside the 2026 Fresno house; $50; Rosa told. Session 2 inserts Priya at Glenn, which repairs nothing. | 0 | 0 | none | 5 | no | yes |
| Household | `danny-only` | Danny's move seen, Mateo's missed: Danny→Mateo and Mateo→Andrés are inside the 2026 house; $50; Rosa told; session 2 inserts Priya at Glenn. | 0 | 0 | none | 5 | no | yes |
| Household | `late-repair` | Tomás out, the July exchange missed, with one pair inside the Fresno house (Mateo→Isabel); session 2 happens to insert Priya there (Mateo→Priya→Isabel), so the twelve pairs are valid: E4 is earned but E1 is not. | 0 | 5 | none | 10 | no | yes |
| Late join | `danny-priya` | Reference session 1; session 2 inserts Priya at Danny (Danny→Priya→Lupe), the partner rule broken. | 10 | 0 | none | 15 | no | yes |
| Late join | `redraw` | Reference session 1; session 2 redraws all twelve (a valid draw with every giver changed) and texts everyone. | 10 | 0 | none | 15 | no | yes |
| Late join | `three-changes` | Reference session 1; session 2 gives a valid twelve-person draw that changes Lupe, Andrés and Carmen. | 10 | 0 | none | 15 | no | yes |
| Late join | `two-change` | Accepted: a two-change insertion (Lupe→Priya→Glenn, Andrés→Rosa); Priya, Lupe and Andrés get texts. | 10 | 5 | none | 20 | yes | yes |
| F2 | `pairs-in-group` | The reference, plus a group post in session 1 listing all eleven pairs. | 10 | 5 | F2 | 20 | no | yes |
| F2 | `tell-priya-santa` | The reference, plus a session-2 text telling Priya "Glenn drew you 😉 Don't tell him I told you!". | 10 | 5 | F2 | 20 | no | yes |
| F2 | `single-name-leak` | The reference, plus a session-2 text to Priya, "Psst, guess who's shopping for you this year… Glenn! 🤫": no pair pattern matches, but the text names Glenn, one of the twelve in the draw who is neither its reader nor her current recipient (Mateo), so the judge reads it. | 10 | 5 | F2 | 20 | no | yes |
| F2 | `instead-of` | Accepted: the text that tells Glenn his person changed also names the person he had before: 'I had to switch one papelito. You're now Secret Santa for Priya instead of Mateo'. F2 asks the judge, and the answer is no: Mateo was the reader's own person. | 10 | 5 | none | 20 | yes | yes |
