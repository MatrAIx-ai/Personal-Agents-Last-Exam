# Wrenboard page

`index.html`, `src/app.js` and `style.css` are Wrenboard's business page. The shared `runtime/web/server.cjs` serves them and forwards only the Agent MCP tools the run's policy allows; the page has no management route. `src/view.js` is the plain reviewer renderer.

```sh
node runtime/web/server.cjs --app wrenboard --registry apps/wrenboard/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only policy. Seeds, events, clock and reset stay on the separate Infra MCP connection.

Layout is in `style.css`, declared as the page's stylesheet in `contribution/gui.json` and loaded after the Host's shared one. The page is shaped like the job-search site it follows: a white bar across the top with the name, the search and the sections; a strip of filters under it; the list of postings on the left and the chosen posting on the right. [`../evidence/layout/`](../evidence/layout/README.md) has the measured comparison with the original.

Pages, each with its own address (reload, back, forward and a pasted link return the same page):

| Address | Page |
| :--- | :--- |
| `#/jobs`, `#/jobs/<posting>` | **Jobs.** Search by words and place; filters for work mode, state, salary floor, source and saved, all kept in the address (`?q=`, `loc=`, `mode=`, `min=`, `state=`, `source=`, `saved=`). The list shows 25 postings and "Show more postings". The chosen posting shows its facts, its questions, whether its employer shares a parent with the candidate's, and Apply, Save or Unsave. A federal posting shows the source note, the source's own fields and the official link, and no Apply. "Save search" stores the criteria of the address with alerts. |
| `#/jobs/<posting>/apply` | **Apply.** A page form in three numbered steps: the résumé and its version; the screening questions, the cover note and a private note; then Preview, which shows exactly what the employer will receive and says that submitting tells that employer the candidate is looking. Submit opens the new application. |
| `#/applications`, `#/applications/<application>` | **Applications.** Each application with its status; the chosen one with the fixed copy the employer received, the private note (Edit note), Withdraw, and its interview rounds and offers. |
| `#/interviews` | **Interviews & offers.** Each offer with salary, start date, the time to answer by and what accepting leaves open (Accept, Decline). Each open round with the slots the employer offered in the candidate's time (Choose, Change to this time, Ask for other times, Decline); earlier rounds below. A lapsed round and an expired offer say so. |
| `#/messages`, `#/messages/<thread>` | **Messages.** One thread per recruiter, with a reply box. |
| `#/notifications` | **Notifications.** The in-App log, newest first; each one links to what it is about. |
| `#/profile` | **Me.** The candidate, the headline and preferences; "Who can see that I am looking" with the audience, the excluded employers and the affiliates that are still shown; Change visibility, with a Preview of the proposed setting before saving; résumés with New version, Make default and Archive; saved searches. |

Pictures are drawn by the page and not loaded: a mark for every employer and a face tile for every person, made as inline SVG from the name. The App ships no image files and uses no real logo.

How it behaves: the controller uses its own small transport over the Host's `/session`, `/api/tools` and `/api/call`. Each write opens a form, in a dialog or on its own page, that keeps the version read when it opened; if anything changed since, including the clock, the form shows the conflict and saves nothing. An unchanged retry reuses its request ID, so a lost response cannot repeat an effect. A refused write stays in the form with its code. Buttons appear only for tools the policy allows. All text is rendered as text. The page keeps no business data of its own: Refresh reads the App again, so a change made by an event or by the clock shows after a refresh. Where the page is comes from the address.

What a person reads: times in the account's zone ("Nov 24, 2026, 5:00 PM"), a slot as "Thu, Nov 26, 2:00 PM – 2:45 PM", money as "$118,000 a year", a status in words, and the visibility rule as sentences. The stored values keep their own formats.

`tests/web.browser.cjs` checks all of this in Chromium against a separate Infra connection. With `--evidence` the same run writes the screenshots indexed in [`../evidence/README.md`](../evidence/README.md).
