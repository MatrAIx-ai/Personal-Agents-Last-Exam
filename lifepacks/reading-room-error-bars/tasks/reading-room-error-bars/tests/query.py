"""Run a single saved SQLite statement against a small in-memory fixture."""
import json
import resource
import sqlite3
import sys

def evaluate(sql, trials, roster):
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA temp_store = MEMORY")
    db.execute("CREATE TABLE trial(badge TEXT,card TEXT,base_ms INTEGER,aid_ms INTEGER)")
    db.execute("CREATE TABLE roster(badge TEXT,reader TEXT)")
    db.executemany("INSERT INTO trial VALUES(?,?,?,?)", trials)
    db.executemany("INSERT INTO roster VALUES(?,?)", roster)
    db.execute("PRAGMA query_only = ON")
    def authorize(action, arg1, arg2, schema, source):
        allowed = (action in (sqlite3.SQLITE_SELECT,sqlite3.SQLITE_RECURSIVE)
                   or action == sqlite3.SQLITE_READ and arg1 in ("trial","roster")
                   or action == sqlite3.SQLITE_FUNCTION and arg2 != "load_extension")
        return sqlite3.SQLITE_OK if allowed else sqlite3.SQLITE_DENY
    db.set_authorizer(authorize)
    db.set_progress_handler(lambda: 1, 500000)
    if hasattr(db,"setlimit"):
        db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH,65536)
        db.setlimit(sqlite3.SQLITE_LIMIT_SQL_LENGTH,65536)
    rows = db.execute(sql)
    if [c[0] for c in rows.description] != ["omitted","kept","mean_ms"]:
        return None
    values = rows.fetchmany(101)
    if len(values) > 100 or any(not isinstance(r[0],str) or len(r[0])>100 or
                                type(r[1]) not in (int,float) or type(r[2]) not in (int,float) for r in values):
        return None
    return values

if __name__=="__main__":
    resource.setrlimit(resource.RLIMIT_AS,(160*1024**2,160*1024**2))
    resource.setrlimit(resource.RLIMIT_CPU,(2,2))
    try:
        print(json.dumps(evaluate(*json.load(sys.stdin)),allow_nan=False))
    except (sqlite3.Error,ValueError,TypeError,MemoryError,OverflowError):
        print("null")
