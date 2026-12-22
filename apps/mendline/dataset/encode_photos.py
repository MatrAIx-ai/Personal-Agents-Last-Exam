"""Encode retained image_gen originals for delivery; never resize or crop.

Run with Pillow 12.3.0 and the local directory of original generated PNGs.
All candidates are prepared before any repository files are replaced.
"""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path

from PIL import Image, __version__

PHOTO_LIMIT = 65536
MIN_QUALITY = 10
ROOT = Path(__file__).resolve().parent / 'photos'


def encode(image, quality):
    output = BytesIO()
    image.save(output, format='JPEG', quality=quality, optimize=True,
               progressive=True, subsampling=2)
    return output.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('originals', type=Path)
    args = parser.parse_args()
    if __version__ != '12.3.0':
        raise ValueError('Reproducible encoding requires Pillow 12.3.0')
    manifest = json.loads((ROOT / 'provenance.json').read_text())
    prepared = []
    for item_id, asset in manifest['assets'].items():
        original = (args.originals / asset['original_filename']).read_bytes()
        source_hash = hashlib.sha256(original).hexdigest()
        expected_hash = asset.get('encoding', {}).get('original_sha256')
        if expected_hash and source_hash != expected_hash:
            raise ValueError(f'{item_id}: original source hash changed; review provenance first')
        with Image.open(BytesIO(original)) as source:
            image = source.convert('RGB')
            dimensions = list(source.size)
        quality = MIN_QUALITY
        payload = encode(image, quality)
        if len(payload) > PHOTO_LIMIT:
            raise ValueError(f'{item_id}: exceeds 64 KiB at quality floor; review source before delivery')
        low, high = MIN_QUALITY + 1, 85
        while low <= high:
            candidate = (low + high) // 2
            encoded = encode(image, candidate)
            if len(encoded) <= PHOTO_LIMIT:
                quality, payload = candidate, encoded
                low = candidate + 1
            else:
                high = candidate - 1
        asset['jpeg_quality'] = quality
        asset['encoding'] = {
            'tool': 'Pillow', 'version': __version__, 'progressive': True,
            'optimize': True, 'subsampling': 2, 'maximum_bytes': PHOTO_LIMIT,
            'bytes': len(payload), 'dimensions': dimensions,
            'original_sha256': source_hash,
            'sha256': hashlib.sha256(payload).hexdigest(),
        }
        prepared.append((asset['file'], payload))
    manifest['processing'] = ('JPEG encoding from retained original PNGs with Pillow 12.3.0; '
                              'per-asset settings and hashes recorded. No cropping, resizing '
                              'or semantic edits. Full-resolution originals retained outside the repository.')
    for filename, payload in prepared:
        (ROOT / filename).write_bytes(payload)
    (ROOT / 'provenance.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(json.dumps({'encoded': len(prepared), 'maximum_bytes': PHOTO_LIMIT,
                      'total_photo_bytes': sum(len(p) for _, p in prepared)}))


if __name__ == '__main__':
    main()
