#!/usr/bin/env python3
"""Build an explicit N/A coverage companion and the unmodified #319 report.
Reference screenshots are qualitative only; no invented DOM facts or scores.
"""
import argparse
import hashlib
import html
import json
from pathlib import Path
import subprocess

p = argparse.ArgumentParser()
p.add_argument('--tool-root', required=True, type=Path)
p.add_argument('--browser-report', required=True, type=Path)
p.add_argument('--access-report', required=True, type=Path)
p.add_argument('--output', required=True, type=Path)
p.add_argument('--source-revision', required=True)
p.add_argument('--tool-revision', required=True)
a = p.parse_args()
r = json.loads(a.browser_report.read_text())
if not r['passed'] or any('layout_facts' not in s for s in r['sequences']):
    raise SystemExit('A passed real-browser report with FACTS v9 observations is required')
if any(s['layout_facts']['facts_version'] != 9 for s in r['sequences']):
    raise SystemExit('Remeasure with facts v9')
access = json.loads(a.access_report.read_text())
if [x['observation'] for x in access['pages']] != ['sign_in_or_account_gate', 'sales_demo_page']:
    raise SystemExit('Reference access changed; review coverage before classifying N/A')
out = a.output
out.mkdir(parents=True, exist_ok=True)
def write(name, data):
    (out/name).write_text(json.dumps(data, indent=2)+'\n')
# Per the skill, justified N/A pages are omitted from BOTH scored inputs.
# Observations are retained separately; an empty comparison is Incomplete, never pass.
write('reference.json', {})
write('candidate.json', {})
write('access-check.json', access)
write('candidate-observations.json', {s['name']:s['layout_facts'] for s in r['sequences']})
script = a.tool_root/'scripts/layout_compare.py'
command = ['python3',str(script),str(out/'reference.json'),str(out/'candidate.json'),'--title','SpaceBook / Envoy — no eligible measured pairs','--report',str(out/'report')]
result = subprocess.run(command, text=True, capture_output=True, check=True)
(out/'layout-compare.txt').write_text(result.stdout)
result_json = subprocess.run(command+['--json','--no-report'], text=True,capture_output=True,check=True)
score = json.loads(result_json.stdout)
write('result.json',score)
assert score['status']=='incomplete' and score['average'] is None and not score['pass']
rows=[]
for s in r['sequences']:
    original = s['name'][:2] in ['04','06','07','08','09','11','12','15']
    reason = ('SpaceBook-specific hold/outage/replacement/notice state: no equivalent Envoy state is established by the public source.' if original else 'A comparable authenticated employee booking view or authorized live-page MHTML is unavailable; public help images do not establish viewport or measurable DOM.')
    rows.append({'name':s['name'],'role':'bound synthetic employee','state':s['name'],'viewport':s['viewport'],'route':s['route'],'layout':'N/A','score':None,'reason':reason,'file':s['file'],'version':s['version']})
write('coverage.json',{'source_revision':a.source_revision,'tool_revision':a.tool_revision,'capture_at':r['at'],'capture_package_sha256':r['package_sha256'],'browser':r['browser'],'tool_hashes':{name:hashlib.sha256((a.tool_root/'scripts'/name).read_bytes()).hexdigest() for name in ['layout_facts.py','layout_compare.py','layout_report.py']},'measured_pairs':0,'status':'incomplete','pages':rows})
esc=html.escape
cards=[]
for row in rows:
    # These paths resolve within a checkout; no remote data or scripts are loaded.
    shot='../../../../docs/evidence/spacebook/layout-iteration/'+row['file']
    qualitative = row['name'] in ['13-mobile','16-mobile-booking-reloaded']
    reference = '<img alt="Envoy public mobile documentation; qualitative only" src="../../../../docs/evidence/spacebook/reference/booking-product-5.png"><p>Public mobile documentation image; unknown original viewport. Qualitative only, not a measured pair.</p>' if qualitative else '<p>No comparable original page captured.</p>'
    cards.append(f'<section><h2>{esc(row["name"])}</h2><p>Employee · {row["viewport"]["width"]} × {row["viewport"]["height"]} · version {row["version"]["epoch"]}:{row["version"]["revision"]} · Layout: <b>N/A</b></p><div class="pair"><article><h3>Envoy reference</h3>{reference}<p>{esc(row["reason"])}</p></article><article><h3>SpaceBook — real browser capture</h3><a href="{shot}"><img alt="{esc(row["name"])}" src="{shot}"></a></article></div></section>')
(out/'index.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SpaceBook GUI coverage</title><style>body{font:16px/1.6 system-ui;margin:0;background:#f3f6f5;color:#253144}main{max-width:1280px;margin:auto;padding:24px}section,header{padding:24px;margin-bottom:24px;background:white;border:1px solid #d7e0dc;border-radius:12px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:24px}article{min-width:0}img{display:block;max-width:100%;max-height:650px;object-fit:contain;object-position:top left}a{color:#176b62}h1,h2,h3{line-height:1.3}.notice{padding:16px;background:#fff4df}@media(max-width:760px){.pair{grid-template-columns:1fr}main{padding:12px}}</style><main><header><h1>SpaceBook GUI comparison coverage</h1><p class="notice"><b>Layout: Incomplete / N/A — zero eligible measured reference pairs. No similarity score or GUI acceptance claimed.</b></p><p>Employee workflows are retained below. A fresh anonymous Envoy session reaches sign-in; the public demo is a sales form. Help images stay qualitative. Authenticated employee pages or authorized live-page MHTML are needed for comparable measurements.</p><p><a href="report/index.html">Unmodified #319 HTML report</a> · <a href="README.md">Commands, provenance and N/A reasons</a> · <a href="access-check.json">Live access check</a> · <a href="../../../../docs/evidence/spacebook/layout-iteration/browser.json">Ordered actions, persisted state and Agent MCP readbacks</a></p><p>Source revision: '''+esc(a.source_revision)+''' · public Host 1.6.0 · Chromium '''+esc(r['browser'])+''' · FACTS v9. Screenshots are full-page captures; viewports are recorded per state. No reference layout facts are reconstructed from images.</p></header>'''+''.join(cards)+'</main></html>')
print(json.dumps({'layout':score['status'],'measured_pairs':0,'coverage_states':len(rows)}))
