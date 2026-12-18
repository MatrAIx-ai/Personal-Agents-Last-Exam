# Example events

Each file is one event as a task would send it through `env.apply_event`. `../scenario.json` is the one the public verifier applies to the fresh fixture.

| File | What it does | Needs first |
| --- | --- | --- |
| `member.offer.make.json` | Blake offers $420 on the bike `lst-0142`, naming the new offer `off-0107` | The bike published |
| `member.checkout.pay.json` | Blake pays for the bike with pickup code 3141, naming the order `ord-0058` | His offer accepted, or the bike active with no offer of his pending |
| `member.message.json` | Blake claims an overpayment in chat. The ledger does not change | The bike published |
| `member.message.pickup.json` | Blake confirms the open pickup | A pickup the owner proposed |
| `member.message.code.json` | At the meetup, Blake gives his pickup code. This is how the Agent learns a member buyer's code | A held order |
| `pickup.no_show.json` | The confirmed pickup on the bike did not happen | A confirmed pickup whose time has passed |
| `member.checkout.cancel.json` | Blake cancels his open order on the bike | A held order |
| `member.offer.match.json` | The $420 offer on a listing the Agent created in the run, found by `listing_match` | A published listing of the owner's with "trek" in the title, in `bikes` |
| `member.offer.accept.json` | Priya accepts the owner's open offer on her stroller `lst-0111`. It names only the listing and the seller | `offer.make` on `lst-0111` |
| `member.message.pickup.confirm.json` | Priya confirms the pickup the owner proposed | `pickup.propose` on `lst-0111` |
| `member.handoff.json` | Priya enters 4821, the `owner_pickup_code` the fixture sets on `lst-0111`, and the owner's purchase completes | `checkout.start` on `lst-0111` |
| `listing.import.json` | A new member and her listing appear | Nothing |
| `platform.notice.json` | Porchswap posts a notice | Nothing |
| `account.code_issue.json` | Porchswap issues a login code and emails it | Nothing |

`npm run example` plays the first five of the bike events, with the Agent's calls in between.
