"""Extract public restaurant facts from offline snapshots. Never fetch the site.

python3 scripts/collect-directory.py PATH_TO_LOCAL_ARCHIVE
Inputs: los-angeles.html, ot*.txt, profile*.txt, detail*.txt, holly*.txt, private2.txt, opentable-search.jpg,
opentable-venue.jpg.
Raw pages stay local. The export contains only facts and public business links.
"""
import argparse
import collections
import datetime
import hashlib
import html as markup
import json
import re
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
DATE = "2026-12-17"
CACHE = ROOT.parents[1] / ".artifacts" / "tablewise-directory"

# Condense unstructured parking copy to the business facts for this capture.
PARKING = {
    "71Above": "633 W Hope Pl garage, $18 for three hours with validation",
    "Bacari Silverlake": "Street and Curbstand valet",
    "Bavel": "Street parking",
    "Fleming's Steakhouse - LA": "LA Live East Garage, two hours validated",
    "Gwen": "Seward St valet, $15 or $17 by card",
    "Katsuya - L.A. Live": "L.A. LIVE self-parking",
    "La Boucherie": "7th St entrance between Figueroa and Francisco",
    "Mrs. Fish": "Valet Tue–Sat from 5 pm, $13 cash. Public lots nearby.",
    "Perch LA": "448 S Hill St valet or public lots around Pershing Square",
    "Redbird - Los Angeles": "114 E 2nd St valet",
    "Takami Sushi & Robata Restaurant": "Lebanon St valet, $12 until the last guest leaves",
    "TAO Asian Bistro - Los Angeles": "Validated parking $20 up to three hours, $25 thereafter",
    "Tsubaki": "Allison Ave valet, $8",
    "Angelini Osteria - Beverly Blvd": "Valet $9",
    "AOC - 3rd Street": "Metered street parking or valet",
    "chi SPACCA": "Free meters after 6 pm or valet $17",
    "Fabiolus Cucina": "Free rear lot for diners and theater guests",
    "L'Antica Pizzeria Da Michele": "Valet opposite entrance",
    "Majordōmo": "Naud St valet, $8",
    "Musso & Frank Grill": "Rear entrance off Cherokee Blvd",
    "The Factory Kitchen": "Valet and street parking",
    "Crossroads Kitchen - Melrose": "Limited street parking",
    "Drago Centro": "525 S Flower St garage, Level A valet and elevator. Four hours validated with white ticket.",
}


def normalized(name):
    text = unicodedata.normalize("NFKD", name).casefold()
    return re.sub("[^a-z0-9]", "", re.sub(r"^icon | - los angeles$", "", text))


def text_of(page):
    return re.sub(r"^L[0-9]+: *", "", page.read_text(), flags=re.M)


def find(pattern, text):
    m = re.search(pattern, text, flags=re.M)
    return m.group(1).strip() if m else None


def section(title, text):
    start = re.search("^## " + re.escape(title) + "$", text, flags=re.M)
    return re.split("^##(?: |$)", text[start.end():], maxsplit=1, flags=re.M)[0] if start else ""


def property_value(title, text):
    return find(r"^\s*\* " + re.escape(title) + r"\s+([^\n]+)", text)


def source_url(text):
    return find(r"\((https?://(?:www\.)?opentable\.com/[^\s]+)\)", text.splitlines()[0])


def tenth(value):
    return round(float(value) * 10)


def clean(data):
    return {k: v for k, v in data.items() if v not in (None, "", [], {})}


def cards(text):
    # The accessibility text renders '$$$$' for all price bands. Do not infer a band from it.
    for m in re.finditer(r"(?:†|^### )([^†】\n]+?)\s*([1-5]\.\d)\s+([\d,]+) reviews?\s+([^$\n]+)\${4}([^\n】]+?)(?=\s*Booked |\s+Find next |\n|】)", text, re.M):
        name, stars, count, cuisine, area = m.groups()
        name = re.sub(r"^(?:Icon |Award-winning )+", "", name.strip())
        booked = find(r"^\s*Booked ([0-9,]+) times?", text[m.end():m.end()+55])
        yield clean(dict(name=name, stars=tenth(stars), count=int(count.replace(",", "")),
                         cuisine=cuisine.strip(), area=area.strip(), booked=int(booked.replace(",", "")) if booked else None))


def ranked_cards(text):
    # Keep only numbered rows containing a short neighborhood value after
    # the count. Other, unnumbered cards can have long promotional copy here.
    pattern = (r"(?:†\d+ |^\d+\s+### )([^$\n†]+)\s*\${4}\s*•\s*([^\n•]+)"
               r"\s*•\s*([1-5](?:\.\d)?)\s*\(([\d,]+)\)\s*([^\n】]{1,65})(?=\n|】)")
    for name, cuisine, stars, count, area in re.findall(pattern, text, re.M):
        yield dict(name=name.strip(), cuisine=cuisine.strip(), stars=tenth(stars),
                   count=int(count.replace(",", "")), area=area.strip())


def directory(text):
    key = '"restaurants":['
    rows = json.JSONDecoder().raw_decode(text[text.index(key)+len(key)-1:])[0]
    for entry in rows:
        review = entry["statistics"]["reviews"]
        addr = entry["address"]
        address = ", ".join(filter(None, [addr["line1"], addr["line2"], addr["city"], addr["state"]+" "+addr["postCode"]]))
        coordinates = entry["coordinates"]
        url = next(link["link"] for link in entry["urls"].values() if isinstance(link, dict) and link.get("link"))
        profile = entry["photos"]["profile"]
        photo_url = profile["wideMlarge"]["url"] if profile else None
        yield clean(dict(restaurant_id=entry["restaurantId"], url=url, address=address, name=entry["name"],
                         area=entry["neighborhood"]["name"], cuisine=entry["primaryCuisine"]["name"],
                         band=entry["priceBand"]["priceBandId"], stars=tenth(review["ratings"]["overall"]["rating"]),
                         count=review["allTimeTextReviewCount"], booked=entry["statistics"]["recentReservationCount"],
                         lat=coordinates["latitude"], lon=coordinates["longitude"], photo_url=photo_url,
                         details={"dining_style": entry["diningStyle"]},
                         seating=[option for option, available in entry["features"].items() if available is True]))


def menus(page):
    menu = section("Menu", page)
    names = []
    if "Popular dishes" in menu:
        for name in re.findall(r"Image: ([^†】\n]+)†resizer.otstatic.com】", menu.split("Popular dishes", 1)[1][:1200]):
            if len(name) < 90 and re.search("^"+re.escape(name)+r"(?:\s*$|\$)", menu, re.M):
                names.append(name)
    items, group = [], None
    for line in menu.splitlines():
        heading = re.fullmatch(r"### (.{1,64})", line.strip())
        if heading:
            group = heading.group(1)
        m = re.fullmatch(r"(?:\* )?#### ([^$\n]{1,115})\$([\d,]+)\.(\d\d)", line.strip())
        if m:
            name = m.group(1).strip()
            cents = int(m.group(2).replace(",", ""))*100 + int(m.group(3))
            item = clean(dict(name=name, price_cents=cents, section=group))
            if item not in items:
                items.append(item)
    return list(dict.fromkeys(names)), items


def events(title, text):
    blocks = re.split(r"^\s*\*\s+### ", section(title, text), flags=re.M)[1:]
    for block in blocks:
        title_line = block.splitlines()[0].strip()
        price = re.search(r"^\$([\d,]+)\.(\d\d) per person", block, re.M)
        cost = (int(price.group(1).replace(",", ""))*100 + int(price.group(2))) if price else None
        days = find(r"^([A-Z][a-z]{2} \d{1,2}, \d{4} only|Multiple dates available)$", block)
        party = re.search(r"^(\d+) - (\d+) people$", block, re.M)
        prepay = bool(re.search("^Prepaid$", block, re.M))
        item = clean(dict(name=title_line, price_cents=cost, dates=days, prepaid=prepay if title == "Experiences" else None))
        group = re.search(r"^\$([\d,]+)\.(\d\d) per party", block, re.M)
        if group:
            item["party_price_cents"] = int(group.group(1).replace(",", ""))*100 + int(group.group(2))
        bounds = re.search(r"^\$([\d.]+) - \$([\d.]+) per person", block, re.M)
        if bounds:
            item.update(min_price_cents=round(100*float(bounds.group(1))), max_price_cents=round(100*float(bounds.group(2))))
        window = re.search(r"(?:[Cc]ancellations (?:less than |made within )|[Aa] |canceled )(\d+)(?:hrs| hours|-hour cancellation)", block)
        if window:
            item["cancel_hours"] = int(window.group(1))
            fee = re.search(r"\$(\d+)(?:pp| per person| fee per guest)", block[window.end():])
            if fee:
                item["cancel_fee_per_guest_cents"] = int(fee.group(1))*100
        if days == "Dec 31, 2026 only" and "full refund through Monday, December 28th" in block:
            item["full_refund_through"] = "2026-12-28"
        if party:
            item.update(min_party=int(party.group(1)), max_party=int(party.group(2)))
        # Redbird's generic card shows 1–40 but its event title and body both
        # restrict the private room to 12–40. Keep the event-specific terms.
        if title_line == "Christmas Eve Private Dining for 12 - 40 Guests" and "12–40 guests" in block:
            item["min_party"] = 12
        if days and days.endswith(" only"):
            item.update(date=datetime.datetime.strptime(days[:-5], "%b %d, %Y").date().isoformat())
        yield item


def profile(text):
    h = re.search(r"^# ([^\n]+)\s+(\$[^\n]+)\s+([^\n]+)\s+([^\n]+)", text, re.M)
    if not h:
        return
    name, price, cuisine, address = h.groups()
    fields = dict(hours="Hours of operation", cross_street="Cross street", dining_style="Dining style",
                  dress_code="Dress code", parking="Parking details", payment_options="Payment options",
                  cuisines="Cuisines", additional="Additional")
    details = clean({key: property_value(label, text) for key, label in fields.items()})
    if name in PARKING and "parking" in details:
        details["parking"] = PARKING[name]
    elif len(details.get("parking", "")) > 40:
        details.pop("parking")
    if "additional" in details:
        details["additional"] = ", ".join(dict.fromkeys(details["additional"].split(", ")))
    site = find(r"(https?://[^†】\s]+)", property_value("Website", text) or "")
    if site:
        url = urlsplit(site)
        site = urlunsplit((url.scheme, url.netloc, url.path, "", ""))
    phone = property_value("Phone number", text)
    if not phone:
        contact = property_value("Contact", text)
        if contact and re.fullmatch(r"\(\d{3}\) \d{3}-\d{4}", contact):
            phone = contact
    rooms = []
    facilities = property_value("Private party facilities", text) or ""
    # Drago lists three seated rooms and one reception-only space in prose.
    # Never use the standing event limit as a seated capacity.
    for title, capacity, standing in re.findall(
            r"– ([\w ]+): up to (\d+) (?:seated|guests)(?: / (\d+) standing)?(?! \(reception\))", facilities):
        rooms.append(clean(dict(name=title, capacity=int(capacity), standing=int(standing) if standing else None)))
    for room, minimum, capacity, standing in re.findall(
            r"^### (.+?)\s+(?:Up to |(\d+) - )(\d+) people(?: • (\d+) standing)?", section("Private dining", text), re.M):
        if room != "Custom inquiry":
            rooms.append(clean(dict(name=room, min_party=int(minimum) if minimum else None, capacity=int(capacity),
                                    standing=int(standing) if standing else None)))
    dishes, menu = menus(text)
    booked = find(r"^Booked ([\d,]+) times? today", text)
    return clean(dict(name=name.strip(), cuisine=cuisine.strip(), area=property_value("Neighborhood", text),
                      address=address.strip(), phone=phone, website=site, url=source_url(text),
                      booked=int(booked.replace(",", "")) if booked else None,
                      band={"$30 and under": 2, "$31 to $50": 3, "$50 and over": 4}.get(price),
                      details=details, menu=menu, dishes=dishes,
                      private_rooms=rooms, rooms=[r["capacity"] for r in rooms],
                      experiences=list(events("Experiences", text)), offers=list(events("Offers", text))))


def collect(archive):
    facts, sources = {}, {}
    def track(page, url):
        raw = page.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        sources[page.name] = dict(url=url, bytes=len(raw), sha256=digest, collected_at=DATE)
        return digest

    def merge(item, digest, strong=False):
        key = normalized(item["name"])
        row = facts.setdefault(key, {"source_hashes": [], "collected_at": DATE})
        if digest not in row["source_hashes"]:
            row["source_hashes"].append(digest)
        if "page_sha256" not in row or strong:
            row["page_sha256"] = digest
        if "details" in item:
            row.setdefault("details", {}).update(item.pop("details"))
        for k, v in item.items():
            if k in ("experiences", "offers") and k in row:
                row[k].extend(e for e in v if e not in row[k])
            elif k not in row or strong and k not in ("restaurant_id", "count", "booked", "stars"):
                row[k] = v

    for page in sorted(archive.glob("ot[0-9]*.txt")):
        text = text_of(page)
        digest = track(page, source_url(text))
        for item in cards(text):
            # The repeated Eagle Rock card conflicts with the other captures.
            if (item["name"], item["area"]) != ("Dunsmoor", "Eagle Rock"):
                merge(item, digest)
    page = archive / "los-angeles.html"
    html = page.read_text()
    digest = track(page, "https://www.opentable.com/open/los-angeles")
    for item in directory(html):
        row = facts.get(normalized(item["name"]), {})
        for name in ("count", "booked", "stars"):
            row.pop(name, None)
        merge(item, digest, True)
    for prefix in ("detail", "holly", "profile"):
        for page in sorted(archive.glob(prefix + "[0-9]*.txt")):
            text = text_of(page)
            item = profile(text)
            if item:
                digest = track(page, source_url(text))
                merge(item, digest, True)
    # Editorial notes on dated visits. These contain no reviewer identities or quotations.
    for name, required in {
        "ot2.txt": "43273942278acfc42a2db9c000f3235c1d17c458bce93ac9aa444001c4223925",
        "private2.txt": "64c8564d72ce3f664c553a0f95741577788b1bdc2ed526253501d06bf8154926"
    }.items():
        if hashlib.sha256((archive / name).read_bytes()).hexdigest() != required:
            raise ValueError(f"Review summaries require the original {name} capture.")
    summaries = {
        ("Fabiolus Cucina", "2026-11-21"): "The diner liked the lasagna and meatballs and could walk to the Pantages.",
        ("The Living Room at W Hollywood", "2026-11-20"): "A table away from the bar made conversation easy before a show.",
        ("La Nena Cantina - Hollywood", "2026-11-15"): "The buffet selection and live mariachi stood out on a return visit for a birthday.",
        ("Vala Kitchen", "2026-10-13"): "The diner planned another visit after a warm welcome and an enjoyable meal.",
    }
    for page in sorted(archive.glob("ot[0-9]*.txt")):
        text = text_of(page)
        for stars, day, name in re.findall(r"^([1-5]\.\d)\s+Dined on (\w+ \d+, 2026).*?More info\s+【\d+†([^$]+)\$", text, re.M|re.S):
            if normalized(name) not in facts:
                continue
            row = facts[normalized(name)]
            date = datetime.datetime.strptime(day, "%b %d, %Y").date().isoformat()
            summary = summaries.get((row["name"], date))
            row.setdefault("reviews", []).append(clean(dict(date=date, stars=tenth(stars), text=summary)))
            digest = sources[page.name]["sha256"]
            if digest not in row["source_hashes"]:
                row["source_hashes"].append(digest)
    page = archive / "private2.txt"
    # This file contains several public search excerpts. Take only the dated rating
    # from the Factory Kitchen profile. No guest names or quotations are retained.
    url = "https://www.opentable.com/restaurant/profile/112144/reserve"
    excerpt = page.read_text().split("("+url+")", 1)[1][:1000]
    result = re.search(r"Dined on (\w+ \d+, 2026)\s+1\. Overall (\d)\s+2\. Food (\d)\s+3\. Service (\d)\s+4\. Ambience (\d)", excerpt)
    if result:
        row = facts[normalized("The Factory Kitchen")]
        row["source_hashes"].append(track(page, url))
        date = datetime.datetime.strptime(result.group(1), "%B %d, %Y").date().isoformat()
        rating = dict(zip(("stars", "food", "service", "ambience"), map(tenth, result.groups()[1:])))
        row.setdefault("reviews", []).append(dict(date=date, **rating,
            text="Peperu was a highlight. The diner found the tagliolini too salty and the albacore bland."))
    # Only reviews with absolute visit dates. Two relative date labels are omitted.
    profile_image = archive / "opentable-venue.jpg"
    digest = track(profile_image, "https://www.opentable.com/r/javiers-dtla-los-angeles")
    if digest != "dd616db93df1bf575a2d4e07f283beccd8221a5983ebbd12cc30cbd60cb54036":
        raise ValueError("Expected the Javier's DTLA profile archived with the December 8 search.")
    sources[profile_image.name].update(collected_at="2026-12-09T00:12:52Z",
                                       aggregate=dict(stars=46, count=632, food=47, service=45, ambience=47, value=43))
    row = facts[normalized("Javier's DTLA")]
    row["source_hashes"].append(digest)
    # Day of November, overall, food, service, ambience. Distinct diners can
    # rate the same sitting identically. Keep each review as a separate fact.
    row["rating_snapshot"] = dict(date="2026-12-08", **sources[profile_image.name]["aggregate"])
    for day, stars, food, service, ambience, summary in [
        (30, 4, 4, 5, 5, "The diner liked the meal and service but found the music too loud."),
        (29, 5, 5, 5, 5, "The diner singled out the staff for making the visit enjoyable."),
        (28, 5, 5, 5, 5, "The setting, meal and service all drew praise."),
        (28, 5, 5, 5, 5, "Service was the highlight of a meal the diner also enjoyed."),
        (23, 5, 5, 5, 4, "The diner praised both the valet team and the waitstaff."),
        (21, 5, 5, 5, 5, "The diner mentioned prompt service, attractive plating and an attentive server."),
        (21, 5, 4, 3, 5, "One person covered both bar and tables. The diner wanted more Saturday staff."),
        (20, 5, 4, 5, 5, "The diner recommended the location for a Lakers game and praised the service.")
    ]:
        row.setdefault("reviews", []).append(dict(date=f"2026-11-{day}", stars=10*stars, food=10*food,
                                                   service=10*service, ambience=10*ambience, text=summary))
    rows = sorted(facts.values(),key=lambda r: ("lat" not in r, "url" not in r, "stars" not in r, r["name"].casefold()))
    return rows, sources


# Manual transcription of visible, enabled time buttons in the archived desktop
# search. Each line identifies one result card. The digest pins this single image.
SEARCH_IMAGE = "opentable-search.jpg"
SEARCH_SHA = "88500fe069844a74d93f006f6b54c61b13d3396a60280089dd5e0c5f35a50c8a"
SEARCH_URL = "https://www.opentable.com/s?dateTime=2026-12-08T19%3A00%3A00&covers=2&metroId=6"
# Name | selectable times | cuisine | neighborhood | price band | tenths, reviews, booked.
SEARCH_CARDS = """
Javier's DTLA|1800 1830 1900 1930 2000|Mexican|Downtown|3|46 632 105
Budonoki|1830 1845 1915 1930|Izakaya|East Hollywood|3|48 173 34
JOEY DTLA|1815 1845 1900 1915 1930|American|Downtown|3|46 845 132
Bacari Silverlake|1830 1845 1900 1915 1930|Mediterranean|Silver Lake|3|47 5156 191
Perch LA|1830 1845 1900 1915 1930|French American|Downtown|3|45 12628 222
71Above|1830 1845 1900 1915 1930|Contemporary American|Downtown|4|47 6763 75
Katsuya - L.A. Live|1830 1845 1900 1915 1930|Japanese|Downtown|3|44 2827 26
Tsubaki|1830 1845 1900 1915 1930|Japanese|Echo Park|3|47 431 20
Fixins Soul Kitchen|1830 1845 1900 1915 1930|Soul food|Downtown|2|47 5271 46
La Nena Cantina - Downtown LA|1830 1845 1900 1915 1930|Mexican|Downtown|3|45 61 40
Vespaio|1830 1845 1900 1915 1930|Italian|Downtown|3|45 2901 46
H&H Brazilian Steakhouse - Beverly Hills|1800 1830 1900 2000 2030|Brazilian Steakhouse|Beverly / Fairfax / La Brea / Third St.|2|45 231 24
Saffy's|1745 1815 2030 2045|Middle Eastern|East Hollywood|3|48 1702 73
Takami Sushi & Robata Restaurant|1730 1845 1900 1915 2000|Japanese|Downtown|3|45 3586 29
Florence by the Water|1830 1845 1900 1915 1930|Italian|Downtown|3|43 33 2
Fleming's Steakhouse - LA|1815 1845 1900 1915 2015|Steakhouse|Downtown|4|47 2355 61
Girl & the Goat L.A.|1830 1845 1900 1915 1945|Contemporary American|Downtown|3|46 4922 58
Massilia Grand DTLA|1700 1730 1900 1930 2000|French|Downtown|2|45 245 67
Rasarumah|1830 1845 1900 1915 1930|Southeast Asian|Westlake|3|48 60 40
Palma Ristorante|1830 1845 1900 1915 1930|Italian|Burbank|3|46 196 10
Umaya|1830 1845 1900 1915 1930|Japanese|Koreatown|4|46 100 -
TAO Asian Bistro - Los Angeles|1830 1845 1900 1915 1930|Asian|Hollywood|3|47 5082 143
KingChang LA|1830 1845 1900 1915 1930|Korean|Koreatown|3|48 59 8
H&H Brazilian Steakhouse - DTLA|1800 1830 1900 1930 2000|Brazilian Steakhouse|Downtown|3|43 288 18
Casa Dani|1830 1845 1900 1915 1930|Mediterranean|Century City|3|40 149 4
Mrs. Fish|1800 1845 1900 1915 1930|Japanese|Downtown|3|45 2141 45
Casa Ipanema|1800 1830 1900 1930 2000|Brazilian|Downtown|3|44 181 12
AC Bar & Bistro|1830 1845 1900 1915 1930|American|Downtown|3|43 73 1
Redbird - Los Angeles|1830 1845 1900 1915 1930|Contemporary American|Downtown|3|47 3475 38
Tacolina|1830 1845 1900 1915 1930|Mexican|Silver Lake|2|43 98 11
Mastro's Ocean Club - Downtown Los Angeles|1830 1845 1900 1915 1930|Steakhouse|Downtown|4|46 1150 61
Bestia|2045 2100|Italian|Downtown|3|47 9281 180
Antico Nuovo|1745 1800 2015 2030|Italian|Hollywood|3|47 1391 47
Bavel|2045 2100|Middle Eastern|Downtown|3|48 5758 162
Osteria Mozza|1730 1945 2000|Italian|Hollywood|4|48 8025 107
La Boucherie|1830 1845 1900 1915 1930|Steakhouse|Downtown|4|43 1602 29
Fogo de Chão - Los Angeles|1830 1845 1900 1915 1930|Steakhouse|Downtown|2|44 2240 47
Abernethy's|1815 1830|Central African|Downtown|3|44 1378 29
Ristorante Per L'Ora|1830 1845 1900 1915 1930|Italian|Downtown|2|45 371 15
Found Oyster|1830 1845 1900 1915 1930|Oyster Bar|East Hollywood|3|49 96 59
Cara Cara at Downtown LA Proper|1830 1845 1930 1945|Unspecified|Downtown|3|46 1988 67
Camélia|1830 1845 1900 1915 1930|French / Japanese|Arts District|4|45 660 48
Engine Co. No. 28|1800 1845 1900 1915 1930|American|Downtown|2|34 1540 3
Scarlett|1830 1845 2030 2045|Italian|Hollywood|3|43 250 72
The Factory Kitchen|1730 1845 1900 1915 1930|Italian|Downtown|3|47 3822 26
IKI Ramen + Sushi - Koreatown|1830 1845 1900 1915 1930|Japanese|Koreatown|2|48 15 12
The Little Room|1830 1845 1900 1915 1930|American|South Los Angeles|3|45 9 8
Boxwood at The London|1830 1845 1900 1915 1930|Californian|West Hollywood|3|44 1484 3
Eataly L.A. - Terra|1830 1845 1900 1915 1930|Italian|Century City|3|46 4155 56
Manuela|1745 1845 1900 1915 1930|Californian|Downtown|3|48 429 26
"""


# One-based card numbers in the same archived capture. The service shows
# five button positions, including disabled placeholders with no visible time.
ICONS = {2, 13, 29, 32, 33, 34, 35, 40}
AWARDS = {8, 19, 45}
DISABLED = {
    2: {3}, 13: {3}, 32: {1, 2, 3}, 33: {3}, 34: {1, 2, 3},
    35: {1, 3}, 38: {3, 4, 5}, 41: {3}, 44: {3},
}
BONUS_ALL = {15, 20, 21, 22, 28, 37, 39, 48}
BONUS_POSITIONS = {14: {1, 5}, 16: {1, 5}, 26: {1}, 43: {1}, 45: {1}, 49: {4, 5}}
HIGHLIGHTS = {
    6: "3 Course Dinner in the Dining Room",
    21: "Shunsai Sukiyaki Course",
    22: "With Love, TAO - Large Platter",
    26: "Mrs Fish Dinner and Perch Rooftop Experience",
    30: "Taco Tuesday at Tacolina",
    46: "IKI Omakase (K’town)",
    48: "🍸Girl Dinner ✨",
    49: "Terra Tasting Menu",
}


def observed_times(archive):
    image = archive / SEARCH_IMAGE
    if hashlib.sha256(image.read_bytes()).hexdigest() != SEARCH_SHA:
        raise ValueError("The time transcription is only valid for the original December 8 search image.")
    cards, filters = [], {}
    for position, line in enumerate(SEARCH_CARDS.strip().splitlines(), 1):
        name, shown, cuisine, area, band, totals = line.split("|")
        stars, count, booked = totals.split()
        filters[name] = clean(dict(cuisine=cuisine, area=area, band=int(band), stars=int(stars), count=int(count),
                                   booked=int(booked) if booked != "-" else None))
        times = [t[:2]+":"+t[2:] for t in shown.split()]
        disabled = DISABLED.get(position, set())
        if len(times) + len(disabled) != 5 or len(set(times)) != len(times):
            raise ValueError(f"Check the original time buttons for {name}")
        iterator = iter(times)
        buttons = [None if i in disabled else next(iterator) for i in range(1, 6)]
        badge = "Icon" if position in ICONS else "Award-winning" if position in AWARDS else None
        if position == 47:
            badge = "NEW"
        bonuses = {time: 2000 for i, time in enumerate(buttons, 1)
                   if time and (position in BONUS_ALL or i in BONUS_POSITIONS.get(position, set()))}
        cards.append(clean(dict(name=name, times=times, buttons=buttons, **filters[name], badge=badge,
                                times_left=len(times) if disabled else None, bonus_points=bonuses,
                                highlight=HIGHLIGHTS.get(position))))
    query = dict(page_sha256=SEARCH_SHA, source_id="opentable-search", collected_at="2026-12-09T00:12:52Z",
                 date="2026-12-08", party_size=2, query="19:00", count=751, cards=cards)
    return query, filters


def expand_directory(archive, rows, sources, search, filters):
    # Preserve all existing complete venue IDs. Never join by chain, prefix or
    # city alone. A search result has to agree on the name, area and cuisine.
    selected = [r for r in rows if r.get("url") and r.get("address") and r.get("area")]
    profiles = {r["name"]: r for r in selected}
    if len(profiles) != len(selected):
        raise ValueError("Ambiguous full profile names")
    partial = {r["name"]: r for r in rows if r["name"] not in profiles}
    if len(partial) + len(profiles) != len(rows):
        raise ValueError("Ambiguous directory cards")
    for card in search["cards"]:
        name = card["name"]
        facts = filters[name]
        earlier = profiles.get(name) or partial.pop(name, None)
        if earlier and any(earlier[k] != facts[k] for k in ("area", "cuisine")):
            raise ValueError(f"Conflicting branch in search for {name}")
        card["profile_name"] = name
        if name not in profiles:
            # Preserve the original snapshot totals together. Other captures
            # of the same card are only secondary source references.
            hashes = [SEARCH_SHA] + (earlier["source_hashes"] if earlier else [])
            selected.append(dict(name=name, **facts, collected_at=search["collected_at"][:10],
                                 page_sha256=SEARCH_SHA, source_hashes=hashes))
    selected.extend(partial.values())
    seen = {normalized(r["name"]) for r in selected}
    ranked = []
    for path in sorted(archive.glob("ot[0-9]*.txt")):
        digest = sources[path.name]["sha256"]
        for item in ranked_cards(text_of(path)):
            key = normalized(item["name"])
            if key in seen:
                continue
            seen.add(key)
            ranked.append(dict(**item, collected_at=DATE, page_sha256=digest, source_hashes=[digest]))
    selected.extend(sorted(ranked, key=lambda r: r["name"].casefold()))
    if len(seen) != len(selected):
        raise ValueError("Duplicate or ambiguous branch identity in expanded directory")
    return selected, len(ranked)


def query_and_results(raw):
    time = find(r'"availabilityTime":"[^"]+T(\d{2}:\d{2})', raw)
    day = find(r'"availabilityDate":"([\d-]+)T', raw)
    party = int(find(r'"availabilityPartySize":(\d+)', raw))
    total = int(find(r'(\d+) Restaurants open in Los Angeles', raw))
    query = dict(date=day, time=time, party_size=party, total=total)
    unavailable = []
    for rid, body in re.findall(r'<li data-rid="(\d+)"(.*?)</li>', raw, re.S):
        if 'data-test="time-slots"' in body and "there's no online availability" in markup.unescape(body):
            unavailable.append(dict(restaurant_id=int(rid), date=day, time=time, party_size=party,
                                    status="no online availability shown"))
    return query, unavailable


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "fixtures")
    parser.add_argument("--parsed", type=Path, default=CACHE / "parsed.jsonl")
    args = parser.parse_args()
    rows, sources = collect(args.archive)
    query, unavailable = query_and_results((args.archive / "los-angeles.html").read_text())
    search, search_filters = observed_times(args.archive)
    selected, ranked_count = expand_directory(args.archive, rows, sources, search, search_filters)
    sources[SEARCH_IMAGE] = dict(url=SEARCH_URL, bytes=(args.archive / SEARCH_IMAGE).stat().st_size,
                                 sha256=SEARCH_SHA, collected_at=search["collected_at"], source_id=search["source_id"])
    coverage_fields = ("address", "phone", "website", "lat", "photo_url", "stars", "rating_snapshot", "band", "booked",
                       "menu", "dishes", "experiences", "offers", "private_rooms", "reviews")
    counts = {k: sum(k in r for r in selected) for k in coverage_fields}
    sizes = "".join(f"{name}\t{page['bytes']}\n" for name, page in sorted(sources.items()))
    manifest = dict(review_text_policy="Editorial summaries of dated reviews. Reviewer identities omitted.",
                    review_summary_count=sum(bool(review.get("text")) for r in selected for review in r.get("reviews", [])),
                    source_id="opentable", collected_at=DATE, region="Los Angeles", pages=sources,
                    raw_list_sha256=hashlib.sha256(sizes.encode()).hexdigest(),
                    raw_bytes=sum(p["bytes"] for p in sources.values()), directory_records=len(selected),
                    initial_records=len(rows), additional_ranked_cards=ranked_count,
                    identity_policy="Exact search names with matching cuisine and neighborhood. Dunsmoor retains Glassell Park, excluding the inconsistent Eagle Rock snapshot.",
                    query=query, unavailable_cards=len(unavailable), search_filters=search_filters,
                    captured_times=sum(len(card["times"]) for card in search["cards"]),
                    matched_times=sum(len(card["times"]) for card in search["cards"] if card["profile_name"]),
                    matched_search_cards=sum(bool(card["profile_name"]) for card in search["cards"]),
                    selected=len(selected), selected_with=counts,
                    nested_records={key: sum(len(r.get(key, [])) for r in selected)
                                    for key in ("menu", "dishes", "experiences", "offers", "private_rooms", "reviews")},
                    distribution={key: dict(sorted(collections.Counter(r[key] for r in selected if key in r).items()))
                                  for key in ("area", "cuisine", "band")})
    args.output.mkdir(parents=True, exist_ok=True)
    for name, content in [("public-directory", selected), ("source-manifest", manifest), ("observed-times", search)]:
        (args.output / (name+".json")).write_text(json.dumps(content, indent=2, ensure_ascii=False)+"\n")
    args.parsed.parent.mkdir(parents=True, exist_ok=True)
    filenames = {p["sha256"]: fname for fname, p in sources.items()}
    with args.parsed.open("w") as out:
        for kind, records in [("venues", selected), ("slots", unavailable)]:
            for row in records:
                page = filenames[row["page_sha256"]] if kind == "venues" else "los-angeles.html"
                fields = dict(row, neighborhood=row["area"]) if kind == "venues" else row
                entry = dict(kind=kind, source_id=sources[page].get("source_id", "opentable"),
                             collected_at=sources[page]["collected_at"], page=page,
                             date=row.get("date"), fields=fields)
                print(json.dumps(entry, ensure_ascii=False), file=out)
        for card in search["cards"]:
            for time in card["times"]:
                entry = dict(kind="slots", source_id=search["source_id"], collected_at=search["collected_at"],
                             page=SEARCH_IMAGE, date=search["date"],
                             fields=dict(name=card["name"], time=time, party_size=search["party_size"], status="shown"))
                print(json.dumps(entry, ensure_ascii=False), file=out)
    print(len(rows), len(sources), len(selected), counts, query, len(unavailable), manifest["captured_times"],
          manifest["matched_times"], manifest["matched_search_cards"])


if __name__ == "__main__":
    main()
