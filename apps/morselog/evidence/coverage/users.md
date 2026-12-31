# The hundred users

Written by `node tools/coverage.cjs --users`. Every number is counted from the files of `seeds/`; each of the 100 seeds was also loaded through real Core with the binding of its own user, and Core reported the same number of records (201,520 in all).

- 100 people in 10 cities, 201,520 records, 35.3 MB.
- 10 full diaries, from January 2025 to the clock of 2026-11-18.
- Days with food logged per person: 29 at least, 130 in the middle, 646 at most.
- Every person and every record is synthetic. The foods are real catalog foods, or dishes the person entered.

## By city

| City | People | Full diaries | Days logged | Foods logged | Readings | Exercise | All records |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| New York City | 10 | 1 | 1,870 | 20,174 | 1,852 | 827 | 24,594 |
| Los Angeles | 10 | 1 | 1,784 | 18,663 | 2,085 | 708 | 22,675 |
| Chicago | 10 | 1 | 1,801 | 15,232 | 1,889 | 716 | 18,563 |
| Houston | 10 | 1 | 1,812 | 14,232 | 1,947 | 773 | 17,777 |
| Phoenix | 10 | 1 | 1,581 | 15,579 | 2,170 | 802 | 19,900 |
| Philadelphia | 10 | 1 | 2,221 | 13,975 | 2,536 | 820 | 18,086 |
| San Antonio | 10 | 1 | 1,605 | 13,333 | 1,720 | 673 | 16,385 |
| San Diego | 10 | 1 | 1,704 | 15,038 | 1,941 | 992 | 19,011 |
| Dallas | 10 | 1 | 1,775 | 16,175 | 2,594 | 827 | 20,416 |
| San Jose | 10 | 1 | 1,959 | 19,967 | 2,335 | 726 | 24,113 |

## By kind of record

| Kind | Records | People who have any |
| :--- | ---: | ---: |
| entries | 162,368 | 100 |
| day notes and status | 5,920 | 100 |
| biometrics | 21,069 | 100 |
| exercise | 7,864 | 99 |
| water | 1,865 | 14 |
| custom foods | 726 | 100 |
| recipes | 75 | 20 |
| target versions | 258 | 100 |
| weight goals | 38 | 30 |
| saved meals | 59 | 24 |
| repeat items | 32 | 18 |
| favorites | 538 | 100 |
| grants | 81 | 53 |
| proposals | 44 | 33 |
| notices | 134 | 53 |
| macro templates | 16 | 5 |
| macro schedules | 10 | 5 |
| custom measures | 35 | 29 |
| fasts | 295 | 9 |
| day targets | 8 | 3 |
| periods | 85 | 5 |

## By month

| Month | People logging | Days logged | Foods | Readings | Exercise | Water | Everything else |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 18 | 356 | 3,544 | 319 | 129 | 24 | 459 |
| 2025-02 | 27 | 542 | 5,132 | 391 | 180 | 41 | 369 |
| 2025-03 | 33 | 787 | 7,334 | 608 | 262 | 47 | 449 |
| 2025-04 | 36 | 754 | 6,993 | 654 | 308 | 0 | 371 |
| 2025-05 | 31 | 603 | 5,694 | 641 | 281 | 42 | 326 |
| 2025-06 | 26 | 566 | 5,203 | 677 | 295 | 193 | 313 |
| 2025-07 | 29 | 601 | 5,301 | 720 | 261 | 126 | 250 |
| 2025-08 | 39 | 660 | 5,829 | 829 | 306 | 155 | 332 |
| 2025-09 | 44 | 703 | 6,388 | 917 | 320 | 24 | 426 |
| 2025-10 | 55 | 989 | 8,756 | 1,077 | 395 | 0 | 419 |
| 2025-11 | 56 | 935 | 8,309 | 1,127 | 359 | 0 | 393 |
| 2025-12 | 44 | 743 | 6,844 | 996 | 354 | 0 | 280 |
| 2026-01 | 51 | 875 | 7,931 | 1,203 | 364 | 4 | 436 |
| 2026-02 | 60 | 983 | 8,594 | 1,184 | 403 | 11 | 425 |
| 2026-03 | 68 | 1,232 | 10,414 | 1,394 | 503 | 48 | 517 |
| 2026-04 | 62 | 1,067 | 9,120 | 1,271 | 471 | 62 | 384 |
| 2026-05 | 57 | 931 | 8,299 | 1,195 | 422 | 96 | 344 |
| 2026-06 | 49 | 728 | 6,709 | 1,094 | 402 | 210 | 358 |
| 2026-07 | 41 | 630 | 5,950 | 1,037 | 343 | 305 | 279 |
| 2026-08 | 48 | 698 | 6,291 | 999 | 368 | 150 | 263 |
| 2026-09 | 61 | 919 | 7,876 | 994 | 412 | 110 | 309 |
| 2026-10 | 68 | 1,153 | 10,110 | 1,131 | 440 | 118 | 390 |
| 2026-11 | 55 | 657 | 5,747 | 611 | 286 | 99 | 227 |
| no date (own measures) | 0 | 0 | 0 | 0 | 0 | 0 | 35 |

## By person

| Person | City | Diet | First day | Last day | Days logged | Records | KB |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: | ---: |
| Miriam Adler (full diary) | New York City | kosher | 2025-01-05 | 2026-11-18 | 646 | 10,268 | 1697 |
| Delroy Campbell | New York City | Jamaican home cooking | 2025-03-31 | 2026-11-18 | 113 | 1,628 | 287 |
| Yesenia Peralta | New York City | Dominican, carb-counted | 2026-03-16 | 2026-11-03 | 113 | 1,672 | 280 |
| Kevin Hsu | New York City | high protein, Taiwanese food on weekends | 2025-09-08 | 2026-06-30 | 134 | 2,058 | 355 |
| Fatoumata Diallo | New York City | halal, West African | 2026-01-12 | 2026-11-17 | 158 | 1,443 | 232 |
| Sal Esposito | New York City | Italian American | 2025-02-17 | 2026-09-30 | 164 | 1,494 | 252 |
| Nina Volkova | New York City | Eastern European home food | 2025-10-06 | 2026-05-24 | 113 | 1,462 | 254 |
| Jordan Blake | New York City | vegan | 2025-06-16 | 2026-10-25 | 189 | 1,524 | 258 |
| Imani Brooks | New York City | pescatarian | 2026-05-25 | 2026-11-08 | 113 | 1,639 | 269 |
| Rafael Ortiz | New York City | Puerto Rican, renal diet | 2025-11-10 | 2026-11-17 | 127 | 1,406 | 244 |
| Maya Chen (full diary) | Los Angeles | home cooking, cutting back on salt | 2025-01-02 | 2026-11-18 | 621 | 10,473 | 1804 |
| Héctor Villalobos | Los Angeles | Mexican home cooking and family meal at the restaurant | 2025-09-15 | 2026-11-15 | 171 | 1,553 | 265 |
| Ji-woo Park | Los Angeles | Korean home food, lots of vegetables | 2026-02-23 | 2026-10-22 | 103 | 1,075 | 177 |
| Anahit Sarkisyan | Los Angeles | Armenian, Mediterranean | 2025-01-20 | 2026-07-10 | 129 | 1,584 | 267 |
| Marcus Dupree | Los Angeles | keto | 2026-06-01 | 2026-11-17 | 94 | 1,075 | 182 |
| Camila Reyes | Los Angeles | dining hall and her mother's Salvadoran food | 2025-09-25 | 2026-11-16 | 174 | 1,076 | 181 |
| Darius Farahani | Los Angeles | Persian, heart-healthy | 2025-03-03 | 2026-05-07 | 111 | 1,507 | 259 |
| Sloane Whitaker | Los Angeles | gluten-free | 2025-02-03 | 2026-10-29 | 145 | 1,430 | 242 |
| Teodoro Bautista | Los Angeles | Filipino | 2025-05-12 | 2026-11-17 | 148 | 1,850 | 325 |
| Brooke Lindgren | Los Angeles | vegetarian | 2026-05-04 | 2026-11-18 | 88 | 1,052 | 184 |
| Stan Kowalczyk (full diary) | Chicago | heart-healthy Midwestern and Polish | 2025-01-06 | 2026-11-18 | 632 | 7,330 | 1250 |
| Lupita Mendoza | Chicago | Mexican, small portions | 2026-01-06 | 2026-11-18 | 101 | 999 | 169 |
| DeShawn Harris | Chicago | fast food, changing | 2025-07-07 | 2026-11-16 | 148 | 1,095 | 189 |
| Siobhan Keane | Chicago | family dinners, less wine | 2025-01-06 | 2026-11-12 | 159 | 1,607 | 274 |
| Aisha Siddiqui | Chicago | halal, lower-carb Pakistani | 2025-07-14 | 2026-09-18 | 148 | 1,280 | 221 |
| Greta Lindholm | Chicago | small soft meals, fortified | 2026-02-09 | 2026-11-08 | 128 | 1,425 | 241 |
| Nick Pappas | Chicago | Greek, Orthodox fasting | 2025-03-03 | 2026-11-18 | 97 | 860 | 148 |
| Mei Fong Lau | Chicago | Cantonese home cooking, soft on meat | 2025-04-14 | 2026-11-14 | 144 | 1,616 | 268 |
| Tyler Novak | Chicago | frozen and delivery | 2025-08-25 | 2026-11-17 | 140 | 841 | 145 |
| Renée Baptiste | Chicago | low-FODMAP, Haitian | 2025-10-06 | 2026-06-14 | 104 | 1,510 | 258 |
| Linh Tran (full diary) | Houston | Vietnamese home cooking, less rice | 2025-01-02 | 2026-11-18 | 630 | 6,426 | 1087 |
| Earl Broussard | Houston | Cajun, salt counted | 2026-03-30 | 2026-11-18 | 108 | 1,323 | 223 |
| Adaeze Nwosu | Houston | Nigerian | 2026-06-15 | 2026-11-18 | 90 | 893 | 156 |
| Cody Ramsey | Houston | meat and gas station food | 2026-01-05 | 2026-10-24 | 114 | 1,033 | 170 |
| Marisol Garza | Houston | Tex-Mex, carb-aware | 2025-05-05 | 2026-11-18 | 173 | 1,865 | 319 |
| Hamza Qureshi | Houston | halal, student food | 2025-09-02 | 2026-11-13 | 166 | 1,074 | 182 |
| Gloria Jean Pruitt | Houston | soul food, kidney-friendly | 2025-02-10 | 2026-11-18 | 147 | 1,832 | 322 |
| Javier Montoya | Houston | Venezuelan | 2025-09-29 | 2026-11-13 | 158 | 1,475 | 251 |
| Corinne Kwan | Houston | time-restricted eating | 2025-08-18 | 2026-04-21 | 105 | 1,008 | 182 |
| Bill Hutchins | Houston | restaurants and hotel breakfasts | 2026-03-02 | 2026-11-17 | 121 | 848 | 144 |
| Walt Jorgensen (full diary) | Phoenix | kidney diet, Upper Midwest cooking | 2025-01-02 | 2026-11-18 | 639 | 9,618 | 1738 |
| Darlene Yazzie | Phoenix | Diné foods and Southwest home cooking | 2025-08-11 | 2026-11-16 | 181 | 1,691 | 288 |
| Jesús "Chuy" Acosta | Phoenix | Sonoran | 2025-07-21 | 2026-07-19 | 56 | 764 | 107 |
| Kayla Simmons | Phoenix | paleo | 2026-01-05 | 2026-10-04 | 110 | 1,262 | 215 |
| Linda Petrosky | Phoenix | low-acid, early dinners | 2025-01-13 | 2026-04-26 | 127 | 1,320 | 225 |
| Samir Haddad | Phoenix | Lebanese | 2026-02-10 | 2026-11-18 | 102 | 1,147 | 197 |
| Amber Delgado | Phoenix | WIC groceries and quick meals | 2026-03-09 | 2026-06-14 | 29 | 234 | 41 |
| Vern Toomey | Phoenix | soft, high-calorie, six small meals | 2025-11-17 | 2026-11-18 | 108 | 1,321 | 228 |
| Shreya Kulkarni | Phoenix | vegetarian, Maharashtrian | 2025-06-09 | 2026-08-29 | 128 | 1,114 | 189 |
| Mateo Quintero | Phoenix | vegan | 2025-07-28 | 2026-10-27 | 101 | 1,429 | 244 |
| Tasha Whitfield (full diary) | Philadelphia | high protein, soul food on Sundays | 2025-01-02 | 2026-11-18 | 627 | 4,774 | 796 |
| Frank DiNardo | Philadelphia | South Philly Italian | 2025-03-10 | 2026-11-17 | 406 | 2,161 | 361 |
| Shira Goldfarb | Philadelphia | kosher-style, low residue in flares | 2025-06-02 | 2026-07-12 | 123 | 1,671 | 290 |
| Malik Jennings | Philadelphia | dining hall and pantry | 2025-08-27 | 2026-11-18 | 155 | 874 | 147 |
| Oksana Bondarenko | Philadelphia | Ukrainian | 2025-01-27 | 2026-03-29 | 139 | 1,444 | 253 |
| Sokha Chea | Philadelphia | Cambodian | 2025-09-02 | 2026-10-11 | 124 | 1,045 | 181 |
| Caitlin Rourke | Philadelphia | vegetarian | 2025-02-03 | 2026-11-04 | 308 | 2,309 | 392 |
| Ellis Monroe | Philadelphia | DASH | 2026-02-02 | 2026-09-10 | 88 | 1,045 | 185 |
| Abby Stoltzfus | Philadelphia | Pennsylvania Dutch, carb-counted | 2025-08-04 | 2026-08-23 | 75 | 1,224 | 236 |
| Luis Figueroa | Philadelphia | bariatric stages, Puerto Rican | 2025-11-03 | 2026-11-17 | 176 | 1,539 | 264 |
| Beto Cantú (full diary) | San Antonio | Tex-Mex, lower carb on weekdays | 2025-01-06 | 2026-11-18 | 612 | 6,342 | 1063 |
| Alyssa Trujillo | San Antonio | base dining hall and meal prep | 2026-03-30 | 2026-11-18 | 111 | 1,086 | 189 |
| Carmen Villarreal | San Antonio | home-cooked Mexican American, low salt | 2025-09-22 | 2026-08-30 | 95 | 1,027 | 179 |
| Kyle Masterson | San Antonio | low carb, barbecue | 2025-08-18 | 2026-05-17 | 134 | 1,392 | 236 |
| Yvette Salinas | San Antonio | budget family cooking | 2025-01-13 | 2026-03-08 | 153 | 1,260 | 214 |
| Roy Esparza | San Antonio | simple, no fried food, no beer | 2026-01-05 | 2026-11-18 | 114 | 1,069 | 179 |
| Destiny Marroquin | San Antonio | whatever is between classes | 2025-10-13 | 2026-10-22 | 39 | 252 | 42 |
| Trish Hollis | San Antonio | Mediterranean | 2025-02-03 | 2026-06-20 | 92 | 976 | 165 |
| Omar Nasser | San Antonio | halal, Levantine | 2026-01-12 | 2026-10-03 | 101 | 1,222 | 212 |
| Gabriela Ochoa | San Antonio | high-protein, small and often | 2025-09-01 | 2026-05-24 | 154 | 1,759 | 298 |
| Kelsey Brandt (full diary) | San Diego | vegan | 2025-01-06 | 2026-11-18 | 613 | 7,815 | 1321 |
| Arnel Dela Cruz | San Diego | Filipino | 2025-08-11 | 2026-11-18 | 119 | 1,240 | 215 |
| Xochitl Rivas | San Diego | vegan Mexican | 2025-10-06 | 2026-06-07 | 75 | 706 | 120 |
| Dylan Shaw | San Diego | galley and gym | 2025-06-02 | 2026-10-11 | 90 | 671 | 112 |
| Bridget Calloway | San Diego | pescatarian | 2025-02-17 | 2026-06-30 | 151 | 1,776 | 298 |
| Fernando Cota | San Diego | northern Mexican, street food | 2025-09-29 | 2026-11-18 | 131 | 1,002 | 170 |
| Zahra Warsame | San Diego | halal, Somali | 2026-01-26 | 2026-11-15 | 124 | 1,034 | 172 |
| Ian Prescott | San Diego | ketogenic | 2025-03-03 | 2026-03-29 | 184 | 2,438 | 432 |
| Mia Tanaka-Lopez | San Diego | dairy-free, Japanese-Mexican family food | 2025-07-07 | 2026-08-23 | 67 | 553 | 94 |
| Ruth Abernathy | San Diego | small plates, old favourites | 2025-11-03 | 2026-11-12 | 150 | 1,776 | 309 |
| Priya Raghunathan (full diary) | Dallas | vegetarian, Tamil | 2025-01-20 | 2026-11-18 | 605 | 6,719 | 1154 |
| Jamal Whitlock | Dallas | barbecue, cutting salt | 2025-06-02 | 2026-05-17 | 153 | 1,483 | 255 |
| Selam Tesfaye | Dallas | Ethiopian Orthodox: vegan on fasting days | 2025-02-24 | 2026-04-12 | 114 | 1,163 | 196 |
| Brandon Keller | Dallas | high protein, takeout and steakhouses | 2025-03-17 | 2026-10-04 | 131 | 1,470 | 259 |
| Eun-ji Cho | Dallas | Korean, vegetables first | 2025-09-15 | 2026-05-21 | 108 | 1,267 | 213 |
| Dolores Zamora | Dallas | Mexican home cooking, measured tortillas | 2025-04-28 | 2026-11-18 | 142 | 1,907 | 329 |
| Cooper Hayes | Dallas | training table, gaining | 2026-01-12 | 2026-07-31 | 117 | 1,395 | 236 |
| Meredith Vance | Dallas | lean protein and vegetables, wine | 2025-01-27 | 2026-11-18 | 129 | 1,473 | 248 |
| Nilesh Shah | Dallas | Jain vegetarian, no root vegetables | 2025-02-10 | 2026-11-10 | 153 | 2,054 | 347 |
| Tonya Fields | Dallas | Southern, packed cooler | 2025-07-14 | 2026-10-25 | 123 | 1,485 | 252 |
| Harold Nakamura (full diary) | San Jose | Japanese American home cooking, reduced sodium | 2025-01-01 | 2026-11-18 | 642 | 9,889 | 1758 |
| Thuy-Anh Nguyen | San Jose | Vietnamese Buddhist vegetarian | 2025-10-06 | 2026-06-14 | 96 | 889 | 150 |
| Ricardo Salcedo | San Jose | Mexican, from the cooler and the truck | 2025-02-03 | 2026-11-13 | 168 | 1,633 | 270 |
| Ananya Banerjee | San Jose | Bengali, fish and rice, lactose-free | 2025-08-25 | 2026-11-17 | 145 | 1,575 | 275 |
| Gurpreet Sandhu | San Jose | Punjabi, mostly vegetarian at home | 2025-05-12 | 2026-11-17 | 162 | 1,945 | 337 |
| Winnie Cheung | San Jose | Cantonese, low fat | 2025-03-10 | 2026-06-28 | 153 | 1,842 | 305 |
| Alex Petrov | San Jose | the same four meals | 2025-01-13 | 2026-10-18 | 205 | 1,944 | 318 |
| Teresa Machado | San Jose | Azorean Portuguese | 2025-01-20 | 2026-11-14 | 144 | 1,531 | 255 |
| Jaylen Moore | San Jose | gluten-free on a budget | 2025-09-08 | 2026-04-12 | 117 | 1,196 | 209 |
| Farida Karimi | San Jose | halal, Afghan | 2025-04-14 | 2026-11-18 | 127 | 1,669 | 282 |
