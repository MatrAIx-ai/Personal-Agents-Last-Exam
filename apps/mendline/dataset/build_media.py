"""Package local image files, record attribution and check the Core byte budget."""
import base64
import hashlib
import json
from pathlib import Path
import shutil
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LIBRARY = json.loads((ROOT/'dataset/photos/licensed.json').read_text())

def write(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n')

def source(key, ref):
    return {
        'source_id': key, 'kind': 'collected', 'uri': ref['source'],
        'description': f"{ref['title']} by {ref['author']}. {ref['license_url']} • {ref['processing']}",
        'license': ref['license'], 'usage': 'permitted', 'generation': None,
        'collection': {'method': 'Published photograph with file-level attribution. See dataset/photos/README.md.', 'collected_at': ref['collected_at']}
    }

def build(folder, smoke=False):
    seed_path = ROOT/'fixtures/minimal.json' if smoke else folder/'seed.json'
    seed = json.loads(seed_path.read_text())
    assets = folder/'assets'
    dataset = json.loads((ROOT/'contribution/dataset.json').read_text())
    dataset['sources'] = [s for s in dataset['sources'] if s['source_id']=='authored']
    dataset['dataset_id'] = 'mendline-minimal' if smoke else 'mendline-'+folder.name+'-history'
    dataset['description'] = 'Synthetic repair records. Licensed photographs illustrate comparable textiles and construction. See the individual sources for image rights.'
    dataset['sources'][0]['generation'] = {'method':'Authored repair records','tool':'Mendline','tool_version':'0.1.0','seed':None,'parameters':{}}
    catalog = {'schema_version':'pale.asset-catalog.v1','catalog_id':dataset['dataset_id']+'-assets','app_id':'mendline','dataset_ref':'dataset.json','assets':[],'extensions':[]}
    blobs, mapping = {}, {}
    licensed = 0
    for item in seed['items']:
        entries = []
        identity = 'ruth-item-1' if smoke else item['id']
        pair = LIBRARY[identity]
        for view in ['locator','photo']:
            asset_id = item['id']+'-'+view
            file = assets/(asset_id+'.jpg')
            ref = pair[view]
            licensed += 1
            if smoke:
                shutil.copyfile(ROOT/'dataset/partitions/ruth/assets'/(identity+'-'+view+'.jpg'),file)
            assert hashlib.sha256(file.read_bytes()).hexdigest()==ref['sha256'], file
            description = ref['caption']+' · '+ref['author']+' · '+ref['license']
            source_id = 'ref-'+asset_id
            dataset['sources'].append(source(source_id,ref))
            body = file.read_bytes()
            with Image.open(file) as img:
                width,height=img.size
                assert img.format=='JPEG'
                img.verify()
            blobs[asset_id] = base64.b64encode(body).decode()
            entries.append({'asset_id':asset_id,'description':description})
            catalog['assets'].append({'schema_version':'pale.asset-descriptor.v1','asset_id':asset_id,
                'scope':{'level':'package','app_id':'mendline'},'roles':['content.attachment'],
                'subjects':[{'app_id':'mendline','account_id':seed['account_id'],'object_type':'item','object_id':item['id']}],
                'mime_type':'image/jpeg','availability':{'status':'ready'},
                'storage':{'adapter':'storage.file','path':'assets/'+file.name,'packaging':'bundled'},
                'integrity':{'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()},
                'provenance':{'dataset_id':dataset['dataset_id'],'source_ids':[source_id]},
                'publication':'restricted','access':{'audience':['agent'],'rule':'parent_object'},
                'media':{'image':{'width':width,'height':height,'animated':False}},'extensions':[]})
        item['attachments'] = entries
        mapping[item['id']] = entries
    dataset['expected_counts'] = {'records':len(seed['items'])+len(seed['jobs']),'assets':len(catalog['assets'])}
    total = sum(a['integrity']['bytes'] for a in catalog['assets'])
    assert len(catalog['assets']) <= 24 and total <= 1048576
    write(seed_path, seed)
    if smoke:
        write(ROOT/'contribution/dataset.json', dataset)
        write(ROOT/'contribution/assets.catalog.json', catalog)
    else:
        write(folder/'media.json', {'attachments_by_item':mapping,'decoded_bytes':total,'views':len(catalog['assets'])})
        write(folder/'bundle.json', {'dataset':dataset,'catalog':catalog,'blobs':blobs})
    return {'partition':'smoke' if smoke else folder.name,'views':len(catalog['assets']),'decoded_bytes':total,'licensed_views':licensed,'free_bytes':1048576-total}

if __name__ == '__main__':
    reports = [build(ROOT, True)] + [build(p) for p in sorted((ROOT/'dataset/partitions').iterdir()) if p.is_dir()]
    count = sum(r['licensed_views'] for r in reports[1:])
    assert count == len(LIBRARY)*2 and len(LIBRARY)==48
    write(ROOT/'dataset/media-coverage.json', {'licensed_views':count,'licensed_pairs':len(LIBRARY),'remaining_pairs':48-len(LIBRARY),'bundles':reports})
    print(reports)
