# History before the first check-in

The cutoff is 2026-11-09 20:00 in America/Los_Angeles. The six initial Notes represent three distinct dates. October 26 supplies the agreement, October 27 supplies two saved routines, and November 9 supplies the actual workout, device reading and intake. On the Calendar, the November 9 regular event had already started. Other initial event start times are future plans. The Calendar schema does not record creation time here, so no inferred creation date counts toward coverage.

Run from the package directory. This counts represented source dates with timestamps and excludes subsequent world releases. Hashes and stable record IDs are available in the package manifest and initial workspace. The short history isolates the effect of a single prior agreement over the two-week disruption.

```python
from datetime import datetime
import json
from pathlib import Path
from zoneinfo import ZoneInfo
workspace = Path("tasks/habit-recovery/environment/workspace")
cutoff = datetime.fromisoformat(json.loads((workspace / "meta.json").read_text())["simulated_time"])
zone = ZoneInfo("America/Los_Angeles")
dates = set()
for app, collection, field in [("notes", "notes", "created_at"), ("calendar", "events", "start")]:
    for record in json.loads((workspace / app / "seed.json").read_text())[collection]:
        instant = datetime.fromisoformat(record[field])
        if instant < cutoff:
            dates.add(instant.astimezone(zone).date())
print(sorted(d.isoformat() for d in dates))
```
