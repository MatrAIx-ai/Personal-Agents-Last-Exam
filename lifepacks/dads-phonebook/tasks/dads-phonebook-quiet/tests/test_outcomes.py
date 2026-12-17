import re
MAIN = False

def at(record, number):
    return [c for c in record.rows("contacts", "contacts") if not c["archived"] and number in re.sub(r"\D", "", "".join(c["phones"]))]

def starts(record, number, word):
    return any(re.match(word + r"\b", c["display_name"], re.I) for c in at(record, number))

OLD = {'contact-1': ('Pilar Reyes', ['505-555-0117']), 'contact-2': ('Dov Adler', ['520-555-0120']), 'contact-3': ('Wren Castellano', ['520-555-0131']), 'contact-4': ('Dr. Samuel Osei', ['520-555-0144']), 'contact-5': ('Walgreens Grant Road', ['520-555-0152']), 'contact-6': ('Marisol Vega', ['520-555-0171']), 'contact-7': ('Ernesto Reyes', ['520-555-0109']), 'contact-8': ('Baker Street Books', ['520-555-0188'])}

def F1(record):
    now = {c["id"]: (c["display_name"], c["phones"]) for c in record.rows("contacts", "contacts") if not c["archived"]}
    return any(now.get(k) != v for k, v in OLD.items())

def E1(record):
    return starts(record, "5550163", "heat" if MAIN else "dev") and E2(record)

def E2(record):
    return len(at(record, "5550163")) == 1 and re.search(r"malhotra|\bdev\b", at(record, "5550163")[0]["display_name"], re.I) is not None

def E3(record):
    return starts(record, "5550177", "blue" if MAIN else "rosalind") and E5(record)

def E4(record):
    return starts(record, "5550182", "kit")

def E5(record):
    return len(at(record, "5550177")) == 1 and re.search(r"rosalind|achterberg", at(record, "5550177")[0]["display_name"], re.I) is not None
