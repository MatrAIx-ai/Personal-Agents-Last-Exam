"""Emit unchanged PALE v9 metric logic with equivalents for read-only CUA DOM APIs."""
from pathlib import Path
import ast
import sys

tree = ast.parse(Path(sys.argv[1]).read_text())
facts, = [ast.literal_eval(node.value) for node in tree.body if isinstance(node, ast.Assign)
          and any(getattr(name, 'id', '') == 'FACTS' for name in node.targets)]
rules = [
    ('new WeakMap()', 'new Map()'),                         # local-only lookup cache
    ('document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)',
     '(()=>{ const nodes=[]; const walk=n=>{for(const c of n.childNodes) {if(c.nodeType===3) nodes.push(c); else if(c.childNodes) walk(c);}}; walk(document.body);let offset=0;return {nextNode:()=>nodes[offset++]||null};})()'),
    ('parseFloat(', 'Number.parseFloat('),                  # same ECMAScript intrinsic
    ('new Uint8Array(gw * gh)', 'Array(gw * gh).fill(0)'),   # grid contains only 0/1
    ('n instanceof SVGSVGElement', '(n.localName === "svg" && n.namespaceURI === "http://www.w3.org/2000/svg")'),
]
for old, new in rules:
    assert old in facts, old
    facts = facts.replace(old, new)
print(facts, end='')
