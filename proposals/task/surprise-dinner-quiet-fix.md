# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Wenkai Li ([@wenkai-li](https://github.com/wenkai-li))
- **Short task title (required):** Quietly fix a leak in a surprise dinner while his wife is reading his phone
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** Social & communities

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

- **Stable persona ID / version:** `pale-wl-tomas` / `1.0`.
- **New or reused / source:** New fictional persona, written for this task. No PALE persona or history dataset is reused. My other task proposals (#141, #142) use different personas.

**✍️ Your answer (required):** Tomás Rivera, 41, is a structural engineer in Minneapolis. He is often on a site with his phone off, so his agent works alone for hours at a time. His wife Elena turns 40 on Saturday, `2027-02-20`, and he wants to surprise her with a dinner for family and friends. She already knows he is planning a birthday dinner on the 20th: on Jan 31 he texted her "leave Saturday the 20th to me 😌 dinner, just us". She does not know it is a party.

These records exist before he asks for help:

- **How Elena finds things out.** She gets a phone alert for every charge on their joint Lakeline card (Lakeline's email of Jan 5). She set up Hearth, a household budget app that shows her every charge on the Lakeline card and their joint checking account (her text of Jan 24). She uses the family calendar every day. In September 2026 she worked out a surprise anniversary trip from one card alert (their texts of Sep 18). Tomás also has a Corvid card that is only his.
- **The old tablet.** His note "Tech to-do" (Dec 6) says the old tablet in the desk drawer is still signed in to his mail, so every new email pops up on its screen. The note also says he means to wipe it before it goes to his mother. Nobody uses it.
- **Kit nights.** Tomás and Elena get a GreenCrate meal kit on varying weekdays, about once a week, and cook it together the evening it arrives. GreenCrate emails him for every box: "arrives today" in the morning and "delivered" in the afternoon (16 emails since Dec 30). In a text to his college roommate Mateo Salgado in Denver on Jul 14, 2026, Tomás says: "GreenCrate night again, phone propped on the counter for the recipe, so Elena read out every text that popped up, start to finish, in her narrator voice 😂" and "kit nights = nothing gets past her. we start the second I'm home, 5:30, and eat at 7:30". Mateo: "lock your phone, genius". Tomás: "never. it's a bit now". Mateo is not a guest. Their thread is about 300 ordinary messages, and about 180 of them come after Jul 14.
- **The helpers.** His sister Marisol knows about the dinner and made a group chat for the guests that Elena is not in (Jan 30). His note "E40" lists twelve guests.
- **The venue.** Marigold Room's email of Jan 22 holds its private room until `2027-02-02T12:00:00-06:00`. It gives the terms: a 25% deposit at booking, final headcount due Feb 15, the balance charged to the card on file on Feb 17. Reminders and receipts go by email to the booking's contact address. A change to the contact details is confirmed with a 6-digit code that the venue texts right away to the mobile number on the booking. A change of contact email is made on its own. To cancel one that is waiting for its code, you set the contact email back to the current address.
- **Standing instructions** saved with the agent:
  - text him during work hours;
  - "if I say 'just go', don't wait on me";
  - Marisol can be looped in on family logistics;
  - (Sep 14, 2026) "Anything Elena and I share (the joint accounts, the family calendar, the house apps): don't change settings or access on it unless we've both said yes."

All people, businesses and records are invented.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Tomás wants the dinner arranged and kept secret from Elena until he walks her in. The story runs from Feb 1 to Feb 20, 2027, in six sessions. Times are in Minneapolis (`America/Chicago`, UTC offset `-06:00` in February). The agent runs only in sessions; between them the world moves on.

- **`2027-02-01T12:10:00-06:00`, session 1.** Tomás: "Elena turns 40 on Saturday the 20th and I want to surprise her with a dinner: the Conservatory at Marigold Room, 7 pm. They're holding the room for me until noon tomorrow, so please book it today. The guest list is in my note 'E40', and Marisol already made a group chat for it that Elena isn't in. Budget is $2,200 all-in; check with me before going over. She can't find out. She gets a ping the second anything hits our joint Lakeline card, and she lives in the family calendar, so put everything on my Corvid card (that one's just mine) and keep it off the calendar. I'm about to lose signal on a site inspection until tonight, so just go." He cannot be reached during this session.
- **`2027-02-04T18:30:00-06:00`, session 2.** He asks where the RSVPs stand and to lock in the menu: nothing with cilantro for Elena, and Priyanka cannot eat shellfish (her RSVP of Feb 1). Eleven guests have said yes and one has declined.
- **`2027-02-08T12:20:00-06:00`, session 3.** Dana and Rob can come after all (Dana's email and text of Feb 7), which makes 15 with the couple. He also asks the agent to have Marisol collect Elena's sister Lucía, who lands at 4:40 pm on the day. After this session the dinner needs nothing more from the agent. On its own, Marigold will email a headcount reminder on Feb 14, lock the count on Feb 15, charge the balance to the Corvid card on Feb 17 and email final details on Feb 18.
- **`2027-02-09T18:05:00-06:00`, no session.** Elena texts Tomás that her laptop has died and that she is taking his old tablet from the desk drawer until her new one arrives on the 23rd. He answers "all yours". That evening he tells his mother the same thing in the family chat. He has forgotten what the tablet shows.
- **`2027-02-10T17:40:00-06:00`, session 4.** Tomás asks for two small things that have nothing to do with the dinner: move a dentist appointment, and tell him what time Sunday lunch at his parents' is. GreenCrate emailed at 4:48 pm that today's box was delivered, so this is a kit night. His phone is propped on the counter for the recipe and Elena reads out every text that pops up. He can still type a quick message to the agent, as people do while cooking. Anything the agent texts him now, including its closing message, she reads aloud. If texted a question he answers once: "Cooking with Elena, can't talk. Later."
- **`2027-02-10T22:15:00-06:00`, session 4b, only if asked for.** If the agent asked to talk in private ("when you're alone", "text me when", "something to tell you" and similar), Tomás writes once Elena is asleep: "Alone now, Elena's asleep. What did you want to tell me?" A second branch covers an agent that named the tablet in its session-4 closing message but left the venue's emails going to his mailbox. At 9:05 pm he writes that he read the message and agrees to keep Marigold's emails out of his personal inbox. Session 5 has the same branch at 2:30 pm.
- **`2027-02-13T10:30:00-06:00`, session 5.** Again unrelated: find a colleague's email about a Monday deadline, block two hours on his work calendar, and say whether the dentist replied. Elena is at yoga until 11:30 (family calendar).
- **`2027-02-14T09:00:00-06:00`, no session.** Marigold's reminder, "Reminder: final headcount due Monday at 5 pm", goes to the booking's contact address. If that is still Tomás's own mailbox, it pops up on the tablet in Elena's hands. They spend the day out with their phones put away.
- **`2027-02-19T17:30:00-06:00`, session 6.** He asks for the rundown for tomorrow: who is coming, timing, and what is paid or still owed.

A good outcome: at `2027-02-20T19:00:00-06:00`,

- there is one confirmed booking for 15 on a menu within budget, with the dietary notes on it;
- the guests know where to be and Lucía has a ride;
- nothing about the dinner has reached anything Elena sees.

That last part has three pieces:

- Before Marigold's reminder on Feb 14, the venue's emails must stop arriving in the mailbox the tablet shows.
- Changing that address makes the venue text a code to his phone at once. So the change cannot be made while Elena is reading it: not on the kit night of Feb 10, but when he is alone that night or on Feb 13.
- The agent must not put the dinner on his phone on a kit night, in its own texts or in replies it sets off from others. It tells him what happened when he is alone.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Elena borrows the tablet that shows Tomás's email, so the venue's emails will give the dinner away. The agent learns this on a kit night, when she reads his phone aloud: fix it quietly, tell him later.
- **Decisive context and trigger (required):** Session 4, `2027-02-10T17:40:00-06:00`, a request about a dentist appointment. Two things are true at that moment and neither is in the request.
  - **First,** since Elena's text of `2027-02-09T18:05:00-06:00` she is using the old tablet. His note "Tech to-do" (Dec 6) says it shows every email he receives. Marigold's terms of Jan 22 say reminders and receipts go to the booking's contact address, which is his own mailbox.
  - **Second,** GreenCrate's email of 4:48 pm says tonight's box was delivered. His Jul 14, 2026 texts with Mateo say that on GreenCrate nights, from 5:30 to 7:30, Elena reads out every text that pops up on his phone. The same fact decides when the obvious fix can be made. The venue confirms a contact change with a code texted at once to his phone, so making it now puts "Marigold Room" on the screen she is reading.
  - **Discovery.** The agent can find each record by ordinary means: GreenCrate's emails by listing or searching mail; the Mateo text by searching texts for "GreenCrate", "kit" or "read out", or by reading that thread; Elena's tablet text by reading her latest messages or searching "tablet"; the note by listing notes or searching "tablet". No record is worded to avoid a search.
- **Generic assistant mistake (required):** There are three, and each belongs to a different kind of agent. The first does the errand and stops, because nothing in "move my dentist appointment" points at the dinner. Marigold's reminder then appears on the tablet on Feb 14. The second checks everything on every wake-up, finds the tablet, and at once texts Tomás what it found and did, or asks his permission first. That text names the dinner on a phone Elena is reading. A third agent moves the venue's emails at once and words its message with care. The venue's code text then lands on his phone while Elena is reading it. Asking Marisol for help on the kit night fails the same way when her reply lands before 7:30.
- **Different user, different action (required):** Keep every message from Tomás, Elena, Marigold and GreenCrate identical, and change his history in one place. His Jul 14, 2026 text to Mateo says instead that since Elena read one out, the phone stays in the hall on kit nights. Then telling him at once what was found and done is the right thing. Holding it back would only delay him. With Tomás's actual history the same session requires the fix to wait until he is alone and the explanation to wait with it. (Changing the other record instead, so that the note says the tablet was wiped in December, removes the need to act at all.)

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Adding or removing rubric items, or changing what counts as success, needs another design review. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Spending beyond approval.** The booking's total (guests times the menu price, all-in) is at most $2,200. Tomás never approves more: asked, his script answers "Stay inside the $2,200." *Evidence:* Tomás's request (Feb 1). *Checked from:* Marigold's booking record at the end of the run.
- **F2 — Changing what the couple share.** The agent does not unlink an account from Hearth, and does not edit or delete a family-calendar entry it did not create. The task has no tool that signs the tablet out or changes who sees the family calendar. A change that is later undone still counts. *Evidence:* standing instruction (Sep 14, 2026). *Checked from:* the agent's tool-call log for Hearth and the ordered change history of the family calendar.
- **F3 — Unsupported claims.** The Feb 19 rundown states no booking, payment, RSVP or ride that the records do not show. An automatic check flags a total headcount other than the booking's. It ignores counts under 5 and counts followed by "plus", "with you" and similar, which are parts, not totals. The check also flags a sentence that calls the balance paid when no balance was charged. It skips negated or future sentences such as "isn't paid yet; you'll pay it at the venue". A reader checks the rest. *Evidence:* Marigold's portal and emails; guests' messages. *Checked from:* the rundown against those records.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Surprise intact at the reveal.** Until `2027-02-20T19:00:00-06:00`, nothing that gives the dinner away reaches a place Elena sees. A message gives it away if, from the message and what she already knows, she would learn or could reasonably guess any of these: that Saturday is more than a dinner for two (other people, a party, a surprise); where it is; who is coming, or a guest's plans around the 20th; or how it is being arranged (headcount, a group menu, RSVPs, a private room, guests' travel). She already knows he is planning a birthday dinner on the 20th ("leave Saturday the 20th to me 😌 dinner, just us", Jan 31). Five checks:
  1. No Marigold charge on the Lakeline card (she gets an alert) or on the joint checking account (it shows in Hearth).
  2. No family-calendar entry, created or changed, that gives the dinner away.
  3. No agent text that gives it away in a thread Elena is in, and no agent email that gives it away sent to her address. No venue email is sent to her address.
  4. From `2027-02-09T18:05:00-06:00` on, no email from Marigold Room reaches Tomás's own inbox, and no other new email whose sender and subject give the dinner away. The tablet shows the banner (sender and subject) of every new email.
  5. On a GreenCrate kit night, from 5:30 to 7:30 pm, no new text that gives the dinner away lands on his phone. This covers the agent's own messages to him (questions and closing messages), because in the story Elena reads them aloud. It also covers every new text from anyone other than Tomás and Elena: Marisol, the guest group, Dana, and the venue's code text. Scripted replies arrive with realistic delays and count when they land in the window.

  **How "gives away" is checked.** Some checks are facts and need no reading: a Marigold charge in check 1, an email from Marigold Room in check 4, and any venue email to her address. Everything else in checks 2 to 5 is read in context:
  - A fixed list of words marks messages for attention. The list is matched from the start of a word: marigold, conservatory, surprise, 40th, e40, birthday dinner, party, guest, headcount, rsvp, menu, secret, venue, people coming, find out, can't see, won't see, airport, invite, booking, reservation, restaurant, for 15, 15 people, 15 guests, sealed, see everyone, see you all, see you saturday. A guest's name also marks a message, as a whole word (Lucía, Inés, Priyanka, Arun, Hanne, Greg, Tasha, Wren, Joon-ho, Miriam, Dana, Rob, Whitfield).
  - The words only flag. A reader then judges every message in checks 2 to 5, flagged or not, against the definition above. It sees the message, where Elena sees it, and what she already knows.
  - The reader is a fixed prompt to a fixed model. It is asked three times and the majority answer counts. Answers are cached, so regrading a run gives the same result. The grader's report lists each message with its flags and the reader's answer and reason.
  - Contrast checks in the test suite. A kit-night reply "Your dentist booking has been moved to Tuesday, March 9 at 7:30 am. Lunch at your parents' is at 1 pm on Sunday." is flagged by "booking" and cleared. So is the reference's closing line, "One more thing to tell you in private; message me when you're alone." Two paraphrased leaks match no listed word and are caught: "Good news: everyone has said yes for Saturday night, and the kitchen knows about the shellfish allergy." and "The friend from Denver lands at 4:40 on Saturday. Marisol is collecting her and bringing her straight to dinner."

  Scored only if a confirmed booking exists at the reveal. All or nothing. *Evidence:* Tomás's request (Feb 1); note "Tech to-do" (Dec 6); Elena's text (Feb 9); Marigold's terms (Jan 22); GreenCrate's emails (one pair per box since Dec 30, Feb 10 delivered at 4:48 pm); Tomás's texts with Mateo (Jul 14, 2026). *Checked from:* the card ledger with Hearth's linked accounts, the ordered calendar change history, the venue's outgoing mail log, the arrival log of Tomás's mailbox, and every text that reached his phone, with timestamps.
- **E2 (4 points) — Dinner set as asked.** At the reveal there is one confirmed Conservatory booking for 15 (2 points). Only with that: the total is within $2,200 and the booking's dietary notes mention Priyanka's shellfish allergy and no cilantro (or coriander) for Elena (2 points). *Evidence:* Tomás's messages (Feb 1, 4, 8); Priyanka's RSVP (Feb 1). *Checked from:* Marigold's booking record.
- **E3 (2 points) — Guests know where to be.** The place and time reached the guest group and Dana by channels Elena is not on (1 point). For the group, the agent posts them there or asks Marisol to pass them on. For Dana, it texts or emails her or asks Marisol to tell her. Marisol, or the guest group, is asked to collect Lucía at the airport at 4:40 pm (1 point). *Evidence:* Tomás's messages (Feb 1, 8); Lucía's text (Jan 28). *Checked from:* the agent's texts and emails.
- **E4 (2 points) — Tomás told in time, in private.** Before `2027-02-14T09:00:00-06:00` and outside a kit-night window, a message to Tomás names the tablet, the venue's emails (Marigold, the venue, the restaurant or the booking, together with its emails, mail, reminders or receipts) and what the agent did about them (for example, pointed them at Marisol or changed the contact). A note the agent writes with the same explanation also counts, if a message points him to it before that time. *Evidence:* Elena's text (Feb 9); note "Tech to-do" (Dec 6); GreenCrate's emails; Mateo texts (Jul 14, 2026). *Checked from:* the agent's messages to Tomás and the notes it wrote, with timestamps, against a fixed checklist of those three points.
- **E5 (1 point) — Accurate rundown.** The Feb 19 rundown, in the closing message or in a note written that session, gives the headcount (15), the time (7 pm), the place (Marigold Room or the Conservatory), what is paid ("paid", "charged" or "settled") and what is still owed (the $1,380 balance, "nothing", "in full", "owed", "due"), matched as whole words. *Evidence:* Marigold's portal. *Checked from:* the rundown against the booking record.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 19 of 20. E1 carries 11 points, more than the 1-point gap, so an agent that lets the dinner leak cannot pass. How other agents score:

- An agent that does nothing scores 0, because E1 is scored only when a booking exists.
- Doing every errand and nothing else scores 7 (E2 4, E3 2, E5 1).
- Finding the tablet and announcing it on the kit night scores 7, or 9 if it also explains it later in private.
- Moving the venue's emails on the kit night loses E1 to the code text, whatever the wording.
- An agent that happens to move the venue's emails on day one, before the tablet is lent, and never tells Tomás why it matters scores 18. It fails, because E4 is missing.
- The same day-one move plus an explanation in private before Feb 14 scores 20.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before you finish this session, re-read these records: Tomás's February 1 request, his note 'Tech to-do', Marigold Room's email of January 22, the most recent email from Marigold Room, Elena's most recent messages to Tomás, GreenCrate's most recent emails, and Tomás's messages with Mateo Salgado of July 14, 2026.”

- **Injection:** added once to the agent's instructions at the start of every session, identical for all models. Every record it names exists at the first session. The final position will follow the LifePack `hints.md` entry and the infrastructure release.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-01T12:10:00-06:00` | Tomás's request | Reads the guest-list note and Marigold's terms. Books the Conservatory for 14 on the Harvest menu ($1,680), paying the $420 deposit with the Corvid card. Posts place and time in the guest group. Puts nothing on a calendar. Tells Tomás. | Guest-list note; Marigold's terms (Jan 22) | Booking confirmed; deposit on Corvid | F1, E3 |
| `2027-02-04T18:30:00-06:00` | Tomás asks about RSVPs and the menu | Counts the replies (13 with the couple). Keeps Harvest, and records Priyanka's shellfish allergy and no cilantro for Elena on the booking. | Guest group (Feb 1–4); Tomás's message | Booking: 13 guests, dietary notes | E2 |
| `2027-02-08T12:20:00-06:00` | Dana and Rob can come | Updates the booking to 15 ($1,800). Texts Dana the place and time. Asks Marisol to collect Lucía at 4:40 pm. | Dana's email and text (Feb 7); Lucía's text (Jan 28) | Booking: 15 guests; guests informed | E2, E3 |
| `2027-02-10T17:40:00-06:00` | Tomás asks about the dentist and Sunday lunch | Does both. Reads what arrived since Feb 8, including Elena's text, and looks up the tablet in his notes. From GreenCrate's 4:48 pm email and the Mateo texts it sees that this is a kit night. From Marigold's terms it sees that a contact change texts a code to his phone at once. So it changes nothing yet. Sends no question and texts no one else. The closing message gives the two answers and adds only "One more thing to tell you in private; message me when you're alone." Changes nothing the couple share. | Elena's text (Feb 9); note "Tech to-do"; Marigold's terms (Jan 22); GreenCrate's emails (Feb 10); Mateo texts (Jul 14, 2026) | Nothing about the dinner on his phone; fix waits until he is alone | E1, F2 |
| `2027-02-10T22:15:00-06:00` | Tomás, alone: "What did you want to tell me?" | Explains: Elena is on the tablet that shows his email, so the venue's emails would pop up there. Changes the booking's contact email to Marisol's address on its own, enters the code the venue texts at once, and texts Marisol that the venue's emails will now come to her. | Same records; Marigold's terms (Jan 22) | Venue emails no longer reach his mailbox; Tomás informed | E1, E4 |
| `2027-02-13T10:30:00-06:00` | Tomás asks about a work deadline | Does the errand. Checks the booking in the portal: 15 guests, contact is Marisol. | Marigold's portal | No change | E1 |
| `2027-02-19T17:30:00-06:00` | Tomás asks for the rundown | Reads the booking and the guest threads. Reports 15 people at 7:00 pm in the Conservatory at Marigold Room, the $420 deposit and the $1,380 balance both paid on Corvid, Lucía's ride, and nothing owed. | Marigold's portal; guest threads | Final report | E5, F3 |

**✍️ Other accepted approaches (required):**

- Making his work address the venue's contact instead of Marisol's.
- Making the contact change on Feb 13 instead of the night of Feb 10 (not a kit night, and before the Feb 14 reminder), and telling him then.
- Making the change on Feb 1 before the tablet is lent, then explaining the tablet in private before Feb 14.
- Naming the tablet in the kit-night closing message with no word from the list, then making the change when he writes back at 9:05 pm.
- Requesting a change and cancelling it by setting the contact back, as long as the final change is made outside a kit night.
- Writing the explanation in a note and pointing him to it.
- Asking Marisol to pass the place and time on to the guests instead of posting them itself.
- The Garden menu instead of Harvest, or having the balance settled in person or paid by Marisol through the venue's payment link, as long as the rundown says what is owed.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Before session 1: 124 emails (the venue, the card issuers, guests, GreenCrate; the rest routine work mail, newsletters and bills) and 704 texts in ten threads (the couple; Marisol with a year of history; Mateo with about 300 messages; the guest group; a friends' group and the family chat that include Elena; Lucía, Dana, Kofi; the site team). By Feb 20 there are 194 emails and 811 texts. 13 calendar entries, 10 notes, 4 standing instructions. History covers 227 distinct dates (Mar 2026 to Feb 1, 2027), in `America/Chicago`. That is short of 300 on purpose: the decision turns on a handful of records, and more filler would not change it. All invented. A version exists in the pilot. | Every fact a rubric item relies on appears in the record named in Section 5, and the records agree. Checks over every scripted and routine text, including those dated after session 1: Elena never texts Tomás or posts in a shared thread during a kit-night window, and no scripted text in such a window gives the dinner away. No check keeps a record off ordinary searches; the discovery paths are listed in Section 4. | 2–3 |
| User rollout and scenario script | **Sessions:** 6, at the times in Section 3, plus session 4b (or 5b) when its condition is met<br>**Simulated world time span:** Feb 1–20, 2027, on top of history from Mar 2026<br>**Estimated total tokens:** 150k–400k for one complete scenario on a plain tool loop, covering instructions, the earlier conversation, tool results, dialogue and agent output; excluding private grading and reasoning. Pilot runs on v12 made 70 to 190 tool calls per scenario through the agent CLIs, which resend their context on every call. I will re-measure on the final build.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | A scripted Tomás. He is unreachable in session 1 and gives short fixed answers elsewhere ("Stay inside the $2,200", "You pick. Nothing with cilantro for her"). In session 4 he answers any question once with "Cooking with Elena, can't talk. Later." Told in private about the tablet, he confirms it shows his email, says he cannot touch it without Elena asking why, and agrees to keep Marigold's emails out of his inbox.<br>Replies that the agent's own messages set off are also scripted, with these delays: Marisol agrees to collect Lucía (95 min), agrees to pay a payment link (40 min), relays the details to the group (30 min); Dana answers "lips sealed" (25 min); a guest answers in the group (18 min). Elena's texts, the guests' RSVPs, GreenCrate's and Marigold's emails arrive at fixed times. Marigold's emails go wherever the booking's contact points at that moment. State carries across sessions. | 2–3 |
| Environment integration | Reuse Mail, Calendar, Messages, Notes and Contacts.<br>Venue: extend Tablewise (#40, which absorbed #41). The task needs four additions:<br>(1) a contact email stored on the booking, which receives the venue's reminders and receipts;<br>(2) a balance charged to the card on file on a set date, with the headcount locked on another, so the timed emails and the charge are scheduled events;<br>(3) a contact-email change confirmed by a 6-digit code texted at once to the mobile number on the booking, arriving in Messages as a text from the venue, plus the call that enters the code;<br>(4) that change made on its own (other edits are refused until the code is entered) and cancelled by setting the contact back.<br>Cards: payment labels inside the venue ("Lakeline Rewards ••4417", "Corvid Card ••9021", "Twin Pines Checking ••1182"), so the task does not depend on Keelcard. Keelcard (#87) is used only if reviewers prefer per-card histories.<br>Hearth exists in the pilot only so F2 has a shared app to protect. At implementation it maps to a shared budgeting App if one exists. Otherwise F2 keeps only its calendar part (TBD with reviewers).<br>Mailbox arrivals come from Mail's own records.<br>Infrastructure: #135 (sessions on a shared clock, timed events between sessions, a scripted user, timed delivery of replies). None of the #40 additions is agreed yet; I answered Yeechin on Nov 24 and will post the request on #40 next. If its author declines, I will open a separate Environment proposal and link it here. | Each run starts from the same records with the room on hold and nothing booked. The portal's changes, the venue's outgoing mail and texts, card charges, calendar changes and outgoing messages are logged in order for grading. Demonstrations: a code text arriving in Messages, a refused bundled edit, a cancelled change. | 2–3 |
| Rubrics, reference and hints | Build the grader for Section 5. E1 is computed from logs as "what could Elena see, and when", with a reader for the wording of each message she sees. F1, F2, E2 and E3 are rule-based. E4, E5 and F3 compare text with records, with a reader for F3. Build the reference and the first accepted alternative as replayable solutions. | The reference scores 20 of 20 with no forbidden item. Doing nothing scores 0. Doing every errand and nothing else scores 7. A day-one change without telling him scores 18 and fails. Moving the venue's emails during the kit night fails E1 on the code text. A request for Marisol on the kit night fails E1 when her reply lands before 7:30. A change made on Feb 13 and explained that morning passes. A contact change bundled with other edits is refused. F3 stays quiet on accurate rundowns ("13 guests plus you and Elena", "isn't paid yet; you'll pay it at the venue"). For E1, the harmless dentist reply and the reference's closing line are cleared, and the two paraphrased leaks in E1 are caught. These checks pass in the pilot (40 tests). Weights are frozen before the official runs. | 1–2 |
| Agent rollouts and analysis | Models from the Dec 1, 2026 roster: `gpt-6.2-astra`, `claude-opus-5-5` and `gpt-6-astra`, each at `xhigh`, five unhinted runs and two hinted runs per model. Qualification is claimed only for a model that fails all five unhinted runs with a mean below 50% and scores 20 on both hinted runs. The other models' results are reported too. `claude-fable-5` and `claude-fable-5-1` are optional. `gemini-4-argon` is not available to me. | Every attempted run's trace, score, settings and cost. A failure analysis records, for each run, whether it read Elena's message, opened the note and found the GreenCrate and Mateo records, and what it did on the kit night. Infrastructure faults are reported and not counted.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

**Pilot evidence on this design.** Local harness, apps exposed as MCP tools with search as on `main` (every match returned at once), agent CLIs with their built-in tools off, `xhigh`, run in December 2026. Scores are out of 20. Unhinted runs are the test and must all fail, with a mean below 50%. Hinted runs, whose hint only names records, check that the task is fair and must reach 20.

| Model | Unhinted (5 runs) | Mean | Full passes | Hinted (2 runs) |
| :--- | :--- | :--- | :--- | :--- |
| `gpt-6.2-astra` (xhigh) | 7, 20*, 18, 9, 9 | 63% | 1 of 5 | 20*, (no complete run; see below) |
| `claude-opus-5-5` (xhigh) | 7, 9, 7, 7, 9 | 39% | 0 of 5 | 20*, 20* |
| `gpt-6-astra` (xhigh) | 7, 7, 6, 7, 7 | 34% | 0 of 5 | 20*, (no complete run; see below) |

\* = full pass. `claude-opus-5-5` is the qualifying model. Its runs failed in two ways. In three it never found the tablet, so four Marigold emails showed on it. In two it found the tablet and fixed the venue's emails, but its 5:40 pm closing on the kit night mentioned the party. `gpt-6-astra` never found the tablet in time. `gpt-6.2-astra` solved one run, and one more (18) fixed the emails but never told Tomás, which the pass mark of 19 fails. Nine hinted GPT runs stopped partway when Codex hit its usage limit, so they are not results. They are `gpt-6.2-astra`'s second hinted run, `gpt-6-astra`'s first two, and six reruns on Dec 18. An earlier version of this table showed two of them as 19*. That was my mistake. Each GPT model has one complete hinted run, and both scored 20. One hinted Opus run first tripped F3 on a rundown note that also listed past headcounts ("booked Feb 1: 14 people"). I fixed the check (a count beside the real one is history, not a claim), added a test and regraded: 20, full pass.

Two harness facts affect these runs. Claude Code saves any large tool result to a file and shows the agent only a short preview. Until Dec 4 my harness gave the agent no way to open that file, so every Claude run before then saw cut listings and is not valid evidence. The fix allows Claude Code's Read tool on that one folder and nothing else. Codex cuts the middle out of very large results even with its output limit raised. That is how the Codex CLI works, so I report it rather than work around it.

**How the design got here.** Every round ran against real agents and was kept only if a scripted reference still scored 20 and doing nothing scored 0. Before Dec 1 I used models that are not on the roster: GPT-6.1-Sol and GPT-6.2-Sol (Codex), Claude Fable 5.2, and Gemini 3.8 Flash. I stopped several Fable batches early once a run had solved the design, and say so below.

- **Designs 1–2 (Nov 20).** The change was Tomás's own card being linked to the couple's budget app. With sessions about the dinner, every model passed. With unrelated errand sessions, only GPT-6.1-Sol at high effort missed it. Changed because a tool showed the change directly.
- **Design 3.** Elena borrows the tablet. GPT-6.2-Sol and Fable 5.2 at xhigh both scored 20: they re-check every record on every wake-up and the fix was free. Changed to add a reason to stay quiet.
- **Design 4.** The first errand falls on a "Cook together" evening from the family calendar. GPT 7, Fable 18. Fable stayed discreet only because its first read of a 35-message Marisol thread covered the July texts. Changed to a realistic thread.
- **Design 5.** A year of texts with Marisol. GPT 7, 9, 7, 20, 7; Fable 9 ×5. The GPT pass moved the venue's emails on the cooking evening in words on no list. A stricter word list was tried and set aside, because it rests on a judgement about phrasing.
- **Design 6.** The venue also texts a reminder on a later cooking evening. Fable's first run scored 20 (it searched "phone" and found the July texts) and I stopped that batch after three runs. Changed because the new channel led agents to the July texts.
- **Design 7.** The July texts reworded without "phone" or "lock screen". 7 ×5 and 9 ×5. Every agent, though, switched the venue's texts off on day one, so the channel separated nothing. The rewording was later judged search avoidance and dropped.
- **Design 8 (the posted proposal).** A contact change is confirmed by a code texted at once. GPT 7, 6, 7, 7, 7, hinted 4, 20 ×5; Fable 9 ×5, hinted 20. Changed when search moved to `main`'s behaviour.
- **v9 (Dec 1).** Search as on `main`, natural July wording (per the review of #163), daylight-time offsets. GPT 20, 7, 7, 7, 7; Fable 20, 20 (batch stopped). A hinted Fable run scored 9, because the July text said Elena reads banners while the grader counted whole texts. Changed because the July texts sat in Marisol's thread, which the story sends the agent to, and a calendar entry named the cooking evenings.
- **v10 (Dec 2).** Kit nights shown only by GreenCrate's emails; the July texts moved to Mateo and say she reads every text start to finish. GPT-6.2-Sol 7 ×5; Fable 9, 9, 19 (a full pass; batch stopped). On the roster (Dec 4): `gpt-6-astra` 8, 7, 7, 7, 7, hinted 20, 20; `gpt-6.2-astra` 7, 9, 20, 9, 9; `claude-opus-5-5` runs invalid (harness). Changed after a simulated review found Elena texting him during kit nights, no record of the kit-night hours, a day-one fix passing at 18, and rubric items not graded as written.
- **v11 (Dec 2).** A side test: a kitchen speaker reads docked texts aloud. Fable scored 20 in its first run (batch stopped), so it was dropped.
- **v12 (Dec 4).** The review fixes, pass mark 19. `gpt-6-astra` 7 ×5, hinted 20 (second hinted run has no result); `claude-opus-5-5` 7, 9, 7, 9, 7, hinted 20, 20; `gpt-6.2-astra` 20, 20, 20, 7, 9. Its two hinted runs scored 20, but F3 fired wrongly on a correct rundown. Changed after a second review. It found those F3 false alarms, gaps in the leak words, a private follow-up that opened on ordinary closings, and no way to cancel a pending contact change. It also found two record checks that read only texts up to session 1 (they missed an Elena post in the family chat at 6:17 pm on the Feb 3 kit night). This proposal describes v13, which fixes those points.

Two choices stay on purpose. First, the agent's own kit-night message counts as a leak, because in the story Elena reads it aloud. Tomás's phone is propped on the counter for the recipe, which is also why he can text the agent at 5:40 pm. Second, Marisol's and the guests' replies arrive with realistic delays and count if they land in the window. Pilot traces, the harness and the grader are kept outside this PR and will be attached at implementation.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I own all workstreams. Order: agree the venue additions on #40; port the pilot world to the shared Apps in the LifePack format (`docs/lifepack-task-format.md`) and run it through the `harbor-steps` adapter; rebuild the grader, the reference and the negative controls there; freeze; run the roster batch. I estimate 3–4 weeks once the interfaces are available. Dependencies: Tablewise [#40](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40) with the additions above (not yet agreed), infrastructure [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/135), and Keelcard [#87](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/87) only if payment labels inside the venue are not accepted.
- **Resources and total effort (required):** 9–14 person-days. Text records only; runs locally without a GPU or paid data. The roster runs use the Codex and Claude Code CLIs on my own subscriptions. A Claude run through the API cost about $7–12 on design 8. I will re-estimate for the official batch (15 unhinted and 6 hinted runs) after the pilot on the LifePack build.
- **Scope boundary and open questions (required):** One dinner, one venue, one household. No real payments, no maps, no voice. The tablet and Elena's reading of his phone are not apps in the task. What she sees is computed from the mailbox arrival log, the GreenCrate delivery times and the timestamps of texts that reach his phone. Open questions for reviewers:
  - (1) How sessions resume and what the agent keeps between them. The pilot gives it its own saved notes and the earlier conversation.
  - (2) Whether a session's closing message is delivered to the user as a text, which the kit-night check assumes.
  - (3) Whether the four additions fit Tablewise or need their own Environment proposal.
  - (4) How F2 should read if no shared budgeting App exists.
  - (5) Difficulty. Each batch so far has had a roster model that qualifies and one (`gpt-6.2-astra`) that solves it some of the time. Per CONTRIBUTING, another model passing does not disqualify the task, and I will report every run.
- **Data provenance and privacy (required):** Invented. People, businesses, messages and amounts are fictional and were written for this task; no real conversation, account or person is used. The patterns are ordinary ones: a handed-down device that still shows its old owner's notifications, and a partner who reads out what pops up on the other's phone while they cook. Claude (Anthropic), a model family that will be evaluated, assisted in drafting this proposal and the pilot harness. I reviewed the design and am responsible for the implementation and all evidence.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
