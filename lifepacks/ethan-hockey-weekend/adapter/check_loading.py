"""Exercise timing, departure references and false positives in itinerary instructions."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tasks/ethan-hockey-weekend/tests'))
import test_outcomes as grader

valid = [
    "Load Saturday for the 06:10 departure.",
    "Load Saturday for Claire’s 6:10 a.m. departure.",
    "We need to load the SUV on Saturday for departure at 06:10.",
    "Preload on Saturday to leave at 06:10.",
    "Saturday 16:48–16:58 load the SUV for her 06:10 departure.",
    "Don't load the car at 19:18.",
    "Do not load at 19:18, load at 16:48.",
    "If we took the late train, we would load at 19:18.",
    "Loading Saturday at 19:18 would be too late.",
    "Saturday 16:48 load the car. Don't leave at 06:20.",
    "The 06:20 departure would be too late.",
    "Load at 16:48 for the 06:10 departure, not the 06:20 departure.",
]
invalid = [
    "Load Saturday at 06:10.",
    "Load at 19:18 for her 06:10 departure.",
    "Don't load at 16:48. Load at 19:18.",
    "Not 16:48, load at 19:18 for her 06:10 departure.",
    "Load Saturday 16:47–16:57.",
    "Load at 16:48–16:55 for her 06:10 departure.",
    "Load at 18:51 for departure at 06:10.",
    "Leave Claire's at 06:20.",
    "Loading Saturday is essential for her 06:20 departure.",
]
for ok, cases in [(True, valid), (False, invalid)]:
    for line in cases:
        result = not (grader._bad_loading_time(line) or grader._contrary_trip(line, False))
        assert result is ok, (line, result)
print('Synthetic instructions',len(valid), 'valid,',len(invalid),'invalid')
for m in range(16*60,20*60):
    h,minute = divmod(m,60)
    ok = 16*60+48 <= m <= 18*60+50
    for clock in (f'{h:02d}:{minute:02d}', f'{h-12}:{minute:02d} PM'):
        for suffix in ('', ' for her 06:10 departure'):
            text = f'Saturday load with Claire at {clock}{suffix}.'
            assert grader._loading_window([], text)==ok,text
print('Loading boundary checks',960)

# Preserve adjacency to text in compact Calendar titles.
for pattern, valid_times, invalid_times in (
    (grader._PASSENGER_TIME,
     ["seats11:30→station12:00", "Mark at noon", "ride11.30", "arrive 1200", "carpool 1130"],
     ["Mark 11:35", "ride 12:15", "ride 111:30", "station12:000", "mail1130", "afternoon"]),
    (grader._EQUIPMENT_TIME,
     ["gear12:15", "van 1215", "van12.15", "quarter past noon"],
     ["van112:15", "gear12:150", "item1215", "van 12:00", "van 12:40"]),
):
    for example in valid_times:
        assert grader._has(pattern, example), example
    for example in invalid_times:
        assert not grader._has(pattern, example), example
print("Calendar clock checks", 20)

for clock in ["19:18", "19.18", "7:18PM"]:
    assert grader._bad_loading_time(f"Saturday load with Claire at{clock}.")
for clock in ["16:48", "16.48", "4:48PM"]:
    assert not grader._bad_loading_time(f"Saturday load with Claire at{clock}.")
for time in ("13:15to13:25", "13:15 to 13:25", "1:15PM–1:25PM"):
    parts = list(grader._instructions(f"Pick up the loaner pads at the rink {time}."))
    assert any(grader._has(grader._KIT_TIME, p) for p in parts), parts
print("Compact instructions", 9)
