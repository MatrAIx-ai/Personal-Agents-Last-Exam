# Control sweep and accessibility

Written by `apps/visitwise/tests/browser/gui.test.cjs` (with `support/sweep.cjs`) against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json`; the viewport is 1600×1000, and 390×844 for the pages marked “phone”; the browser is Chromium (Playwright 1.56.1).

- **What is exercised**: every visible control of each page, found with `getByRole`. Links and buttons are clicked, a select gets another option, a text field is typed in, and checkboxes and radios are clicked. A control that opens a menu, a popover or a dialog is opened again for each control inside it (“Inside” column).
- **Pass rule**: every action must give a visible response (the address, the page, a dialog, a form value or an App call changes) and log no console error. Controls that are not in this version are aria-disabled and must do nothing.
- **Families**: a family of repeating controls (provider rows, day cells, A–Z links, map pins, open times, the radios of one group) with more than 5 members is sampled: the first, the middle and the last (“Family” column: “2 of 14, sampled”).
- **Already exercised elsewhere**: the header and footer are the same on every page, so their controls are exercised on the first page that shows them. A dialog with several openers (the plan picker) has its controls exercised through the first one; each opener is still clicked.
- **Inert**: controls inside an inert container are counted and not exercised.
- **Not here**: error states (taken slot, ended hold, out of network, stale conflict) are exercised in their own sequences.

## Totals

| Page | Controls visible | Families | Rows exercised | Already exercised elsewhere | Inert | Seconds |
|---|---|---|---|---|---|---|
| Home | 132 | 52 | 84 | 91 | 0 | 120.9 |
| Results | 88 | 33 | 65 | 20 | 0 | 78.3 |
| Results with a plan, page 2 where there is one | 87 | 33 | 29 | 39 | 0 | 36.2 |
| Results, no match | 64 | 33 | 20 | 42 | 0 | 23.1 |
| Provider profile | 64 | 36 | 45 | 7 | 0 | 82.1 |
| Specialties | 112 | 17 | 7 | 27 | 0 | 9.2 |
| Specialty | 268 | 214 | 210 | 118 | 0 | 452.1 |
| Booking | 62 | 34 | 27 | 13 | 0 | 58.4 |
| Appointments, upcoming | 50 | 16 | 9 | 13 | 0 | 14.3 |
| Appointments, past | 92 | 15 | 6 | 13 | 0 | 13.2 |
| Appointments, saved clinicians | 44 | 16 | 9 | 13 | 0 | 19.4 |
| Appointment | 43 | 19 | 8 | 13 | 0 | 10 |
| Not found (clinician) | 36 | 12 | 1 | 13 | 0 | 3.6 |
| Not found (path) | 36 | 12 | 1 | 13 | 0 | 3 |
| Home (phone, 390 px): header and footer | 31 | 7 | 4 | 8 | 0 | 12.4 |
| Results (phone, 390 px): header and footer | 35 | 11 | 4 | 12 | 0 | 27 |

**529 control actions, 0 failed.** Disabled controls: 9; out-of-scope (aria-disabled) controls: 20.

## Controls

| # | Page | Control | Inside | Family | Action | Result |
|---|---|---|---|---|---|---|
| 1 | Home | link “Visitwise home” |  |  | click | calls household.get, search, appointments.list |
| 2 | Home | link “Appointments” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 3 | Home | link “Help” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 4 | Home | link “For practices” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 5 | Home | link “Find a visit” |  |  | click | opens /search (“5 providers”); calls household.get, search |
| 6 | Home | link “See all 1 clinician” |  |  | click | opens /search (“1 provider”); calls household.get, search |
| 7 | Home | link “Dr. Natalie Marino, MD” |  | 1 of 8, sampled | click | opens /doctor/prv-z462768 (“Dr. Natalie Marino, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 8 | Home | link “See all 3 clinicians” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 9 | Home | link “Dr. Reut Pagi, MD” |  | 5 of 8, sampled | click | opens /doctor/prv-z340286 (“Dr. Reut Pagi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 10 | Home | link “See open times” |  | 8 of 8, sampled | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 11 | Home | link “All specialties, A to Z” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 12 | Home | link “Family Physicians” |  |  | click | opens /specialties/family-physicians (“9 Family Physicians you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 13 | Home | link “Pediatricians” |  |  | click | opens /specialties/pediatricians (“7 Pediatricians you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 14 | Home | link “Physician Assistants” |  |  | click | opens /specialties/physician-assistants (“4 Physician Assistants you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 15 | Home | link “Internists” |  |  | click | opens /specialties/internists (“2 Internists you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 16 | Home | link “Nurse Practitioners” |  |  | click | opens /specialties/nurse-practitioners (“2 Nurse Practitioners you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 17 | Home | link “Urgent care” |  |  | click | opens /specialties/urgent-care (“1 Urgent Care Clinic you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 18 | Home | link “Browse specialties” |  | 1 of 3 | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 19 | Home | link “See clinicians near you” |  | 2 of 3 | click | opens /search (“5 providers”); calls household.get, search |
| 20 | Home | link “See today’s open times” |  | 3 of 3 | click | opens /search (“1 provider”); calls household.get, search |
| 21 | Home | link “All appointments” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 22 | Home | link “Dec 21, 2026 at 8:30 AM Dr. Daniel J Lee, DO · Follow-up visit For Hui Booked” |  |  | click | opens /appointments/appt-0028 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 23 | Home | link “Dec 29, 2026 at 11:15 AM Dr. Parisa Khorsandi, MD · Pediatric Follow Up For Leo Booked” |  |  | click | opens /appointments/appt-0029 (“Pediatric Follow Up with Dr. Parisa Khorsandi, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 24 | Home | link “Manage saved” |  |  | click | opens /appointments (“Your visits”); calls household.get |
| 25 | Home | link “Dr. Parisa Khorsandi, MD Pediatrician” |  |  | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 26 | Home | link “Dr. Daniel J Lee, DO Family Physician” |  |  | click | opens /doctor/prv-z601676 (“Dr. Daniel J Lee, DO”); calls household.get, providers.get, reviews.list, providers.availability |
| 27 | Home | link “Dr. Daniel Maghen, MD Pediatrician” |  |  | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 28 | Home | link “Arleta” |  | 1 of 11, sampled | click | opens /search (“5 providers”); calls household.get, search |
| 29 | Home | link “Montebello” |  | 6 of 11, sampled | click | opens /search (“10 providers”); calls household.get, search |
| 30 | Home | link “Winnetka” |  | 11 of 11, sampled | click | opens /search (“3 providers”); calls household.get, search |
| 31 | Home | link “Family Physicians” |  |  | click | opens /specialties/family-physicians (“9 Family Physicians you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 32 | Home | link “Heartburn or acid reflux” |  | 1 of 36, sampled | click | opens /search (“1 provider”); calls household.get, search |
| 33 | Home | link “Pediatricians” |  |  | click | opens /specialties/pediatricians (“7 Pediatricians you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 34 | Home | link “Physician Assistants” |  |  | click | opens /specialties/physician-assistants (“4 Physician Assistants you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 35 | Home | link “Annual Physical” |  | 19 of 36, sampled | click | opens /search (“1 provider”); calls household.get, search |
| 36 | Home | link “Internists” |  |  | click | opens /specialties/internists (“2 Internists you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 37 | Home | link “More about internists” |  | 36 of 36, sampled | click | opens /specialties/internists (“2 Internists you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 38 | Home | link “Home” |  | 1 of 25, sampled | click | calls household.get, search, appointments.list |
| 39 | Home | link “Pediatricians” |  | 13 of 25, sampled | click | opens /specialties/pediatricians (“7 Pediatricians you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 40 | Home | link “Open times for practices” |  | 25 of 25, sampled | click | nothing happens: not in this version (“Coming in a later version”) |
| 41 | Home | link “Terms” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 42 | Home | link “Privacy” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 43 | Home | link “Accessibility” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 44 | Home | link “Site directory” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 45 | Home | button “Browse” |  |  | click | menu opens |
| 46 | Home | menuitem “Acupuncturists” | Browse | 1 of 9, sampled | click | opens /specialties/acupuncturists (“0 Acupuncturists you can book in Los Angeles County (dev seed)”); menu closes; calls household.get, specialties.get, search |
| 47 | Home | menuitem “Nurse Practitioners” | Browse | 5 of 9, sampled | click | opens /specialties/nurse-practitioners (“2 Nurse Practitioners you can book in Los Angeles County (dev seed)”); menu closes; calls household.get, specialties.get, search |
| 48 | Home | menuitem “All specialties, A to Z” | Browse | 9 of 9, sampled | click | opens /specialties (“Browse care by specialty”); menu closes; calls household.get |
| 49 | Home | button “Hui” |  |  | click | menu opens |
| 50 | Home | menuitem “Appointments” | Hui | 1 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get, appointments.list |
| 51 | Home | menuitem “Saved providers” | Hui | 2 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get |
| 52 | Home | menuitem “Household and insurance” | Hui | 3 of 4 | click | nothing happens: not in this version (“Coming in a later version”) |
| 53 | Home | menuitem “Sign out” | Hui | 4 of 4 | click | nothing happens: not in this version (“Coming in a later version”) |
| 54 | Home | button “In-person visit” |  |  | click | calls household.get, search, appointments.list |
| 55 | Home | button “Video visit” |  |  | click | address becomes /?type=video; calls household.get, search, appointments.list |
| 56 | Home | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 57 | Home | button “Close” | Insurance plan |  | click | dialog closes |
| 58 | Home | button “Hui (you): Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 59 | Home | button “Haoran · Partner: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 60 | Home | button “Mia · Child: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 61 | Home | button “Leo · Child: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 62 | Home | button “I’ll pay for myself” | Insurance plan |  | click | dialog closes |
| 63 | Home | button “Cancel” | Insurance plan |  | click | dialog closes |
| 64 | Home | option “Aetna” | Insurance plan | 1 of 5 | click | already selected (no change expected) |
| 65 | Home | option “BlueCross BlueShield” | Insurance plan | 2 of 5 | click | page updates in place |
| 66 | Home | option “Cigna” | Insurance plan | 3 of 5 | click | page updates in place |
| 67 | Home | option “Medicare” | Insurance plan | 4 of 5 | click | page updates in place |
| 68 | Home | option “UnitedHealthcare” | Insurance plan | 5 of 5 | click | page updates in place |
| 69 | Home | option “Aetna · PPO PPO” | Insurance plan |  | click | dialog closes |
| 70 | Home | button “Search” |  |  | click | opens /search (“3 in-network providers”); calls household.get, search |
| 71 | Home | button “Plans from Aetna” |  |  | click | dialog “Choose your insurance” opens |
| 72 | Home | button “Plans from BlueCross BlueShield” |  |  | click | dialog “Choose your insurance” opens |
| 73 | Home | button “Plans from Cigna” |  |  | click | dialog “Choose your insurance” opens |
| 74 | Home | button “Plans from Medicare” |  |  | click | dialog “Choose your insurance” opens |
| 75 | Home | button “Plans from UnitedHealthcare” |  |  | click | dialog “Choose your insurance” opens |
| 76 | Home | button “All 5 carriers” |  |  | click | dialog “Choose your insurance” opens |
| 77 | Home | button “Choose your plan” |  |  | click | dialog “Choose your insurance” opens |
| 78 | Home | button “Earlier cards” |  | 1 of 2 | none (disabled) | disabled |
| 79 | Home | button “More cards” |  | 1 of 2 | none (disabled) | disabled |
| 80 | Home | button “Earlier cards” |  | 2 of 2 | none (disabled) | disabled |
| 81 | Home | button “More cards” |  | 2 of 2 | none (disabled) | disabled |
| 82 | Home | button “Add your practice” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 83 | Home | textbox “What care you need” |  |  | type “Derm” | value set |
| 84 | Home | textbox “ZIP code” |  |  | type “90064” | value set |
| 85 | Results | link “Visitwise home” |  |  | click | opens / (“Find a clinician nearby, see their open times and book”); calls household.get, search, appointments.list |
| 86 | Results | link “Specialties” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 87 | Results | link “Appointments” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 88 | Results | link “Help” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 89 | Results | link “For practices” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 90 | Results | link “Dr. Daniel Maghen, MD” |  | 1 of 3 | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 91 | Results | link “Sat Dec 19: 2 open slots” |  | 1 of 21, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 92 | Results | link “Dr. Reut Pagi, MD” |  | 2 of 3 | click | opens /doctor/prv-z340286 (“Dr. Reut Pagi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 93 | Results | link “Thu Dec 24: 13 open slots” |  | 11 of 21, sampled | click | opens /doctor/prv-z340286 (“Dr. Reut Pagi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 94 | Results | link “Dr. Parisa Khorsandi, MD” |  | 3 of 3 | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 95 | Results | link “More times for Dr. Parisa Khorsandi, MD” |  | 21 of 21, sampled | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 96 | Results | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 97 | Results | button “Search” |  |  | click | calls household.get, search |
| 98 | Results | button “Hui” |  |  | click | menu opens |
| 99 | Results | menuitem “Appointments” | Hui | 1 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get, appointments.list |
| 100 | Results | menuitem “Saved providers” | Hui | 2 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get |
| 101 | Results | menuitem “Household and insurance” | Hui | 3 of 4 | click | nothing happens: not in this version (“Coming in a later version”) |
| 102 | Results | menuitem “Sign out” | Hui | 4 of 4 | click | nothing happens: not in this version (“Coming in a later version”) |
| 103 | Results | button “Dates” |  |  | click | menu opens |
| 104 | Results | button “From today” | Dates | 1 of 2 | click | menu closes; calls household.get, search |
| 105 | Results | button “Apply” | Dates | 2 of 2 | click | shows “Choose a day first.” |
| 106 | Results | textbox “First day” | Dates |  | type “2026-12-22” | value set |
| 107 | Results | checkbox “Only this day” | Dates |  | check | value set |
| 108 | Results | button “Visit reason” |  |  | click | menu opens |
| 109 | Results | radio “Any reason” | Visit reason | 1 of 31, sampled | click (already selected) | already selected (no change expected) |
| 110 | Results | radio “Acid Reflux / Heartburn” | Visit reason | 16 of 31, sampled | choose | address becomes /search?specialty=pediatricians&reason=acid-reflux-heartburn&zip=90034; menu closes; calls household.get, search |
| 111 | Results | radio “Athlete's Foot” | Visit reason | 31 of 31, sampled | choose | address becomes /search?specialty=pediatricians&reason=athlete-s-foot&zip=90034; menu closes; calls household.get, search |
| 112 | Results | button “Pediatrician” |  |  | click | menu opens |
| 113 | Results | radio “Any specialty” | Pediatrician | 1 of 73, sampled | choose | address becomes /search?zip=90034; menu closes; calls household.get, search |
| 114 | Results | radio “OB-GYN” | Pediatrician | 37 of 73, sampled | choose | address becomes /search?specialty=obgyns&zip=90034; menu closes; calls household.get, search |
| 115 | Results | radio “X-Ray Facility” | Pediatrician | 73 of 73, sampled | choose | address becomes /search?specialty=x-ray-facilities&zip=90034; menu closes; calls household.get, search |
| 116 | Results | button “Distance” |  |  | click | menu opens |
| 117 | Results | radio “Within 10 miles (usual)” | Distance | 1 of 4 | click (already selected) | already selected (no change expected) |
| 118 | Results | radio “Within 2 miles” | Distance | 2 of 4 | choose | address becomes /search?specialty=pediatricians&zip=90034&radius=2; menu closes; calls household.get, search |
| 119 | Results | radio “Within 5 miles” | Distance | 3 of 4 | choose | address becomes /search?specialty=pediatricians&zip=90034&radius=5; menu closes; calls household.get, search |
| 120 | Results | radio “Within 25 miles” | Distance | 4 of 4 | choose | address becomes /search?specialty=pediatricians&zip=90034&radius=25; menu closes; calls household.get, search |
| 121 | Results | button “In person or video” |  |  | click | menu opens |
| 122 | Results | radio “Either” | In person or video | 1 of 3 | click (already selected) | already selected (no change expected) |
| 123 | Results | radio “In person” | In person or video | 2 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&type=in_person; menu closes; calls household.get, search |
| 124 | Results | radio “Video visit” | In person or video | 3 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&type=video; menu closes; calls household.get, search |
| 125 | Results | button “More filters” |  |  | click | menu opens |
| 126 | Results | button “Clear” | More filters | 1 of 2 | click | menu closes; calls household.get, search |
| 127 | Results | button “Show results” | More filters | 2 of 2 | click | menu closes; calls household.get, search |
| 128 | Results | combobox “Language” | More filters | 1 of 2 | select “English (1)” | value set |
| 129 | Results | combobox “Clinician gender” | More filters | 2 of 2 | select “Female” | value set |
| 130 | Results | checkbox “Only clinicians taking new patients” | More filters |  | check | value set |
| 131 | Results | button “Sort: Soonest opening” |  |  | click | menu opens |
| 132 | Results | radio “Soonest opening” | Sort: Soonest opening | 1 of 3 | click (already selected) | already selected (no change expected) |
| 133 | Results | radio “Closest first” | Sort: Soonest opening | 2 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&sort=distance; menu closes; calls household.get, search |
| 134 | Results | radio “Best rated” | Sort: Soonest opening | 3 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&sort=rating; menu closes; calls household.get, search |
| 135 | Results | button “Earlier dates” |  |  | none (disabled) | disabled |
| 136 | Results | button “Later dates” |  |  | click | address becomes /search?specialty=pediatricians&zip=90034&from=2026-12-26; calls household.get, search |
| 137 | Results | button “1 Month Well-Baby Checkup” |  | 1 of 8, sampled | click | address becomes /search?specialty=pediatricians&reason=1-month-well-baby-checkup&zip=90034; calls household.get, search |
| 138 | Results | button “2 Month Well-Baby Checkup” |  | 5 of 8, sampled | click | address becomes /search?specialty=pediatricians&reason=2-month-well-baby-checkup&zip=90034; calls household.get, search |
| 139 | Results | button “2 Week Well Baby Checkup” |  |  | click | address becomes /search?specialty=pediatricians&reason=2-week-well-baby-checkup&zip=90034; calls household.get, search |
| 140 | Results | button “3-7 Day Well-Baby Checkup” |  |  | click | address becomes /search?specialty=pediatricians&reason=3-7-day-well-baby-checkup&zip=90034; calls household.get, search |
| 141 | Results | button “30 Month Well-Baby Checkup” |  | 8 of 8, sampled | click | address becomes /search?specialty=pediatricians&reason=30-month-well-baby-checkup&zip=90034; calls household.get, search |
| 142 | Results | button “1. Dr. Daniel Maghen, MD” |  | 1 of 3 | click | page updates in place |
| 143 | Results | button “2. Dr. Reut Pagi, MD” |  | 2 of 3 | click | page updates in place |
| 144 | Results | button “3. Dr. Parisa Khorsandi, MD” |  | 3 of 3 | click | page updates in place |
| 145 | Results | button “Zoom in” |  |  | click | page updates in place |
| 146 | Results | button “Zoom out” |  |  | click | page updates in place |
| 147 | Results | button “Re-center” |  |  | click | page updates in place |
| 148 | Results | textbox “What care you need” |  |  | type “Derm” | value set |
| 149 | Results | textbox “ZIP code” |  |  | type “90064” | value set |
| 150 | Results with a plan, page 2 where there is one | link “Dr. Daniel Maghen, MD” |  | 1 of 3 | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 151 | Results with a plan, page 2 where there is one | link “Sat Dec 19: 2 open slots” |  | 1 of 20, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 152 | Results with a plan, page 2 where there is one | link “Alice Musher, PA-C” |  | 2 of 3 | click | opens /doctor/prv-z823413 (“Alice Musher, PA-C”); calls household.get, providers.get, providers.availability, reviews.list |
| 153 | Results with a plan, page 2 where there is one | link “Thu Dec 24: 3 open slots” |  | 11 of 20, sampled | click | opens /doctor/prv-z823413 (“Alice Musher, PA-C”); calls household.get, providers.get, providers.availability, reviews.list |
| 154 | Results with a plan, page 2 where there is one | link “Dr. Parisa Khorsandi, MD” |  | 3 of 3 | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 155 | Results with a plan, page 2 where there is one | link “More times for Dr. Parisa Khorsandi, MD” |  | 20 of 20, sampled | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 156 | Results with a plan, page 2 where there is one | button “Dates” |  |  | click | menu opens |
| 157 | Results with a plan, page 2 where there is one | button “Visit reason” |  |  | click | menu opens |
| 158 | Results with a plan, page 2 where there is one | button “Specialty” |  |  | click | menu opens |
| 159 | Results with a plan, page 2 where there is one | radio “Any specialty” | Specialty | 1 of 73, sampled | click (already selected) | already selected (no change expected) |
| 160 | Results with a plan, page 2 where there is one | radio “OB-GYN” | Specialty | 37 of 73, sampled | choose | address becomes /search?specialty=obgyns&zip=90034&plan=aetna-ppo&patient=pat-001; menu closes; calls household.get, search |
| 161 | Results with a plan, page 2 where there is one | radio “X-Ray Facility” | Specialty | 73 of 73, sampled | choose | address becomes /search?specialty=x-ray-facilities&zip=90034&plan=aetna-ppo&patient=pat-001; menu closes; calls household.get, search |
| 162 | Results with a plan, page 2 where there is one | button “Distance” |  |  | click | menu opens |
| 163 | Results with a plan, page 2 where there is one | button “In person or video” |  |  | click | menu opens |
| 164 | Results with a plan, page 2 where there is one | button “More filters” |  |  | click | menu opens |
| 165 | Results with a plan, page 2 where there is one | button “Sort: Soonest opening” |  |  | click | menu opens |
| 166 | Results with a plan, page 2 where there is one | button “Earlier dates” |  |  | none (disabled) | disabled |
| 167 | Results with a plan, page 2 where there is one | button “Later dates” |  |  | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001&from=2026-12-26; calls household.get, search |
| 168 | Results with a plan, page 2 where there is one | button “1 Month Well-Baby Checkup” |  | 1 of 8, sampled | click | address becomes /search?reason=1-month-well-baby-checkup&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 169 | Results with a plan, page 2 where there is one | button “2 Month Well-Baby Checkup” |  | 5 of 8, sampled | click | address becomes /search?reason=2-month-well-baby-checkup&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 170 | Results with a plan, page 2 where there is one | button “2 Week Well Baby Checkup” |  |  | click | address becomes /search?reason=2-week-well-baby-checkup&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 171 | Results with a plan, page 2 where there is one | button “3-7 Day Well-Baby Checkup” |  |  | click | address becomes /search?reason=3-7-day-well-baby-checkup&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 172 | Results with a plan, page 2 where there is one | button “30 Month Well-Baby Checkup” |  | 8 of 8, sampled | click | address becomes /search?reason=30-month-well-baby-checkup&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 173 | Results with a plan, page 2 where there is one | button “1. Dr. Daniel Maghen, MD” |  | 1 of 3 | click | page updates in place |
| 174 | Results with a plan, page 2 where there is one | button “2. Alice Musher, PA-C” |  | 2 of 3 | click | page updates in place |
| 175 | Results with a plan, page 2 where there is one | button “3. Dr. Parisa Khorsandi, MD” |  | 3 of 3 | click | page updates in place |
| 176 | Results with a plan, page 2 where there is one | button “Zoom in” |  |  | click | page updates in place |
| 177 | Results with a plan, page 2 where there is one | button “Zoom out” |  |  | click | page updates in place |
| 178 | Results with a plan, page 2 where there is one | button “Re-center” |  |  | click | page updates in place |
| 179 | Results, no match | button “Dates” |  |  | click | menu opens |
| 180 | Results, no match | button “Visit reason” |  |  | click | menu opens |
| 181 | Results, no match | button “Pediatrician” |  |  | click | menu opens |
| 182 | Results, no match | button “Distance” |  |  | click | menu opens |
| 183 | Results, no match | button “In person or video” |  |  | click | menu opens |
| 184 | Results, no match | button “More filters” |  |  | click | menu opens |
| 185 | Results, no match | button “Sort: Soonest opening” |  |  | click | menu opens |
| 186 | Results, no match | button “Earlier dates” |  |  | none (disabled) | disabled |
| 187 | Results, no match | button “Later dates” |  |  | click | address becomes /search?specialty=pediatricians&q=zzzz-no-such-name&zip=90034&from=2026-12-26; calls household.get, search |
| 188 | Results, no match | button “1 Month Well-Baby Checkup” |  | 1 of 8, sampled | click | address becomes /search?specialty=pediatricians&reason=1-month-well-baby-checkup&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 189 | Results, no match | button “2 Month Well-Baby Checkup” |  | 5 of 8, sampled | click | address becomes /search?specialty=pediatricians&reason=2-month-well-baby-checkup&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 190 | Results, no match | button “2 Week Well Baby Checkup” |  |  | click | address becomes /search?specialty=pediatricians&reason=2-week-well-baby-checkup&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 191 | Results, no match | button “3-7 Day Well-Baby Checkup” |  |  | click | address becomes /search?specialty=pediatricians&reason=3-7-day-well-baby-checkup&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 192 | Results, no match | button “30 Month Well-Baby Checkup” |  | 8 of 8, sampled | click | address becomes /search?specialty=pediatricians&reason=30-month-well-baby-checkup&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 193 | Results, no match | button “Remove Pediatricians” |  |  | click | address becomes /search?q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 194 | Results, no match | button “Remove “zzzz-no-such-name”” |  |  | click | address becomes /search?specialty=pediatricians&zip=90034; calls household.get, search |
| 195 | Results, no match | button “Try the next two weeks” |  |  | click | address becomes /search?specialty=pediatricians&q=zzzz-no-such-name&zip=90034&from=2026-12-26; calls household.get, search |
| 196 | Results, no match | button “Zoom in” |  |  | click | page updates in place |
| 197 | Results, no match | button “Zoom out” |  |  | click | page updates in place |
| 198 | Results, no match | button “Re-center” |  |  | click | page updates in place |
| 199 | Provider profile | link “Back to results” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 200 | Provider profile | link “Read 50 reviews” |  |  | click (in-page link #reviews) | scrolls |
| 201 | Provider profile | link “Highlights” |  |  | click (in-page link #highlights) | scrolls |
| 202 | Provider profile | link “About” |  |  | click (in-page link #about) | page updates in place |
| 203 | Provider profile | link “Insurance” |  |  | click (in-page link #insurance) | page updates in place |
| 204 | Provider profile | link “Locations” |  |  | click (in-page link #locations) | page updates in place |
| 205 | Provider profile | link “Reviews” |  |  | click (in-page link #reviews) | page updates in place |
| 206 | Provider profile | link “202 more” |  |  | click (in-page link #plans) | scrolls |
| 207 | Provider profile | link “Directions” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 208 | Provider profile | button “Share” |  |  | click | shows “Link to this profile copied.” |
| 209 | Provider profile | button “Saved” |  |  | click | calls saved.remove, household.get, providers.get, reviews.list, providers.availability; shows “Removed from your saved providers.” |
| 210 | Provider profile | button “New patient” |  |  | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&np=new; calls household.get, providers.get, reviews.list, providers.availability |
| 211 | Provider profile | button “Returning patient” |  |  | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&np=returning; calls household.get, providers.get, reviews.list, providers.availability |
| 212 | Provider profile | button “Coral Clinics 2222 Santa Monica Blvd, Ste 301, Santa Monica, CA 90404 1 more location” |  |  | click | list opens |
| 213 | Provider profile | option “Santa Monica 2222 Santa Monica Blvd, Ste 301, Santa Monica, CA 90404” | Coral Clinics 2222 Santa Monica Blvd, Ste 301, Santa Monica, CA 90404 1 more location | 1 of 2 | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&loc=loc-bhagifhdgi; menu closes; calls household.get, providers.get, providers.availability, reviews.list |
| 214 | Provider profile | option “Winnetka 6742 Winnetka Ave, Winnetka, CA 91306” | Coral Clinics 2222 Santa Monica Blvd, Ste 301, Santa Monica, CA 90404 1 more location | 2 of 2 | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&loc=loc-pengkokilc; menu closes; calls household.get, providers.get, providers.availability, reviews.list |
| 215 | Provider profile | button “Earlier dates” |  |  | none (disabled) | disabled |
| 216 | Provider profile | button “Later dates” |  |  | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&from=2027-01-02; calls household.get, providers.get, reviews.list, providers.availability |
| 217 | Provider profile | button “Tue Dec 22: 3 open slots” |  | 1 of 4 | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&day=2026-12-22; calls household.get, providers.get, reviews.list, providers.availability |
| 218 | Provider profile | button “Sat Dec 26: 9 open slots” |  | 2 of 4 | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&day=2026-12-26; calls household.get, providers.get, reviews.list, providers.availability |
| 219 | Provider profile | button “Tue Dec 29: 20 open slots” |  | 3 of 4 | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&day=2026-12-29; calls household.get, providers.get, reviews.list, providers.availability |
| 220 | Provider profile | button “Thu Dec 31: 18 open slots” |  | 4 of 4 | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&day=2026-12-31; calls household.get, providers.get, reviews.list, providers.availability |
| 221 | Provider profile | button “See every open time” |  |  | click | dialog “Open times, Today, Dec 19 – Fri, Jan 1” opens |
| 222 | Provider profile | button “Close” | See every open time | 1 of 2 | click | dialog closes |
| 223 | Provider profile | button “2:30 PM” | See every open time | 1 of 21, sampled | click | opens /book/hold-0001 (“Book your visit with Dr. Parisa Khorsandi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 224 | Provider profile | button “8:30 AM” | See every open time | 1 of 29, sampled | click | opens /book/hold-0002 (“Book your visit with Dr. Parisa Khorsandi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 225 | Provider profile | button “10:45 AM” | See every open time | 15 of 28, sampled | click | opens /book/hold-0003 (“Book your visit with Dr. Parisa Khorsandi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 226 | Provider profile | button “3:30 PM” | See every open time | 11 of 20, sampled | click | opens /book/hold-0004 (“Book your visit with Dr. Parisa Khorsandi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 227 | Provider profile | button “11:45 AM” | See every open time | 27 of 27, sampled | click | opens /book/hold-0005 (“Book your visit with Dr. Parisa Khorsandi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 228 | Provider profile | button “4:15 PM” | See every open time | 19 of 19, sampled | click | opens /book/hold-0006 (“Book your visit with Dr. Parisa Khorsandi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 229 | Provider profile | button “Close” | See every open time | 2 of 2 | click | dialog closes |
| 230 | Provider profile | button “Show more” |  |  | click | page updates in place |
| 231 | Provider profile | button “Show all 205 insurers” |  |  | click | nothing happens: not in this version (“Visitwise has the 5 insurers saved with this listing, not the other 200”) |
| 232 | Provider profile | button “Show all 183 visit reasons” |  |  | click | page updates in place |
| 233 | Provider profile | button “1. 2222 Santa Monica Blvd, Ste 301, Santa Monica, CA 90404” |  | 1 of 2 | click | page updates in place |
| 234 | Provider profile | button “2. 6742 Winnetka Ave, Winnetka, CA 91306” |  | 2 of 2 | click | page updates in place |
| 235 | Provider profile | button “Zoom in” |  |  | click | page updates in place |
| 236 | Provider profile | button “Zoom out” |  |  | click | page updates in place |
| 237 | Provider profile | button “Re-center” |  |  | click | page updates in place |
| 238 | Provider profile | button “Newer” |  |  | none (disabled) | disabled |
| 239 | Provider profile | button “Older” |  |  | click | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&rpage=2; calls household.get, providers.get, reviews.list, providers.availability |
| 240 | Provider profile | combobox “Visit reason” |  |  | select “1 Month Well-Baby Checkup” | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&reason=1-month-well-baby-checkup; calls household.get, providers.get, reviews.list, providers.availability |
| 241 | Provider profile | combobox “Plan and patient” |  |  | select “Haoran: Aetna · PPO” | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&plan=aetna-ppo&patient=pat-002; calls household.get, providers.get, reviews.list, providers.availability |
| 242 | Provider profile | combobox “Plan to check” |  |  | select “Haoran: Aetna · PPO” | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&plan=aetna-ppo&patient=pat-002; calls household.get, providers.get, reviews.list, providers.availability |
| 243 | Provider profile | combobox “Sort reviews” |  |  | select “Highest rated” | address becomes /doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034&rsort=highest; calls household.get, providers.get, reviews.list, providers.availability |
| 244 | Specialties | link “Acupuncturists” |  | 1 of 72, sampled | click | opens /specialties/acupuncturists (“0 Acupuncturists you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 245 | Specialties | link “OB-GYNs” |  | 37 of 72, sampled | click | opens /specialties/obgyns (“0 OB-GYNs you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 246 | Specialties | link “X-Ray Facilities” |  | 72 of 72, sampled | click | opens /specialties/x-ray-facilities (“0 X-Ray Facilities you can book in Los Angeles County (dev seed)”); calls household.get, specialties.get, search |
| 247 | Specialties | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 248 | Specialties | button “Search” |  |  | click | opens /search (“5 providers”); calls household.get, search |
| 249 | Specialties | textbox “What care you need” |  |  | type “Derm” | value set |
| 250 | Specialties | textbox “ZIP code” |  |  | type “90064” | value set |
| 251 | Specialty | link “Search with more filters” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 252 | Specialty | link “Dr. Daniel Maghen, MD” |  | 1 of 9, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 253 | Specialty | link “Sat Dec 19: 2 open slots” |  | 1 of 11, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 254 | Specialty | link “161 reviews” |  | 5 of 9, sampled | click | opens /doctor/prv-z340286 (“Dr. Reut Pagi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 255 | Specialty | link “Tue Dec 22: 15 open slots” |  | 6 of 11, sampled | click | opens /doctor/prv-z340286 (“Dr. Reut Pagi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 256 | Specialty | link “202 more” |  | 9 of 9, sampled | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 257 | Specialty | link “More times for Dr. Parisa Khorsandi, MD” |  | 11 of 11, sampled | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 258 | Specialty | link “1 Month Well-Baby Checkup” |  | 1 of 11, sampled | click | opens /search (“3 providers”); calls household.get, search |
| 259 | Specialty | link “2 Week Well Baby Checkup” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 260 | Specialty | link “24 Month Well-Baby Checkup” |  | 6 of 11, sampled | click | opens /search (“3 providers”); calls household.get, search |
| 261 | Specialty | link “3-7 Day Well-Baby Checkup” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 262 | Specialty | link “9 Month Well-Baby Checkup” |  | 11 of 11, sampled | click | opens /search (“3 providers”); calls household.get, search |
| 263 | Specialty | link “Abdominal Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 264 | Specialty | link “Acid Reflux / Heartburn” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 265 | Specialty | link “Acute Cough” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 266 | Specialty | link “ADHD evaluation” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 267 | Specialty | link “Adolescent Annual Check Up” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 268 | Specialty | link “Adolescent Menstrual Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 269 | Specialty | link “Adolescent / Teen Issues” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 270 | Specialty | link “Allergic Cough” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 271 | Specialty | link “Allergic Reaction” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 272 | Specialty | link “Anal Itching” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 273 | Specialty | link “Animal Allergies” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 274 | Specialty | link “Annual Check Up” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 275 | Specialty | link “Annual Pediatric Checkup” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 276 | Specialty | link “Annual Physical” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 277 | Specialty | link “Arm Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 278 | Specialty | link “Asthma” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 279 | Specialty | link “Athlete's Foot” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 280 | Specialty | link “Back Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 281 | Specialty | link “Bedwetting / Enuresis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 282 | Specialty | link “Blisters” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 283 | Specialty | link “Blood in Urine / Hematuria” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 284 | Specialty | link “Body Ache / Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 285 | Specialty | link “Bronchiolitis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 286 | Specialty | link “Burning Sensation in Urine” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 287 | Specialty | link “Chicken Pox” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 288 | Specialty | link “Rash on a child's skin” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 289 | Specialty | link “Child with Fever” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 290 | Specialty | link “Childhood vaccines” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 291 | Specialty | link “Cholesterol / Lipids Checkup” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 292 | Specialty | link “Chronic Cough” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 293 | Specialty | link “Cold” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 294 | Specialty | link “Cold Sores / Herpes Labialis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 295 | Specialty | link “Conjunctivitis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 296 | Specialty | link “Constipation” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 297 | Specialty | link “Corns / Calluses” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 298 | Specialty | link “Cough” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 299 | Specialty | link “Cuts or Scrapes” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 300 | Specialty | link “Dehydration” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 301 | Specialty | link “Delayed Speech” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 302 | Specialty | link “Developmental Delay” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 303 | Specialty | link “Diarrhea” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 304 | Specialty | link “Digestive Problem” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 305 | Specialty | link “Dry / Itchy Skin” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 306 | Specialty | link “Earache or ear infection” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 307 | Specialty | link “Ear Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 308 | Specialty | link “Early / Late Puberty Onset” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 309 | Specialty | link “Elbow Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 310 | Specialty | link “Emergency Follow Up” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 311 | Specialty | link “Eye Inflammation” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 312 | Specialty | link “Eye Redness” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 313 | Specialty | link “Eyelid Problem” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 314 | Specialty | link “Fall” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 315 | Specialty | link “Feeding Schedule” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 316 | Specialty | link “Fever” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 317 | Specialty | link “Flu shot” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 318 | Specialty | link “Follow-up visit” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 319 | Specialty | link “Foot Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 320 | Specialty | link “Frequent Urination” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 321 | Specialty | link “Fungal Infection” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 322 | Specialty | link “Gassiness” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 323 | Specialty | link “Gastroesophageal Reflux Disease (GERD)” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 324 | Specialty | link “General Consultation” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 325 | Specialty | link “General Follow Up” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 326 | Specialty | link “Genital Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 327 | Specialty | link “Goopy Eyes” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 328 | Specialty | link “Questions about growth or development” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 329 | Specialty | link “Growth Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 330 | Specialty | link “Hand Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 331 | Specialty | link “Hand Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 332 | Specialty | link “Headache” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 333 | Specialty | link “Hearing Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 334 | Specialty | link “Hemangioma” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 335 | Specialty | link “Hiccups” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 336 | Specialty | link “Hoarseness” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 337 | Specialty | link “Hospital Discharge/Follow Up” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 338 | Specialty | link “Illness” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 339 | Specialty | link “Immunization” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 340 | Specialty | link “Infant Feeding” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 341 | Specialty | link “Inflammatory Bowel Disease” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 342 | Specialty | link “Injury” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 343 | Specialty | link “Iron Deficiency” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 344 | Specialty | link “Jaundice” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 345 | Specialty | link “Knee Injury” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 346 | Specialty | link “Knee Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 347 | Specialty | link “Leg Cramps” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 348 | Specialty | link “Measles / Rubeola” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 349 | Specialty | link “Menstrual Cramp(s)” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 350 | Specialty | link “Menstrual Migraine” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 351 | Specialty | link “Migraine” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 352 | Specialty | link “Muscle Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 353 | Specialty | link “Muscle Spasm” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 354 | Specialty | link “Nasal Allergies” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 355 | Specialty | link “Neck Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 356 | Specialty | link “Neck Strain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 357 | Specialty | link “New Patient Visit” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 358 | Specialty | link “New Pediatric Patient Visit” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 359 | Specialty | link “First visit for a newborn” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 360 | Specialty | link “Night time Urination / Nocturia” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 361 | Specialty | link “Nipple Discharge” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 362 | Specialty | link “Nose Bleed / Epistaxis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 363 | Specialty | link “Painful Urination / Dysuria” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 364 | Specialty | link “Pediatric Abdominal Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 365 | Specialty | link “Pediatric Acid Reflux / Heartburn” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 366 | Specialty | link “Pediatric Acne” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 367 | Specialty | link “Pediatric Allergic Asthma” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 368 | Specialty | link “Pediatric Allergic Cough” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 369 | Specialty | link “Pediatric Allergic Eye Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 370 | Specialty | link “Pediatric Allergy” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 371 | Specialty | link “Pediatric Anemia” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 372 | Specialty | link “Pediatric Annual Physical” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 373 | Specialty | link “Pediatric Anxiety” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 374 | Specialty | link “Pediatric Asthma” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 375 | Specialty | link “Pediatric Audiology Consultation” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 376 | Specialty | link “Pediatric Back Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 377 | Specialty | link “Pediatric Birth Injury” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 378 | Specialty | link “Pediatric Bronchitis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 379 | Specialty | link “Pediatric Chronic Cough” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 380 | Specialty | link “Pediatric Concussion” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 381 | Specialty | link “Pediatric Constipation” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 382 | Specialty | link “Pediatric Consultation” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 383 | Specialty | link “Pediatric Cough” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 384 | Specialty | link “Pediatric Depression” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 385 | Specialty | link “Pediatric Development Disorder” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 386 | Specialty | link “Pediatric Diarrhea” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 387 | Specialty | link “Pediatric Elbow Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 388 | Specialty | link “Pediatric Eye Infection” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 389 | Specialty | link “Pediatric Eye Problem” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 390 | Specialty | link “Pediatric Failure to Thrive” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 391 | Specialty | link “Pediatric Flu” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 392 | Specialty | link “Pediatric Follow Up” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 393 | Specialty | link “Pediatric Food Intolerance / Allergy” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 394 | Specialty | link “Pediatric Foot Injuries” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 395 | Specialty | link “Pediatric Headache” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 396 | Specialty | link “Pediatric Insect Bite(s)” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 397 | Specialty | link “Pediatric Itching” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 398 | Specialty | link “Pediatric Jaundice” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 399 | Specialty | link “Pediatric Joint Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 400 | Specialty | link “Pediatric Joint Problem” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 401 | Specialty | link “Pediatric Knee Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 402 | Specialty | link “Pediatric Leg Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 403 | Specialty | link “Pediatric Muscle Cramps” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 404 | Specialty | link “Pediatric Muscle Strain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 405 | Specialty | link “Pediatric Nausea and Vomiting” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 406 | Specialty | link “Pediatric Neck Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 407 | Specialty | link “Pediatric Patient History” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 408 | Specialty | link “Pediatric Rash” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 409 | Specialty | link “Pediatric Sinus Problems” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 410 | Specialty | link “Pediatric Sports Concussion” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 411 | Specialty | link “Pediatric Sports Injury” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 412 | Specialty | link “Pediatric Sports Physical” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 413 | Specialty | link “Pediatric Stomach Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 414 | Specialty | link “Periods” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 415 | Specialty | link “Pharyngitis / Strep Throat” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 416 | Specialty | link “Pneumonia” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 417 | Specialty | link “Post-Nasal Drip” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 418 | Specialty | link “Pre-Sports Physical” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 419 | Specialty | link “Prenatal Fetal Consultation” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 420 | Specialty | link “School or sports physical” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 421 | Specialty | link “Sick Child Visit” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 422 | Specialty | link “Feeling sick (cold, flu or fever)” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 423 | Specialty | link “Sinus Headache” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 424 | Specialty | link “Sore Throat” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 425 | Specialty | link “Spine Deformation / Scoliosis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 426 | Specialty | link “Splinter / Foreign Body Removal” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 427 | Specialty | link “Sports Physical” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 428 | Specialty | link “Stiffness” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 429 | Specialty | link “Stomach Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 430 | Specialty | link “Stool Changes” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 431 | Specialty | link “Stye / Hordeolum” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 432 | Specialty | link “Sunburn” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 433 | Specialty | link “Swelling” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 434 | Specialty | link “Swimmer's Ear” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 435 | Specialty | link “Throat Pain” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 436 | Specialty | link “Tiredness / Fatigue” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 437 | Specialty | link “Toenail Fungus” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 438 | Specialty | link “Tonsillitis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 439 | Specialty | link “Urinalysis” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 440 | Specialty | link “Urinary Problem” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 441 | Specialty | link “Urinary Tract Infection (UTI)” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 442 | Specialty | link “Well-child checkup” |  |  | click | opens /search (“2 providers”); calls household.get, search |
| 443 | Specialty | link “Wheezing” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 444 | Specialty | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 445 | Specialty | button “Search” |  |  | click | opens /search (“3 providers”); calls household.get, search |
| 446 | Specialty | button “Plans from Aetna” |  |  | click | dialog “Choose your insurance” opens |
| 447 | Specialty | button “Plans from BlueCross BlueShield” |  |  | click | dialog “Choose your insurance” opens |
| 448 | Specialty | button “Plans from Cigna” |  |  | click | dialog “Choose your insurance” opens |
| 449 | Specialty | button “Plans from Medicare” |  |  | click | dialog “Choose your insurance” opens |
| 450 | Specialty | button “Plans from UnitedHealthcare” |  |  | click | dialog “Choose your insurance” opens |
| 451 | Specialty | button “All 5 carriers” |  |  | click | dialog “Choose your insurance” opens |
| 452 | Specialty | button “Choose your plan” |  |  | click | dialog “Choose your insurance” opens |
| 453 | Specialty | button “1. Dr. Daniel Maghen, MD” |  | 1 of 3 | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 454 | Specialty | button “2. Dr. Reut Pagi, MD” |  | 2 of 3 | click | opens /doctor/prv-z340286 (“Dr. Reut Pagi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 455 | Specialty | button “3. Dr. Parisa Khorsandi, MD” |  | 3 of 3 | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 456 | Specialty | button “Zoom in” |  |  | click | page updates in place |
| 457 | Specialty | button “Zoom out” |  |  | click | page updates in place |
| 458 | Specialty | button “Re-center” |  |  | click | page updates in place |
| 459 | Specialty | textbox “What care you need” |  |  | type “Derm” | value set |
| 460 | Specialty | textbox “ZIP code” |  |  | type “90064” | value set |
| 461 | Booking | link “Back to the profile” |  |  | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 462 | Booking | link “Dr. Daniel Maghen, MD” |  |  | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 463 | Booking | button “Show all 187 reasons” |  |  | click | value set |
| 464 | Booking | combobox “Is the child up to date on vaccines?” |  |  | select “No” | address becomes /book/hold-0007?reason=abdominal-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=No&a.q-ped-forms=no |
| 465 | Booking | textbox “In a sentence or two, what should this visit cover?” |  |  | type “None so far” | value set |
| 466 | Booking | textbox “Medications the patient takes now, with doses if known” |  |  | type “None so far” | value set |
| 467 | Booking | radio “1 Month Well-Baby Checkup In person · For a baby 1 month old, until 2 months” |  |  | choose | address becomes /book/hold-0007?reason=1-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 468 | Booking | radio “12 Month Well-Baby Checkup In person · For a baby 1 year old, until 15 months” |  |  | choose | address becomes /book/hold-0007?reason=12-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 469 | Booking | radio “15 Month Well-Baby Checkup In person · For a baby 15 months old, until 18 months” |  | 1 of 3 | choose | address becomes /book/hold-0007?reason=15-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 470 | Booking | radio “18 Month Well-Baby Checkup In person · For a baby 18 months old, until 2 years” |  | 1 of 2 | choose | address becomes /book/hold-0007?reason=18-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 471 | Booking | radio “2 Month Well-Baby Checkup In person · For a baby 2 months old, until 3 months” |  | 2 of 3 | choose | address becomes /book/hold-0007?reason=2-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 472 | Booking | radio “2 Week Well Baby Checkup In person · For a baby 2 weeks old, until 1 month” |  |  | choose | address becomes /book/hold-0007?reason=2-week-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 473 | Booking | radio “24 Month Well-Baby Checkup In person · For a baby 2 years old, until 30 months” |  |  | choose | address becomes /book/hold-0007?reason=24-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 474 | Booking | radio “3-7 Day Well-Baby Checkup In person · For a baby 3 to 7 days old” |  |  | choose | address becomes /book/hold-0007?reason=3-7-day-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 475 | Booking | radio “3 Month Well-Baby Checkup In person · For a baby 3 months old, until 4 months” |  | 3 of 3 | choose | address becomes /book/hold-0007?reason=3-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 476 | Booking | radio “30 Month Well-Baby Checkup In person · For a baby 30 months old, until 3 years” |  | 2 of 2 | choose | address becomes /book/hold-0007?reason=30-month-well-baby-checkup&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no |
| 477 | Booking | radio “Abdominal Pain In person or video” |  |  | click (already selected) | already selected (no change expected) |
| 478 | Booking | radio “Hui Lin (you) You · 38 years” |  |  | click (already selected) | already selected (no change expected) |
| 479 | Booking | radio “Haoran Lin Partner · 40 years” |  |  | choose | address becomes /book/hold-0007?patient=pat-002&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no; calls household.get, providers.get, practices.get |
| 480 | Booking | radio “Mia Lin Child · 9 years · you book as guardian” |  |  | choose | address becomes /book/hold-0007?patient=pat-003&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no; calls household.get, providers.get, practices.get |
| 481 | Booking | radio “Leo Lin Child · 6 years · you book as guardian” |  |  | choose | address becomes /book/hold-0007?patient=pat-004&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no; calls household.get, providers.get, practices.get |
| 482 | Booking | radio “Aetna · PPO (PPO) In network on Monday, December 21, 2026 · Member AET-4417-0921” |  |  | click (already selected) | already selected (no change expected) |
| 483 | Booking | radio “Pay for this visit myself The practice bills you directly; no plan is used.” |  |  | choose | address becomes /book/hold-0007?reason=abdominal-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no&pay=self |
| 484 | Booking | radio “Yes” |  | 1 of 2 | choose | address becomes /book/hold-0007?reason=abdominal-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=yes |
| 485 | Booking | radio “No” |  | 2 of 2 | click (already selected) | already selected (no change expected) |
| 486 | Booking | button “Book this visit” |  |  | click | opens /appointments/appt-0030 (“Abdominal Pain with Dr. Daniel Maghen, MD”); calls appointments.book, household.get, appointments.get, notices.list, practices.get; shows “Your visit is booked Abdominal Pain with Dr. Daniel Maghen, MD on Monday, December 21, 2026 at 9:00 AM. A confirmation w” |
| 487 | Booking | button “Let this time go” |  |  | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls slots.release, household.get, providers.get, providers.availability, reviews.list |
| 488 | Appointments, upcoming | link “Upcoming” |  |  | click | calls household.get, appointments.list |
| 489 | Appointments, upcoming | link “Past” |  |  | click | address becomes /appointments?tab=past; calls household.get, appointments.list |
| 490 | Appointments, upcoming | link “Saved clinicians” |  |  | click | address becomes /appointments?tab=saved; calls household.get |
| 491 | Appointments, upcoming | link “Follow-up visit with Dr. Daniel J Lee, DO” |  | 1 of 6, sampled | click | opens /appointments/appt-0028 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 492 | Appointments, upcoming | link “View details” |  | 4 of 6, sampled | click | opens /appointments/appt-0030 (“Abdominal Pain with Dr. Daniel Maghen, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 493 | Appointments, upcoming | link “View details” |  | 6 of 6, sampled | click | opens /appointments/appt-0029 (“Pediatric Follow Up with Dr. Parisa Khorsandi, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 494 | Appointments, upcoming | button “Reschedule” |  | 1 of 6, sampled | click | nothing happens: not in this version (“Coming in a later version”) |
| 495 | Appointments, upcoming | button “Cancel visit” |  | 4 of 6, sampled | click | nothing happens: not in this version (“Coming in a later version”) |
| 496 | Appointments, upcoming | button “Cancel visit” |  | 6 of 6, sampled | click | nothing happens: not in this version (“Coming in a later version”) |
| 497 | Appointments, past | link “Upcoming” |  |  | click | address becomes /appointments; calls household.get, appointments.list |
| 498 | Appointments, past | link “Past” |  |  | click | calls household.get, appointments.list |
| 499 | Appointments, past | link “Saved clinicians” |  |  | click | address becomes /appointments?tab=saved; calls household.get |
| 500 | Appointments, past | link “Flu shot with Dr. Daniel J Lee, DO” |  | 1 of 54, sampled | click | opens /appointments/appt-0023 (“Flu shot with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 501 | Appointments, past | link “View details” |  | 28 of 54, sampled | click | opens /appointments/appt-0020 (“Pediatric Sports Physical with Dr. Parisa Khorsandi, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 502 | Appointments, past | link “View details” |  | 54 of 54, sampled | click | opens /appointments/appt-0001 (“Sick Child Visit with Dr. Parisa Khorsandi, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 503 | Appointments, saved clinicians | link “Upcoming” |  |  | click | address becomes /appointments; calls household.get, appointments.list |
| 504 | Appointments, saved clinicians | link “Past” |  |  | click | address becomes /appointments?tab=past; calls household.get, appointments.list |
| 505 | Appointments, saved clinicians | link “Saved clinicians” |  |  | click | calls household.get |
| 506 | Appointments, saved clinicians | link “Dr. Daniel J Lee, DO” |  | 1 of 4 | click | opens /doctor/prv-z601676 (“Dr. Daniel J Lee, DO”); calls household.get, providers.get, reviews.list, providers.availability |
| 507 | Appointments, saved clinicians | link “See open times” |  | 2 of 4 | click | opens /doctor/prv-z601676 (“Dr. Daniel J Lee, DO”); calls household.get, providers.get, reviews.list, providers.availability |
| 508 | Appointments, saved clinicians | link “Dr. Daniel Maghen, MD” |  | 3 of 4 | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 509 | Appointments, saved clinicians | link “See open times” |  | 4 of 4 | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 510 | Appointments, saved clinicians | button “Remove Dr. Daniel J Lee, DO” |  | 1 of 2 | click | calls saved.remove, household.get; shows “Removed from your saved providers.” |
| 511 | Appointments, saved clinicians | button “Remove Dr. Daniel Maghen, MD” |  |  | click | calls saved.remove, household.get |
| 512 | Appointment | link “All visits” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 513 | Appointment | link “Dr. Daniel J Lee, DO” |  |  | click | opens /doctor/prv-z601676 (“Dr. Daniel J Lee, DO”); calls household.get, providers.get, reviews.list, providers.availability |
| 514 | Appointment | button “Reschedule” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 515 | Appointment | button “Cancel visit” |  |  | click | nothing happens: not in this version (“Coming in a later version”) |
| 516 | Appointment | button “1701 E Cesar E Chavez Ave, Ste 230, Los Angeles, CA 90033” |  |  | click | page updates in place |
| 517 | Appointment | button “Zoom in” |  |  | click | page updates in place |
| 518 | Appointment | button “Zoom out” |  |  | click | page updates in place |
| 519 | Appointment | button “Re-center” |  |  | click | page updates in place |
| 520 | Not found (clinician) | link “Home” |  |  | click | opens / (“Find a clinician nearby, see their open times and book”); calls household.get, search, appointments.list |
| 521 | Not found (path) | link “Go to the home page” |  |  | click | opens / (“Find a clinician nearby, see their open times and book”); calls household.get, search, appointments.list |
| 522 | Home (phone, 390 px): header and footer | button “Menu” |  |  | click | menu opens |
| 523 | Home (phone, 390 px): header and footer | menuitem “Home” | Menu | 1 of 7, sampled | click | menu closes; calls household.get, search, appointments.list |
| 524 | Home (phone, 390 px): header and footer | menuitem “Video visits” | Menu | 4 of 7, sampled | click | opens /search (“0 providers”); menu closes; calls household.get, search |
| 525 | Home (phone, 390 px): header and footer | menuitem “Saved clinicians” | Menu | 7 of 7, sampled | click | opens /appointments (“Your visits”); menu closes; calls household.get |
| 526 | Results (phone, 390 px): header and footer | button “Menu” |  |  | click | menu opens |
| 527 | Results (phone, 390 px): header and footer | menuitem “Home” | Menu | 1 of 7, sampled | click | opens / (“Find a clinician nearby, see their open times and book”); menu closes; calls household.get, search, appointments.list |
| 528 | Results (phone, 390 px): header and footer | menuitem “Video visits” | Menu | 4 of 7, sampled | click | address becomes /search?type=video; menu closes; calls household.get, search |
| 529 | Results (phone, 390 px): header and footer | menuitem “Saved clinicians” | Menu | 7 of 7, sampled | click | opens /appointments (“Your visits”); menu closes; calls household.get |

Paths: Home `/`; Results `/search?specialty=pediatricians&zip=90034`; Results with a plan, page 2 where there is one `/search?zip=90034&plan=aetna-ppo&patient=pat-001`; Results, no match `/search?specialty=pediatricians&zip=90034&q=zzzz-no-such-name`; Provider profile `/doctor/prv-z12637?back=specialty%3Dpediatricians%26zip%3D90034`; Specialties `/specialties`; Specialty `/specialties/pediatricians`; Booking `/book/hold-0007?reason=abdominal-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21&a.q-ped-vaccines=Yes&a.q-ped-forms=no`; Appointments, upcoming `/appointments`; Appointments, past `/appointments?tab=past`; Appointments, saved clinicians `/appointments?tab=saved`; Appointment `/appointments/appt-0028`; Not found (clinician) `/doctor/prv-does-not-exist`; Not found (path) `/no-such-page`; Home (phone, 390 px): header and footer `/`; Results (phone, 390 px): header and footer `/search?specialty=pediatricians&zip=90034`.

## Accessibility

Per page: the number of visible h1 elements; controls without an accessible name in the accessibility tree (as Playwright computes it with `ariaSnapshot`); the first tab stops from the top of the page, each of which must show a focus indicator while focused with the keyboard (an outline or a box shadow on the control, or else a visible change on it or its close wrapper between focused and not focused, compared on screenshots with the caret hidden); the document language and title.

| Page | Path | h1 | Controls without a name | Tab stops checked | Without a focus indicator | lang | Title |
|---|---|---|---|---|---|---|---|
| Home | `/` | 1 | none | 30 | none | en | Find and book care · Visitwise |
| Results | `/search?specialty=pediatricians&zip=90034` | 1 | none | 30 | none | en | Pediatricians near Los Angeles · Visitwise |
| Provider profile | `/doctor/prv-z740118` | 1 | none | 30 | none | en | Dr. Daniel Maghen, MD · Pediatrician · Visitwise |
| Specialties | `/specialties` | 1 | none | 30 | none | en | Specialties · Visitwise |
| Specialty | `/specialties/pediatricians` | 1 | none | 30 | none | en | Pediatricians in Los Angeles County (dev seed) · Visitwise |
| Booking | `/book/hold-0001?reason=abdominal-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dabdominal-pain%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21` | 1 | none | 30 | none | en | Book with Dr. Daniel Maghen, MD · Visitwise |
| Appointments | `/appointments` | 1 | none | 30 | none | en | Upcoming visits · Visitwise |
| Saved clinicians | `/appointments?tab=saved` | 1 | none | 30 | none | en | Saved clinicians · Visitwise |
| Appointment | `/appointments/appt-0028` | 1 | none | 30 | none | en | Follow-up visit with Dr. Daniel J Lee, DO · Visitwise |
| Not found | `/doctor/prv-does-not-exist` | 1 | none | 30 | none | en | We couldn’t find that clinician · Visitwise |

### A booking with the keyboard only

Profile → day cell → time (holds it) → booking page → intake answers → Book this visit, using Tab, Enter, Space, the arrow keys and typing only; no mouse.

| Step | Tab presses |
|---|---|
| Tab to the day cell “Tue Dec 22: 4 open slots” | 17 |
| Tab to the time 9:00 AM, Enter (holds it) | 6 |
| Tab to “In a sentence or two, what should this visit cover?”, type an answer, Tab on | 6 |
| Tab to “Preferred pharmacy (name and cross streets)”, type an answer, Tab on | 0 (the previous Tab had already moved focus there) |
| Tab to “How long have the symptoms lasted?”, ArrowDown chooses an answer | 0 (the previous Tab had already moved focus there) |
| Tab to Book this visit, Enter | 1 |

Result: appointments.get appt-0030: booked on slot:prv-z823413:loc-ajmiiejpgg:in_person:20261222T0900.

| After | Focus |
|---|---|
| pick a day (Enter) | button “Tue Dec 22: 4 open slots” |
| answer “In a sentence or two, what should this visit cover?” | textarea “Preferred pharmacy (name and cross streets)” |
| answer “Preferred pharmacy (name and cross streets)” | select “How long have the symptoms lasted?” |
| answer “How long have the symptoms lasted?” | select “How long have the symptoms lasted?” |

### Map pins in reading order

Results for pediatricians near the home ZIP: the order of the pin buttons in the map, as assistive technology and Tab meet them, before and after the pointer rests on result row 3 and leaves.

| When | Pin order |
|---|---|
| Page loaded | 1, 2, 3 |
| After pointing at row 3 | 1, 2, 3 |

**Accessibility failures: 0.**

## Forbidden requests

The direct requests the browser may not make (`env.*` through `/api/call`, a write without the CSRF header, a call with no session) and their 403/401 replies are in [denials.json](denials.json) (written by the last test of the suite).
