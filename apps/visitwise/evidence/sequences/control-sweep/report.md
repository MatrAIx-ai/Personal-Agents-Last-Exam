# Control sweep and accessibility

Written by `apps/visitwise/tests/browser/gui.test.cjs` (with `support/sweep.cjs`) against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json`; the viewport is 1600×1000; the browser is Chromium (Playwright 1.56.1).

- **What is exercised**: every visible control of each page, found with `getByRole`. Links and buttons are clicked, a select gets another option, a text field is typed in, and checkboxes and radios are clicked. A control that opens a menu, a popover or a dialog is opened again for each control inside it (“Inside” column).
- **Pass rule**: every action must give a visible response (the address, the page, a dialog, a form value or an App call changes) and log no console error. Out-of-scope v1 controls are aria-disabled and must do nothing.
- **Families**: a family of repeating controls (provider rows, day cells, A–Z links, map pins, open times, the radios of one group) with more than 5 members is sampled: the first, the middle and the last (“Family” column: “2 of 14, sampled”).
- **Already exercised elsewhere**: the header and footer are the same on every page, so their controls are exercised on the first page that shows them. A dialog with several openers (the plan picker) has its controls exercised through the first one; each opener is still clicked.
- **Inert**: controls inside an inert container are counted and not exercised.
- **Not here**: error states (taken slot, ended hold, out of network, stale conflict) are exercised in their own sequences.

## Totals

| Page | Controls visible | Families | Rows exercised | Already exercised elsewhere | Inert | Seconds |
|---|---|---|---|---|---|---|
| Home | 84 | 42 | 68 | 95 | 0 | 236.3 |
| Results | 146 | 38 | 76 | 14 | 0 | 196.5 |
| Results with a plan, page 2 where there is one | 150 | 38 | 41 | 32 | 0 | 123.6 |
| Results, no match | 35 | 35 | 25 | 35 | 0 | 62.8 |
| Provider profile | 39 | 30 | 43 | 0 | 0 | 185.3 |
| Specialties | 36 | 12 | 7 | 21 | 0 | 18 |
| Specialty | 131 | 40 | 43 | 116 | 0 | 184.1 |
| Booking | 28 | 26 | 22 | 6 | 0 | 119.2 |
| Appointments, upcoming | 33 | 11 | 9 | 6 | 0 | 28.7 |
| Appointments, past | 153 | 10 | 6 | 6 | 0 | 29.1 |
| Appointments, saved clinicians | 30 | 11 | 9 | 6 | 0 | 35.4 |
| Appointment | 14 | 14 | 8 | 6 | 0 | 19.2 |
| Not found (clinician) | 7 | 7 | 1 | 6 | 0 | 8.3 |
| Not found (path) | 7 | 7 | 1 | 6 | 0 | 6.1 |

**359 control actions, 0 failed.** Disabled controls: 8; out-of-scope (aria-disabled) controls: 14.

## Controls

| # | Page | Control | Inside | Family | Action | Result |
|---|---|---|---|---|---|---|
| 1 | Home | link “Visitwise home” |  |  | click | calls household.get, search, appointments.list |
| 2 | Home | link “Appointments” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 3 | Home | link “Help” |  |  | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 4 | Home | link “For practices” |  |  | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 5 | Home | link “Find a visit” |  |  | click | opens /search (“285 providers”); calls household.get, search |
| 6 | Home | link “See all 16 clinicians” |  | 1 of 2 | click | opens /search (“16 providers”); calls household.get, search |
| 7 | Home | link “Dr. Talia Shapiro, MD” |  | 1 of 40, sampled | click | opens /doctor/prv-0101 (“Dr. Talia Shapiro, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 8 | Home | link “See all 46 clinicians” |  | 2 of 2 | click | opens /search (“46 providers”); calls household.get, search |
| 9 | Home | link “Dr. Owen Price, MD” |  | 21 of 40, sampled | click | opens /doctor/prv-0071 (“Dr. Owen Price, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 10 | Home | link “See open times” |  | 40 of 40, sampled | click | opens /doctor/prv-0222 (“Dr. Micah Sherman, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 11 | Home | link “All specialties, A to Z” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 12 | Home | link “Pediatricians” |  |  | click | opens /specialties/pediatrics (“46 Pediatricians you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 13 | Home | link “Internists” |  |  | click | opens /specialties/internal-medicine (“36 Internists you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 14 | Home | link “Family doctors” |  |  | click | opens /specialties/family-medicine (“16 Family doctors you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 15 | Home | link “OB-GYNs” |  |  | click | opens /specialties/obgyn (“12 OB-GYNs you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 16 | Home | link “Dermatologists” |  |  | click | opens /specialties/dermatology (“12 Dermatologists you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 17 | Home | link “Therapists and counselors” |  |  | click | opens /specialties/therapy-counseling (“12 Therapists and counselors you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 18 | Home | link “All appointments” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 19 | Home | link “Nov 19, 2026 at 8:30 AM Dr. Alan Tian, MD · Follow-up visit For Hui Booked” |  |  | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Alan Tian, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 20 | Home | link “Nov 24, 2026 at 10:40 AM Dr. Andrew Zhou, MD · Follow-up visit For Leo Booked” |  |  | click | opens /appointments/appt-0074 (“Follow-up visit with Dr. Andrew Zhou, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 21 | Home | link “Dec 3, 2026 at 10:40 AM Dr. Brooke Dalton, MD · Follow-up visit For Hui Booked” |  |  | click | opens /appointments/appt-0075 (“Follow-up visit with Dr. Brooke Dalton, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 22 | Home | link “Manage saved” |  |  | click | opens /appointments (“Your visits”); calls household.get |
| 23 | Home | link “Dr. Andrew Zhou, MD Pediatrician” |  |  | click | opens /doctor/prv-0234 (“Dr. Andrew Zhou, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 24 | Home | link “Dr. Alan Tian, MD Internist” |  |  | click | opens /doctor/prv-0025 (“Dr. Alan Tian, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 25 | Home | link “Dr. Brooke Dalton, MD Dermatologist” |  |  | click | opens /doctor/prv-0083 (“Dr. Brooke Dalton, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 26 | Home | link “Dr. Funmi Olawale, DDS Dentist” |  |  | click | opens /doctor/prv-0278 (“Dr. Funmi Olawale, DDS”); calls household.get, providers.get, reviews.list, providers.availability |
| 27 | Home | link “Dr. Ramon Torres, MD ENT specialist” |  |  | click | opens /doctor/prv-0146 (“Dr. Ramon Torres, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 28 | Home | link “Dr. Uma Jain, MD Allergist” |  |  | click | opens /doctor/prv-0091 (“Dr. Uma Jain, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 29 | Home | button “Browse” |  |  | click | menu opens |
| 30 | Home | menuitem “Dermatologists” | Browse | 1 of 9, sampled | click | opens /specialties/dermatology (“12 Dermatologists you can book in Westside, Los Angeles”); menu closes; calls household.get, specialties.get, search |
| 31 | Home | menuitem “Nurse practitioners” | Browse | 5 of 9, sampled | click | opens /specialties/nurse-practitioner (“11 Nurse practitioners you can book in Westside, Los Angeles”); menu closes; calls household.get, specialties.get, search |
| 32 | Home | menuitem “All specialties, A to Z” | Browse | 9 of 9, sampled | click | opens /specialties (“Browse care by specialty”); menu closes; calls household.get |
| 33 | Home | button “Hui” |  |  | click | menu opens |
| 34 | Home | menuitem “Appointments” | Hui | 1 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get, appointments.list |
| 35 | Home | menuitem “Saved providers” | Hui | 2 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get |
| 36 | Home | menuitem “Household and insurance” | Hui | 3 of 4 | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 37 | Home | menuitem “Sign out” | Hui | 4 of 4 | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 38 | Home | button “In-person visit” |  |  | click | calls household.get, search, appointments.list |
| 39 | Home | button “Video visit” |  |  | click | address becomes /?type=video; calls household.get, search, appointments.list |
| 40 | Home | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 41 | Home | button “Close” | Insurance plan |  | click | dialog closes |
| 42 | Home | button “Hui (you): CobaltCare · PPO Silver” | Insurance plan |  | click | dialog closes |
| 43 | Home | button “Haoran · Partner: Harborline Health · Choice EPO” | Insurance plan |  | click | dialog closes |
| 44 | Home | button “Mia · Child: Harborline Health · Choice EPO” | Insurance plan |  | click | dialog closes |
| 45 | Home | button “Leo · Child: CobaltCare · PPO Silver” | Insurance plan |  | click | dialog closes |
| 46 | Home | button “I’ll pay for myself” | Insurance plan |  | click | dialog closes |
| 47 | Home | button “Cancel” | Insurance plan |  | click | dialog closes |
| 48 | Home | option “CobaltCare” | Insurance plan | 1 of 12, sampled | click | already selected (no change expected) |
| 49 | Home | option “Copperleaf Health Plan” | Insurance plan | 7 of 12, sampled | click | page updates in place |
| 50 | Home | option “Kestrelpoint Health” | Insurance plan | 12 of 12, sampled | click | page updates in place |
| 51 | Home | option “CobaltCare · PPO Silver PPO” | Insurance plan | 1 of 4 | click | dialog closes |
| 52 | Home | option “CobaltCare · HMO Gold HMO” | Insurance plan | 2 of 4 | click | dialog closes |
| 53 | Home | option “CobaltCare · EPO Bronze EPO” | Insurance plan | 3 of 4 | click | dialog closes |
| 54 | Home | option “CobaltCare · Medicare Advantage Medicare Advantage” | Insurance plan | 4 of 4 | click | dialog closes |
| 55 | Home | button “Search” |  |  | click | opens /search (“69 in-network providers”); calls household.get, search |
| 56 | Home | button “Plans from CobaltCare” |  |  | click | dialog “Choose your insurance” opens |
| 57 | Home | button “Plans from Harborline Health” |  |  | click | dialog “Choose your insurance” opens |
| 58 | Home | button “Plans from Sunmesa Health” |  |  | click | dialog “Choose your insurance” opens |
| 59 | Home | button “Plans from Juniper Crest Health” |  |  | click | dialog “Choose your insurance” opens |
| 60 | Home | button “Plans from Larkspur Mutual” |  |  | click | dialog “Choose your insurance” opens |
| 61 | Home | button “All 12 carriers” |  |  | click | dialog “Choose your insurance” opens |
| 62 | Home | button “Choose your plan” |  |  | click | dialog “Choose your insurance” opens |
| 63 | Home | button “Earlier cards” |  | 1 of 2 | none (disabled) | disabled |
| 64 | Home | button “More cards” |  | 1 of 2 | click | page updates in place |
| 65 | Home | button “Earlier cards” |  | 2 of 2 | none (disabled) | disabled |
| 66 | Home | button “More cards” |  | 2 of 2 | click | page updates in place |
| 67 | Home | textbox “What care you need” |  |  | type “Derm” | value set |
| 68 | Home | textbox “ZIP code” |  |  | type “90064” | value set |
| 69 | Results | link “Visitwise home” |  |  | click | opens / (“Find a clinician nearby, see their open times and book”); calls household.get, search, appointments.list |
| 70 | Results | link “Specialties” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 71 | Results | link “Appointments” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 72 | Results | link “Help” |  |  | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 73 | Results | link “For practices” |  |  | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 74 | Results | link “Dr. Owen Price, MD” |  | 1 of 10, sampled | click | opens /doctor/prv-0071 (“Dr. Owen Price, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 75 | Results | link “Wed Nov 18: 10 open slots” |  | 1 of 88, sampled | click | opens /doctor/prv-0071 (“Dr. Owen Price, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 76 | Results | link “Wed Nov 25: 20 open slots” |  | 45 of 88, sampled | click | opens /doctor/prv-0126 (“Dr. Vera Melnik, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 77 | Results | link “Dr. Melissa Walsh, MD” |  | 6 of 10, sampled | click | opens /doctor/prv-0127 (“Dr. Melissa Walsh, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 78 | Results | link “Dr. Micah Sherman, MD” |  | 10 of 10, sampled | click | opens /doctor/prv-0222 (“Dr. Micah Sherman, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 79 | Results | link “More times for Dr. Micah Sherman, MD” |  | 88 of 88, sampled | click | opens /doctor/prv-0222 (“Dr. Micah Sherman, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 80 | Results | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 81 | Results | button “Search” |  |  | click | calls household.get, search |
| 82 | Results | button “Hui” |  |  | click | menu opens |
| 83 | Results | menuitem “Appointments” | Hui | 1 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get, appointments.list |
| 84 | Results | menuitem “Saved providers” | Hui | 2 of 4 | click | opens /appointments (“Your visits”); menu closes; calls household.get |
| 85 | Results | menuitem “Household and insurance” | Hui | 3 of 4 | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 86 | Results | menuitem “Sign out” | Hui | 4 of 4 | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 87 | Results | button “Dates” |  |  | click | menu opens |
| 88 | Results | button “From today” | Dates | 1 of 2 | click | menu closes; calls household.get, search |
| 89 | Results | button “Apply” | Dates | 2 of 2 | click | shows “Choose a day first.” |
| 90 | Results | textbox “First day” | Dates |  | type “2026-11-21” | value set |
| 91 | Results | checkbox “Only this day” | Dates |  | check | value set |
| 92 | Results | button “Visit reason” |  |  | click | menu opens |
| 93 | Results | radio “Any reason” | Visit reason | 1 of 15, sampled | click (already selected) | already selected (no change expected) |
| 94 | Results | radio “First visit for a newborn” | Visit reason | 8 of 15, sampled | choose | address becomes /search?specialty=pediatrics&reason=newborn-visit&zip=90034; menu closes; calls household.get, search |
| 95 | Results | radio “Asthma” | Visit reason | 15 of 15, sampled | choose | address becomes /search?specialty=pediatrics&reason=asthma&zip=90034; menu closes; calls household.get, search |
| 96 | Results | button “Pediatrician” |  |  | click | menu opens |
| 97 | Results | radio “Any specialty” | Pediatrician | 1 of 26, sampled | choose | address becomes /search?zip=90034; menu closes; calls household.get, search |
| 98 | Results | radio “OB-GYN” | Pediatrician | 14 of 26, sampled | choose | address becomes /search?specialty=obgyn&zip=90034; menu closes; calls household.get, search |
| 99 | Results | radio “Urologist” | Pediatrician | 26 of 26, sampled | choose | address becomes /search?specialty=urology&zip=90034; menu closes; calls household.get, search |
| 100 | Results | button “Distance” |  |  | click | menu opens |
| 101 | Results | radio “Within 10 miles (usual)” | Distance | 1 of 4 | click (already selected) | already selected (no change expected) |
| 102 | Results | radio “Within 2 miles” | Distance | 2 of 4 | choose | address becomes /search?specialty=pediatrics&zip=90034&radius=2; menu closes; calls household.get, search |
| 103 | Results | radio “Within 5 miles” | Distance | 3 of 4 | choose | address becomes /search?specialty=pediatrics&zip=90034&radius=5; menu closes; calls household.get, search |
| 104 | Results | radio “Within 25 miles” | Distance | 4 of 4 | choose | address becomes /search?specialty=pediatrics&zip=90034&radius=25; menu closes; calls household.get, search |
| 105 | Results | button “In person or video” |  |  | click | menu opens |
| 106 | Results | radio “Either” | In person or video | 1 of 3 | click (already selected) | already selected (no change expected) |
| 107 | Results | radio “In person” | In person or video | 2 of 3 | choose | address becomes /search?specialty=pediatrics&zip=90034&type=in_person; menu closes; calls household.get, search |
| 108 | Results | radio “Video visit” | In person or video | 3 of 3 | choose | address becomes /search?specialty=pediatrics&zip=90034&type=video; menu closes; calls household.get, search |
| 109 | Results | button “More filters” |  |  | click | menu opens |
| 110 | Results | button “Clear” | More filters | 1 of 2 | click | menu closes; calls household.get, search |
| 111 | Results | button “Show results” | More filters | 2 of 2 | click | menu closes; calls household.get, search |
| 112 | Results | combobox “Language” | More filters | 1 of 2 | select “Spanish” | value set |
| 113 | Results | combobox “Clinician gender” | More filters | 2 of 2 | select “Female” | value set |
| 114 | Results | checkbox “Only clinicians taking new patients” | More filters |  | check | value set |
| 115 | Results | button “Sort: Soonest opening” |  |  | click | menu opens |
| 116 | Results | radio “Soonest opening” | Sort: Soonest opening | 1 of 3 | click (already selected) | already selected (no change expected) |
| 117 | Results | radio “Closest first” | Sort: Soonest opening | 2 of 3 | choose | address becomes /search?specialty=pediatrics&zip=90034&sort=distance; menu closes; calls household.get, search |
| 118 | Results | radio “Best rated” | Sort: Soonest opening | 3 of 3 | choose | address becomes /search?specialty=pediatrics&zip=90034&sort=rating; menu closes; calls household.get, search |
| 119 | Results | button “Earlier dates” |  |  | none (disabled) | disabled |
| 120 | Results | button “Later dates” |  |  | click | address becomes /search?specialty=pediatrics&zip=90034&from=2026-11-25; calls household.get, search |
| 121 | Results | button “Get to know a new doctor” |  |  | click | address becomes /search?specialty=pediatrics&reason=new-patient-visit&zip=90034; calls household.get, search |
| 122 | Results | button “Feeling sick (cold, flu or fever)” |  |  | click | address becomes /search?specialty=pediatrics&reason=sick-visit&zip=90034; calls household.get, search |
| 123 | Results | button “Follow-up visit” |  |  | click | address becomes /search?specialty=pediatrics&reason=follow-up-visit&zip=90034; calls household.get, search |
| 124 | Results | button “Flu shot” |  |  | click | address becomes /search?specialty=pediatrics&reason=flu-shot&zip=90034; calls household.get, search |
| 125 | Results | button “Sore throat” |  |  | click | address becomes /search?specialty=pediatrics&reason=sore-throat&zip=90034; calls household.get, search |
| 126 | Results | button “Well-child checkup” |  |  | click | address becomes /search?specialty=pediatrics&reason=well-child-checkup&zip=90034; calls household.get, search |
| 127 | Results | button “First visit for a newborn” |  |  | click | address becomes /search?specialty=pediatrics&reason=newborn-visit&zip=90034; calls household.get, search |
| 128 | Results | button “School or sports physical” |  |  | click | address becomes /search?specialty=pediatrics&reason=school-sports-physical&zip=90034; calls household.get, search |
| 129 | Results | button “Childhood vaccines” |  |  | click | address becomes /search?specialty=pediatrics&reason=childhood-vaccines&zip=90034; calls household.get, search |
| 130 | Results | button “Earache or ear infection” |  |  | click | address becomes /search?specialty=pediatrics&reason=ear-infection&zip=90034; calls household.get, search |
| 131 | Results | button “Previous page” |  |  | none (disabled) | disabled |
| 132 | Results | button “1” |  | 1 of 4 | click | calls household.get, search |
| 133 | Results | button “2” |  | 2 of 4 | click | address becomes /search?specialty=pediatrics&zip=90034&page=2; calls household.get, search |
| 134 | Results | button “3” |  | 3 of 4 | click | address becomes /search?specialty=pediatrics&zip=90034&page=3; calls household.get, search |
| 135 | Results | button “5” |  | 4 of 4 | click | address becomes /search?specialty=pediatrics&zip=90034&page=5; calls household.get, search |
| 136 | Results | button “Next page” |  |  | click | address becomes /search?specialty=pediatrics&zip=90034&page=2; calls household.get, search |
| 137 | Results | button “1. Dr. Owen Price, MD” |  | 1 of 10, sampled | click | page updates in place |
| 138 | Results | button “6. Dr. Melissa Walsh, MD” |  | 6 of 10, sampled | click | page updates in place |
| 139 | Results | button “10. Dr. Micah Sherman, MD” |  | 10 of 10, sampled | click | page updates in place |
| 140 | Results | button “Zoom in” |  |  | click | page updates in place |
| 141 | Results | button “Zoom out” |  |  | click | page updates in place |
| 142 | Results | button “Re-center” |  |  | click | page updates in place |
| 143 | Results | textbox “What care you need” |  |  | type “Derm” | value set |
| 144 | Results | textbox “ZIP code” |  |  | type “90064” | value set |
| 145 | Results with a plan, page 2 where there is one | link “Leora Adler, NP” |  | 1 of 10, sampled | click | opens /doctor/prv-0108 (“Leora Adler, NP”); calls household.get, providers.get, providers.availability, reviews.list |
| 146 | Results with a plan, page 2 where there is one | link “Wed Nov 18: 8 open slots” |  | 1 of 91, sampled | click | opens /doctor/prv-0108 (“Leora Adler, NP”); calls household.get, providers.get, providers.availability, reviews.list |
| 147 | Results with a plan, page 2 where there is one | link “Dr. Micah Sherman, MD” |  | 6 of 10, sampled | click | opens /doctor/prv-0222 (“Dr. Micah Sherman, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 148 | Results with a plan, page 2 where there is one | link “Fri Nov 20: 18 open slots” |  | 46 of 91, sampled | click | opens /doctor/prv-0222 (“Dr. Micah Sherman, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 149 | Results with a plan, page 2 where there is one | link “Dr. Brooke Dalton, MD” |  | 10 of 10, sampled | click | opens /doctor/prv-0083 (“Dr. Brooke Dalton, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 150 | Results with a plan, page 2 where there is one | link “More times for Dr. Brooke Dalton, MD” |  | 91 of 91, sampled | click | opens /doctor/prv-0083 (“Dr. Brooke Dalton, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 151 | Results with a plan, page 2 where there is one | button “Dates” |  |  | click | menu opens |
| 152 | Results with a plan, page 2 where there is one | button “Visit reason” |  |  | click | menu opens |
| 153 | Results with a plan, page 2 where there is one | button “Specialty” |  |  | click | menu opens |
| 154 | Results with a plan, page 2 where there is one | radio “Any specialty” | Specialty | 1 of 26, sampled | click (already selected) | already selected (no change expected) |
| 155 | Results with a plan, page 2 where there is one | radio “OB-GYN” | Specialty | 14 of 26, sampled | choose | address becomes /search?specialty=obgyn&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; menu closes; calls household.get, search |
| 156 | Results with a plan, page 2 where there is one | radio “Urologist” | Specialty | 26 of 26, sampled | choose | address becomes /search?specialty=urology&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; menu closes; calls household.get, search |
| 157 | Results with a plan, page 2 where there is one | button “Distance” |  |  | click | menu opens |
| 158 | Results with a plan, page 2 where there is one | button “In person or video” |  |  | click | menu opens |
| 159 | Results with a plan, page 2 where there is one | button “More filters” |  |  | click | menu opens |
| 160 | Results with a plan, page 2 where there is one | button “Sort: Soonest opening” |  |  | click | menu opens |
| 161 | Results with a plan, page 2 where there is one | button “Earlier dates” |  |  | none (disabled) | disabled |
| 162 | Results with a plan, page 2 where there is one | button “Later dates” |  |  | click | address becomes /search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001&from=2026-11-25; calls household.get, search |
| 163 | Results with a plan, page 2 where there is one | button “Annual physical” |  |  | click | address becomes /search?reason=annual-physical&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 164 | Results with a plan, page 2 where there is one | button “Get to know a new doctor” |  |  | click | address becomes /search?reason=new-patient-visit&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 165 | Results with a plan, page 2 where there is one | button “Feeling sick (cold, flu or fever)” |  |  | click | address becomes /search?reason=sick-visit&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 166 | Results with a plan, page 2 where there is one | button “Follow-up visit” |  |  | click | address becomes /search?reason=follow-up-visit&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 167 | Results with a plan, page 2 where there is one | button “Flu shot” |  |  | click | address becomes /search?reason=flu-shot&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 168 | Results with a plan, page 2 where there is one | button “High blood pressure” |  |  | click | address becomes /search?reason=blood-pressure&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 169 | Results with a plan, page 2 where there is one | button “Diabetes care” |  |  | click | address becomes /search?reason=diabetes-care&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 170 | Results with a plan, page 2 where there is one | button “Prescription refill” |  |  | click | address becomes /search?reason=prescription-refill&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 171 | Results with a plan, page 2 where there is one | button “Go over test results” |  |  | click | address becomes /search?reason=lab-results&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 172 | Results with a plan, page 2 where there is one | button “Painful or frequent urination” |  |  | click | address becomes /search?reason=urinary-symptoms&zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 173 | Results with a plan, page 2 where there is one | button “Previous page” |  |  | click | address becomes /search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 174 | Results with a plan, page 2 where there is one | button “1” |  | 1 of 5 | click | address becomes /search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001; calls household.get, search |
| 175 | Results with a plan, page 2 where there is one | button “2” |  | 2 of 5 | click | calls household.get, search |
| 176 | Results with a plan, page 2 where there is one | button “3” |  | 3 of 5 | click | address becomes /search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001&page=3; calls household.get, search |
| 177 | Results with a plan, page 2 where there is one | button “4” |  | 4 of 5 | click | address becomes /search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001&page=4; calls household.get, search |
| 178 | Results with a plan, page 2 where there is one | button “20” |  | 5 of 5 | click | address becomes /search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001&page=20; calls household.get, search |
| 179 | Results with a plan, page 2 where there is one | button “Next page” |  |  | click | address becomes /search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001&page=3; calls household.get, search |
| 180 | Results with a plan, page 2 where there is one | button “11. Leora Adler, NP” |  | 1 of 10, sampled | click | page updates in place |
| 181 | Results with a plan, page 2 where there is one | button “16. Dr. Micah Sherman, MD” |  | 6 of 10, sampled | click | page updates in place |
| 182 | Results with a plan, page 2 where there is one | button “20. Dr. Brooke Dalton, MD” |  | 10 of 10, sampled | click | page updates in place |
| 183 | Results with a plan, page 2 where there is one | button “Zoom in” |  |  | click | page updates in place |
| 184 | Results with a plan, page 2 where there is one | button “Zoom out” |  |  | click | page updates in place |
| 185 | Results with a plan, page 2 where there is one | button “Re-center” |  |  | click | page updates in place |
| 186 | Results, no match | button “Dates” |  |  | click | menu opens |
| 187 | Results, no match | button “Visit reason” |  |  | click | menu opens |
| 188 | Results, no match | button “Pediatrician” |  |  | click | menu opens |
| 189 | Results, no match | button “Distance” |  |  | click | menu opens |
| 190 | Results, no match | button “In person or video” |  |  | click | menu opens |
| 191 | Results, no match | button “More filters” |  |  | click | menu opens |
| 192 | Results, no match | button “Sort: Soonest opening” |  |  | click | menu opens |
| 193 | Results, no match | button “Earlier dates” |  |  | none (disabled) | disabled |
| 194 | Results, no match | button “Later dates” |  |  | click | address becomes /search?specialty=pediatrics&q=zzzz-no-such-name&zip=90034&from=2026-11-25; calls household.get, search |
| 195 | Results, no match | button “Get to know a new doctor” |  |  | click | address becomes /search?specialty=pediatrics&reason=new-patient-visit&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 196 | Results, no match | button “Feeling sick (cold, flu or fever)” |  |  | click | address becomes /search?specialty=pediatrics&reason=sick-visit&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 197 | Results, no match | button “Follow-up visit” |  |  | click | address becomes /search?specialty=pediatrics&reason=follow-up-visit&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 198 | Results, no match | button “Flu shot” |  |  | click | address becomes /search?specialty=pediatrics&reason=flu-shot&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 199 | Results, no match | button “Sore throat” |  |  | click | address becomes /search?specialty=pediatrics&reason=sore-throat&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 200 | Results, no match | button “Well-child checkup” |  |  | click | address becomes /search?specialty=pediatrics&reason=well-child-checkup&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 201 | Results, no match | button “First visit for a newborn” |  |  | click | address becomes /search?specialty=pediatrics&reason=newborn-visit&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 202 | Results, no match | button “School or sports physical” |  |  | click | address becomes /search?specialty=pediatrics&reason=school-sports-physical&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 203 | Results, no match | button “Childhood vaccines” |  |  | click | address becomes /search?specialty=pediatrics&reason=childhood-vaccines&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 204 | Results, no match | button “Earache or ear infection” |  |  | click | address becomes /search?specialty=pediatrics&reason=ear-infection&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 205 | Results, no match | button “Remove Pediatricians” |  |  | click | address becomes /search?q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 206 | Results, no match | button “Remove “zzzz-no-such-name”” |  |  | click | address becomes /search?specialty=pediatrics&zip=90034; calls household.get, search |
| 207 | Results, no match | button “Try the next two weeks” |  |  | click | address becomes /search?specialty=pediatrics&q=zzzz-no-such-name&zip=90034&from=2026-11-25; calls household.get, search |
| 208 | Results, no match | button “Zoom in” |  |  | click | page updates in place |
| 209 | Results, no match | button “Zoom out” |  |  | click | page updates in place |
| 210 | Results, no match | button “Re-center” |  |  | click | page updates in place |
| 211 | Provider profile | link “Back to results” |  |  | click | opens /search (“46 providers”); calls household.get, search |
| 212 | Provider profile | link “Read all 24 reviews” |  |  | click (in-page link #reviews) | scrolls |
| 213 | Provider profile | link “Highlights” |  |  | click (in-page link #highlights) | scrolls |
| 214 | Provider profile | link “About” |  |  | click (in-page link #about) | page updates in place |
| 215 | Provider profile | link “Insurance” |  |  | click (in-page link #insurance) | page updates in place |
| 216 | Provider profile | link “Locations” |  |  | click (in-page link #locations) | page updates in place |
| 217 | Provider profile | link “Reviews” |  |  | click (in-page link #reviews) | page updates in place |
| 218 | Provider profile | link “4 plans in all” |  |  | click (in-page link #insurance) | scrolls |
| 219 | Provider profile | link “Directions” |  |  | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 220 | Provider profile | button “Share” |  |  | click | shows “Link to this profile copied.” |
| 221 | Provider profile | button “Save” |  |  | click | calls saved.add, household.get, providers.get, reviews.list, providers.availability; shows “Saved to your providers.” |
| 222 | Provider profile | button “New patient” |  |  | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&np=new; calls household.get, providers.get, reviews.list, providers.availability |
| 223 | Provider profile | button “Returning patient” |  |  | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&np=returning; calls household.get, providers.get, reviews.list, providers.availability |
| 224 | Provider profile | button “Compass Medical Associates 1467 Briarvale Drive, Suite 255D, Santa Monica, CA 90404 1 more location” |  |  | click | list opens |
| 225 | Provider profile | option “Pico 1467 Briarvale Drive, Suite 255D, Santa Monica, CA 90404” | Compass Medical Associates 1467 Briarvale Drive, Suite 255D, Santa Monica, CA 90404 1 more location | 1 of 2 | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&loc=loc-0030; menu closes; calls household.get, providers.get, providers.availability, reviews.list |
| 226 | Provider profile | option “Pico 7936 Willowmere Avenue, Floor 4, Santa Monica, CA 90404” | Compass Medical Associates 1467 Briarvale Drive, Suite 255D, Santa Monica, CA 90404 1 more location | 2 of 2 | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&loc=loc-0031; menu closes; calls household.get, providers.get, providers.availability, reviews.list |
| 227 | Provider profile | button “Earlier dates” |  |  | none (disabled) | disabled |
| 228 | Provider profile | button “Later dates” |  |  | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&from=2026-12-02; calls household.get, providers.get, reviews.list, providers.availability |
| 229 | Provider profile | button “Wed Nov 18: 12 open slots” |  | 1 of 9, sampled | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&day=2026-11-18; calls household.get, providers.get, reviews.list, providers.availability |
| 230 | Provider profile | button “Tue Nov 24: 3 open slots” |  | 5 of 9, sampled | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&day=2026-11-24; calls household.get, providers.get, reviews.list, providers.availability |
| 231 | Provider profile | button “Tue Dec 1: 1 open slot” |  | 9 of 9, sampled | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&day=2026-12-01; calls household.get, providers.get, reviews.list, providers.availability |
| 232 | Provider profile | button “See every open time” |  |  | click | dialog “Open times, Today, Nov 18 – Tue, Dec 1” opens |
| 233 | Provider profile | button “Close” | See every open time | 1 of 2 | click | dialog closes |
| 234 | Provider profile | button “9:15 AM” | See every open time | 1 of 39, sampled | click | opens /book/hold-0001 (“Book your visit with Dr. Dalia Schwartz, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 235 | Provider profile | button “12:00 PM” | See every open time | 1 of 59, sampled | click | opens /book/hold-0002 (“Book your visit with Dr. Dalia Schwartz, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 236 | Provider profile | button “6:00 PM” | See every open time | 30 of 58, sampled | click | opens /book/hold-0003 (“Book your visit with Dr. Dalia Schwartz, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 237 | Provider profile | button “10:00 AM” | See every open time | 20 of 38, sampled | click | opens /book/hold-0004 (“Book your visit with Dr. Dalia Schwartz, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 238 | Provider profile | button “11:15 AM” | See every open time | 37 of 37, sampled | click | opens /book/hold-0005 (“Book your visit with Dr. Dalia Schwartz, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 239 | Provider profile | button “6:20 PM” | See every open time | 57 of 57, sampled | click | opens /book/hold-0006 (“Book your visit with Dr. Dalia Schwartz, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM (simulated time). Book before then.” |
| 240 | Provider profile | button “Close” | See every open time | 2 of 2 | click | dialog closes |
| 241 | Provider profile | button “Show more” |  |  | click | page updates in place |
| 242 | Provider profile | button “Show all 19 visit reasons” |  |  | click | page updates in place |
| 243 | Provider profile | button “1. 1467 Briarvale Drive, Suite 255D, Santa Monica, CA 90404” |  | 1 of 2 | click | page updates in place |
| 244 | Provider profile | button “2. 7936 Willowmere Avenue, Floor 4, Santa Monica, CA 90404” |  | 2 of 2 | click | page updates in place |
| 245 | Provider profile | button “Zoom in” |  |  | click | page updates in place |
| 246 | Provider profile | button “Zoom out” |  |  | click | page updates in place |
| 247 | Provider profile | button “Re-center” |  |  | click | page updates in place |
| 248 | Provider profile | button “Newer” |  |  | none (disabled) | disabled |
| 249 | Provider profile | button “Older” |  |  | click | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&rpage=2; calls household.get, providers.get, reviews.list, providers.availability |
| 250 | Provider profile | combobox “Visit reason” |  |  | select “Annual physical” | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&reason=annual-physical; calls household.get, providers.get, reviews.list, providers.availability |
| 251 | Provider profile | combobox “Plan and patient” |  |  | select “Haoran: Harborline Health · Choice EPO” | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&plan=harborline-epo&patient=pat-002; calls household.get, providers.get, reviews.list, providers.availability |
| 252 | Provider profile | combobox “Plan to check” |  |  | select “Haoran: Harborline Health · Choice EPO” | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&plan=harborline-epo&patient=pat-002; calls household.get, providers.get, reviews.list, providers.availability |
| 253 | Provider profile | combobox “Sort reviews” |  |  | select “Highest rated” | address becomes /doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034&rsort=highest; calls household.get, providers.get, reviews.list, providers.availability |
| 254 | Specialties | link “Allergists” |  | 1 of 25, sampled | click | opens /specialties/allergy-immunology (“9 Allergists you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 255 | Specialties | link “OB-GYNs” |  | 13 of 25, sampled | click | opens /specialties/obgyn (“12 OB-GYNs you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 256 | Specialties | link “Urologists” |  | 25 of 25, sampled | click | opens /specialties/urology (“9 Urologists you can book in Westside, Los Angeles”); calls household.get, specialties.get, search |
| 257 | Specialties | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 258 | Specialties | button “Search” |  |  | click | opens /search (“285 providers”); calls household.get, search |
| 259 | Specialties | textbox “What care you need” |  |  | type “Derm” | value set |
| 260 | Specialties | textbox “ZIP code” |  |  | type “90064” | value set |
| 261 | Specialty | link “Search with more filters” |  |  | click | opens /search (“46 providers”); calls household.get, search |
| 262 | Specialty | link “Dr. Owen Price, MD” |  | 1 of 20, sampled | click | opens /doctor/prv-0071 (“Dr. Owen Price, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 263 | Specialty | link “Wed Nov 18: 10 open slots” |  | 1 of 60, sampled | click | opens /doctor/prv-0071 (“Dr. Owen Price, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 264 | Specialty | link “More times for Dr. Melissa Walsh, MD” |  | 31 of 60, sampled | click | opens /doctor/prv-0127 (“Dr. Melissa Walsh, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 265 | Specialty | link “Dr. Gwen Cooper, MD” |  | 11 of 20, sampled | click | opens /doctor/prv-0132 (“Dr. Gwen Cooper, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 266 | Specialty | link “33 ratings” |  | 20 of 20, sampled | click | opens /doctor/prv-0236 (“Dr. Vivian Tian, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 267 | Specialty | link “More times for Dr. Vivian Tian, MD” |  | 60 of 60, sampled | click | opens /doctor/prv-0236 (“Dr. Vivian Tian, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 268 | Specialty | link “1” |  | 1 of 5 | click | calls household.get, specialties.get, search |
| 269 | Specialty | link “2” |  | 2 of 5 | click | address becomes /specialties/pediatrics?page=2; calls household.get, specialties.get, search |
| 270 | Specialty | link “3” |  | 3 of 5 | click | address becomes /specialties/pediatrics?page=3; calls household.get, specialties.get, search |
| 271 | Specialty | link “4” |  | 4 of 5 | click | address becomes /specialties/pediatrics?page=4; calls household.get, specialties.get, search |
| 272 | Specialty | link “5” |  | 5 of 5 | click | address becomes /specialties/pediatrics?page=5; calls household.get, specialties.get, search |
| 273 | Specialty | link “Get to know a new doctor” |  |  | click | opens /search (“46 providers”); calls household.get, search |
| 274 | Specialty | link “Feeling sick (cold, flu or fever)” |  |  | click | opens /search (“36 providers”); calls household.get, search |
| 275 | Specialty | link “Follow-up visit” |  |  | click | opens /search (“46 providers”); calls household.get, search |
| 276 | Specialty | link “Flu shot” |  |  | click | opens /search (“38 providers”); calls household.get, search |
| 277 | Specialty | link “Sore throat” |  |  | click | opens /search (“41 providers”); calls household.get, search |
| 278 | Specialty | link “Well-child checkup” |  |  | click | opens /search (“37 providers”); calls household.get, search |
| 279 | Specialty | link “First visit for a newborn” |  |  | click | opens /search (“40 providers”); calls household.get, search |
| 280 | Specialty | link “School or sports physical” |  |  | click | opens /search (“35 providers”); calls household.get, search |
| 281 | Specialty | link “Childhood vaccines” |  |  | click | opens /search (“39 providers”); calls household.get, search |
| 282 | Specialty | link “Earache or ear infection” |  |  | click | opens /search (“41 providers”); calls household.get, search |
| 283 | Specialty | link “Rash on a child's skin” |  |  | click | opens /search (“36 providers”); calls household.get, search |
| 284 | Specialty | link “ADHD evaluation” |  |  | click | opens /search (“37 providers”); calls household.get, search |
| 285 | Specialty | link “Questions about growth or development” |  |  | click | opens /search (“37 providers”); calls household.get, search |
| 286 | Specialty | link “Asthma” |  |  | click | opens /search (“36 providers”); calls household.get, search |
| 287 | Specialty | button “Insurance plan” |  |  | click | dialog “Choose your insurance” opens |
| 288 | Specialty | button “Search” |  |  | click | opens /search (“46 providers”); calls household.get, search |
| 289 | Specialty | button “Plans from CobaltCare” |  |  | click | dialog “Choose your insurance” opens |
| 290 | Specialty | button “Plans from Harborline Health” |  |  | click | dialog “Choose your insurance” opens |
| 291 | Specialty | button “Plans from Sunmesa Health” |  |  | click | dialog “Choose your insurance” opens |
| 292 | Specialty | button “Plans from Juniper Crest Health” |  |  | click | dialog “Choose your insurance” opens |
| 293 | Specialty | button “Plans from Larkspur Mutual” |  |  | click | dialog “Choose your insurance” opens |
| 294 | Specialty | button “All 12 carriers” |  |  | click | dialog “Choose your insurance” opens |
| 295 | Specialty | button “Choose your plan” |  |  | click | dialog “Choose your insurance” opens |
| 296 | Specialty | button “1. Dr. Owen Price, MD” |  | 1 of 10, sampled | click | opens /doctor/prv-0071 (“Dr. Owen Price, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 297 | Specialty | button “6. Dr. Gwen Cooper, MD” |  | 6 of 10, sampled | click | opens /doctor/prv-0132 (“Dr. Gwen Cooper, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 298 | Specialty | button “10. Dr. Vivian Tian, MD” |  | 10 of 10, sampled | click | opens /doctor/prv-0236 (“Dr. Vivian Tian, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 299 | Specialty | button “Zoom in” |  |  | click | page updates in place |
| 300 | Specialty | button “Zoom out” |  |  | click | page updates in place |
| 301 | Specialty | button “Re-center” |  |  | click | page updates in place |
| 302 | Specialty | textbox “What care you need” |  |  | type “Derm” | value set |
| 303 | Specialty | textbox “ZIP code” |  |  | type “90064” | value set |
| 304 | Booking | link “Back to the profile” |  |  | click | opens /doctor/prv-0013 (“Dr. Kian Soltani, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 305 | Booking | link “Dr. Kian Soltani, MD” |  |  | click | opens /doctor/prv-0013 (“Dr. Kian Soltani, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 306 | Booking | combobox “Where is the problem?” |  |  | select “Shoulder” | address becomes /book/hold-0007?reason=knee-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Shoulder&a.q-ortho-imaging=no |
| 307 | Booking | textbox “In a sentence or two, what should this visit cover?” |  |  | type “None so far” | value set |
| 308 | Booking | radio “Knee pain In person” |  |  | click (already selected) | already selected (no change expected) |
| 309 | Booking | radio “Back pain In person or video” |  |  | choose | address becomes /book/hold-0007?reason=back-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no |
| 310 | Booking | radio “Shoulder pain In person” |  |  | choose | address becomes /book/hold-0007?reason=shoulder-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no |
| 311 | Booking | radio “Joint pain and swelling In person” |  |  | choose | address becomes /book/hold-0007?reason=joint-swelling&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no |
| 312 | Booking | radio “Arthritis In person or video” |  |  | choose | address becomes /book/hold-0007?reason=arthritis&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no |
| 313 | Booking | radio “Foot or heel pain In person” |  |  | choose | address becomes /book/hold-0007?reason=foot-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no |
| 314 | Booking | radio “Hui Lin (you) You · 38 years” |  |  | click (already selected) | already selected (no change expected) |
| 315 | Booking | radio “Haoran Lin Partner · 40 years” |  |  | choose | address becomes /book/hold-0007?patient=pat-002&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no; calls household.get, providers.get, practices.get |
| 316 | Booking | radio “Mia Lin Child · 9 years · you book as guardian” |  |  | choose | address becomes /book/hold-0007?patient=pat-003&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no; calls household.get, providers.get, practices.get |
| 317 | Booking | radio “Leo Lin Child · 6 years · you book as guardian” |  |  | choose | address becomes /book/hold-0007?patient=pat-004&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no; calls household.get, providers.get, practices.get |
| 318 | Booking | radio “CobaltCare · PPO Silver (PPO) In network on Tuesday, November 24, 2026 · Member CCS-4417-0921” |  |  | click (already selected) | already selected (no change expected) |
| 319 | Booking | radio “Pay for this visit myself The practice bills you directly; no plan is used.” |  |  | choose | address becomes /book/hold-0007?reason=knee-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no&pay=self |
| 320 | Booking | radio “Yes” |  | 1 of 2 | choose | address becomes /book/hold-0007?reason=knee-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=yes&a.q-ortho-area=Knee&a.q-ortho-imaging=no |
| 321 | Booking | radio “No” |  | 2 of 2 | click (already selected) | already selected (no change expected) |
| 322 | Booking | radio “Yes” |  | 1 of 2 | choose | address becomes /book/hold-0007?reason=knee-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=yes |
| 323 | Booking | radio “No” |  | 2 of 2 | click (already selected) | already selected (no change expected) |
| 324 | Booking | button “Book this visit” |  |  | click | opens /appointments/appt-0078 (“Knee pain with Dr. Kian Soltani, MD”); calls appointments.book, household.get, appointments.get, notices.list, practices.get; shows “Your visit is booked Knee pain with Dr. Kian Soltani, MD on Tuesday, November 24, 2026 at 8:10 AM. A confirmation was se” |
| 325 | Booking | button “Let this time go” |  |  | click | opens /doctor/prv-0013 (“Dr. Kian Soltani, MD”); calls slots.release, household.get, providers.get, providers.availability, reviews.list |
| 326 | Appointments, upcoming | link “Upcoming” |  |  | click | calls household.get, appointments.list |
| 327 | Appointments, upcoming | link “Past” |  |  | click | address becomes /appointments?tab=past; calls household.get, appointments.list |
| 328 | Appointments, upcoming | link “Saved clinicians” |  |  | click | address becomes /appointments?tab=saved; calls household.get |
| 329 | Appointments, upcoming | link “Follow-up visit with Dr. Alan Tian, MD” |  | 1 of 12, sampled | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Alan Tian, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 330 | Appointments, upcoming | link “Cavity filling with Dr. Funmi Olawale, DDS” |  | 7 of 12, sampled | click | opens /appointments/appt-0076 (“Cavity filling with Dr. Funmi Olawale, DDS”); calls household.get, appointments.get, notices.list, practices.get |
| 331 | Appointments, upcoming | link “View details” |  | 12 of 12, sampled | click | opens /appointments/appt-0074 (“Follow-up visit with Dr. Andrew Zhou, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 332 | Appointments, upcoming | button “Reschedule” |  | 1 of 12, sampled | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 333 | Appointments, upcoming | button “Reschedule” |  | 7 of 12, sampled | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 334 | Appointments, upcoming | button “Cancel visit” |  | 12 of 12, sampled | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 335 | Appointments, past | link “Upcoming” |  |  | click | address becomes /appointments; calls household.get, appointments.list |
| 336 | Appointments, past | link “Past” |  |  | click | calls household.get, appointments.list |
| 337 | Appointments, past | link “Saved clinicians” |  |  | click | address becomes /appointments?tab=saved; calls household.get |
| 338 | Appointments, past | link “Routine eye exam with Dr. Allison Dalton, OD” |  | 1 of 144, sampled | click | opens /appointments/appt-0072 (“Routine eye exam with Dr. Allison Dalton, OD”); calls household.get, appointments.get, notices.list, practices.get |
| 339 | Appointments, past | link “Teeth cleaning and checkup with Dr. Funmi Olawale, DDS” |  | 73 of 144, sampled | click | opens /appointments/appt-0028 (“Teeth cleaning and checkup with Dr. Funmi Olawale, DDS”); calls household.get, appointments.get, notices.list, practices.get |
| 340 | Appointments, past | link “View details” |  | 144 of 144, sampled | click | opens /appointments/appt-0001 (“Feeling sick (cold, flu or fever) with Dr. Andrew Zhou, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 341 | Appointments, saved clinicians | link “Upcoming” |  |  | click | address becomes /appointments; calls household.get, appointments.list |
| 342 | Appointments, saved clinicians | link “Past” |  |  | click | address becomes /appointments?tab=past; calls household.get, appointments.list |
| 343 | Appointments, saved clinicians | link “Saved clinicians” |  |  | click | calls household.get |
| 344 | Appointments, saved clinicians | link “Dr. Andrew Zhou, MD” |  | 1 of 14, sampled | click | opens /doctor/prv-0234 (“Dr. Andrew Zhou, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 345 | Appointments, saved clinicians | link “See open times” |  | 8 of 14, sampled | click | opens /doctor/prv-0278 (“Dr. Funmi Olawale, DDS”); calls household.get, providers.get, reviews.list, providers.availability |
| 346 | Appointments, saved clinicians | link “See open times” |  | 14 of 14, sampled | click | opens /doctor/prv-0011 (“Dr. Dalia Schwartz, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 347 | Appointments, saved clinicians | button “Remove Dr. Andrew Zhou, MD” |  | 1 of 7, sampled | click | calls saved.remove, household.get; shows “Removed from your saved providers.” |
| 348 | Appointments, saved clinicians | button “Remove Dr. Ramon Torres, MD” |  | 4 of 6, sampled | click | calls saved.remove, household.get |
| 349 | Appointments, saved clinicians | button “Remove Dr. Dalia Schwartz, MD” |  | 5 of 5 | click | calls saved.remove, household.get |
| 350 | Appointment | link “All visits” |  |  | click | opens /appointments (“Your visits”); calls household.get, appointments.list |
| 351 | Appointment | link “Dr. Alan Tian, MD” |  |  | click | opens /doctor/prv-0025 (“Dr. Alan Tian, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 352 | Appointment | button “Reschedule” |  |  | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 353 | Appointment | button “Cancel visit” |  |  | click | nothing happens: out of scope for v1 (“Coming in a later version”) |
| 354 | Appointment | button “234 Cotterell Avenue, Suite 108, Los Angeles, CA 90034” |  |  | click | page updates in place |
| 355 | Appointment | button “Zoom in” |  |  | click | page updates in place |
| 356 | Appointment | button “Zoom out” |  |  | click | page updates in place |
| 357 | Appointment | button “Re-center” |  |  | click | page updates in place |
| 358 | Not found (clinician) | link “Home” |  |  | click | opens / (“Find a clinician nearby, see their open times and book”); calls household.get, search, appointments.list |
| 359 | Not found (path) | link “Go to the home page” |  |  | click | opens / (“Find a clinician nearby, see their open times and book”); calls household.get, search, appointments.list |

Paths: Home `/`; Results `/search?specialty=pediatrics&zip=90034`; Results with a plan, page 2 where there is one `/search?zip=90034&plan=cobaltcare-ppo-silver&patient=pat-001&page=2`; Results, no match `/search?specialty=pediatrics&zip=90034&q=zzzz-no-such-name`; Provider profile `/doctor/prv-0011?back=specialty%3Dpediatrics%26zip%3D90034`; Specialties `/specialties`; Specialty `/specialties/pediatrics`; Booking `/book/hold-0007?reason=knee-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24&a.q-records=no&a.q-ortho-area=Knee&a.q-ortho-imaging=no`; Appointments, upcoming `/appointments`; Appointments, past `/appointments?tab=past`; Appointments, saved clinicians `/appointments?tab=saved`; Appointment `/appointments/appt-0073`; Not found (clinician) `/doctor/prv-does-not-exist`; Not found (path) `/no-such-page`.

## Accessibility

Per page: the number of visible h1 elements; controls without an accessible name in the accessibility tree (as Playwright computes it with `ariaSnapshot`); the first tab stops from the top of the page, each of which must show a focus indicator while focused with the keyboard (an outline or a box shadow on the control, or else a visible change on it or its close wrapper between focused and not focused, compared on screenshots with the caret hidden); the document language and title.

| Page | Path | h1 | Controls without a name | Tab stops checked | Without a focus indicator | lang | Title |
|---|---|---|---|---|---|---|---|
| Home | `/` | 1 | none | 30 | none | en | Find and book care · Visitwise |
| Results | `/search?specialty=pediatrics&zip=90034` | 1 | none | 30 | none | en | Pediatricians near Palms, Los Angeles · Visitwise |
| Provider profile | `/doctor/prv-0071` | 1 | none | 30 | none | en | Dr. Owen Price, MD · Pediatrician · Visitwise |
| Specialties | `/specialties` | 1 | none | 30 | none | en | Specialties · Visitwise |
| Specialty | `/specialties/pediatrics` | 1 | none | 30 | none | en | Pediatricians in Westside, Los Angeles · Visitwise |
| Booking | `/book/hold-0001?reason=knee-pain&patient=pat-001&plan=cobaltcare-ppo-silver&back=%2Fdoctor%2Fprv-0013%3Fpatient%3Dpat-001%26plan%3Dcobaltcare-ppo-silver%26reason%3Dknee-pain%26loc%3Dloc-0014%26day%3D2026-11-24` | 1 | none | 16 | none | en | Book with Dr. Kian Soltani, MD · Visitwise |
| Appointments | `/appointments` | 1 | none | 29 | none | en | Upcoming visits · Visitwise |
| Saved clinicians | `/appointments?tab=saved` | 1 | none | 27 | none | en | Saved clinicians · Visitwise |
| Appointment | `/appointments/appt-0073` | 1 | none | 14 | none | en | Follow-up visit with Dr. Alan Tian, MD · Visitwise |
| Not found | `/doctor/prv-does-not-exist` | 1 | none | 7 | none | en | We couldn’t find that clinician · Visitwise |

### A booking with the keyboard only

Profile → day cell → time (holds it) → booking page → intake answers → Book this visit, using Tab, Enter, Space, the arrow keys and typing only; no mouse.

| Step | Tab presses |
|---|---|
| Tab to the day cell “Mon Nov 23: 12 open slots” | 20 |
| Tab to the time 9:10 AM, Enter (holds it) | 6 |
| Tab to “In a sentence or two, what should this visit cover?”, type an answer, Tab on | 5 |
| Tab to “Is an interpreter needed at the visit?”, ArrowDown chooses an answer | 0 (the previous Tab had already moved focus there) |
| Tab to “Is a form needed (school, sports, work)?”, Space answers “Yes” | 1 |
| Tab to Book this visit, Enter | 1 |

Result: appointments.get appt-0078: booked on slot:prv-0029:loc-0034:in_person:20261123T0910.

| After | Focus |
|---|---|
| pick a day (Enter) | button “Mon Nov 23: 12 open slots” |
| answer “In a sentence or two, what should this visit cover?” | select “Is an interpreter needed at the visit?” |
| answer “Is an interpreter needed at the visit?” | select “Is an interpreter needed at the visit?” |
| answer “Is a form needed (school, sports, work)?” | radio “Yes” of “Is a form needed (school, sports, work)?” |

### Map pins in reading order

Results for pediatrics near the home ZIP: the order of the pin buttons in the map, as assistive technology and Tab meet them, before and after the pointer rests on result row 3 and leaves.

| When | Pin order |
|---|---|
| Page loaded | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 |
| After pointing at row 3 | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 |

**Accessibility failures: 0.**

## Forbidden requests

The direct requests the browser may not make (`env.*` through `/api/call`, a write without the CSRF header, a call with no session) and their 403/401 replies are in [denials.json](denials.json) (written by the last test of the suite).
