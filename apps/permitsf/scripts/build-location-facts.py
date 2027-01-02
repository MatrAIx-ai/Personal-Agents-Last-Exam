#!/usr/bin/env python3
"""Derive public location facts from three selected-field PDDL DataSF snapshots.

Only exact, unambiguous EAS base address+frozen coordinate matches are used.
The raw acquisition pages are retained separately, not bundled with the app.
"""
from __future__ import annotations
import argparse, hashlib, json, re
from collections import Counter, defaultdict
from pathlib import Path

APP=Path(__file__).resolve().parents[1]
def sha(b):return hashlib.sha256(b).hexdigest()
def normalized(x):return ' '.join(str(x or '').upper().split())
def parcel(x):
    p=normalized(x)
    return p if re.fullmatch(r'[0-9A-Z]{7,9}',p) else None
def zoning(x):
    x=normalized(x)
    return x if re.fullmatch(r'[A-Z0-9][A-Z0-9 /.,()+-]{0,39}',x) else None
def year(x):
    v=str(x or '').strip()
    return v if v.isdigit() and len(v)==4 and 1600<=int(v)<=2025 else None
def address_key(n,s):return normalized(str(n or '')+' '+str(s or ''))
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--raw',type=Path,required=True,help='Directory holding safe selected-field response snapshots and source-manifest-private.json')
    args=p.parse_args()
    src=json.loads((args.raw/'source-manifest-private.json').read_bytes())
    coords=json.loads((APP/'catalog/geodata/permit-address-coordinates.json').read_bytes())
    allowed={
        'eas':{'address_number','address_number_suffix','street_full_street_name','address','parcel_number','longitude','latitude'},
        'parcel':{'mapblklot','blklot','zoning_code'},
        'tax':{'parcel_number','year_property_built'}
    }
    metadata={}
    def rows(kind):
        source=src['sources'][kind];source_id=source['endpoint']
        raw_metadata=(args.raw/(source_id+'.metadata.json')).read_bytes()
        m=json.loads(raw_metadata);assert m['id']==source_id and m['licenseId']=='PDDL'
        metadata[kind]={'dataset':'https://data.sf.gov/d/'+source_id,'title':m['name'],
                        'metadata_url':'https://data.sf.gov/api/views/'+source_id,'metadata_sha256':sha(raw_metadata),'license':'PDDL-1.0'}
        count=0
        for entry in source['parts']:
            b=(args.raw/entry['file']).read_bytes()
            assert sha(b)==entry['sha256']
            values=json.loads(b);assert len(values)==entry['rows']
            for r in values:
                assert set(r)<=allowed[kind],f'Unexpected private/other field in {kind}'
                count+=1;yield r
        assert count==source['count']
    by_address=defaultdict(set)
    for r in rows('eas'):
        p=parcel(r.get('parcel_number'))
        try: xy=(round(float(r['longitude']),7),round(float(r['latitude']),7))
        except (ValueError,KeyError):continue
        if not p:continue
        k1=address_key(str(r.get('address_number',''))+str(r.get('address_number_suffix','')),r.get('street_full_street_name'))
        k2=normalized(r.get('address'))
        for k in {k1,k2}&coords.keys():
            by_address[k].add((p,xy))
    matched={k:next(iter(candidates))[0] for k,candidates in by_address.items()
             if len(candidates)==1 and list(next(iter(candidates))[1])==coords[k]}
    wanted=set(matched.values())
    # Map block-lot and zoning are from active parcel rows exact to the EAS parcel number.
    by_parcel=defaultdict(set)
    for r in rows('parcel'):
        p=parcel(r.get('blklot'))
        if p in wanted:
            by_parcel[p].add((parcel(r.get('mapblklot')),zoning(r.get('zoning_code'))))
    # Year built comes only from the latest 2025 closed roll, keyed by the exact same EAS parcel.
    years=defaultdict(set)
    for r in rows('tax'):
        p=parcel(r.get('parcel_number'));y=year(r.get('year_property_built'))
        if p in wanted and y:years[p].add(y)
    def one(values):
        valid={v for v in values if v is not None}
        return next(iter(valid)) if len(valid)==1 else None
    facts={}
    for k,p in sorted(matched.items()):
        pairs=by_parcel.get(p,set())
        mbl=one(v[0] for v in pairs)
        zone=one(v[1] for v in pairs) if mbl else None
        y=one(years.get(p,set()))
        if mbl or zone or y:
            facts[k]={'eas_parcel':p,'mbl':mbl,'zoning':zone,'year_built':y}
    dest=APP/'catalog/geodata/location-facts.json'
    b=(json.dumps(facts,separators=(',',':'),ensure_ascii=False)+'\n').encode();dest.write_bytes(b)
    # Existing modern and legacy source rows stay untouched; report coverage by unique mapped address.
    modern=json.loads((APP/'catalog/records.json').read_bytes())['records']
    modernkeys={address_key(r.get('streetno'),r.get('streetname')) for r in modern if r.get('streetno') and r.get('streetname')}
    source=src['sources']
    clean_sources={}
    for k,v in source.items():
        clean_sources[k]={**metadata[k],**{x:y for x,y in v.items() if x!='parts'},
                          'parts':[{k2:v2 for k2,v2 in r.items() if k2!='file'} for r in v['parts']]}
    fieldcounts=lambda keys:{'mapped_addresses':len(keys&coords.keys()),
        'supplemented':len(keys&facts.keys()),
        'mbl':sum(bool(facts.get(k,{}).get('mbl')) for k in keys),
        'zoning':sum(bool(facts.get(k,{}).get('zoning')) for k in keys),
        'year_built':sum(bool(facts.get(k,{}).get('year_built')) for k in keys)}
    queries=dict(line.split('\t',1) for line in (args.raw/'small-queries.tsv').read_text().splitlines())
    observations={}
    for name in ('eas_count','parcel_count','tax_max'):
        observation_bytes=(args.raw/(name+'.json')).read_bytes();v=json.loads(observation_bytes)
        observations[name]={'url':queries[name],'response_sha256':sha(observation_bytes),'values':v}
    eas_date=observations['eas_count']['values'][0]
    assert eas_date['max_data_as_of'].startswith('2026-12-31') and eas_date['min_data_as_of'].startswith('2026-12-31')
    assert str(observations['tax_max']['values'][0]['closed_roll_year'])=='2025'
    assert int(observations['parcel_count']['values'][0]['count'])>=source['parcel']['count']
    manifest={'schema':'permitsf.location-facts.v1','collected_utc':src['collected_utc'],
              'data_as_of_notes':'EAS current base-address snapshot reports Dec 31 2026 18:01:01; it is joined only to previously frozen exact address coordinates. Active parcel snapshot excludes source rows dated on or after Jan 1 2027. Assessor latest closed roll 2025, published June 2026. This is supplemental public location evidence, not a change to the historic permit record snapshot.',
              'exact_match_rule':'Normalize case/space and concatenate known EAS suffix; exact normalized EAS address and actual frozen 7-decimal coordinate must match. Omit if EAS aliases yield multiple parcel/coordinate candidates. Use exact EAS parcel_number == active parcel blklot and == assessor parcel_number. Conflicting values, absent columns and invalid years are omitted; no fuzzy/range or example-specific match.',
              'sources':clean_sources,'source_observation_checks':observations,'output':'catalog/geodata/location-facts.json','output_sha256':sha(b),
              'input_frozen_coordinates_sha256':sha((APP/'catalog/geodata/permit-address-coordinates.json').read_bytes()),
              'input_frozen_modern_catalogue_sha256':sha((APP/'catalog/records.json').read_bytes()),
              'exact_base_parcel_matches':len(matched),'ambiguous_eas_keys':sum(len(v)>1 for v in by_address.values()),
              'eas_coordinate_mismatch':sum(len(v)==1 and list(next(iter(v))[1])!=coords[k] for k,v in by_address.items()),
              'modern':fieldcounts(modernkeys),'all_mapped':fieldcounts(set(coords)),
              'examples':{k:facts.get(k) for k in ['301 CLAY ST','1 MARKET ST','101 CALIFORNIA ST','1 DR CARLTON B GOODLETT PL']},
              'scope':'One selected-field public location fact row per exact mapped address where at least one of MBL/zoning/year built is known. No owner, occupant, applicant, taxpayer, unit number, contact, assessment/value or other person data selected or retained.'}
    (APP/'evidence/location-facts-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
    print(json.dumps({k:manifest[k] for k in ['all_mapped','modern','exact_base_parcel_matches','ambiguous_eas_keys','eas_coordinate_mismatch','examples','output_sha256']},indent=2))
if __name__=='__main__':main()
