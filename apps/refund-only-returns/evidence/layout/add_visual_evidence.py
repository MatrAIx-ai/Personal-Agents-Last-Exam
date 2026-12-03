#!/usr/bin/env python3
"""Append genuinely visual-only rows after the official numeric report."""
from html import escape
import json
from pathlib import Path
root=Path(__file__).resolve().parent
refs=json.loads((root/'visual-reference.json').read_text())
apps=json.loads((root/'visual-candidate.json').read_text())
p=root/'report'/'index.html'
def image(label,data):
    f=data.get('shot')
    if f:
        assert (root/f).is_file(), f
        return f'<div class="pane"><p>{escape(label)}</p><div class="scroll"><img src="../{escape(f)}" alt="{escape(label)}"></div></div>'
    return '<div class="pane"><div class="noshot">No corresponding public reference capture</div></div>'
cards=['<section class="card"><h2>Supplemental visual evidence (not scored)</h2><p>These rows do not enter the official numeric count or average.</p></section>']
for k,d in refs.items():
    cards.append(f'<section class="card"><div class="page-head"><h3>{escape(k)}</h3><span class="chip plain">Visual only</span></div><p>{escape(d["measurement_error"])}</p><div class="pair">{image("Loop official Playground",d)}{image("Paperfield Goods App",apps[k])}</div></section>')
s=p.read_text()
assert '</div><script>' in s
p.write_text(s.replace('</div><script>',''.join(cards)+'</div><script>',1))
