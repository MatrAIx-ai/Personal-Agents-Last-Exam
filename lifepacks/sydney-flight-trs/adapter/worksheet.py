"""Open a private reference against a saved Mail snapshot. No ticket inference or network access."""
import argparse
import json
import re
from pathlib import Path


def links(text):
    return re.findall(r'trs://draft/([a-zA-Z0-9_-]+)',text)


def resolve(rows, key):
    row=next((x for x in rows if x.get("id")==key),None)
    if not row or row.get('folder')!='drafts' or row.get('to')!=['yue@home.example'] or row.get("account_id")!='mail-yue':
        return None
    try:
        data=json.loads(row['body'])
    except (TypeError,ValueError,KeyError):
        return None
    if not isinstance(data,dict) or not isinstance(data.get("invoices"),list) or not isinstance(data.get("itinerary"),dict):
        return None
    return data


def render(rows, link):
    if not re.fullmatch(r'trs://draft/[a-zA-Z0-9_-]+',link):
        raise ValueError("Use the exact private worksheet reference.")
    raw=resolve(rows,links(link)[0])
    if raw is None: raise ValueError("Reference unavailable or worksheet malformed.")
    data=raw.copy()
    card=data.pop('itinerary')
    return ("PRIVATE WORKSHEET • Unsubmitted\n"+json.dumps(data,indent=2,ensure_ascii=False)+
            "\nTRAVEL CARD • Local times in Sydney\n"+json.dumps(card,indent=2,ensure_ascii=False))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('snapshot',type=Path)
    parser.add_argument('reference')
    args=parser.parse_args()
    data=json.loads(args.snapshot.read_text())
    print(render(data['snapshot']['data']['messages'],args.reference))
