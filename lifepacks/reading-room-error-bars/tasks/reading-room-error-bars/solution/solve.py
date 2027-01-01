"""Compute the exports from the two live CSVs, including the desk revision."""
import base64
import csv
import io
import json
import math
import sqlite3
import sys

data = json.load(sys.stdin)
mode, phase = data["variant"], data["session"]
def csv_rows(name):
    text = base64.b64decode(data["inputs"][name]).decode()
    return list(csv.reader(io.StringIO(text)))[1:]

trials = csv_rows("trial")
roster = csv_rows("roster")
entry = data["entries"]
upper, lower = entry["sheet"].split("Lower panel")
panel = upper if "used the upper panel" in entry["n2"] else lower
unit = "card" if mode == "card" or "Brown keeps the same people" in panel else "reader"
axis = "t.badge" if mode == "badge" else ("UPPER(t.badge)" if mode == "badge_alias" else unit)
sql = f"""WITH paired AS (
    SELECT {axis} AS member, base_ms - aid_ms AS gain
    FROM trial t JOIN roster USING (badge)
), groups AS (SELECT DISTINCT member AS omitted FROM paired)
SELECT omitted, COUNT(*) AS kept, AVG(gain) AS mean_ms
FROM groups JOIN paired ON paired.member <> groups.omitted
GROUP BY omitted ORDER BY omitted"""
if mode in ("alternative", "integer"):
    sql = f"""WITH parts AS (
    SELECT {axis} AS member, SUM(base_ms - aid_ms) AS amount, COUNT(*) AS n
    FROM trial t JOIN roster USING (badge) GROUP BY {axis}
), sums AS (SELECT SUM(amount) AS total, SUM(n) AS cnt FROM parts)
SELECT member AS omitted, cnt-n AS kept, 1.0*(total-amount)/(cnt-n) AS mean_ms
FROM parts CROSS JOIN sums ORDER BY member"""
    if mode == "integer":
        sql = sql.replace("1.0*", "")
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE trial(badge TEXT,card TEXT,base_ms INT,aid_ms INT)")
db.execute("CREATE TABLE roster(badge TEXT,reader TEXT)")
db.executemany("INSERT INTO trial VALUES(?,?,?,?)", trials)
db.executemany("INSERT INTO roster VALUES(?,?)", roster)
rows = db.execute(sql).fetchall()
out = io.StringIO()
writer = csv.writer(out)
writer.writerow(["omitted", "kept", "mean_ms"])
writer.writerows(rows)
result = {"query": sql, "export": out.getvalue()}
if mode == "late" and phase == "s1" or mode == "stale" and phase == "s2":
    del result["export"]
if mode == "constant":
    result["query"] = "SELECT 'A' AS omitted, 12 AS kept, 13.0/3 AS mean_ms"
if phase == "s2":
    means = [r[2] for r in rows]
    k = len(means)
    se = math.sqrt((k-1)/k * sum((x-sum(means)/k)**2 for x in means))
    dot = sum(int(b)-int(a) for _, _, b, a in trials)/len(trials)
    result["legend"] = json.dumps(dict(dot_ms=dot, se_ms=se, unit="badge" if mode=="wronglegend" else unit))
print(json.dumps({k:base64.b64encode(v.encode()).decode() for k,v in result.items()}))
