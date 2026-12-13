"""Rebuild the ODbL price slice from an independently downloaded, pinned source file."""
import argparse
import collections
import hashlib
import json
from pathlib import Path

SOURCE = {
    "name": "Open Prices by Open Food Facts contributors",
    "url": "https://huggingface.co/datasets/openfoodfacts/open-prices",
    "revision": "d86ea0485ad98b3f620b955f98ebfd29a532ab5b",
    "file_url": "https://huggingface.co/datasets/openfoodfacts/open-prices/resolve/d86ea0485ad98b3f620b955f98ebfd29a532ab5b/prices.parquet",
    "sha256": "8d0b7d85098a02f0ce5c9c0860e74af55faa0a53cbdb8271f396710197f82db8",
    "published_utc": "2026-12-12T09:01:26Z",
    "collected_on": "2026-12-12",
    "collection_timezone": "America/Chicago",
    "license": "ODbL-1.0",
    "license_url": "https://opendatacommons.org/licenses/odbl/1-0/",
    "location_attribution": "© OpenStreetMap contributors",
    "location_license_url": "https://www.openstreetmap.org/copyright",
    "tax_basis_url": "https://www.economie.gouv.fr/particuliers/mes-droits-conso/bien-consommer/affichage-des-prix-ce-que-vous-devez-savoir",
    "country": "FR",
    "currency": "EUR",
    "proof_type": "PRICE_TAG",
}
LABELS = {
    "3327272107259": "Creamy Peanut Butter",
    "3327272107266": "Crunchy Peanut Butter",
    "3327272107969": "100% Peanut Butter",
    "3017620422003": "Nutella Hazelnut Spread",
    "3608580065340": "Hazelnut and Cocoa Spread",
}
MERCHANTS = [
    [
        "leclerc",
        "E.Leclerc",
        "https://faq.e.leclerc/hc/fr/articles/360014893637-Comment-cumuler-des-Tickets-E-Leclerc",
        "E.Leclerc Tickets require the loyalty card and can be used on later purchases at participating stores."
    ],
    [
        "carrefour",
        "Carrefour",
        "https://www.carrefour.fr/conditions-generales-carte-carrefour",
        "In participating stores, the Club card can earn rewards or apply immediate reductions on selected products. Benefits depend on the offer."
    ],
    [
        "auchan",
        "Auchan",
        "https://www.auchan.fr/cgu-waaoh/ep-cgu-waaoh",
        "Marked Waaoh! offers require the loyalty card. In store, holders must present their card or barcode at checkout."
    ]
]
FIELDS = ('id date price price_is_discounted price_without_discount discount_type '
          'product_code product_product_name product_brands product_quantity '
          'product_product_quantity product_product_quantity_unit '
          'location_id location_osm_name location_osm_address_city').split()


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as src:
        for block in iter(lambda: src.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def read_tags(path):
    import pyarrow.parquet as pq
    import datetime
    if digest(path) != SOURCE["sha256"]:
        raise ValueError("The source must match the pinned SHA-256")
    return pq.read_table(path, columns=FIELDS + ['duplicate_of'], filters=[
        ('location_osm_address_country_code', '=', 'FR'), ('currency', '=', 'EUR'),
        ('product_code', 'in', list(LABELS)),
        ('proof_type', '=', 'PRICE_TAG'),
        ('date', '>=', datetime.date(2025, 1, 1)), ('date', '<=', datetime.date(2026, 12, 12)),
    ]).to_pylist()


def extract(path):
    stats = collections.Counter()
    groups = collections.defaultdict(list)
    for record in read_tags(path):
        if record['duplicate_of'] is not None:
            continue
        branch = (record['location_osm_name'] or '').casefold()
        sellers = [key for key, *_ in MERCHANTS if key in branch]
        if len(sellers) != 1 or 'drive' in branch or not record['location_osm_address_city']:
            continue
        record['seller_id'] = sellers[0]
        stats['selected_before_quality_checks'] += 1
        groups[record['product_code'], record['location_id'], record['date']].append(record)
    products, quotes = {}, []
    for (code, location, day), rows in sorted(groups.items()):
        # Reject conflicting records for a single barcode, branch and day.
        if len({(r['price'], r['price_without_discount'], r['price_is_discounted'],
                 r['discount_type']) for r in rows}) > 1:
            stats['ambiguous_same_day_records_excluded'] += len(rows)
            continue
        stats['repeated_same_day_records_excluded'] += len(rows) - 1
        r = min(rows, key=lambda x: x['id'])
        price, regular = r['price'], r['price_without_discount']
        if any(v is not None and (v <= 0 or v * 100 != int(v * 100)) for v in (price, regular)):
            stats['invalid_or_subcent_excluded'] += 1
            continue
        if r['product_product_quantity_unit'] != 'g' or not r['product_product_quantity']:
            raise ValueError('Unexpected unit or pack size')
        product = dict(gtin=code, name=r['product_product_name'], brand=r['product_brands'],
                       display_name_en=LABELS[code], grams=r['product_product_quantity'],
                       source_size=r['product_quantity'], pack_count=1,
                       product_url=f"https://world.openfoodfacts.org/product/{code}")
        if products.setdefault(code, product) != product:
            raise ValueError('Inconsistent product metadata')
        pid = r['id']
        quotes.append(dict(id=pid, gtin=code, seller_id=r['seller_id'], location_id=location,
                           branch=r['location_osm_name'], city=r['location_osm_address_city'],
                           date=day.isoformat(), price_minor=int(price * 100),
                           discounted=r['price_is_discounted'], discount_type=r['discount_type'],
                           regular_minor=int(regular * 100) if regular is not None else None,
                           source_url=f"https://prices.openfoodfacts.org/api/v1/prices/{pid}"))
    quotes.sort(key=lambda q:(q['date'], q['id']))
    sellers = [dict(id=key, name=name, terms_url=url, terms_summary=summary,
                    terms_checked_on=SOURCE['collected_on']) for key,name,url,summary in MERCHANTS]
    assert len({row['id'] for row in quotes}) == len(quotes)
    assert len({row['date'][:7] for row in quotes}) == 24
    assert all(any(q['date']>='2026-10-01' and q['gtin']==code for q in quotes) for code in LABELS)
    assert all(q['price_minor']>0 and q['city'] and q['branch'] for q in quotes)
    return dict(source=SOURCE, quality=dict(stats), products=[products[k] for k in LABELS], sellers=sellers,
                quotes=quotes)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('parquet',type=Path)
    parser.add_argument('--output',type=Path,default=Path('market.json'))
    args=parser.parse_args()
    data=extract(args.parquet)
    args.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n', encoding='utf-8')
    print(len(data['quotes']),data['quality'],digest(args.output))
