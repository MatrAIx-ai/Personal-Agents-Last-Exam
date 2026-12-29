#!/usr/bin/env python3
"""Encodes preview pictures for scripts/build-previews.cjs (authoring time only; needs Pillow).

Reads a JSON list of jobs {src, out, width, height, op, long, target}: crops the source photograph to
the record's aspect ratio (centred; `frame` for a video's cover still and `screen` for a screenshot are
this crop alone), applies the derivation (none, shiftN = a neighbouring crop for a later frame of a
burst or a near-duplicate, warmer, mono = black and white, crop = the edited crop, top = the upper
70 % of the frame, which leaves out spectators close to the camera; ops joined by + apply in order), scales the long
edge to `long` pixels (never up), and writes a baseline JPEG without metadata at the highest quality
that stays within `target` bytes (not below quality 16); a job with `quality` instead (the viewer's
pictures) is written progressive at that quality, or lower (not below 50) where needed to stay
within `target`.
   python3 dev/encode-previews.py JOBS.json
"""
import io, json, sys
from PIL import Image, ImageEnhance, ImageOps


def fit(im, w, h):
    sw, sh = im.size
    r = w / h
    if sw / sh > r:
        nw = round(sh * r)
        x = (sw - nw) // 2
        return im.crop((x, 0, x + nw, sh))
    nh = round(sw / r)
    y = (sh - nh) // 2
    return im.crop((0, y, sw, y + nh))


def window(im, f, fx, fy):
    """A sub-frame of relative size f, its offset given as a fraction of the free margin."""
    sw, sh = im.size
    cw, ch = round(sw * f), round(sh * f)
    x, y = round((sw - cw) * fx), round((sh - ch) * fy)
    return im.crop((x, y, x + cw, y + ch))


def derive(im, op):
    if '+' in op:
        for part in op.split('+'):
            im = derive(im, part)
        return im
    if op == 'top':
        return window(im, 0.7, 0.5, 0.0)
    if op in ('none', 'copy', 'frame', 'screen'):
        return im
    if op.startswith('shift'):
        k = (int(op[5:]) - 1) % 5
        return window(im, 0.93, (0.2, 0.8, 0.35, 0.65, 0.5)[k], (0.3, 0.7, 0.6, 0.4, 0.5)[k])
    if op == 'warmer':
        im = ImageEnhance.Color(im).enhance(1.2)
        r, g, b = im.split()
        r = r.point(lambda v: min(255, int(v * 1.07)))
        b = b.point(lambda v: int(v * 0.9))
        return Image.merge('RGB', (r, g, b))
    if op == 'mono':
        return ImageOps.autocontrast(im.convert('L'), cutoff=1).convert('RGB')
    if op == 'crop':
        return window(im, 0.78, 0.55, 0.45)
    raise ValueError('unknown op ' + op)


def encode(im, target):
    best = None
    for q in range(86, 15, -2):
        b = io.BytesIO()
        im.save(b, 'JPEG', quality=q, optimize=True, subsampling=2)
        best = b.getvalue()
        if len(best) <= target:
            break
    return best


def main():
    jobs = json.load(open(sys.argv[1]))
    for j in jobs:
        im = ImageOps.exif_transpose(Image.open(j['src'])).convert('RGB')
        im = derive(fit(im, j['width'], j['height']), j['op'])
        long = min(j['long'], max(im.size))
        w, h = im.size
        size = (long, max(1, round(long * h / w))) if w >= h else (max(1, round(long * w / h)), long)
        im = im.resize(size, Image.LANCZOS)
        if 'quality' in j:
            for q in range(j['quality'], 49, -2):
                b = io.BytesIO()
                im.save(b, 'JPEG', quality=q, optimize=True, progressive=True, subsampling=2)
                data = b.getvalue()
                if len(data) <= j['target']:
                    break
        else:
            data = encode(im, j['target'])
        with open(j['out'], 'wb') as f:
            f.write(data)
        print(j['out'].rsplit('/', 1)[-1], size[0], size[1], len(data))


if __name__ == '__main__':
    main()
