from collect import Path, cf, dt, get, iem, json, raw


def daily(d):
    name = "index-" + str(d)
    index = get(name, iem + "nws/afos/list.json?cccc=KMTR&pil=CFWMTR&date=" + str(d))
    if not index:
        return [None]
    return [index] + [
        get("product-" + x["product_id"], x["text_link"])
        for x in json.loads((raw / name).read_bytes())["data"]
        if x["pil"] == "CFWMTR"
    ]


with cf.ThreadPoolExecutor(3) as pool:
    days = [dt.date(2025, 1, 1) + dt.timedelta(days=n) for n in range(714)]
    res = sum(
        pool.map(
            daily,
            [d for d in days if d.day in (1, 8, 15, 22) or d >= dt.date(2026, 11, 15)],
        ),
        [],
    )
    Path(".artifacts/nws.json").write_text(json.dumps(res))
    assert all(res)
