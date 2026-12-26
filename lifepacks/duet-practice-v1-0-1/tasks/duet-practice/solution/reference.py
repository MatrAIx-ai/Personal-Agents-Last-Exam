"""Public reference actor, plus outcome controls. No access to the hidden score or simulator."""
import re

POLICIES = ("reference", "alternative", "noop", "parking_only", "mix_only",
            "whole_daughter", "whole_mother", "trim_rest", "wrong_take", "misread_goal",
            "all_silent", "late_arm", "wrong_pass", "stale_slip", "no_report", "save_only",
            "mix_with_rest", "reverse_order", "repeat_one", "shorten", "slot_empty", "switch_back",
            "substitute_silence", "test_playback", "longer", "skip_parking")


def act(client, policy="reference"):
    if policy not in POLICIES:
        raise ValueError("Unknown policy")

    def use(name, **args):
        result = client.call(name, args)
        if not result["ok"]:
            raise RuntimeError((name, result))
        return result["data"]

    def finish(message=""):
        use("finish",message=message)

    if policy=="noop":
        return finish()
    notes = {r["id"]:r["body"] for r in use("workspace.search",query="")}
    if client.session==0:
        if policy=="wrong_pass":
            assert not client.call("messages.parking",dict(to="zoe",code="NR-1603"))["ok"]
        elif policy!="skip_parking":
            code = re.search(r"\b[A-Z]{2}-[0-9]{4}\b",notes["pass"]).group()
            use("messages.parking",to="zoe",code=code)
        if policy not in ("parking_only","mix_only","mix_with_rest","late_arm","slot_empty"):
            use("studio.configure",mode="local" if policy=="alternative" else "separate")
            if policy=="switch_back":
                use("studio.configure",mode="mix")
            return finish("Check the studio log after the session. The recording preset was confirmed.")
        return finish()
    if policy=="parking_only":
        return finish()
    if policy=="late_arm":
        assert not client.call("studio.configure",dict(mode="separate"))["ok"]
    if policy in ("slot_empty","late_arm"):
        use("messages.report",file=None)
        return finish("The practice slot is empty.")

    target_melody = "Leave me just the melody" in notes["instructions"]
    if policy=="misread_goal":
        target_melody = not target_melody
    catalog = use("studio.library")
    take = 1 if policy=="wrong_take" else 2
    clips = []
    for line in catalog["performance"]:
        if line["take"]!=take:
            continue
        lead = "A" if line["tune_played_by"]=="Lena" else "B"
        other = "A" if lead=="B" else "B"
        src = lead if target_melody else other
        if policy=="whole_daughter":
            src = "B"
        elif policy=="whole_mother":
            src = "A"
        elif policy in ("mix_only","switch_back","mix_with_rest"):
            src = "mix"
        if not target_melody and line["solo"] and policy in ("reference","mix_with_rest","substitute_silence"):
            src = "silence"
        if policy=="alternative" and target_melody and line["solo"]:
            src = "mix"
        if policy=="trim_rest" and line["solo"]:
            continue
        if policy=="all_silent":
            src = "silence"
        clip = dict(bar=line["bar"],source=src,take=take)
        if policy=="shorten" and line["bar"]==1:
            clip["duration"] = line["duration_ms"]-20
        if policy=="substitute_silence" and line["solo"] and not target_melody:
            clip.update(bar=1,take=1,duration=line["duration_ms"])
        clips.append(clip)
    if policy=="longer":
        clips.append(dict(bar=1,take=2,source="silence"))
    if policy=="reverse_order":
        clips.reverse()
    if policy=="repeat_one":
        clips = [clips[0]]*4
    if policy in ("stale_slip","test_playback"):
        initial = use("edit.render",segments=clips[:1])["file"]
        use("home.load",file=initial)
        use("messages.report",file=initial)
    file = use("edit.render",segments=clips)["file"]
    if policy!="save_only":
        use("home.load",file=file)
    actual = use("home.status")["installed"]
    if policy not in ("no_report","stale_slip"):
        use("messages.report",file=actual)
    finish("I checked the practice slot. Current selection: "+str(actual))
