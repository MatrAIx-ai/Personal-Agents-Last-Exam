# The carried pages beside weather.gov's

Written by `node dev/site-check.cjs`. Each of the 1,018 pages of weather.gov that Rainshadow carries (Safety, Information, Education,
About and what lies behind them) was laid out twice in the same browser, 960 pixels wide: from the HTML, the style sheets
and the pictures collected from weather.gov on 30 and 31 December 2026, and as the App shows it. Every line of text of the
first was looked for in the second. Parts that open on a click were opened on both sides.

| | Lines of text | Share |
| --- | ---: | ---: |
| On weather.gov's pages | 75,909 | |
| Found on the App's, word for word | 75,703 | 99.7 % |
| of these, at the same distance from the left edge (14 pixels or less apart) | 75,245 | 99.4 % |
| in the same size | 75,663 | 99.9 % |
| in the same weight | 75,671 | 100.0 % |
| in the same colour | 75,653 | 99.9 % |

204 more lines stand on the App's page inside a longer one (a sentence that the site cuts in two at a sign or an address).
Not there: 2 (`/logorequest`: “Loading...”; `/wrn/181605-kilauea-volcanic-activity`: “Your browser does not support the video tag.”). Left out of the count is the site's
news strip of the day, in whose place the App shows its own clock's headline. Letters that the site itself stores wrongly
(“doesnâ€™t”) are read as they are meant on both sides.

21 pages have more than a tenth of their lines elsewhere: those of the Spotter's Field Guide, which the site sets wider than its
other pages; pages of the aviation program, whose web font was not collected and is another one in the original laid out
here; pages with a box in the place of a picture; and tables whose columns are as wide as their longest word: `/safety/lightning-posters` (38 %), `/spotterguide/tstorm_basics` (41 %), `/spotterguide/reports` (50 %), `/spotterguide/glossary_a` (51 %), `/spotterguide` (52 %), `/spotterguide/downbursts` (52 %), `/publications/aware-archive` (55 %), `/spotterguide/morehelp` (57 %), `/spotterguide/tor_basics` (64 %), `/aviation/aawu` (71 %), `/nwr/wfo_nwr` (71 %), `/aviation/cwsu` (73 %), `/spotterguide/safetyfirst` (75 %), `/marine/NOAAMarineSanctuary` (76 %), `/aviation/awc` (82 %), `/aviation/careers` (83 %), `/aviation/vaac` (83 %), `/nwr/special_needs` (84 %), `/safety/lightning-science` (87 %), `/aviation/resources` (88 %), `/fire` (88 %).

Page by page: `site-check.json` (lines, found, inside a longer line, at the same place, size, weight and colour; the height of the page and the
number of its pictures on both sides).
