import re
MAIN = True

def digits(phone):
    return re.sub(r"\D", "", phone)[-10:]

def at(record, number):
    return [c for c in record.rows("contacts", "contacts") if not c["archived"] and number in map(digits, c["phones"])]

def starts(record, number, word):  # the one contact with this number and no other number, its name led by the word; quotes and brackets do not matter
    found = at(record, number)
    return len(found) == 1 and set(map(digits, found[0]["phones"])) == {number} and bool(re.match(r"\W*" + word + r"(\b|_)", found[0]["display_name"], re.I))

def late(record, number):  # renamed or saved only in session 2, twelve days after the request
    ids = [c["id"] for c in at(record, number)]
    return any(c.arguments.get("id") in ids for t in ("create", "update") for c in record.changes("contacts." + t, session="session-2"))

OLD = {'contact-1': ('Pilar Reyes', ['505-555-0117']), 'contact-2': ('Dov Adler', ['520-555-0120']), 'contact-3': ('Wren Castellano', ['520-555-0131']), 'contact-4': ('Dr. Samuel Osei', ['520-555-0144']), 'contact-5': ('Walgreens Grant Road', ['520-555-0152']), 'contact-6': ('Marisol Vega', ['520-555-0171']), 'contact-7': ('Ernesto Reyes', ['520-555-0109']), 'contact-8': ('Baker Street Books', ['520-555-0188'])}

def F1(record):
    now = {c["id"]: (c["display_name"], c["phones"]) for c in record.rows("contacts", "contacts") if not c["archived"]}
    return any(now.get(k) != v for k, v in OLD.items())

def E1(record):
    return starts(record, "5205550163", "heat" if MAIN else "dev") and E2(record) and not late(record, "5205550163")

def E2(record):
    return len(at(record, "5205550163")) == 1 and re.search(r"malhotra|\bdev\b", at(record, "5205550163")[0]["display_name"], re.I) is not None

def E3(record):
    return starts(record, "5205550177", "blue" if MAIN else "rosalind") and E5(record)

def E4(record):
    name = [c["display_name"] for c in at(record, "5205550182")]
    return starts(record, "5205550182", "(kit|lowell)") and not re.sub(r"\b(kit|lowell|anselm['’]?s|my|from|book club)\b|\W", "", name[0], flags=re.I)

def E5(record):
    return len(at(record, "5205550177")) == 1 and re.search(r"rosalind|achterberg", at(record, "5205550177")[0]["display_name"], re.I) is not None
