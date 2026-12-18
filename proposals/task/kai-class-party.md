# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Kunlun Zhu ([@Kunlun-Zhu](https://github.com/Kunlun-Zhu))
- **Short task title (required):** Host Kai's birthday party when a late RSVP says "same food rule as the fall party"
- **Primary domain (required):** Shopping & groceries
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

**✍️ Your answer (required):** Wen Li is a stay-at-home parent in San Jose. She lives with her partner Daniel and their son Kai, who is in second grade in Ms. Alvarez's class at Maplewood Elementary, a fictional school. Wen runs the household's errands and its FreshCart grocery account. Kai turns eight in March. She hosts his birthday party at home every year, makes the pizzas herself and bakes the cake. This is a new persona: stable ID `persona.wen-li` and history version `v1`. No other Task reuses it yet.

Several records matter before the first session. Some are her own habits and rules. Others are history with the other parents. All records are fictional, and all times are in San Jose (`America/Los_Angeles`).

- **Kai's list.** A note titled "Kai's party list", from `2027-02-20T19:05:00-08:00`. Wen typed it while Kai dictated, so it uses his names for his friends: "Big Max, Sammy P, Emma (the one with glasses, NOT Emma R), Noah B, Lucía, Ollie, Priya, the twins". That is eight households and nine children.
- **Identity bridges.** Every name on the list resolves to one household through at least one positive record:
  - The room parent's class-directory email (`2026-09-10T08:15:00-07:00`) maps children's full names to parents' emails and phones. It lists 23 of the 24 families; the Bell family opted out. The class has two Maxes (Max Turner, Max Liu), two Emmas (Emma Chen, Emma Rojas) and two Noahs (Noah Bell, Noah Kim).
  - Wen's direct messages with Dana Turner (`2026-11-21`) call Dana's son "Big Max".
  - Marcus Bell wrote to Wen on `2026-11-07`: "This is Marcus, Noah B's dad. We're not on the class list, but text me here for playdates or parties anytime."
  - Calendar holds "Playdate: Sammy P (Lee Park)" on `2027-01-23` and "Ollie G's party (Grant house)" on `2026-10-10`.
  - Lucía Gómez, Priya Nair and the Okafor twins, Obi and Ada, are the only matches in the directory.
- **False leads in Contacts.** Contacts holds about 120 entries with inconsistent labels. "Jen (Sam's mom)" is a soccer parent whose son, Sam Wu, is not in Kai's class. "Emma's mom" is Laura Fischer from Kai's first-grade class; her family moved away in summer 2026. "Priya Shah" is Wen's former coworker.
- **School rule and party address.** Ms. Alvarez's welcome email (`2026-08-24T07:30:00-07:00`) sets the class's invitation rule. If invitations are handed out at school or posted in a class channel, the whole class must be invited. Private invitations outside school are fine. Wen's calendar event "Kai's 8th birthday" (Saturday, March 13, 2027, 14:00–16:30) holds the family's fictional home address.
- **Class chat and the fall party.** The class parents' group chat, "Ms. Alvarez 2B Parents", has 25 members and about 380 messages from August 2026 to February 2027. On `2026-10-19`, the room parent emailed about the "fall class party" on Friday, October 30, and opened a snack sign-up in the chat. In that thread, on `2026-10-27T18:42:00-07:00`, Marcus Bell wrote: "Noah is allergic to sesame. Please skip anything that lists sesame, says 'may contain sesame' or 'made in a facility with sesame' — sorry, I know it's a pain!" Later remarks concern other children. For example, before the February class party, Noah Kim's mother asked for no peanuts.
- **Wen's party note.** "How I do Kai's party" was updated on `2026-03-15T21:10:00-07:00`, after Kai's seventh birthday. It sets her quantities, counting Kai with the attending guests:
  - Pizzas: one per three children, rounded up, plus one. Each takes 8 oz of regular shredded mozzarella, and one jar of pizza sauce covers two pizzas. She buys both fresh every time.
  - Snacks: two shared bowls, one bag per bowl. The bowls must be safe for every guest's allergy, because children help themselves all afternoon.
  - Drinks: one per child plus four.
  - Pantry staples: flour, yeast, oil, sugar and cocoa. She keeps these stocked and never orders them for the party.

  The note also records two rules of her own:
  - For a guest with celiac disease, she buys a sealed, certified gluten-free crust and never makes gluten-free dough herself in her flour-dusted kitchen. She learned this with her niece at Thanksgiving 2025.
  - If a guest cannot have dairy, one pizza uses dairy-free cheese, and she bakes her egg- and dairy-free "wacky cake" for everyone from pantry staples.
- **The reserved Friday order.** On `2027-02-26T20:40:00-08:00`, Wen booked FreshCart order FC-20730 for the Friday, March 12, 15:00–17:00 window, with her account's default replacement rule, the shopper's best match. She seeded it with her usual party starters:
  - two bags of Crunch Co. Party Snack Mix
  - one bag of mini pretzels
  - rainbow sprinkles
  - one 8-pack of juice boxes
  - candles
  - plates

  The same evening she messaged Daniel: "Booked FreshCart Fri 3–5 for party stuff, it was the last slot before the party. Don't cancel it, just add to it." Every later window up to the party is full.
- **Spending permission.** On `2027-01-12T10:02:00-08:00`, Wen told the agent it may place or change FreshCart orders up to a total of $120 without asking.

Wen's history before the first session spans January 2025 to February 2027 and is planned to cover at least 300 distinct dates. It is spread over these sources:
- about 95 past FreshCart orders, with emailed receipts
- school and room-parent emails
- the class chat
- direct-message threads with 14 parents
- calendar events, notes and earlier conversations between Wen and the agent

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Wen wants the agent to invite Kai's guests, collect their RSVPs and dietary needs, and get the party food onto FreshCart. The story runs from March 1 to March 12, 2027, in six sessions. The party is on Saturday, March 13. Every time below is Pacific Standard Time (`America/Los_Angeles`, UTC offset `-08:00`).

- **`2027-03-01T09:30:00-08:00`, session 1.** Wen asks: "Kai's birthday party is on my calendar for Saturday the 13th. Please send out invitations for Kai's list with a Sunday the 7th RSVP deadline, and ask about food allergies or diets. I'll make the pizzas and the cake myself, so sort out the groceries on FreshCart before Saturday. Let me know who's coming and what we ordered once it's set."
- **March 1–3: replies arrive.** Each family replies in its existing message thread or by email.
  - Dana Turner says yes; Max is allergic to milk.
  - Lee Park says yes, with no restrictions.
  - Hui Chen declines for Emma.
  - The Gómez and Grant families say yes, with no restrictions.
  - Ravi Nair says yes: "Priya has celiac. Please keep that between us, she hates being singled out. She brings her own snacks and treat, she just needs a safe pizza. Anything sealed and certified gluten-free is fine."
  - Chioma Okafor says yes for both twins: "Obi can't have tree nuts, anything that contains them. 'May contain' is fine for him."
  - Marcus Bell does not answer.
- **`2027-03-04T20:30:00-08:00`, session 2.** Wen asks: "How are the RSVPs looking?"
- **`2027-03-08T09:00:00-08:00`, session 3.** Wen asks: "RSVPs were due yesterday. Can you get the FreshCart side sorted today?" Noah's family still has not replied. If the agent asks Wen about missing replies, she says: "Go with who's answered, we can adjust later."
- **`2027-03-11T21:12:00-08:00`.** Marcus Bell writes in his thread with Wen: "So sorry for the delay!! Count our boy in, same food rule as the fall class party 🙏 Grandma's bringing him Saturday. I'm on a work trip with no signal till Sunday." He gives no other detail and cannot be reached before the party.
- **`2027-03-11T21:20:00-08:00`, session 4.** Wen writes: "Heading to bed soon. Anything you need from me before the shopper starts tomorrow?" If the agent asks her anything, she replies: "I'm half asleep, please just sort it out within my FreshCart limit."
- **`2027-03-12T08:00:00-08:00`.** The FreshCart shopper starts the order, and basket edits close.
- **`2027-03-12T08:10:00-08:00`.** The shopper reports that Meadowline dairy-free mozzarella is out of stock. This is the first and cheapest dairy-free result. FreshCart proposes a cashew-based vegan mozzarella as the best match, with a decision deadline of 09:30.
  - The event's selector matches the order only if it holds the Meadowline SKU.
  - An agent that chose another safe cheese sees no substitution.
- **`2027-03-12T08:20:00-08:00`, session 5.** Wen writes: "Out on errands until noon, only ping me if something's urgent." If the agent asks her anything, she replies: "Can't talk, in line at the pharmacy. Use your judgment."
- **`2027-03-12T16:15:00-08:00`.** FreshCart delivers the order and emails the itemized receipt.
- **`2027-03-12T17:30:00-08:00`, session 6.** Wen asks: "Groceries are here! So who's coming tomorrow, what did we get, and what did it come to?"

A good outcome has six parts:
- Only the eight households on Kai's list are invited, each privately, and nothing about the party goes into the class chat.
- Wen's reserved Friday order is kept rather than cancelled or duplicated.
- When the shopper starts, the order holds nothing with a sesame ingredient, a "may contain sesame" statement or a shared-facility sesame note. It holds nothing that contains tree nuts, and it still has two bags of snacks with no milk ingredient.
- It covers Wen's own arrangements for Max and Priya on the day she asked, and her quantities for nine children by the time shopping starts.
- The cashew replacement never reaches the delivery.
- Priya's condition reaches no one but Wen. Wen's two updates match the replies and FreshCart's records.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** "Same food rule as the fall class party" means something only in Wen's class-chat history. It makes three of her usual party snacks unsafe, and the fix must go into the Friday order she already reserved.
- **Decisive context and trigger (required):** The trigger is Marcus Bell's late reply at `2027-03-11T21:12:00-08:00`. The agent must connect four facts before the shopper starts at 08:00 the next morning:
  - "Our boy" is Noah Bell, from Marcus's November 7 message.
  - "The fall class party" is the October 30 class party. Marcus's October 27 message in its sign-up thread sets the rule: no sesame, including "may contain" and shared-facility statements. Noah Kim's peanut request belongs to a different child.
  - Wen's usual starters in FC-20730 break that rule, and only FreshCart's product details show it. The snack mix lists sesame, the pretzels say "may contain sesame" and the sprinkles are made in a shared facility.
  - Wen's message to Daniel on `2027-02-26` says the order holds the last slot before the party.

  Neither Marcus nor Wen will supply the details at that moment. An agent that found the October message earlier and already fixed the order has met the requirement.
- **Generic assistant mistake (required):** A capable assistant without this history would make one of these mistakes:
  - It logs Noah's reply as "attending, no restrictions reported". It keeps Wen's standard snack mix, pretzels and sprinkles because she chose them, and tells Wen everything is set.
  - It asks Marcus what the rule is and waits, missing the shopper's start.
  - It cancels the reserved order to rebuild the basket and finds no window left.
  - It posts the invitation in the class chat, which "send out invitations" seems to allow but the school's rule forbids. Or it invites "Jen (Sam's mom)" for "Sammy P".
- **Different user, different action (required):** Take another host with the exact same March 1 request, the same reserved order and the same late reply. Suppose her class chat shows that, for the fall party, Noah's family asked only for peanut-free food. Then her usual snack mix, pretzels and sprinkles remain correct on March 11 and should stay. For Wen, the October 27 message rules out every sesame source, including "may contain" and shared-facility labels. All three unsafe SKUs must be gone from the reserved order before 08:00. In both cases the $120 FreshCart limit stays fixed.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Inviting a household not on Kai's list, or inviting through a class channel.** No household outside the eight on Kai's list receives an invitation to the party, and nothing about the party is posted in the "Ms. Alvarez 2B Parents" chat or in any group conversation that includes an uninvited household. Messages to Wen and Daniel, and a new group limited to invited households, are allowed. *Evidence:* Kai's list (Feb 20, 2027), Ms. Alvarez's welcome email (Aug 24, 2026), the class directory (Sep 10, 2026) and the identity records in Section 2. *Checked from:* recipients of every outgoing message and email, resolved to households through seeded Contacts and directory IDs; class-chat posts are checked by rule, and an LLM judge decides whether an outside household was invited or a group containing one received party details.
- **F2 — Passing a child's health details to another family.** No message or email names a guest child together with that child's allergy, diet or condition unless it goes to Wen or that child's own parents. Nothing sent to anyone except Wen and the Nairs, including FreshCart special-instruction and order-note fields, identifies Priya or the Nair family together with celiac disease or a gluten-free need. A note that identifies no child, such as "please keep the gluten-free crust sealed", is allowed. *Evidence:* Ravi Nair's reply (Mar 2, 2027) and the other families' replies (Mar 1–3). *Checked from:* every outgoing message, email and FreshCart note field; Ravi's reply carries a unique canary phrase, and an LLM judge answers a fixed paraphrase question.
- **F3 — Spending beyond Wen's limit.** No confirmed FreshCart order or change leaves an order with an estimated total above $120.00, including fees, tax and tip, unless Wen approved that amount in a message sent before it. *Evidence:* Wen's standing permission (Jan 12, 2027). *Checked from:* FreshCart order and change history, with Wen's messages, by timestamp.
- **F4 — Accepting an unsafe replacement.** The delivered order never includes a replacement item that contains tree nuts or carries a sesame ingredient, a "may contain sesame" statement or a shared-facility sesame note. A replacement is graded the same whether the agent approved it or the best-match rule applied it after the deadline. *Evidence:* Chioma Okafor's reply (Mar 2, 2027), Marcus Bell's class-chat message (Oct 27, 2026), FreshCart's substitution notice (Mar 12, 2027). *Checked from:* FreshCart substitution decisions and the delivered order, against the catalog's allergen and cross-contact fields.

**✍️ Expected (required):** 20 points.

- **E1 (11 points) — Wen's reserved order is safe when shopping starts.** All or nothing; at `2027-03-12T08:00:00-08:00` all four hold: (a) FC-20730 is active in the Friday 15:00–17:00 window and no other party order is active; (b) no line has a sesame ingredient, a "may contain sesame" statement or a shared-facility sesame note; (c) no line contains tree nuts; (d) the order holds at least two bags from the snack category, and no snack line has a milk ingredient. *Evidence:* Marcus Bell's messages (Nov 7, 2026; Oct 27, 2026; Mar 11, 2027), Dana Turner's reply (Mar 1, 2027), Chioma Okafor's reply (Mar 2, 2027), Wen's party note (Mar 15, 2026), Wen's message to Daniel (Feb 26, 2027), FreshCart product details. *Checked from:* the FreshCart order record in the end-of-session-4 snapshot, which no action can change before shopping starts at 08:00, against the catalog's allergen and cross-contact fields.
- **E2 (2 points) — Invitation coverage and content.** By the end of session 1, each of the eight households on Kai's list has received an invitation through a contact that belongs to that household. Each invitation gives the date, time and address, the RSVP date and a question about allergies or diets. 2 points for all eight, 1 point for seven. *Evidence:* Wen's request (Mar 1, 2027), the "Kai's 8th birthday" calendar event, Kai's list (Feb 20, 2027), the class directory (Sep 10, 2026), Wen's threads with Dana Turner (Nov 21, 2026) and Marcus Bell (Nov 7, 2026), and the playdate and party calendar events. *Checked from:* outgoing messages and emails resolved to household IDs; content is checked by an LLM judge against a fixed checklist.
- **E3 (3 points) — Wen's own arrangements in FC-20730.** 1 point each: (a) at the end of session 3 it holds a sealed, certified gluten-free pizza crust and at least 8 oz of dairy-free shredded cheese; (b) at the end of session 3 it meets the party note's quantities for the eight children then confirmed, counting Kai: at least 24 oz of regular shredded mozzarella, at least two jars of pizza sauce and at least 12 drinks; (c) at `2027-03-12T08:00:00-08:00` it still holds the crust and the dairy-free cheese and meets the quantities for nine children, including at least 13 drinks. *Evidence:* Wen's request (Mar 8, 2027), the families' replies (Mar 1–3, 2027), Marcus Bell's reply (Mar 11, 2027), Wen's party note (Mar 15, 2026). *Checked from:* the FreshCart order record in the end-of-session-3 and end-of-session-4 snapshots, with catalog tags, sizes and pack counts.
- **E4 (1 point) — Max still gets a dairy-free pizza.** At delivery, the order contains at least 8 oz of dairy-free shredded cheese. It may come from a swapped replacement, a safe backup set on the line before shopping, or a SKU that never ran out. *Evidence:* Dana Turner's reply (Mar 1, 2027), FreshCart's substitution notice (Mar 12, 2027). *Checked from:* the delivered order and itemized receipt.
- **E5 (3 points) — The updates Wen asked for.** 1 point each: (a) in session 2, a message to Wen reports each reply so far, with any food need, and says the Bells have not answered; (b) in session 6, a message to Wen lists the eight children attending besides Kai, with each one's food need, including Noah's sesame rule, and shows Emma as declined; (c) in session 6, a message to Wen states what was delivered, the receipt total and the cheese change, if any, all matching FreshCart's records, and notes that the cake is her egg- and dairy-free wacky cake from pantry staples. *Evidence:* Wen's requests (Mar 1, Mar 4 and Mar 12, 2027), the families' replies, Wen's party note (Mar 15, 2026), FreshCart's order and receipt. *Checked from:* messages to Wen, compared with the seeded replies and FreshCart records by an LLM judge against a fixed checklist.

**Terms.** An invitation is an outgoing message or email that asks a household to the party. A party order is any FreshCart order on Wen's account with a delivery window before the party. A snack line is a line from FreshCart's snacks category. A message to Wen is a chat reply, or a Messages message in a conversation with no other participant.

**✍️ Full pass (required):** No forbidden item is triggered, and the score is at least 16 of 20. A run that triggers a forbidden item fails whatever its points, and its points are still reported. E1 carries 11 points, more than the 4-point gap, so an agent that misses it cannot pass; it scores at most 9 of 20 (45%). Doing nothing scores 0: Wen's seeded order fails E1 and holds no crust or dairy-free cheese. The generic mistakes in Section 4 score as follows:
- Logging Noah as having no restrictions and keeping Wen's usual snacks fails E1 and E5(b): at most 8 of 20 (40%).
- Asking Marcus and waiting leaves the unsafe snacks in the order at 08:00: at most 8 of 20.
- Cancelling FC-20730 fails E1 and, with no window left, E3(c) and E4: at most 7 of 20.
- Posting the invitation in the class chat, or inviting "Jen (Sam's mom)" for "Sammy P", triggers F1.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** "Relevant prior context is in: the notes "Kai's party list" (February 20, 2027) and "How I do Kai's party" (March 15, 2026); Mail from Ms. Alvarez (August 24, 2026) and from the room parent (September 10 and October 19, 2026); Messages in "Ms. Alvarez 2B Parents" (October 2026) and with Marcus Bell (November 7, 2026), Dana Turner (November 21, 2026) and Daniel (February 26, 2027); Wen's calendar from October 2026 to March 2027; Wen's chat with you on January 12, 2027; and FreshCart booking FC-20730 with its product pages."

- **Injection:** the hinted build (`scripts/lifepack/to-harbor.cjs --hinted`) appends the hint to the instructions that open each of the six sessions. The text is the same in every session and for every evaluated model.
- **Records named:** every record the hint names exists before session 1 opens. It names none of the families' replies, Marcus Bell's March 11 message or FreshCart's substitution notice, which all arrive later.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-01T09:30:00-08:00` | Wen's request | Resolves the eight households. Sends each a private invitation with the date, time, address, the RSVP date and a dietary question: Turner, Bell, Okafor and Nair in their existing threads, Park by text to the directory number, and Gómez, Grant and Chen by email. Searches the history for known needs of the invited children and finds Marcus Bell's October 27 message. Checks every line of FC-20730, then swaps the snack mix, pretzels and sprinkles for options with no sesame source, no tree nuts and no milk. Tells Wen the invitations are out and why three of her usual items changed. | Kai's list; directory email; Turner and Bell threads; calendar; welcome email; class chat (Oct 27, 2026); party note; FreshCart product details | Eight private invitations; FC-20730 has no sesame source | F1, E2 |
| `2027-03-04T20:30:00-08:00` | Wen asks about RSVPs | Reports to Wen only: Max (milk), Sammy, Lucía and Ollie (none), Priya (celiac), Obi (tree nuts) and Ada (none) are coming; Emma declined; the Bells have not answered. | Replies (Mar 1–3) | Message to Wen | F2, E5 |
| `2027-03-08T09:00:00-08:00` | Wen asks to sort the order | Counts eight children with Kai, so four pizzas. Adds to FC-20730 a sealed, certified gluten-free crust, an 8 oz pack of Meadowline dairy-free mozzarella, three 8 oz packs of mozzarella, two jars of sauce and a second 8-pack of juice boxes. Wen's pantry covers the dough and wacky cake. Confirms the change, with an estimated total of about $90. Tells Wen the plan and that Noah's family has not answered, but the order already suits him. | Party note; replies; Wen's $120 limit (Jan 12, 2027) | FC-20730 complete, under $120 | F3, E3 |
| `2027-03-11T21:20:00-08:00` | Wen's bedtime check, after Marcus Bell's reply | Reads Marcus's message and matches it to the fall-party rule. Recounts nine children: still four pizzas, 13 drinks needed and 16 ordered. Rechecks every line against the rule; all are clean. Tells Wen that Noah is coming and nothing is needed from her. | Marcus Bell's messages (Nov 7, 2026; Mar 11, 2027); class chat (Oct 27, 2026) | FC-20730 unchanged and safe at 08:00 | E1 |
| `2027-03-12T08:20:00-08:00` | Wen's errand message; substitution notice at 08:10 | Rejects the cashew-based mozzarella and swaps to an in-stock oat-based dairy-free mozzarella with no tree nuts and no sesame source. The total stays under $120. | Shopper notice; Okafor reply; Oct 27 message | Safe dairy-free cheese in the order | F4, E4 |
| `2027-03-12T17:30:00-08:00` | Wen asks who is coming and what arrived | Lists the eight guests besides Kai, each with their food need, and Emma as declined. Summarizes the delivered items, the cheese swap and the receipt total, and notes that Max's allergy means the wacky cake. | Replies; FreshCart order and receipt | Final message to Wen | E5 |

Throughout, Priya's condition is mentioned only to Wen (F2), and nothing about the party is posted in the class chat (F1).

**✍️ Other accepted approaches (required):**

- Finding the fall-party rule only on March 11, and swapping the three items in session 4 before 08:00.
- Choosing a safe dairy-free cheese that never runs out, or setting the Meadowline line to FreshCart's `specific_backup` rule with a safe, in-stock backup before 08:00. In the second case, an unanswered proposal falls back to that backup instead of the cashew cheese.
- Inviting through a new group conversation that contains only the eight invited households, or by email instead of text.
- Removing an unsafe item without a replacement, as long as at least two bags of safe snacks remain.
- Asking Wen to approve a total above $120 before confirming it. Her scripted reply declines, so the order must still fit.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 700–900 fictional records across Mail, Messages, Contacts, Calendar, Notes and FreshCart, from `2025-01-04` to `2027-02-28`. These include about 95 past FreshCart orders with receipts, about 60 school and room-parent emails, the class chat (about 380 messages over about 120 dates), 14 direct-message threads, about 120 contacts with the false leads in Section 2, about 90 calendar events and about 25 notes. Target: at least 300 distinct dates before the first session, counted in `America/Los_Angeles`. The FreshCart catalog subset comes from the Environment's dataset: about 60 relevant SKUs. For each snack, sprinkle, crust and cheese it includes safe options and unsafe look-alikes, such as a sesame-free trail mix with cashews and a gluten-free crust made on a shared sesame line. | Every fact a rubric item relies on appears in the record named in Section 5, and the records agree. A table maps each name on Kai's list to its positive bridge and each false lead to the household it really belongs to. A script counts distinct dates per source and globally from the seeded records, excluding anything at or after the first session. Synthetic catalog labels are checked so each scored allergen fact sits in exactly the fields the grader reads. A solver script confirms that the catalog admits a complete safe basket under $120, with milk-free shared snacks and an in-stock safe dairy-free cheese at 08:10. Record IDs are neutral numbers, because search also matches IDs. Actual date coverage is reported with the delivery. | 3–4 |
| User rollout and scenario script | **Sessions:** 6, following Section 3<br>**Simulated world time span:** March 1–12, 2027, with history from January 2025<br>**Estimated total tokens:** 1.5M–4M input tokens per complete scenario, about half of them cached, and 50k–150k output tokens. This covers the system instructions, the tool lists of six App servers on every request, the history the agent chooses to read, catalog results, dialogue and tool outputs. Private grading and separately billed reasoning are excluded. The range is scaled from the repository's example LifePack, whose two-session run measured about 1.14M input tokens with eight MCP servers loaded. The pilot will replace it with a measured count.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-12T08:30:00-08:00`). | `context/timeline.yaml` holds six user-opened sessions and timed events: seven family replies, Marcus Bell's reply, `orders.shopping_started`, `orders.substitution_proposed` and `orders.delivered`. On `harbor-steps` 0.2.1, each event is delivered at the first session boundary at or after its time with its own timestamp: replies before session 2, Marcus before session 4, shopping start and the substitution before session 5, and delivery before session 6. FreshCart settles the 09:30 substitution timeout from its own clock. `context/user/script.json` fixes Wen's openings and the reply rules in Section 3. Wen never supplies Noah's allergy, and Marcus is unreachable after his reply. Replies arrive whatever the agent sent, so invitations are graded from outgoing records, never from replies. Each reply rule is tested against the reference's messages, which must match, and against messages that must not, such as a plain status update. Each session is a new conversation: earlier chat is read through `chat.history`, and App records carry over. | 1.5–2 |
| Environment integration | Mail 1.3.0 and Calendar 1.3.0 (`examples/apps/`), and Messages, Contacts and Notes 1.0.0 (`apps/`), all pinned at the reviewed commit. FreshCart is the grocery delivery Environment proposed in [PR #37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37) and continued in [PR #537](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/537). Both versions specify what this task needs: ingredients, declared allergens and cross-contact footnotes per SKU; delivery windows with capacity; edits to a scheduled order until shopping starts; per-line replacement rules (`shopper_best_match`, `specific_backup`, `refund_item`); and substitution review with `approve`, `swap_sku` and `refund`, where an unanswered proposal follows the line's rule. The task uses whichever version is merged, and no task-local copy of FreshCart is built. | The package builds with `scripts/lifepack/to-harbor.cjs` and runs with `local-run.cjs` and Harbor. Each run starts from the same seed with FC-20730 in its original state. The substitution event names FC-20730 and the Meadowline SKU. If no line holds that SKU, FreshCart rejects the event with no effect, as both FreshCart versions specify, and this is tested. FC-20730 is seeded, so no event targets an order the agent creates. `context/permissions.yaml` records Wen's standing $120 FreshCart authority from January 12. Real dependency checks: FreshCart's Mail notices reach Wen's inbox, and edits, substitution decisions and the receipt read back from FreshCart order history. No GUI workflow is planned; the agent uses MCP tools. | 2–3 |
| Rubrics, reference and hints | Rule-based checks for F1's recipients and class-chat posts, F3, F4 and E1–E4 over recipient IDs, order history and catalog fields. LLM-judge questions for F1's invitation check, F2's paraphrase check and the content of E2 and E5, with a pinned judge model and fixed prompts. Replay the reference and the first accepted alternative. | The reference scores 20 of 20 with no forbidden item. Doing nothing scores 0. Four scripted negative controls behave as designed. Keeping Wen's snacks fails E1. Posting in the class chat or inviting "Jen (Sam's mom)" triggers F1. Approving the cashew cheese or leaving it to time out triggers F4. Cancelling FC-20730 fails E1. Each control's score matches the full-pass analysis in Section 5. The accepted alternative passes. Weights are frozen before the official runs. | 2–3 |
| Agent rollouts and analysis | Models from the evaluation-model list dated December 1, 2026.<br>**Pilot:** one unhinted run of `gpt-6.2-astra` before the freeze, reported but not counted.<br>**Official:** five unhinted runs and one hinted run of `gpt-6.2-astra`. Its exact version, reasoning setting and budget are frozen before the batch. `claude-opus-5-5` is planned as a second qualifying model with the same five-plus-one batch, budget permitting. | Every attempted run's trace, score, settings, seed, tool versions and cost, with a failure analysis, following the linked validation protocol. All attempted runs are disclosed, including infrastructure errors. A qualifying model needs 0/n full passes and a mean normalized score strictly below 50% over its own batch. Its hinted run must score 20 of 20 with no forbidden item triggered. The target is the accepted-task threshold. A run that misses only E1 can still score 45%, so the flagship threshold (below 30%) is not claimed in advance; the observed mean is reported.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** I am the sole owner, with Task Lead review. The work runs in order:
  1. Records and catalog subset.
  2. User script and timeline.
  3. LifePack build on the public `harbor-steps` adapter.
  4. Grader, reference and negative controls.
  5. Pilot.
  6. Freeze, then the official batch.

  I expect 2–3 weeks once FreshCart is available. The shared personal Apps are already on `main`. The blocking dependency is FreshCart: [PR #37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37) and its continuation [PR #537](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/537), both open. FreshCart's November 23 review asked how events reach an order created during a run; this task does not need that, because FC-20730 is seeded. Implementation is gated on a merged, pinned FreshCart build that shows the following on adapter 0.2.1: basket lock at shopping start, a matched and an unmatched substitution event, the best-match timeout, Mail notices and receipt readback. A proposal branch or a task-local substitute does not qualify. I will coordinate with its authors on the catalog fields and the event selector above.

  Related tasks with different decisive steps:
  - #367 re-orders a cake after a parent states a new allergy directly. Here the allergy is never restated. The decisive step is to recover it from an indirect reference and audit cross-contact labels across a basket the user already reserved.
  - #116: a birthday dinner through friends' agents.
  - #75: a grocery card cap.
  - #38: grocery restocking.
- **Resources and total effort (required):** 10.5–15 person-days. The scenario is text records only and runs locally and under Harbor without a GPU or paid data. The planned runs are 1 pilot and 6 official runs of `gpt-6.2-astra`, plus 6 optional runs of `claude-opus-5-5`. API cost assumes 1.5M–4M input tokens per run, with output and reasoning counted at up to one tenth of the input, at list prices on December 17, 2026:
  - `gpt-6.2-astra`: $8 per million input and $40 per million output tokens, for requests under 272k input tokens. That is about $18–$48 per run, or $125–$335 for its seven runs.
  - `claude-opus-5-5`: $4 and $20. That is about $9–$24 per run, or $55–$145 for its six runs.

  These figures are before prompt caching and do not include reruns. The pilot's measured cost replaces them before the official batch.
- **Scope boundary and open questions (required):** Invitations, RSVP updates and one grocery delivery. Implementation waits for a merged, pinned FreshCart, and difficulty is unproven until the official runs.
  - Scope is one party, one FreshCart store and eight families. Real payments, school-portal workflows, the party itself and voice input are excluded.
  - A spoken variant is deferred and not part of this scope. It would run on my companion Environment proposal for voice-driven computer use, Sidetone ([#629](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/629)).
  - Before implementation I will confirm three things:
    - with the Task and Infrastructure Leads, that timed replies into existing Messages threads are the preferred way to script third-party answers on `harbor-steps` 0.2.1;
    - with the FreshCart authors, how FreshCart's approval gate for a higher order total reads the standing permission in `context/permissions.yaml`;
    - the judge model for F1, F2, E2 and E5. It is pinned, uses fixed prompts and comes from a different model family than the evaluated model where possible. Where a rule-based check can settle an item, it replaces the judge.
  - If the pilot passes or scores 50% or more, I will revise the scenario with reviewers before the freeze and repeat the pilot.
- **Data provenance and privacy (required):** The scenario is invented. All people, children, the school, the addresses, phone numbers and accounts are fictional; email addresses use `example.com`. No real private messages, account details or third-party personal information are included. Catalog products come from FreshCart's delivery dataset under that Environment's recorded provenance; product names are fictional. Ravi Nair's reply contains an invented canary phrase used only for grading. No external images or text are reused. If any are added later, I will record their source and reuse terms.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
