from collect import Path, api, get, json, md, urlencode

sid = "9414792"
res = [get(sid, md + "/" + sid + ".json?expand=datums,tidepredoffsets&units=english")]
for year in ["2024", "2025", "2026", "2027"]:
    res.append(
        get(
            sid + "-predictionshilo-" + year + "0101",
            api
            + "api/prod/datagetter?"
            + urlencode(
                dict(
                    product="predictions",
                    application="Datumline",
                    begin_date=year + ("1231" if year == "2024" else "0101"),
                    end_date=year + ("0102" if year == "2027" else "1231"),
                    station=sid,
                    time_zone="gmt",
                    units="english",
                    format="json",
                    interval="hilo",
                    datum="MLLW",
                )
            ),
        )
    )
Path(".artifacts/secondary.json").write_text(json.dumps(res))
