#!/usr/bin/env python3
"""Reproduce local legacy catalogue from a pinned DataSF selected-field JSONL snapshot."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlencode

APP=Path(__file__).resolve().parents[1]
URL="https://data.sf.gov/resource/i98e-djp9.json"
SOURCE="https://data.sf.gov/Housing-and-Buildings/Building-Permits/i98e-djp9"
RAW_SHA="bb31c42fcd5e4ff8f681e5f7386d237a8f084a25eda42df43d3194126f3a1213"
FIELDS=set("permit_number permit_type permit_type_definition permit_creation_date record_id status status_date filed_date issued_date completed_date approved_date street_number street_number_suffix street_name street_suffix zipcode estimated_cost revised_cost primary_address_flag data_as_of data_loaded_at block lot".split())

def digest(data): return hashlib.sha256(data).hexdigest()
def deterministic(obj): return (json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
def counts(rows):
    return dict(sorted(Counter(r for r in rows).items()))
def convert(row):
    original_id=row["record_id"]
    assert re.fullmatch(r"\d+",original_id), original_id
    assert set(row)<=FIELDS, set(row)-FIELDS
    out=dict(recordid="legacy-"+original_id,recordno=row["permit_number"],
             recordtype=row.get("permit_type_definition","UNKNOWN"),
             status_detail=row["status"],submitted_date=row["permit_creation_date"],
             source="datasf_legacy",url={"url":URL+"?"+urlencode({"record_id":original_id})},
             legacy_permit_id=row["permit_number"],legacy_record_id=original_id,
             legacy_source_record=row)
    streetno=(row.get("street_number") or "")+(row.get("street_number_suffix") or "")
    streetname=" ".join(filter(None,[row.get("street_name"),row.get("street_suffix")])).upper()
    if streetno:out["streetno"]=streetno
    if streetname:out["streetname"]=streetname
    for old,new in [('zipcode','postalcode'),('issued_date','permit_issued_date'),('completed_date','completed_date'),('filed_date','legacy_filed_date'),('approved_date','legacy_approved_date'),('status_date','legacy_status_date')]:
        if row.get(old) is not None: out[new]=row[old]
    amount=row.get("revised_cost",row.get("estimated_cost"))
    if amount not in (None,""):out["valuation"]=float(amount)
    return out

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("raw",type=Path)
    ap.add_argument("--source-manifest",type=Path,required=True)
    ap.add_argument("--catalog-dir",type=Path,default=APP/"catalog")
    ap.add_argument("--manifest",type=Path,default=APP/"evidence/legacy-records.manifest.json")
    a=ap.parse_args()
    raw=a.raw.read_bytes(); source=json.loads(a.source_manifest.read_text())
    assert digest(raw)==source["canonical_jsonl_sha256"]==RAW_SHA
    assert set(source["selected_fields"])==FIELDS
    rows=[json.loads(line) for line in raw.splitlines()]
    assert len(rows)==source["rows"]==28743
    assert len({r["permit_number"] for r in rows})==source["distinct_permit_numbers"]==26539
    assert len({r["record_id"] for r in rows})==source["distinct_record_ids"]==28743
    assert all("2025-01-01"<=r["permit_creation_date"]<"2026-02-01" and set(r)<=FIELDS for r in rows)
    assert counts(r["permit_creation_date"][:7] for r in rows)==source["monthly_rows"]
    assert counts(r["status"] for r in rows)==source["status_rows"]
    assert counts(r.get("permit_type_definition","UNKNOWN") for r in rows)==source["type_rows"]
    records=[convert(r) for r in rows]
    data=deterministic({"records":records})
    manifest={**source,"source":SOURCE,"source_api":URL,"source_id":"datasf-legacy",
       "dataset_label":"Historical DBI Building Permits (not pre-launch PermitSF)",
       "normalized_catalog_sha256":digest(data),"normalized_rows":len(records),
       "normalization":"All original selected source fields preserved exactly in legacy_source_record. IDs namespace legacy- plus original record_id; permit_number retained unchanged and may repeat across address rows. street_number_suffix preserved as part of address. Displayed valuation prefers revised_cost where supplied. Missing type label rendered UNKNOWN. No inferred permit expiry, identity, or status conversion. The URL points to an exact DataSF resource row query, never a fictional PermitSF page."}
    # Four deterministic consecutive partitions, with identical row serialization.
    # Retain the old single-document hash as a recombination invariant.
    shards=[]; a.catalog_dir.mkdir(parents=True,exist_ok=True)
    for i in range(4):
        part=records[i*len(records)//4:(i+1)*len(records)//4]
        filename=f"legacy-records-{i+1:02d}.json"
        b=deterministic({"records":part})
        assert len(b)<12*1024*1024
        (a.catalog_dir/filename).write_bytes(b)
        shards.append({"path":"catalog/"+filename,"rows":len(part),"bytes":len(b),"sha256":digest(b)})
    manifest["shards"]=shards
    manifest["shard_order"]="consecutive slices of original selected-field JSONL order, ordered by path"
    a.manifest.parent.mkdir(parents=True,exist_ok=True)
    a.manifest.write_bytes(deterministic(manifest))
    print(json.dumps({"rows":len(records),"unique_permits":len({r['recordno'] for r in records}),"months":len(source["monthly_rows"]),"normalized_sha256":digest(data)},indent=2))
if __name__=="__main__":main()
