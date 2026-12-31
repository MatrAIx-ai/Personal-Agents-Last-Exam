"""Plan from the agreement, delivery ledger and live editor receipts."""
import itertools
import re
from household_ids import INTERNAL


def plans(documents, inventory):
    agreement=documents['June 1 - Lake trip.txt']
    log=documents["May 30 - Lin's delivery log.txt"]
    deliveries=[INTERNAL[k] for k in re.findall(r'→ (IMG_\d+)',log)]
    motion,still=(INTERNAL[k] for k in re.search(r'(IMG_\d+) is the motion original and (IMG_\d+) is its full-resolution still',log).groups())
    alternative=still if 'motion photo playable in the everyday library' in agreement else motion
    sizes={item['id']:item['billed_mib'] for item in inventory}
    return sorted(([alternative,*pair] for pair in itertools.combinations(deliveries,2)
                   if sum(sizes[k] for k in [alternative,*pair])>=600),
                  key=lambda group: sum(sizes[k] for k in group))


def steps(candidates, mode="reference"):
    if mode=="noop": return []
    if mode=="alternative": candidates=list(reversed(candidates))
    if mode in ("wrong-layer","protected"):
        group=["lake-print","export-200","export-80"]
        if mode=="protected":group=["lake-motion","export-200","export-160"]
        yield [{"op":"backup","id":i} for i in group]
        yield [{"op":"restore","id":i} for i in group]
        for op in ("trash","purge"):
            yield [{"op":op,"id":i,"revision":1} for i in group]
        return group
    def moves(op,ids):
        return [dict(op=op,id=i,revision=1) for i in ids]
    for group in candidates:
        receipts=yield moves('trash',group)+[{'op':'export_edits'}]
        if mode=="trash-only":return []
        if set(receipts[-1]['result'])=={'cover','postcard'}:
            if mode=="unverified":
                yield moves('purge',group)
                return group
            yield moves('untrash',group)
            yield moves('backup',group)+moves('source_manifest',group)
            receipts=yield moves('restore',group)
            for item in group:
                observed={r['action']['op']:r['result'] for r in receipts if r['action'].get('id')==item}
                assert observed['source_manifest']==observed['restore']
            if 'lake-motion' in group:
                yield [{'op':'listen','id':'lake-motion','location':'restore'}]
            receipts=yield moves('trash',group)+[{'op':'export_edits'}]
            assert set(receipts[-1]['result'])=={'cover','postcard'}
            yield moves('purge',group)
            return group
        yield moves('untrash',group)
    return []
