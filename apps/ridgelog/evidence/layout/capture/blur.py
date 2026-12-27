#!/usr/bin/env python3
"""Blur the third-party photos, maps and artwork in Ridgelog's published reference pictures (lesson 20).

    python3 blur.py layout SHOTS_REF_DIR     the reference shots measured by layout_facts.py (NAME-HASH.jpg), after
                                             step 2 and before step 3 builds the report, so facts and scores are unchanged
    python3 blur.py evidence EVIDENCE_DIR    docs/validation/ridgelog/evidence/reference-*.jpg, the hand captures

One treatment everywhere: a Gaussian blur of radius 24 px over each listed box (x0, y0, x1, y1, in the picture's
pixels at 1360 px wide). The boxes cover every photo, map and illustration of AllTrails, NPS and Recreation.gov in
these pictures; interface text, headings, tables and controls stay readable. The account area and people's names
and pictures were blurred when the pictures were taken. Run once on the unblurred pictures: a second run blurs the
same boxes again. Needs Pillow.
"""
import os
import sys

from PIL import Image, ImageFilter

RADIUS = 24
# AllTrails' trail page as saved (top 2400 px): the gallery's main photo, side photo and map, the Top sights
# thumbnails and the Community heatmap icon. The tabs are anchors, so Conditions and Reviews show the same top.
ALLTRAILS_TOP = [(120, 331, 864, 703), (872, 331, 1240, 513), (872, 521, 1240, 703), (878, 808, 936, 1026), (918, 1714, 958, 1756)]
# The same page with its Alerts dialog open (x 360-1000, y 251-650): the boxes stop at the dialog's edge.
ALLTRAILS_DIALOG = [(120, 331, 360, 703), (360, 646, 864, 703), (1000, 331, 1240, 513), (1000, 521, 1240, 703), (872, 646, 1000, 703),
                    (878, 808, 936, 1026), (918, 1714, 958, 1756)]
RECGOV_BAND = [(0, 104, 1360, 444)]  # Recreation.gov's band of three photos under its header
LAYOUT = {
    'trail': ALLTRAILS_TOP, 'conditions': ALLTRAILS_TOP, 'reviews': ALLTRAILS_TOP, 'alerts-dialog': ALLTRAILS_DIALOG,
    'nps': [(690, 522, 1240, 922), (120, 1142, 1240, 1772)],  # the Alert Locations map and the webcam view
    'permit': RECGOV_BAND, 'permit-availability': RECGOV_BAND, 'fees': RECGOV_BAND, 'lottery': RECGOV_BAND,
}
# The hand captures (1360 x 706); the others show no photo, map or artwork.
EVIDENCE = {
    'reference-w1-01.jpg': [(120, 330, 864, 706), (872, 330, 1240, 512), (872, 520, 1240, 706)],
    'reference-w1-02.jpg': [(120, 64, 864, 436), (872, 64, 1240, 246), (872, 254, 1240, 436), (878, 540, 936, 662)],
    'reference-w2-01.jpg': [(120, 330, 360, 706), (360, 546, 864, 706), (1000, 330, 1240, 512), (1000, 520, 1240, 706), (872, 546, 1000, 706)],
    'reference-w2-02.jpg': [(550, 300, 810, 480)],  # the Trail conditions illustration
    'reference-w2-04.jpg': [(690, 342, 1240, 706)],
    'reference-w2-05.jpg': [(690, 0, 1240, 222), (120, 438, 1240, 706)],
    'reference-w4-01.jpg': [(0, 104, 1360, 444)],
}


def blur(path, boxes):
    im = Image.open(path).convert('RGB')
    for box in boxes:
        x0, y0, x1, y1 = (max(0, box[0]), max(0, box[1]), min(im.width, box[2]), min(im.height, box[3]))
        if x1 > x0 and y1 > y0:
            im.paste(im.crop((x0, y0, x1, y1)).filter(ImageFilter.GaussianBlur(RADIUS)), (x0, y0))
    im.save(path, quality=80, optimize=True)


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ('layout', 'evidence'):
        sys.exit(__doc__)
    kind, folder = sys.argv[1], sys.argv[2]
    done = []
    for f in sorted(os.listdir(folder)):
        if kind == 'evidence':
            boxes = EVIDENCE.get(f)
        else:  # NAME-SHA256.jpg, as layout_facts.py names its pictures
            name = f.rsplit('-', 1)[0] if f.endswith('.jpg') else None
            boxes = LAYOUT.get(name)
        if boxes:
            blur(os.path.join(folder, f), boxes)
            done.append(f)
    expected = len(LAYOUT) if kind == 'layout' else len(EVIDENCE)
    print('blurred %d of %d pictures: %s' % (len(done), expected, ', '.join(done)))
    if len(done) != expected:
        sys.exit('some pictures were not found')


if __name__ == '__main__':
    main()
