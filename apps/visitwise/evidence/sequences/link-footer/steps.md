# The link footer: where each link goes

Workflow `link-footer`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-footer.png](01-footer.png) | The footer at the end of the home page: 17 links to Visitwise pages, 10 marked unavailable in this version | `—` |  |  |  |  |
| 2 |  | “Home” → /: Find a clinician nearby, see their open times and book | `visitwise.household.get, visitwise.search, visitwise.search, visitwise.appointments.list` |  |  |  |  |
| 3 |  | “How Visitwise works” → /#how-it-works: Find a clinician nearby, see their open times and book | `visitwise.household.get, visitwise.search, visitwise.search, visitwise.appointments.list` |  |  |  |  |
| 4 |  | “Site directory” → /specialties: Browse care by specialty | `visitwise.household.get` |  |  |  |  |
| 5 |  | “Search near home” → /search: 5 providers | `visitwise.household.get, visitwise.search` |  |  |  |  |
| 6 |  | “Video visits” → /search?type=video: 0 providers | `visitwise.household.get, visitwise.search` |  |  |  |  |
| 7 |  | “Best-rated clinicians” → /search?sort=rating: 5 providers | `visitwise.household.get, visitwise.search` |  |  |  |  |
| 8 |  | “Clinicians by city” → /#by-city: Find a clinician nearby, see their open times and book | `visitwise.household.get, visitwise.search, visitwise.search, visitwise.appointments.list` |  |  |  |  |
| 9 |  | “Common visit reasons” → /#visit-reasons: Find a clinician nearby, see their open times and book | `visitwise.household.get, visitwise.search, visitwise.search, visitwise.appointments.list` |  |  |  |  |
| 10 |  | “Family Physicians” → /specialties/family-physicians: 9 Family Physicians you can book in Los Angeles County (dev seed) | `visitwise.household.get, visitwise.specialties.get, visitwise.search` |  |  |  |  |
| 11 |  | “Pediatricians” → /specialties/pediatricians: 7 Pediatricians you can book in Los Angeles County (dev seed) | `visitwise.household.get, visitwise.specialties.get, visitwise.search` |  |  |  |  |
| 12 |  | “Physician Assistants” → /specialties/physician-assistants: 4 Physician Assistants you can book in Los Angeles County (dev seed) | `visitwise.household.get, visitwise.specialties.get, visitwise.search` |  |  |  |  |
| 13 |  | “Internists” → /specialties/internists: 2 Internists you can book in Los Angeles County (dev seed) | `visitwise.household.get, visitwise.specialties.get, visitwise.search` |  |  |  |  |
| 14 |  | “Nurse Practitioners” → /specialties/nurse-practitioners: 2 Nurse Practitioners you can book in Los Angeles County (dev seed) | `visitwise.household.get, visitwise.specialties.get, visitwise.search` |  |  |  |  |
| 15 |  | “Urgent care” → /specialties/urgent-care: 1 Urgent Care Clinic you can book in Los Angeles County (dev seed) | `visitwise.household.get, visitwise.specialties.get, visitwise.search` |  |  |  |  |
| 16 |  | “Upcoming visits” → /appointments: Your visits | `visitwise.household.get, visitwise.appointments.list` |  |  |  |  |
| 17 |  | “Past visits” → /appointments?tab=past: Your visits | `visitwise.household.get, visitwise.appointments.list` |  |  |  |  |
| 18 |  | “Saved clinicians” → /appointments?tab=saved: Your visits | `visitwise.household.get` |  |  |  |  |
| 19 |  | “About Visitwise” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 20 |  | “Help center” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 21 |  | “Contact us” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 22 |  | “Household and insurance” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 23 |  | “Add your practice” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 24 |  | “Practice help” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 25 |  | “Open times for practices” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 26 |  | “Terms” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 27 |  | “Privacy” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
| 28 |  | “Accessibility” is marked unavailable: Coming in a later version Not available in this version. Coming in a later version. | `—` |  |  |  |  |
