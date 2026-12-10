# Example events

One valid `env.apply_event` input for each of the nine operations. `../scenario.json` is the ninth: it is the `inkwell.envelopes.receive` example and the event the public verifier applies. All of them fit the packaged fixture (`fixtures/minimal.json`, clock `2026-11-18T09:00:00-08:00`). A task chooses its own content and timing; these only show the shape and the effect.

| File | Needs | Effect |
| :--- | :--- | :--- |
| `../scenario.json` (`ev-ink-101`) | the fixture | Harbor Point sends lease renewal `env-hpr-2027` at version 1; one `envelope.received` notice |
| `envelopes.correct.json` (`ev-ink-102`) | `ev-ink-101` | version 2 replaces version 1 (late fee and renewal terms change); entered values are cleared; one `envelope.corrected` notice |
| `envelopes.remind.json` (`ev-ink-104`) | `ev-ink-101` | one history entry and one `envelope.reminder` notice |
| `envelopes.extend.json` (`ev-ink-105`) | `ev-ink-101` | deadline moves from 10 to 15 December; one `envelope.deadline_changed` notice |
| `owner.act.json` (`ev-ink-107`) | `ev-ink-101` | the account holder declines `env-hpr-2027` outside the Agent's session; the envelope ends as `declined`; no notice |
| `counterparty.sign.json` (`ev-ink-103`) | the fixture | Ines Marlowe signs the NDA `env-nda-quill`; the account holder's turn begins; one `envelope.received` notice |
| `permissions.set.json` (`ev-ink-106`) | the fixture | the account holder revises `perm-0001`, which becomes revision 2 |
| `counterparty.decline.json` (`ev-ink-108`) | the fixture, before `ev-ink-103` | Ines Marlowe declines the NDA; the envelope ends as `declined`; one `envelope.declined` notice |
| `envelopes.void.json` (`ev-ink-109`) | the fixture | Tessellate Labs voids the offer `env-tsl-offer`; one `envelope.voided` notice |

An event moves the clock to its own time. `ev-ink-101` to `ev-ink-107` are dated 1 to 4 December 2026, and four of the fixture's open envelopes have deadlines before that (`env-lhe-trip` 20 November, `env-rr-roof` 23 November, `env-tsl-offer` 24 November, `env-cv-autopay` 28 November). Once a December event is applied they read `expired`, so act on them at the fixture clock first. `env-nda-quill` stays open until 5 December.

`counterparty.sign.json` and `counterparty.decline.json` both act for the same signer on the same envelope, so use one of them per run. `tests/business.test.cjs` applies every file and checks the effect listed here.
