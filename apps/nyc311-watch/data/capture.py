"""Build-time controlled capture. Only allowlisted normalized fields are retained."""
import calendar, collections, concurrent.futures, datetime as d, hashlib, json, math
import pathlib, random, re, time, urllib.parse, urllib.request
from zoneinfo import ZoneInfo

TZ = ZoneInfo("America/New_York")
API = "https://data.cityofnewyork.us/resource/erm2-nwe9.json"
TERMS = "https://data.cityofnewyork.us/stories/s/Terms-of-Use/k9k7-3cje"
COLS = "unique_key,created_date,closed_date,borough,complaint_type,descriptor,agency,status"
BOROUGHS = ["BRONX", "BROOKLYN", "MANHATTAN", "QUEENS", "STATEN ISLAND"]
CATEGORIES = ["Street Condition"]
# Snapshot status normalization, not an inference of past transitions.
STATUS = {"open":"open","assigned":"in_progress","in progress":"in_progress","pending":"in_progress","started":"in_progress","closed":"closed"}
# Enrollment cutoff is frozen to the original capture day; HTTP observations below are actual.
CUTOFF = d.datetime.fromisoformat("2026-11-27T23:59:59-05:00")
SEED = 2681101
OUT = pathlib.Path(__file__).resolve().parent

def jsonbytes(x):
    return (json.dumps(x, indent=2, ensure_ascii=True, sort_keys=True)+"\n").encode()
def sha(b):
    return hashlib.sha256(b).hexdigest()
def instant(x):
    a=d.datetime.fromisoformat(x)
    if a.tzinfo is not None: raise ValueError("expected floating time")
    b=a.replace(tzinfo=TZ)
    if b.utcoffset()!=a.replace(tzinfo=TZ,fold=1).utcoffset(): raise ValueError("ambiguous/nonexistent local time")
    return b.isoformat(timespec="milliseconds")
def obs(at,status,agency,basis,source="nyc311-snapshot"):
    return dict(at=at,status=status,agency=agency,source=source,basis=basis)
def fetch(i):
    year,month=2025+i//12, i%12+1
    ym=f"{year}-{month:02}"
    next_month=f"{year+(month==12)}-{month%12+1:02}-01T00:00:00"
    end=min(next_month,CUTOFF.astimezone(TZ).replace(tzinfo=None).isoformat())
    where=f"complaint_type IN ({','.join(repr(c) for c in CATEGORIES)}) AND created_date >= '{ym}-01T00:00:00' AND created_date < '{end}' AND borough IN ({','.join(repr(b) for b in BOROUGHS)})"
    url=API+"?"+urllib.parse.urlencode({"$select":COLS,"$where":where,"$order":"created_date,unique_key","$limit":50000})
    for n in range(3):
        try:
            with urllib.request.urlopen(url,timeout=60) as r: raw=r.read()
            break
        except OSError:
            if n==2: raise
            time.sleep(n+1)
    observed=d.datetime.now(d.timezone.utc).isoformat(timespec="milliseconds")
    rows=json.loads(raw)
    if not isinstance(rows,list) or len(rows)>=50000: raise ValueError(f"Unexpected or truncated result {ym}")
    excluded=collections.Counter()
    seen=set()
    usable=[]
    for row in rows:
        try:
            key=row["unique_key"]
            if key in seen: excluded["duplicate"]+=1; continue
            seen.add(key)
            at=instant(row["created_date"])
            at_date=d.datetime.fromisoformat(at)
            if at_date>CUTOFF or at_date>d.datetime.fromisoformat(observed): raise ValueError("out of cutoff")
            try:
                closed=instant(row["closed_date"]) if row.get("closed_date") else None
                if closed and not at_date<=d.datetime.fromisoformat(closed)<=d.datetime.fromisoformat(observed): raise ValueError("chronology")
            except ValueError:
                closed=None
                excluded["closure_field_omitted"]+=1
            agency=row["agency"]
            if not re.fullmatch("[A-Z][A-Z0-9]{0,15}",agency): raise ValueError("unsupported agency")
            status=STATUS.get(row.get("status","").lower().strip())
            history=[obs(at,"open",agency,"derived-open-at-creation")]
            if closed:
                entry=obs(closed,"closed",agency,"recorded-closure")
                if closed==at: history=[entry]
                else: history.append(entry)
            if status and d.datetime.fromisoformat(observed)>d.datetime.fromisoformat(history[-1]["at"]):
                history.append(obs(observed,status,agency,"capture-snapshot"))
            if not status: excluded["unmapped_status_not_observed"]+=1
            descriptor=row.get("descriptor") or ""
            case=dict(created_at=at,borough=row["borough"],category=row["complaint_type"],source="nyc311-snapshot",recorded_closed_at=closed,observations=history)
            # This is the city's closed classification column, not problem_detail, address, or text narrative.
            if re.fullmatch(r"[A-Za-z][A-Za-z ()/&,.'-]{0,78}",descriptor): case["descriptor"]=descriptor
            usable.append(case)
        except (TypeError, ValueError, KeyError):
            excluded["invalid_or_ambiguous_row"]+=1
    if not usable: raise ValueError(f"No usable city rows in {ym}; no silent synthetic substitution")
    return ym,usable,dict(query=url,response_received_at=observed,response_sha256=sha(raw),rows=len(rows),usable_rows=len(usable),exclusions=dict(excluded))

def decembers(rows,n):
    rng=random.Random(SEED+240)
    # Match observed same-season borough/category/descriptor/hour combinations from Dec 2025;
    # sample with replacement but choose a separate new calendar day and offset seconds.
    for template in rng.choices(rows,k=n):
        date=f"2026-12-{rng.randint(1,31):02}"
        hour=d.datetime.fromisoformat(template["created_at"]).hour
        at=instant(f"{date}T{hour:02}:{rng.randrange(60):02}:{rng.randrange(60):02}")
        category=template["category"]; agency=template["observations"][0]["agency"]
        case=dict(created_at=at,borough=template["borough"],category=category,source="synthetic-gaps",recorded_closed_at=None,observations=[obs(at,"open",agency,"synthetic-generated","synthetic-gaps")])
        if "descriptor" in template:case["descriptor"]=template["descriptor"]
        yield case

def main():
    original=json.loads((OUT/"capture-v1.json").read_text())
    old_hash=original.get("previous_normalized_sha256",original["normalized_sha256"])
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        sets=list(pool.map(fetch,range(23)))
    median=sorted(len(rows) for _,rows,_ in sets)[11]
    cases=[];counts={}
    def record(ym,items,real,capture):
        for n,x in enumerate(sorted(items,key=lambda x:x["created_at"]),1):
            x["case_id"]=f"{'R' if real else 'S'}{ym.replace('-','')}-{n:02}"
            cases.append(x)
        counts[ym]=dict(real=len(items) if real else 0,synthetic=0 if real else len(items),distinct_creation_dates=len({x["created_at"][:10] for x in items}),capture=capture)
    for i,(ym,rows,capture) in enumerate(sets):
        n=min(len(rows),max(12,min(28,round(18*math.sqrt(len(rows)/median)))))
        rng=random.Random(SEED+i)
        if ym=="2026-11":
            # Include late November candidates still open at the date of capture.
            anchor=[x for x in rows if x["created_at"][:10]>="2026-11-20" and x["observations"][-1]["status"] in ("open","in_progress") and not x["recorded_closed_at"]]
            anchors=rng.sample(anchor,min(len(anchor),5,n))
        else: anchors=[]
        marked={id(x) for x in anchors}
        sample=anchors+rng.sample([x for x in rows if id(x) not in marked],n-len(anchors))
        record(ym,sample,True,capture)
    dec=sets[11][1]
    n=max(12,min(28,round(18*math.sqrt(len(dec)/median))))
    record("2026-12",list(decembers(dec,n)),False,{"reason":"Outside frozen municipal enrollment window; seasonal synthetic data only."})
    seed=dict(account_id="resident-demo",cases=cases,watches=[],activity=[],events=[])
    blob=jsonbytes(seed)
    manifest=dict(dataset="erm2-nwe9",terms=TERMS,source_timezone=str(TZ),cutoff=CUTOFF.isoformat(),normalized_sha256=sha(blob),previous_normalized_sha256=old_hash,evaluation_version="1.1.1",records=len(cases),months=counts)
    meta=json.loads((OUT/"dataset.json").read_text())
    meta["version"]="1.1.1"
    meta["description"]="Timestamped real NYC Open Data snapshots and explicitly marked derived history; December 2026 separately labeled synthetic."
    meta["sources"][0]["description"]="Municipal Street Condition only, allowlisted historical fields only; source identifiers are not redistributed."
    meta["sources"][0]["collection"]={"method":"Deterministic monthly random samples from Socrata allowlist queries in capture-v1.json; November anchor oversample (up to five), no raw files distributed.","collected_at":max(capture["response_received_at"] for _,_,capture in sets)}
    meta["sources"][1]["description"]="Seasonal synthetic December cases; never municipal reports."
    meta["sources"][1]["generation"]={"method":"Draw borough/category/descriptor/hour/agency jointly from eligible December 2025 empirical rows with replacement, choose calendar day and minute/second uniformly.","tool":"data/capture.py","tool_version":"1.1.1","seed":SEED+240,"parameters":{"timezone":str(TZ),"source_month":"2025-12","target_month":"2026-12"}}
    meta["transformations"]=["Monthly uniform sampling without replacement (local seeds 2681101 + zero-based month); allocation round(18*sqrt(eligible_month_volume/median_eligible_volume)), bounded [12,28].","Five latest-month open anchors at most; November 20 onward and no recorded closure, sampled separate from the remainder.","Release-local case IDs; no municipal IDs or free-text, address or coordinates. Fixed classification descriptor when allowlisted.","Derived open at creation is a modeling assumption (historical agency is backfilled from capture, not a proven historic assignment). Recorded closure time is evidence of a closure; raw capture status is only known at HTTP response time.","Synthetic-only December coverage drawn from December 2025; no cross-month fill misrepresented as real."]
    meta["expected_counts"]["records"]=len(cases)
    (OUT/"evaluation-v1.json").write_bytes(blob)
    (OUT/"capture-v1.json").write_bytes(jsonbytes(manifest))
    (OUT/"dataset.json").write_bytes(jsonbytes(meta))
    print("records",len(cases),"real",sum(v["real"] for v in counts.values()),"synthetic",sum(v["synthetic"] for v in counts.values()),sha(blob))
if __name__=="__main__": main()
