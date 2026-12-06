"""Package authored diagrams and explicitly sourced synthetic intake photographs."""
import base64
import hashlib
import json
from pathlib import Path
import textwrap
import shutil
from PIL import Image, ImageDraw, ImageFont, __version__
from encode_photos import PHOTO_LIMIT

ROOT = Path(__file__).resolve().parents[1]
FONT = ImageFont.load_default(size=17)
SMALL = ImageFont.load_default(size=14)
TITLE = ImageFont.load_default(size=23)

def write(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n')

def diagram(item, view, output):
    image = Image.new('RGB', (720, 440), '#f5f3ed')
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 720, 8), fill='#285c61')
    draw.text((28, 25), item['name'], font=TITLE, fill='#183a40')
    draw.text((28, 59), f"{item['id']} / {view.upper()}", font=SMALL, fill='#53666b')
    originals = [p for p in item['parts'] if p['origin'] == 'original']
    parts = originals[:2]
    if view == 'locator':
        draw.rounded_rectangle((35, 100, 325, 350), radius=14, fill='#dce8e2', outline='#285c61', width=3)
        draw.text((60, 119), 'ITEM BOUNDARY', font=SMALL, fill='#285c61')
        for n, part in enumerate(parts):
            y = 160 + n * 90
            draw.rectangle((65, y, 290, y+55), fill=['#a1bac7', '#e2ba8f'][n], outline='#25444d', width=2)
            draw.text((82, y+16), f'Original part {n+1}', font=FONT, fill='#183a40')
            draw.line((290, y+26, 350, y+26), fill='#285c61', width=2)
            draw.multiline_text((362, y+4), '\n'.join(textwrap.wrap(part['id'], 30)), font=SMALL, fill='#183a40', spacing=4)
    else:
        for n, part in enumerate(parts):
            x = 30 + n * 350
            draw.rounded_rectangle((x, 105, x+330, 348), radius=12, fill='white', outline='#b1c4c5', width=2)
            draw.text((x+18, 123), f'ORIGINAL {n+1}', font=FONT, fill='#285c61')
            draw.multiline_text((x+18, 162), '\n'.join(textwrap.wrap(part['id'], 31)), font=SMALL, fill='#183a40', spacing=4)
            draw.multiline_text((x+18, 219), '\n'.join(textwrap.wrap(part['description'], 33)), font=SMALL, fill='#53666b', spacing=5)
    draw.text((28, 373), 'Synthetic identity diagram. Not to scale; not a damage photograph.', font=SMALL, fill='#53666b')
    draw.text((28, 399), 'Use current inventory records for custody, treatment and return status.', font=SMALL, fill='#53666b')
    image.save(output, format='PNG', optimize=True)
    return f"{view.capitalize()} schematic for {item['name']} ({item['id']}). Original parts: " + '; '.join(f"{p['id']}: {p['description']}" for p in parts) + '. Synthetic, not to scale. This static identity map does not assert current custody, condition or treatment.'

def build(folder, smoke=False):
    seed_path = ROOT/'fixtures/minimal.json' if smoke else folder/'seed.json'
    seed = json.loads(seed_path.read_text())
    assets = ROOT/'assets' if smoke else folder/'assets'
    assets.mkdir(exist_ok=True)
    dataset = json.loads((ROOT/'contribution/dataset.json').read_text())
    dataset['sources'] = [source for source in dataset['sources'] if source['source_id'] != 'generated-textiles-v1']
    dataset['dataset_id'] = 'mendline-minimal' if smoke else 'mendline-'+folder.name+'-history'
    dataset['description'] = 'Original synthetic repair records and identity diagrams; no collected customer imagery.'
    dataset['sources'][0]['generation'] = {'method':'deterministic programmatic diagrams and authored records', 'tool':'Mendline build_media.py / Pillow', 'tool_version':__version__, 'seed':None, 'parameters':{'width':720,'height':440}}
    catalog = {'schema_version':'pale.asset-catalog.v1','catalog_id':dataset['dataset_id']+'-assets','app_id':'mendline','dataset_ref':'dataset.json','assets':[],'extensions':[]}
    blobs, mapping = {}, {}
    photo_sources = json.loads((ROOT/'dataset/photos/provenance.json').read_text())
    has_photos = False
    for item in seed['items']:
        entries = []
        photo = photo_sources['assets'].get('ruth-item-1' if smoke and item['id']=='Q12' else item['id'])
        for view in ['locator', 'parts']:
            photographic = view == 'parts' and photo is not None
            asset_id = item['id']+('-photo' if photographic else '-'+view)
            png = assets/(asset_id+('.jpg' if photographic else '.png'))
            if photographic:
                shutil.copyfile(ROOT/'dataset/photos'/photo['file'], png)
                description = photo['description']
                width, height = Image.open(png).size
                has_photos = True
            else:
                description = diagram(item, view, png)
                width, height = 720, 440
            body = png.read_bytes()
            if photographic:
                assert len(body) <= PHOTO_LIMIT, f'{asset_id}: exceeds per-photo delivery budget'
            blobs[asset_id] = base64.b64encode(body).decode()
            entries.append({'asset_id':asset_id,'description':description})
            catalog['assets'].append({'schema_version':'pale.asset-descriptor.v1','asset_id':asset_id,
                'scope':{'level':'package','app_id':'mendline'},'roles':['content.attachment'],
                'subjects':[{'app_id':'mendline','account_id':seed['account_id'],'object_type':'item','object_id':item['id']}],
                'mime_type':'image/jpeg' if photographic else 'image/png','availability':{'status':'ready'},
                'storage':{'adapter':'storage.file','path':'assets/'+png.name,'packaging':'bundled'},
                'integrity':{'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()},
                'provenance':{'dataset_id':dataset['dataset_id'],'source_ids':['generated-textiles-v1'] if photographic else ['authored']},
                'publication':'restricted','access':{'audience':['agent'],'rule':'parent_object'},
                'media':{'image':{'width':width,'height':height,'animated':False}},'extensions':[]})
        item['attachments'] = entries
        mapping[item['id']] = entries
    if has_photos:
        dataset['sources'].append({'source_id':'generated-textiles-v1','kind':'synthetic','description':'Original AI-generated textile intake image; not an observed customer record. Initial condition only.','uri':None,'license':'MIT','usage':'permitted','collection':None,'generation':{'method':'text-to-image; JPEG encoding only','tool':'built-in image_gen','tool_version':'not exposed','seed':None,'parameters':{'provenance_file':'dataset/photos/provenance.json'}}})
        dataset['description'] = 'Original synthetic repair records, identity diagrams and explicitly labeled generated intake photographs. See dataset/photos/provenance.json.'
    if smoke:
        totals = json.loads((ROOT/'dataset/coverage.json').read_text())['totals']
        dataset['description'] += f" This metadata counts only the one-item smoke fixture. Full delivery: {totals['items']} items, {totals['jobs']} jobs, {totals['linked_records']} linked records and 96 views across four partitions; see dataset/coverage.json and dataset/README.md."
    dataset['expected_counts'] = {'records':len(seed['items'])+len(seed['jobs']),'assets':len(catalog['assets'])}
    total = sum(a['integrity']['bytes'] for a in catalog['assets'])
    locator_bytes = sum(a['integrity']['bytes'] for a in catalog['assets'] if a['asset_id'].endswith('-locator'))
    full_photo_budget = locator_bytes + len(seed['items']) * PHOTO_LIMIT
    assert full_photo_budget <= 1048576, 'Full photographic coverage would exceed the account limit'
    assert len(catalog['assets']) <= 24 and total <= 1048576
    write(seed_path, seed)
    if smoke:
        write(ROOT/'contribution/dataset.json', dataset)
        write(ROOT/'contribution/assets.catalog.json', catalog)
    else:
        write(folder/'media.json', {'attachments_by_item':mapping,'decoded_bytes':total,'views':len(catalog['assets'])})
        write(folder/'bundle.json', {'dataset':dataset,'catalog':catalog,'blobs':blobs})
    return {'partition':'smoke' if smoke else folder.name,'views':len(catalog['assets']),'decoded_bytes':total,'photographed_items':sum(1 for a in catalog['assets'] if a['mime_type']=='image/jpeg'),'full_photo_budget_bytes':full_photo_budget,'photo_limit_bytes':PHOTO_LIMIT}

if __name__ == '__main__':
    reports = [build(ROOT, True)] + [build(p) for p in sorted((ROOT/'dataset/partitions').iterdir()) if p.is_dir()]
    total_items = json.loads((ROOT/'dataset/coverage.json').read_text())['totals']['items']
    photo_count = sum(r['photographed_items'] for r in reports if r['partition'] != 'smoke')
    write(ROOT/'dataset/media-coverage.json', {'synthetic':True,'license':'MIT','generator':'build_media.py','pillow':__version__,'photographed_textiles':photo_count,'total_textiles':total_items,'remaining_textiles':total_items-photo_count,'bundles':reports})
    print(json.dumps(reports))
