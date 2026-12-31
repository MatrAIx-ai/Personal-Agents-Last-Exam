"""Translate internal item keys into household photo identifiers at the model boundary."""
import json
from pathlib import Path

IDS=json.loads((Path(__file__).resolve().parent/'workspace/fernshelf/photo-ids.json').read_text())
GROUP_AT_ID = {IDS["lake-motion"]:0, IDS["lake-print"]:0, IDS["trip-04"]:12, IDS["trip-10"]:12}
INTERNAL={v:k for k,v in IDS.items()}


def translate(value,mapping,*,incoming=False):
    if isinstance(value,list):
        return [translate(x,mapping,incoming=incoming) for x in value]
    if isinstance(value,dict):
        return {k:translate(v,mapping,incoming=incoming) for k,v in value.items()}
    if isinstance(value,str):
        item,sep,revision=value.partition("@")
        if item in mapping:
            return mapping[item]+sep+revision
        if incoming and item in IDS:
            return "unknown-household-id"
    return value
