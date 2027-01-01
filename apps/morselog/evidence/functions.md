# Every function of Cronometer's web app, and where it is in Morselog

The review of 2026-12-31 asks for all functions, and for a reason in the row of each one that cannot be built. The list rests on
the eight pages saved from the author's own browser session (Basic account, 2026-12-18). Each saved page also holds panels that
were not on screen when it was saved (the Dashboard, the account menu, dialogs), so it shows more than its picture. *Capture*
names the page; *(hidden)* means the panel was not on screen; "not captured" means that no saved page shows it. Pages without a
capture stand at the end. They were not compared with Cronometer on screen, because its terms do not allow its site to be used for
developing or testing AI.

*Built*: it works, and the App stores or computes the result. *Entry point*: it can be clicked and says plainly that it is not
available here. *Other way*: the same result by another control, named in the row. *Left out*: not there.

One row can hold several controls.

| Status | Rows |
| :--- | ---: |
| Built | 103 |
| Other way | 4 |
| Entry point | 19 |
| Left out | 1 |
| **All** | **127** |

## Frame: menu, top strip, foot of the menu

| Page | Control | Ours | Status | Reason or note | Capture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Menu | Dashboard, Diary, Trends, Foods, More, Plans, Support, About with their sub-entries, an icon before each main entry | The same names in the same order with icons of our own; ours adds Data Sources under About | Built | The data licenses need a page | diary.mhtml |
| Menu | Fold and open the menu | The three lines at its top | Built | | diary.mhtml |
| Menu | App Store and Google Play badges | Two badges that open an answer | Entry point | There is no phone app; the pages fit a phone | diary.mhtml |
| Menu | X, Facebook, Instagram, YouTube | Four round buttons that open an answer | Entry point | The App runs without the internet and has no such accounts | diary.mhtml |
| Menu | Cookie settings (round logo) | The same button; says which cookie there is | Entry point | One sign-in cookie, nothing to switch off | diary.mhtml |
| Menu → About | Privacy, Terms of Service, About Us | Pages of our own | Built | | diary.mhtml |
| Menu → About | Blog, Forums, Support | Pages that say what is missing and where the help is | Entry point | Outside sites of the company | diary.mhtml |
| Top strip | News (megaphone) | A panel with what is new | Built | Its content in Cronometer is not in the captures | diary.mhtml |
| Top strip | Account menu: current account, plan, Gold, Pro, LEARN MORE | The same menu | Built | | diary.mhtml *(hidden)* |
| Account menu | LOG OUT, then log in again | The same button; a log-in page; the page asked for opens after it | Built | Page state: the page names the address, any 8 characters are a password, a password is not sent or stored, and the records are not locked | diary.mhtml *(hidden)* |
| Log-in page | Sign up | The form, its checks, then an answer | Entry point | This copy holds one account | not captured |
| Log-in page | Forgot password | The form, then an answer | Entry point | No e-mail can leave the App | not captured |
| Page | Adverts and "About these ads" | None | Left out | Advertising has no use here | diary.mhtml |

## Diary

| Page | Control | Ours | Status | Reason or note | Capture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Date card | Previous and next day, the date | The same | Built | | diary.mhtml |
| Date card | Check mark: complete the day, open it again | The same mark and the word "Completed" | Built | The "Day status" card is gone | diary.mhtml |
| Date card | Calendar with month and year arrows; today; completed days; fasting days | The same; days with food carry a dot too | Built | | diary.mhtml *(hidden)* |
| Calendar | Menstrual phases (follicular, luteal) in color | The same, with the period itself | Built | Off until turned on in Display Settings | diary.mhtml *(hidden)* |
| Side column | Daily target editor for one day (Gold) | "Targets for this day": a template, the usual targets on a day that has a template by the weekly schedule, or back to the schedule | Built | Open to every account | diary.mhtml |
| Side column | Cycle day and phase | The same card, and a dialog to record periods | Built | | diary.mhtml *(hidden)* |
| Side column | Water: glasses to fill and empty, sizes, ADD CUSTOM, WATER SETTINGS, note, goal | The same | Built | | diary.mhtml |
| Function bar | FOOD, EXERCISE, BIOMETRIC, NOTE, FAST | The same five | Built | | diary.mhtml |
| Function bar | ⋯ menu | Copy this day, note, complete | Built | Its entries in Cronometer are not in the captures | diary.mhtml |
| Function bar | Fold all groups | The same arrow | Built | | diary.mhtml |
| Groups | Fold a group; add food to a group; group totals | The same | Built | | diary.mhtml |
| Groups | Save a group as a meal, copy a group | Two buttons in the group's head | Built | Where Cronometer has them is not in the captures | |
| Groups | Rename groups | Display Settings → Diary Groups | Built | | targets.mhtml *(hidden)* |
| Rows | Open an entry: amount, unit, group, date, time, delete, history | The same dialog; REPEAT too | Built | Versions of a food are kept with the entry | diary.mhtml |
| Banner | Repeating items due: LOG ITEMS, dismiss | The same | Built | | diary.mhtml |
| Energy | Consumed, expenditure, remaining rings; switch to numbers; target bars; consumed or remaining | The same | Built | | diary.mhtml |
| Energy | Third ring: remaining or balance | Display Settings and Targets | Built | | targets.mhtml |
| Nutrients | Nutrition Scores: all targets, and scores by area (Gold) | The same rings; the areas are open | Built | The Gold card beside them is about scores and says which ones stand here | diary.mhtml |
| Nutrients | Key nutrients as rings, up to eight | The same; chosen in Display Settings | Built | | diary.mhtml |
| Nutrients | Tables: general, carbohydrates, lipids, protein, vitamins, minerals | The same, 94 nutrients | Built | | diary.mhtml |
| Nutrients | Nutrient balances (seven bars) | The same seven | Built | Few open sources report oxalate, so that bar often says so | diary.mhtml |
| Nutrients | Suggest food, edit targets | Two links in the card's head | Built | | diary.mhtml |
| Page | Gold cards with UPGRADE | On the diary, the recipes and Sharing; UPGRADE opens Plans | Built | A card stands only beside something the account cannot do; paying is an entry point | diary.mhtml |

## Add Food, Add Exercise, Add Biometric, Note, New Fast

| Page | Control | Ours | Status | Reason or note | Capture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Add Food | Search box, SEARCH, results with their source | The same | Built | | add-food.mhtml |
| Add Food | Tabs: All, Favorites, Common Foods, Beverages, Supplements, Brands, Restaurants, Custom | The same names, and tabs for Meals and Recipes | Built | | add-food.mhtml |
| Add Food → Custom | All, Foods, Recipes, Meals | Three tabs: Custom, Recipes, Meals | Other way | | add-food.mhtml *(hidden)* |
| Add Food | Filter by category | "Any category" | Built | | add-food.mhtml *(hidden)* |
| Add Food | Filter by database (NCCDB, USDA, CNF, NUTTAB and others) | The tabs separate common, branded and restaurant foods | Other way | Only USDA and restaurants' own tables are open to use | add-food.mhtml *(hidden)* |
| Add Food | Filter by language | "Language: English" with an answer | Entry point | The sources are in English only | add-food.mhtml *(hidden)* |
| Add Food | Filter by a nutrient and an amount | "Nutrient filter" | Built | Ours in addition | |
| Add Food | Star a food | The same | Built | | add-food.mhtml |
| Add Food | Amount, serving size, diary group | The same, with a live preview | Built | A food whose restaurant gives no weight is counted in servings | add-food.mhtml |
| Add Food | Time of day (Gold) | "Time eaten", optional | Built | Open to every account | add-food.mhtml *(hidden)* |
| Add Food | The food's details: label, all nutrients, source, the source's own name | The same; the full page is Search Foods | Built | | add-food.mhtml |
| Add Food | Show score details | The same switch: each nutrient score now and with this amount added | Built | What theirs shows is not captured | add-food.mhtml *(hidden)* |
| Add Exercise | Pick an activity, minutes, energy burned; one's own | 1,111 activities of the 2024 Compendium, and custom ones | Built | Cronometer's own list may not be collected | diary.mhtml *(hidden)* |
| Add Biometric | MOST RECENT, BROWSE ALL, search, categories Body, Cardio, Labs, Mental | The same | Built | 41 measures; the full list of theirs is not captured | biometrics.mhtml |
| Add Biometric | Value, unit, date and time | The same; a weight far from the last one is asked about before it is saved | Built | | biometrics.mhtml |
| Add Biometric | ADD CUSTOM BIOMETRIC, delete it (Gold) | The same; "delete" archives it, so old readings keep their name | Built | | biometrics.mhtml *(hidden)* |
| Add Biometric | Bristol stool scale | "Bristol Stool Type", 1 to 7 | Built | The picture guide is a line of words | biometrics.mhtml *(hidden)* |
| Add Biometric | Diary group of a reading | The same choice; the reading then stands under that meal | Built | | biometrics.mhtml *(hidden)* |
| Note | Text of the day | The same | Built | | diary.mhtml |
| New Fast | Length or one's own, start, note; running fast; end | The same | Built | The lengths they offer are not captured | diary.mhtml *(hidden)* |

## Dashboard

| Page | Control | Ours | Status | Reason or note | Capture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Dashboard | Quick add: food, exercise, biometric, note, fast | "Add to Today" | Built | | diary.mhtml *(hidden)* |
| Dashboard | Energy history: consumed, burned, net, combined; 7 days to 8 weeks; as a table | The same | Built | | diary.mhtml *(hidden)* |
| Dashboard | Fasting card with New Fast and statistics | The same | Built | | diary.mhtml *(hidden)* |
| Dashboard | Streaks and all-time counts | The same | Built | | diary.mhtml *(hidden)* |
| Dashboard | Weight goal: Log Weight, Check-In | The same two; the check-in compares the pace of four weeks with the plan and offers a new energy target | Built | | diary.mhtml *(hidden)* |
| Dashboard | Weight change: period, goal line, zoom | The same | Built | | diary.mhtml *(hidden)* |
| Dashboard | Sleep | Hours slept, typed in as a biometric | Built | Sleep stages need a device | diary.mhtml *(hidden)* |
| Dashboard | Coach (Gold): review logging habits, recommend a meal, encouragement, daily summary, analyze goals | "Coach": the same five questions, answered from the diary | Built | Open to every account | diary.mhtml *(hidden)* |
| Coach | Free conversation, follow-up questions | The input line, with an answer | Entry point | Needs an online language service; the App runs offline and must give the same answer twice | diary.mhtml *(hidden)* |
| Dashboard | Connect a device | A link on the sleep card to Sync a Device | Entry point | Needs a real device and account | diary.mhtml *(hidden)* |
| Dashboard | Refer a friend, $5 off Gold | "Bring a Friend" → Referrals | Entry point | No money and no messages to outside people | diary.mhtml *(hidden)* |
| Dashboard | Fold, hide or order the cards | Fold | Built | Whether theirs can be ordered is not in the captures | |

## Foods

| Page | Control | Ours | Status | Reason or note | Capture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Custom Recipes | List, search, sort, CREATE RECIPE, IMPORT RECIPE | The same; tags narrow the list too; archived recipes have a list of their own and can be restored | Built | | recipes.mhtml |
| Custom Recipes | Sort by last change, A to Z, Z to A | The same | Built | | recipes.mhtml *(hidden)* |
| Import | A recipe's web address (Gold) | A field that says why, above the text box | Entry point | Needs the internet | recipes.mhtml |
| Import | Paste the text of a recipe | The same; each line is matched and can be changed | Built | | recipes.mhtml |
| Recipe editor | Name, star, revert, save | The same (CANCEL reverts) | Built | | recipe-editor.mhtml |
| Recipe editor | Add ingredients; amount, unit, energy, weight; order; remove | The same | Built | | recipe-editor.mhtml |
| Recipe editor | Serving based or weight based; serving name; servings | The same | Built | | recipe-editor.mhtml |
| Recipe editor | Advanced serving sizes | "More serving sizes" | Built | | recipe-editor.mhtml |
| Recipe editor | Cooked recipe weight | "Cooked weight" | Built | Values per 100 g, the water and the serving's weight follow it, in the editor as in the saved recipe; a weight below what cannot boil away is refused | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Notes | The same | Built | | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Tags | The same | Built | | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Category | A tag | Other way | | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Barcodes | "ADD A BARCODE" with an answer | Entry point | Read with a phone's camera; there is no phone app | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Translations | "ADD A TRANSLATION" with an answer | Entry point | English only | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Nutrition label in five styles (American 2016, American, Canadian, European, Australia/NZ) | The same five | Built | | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Embed the label as HTML | "COPY AS HTML" | Built | Without a link to a web site | recipe-editor.mhtml *(hidden)* |
| Recipe editor | Serving or full recipe; tables of all nutrients; energy by source | The same | Built | | recipe-editor.mhtml |
| Recipe editor | Add to diary | "Log this recipe" on the recipe's page | Built | | recipe-editor.mhtml |
| Custom Foods | List, search, sort, CREATE FOOD | The same; archived foods have a list of their own and can be restored | Built | | custom-foods.mhtml |
| Custom food | Name, category, serving, nutrients per serving, notes on what is missing | The same | Built | Impossible weights are refused | custom-foods.mhtml *(hidden)* |
| Custom food | Tags of a custom food | The same; the page can be narrowed to one tag | Built | | custom-foods.mhtml *(hidden)* |
| Custom food | Barcodes, translations of a custom food | "ADD A BARCODE" and "ADD A TRANSLATION", each with an answer | Entry point | The same reasons as for a recipe | custom-foods.mhtml *(hidden)* |
| Custom Meals | List, create, from the diary, log | The same; archived meals have a list of their own and can be restored | Built | Not captured | menu only |
| Repeat Items | List, weekdays, dates, log what is due | The same | Built | Not captured | menu only |
| Suggest Food | Foods that fill the day's gaps | The same | Built | Not captured | menu only |
| Ask the Oracle | Foods with most or least of a nutrient | The same | Built | Not captured | menu only |
| Search Foods | Search with the full details of a food | The same | Built | Not captured | menu only |

## Targets + Profile

| Page | Control | Ours | Status | Reason or note | Capture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Energy | Target and how it adds up | "SEE HOW IT ADDS UP" | Built | | targets.mhtml |
| Macros | Ratios, Fixed Targets, Keto Calculator | The same three tabs | Built | What their calculator asks for is not captured | targets.mhtml |
| Macros | Common splits to start from | "Start from a common split" | Built | | targets.mhtml |
| Macros | Net or total carbs; add exercise to the target; custom energy target | The same | Built | | targets.mhtml |
| Macros | What net carbs leave out: fiber, sugar alcohols, allulose, fructose | The same four, each on or off, under Advanced Settings | Built | Almost no food reports allulose | targets.mhtml *(hidden)* |
| Weight | Goal weight, weekly rate, timeline, progress | The same | Built | | targets.mhtml |
| Weight | Guided plan that adjusts itself (Gold, beta) | The weekly check-in | Built | Open to every account | targets.mhtml |
| Expenditure | BMR: formula or one's own; baseline activity; exercise; thermic effect of food | The same | Built | The baseline is the profile's activity level: one setting, five levels | targets.mhtml |
| Nutrients | Minimum and maximum of each nutrient; custom or default; shown or hidden | The same; who set a limit is kept, and a professional's limit needs a reason to loosen | Built | | targets.mhtml |
| Profile | Name, sex, birth date, height, weight, body fat, pregnant or breastfeeding | The same | Built | | targets.mhtml |
| Profile | Weight in kg, lb or stone | The same three | Built | In stone every other body measure stays metric | targets.mhtml *(hidden)* |
| Page | Share with a professional, find a professional, add a friend | Links to Sharing | Built | Finding one needs a directory; see Sharing | targets.mhtml *(hidden)* |

## Sharing and Plans

| Page | Control | Ours | Status | Reason or note | Capture |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Sharing | Share with a professional: invite, what they see, until when, end it | The same, with a preview of what they see and an invitation by Mail | Built | | sharing.mhtml |
| Sharing | + FIND A PROFESSIONAL | The same button; a list of the people the account knows | Other way | There is no public directory | sharing.mhtml |
| Sharing | Friends (Gold): + ADD A FRIEND | The same button with an answer, and a Gold card; a recipe is passed on as text | Entry point | One account lives in a run, so no second diary could answer | sharing.mhtml |
| Sharing | Connected apps (assistants) | "Your assistant" and what it may do | Built | | sharing.mhtml |
| Sharing | Take part in photo research | The same choice, stored | Built | No photo is ever sent | sharing.mhtml |
| Plans | Basic, Gold and Pro with their contents | Three cards and one comparison | Built | US prices and features of 2027-01-01 from the US App Store, US Google Play and two reviews: Basic is free, Gold $10.99 a month or $59.99 a year. No source gives the price of Pro, or the plan of Snapshots and of readings from a watch or a scale; the page leaves these out | diary.mhtml *(hidden)* |
| Plans | Get Gold, get Pro | Two buttons with an answer | Entry point | Nothing can be paid here | diary.mhtml *(hidden)* |

## Pages without a capture

Each exists and works. Their controls follow the menu's name, the hidden panels and common sense. Cronometer's own may differ: nobody compared them on screen.

| Page | Ours | Status | Capture |
| :--- | :--- | :--- | :--- |
| Trends → Charts | Energy, macros, net carbs, any nutrient, any biometric; 7 days to a year; as a table | Built | not captured |
| Trends → Nutrition Report | Averages against the targets, days under and over, scores, balances; completed days only or all | Built | not captured |
| Trends → Print Report | A sheet of the chosen parts, printed by the browser | Built | not captured |
| Trends → Snapshots | Two days or two periods side by side, with the change between them; it says why there are no photos | Built | not captured |
| More → Macro Scheduler | Templates for weekdays, and the next two weeks | Built | not captured |
| More → Fasting | The timer, lengths, statistics, past fasts | Built | not captured |
| More → Display Settings | Units, first day of the week, groups, key and shown nutrients, the cycle | Built | not captured |
| More → Sync a Device | The kinds of devices, each with an answer; readings can be typed in | Entry point | not captured |
| More → Referrals | How an invitation would work | Entry point | not captured |
| More → Your Account | Counts of the records, export of the data as CSV | Built | not captured |
| Your Account → change the e-mail address or the password | Two forms with their checks | Built | As with the log-in: the address stays in this browser, and a password is never sent or kept |
| Your Account → DELETE ACCOUNT | The button, with an answer | Entry point | This copy holds one account and its records, and has no other to open instead |
| Support | Questions and answers with a search; help marks lead to them | Built | not captured |

## What is still different, in one place

1. Plans shows no price for Pro and only what the captures say of it, because no source gives more (`gui/src/plans-data.js`).
2. Logging in and out is page state; it does not guard the records.
3. The Keto Calculator asks for a carbs limit, protein by lean mass and activity; theirs is not known. Nor are its full list of biometric types and its
   choices for fasting and macros, so ours may differ.
4. Sentences, icons, name and logo are ours, as agreed; the names of the menu, the cards and the tabs are the reference's.
