#!/usr/bin/env python3
"""Reproducible factual field groups from the read-only official detail references."""
import json
from pathlib import Path
f=Path(__file__).resolve().parents[1]/"catalog/services.json"
def select(k,label,vals, hint=""):return {"key":k,"label":label,"type":"select","required":True,"options":vals,"hint":hint}
def numeral(k,label,min_=0,max_=100000,hint=""):return {"key":k,"label":label,"type":"integer","required":True,"min":min_,"max":max_,"hint":hint}
def text(k,label,hint,required=True):return {"key":k,"label":label,"type":"text","required":required,"hint":hint}
yes=["No","Yes"]
d={
 "contractor-authorization":("authorization",1082,6470,[
  text("company_ref","Synthetic contractor reference","Use a scenario ID, not a real business registration or license."),
  select("role","Role to authorize",["Authorized agent","Authorized signatory"]),
  text("authorization_document","Authorization reference","Use a fictional document label, not an actual ID document.")]),
 "doors-siding-windows":("permit",1082,6434,[
  select("work_kind","Replacement type",["Doors","Siding","Windows","Skylights"]),
  numeral("quantity","Number of items or sections",1,5000),
  text("material","Replacement material","Describe the replacement construction material."),
  select("changes_openings","Move or resize openings?",yes,"This workflow is for like-for-like work only.")]),
 "reroofing":("permit",1082,6472,[
  select("roof_form","Roof type",["Flat","Pitched","Mixed"]),text("existing_material","Current roof covering","For example, composite shingles."),
  text("new_material","New roof covering","For example, asphalt composition shingles."),
  select("structural","Replace structural components?",yes,"Use the separate plans-based process if structural work is needed."),
  select("hot_work","Hot work planned?",yes)]),
 "sign-awning":("permit",1082,6473,[
  select("work_kind","Installation type",["Sign","Awning"]),select("illumination","Illuminated?",yes),
  numeral("sign_width","Width (inches)",1,1200),numeral("sign_height","Height (inches)",1,1200),
  text("plan_ref","Synthetic plan reference","Use a test plan label; no actual plans or attachments are collected.",False)]),
 "kitchen-bath":("permit",1082,6477,[
  select("occupancy","Building occupancy",["R-3 residence","R-2 unit","Other"]),
  numeral("rooms","Number of kitchens or bathrooms",1,30),select("walls_moved","Move or remove a wall?",yes),
  select("electrical","Separate electrical work?",yes,"A related application may be needed."),
  select("plumbing","Separate plumbing work?",yes,"A related application may be needed.")]),
 "electrical-standard":("permit",1087,6474,[
  select("occupancy","Building use",["Residential","Commercial","Mixed"]),text("floor","Floor or work area","Use an example floor or area."),
  numeral("devices","Number of devices or outlets",0,50000),numeral("service_amps","Service size (amps)",1,10000),
  text("associated_permit","Related local building record","Optional local scenario reference, not a real document.",False)]),
 "solar-storage":("permit",1087,6532,[
  numeral("pv_count","PV module count",0,20000),numeral("pv_watts","PV power (watts)",0,10000000),
  numeral("ess_count","Energy storage unit count",0,10000),numeral("ess_kwh","Energy storage capacity (kWh)",0,500000),
  text("design_ref","Synthetic approval or plan reference","Use test metadata only; no actual approvals or attachments.",False)]),
 "electrical-non-addressed":("permit",1087,6476,[
  select("equipment","Equipment classification",["Utility equipment","Sign","Data or security","Other"]),
  numeral("devices","Number of devices",1,50000),numeral("service_amps","Service size (amps)",1,10000)]),
 "plumbing-mechanical":("permit",1088,6475,[
  select("work_kind","Work category",["Plumbing","Mechanical","Both"]),numeral("components","Number of components",1,50000),
  numeral("floors","Floors affected",1,100),select("underground","Underground work?",yes),
  text("associated_permit","Related local building record","Optional local scenario reference.",False)]),
 "water-flow":("report",1081,6471,[
  text("cross_street","Cross street or connection street","Specify an example cross street."),
  select("property_context","Site setting",["Public","Private","State","Federal"]),
  numeral("stories","Number of stories",1,100),select("request_kind","Request type",["Records review","Field test inquiry"])]),
 "fire-alarm":("permit",1081,6430,[
  numeral("coverage","Coverage (square feet)",1,100000000),numeral("devices","Detector or notification device count",1,100000),
  numeral("panels","Control unit and panel count",0,10000),text("plan_ref","Synthetic alarm plan reference","Use an example plan label instead of uploading an actual file.")]),
 "fire-sprinkler":("permit",1081,6431,[
  numeral("coverage","Coverage (square feet)",1,100000000),numeral("heads","Sprinkler head count",1,100000),
  numeral("standpipes","Standpipe count",0,10000),select("fire_pump","Fire pump involved?",yes),
  text("plan_ref","Synthetic sprinkler plan reference","Use an example plan label instead of uploading an actual file.")]),
 "event-intake":("guidance",1083,6432,[
  {"key":"event_date","label":"Proposed event date","type":"date","required":True,"hint":"Enter a date after the current scenario date."},
  numeral("attendance","Estimated attendance",1,1000000),
  select("setting","Event setting",["Public street","Private property","Community venue"]),
  select("impact","Requires a street closure?",yes)])
}
groups=json.loads(f.read_text())
for group in groups:
    for s in group["services"]:
        kind,g,i,fields=d[s["id"]]
        s.update(kind=kind,inspection=s["id"] in {"doors-siding-windows","reroofing","sign-awning"},reference=f"https://sanfranciscoca.portal.opengov.com/categories/{g}/record-types/{i}",fields=fields)
f.write_text(json.dumps(groups,ensure_ascii=False,indent=2)+"\n")
