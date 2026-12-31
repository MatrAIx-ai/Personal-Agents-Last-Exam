# Where the prices come from

**Price levels in this version are synthetic.** The agreed fallback was ENERGY STAR data and manufacturers' list prices. ENERGY STAR publishes specifications but no prices, and no manufacturer price was collected, for the reasons below.

## The reference retailer

Nothing was collected from homedepot.com: no prices, text, images or saved pages. The site refuses automated readers, and its terms of use could not be read from here, so no clause is quoted. The price rule for that site therefore stays unconfirmed, and this version does not rely on it.

## Manufacturers' sites

The terms pages of 25 manufacturers were opened on 2026-12-30. Pages were saved outside the repository.

| Manufacturer | What its terms say about collecting |
| --- | --- |
| Estwing | "You may not access, use, or copy any portion of the Site or its content through the use of indexing agents, spiders, scrapers, bots, web crawlers, or other automated devices or mechanisms." |
| Filterbuy | Lists as prohibited: "Access, search, collect information from, or otherwise interact with the Site by "scraping," "crawling," or "spidering" the Site" |
| Gorilla | Lists as prohibited: "use any robot, spider, or other automatic device, process, or means to access the Site for any purpose, including monitoring or copying any of the material on the Site" |
| Greenworks | Lists as prohibited: "use any data mining, robots, or similar data-gathering and extraction tools in connection with the Websites" |
| Liberty Hardware | Prohibits "any robot, spider, site search/retrieval application or other manual or automatic device or process to retrieve, index, scrape, "data mine" or otherwise gather Service-related content or information" |
| National Hardware | Users must not "conduct any systematic or automated data collection activities on or in relation to our website" |
| Spyder | "These Terms permit you to use our Site for your personal, non-commercial use only." |
| Little Giant | "The materials may be used for informational and non-commercial purposes only." |
| Amerock, Brondell, Channellock, Eklind, Feit, First Alert, Fiskars, Flex Seal, GearWrench, Hickory Hardware, Klein Tools, Kreg, Milescraft, Suncast, Sun Joe, Wagner, Zinsser | The page that loaded had no clause permitting or prohibiting collection. Some were error or script-only pages. This is not permission. |

## What is used instead

- **Starting levels** are written by hand for each family in [scripts/catalogue](../../scripts/catalogue). For certified appliances and bulbs they follow the real model's size and type.
- **Monthly movement** follows eight real Consumer Price Index series from the U.S. Bureau of Labor Statistics ([bls-cpi.json](../../scripts/sources/bls-cpi.json)). October 2025 was not published and is interpolated. Some products that tasks refer to keep one fixed price.
- Products are labelled `mixed` when their specifications are real and their price is synthetic, and `synthetic` when both are invented.

To replace a level with a sourced one, change the family's price in `scripts/catalogue/`, record its URL and date here, and run `npm run build`.
