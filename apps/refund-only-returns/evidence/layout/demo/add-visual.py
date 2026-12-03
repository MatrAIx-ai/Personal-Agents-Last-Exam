"""Add the real visual-only item-selection panel without changing numeric cards."""
from pathlib import Path
import re
p=Path(__file__).resolve().parent/'report/index.html'
s=p.read_text()
pat=r'<section class="card"><div class="page-head"><h3>order-selection</h3><span class="chip plain">.*?</span></div></section>'
new='<section class="card" id="selection"><div class="page-head"><h3>Order selection</h3><span class="chip plain">Visual only</span></div><p class="note">The official demo shows the first item-selection state but has too little measurable layout structure.</p><div class="pair"><div class="pane"><div class="cap"><b>Loop demo</b></div><img src="../reference-shots/order-selection.jpg" alt="Loop selection"></div><div class="pane"><div class="cap"><b>Paperfield Goods</b></div><img src="../app-shots/order-selection.jpg" alt="Paperfield selection"></div></div></section>'
s,n=re.subn(pat,lambda _:new,s,flags=re.S); assert n==1,n
p.write_text(s)
