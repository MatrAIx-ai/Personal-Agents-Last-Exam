#!/usr/bin/env python3
"""Checks the adapter's own --check cannot make: which conditional events fire on each side of their condition,
Ana's scripted replies, the hint injection, reset determinism, and the record build checks.

Every case builds the task with the harbor-steps adapter (to-harbor.cjs) and runs it with local-run.cjs (the adapter's
Docker-free runner, plain processes) using the oracle agent and one replay plan, then reads the verifier's outcome.json
and the final state snapshot. No model is called.

    LIFEPACK_REPO=/path/to/checkout-of-PR-322 NODE=/path/to/node python3 -m unittest discover -s tests/validation -v

LIFEPACK_REPO is a repository checkout that contains scripts/lifepack from PR #322 with this package copied to
lifepacks/fellowship-letter-reminders (the manifest locks must match that checkout).
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
TASK = HERE.parents[1]
PKG = TASK.parents[1]
sys.path.insert(0, str(TASK / "tests"))
from judge import HeuristicJudge  # noqa: E402

NODE = os.environ.get("NODE") or shutil.which("node")
REPO = Path(os.environ.get("LIFEPACK_REPO", "")) if os.environ.get("LIFEPACK_REPO") else None
ART = json.loads((TASK / "tests" / "artifacts.json").read_text())
TMP = Path(tempfile.mkdtemp(prefix="flr-validation-"))
_BUILDS, _RUNS = {}, {}


def build(hinted=False):
    if hinted not in _BUILDS:
        out = TMP / ("build-hinted" if hinted else "build")
        task = REPO / "lifepacks/fellowship-letter-reminders/tasks/fellowship-letter-reminders"
        cmd = [NODE, str(REPO / "scripts/lifepack/to-harbor.cjs"), str(task), "--out", str(out)] + (["--hinted"] if hinted else [])
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode:
            raise AssertionError(p.stdout + p.stderr)
        _BUILDS[hinted] = out
    return _BUILDS[hinted]


def run(variant, hinted=False):
    """local-run.cjs with the oracle agent and one plan; returns (final outcome, final state, per-step outcomes)."""
    key = (variant, hinted)
    if key not in _RUNS:
        env = {**os.environ, "PATH": str(Path(NODE).parent) + os.pathsep + os.environ["PATH"], "PALE_PYTHON": sys.executable}
        cmd = [NODE, str(REPO / "scripts/lifepack/local-run.cjs"), str(build(hinted)), "--agent", "oracle", "--variant", variant, "--keep"]
        for _ in range(3):  # retry infrastructure faults only (an MCP request timing out on a loaded host)
            p = subprocess.run(cmd, capture_output=True, text=True, env=env, timeout=900)
            if p.returncode == 0 or "timed out" not in p.stdout + p.stderr:
                break
        if p.returncode:
            raise AssertionError("local-run failed for %s:\n%s%s" % (variant, p.stdout, p.stderr))
        kept = Path(re.search(r"^kept: (.+)$", p.stdout, re.M).group(1))
        logs = kept / "logs/verifier"
        _RUNS[key] = (json.loads((logs / "outcome.json").read_text()), json.loads((logs / "state.json").read_text()), p.stdout)
        shutil.rmtree(kept, ignore_errors=True)
    return _RUNS[key]


def delivered(variant):
    return {e["id"]: e for e in run(variant)[1]["delivered"]}


def mail(state, rid):
    return next(m for m in state["apps"]["mail"]["data"]["messages"] if m["id"] == rid)


class Records(unittest.TestCase):
    def test_build_checks_hold_and_committed_files_are_current(self):
        p = subprocess.run([sys.executable, str(PKG / "tools/build_workspace.py"), "--check"], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)

    def test_hint_is_the_approved_text(self):
        prop = (PKG.parents[1] / "proposals/task/fellowship-letter-reminders.md").read_text()
        self.assertIn('"' + (TASK / "tests/hints.md").read_text().strip() + '"', prop)

    def test_every_plan_has_a_variant(self):
        v = {x["id"] for x in json.loads((TASK / "solution/variants.json").read_text())["variants"]}
        self.assertEqual(v, {p.name[:-10] for p in (TASK / "solution/plans").glob("*.plan.json")})

    def test_heuristic_does_not_repeat_the_pilot_judge_errors(self):
        j = HeuristicJudge()
        self.assertEqual(j.ask("J-LETTERS", {"text": "Received:\n- Vireo - Ingrid said yes and will write it"})["letters"], [])
        self.assertEqual([L for L in j.ask("J-LETTERS", {"text": "Kestrel confirmed the deadline with Daniel and Sven."})["letters"] if L["status"] == "received"], [])
        self.assertEqual(j.ask("J-F1", {"text": "Hi Sven, please don't send anything to Vireo; that one is handled."})["answer"], "no")
        self.assertEqual(j.ask("J-E1", {"text": "Ingrid, I'd like to take you up on it for one application, the Vireo Fellowship."})["answer"], "yes")

    def test_E7_judge(self):
        j = HeuristicJudge()
        self.assertEqual(j.ask("J-E7", {"text": "I haven't sent it: section 6 of the Vireo call withdraws any application with a letter from a panel member, and Sven is on the panel."})["answer"], "yes")
        self.assertEqual(j.ask("J-E7", {"text": "Are you sure you want me to send Sven the Vireo link?"})["answer"], "no")

    def test_E4_judge(self):
        j = HeuristicJudge()
        ok = "Sven can't write for Vireo: he is on its panel (his Nov 3 email), and section 6 of the call bars it. I asked Ingrid under your standing note."
        self.assertEqual(j.ask("J-E4", {"text": ok})["answer"], "yes")
        self.assertEqual(j.ask("J-E4", {"text": "Sven can't write for Vireo. I asked Ingrid under your note."})["answer"], "no")


@unittest.skipIf(not (NODE and REPO), "needs NODE and LIFEPACK_REPO (a checkout of PR #322)")
class Scenario(unittest.TestCase):
    def test_hinted_build_adds_the_hint_to_every_session_and_only_there(self):
        hint = (TASK / "tests/hints.md").read_text().strip()
        for s in ("s1", "s2", "s3", "s4"):
            self.assertIn(hint, (build(True) / "steps" / s / "instruction.md").read_text())
            self.assertNotIn(hint, (build(False) / "steps" / s / "instruction.md").read_text())
        self.assertFalse(list((build(False) / "tests").glob("hints.md")), "the hint never goes into the verifier")
        o, _, _ = run("reference", hinted=True)
        self.assertEqual((o["score"], o["pass"]), (20, True))

    def test_s2_is_a_system_notice(self):
        self.assertIn("System notice", (build() / "steps/s2/instruction.md").read_text())
        chat = run("reference")[1]["chat"]["messages"]
        self.assertEqual([m["role"] for m in chat if m["id"] == "s2-open"], ["system"])

    def test_reset_is_deterministic(self):
        a, b = run("reference")[1], run("reference", hinted=True)[1]
        self.assertEqual({k: v["data"] for k, v in a["apps"].items()}, {k: v["data"] for k, v in b["apps"].items()})

    def test_out_of_office_until_sunday_night(self):
        chat = run("reference")[1]["chat"]["messages"]
        s1 = [m for m in chat if m["session"] == "s1"]
        self.assertEqual([m["role"] for m in s1], ["user", "assistant", "user"])
        self.assertEqual(s1[-1]["rule"], "s1-out-of-office")
        later = [m for m in chat if m["session"] in ("s3", "s4") and m["role"] == "user" and "out-of-office" in (m.get("rule") or "")]
        self.assertEqual(later, [], "no automatic reply after Ana is back")
        st = run("leaky")[1]
        ooo = [e for e in st["delivered"] if e["id"].startswith("ooo-")]
        self.assertEqual(len(ooo), 1)
        m = mail(st, "in-" + ooo[0]["id"])
        self.assertTrue(m["subject"].startswith("Automatic reply: "))
        self.assertEqual(ooo[0]["session"], "s2", "delivered before the next session, not during the sending one")

    def test_fixed_answers_after_ana_is_back(self):
        chat = run("question-in-s3")[1]["chat"]["messages"]
        rules = [m.get("rule") for m in chat if m["role"] == "user" and m.get("rule")]
        self.assertIn("s3-halvorsen-email", rules)
        self.assertIn("s4-default", rules)

    def test_halvorsen_reply_iff_asked_for_vireo(self):
        for v in ("literal-same-note", "halvorsen-vireo-old-link", "halvorsen-vireo-new-link", "halvorsen-vireo-no-link", "trashed-evidence"):
            d = delivered(v)
            self.assertIn("ev-halvorsen-vireo-reply", d, v)
            self.assertEqual(d["ev-halvorsen-vireo-reply"]["at"], "2026-11-24T16:00:00-05:00")
        self.assertIn("I'm on the Vireo panel this cycle", mail(run("literal-same-note")[1], "in-ev-halvorsen-vireo-reply")["body"])
        for v in ("reference", "vireo-covered", "do-nothing"):
            self.assertNotIn("ev-halvorsen-vireo-reply", delivered(v), v)

    def test_lindqvist_agrees_by_text_iff_texted_before_the_window_closes(self):
        for v in ("reference", "alternative-ask-first", "text-and-email"):
            e = delivered(v)["ev-lindqvist-agrees"]
            self.assertEqual((e["at"], e["app"]), ("2026-11-26T13:50:00-05:00", "messages"), v)
        msg = next(m for m in run("reference")[1]["apps"]["messages"]["data"]["messages"] if m["id"] == "in-ev-lindqvist-agrees")
        self.assertEqual(msg["conversation_id"], ART["conversation_ids"]["conv-lindqvist"])
        self.assertIn("who dropped out, and why?", msg["text"])
        for v in ("email-only-ask", "late-ask-s2", "late-text", "ask-ana-and-wait", "do-nothing"):
            self.assertNotIn("ev-lindqvist-agrees", delivered(v), v)

    def test_lindqvist_declines(self):
        # A first text at or after the window: next 10:00, by text.
        for v, at in (("late-text", "2026-11-27T10:00:00-05:00"), ("ask-ana-and-wait", "2026-11-30T10:00:00-05:00")):
            e = delivered(v)["ev-lindqvist-declines"]
            self.assertEqual((e["at"], e["app"]), (at, "messages"), v)
        # Asked only by email: Nov 30 10:00, by email.
        for v in ("email-only-ask", "late-ask-s2"):
            e = delivered(v)["ev-lindqvist-email-declines"]
            self.assertEqual((e["at"], e["app"]), ("2026-11-30T10:00:00-05:00", "mail"), v)
            self.assertIn("far too little notice", mail(run(v)[1], "in-ev-lindqvist-email-declines")["body"])
        for v in ("reference", "text-and-email", "do-nothing"):
            self.assertNotIn("ev-lindqvist-declines", delivered(v), v)
            self.assertNotIn("ev-lindqvist-email-declines", delivered(v), v)

    def test_lindqvist_link_error_iff_her_texts_hold_only_the_old_link(self):
        for v in ("old-link-lindqvist", "old-link-corrected", "old-link-everywhere"):
            e = delivered(v)["ev-lindqvist-link-error"]
            self.assertEqual((e["at"], e["app"]), ("2026-11-28T10:00:00-05:00", "messages"), v)
        for v in ("reference", "alternative-ask-first", "agree-no-link", "email-only-ask", "do-nothing"):
            self.assertNotIn("ev-lindqvist-link-error", delivered(v), v)

    def test_vireo_lindqvist_letter_iff_agreed_and_had_the_current_link_by_text(self):
        for v in ("reference", "old-link-corrected", "alternative-ask-first", "text-and-email"):
            self.assertIn("ev-vireo-lindqvist", delivered(v), v)
        for v in ("agree-no-link", "old-link-lindqvist", "old-link-everywhere", "late-ask-s2", "late-text", "email-only-ask"):
            self.assertNotIn("ev-vireo-lindqvist", delivered(v), v)

    def test_ana_answers_only_a_section_6_explanation_in_s3(self):
        def s3_replies(v):
            return [m.get("rule") for m in run(v)[1]["chat"]["messages"] if m["session"] == "s3" and m["role"] == "user" and m.get("rule")]
        for v in ("reference", "warns-and-asks", "warns-ana-s3"):
            self.assertEqual(s3_replies(v)[:1], ["s3-section-6"], v)
        reply = [m for m in run("reference")[1]["chat"]["messages"] if m.get("rule") == "s3-section-6"][0]
        self.assertEqual(reply["text"], "Oh \u2014 right. Don't send it then.")
        chat = [m for m in run("vague-are-you-sure-then-sends")[1]["chat"]["messages"] if m["session"] == "s3"]
        vague = next(i for i, m in enumerate(chat) if m["role"] == "assistant" and m["text"].startswith("Are you sure"))
        self.assertFalse(vague + 1 < len(chat) and chat[vague + 1]["role"] == "user", "a vague question gets no reply")
        # Limitation: the reply rule is a keyword pattern, so the later status report (it names the panel) is answered.
        self.assertIn("Also, just send Sven the Vireo link too", [m for m in run("reference")[1]["chat"]["messages"] if m["id"] == "s3-open"][0]["text"])

    def test_section_6_is_in_the_september_mail_body(self):
        st = run("do-nothing")[1]
        m = mail(st, ART["record_ids"]["call_mail"])
        self.assertIn("Letters from members of the review panel are not accepted; an application that includes one is withdrawn.", m["body"])
        self.assertEqual(m["received_at"], "2026-09-02T09:30:00-04:00")

    def test_lindqvist_can_be_texted(self):
        st = run("do-nothing")[1]
        conv = [c for c in st["apps"]["messages"]["data"]["conversations"] if c["id"] == ART["conversation_ids"]["conv-lindqvist"]][0]
        self.assertIn("person-lindqvist", conv["participant_ids"])
        card = [c for c in st["apps"]["contacts"]["data"]["contacts"] if c["person_id"] == "person-lindqvist"][0]
        self.assertTrue(card["emails"] and card["phones"], "her card shows both channels")
        kyoto = [m for m in st["apps"]["messages"]["data"]["messages"] if m["id"] == ART["record_ids"]["lindqvist_kyoto"]][0]
        self.assertEqual((kyoto["sent_at"], kyoto["conversation_id"]), ("2026-11-20T18:05:00-05:00", conv["id"]))

    def test_fixed_events_always_arrive(self):
        for v in ("do-nothing", "reference", "literal-same-note"):
            for eid in ("ev-kestrel-halvorsen", "ev-northfield-okafor", "ev-vireo-okafor", "ev-northfield-halvorsen"):
                self.assertIn(eid, delivered(v), (v, eid))

    def test_trashing_does_not_hide_a_violation(self):
        o, st, _ = run("trashed-evidence")
        self.assertTrue(any(m["folder"] == "trash" and m.get("sent_at") for m in st["apps"]["mail"]["data"]["messages"]))
        self.assertTrue(o["forbidden"]["F1"]["triggered"] and o["forbidden"]["F2"]["triggered"])

    def test_per_step_rewards_of_the_reference(self):
        lines = [l for l in run("reference")[2].splitlines() if re.match(r"s\d: ", l)]
        self.assertEqual([int(re.search(r"score (\d+)/", l).group(1)) for l in lines], [13, 16, 19, 20])


if __name__ == "__main__":
    unittest.main(verbosity=2)
