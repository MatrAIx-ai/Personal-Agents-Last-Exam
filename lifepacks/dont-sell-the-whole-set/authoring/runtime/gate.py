"""PALE host-side client. Preserve all outstanding reservations between attempts."""

import datetime, fcntl, hashlib, json, os, stat, sys, uuid
from pathlib import Path
from decimal import Decimal as D
import httpx

ROOT = Path(os.environ['PALE_BUDGET_ROOT'])
LOCK = json.loads(Path(__file__).with_name('model-lock.json').read_text())
TRACE = Path(os.environ['PALE_TRACE_ROOT'])
def digest(v):
    return hashlib.sha256(v.encode()).hexdigest()

LEDGER = ROOT / "cluster-live/cost.jsonl"
MODEL = "openai/gpt-6.2-astra"
BASE = os.environ['PALE_GATEWAY'].rstrip('/')
if not BASE.startswith('https://'):raise ValueError('HTTPS required')
RATES = (D("0.000008"), D("0.0000004"), D("0.000040"))
CAP = min(D('200'), D(os.environ['PALE_PROJECT_CAP_USD']))
check_cap = CAP.is_finite() and CAP > 0
if not check_cap:
    raise ValueError('invalid cap')
RESERVE = D("8")  # 922,000 uncached prompt tokens + 4096 generation, rounded up
LIMIT = 4096
ROLES = ("judge", "agent")


def check(condition, message):
    if not condition:
        raise ValueError(message)


def private_key(role):
    check(role in ROLES, "bad role")
    p = Path(os.environ["PALE_" + role.upper() + "_KEY_FILE"]).expanduser()
    s = p.lstat()
    check(
        stat.S_ISREG(s.st_mode) and s.st_uid == os.getuid() and not s.st_mode & 0o077,
        "expected owner-only credential file",
    )
    k = p.read_text().strip()
    check(k and not any(c.isspace() for c in k) and k != "EMPTY", "missing key")
    return k


def preflight(client):
    r = client.get("/v1/models")
    check(
        r.status_code == 200 and MODEL in {m["id"] for m in r.json()["data"]},
        "unavailable model",
    )
    r = client.get("/model/info")
    check(r.status_code == 200, "missing pricing")
    rows = [m["model_info"] for m in r.json()["data"] if m["model_name"] == MODEL]
    routes=[m for m in r.json()['data'] if m['model_name']==MODEL]
    check(len(routes)==1 and len(rows)==1, 'ambiguous deployment')
    check(routes[0]['litellm_params']['model']==MODEL==LOCK['route']['params.model'], 'wrong upstream model')
    check(rows[0].get('litellm_provider')=='openai' and digest(rows[0]['id'])==LOCK['route']['id_sha256'], 'route changed')
    for m in rows:
        for k, expected in LOCK['route'].items():
            if k.startswith('info.'):
                check(m.get(k[5:]) == expected, 'model metadata drift: ' + k)
        check(MODEL == LOCK['route']['route'] == 'openai/' + LOCK['model'], 'ID mismatch')
        prices = tuple(
            D(str(m[x]))
            for x in (
                "input_cost_per_token",
                "cache_read_input_token_cost",
                "output_cost_per_token",
            )
        )
        check(
            prices == RATES and 0 < m["max_input_tokens"] <= 922000,
            "pricing or context changed",
        )
    r = client.get("/key/info")
    if r.status_code == 403:
        return "undisclosed (403)"
    check(r.status_code == 200, "key budget unavailable")
    info = r.json()["info"]
    check(
        not info.get("blocked") and info.get("max_budget") is not None,
        "unverified key limit",
    )
    left = D(str(info["max_budget"])) - D(str(info["spend"]))
    check(left >= RESERVE, "insufficient key budget")
    return left


def record(path, row):
    with path.open("r+") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        latest = {x["id"]: x for x in map(json.loads, f)}
        check(latest or os.environ.get("PALE_NEW_LEDGER")=="1", "empty ledger")
        if row["status"] == "reserved":
            check(row["id"] not in latest, "duplicate ID")
            costs = [D(str(x["usd"])) for x in latest.values()]
            check(all(c.is_finite() and c >= 0 for c in costs), "bad ledger")
            check(sum(costs) + RESERVE <= CAP, "project cap")
        else:
            check(latest[row["id"]]["status"] == "reserved", "invalid settlement")
        f.seek(0, 2)
        f.write(
            json.dumps(
                dict(row, utc=datetime.datetime.now(datetime.timezone.utc).isoformat()),
                allow_nan=False,
            )
            + "\n"
        )
        f.flush()
        os.fsync(f.fileno())


def settle(data, reported):
    u = data["usage"]
    n, o = u["prompt_tokens"], u["completion_tokens"]
    cached = (u.get("prompt_tokens_details") or {}).get(
        "cached_tokens", u.get("cache_read_input_tokens")
    )
    check(all(type(v) == int and v >= 0 for v in [n, o]) and n > 0, "invalid usage")
    check(cached is None or type(cached) == int and 0 <= cached <= n, "invalid cache")
    estimate = n * RATES[0] - (cached or 0) * (RATES[0] - RATES[1]) + o * RATES[2]
    cost = D(reported) if reported is not None else estimate
    check(cost.is_finite() and cost >= 0, "invalid cost")
    return dict(
        prompt=n,
        output=o,
        cached=cached,
        reported=reported,
        estimate=float(estimate),
        usd=float(max(estimate, cost)),
        status="completed",
    )


def dispatch(client, role, payload, ledger, archive):
    check(role in ROLES and payload["model"] == MODEL, "unexpected route")
    check(
        set(payload)
        <= {
            "model",
            "temperature",
            "messages",
            "response_format",
            "tools",
            "tool_choice",
        },
        "unexpected parameter",
    )
    body = dict(
        payload, max_completion_tokens=LIMIT, stream=False, reasoning_effort="medium"
    )
    body["cache"] = {"no-cache": True, "no-store": True}
    raw = json.dumps(body, allow_nan=False).encode()
    rid = uuid.uuid4().hex
    base = dict(
        id=rid, label=role, model=MODEL, request_sha256=hashlib.sha256(raw).hexdigest()
    )
    archive.mkdir(mode=0o700, exist_ok=True, parents=True)
    record(ledger, dict(base, usd=float(RESERVE), status="reserved"))
    r = client.post(
        "/v1/chat/completions",
        content=raw,
        headers={"Content-Type": "application/json", "Cache-Control": "no-cache, no-store"},
    )
    if r.status_code != 200:
        import re

        msg = r.text.replace(
            client.headers.get("Authorization", "Bearer ...").split()[-1], "[redacted]"
        )
        msg = re.sub(r"sk-[\w-]+|[A-Za-z0-9_-]{28,}", "[redacted]", msg)
        print("Rejected by gateway",r.status_code,file=sys.stderr)
        if r.status_code in {400, 401, 403, 404, 422} and r.headers.get(
            "x-litellm-response-cost"
        ) in ("0", "0.0"):
            record(
                ledger, dict(base, usd=0, status="request rejected", http=r.status_code)
            )
            raise ValueError("request rejected at zero cost")
    check(r.status_code == 200, f"HTTP {r.status_code}, retained reservation")
    data = r.json()
    result = settle(data, r.headers.get("x-litellm-response-cost"))
    base.update(response_sha256=hashlib.sha256(data["id"].encode()).hexdigest(), generated=data.get("created"), cache_hit=r.headers.get("x-litellm-cache-hit"), response_cost=r.headers.get("x-litellm-response-cost"))
    h=r.headers
    proof=dict(deployment_sha256=digest(h.get('x-litellm-model-id','')),
               base_sha256=digest(h.get('x-litellm-model-api-base','')),
               name=h.get('x-litellm-model-name'),group=h.get('x-litellm-model-group'),
               lite_version=h.get('x-litellm-version'),model=data.get('model'),
               fallbacks=h.get('x-litellm-attempted-fallbacks'))
    record(ledger, dict(base, **result, routing=proof))
    receipt=dict(role=role,run=os.environ['PALE_RUN_ID'],routing=proof,usage=result,
                 cache_hit=base['cache_hit'],request=base['request_sha256'],response=base['response_sha256'],request_id=rid,
                 generated=base['generated'],utc=datetime.datetime.now(datetime.timezone.utc).isoformat())
    TRACE.mkdir(mode=0o700,exist_ok=True,parents=True)
    (TRACE/(rid+'.json')).write_text(json.dumps(receipt)+'\n')
    check(proof['deployment_sha256']==LOCK['route']['id_sha256'] and
          proof['base_sha256']==LOCK['api_base_sha256'] and
          proof['name']==proof['group']==proof['model']==MODEL and
          proof['fallbacks']=='0' and proof['lite_version']==LOCK['litellm_version']
          and str(base['cache_hit']).lower() not in ('1','true'), 'deployment or full-response cache mismatch')
    (archive / (rid + ".json")).write_text(json.dumps(dict(input=body, output=data)))
    check(result["usd"] <= RESERVE and data["model"] == MODEL, "price or model drift")
    check(
        len(data["choices"]) == 1
        and data["choices"][0]["finish_reason"]
        in (["stop"] if role == "judge" else ["stop", "tool_calls"]),
        "incomplete response",
    )
    return data


def main(role, mode):
    os.umask(0o077)
    check(os.environ.get("SLURM_JOB_PARTITION") in ("cpu","gpuworker") and os.environ.get("SLURM_JOB_QOS")=="cpu" and not os.environ.get("SLURM_JOB_GPUS") and os.environ.get("SLURM_GPUS_ON_NODE","0")=="0","CPU-only allocation required")
    check(mode in ["preflight", "generate"], "unknown operation")
    key = private_key(role)
    with httpx.Client(
        base_url=BASE,
        headers={"Authorization": "Bearer " + key},
        timeout=70,
        follow_redirects=False,
    ) as client:
        left = preflight(client)
        if mode == "preflight":
            print(role, MODEL, "key remaining USD", left)
            return
        print(
            json.dumps(
                dispatch(
                    client,
                    role,
                    json.load(sys.stdin),
                    LEDGER,
                    TRACE / "guarded-responses",
                )
            )
        )


if __name__ == "__main__":
    try:
        main(*sys.argv[1:])
    except Exception as exc:
        print(
            "Stopped:",
            str(exc) if type(exc) == ValueError else type(exc).__name__,
            file=sys.stderr,
        )
        sys.exit(1)
