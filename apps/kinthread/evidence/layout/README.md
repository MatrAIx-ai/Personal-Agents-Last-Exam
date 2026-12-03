# Layout comparison

All seven reference pairs are N/A. See the [workflow index](../README.md) for the reference URL, access limit, capture environment and implemented screens. The comparison inputs omit the unavailable pairs on both sides.

From this directory, run the repository comparison:

```sh
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "Kinthread and WhatsApp Web" > layout-compare.txt
```

The [report](report/index.html) records zero scored pairs. A similarity score requires an authorized capture of a matching product screen.
