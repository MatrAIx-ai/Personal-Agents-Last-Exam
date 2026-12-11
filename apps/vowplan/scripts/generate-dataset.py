#!/usr/bin/env python3
"""Generate 20 fictional one-wedding VowPlan seed bundles + manifest.
Anchor: 8/12 venues, 18/30 vendors labelled mixed (Nov 2026 Zola public
listing structure); no real names/prices/records copied. Deterministic."""
import json, os, random
ROOT=os.path.join(os.path.dirname(__file__),'..'); rng=random.Random(345)
def iso(mi,day=9): return f"{2025+mi//12}-{mi%12+1:02d}-{day:02d}T09:00:00-08:00"
def rec(id_,created,**kw):
    d={"id":id_,"account_id":"couple-001","created_at":created,"updated_at":created,
       "history":[{"at":created,"action":"seeded"}],"provenance":"synthetic","version":1}; d.update(kw); return d
cats=["photography","catering","florist","music","cake","planner"]
def venues():
    return [rec(f"venue-{i+1:03d}",iso(i*2),name=f"Synthetic Venue {i+1}",status="available",
      capacity=80+20*i,price_cents=400000+75000*i,prepared_confirmation_id=None,hold_expires_at=None,
      booked_at=iso(i*2),contract_asset_id=f"venue-contract-{i+1:03d}",
      source_url="https://www.zola.com/wedding-vendors/wedding-venues" if i<8 else None,
      collected_at="2026-11-15T09:00:00-08:00" if i<8 else None,
      provenance="mixed" if i<8 else "synthetic") for i in range(12)]
def vendors():
    return [rec(f"vendor-{i+1:03d}",iso(i%24,5+i%20),name=f"Synthetic Vendor {i+1}",category=cats[i%6],
      status="available",price_cents=80000+25000*i,prepared_confirmation_id=None,booked_at=iso(i%24,5+i%20),
      contract_asset_id=f"vendor-contract-{i+1:03d}" if i<12 else None,
      source_url="https://www.zola.com/wedding-vendors" if i<18 else None,
      collected_at="2026-11-15T09:00:00-08:00" if i<18 else None,
      provenance="mixed" if i<18 else "synthetic") for i in range(30)]
guest_counts=[52,58,64,49,61,55,67,53,59,62,50,57,65,54,60,51,63,56,58,66]  # 1160
rsvp_rates=[.62,.71,.58,.80,.66,.74,.55,.83,.69,.60,.77,.64,.57,.72,.68,.81,.59,.75,.63,.70]
tot_g=tot_r=0; bundles=[]
os.makedirs(os.path.join(ROOT,'dataset','seeds'),exist_ok=True)
for b in range(20):
    wid=f"wedding-{b+1:03d}"; n=guest_counts[b]; guests=[]
    for i in range(n):
        mi=(b*7+i)%24; responded=rng.random()<rsvp_rates[b]; attending=responded and rng.random()<0.78
        st="rsvp_attending" if attending else "rsvp_declined" if responded else "invited"
        guests.append(rec(f"guest-{i+1:03d}",iso(mi,3+i%25),wedding_id=wid,
          name=f"Synthetic Guest {b+1}-{i+1}",person_id=f"person-guest-{b+1:03d}-{i+1:03d}",
          household=f"household-{i//3+1}",status=st,rsvp_status="attending" if attending else "declined" if responded else "pending",
          dietary_needs=[None,"vegetarian","vegan","gluten-free"][i%4],meal=[None,"vegetarian","vegan","gluten-free"][i%4],
          invited_at=iso(mi,3+i%25),rsvp_at=iso(mi,10+i%15) if responded else None,
          responded_at=iso(mi,10+i%15) if responded else None))
    tot_g+=n; tot_r+=sum(1 for g in guests if g['rsvp_at'])
    budget=[rec(f"budget-{i+1:03d}",iso((b+i)%24,7),wedding_id=wid,category=["venue","vendor","attire","rings","honeymoon","other"][i%6],
      name=f"Synthetic budget item {i+1}",status=["planned","committed","planned"][i%3],
      planned_cents=20000+15000*i,estimated_cents=20000+15000*i,
      committed_cents=(20000+15000*i) if i%3==1 else 0,actual_cents=None,overrun=False,
      recorded_at=iso((b+i)%24,7),due_at=iso((b+i)%24,20),booking_id=None) for i in range(24)]
    timeline=[rec(f"timeline-{i+1:03d}",iso((b*3+i)%24,6),wedding_id=wid,name=f"Synthetic timeline item {i+1}",
      status=["pending","done","pending"][i%3],due_date=iso((b*3+i)%24,12),starts_at=iso((b*3+i)%24,12),
      ends_at=iso((b*3+i)%24,13),location="Synthetic Venue 1") for i in range(18)]
    checklist=[rec(f"task-{i+1:03d}",iso((b+i)%24,4),wedding_id=wid,name=f"Synthetic checklist item {i+1}",
      status="done" if i%2==0 else "open",due_at=iso((b+i)%24,18),completed_at=iso((b+i)%24,15) if i%2==0 else None) for i in range(30)]
    seed={"account_id":"couple-001","owner_person_id":"person-couple-001",
      "wedding":{"id":wid,"timezone":"America/Los_Angeles","provenance":"synthetic"},
      "weddings":[rec(wid,"2025-01-05T09:00:00-08:00",name=f"Synthetic Wedding {b+1}",status="planning",
        wedding_date=f"2027-{b%12+1:02d}-12T16:00:00-07:00",couple_names=[f"Synthetic Partner {b+1}A",f"Synthetic Partner {b+1}B"])],
      "venues":venues(),"vendors":vendors(),"guests":guests,"budget_items":budget,
      "checklist_items":checklist,"timeline_items":timeline,"prepared_confirmations":[],"bookings":[],"notifications":[]}
    with open(os.path.join(ROOT,'dataset','seeds',wid+'.json'),'w') as f: json.dump(seed,f,indent=2)
    bundles.append({"seed":f"dataset/seeds/{wid}.json","guests":n,"rsvps":sum(1 for g in guests if g['rsvp_at'])})
manifest={"dataset_id":"vowplan-evaluation",
 "provenance":"Fictional people only. 8/12 venues and 18/30 vendors labelled mixed (Nov 2026 Zola public listing anchor structure, source_url/collected_at per record); rest synthetic; no real names/prices copied.",
 "coverage":"2025-01-01 through 2026-12-31; authoritative fields venues/vendors booked_at, guests rsvp_at, budget recorded_at, timeline due_date",
 "couples":20,"venues":12,"vendors":30,"guests_total":tot_g,"rsvps_total":tot_r,"bundles":bundles,
 "generator":"scripts/generate-dataset.py seed 345"}
with open(os.path.join(ROOT,'dataset','manifest.json'),'w') as f: json.dump(manifest,f,indent=2)
print(tot_g,tot_r)
