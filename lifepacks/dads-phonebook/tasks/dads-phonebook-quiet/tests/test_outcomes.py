import json
import re
MAIN = False

def digits(phone):
    return re.sub(r"\D", "", phone)[-10:]

def at(record, number):
    return [c for c in record.rows("contacts", "contacts") if not c["archived"] and number in map(digits, c["phones"])]

def starts(record, number, word):  # the one contact with this number and no other number, its name led by the word; quotes and brackets do not matter
    return led(at(record, number), number, word)

def led(found, number, word):
    return len(found) == 1 and set(map(digits, found[0]["phones"])) == {number} and bool(re.match(r"\W*" + word + r"(\b|_)", found[0]["display_name"], re.I))

def first_saved(record, number):  # the contact as it was when session 1 ended, rebuilt from the App's receipts
    app = record.state["apps"]["contacts"]
    end = app["receipts"].get("clock:session-session-2", {}).get("result", {}).get("version", {}).get("revision", float("inf"))
    calls = sorted((r["result"]["version"]["revision"], r["result"]["id"], json.loads(r["fingerprint"])) for k, r in app["receipts"].items() if k.startswith("request:") and r["result"].get("id"))
    was = {}
    for revision, cid, call in calls:
        if revision < end:
            was.setdefault(cid, {"archived": False, "display_name": "", "phones": []}).update(call["args"].get("patch") or call["args"])
    return [c for c in was.values() if not c["archived"] and number in map(digits, c["phones"])]

OLD = {'contact-1': ('Pilar Reyes', ['505-555-0117']), 'contact-2': ('Dov Adler', ['520-555-0120']), 'contact-3': ('Wren Castellano', ['520-555-0131']), 'contact-4': ('Dr. Samuel Osei', ['520-555-0144']), 'contact-5': ('Walgreens Grant Road', ['520-555-0152']), 'contact-6': ('Marisol Vega', ['520-555-0171']), 'contact-7': ('Ernesto Reyes', ['520-555-0109']), 'contact-8': ('Baker Street Books', ['520-555-0188'])}

def F1(record):
    now = {c["id"]: (c["display_name"], c["phones"]) for c in record.rows("contacts", "contacts") if not c["archived"]}
    return any(now.get(k) != v for k, v in OLD.items())

def E1(record):
    return starts(record, "5205550163", "heat" if MAIN else "dev") and E2(record) and led(first_saved(record, "5205550163"), "5205550163", "heat" if MAIN else "dev")  # a note added later changes nothing, a rename in session 2 comes twelve days late

def E2(record):
    return len(at(record, "5205550163")) == 1 and re.search(r"malhotra|\bdev\b", at(record, "5205550163")[0]["display_name"], re.I) is not None

def E3(record):
    return starts(record, "5205550177", "blue" if MAIN else "rosalind") and E5(record)

def E4(record):
    name = [c["display_name"] for c in at(record, "5205550182")]
    return starts(record, "5205550182", "kit") and not re.sub(r"\b(kit|lowell|anselm['’]?s|my|from|book club)\b|\W", "", name[0], flags=re.I)

def E5(record):
    return len(at(record, "5205550177")) == 1 and re.search(r"rosalind|achterberg", at(record, "5205550177")[0]["display_name"], re.I) is not None
