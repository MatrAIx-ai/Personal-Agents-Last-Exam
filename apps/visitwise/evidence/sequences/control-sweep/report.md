# Control sweep and accessibility

Written by `apps/visitwise/tests/browser/gui.test.cjs` (with `support/sweep.cjs`) against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json`; the viewport is 1600×1000, and 390×844 for the pages marked “phone”; the browser is Chromium (Playwright 1.56.1).

- **What is exercised**: every visible control of each page, found with `getByRole`. Links and buttons are clicked, a select gets another option, a text field is typed in, and checkboxes and radios are clicked. A control that opens a menu, a popover or a dialog is opened again for each control inside it (“Inside” column).
- **Pass rule**: every action must give a visible response (the address, the page, a dialog, a form value or an App call changes) and log no console error. An entry point to something the site does not have opens a dialog that says so.
- **Families**: a family of repeating controls (provider rows, day cells, A–Z links, map pins, open times, the radios of one group) with more than 5 members is sampled: the first, the middle and the last (“Family” column: “2 of 14, sampled”).
- **Already exercised elsewhere**: the header and footer are the same on every page, so their controls are exercised on the first page that shows them. A dialog with several openers (the plan picker) has its controls exercised through the first one; each opener is still clicked.
- **Inert**: controls inside an inert container are counted and not exercised.
- **Not here**: error states (taken slot, ended hold, out of network, stale conflict) are exercised in their own sequences.

## Totals

| Page | Controls visible | Families | Rows exercised | Already exercised elsewhere | Inert | Seconds |
|---|---|---|---|---|---|---|
| Home | 105 | 51 | 110 | 97 | 0 | 200.2 |
| Home: header and footer | 43 | 28 | 62 | 14 | 0 | 92.4 |
| Results | 185 | 55 | 147 | 14 | 0 | 166.1 |
| Results with a plan | 194 | 55 | 42 | 72 | 0 | 55.8 |
| Results, no match | 78 | 52 | 26 | 65 | 0 | 25.9 |
| Results in New York | 172 | 60 | 43 | 72 | 0 | 55.1 |
| Which place | 208 | 58 | 45 | 72 | 0 | 58.8 |
| Provider profile | 113 | 75 | 70 | 34 | 0 | 127.4 |
| Specialties | 119 | 33 | 7 | 46 | 0 | 9.2 |
| Specialty | 241 | 67 | 57 | 148 | 0 | 98 |
| Doctors | 110 | 39 | 20 | 44 | 0 | 30.6 |
| Practices | 111 | 40 | 19 | 46 | 0 | 25.8 |
| Practice | 54 | 38 | 13 | 41 | 0 | 15.3 |
| Hospitals | 106 | 36 | 10 | 46 | 0 | 13.9 |
| Hospital | 56 | 39 | 13 | 46 | 0 | 21.9 |
| Insurance carriers | 80 | 33 | 9 | 44 | 0 | 13.2 |
| Insurance carrier | 109 | 33 | 10 | 44 | 0 | 15.8 |
| Locations | 58 | 34 | 8 | 46 | 0 | 11.1 |
| Location | 216 | 35 | 14 | 44 | 0 | 22.7 |
| Conditions | 303 | 36 | 10 | 46 | 0 | 15.1 |
| Condition | 58 | 37 | 12 | 46 | 0 | 22.2 |
| Booking | 70 | 55 | 27 | 33 | 0 | 54.7 |
| Appointments, upcoming | 76 | 34 | 10 | 33 | 0 | 16.5 |
| Appointments, past | 147 | 35 | 13 | 31 | 0 | 18.6 |
| Appointment | 63 | 48 | 25 | 43 | 0 | 28.4 |
| Reschedule | 56 | 32 | 6 | 33 | 0 | 11.3 |
| Cancel | 52 | 37 | 11 | 31 | 0 | 13.3 |
| Review | 62 | 34 | 10 | 33 | 0 | 7.2 |
| Care team | 114 | 33 | 13 | 31 | 0 | 25 |
| Messages | 80 | 38 | 17 | 33 | 0 | 27.4 |
| Insurance cards | 86 | 32 | 36 | 42 | 0 | 22.3 |
| Family | 64 | 32 | 39 | 33 | 0 | 26.7 |
| Reviews | 66 | 30 | 10 | 31 | 0 | 18.5 |
| Fees | 56 | 30 | 7 | 33 | 0 | 14.2 |
| Profile | 56 | 32 | 21 | 33 | 0 | 18.8 |
| Settings | 58 | 35 | 11 | 31 | 0 | 17.7 |
| How it works | 49 | 34 | 6 | 33 | 0 | 12 |
| Help | 53 | 38 | 10 | 33 | 0 | 14.3 |
| Help topic | 55 | 35 | 13 | 33 | 0 | 24.7 |
| About | 51 | 32 | 8 | 33 | 0 | 14.3 |
| Privacy choices | 46 | 30 | 3 | 33 | 0 | 6.2 |
| Password | 44 | 29 | 3 | 31 | 0 | 7 |
| Not found (clinician) | 44 | 29 | 1 | 33 | 0 | 3.8 |
| Not found (path) | 42 | 27 | 1 | 31 | 0 | 3.7 |
| Logged out: home | 140 | 71 | 57 | 145 | 0 | 103.7 |
| Logged out: log in | 48 | 33 | 14 | 29 | 0 | 12.7 |
| Logged out: an account page | 45 | 30 | 6 | 31 | 0 | 8.6 |
| Home (phone, 390 px): header and footer | 38 | 23 | 13 | 27 | 0 | 27.8 |
| Results (phone, 390 px): header and footer | 40 | 25 | 13 | 29 | 0 | 22.6 |

**1151 control actions, 0 failed.** Disabled controls: 26; controls not allowed in this run (aria-disabled): 0.

## Controls

| # | Page | Control | Inside | Family | Action | Result |
|---|---|---|---|---|---|---|
| 1 | Home | link “All appointments” |  |  | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 2 | Home | link “Dec 21, 2026, 8:00 AM PT Dr. Daniel J Lee, DO · Follow-up visit Booked For Hui” |  |  | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 3 | Home | link “Dec 29, 2026, 11:00 AM PT Dr. Parisa Khorsandi, MD · Pediatric Follow Up Booked For Leo” |  |  | click | opens /appointments/appt-0076 (“Pediatric Follow Up with Dr. Parisa Khorsandi, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 4 | Home | link “Jan 7, 2027, 11:30 AM PT Dr. Jodie Raffi, MD · Follow-up visit Booked For Hui” |  |  | click | opens /appointments/appt-0075 (“Follow-up visit with Dr. Jodie Raffi, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 5 | Home | link “See all” |  |  | click | opens /care-team (“Care team”); calls household.get, care_team.get |
| 6 | Home | link “Dr. Parisa Khorsandi, MD Pediatrician” |  |  | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 7 | Home | link “Dr. Daniel J Lee, DO Family Physician” |  |  | click | opens /doctor/prv-z601676 (“Dr. Daniel J Lee, DO”); calls household.get, providers.get, reviews.list, providers.availability |
| 8 | Home | link “Dr. Daniel Maghen, MD Pediatrician” |  |  | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 9 | Home | link “See all (53)” |  | 1 of 2 | click | opens /search (“53 Providers”); calls household.get, search |
| 10 | Home | link “Dr. Maria Cynthia S Lopez, MD” |  | 1 of 40, sampled | click | opens /doctor/prv-z601686 (“Dr. Maria Cynthia S Lopez, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 11 | Home | link “See more” |  | 1 of 2 | click | opens /search (“53 Providers”); calls household.get, search |
| 12 | Home | link “See all (15)” |  | 2 of 2 | click | opens /search (“15 Providers”); calls household.get, search |
| 13 | Home | link “Dr. Danielle Akry, DDS” |  | 21 of 40, sampled | click | opens /doctor/prv-1124543574 (“Dr. Danielle Akry, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 14 | Home | link “Book online” |  | 40 of 40, sampled | click | opens /doctor/prv-1760906465 (“Dr. Jason Monempour, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 15 | Home | link “See more” |  | 2 of 2 | click | opens /search (“15 Providers”); calls household.get, search |
| 16 | Home | link “Primary Care” |  |  | click | opens /specialties/primary-care-doctors (“54 Doctors you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 17 | Home | link “Dentist” |  |  | click | opens /specialties/dentists (“27 Dentists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 18 | Home | link “OB-GYN” |  |  | click | opens /specialties/obgyns (“22 OB-GYNs you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 19 | Home | link “Dermatologist” |  |  | click | opens /specialties/dermatologists (“22 Dermatologists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 20 | Home | link “Psychiatrist” |  |  | click | opens /specialties/psychiatrists (“25 Psychiatrists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 21 | Home | link “Eye Doctor” |  |  | click | opens /specialties/eye-doctors (“44 Eye Doctors you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 22 | Home | link “See specialties” |  | 1 of 3 | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 23 | Home | link “See doctors” |  | 2 of 3 | click | opens /search (“429 Providers”); calls household.get, search |
| 24 | Home | link “See open times” |  | 3 of 3 | click | opens /search (“85 Providers”); calls household.get, search |
| 25 | Home | link “Learn about listing your practice” |  |  | click | opens /about/practices (“List your practice on Visitwise”); calls household.get |
| 26 | Home | link “Cedars-Sinai Medical Center” |  |  | click | opens /hospitals/hosp-cedars-sinai-medical-center (“Cedars-Sinai Medical Center”); calls household.get, hospitals.get |
| 27 | Home | link “Providence Cedars Sinai Tarzana Medical Center” |  |  | click | opens /hospitals/hosp-providence-cedars-sinai-tarzana-medical-center (“Providence Cedars Sinai Tarzana Medical Center”); calls household.get, hospitals.get |
| 28 | Home | link “Ronald Reagan UCLA Medical Center” |  |  | click | opens /hospitals/hosp-ronald-reagan-ucla-medical-center (“Ronald Reagan UCLA Medical Center”); calls household.get, hospitals.get |
| 29 | Home | link “Northridge Hospital Medical Center” |  |  | click | opens /hospitals/hosp-northridge-hospital-medical-center (“Northridge Hospital Medical Center”); calls household.get, hospitals.get |
| 30 | Home | link “Santa Monica - UCLA Medical Center & Orthopaedic Hospital” |  |  | click | opens /hospitals/hosp-santa-monica-ucla-medical-center-and-orthopaedic-hospital (“Santa Monica - UCLA Medical Center & Orthopaedic Hospital”); calls household.get, hospitals.get |
| 31 | Home | link “Saint John's Health Center” |  |  | click | opens /hospitals/hosp-saint-johns-health-center (“Saint John's Health Center”); calls household.get, hospitals.get |
| 32 | Home | link “View job openings” |  |  | click | opens /about/careers (“Careers”); calls household.get |
| 33 | Home | button “Care assistant” |  |  | click | dialog “The care assistant is not available here” opens |
| 34 | Home | link “Browse conditions” | Care assistant |  | click | opens /conditions (“Browse conditions”); dialog closes; calls household.get, visit_reasons.list |
| 35 | Home | button “Close” | Care assistant |  | click | dialog closes |
| 36 | Home | button “OK” | Care assistant |  | click | dialog closes |
| 37 | Home | button “Classic search” |  |  | click | page updates in place |
| 38 | Home | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 39 | Home | button “Close” | Insurance plan |  | click | dialog closes |
| 40 | Home | button “Hui (you): Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 41 | Home | button “Haoran · Partner: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 42 | Home | button “Mia · Child: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 43 | Home | button “Leo · Child: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 44 | Home | button “I’m paying for myself” | Insurance plan |  | click | dialog closes |
| 45 | Home | button “Cancel” | Insurance plan |  | click | dialog closes |
| 46 | Home | searchbox “Search carriers and plans” | Insurance plan |  | type “None so far” | value set |
| 47 | Home | option “Aetna” | Insurance plan | 1 of 33, sampled | click | already selected (no change expected) |
| 48 | Home | option “Ambetter” | Insurance plan | 17 of 33, sampled | click | page updates in place |
| 49 | Home | option “Wellpoint” | Insurance plan | 33 of 33, sampled | click | page updates in place |
| 50 | Home | option “Aetna PPO PPO” | Insurance plan | 1 of 2 | click | dialog closes |
| 51 | Home | option “Aetna Medicare Dual Care (HMO D-SNP) Medicare Advantage” | Insurance plan | 2 of 2 | click | dialog closes |
| 52 | Home | button “Find care” |  |  | click | opens /search (“0 In-network providers”); calls household.get, search |
| 53 | Home | button “Plans from BlueCross BlueShield” |  |  | click | dialog “Add your insurance” opens |
| 54 | Home | option “AZ BlueJourney PPO Medicare Advantage” | Plans from BlueCross BlueShield | 1 of 7, sampled | click | opens /search (“0 In-network providers”); dialog closes; calls household.get, search |
| 55 | Home | option “Blue Choice Preferred PPO (Illinois) PPO” | Plans from BlueCross BlueShield | 4 of 7, sampled | click | opens /search (“0 In-network providers”); dialog closes; calls household.get, search |
| 56 | Home | option “Blue Precision HMO (Illinois) HMO” | Plans from BlueCross BlueShield | 7 of 7, sampled | click | opens /search (“0 In-network providers”); dialog closes; calls household.get, search |
| 57 | Home | button “Plans from UnitedHealthcare” |  |  | click | dialog “Add your insurance” opens |
| 58 | Home | button “Plans from Aetna” |  |  | click | dialog “Add your insurance” opens |
| 59 | Home | button “Plans from Cigna” |  |  | click | dialog “Add your insurance” opens |
| 60 | Home | button “Plans from Medicare” |  |  | click | dialog “Add your insurance” opens |
| 61 | Home | button “See all (33)” |  |  | click | dialog “Add your insurance” opens |
| 62 | Home | button “Choose your insurance” |  |  | click | dialog “Add your insurance” opens |
| 63 | Home | button “Earlier cards” |  | 1 of 2 | none (disabled) | disabled |
| 64 | Home | button “More cards” |  | 1 of 2 | click | page updates in place |
| 65 | Home | button “Earlier cards” |  | 2 of 2 | none (disabled) | disabled |
| 66 | Home | button “More cards” |  | 2 of 2 | click | page updates in place |
| 67 | Home | button “QR code for the phone app” |  |  | click | dialog “The QR code is not available here” opens |
| 68 | Home | button “Close” | QR code for the phone app |  | click | dialog closes |
| 69 | Home | button “OK” | QR code for the phone app |  | click | dialog closes |
| 70 | Home | button “Get it from the App Store” |  |  | click | dialog “The phone app is not available here” opens |
| 71 | Home | button “Close” | Get it from the App Store |  | click | dialog closes |
| 72 | Home | button “OK” | Get it from the App Store |  | click | dialog closes |
| 73 | Home | button “Get it from Google Play” |  |  | click | dialog “The phone app is not available here” opens |
| 74 | Home | button “an AI phone assistant” |  |  | click | dialog “The AI phone assistant is not available here” opens |
| 75 | Home | link “Practices on Visitwise” | an AI phone assistant |  | click | opens /practices (“Browse practices”); dialog closes; calls household.get, practices.list |
| 76 | Home | button “Close” | an AI phone assistant |  | click | dialog closes |
| 77 | Home | button “OK” | an AI phone assistant |  | click | dialog closes |
| 78 | Home | button “Partner with Visitwise” |  |  | click | dialog “Health system partnerships are not available here” opens |
| 79 | Home | link “Browse hospitals” | Partner with Visitwise |  | click | opens /hospitals (“Browse hospitals”); dialog closes; calls household.get, hospitals.list |
| 80 | Home | button “Close” | Partner with Visitwise |  | click | dialog closes |
| 81 | Home | button “OK” | Partner with Visitwise |  | click | dialog closes |
| 82 | Home | button “New York City” |  | 1 of 10, sampled | click | menu opens; calls locations.get |
| 83 | Home | link “New York City Doctors” | New York City | 1 of 14, sampled | click | opens /specialties/primary-care-doctors (“43 Doctors you can book in New York City, NY”); menu closes; calls household.get, specialties.list, plans.list, specialties.get, search |
| 84 | Home | link “New York City Therapists” | New York City | 8 of 14, sampled | click | opens /specialties/therapist-counselors (“32 Therapists/Counselors you can book in New York City, NY”); menu closes; calls household.get, specialties.get, search |
| 85 | Home | link “More in New York City” | New York City | 14 of 14, sampled | click | opens /locations/nyc (“Doctors in New York City, NY”); menu closes; calls household.get, locations.get |
| 86 | Home | button “Philadelphia” |  | 6 of 10, sampled | click | menu opens; calls locations.get |
| 87 | Home | button “San Jose” |  | 10 of 10, sampled | click | menu opens; calls locations.get |
| 88 | Home | button “Medical” |  |  | click | menu opens |
| 89 | Home | link “Birth control” | Medical | 1 of 12, sampled | click | opens /treatments/birth-control (“Birth control”); menu closes; calls household.get, visit_reasons.get, search |
| 90 | Home | link “Mole or spot that has changed” | Medical | 7 of 12, sampled | click | opens /conditions/changing-mole (“Mole or spot that has changed”); menu closes; calls household.get, visit_reasons.get, search |
| 91 | Home | link “Rash on a child's skin” | Medical | 12 of 12, sampled | click | opens /conditions/child-rash (“Rash on a child's skin”); menu closes; calls household.get, visit_reasons.get, search |
| 92 | Home | button “Dental” |  |  | click | menu opens |
| 93 | Home | link “Chipped or broken tooth” | Dental | 1 of 12, sampled | click | opens /conditions/broken-tooth (“Chipped or broken tooth”); menu closes; calls household.get, visit_reasons.get, search |
| 94 | Home | link “Teeth cleaning and checkup” | Dental | 7 of 12, sampled | click | opens /procedures/dental-cleaning (“Teeth cleaning and checkup”); menu closes; calls household.get, visit_reasons.get, search |
| 95 | Home | link “Retainer check” | Dental | 12 of 12, sampled | click | opens /procedures/retainer-check (“Retainer check”); menu closes; calls household.get, visit_reasons.get, search |
| 96 | Home | button “Mental health” |  |  | click | menu opens |
| 97 | Home | link “Alcohol or drug use” | Mental health | 1 of 12, sampled | click | opens /conditions/addiction-support (“Alcohol or drug use”); menu closes; calls household.get, visit_reasons.get, search |
| 98 | Home | link “Follow-up visit” | Mental health | 7 of 12, sampled | click | opens /procedures/follow-up-visit (“Follow-up visit”); menu closes; calls household.get, visit_reasons.get, search |
| 99 | Home | link “Obsessive-compulsive disorder” | Mental health | 12 of 12, sampled | click | opens /conditions/ocd (“Obsessive-compulsive disorder”); menu closes; calls household.get, visit_reasons.get, search |
| 100 | Home | button “Vision” |  |  | click | menu opens |
| 101 | Home | link “Cataract consultation” | Vision |  | click | opens /procedures/cataract-consultation (“Cataract consultation”); menu closes; calls household.get, visit_reasons.get, search |
| 102 | Home | link “Contact lens fitting” | Vision |  | click | opens /procedures/contact-lens-fitting (“Contact lens fitting”); menu closes; calls household.get, visit_reasons.get, search |
| 103 | Home | link “Eye exam for diabetes” | Vision |  | click | opens /procedures/diabetic-eye-exam (“Eye exam for diabetes”); menu closes; calls household.get, visit_reasons.get, search |
| 104 | Home | link “Routine eye exam” | Vision |  | click | opens /procedures/eye-exam (“Routine eye exam”); menu closes; calls household.get, visit_reasons.get, search |
| 105 | Home | link “Follow-up visit” | Vision |  | click | opens /procedures/follow-up-visit (“Follow-up visit”); menu closes; calls household.get, visit_reasons.get, search |
| 106 | Home | link “New glasses prescription” | Vision |  | click | opens /procedures/glasses-prescription (“New glasses prescription”); menu closes; calls household.get, visit_reasons.get, search |
| 107 | Home | link “Glaucoma check” | Vision |  | click | opens /procedures/glaucoma-check (“Glaucoma check”); menu closes; calls household.get, visit_reasons.get, search |
| 108 | Home | link “Red or irritated eye” | Vision |  | click | opens /conditions/red-eye (“Red or irritated eye”); menu closes; calls household.get, visit_reasons.get, search |
| 109 | Home | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 110 | Home | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 111 | Home: header and footer | link “Privacy choices” |  |  | click | opens /privacy-choices (“Your privacy choices”); calls household.get |
| 112 | Home: header and footer | link “Visitwise home” |  |  | click | calls household.get, search, appointments.list, hospitals.list |
| 113 | Home: header and footer | link “How it works” |  |  | click | opens /how-it-works (“How Visitwise works”); calls household.get |
| 114 | Home: header and footer | link “Help” |  |  | click | opens /help (“Help center”); calls household.get |
| 115 | Home: header and footer | link “List your practice on Visitwise” |  |  | click | opens /about/practices (“List your practice on Visitwise”); calls household.get |
| 116 | Home: header and footer | link “Messages” |  |  | click | opens /messages (“Messages”); calls household.get, notices.list |
| 117 | Home: header and footer | link “Home” |  | 1 of 13, sampled | click | calls household.get, search, appointments.list, hospitals.list |
| 118 | Home: header and footer | link “Help” |  | 7 of 13, sampled | click | opens /help (“Help center”); calls household.get |
| 119 | Home: header and footer | link “Insurance carriers” |  |  | click | opens /insurance (“Browse insurance carriers”); calls household.get, insurers.list |
| 120 | Home: header and footer | link “Top specialties” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 121 | Home: header and footer | link “List your practice on Visitwise” |  | 13 of 13, sampled | click | opens /about/practices (“List your practice on Visitwise”); calls household.get |
| 122 | Home: header and footer | link “Get the Visitwise app” |  |  | click | opens /about/app (“The Visitwise app”); calls household.get |
| 123 | Home: header and footer | link “About this site” |  |  | click | opens /about (“About Visitwise”); calls household.get |
| 124 | Home: header and footer | link “How our listings work” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 125 | Home: header and footer | link “Terms” |  |  | click | opens /about/terms (“Terms of use”); calls household.get |
| 126 | Home: header and footer | link “Privacy” |  |  | click | opens /about/privacy (“Privacy”); calls household.get |
| 127 | Home: header and footer | link “Consumer health” |  |  | click | opens /about/consumer-health (“Consumer health information”); calls household.get |
| 128 | Home: header and footer | link “Your privacy choices” |  |  | click | opens /privacy-choices (“Your privacy choices”); calls household.get |
| 129 | Home: header and footer | button “Close this notice” |  |  | click | page updates in place |
| 130 | Home: header and footer | button “Browse” |  |  | click | menu opens |
| 131 | Home: header and footer | link “Chiropractors” | Browse | 1 of 15, sampled | click | opens /specialties/chiropractors (“14 Chiropractors you can book in Los Angeles, CA”); menu closes; calls household.get, specialties.get, search |
| 132 | Home: header and footer | link “OB-GYNs” | Browse | 8 of 15, sampled | click | opens /specialties/obgyns (“22 OB-GYNs you can book in Los Angeles, CA”); menu closes; calls household.get, specialties.get, search |
| 133 | Home: header and footer | link “Therapists/Counselors” | Browse | 15 of 15, sampled | click | opens /specialties/therapist-counselors (“33 Therapists/Counselors you can book in Los Angeles, CA”); menu closes; calls household.get, specialties.get, search |
| 134 | Home: header and footer | link “See all specialties A–Z” | Browse |  | click | opens /specialties (“Browse care by specialty”); menu closes; calls household.get |
| 135 | Home: header and footer | link “Browse specialties” | Browse | 1 of 9, sampled | click | opens /specialties (“Browse care by specialty”); menu closes; calls household.get |
| 136 | Home: header and footer | link “Browse insurances” | Browse | 5 of 9, sampled | click | opens /insurance (“Browse insurance carriers”); menu closes; calls household.get, insurers.list |
| 137 | Home: header and footer | link “Browse treatments” | Browse | 9 of 9, sampled | click | opens /treatments (“Browse treatments”); menu closes; calls household.get, visit_reasons.list |
| 138 | Home: header and footer | button “Hui” |  |  | click | menu opens |
| 139 | Home: header and footer | menuitem “Appointments” | Hui | 1 of 10, sampled | click | opens /appointments (“Appointments”); menu closes; calls household.get, appointments.list |
| 140 | Home: header and footer | menuitem “Reviews” | Hui | 6 of 10, sampled | click | opens /account/reviews (“Reviews”); menu closes; calls household.get, reviews.mine |
| 141 | Home: header and footer | menuitem “Log out” | Hui | 10 of 10, sampled | click | menu closes; calls session.sign_out, household.get, search, hospitals.list; shows “You are logged out.” |
| 142 | Home: header and footer | button “Try our AI phone assistant New” |  | 1 of 4 | click | dialog “The AI phone assistant is not available here” opens |
| 143 | Home: header and footer | link “Practices on Visitwise” | Try our AI phone assistant New |  | click | opens /practices (“Browse practices”); dialog closes; calls household.get, practices.list |
| 144 | Home: header and footer | button “Close” | Try our AI phone assistant New |  | click | dialog closes |
| 145 | Home: header and footer | button “OK” | Try our AI phone assistant New |  | click | dialog closes |
| 146 | Home: header and footer | button “Become an EHR partner” |  | 2 of 4 | click | dialog “Record system connections are not available here” opens |
| 147 | Home: header and footer | link “How our listings work” | Become an EHR partner |  | click | opens /about/listings (“How our listings work”); dialog closes; calls household.get |
| 148 | Home: header and footer | button “Close” | Become an EHR partner |  | click | dialog closes |
| 149 | Home: header and footer | button “OK” | Become an EHR partner |  | click | dialog closes |
| 150 | Home: header and footer | button “Access Visitwise for developers” |  | 3 of 4 | click | dialog “Developer access is not available here” opens |
| 151 | Home: header and footer | button “Close” | Access Visitwise for developers |  | click | dialog closes |
| 152 | Home: header and footer | button “OK” | Access Visitwise for developers |  | click | dialog closes |
| 153 | Home: header and footer | button “Learn about Visitwise for health systems” |  | 4 of 4 | click | dialog “Health system partnerships are not available here” opens |
| 154 | Home: header and footer | link “Browse hospitals” | Learn about Visitwise for health systems |  | click | opens /hospitals (“Browse hospitals”); dialog closes; calls household.get, hospitals.list |
| 155 | Home: header and footer | button “Close” | Learn about Visitwise for health systems |  | click | dialog closes |
| 156 | Home: header and footer | button “OK” | Learn about Visitwise for health systems |  | click | dialog closes |
| 157 | Home: header and footer | button “Get it from the App Store” |  |  | click | dialog “The phone app is not available here” opens |
| 158 | Home: header and footer | button “Close” | Get it from the App Store |  | click | dialog closes |
| 159 | Home: header and footer | button “OK” | Get it from the App Store |  | click | dialog closes |
| 160 | Home: header and footer | button “Get it from Google Play” |  |  | click | dialog “The phone app is not available here” opens |
| 161 | Home: header and footer | button “Site map” |  |  | click | menu opens |
| 162 | Home: header and footer | menuitem “Browse all specialties” | Site map | 1 of 9, sampled | click | opens /specialties (“Browse care by specialty”); menu closes; calls household.get |
| 163 | Home: header and footer | menuitem “Browse all insurances” | Site map | 5 of 9, sampled | click | opens /insurance (“Browse insurance carriers”); menu closes; calls household.get, insurers.list |
| 164 | Home: header and footer | menuitem “Browse all treatments” | Site map | 9 of 9, sampled | click | opens /treatments (“Browse treatments”); menu closes; calls household.get, visit_reasons.list |
| 165 | Home: header and footer | button “Posts” |  |  | click | dialog “We have no page there” opens |
| 166 | Home: header and footer | link “Help center” | Posts |  | click | opens /help (“Help center”); dialog closes; calls household.get |
| 167 | Home: header and footer | button “Close” | Posts |  | click | dialog closes |
| 168 | Home: header and footer | button “OK” | Posts |  | click | dialog closes |
| 169 | Home: header and footer | button “Pictures” |  |  | click | dialog “We have no page there” opens |
| 170 | Home: header and footer | button “Community” |  |  | click | dialog “We have no page there” opens |
| 171 | Home: header and footer | button “Company page” |  |  | click | dialog “We have no page there” opens |
| 172 | Home: header and footer | button “Videos” |  |  | click | dialog “We have no page there” opens |
| 173 | Results | link “Visitwise home” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 174 | Results | link “How it works” |  |  | click | opens /how-it-works (“How Visitwise works”); calls household.get |
| 175 | Results | link “Help” |  |  | click | opens /help (“Help center”); calls household.get |
| 176 | Results | link “Messages” |  |  | click | opens /messages (“Messages”); calls household.get, notices.list |
| 177 | Results | link “Dr. Caroline Shim, MD” |  | 1 of 10, sampled | click | opens /doctor/prv-1043359284 (“Dr. Caroline Shim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 178 | Results | link “Sat Dec 19: 6 open times” |  | 1 of 86, sampled | click | opens /doctor/prv-1043359284 (“Dr. Caroline Shim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 179 | Results | link “Thu Dec 24: 13 open times” |  | 44 of 86, sampled | click | opens /doctor/prv-1689201543 (“Dr. Kevin Hong, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 180 | Results | link “Dr. Daniel Maghen, MD” |  | 6 of 10, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 181 | Results | link “Dr. Nneka Kamdem, MD” |  | 10 of 10, sampled | click | opens /doctor/prv-1083973036 (“Dr. Nneka Kamdem, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 182 | Results | link “More times for Dr. Nneka Kamdem, MD” |  | 86 of 86, sampled | click | opens /doctor/prv-1083973036 (“Dr. Nneka Kamdem, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 183 | Results | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 184 | Results | link “Home” |  | 1 of 13, sampled | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 185 | Results | link “Help” |  | 7 of 13, sampled | click | opens /help (“Help center”); calls household.get |
| 186 | Results | link “Insurance carriers” |  |  | click | opens /insurance (“Browse insurance carriers”); calls household.get, insurers.list |
| 187 | Results | link “Top specialties” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 188 | Results | link “List your practice on Visitwise” |  | 13 of 13, sampled | click | opens /about/practices (“List your practice on Visitwise”); calls household.get |
| 189 | Results | link “Get the Visitwise app” |  |  | click | opens /about/app (“The Visitwise app”); calls household.get |
| 190 | Results | link “About this site” |  |  | click | opens /about (“About Visitwise”); calls household.get |
| 191 | Results | link “How our listings work” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 192 | Results | link “Terms” |  |  | click | opens /about/terms (“Terms of use”); calls household.get |
| 193 | Results | link “Privacy” |  |  | click | opens /about/privacy (“Privacy”); calls household.get |
| 194 | Results | link “Consumer health” |  |  | click | opens /about/consumer-health (“Consumer health information”); calls household.get |
| 195 | Results | link “Your privacy choices” |  |  | click | opens /privacy-choices (“Your privacy choices”); calls household.get |
| 196 | Results | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 197 | Results | button “Close” | Insurance plan |  | click | dialog closes |
| 198 | Results | button “Hui (you): Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 199 | Results | button “Haoran · Partner: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 200 | Results | button “Mia · Child: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 201 | Results | button “Leo · Child: Aetna · PPO” | Insurance plan |  | click | dialog closes |
| 202 | Results | button “I’m paying for myself” | Insurance plan |  | click | dialog closes |
| 203 | Results | button “Cancel” | Insurance plan |  | click | dialog closes |
| 204 | Results | searchbox “Search carriers and plans” | Insurance plan |  | type “None so far” | value set |
| 205 | Results | option “Aetna” | Insurance plan | 1 of 33, sampled | click | already selected (no change expected) |
| 206 | Results | option “Ambetter” | Insurance plan | 17 of 33, sampled | click | page updates in place |
| 207 | Results | option “Wellpoint” | Insurance plan | 33 of 33, sampled | click | page updates in place |
| 208 | Results | option “Aetna PPO PPO” | Insurance plan | 1 of 2 | click | dialog closes |
| 209 | Results | option “Aetna Medicare Dual Care (HMO D-SNP) Medicare Advantage” | Insurance plan | 2 of 2 | click | dialog closes |
| 210 | Results | button “Find care” |  |  | click | address becomes /search?specialty=pediatricians&zip=90034&plan=aetna-medicare-dual-care; calls household.get, search |
| 211 | Results | button “Hui” |  |  | click | menu opens |
| 212 | Results | menuitem “Appointments” | Hui | 1 of 10, sampled | click | opens /appointments (“Appointments”); menu closes; calls household.get, appointments.list |
| 213 | Results | menuitem “Reviews” | Hui | 6 of 10, sampled | click | opens /account/reviews (“Reviews”); menu closes; calls household.get, reviews.mine |
| 214 | Results | menuitem “Log out” | Hui | 10 of 10, sampled | click | opens / (“Find a doctor nearby who takes your plan”); menu closes; calls session.sign_out, household.get, search, hospitals.list; shows “You are logged out.” |
| 215 | Results | button “Date & time” |  |  | click | menu opens |
| 216 | Results | button “Clear” | Date & time |  | click | menu closes; calls household.get, search |
| 217 | Results | button “Show results” | Date & time |  | click | menu closes; calls household.get, search |
| 218 | Results | textbox “First day” | Date & time |  | type “2026-12-22” | value set |
| 219 | Results | checkbox “Only this day” | Date & time |  | check | value set |
| 220 | Results | checkbox “Before 10 AM 13” | Date & time |  | check | value set |
| 221 | Results | checkbox “After 5 PM 5” | Date & time |  | check | value set |
| 222 | Results | checkbox “Monday 13” | Date & time |  | check | value set |
| 223 | Results | checkbox “Tuesday 11” | Date & time |  | check | value set |
| 224 | Results | checkbox “Wednesday 13” | Date & time |  | check | value set |
| 225 | Results | checkbox “Thursday 14” | Date & time |  | check | value set |
| 226 | Results | checkbox “Saturday 7” | Date & time |  | check | value set |
| 227 | Results | button “Visit reason” |  |  | click | menu opens |
| 228 | Results | radio “Any reason” | Visit reason | 1 of 208, sampled | click (already selected) | already selected (no change expected) |
| 229 | Results | radio “Measles / Rubeola” | Visit reason | 105 of 208, sampled | choose | address becomes /search?specialty=pediatricians&reason=measles-rubeola&zip=90034; menu closes; calls household.get, search |
| 230 | Results | radio “Wheezing” | Visit reason | 208 of 208, sampled | choose | address becomes /search?specialty=pediatricians&reason=wheezing&zip=90034; menu closes; calls household.get, search |
| 231 | Results | button “Pediatrician” |  |  | click | menu opens |
| 232 | Results | radio “Any specialty” | Pediatrician | 1 of 68, sampled | choose | address becomes /search?zip=90034; menu closes; calls household.get, search |
| 233 | Results | radio “Nutritionist” | Pediatrician | 35 of 68, sampled | choose | address becomes /search?specialty=nutritionists&zip=90034; menu closes; calls household.get, search |
| 234 | Results | radio “X-Ray Facility” | Pediatrician | 68 of 68, sampled | choose | address becomes /search?specialty=x-ray-facilities&zip=90034; menu closes; calls household.get, search |
| 235 | Results | button “Distance” |  |  | click | menu opens |
| 236 | Results | radio “Within 10 miles (usual)” | Distance | 1 of 6, sampled | click (already selected) | already selected (no change expected) |
| 237 | Results | radio “Within 5 miles” | Distance | 4 of 6, sampled | choose | address becomes /search?specialty=pediatricians&zip=90034&radius=5; menu closes; calls household.get, search |
| 238 | Results | radio “Within 50 miles” | Distance | 6 of 6, sampled | choose | address becomes /search?specialty=pediatricians&zip=90034&radius=50; menu closes; calls household.get, search |
| 239 | Results | button “In-person/video” |  |  | click | menu opens |
| 240 | Results | radio “Either” | In-person/video | 1 of 3 | click (already selected) | already selected (no change expected) |
| 241 | Results | radio “In person 15” | In-person/video | 2 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&type=in_person; menu closes; calls household.get, search |
| 242 | Results | radio “Video visit (none on these dates)” | In-person/video | 3 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&type=video; menu closes; calls household.get, search |
| 243 | Results | button “More filters” |  |  | click | menu opens |
| 244 | Results | button “Clear” | More filters |  | click | menu closes; calls household.get, search |
| 245 | Results | button “Show results” | More filters |  | click | menu closes; calls household.get, search |
| 246 | Results | combobox “Doctor’s gender” | More filters |  | select “Female (8)” | value set |
| 247 | Results | combobox “Languages spoken” | More filters |  | select “English (1)” | value set |
| 248 | Results | combobox “Hospital” | More filters |  | select “Cedars-Sinai Medical Center (1)” | value set |
| 249 | Results | checkbox “Takes new patients 15” | More filters |  | check | value set |
| 250 | Results | checkbox “Sees children 15” | More filters |  | check | value set |
| 251 | Results | button “Sort: Soonest available” |  |  | click | menu opens |
| 252 | Results | radio “Soonest available” | Sort: Soonest available | 1 of 3 | click (already selected) | already selected (no change expected) |
| 253 | Results | radio “Distance” | Sort: Soonest available | 2 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&sort=distance; menu closes; calls household.get, search |
| 254 | Results | radio “Rating” | Sort: Soonest available | 3 of 3 | choose | address becomes /search?specialty=pediatricians&zip=90034&sort=rating; menu closes; calls household.get, search |
| 255 | Results | button “Earlier dates” |  |  | none (disabled) | disabled |
| 256 | Results | button “Later dates” |  |  | click | address becomes /search?specialty=pediatricians&zip=90034&from=2026-12-26; calls household.get, search |
| 257 | Results | button “Earlier reasons” |  |  | none (disabled) | disabled |
| 258 | Results | button “Annual Pediatric Checkup” |  | 1 of 12, sampled | click | address becomes /search?specialty=pediatricians&reason=annual-pediatric-checkup&zip=90034; calls household.get, search |
| 259 | Results | button “Child with Fever” |  | 7 of 12, sampled | click | address becomes /search?specialty=pediatricians&reason=child-with-fever&zip=90034; calls household.get, search |
| 260 | Results | button “Annual Physical” |  | 12 of 12, sampled | click | address becomes /search?specialty=pediatricians&reason=annual-physical&zip=90034; calls household.get, search |
| 261 | Results | button “More reasons” |  |  | click | page updates in place |
| 262 | Results | button “Previous page” |  |  | none (disabled) | disabled |
| 263 | Results | button “Page 1” |  | 1 of 2 | click | calls household.get, search |
| 264 | Results | button “Page 2” |  | 2 of 2 | click | address becomes /search?specialty=pediatricians&zip=90034&page=2; calls household.get, search |
| 265 | Results | button “Next page” |  |  | click | address becomes /search?specialty=pediatricians&zip=90034&page=2; calls household.get, search |
| 266 | Results | button “1. Dr. Caroline Shim, MD” |  | 1 of 10, sampled | click | page updates in place |
| 267 | Results | button “6. Dr. Daniel Maghen, MD” |  | 6 of 10, sampled | click | page updates in place |
| 268 | Results | button “10. Dr. Nneka Kamdem, MD” |  | 10 of 10, sampled | click | page updates in place |
| 269 | Results | button “Zoom in” |  |  | click | page updates in place |
| 270 | Results | button “Zoom out” |  |  | click | page updates in place |
| 271 | Results | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 272 | Results | link “Change where searches start” | Your location |  | click | opens /account/profile (“Profile”); dialog closes; calls household.get, account.get |
| 273 | Results | button “Close” | Your location |  | click | dialog closes |
| 274 | Results | button “OK” | Your location |  | click | dialog closes |
| 275 | Results | button “Re-center” |  |  | click | page updates in place |
| 276 | Results | button “Expand map” |  |  | click | address becomes /search?specialty=pediatricians&zip=90034&view=map; calls household.get, search |
| 277 | Results | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 278 | Results | button “Close” | Open in Maps |  | click | dialog closes |
| 279 | Results | button “OK” | Open in Maps |  | click | dialog closes |
| 280 | Results | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 281 | Results | button “Close” | Keyboard shortcuts |  | click | dialog closes |
| 282 | Results | button “OK” | Keyboard shortcuts |  | click | dialog closes |
| 283 | Results | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 284 | Results | link “About our maps” | Report a map error |  | click | opens /about/listings (“How our listings work”); dialog closes; calls household.get |
| 285 | Results | button “Close” | Report a map error |  | click | dialog closes |
| 286 | Results | button “OK” | Report a map error |  | click | dialog closes |
| 287 | Results | button “Try our AI phone assistant New” |  | 1 of 4 | click | dialog “The AI phone assistant is not available here” opens |
| 288 | Results | link “Practices on Visitwise” | Try our AI phone assistant New |  | click | opens /practices (“Browse practices”); dialog closes; calls household.get, practices.list |
| 289 | Results | button “Close” | Try our AI phone assistant New |  | click | dialog closes |
| 290 | Results | button “OK” | Try our AI phone assistant New |  | click | dialog closes |
| 291 | Results | button “Become an EHR partner” |  | 2 of 4 | click | dialog “Record system connections are not available here” opens |
| 292 | Results | link “How our listings work” | Become an EHR partner |  | click | opens /about/listings (“How our listings work”); dialog closes; calls household.get |
| 293 | Results | button “Close” | Become an EHR partner |  | click | dialog closes |
| 294 | Results | button “OK” | Become an EHR partner |  | click | dialog closes |
| 295 | Results | button “Access Visitwise for developers” |  | 3 of 4 | click | dialog “Developer access is not available here” opens |
| 296 | Results | button “Close” | Access Visitwise for developers |  | click | dialog closes |
| 297 | Results | button “OK” | Access Visitwise for developers |  | click | dialog closes |
| 298 | Results | button “Learn about Visitwise for health systems” |  | 4 of 4 | click | dialog “Health system partnerships are not available here” opens |
| 299 | Results | link “Browse hospitals” | Learn about Visitwise for health systems |  | click | opens /hospitals (“Browse hospitals”); dialog closes; calls household.get, hospitals.list |
| 300 | Results | button “Close” | Learn about Visitwise for health systems |  | click | dialog closes |
| 301 | Results | button “OK” | Learn about Visitwise for health systems |  | click | dialog closes |
| 302 | Results | button “Get it from the App Store” |  |  | click | dialog “The phone app is not available here” opens |
| 303 | Results | button “Close” | Get it from the App Store |  | click | dialog closes |
| 304 | Results | button “OK” | Get it from the App Store |  | click | dialog closes |
| 305 | Results | button “Get it from Google Play” |  |  | click | dialog “The phone app is not available here” opens |
| 306 | Results | button “Site map” |  |  | click | menu opens |
| 307 | Results | menuitem “Browse all specialties” | Site map | 1 of 9, sampled | click | opens /specialties (“Browse care by specialty”); menu closes; calls household.get |
| 308 | Results | menuitem “Browse all insurances” | Site map | 5 of 9, sampled | click | opens /insurance (“Browse insurance carriers”); menu closes; calls household.get, insurers.list |
| 309 | Results | menuitem “Browse all treatments” | Site map | 9 of 9, sampled | click | opens /treatments (“Browse treatments”); menu closes; calls household.get, visit_reasons.list |
| 310 | Results | button “Posts” |  |  | click | dialog “We have no page there” opens |
| 311 | Results | link “Help center” | Posts |  | click | opens /help (“Help center”); dialog closes; calls household.get |
| 312 | Results | button “Close” | Posts |  | click | dialog closes |
| 313 | Results | button “OK” | Posts |  | click | dialog closes |
| 314 | Results | button “Pictures” |  |  | click | dialog “We have no page there” opens |
| 315 | Results | button “Community” |  |  | click | dialog “We have no page there” opens |
| 316 | Results | button “Company page” |  |  | click | dialog “We have no page there” opens |
| 317 | Results | button “Videos” |  |  | click | dialog “We have no page there” opens |
| 318 | Results | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 319 | Results | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 320 | Results with a plan | link “Dr. Samuel Wilkinson, MD” |  | 1 of 10, sampled | click | opens /doctor/prv-1083354179 (“Dr. Samuel Wilkinson, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 321 | Results with a plan | link “Sat Dec 19: 3 open times” |  | 1 of 93, sampled | click | opens /doctor/prv-1083354179 (“Dr. Samuel Wilkinson, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 322 | Results with a plan | link “Mon Dec 28: 9 open times” |  | 47 of 93, sampled | click | opens /doctor/prv-1205574472 (“Dr. Lawrence Nguyen, OD”); calls household.get, providers.get, providers.availability, reviews.list |
| 323 | Results with a plan | link “Dr. Anca Barbu, MD” |  | 6 of 10, sampled | click | opens /doctor/prv-1255524609 (“Dr. Anca Barbu, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 324 | Results with a plan | link “Dr. Michael Jung, OD” |  | 10 of 10, sampled | click | opens /doctor/prv-1407511488 (“Dr. Michael Jung, OD”); calls household.get, providers.get, providers.availability, reviews.list |
| 325 | Results with a plan | link “More times for Dr. Michael Jung, OD” |  | 93 of 93, sampled | click | opens /doctor/prv-1407511488 (“Dr. Michael Jung, OD”); calls household.get, providers.get, providers.availability, reviews.list |
| 326 | Results with a plan | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 327 | Results with a plan | button “Date & time” |  |  | click | menu opens |
| 328 | Results with a plan | checkbox “Sunday 4” | Date & time |  | check | value set |
| 329 | Results with a plan | button “Visit reason” |  |  | click | menu opens |
| 330 | Results with a plan | button “Specialty” |  |  | click | menu opens |
| 331 | Results with a plan | radio “Any specialty” | Specialty | 1 of 68, sampled | click (already selected) | already selected (no change expected) |
| 332 | Results with a plan | radio “Nutritionist” | Specialty | 35 of 68, sampled | choose | address becomes /search?specialty=nutritionists&zip=90034&plan=aetna-ppo&patient=pat-001; menu closes; calls household.get, search |
| 333 | Results with a plan | radio “X-Ray Facility” | Specialty | 68 of 68, sampled | choose | address becomes /search?specialty=x-ray-facilities&zip=90034&plan=aetna-ppo&patient=pat-001; menu closes; calls household.get, search |
| 334 | Results with a plan | button “Distance” |  |  | click | menu opens |
| 335 | Results with a plan | button “In-person/video” |  |  | click | menu opens |
| 336 | Results with a plan | button “More filters” |  |  | click | menu opens |
| 337 | Results with a plan | button “Sort: Soonest available” |  |  | click | menu opens |
| 338 | Results with a plan | button “Earlier dates” |  |  | none (disabled) | disabled |
| 339 | Results with a plan | button “Later dates” |  |  | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001&from=2026-12-26; calls household.get, search |
| 340 | Results with a plan | button “Earlier reasons” |  |  | none (disabled) | disabled |
| 341 | Results with a plan | button “Annual Physical” |  | 1 of 12, sampled | click | address becomes /search?reason=annual-physical&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 342 | Results with a plan | button “Physical for work or a license” |  | 7 of 12, sampled | click | address becomes /search?reason=work-physical&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 343 | Results with a plan | button “High blood pressure” |  | 12 of 12, sampled | click | address becomes /search?reason=blood-pressure&zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 344 | Results with a plan | button “More reasons” |  |  | click | page updates in place |
| 345 | Results with a plan | button “Previous page” |  |  | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 346 | Results with a plan | button “Page 1” |  | 1 of 4 | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001; calls household.get, search |
| 347 | Results with a plan | button “Page 2” |  | 2 of 4 | click | calls household.get, search |
| 348 | Results with a plan | button “Page 3” |  | 3 of 4 | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001&page=3; calls household.get, search |
| 349 | Results with a plan | button “Page 21” |  | 4 of 4 | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001&page=21; calls household.get, search |
| 350 | Results with a plan | button “Next page” |  |  | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001&page=3; calls household.get, search |
| 351 | Results with a plan | button “11. Dr. Samuel Wilkinson, MD” |  | 1 of 10, sampled | click | page updates in place |
| 352 | Results with a plan | button “16. Dr. Anca Barbu, MD” |  | 6 of 10, sampled | click | page updates in place |
| 353 | Results with a plan | button “20. Dr. Michael Jung, OD” |  | 10 of 10, sampled | click | page updates in place |
| 354 | Results with a plan | button “Zoom in” |  |  | click | page updates in place |
| 355 | Results with a plan | button “Zoom out” |  |  | click | page updates in place |
| 356 | Results with a plan | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 357 | Results with a plan | button “Re-center” |  |  | click | page updates in place |
| 358 | Results with a plan | button “Expand map” |  |  | click | address becomes /search?zip=90034&plan=aetna-ppo&patient=pat-001&page=2&view=map; calls household.get, search |
| 359 | Results with a plan | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 360 | Results with a plan | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 361 | Results with a plan | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 362 | Results, no match | link “See all specialties” |  |  | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 363 | Results, no match | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 364 | Results, no match | button “Date & time” |  |  | click | menu opens |
| 365 | Results, no match | button “Visit reason” |  |  | click | menu opens |
| 366 | Results, no match | button “Pediatrician” |  |  | click | menu opens |
| 367 | Results, no match | button “Distance” |  |  | click | menu opens |
| 368 | Results, no match | button “In-person/video” |  |  | click | menu opens |
| 369 | Results, no match | button “More filters” |  |  | click | menu opens |
| 370 | Results, no match | button “Sort: Soonest available” |  |  | click | menu opens |
| 371 | Results, no match | button “Earlier dates” |  |  | none (disabled) | disabled |
| 372 | Results, no match | button “Later dates” |  |  | click | address becomes /search?specialty=pediatricians&q=zzzz-no-such-name&zip=90034&from=2026-12-26; calls household.get, search |
| 373 | Results, no match | button “Earlier reasons” |  |  | none (disabled) | disabled |
| 374 | Results, no match | button “Annual Pediatric Checkup” |  | 1 of 12, sampled | click | address becomes /search?specialty=pediatricians&reason=annual-pediatric-checkup&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 375 | Results, no match | button “Child with Fever” |  | 7 of 12, sampled | click | address becomes /search?specialty=pediatricians&reason=child-with-fever&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 376 | Results, no match | button “Annual Physical” |  | 12 of 12, sampled | click | address becomes /search?specialty=pediatricians&reason=annual-physical&q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 377 | Results, no match | button “More reasons” |  |  | click | page updates in place |
| 378 | Results, no match | button “Remove Pediatricians” |  |  | click | address becomes /search?q=zzzz-no-such-name&zip=90034; calls household.get, search |
| 379 | Results, no match | button “Remove “zzzz-no-such-name”” |  |  | click | address becomes /search?specialty=pediatricians&zip=90034; calls household.get, search |
| 380 | Results, no match | button “Zoom in” |  |  | click | page updates in place |
| 381 | Results, no match | button “Zoom out” |  |  | click | page updates in place |
| 382 | Results, no match | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 383 | Results, no match | button “Re-center” |  |  | click | page updates in place |
| 384 | Results, no match | button “Expand map” |  |  | click | address becomes /search?specialty=pediatricians&q=zzzz-no-such-name&zip=90034&view=map; calls household.get, search |
| 385 | Results, no match | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 386 | Results, no match | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 387 | Results, no match | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 388 | Results in New York | link “Dr. Jerrold Wasserman, DDS” |  | 1 of 10, sampled | click | opens /doctor/prv-1750473278 (“Dr. Jerrold Wasserman, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 389 | Results in New York | link “Sat Dec 19: 1 open time” |  | 1 of 78, sampled | click | opens /doctor/prv-1750473278 (“Dr. Jerrold Wasserman, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 390 | Results in New York | link “Thu Dec 31: 5 open times” |  | 40 of 78, sampled | click | opens /doctor/prv-1205148889 (“Dr. Ryan Galligan, DMD”); calls household.get, providers.get, providers.availability, reviews.list |
| 391 | Results in New York | link “Dr. Circe Lassegue, DDS” |  | 6 of 10, sampled | click | opens /doctor/prv-1336671833 (“Dr. Circe Lassegue, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 392 | Results in New York | link “Dr. Giselle Wallace, DDS” |  | 10 of 10, sampled | click | opens /doctor/prv-1770286643 (“Dr. Giselle Wallace, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 393 | Results in New York | link “More times for Dr. Giselle Wallace, DDS” |  | 78 of 78, sampled | click | opens /doctor/prv-1770286643 (“Dr. Giselle Wallace, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 394 | Results in New York | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 395 | Results in New York | button “Date & time” |  |  | click | menu opens |
| 396 | Results in New York | button “Visit reason” |  |  | click | menu opens |
| 397 | Results in New York | button “Dentist” |  |  | click | menu opens |
| 398 | Results in New York | radio “Any specialty” | Dentist | 1 of 67, sampled | choose | address becomes /search?metro=nyc; menu closes; calls household.get, search |
| 399 | Results in New York | radio “Nutritionist” | Dentist | 34 of 67, sampled | choose | address becomes /search?specialty=nutritionists&metro=nyc; menu closes; calls household.get, search |
| 400 | Results in New York | radio “X-Ray Facility” | Dentist | 67 of 67, sampled | choose | address becomes /search?specialty=x-ray-facilities&metro=nyc; menu closes; calls household.get, search |
| 401 | Results in New York | button “Distance” |  |  | click | menu opens |
| 402 | Results in New York | button “In-person/video” |  |  | click | menu opens |
| 403 | Results in New York | button “More filters” |  |  | click | menu opens |
| 404 | Results in New York | button “Sort: Soonest available” |  |  | click | menu opens |
| 405 | Results in New York | button “Earlier dates” |  |  | none (disabled) | disabled |
| 406 | Results in New York | button “Later dates” |  |  | click | address becomes /search?specialty=dentists&metro=nyc&from=2026-12-26; calls household.get, search |
| 407 | Results in New York | button “Earlier reasons” |  |  | none (disabled) | disabled |
| 408 | Results in New York | button “Teeth cleaning and checkup” |  |  | click | address becomes /search?specialty=dentists&reason=dental-cleaning&metro=nyc; calls household.get, search |
| 409 | Results in New York | button “Follow-up visit” |  |  | click | address becomes /search?specialty=dentists&reason=follow-up-visit&metro=nyc; calls household.get, search |
| 410 | Results in New York | button “Chipped or broken tooth” |  |  | click | address becomes /search?specialty=dentists&reason=broken-tooth&metro=nyc; calls household.get, search |
| 411 | Results in New York | button “Cavity filling” |  |  | click | address becomes /search?specialty=dentists&reason=cavity-filling&metro=nyc; calls household.get, search |
| 412 | Results in New York | button “Bleeding or sore gums” |  |  | click | address becomes /search?specialty=dentists&reason=gum-problems&metro=nyc; calls household.get, search |
| 413 | Results in New York | button “Toothache” |  |  | click | address becomes /search?specialty=dentists&reason=toothache&metro=nyc; calls household.get, search |
| 414 | Results in New York | button “More reasons” |  |  | click | page updates in place |
| 415 | Results in New York | button “Previous page” |  |  | none (disabled) | disabled |
| 416 | Results in New York | button “Page 1” |  | 1 of 3 | click | calls household.get, search |
| 417 | Results in New York | button “Page 2” |  | 2 of 3 | click | address becomes /search?specialty=dentists&metro=nyc&page=2; calls household.get, search |
| 418 | Results in New York | button “Page 3” |  | 3 of 3 | click | address becomes /search?specialty=dentists&metro=nyc&page=3; calls household.get, search |
| 419 | Results in New York | button “Next page” |  |  | click | address becomes /search?specialty=dentists&metro=nyc&page=2; calls household.get, search |
| 420 | Results in New York | button “1. Dr. Jerrold Wasserman, DDS” |  | 1 of 10, sampled | click | page updates in place |
| 421 | Results in New York | button “6. Dr. Circe Lassegue, DDS” |  | 6 of 10, sampled | click | page updates in place |
| 422 | Results in New York | button “10. Dr. Giselle Wallace, DDS” |  | 10 of 10, sampled | click | page updates in place |
| 423 | Results in New York | button “Zoom in” |  |  | click | page updates in place |
| 424 | Results in New York | button “Zoom out” |  |  | click | page updates in place |
| 425 | Results in New York | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 426 | Results in New York | button “Re-center” |  |  | click | page updates in place |
| 427 | Results in New York | button “Expand map” |  |  | click | address becomes /search?specialty=dentists&metro=nyc&view=map; calls household.get, search |
| 428 | Results in New York | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 429 | Results in New York | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 430 | Results in New York | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 431 | Which place | link “Glendale, AZ” |  |  | click | address becomes /search?city=Glendale&metro=phoenix; calls household.get, search, specialties.list, plans.list |
| 432 | Which place | link “Glendale, IL” |  |  | click | address becomes /search?city=Glendale&metro=chicago; calls household.get, search, specialties.list, plans.list |
| 433 | Which place | link “Glendale, NY” |  |  | click | address becomes /search?city=Glendale&metro=nyc; calls household.get, search, specialties.list, plans.list |
| 434 | Which place | link “Dr. Reekesh Patel, MD” |  | 1 of 10, sampled | click | opens /doctor/prv-1043446982 (“Dr. Reekesh Patel, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 435 | Which place | link “Sat Dec 19: 7 open times” |  | 1 of 104, sampled | click | opens /doctor/prv-1043446982 (“Dr. Reekesh Patel, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 436 | Which place | link “Sat Dec 26: 27 open times” |  | 53 of 104, sampled | click | opens /doctor/prv-1891724993 (“Dr. Saman Ghalili, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 437 | Which place | link “Dr. Kristofer-Myles Lopez, MD” |  | 6 of 10, sampled | click | opens /doctor/prv-1043873979 (“Dr. Kristofer-Myles Lopez, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 438 | Which place | link “Dr. James Kim, MD” |  | 10 of 10, sampled | click | opens /doctor/prv-1033268941 (“Dr. James Kim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 439 | Which place | link “More times for Dr. James Kim, MD” |  | 104 of 104, sampled | click | opens /doctor/prv-1033268941 (“Dr. James Kim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 440 | Which place | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 441 | Which place | button “Date & time” |  |  | click | menu opens |
| 442 | Which place | checkbox “Sunday 5” | Date & time |  | check | value set |
| 443 | Which place | button “Visit reason” |  |  | click | menu opens |
| 444 | Which place | button “Specialty” |  |  | click | menu opens |
| 445 | Which place | radio “Any specialty” | Specialty | 1 of 68, sampled | click (already selected) | already selected (no change expected) |
| 446 | Which place | radio “Nutritionist” | Specialty | 35 of 68, sampled | choose | address becomes /search?specialty=nutritionists&city=Glendale; menu closes; calls household.get, search |
| 447 | Which place | radio “X-Ray Facility” | Specialty | 68 of 68, sampled | choose | address becomes /search?specialty=x-ray-facilities&city=Glendale; menu closes; calls household.get, search |
| 448 | Which place | button “Distance” |  |  | click | menu opens |
| 449 | Which place | button “In-person/video” |  |  | click | menu opens |
| 450 | Which place | button “More filters” |  |  | click | menu opens |
| 451 | Which place | button “Sort: Soonest available” |  |  | click | menu opens |
| 452 | Which place | button “Earlier dates” |  |  | none (disabled) | disabled |
| 453 | Which place | button “Later dates” |  |  | click | address becomes /search?city=Glendale&from=2026-12-26; calls household.get, search |
| 454 | Which place | button “Earlier reasons” |  |  | none (disabled) | disabled |
| 455 | Which place | button “Annual Physical” |  | 1 of 12, sampled | click | address becomes /search?reason=annual-physical&city=Glendale; calls household.get, search |
| 456 | Which place | button “Physical for work or a license” |  | 7 of 12, sampled | click | address becomes /search?reason=work-physical&city=Glendale; calls household.get, search |
| 457 | Which place | button “High blood pressure” |  | 12 of 12, sampled | click | address becomes /search?reason=blood-pressure&city=Glendale; calls household.get, search |
| 458 | Which place | button “More reasons” |  |  | click | page updates in place |
| 459 | Which place | button “Previous page” |  |  | none (disabled) | disabled |
| 460 | Which place | button “Page 1” |  | 1 of 4 | click | calls household.get, search |
| 461 | Which place | button “Page 2” |  | 2 of 4 | click | address becomes /search?city=Glendale&page=2; calls household.get, search |
| 462 | Which place | button “Page 3” |  | 3 of 4 | click | address becomes /search?city=Glendale&page=3; calls household.get, search |
| 463 | Which place | button “Page 34” |  | 4 of 4 | click | address becomes /search?city=Glendale&page=34; calls household.get, search |
| 464 | Which place | button “Next page” |  |  | click | address becomes /search?city=Glendale&page=2; calls household.get, search |
| 465 | Which place | button “1. Dr. Reekesh Patel, MD” |  | 1 of 10, sampled | click | page updates in place |
| 466 | Which place | button “6. Dr. Kristofer-Myles Lopez, MD” |  | 6 of 10, sampled | click | page updates in place |
| 467 | Which place | button “10. Dr. James Kim, MD” |  | 10 of 10, sampled | click | page updates in place |
| 468 | Which place | button “Zoom in” |  |  | click | page updates in place |
| 469 | Which place | button “Zoom out” |  |  | click | page updates in place |
| 470 | Which place | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 471 | Which place | button “Re-center” |  |  | click | page updates in place |
| 472 | Which place | button “Expand map” |  |  | click | address becomes /search?city=Glendale&view=map; calls household.get, search |
| 473 | Which place | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 474 | Which place | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 475 | Which place | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 476 | Provider profile | link “See more providers” |  |  | click | opens /search (“15 Providers”); calls household.get, search |
| 477 | Provider profile | link “About this score” |  |  | click (in-page link #reviews) | scrolls |
| 478 | Provider profile | link “Highlights” |  |  | click (in-page link #highlights) | scrolls |
| 479 | Provider profile | link “About” |  |  | click (in-page link #about) | page updates in place |
| 480 | Provider profile | link “Insurances” |  |  | click (in-page link #insurance) | page updates in place |
| 481 | Provider profile | link “Locations” |  |  | click (in-page link #locations) | page updates in place |
| 482 | Provider profile | link “Reviews” |  |  | click (in-page link #reviews) | page updates in place |
| 483 | Provider profile | link “FAQs” |  |  | click (in-page link #faqs) | page updates in place |
| 484 | Provider profile | link “(9) more in-network carriers” |  |  | click (in-page link #plans) | scrolls |
| 485 | Provider profile | link “Aetna” |  |  | click | opens /insurance/aetna (“Doctors in network for Aetna”); calls household.get, insurers.get |
| 486 | Provider profile | link “BlueCross BlueShield” |  |  | click | opens /insurance/bluecross-blueshield (“Doctors in network for BlueCross BlueShield”); calls household.get, insurers.get |
| 487 | Provider profile | link “Cigna” |  |  | click | opens /insurance/cigna (“Doctors in network for Cigna”); calls household.get, insurers.get |
| 488 | Provider profile | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 489 | Provider profile | link “Reut Pagi, MD” |  |  | click | opens /practices/prac-reut-pagi-md (“Reut Pagi, MD”); calls household.get, practices.get |
| 490 | Provider profile | link “How reviews work” |  |  | click | opens /about/verified-reviews (“Verified reviews”); calls household.get |
| 491 | Provider profile | link “Chiropractor” |  | 1 of 16, sampled | click | opens /specialties/chiropractors (“14 Chiropractors you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 492 | Provider profile | link “Ophthalmologist” |  | 9 of 16, sampled | click | opens /specialties/ophthalmologists (“22 Ophthalmologists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 493 | Provider profile | link “More specialties” |  | 16 of 16, sampled | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 494 | Provider profile | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 495 | Provider profile | link “Los Angeles, CA Pediatricians” |  | 2 of 2 | click | opens /specialties/pediatricians (“32 Pediatricians you can book in Los Angeles, CA”); calls household.get, specialties.list, specialties.get, search |
| 496 | Provider profile | link “How our listings work” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 497 | Provider profile | button “Share” |  |  | click | shows “Link to this profile copied.” |
| 498 | Provider profile | button “Save” |  |  | click | calls saved.add, household.get, providers.get, reviews.list, providers.availability; shows “Saved to your care team.” |
| 499 | Provider profile | button “New patient” |  |  | click | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&np=new; calls household.get, providers.get, reviews.list, providers.availability |
| 500 | Provider profile | button “Existing patient” |  |  | click | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&np=returning; calls household.get, providers.get, reviews.list, providers.availability |
| 501 | Provider profile | button “Reut Pagi, MD 8500 Wilshire Blvd, #917, Beverly Hills, CA 90211” |  |  | click | list opens |
| 502 | Provider profile | option “Beverly Hills 8500 Wilshire Blvd, #917, Beverly Hills, CA 90211” | Reut Pagi, MD 8500 Wilshire Blvd, #917, Beverly Hills, CA 90211 |  | click | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&loc=loc-pbljipicmc; menu closes; calls household.get, providers.get, providers.availability, reviews.list |
| 503 | Provider profile | button “Earlier dates” |  |  | none (disabled) | disabled |
| 504 | Provider profile | button “Later dates” |  |  | click | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&from=2027-01-02; calls household.get, providers.get, reviews.list, providers.availability |
| 505 | Provider profile | button “Mon Dec 21: 17 open times” |  | 1 of 8, sampled | click | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&day=2026-12-21; calls household.get, providers.get, reviews.list, providers.availability |
| 506 | Provider profile | button “Mon Dec 28: 13 open times” |  | 5 of 8, sampled | click | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&day=2026-12-28; calls household.get, providers.get, reviews.list, providers.availability |
| 507 | Provider profile | button “Thu Dec 31: 23 open times” |  | 8 of 8, sampled | click | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&day=2026-12-31; calls household.get, providers.get, reviews.list, providers.availability |
| 508 | Provider profile | button “View more availability” |  |  | click | dialog “Open times, Today, Dec 19 – Fri, Jan 1, 2027” opens |
| 509 | Provider profile | button “Close” | View more availability | 1 of 2 | click | dialog closes |
| 510 | Provider profile | button “8:20 AM” | View more availability | 1 of 140, sampled | click | opens /book/hold-0001 (“Book your visit with Dr. Reut Pagi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM PT. Book before then.” |
| 511 | Provider profile | button “3:40 PM” | View more availability | 71 of 139, sampled | click | opens /book/hold-0002 (“Book your visit with Dr. Reut Pagi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM PT. Book before then.” |
| 512 | Provider profile | button “4:40 PM” | View more availability | 138 of 138, sampled | click | opens /book/hold-0003 (“Book your visit with Dr. Reut Pagi, MD”); dialog closes; calls slots.hold, household.get, providers.get, practices.get; shows “This time is held for you until 9:10 AM PT. Book before then.” |
| 513 | Provider profile | button “Close” | View more availability | 2 of 2 | click | dialog closes |
| 514 | Provider profile | button “show more” |  |  | click | page updates in place |
| 515 | Provider profile | button “See 199 more visit reasons” |  |  | click | page updates in place |
| 516 | Provider profile | button “8500 Wilshire Blvd, #917, Beverly Hills, CA 90211” |  |  | click | page updates in place |
| 517 | Provider profile | button “Zoom in” |  |  | click | page updates in place |
| 518 | Provider profile | button “Zoom out” |  |  | click | page updates in place |
| 519 | Provider profile | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 520 | Provider profile | button “Re-center” |  |  | click | page updates in place |
| 521 | Provider profile | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 522 | Provider profile | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 523 | Provider profile | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 524 | Provider profile | button “Get directions” |  |  | click | dialog “Directions to the office” opens |
| 525 | Provider profile | button “Close” | Get directions |  | click | dialog closes |
| 526 | Provider profile | button “Copy address” | Get directions |  | click | dialog closes; shows “Address copied.” |
| 527 | Provider profile | button “Done” | Get directions |  | click | dialog closes |
| 528 | Provider profile | button “When is the next open time with Dr. Reut Pagi?” |  |  | click | menu opens |
| 529 | Provider profile | button “How do I book a visit with Dr. Reut Pagi?” |  |  | click | menu opens |
| 530 | Provider profile | button “Where is the office?” |  |  | click | menu opens |
| 531 | Provider profile | button “Is Dr. Reut Pagi in my insurance network?” |  |  | click | menu opens |
| 532 | Provider profile | button “What can I book a visit for?” |  |  | click | menu opens |
| 533 | Provider profile | button “Can I see Dr. Reut Pagi by video?” |  |  | click | menu opens |
| 534 | Provider profile | button “Which hospitals is Dr. Reut Pagi affiliated with?” |  |  | click | menu opens |
| 535 | Provider profile | button “What do patients say?” |  |  | click | menu opens |
| 536 | Provider profile | button “Back to top” |  |  | click | scrolls |
| 537 | Provider profile | combobox “Visit reason” |  |  | select “Annual Pediatric Checkup” | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&reason=annual-pediatric-checkup; calls household.get, providers.get, reviews.list, providers.availability |
| 538 | Provider profile | combobox “Plan and patient” |  |  | select “Hui (you): Aetna · PPO” | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&plan=aetna-ppo&patient=pat-001; calls household.get, providers.get, reviews.list, providers.availability |
| 539 | Provider profile | combobox “Plan to check” |  |  | select “Hui (you): Aetna · PPO” | address becomes /doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034&plan=aetna-ppo&patient=pat-001; calls household.get, providers.get, reviews.list, providers.availability |
| 540 | Provider profile | tab “Specialties” |  |  | click | already selected (no change expected) |
| 541 | Provider profile | tab “Procedures” |  |  | click | page updates in place |
| 542 | Provider profile | tab “Locations” |  |  | click | page updates in place |
| 543 | Provider profile | tab “Insurances” |  |  | click | page updates in place |
| 544 | Provider profile | tab “Telemedicine” |  |  | click | page updates in place |
| 545 | Provider profile | tab “Hospitals” |  |  | click | page updates in place |
| 546 | Specialties | link “Acupuncturists” |  | 1 of 72, sampled | click | opens /specialties/acupuncturists (“9 Acupuncturists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 547 | Specialties | link “OB-GYNs” |  | 37 of 72, sampled | click | opens /specialties/obgyns (“22 OB-GYNs you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 548 | Specialties | link “X-Ray Facilities” |  | 72 of 72, sampled | click | opens /specialties/x-ray-facilities (“9 X-Ray Facilities you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 549 | Specialties | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 550 | Specialties | button “Find care” |  |  | click | opens /search (“429 Providers”); calls household.get, search |
| 551 | Specialties | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 552 | Specialties | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 553 | Specialty | link “How our search works” |  |  | click | opens /help/how-search-works (“How our search works”); calls household.get |
| 554 | Specialty | link “Dr. Caroline Shim, MD” |  | 1 of 21, sampled | click | opens /doctor/prv-1043359284 (“Dr. Caroline Shim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 555 | Specialty | link “Sat Dec 19: 6 open times” |  | 1 of 55, sampled | click | opens /doctor/prv-1043359284 (“Dr. Caroline Shim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 556 | Specialty | link “Thu Dec 24: 8 open times” |  | 28 of 55, sampled | click | opens /doctor/prv-1629537691 (“Dr. Brenda Pelayo, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 557 | Specialty | link “1 review” |  | 11 of 21, sampled | click | opens /doctor/prv-z760786 (“Dr. Yousef Mehrabi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 558 | Specialty | link “2 more” |  | 21 of 21, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 559 | Specialty | link “More times for Dr. Daniel Maghen, MD” |  | 55 of 55, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 560 | Specialty | link “Page 1” |  | 1 of 4 | click | calls household.get, specialties.get, search |
| 561 | Specialty | link “Page 2” |  | 2 of 4 | click | address becomes /specialties/pediatricians?page=2; calls household.get, specialties.get, search |
| 562 | Specialty | link “Page 3” |  | 3 of 4 | click | address becomes /specialties/pediatricians?page=3; calls household.get, specialties.get, search |
| 563 | Specialty | link “Page 4” |  | 4 of 4 | click | address becomes /specialties/pediatricians?page=4; calls household.get, specialties.get, search |
| 564 | Specialty | link “Next page” |  |  | click | address becomes /specialties/pediatricians?page=2; calls household.get, specialties.get, search |
| 565 | Specialty | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 566 | Specialty | link “Los Angeles” |  | 1 of 19, sampled | click | opens /search (“10 Providers”); calls household.get, search |
| 567 | Specialty | link “Pacific Palisades” |  | 10 of 19, sampled | click | opens /search (“1 Provider”); calls household.get, search |
| 568 | Specialty | link “Woodland Hills” |  | 19 of 19, sampled | click | opens /search (“1 Provider”); calls household.get, search |
| 569 | Specialty | link “1 Month Well-Baby Checkup” |  | 1 of 40, sampled | click | opens /search (“32 Providers”); calls household.get, search |
| 570 | Specialty | link “Adolescent / Teen Issues” |  | 21 of 40, sampled | click | opens /search (“32 Providers”); calls household.get, search |
| 571 | Specialty | link “Chicken Pox” |  | 40 of 40, sampled | click | opens /search (“32 Providers”); calls household.get, search |
| 572 | Specialty | link “Los Angeles Chiropractors” |  | 1 of 16, sampled | click | opens /specialties/chiropractors (“14 Chiropractors you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 573 | Specialty | link “Los Angeles Ophthalmologists” |  | 9 of 16, sampled | click | opens /specialties/ophthalmologists (“22 Ophthalmologists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 574 | Specialty | link “More specialties” |  | 16 of 16, sampled | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 575 | Specialty | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 576 | Specialty | link “Pediatricians” |  | 2 of 2 | click | calls household.get, specialties.get, search |
| 577 | Specialty | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 578 | Specialty | button “Find care” |  |  | click | opens /search (“32 Providers”); calls household.get, search |
| 579 | Specialty | button “Plans from BlueCross BlueShield” |  |  | click | dialog “Add your insurance” opens |
| 580 | Specialty | button “Plans from UnitedHealthcare” |  |  | click | dialog “Add your insurance” opens |
| 581 | Specialty | button “Plans from Aetna” |  |  | click | dialog “Add your insurance” opens |
| 582 | Specialty | button “Plans from Cigna” |  |  | click | dialog “Add your insurance” opens |
| 583 | Specialty | button “Plans from Medicare” |  |  | click | dialog “Add your insurance” opens |
| 584 | Specialty | button “See all (33)” |  |  | click | dialog “Add your insurance” opens |
| 585 | Specialty | button “Choose your insurance” |  |  | click | dialog “Add your insurance” opens |
| 586 | Specialty | button “Previous page” |  |  | none (disabled) | disabled |
| 587 | Specialty | button “1. Dr. Caroline Shim, MD” |  | 1 of 10, sampled | click | opens /doctor/prv-1043359284 (“Dr. Caroline Shim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 588 | Specialty | button “6. Dr. Yousef Mehrabi, MD” |  | 6 of 10, sampled | click | opens /doctor/prv-z760786 (“Dr. Yousef Mehrabi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 589 | Specialty | button “10. Dr. Daniel Maghen, MD” |  | 10 of 10, sampled | click | opens /doctor/prv-z740118 (“Dr. Daniel Maghen, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 590 | Specialty | button “Zoom in” |  |  | click | page updates in place |
| 591 | Specialty | button “Zoom out” |  |  | click | page updates in place |
| 592 | Specialty | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 593 | Specialty | button “Re-center” |  |  | click | page updates in place |
| 594 | Specialty | button “Search by location” |  |  | click | opens /search (“32 Providers”); calls household.get, search |
| 595 | Specialty | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 596 | Specialty | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 597 | Specialty | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 598 | Specialty | button “When is the next open time with a pediatrician in Los Angeles?” |  |  | click | menu opens |
| 599 | Specialty | link “See open times” | When is the next open time with a pediatrician in Los Angeles? |  | click | opens /search (“32 Providers”); menu closes; calls household.get, search |
| 600 | Specialty | button “How do I see only those in my plan’s network?” |  |  | click | menu opens |
| 601 | Specialty | button “Can I have a video visit?” |  |  | click | menu opens |
| 602 | Specialty | link “Search for video visits” | Can I have a video visit? |  | click | opens /search (“0 Providers”); menu closes; calls household.get, search |
| 603 | Specialty | button “What can I book a visit for?” |  |  | click | menu opens |
| 604 | Specialty | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 605 | Specialty | textbox “City, state or ZIP” |  |  | type “90064” | value set |
| 606 | Specialty | tab “Specialties” |  |  | click | already selected (no change expected) |
| 607 | Specialty | tab “Locations” |  |  | click | page updates in place |
| 608 | Specialty | tab “Insurances” |  |  | click | page updates in place |
| 609 | Specialty | tab “More” |  |  | click | page updates in place |
| 610 | Doctors | link “All” |  | 1 of 25, sampled | click | calls household.get, providers.list |
| 611 | Doctors | link “L” |  | 13 of 25, sampled | click | address becomes /doctors?letter=L; calls household.get, providers.list |
| 612 | Doctors | link “Z” |  | 25 of 25, sampled | click | address becomes /doctors?letter=Z; calls household.get, providers.list |
| 613 | Doctors | link “Dr. Davoud Abbasi, OD” |  | 1 of 30, sampled | click | opens /doctor/prv-1902361678 (“Dr. Davoud Abbasi, OD”); calls household.get, providers.get, reviews.list, providers.availability |
| 614 | Doctors | link “Dr. Jennifer Ahdout, MD” |  | 16 of 30, sampled | click | opens /doctor/prv-1356571897 (“Dr. Jennifer Ahdout, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 615 | Doctors | link “Dr. Monica Andriacchi, AuD” |  | 30 of 30, sampled | click | opens /doctor/prv-1942254545 (“Dr. Monica Andriacchi, AuD”); calls household.get, providers.get, reviews.list, providers.availability |
| 616 | Doctors | link “Page 1” |  | 1 of 4 | click | calls household.get, providers.list |
| 617 | Doctors | link “Page 2” |  | 2 of 4 | click | address becomes /doctors?page=2; calls household.get, providers.list |
| 618 | Doctors | link “Page 3” |  | 3 of 4 | click | address becomes /doctors?page=3; calls household.get, providers.list |
| 619 | Doctors | link “Page 26” |  | 4 of 4 | click | address becomes /doctors?page=26; calls household.get, providers.list |
| 620 | Doctors | link “Next page” |  |  | click | address becomes /doctors?page=2; calls household.get, providers.list |
| 621 | Doctors | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 622 | Doctors | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 623 | Doctors | button “Find care” |  |  | click | opens /search (“757 Providers”); calls household.get, search |
| 624 | Doctors | button “Previous page” |  |  | none (disabled) | disabled |
| 625 | Doctors | combobox “Specialty” |  |  | select “Acupuncturist (9)” | address becomes /doctors?specialty=acupuncturists; calls household.get, providers.list |
| 626 | Doctors | combobox “City” |  |  | select “New York City, NY” | address becomes /doctors?metro=nyc; calls household.get, specialties.list, plans.list, providers.list |
| 627 | Doctors | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 628 | Doctors | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 629 | Doctors | searchbox “Search by name” |  |  | type “None so far” | value set |
| 630 | Practices | link “All” |  | 1 of 25, sampled | click | calls household.get, practices.list |
| 631 | Practices | link “L” |  | 13 of 25, sampled | click | address becomes /practices?letter=L; calls household.get, practices.list |
| 632 | Practices | link “Z” |  | 25 of 25, sampled | click | address becomes /practices?letter=Z; calls household.get, practices.list |
| 633 | Practices | link “Aanya Sanghvi, DMD” |  | 1 of 30, sampled | click | opens /practices/prac-la-1578970380 (“Aanya Sanghvi, DMD”); calls household.get, practices.get |
| 634 | Practices | link “Ali Saeghi, DDS” |  | 16 of 30, sampled | click | opens /practices/prac-la-1700922192 (“Ali Saeghi, DDS”); calls household.get, practices.get |
| 635 | Practices | link “Anaheim Urgent Care, Inc.” |  | 30 of 30, sampled | click | opens /practices/prac-la-1356911044 (“Anaheim Urgent Care, Inc.”); calls household.get, practices.get |
| 636 | Practices | link “Page 1” |  | 1 of 4 | click | calls household.get, practices.list |
| 637 | Practices | link “Page 2” |  | 2 of 4 | click | address becomes /practices?page=2; calls household.get, practices.list |
| 638 | Practices | link “Page 3” |  | 3 of 4 | click | address becomes /practices?page=3; calls household.get, practices.list |
| 639 | Practices | link “Page 21” |  | 4 of 4 | click | address becomes /practices?page=21; calls household.get, practices.list |
| 640 | Practices | link “Next page” |  |  | click | address becomes /practices?page=2; calls household.get, practices.list |
| 641 | Practices | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 642 | Practices | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 643 | Practices | button “Find care” |  |  | click | opens /search (“757 Providers”); calls household.get, search |
| 644 | Practices | button “Previous page” |  |  | none (disabled) | disabled |
| 645 | Practices | combobox “City” |  |  | select “New York City, NY” | address becomes /practices?metro=nyc; calls household.get, specialties.list, plans.list, practices.list |
| 646 | Practices | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 647 | Practices | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 648 | Practices | searchbox “Search by name” |  |  | type “None so far” | value set |
| 649 | Practice | link “See open times” |  |  | click | opens /search (“1 Provider”); calls household.get, search |
| 650 | Practice | link “Dr. Aanya Sanghvi, DMD” |  |  | click | opens /doctor/prv-1578970380 (“Dr. Aanya Sanghvi, DMD”); calls household.get, providers.get, reviews.list, providers.availability |
| 651 | Practice | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 652 | Practice | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 653 | Practice | link “Practices” |  | 2 of 2 | click | opens /practices (“Browse practices”); calls household.get, specialties.list, practices.list |
| 654 | Practice | button “13716 Sherman Way, Van Nuys, CA 91405” |  |  | click | page updates in place |
| 655 | Practice | button “Zoom in” |  |  | click | page updates in place |
| 656 | Practice | button “Zoom out” |  |  | click | page updates in place |
| 657 | Practice | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 658 | Practice | button “Re-center” |  |  | click | page updates in place |
| 659 | Practice | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 660 | Practice | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 661 | Practice | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 662 | Hospitals | link “Adventist Health Simi Valley” |  | 1 of 56, sampled | click | opens /hospitals/hosp-adventist-health-simi-valley (“Adventist Health Simi Valley”); calls household.get, hospitals.get |
| 663 | Hospitals | link “MemorialCare Long Beach Medical Center” |  | 29 of 56, sampled | click | opens /hospitals/hosp-memorialcare-long-beach-medical-center (“MemorialCare Long Beach Medical Center”); calls household.get, hospitals.get |
| 664 | Hospitals | link “Whittier Hospital Medical Center” |  | 56 of 56, sampled | click | opens /hospitals/hosp-whittier-hospital-medical-center (“Whittier Hospital Medical Center”); calls household.get, hospitals.get |
| 665 | Hospitals | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 666 | Hospitals | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 667 | Hospitals | button “Find care” |  |  | click | opens /search (“757 Providers”); calls household.get, search |
| 668 | Hospitals | combobox “City” |  |  | select “New York City, NY” | address becomes /hospitals?metro=nyc; calls household.get, specialties.list, plans.list, hospitals.list |
| 669 | Hospitals | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 670 | Hospitals | textbox “City, state or ZIP” |  |  | type “90064” | value set |
| 671 | Hospitals | searchbox “Search by name” |  |  | type “None so far” | value set |
| 672 | Hospital | link “Internist (2)” |  |  | click | opens /search (“2 Providers”); calls household.get, search |
| 673 | Hospital | link “Gastroenterologist (1)” |  |  | click | opens /search (“1 Provider”); calls household.get, search |
| 674 | Hospital | link “Infectious Disease Specialist (1)” |  |  | click | opens /search (“1 Provider”); calls household.get, search |
| 675 | Hospital | link “Travel Medicine Specialist (1)” |  |  | click | opens /search (“1 Provider”); calls household.get, search |
| 676 | Hospital | link “Dr. Mahendra Patel, MD” |  | 1 of 2 | click | opens /doctor/prv-1801833561 (“Dr. Mahendra Patel, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 677 | Hospital | link “Dr. Malini Soogoor, MD” |  | 2 of 2 | click | opens /doctor/prv-1659328185 (“Dr. Malini Soogoor, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 678 | Hospital | link “See open times” |  |  | click | opens /search (“2 Providers”); calls household.get, search |
| 679 | Hospital | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 680 | Hospital | link “Hospitals” |  | 2 of 2 | click | opens /hospitals (“Browse hospitals”); calls household.get, specialties.list, hospitals.list |
| 681 | Hospital | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 682 | Hospital | button “Find care” |  |  | click | opens /search (“757 Providers”); calls household.get, search |
| 683 | Hospital | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 684 | Hospital | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 685 | Insurance carriers | link “Aetna” |  | 1 of 33, sampled | click | opens /insurance/aetna (“Doctors in network for Aetna”); calls household.get, insurers.get |
| 686 | Insurance carriers | link “Humana” |  | 17 of 33, sampled | click | opens /insurance/humana (“Doctors in network for Humana”); calls household.get, insurers.get |
| 687 | Insurance carriers | link “Wellpoint” |  | 33 of 33, sampled | click | opens /insurance/wellpoint (“Doctors in network for Wellpoint”); calls household.get, insurers.get |
| 688 | Insurance carriers | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 689 | Insurance carriers | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 690 | Insurance carriers | button “Find care” |  |  | click | opens /search (“757 Providers”); calls household.get, search |
| 691 | Insurance carriers | combobox “City” |  |  | select “New York City, NY” | address becomes /insurance?metro=nyc; calls household.get, specialties.list, plans.list, insurers.list |
| 692 | Insurance carriers | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 693 | Insurance carriers | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 694 | Insurance carrier | link “Internist” |  | 1 of 61, sampled | click | opens /specialties/internists (“87 Internists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 695 | Insurance carrier | link “Hand Surgeon” |  | 31 of 61, sampled | click | opens /specialties/hand-surgeons (“11 Hand Surgeons you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 696 | Insurance carrier | link “Aetna PPO” |  | 61 of 61, sampled | click | opens /search (“395 In-network providers”); calls household.get, search |
| 697 | Insurance carrier | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 698 | Insurance carrier | link “Insurance carriers” |  | 2 of 2 | click | opens /insurance (“Browse insurance carriers”); calls household.get, insurers.list |
| 699 | Insurance carrier | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 700 | Insurance carrier | button “Find care” |  |  | click | opens /search (“406 In-network providers”); calls household.get, search |
| 701 | Insurance carrier | combobox “City” |  |  | select “New York City, NY” | address becomes /insurance/aetna?metro=nyc; calls household.get, specialties.list, plans.list, insurers.get |
| 702 | Insurance carrier | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 703 | Insurance carrier | textbox “City, state or ZIP” |  |  | type “90064” | value set |
| 704 | Locations | link “New York City, NY” |  | 1 of 10, sampled | click | opens /locations/nyc (“Doctors in New York City, NY”); calls household.get, locations.get |
| 705 | Locations | link “Philadelphia, PA” |  | 6 of 10, sampled | click | opens /locations/philadelphia (“Doctors in Philadelphia, PA”); calls household.get, locations.get |
| 706 | Locations | link “San Jose, CA” |  | 10 of 10, sampled | click | opens /locations/san-jose (“Doctors in San Jose, CA”); calls household.get, locations.get |
| 707 | Locations | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 708 | Locations | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 709 | Locations | button “Find care” |  |  | click | opens /search (“429 Providers”); calls household.get, search |
| 710 | Locations | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 711 | Locations | textbox “City, state or ZIP” |  |  | type “90064” | value set |
| 712 | Location | link “Acupuncturists” |  | 1 of 125, sampled | click | opens /specialties/acupuncturists (“9 Acupuncturists you can book in Los Angeles, CA”); calls household.get, specialties.list, specialties.get, search |
| 713 | Location | link “Therapists/Counselors” |  | 63 of 125, sampled | click | opens /specialties/therapist-counselors (“33 Therapists/Counselors you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 714 | Location | link “Arleta” |  | 1 of 42, sampled | click | opens /search (“3 Providers”); calls household.get, search |
| 715 | Location | link “Playa del Rey” |  | 22 of 42, sampled | click | opens /search (“3 Providers”); calls household.get, search |
| 716 | Location | link “Woodland Hills” |  | 42 of 42, sampled | click | opens /search (“26 Providers”); calls household.get, search |
| 717 | Location | link “Whittier Hospital Medical Center” |  | 125 of 125, sampled | click | opens /hospitals/hosp-whittier-hospital-medical-center (“Whittier Hospital Medical Center”); calls household.get, hospitals.get |
| 718 | Location | link “All doctors A–Z” |  |  | click | opens /doctors (“Browse doctors”); calls household.get, providers.list |
| 719 | Location | link “All practices A–Z” |  |  | click | opens /practices (“Browse practices”); calls household.get, practices.list |
| 720 | Location | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 721 | Location | link “Locations” |  | 2 of 2 | click | opens /locations (“Browse locations”); calls household.get |
| 722 | Location | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 723 | Location | button “Find care” |  |  | click | opens /search (“757 Providers”); calls household.get, search |
| 724 | Location | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 725 | Location | textbox “City, state or ZIP” |  |  | type “90064” | value set |
| 726 | Conditions | link “Abdominal Pain” |  | 1 of 253, sampled | click | opens /conditions/abdominal-pain (“Abdominal Pain”); calls household.get, visit_reasons.get, search |
| 727 | Conditions | link “Menopause symptoms” |  | 127 of 253, sampled | click | opens /conditions/menopause (“Menopause symptoms”); calls household.get, visit_reasons.get, search |
| 728 | Conditions | link “Work injury” |  | 253 of 253, sampled | click | opens /conditions/work-injury (“Work injury”); calls household.get, visit_reasons.get, search |
| 729 | Conditions | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 730 | Conditions | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 731 | Conditions | button “Find care” |  |  | click | opens /search (“757 Providers”); calls household.get, search |
| 732 | Conditions | combobox “City” |  |  | select “New York City, NY” | address becomes /conditions?metro=nyc; calls household.get, specialties.list, plans.list, visit_reasons.list |
| 733 | Conditions | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 734 | Conditions | textbox “City, state or ZIP” |  |  | type “90064” | value set |
| 735 | Conditions | searchbox “Search conditions” |  |  | type “None so far” | value set |
| 736 | Condition | link “See open times” |  |  | click | opens /search (“32 Providers”); calls household.get, search |
| 737 | Condition | link “Pediatrician (32)” |  |  | click | opens /search (“32 Providers”); calls household.get, search |
| 738 | Condition | link “Dr. Caroline Shim, MD” |  | 1 of 6, sampled | click | opens /doctor/prv-1043359284 (“Dr. Caroline Shim, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 739 | Condition | link “Dr. Kristofer-Myles Lopez, MD” |  | 4 of 6, sampled | click | opens /doctor/prv-1043873979 (“Dr. Kristofer-Myles Lopez, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 740 | Condition | link “Dr. Yousef Mehrabi, MD” |  | 6 of 6, sampled | click | opens /doctor/prv-z760786 (“Dr. Yousef Mehrabi, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 741 | Condition | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 742 | Condition | link “Conditions” |  | 2 of 2 | click | opens /conditions (“Browse conditions”); calls household.get, visit_reasons.list |
| 743 | Condition | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 744 | Condition | button “Find care” |  |  | click | opens /search (“32 Providers”); calls household.get, search |
| 745 | Condition | combobox “City” |  |  | select “New York City, NY” | address becomes /conditions/abdominal-pain?metro=nyc; calls household.get, specialties.list, plans.list, visit_reasons.get, search |
| 746 | Condition | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 747 | Condition | textbox “City, state or ZIP” |  |  | type “90064” | calls search.suggest |
| 748 | Booking | link “Back to the profile” |  |  | click | opens /doctor/prv-1043446982 (“Dr. Reekesh Patel, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 749 | Booking | link “Add someone to your family” |  |  | click | opens /account/family (“Family”); calls household.get; shows “We hold Monday, December 21, 2026 at 9:40 AM PT for you until 9:10 AM PT. Back to your booking” |
| 750 | Booking | link “Dr. Reekesh Patel, MD” |  |  | click | opens /doctor/prv-1043446982 (“Dr. Reekesh Patel, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 751 | Booking | textbox “In a sentence or two, what should this visit cover?” |  |  | type “None so far” | value set |
| 752 | Booking | textbox “Medications the patient takes now, with doses if known” |  |  | type “None so far” | value set |
| 753 | Booking | textbox “Note for this visit” |  |  | type “None so far” | value set |
| 754 | Booking | radio “General Consultation” |  |  | choose | address becomes /book/hold-0001?reason=general-consultation&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 755 | Booking | radio “Epidural steroid injection consultation” |  |  | choose | address becomes /book/hold-0001?reason=epidural-injection&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 756 | Booking | radio “Back Pain” |  |  | click (already selected) | already selected (no change expected) |
| 757 | Booking | radio “Brace or prosthesis evaluation” |  |  | choose | address becomes /book/hold-0001?reason=brace-or-prosthesis&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 758 | Booking | radio “Nerve and muscle test (EMG)” |  |  | choose | address becomes /book/hold-0001?reason=emg-test&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 759 | Booking | radio “Joint injection” |  |  | choose | address becomes /book/hold-0001?reason=joint-injection&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 760 | Booking | radio “Nerve pain” |  |  | choose | address becomes /book/hold-0001?reason=nerve-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 761 | Booking | radio “Sports injury” |  |  | choose | address becomes /book/hold-0001?reason=sports-injury&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 762 | Booking | radio “Rehabilitation after a stroke” |  |  | choose | address becomes /book/hold-0001?reason=stroke-rehabilitation&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 763 | Booking | radio “Chronic pain” |  |  | choose | address becomes /book/hold-0001?reason=chronic-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 764 | Booking | radio “Neck Pain” |  |  | choose | address becomes /book/hold-0001?reason=neck-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 765 | Booking | radio “Sciatica” |  |  | choose | address becomes /book/hold-0001?reason=sciatica&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get |
| 766 | Booking | radio “Hui Lin (you) You · 38 years” |  |  | click (already selected) | already selected (no change expected) |
| 767 | Booking | radio “Haoran Lin Partner · 40 years” |  |  | choose | address becomes /book/hold-0001?patient=pat-002&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get, providers.get, practices.get |
| 768 | Booking | radio “Mia Lin Child · 9 years · you book as guardian” |  |  | choose | address becomes /book/hold-0001?patient=pat-003&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get, providers.get, practices.get |
| 769 | Booking | radio “Leo Lin Child · 6 years · you book as guardian” |  |  | choose | address becomes /book/hold-0001?patient=pat-004&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21; calls household.get, providers.get, practices.get |
| 770 | Booking | radio “Aetna · PPO In-network on Monday, December 21, 2026 (not confirmed by the insurer) · Member AET-4417-0921” |  |  | click (already selected) | already selected (no change expected) |
| 771 | Booking | radio “Delta Dental · PPO Out of network on the visit date · Member DEL-6202-7571” |  |  | none (disabled) | disabled |
| 772 | Booking | radio “Pay for this visit myself No plan is used, and nothing is paid here.” |  |  | choose | address becomes /book/hold-0001?reason=back-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21&pay=self; calls household.get |
| 773 | Booking | button “Book this visit” |  |  | click | opens /appointments/appt-0078 (“Back Pain with Dr. Reekesh Patel, MD”); calls appointments.book, household.get, appointments.get, notices.list, practices.get; shows “Your visit is booked Back Pain with Dr. Reekesh Patel, MD on Monday, December 21, 2026 at 10:20 AM PT. We sent a message” |
| 774 | Booking | button “Let this time go” |  |  | click | opens /doctor/prv-1043446982 (“Dr. Reekesh Patel, MD”); calls slots.release, household.get, providers.get, providers.availability, reviews.list |
| 775 | Appointments, upcoming | link “Appointments” |  | 1 of 9, sampled | click | calls household.get, appointments.list |
| 776 | Appointments, upcoming | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 777 | Appointments, upcoming | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 778 | Appointments, upcoming | link “Upcoming (5)” |  |  | click | calls household.get, appointments.list |
| 779 | Appointments, upcoming | link “Past (72)” |  |  | click | address becomes /appointments?tab=past; calls household.get, appointments.list |
| 780 | Appointments, upcoming | link “Follow-up visit with Dr. Daniel J Lee, DO” |  | 1 of 20, sampled | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 781 | Appointments, upcoming | link “Reschedule” |  | 11 of 20, sampled | click | opens /appointments/appt-0075/reschedule (“Reschedule your visit”); calls household.get, appointments.get, providers.get, providers.availability |
| 782 | Appointments, upcoming | link “Cancel visit” |  | 20 of 20, sampled | click | opens /appointments/appt-0077/cancel (“Cancel your visit?”); calls household.get, appointments.get |
| 783 | Appointments, upcoming | button “Add to calendar” |  |  | click | calls appointments.export_ics; shows “Saved visitwise-visits.ics. Open it with your calendar.” |
| 784 | Appointments, upcoming | combobox “Whose visits” |  |  | select “Hui (you)” | address becomes /appointments?patient=pat-001; calls household.get, appointments.list |
| 785 | Appointments, past | link “Appointments” |  | 1 of 9, sampled | click | address becomes /appointments; calls household.get, appointments.list |
| 786 | Appointments, past | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 787 | Appointments, past | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 788 | Appointments, past | link “Upcoming (5)” |  |  | click | address becomes /appointments; calls household.get, appointments.list |
| 789 | Appointments, past | link “Past (72)” |  |  | click | calls household.get, appointments.list |
| 790 | Appointments, past | link “Routine eye exam with Dr. Lawrence Nguyen, OD” |  | 1 of 90, sampled | click | opens /appointments/appt-0072 (“Routine eye exam with Dr. Lawrence Nguyen, OD”); calls household.get, appointments.get, notices.list, practices.get |
| 791 | Appointments, past | link “View details” |  | 46 of 90, sampled | click | opens /appointments/appt-0071 (“Immunization with Dr. Parisa Khorsandi, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 792 | Appointments, past | link “Leave a review” |  | 90 of 90, sampled | click | opens /appointments/appt-0045/review (“How was your visit?”); calls household.get, appointments.get |
| 793 | Appointments, past | button “Show earlier visits for Hui” |  |  | click | page updates in place |
| 794 | Appointments, past | button “Show earlier visits for Haoran” |  |  | click | page updates in place |
| 795 | Appointments, past | button “Show earlier visits for Mia” |  |  | click | page updates in place |
| 796 | Appointments, past | button “Show earlier visits for Leo” |  |  | click | page updates in place |
| 797 | Appointments, past | combobox “Whose visits” |  |  | select “Hui (you)” | address becomes /appointments?tab=past&patient=pat-001; calls household.get, appointments.list |
| 798 | Appointment | link “All visits” |  |  | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 799 | Appointment | link “Reschedule” |  |  | click | opens /appointments/appt-0073/reschedule (“Reschedule your visit”); calls household.get, appointments.get, providers.get, providers.availability |
| 800 | Appointment | link “Cancel visit” |  |  | click | opens /appointments/appt-0073/cancel (“Cancel your visit?”); calls household.get, appointments.get |
| 801 | Appointment | link “Dr. Daniel J Lee, DO” |  |  | click | opens /doctor/prv-z601676 (“Dr. Daniel J Lee, DO”); calls household.get, providers.get, reviews.list, providers.availability |
| 802 | Appointment | link “Terms of the map” |  |  | click | opens /about/listings (“How our listings work”); calls household.get |
| 803 | Appointment | link “Family Care Specialists Medical Corporation” |  |  | click | opens /practices/prac-family-care-specialists-medical-corporation (“Family Care Specialists Medical Corporation”); calls household.get, practices.get |
| 804 | Appointment | button “Add to calendar” |  |  | click | calls appointments.export_ics; shows “Saved visit-appt-0073.ics. Open it with your calendar.” |
| 805 | Appointment | button “Change how you pay” |  |  | click | value set |
| 806 | Appointment | button “Change your answers” |  |  | click | value set |
| 807 | Appointment | button “Upload a form” |  |  | click | dialog “Uploading forms is not available here” opens |
| 808 | Appointment | button “Close” | Upload a form |  | click | dialog closes |
| 809 | Appointment | button “OK” | Upload a form |  | click | dialog closes |
| 810 | Appointment | button “Add a note” |  |  | click | page updates in place |
| 811 | Appointment | button “1701 E Cesar E Chavez Ave, Ste 230, Los Angeles, CA 90033” |  |  | click | page updates in place |
| 812 | Appointment | button “Zoom in” |  |  | click | page updates in place |
| 813 | Appointment | button “Zoom out” |  |  | click | page updates in place |
| 814 | Appointment | button “Your location” |  |  | click | dialog “Your current location is not available here” opens |
| 815 | Appointment | button “Re-center” |  |  | click | page updates in place |
| 816 | Appointment | button “Open in Maps” |  |  | click | dialog “Outside maps are not available here” opens |
| 817 | Appointment | button “Keyboard shortcuts” |  |  | click | dialog “Keyboard shortcuts” opens |
| 818 | Appointment | button “Report a map error” |  |  | click | dialog “Map corrections are not available here” opens |
| 819 | Appointment | button “Message the office” |  |  | click | dialog “Messages to the office are not available here” opens |
| 820 | Appointment | link “Your appointments” | Message the office |  | click | opens /appointments (“Appointments”); dialog closes; calls household.get, appointments.list |
| 821 | Appointment | button “Close” | Message the office |  | click | dialog closes |
| 822 | Appointment | button “OK” | Message the office |  | click | dialog closes |
| 823 | Reschedule | link “Back to the visit” |  |  | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 824 | Reschedule | button “Earlier dates” |  |  | none (disabled) | disabled |
| 825 | Reschedule | button “Later dates” |  |  | click | address becomes /appointments/appt-0073/reschedule?from=2027-01-02; calls household.get, appointments.get, providers.get, providers.availability |
| 826 | Reschedule | button “Sat Dec 19: 1 open time” |  | 1 of 10, sampled | click | address becomes /appointments/appt-0073/reschedule?day=2026-12-19; calls household.get, appointments.get, providers.get, providers.availability |
| 827 | Reschedule | button “Sat Dec 26: 2 open times” |  | 6 of 10, sampled | click | address becomes /appointments/appt-0073/reschedule?day=2026-12-26; calls household.get, appointments.get, providers.get, providers.availability |
| 828 | Reschedule | button “Thu Dec 31: 13 open times” |  | 10 of 10, sampled | click | address becomes /appointments/appt-0073/reschedule?day=2026-12-31; calls household.get, appointments.get, providers.get, providers.availability |
| 829 | Cancel | link “Back to the visit” |  |  | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 830 | Cancel | link “Keep the visit” |  |  | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 831 | Cancel | link “Reschedule instead” |  |  | click | opens /appointments/appt-0073/reschedule (“Reschedule your visit”); calls household.get, appointments.get, providers.get, providers.availability |
| 832 | Cancel | textbox “Note for this visit” |  |  | type “None so far” | value set |
| 833 | Cancel | radio “I have a schedule conflict” |  |  | choose | value set |
| 834 | Cancel | radio “I’m feeling better” |  |  | choose | value set |
| 835 | Cancel | radio “I found another doctor” |  |  | choose | value set |
| 836 | Cancel | radio “Cost or insurance” |  |  | choose | value set |
| 837 | Cancel | radio “I booked it by mistake” |  |  | choose | value set |
| 838 | Cancel | radio “Another reason” |  |  | choose | value set |
| 839 | Cancel | button “Cancel and accept the $75 fee” |  |  | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls appointments.cancel, household.get, appointments.get, notices.list, practices.get; shows “Your visit is canceled Follow-up visit with Dr. Daniel J Lee, DO on Monday, December 21, 2026 at 8:00 AM PT. We sent a m” |
| 840 | Review | link “Back to the visit” |  |  | click | opens /appointments/appt-0072 (“Routine eye exam with Dr. Lawrence Nguyen, OD”); calls household.get, appointments.get, notices.list, practices.get |
| 841 | Review | link “Not now” |  |  | click | opens /appointments/appt-0072 (“Routine eye exam with Dr. Lawrence Nguyen, OD”); calls household.get, appointments.get, notices.list, practices.get |
| 842 | Review | button “Post your review” |  |  | none (disabled) | disabled |
| 843 | Review | textbox “Your review” |  |  | type “None so far” | value set |
| 844 | Review | radio “1 star” |  | 1 of 3 | choose | value set |
| 845 | Review | radio “2 stars” |  | 1 of 12, sampled | choose | value set |
| 846 | Review | radio “1 star” |  | 2 of 3 | choose | value set |
| 847 | Review | radio “4 stars” |  | 7 of 12, sampled | choose | value set |
| 848 | Review | radio “1 star” |  | 3 of 3 | choose | value set |
| 849 | Review | radio “5 stars” |  | 12 of 12, sampled | choose | value set |
| 850 | Care team | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 851 | Care team | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 852 | Care team | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 853 | Care team | link “All (14)” |  |  | click | calls household.get, care_team.get |
| 854 | Care team | link “Saved (3)” |  |  | click | address becomes /care-team?show=saved; calls household.get, care_team.get |
| 855 | Care team | link “Seen before (13)” |  |  | click | address becomes /care-team?show=seen; calls household.get, care_team.get |
| 856 | Care team | link “Dr. Parisa Khorsandi, MD” |  | 1 of 46, sampled | click | opens /doctor/prv-z12637 (“Dr. Parisa Khorsandi, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 857 | Care team | link “Book again” |  | 24 of 46, sampled | click | opens /doctor/prv-1528561305 (“Dr. Amanda Krause, MD”); calls household.get, providers.get, reviews.list, providers.availability |
| 858 | Care team | link “Book again” |  | 46 of 46, sampled | click | opens /doctor/prv-1053836932 (“Kristine Resari, PT”); calls household.get, providers.get, reviews.list, providers.availability |
| 859 | Care team | button “Saved” |  | 1 of 14, sampled | click | calls saved.remove, household.get, care_team.get; shows “Removed from your care team.” |
| 860 | Care team | button “Save” |  | 8 of 14, sampled | click | calls saved.add, household.get, care_team.get; shows “Saved to your care team.” |
| 861 | Care team | button “Save” |  | 14 of 14, sampled | click | calls saved.add, household.get, care_team.get |
| 862 | Care team | combobox “Whose doctors” |  |  | select “Hui” | address becomes /care-team?patient=pat-001; calls household.get, care_team.get |
| 863 | Messages | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 864 | Messages | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 865 | Messages | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 866 | Messages | link “All” |  |  | click | calls household.get, notices.list |
| 867 | Messages | link “Visits” |  |  | click | address becomes /messages?topic=visits; calls household.get, notices.list |
| 868 | Messages | link “Reminders” |  |  | click | address becomes /messages?topic=reminders; calls household.get, notices.list |
| 869 | Messages | link “Fees” |  |  | click | address becomes /messages?topic=fees; calls household.get, notices.list |
| 870 | Messages | link “Reviews” |  |  | click | address becomes /messages?topic=reviews; calls household.get, notices.list |
| 871 | Messages | link “Unread only” |  |  | click | address becomes /messages?unread=1; calls household.get, notices.list |
| 872 | Messages | link “See the visit” |  | 1 of 20, sampled | click | opens /appointments/appt-0073 (“Follow-up visit with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 873 | Messages | link “See the visit” |  | 11 of 20, sampled | click | opens /appointments/appt-0072 (“Routine eye exam with Dr. Lawrence Nguyen, OD”); calls household.get, appointments.get, notices.list, practices.get |
| 874 | Messages | link “See the visit” |  | 20 of 20, sampled | click | opens /appointments/appt-0069 (“Flu shot with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 875 | Messages | link “Show older messages” |  |  | click | address becomes /messages?n=40; calls household.get, notices.list |
| 876 | Messages | button “Message an office” |  |  | click | dialog “Messages to the office are not available here” opens |
| 877 | Messages | link “Your appointments” | Message an office |  | click | opens /appointments (“Appointments”); dialog closes; calls household.get, appointments.list |
| 878 | Messages | button “Close” | Message an office |  | click | dialog closes |
| 879 | Messages | button “OK” | Message an office |  | click | dialog closes |
| 880 | Insurance cards | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 881 | Insurance cards | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 882 | Insurance cards | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 883 | Insurance cards | button “Add insurance” |  |  | click | dialog “Add insurance” opens |
| 884 | Insurance cards | button “Close” | Add insurance |  | click | dialog closes |
| 885 | Insurance cards | button “Never mind” | Add insurance |  | click | dialog closes |
| 886 | Insurance cards | button “Add this plan” | Add insurance |  | click | shows “Choose a carrier and a plan.” |
| 887 | Insurance cards | combobox “Who is covered” | Add insurance |  | select “Haoran Lin” | value set |
| 888 | Insurance cards | combobox “Kind of plan” | Add insurance |  | select “Dental” | value set |
| 889 | Insurance cards | combobox “Carrier” | Add insurance |  | select “Aetna” | value set |
| 890 | Insurance cards | combobox “Plan” |  |  | none (disabled) | disabled |
| 891 | Insurance cards | textbox “Member ID” | Add insurance |  | type “None so far” | value set |
| 892 | Insurance cards | textbox “Group number” | Add insurance |  | type “None so far” | value set |
| 893 | Insurance cards | textbox “First day” | Add insurance |  | type “2026-12-22” | value set |
| 894 | Insurance cards | textbox “Last day” | Add insurance |  | type “2026-12-22” | value set |
| 895 | Insurance cards | checkbox “Haoran Lin too” | Add insurance |  | check | value set |
| 896 | Insurance cards | checkbox “Mia Lin too” | Add insurance |  | check | value set |
| 897 | Insurance cards | checkbox “Leo Lin too” | Add insurance |  | check | value set |
| 898 | Insurance cards | button “Upload a photo of your card” |  |  | click | dialog “A photo of your card is not available here” opens |
| 899 | Insurance cards | button “Close” | Upload a photo of your card |  | click | dialog closes |
| 900 | Insurance cards | button “OK” | Upload a photo of your card |  | click | dialog closes |
| 901 | Insurance cards | button “Switch plans” |  | 1 of 32, sampled | click | dialog “Switch to another plan” opens |
| 902 | Insurance cards | button “Close” | Switch plans |  | click | dialog closes |
| 903 | Insurance cards | button “Never mind” | Switch plans |  | click | dialog closes |
| 904 | Insurance cards | button “Switch plans” | Switch plans |  | click | shows “Choose a carrier and a plan.” |
| 905 | Insurance cards | combobox “Kind of plan” | Switch plans |  | select “Dental” | value set |
| 906 | Insurance cards | combobox “Carrier” | Switch plans |  | select “Aetna” | value set |
| 907 | Insurance cards | combobox “Plan” |  |  | none (disabled) | disabled |
| 908 | Insurance cards | textbox “Member ID” | Switch plans |  | type “None so far” | value set |
| 909 | Insurance cards | textbox “Group number” | Switch plans |  | type “None so far” | value set |
| 910 | Insurance cards | textbox “First day” | Switch plans |  | type “2026-12-22” | value set |
| 911 | Insurance cards | button “Switch plans” |  | 17 of 32, sampled | click | dialog “Switch to another plan” opens |
| 912 | Insurance cards | button “Remove” |  | 32 of 32, sampled | click | dialog “Remove this plan?” opens |
| 913 | Insurance cards | button “Close” | Remove |  | click | dialog closes |
| 914 | Insurance cards | button “Never mind” | Remove |  | click | dialog closes |
| 915 | Insurance cards | button “Remove” | Remove |  | click | calls insurance.set; shows “A visit was booked with this plan, so it stays on file. You can set the day it ended instead.” |
| 916 | Family | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 917 | Family | link “Family” |  | 5 of 9, sampled | click | calls household.get |
| 918 | Family | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 919 | Family | link “Visits” |  | 1 of 4 | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 920 | Family | link “Visits” |  | 2 of 4 | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 921 | Family | link “Visits” |  | 3 of 4 | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 922 | Family | link “Visits” |  | 4 of 4 | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 923 | Family | button “Add a family member” |  |  | click | dialog “Add a family member” opens |
| 924 | Family | button “Close” | Add a family member |  | click | dialog closes |
| 925 | Family | button “Never mind” | Add a family member |  | click | dialog closes |
| 926 | Family | button “Add” | Add a family member |  | click | shows “Enter a first and a last name.” |
| 927 | Family | combobox “Sex” | Add a family member |  | select “Female” | value set |
| 928 | Family | combobox “Relationship” | Add a family member |  | select “Spouse” | value set |
| 929 | Family | combobox “Responsible adult” | Add a family member |  | select “Haoran Lin” | value set |
| 930 | Family | textbox “First name” | Add a family member |  | type “None so far” | value set |
| 931 | Family | textbox “Last name” | Add a family member |  | type “None so far” | value set |
| 932 | Family | textbox “Date of birth” | Add a family member |  | type “2026-12-22” | value set |
| 933 | Family | button “Edit” |  | 1 of 7, sampled | click | dialog “Edit Hui’s details” opens |
| 934 | Family | button “Close” | Edit |  | click | dialog closes |
| 935 | Family | button “Never mind” | Edit |  | click | dialog closes |
| 936 | Family | button “Save” | Edit |  | click | shows “Nothing has changed.” |
| 937 | Family | combobox “Sex” | Edit |  | select “Male” | value set |
| 938 | Family | textbox “First name” | Edit |  | type “None so far” | value set |
| 939 | Family | textbox “Last name” | Edit |  | type “None so far” | value set |
| 940 | Family | textbox “Date of birth” | Edit |  | type “2026-12-22” | value set |
| 941 | Family | button “Edit” |  | 4 of 7, sampled | click | dialog “Edit Mia’s details” opens |
| 942 | Family | button “Close” | Edit |  | click | dialog closes |
| 943 | Family | button “Never mind” | Edit |  | click | dialog closes |
| 944 | Family | button “Save” | Edit |  | click | shows “Nothing has changed.” |
| 945 | Family | combobox “Sex” | Edit |  | select “Male” | value set |
| 946 | Family | combobox “Relationship” | Edit |  | select “Spouse” | value set |
| 947 | Family | combobox “Responsible adult” | Edit |  | select “Haoran Lin” | value set |
| 948 | Family | textbox “First name” | Edit |  | type “None so far” | value set |
| 949 | Family | textbox “Last name” | Edit |  | type “None so far” | value set |
| 950 | Family | textbox “Date of birth” | Edit |  | type “2026-12-22” | value set |
| 951 | Family | button “Remove” |  | 7 of 7, sampled | click | dialog “Remove Leo?” opens |
| 952 | Family | button “Close” | Remove |  | click | dialog closes |
| 953 | Family | button “Never mind” | Remove |  | click | dialog closes |
| 954 | Family | button “Remove” | Remove |  | click | calls patients.remove; shows “This person still has upcoming visits. Cancel or move them first.” |
| 955 | Reviews | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 956 | Reviews | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 957 | Reviews | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 958 | Reviews | link “Leave a review” |  | 1 of 6, sampled | click | opens /appointments/appt-0072/review (“How was your visit?”); calls household.get, appointments.get |
| 959 | Reviews | link “Leave a review” |  | 4 of 6, sampled | click | opens /appointments/appt-0071/review (“How was your visit?”); calls household.get, appointments.get |
| 960 | Reviews | link “Leave a review” |  | 6 of 6, sampled | click | opens /appointments/appt-0065/review (“How was your visit?”); calls household.get, appointments.get |
| 961 | Reviews | link “Dr. Daniel J Lee, DO” |  | 1 of 9, sampled | click | opens /doctor/prv-z601676 (“Dr. Daniel J Lee, DO”); calls household.get, providers.get, reviews.list, providers.availability |
| 962 | Reviews | link “Edit” |  | 5 of 9, sampled | click | opens /appointments/appt-0025/review (“Your review”); calls household.get, appointments.get, reviews.mine |
| 963 | Reviews | link “See the visit” |  | 9 of 9, sampled | click | opens /appointments/appt-0009 (“Physical therapy evaluation with Kristine Resari, PT”); calls household.get, appointments.get, notices.list, practices.get |
| 964 | Reviews | button “Show more visits to review” |  |  | click | page updates in place |
| 965 | Fees | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 966 | Fees | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 967 | Fees | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 968 | Fees | link “Visit with Dr. Daniel J Lee, DO” |  | 1 of 4 | click | opens /appointments/appt-0066 (“Flu shot with Dr. Daniel J Lee, DO”); calls household.get, appointments.get, notices.list, practices.get |
| 969 | Fees | link “Visit with Dr. Amanda Krause, MD” |  | 2 of 4 | click | opens /appointments/appt-0060 (“Heartburn or acid reflux with Dr. Amanda Krause, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 970 | Fees | link “Visit with Dr. Anca Barbu, MD” |  | 3 of 4 | click | opens /appointments/appt-0051 (“Earache or ear infection with Dr. Anca Barbu, MD”); calls household.get, appointments.get, notices.list, practices.get |
| 971 | Fees | link “Visit with Dr. Tiffany Moalemzadeh, DDS” |  | 4 of 4 | click | opens /appointments/appt-0043 (“Teeth cleaning and checkup with Dr. Tiffany Moalemzadeh, DDS”); calls household.get, appointments.get, notices.list, practices.get |
| 972 | Profile | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 973 | Profile | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 974 | Profile | link “Settings” |  | 9 of 9, sampled | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 975 | Profile | link “Edit” |  |  | click | opens /account/family (“Family”); calls household.get |
| 976 | Profile | link “See your cards” |  |  | click | opens /account/insurance (“Insurance”); calls household.get, insurance.cards |
| 977 | Profile | button “Edit” |  | 1 of 2 | click | dialog “Contact details” opens |
| 978 | Profile | button “Close” | Edit |  | click | dialog closes |
| 979 | Profile | button “Never mind” | Edit |  | click | dialog closes |
| 980 | Profile | button “Save” | Edit |  | click | dialog closes; calls account.update, household.get, account.get; shows “Saved.” |
| 981 | Profile | combobox “Preferred language” | Edit |  | select “Spanish” | value set |
| 982 | Profile | textbox “Email” | Edit |  | type “None so far” | value set |
| 983 | Profile | textbox “Phone” | Edit |  | type “None so far” | value set |
| 984 | Profile | button “Edit” |  | 2 of 2 | click | dialog “Home address” opens |
| 985 | Profile | button “Close” | Edit |  | click | dialog closes |
| 986 | Profile | button “Never mind” | Edit |  | click | dialog closes |
| 987 | Profile | button “Save” | Edit |  | click | dialog closes; calls account.update, household.get, account.get |
| 988 | Profile | textbox “Street” | Edit |  | type “None so far” | value set |
| 989 | Profile | textbox “City” | Edit |  | type “None so far” | value set |
| 990 | Profile | textbox “State” | Edit |  | type “None so far” | value set |
| 991 | Profile | textbox “ZIP” | Edit |  | type “90064” | value set |
| 992 | Profile | textbox “Search near” | Edit |  | type “None so far” | value set |
| 993 | Settings | link “Appointments” |  | 1 of 9, sampled | click | opens /appointments (“Appointments”); calls household.get, appointments.list |
| 994 | Settings | link “Family” |  | 5 of 9, sampled | click | opens /account/family (“Family”); calls household.get |
| 995 | Settings | link “Settings” |  | 9 of 9, sampled | click | calls household.get, account.get |
| 996 | Settings | link “Change your password” |  |  | click | opens /password (“Change your password”); calls household.get, account.get |
| 997 | Settings | link “Your privacy choices” |  |  | click | opens /privacy-choices (“Your privacy choices”); calls household.get |
| 998 | Settings | link “How we handle your information” |  |  | click | opens /about/privacy (“Privacy”); calls household.get |
| 999 | Settings | button “Log out” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls session.sign_out, household.get, search, hospitals.list; shows “You are logged out.” |
| 1000 | Settings | switch “Visit reminders by email” |  |  | check | calls preferences.update, household.get, account.get; shows “Saved.” |
| 1001 | Settings | switch “Visit reminders by text” |  |  | check | calls preferences.update, household.get, account.get |
| 1002 | Settings | switch “Asking for a review” |  |  | check | calls preferences.update, household.get, account.get |
| 1003 | Settings | switch “News from Visitwise” |  |  | check | calls preferences.update, household.get, account.get |
| 1004 | How it works | link “Start a search” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1005 | How it works | link “Browse doctors” |  |  | click | opens /doctors (“Browse doctors”); calls household.get, providers.list |
| 1006 | How it works | link “See open times” |  |  | click | opens /search (“429 Providers”); calls household.get, search |
| 1007 | How it works | link “Find a doctor” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1008 | How it works | link “Help center” |  |  | click | opens /help (“Help center”); calls household.get |
| 1009 | How it works | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1010 | Help | link “Booking a visit Holding a time, booking for family, new and returning patients” |  |  | click | opens /help/booking (“Booking a visit”); calls household.get |
| 1011 | Help | link “Changing or canceling Moving a visit, late fees and missed visits” |  |  | click | opens /help/changes (“Changing or canceling”); calls household.get |
| 1012 | Help | link “Insurance Adding a card, networks and paying for yourself” |  |  | click | opens /help/insurance (“Insurance”); calls household.get |
| 1013 | Help | link “Your account Logging in, passwords and messages” |  |  | click | opens /help/account (“Your account”); calls household.get |
| 1014 | Help | link “Reviews Who can write one and what we show” |  |  | click | opens /help/reviews (“Reviews”); calls household.get |
| 1015 | Help | link “How our search works Who is listed and in what order” |  |  | click | opens /help/how-search-works (“How our search works”); calls household.get |
| 1016 | Help | link “how to reach us” |  |  | click | opens /about/contact (“Contact us”); calls household.get |
| 1017 | Help | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1018 | Help | button “Search” |  |  | click | calls household.get |
| 1019 | Help | searchbox “Search the help center” |  |  | type “None so far” | value set |
| 1020 | Help topic | link “Changing or canceling” |  | 1 of 5 | click | opens /help/changes (“Changing or canceling”); calls household.get |
| 1021 | Help topic | link “Insurance” |  | 2 of 5 | click | opens /help/insurance (“Insurance”); calls household.get |
| 1022 | Help topic | link “Your account” |  | 3 of 5 | click | opens /help/account (“Your account”); calls household.get |
| 1023 | Help topic | link “Reviews” |  | 4 of 5 | click | opens /help/reviews (“Reviews”); calls household.get |
| 1024 | Help topic | link “How our search works” |  | 5 of 5 | click | opens /help/how-search-works (“How our search works”); calls household.get |
| 1025 | Help topic | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1026 | Help topic | link “Help center” |  | 2 of 2 | click | opens /help (“Help center”); calls household.get |
| 1027 | Help topic | button “How do I book?” |  |  | click | menu opens |
| 1028 | Help topic | button “Can I book for my child or my partner?” |  |  | click | menu opens |
| 1029 | Help topic | link “Family” | Can I book for my child or my partner? |  | click | opens /account/family (“Family”); menu closes; calls household.get |
| 1030 | Help topic | button “What does “new patient” mean?” |  |  | click | menu opens |
| 1031 | Help topic | button “Why is a time gone?” |  |  | click | menu opens |
| 1032 | Help topic | button “Which time zone are the times in?” |  |  | click | menu opens |
| 1033 | About | link “How it works” |  | 1 of 5 | click | opens /how-it-works (“How Visitwise works”); calls household.get |
| 1034 | About | link “How our listings work” |  | 2 of 5 | click | opens /about/listings (“How our listings work”); calls household.get |
| 1035 | About | link “Community standards” |  | 3 of 5 | click | opens /about/community-standards (“Community standards”); calls household.get |
| 1036 | About | link “Terms of use” |  | 4 of 5 | click | opens /about/terms (“Terms of use”); calls household.get |
| 1037 | About | link “Contact us” |  | 5 of 5 | click | opens /about/contact (“Contact us”); calls household.get |
| 1038 | About | link “Find a doctor” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1039 | About | link “Browse locations” |  |  | click | opens /locations (“Browse locations”); calls household.get |
| 1040 | About | link “Visitwise” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1041 | Privacy choices | link “Settings” |  |  | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 1042 | Privacy choices | link “Visitwise” |  | 1 of 2 | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1043 | Privacy choices | link “Privacy” |  | 2 of 2 | click | opens /about/privacy (“Privacy”); calls household.get |
| 1044 | Password | link “Go back” |  |  | click | opens /account/settings (“Settings”); calls household.get, account.get |
| 1045 | Password | textbox “Email” |  |  | type “None so far” | value set |
| 1046 | Password | button “Send the link” |  |  | click | address becomes /password?step=sent; calls session.request_password_reset, household.get, account.get |
| 1047 | Not found (clinician) | link “Home” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1048 | Not found (path) | link “Go to the home page” |  |  | click | opens / (“Find a doctor nearby who takes your plan”); calls household.get, search, appointments.list, hospitals.list |
| 1049 | Logged out: home | link “Sign up” |  |  | click | opens /signup (“Create your account”); calls household.get |
| 1050 | Logged out: home | link “See all (53)” |  | 1 of 2 | click | opens /search (“53 Providers”); calls household.get, search |
| 1051 | Logged out: home | link “Dr. Maria Cynthia S Lopez, MD” |  | 1 of 40, sampled | click | opens /doctor/prv-z601686 (“Dr. Maria Cynthia S Lopez, MD”); calls household.get, providers.get, providers.availability, reviews.list |
| 1052 | Logged out: home | link “See more” |  | 1 of 2 | click | opens /search (“53 Providers”); calls household.get, search |
| 1053 | Logged out: home | link “See all (15)” |  | 2 of 2 | click | opens /search (“15 Providers”); calls household.get, search |
| 1054 | Logged out: home | link “Dr. Danielle Akry, DDS” |  | 21 of 40, sampled | click | opens /doctor/prv-1124543574 (“Dr. Danielle Akry, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 1055 | Logged out: home | link “Book online” |  | 40 of 40, sampled | click | opens /doctor/prv-1760906465 (“Dr. Jason Monempour, DDS”); calls household.get, providers.get, providers.availability, reviews.list |
| 1056 | Logged out: home | link “See more” |  | 2 of 2 | click | opens /search (“15 Providers”); calls household.get, search |
| 1057 | Logged out: home | link “Primary Care” |  |  | click | opens /specialties/primary-care-doctors (“54 Doctors you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 1058 | Logged out: home | link “Dentist” |  |  | click | opens /specialties/dentists (“27 Dentists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 1059 | Logged out: home | link “OB-GYN” |  |  | click | opens /specialties/obgyns (“22 OB-GYNs you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 1060 | Logged out: home | link “Dermatologist” |  |  | click | opens /specialties/dermatologists (“22 Dermatologists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 1061 | Logged out: home | link “Psychiatrist” |  |  | click | opens /specialties/psychiatrists (“25 Psychiatrists you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 1062 | Logged out: home | link “Eye Doctor” |  |  | click | opens /specialties/eye-doctors (“44 Eye Doctors you can book in Los Angeles, CA”); calls household.get, specialties.get, search |
| 1063 | Logged out: home | link “See specialties” |  | 1 of 3 | click | opens /specialties (“Browse care by specialty”); calls household.get |
| 1064 | Logged out: home | link “See doctors” |  | 2 of 3 | click | opens /search (“429 Providers”); calls household.get, search |
| 1065 | Logged out: home | link “See open times” |  | 3 of 3 | click | opens /search (“85 Providers”); calls household.get, search |
| 1066 | Logged out: home | link “Learn about listing your practice” |  |  | click | opens /about/practices (“List your practice on Visitwise”); calls household.get |
| 1067 | Logged out: home | link “Cedars-Sinai Medical Center” |  |  | click | opens /hospitals/hosp-cedars-sinai-medical-center (“Cedars-Sinai Medical Center”); calls household.get, hospitals.get |
| 1068 | Logged out: home | link “Providence Cedars Sinai Tarzana Medical Center” |  |  | click | opens /hospitals/hosp-providence-cedars-sinai-tarzana-medical-center (“Providence Cedars Sinai Tarzana Medical Center”); calls household.get, hospitals.get |
| 1069 | Logged out: home | link “Ronald Reagan UCLA Medical Center” |  |  | click | opens /hospitals/hosp-ronald-reagan-ucla-medical-center (“Ronald Reagan UCLA Medical Center”); calls household.get, hospitals.get |
| 1070 | Logged out: home | link “Northridge Hospital Medical Center” |  |  | click | opens /hospitals/hosp-northridge-hospital-medical-center (“Northridge Hospital Medical Center”); calls household.get, hospitals.get |
| 1071 | Logged out: home | link “Santa Monica - UCLA Medical Center & Orthopaedic Hospital” |  |  | click | opens /hospitals/hosp-santa-monica-ucla-medical-center-and-orthopaedic-hospital (“Santa Monica - UCLA Medical Center & Orthopaedic Hospital”); calls household.get, hospitals.get |
| 1072 | Logged out: home | link “Saint John's Health Center” |  |  | click | opens /hospitals/hosp-saint-johns-health-center (“Saint John's Health Center”); calls household.get, hospitals.get |
| 1073 | Logged out: home | link “View job openings” |  |  | click | opens /about/careers (“Careers”); calls household.get |
| 1074 | Logged out: home | button “Log in” |  |  | click | menu opens |
| 1075 | Logged out: home | menuitem “Patients” | Log in | 1 of 2 | click | opens /login (“Log in to Visitwise”); menu closes; calls household.get |
| 1076 | Logged out: home | menuitem “Doctors and practices” | Log in | 2 of 2 | click | dialog “Practice accounts are not available here” opens; menu closes |
| 1077 | Logged out: home | button “Care assistant” |  |  | click | dialog “The care assistant is not available here” opens |
| 1078 | Logged out: home | button “Classic search” |  |  | click | page updates in place |
| 1079 | Logged out: home | button “Insurance plan” |  |  | click | dialog “Add your insurance” opens |
| 1080 | Logged out: home | button “Find care” |  |  | click | opens /search (“429 Providers”); calls household.get, search |
| 1081 | Logged out: home | button “Plans from BlueCross BlueShield” |  |  | click | dialog “Add your insurance” opens |
| 1082 | Logged out: home | button “Plans from UnitedHealthcare” |  |  | click | dialog “Add your insurance” opens |
| 1083 | Logged out: home | button “Plans from Aetna” |  |  | click | dialog “Add your insurance” opens |
| 1084 | Logged out: home | button “Plans from Cigna” |  |  | click | dialog “Add your insurance” opens |
| 1085 | Logged out: home | button “Plans from Medicare” |  |  | click | dialog “Add your insurance” opens |
| 1086 | Logged out: home | button “See all (33)” |  |  | click | dialog “Add your insurance” opens |
| 1087 | Logged out: home | button “Choose your insurance” |  |  | click | dialog “Add your insurance” opens |
| 1088 | Logged out: home | button “Earlier cards” |  | 1 of 2 | none (disabled) | disabled |
| 1089 | Logged out: home | button “More cards” |  | 1 of 2 | click | page updates in place |
| 1090 | Logged out: home | button “Earlier cards” |  | 2 of 2 | none (disabled) | disabled |
| 1091 | Logged out: home | button “More cards” |  | 2 of 2 | click | page updates in place |
| 1092 | Logged out: home | button “QR code for the phone app” |  |  | click | dialog “The QR code is not available here” opens |
| 1093 | Logged out: home | button “Get it from the App Store” |  |  | click | dialog “The phone app is not available here” opens |
| 1094 | Logged out: home | button “Get it from Google Play” |  |  | click | dialog “The phone app is not available here” opens |
| 1095 | Logged out: home | button “an AI phone assistant” |  |  | click | dialog “The AI phone assistant is not available here” opens |
| 1096 | Logged out: home | button “Partner with Visitwise” |  |  | click | dialog “Health system partnerships are not available here” opens |
| 1097 | Logged out: home | button “New York City” |  | 1 of 10, sampled | click | menu opens; calls locations.get |
| 1098 | Logged out: home | button “Philadelphia” |  | 6 of 10, sampled | click | menu opens; calls locations.get |
| 1099 | Logged out: home | button “San Jose” |  | 10 of 10, sampled | click | menu opens; calls locations.get |
| 1100 | Logged out: home | button “Medical” |  |  | click | menu opens |
| 1101 | Logged out: home | button “Dental” |  |  | click | menu opens |
| 1102 | Logged out: home | button “Mental health” |  |  | click | menu opens |
| 1103 | Logged out: home | button “Vision” |  |  | click | menu opens |
| 1104 | Logged out: home | textbox “Condition, procedure or doctor name” |  |  | type “None so far” | value set |
| 1105 | Logged out: home | textbox “City, state or ZIP” |  |  | type “90064” | value set |
| 1106 | Logged out: log in | link “Sign up” |  |  | click | opens /signup (“Create your account”); calls household.get |
| 1107 | Logged out: log in | link “Forgot your password?” |  |  | click | opens /password (“Forgot your password?”); calls household.get, account.get |
| 1108 | Logged out: log in | link “Sign up” |  |  | click | opens /signup (“Create your account”); calls household.get |
| 1109 | Logged out: log in | button “Log in” |  |  | click | menu opens |
| 1110 | Logged out: log in | menuitem “Patients” | Log in | 1 of 2 | click | menu closes; calls household.get |
| 1111 | Logged out: log in | menuitem “Doctors and practices” | Log in | 2 of 2 | click | dialog “Practice accounts are not available here” opens; menu closes |
| 1112 | Logged out: log in | button “Show” |  |  | click | page updates in place |
| 1113 | Logged out: log in | button “Log in” |  |  | click | shows “Enter your email address.” |
| 1114 | Logged out: log in | button “Practice log in” |  |  | click | dialog “Practice accounts are not available here” opens |
| 1115 | Logged out: log in | link “Log in as a patient” | Practice log in |  | click | dialog closes; calls household.get |
| 1116 | Logged out: log in | button “Close” | Practice log in |  | click | dialog closes |
| 1117 | Logged out: log in | button “OK” | Practice log in |  | click | dialog closes |
| 1118 | Logged out: log in | textbox “Email” |  |  | type “None so far” | value set |
| 1119 | Logged out: log in | textbox “Password” |  |  | type “None so far” | value set |
| 1120 | Logged out: an account page | link “Sign up” |  |  | click | opens /signup (“Create your account”); calls household.get |
| 1121 | Logged out: an account page | link “Log in” |  |  | click | opens /login (“Log in to Visitwise”); calls household.get |
| 1122 | Logged out: an account page | link “Sign up” |  |  | click | opens /signup (“Create your account”); calls household.get |
| 1123 | Logged out: an account page | button “Log in” |  |  | click | menu opens |
| 1124 | Logged out: an account page | menuitem “Patients” | Log in | 1 of 2 | click | opens /login (“Log in to Visitwise”); menu closes; calls household.get |
| 1125 | Logged out: an account page | menuitem “Doctors and practices” | Log in | 2 of 2 | click | dialog “Practice accounts are not available here” opens; menu closes |
| 1126 | Home (phone, 390 px): header and footer | button “Open the menu” |  |  | click | dialog “Menu” opens |
| 1127 | Home (phone, 390 px): header and footer | link “Visitwise home” | Open the menu |  | click | dialog closes; calls household.get, search, appointments.list, hospitals.list |
| 1128 | Home (phone, 390 px): header and footer | link “Your appointments” | Open the menu |  | click | opens /appointments (“Appointments”); dialog closes; calls household.get, appointments.list |
| 1129 | Home (phone, 390 px): header and footer | link “Appointments” | Open the menu | 1 of 33, sampled | click | opens /appointments (“Appointments”); dialog closes; calls household.get, appointments.list |
| 1130 | Home (phone, 390 px): header and footer | link “Browse procedures” | Open the menu | 17 of 33, sampled | click | opens /procedures (“Browse procedures”); dialog closes; calls household.get, visit_reasons.list |
| 1131 | Home (phone, 390 px): header and footer | link “Top specialties” | Open the menu | 33 of 33, sampled | click | opens /specialties (“Browse care by specialty”); dialog closes; calls household.get |
| 1132 | Home (phone, 390 px): header and footer | button “Close menu” | Open the menu |  | click | dialog closes |
| 1133 | Home (phone, 390 px): header and footer | button “Log out” | Open the menu |  | click | dialog closes; calls session.sign_out, household.get, search, hospitals.list; shows “You are logged out.” |
| 1134 | Home (phone, 390 px): header and footer | button “Browse specialties” | Open the menu |  | click | page updates in place |
| 1135 | Home (phone, 390 px): header and footer | button “Try our AI phone assistant New” | Open the menu |  | click | dialog “The AI phone assistant is not available here” opens |
| 1136 | Home (phone, 390 px): header and footer | button “Become an EHR partner” | Open the menu |  | click | dialog “Record system connections are not available here” opens |
| 1137 | Home (phone, 390 px): header and footer | button “Access Visitwise for developers” | Open the menu |  | click | dialog “Developer access is not available here” opens |
| 1138 | Home (phone, 390 px): header and footer | button “Learn about Visitwise for health systems” | Open the menu |  | click | dialog “Health system partnerships are not available here” opens |
| 1139 | Results (phone, 390 px): header and footer | button “Open the menu” |  |  | click | dialog “Menu” opens |
| 1140 | Results (phone, 390 px): header and footer | link “Visitwise home” | Open the menu |  | click | opens / (“Find a doctor nearby who takes your plan”); dialog closes; calls household.get, search, appointments.list, hospitals.list |
| 1141 | Results (phone, 390 px): header and footer | link “Your appointments” | Open the menu |  | click | opens /appointments (“Appointments”); dialog closes; calls household.get, appointments.list |
| 1142 | Results (phone, 390 px): header and footer | link “Appointments” | Open the menu | 1 of 33, sampled | click | opens /appointments (“Appointments”); dialog closes; calls household.get, appointments.list |
| 1143 | Results (phone, 390 px): header and footer | link “Browse procedures” | Open the menu | 17 of 33, sampled | click | opens /procedures (“Browse procedures”); dialog closes; calls household.get, visit_reasons.list |
| 1144 | Results (phone, 390 px): header and footer | link “Top specialties” | Open the menu | 33 of 33, sampled | click | opens /specialties (“Browse care by specialty”); dialog closes; calls household.get |
| 1145 | Results (phone, 390 px): header and footer | button “Close menu” | Open the menu |  | click | dialog closes |
| 1146 | Results (phone, 390 px): header and footer | button “Log out” | Open the menu |  | click | opens / (“Find a doctor nearby who takes your plan”); dialog closes; calls session.sign_out, household.get, search, hospitals.list; shows “You are logged out.” |
| 1147 | Results (phone, 390 px): header and footer | button “Browse specialties” | Open the menu |  | click | page updates in place |
| 1148 | Results (phone, 390 px): header and footer | button “Try our AI phone assistant New” | Open the menu |  | click | dialog “The AI phone assistant is not available here” opens |
| 1149 | Results (phone, 390 px): header and footer | button “Become an EHR partner” | Open the menu |  | click | dialog “Record system connections are not available here” opens |
| 1150 | Results (phone, 390 px): header and footer | button “Access Visitwise for developers” | Open the menu |  | click | dialog “Developer access is not available here” opens |
| 1151 | Results (phone, 390 px): header and footer | button “Learn about Visitwise for health systems” | Open the menu |  | click | dialog “Health system partnerships are not available here” opens |

Paths: Home `/`; Home: header and footer `/`; Results `/search?specialty=pediatricians&zip=90034`; Results with a plan `/search?zip=90034&plan=aetna-ppo&patient=pat-001&page=2`; Results, no match `/search?specialty=pediatricians&zip=90034&q=zzzz-no-such-name`; Results in New York `/search?specialty=dentists&metro=nyc`; Which place `/search?city=Glendale`; Provider profile `/doctor/prv-z340286?back=specialty%3Dpediatricians%26zip%3D90034`; Specialties `/specialties`; Specialty `/specialties/pediatricians`; Doctors `/doctors`; Practices `/practices`; Practice `/practices/prac-la-1578970380`; Hospitals `/hospitals`; Hospital `/hospitals/hosp-adventist-health-simi-valley`; Insurance carriers `/insurance`; Insurance carrier `/insurance/aetna`; Locations `/locations`; Location `/locations/la`; Conditions `/conditions`; Condition `/conditions/abdominal-pain`; Booking `/book/hold-0001?reason=back-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21`; Appointments, upcoming `/appointments`; Appointments, past `/appointments?tab=past`; Appointment `/appointments/appt-0073`; Reschedule `/appointments/appt-0073/reschedule`; Cancel `/appointments/appt-0073/cancel`; Review `/appointments/appt-0072/review`; Care team `/care-team`; Messages `/messages`; Insurance cards `/account/insurance`; Family `/account/family`; Reviews `/account/reviews`; Fees `/account/fees`; Profile `/account/profile`; Settings `/account/settings`; How it works `/how-it-works`; Help `/help`; Help topic `/help/booking`; About `/about`; Privacy choices `/privacy-choices`; Password `/password`; Not found (clinician) `/doctor/prv-does-not-exist`; Not found (path) `/no-such-page`; Logged out: home `/`; Logged out: log in `/login`; Logged out: an account page `/appointments`; Home (phone, 390 px): header and footer `/`; Results (phone, 390 px): header and footer `/search?specialty=pediatricians&zip=90034`.

## Accessibility

Per page: the number of visible h1 elements; controls without an accessible name in the accessibility tree (as Playwright computes it with `ariaSnapshot`); the first tab stops from the top of the page, each of which must show a focus indicator while focused with the keyboard (an outline or a box shadow on the control, or else a visible change on it or its close wrapper between focused and not focused, compared on screenshots with the caret hidden); the document language and title.

| Page | Path | h1 | Controls without a name | Tab stops checked | Without a focus indicator | lang | Title |
|---|---|---|---|---|---|---|---|
| Home | `/` | 1 | none | 30 | none | en | Find a doctor and book online · Visitwise |
| Results | `/search?specialty=pediatricians&zip=90034` | 1 | none | 30 | none | en | Pediatricians near Los Angeles, CA 90034 · Visitwise |
| Provider profile | `/doctor/prv-1043359284` | 1 | none | 30 | none | en | Dr. Caroline Shim, MD · Pediatrician · Visitwise |
| Specialties | `/specialties` | 1 | none | 30 | none | en | Specialties · Visitwise |
| Specialty | `/specialties/pediatricians` | 1 | none | 30 | none | en | Pediatricians in Los Angeles, CA · Visitwise |
| Doctors | `/doctors` | 1 | none | 30 | none | en | Doctors in Los Angeles, CA · Visitwise |
| Practices | `/practices` | 1 | none | 30 | none | en | Practices in Los Angeles, CA · Visitwise |
| Insurance carriers | `/insurance` | 1 | none | 30 | none | en | Insurance carriers · Visitwise |
| Location | `/locations/la` | 1 | none | 30 | none | en | Doctors in Los Angeles, CA · Visitwise |
| Conditions | `/conditions` | 1 | none | 30 | none | en | Conditions · Visitwise |
| Booking | `/book/hold-0001?reason=back-pain&patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-1043446982%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26reason%3Dback-pain%26loc%3Dloc-la-0d082f5f5b%26day%3D2026-12-21` | 1 | none | 30 | none | en | Book with Dr. Reekesh Patel, MD · Visitwise |
| Appointments | `/appointments` | 1 | none | 30 | none | en | Upcoming visits · Visitwise |
| Appointment | `/appointments/appt-0073` | 1 | none | 30 | none | en | Follow-up visit with Dr. Daniel J Lee, DO · Visitwise |
| Reschedule | `/appointments/appt-0073/reschedule` | 1 | none | 30 | none | en | Reschedule · Visitwise |
| Cancel | `/appointments/appt-0073/cancel` | 1 | none | 30 | none | en | Cancel your visit · Visitwise |
| Review | `/appointments/appt-0072/review` | 1 | none | 30 | none | en | Review your visit · Visitwise |
| Care team | `/care-team` | 1 | none | 30 | none | en | Your care team · Visitwise |
| Messages | `/messages` | 1 | none | 30 | none | en | Your messages · Visitwise |
| Insurance cards | `/account/insurance` | 1 | none | 30 | none | en | Your insurance · Visitwise |
| Family | `/account/family` | 1 | none | 30 | none | en | Your family · Visitwise |
| Reviews | `/account/reviews` | 1 | none | 30 | none | en | Your reviews · Visitwise |
| Fees | `/account/fees` | 1 | none | 30 | none | en | Fees · Visitwise |
| Profile | `/account/profile` | 1 | none | 30 | none | en | Your profile · Visitwise |
| Settings | `/account/settings` | 1 | none | 30 | none | en | Settings · Visitwise |
| Password | `/password` | 1 | none | 30 | none | en | Password · Visitwise |
| How it works | `/how-it-works` | 1 | none | 30 | none | en | How Visitwise works · Visitwise |
| Help | `/help` | 1 | none | 30 | none | en | Help center · Visitwise |
| About | `/about` | 1 | none | 30 | none | en | About Visitwise · Visitwise |
| Not found | `/doctor/prv-does-not-exist` | 1 | none | 30 | none | en | We couldn’t find that clinician · Visitwise |

### A booking with the keyboard only

Profile → day cell → time (holds it) → booking page → intake answers → Book this visit, using Tab, Enter, Space, the arrow keys and typing only; no mouse.

| Step | Tab presses |
|---|---|
| Tab to the day cell “Tue Dec 22: 17 open times” | 19 |
| Tab to the time 10:00 AM, Enter (holds it) | 4 |
| Tab to “In a sentence or two, what should this visit cover?”, type an answer, Tab on | 6 |
| Tab to “Preferred pharmacy (name and cross streets)”, type an answer, Tab on | 0 (the previous Tab had already moved focus there) |
| Tab to “Where is the problem?”, ArrowDown chooses an answer | 0 (the previous Tab had already moved focus there) |
| Tab to Book this visit, Enter | 2 |

Result: appointments.get appt-0078: booked on slot:prv-1467464156:loc-la-1f0ccaff16:in_person:20261222T1000.

| After | Focus |
|---|---|
| pick a day (Enter) | button “Tue Dec 22: 17 open times” |
| answer “In a sentence or two, what should this visit cover?” | textarea “Preferred pharmacy (name and cross streets)” |
| answer “Preferred pharmacy (name and cross streets)” | select “Where is the problem?” |
| answer “Where is the problem?” | select “Where is the problem?” |

### Map pins in reading order

Results for pediatricians near the home ZIP: the order of the pin buttons in the map, as assistive technology and Tab meet them, before and after the pointer rests on result row 3 and leaves.

| When | Pin order |
|---|---|
| Page loaded | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 |
| After pointing at row 3 | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 |

**Accessibility failures: 0.**

## Forbidden requests

The direct requests the browser may not make (`env.*` through `/api/call`, a write without the CSRF header, a call with no session) and their 403/401 replies are in [denials.json](denials.json) (written by the last test of the suite).
