# Control sweep

Every kind of control on every page, and in every dialog a page opens, clicked once in Chromium at three widths. A control that repeats down a list is clicked once. The delivered data is restored after each change.

A control passes when something follows (another address, a dialog, a changed page, a call, a file) and nothing breaks: no console error, no failed page, no stray text, no sideways scroll. Links to other sites are listed and not opened. Written by `tools/sweep-report.cjs` from the output of `tests/browser/sweep.test.cjs`.

| Width | Pages | Controls | Problems |
| ---: | ---: | ---: | ---: |
| 1920 px | 40 | 1407 | 0 |
| 1280 px | 40 | 1407 | 0 |
| 390 px | 40 | 1408 | 0 |

## `/about/blog`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | DATA SOURCES | goes to /about/sources |
| page | HELP TOPICS | goes to /support |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/about/forums`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | HELP TOPICS | goes to /support |
| page | SHARING | goes to /more/sharing |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/about/morselog`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | DATA SOURCES | goes to /about/sources |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/about/privacy`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | OPEN SHARING | goes to /more/sharing |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/about/sources`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/about/support`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | OPEN SUPPORT | goes to /support |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/about/terms`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/dashboard`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | Morselog dashboard | changes the page (1920, 1280 px) |
| page | Fold the menu | changes the page (1920, 1280 px) |
| page | Dashboard | already chosen (1920, 1280 px) |
| page | Diary | goes to /diary/2026-11-18 (1920, 1280 px) |
| page | Trends | changes the page (1920, 1280 px) |
| page | Foods | changes the page (1920, 1280 px) |
| page | More | changes the page (1920, 1280 px) |
| page | Plans | goes to /plans (1920, 1280 px) |
| page | Support | goes to /support (1920, 1280 px) |
| page | About | changes the page (1920, 1280 px) |
| page | For iPhone, on the App Store | opens “Morselog for iPhone” (1920, 1280 px) |
| dialog of “For iPhone, on the App Store” | Close | closes the dialog (1920, 1280 px) |
| dialog of “For iPhone, on the App Store” | OK | closes the dialog (1920, 1280 px) |
| page | For Android, on Google Play | opens “Morselog for Android” (1920, 1280 px) |
| dialog of “For Android, on Google Play” | Close | closes the dialog (1920, 1280 px) |
| dialog of “For Android, on Google Play” | OK | closes the dialog (1920, 1280 px) |
| page | Morselog on X | opens “Morselog on X” (1920, 1280 px) |
| dialog of “Morselog on X” | Close | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on X” | OPEN SUPPORT | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on X” | OK | closes the dialog (1920, 1280 px) |
| page | Morselog on Facebook | opens “Morselog on Facebook” (1920, 1280 px) |
| dialog of “Morselog on Facebook” | Close | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on Facebook” | OPEN SUPPORT | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on Facebook” | OK | closes the dialog (1920, 1280 px) |
| page | Morselog on Instagram | opens “Morselog on Instagram” (1920, 1280 px) |
| dialog of “Morselog on Instagram” | Close | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on Instagram” | OPEN SUPPORT | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on Instagram” | OK | closes the dialog (1920, 1280 px) |
| page | Morselog on YouTube | opens “Morselog on YouTube” (1920, 1280 px) |
| dialog of “Morselog on YouTube” | Close | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on YouTube” | OPEN SUPPORT | closes the dialog (1920, 1280 px) |
| dialog of “Morselog on YouTube” | OK | closes the dialog (1920, 1280 px) |
| page | Cookies | opens “Cookies” (1920, 1280 px) |
| dialog of “Cookies” | Close | closes the dialog (1920, 1280 px) |
| dialog of “Cookies” | READ PRIVACY | closes the dialog (1920, 1280 px) |
| dialog of “Cookies” | OK | closes the dialog (1920, 1280 px) |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: the Dashboard | goes to /support?topic=dashboard |
| page | FOOD | opens “Add Food to Diary” |
| dialog of “FOOD” | Close | closes the dialog |
| dialog of “FOOD” | SEARCH | changes the page |
| dialog of “FOOD” | All | already chosen |
| dialog of “FOOD” | Favorites | changes the page |
| dialog of “FOOD” | Common Foods | changes the page |
| dialog of “FOOD” | Beverages | changes the page |
| dialog of “FOOD” | Supplements | changes the page |
| dialog of “FOOD” | Brands | changes the page |
| dialog of “FOOD” | Restaurants | changes the page |
| dialog of “FOOD” | Custom | changes the page |
| dialog of “FOOD” | Meals | changes the page |
| dialog of “FOOD” | Recipes | changes the page |
| dialog of “FOOD” | Category | changes the page |
| dialog of “FOOD” | Filter nutrient | changes the page |
| dialog of “FOOD” | Apply | changes the page |
| dialog of “FOOD” | Clear | changes the page |
| dialog of “FOOD” | Language of the foods: English | opens “Languages” |
| dialog of “FOOD” | CANCEL | closes the dialog |
| dialog of “FOOD” | ADD TO DIARY | disabled: Choose a food first |
| page | EXERCISE | opens “Add Exercise” |
| dialog of “EXERCISE” | Close | closes the dialog |
| dialog of “EXERCISE” | Heading | goes to /dashboard?add=exercise&heading=bicycling |
| dialog of “EXERCISE” | All activities | goes to /dashboard?add=exercise |
| dialog of “EXERCISE” | Recently used | goes to /dashboard?add=exercise&tab=recent |
| dialog of “EXERCISE” | CUSTOM EXERCISE | goes to /dashboard?add=exercise |
| dialog of “EXERCISE” | Bicycling 44 activities | goes to /dashboard?add=exercise&heading=bicycling |
| dialog of “EXERCISE” | CANCEL | closes the dialog |
| page | BIOMETRIC | opens “Add Biometric” |
| dialog of “BIOMETRIC” | Close | closes the dialog |
| dialog of “BIOMETRIC” | MOST RECENT | goes to /dashboard?add=biometric |
| dialog of “BIOMETRIC” | BROWSE ALL | goes to /dashboard?add=biometric&tab=all |
| dialog of “BIOMETRIC” | ADD CUSTOM BIOMETRIC | goes to /dashboard?add=biometric |
| dialog of “BIOMETRIC” | Weight 67.6 kg · Nov 18, 2026, 6:43 AM | goes to /dashboard?add=biometric&kind=weight |
| dialog of “BIOMETRIC” | CANCEL | closes the dialog |
| dialog of “BIOMETRIC” | ADD TO DIARY | disabled: Choose a measure first |
| page | NOTE | opens “Add Day Note” |
| dialog of “NOTE” | Close | closes the dialog |
| dialog of “NOTE” | CANCEL | closes the dialog |
| dialog of “NOTE” | SAVE NOTE | days.set_note: committed |
| page | FAST | opens “Start a fast” |
| dialog of “FAST” | Close | closes the dialog |
| dialog of “FAST” | 12:12Half the day, most of it overnight | changes the page |
| dialog of “FAST” | 14:10A late breakfast or an early dinner | changes the page |
| dialog of “FAST” | 16:8Often noon to 8 PM for meals | already chosen |
| dialog of “FAST” | 18:6Two meals, close together | changes the page |
| dialog of “FAST” | 20:4One short stretch for food | changes the page |
| dialog of “FAST” | 23:1One meal a day | changes the page |
| dialog of “FAST” | 24 hoursDinner to dinner, or lunch to lunch | changes the page |
| dialog of “FAST” | 36 hoursOne evening to the morning after next | changes the page |
| dialog of “FAST” | Own lengthFrom 1 to 72 hours | changes the page |
| dialog of “FAST” | CANCEL | closes the dialog |
| dialog of “FAST” | START | fasting.start: committed |
| page | Today, Wed, Nov 18, 2026 | goes to /dashboard?folded=today (1920, 390 px); changes the page (1280 px) |
| page | OPEN THE DIARY | goes to /diary/2026-11-18 |
| page | Energy History | goes to /dashboard?folded=energy |
| page | Show as table | changes the page |
| page | Energy shown | goes to /dashboard?energy=burned |
| page | Days shown | goes to /dashboard?energy_days=14 |
| page | Sleep | goes to /dashboard?folded=sleep (1920, 390 px); changes the page (1280 px) |
| page | ADD SLEEP | opens “Add Biometric” |
| page | DEVICES | goes to /more/devices |
| page | Coach | goes to /dashboard?folded=coach (1920 px); changes the page (1280, 390 px) |
| page | ASK THE COACH | opens “Coach” |
| dialog of “ASK THE COACH” | Close | closes the dialog |
| dialog of “ASK THE COACH” | How well do I keep my diary? | changes the page |
| dialog of “ASK THE COACH” | What could I eat next? | changes the page |
| dialog of “ASK THE COACH” | Cheer me on | changes the page |
| dialog of “ASK THE COACH” | Sum up today | changes the page |
| dialog of “ASK THE COACH” | Do my goals still fit? | changes the page |
| dialog of “ASK THE COACH” | SEND | moves to that part of the page |
| dialog of “ASK THE COACH” | START OVER | moves to that part of the page |
| dialog of “ASK THE COACH” | CLOSE | closes the dialog |
| page | Fasting | changes the page (1920, 1280 px); goes to /dashboard?folded=fasting (390 px) |
| page | START A FAST | opens “Start a fast” |
| page | PAST FASTS | goes to /more/fasting |
| page | Logging Streak | goes to /dashboard?folded=streak (1920, 1280 px); changes the page (390 px) |
| page | Last Week’s Nutrients | goes to /dashboard?folded=week |
| page | Vitamin D | goes to /trends/charts?period=28&charts=vitamin_d |
| page | FULL REPORT | goes to /trends/report?from=2026-11-11&to=2026-11-17 |
| page | SUGGEST FOODS | goes to /foods/suggest |
| page | Weight Goal | goes to /dashboard?folded=goal (1920, 1280 px); changes the page (390 px) |
| page | ADD WEIGHT | opens “Add Biometric” |
| page | CHECK IN | opens “Weekly Check-In” |
| dialog of “CHECK IN” | Close | closes the dialog |
| dialog of “CHECK IN” | 1,850 kcal a dayKeep the target you have | already chosen |
| dialog of “CHECK IN” | 1,823 kcal a dayFor your present weight, by the formula the goal began with | changes the page |
| dialog of “CHECK IN” | 1,936 kcal a dayFrom what you ate and how your weight moved: this would have kept the plan | changes the page |
| dialog of “CHECK IN” | CANCEL | closes the dialog |
| dialog of “CHECK IN” | CHECK IN | goals.check_in: committed |
| page | CHANGE GOAL | goes to /targets |
| page | Weight Trend | goes to /dashboard?folded=weight (1920, 1280 px); changes the page (390 px) |
| page | Weight period | goes to /dashboard?weight=7 |
| page | Show the goal line | goes to /dashboard?goal=0 |
| page | Zoom in on the readings | goes to /dashboard?fit=0 |
| page | Bring a Friend | goes to /dashboard?folded=invite |
| page | REFERRALS | goes to /more/referrals |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/diary/2026-11-16`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | FOOD | opens “Add Food to Diary” |
| dialog of “FOOD” | Close | closes the dialog |
| dialog of “FOOD” | SEARCH | goes to /diary/2026-11-16?add=food&meal=breakfast |
| dialog of “FOOD” | All | goes to /diary/2026-11-16?add=food&meal=breakfast |
| dialog of “FOOD” | Favorites | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=favorites |
| dialog of “FOOD” | Common Foods | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=common |
| dialog of “FOOD” | Beverages | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=beverages |
| dialog of “FOOD” | Supplements | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=supplements |
| dialog of “FOOD” | Brands | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=branded |
| dialog of “FOOD” | Restaurants | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=restaurant |
| dialog of “FOOD” | Custom | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=custom |
| dialog of “FOOD” | Meals | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=meals |
| dialog of “FOOD” | Recipes | goes to /diary/2026-11-16?add=food&meal=breakfast&scope=recipes |
| dialog of “FOOD” | Category | goes to /diary/2026-11-16?add=food&meal=breakfast&cat=native-foods |
| dialog of “FOOD” | Filter nutrient | goes to /diary/2026-11-16?add=food&meal=breakfast |
| dialog of “FOOD” | Apply | goes to /diary/2026-11-16?add=food&meal=breakfast |
| dialog of “FOOD” | Clear | goes to /diary/2026-11-16?add=food&meal=breakfast |
| dialog of “FOOD” | Language of the foods: English | opens “Languages” |
| dialog of “FOOD” | CANCEL | closes the dialog |
| dialog of “FOOD” | ADD TO DIARY | disabled: Choose a food first |
| page | EXERCISE | opens “Add Exercise” |
| dialog of “EXERCISE” | Close | closes the dialog |
| dialog of “EXERCISE” | Heading | goes to /diary/2026-11-16?add=exercise&heading=bicycling |
| dialog of “EXERCISE” | All activities | goes to /diary/2026-11-16?add=exercise |
| dialog of “EXERCISE” | Recently used | goes to /diary/2026-11-16?add=exercise&tab=recent |
| dialog of “EXERCISE” | CUSTOM EXERCISE | goes to /diary/2026-11-16?add=exercise |
| dialog of “EXERCISE” | Bicycling 44 activities | goes to /diary/2026-11-16?add=exercise&heading=bicycling |
| dialog of “EXERCISE” | CANCEL | closes the dialog |
| page | BIOMETRIC | opens “Add Biometric” |
| dialog of “BIOMETRIC” | Close | closes the dialog |
| dialog of “BIOMETRIC” | MOST RECENT | goes to /diary/2026-11-16?add=biometric |
| dialog of “BIOMETRIC” | BROWSE ALL | goes to /diary/2026-11-16?add=biometric&tab=all |
| dialog of “BIOMETRIC” | ADD CUSTOM BIOMETRIC | goes to /diary/2026-11-16?add=biometric |
| dialog of “BIOMETRIC” | Waist 80.5 cm · Nov 15, 2026, 8:52 AM | goes to /diary/2026-11-16?add=biometric&kind=waist |
| dialog of “BIOMETRIC” | CANCEL | closes the dialog |
| dialog of “BIOMETRIC” | ADD TO DIARY | disabled: Choose a measure first |
| page | NOTE | opens “Add Day Note” |
| dialog of “NOTE” | Close | closes the dialog |
| dialog of “NOTE” | CANCEL | closes the dialog |
| dialog of “NOTE” | SAVE NOTE | days.set_note: committed |
| page | FAST | opens “Start a fast” |
| dialog of “FAST” | Close | closes the dialog |
| dialog of “FAST” | 12:12Half the day, most of it overnight | changes the page |
| dialog of “FAST” | 14:10A late breakfast or an early dinner | changes the page |
| dialog of “FAST” | 16:8Often noon to 8 PM for meals | already chosen |
| dialog of “FAST” | 18:6Two meals, close together | changes the page |
| dialog of “FAST” | 20:4One short stretch for food | changes the page |
| dialog of “FAST” | 23:1One meal a day | changes the page |
| dialog of “FAST” | 24 hoursDinner to dinner, or lunch to lunch | changes the page |
| dialog of “FAST” | 36 hoursOne evening to the morning after next | changes the page |
| dialog of “FAST” | Own lengthFrom 1 to 72 hours | changes the page |
| dialog of “FAST” | CANCEL | closes the dialog |
| dialog of “FAST” | START | fasting.start: committed |
| page | Day actions | changes the page |
| page | Fold all groups | changes the page |
| page | Add food to Uncategorized | opens “Add Food to Diary” |
| page | Fold Uncategorized | changes the page |
| page | Add food to Breakfast | opens “Add Food to Diary” |
| page | Save Breakfast as a meal | opens “Save a diary meal” |
| dialog of “Save Breakfast as a meal” | Close | closes the dialog |
| dialog of “Save Breakfast as a meal” | Diary meal | changes the page |
| dialog of “Save Breakfast as a meal” | CANCEL | closes the dialog |
| dialog of “Save Breakfast as a meal” | SAVE MEAL | changes the page |
| page | Copy Breakfast | opens “Copy Breakfast” |
| dialog of “Copy Breakfast” | Close | closes the dialog |
| dialog of “Copy Breakfast” | Copy to meal | changes the page |
| dialog of “Copy Breakfast” | CANCEL | closes the dialog |
| dialog of “Copy Breakfast” | COPY | entries.copy: day_completed |
| page | Fold Breakfast | changes the page |
| page | Edit Oatmeal, regular or quick, cooked with water | opens “Edit Diary Entry” |
| dialog of “Edit Oatmeal, regular or quick, cooked with water” | Close | closes the dialog |
| dialog of “Edit Oatmeal, regular or quick, cooked with water” | Unit | changes the page |
| dialog of “Edit Oatmeal, regular or quick, cooked with water” | Meal | changes the page |
| dialog of “Edit Oatmeal, regular or quick, cooked with water” | DELETE | opens “Delete this entry?” |
| dialog of “Edit Oatmeal, regular or quick, cooked with water” | REPEAT… | changes the page |
| dialog of “Edit Oatmeal, regular or quick, cooked with water” | CANCEL | closes the dialog |
| dialog of “Edit Oatmeal, regular or quick, cooked with water” | SAVE | changes the page |
| page | Add food to Lunch | opens “Add Food to Diary” |
| page | Save Lunch as a meal | opens “Save a diary meal” |
| page | Copy Lunch | opens “Copy Lunch” |
| dialog of “Copy Lunch” | Close | closes the dialog |
| dialog of “Copy Lunch” | Copy to meal | changes the page |
| dialog of “Copy Lunch” | CANCEL | closes the dialog |
| dialog of “Copy Lunch” | COPY | entries.copy: day_completed |
| page | Fold Lunch | changes the page |
| page | Add food to Dinner | opens “Add Food to Diary” |
| page | Save Dinner as a meal | opens “Save a diary meal” |
| page | Copy Dinner | opens “Copy Dinner” |
| dialog of “Copy Dinner” | Close | closes the dialog |
| dialog of “Copy Dinner” | Copy to meal | changes the page |
| dialog of “Copy Dinner” | CANCEL | closes the dialog |
| dialog of “Copy Dinner” | COPY | entries.copy: day_completed |
| page | Fold Dinner | changes the page |
| page | Add food to Snacks | opens “Add Food to Diary” |
| page | Save Snacks as a meal | opens “Save a diary meal” |
| page | Copy Snacks | opens “Copy Snacks” |
| dialog of “Copy Snacks” | Close | closes the dialog |
| dialog of “Copy Snacks” | Copy to meal | changes the page |
| dialog of “Copy Snacks” | CANCEL | closes the dialog |
| dialog of “Copy Snacks” | COPY | entries.copy: day_completed |
| page | Fold Snacks | changes the page |
| page | RINGS, show the numbers | changes the page |
| page | CONSUMED, show what is left | changes the page |
| page | SUGGEST FOOD | goes to /foods/suggest?date=2026-11-16 |
| page | EDIT TARGETS | goes to /targets |
| page | UPGRADE | goes to /plans |
| page | When does it stand there? | goes to /support?topic=missing-values |
| page | Previous day | goes to /diary/2026-11-15 |
| page | Choose a day, Mon, Nov 16, 2026 | changes the page |
| page | Next day | goes to /diary/2026-11-17 |
| page | Mark day complete | days.complete: committed |
| page | Calendar | changes the page |
| page | TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes | opens “Targets for This Day” |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | Close | closes the dialog |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | Your usual targetsWhat you set on the Targets page | already chosen |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | Holiday meal2,400 kcal | changes the page |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | Strength day1,950 kcal · 28% protein, 44% carbs, 28% fat | changes the page |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | Lower carb day30% protein, 35% carbs, 35% fat | changes the page |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | NEW TEMPLATE | opens “New Template” |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | OPEN THE MACRO SCHEDULER | closes the dialog |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | CANCEL | closes the dialog |
| dialog of “TARGETS FOR THIS DAY Mon – your targets since Nov 2, 2026 Includes a limit set by a profes” | SAVE | changes the page |
| page | Add 8 fl oz, glass 1 of 8 | water.add: committed |
| page | Hide this note | changes the page |
| page | Add 8 fl oz | water.add: committed |
| page | ADD CUSTOM | opens “Add water” |
| dialog of “ADD CUSTOM” | Close | closes the dialog |
| dialog of “ADD CUSTOM” | Unit | changes the page |
| dialog of “ADD CUSTOM” | CANCEL | closes the dialog |
| dialog of “ADD CUSTOM” | ADD | changes the page |
| page | WATER SETTINGS | opens “Water settings” |
| dialog of “WATER SETTINGS” | Close | closes the dialog |
| dialog of “WATER SETTINGS” | Fluid ounces (fl oz) | already chosen |
| dialog of “WATER SETTINGS” | Milliliters (ml) | changes the page |
| dialog of “WATER SETTINGS” | Remove size 1 | changes the page |
| dialog of “WATER SETTINGS” | ADD A SIZE | changes the page |
| dialog of “WATER SETTINGS” | Count this water in the diary’s Water nutrient | changes the page |
| dialog of “WATER SETTINGS” | CANCEL | closes the dialog |
| dialog of “WATER SETTINGS” | SAVE | closes the dialog |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/diary/2026-11-18`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | FOOD | opens “Add Food to Diary” |
| dialog of “FOOD” | Close | closes the dialog |
| dialog of “FOOD” | SEARCH | goes to /diary/2026-11-18?add=food&meal=breakfast |
| dialog of “FOOD” | All | goes to /diary/2026-11-18?add=food&meal=breakfast |
| dialog of “FOOD” | Favorites | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=favorites |
| dialog of “FOOD” | Common Foods | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=common |
| dialog of “FOOD” | Beverages | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=beverages |
| dialog of “FOOD” | Supplements | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=supplements |
| dialog of “FOOD” | Brands | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=branded |
| dialog of “FOOD” | Restaurants | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=restaurant |
| dialog of “FOOD” | Custom | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=custom |
| dialog of “FOOD” | Meals | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=meals |
| dialog of “FOOD” | Recipes | goes to /diary/2026-11-18?add=food&meal=breakfast&scope=recipes |
| dialog of “FOOD” | Category | goes to /diary/2026-11-18?add=food&meal=breakfast&cat=native-foods |
| dialog of “FOOD” | Filter nutrient | goes to /diary/2026-11-18?add=food&meal=breakfast |
| dialog of “FOOD” | Apply | goes to /diary/2026-11-18?add=food&meal=breakfast |
| dialog of “FOOD” | Clear | goes to /diary/2026-11-18?add=food&meal=breakfast |
| dialog of “FOOD” | Language of the foods: English | opens “Languages” |
| dialog of “FOOD” | CANCEL | closes the dialog |
| dialog of “FOOD” | ADD TO DIARY | disabled: Choose a food first |
| page | EXERCISE | opens “Add Exercise” |
| dialog of “EXERCISE” | Close | closes the dialog |
| dialog of “EXERCISE” | Heading | goes to /diary/2026-11-18?add=exercise&heading=bicycling |
| dialog of “EXERCISE” | All activities | goes to /diary/2026-11-18?add=exercise |
| dialog of “EXERCISE” | Recently used | goes to /diary/2026-11-18?add=exercise&tab=recent |
| dialog of “EXERCISE” | CUSTOM EXERCISE | goes to /diary/2026-11-18?add=exercise |
| dialog of “EXERCISE” | Bicycling 44 activities | goes to /diary/2026-11-18?add=exercise&heading=bicycling |
| dialog of “EXERCISE” | CANCEL | closes the dialog |
| page | BIOMETRIC | opens “Add Biometric” |
| dialog of “BIOMETRIC” | Close | closes the dialog |
| dialog of “BIOMETRIC” | MOST RECENT | goes to /diary/2026-11-18?add=biometric |
| dialog of “BIOMETRIC” | BROWSE ALL | goes to /diary/2026-11-18?add=biometric&tab=all |
| dialog of “BIOMETRIC” | ADD CUSTOM BIOMETRIC | goes to /diary/2026-11-18?add=biometric |
| dialog of “BIOMETRIC” | Weight 67.6 kg · Nov 18, 2026, 6:43 AM | goes to /diary/2026-11-18?add=biometric&kind=weight |
| dialog of “BIOMETRIC” | CANCEL | closes the dialog |
| dialog of “BIOMETRIC” | ADD TO DIARY | disabled: Choose a measure first |
| page | NOTE | opens “Add Day Note” |
| dialog of “NOTE” | Close | closes the dialog |
| dialog of “NOTE” | CANCEL | closes the dialog |
| dialog of “NOTE” | SAVE NOTE | days.set_note: committed |
| page | FAST | opens “Start a fast” |
| dialog of “FAST” | Close | closes the dialog |
| dialog of “FAST” | 12:12Half the day, most of it overnight | changes the page |
| dialog of “FAST” | 14:10A late breakfast or an early dinner | changes the page |
| dialog of “FAST” | 16:8Often noon to 8 PM for meals | already chosen |
| dialog of “FAST” | 18:6Two meals, close together | changes the page |
| dialog of “FAST” | 20:4One short stretch for food | changes the page |
| dialog of “FAST” | 23:1One meal a day | changes the page |
| dialog of “FAST” | 24 hoursDinner to dinner, or lunch to lunch | changes the page |
| dialog of “FAST” | 36 hoursOne evening to the morning after next | changes the page |
| dialog of “FAST” | Own lengthFrom 1 to 72 hours | changes the page |
| dialog of “FAST” | CANCEL | closes the dialog |
| dialog of “FAST” | START | fasting.start: committed |
| page | Day actions | changes the page |
| page | Fold all groups | changes the page |
| page | Log item | repeats.log: committed |
| page | Hide this reminder | changes the page |
| page | Add food to Uncategorized | opens “Add Food to Diary” |
| page | Fold Uncategorized | changes the page |
| page | Add food to Breakfast | opens “Add Food to Diary” |
| page | Save Breakfast as a meal | opens “Save a diary meal” |
| dialog of “Save Breakfast as a meal” | Close | closes the dialog |
| dialog of “Save Breakfast as a meal” | Diary meal | changes the page |
| dialog of “Save Breakfast as a meal” | CANCEL | closes the dialog |
| dialog of “Save Breakfast as a meal” | SAVE MEAL | changes the page |
| page | Copy Breakfast | opens “Copy Breakfast” |
| dialog of “Copy Breakfast” | Close | closes the dialog |
| dialog of “Copy Breakfast” | Copy to meal | changes the page |
| dialog of “Copy Breakfast” | CANCEL | closes the dialog |
| dialog of “Copy Breakfast” | COPY | entries.copy: committed |
| page | Fold Breakfast | changes the page |
| page | Edit Egg, whole, raw, large | opens “Edit Diary Entry” |
| dialog of “Edit Egg, whole, raw, large” | Close | closes the dialog |
| dialog of “Edit Egg, whole, raw, large” | Unit | changes the page |
| dialog of “Edit Egg, whole, raw, large” | Meal | changes the page |
| dialog of “Edit Egg, whole, raw, large” | DELETE | opens “Delete this entry?” |
| dialog of “Edit Egg, whole, raw, large” | REPEAT… | changes the page |
| dialog of “Edit Egg, whole, raw, large” | CANCEL | closes the dialog |
| dialog of “Edit Egg, whole, raw, large” | SAVE | changes the page |
| page | Add food to Lunch | opens “Add Food to Diary” |
| page | Fold Lunch | changes the page |
| page | Add food to Dinner | opens “Add Food to Diary” |
| page | Fold Dinner | changes the page |
| page | Add food to Snacks | opens “Add Food to Diary” |
| page | Fold Snacks | changes the page |
| page | Fold Exercise | changes the page |
| page | Fold Biometrics | changes the page |
| page | RINGS, show the numbers | changes the page |
| page | CONSUMED, show what is left | changes the page |
| page | SUGGEST FOOD | goes to /foods/suggest?date=2026-11-18 |
| page | EDIT TARGETS | goes to /targets |
| page | UPGRADE | goes to /plans |
| page | When does it stand there? | goes to /support?topic=missing-values |
| page | Previous day | goes to /diary/2026-11-17 |
| page | Choose a day, Wed, Nov 18, 2026 | changes the page |
| page | Next day | goes to /diary/2026-11-19 |
| page | Mark day complete | days.complete: committed |
| page | Calendar | changes the page |
| page | TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes | opens “Targets for This Day” |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | Close | closes the dialog |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | Your usual targetsWhat you set on the Targets page | already chosen |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | Holiday meal2,400 kcal | changes the page |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | Strength day1,950 kcal · 28% protein, 44% carbs, 28% fat | changes the page |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | Lower carb day30% protein, 35% carbs, 35% fat | changes the page |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | NEW TEMPLATE | opens “New Template” |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | OPEN THE MACRO SCHEDULER | closes the dialog |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | CANCEL | closes the dialog |
| dialog of “TARGETS FOR THIS DAY Wed – your targets since Nov 2, 2026 Includes a limit set by a profes” | SAVE | changes the page |
| page | Add 8 fl oz, glass 1 of 8 | water.add: committed |
| page | Hide this note | changes the page |
| page | Add 8 fl oz | water.add: committed |
| page | ADD CUSTOM | opens “Add water” |
| dialog of “ADD CUSTOM” | Close | closes the dialog |
| dialog of “ADD CUSTOM” | Unit | changes the page |
| dialog of “ADD CUSTOM” | CANCEL | closes the dialog |
| dialog of “ADD CUSTOM” | ADD | changes the page |
| page | WATER SETTINGS | opens “Water settings” |
| dialog of “WATER SETTINGS” | Close | closes the dialog |
| dialog of “WATER SETTINGS” | Fluid ounces (fl oz) | already chosen |
| dialog of “WATER SETTINGS” | Milliliters (ml) | changes the page |
| dialog of “WATER SETTINGS” | Remove size 1 | changes the page |
| dialog of “WATER SETTINGS” | ADD A SIZE | changes the page |
| dialog of “WATER SETTINGS” | Count this water in the diary’s Water nutrient | changes the page |
| dialog of “WATER SETTINGS” | CANCEL | closes the dialog |
| dialog of “WATER SETTINGS” | SAVE | closes the dialog |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/custom/cf-0009`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Custom Foods | goes to /foods/custom |
| page | Add to favorites | favorites.set: committed |
| page | Edit | opens “Edit Custom Food” |
| dialog of “Edit” | Close | closes the dialog |
| dialog of “Edit” | Category | changes the page |
| dialog of “Edit” | More nutrients (optional; leave a value empty when the label does not give it) | changes the page |
| dialog of “Edit” | ADD A BARCODE | opens “Barcodes” |
| dialog of “Edit” | ADD A TRANSLATION | opens “Languages” |
| dialog of “Edit” | CANCEL | closes the dialog |
| dialog of “Edit” | SAVE NEW VERSION | changes the page |
| page | Repeat… | opens “Repeat a food” |
| dialog of “Repeat…” | Close | closes the dialog |
| dialog of “Repeat…” | Unit | changes the page |
| dialog of “Repeat…” | Meal | changes the page |
| dialog of “Repeat…” | All nutrients in this amount | changes the page |
| dialog of “Repeat…” | Show score details | changes the page |
| dialog of “Repeat…” | Mon | changes the page |
| dialog of “Repeat…” | Tue | changes the page |
| dialog of “Repeat…” | Wed | changes the page |
| dialog of “Repeat…” | Thu | changes the page |
| dialog of “Repeat…” | Fri | changes the page |
| dialog of “Repeat…” | Sat | changes the page |
| dialog of “Repeat…” | Sun | changes the page |
| dialog of “Repeat…” | Every day | already chosen |
| dialog of “Repeat…” | Weekdays | changes the page |
| dialog of “Repeat…” | Weekends | changes the page |
| dialog of “Repeat…” | CANCEL | closes the dialog |
| dialog of “Repeat…” | REPEAT THIS FOOD | repeats.save: committed |
| page | Archive | opens “Archive Protein Smoothie?” |
| dialog of “Archive” | Close | closes the dialog |
| dialog of “Archive” | Cancel | closes the dialog |
| dialog of “Archive” | Archive | foods.archive_custom: committed |
| page | Log this food | opens “Add Food to Diary” |
| dialog of “Log this food” | Close | closes the dialog |
| dialog of “Log this food” | SEARCH | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=custom |
| dialog of “Log this food” | All | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie |
| dialog of “Log this food” | Favorites | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=favorites |
| dialog of “Log this food” | Common Foods | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=common |
| dialog of “Log this food” | Beverages | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=beverages |
| dialog of “Log this food” | Supplements | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=supplements |
| dialog of “Log this food” | Brands | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=branded |
| dialog of “Log this food” | Restaurants | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=restaurant |
| dialog of “Log this food” | Custom | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=custom |
| dialog of “Log this food” | Meals | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=meals |
| dialog of “Log this food” | Recipes | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=recipes |
| dialog of “Log this food” | Category | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=custom&cat=native-foods |
| dialog of “Log this food” | Filter nutrient | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=custom |
| dialog of “Log this food” | Apply | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=custom |
| dialog of “Log this food” | Clear | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Protein+Smoothie&scope=custom |
| dialog of “Log this food” | Language of the foods: English | opens “Languages” |
| dialog of “Log this food” | CANCEL | closes the dialog |
| dialog of “Log this food” | ADD TO DIARY | disabled: Choose a food first |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/custom`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: custom foods | goes to /support?topic=custom-food |
| page | CREATE FOOD | opens “Create Custom Food” |
| dialog of “CREATE FOOD” | Close | closes the dialog |
| dialog of “CREATE FOOD” | Category | changes the page |
| dialog of “CREATE FOOD” | More nutrients (optional; leave a value empty when the label does not give it) | changes the page |
| dialog of “CREATE FOOD” | ADD A BARCODE | opens “Barcodes” |
| dialog of “CREATE FOOD” | ADD A TRANSLATION | opens “Languages” |
| dialog of “CREATE FOOD” | CANCEL | closes the dialog |
| dialog of “CREATE FOOD” | CREATE FOOD | changes the page |
| page | Sort order | goes to /foods/custom?sort=name |
| page | Protein Smoothie 16 oz glass (450 g) · 340 kcal · Beverages | goes to /foods/custom/cf-0009 |
| page | Show the 3 archived ones | goes to /foods/custom?archived=1 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/finder`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: Ask the Oracle | goes to /support?topic=oracle |
| page | Nutrient | goes to /foods/finder?n=energy |
| page | Compare by | goes to /foods/finder?per=serving |
| page | Order | goes to /foods/finder?order=lowest |
| page | Look in | goes to /foods/finder?source=branded |
| page | Category | goes to /foods/finder?cat=native-foods |
| page | Find | moves to that part of the page |
| page | Corn bran, crude | goes to /foods/search?food=fdc-170289 |
| page | Add Corn bran, crude to the diary | opens “Add Food to Diary” |
| dialog of “Add Corn bran, crude to the diary” | Close | closes the dialog |
| dialog of “Add Corn bran, crude to the diary” | SEARCH | changes the page |
| dialog of “Add Corn bran, crude to the diary” | All | already chosen |
| dialog of “Add Corn bran, crude to the diary” | Favorites | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Common Foods | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Beverages | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Supplements | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Brands | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Restaurants | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Custom | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Meals | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Recipes | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Category | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Filter nutrient | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Apply | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Clear | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Language of the foods: English | opens “Languages” |
| dialog of “Add Corn bran, crude to the diary” | Add to favorites | favorites.set: committed |
| dialog of “Add Corn bran, crude to the diary” | Unit | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Meal | changes the page |
| dialog of “Add Corn bran, crude to the diary” | All nutrients in this amount | changes the page |
| dialog of “Add Corn bran, crude to the diary” | Show score details | changes the page |
| dialog of “Add Corn bran, crude to the diary” | CANCEL | closes the dialog |
| dialog of “Add Corn bran, crude to the diary” | ADD TO DIARY | entries.add: committed |
| page | Show the first 100 | goes to /foods/finder?more=1 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/meals?meal=meal-0001`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Custom Meals | goes to /foods/meals |
| page | Edit meal | goes to /foods/meals?meal=meal-0001&edit=1 |
| page | Archive | opens “Archive Oatmeal breakfast?” |
| dialog of “Archive” | Close | closes the dialog |
| dialog of “Archive” | Cancel | closes the dialog |
| dialog of “Archive” | Archive | meals.archive: committed |
| page | Log this meal | opens “Log Oatmeal breakfast” |
| dialog of “Log this meal” | Close | closes the dialog |
| dialog of “Log this meal” | Meal | changes the page |
| dialog of “Log this meal” | CANCEL | closes the dialog |
| dialog of “Log this meal” | ADD TO DIARY | meals.log: committed |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/meals`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: custom meals | goes to /support?topic=saved-meals |
| page | CREATE MEAL | goes to /foods/meals?new=1 |
| page | FROM THE DIARY | opens “Save a diary meal” |
| dialog of “FROM THE DIARY” | Close | closes the dialog |
| dialog of “FROM THE DIARY” | Diary meal | changes the page |
| dialog of “FROM THE DIARY” | CANCEL | closes the dialog |
| dialog of “FROM THE DIARY” | SAVE MEAL | changes the page |
| page | Sort order | goes to /foods/meals?sort=name |
| page | Lentil soup and toast 2 foods · 340 kcal · updated Nov 15, 2026 | goes to /foods/meals?meal=meal-0008 |
| page | Show the archived one | goes to /foods/meals?archived=1 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/recipes/new`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | UPGRADE | goes to /plans |
| page | Custom Recipes | goes to /foods/recipes |
| page | CANCEL | goes to /foods/recipes |
| page | SAVE RECIPE | changes the page |
| page | IMPORT RECIPE | opens “Import a recipe” |
| dialog of “IMPORT RECIPE” | Close | closes the dialog |
| dialog of “IMPORT RECIPE” | GET RECIPE | changes the page |
| dialog of “IMPORT RECIPE” | CANCEL | closes the dialog |
| dialog of “IMPORT RECIPE” | FIND THE FOODS | changes the page |
| page | ADD INGREDIENTS | opens “Add Ingredients” |
| dialog of “ADD INGREDIENTS” | Close | closes the dialog |
| dialog of “ADD INGREDIENTS” | SEARCH | changes the page |
| dialog of “ADD INGREDIENTS” | All | already chosen |
| dialog of “ADD INGREDIENTS” | Favorites | changes the page |
| dialog of “ADD INGREDIENTS” | Common Foods | changes the page |
| dialog of “ADD INGREDIENTS” | Beverages | changes the page |
| dialog of “ADD INGREDIENTS” | Supplements | changes the page |
| dialog of “ADD INGREDIENTS” | Brands | changes the page |
| dialog of “ADD INGREDIENTS” | Restaurants | changes the page |
| dialog of “ADD INGREDIENTS” | Custom | changes the page |
| dialog of “ADD INGREDIENTS” | Recipes | changes the page |
| dialog of “ADD INGREDIENTS” | Category | changes the page |
| dialog of “ADD INGREDIENTS” | Filter nutrient | changes the page |
| dialog of “ADD INGREDIENTS” | Apply | changes the page |
| dialog of “ADD INGREDIENTS” | Clear | changes the page |
| dialog of “ADD INGREDIENTS” | Language of the foods: English | opens “Languages” |
| dialog of “ADD INGREDIENTS” | DONE | closes the dialog |
| dialog of “ADD INGREDIENTS” | ADD INGREDIENT | disabled: Choose a food first |
| page | By number of servings | already chosen |
| page | By weight | changes the page |
| page | More serving sizes | changes the page |
| page | ADD A BARCODE | opens “Barcodes” |
| dialog of “ADD A BARCODE” | Close | closes the dialog |
| dialog of “ADD A BARCODE” | SEARCH PRODUCTS | closes the dialog |
| dialog of “ADD A BARCODE” | OK | closes the dialog |
| page | ADD A TRANSLATION | opens “Languages” |
| dialog of “ADD A TRANSLATION” | Close | closes the dialog |
| dialog of “ADD A TRANSLATION” | OK | closes the dialog |
| page | Label style | changes the page |
| page | COPY AS HTML | changes the page |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/recipes/rcp-0015/edit`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | UPGRADE | goes to /plans |
| page | Lentil Soup | goes to /foods/recipes/rcp-0015 |
| page | CANCEL | goes to /foods/recipes/rcp-0015 |
| page | SAVE CHANGES | recipes.update: committed |
| page | ADD INGREDIENTS | opens “Add Ingredients” |
| dialog of “ADD INGREDIENTS” | Close | closes the dialog |
| dialog of “ADD INGREDIENTS” | SEARCH | changes the page |
| dialog of “ADD INGREDIENTS” | All | already chosen |
| dialog of “ADD INGREDIENTS” | Favorites | changes the page |
| dialog of “ADD INGREDIENTS” | Common Foods | changes the page |
| dialog of “ADD INGREDIENTS” | Beverages | changes the page |
| dialog of “ADD INGREDIENTS” | Supplements | changes the page |
| dialog of “ADD INGREDIENTS” | Brands | changes the page |
| dialog of “ADD INGREDIENTS” | Restaurants | changes the page |
| dialog of “ADD INGREDIENTS” | Custom | changes the page |
| dialog of “ADD INGREDIENTS” | Recipes | changes the page |
| dialog of “ADD INGREDIENTS” | Category | changes the page |
| dialog of “ADD INGREDIENTS” | Filter nutrient | changes the page |
| dialog of “ADD INGREDIENTS” | Apply | changes the page |
| dialog of “ADD INGREDIENTS” | Clear | changes the page |
| dialog of “ADD INGREDIENTS” | Language of the foods: English | opens “Languages” |
| dialog of “ADD INGREDIENTS” | DONE | closes the dialog |
| dialog of “ADD INGREDIENTS” | ADD INGREDIENT | disabled: Choose a food first |
| page | Unit of Carrots, raw | changes the page |
| page | Move up Carrots, raw | disabled: Move up |
| page | Move down Carrots, raw | changes the page |
| page | Remove Carrots, raw | changes the page |
| page | By number of servings | already chosen |
| page | By weight | changes the page |
| page | More serving sizes | changes the page |
| page | ADD A BARCODE | opens “Barcodes” |
| dialog of “ADD A BARCODE” | Close | closes the dialog |
| dialog of “ADD A BARCODE” | SEARCH PRODUCTS | closes the dialog |
| dialog of “ADD A BARCODE” | OK | closes the dialog |
| page | ADD A TRANSLATION | opens “Languages” |
| dialog of “ADD A TRANSLATION” | Close | closes the dialog |
| dialog of “ADD A TRANSLATION” | OK | closes the dialog |
| page | Label style | changes the page |
| page | COPY AS HTML | changes the page |
| page | One serving | already chosen |
| page | Whole recipe | changes the page |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/recipes/rcp-0015`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Custom Recipes | goes to /foods/recipes |
| page | Remove from favorites | favorites.set: committed |
| page | Edit recipe | goes to /foods/recipes/rcp-0015/edit |
| page | Archive | opens “Archive Lentil Soup?” |
| dialog of “Archive” | Close | closes the dialog |
| dialog of “Archive” | Cancel | closes the dialog |
| dialog of “Archive” | Archive | recipes.archive: committed |
| page | Log this recipe | opens “Add Food to Diary” |
| dialog of “Log this recipe” | Close | closes the dialog |
| dialog of “Log this recipe” | SEARCH | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=recipes |
| dialog of “Log this recipe” | All | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup |
| dialog of “Log this recipe” | Favorites | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=favorites |
| dialog of “Log this recipe” | Common Foods | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=common |
| dialog of “Log this recipe” | Beverages | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=beverages |
| dialog of “Log this recipe” | Supplements | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=supplements |
| dialog of “Log this recipe” | Brands | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=branded |
| dialog of “Log this recipe” | Restaurants | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=restaurant |
| dialog of “Log this recipe” | Custom | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=custom |
| dialog of “Log this recipe” | Meals | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=meals |
| dialog of “Log this recipe” | Recipes | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=recipes |
| dialog of “Log this recipe” | Category | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=recipes&cat=native-foods |
| dialog of “Log this recipe” | Filter nutrient | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=recipes |
| dialog of “Log this recipe” | Apply | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=recipes |
| dialog of “Log this recipe” | Clear | goes to /diary/2026-11-18?add=food&meal=breakfast&q=Lentil+Soup&scope=recipes |
| dialog of “Log this recipe” | Language of the foods: English | opens “Languages” |
| dialog of “Log this recipe” | CANCEL | closes the dialog |
| dialog of “Log this recipe” | ADD TO DIARY | disabled: Choose a food first |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/recipes`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: recipes | goes to /support?topic=recipe |
| page | UPGRADE | goes to /plans |
| page | CREATE RECIPE | goes to /foods/recipes/new |
| page | IMPORT RECIPE | opens “Import a recipe” |
| dialog of “IMPORT RECIPE” | Close | closes the dialog |
| dialog of “IMPORT RECIPE” | GET RECIPE | changes the page |
| dialog of “IMPORT RECIPE” | CANCEL | closes the dialog |
| dialog of “IMPORT RECIPE” | FIND THE FOODS | changes the page |
| page | Sort order | goes to /foods/recipes?sort=name |
| page | Lentil Soup 1 serving (328 g) · 142 kcal · updated Nov 14, 2026 | goes to /foods/recipes/rcp-0015 |
| page | Show the archived one | goes to /foods/recipes?archived=1 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/repeat`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: repeat items | goes to /support?topic=repeat |
| page | Log Almonds | repeats.log: committed |
| page | Open this day in the diary | goes to /diary/2026-11-18 |
| page | ADD A REPEATING ITEM | opens “Choose a food to repeat” |
| dialog of “ADD A REPEATING ITEM” | Close | closes the dialog |
| dialog of “ADD A REPEATING ITEM” | SEARCH | changes the page |
| dialog of “ADD A REPEATING ITEM” | All | already chosen |
| dialog of “ADD A REPEATING ITEM” | Favorites | changes the page |
| dialog of “ADD A REPEATING ITEM” | Common Foods | changes the page |
| dialog of “ADD A REPEATING ITEM” | Beverages | changes the page |
| dialog of “ADD A REPEATING ITEM” | Supplements | changes the page |
| dialog of “ADD A REPEATING ITEM” | Brands | changes the page |
| dialog of “ADD A REPEATING ITEM” | Restaurants | changes the page |
| dialog of “ADD A REPEATING ITEM” | Custom | changes the page |
| dialog of “ADD A REPEATING ITEM” | Recipes | changes the page |
| dialog of “ADD A REPEATING ITEM” | Category | changes the page |
| dialog of “ADD A REPEATING ITEM” | Filter nutrient | changes the page |
| dialog of “ADD A REPEATING ITEM” | Apply | changes the page |
| dialog of “ADD A REPEATING ITEM” | Clear | changes the page |
| dialog of “ADD A REPEATING ITEM” | Language of the foods: English | opens “Languages” |
| dialog of “ADD A REPEATING ITEM” | CANCEL | closes the dialog |
| dialog of “ADD A REPEATING ITEM” | NEXT | disabled: Choose a food first |
| page | Change Coffee, brewed with tap water | opens “Change a repeating item” |
| dialog of “Change Coffee, brewed with tap water” | Close | closes the dialog |
| dialog of “Change Coffee, brewed with tap water” | Unit | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Meal | changes the page |
| dialog of “Change Coffee, brewed with tap water” | All nutrients in this amount | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Show score details | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Mon | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Tue | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Wed | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Thu | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Fri | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Sat | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Sun | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Every day | already chosen |
| dialog of “Change Coffee, brewed with tap water” | Weekdays | changes the page |
| dialog of “Change Coffee, brewed with tap water” | Weekends | changes the page |
| dialog of “Change Coffee, brewed with tap water” | CANCEL | closes the dialog |
| dialog of “Change Coffee, brewed with tap water” | SAVE | repeats.save: committed |
| page | Stop Coffee, brewed with tap water | opens “Stop repeating Coffee, brewed with tap water?” |
| dialog of “Stop Coffee, brewed with tap water” | Close | closes the dialog |
| dialog of “Stop Coffee, brewed with tap water” | Cancel | closes the dialog |
| dialog of “Stop Coffee, brewed with tap water” | Stop | repeats.stop: committed |
| page | Show stopped items | goes to /foods/repeat?stopped=1 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/search?q=soup`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: finding a food | goes to /support?topic=log-food |
| page | SEARCH | reads again |
| page | All | already chosen |
| page | Favorites | goes to /foods/search?q=soup&scope=favorites |
| page | Common Foods | goes to /foods/search?q=soup&scope=common |
| page | Beverages | goes to /foods/search?q=soup&scope=beverages |
| page | Supplements | goes to /foods/search?q=soup&scope=supplements |
| page | Brands | goes to /foods/search?q=soup&scope=branded |
| page | Restaurants | goes to /foods/search?q=soup&scope=restaurant |
| page | Custom | goes to /foods/search?q=soup&scope=custom |
| page | Recipes | goes to /foods/search?q=soup&scope=recipes |
| page | Category | goes to /foods/search?q=soup&cat=native-foods |
| page | Filter nutrient | changes the page |
| page | Apply | reads again |
| page | Clear | reads again |
| page | Language of the foods: English | opens “Languages” |
| dialog of “Language of the foods: English” | Close | closes the dialog |
| dialog of “Language of the foods: English” | OK | closes the dialog |
| page | Show more (up to 50) | goes to /foods/search?q=soup&more=1 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/foods/suggest`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: Suggest Food | goes to /support?topic=suggest |
| page | Look in | goes to /foods/suggest?source=branded |
| page | Category | goes to /foods/suggest?cat=native-foods |
| page | Pinto beans with meat | goes to /foods/search?food=fdc-2707378 |
| page | Add Pinto beans with meat to the diary | opens “Add Food to Diary” |
| dialog of “Add Pinto beans with meat to the diary” | Close | closes the dialog |
| dialog of “Add Pinto beans with meat to the diary” | SEARCH | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | All | already chosen |
| dialog of “Add Pinto beans with meat to the diary” | Favorites | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Common Foods | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Beverages | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Supplements | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Brands | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Restaurants | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Custom | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Meals | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Recipes | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Category | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Filter nutrient | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Apply | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Clear | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Language of the foods: English | opens “Languages” |
| dialog of “Add Pinto beans with meat to the diary” | Add to favorites | favorites.set: committed |
| dialog of “Add Pinto beans with meat to the diary” | Unit | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Meal | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | All nutrients in this amount | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | Show score details | changes the page |
| dialog of “Add Pinto beans with meat to the diary” | CANCEL | closes the dialog |
| dialog of “Add Pinto beans with meat to the diary” | ADD TO DIARY | entries.add: committed |
| page | Net Carbs 60.7 / 208.1 g | goes to /foods/suggest?n=net_carbs |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/login`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | GO ON | goes to /dashboard |

## `/more/account`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | COMPARE | goes to /plans |
| page | Change your e-mail address | opens “Change your e-mail address” |
| dialog of “Change your e-mail address” | Close | closes the dialog |
| dialog of “Change your e-mail address” | Show password | changes the page |
| dialog of “Change your e-mail address” | CANCEL | closes the dialog |
| dialog of “Change your e-mail address” | SAVE | changes the page |
| page | Change your password | opens “Change your password” |
| dialog of “Change your password” | Close | closes the dialog |
| dialog of “Change your password” | Show password now | changes the page |
| dialog of “Change your password” | Show new password | changes the page |
| dialog of “Change your password” | Show new password again | changes the page |
| dialog of “Change your password” | CANCEL | closes the dialog |
| dialog of “Change your password” | CHANGE PASSWORD | changes the page |
| page | Edit profile | goes to /targets |
| page | Change units | goes to /more/display |
| page | 8,557 Foods logged | goes to /diary/2026-11-18 |
| page | What to export | changes the page |
| page | Download CSV | downloads a file |
| page | Sharing | goes to /more/sharing |
| page | DELETE ACCOUNT | opens “Delete the account” |
| dialog of “DELETE ACCOUNT” | Close | closes the dialog |
| dialog of “DELETE ACCOUNT” | OK | closes the dialog |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/more/devices`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | See charts | goes to /trends/charts |
| page | Enter a reading from a bathroom scale | opens “Add Biometric” |
| dialog of “Enter a reading from a bathroom scale” | Close | closes the dialog |
| dialog of “Enter a reading from a bathroom scale” | Back | goes to /diary/2026-11-18?add=biometric |
| dialog of “Enter a reading from a bathroom scale” | Unit | goes to /diary/2026-11-18?add=biometric&kind=weight |
| dialog of “Enter a reading from a bathroom scale” | Diary group | goes to /diary/2026-11-18?add=biometric&kind=weight |
| dialog of “Enter a reading from a bathroom scale” | CANCEL | closes the dialog |
| dialog of “Enter a reading from a bathroom scale” | ADD TO DIARY | goes to /diary/2026-11-18?add=biometric&kind=weight |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/more/display`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: Display Settings | goes to /support?topic=display |
| page | kg, cm, °C | already chosen |
| page | lb, in, °F | profile.update: committed |
| page | stone, cm, °C | profile.update: committed |
| page | mg/dL | already chosen |
| page | mmol/L | profile.update: committed |
| page | fl oz | already chosen |
| page | ml | settings.update: committed |
| page | Net carbs | already chosen |
| page | Total carbs | settings.update: committed |
| page | Sunday | already chosen |
| page | Monday | settings.update: committed |
| page | Remaining | already chosen |
| page | Balance | settings.update: committed |
| page | Macros in Group Headers | settings.update: committed |
| page | Uncategorized Group | settings.update: committed |
| page | OPEN | opens “Cycle” |
| dialog of “OPEN” | Close | closes the dialog |
| dialog of “OPEN” | ADD PERIOD | cycle.log: committed |
| dialog of “OPEN” | SAVE | changes the page |
| dialog of “OPEN” | Show the cycle in the diary and its calendar | cycle.set: committed |
| dialog of “OPEN” | DONE | closes the dialog |
| page | SAVE NAMES | changes the page |
| page | Move Fiber up | disabled: Move Fiber up |
| page | Move Fiber down | changes the page |
| page | Remove Fiber | changes the page |
| page | Add a highlighted nutrient | disabled |
| page | SAVE HIGHLIGHTED NUTRIENTS | changes the page |
| page | General6 of 8 shown | changes the page |
| page | SHOW ALL | changes the page |
| page | BACK TO THE USUAL ONES | disabled |
| page | Energy | changes the page |
| page | Alcohol | changes the page |
| page | Ash | changes the page |
| page | Beta-Hydroxybutyrate | changes the page |
| page | Caffeine | changes the page |
| page | Oxalate | changes the page |
| page | Phytate | changes the page |
| page | Water | changes the page |
| page | Carbohydrates7 of 15 shown | changes the page |
| page | Carbs | changes the page |
| page | Fiber | changes the page |
| page | Insoluble Fiber | changes the page |
| page | Soluble Fiber | changes the page |
| page | Starch | changes the page |
| page | Sugars | changes the page |
| page | Allulose | changes the page |
| page | Fructose | changes the page |
| page | Galactose | changes the page |
| page | Glucose | changes the page |
| page | Lactose | changes the page |
| page | Maltose | changes the page |
| page | Sucrose | changes the page |
| page | Added Sugars | changes the page |
| page | Sugar Alcohol | changes the page |
| page | Lipids13 of 14 shown | changes the page |
| page | Fat | changes the page |
| page | Monounsaturated | changes the page |
| page | Polyunsaturated | changes the page |
| page | Omega-3 | changes the page |
| page | ALA | changes the page |
| page | DHA | changes the page |
| page | EPA | changes the page |
| page | AA | changes the page |
| page | LA | changes the page |
| page | Saturated | changes the page |
| page | Trans-Fats | changes the page |
| page | Cholesterol | changes the page |
| page | Phytosterol | changes the page |
| page | Protein12 of 20 shown | changes the page |
| page | Protein | changes the page |
| page | Alanine | changes the page |
| page | Arginine | changes the page |
| page | Aspartic acid | changes the page |
| page | Cystine | changes the page |
| page | Glutamic acid | changes the page |
| page | Glycine | changes the page |
| page | Histidine | changes the page |
| page | Hydroxyproline | changes the page |
| page | Isoleucine | changes the page |
| page | Leucine | changes the page |
| page | Lysine | changes the page |
| page | Methionine | changes the page |
| page | Phenylalanine | changes the page |
| page | Proline | changes the page |
| page | Serine | changes the page |
| page | Threonine | changes the page |
| page | Tryptophan | changes the page |
| page | Tyrosine | changes the page |
| page | Valine | changes the page |
| page | Vitamins12 of 23 shown | changes the page |
| page | B1 (Thiamin) | changes the page |
| page | B2 (Riboflavin) | changes the page |
| page | B3 (Niacin) | changes the page |
| page | B5 (Pantothenic Acid) | changes the page |
| page | B6 (Pyridoxine) | changes the page |
| page | B12 (Cobalamin) | changes the page |
| page | Biotin | changes the page |
| page | Choline | changes the page |
| page | Folate | changes the page |
| page | Vitamin A | changes the page |
| page | Alpha-carotene | changes the page |
| page | Beta-carotene | changes the page |
| page | Beta-cryptoxanthin | changes the page |
| page | Lutein+Zeaxanthin | changes the page |
| page | Lycopene | changes the page |
| page | Retinol | changes the page |
| page | Vitamin C | changes the page |
| page | Vitamin D | changes the page |
| page | Vitamin E | changes the page |
| page | Beta Tocopherol | changes the page |
| page | Delta Tocopherol | changes the page |
| page | Gamma Tocopherol | changes the page |
| page | Vitamin K | changes the page |
| page | Minerals10 of 14 shown | changes the page |
| page | Calcium | changes the page |
| page | Chromium | changes the page |
| page | Copper | changes the page |
| page | Fluoride | changes the page |
| page | Iodine | changes the page |
| page | Iron | changes the page |
| page | Magnesium | changes the page |
| page | Manganese | changes the page |
| page | Molybdenum | changes the page |
| page | Phosphorus | changes the page |
| page | Potassium | changes the page |
| page | Selenium | changes the page |
| page | Sodium | changes the page |
| page | Zinc | changes the page |
| page | SAVE NUTRIENTS | changes the page |
| page | EDIT THEIR TARGETS | goes to /targets |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/more/fasting`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: the fasting timer | goes to /support?topic=fasting |
| page | START A FAST | opens “Start a fast” |
| dialog of “START A FAST” | Close | closes the dialog |
| dialog of “START A FAST” | 12:12Half the day, most of it overnight | changes the page |
| dialog of “START A FAST” | 14:10A late breakfast or an early dinner | changes the page |
| dialog of “START A FAST” | 16:8Often noon to 8 PM for meals | already chosen |
| dialog of “START A FAST” | 18:6Two meals, close together | changes the page |
| dialog of “START A FAST” | 20:4One short stretch for food | changes the page |
| dialog of “START A FAST” | 23:1One meal a day | changes the page |
| dialog of “START A FAST” | 24 hoursDinner to dinner, or lunch to lunch | changes the page |
| dialog of “START A FAST” | 36 hoursOne evening to the morning after next | changes the page |
| dialog of “START A FAST” | Own lengthFrom 1 to 72 hours | changes the page |
| dialog of “START A FAST” | CANCEL | closes the dialog |
| dialog of “START A FAST” | START | fasting.start: committed |
| page | 12:12 Half the day, most of it overnight | opens “Start a fast” |
| page | 14:10 A late breakfast or an early dinner | opens “Start a fast” |
| page | 16:8 Often noon to 8 PM for meals | opens “Start a fast” |
| page | 18:6 Two meals, close together | opens “Start a fast” |
| page | 20:4 One short stretch for food | opens “Start a fast” |
| page | 23:1 One meal a day | opens “Start a fast” |
| page | 24 hours Dinner to dinner, or lunch to lunch | opens “Start a fast” |
| page | 36 hours One evening to the morning after next | opens “Start a fast” |
| page | Own length From 1 to 72 hours | opens “Start a fast” |
| page | Edit the fast of Sat, Nov 14, 2026, 9:12 PM | opens “Edit fast” |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | Close | closes the dialog |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 12:12Half the day, most of it overnight | already chosen |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 14:10A late breakfast or an early dinner | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 16:8Often noon to 8 PM for meals | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 18:6Two meals, close together | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 20:4One short stretch for food | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 23:1One meal a day | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 24 hoursDinner to dinner, or lunch to lunch | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | 36 hoursOne evening to the morning after next | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | Own lengthFrom 1 to 72 hours | changes the page |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | DELETE | opens “Delete this fast?” |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | CANCEL | closes the dialog |
| dialog of “Edit the fast of Sat, Nov 14, 2026, 9:12 PM” | SAVE | changes the page |
| page | SHOW OLDER FASTS | goes to /more/fasting?show=40 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/more/macros`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: the Macro Scheduler | goes to /support?topic=weekday-macros |
| page | your usual targets | goes to /targets |
| page | Monday | changes the page |
| page | Tuesday | changes the page |
| page | Wednesday | changes the page |
| page | Thursday | changes the page |
| page | Friday | changes the page |
| page | Saturday | changes the page |
| page | Sunday | changes the page |
| page | SAVE SCHEDULE | changes the page |
| page | CLEAR THE WEEK | opens “Clear the weekly schedule?” |
| dialog of “CLEAR THE WEEK” | Close | closes the dialog |
| dialog of “CLEAR THE WEEK” | Cancel | closes the dialog |
| dialog of “CLEAR THE WEEK” | Clear | macros.set_schedule: committed |
| page | Schedule history (4) | changes the page |
| page | NEW TEMPLATE | opens “New Template” |
| dialog of “NEW TEMPLATE” | Close | closes the dialog |
| dialog of “NEW TEMPLATE” | Macros | changes the page |
| dialog of “NEW TEMPLATE” | Start from a common split | changes the page |
| dialog of “NEW TEMPLATE” | CANCEL | closes the dialog |
| dialog of “NEW TEMPLATE” | SAVE TEMPLATE | changes the page |
| page | Edit Holiday meal | opens “Edit Template” |
| dialog of “Edit Holiday meal” | Close | closes the dialog |
| dialog of “Edit Holiday meal” | Macros | changes the page |
| dialog of “Edit Holiday meal” | CANCEL | closes the dialog |
| dialog of “Edit Holiday meal” | SAVE TEMPLATE | macros.save_template: committed |
| page | Archive Holiday meal | changes the page |
| page | Wed, Nov 18 | goes to /diary/2026-11-18 |
| page | Change the targets of Wed, Nov 18, 2026 | opens “Targets for This Day” |
| dialog of “Change the targets of Wed, Nov 18, 2026” | Close | closes the dialog |
| dialog of “Change the targets of Wed, Nov 18, 2026” | Your usual targetsWhat you set on the Targets page | already chosen |
| dialog of “Change the targets of Wed, Nov 18, 2026” | Holiday meal2,400 kcal | changes the page |
| dialog of “Change the targets of Wed, Nov 18, 2026” | Strength day1,950 kcal · 28% protein, 44% carbs, 28% fat | changes the page |
| dialog of “Change the targets of Wed, Nov 18, 2026” | Lower carb day30% protein, 35% carbs, 35% fat | changes the page |
| dialog of “Change the targets of Wed, Nov 18, 2026” | NEW TEMPLATE | opens “New Template” |
| dialog of “Change the targets of Wed, Nov 18, 2026” | OPEN THE MACRO SCHEDULER | closes the dialog |
| dialog of “Change the targets of Wed, Nov 18, 2026” | CANCEL | closes the dialog |
| dialog of “Change the targets of Wed, Nov 18, 2026” | SAVE | changes the page |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/more/referrals`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Copy message | changes the page |
| page | Start over | disabled: The message is as it started |
| page | Sharing | goes to /more/sharing |
| page | Share a recipe | goes to /more/sharing |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/more/sharing/preview/share-0003`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Back to Sharing | goes to /more/sharing |
| page | Previous day | goes to /more/sharing/preview/share-0003?date=2026-11-17 |
| page | General | already chosen |
| page | Carbohydrates | goes to /more/sharing/preview/share-0003?tab=carbohydrates |
| page | Lipids | goes to /more/sharing/preview/share-0003?tab=lipids |
| page | Protein | goes to /more/sharing/preview/share-0003?tab=protein |
| page | Vitamins | goes to /more/sharing/preview/share-0003?tab=vitamins |
| page | Minerals | goes to /more/sharing/preview/share-0003?tab=minerals |
| page | Show as table | changes the page |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/more/sharing`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: sharing with a professional | goes to /support?topic=invite |
| page | UPGRADE | goes to /plans |
| page | Review | moves to that part of the page |
| page | + ADD A FRIEND | opens “Add a friend” |
| dialog of “+ ADD A FRIEND” | Close | closes the dialog |
| dialog of “+ ADD A FRIEND” | SHARE A RECIPE | changes the page |
| dialog of “+ ADD A FRIEND” | OK | closes the dialog |
| page | SHARE A RECIPE | opens “Share a Recipe” |
| dialog of “SHARE A RECIPE” | Close | closes the dialog |
| dialog of “SHARE A RECIPE” | Recipe | changes the page |
| dialog of “SHARE A RECIPE” | CLOSE | closes the dialog |
| dialog of “SHARE A RECIPE” | COPY TEXT | changes the page |
| page | + FIND A PROFESSIONAL | opens “Invite a Professional” |
| dialog of “+ FIND A PROFESSIONAL” | Close | closes the dialog |
| dialog of “+ FIND A PROFESSIONAL” | Role | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | ARAlex Rivera | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | DGDr. Grace Park | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | DSDr. Samuel Okafor | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | ELErin Lindqvist | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | Food diaryEach food with its amount, and the nutrient totals of the day. | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | Nutrient targetsThe limits in effect each day. The reasons you wrote stay with you. | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | BiometricsOnly the measurements you pick below. | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | ExerciseActivities and minutes. | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | Day notesYour notes, word for word. | changes the page |
| dialog of “+ FIND A PROFESSIONAL” | CANCEL | closes the dialog |
| dialog of “+ FIND A PROFESSIONAL” | SEND INVITATION | changes the page |
| page | History and Mail notices (2) | changes the page |
| page | Preview what Ana Rivera sees | goes to /more/sharing/preview/share-0003 |
| page | Change what Ana Rivera sees | opens “Change What You Share” |
| dialog of “Change what Ana Rivera sees” | Close | closes the dialog |
| dialog of “Change what Ana Rivera sees” | Food diaryEach food with its amount, and the nutrient totals of the day. | changes the page |
| dialog of “Change what Ana Rivera sees” | Nutrient targetsThe limits in effect each day. The reasons you wrote stay with you. | changes the page |
| dialog of “Change what Ana Rivera sees” | BiometricsOnly the measurements you pick below. | changes the page |
| dialog of “Change what Ana Rivera sees” | Every measurement, including kinds you add later | changes the page |
| dialog of “Change what Ana Rivera sees” | Blood Pressure | changes the page |
| dialog of “Change what Ana Rivera sees” | Weight | changes the page |
| dialog of “Change what Ana Rivera sees” | Body Fat | changes the page |
| dialog of “Change what Ana Rivera sees” | Lean Mass | changes the page |
| dialog of “Change what Ana Rivera sees” | Body Water | changes the page |
| dialog of “Change what Ana Rivera sees” | Waist | changes the page |
| dialog of “Change what Ana Rivera sees” | Hips | changes the page |
| dialog of “Change what Ana Rivera sees” | Chest | changes the page |
| dialog of “Change what Ana Rivera sees” | Neck | changes the page |
| dialog of “Change what Ana Rivera sees” | Upper Arm | changes the page |
| dialog of “Change what Ana Rivera sees” | Thigh | changes the page |
| dialog of “Change what Ana Rivera sees” | Body Temperature | changes the page |
| dialog of “Change what Ana Rivera sees” | Resting Heart Rate | changes the page |
| dialog of “Change what Ana Rivera sees” | Heart Rate Variability | changes the page |
| dialog of “Change what Ana Rivera sees” | Oxygen Saturation | changes the page |
| dialog of “Change what Ana Rivera sees” | Respiratory Rate | changes the page |
| dialog of “Change what Ana Rivera sees” | VO2 Max | changes the page |
| dialog of “Change what Ana Rivera sees” | Steps | changes the page |
| dialog of “Change what Ana Rivera sees” | Blood Glucose | changes the page |
| dialog of “Change what Ana Rivera sees” | HbA1c | changes the page |
| dialog of “Change what Ana Rivera sees” | Blood Ketones | changes the page |
| dialog of “Change what Ana Rivera sees” | Total Cholesterol | changes the page |
| dialog of “Change what Ana Rivera sees” | LDL Cholesterol | changes the page |
| dialog of “Change what Ana Rivera sees” | HDL Cholesterol | changes the page |
| dialog of “Change what Ana Rivera sees” | Triglycerides | changes the page |
| dialog of “Change what Ana Rivera sees” | Vitamin D (25-OH) | changes the page |
| dialog of “Change what Ana Rivera sees” | Vitamin B12 (Serum) | changes the page |
| dialog of “Change what Ana Rivera sees” | Ferritin | changes the page |
| dialog of “Change what Ana Rivera sees” | Iron (Serum) | changes the page |
| dialog of “Change what Ana Rivera sees” | Hemoglobin | changes the page |
| dialog of “Change what Ana Rivera sees” | TSH | changes the page |
| dialog of “Change what Ana Rivera sees” | Creatinine | changes the page |
| dialog of “Change what Ana Rivera sees” | Uric Acid | changes the page |
| dialog of “Change what Ana Rivera sees” | C-Reactive Protein | changes the page |
| dialog of “Change what Ana Rivera sees” | Sleep | changes the page |
| dialog of “Change what Ana Rivera sees” | Sleep Quality | changes the page |
| dialog of “Change what Ana Rivera sees” | Mood | changes the page |
| dialog of “Change what Ana Rivera sees” | Energy Level | changes the page |
| dialog of “Change what Ana Rivera sees” | Stress | changes the page |
| dialog of “Change what Ana Rivera sees” | Pain | changes the page |
| dialog of “Change what Ana Rivera sees” | Bristol Stool Type | changes the page |
| dialog of “Change what Ana Rivera sees” | Plank Hold | changes the page |
| dialog of “Change what Ana Rivera sees” | Grip Strength | changes the page |
| dialog of “Change what Ana Rivera sees” | Evening Screen Time | changes the page |
| dialog of “Change what Ana Rivera sees” | ExerciseActivities and minutes. | changes the page |
| dialog of “Change what Ana Rivera sees” | Day notesYour notes, word for word. | changes the page |
| dialog of “Change what Ana Rivera sees” | CANCEL | closes the dialog |
| dialog of “Change what Ana Rivera sees” | SAVE CHANGES | shares.update_scope: invalid_arguments |
| page | End access | opens “End This Share?” |
| dialog of “End access” | Close | closes the dialog |
| dialog of “End access” | CANCEL | closes the dialog |
| dialog of “End access” | END ACCESS | shares.revoke: committed |
| page | Past shares (2) | changes the page |
| page | Accept the Potassium target | opens “Accept This Target?” |
| dialog of “Accept the Potassium target” | Close | closes the dialog |
| dialog of “Accept the Potassium target” | CANCEL | closes the dialog |
| dialog of “Accept the Potassium target” | ACCEPT TARGET | proposals.accept: committed |
| page | Decline the Potassium target | opens “Decline This Target?” |
| dialog of “Decline the Potassium target” | Close | closes the dialog |
| dialog of “Decline the Potassium target” | CANCEL | closes the dialog |
| dialog of “Decline the Potassium target” | DECLINE | proposals.decline: committed |
| page | SEE TARGETS | goes to /targets |
| page | Yes, I would take part | settings.update: committed |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/password`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | SEND THE LINK | changes the page |
| page | Back to your account | goes to /more/account |

## `/plans`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: plans and Gold | goes to /support?topic=plans |
| page | GET GOLD | opens “Pay for Gold” |
| dialog of “GET GOLD” | Close | closes the dialog |
| dialog of “GET GOLD” | OK | closes the dialog |
| page | GET PRO | opens “Morselog Pro” |
| dialog of “GET PRO” | Close | closes the dialog |
| dialog of “GET PRO” | OPEN SHARING | closes the dialog |
| dialog of “GET PRO” | OK | closes the dialog |
| page | Open: Food diary with up to 94 nutrients | goes to /diary/2026-11-18 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/signup`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | Show password | changes the page |
| page | I agree to the Terms of Service and the Privacy page | changes the page |
| page | Terms of Service | goes to /about/terms |
| page | Privacy | goes to /about/privacy |
| page | SIGN UP | changes the page |
| page | Log in | goes to /login |

## `/support`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | goes to /support?topic=time |
| page | MC Maya Chen | goes to /support?topic=time (1920, 1280 px) |
| page | How do I log what I ate? | goes to /support?topic=time |
| page | Open the diary | goes to /diary/2026-11-18 |
| page | I logged the wrong amount. Can I fix it? | goes to /support?topic=time |
| page | How do I repeat a meal? | goes to /support?topic=time |
| page | Custom Meals | goes to /foods/meals |
| page | How do Repeat Items work? | goes to /support?topic=time |
| page | Repeat Items | goes to /foods/repeat |
| page | Why can’t I change a day? | goes to /support?topic=time |
| page | How is burned energy worked out? | goes to /support?topic=time |
| page | Data Sources | goes to /about/sources |
| page | How does the fasting timer count? | goes to /support?topic=time |
| page | Fasting | goes to /more/fasting |
| page | My food is not in the list | goes to /support?topic=time |
| page | Custom Foods | goes to /foods/custom |
| page | How do I add a food of my own? | goes to /support?topic=time |
| page | What is a custom meal? | goes to /support?topic=time |
| page | What do “≥” and “n/a” mean? | goes to /support?topic=time |
| page | Charts | goes to /trends/charts |
| page | How do I add a recipe? | goes to /support?topic=time |
| page | Custom Recipes | goes to /foods/recipes |
| page | If I edit a recipe, do old days change? | goes to /support?topic=time |
| page | What does Suggest Food do? | goes to /support?topic=time |
| page | Suggest Food | goes to /foods/suggest |
| page | What can I ask the Oracle? | goes to /support?topic=time |
| page | Ask the Oracle | goes to /foods/finder |
| page | Where does a food’s name come from? | goes to /support?topic=time |
| page | Search Foods | goes to /foods/search |
| page | Where do my targets come from? | goes to /support?topic=time |
| page | Targets + Profile | goes to /targets |
| page | A target says “Professional”. What is that? | goes to /support?topic=time |
| page | Can training days have other macros? | goes to /support?topic=time |
| page | Macro Scheduler | goes to /more/macros |
| page | How does a weight goal set my energy? | goes to /support?topic=time |
| page | How do I share with my dietitian? | goes to /support?topic=time |
| page | Sharing | goes to /more/sharing |
| page | What exactly will they see? | goes to /support?topic=time |
| page | Can I share without my weight? | goes to /support?topic=time |
| page | How do I stop sharing? | goes to /support?topic=time |
| page | A professional proposed a target. Do I have to take it? | goes to /support?topic=time |
| page | What is on the Dashboard? | goes to /support?topic=time |
| page | Dashboard | goes to /dashboard |
| page | How do I follow one nutrient over time? | goes to /support?topic=time |
| page | What does the Nutrition Report average? | goes to /support?topic=time |
| page | Nutrition Report | goes to /trends/report |
| page | What is a snapshot? | goes to /support?topic=time |
| page | Snapshots | goes to /trends/snapshots |
| page | What can the coach tell me? | goes to /support?topic=time |
| page | Ask the coach | opens “Coach” |
| dialog of “Ask the coach” | Close | closes the dialog |
| dialog of “Ask the coach” | How well do I keep my diary? | goes to /dashboard |
| dialog of “Ask the coach” | What could I eat next? | goes to /dashboard |
| dialog of “Ask the coach” | Cheer me on | goes to /dashboard |
| dialog of “Ask the coach” | Sum up today | goes to /dashboard |
| dialog of “Ask the coach” | Do my goals still fit? | goes to /dashboard |
| dialog of “Ask the coach” | SEND | goes to /dashboard |
| dialog of “Ask the coach” | START OVER | goes to /dashboard |
| dialog of “Ask the coach” | CLOSE | closes the dialog |
| page | What is the weekly check-in? | goes to /support?topic=time |
| page | Check in | opens “Weekly Check-In” |
| dialog of “Check in” | Close | closes the dialog |
| dialog of “Check in” | 1,850 kcal a dayKeep the target you have | goes to /dashboard |
| dialog of “Check in” | 1,823 kcal a dayFor your present weight, by the formula the goal began with | goes to /dashboard |
| dialog of “Check in” | 1,936 kcal a dayFrom what you ate and how your weight moved: this would have kept the plan | goes to /dashboard |
| dialog of “Check in” | CANCEL | closes the dialog |
| dialog of “Check in” | CHECK IN | goals.check_in: committed |
| page | Can Morselog keep track of my cycle? | goes to /support?topic=time |
| page | Display Settings | goes to /more/display |
| page | What is Gold, and do I need it? | goes to /support?topic=time |
| page | Plans | goes to /plans |
| page | How do I get my records out? | goes to /support?topic=time |
| page | Your Account | goes to /more/account |
| page | What does Print Report put on paper? | goes to /support?topic=time |
| page | Print Report | goes to /trends/print |
| page | What can I change in Display Settings? | goes to /support?topic=time |
| page | How do I switch to pounds or milliliters? | goes to /support?topic=time |
| page | Can Morselog read my scale or watch? | goes to /support?topic=time |
| page | Sync a Device | goes to /more/devices |
| page | What does LOG OUT do? | goes to /support?topic=time |
| page | The date is not today’s | goes to /support?topic=time |
| page | Menu | goes to /support?topic=time (390 px) |
| page | MC | goes to /support?topic=time (390 px) |

## `/targets`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | goes to /targets?advanced=1 |
| page | MC Maya Chen | goes to /targets?advanced=1 (1920, 1280 px) |
| page | Help: where targets come from | goes to /support?topic=defaults |
| page | Show | goes to /targets?date=2026-11-18 |
| page | Edit | opens “Edit Energy and Macro Targets” |
| dialog of “Edit” | Close | closes the dialog |
| dialog of “Edit” | Macro mode | goes to /targets?advanced=1 |
| dialog of “Edit” | CANCEL | closes the dialog |
| dialog of “Edit” | SAVE TARGETS | goes to /targets?advanced=1 |
| page | SEE HOW IT ADDS UP | goes to /targets?advanced=1 |
| page | CHANGE ENERGY TARGET | opens “Edit Energy and Macro Targets” |
| page | Ratios | goes to /targets?advanced=1&macro=percent |
| page | Fixed Targets | goes to /targets?advanced=1&macro=grams |
| page | Keto Calculator | goes to /targets?advanced=1&macro=keto |
| page | Start from a common split | goes to /targets?advanced=1 |
| page | SAVE RATIOS | goes to /targets?advanced=1 |
| page | Advanced Settings | goes to /targets?advanced=1 |
| page | Net carbs | goes to /targets?advanced=1 |
| page | Total carbs | settings.update: committed |
| page | Fiber | settings.update: committed |
| page | Sugar alcohol | settings.update: committed |
| page | Allulose | settings.update: committed |
| page | Fructose | settings.update: committed |
| page | Exercise raises the target | settings.update: committed |
| page | DIFFERENT TARGETS FOR DIFFERENT WEEKDAYS | goes to /more/macros |
| page | Check in | opens “Weekly Check-In” |
| dialog of “Check in” | Close | closes the dialog |
| dialog of “Check in” | 1,850 kcal a dayKeep the target you have | goes to /targets?advanced=1 |
| dialog of “Check in” | 1,823 kcal a dayFor your present weight, by the formula the goal began with | goes to /targets?advanced=1 |
| dialog of “Check in” | 1,936 kcal a dayFrom what you ate and how your weight moved: this would have kept the plan | goes to /targets?advanced=1 |
| dialog of “Check in” | CANCEL | closes the dialog |
| dialog of “Check in” | CHECK IN | goals.check_in: committed |
| page | Add weight | opens “Add Biometric” |
| dialog of “Add weight” | Close | closes the dialog |
| dialog of “Add weight” | Back | goes to /targets?advanced=1 |
| dialog of “Add weight” | Unit | goes to /targets?advanced=1 |
| dialog of “Add weight” | Diary group | goes to /targets?advanced=1 |
| dialog of “Add weight” | CANCEL | closes the dialog |
| dialog of “Add weight” | ADD TO DIARY | goes to /targets?advanced=1 |
| page | Show as table | goes to /targets?advanced=1 |
| page | Update present weight | opens “Add Biometric” |
| page | Update goal weight | opens “Set a Weight Goal” |
| dialog of “Update goal weight” | Close | closes the dialog |
| dialog of “Update goal weight” | CANCEL | closes the dialog |
| dialog of “Update goal weight” | SAVE GOAL | goals.set: committed |
| page | Update weekly rate | opens “Set a Weight Goal” |
| page | Work out the energy again | opens “Set a Weight Goal” |
| page | END THIS GOAL | opens “End This Goal” |
| dialog of “END THIS GOAL” | Close | closes the dialog |
| dialog of “END THIS GOAL” | 1,878 kcalThe energy that keeps your present weight before exercise | goes to /targets?advanced=1 |
| dialog of “END THIS GOAL” | 1,850 kcalLeave the target as it is | goes to /targets?advanced=1 |
| dialog of “END THIS GOAL” | CANCEL | closes the dialog |
| dialog of “END THIS GOAL” | END GOAL | goals.end: committed |
| page | Earlier goals (1) | goes to /targets?advanced=1 |
| page | Update baseline activity | opens “Baseline Activity” |
| dialog of “Update baseline activity” | Close | closes the dialog |
| dialog of “Update baseline activity” | NoneCount only the energy of a body at rest and what you log. | goes to /targets?advanced=1 |
| dialog of “Update baseline activity” | Sedentary, +273 kcalA desk job, driving, and little walking. | goes to /targets?advanced=1 |
| dialog of “Update baseline activity” | Lightly active, +512 kcalStanding or walking for part of the day. | goes to /targets?advanced=1 |
| dialog of “Update baseline activity” | Moderately active, +751 kcalOn the move for much of the day. | goes to /targets?advanced=1 |
| dialog of “Update baseline activity” | Very active, +990 kcalPhysical work, or hard training on most days. | goes to /targets?advanced=1 |
| dialog of “Update baseline activity” | CANCEL | closes the dialog |
| dialog of “Update baseline activity” | SAVE | closes the dialog |
| page | Worked out | goes to /targets?advanced=1 |
| page | Your own | goes to /targets?advanced=1 |
| page | Count the energy of digestion | settings.update: committed |
| page | See devices | goes to /more/devices |
| page | General | goes to /targets?advanced=1&tab=general |
| page | Vitamins | goes to /targets?advanced=1&tab=vitamins |
| page | Minerals | goes to /targets?advanced=1&tab=minerals |
| page | Carbohydrates | goes to /targets?advanced=1&tab=carbohydrates |
| page | Lipids | goes to /targets?advanced=1&tab=lipids |
| page | Protein | goes to /targets?advanced=1&tab=protein |
| page | Edit energy target | opens “Edit Energy and Macro Targets” |
| page | Show Energy in the diary | settings.update: committed |
| page | Where the default targets come from | goes to /targets?advanced=1 |
| page | Female | goes to /targets?advanced=1 |
| page | Male | goes to /targets?advanced=1 |
| page | ADD A PERIOD | goes to /targets?advanced=1 |
| page | Birth month | goes to /targets?advanced=1 |
| page | Birth day | goes to /targets?advanced=1 |
| page | Height, feet | goes to /targets?advanced=1 |
| page | Height, inches | goes to /targets?advanced=1 |
| page | Activity level | goes to /targets?advanced=1 |
| page | Update weight | opens “Add Biometric” |
| page | Update body fat | opens “Body Fat” |
| dialog of “Update body fat” | Close | closes the dialog |
| dialog of “Update body fat” | Your latest reading, or an estimateA body fat reading under Biometrics is used first; with | goes to /targets?advanced=1 |
| dialog of “Update body fat” | Enter a numberFrom a scale, calipers or a scan, between 2 and 75%. | goes to /targets?advanced=1 |
| dialog of “Update body fat” | CANCEL | closes the dialog |
| dialog of “Update body fat” | SAVE | profile.update: committed |
| page | kg, cm, °C | goes to /targets?advanced=1 |
| page | lb, in, °F | goes to /targets?advanced=1 |
| page | stone, cm, °C | goes to /targets?advanced=1 |
| page | mg/dL | goes to /targets?advanced=1 |
| page | mmol/L | goes to /targets?advanced=1 |
| page | Time zone | goes to /targets?advanced=1 |
| page | SAVE PROFILE | goes to /targets?advanced=1 |
| page | Menu | goes to /targets?advanced=1 (390 px) |
| page | MC | goes to /targets?advanced=1 (390 px) |

## `/trends/charts`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: charts | goes to /support?topic=charts |
| page | Period | goes to /trends/charts?period=7 |
| page | Days counted | goes to /trends/charts?period=28&days=completed |
| page | Add a chart | goes to /trends/charts?period=28&charts=m:body_fat,energy,m:weight,protein,fiber,sodium,m:blood_pressure,ex… |
| page | Remove the Energy chart | goes to /trends/charts?period=28&charts=m:weight,protein,fiber,sodium,m:blood_pressure,exercise,water-logged |
| page | Show as table | changes the page |
| page | Remove the Weight chart | goes to /trends/charts?period=28&charts=energy,protein,fiber,sodium,m:blood_pressure,exercise,water-logged |
| page | Remove the Protein chart | goes to /trends/charts?period=28&charts=energy,m:weight,fiber,sodium,m:blood_pressure,exercise,water-logged |
| page | Remove the Fiber chart | goes to /trends/charts?period=28&charts=energy,m:weight,protein,sodium,m:blood_pressure,exercise,water-logged |
| page | Remove the Sodium chart | goes to /trends/charts?period=28&charts=energy,m:weight,protein,fiber,m:blood_pressure,exercise,water-logged |
| page | Remove the Blood Pressure chart | goes to /trends/charts?period=28&charts=energy,m:weight,protein,fiber,sodium,exercise,water-logged |
| page | Remove the Exercise energy chart | goes to /trends/charts?period=28&charts=energy,m:weight,protein,fiber,sodium,m:blood_pressure,water-logged |
| page | Remove the Water logged chart | goes to /trends/charts?period=28&charts=energy,m:weight,protein,fiber,sodium,m:blood_pressure,exercise |
| page | Nutrition Report | goes to /trends/report?period=28 |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/trends/print`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: the Print Report | goes to /support?topic=print |
| page | PRINT | changes the page |
| page | Period | goes to /trends/print?period=7 |
| page | Days counted | goes to /trends/print?period=28&days=completed |
| page | Overview | goes to /trends/print?parts=nutrients,measures,days |
| page | Nutrient averages | goes to /trends/print?parts=overview,measures,days |
| page | Scores and balances | goes to /trends/print?parts=overview,nutrients,scores,measures,days |
| page | Body measures | goes to /trends/print?parts=overview,nutrients,days |
| page | Daily totals | goes to /trends/print?parts=overview,nutrients,measures |
| page | Foods and notes | goes to /trends/print?parts=overview,nutrients,measures,days,foods |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/trends/report`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: the Nutrition Report | goes to /support?topic=report |
| page | EXPORT | opens “Export Your Records” |
| dialog of “EXPORT” | Close | closes the dialog |
| dialog of “EXPORT” | What to export | changes the page |
| dialog of “EXPORT” | Nutrient columns | changes the page |
| dialog of “EXPORT” | COPY | closes the dialog |
| dialog of “EXPORT” | DOWNLOAD | downloads a file |
| page | PRINT | goes to /trends/print?period=28 |
| page | Period | goes to /trends/report?period=7 |
| page | Days counted | goes to /trends/report?period=28&days=completed |
| page | Show all 94 nutrients | goes to /trends/report?all=1 |
| page | Energy | goes to /trends/charts?period=28&charts=energy |
| page | When does it stand there? | goes to /support?topic=missing-values |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |

## `/trends/snapshots`

| Where | Control | What followed |
| :--- | :--- | :--- |
| page | News | changes the page |
| page | MC Maya Chen | changes the page (1920, 1280 px) |
| page | Help: Snapshots | goes to /support?topic=snapshots |
| page | Two days | goes to /trends/snapshots?mode=day&a=2026-08-19&b=2026-11-18 |
| page | Two periods | goes to /trends/snapshots?mode=period&length=28&a=2026-08-19&b=2026-11-18 |
| page | Length of each period | goes to /trends/snapshots?mode=period&length=7&a=2026-08-19&b=2026-11-18 |
| page | Compare | goes to /trends/snapshots?mode=period&length=28&a=2026-08-19&b=2026-11-18 |
| page | FULL REPORT | goes to /trends/report?from=2026-07-23&to=2026-08-19 |
| page | ADD A BODY MEASURE | opens “Add Biometric” |
| dialog of “ADD A BODY MEASURE” | Close | closes the dialog |
| dialog of “ADD A BODY MEASURE” | MOST RECENT | goes to /diary/2026-11-18?add=biometric |
| dialog of “ADD A BODY MEASURE” | BROWSE ALL | goes to /diary/2026-11-18?add=biometric&tab=all |
| dialog of “ADD A BODY MEASURE” | ADD CUSTOM BIOMETRIC | goes to /diary/2026-11-18?add=biometric&tab=all |
| dialog of “ADD A BODY MEASURE” | All categories | goes to /diary/2026-11-18?add=biometric&tab=all |
| dialog of “ADD A BODY MEASURE” | Body | goes to /diary/2026-11-18?add=biometric&tab=all&group=body |
| dialog of “ADD A BODY MEASURE” | Cardio | goes to /diary/2026-11-18?add=biometric&tab=all&group=cardio |
| dialog of “ADD A BODY MEASURE” | Labs | goes to /diary/2026-11-18?add=biometric&tab=all&group=labs |
| dialog of “ADD A BODY MEASURE” | Mental | goes to /diary/2026-11-18?add=biometric&tab=all&group=mental |
| dialog of “ADD A BODY MEASURE” | Weight Body weight · kg or lb or st | goes to /diary/2026-11-18?add=biometric&tab=all&kind=weight |
| dialog of “ADD A BODY MEASURE” | CANCEL | closes the dialog |
| dialog of “ADD A BODY MEASURE” | ADD TO DIARY | disabled: Choose a measure first |
| page | Menu | changes the page (390 px) |
| page | MC | changes the page (390 px) |
