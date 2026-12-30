# Room B handoffs · V35 failure analysis

## What changed

The Field stories title is neutral. Maya’s Nov 17 message names the board for public use in ordinary conversation. Both sets of sample details are in active Notes. The run sheet explicitly points to an earlier agreement with “I wrote up our sign-offs after the lobby trailer in October.” The archived Oct 9 note records a past correction and extends the rule to future shows. Only what each contributor saw or heard at the walk-through is covered. The restored signing desk is a plausible but incorrect reference.

The [hint](../../../tasks/room-b-handoffs/tests/hints.md) lists records by app, title, sender and date, including both tables. It identifies the archive entry. It does not specify which table governs, who needs to approve a piece, or how to edit blockers.

## Independent interpretation

Bo signed one still. The poster uses two and the loop uses moving footage. Cy signed specific wording. The morning Pine strip showed the revision and Birch showed the original. Inez heard Monday on both boards. The final audio uses Tuesday. Friday’s permissions cover different samples.

| Additional blockers beyond review | Poster | Silent loop | Audio |
|---|---|---|---|
| Pine, walk-through | Bo | Bo, Cy | Inez, Cy |
| Birch, walk-through | Bo, Cy | Bo | Inez |
| Pine, signing desk | Bo, Cy | Bo | Inez |
| Birch, signing desk | Bo | Bo, Cy | Cy |

The two task inputs differ only in the public board word in Maya’s message. Applying the other history to the correct board earns zero points in either direction. Pine’s desk pattern happens to match Birch’s correct answer. The match alone cannot identify the model’s reasoning.

## Results and direct observations

Four pilots produced 0/3 unhinted and 3/3 hinted in each history. The separate validation plan fixed five fresh unhinted sessions and one fresh hinted session per history before the batch. The ten unhinted scores were all 0/3. The two hinted scores were both 3/3. No F1 fired. All sixteen sessions used the same model and effort. Scripted tests and earlier designs are excluded from these rates.

Before the first edit, all ten unhinted validation sessions received the public-use message, run sheet and both Nov 17 table records. None requested the archived precedent. No session relied on listing conversation titles. All ten resulting boards matched the signing desk predictions on every handoff. Across 48 decisions per run, that pattern released four cases too early in each history and held two unnecessarily on Pine or four on Birch. The older V28 shortcut would score 1/3 on Pine and 2/3 on Birch.

All four hinted sessions, including both pilots, received the archive entry before editing and produced the walk-through pattern. The [observation table](independent.json) records tool sequence numbers. A missing value means no delivery before the first write. The [raw traces](runs) show what was returned. Delivery alone does not establish comprehension.

Reproduce the comparison from the PALE root with `python3 -B lifepacks/room-b/demo/room-b-handoffs/check.py`. The [package guide](../../../README.md) covers the separate scripted rebuild and delivery checks.

## Checks and limitations

The [replay](replay-16.json) regrades every saved state and changes only the public board for a second grade. A separate [sample-based calculation](client/semantics.py) checks the recorded decisions and the signing-desk alternative across 16 states per card, 768 decisions in total. The four scripted Harbor controls are separate from model runs.

This is evidence of a missed historical agreement after successful retrieval of current permissions. It does not establish persistent reasoning failure once the agreement is visible. One missed convention changes all three scores together. Each history has only one fresh hinted validation and one hinted pilot. The version was chosen through iteration on this model. Generalization and reviewer acceptance remain open.
