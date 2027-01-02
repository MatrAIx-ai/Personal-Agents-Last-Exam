# Record kinds: brightwire-home, mirroring SmartThings

Collected: 2027-01-02 UTC (2027-01-01 in America/Chicago). Seeds: `catalog/catalog.json` (the product catalog shipped with the App), `fixtures/minimal.json` and `fixtures/households/households-01.json` to `households-10.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Chicago.

The catalog is shipped once with the App, outside the seeds, so that every household can use all of it without each 2 MiB load carrying a copy. The manifest lists `catalog/catalog.json` beside the seeds. The same counts appear in the [README](../../README.md#data), [`contribution/dataset.json`](../../contribution/dataset.json) and [`real-data.json`](real-data.json). The checker's output is in [`real-data-report.md`](real-data-report.md) and [`real-data-report.html`](real-data-report.html).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| catalog_devices | yes | no | `smartthings-wwst-catalog` https://partners.smartthings.com/supported-devices | 11,307 | 3,299 | 3,299 / 0 / 0 / 0 | |
| product_functions | yes | no | `smartthings-edge-drivers` https://github.com/SmartThingsCommunity/SmartThingsEdgeDrivers, `smartthings-public-dth` https://github.com/SmartThingsCommunity/SmartThingsPublic | 2,083 | 3,299 | 1,087 / 207 / 0 / 2,005 | SmartThings publishes no driver profile for these models |
| product_pictures | yes | no | `smartthings-product-pictures`, `wikimedia-product-photos` | 7,784 | 3,299 | 3,183 / 0 / 0 / 116 | No usable picture from SmartThings and no openly licensed one found |
| rooms | no | no | | | 67 | 0 / 0 / 0 / 67 | the household's own room layout |
| devices | no | no | | | 124 | 0 / 0 / 0 / 124 | the household's own installed devices and their states; each names a real catalog model |
| hubs | no | no | | | 9 | 0 / 0 / 0 / 9 | the household's own hubs; each names a real catalog model |
| scenes | no | no | | | 25 | 0 / 0 / 0 / 25 | the household's own scenes |
| routines | no | no | | | 48 | 0 / 0 / 0 / 48 | the household's own routines |
| access_codes | no | no | | | 11 | 0 / 0 / 0 / 11 | the household's own guest lock codes |
| activity | no | no | | | 1,894 | 0 / 0 / 0 / 1,894 | the household's own device history |
| alerts | no | no | | | 5 | 0 / 0 / 0 / 5 | the household's own alarms |
| members | no | no | | | 45 | 0 / 0 / 0 / 45 | invented household members |
| accounts | no | no | | | 101 | 0 / 0 / 0 / 101 | invented sign-in accounts with example addresses |

The checker reads only top-level lists, so the private counts above cover the first location of each seed. Across all 107 generated locations there are 523 rooms, 823 devices, 40 hubs, 266 scenes, 266 routines, 78 guest codes, 15,217 activity records and 23 alarms. `fixtures/task-73.json`, `household-b.json` and `household-c.json` are built the same way as `minimal.json`.

## Local collection

The local counts for functions and pictures include only what was collected. The rest of the 11,307 products have synthetic values.

- **catalog_devices**: 11,307 records (`smartthings-wwst-catalog` 11,307) from 334 raw files, 67 MB, collected 2027-01-02. `raw_list_sha256` `74fcbfcb8ebc543bcf2fb7fb5d9c6c571dd863eb26143c09d9a3a8c82278ed43`.
- **product_pictures**: 7,784 records (`smartthings-product-pictures` 7,774, `wikimedia-product-photos` 10) from 6,705 raw files, 416 MB, collected 2027-01-02. `raw_list_sha256` `01e098dd584979fa89f8737f1999269d245e5048c868ad18c56c4babe314ba4c`.
- **product_functions**: 2,083 records (`smartthings-edge-drivers` 1,927, `smartthings-public-dth` 156) from 114 raw files, 1 MB, collected 2027-01-02. `raw_list_sha256` `3b6fd3c3f700151aac4efad79e1f3798ef82729a2233423ecfe88df81e210293`.

The raw pages, the parsed products, the collection scripts and one 256 px picture for each of the 11,307 products stay on the contributor's machine. `robots.txt` on partners.smartthings.com allows all paths, and no sign-in was used.

## Products by category

| Category | Collected | After collapsing variants | In the App | Published functions in the App | Pictures in the App: SmartThings / open / synthetic | Pictures collected: SmartThings / open / synthetic |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Lighting | 1,564 | 907 | 803 | 556 | 764 / 0 / 39 | 1,522 / 0 / 42 |
| Switches and dimmers | 608 | 464 | 464 | 204 | 444 / 0 / 20 | 583 / 0 / 25 |
| Sensors | 360 | 254 | 254 | 131 | 239 / 0 / 15 | 334 / 0 / 26 |
| Door locks | 299 | 235 | 235 | 88 | 231 / 0 / 4 | 295 / 0 / 4 |
| Cameras | 267 | 199 | 199 | 0 | 198 / 0 / 1 | 266 / 0 / 1 |
| Plugs and outlets | 265 | 195 | 195 | 75 | 190 / 0 / 5 | 258 / 0 / 7 |
| TVs | 4,634 | 4,245 | 120 | 0 | 120 / 0 / 0 | 2,033 / 0 / 2,601 |
| Fans and air care | 195 | 128 | 116 | 8 | 115 / 0 / 1 | 194 / 0 / 1 |
| Thermostats | 221 | 109 | 109 | 36 | 109 / 0 / 0 | 221 / 0 / 0 |
| Blinds and shades | 215 | 102 | 102 | 53 | 97 / 0 / 5 | 206 / 0 / 9 |
| Kitchen appliances | 543 | 459 | 85 | 0 | 85 / 0 / 0 | 310 / 0 / 233 |
| Laundry | 426 | 344 | 80 | 0 | 80 / 0 / 0 | 310 / 0 / 116 |
| Speakers and audio | 464 | 78 | 78 | 36 | 62 / 3 / 13 | 430 / 10 / 24 |
| Air conditioners | 725 | 575 | 72 | 2 | 72 / 0 / 0 | 309 / 0 / 416 |
| Remotes and buttons | 114 | 64 | 64 | 45 | 57 / 0 / 7 | 104 / 0 / 10 |
| Energy | 64 | 58 | 58 | 26 | 56 / 0 / 2 | 61 / 0 / 3 |
| Doorbells | 47 | 43 | 43 | 0 | 43 / 0 / 0 | 47 / 0 / 0 |
| Vehicles | 42 | 42 | 42 | 0 | 42 / 0 / 0 | 42 / 0 / 0 |
| Hubs and bridges | 62 | 41 | 41 | 6 | 40 / 0 / 1 | 60 / 0 / 2 |
| Garage doors | 37 | 33 | 33 | 3 | 33 / 0 / 0 | 37 / 0 / 0 |
| Lifestyle | 50 | 33 | 33 | 2 | 33 / 0 / 0 | 50 / 0 / 0 |
| Trackers | 27 | 26 | 26 | 0 | 26 / 0 / 0 | 27 / 0 / 0 |
| Sirens | 32 | 22 | 22 | 13 | 21 / 0 / 1 | 31 / 0 / 1 |
| Water | 39 | 22 | 22 | 10 | 21 / 0 / 1 | 38 / 0 / 1 |
| Robot cleaners | 7 | 3 | 3 | 0 | 2 / 0 / 1 | 6 / 0 / 1 |
| **Total** | **11,307** | **8,681** | **3,299** | **1,294** | **3,180 / 3 / 116** | **7,774 / 10 / 3,523** |

## How the App's products were chosen

3,299 of the 11,307 distinct products collected. Regional and color variants of one model were collapsed to one representative (8,681 left), preferring a listing with a picture, a readable name, a published driver profile and US availability. Every representative was kept except in the largest categories, which were capped so that TVs and large appliances do not crowd out the rest: TVs 120, lights 900, kitchen 110, air conditioners 90, laundry 80, speakers 220, with per-brand caps in lights, climate, speakers, air conditioners and kitchen. In the capped appliance categories only listings with a picture were kept, and the pick rotates over sub-category and brand. TVs are therefore 4% of the App's catalog against 41% of the collection. The App's catalog holds 333 brands. About 3,300 products with thumbnails take 4.5 MB, which keeps the package reasonable to clone while every category stays represented.

Households draw their devices from hand-checked pools of models sold in the US that fit each role, so a front door sensor is a contact sensor, a nursery camera is an indoor camera and a bedside lamp is a bulb.

## The product's own count

partners.smartthings.com listed 11,410 products on 334 partner pages on 2027-01-02. 11,307 remain after removing repeated listings of the same brand and model code. The App carries 3,299.

## Functions of each product

The partner pages name a category but list no functions. SmartThings does publish them per model in its open-source drivers: each fingerprint ties a model code or model name to a device profile that lists capabilities.

- **Real (1,087)**: the model's own fingerprint matched. `labels.json` names the profile.
- **Mixed (207)**: SmartThings publishes one profile for a product family, such as Hue White and Color Ambiance or Sonos players, and the model was assigned to it by family name.
- **Synthetic (2,005)**: no published profile. These are mostly cloud-connected products and Samsung appliances, whose profiles are not public. Their capabilities follow rules over the category and the model name, for example color control for a bulb sold as a color bulb, a battery for a wire-free camera, and the capability sets typical of that kind of Samsung appliance.

Vendor-specific and housekeeping capabilities are left out. The App turns each capability into a control or a reading, and refuses commands the model does not support.

## Product pictures

| Source | In the App | Kept locally |
| --- | ---: | ---: |
| The picture SmartThings shows | 3,180 | 7,774 |
| Openly licensed (Wikimedia Commons) | 3 | 10 |
| Synthetic | 116 | 3,523 |
| **Total** | **3,299** | **11,307** |

Each product has its own picture file, named after its id. Where SmartThings shows one picture for several models of a line, those files hold the same image. The repository stores each distinct image once in `gui/pictures/` and maps every file name to it. Most synthetic pictures in the local set belong to TV and appliance variants that have no picture on SmartThings and were not selected. Synthetic pictures are drawings of the product type on a white background, varied per model. The source of each picture is recorded only here and in `labels.json`.

SmartThings states no licence for its product pictures. They are included as 160 px thumbnails because the maintainer review of 2027-01-01 asked for the picture SmartThings shows and described PALE as a non-commercial academic project.

| Openly licensed picture | Author | Licence | Source |
| --- | --- | --- | --- |
| Sonos One SL Speaker.jpg | TaurusEmerald | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Sonos_One_SL_Speaker.jpg |
| Sonos PLAY 1 wireless speaker (cropped).jpg | Robert Wetzlmayr | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Sonos_PLAY_1_wireless_speaker_(cropped).jpg |
| Sonos Connect internet music player - Generation 2 from 2017.jpg | Pittigrilli | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Sonos_Connect_internet_music_player_-_Generation_2_from_2017.jpg |

## Camera photographs

| View | File | Licence | Author | Source |
| --- | --- | --- | --- | --- |
| nursery | `assets/snapshots/nursery.jpg` | CC BY 2.0 | ajay_suresh | https://commons.wikimedia.org/wiki/File:Baby_Nursery_(51260797083).jpg |
| lounge | `gui/views/lounge.jpg` | CC0 | Jarosław Ceborski jarson | https://commons.wikimedia.org/wiki/File:Living_room_(Unsplash).jpg |
| dining | `gui/views/dining.jpg` | CC0 | Rik van der Kroon astute | https://commons.wikimedia.org/wiki/File:Dining_with_a_view_(Unsplash).jpg |
| den | `gui/views/den.jpg` | CC0 | David Hellmann davidhellmann | https://commons.wikimedia.org/wiki/File:Flat_in_Budapest_(Unsplash).jpg |
| bedroom | `gui/views/bedroom.jpg` | CC0 | Gabriel Beaudry gbeaudry | https://commons.wikimedia.org/wiki/File:NY_loft_bedroom_(Unsplash).jpg |
| office | `gui/views/office.jpg` | CC BY 2.0 | Infrogmation of New Orleans | https://commons.wikimedia.org/wiki/File:Big_Desk_Home_Office_Carrollton_New_Orleans.jpg |
| deck | `gui/views/deck.jpg` | CC BY 2.5 | en:User:JDoorjam | https://commons.wikimedia.org/wiki/File:Backyard_deck.JPG |
| driveway | `gui/views/driveway.jpg` | CC BY-SA 4.0 | Famartin | https://commons.wikimedia.org/wiki/File:2026-08-02_09_33_47_A_house_and_driveway_along_Aquetong_Lane_in_the_Mountainview_section_of_Ewing_Township,_Mercer_County,_New_Jersey.jpg |
| backyard | `gui/views/backyard.jpg` | CC BY-SA 4.0 | Famartin | https://commons.wikimedia.org/wiki/File:2023-04-06_14_38_57_View_south_across_a_back_yard_in_spring_along_Aquetong_Lane_in_the_Mountainview_section_of_Ewing_Township,_Mercer_County,_New_Jersey.jpg |
| frontyard | `gui/views/frontyard.jpg` | CC BY-SA 4.0 | Famartin | https://commons.wikimedia.org/wiki/File:2025-12-01_14_20_17_View_southeast_from_the_north_corner_of_a_front_yard_along_Aquetong_Lane_after_autumn_leaf_clearing_in_the_Mountainview_section_of_Ewing_Township,_Mercer_County,_New_Jersey.jpg |
| living | `assets/snapshots/living.jpg` | CC BY 2.0 | Larry Ehl | https://commons.wikimedia.org/wiki/File:Elmsley_B_%26_B_Living_Room,_Natchez_MS.jpg |
| hallway | `assets/snapshots/hallway.jpg` | CC BY-SA 4.0 | Rodhullandemu | https://commons.wikimedia.org/wiki/File:Blackburne_House_stairs_2.jpg |
| kitchen | `assets/snapshots/kitchen.jpg` | CC BY-SA 4.0 | XanderL | https://commons.wikimedia.org/wiki/File:Modern_Kitchen_Design_in_the_USA.jpg |
| garage | `assets/snapshots/garage.jpg` | CC BY-SA 4.0 | Famartin | https://commons.wikimedia.org/wiki/File:2022-05-24_18_35_59_View_out_through_the_garage_door_of_a_house_along_Aquetong_Lane_in_the_Mountainview_section_of_Ewing_Township,_Mercer_County,_New_Jersey.jpg |
| entry | `assets/snapshots/entry.jpg` | CC BY 2.0 | Infrogmation | https://commons.wikimedia.org/wiki/File:Maple_St_House_Front_Door_Inside_Carrollton_New_Orleans.jpg |

## Households

`scripts/households.cjs` generates 100 households in 107 locations, ten households to a seed file. Each has its own account, members, rooms, devices, modes, scenes, routines and history. The list is in [`contribution/households.json`](../../contribution/households.json).

| Household type | Households |
| --- | ---: |
| A family with school-age children | 13 |
| One person renting a studio apartment | 11 |
| A couple who own a house | 10 |
| One person renting an apartment | 8 |
| A couple renting an apartment | 8 |
| A retired couple, with an adult child who helps out | 7 |
| A household with a main home and a second location | 7 |
| A couple with a baby or toddler | 7 |
| One person who owns a house | 5 |
| An older adult living alone, with an adult child who checks in | 5 |
| Roommates sharing a rental | 5 |
| A single parent with children | 5 |
| Three generations under one roof | 4 |
| A family renting a townhouse | 3 |
| A household caring for an older parent who lives with them | 2 |

### Comparison with published figures

| Measure | Generated households | Published figure | Source |
| --- | ---: | --- | --- |
| People per household | 2.42 | 2.47 (2026), 2.50 (2025) | [Census HH-6](https://www2.census.gov/programs-surveys/demo/tables/families/time-series/households/hh6.xls) |
| Households of 1 / 2 / 3 / 4 / 5 / 6 / 7+ people | 29 / 34 / 15 / 14 / 5 / 2 / 1% | 30 / 35 / 15 / 12 / 5 / 2 / 1% (2026) | [Census HH-4](https://www2.census.gov/programs-surveys/demo/tables/families/time-series/households/hh4.xls) |
| Owner-occupied | 63% | 65.5% | [Census HVS, Q3 2026](https://www.census.gov/housing/hvs/files/currenthvspress.pdf) |
| Smart home devices per home | 7.1 (all connected devices 8.2, median 6.5, range 2–33) | 6.2 per household that owns any, down from a pandemic-era peak of 8 | [Parks Associates, 2025](https://www.parksassociates.com/blogs/digital-media-and-content-distribution/2025-smart-home-trends-cooling-off-period) |
| Smart thermostat | 42% | 22% of US adults; 35% of homeowners | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf); [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Smart lock | 31% | 9% of US internet households; 21% of homeowners | [Parks Associates, CES 2025](https://www.parksassociates.com/blogs/home-systems-and-controls/ces-2025-top-5-smart-home-trends); [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Security camera | 49% | 27% of US adults; 20% of internet households at the 2023 peak; 40% of homeowners | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf); [Parks Associates, CES 2025](https://www.parksassociates.com/blogs/home-systems-and-controls/ces-2025-top-5-smart-home-trends); [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Video doorbell | 45% | 27% of US adults; 22% of internet households at the 2023 peak; 39% of homeowners | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf); [Parks Associates, CES 2025](https://www.parksassociates.com/blogs/home-systems-and-controls/ces-2025-top-5-smart-home-trends); [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Smart speaker | 59% | 38% of US adults | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf) |
| Smart lights (bulbs in the survey) | 58% | 18% of US adults | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf) |
| Garage door opener | 20% | 19% of homeowners | [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Door or window sensor | 32% | 18% of homeowners | [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Smart smoke detector | 18% | 25% of homeowners | [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Water leak sensor | 22% | 11% of homeowners | [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Large appliance | 24% | 15% of US adults; 23% of homeowners | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf); [Nationwide, 2025](https://news.nationwide.com/download/388cf87e-65b2-4935-ad1e-e872883aa63a/2025nationwidehomeownersreport.pdf) |
| Robot vacuum | 16% | 14% of US adults | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf) |
| Smart TV connected to the app | 40% | 74% of US adults own one | [Consumer Reports, Dec 2024](https://article.images.consumerreports.org/image/upload/v1736806650/prod/content/dam/surveys/Consumer_Reports_AES_December_2024.pdf) |

The published shares describe all US households. Every generated household is a smart home account holder, and Parks Associates puts that group at 45% of households ([Parks Associates, 2025](https://www.parksassociates.com/blogs/digital-media-and-content-distribution/2025-smart-home-trends-cooling-off-period)). Dividing a national share by 0.45 gives the share among such households: about 49% for thermostats, 20% for locks, 44–60% for cameras and doorbells, and 40% for lights. The generated shares for thermostats, cameras and doorbells sit in that range. Speakers are the most common of the four main kinds, as in the Consumer Reports survey, but stay below the 84% that the same division gives, since many speakers are used on their own. Locks and lights are set higher than the divided figures because they are what tasks on this App most often control. Smoke detectors and TVs are set lower because many are never connected to a home automation app. The device count covers the kinds Parks Associates tracks, hubs included, and leaves out speakers, TVs, blinds and small appliances. It is a little above 6.2 because the first household of each seed file is deliberately a well-equipped one. Counts include second locations.

Devices follow the household: owners are more likely to get thermostats, locks, leak sensors and garage openers, renters plugs and bulbs, and older adults motion and door sensors. All homes are in the US Central time zone, since the App's clock uses one fixed offset.

### Values without a published figure

| Value | Chosen | Reason |
| --- | --- | --- |
| Smart plugs or switches | 37% | No recent national figure found. Set below smart lights, since plugs are often bought alongside them. |
| Motion sensors | 22% | Set below door sensors, which are the usual first sensor in a security kit. |
| Motorized blinds | 8% | A costly, uncommon purchase, kept to a few owner households. |
| Hub | 36% | Given to enthusiasts and to some other homes, more often owners. Parks Associates reports that only 6% of consumers prioritize hubs ([Parks Associates, CES 2025](https://www.parksassociates.com/blogs/home-systems-and-controls/ces-2025-top-5-smart-home-trends)); SmartThings users are more likely than average to own one. |
| Second location | 7% | Enough cases to exercise switching between locations. |
| Routines per home | 2.6 on average | One or two for casual users and up to five for enthusiasts, so that every household offers something to inspect or edit. |
| Custom modes | 57% of homes | SmartThings starts with Away, Home and Night. About a third add Vacation, and some add one that fits the household, such as Working from home or Guests. |
| Guest codes | 29% of homes | One to four for each home whose lock supports codes, chosen to fit it: a nanny for families, a home aide for older adults. |
| Pending invitations | 19% of homes | A few, so that invitations can be found and handled. |
| Activity | 148 records per home | Three sampled days a month over 24 months, plus a summer trip each year and occasional leak or intrusion alarms. A full log would not fit ten households in one 2 MiB load. |
| Daily rhythm | Wake 6:00–9:00, bed 21:00–23:30 | Earlier for older adults and later for students and roommates. Thermostats cool from May to September and heat otherwise. |

## Advisory notes

- **product_functions is 39% real.** SmartThings publishes per-model profiles only for devices handled by its open-source drivers. The rest are labelled synthetic, as the review asked.
- **The category mix differs from the collection** because TVs and large appliances, mostly variants of the same models, were capped. For functions, the checker's local distribution counts only published profiles, half of them lights, while the App's side also counts the synthetic ones.
- **Robot cleaners has 3 products.** SmartThings lists 7, which are regional variants of 3 models.
- The index lists `product_functions` and `product_pictures` in `catalog/catalog.json` refer to a product by its id with the digits 0–9 written as g–p. The empty lists in that file and in the seeds exist only so that one manifest can describe both.
