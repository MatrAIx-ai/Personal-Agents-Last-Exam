# Is the synthetic data realistic? The dataset beside published figures

Written by `node scripts/dataset-distribution.cjs` from the seed files of `datasets/evaluation/` (`--check` recomputes it). It covers all 32 households: 14,838 visits, 13,807 of them completed. All numbers of the dataset are counted from the seeds; they are in [`distribution.json`](distribution.json).

No dataset of a home-care agency's visits is public, so the comparison is with surveys and program reports. They differ in place, year and kind of client, as the source list says; where two sources are far apart, both are given.

![The dataset beside published figures](distribution.svg)

## Side by side

| | Dataset | Published | Source | Comment |
| --- | --- | --- | --- | --- |
| Hours per week | 17.8 on average per client (median 15.1, 4 to 49) | 15 (Addus clients); 28.9 (California, 125.1 a month in 2025–26); most clients of Community Care Systems 4 to 20 | [1] [2] | Between the two averages, with both light and heavy users. The first ten households alone had nobody above 21 hours; the new ones add the heavier users. |
| Length of a visit | 3.72 h on average per client (SD 1.65) | 5.36 h on weekdays (SD 2.78); 2 to 4 h a day at Community Care Systems | [3] [1] | Shorter than Virginia's, whose clients all qualify for a nursing facility, and at the upper end of the Illinois company's. The first ten households had regular visits of 2 to 4 hours; visits of 5, 6 and 8 hours were added. |
| Time of day | 78.5% start before noon, 17.2% from noon to 4 PM, 4.2% later | none found | – | No published distribution of start times was found for the United States. The values chosen: mornings most, since bathing, dressing and morning medication are the main tasks; evenings for the clients who have a second visit for supper or bed. |
| Clients with care on Saturdays | 46.9% | about 40% | [3] |  |
| Clients with care on Sundays | 28.1% | 30% | [3] |  |
| Clients with more than one visit a day | 9.4% | 13.1% (the aide came once a day for 86.9%) | [3] | Three of 32 households; the first ten had none. |
| Services: a caregiver helps with bathing | 81.3% | 82.7% (677 of 819); 94.9% of home health patients need such help | [3] [4] |  |
| Services: a caregiver helps with housework | 87.5% | 83.2% (681 of 819) | [3] |  |
| Services: a caregiver helps with meals | 90.6% | 76.7% (628 of 819); 32.7% of unpaid helpers prepare food on a day they help | [3] [5] |  |
| Visits cancelled by the client or family | 3.1% | 3.1% a week before the pandemic | [6] | Visits the agency cancels (1.86%) are nearly all on the office's holidays; no figure was found for them, and the value follows from the days the offices close. |
| Caregiver no-shows | 0.47% | no more than 0.5% of scheduled visits | [7] | A target, not a measured rate. The Ontario study gives 0.09% of authorized service as missed by the provider, a narrower definition. The first ten households have 0.71%; the new ones have fewer (0.34%), so that the whole stays under the limit. |
| Different caregivers in a year | 5.03 on average in 2026 (SD 1.57, 2 to 11) | 5.51 (SD 5.07, 1 to 25) | [3] | The average is close, the spread narrower: one household was written with many caregivers, and the most here is 11. |
| Main caregiver there for six months or less | 28.1% | 32% | [3] | Main caregiver: the most visits in the last eight weeks. Several of the new households change theirs in the second half of 2026. |
| New caregivers in a month | median 0; 91% of the month's caregivers had come in the three months before | median 0 for clients with up to five hours a week; one or more were more likely with more hours; above 81% at every level of care | [8] |  |
| Clients who are women | 65.6% | 65.8% (Ontario); 76.1% (Virginia) | [6] [3] |  |
| Age of the clients | 78.1 on average (36 to 94); 12.5% under 65 | 76.9 on average (Ontario); 67.0, with 36.1% under 65 (Virginia) | [6] [3] |  |
| Hourly rate of an agency | $35 (median of 10 agencies, $29 to $42) | $35 (national median, 2025) | [9] |  |

## Sources

1. [PHI, Can Home Care Companies Manage Overtime Hours?, 2012 (Addus HealthCare; Community Care Systems, Illinois)](https://www.phinational.org/wp-content/uploads/legacy/clearinghouse/overtime-casestudies-20120209.pdf). Two home-care companies; about 95% of the Illinois one's clients are in the state's program for people of 60 and over with low incomes.
2. [California Legislative Analyst's Office, The 2026-27 Budget: In-Home Supportive Services](https://sbud.senate.ca.gov/system/files/2026-05/lao-ihss-analysis-the-2026-27-budget-in-home-supportive-services.pdf). State Medicaid program; in most cases the recipient hires the caregiver, often a relative, and not an agency.
3. [Glass et al., "Medicaid Waiver Personal Care Services: Results of a Statewide Survey", Health Care Financing Review 30(2), 2008–09 (Virginia, 819 clients, 2003)](https://www.cms.gov/files/document/hcfr-30-02-053pdf). Medicaid clients who qualify for a nursing facility, so heavier care than an agency's average client; a third are under 65.
4. [CDC, National Center for Health Statistics, National Health Statistics Reports 208, 2024 (data of 2020)](https://cdc.gov/nchs/data/nhsr/nhsr208.pdf). Patients of Medicare home health agencies, after an illness or a hospital stay.
5. [Bureau of Labor Statistics, Unpaid Eldercare in the United States, 2023–24, table 7](https://www.bls.gov/news.release/elcare.t07.htm). What unpaid family helpers do on a day they help, not paid caregivers.
6. [King et al., Health Services Insights, 2023 (an agency in the Toronto area, 14,735 clients; the share is for the weeks before the pandemic)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10644723/). Canada, publicly funded personal support; visits are short.
7. [PA Health & Wellness (Pennsylvania Medicaid plan), Electronic Visit Verification](https://www.pahealthwellness.com/providers/resources/electronic-visit-verification--evv-.html). A target the plan sets its agencies, not a measured rate.
8. [McKay et al., "Who's Coming Through the Door? Quantifying Care Continuity of Personal Support Services in Home Care", Healthcare Policy 21(4), 2026 (an agency in the Toronto area, 9,003 clients, 1.1 million visits, July 2023 to June 2024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC13602456/). Canada; 4.8 hours of care a week on average.
9. [CareScout, 2025 Cost of Care Survey](https://investor.genworth.com/news-events/press-releases/detail/1054/carescout-releases-2025-cost-of-care-survey-results). National median hourly rate of a non-medical caregiver.

The shares for bathing, housework and meals are computed from the counts of the survey's first table: clients whose aide helps with the task, of all 819.

## What was changed to come closer

The first ten households had regular visits of 2 to 4 hours, nobody above 21 hours a week, no client with two visits on more than a quarter of the days, half of the clients women, nobody under 75 and 0.71% no-shows. The 22 households added for PR #224 (2027-01-01) were written to fill these gaps: long days (up to 8 hours, seven days a week), one-visit weeks, second visits in the afternoon and evening, clients from 36 to 94, a lower no-show rate, more frequent changes of the main caregiver, and one household that meets many caregivers. The first ten are unchanged.

## What still differs

- The number of caregivers a client meets varies less than in Virginia: nobody here has more than 11 in a year.
- No client here has left the agency: every household is still with its agency at the clock, as the App opens one current account. Real agencies also have former clients.
- Requests, substitute offers, disputes and messages have no published rate that was found. Their frequency follows the reviewer's targets on PR #224 (2026-12-23: 5 to 10 requests a year, a note on about a third of the visits) and otherwise the author's choice, so that every status occurs.

## Per household

| Household | Agency | Client's age | Visits a week | Hours a week | Hours a visit | Caregivers in 2026 | Services |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| okafor | Hollowbrook Home Companions | 87 | 5.3 | 15.6 | 2.97 | 7 | Companionship, Personal Care, Homemaking, Medication Reminders |
| brandt | Hollowbrook Home Companions | 90 | 4.7 | 15.1 | 3.24 | 6 | Companionship, Homemaking, Personal Care, Medication Reminders |
| quintero | Thistlewick Home Aides | 79 | 5.2 | 17.8 | 3.41 | 7 | Personal Care, Respite Care, Medication Reminders, Homemaking |
| nakagawa | Hollowbrook Home Companions | 92 | 6.7 | 13.5 | 2.01 | 6 | Medication Reminders, Homemaking, Personal Care |
| delgado | Hollowbrook Home Companions | 75 | 2.4 | 6.7 | 2.78 | 4 | Personal Care, Companionship |
| whitfield | Thistlewick Home Aides | 84 | 3.8 | 10.4 | 2.73 | 5 | Homemaking, Personal Care, Medication Reminders |
| abernathy | Thistlewick Home Aides | 89 | 6.7 | 20.3 | 3.02 | 5 | Personal Care, Respite Care, Medication Reminders |
| petrosyan | Bramblecote Care at Home | 86 | 5 | 13.8 | 2.75 | 5 | Memory Care, Companionship, Homemaking, Personal Care |
| mwangi | Bramblecote Care at Home | 82 | 2.2 | 5.6 | 2.57 | 4 | Homemaking, Companionship |
| kowalski | Bramblecote Care at Home | 88 | 3.8 | 10.4 | 2.74 | 5 | Personal Care, Companionship, Homemaking, Memory Care |
| tran | Saltgrass Coast Caregivers | 77 | 4.7 | 18.8 | 3.99 | 5 | Personal Care, Homemaking, Companionship, Errands and Transportation |
| hollis | Tidewater Row Home Care | 92 | 3 | 8.8 | 2.98 | 5 | Personal Care, Companionship, Mobility Assistance, Respite Care, Homemaking |
| castillo | Copperleaf In-Home Services | 69 | 4.5 | 22.2 | 4.98 | 3 | Respite Care, Errands and Transportation, Memory Care |
| bergstrom | Ridgemont Family and Veterans Care | 83 | 3.3 | 13.1 | 3.98 | 5 | Personal Care, Companionship, Errands and Transportation |
| washington | Fennimore Street Home Support | 79 | 7.6 | 15.1 | 2 | 6 | Personal Care, Meal Preparation, Mobility Assistance |
| patel | Tidewater Row Home Care | 73 | 6.2 | 49 | 7.95 | 6 | Mobility Assistance, Personal Care, Respite Care, Homemaking |
| mcallister | Lantern Hill Community Care | 54 | 4.8 | 14.2 | 2.96 | 3 | Personal Care, Meal Preparation, Homemaking |
| silva | Saltgrass Coast Caregivers | 86 | 1.9 | 7.6 | 3.94 | 4 | Homemaking, Medication Reminders, Personal Care, Companionship, Errands and Transportation |
| goldberg | Fennimore Street Home Support | 88 | 13.4 | 26.8 | 2 | 11 | Memory Care, Errands and Transportation |
| yazzie | Copperleaf In-Home Services | 81 | 4.7 | 9.4 | 2.01 | 3 | Homemaking, Personal Care, Respite Care, Errands and Transportation |
| oconnor | Lantern Hill Community Care | 76 | 1 | 4 | 3.94 | 2 | Homemaking |
| haddad | Lantern Hill Community Care | 84 | 6.6 | 19.9 | 2.99 | 4 | Personal Care, Medication Reminders, Homemaking, Meal Preparation |
| kim | Juniper and Vale Home Help | 83 | 6.4 | 38.2 | 5.94 | 6 | Personal Care, Mobility Assistance, Respite Care, Companionship, Meal Preparation |
| russo | Tidewater Row Home Care | 90 | 2.8 | 22.6 | 7.97 | 5 | Personal Care, Companionship, Homemaking |
| jackson | Fennimore Street Home Support | 38 | 9.2 | 27.4 | 2.98 | 6 | Mobility Assistance, Personal Care, Meal Preparation, Errands and Transportation |
| fischer | Ridgemont Family and Veterans Care | 70 | 4 | 15.7 | 3.98 | 5 | Homemaking, Medication Reminders, Personal Care, Companionship |
| delacruz | Juniper and Vale Home Help | 78 | 4.7 | 28.2 | 5.95 | 5 | Personal Care, Meal Preparation, Companionship, Respite Care |
| novak | Ridgemont Family and Veterans Care | 87 | 6.6 | 13.3 | 2.01 | 4 | Medication Reminders, Personal Care, Companionship |
| laurent | Fennimore Street Home Support | 47 | 4.7 | 34.9 | 7.38 | 4 | Memory Care, Personal Care, Errands and Transportation |
| sandoval | Copperleaf In-Home Services | 82 | 6.6 | 33 | 4.97 | 6 | Memory Care, Personal Care, Errands and Transportation, Homemaking |
| whitaker | Saltgrass Coast Caregivers | 94 | 1.9 | 5.7 | 3.01 | 4 | Errands and Transportation, Companionship |
| olsen | Saltgrass Coast Caregivers | 36 | 3.8 | 11.5 | 3 | 5 | Errands and Transportation, Companionship |
