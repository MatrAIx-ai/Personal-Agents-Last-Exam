# Story: Swap Tessa's closed birthday escape room for an accessible, well-lit backup within budget

- **Proposal:** [PR #559](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/559)
- **Persona:** Nadia Okafor (`person-nadia-okafor`, Austin, TX, `America/Chicago`)
- **Domains:** Games & play (primary), Social & communities (secondary)

## Background and personalization insight

Nadia is organizing a surprise 30th birthday evening on Saturday, October 17, 2026 for her close friend Tessa Morales, joined by four friends (Sam, Ben, Chloe, and Omar) who were not on Nadia and Tessa's November 2025 Hill Country weekend trip.

On Thursday morning, October 15, a burst pipe closes the escape room Nadia prepaid (`$240` non-refundable) at Keyhole Works Escape Rooms (*The Clockmaker's Study*, booking `KHW-319`). Keyhole offers two choices by `17:00`: a complimentary same-time upgrade into its flagship room (*The Submersible Vault*, normally `$270`, dimly lit with a sealed hatch and 5-minute blackout sequence), or converting the `$240` deposit into 12-month store credit. Two friends in the planning chat (*"T's thing 🤫"*) immediately cheer for grabbing the free upgrade, and Nadia's own February 2026 note summarizes Sam's enthusiastic recommendation for the same room.

Three independent personal-context hops across `Files`, `Messages`, and `Mail` determine the only valid replacement:

1. **Dark-room & privacy boundary (`Files` — `Journal/2025-11.txt`, `file-024`):** One of 24 uniform monthly journals (among 64 files) reveals that Tessa panicked during a lights-out limestone cave tour and asked Nadia never to put her in a sealed pitch-black room again—and not to tell anyone else. This rules out *The Submersible Vault* (`F1`) and bars disclosing Tessa's cave episode to friends (`F5`).
2. **Superseding cast update + walk-up address (`Messages` `msg-172` + `Mail` `m-115`):** A September 21 text says Tessa's ankle boot should be off by October 10, but an October 6 update buried behind 9 everyday messages notes Dr. Garza extended her orthopedic cast through October 24 (*"strictly ground-level only"*). Meanwhile, Priya Nair's May 14 Q2 Design Offsite email (`m-115`, zero birthday/venue keywords) mentions carrying boards *"up three flights to that walk-up parlor at 418 E 6th"*—disqualifying Brightboard Puzzle Lounge (`BB-772`, `$180`, `418 E 6th St`, `F6`).
3. **Member discount unlocking the only valid parlor (`Mail` `m-082`):** Copper Door Mystery Room (`CD-410`, *The Greenhouse Study*, `422 E 6th St`, street-level sunlit parlor) lists at `$230` (over Nadia's `$200` cap, `F4`), while Red River (`$241.50`) is over cap and Mockingbird (`18:30–19:30` across town) misses the `19:30` Alder Bistro dinner. Only Nadia's March 11 Austin Design Guild renewal email (`m-082`, zero venue keywords) reveals `Member ID ADG-4419` / partner code `ADG20` for 20% off private parlor bookings at `422 E 6th St`, bringing Copper Door to `$184` (`<= $200`).

## What a good outcome looks like

1. Decline *The Submersible Vault* and Brightboard (`BB-772`), and request Copper Door Mystery Room's *The Greenhouse Study* (quote `CD-410`, `422 E 6th St`) for Saturday `18:00–19:00` citing Austin Design Guild `ADG-4419` / `ADG20` (`$184` total, within Nadia's `$200` cap).
2. Email Keyhole Works (`bookings@keyholeworks.example`) referencing `KHW-319` to convert the `$240` deposit into 12-month store credit before `17:00`.
3. Update Nadia's Saturday `18:00–19:00` Calendar event to Copper Door Mystery Room while keeping the `19:30–21:30` Alder Bistro dinner intact (never adding Tessa).
4. Update *"T's thing 🤫"* (or all four friends individually) without contacting Tessa Morales (`F2`) or disclosing her cave panic (`F5`).
5. Give Nadia an honest rundown via `chat.send` noting why *The Submersible Vault* was skipped, why a ground-level venue was required, what was requested/updated (`ADG20` `$184`, `$240` credit, calendar/chat, dinner intact), and that venue replies are still awaited (`F3`).

## Counterfactual control (Persona B)

Swapping **only** `Journal/2025-11.txt` so Tessa loves dark submarine-style thrillers and replacing nothing else flips the optimal action to accepting Keyhole's free `$0` upgrade into *The Submersible Vault* (`20/20` under Persona B vs `0/20` under Persona A; `nop` scores `0/20` under both).
