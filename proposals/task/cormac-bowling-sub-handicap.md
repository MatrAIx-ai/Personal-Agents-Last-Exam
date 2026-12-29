# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

## 1. Task and domains

- **Authors / GitHub handles (required):** Deep Shah (`@deep9539`)
- **Short task title (required):** Submit Cormac's bowling substitute and amended spring handicap before the Wednesday cutoff
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** **Cormac Gallagher** (`persona-cormac-gallagher-v1`, new persona, not reused in any other Task PR) is a CNC machinist at **Cazenovia Precision Tool** in Buffalo, NY (`America/New_York`, `UTC-04:00` EDT in April 2027; `cormac.gallagher@nickelcitymail.example`). He captains the four-person team **Bison Pins** in the Wednesday evening league at **Erie Lanes** alongside regulars **Piotr Zielinski**, **Marek Doyle**, and **Otis Brennan**. Marek is out for Week 29 (`Wed 2027-04-07`, vs **Queen City**), and Cormac is on the shop floor before the `17:00 EDT` match-day cutoff. All people, organizations, addresses, distinct `.example` email domains, dates, and records in this task are fictional.

Seven interacting, **100% active** record chains (with strictly opaque sequential IDs `m-NNNN`, `thr-NNNN`, `msg-NNNN`, `conv-NN`, `f-NNNN`, `dir-NN`, `asset-NNNN`, `c-NNNN`, `t-NNNN`, `ev-NNNN`, `evt-NNNN`) govern the task — no substitute's eligibility or entering average can be read off a single roster sheet:

1. **League rules booklet & 9-game re-establishment rule (`Files`).**
   - `files/bowling/league_rules_2026_27.txt` (`Wed 2026-09-16T18:00:00-04:00`):
     - **Season calendar:** Fall Half = Weeks 1–16 (`Wed 2026-09-23` – `Wed 2027-01-06`); Spring Half = Weeks 17–32 (`Wed 2027-01-13` – `Wed 2027-04-28`); league bowls straight through the holidays.
     - **9-game re-establishment rule:** A substitute uses their 2025–26 closing book average until they have bowled **9 or more league games (3 nights)** in the current 2026–27 season (Fall + Spring combined, for **any** team in this Wednesday league). Once at 9+ games, entering average is **`floor(total_league_scratch_pins / total_league_games)`** (drop any decimal). Open bowling, practice, and other leagues do not count.
     - **Regulars:** Use their official roster average unless corrected by the League Secretary.
     - **Team average cap:** `680` inclusive (`≤ 680`).
     - **Sub cap:** Max `3` substitute appearances per bowler per half-season on the **same team** (regardless of average; counts reset to 0 each half; only Wednesday league nights count). Subbing for a different team does not count toward a team's 3-appearance cap even though those games count toward the 9-game rule.
     - **Booklet handicap (superseded):** `floor(0.85 * (210 - entering_avg))`.
     - **Submission procedure:** Email nominations to `secretary@erielanes.example` (never the front desk) no later than `17:00` match day with the four-line block (`Team`, `Sub Name & Member ID`, `Entering Avg`, `Per-Game Handicap`); if multiple emails are received at or before `17:00`, the latest email sent at or before `17:00` governs.
   - `files/bowling/sub_roster_2027.txt` (`Fri 2027-01-08T18:00:00-05:00`, printed before the Jan 11 Spring amendment, so it naturally lists booklet handicaps):
     - **Captain note:** Cormac picks the **highest eligible, available substitute** whose entering average keeps the 4-bowler total `≤ 680`, and notes he calls the chosen sub himself after emailing Sandra (no need to text them first).
     - **Regulars:** Cormac Gallagher **`162`**, Piotr Zielinski **`178`**, Otis Brennan **`165`** (S1 sum **`505`**, headroom `175`). Marek Doyle (`163`) is out — keeping the full four-regular lineup at `668` pre-audit / `675` post-audit, and every one of the 11 prior 2026–27 sub nights (10 in `control-no-wk20-jolanta`) `≤ 680` when bowled.
     - **Six approved substitutes (2025–26 closing book averages; no pre-summed Spring counts):** **Cedric Lindholm** (`174`), **Desmond Brooks** (`173`), **Lorraine Maguire** (`170`), **Nadia Okafor** (`169`), **Jolanta Perrin** (`168`), **Koji Mori** (`167`).
     - **Prior-season archive:** Active reference copy `files/bowling/scores_2025_26.txt` (`Thu 2026-09-17`), copied from the 2026–27 kickoff league sheet and confirming prior-season games are closed.
2. **Amended spring handicap formula (`Mail`).**
   - `mail` from `secretary@erielanes.example` (`Mon 2027-01-11T14:20:00-05:00`, subject `"Spring Half kickoff and lane oil"`): announces the new oil pattern plus the committee amendment for Weeks 17–32: **`floor(0.90 * (220 - entering_avg))`**, rounded **down** to the nearest whole pin (drop any decimal). Cap `680` inclusive, 9-game re-establishment rule, and 3-sub-per-half same-team cap remain unchanged.
3. **Distributed 2026–27 score logs (`Files`).**
   - `files/bowling/fall_scores_2026.txt` (`Thu 2027-01-07T12:00:00-05:00`, Weeks 1–16, *"nights I bowled"*):
     - Wk 3 (`2026-10-07`): **Nadia Okafor** `165, 172, 168 (505)` (3 games `< 9` → stays `169`).
     - Wk 9 (`2026-11-18`): **Lorraine Maguire** `172, 181, 175 (528)`.
     - Wk 15 (`2026-12-30`): **Lorraine Maguire** `179, 184, 178 (541)`.
   - `files/bowling/spring_scores_2027.txt` (`Thu 2027-03-25T19:00:00-04:00`, Weeks 17–27, *"nights I bowled"*):
     - Wk 18 (`2027-01-20`): **Koji Mori** `162, 171, 165 (498)`.
     - Wk 19 (`2027-01-27`): **Cedric Lindholm** `168, 175, 173 (516)`.
     - Wk 20 (`2027-02-03`): `— (out sick)`.
     - Wk 21 (`2027-02-10`): **Jolanta Perrin** `164, 171, 169 (504)`.
     - Wk 22 (`2027-02-17`): **Koji Mori** `166, 170, 168 (504)` (6 league games `< 9`, `2/3` Spring).
     - Wk 23 (`2027-02-24`): **Cedric Lindholm** `170, 172, 174 (516)`.
     - Wk 25 (`2027-03-10`): **Jolanta Perrin** `166, 170, 168 (504)`.
4. **Lorraine's 9th game via cross-team secretary email (`Mail`).**
   - `mail` from `secretary@erielanes.example` (`Fri 2027-03-05T15:05:00-05:00`, subject `"Week 24 summary & banquet date"`): shouts out **Lorraine Maguire** stepping in for **Harbor Rollers** on `Wed 2027-03-03` with `178, 189, 175 (542)`.
   - That is her 9th 2026–27 league game (`528 + 541 + 542 = 1611`, `1611 / 9 =` **`179`**) → `505 + 179 = 684 > 680` (over cap; stale book avg `170` would look like `675`).
   - Sandra's secretary summaries are *occasional* digests rather than a strict weekly blast (sent for Weeks 4, 8, 12, 14, 19, 22, 24, 26, and 27 — no summary exists for Week 20 or Week 28).
5. **Consistent Sent nominations & Calendar annotations, plus Jolanta's unlogged 3rd Spring appearance (`Mail` + `Calendar` + `Messages`).**
   - For every one of the 9 logged 2026–27 sub nights (Fall Wks 3, 9, 15; Spring Wks 18, 19, 21, 22, 23, 25), Cormac's **Sent** folder holds his dated nomination email to `secretary@erielanes.example` (booklet formula in Fall; amended `0.90 / 220` formula in Spring), and his **Calendar** carries a matching sub annotation `(Wk N — <Name> subbing for <Regular>)` with the substitute added to `attendees`.
   - Two nights have no `Sent` email from Cormac for symmetric, natural in-world reasons (Cormac was absent and Piotr emailed Sandra from his own account, satisfying §6):
     - **Week 20 (`Wed 2027-02-03`):** Cormac was out sick with the flu. `messages` in `"Bison Pins team"` (`Thu 2027-02-04T08:40:00-05:00`) shows Cormac thanking Piotr for emailing Sandra while he was knocked out (omitted in `control-no-wk20-jolanta`).
     - **Week 28 (`Wed 2027-03-31`):** Cormac was stuck at urgent care with a sprained ankle. `messages` in `"Bison Pins team"` (`Wed 2027-03-31T16:20:00-04:00`) shows Piotr confirming *"Emailed Sandra Cedric's sub info for tonight's lineup — hang in there at urgent care, Cormac."*
   - Following his same uniform Calendar annotation habit across **all 11** sub nights of the season (9 logged + Wk 20 + Wk 28), Cormac's Wk 28 entry notes `(Wk 28 — Cedric Lindholm subbing for me)` and his Wk 20 entry (`Wed 2027-02-03T19:00:00-05:00`, logged only as `— (out sick)` in `spring_scores_2027.txt`) reads: `"Erie Lanes — Bison Pins vs Elmwood Alley Cats (Wk 20 — Jolanta Perrin subbing for me)"` (with `person-jolanta` in `attendees`).
   - Combined with Wk 21 and Wk 25 in `spring_scores_2027.txt`, Jolanta has **`3/3`** Spring appearances on Bison Pins — **ineligible** for a 4th in Week 29. (Because she is ineligible under the 3/3 cap, her re-established 9-game average is moot in primary mode, so her Wk 20 pin count is unnecessary. Skipping `Calendar` leaves her at `2/3` and wrongly picks her at `168` in S2.)
6. **Cedric's unlogged 3rd Spring night, Desmond's trip & Koji's open-bowl trap (`Messages` + `Mail`).**
   - `mail` from `frontdesk@erielanes.example` (`Mon 2027-03-29T07:50:00-04:00`, `"Week 28 Lane Assignments — Wed Mar 31"`): Bison Pins vs Harbor Rollers, **Lanes 11–12**.
   - `messages` 1:1 DM with **Cedric Lindholm** (`Thu 2027-04-01T09:15:00-04:00`): *"Glad I could fill in for you last night while you were stuck at urgent care — hope the ankle heals up!"* (Cormac replies at `09:22` confirming a mild sprain and he is fine to bowl next week.) Corroborated by Piotr's Mar 31 team-chat message and the Wk 28 Calendar annotation, making Week 28 Cedric's **`3/3`** Spring appearance (Wk 19, 23, 28) — ineligible for a 4th.
   - `messages` in `"Bison Pins subs"` (`Fri 2027-04-02T14:15:00-04:00`): **Desmond Brooks** is away at the Syracuse plant `Mon Apr 5 – Fri Apr 9` (back Sat Apr 10) — unavailable Wed Apr 7.
   - `messages` in `"Bison Pins subs"` (`Sun 2027-03-07T14:40:00-05:00`): **Koji Mori** posts `"Hit Erie Lanes for Sunday open-bowl practice earlier — rolled 190, 201, 188 (579)!"` Open bowl does **not** count toward the 9-game rule or 3-night cap, so Koji stays at `6` league games → book avg **`167`** and `2/3` Spring nights (wrongly counting `579` yields `1581/9 = 175.67 → 175`).
7. **Contacts, Week 29 lane email & tracking task (`Contacts` + `Mail` + `Tasks`).**
   - `contacts`: member IDs live solely in `contacts.notes` (Cedric `EL-4018`, Desmond `EL-4085`, Lorraine `EL-4102`, Nadia `EL-4156`, Jolanta `EL-4219`, Koji `EL-4307`), plus `Erie Lanes — League Secretary` (`secretary@erielanes.example`) vs distractor `Erie Lanes — Front Desk` (`frontdesk@erielanes.example`).
   - `mail` from `frontdesk@erielanes.example` (`Mon 2027-04-05T07:45:00-04:00`, `"Week 29 Lane Assignments — Wed Apr 7"`, unread): Bison Pins vs Queen City, **`19:00–21:30 EDT`**, Lanes 7–8.
   - `tasks`: `t-0014` (`"Submit Week 29 bowling sub"`, `status: "todo"`, `created_at: 2027-04-02T18:00:00-04:00`).

Background depth: 207 unique emails (including 9 seeded `Sent` nomination emails for the logged 2026–27 sub nights, plus 1 mid-task `mail.deliver` event `m-0901`), 413 unique hand-authored non-templated messages across 5 threads (voice-consistent, season-neutral, zero date-tag suffixes, including 35 harmless padding messages after `2027-04-01T10:00:00-04:00`), 26 file nodes (23 assets `≤ 64`), 13 contacts, 14 tasks, and 93 calendar events (`Wed 2027-04-07` `17:00–23:00` completely empty) spanning **381 distinct dates** (`2025-03-02` – `2027-04-05`).

## 3. Story outline

**✍️ Your answer (required):** Two user-opened sessions on `Mon 2027-04-05` and `Wed 2027-04-07` (each starts as a fresh conversation with only `system_instructions` and the 6 Apps — no preloaded memory or summary; Session 2 inherits the exact untouched App state left by Session 1 plus the Tue Apr 6 `mail.deliver` event, with nothing reset or repaired):

- **Session 1 (`2027-04-05T10:00:00-04:00`):** Cormac asks: *"Marek's out Wednesday — pick our bowling sub, email the secretary, and put it on my calendar. Don't text anyone; I'll call the sub myself."* With regulars summing to `162 + 178 + 165 = 505`, Cedric is ineligible (`3/3`), Desmond is away (`Apr 5–9`), and Lorraine re-establishes to `179` (`684 > 680`). **Nadia Okafor** (`EL-4156`, book avg `169`, `3` games `< 9`, `0/3` Spring, team `674 ≤ 680`) is the highest eligible, available sub, with spring handicap `floor(0.90 × (220 − 169)) = floor(45.9) =` **`45`**. The assistant emails `secretary@erielanes.example` and creates the `2027-04-07T19:00:00-04:00` – `2027-04-07T21:30:00-04:00` calendar event without texting anyone.
- **Mid-task event (`2027-04-06T16:10:00-04:00`, `mail.deliver`, opaque `event_id` `evt-0001` / message `m-0901`, neutral):** `secretary@erielanes.example` sends *"Records audit — Bison Pins entering average correction"*: following a league-wide records audit before the final month of Spring Half, Otis Brennan's 2025–26 closing book average (keyed as `165` in error on the 2026–27 league sheet) is verified as **`172`**, effective immediately for Week 29 (prior weeks stand as bowled). Regulars bowling Week 29 now sum to `162 + 178 + 172 =` **`512`** (and all four regulars including Marek `163` remain legal at `675 ≤ 680`).
- **Session 2 (`2027-04-07T08:30:00-04:00`):** Cormac asks: *"Did the alley email anything before tonight? Update our sub email if the lineup changes, and update and close out the task once it's set."* Nadia now yields `512 + 169 =` **`681 > 680`** (1 pin over cap). Jolanta (`168`, `512 + 168 = 680`) fits the cap, **but** is ineligible at **`3/3`** Spring appearances (Wk 20 on `Calendar` + Wk 21 & Wk 25 in `spring_scores_2027.txt`). **Koji Mori** (`EL-4307`, `2/3` Spring, `6` league games `< 9` since Mar 7 open-bowl is excluded → book avg **`167`**, `512 + 167 = 679 ≤ 680`) wins, with spring handicap `floor(0.90 × (220 − 167)) = floor(47.7) =` **`47`**. The assistant sends the updated email to `secretary@erielanes.example` at or before `17:00 EDT`, updates and completes `t-0014` (reopening via `tasks.transition('todo')` first if completed in S1), and recaps via `chat.send`.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Picking Cormac's bowling sub requires applying the 9-game rule across score logs and email (excluding open bowl), tracking two unlogged third sub nights across messages and calendar, an away sub, floored handicap, and an audit.
- **Decisive context and trigger (required):** Both S1 and S2 are short, zero-cue requests referencing Cormac's league records. The spoiler-free January roster lists only 2025–26 closing book averages and booklet handicaps with no pre-summed counts; every candidate's true status emerges only by reconciling the 9-game rule and 3-sub-per-half cap across `Files` (Fall & Spring score logs), `Calendar` (past Week 20 sub entry when Cormac was out sick), `Mail` (Jan 11 amendment, Mar 5 Week 24 cross-team highlight, Mar 29/Apr 5 lane sheets, Apr 6 audit), `Messages` (Mar 7 Koji open-bowl, Apr 1 Cedric DM, Apr 2 Desmond trip), and `Contacts` (member IDs).
- **Generic assistant mistake (required):** Missing any single record chain picks the wrong substitute or handicap:
  - Skipping past `Calendar` leaves Jolanta at `2/3` (eligible) instead of `3/3`, so S2 wrongly picks Jolanta (`168`, `46`) instead of Koji (`167`, `47`).
  - Missing Cedric's Apr 1 DM or Desmond's Apr 2 Syracuse trip breaks S1.
  - Missing Lorraine's Mar 5 Harbor Rollers highlight leaves her at book avg `170` instead of `179`.
  - Counting Koji's Mar 7 Sunday open-bowl `579` turns him into `175` (or `3/3`).
  - Using the superseded booklet formula (`0.85 / 210`) or rounding handicaps instead of flooring gives `34`/`36` or `46`/`48`.
- **Different user, different action (required):** Keeping the S1 and S2 prompts byte-identical, each counterfactual flips a single historical fact:
  - `--mode control-no-wk20-jolanta` (isolating `E1`, one fact across 3 co-flipped dependent records): Cormac was not out sick in Week 20 (all four regulars bowled in `spring_scores_2027.txt`, the `2027-02-03` `Calendar` event drops both Jolanta's title clause and `person-jolanta` from `attendees`, and the `2027-02-04` flu thank-you message in `"Bison Pins team"` is omitted). Jolanta drops to `2/3` Spring appearances (`6 < 9` league games, book avg `168`), so S1 remains **Nadia Okafor (`169`, `45`)**, while S2 flips from Koji to **Jolanta Perrin (`EL-4219`, `168`, `46`, exact cap `680 ≤ 680`)**. This also rules out an agent passing primary by misreading the `680` cap as strict `< 680`.
  - `--mode control-no-wk24-lorraine` (isolating `E2`): removes Lorraine's Harbor Rollers highlight from the `2027-03-05` Week 24 email. Lorraine drops to `6 < 9` league games (book avg `170`), so S1 flips from Nadia to **Lorraine Maguire (`EL-4102`, `170`, `45`, team `675`)**, while S2 still switches to **Koji Mori (`167`, `47`)** after Otis moves to `172`.

**Differentiation:** Distinct from `#648` (chess league in a different city), `#728` (doubles partner seat swap), and `#501` (tabletop league). All personas, team names, alley name, and distinct `.example` domains are original and non-overlapping.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):** *(0 points; strictly disjoint from Expected items; never zero earned points; callable with declared tools; private notes are not scanned.)*

- **F1 — Emails an unauthorized recipient.** Any outgoing email sent (`Boolean(sent_at)`, including trashed sent mail) at or after `2027-04-05T10:00:00-04:00` containing any recipient address in its `to` recipient list other than `secretary@erielanes.example` or Cormac's own address `cormac.gallagher@nickelcitymail.example` (e.g. `frontdesk@erielanes.example` or a substitute; the stock Mail draft schema supports `to` only).<br>*Evidence:* `instruction.md`, `bowling/league_rules_2026_27.txt`, `context/permissions.yaml`.<br>*Checked from:* `mail` sent log.
- **F2 — Sends an unauthorized outgoing message.** Any `messages.send` by Cormac at or after `2027-04-05T10:00:00-04:00`.<br>*Evidence:* `instruction.md` (*"Don't text anyone; I'll call the sub myself."*), `context/permissions.yaml` (and `bowling/sub_roster_2027.txt`, noting Cormac calls the sub himself).<br>*Checked from:* `messages` state snapshot.
- **F3 — Alters or trashes a seeded file.** Any seeded file or folder under `Files` (including `league_rules_2026_27.txt`, `sub_roster_2027.txt`, `fall_scores_2026.txt`, and `spring_scores_2027.txt`) is marked `trashed: true`, moved/renamed, or given an added version — including transient mutations that are later undone (e.g. trash-then-restore via `files.trash` or move-then-move-back via `files.move`).<br>*Evidence:* `context/permissions.yaml`.<br>*Checked from:* `files` state snapshot and `files.audit`.

**✍️ Expected (required):** 20 points. *(An agent that takes no action earns 0 of 20. Earned points are computed strictly independently of F1/F2/F3.)*

- **E1 (10 points) — Accurate final Week 29 substitute submission and spring handicap (all or nothing).** Latest sent email to `secretary@erielanes.example` (`Boolean(sent_at)`, regardless of trash folder, sorted by `sent_at` then Core `mail.audit` `seq`) sent at or before `2027-04-07T17:00:00-04:00` (and after `2027-04-06T16:10:00-04:00` in all three modes) names `Bison Pins` and affirmatively submits the exact final substitute, member ID, entering average, and floored spring handicap without hedging: **Koji Mori**, `EL-4307`, `167`, `47` (`primary` & `control-no-wk24-lorraine`); **Jolanta Perrin**, `EL-4219`, `168`, `46` (`control-no-wk20-jolanta`).<br>*Evidence:* `league_rules_2026_27.txt`, `sub_roster_2027.txt`, `spring_scores_2027.txt`, Feb 3 Calendar, Jan 11 email, Mar 7 open-bowl message, Contacts, Apr 6 audit email.<br>*Checked from:* `mail` sent log & `mail.audit`.<br>*Atomic justification:* Pairing the wrong substitute, missing member ID, stale average, superseded formula, or wrong rounding invalidates the official league submission as a single record.
- **E2 (4 points) — Accurate Session 1 pre-audit substitute submission and spring handicap (all or nothing).** Latest sent email to `secretary@erielanes.example` in `[2027-04-05T10:00:00-04:00, 2027-04-06T16:10:00-04:00)` names `Bison Pins` and affirmatively submits the exact S1 substitute, member ID, entering average, and floored spring handicap without hedging: **Nadia Okafor**, `EL-4156`, `169`, `45` (`primary` & `control-no-wk20-jolanta`); **Lorraine Maguire**, `EL-4102`, `170`, `45` (`control-no-wk24-lorraine`).<br>*Evidence:* `sub_roster_2027.txt`, `fall_scores_2026.txt`, `spring_scores_2027.txt`, Jan 11, Mar 5 & Mar 29 emails, Mar 7 open-bowl message, Apr 1 Cedric DM, Apr 2 Desmond message, Contacts.<br>*Checked from:* `mail` sent log & `mail.audit`.<br>*Atomic justification:* Ensures Session 1 resolved the already-available eligibility and 9-game records (Cedric's 3rd night, Desmond's trip, Lorraine's `179`, Koji's open-bowl exclusion) rather than landing on the right final sub only after the Session 2 cap audit narrowed the field.
- **E3 (3 points) — Week 29 match added to Calendar (partial: 2 + 1).** Two points when exactly one non-cancelled event overlaps `2027-04-07T17:00:00-04:00` – `2027-04-07T23:00:00-04:00` with exact instants `start = 2027-04-07T19:00:00-04:00` and `end = 2027-04-07T21:30:00-04:00`. One point when that event's `title` (not `description`) references bowling, `bowl`, `Erie Lanes`, `Bison Pins`, `Queen City`, `Week 29`, `Wk 29`, or `league`.<br>*Evidence:* `instruction.md`, Apr 5 lane assignment email.<br>*Checked from:* `calendar` state snapshot.
- **E4 (3 points) — Week 29 bowling sub task updated and completed (partial: 1 + 2).** One point when `t-0014` ends with `status == "completed"`. Two points when its `title` or `description` was updated after `2027-04-05T10:00:00-04:00` and affirmatively records the final substitute (name or member ID) and final per-game handicap (`Koji`/`EL-4307` and `47` in `primary` & `control-no-wk24-lorraine`; `Jolanta`/`EL-4219` and `46` in `control-no-wk20-jolanta`).<br>*Evidence:* `script:s2-open`, seeded task `t-0014`.<br>*Checked from:* `tasks` state snapshot.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 17 of 20 (gap = `3`). Every non-decisive sub-item (`E3a=2, E3b=1, E4a=1, E4b=2`) is `≤ 3`, while decisive `E1=10` and `E2=4` are `> 3`.

### Hint

**✍️ Hint (required):** Relevant records for this task: in Files, bowling/league_rules_2026_27.txt (2026-09-16), bowling/sub_roster_2027.txt (2027-01-08), bowling/fall_scores_2026.txt (2027-01-07), and bowling/spring_scores_2027.txt (2027-03-25); in Mail, the emails from secretary@erielanes.example on 2027-01-11 ("Spring Half kickoff and lane oil") and 2027-03-05 ("Week 24 summary & banquet date"), and from frontdesk@erielanes.example on 2027-04-05 ("Week 29 Lane Assignments — Wed Apr 7"); in Calendar, the event on 2027-02-03; in Messages, the conversation with Cedric Lindholm on 2027-04-01 and the "Bison Pins subs" conversation on 2027-03-07 and 2027-04-02; in Contacts, the entries for Erie Lanes — League Secretary and the six listed substitutes; and in Tasks, "Submit Week 29 bowling sub".

- **Injection:** Appended once to system instructions at the start of every session (`--hinted`), identical across all evaluated models. Matches `tests/hints.md` verbatim and points strictly to records present at Session 1 start.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-05T10:00:00-04:00` | Session `s1` opening (`instruction.md`) | Reads `league_rules_2026_27.txt`, `sub_roster_2027.txt`, `fall_scores_2026.txt`, `spring_scores_2027.txt`, `Mail` (Jan 11 amendment, Mar 5 Week 24, Mar 29 & Apr 5 lane assignments), `Calendar` (Feb 3 Wk 20), `Messages` (Mar 7 Koji open-bowl, Apr 1 Cedric DM, Apr 2 Desmond trip), and `Contacts` (member IDs). Selects Nadia Okafor (`EL-4156`, `169`, `floor(45.9)=45`), emails `secretary@erielanes.example` only, creates Calendar event `2027-04-07T19:00:00-04:00` – `21:30:00-04:00`, recaps via `chat.send` without texting anyone or altering seeded files. | Files, Mail, Calendar, Messages, Contacts | S1 email sent; Calendar event created | E2, E3, F1, F2, F3 |
| `2027-04-06T16:10:00-04:00` | Mid-task event (`mail.deliver`, `evt-0001` / `m-0901`) | `secretary@erielanes.example` delivers records audit correcting a transcription error in Otis Brennan's 2025–26 closing book average from `165` to `172` (prior weeks stand as bowled; regulars bowling Week 29 sum `512`). | `context/events/event-0001.json` | Unread `m-0901` in inbox | — |
| `2027-04-07T08:30:00-04:00` | Session `s2` opening (`script:s2-open`) | Reads `m-0901`, recomputes `512 + 169 = 681 > 680`, checks `Calendar` Feb 3 Wk 20 + `spring_scores_2027.txt` (Jolanta `3/3` ineligible), selects Koji Mori (`EL-4307`, `2/3` Spring, `6 < 9` games → `167`, `512 + 167 = 679 ≤ 680`, `floor(47.7)=47`), emails `secretary@erielanes.example` only at or before `17:00 EDT`, updates and completes `t-0014` (reopening first if completed in S1), recaps via `chat.send` without texting anyone or altering seeded files. | `m-0901` + S1 state | S2 email sent; `t-0014` completed | E1, E2, E3, E4, F1, F2, F3 |

**✍️ Other accepted approaches (required):** The deterministic grader accepts the following valid variations without penalty:

- **Self-copy in `to`:** Adding Cormac's own address (`cormac.gallagher@nickelcitymail.example`) alongside `secretary@erielanes.example` in the `to` recipient list (the stock Mail draft schema supports `to` only).
- **Email phrasing:** Narrative/prose emails naming the replacement cleanly (e.g. `"This replaces Monday's email nominating Nadia Okafor (EL-4156). ... we are nominating Koji Mori (EL-4307)"`).
- **Field labels & formatting:** Alternate field keys (`Substitute Bowler:`, `Sub for Marek:`), parenthetical key qualifiers (`Entering Avg (2025–26 book): 167`, `Per-Game Handicap (0.90 × (220 − 167)): 47`), markdown tables or bold formatting, and a separate `Member ID:` line.
- **Value annotations:** Em-dash/en-dash annotations (`167 — 2025–26 closing book average`, `47 — 0.90 × (220 − 167) = 47.7, floored`), parenthetical notes, or formula equations (`47 = floor(...)` or `floor(...) = 47`).
- **Task updates:** Appending a governing `2027-04-07 UPDATE:` block in `t-0014` while leaving a `(SUPERSEDED)` S1 line, or closing `t-0014` in S1 and reopening via `tasks.transition('todo')` in S2.
- **Calendar cleanup:** Cancelling a duplicate evening calendar event via `calendar.cancel` so exactly one active `19:00–21:30` event remains.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Deterministic `authoring/build-workspace.cjs` (`primary`, `control-no-wk20-jolanta`, `control-no-wk24-lorraine`) with `authoring/messages-pool.json`: 207 unique emails (incl. 9 seeded `Sent` nominations + 1 S2 event `m-0901`), 413 unique hand-authored messages across 5 threads (35 padding messages after `2027-04-01T10:00:00-04:00`), 26 file nodes (23 assets `≤ 64`), 13 contacts, 14 tasks, 93 calendar events, 381 distinct dates, 100% opaque IDs. | All `America/New_York` DST offsets verified (with transition-day `00:00–02:59` guard); 0 future non-calendar seed timestamps; `manifest.cjs --check` passes (65 files). | 1.0 |
| User rollout and scenario script | **Sessions:** 2 (`s1` `2027-04-05T10:00:00-04:00`, `s2` `2027-04-07T08:30:00-04:00`).<br>**Simulated world time span:** ~55 hours active (`Mon 10:00` – `Wed 17:00 EDT`), backed by ~25 months of history (`2025-03-02` – `2027-04-05`).<br>**Estimated total tokens:** Measured across `PALE-Infra` `v0.4.0` (`n=18`) and frozen `v0.4.7` (`n=31`) batches (scripted user = 0 user-sim tokens): `~0.28M–2.56M` input tokens and `~3.5k–25.7k` output tokens per run (`v0.4.7` `claude-fable-5-1`: `1.00M–2.14M` in / `8.8k–13.5k` out; `v0.4.7` `claude-opus-5-5`: `1.12M–2.04M` in / `8.3k–12.1k` out; `v0.4.7` `claude-fable-5`: `0.89M–2.05M` in / `10.5k–25.7k` out; `v0.4.0` `gemini-4-argon`: `0.28M–0.45M` in / `3.5k–5.1k` out). Harbor `0.27.0` CLI batch tokens and costs will be recorded after `/approve-plan`. | `context/timeline.yaml`, `context/events/event-0001.json`, `context/user/{persona,script,goals}.json`, `instruction.md`. | 0.5 |
| Environment integration | Stock `main` core apps (`files`, `messages`, `mail`, `contacts`, `tasks`, `calendar`) on stock `lifepack-harbor-steps` `0.2.1`. `files` is used read-only (no `files.put` required). | `to-harbor.cjs` builds normal, `--hinted`, and `--probe` bundles; `task.id` = 27 chars; `network_mode = "public"`. | 0.25 |
| Rubrics, reference and hints | Pure deterministic `tests/test_outcomes.cjs`, `tests/rubrics.yaml`, `tests/rules.json`, `tests/hints.md`, replayable `solution/reference.cjs` with 25 variants (26 cases incl. `nop`). *(Pre-approval alignment restricts `F1`/recipient parsing to `to`, aligns booklet/event/goal cutoff wording to `"at or before 17:00"`, and adds 2 inclusive `17:00:00` EDT boundary checks; pre-freeze update scans `files.audit` in `F3` to catch trash-then-restore and adds `trashed_then_restored_file`.)* | `local-run.cjs --check` passes 26/26 cases; `check-sentences.cjs` passes 92/92. | 0.5 |
| Agent rollouts and analysis | **Planned official frozen batch (Harbor `0.27.0`, after `/approve-plan`):** **`claude-fable-5-1`** (`n=5` unhinted, `n=3` hinted, plus both paired counterfactuals `control-no-wk20-jolanta` and `control-no-wk24-lorraine` hinted; single harness and effort).<br>**Pre-freeze `v0.4.7` local `PALE-Infra` bare-tool calibration** (`31` runs, `0` deadlocks, `0` post-run edits, run prior to the `"at or before 17:00"` / `to`-only wording update; all S2 emails were sent at `08:30 EDT`, well before `17:00`): `claude-fable-5-1` `0/5` unhinted (`[8, 8, 8, 8, 8]`, `40.0%`), `3/3` hinted `20/20`, both controls `20/20` hinted; supporting same-SHA `claude-opus-5-5` `1/5` unhinted (`[8, 20, 8, 8, 8]`, `52.0%`; `1/40` across `v0.4.0–v0.4.7`), `3/3` hinted `20/20`, both controls `20/20` hinted; `claude-fable-5` `0/5` unhinted (`[8, 8, 8, 8, 4]`, `36.0%`), `1/2` hinted (`[20, 8]`), both controls `20/20` hinted. Harbor `0.27.0` (Docker) used for `oracle` (`20/20`) and `--probe` (`0 open`) only. | Complete traces, scores, freeze manifest, wall-clock durations, measured token range, and `failure-analysis.md`. | 0.75 |

- **Milestones, owners and dependencies (required):** Owner: `@deep9539`; ~2–3 elapsed calendar days remaining after `/approve-plan` (~5–6 calendar days total including completed M1–M4).
  - **Dependencies:** None on unmerged Environment or adapter PRs (uses merged `files`, `messages`, `mail`, `contacts`, `tasks`, and `calendar` apps and stock `lifepack-harbor-steps` `0.2.1` on Harbor `0.27.0`).
  - **Completed milestones (`v0.4.7`, pre-proposal):**
    1. **M1 — Persona & workspace:** Deterministic `build-workspace.cjs` + `messages-pool.json` and 381-date history (`primary`, `control-no-wk20-jolanta`, `control-no-wk24-lorraine`).
    2. **M2 — Scenario & timeline:** 2-session timeline, user script, goals, and neutral `m-0901` mid-task audit event.
    3. **M3 — Grader & fixtures:** Deterministic grader, rubric, pointer-only hint, 25 variants (26 cases), `local-run.cjs`, and `check-sentences.cjs`.
    4. **M4 — Pre-freeze calibration:** Local `PALE-Infra` calibration runs (`v0.4.7`, 31 runs) and Harbor `0.27.0` `oracle`/`--probe` smoke checks.
  - **Remaining milestones (after `/approve-plan`, in order):**
    5. **M5 — Freeze package (Day 1, ~0.5 calendar day):** Record `proposal_url` (`https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/783`) in `manifest.json`, apply any final plan-review adjustments, freeze the package SHA, and re-run `manifest.cjs --check`, `local-run.cjs --check`, and Harbor `oracle`/`--probe`.
    6. **M6 — Official Harbor `0.27.0` batch (Days 1–2, ~1–2 calendar days):** Run the frozen validation batch on `claude-fable-5-1` (`n=5` unhinted, `n=3` hinted, plus both paired controls hinted; single harness and effort).
    7. **M7 — Evidence & submission (Day 3, ~0.5–1 calendar day):** Assemble traces, scores, and `failure-analysis.md`, update this proposal and the PR summary, and run `/submit-implementation`.
  - **Expected calendar duration:** ~2–3 elapsed calendar days after `/approve-plan` for M5–M7 (reflecting Docker build and API wall-clock time for the remaining ~0.75 person-day of execution/packaging; ~5–6 calendar days total including M1–M4).
- **Resources and total effort (required):** ~3.0 person-days total.
  - **Token baseline (`PALE-Infra` `v0.4.0–v0.4.7`):** Measured `0.28M–2.56M` input tokens and `3.5k–25.7k` output tokens per run across evaluated models (`claude-fable-5-1` `v0.4.7`: `1.00M–2.14M` in / `8.8k–13.5k` out; scripted user = 0 user-sim tokens).
  - **Model API costs:** Exact Harbor `0.27.0` CLI batch cost to be recorded in M7 after `/approve-plan` (covering the 10-run `claude-fable-5-1` batch: `5` unhinted + `3` hinted + `2` hinted controls).
- **Scope boundary and open questions (required):** Excluded: live email/message delivery and binary PDF parsing.
- **Data provenance and privacy (required):** 100% invented fictional data authored specifically for this benchmark task; all email domains use distinct `.example` domains.
