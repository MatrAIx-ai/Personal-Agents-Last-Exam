# Record kinds: brightwire-home, mirroring SmartThings

Collected: 2026-12-27. Seed: `fixtures/minimal.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Chicago.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| catalog_devices | yes | no | `smartthings-wwst-catalog` (https://partners.smartthings.com/supported-devices) | 2,151 | 315 | 315 / 0 / 0 / 0 | |
| rooms | no | no | | | 6 | 0 / 0 / 0 / 6 | the household's own room layout |
| devices | no | no | | | 13 | 0 / 0 / 0 / 13 | the household's own installed devices (each references a real Works with SmartThings brand/model) |
| scenes | no | no | | | 1 | 0 / 0 / 0 / 1 | the household's own manual scenes |
| routines | no | no | | | 4 | 0 / 0 / 0 / 4 | the household's own automation routines |
| access_codes | no | no | | | 2 | 0 / 0 / 0 / 2 | the household's own guest lock codes |
| activity | no | no | | | 416 | 0 / 0 / 0 / 416 | the household's own device event history |
| alerts | no | no | | | 0 | 0 / 0 / 0 / 0 | the household's own sensor and security alerts |
| members | no | no | | | 4 | 0 / 0 / 0 / 4 | synthetic household members |

## Local collection

- **catalog_devices**: 2,151 deduplicated devices across the 10 smart-home categories (9,662 total products including TVs and large appliances), collected from 110 partner pages (111 raw files including `sitemap-0.xml`, 52.2 MB) on 2026-12-27.
- **raw_list_sha256**: `4cc3b0ee9ae64c0c66af9cc901a893a270dac75cb92778ad61288233261db7c7`

## How the seed was chosen from the local collection

320 real Works with SmartThings compatible devices selected across 10 smart-home categories (40 lights, 40 plugs_and_switches, 35 locks, 30 thermostats, 35 cameras, 40 sensors, 20 garage_door_openers, 30 blinds, 30 speakers, 20 hubs) from 2151 deduplicated compatible products parsed across 110 public partner pages on partners.smartthings.com (9,662 total products including TVs and large appliances). Within each category, devices were selected round-robin across alphabetically sorted brands to preserve brand diversity and ensure at least 20 real models per category.

## Product count beside the App's

- SmartThings Works with SmartThings partner catalogue (`partners.smartthings.com/supported-devices`, 334 partners; 110 sampled partner pages): **9,662 products** across all categories (**2,151** in the 10 smart-home categories), beside **315** curated devices in Brightwire's seed (20–40 per category, well above the 5-per-filter default).

## Camera room photographs

Six distinct real residential room interior photographs were sourced from Wikimedia Commons under permissive licences (Public Domain, CC BY 2.0, CC BY-SA 4.0) and saved at 640×360 JPEG in `assets/snapshots/`, with exact SHA-256 digests, authors, and licences recorded in `contribution/assets.catalog.json` and `contribution/dataset.json`:

| Asset ID | Room | File | Licence | Author | Source |
| --- | --- | --- | --- | --- | --- |
| snap-nursery | nursery | `assets/snapshots/nursery.jpg` | Public domain | NPS Photo | https://commons.wikimedia.org/wiki/File:360_view_of_Mrs._Sandburg%27s_Bedroom_(2a47eada-2d4c-4c54-8bce-8fe81c56e617)_(back).jpg |
| snap-living | living | `assets/snapshots/living.jpg` | CC BY 2.0 | Larry Ehl | https://commons.wikimedia.org/wiki/File:Elmsley_B_%26_B_Living_Room,_Natchez_MS.jpg |
| snap-hallway | hallway | `assets/snapshots/hallway.jpg` | CC BY-SA 4.0 | Rodhullandemu | https://commons.wikimedia.org/wiki/File:Blackburne_House_stairs_2.jpg |
| snap-kitchen | kitchen | `assets/snapshots/kitchen.jpg` | CC BY-SA 4.0 | XanderL | https://commons.wikimedia.org/wiki/File:Modern_Kitchen_Design_in_the_USA.jpg |
| snap-garage | garage | `assets/snapshots/garage.jpg` | CC BY-SA 4.0 | Famartin | https://commons.wikimedia.org/wiki/File:2022-05-24_18_35_59_View_out_through_the_garage_door_of_a_house_along_Aquetong_Lane_in_the_Mountainview_section_of_Ewing_Township,_Mercer_County,_New_Jersey.jpg |
| snap-entry | entry | `assets/snapshots/entry.jpg` | CC BY 2.0 | Infrogmation | https://commons.wikimedia.org/wiki/File:Maple_St_House_Front_Door_Inside_Carrollton_New_Orleans.jpg |
