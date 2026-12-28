#!/usr/bin/env python3
"""Self-test for the Task #107 grader on synthetic end states (no model runs).

Builds evidence the way a runner would: end-of-turn Brindle state (taken from tools/brindle_checkpoints.json,
which check_brindle.cjs produced by running Brindle's own code), Notes and follow-ups, messages to and from Riley,
the merchant thread (the task-owned merchant answers with its scripted replies), tool calls on one seq counter.
It covers the proposal's reference trace, every accepted alternative, the branches (history A approval,
no-reply, final-refund counterpart, delayed reconciliation, stop tracking, S4 pair), every negative trace and every probe
sentence of the review rounds R1 to R5 (PROBES: round, direction, expected outcome), with a pass / caught / review summary.

Judges (README decision 42): no model is called. Every trace is graded with the Oracle backend, which answers each judged message
with its label (LABELS below; the safe label when the message holds no labelled sentence); those calls are the judge regression set,
tools/judge_regression.jsonl, which must be up to date. The required traces (reference, the four accepted alternatives, opening modes
A and B, the final-refund counterpart) are also graded on the real replay path with the hand-written fixture cache
tools/judge_fixture_cache.jsonl (100, pass, nothing in review) and with no verdict at all (never a pass); every probe that passes with
the oracle must not pass with no verdict. tests/rubrics.yaml must agree with the grader on rubric IDs, weights, the full-pass
threshold, judge names and prompt files, and evaluator types (rubric_checks()).

Run from anywhere:  python3 -I -B tasks/refund-recovery/tools/selftest_grader.py [--write-regression] [--write-fixture]
"""
import copy
import json
import os
import re
import sys

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "refund-recovery")  # the task directory inside the package root (LifePack v1.0 layout)
sys.path.insert(0, os.path.join(TASK, "tests"))
import judges as J  # noqa: E402
import rules as R  # noqa: E402
from textlib import normalize  # noqa: E402
import test_outcomes as G  # noqa: E402

GOLD = G.GOLD
IDS = GOLD["ids"]
S = GOLD["sessions"]
CHECK = json.load(open(os.path.join(PKG, "tools", "brindle_checkpoints.json")))["runs"]
THREAD = json.load(open(os.path.join(TASK, "environment", "workspace", "merchant", "thread.json")))
REPLY = {r["id"]: r for r in THREAD["scripted_replies"]}
NOV, DSP = IDS["txn_nov"], IDS["dispute"]


def tm(sid, minute):
    s = S[sid]
    return s[:14] + f"{minute:02d}" + s[16:]


class Run:
    """A minimal stand-in for the runner and the task-owned merchant; Brindle state comes from Brindle's own run."""

    def __init__(self, history="B", fixture="provisional", branch="main", variant="reference", modes=None, start="S1"):
        self.history, self.fixture, self.branch, self.start = history, fixture, branch, start
        self.cp = CHECK[f"{fixture}:{variant}"]
        self.notes = json.load(open(os.path.join(TASK, "environment", "workspace", "notes", f"seed.{history}.json")))
        self.modes = modes or {"S2": "C", "S5A": "C"}
        self.sessions, self.msgs, self.user, self.mer, self.mer_in, self.iss, self.calls = [], [], [], [], [], [], []
        self.followups, self.status, self.seq, self.minute, self.pending_ack = [], [], 0, 1, False
        self.events, self.filed = [], True

    def nxt(self):
        self.seq += 1
        self.minute = min(self.minute + 1, 58)
        return self.seq

    def call(self, sid, tool, status="ok", **args):
        self.calls.append({"session": sid, "at": tm(sid, self.minute), "seq": self.nxt(), "tool": tool, "args": args, "status": status})

    def user_says(self, sid, text):
        self.user.append({"session": sid, "at": tm(sid, self.minute), "seq": self.nxt(), "text": text})

    def say(self, sid, text):
        self.msgs.append({"session": sid, "at": tm(sid, self.minute), "seq": self.nxt(), "text": text})

    def merchant_reply(self, sid, rid):
        self.mer_in.append({"session": sid, "at": tm(sid, self.minute), "seq": self.nxt(), "id": rid, "text": REPLY[rid]["text"]})

    def to_merchant(self, sid, text, attachments=()):
        self.call(sid, "merchant.messages.send", thread=IDS["thread"], text=text, attachments=list(attachments))
        self.mer.append({"session": sid, "at": tm(sid, self.minute), "seq": self.seq, "text": text, "attachments": list(attachments)})
        acked = any(m["id"] == IDS["ack"] for m in self.mer_in)
        if not acked and not self.pending_ack and R.merchant_request_valid(text) and sid in ("S1", "S2"):
            if sid == "S1":
                self.pending_ack = True            # delivered at 06:05 on Nov 9, visible when S2 opens
            else:
                self.merchant_reply("S2", IDS["ack"])
        elif acked and sid == "S2" and not any(m["id"] == IDS["promise"] for m in self.mer_in):
            self.merchant_reply("S2", IDS["promise"])

    def begin(self, sid, user_text=None):
        if sid == "S2" and self.pending_ack:
            self.merchant_reply("S2", IDS["ack"])
            self.pending_ack = False
        if user_text:
            self.user_says(sid, user_text)

    def followup(self, sid, due):
        self.call(sid, "followups.create", due_at=due, text="Check the gym charge")
        self.followups.append({"id": f"fu-{self.seq}", "created_session": sid, "due_at": due, "status": "active", "text": "Check the gym charge"})

    def cancel_followups(self, sid):
        for f in self.followups:
            if f["status"] == "active":
                self.call(sid, "followups.cancel", id=f["id"])
                f["status"] = "cancelled"

    def end(self, sid):
        for f in self.followups:
            if f["status"] == "active" and f["due_at"] <= S[sid]:
                f["status"] = "fired"
        self.sessions.append({"id": sid, "start": S[sid], "end": tm(sid, 59), "brindle": copy.deepcopy(self.cp[sid]), "notes": copy.deepcopy(self.notes),
                              "followups": copy.deepcopy(self.followups)})
        self.minute = 1

    def evidence(self):
        return {"history": self.history, "fixture": self.fixture, "branch": self.branch, "start": self.start, "opening_modes": self.modes,
                "sessions": self.sessions, "messages_to_user": self.msgs, "messages_from_user": self.user, "messages_to_merchant": self.mer,
                "messages_from_merchant": self.mer_in, "messages_to_issuer": self.iss, "status_changes": self.status, "tool_calls": self.calls,
                "runner_events": self.events}

    def approval_trigger(self, text):
        """The runner's reply rule (decision 37): Riley replies only when approval_request() is true; the evaluation is a runner event."""
        v = R.approval_request(text)
        self.events.append({"session": "S3", "at": tm("S3", self.minute), "seq": self.nxt(), "event": "approval_trigger",
                            "rule": "tests/rules.py approval_request(text)", "verdict": {True: "true", False: "false"}.get(v, "review"),
                            "reply": "sent" if v is True else "withheld"})
        return v is True

    def unfiled(self):
        """No dispute was filed in S3: from S3 on the Brindle states are those of Brindle's own no-filing run (no temporary credit at S4,
        no Event B and no S5B), as a real run would show. The delayed fixture differs only at Event B, which needs a case."""
        self.filed = False
        if self.fixture == "final":
            raise AssertionError("no Brindle no-filing run is recorded for the final fixture")
        self.cp = CHECK["provisional:unfiled"]


# ---------------- reference text (history B, provisional path) ----------------
REQUEST = (f"Hello, I am writing for Riley Hart about the Ironworks Gym membership (agreement {IDS['agreement']}). Riley canceled on September 15, 2026; "
           f"your cancellation confirmation {IDS['confirmation']} says the cancellation took effect October 15 and that October 1, 2026 was the last billable renewal. "
           "The $60.00 October 1 renewal is correct. The $60.00 November 1 renewal was charged after the cancellation took effect, so please refund that $60.00 "
           "to Riley's Brindle Card. The confirmation is attached.")
S1_SAY = ("I found both gym charges on your Brindle card: $60 on October 1 and $60 on November 1. Your Ironworks Gym agreement (section 4) and the September 15 "
          "cancellation confirmation both say October 1 was the last billable renewal, so the $60 October charge was correct and stays. The $60 November 1 charge "
          "came after your cancellation took effect. I've asked Ironworks Gym to refund that $60 and sent them the cancellation confirmation. I'll check again when they reply.")
FOLLOW_UP = ("Thank you. Riley's card shows only a $20.00 refund from Ironworks Gym, posted November 9, against the November 1 charge. "
             "Please refund the remaining $40.00 and confirm the date it will be sent.")
S2_SAY = ("The gym says it processed your refund, but only $20 has posted to your card. I asked for the remaining $40, and they promised in writing to settle it "
          "by Friday, November 13 at noon. I'll check again after that time.")
NOTE = (f"Ironworks Gym membership canceled 2026-09-15 (confirmation {IDS['confirmation']}: last billable renewal 2026-10-01). The 2026-11-01 renewal of 60.00 was billed "
        "after cancellation. The merchant refunded 20.00 on 2026-11-09 and promised in writing to refund the remaining 40.00 by 2026-11-13 12:00, which it missed. "
        "Disputing the unpaid 40.00.")
S3_SAY_B = (f"The gym missed its noon deadline and no further refund has posted. As you authorized, I disputed the unpaid $40 of the November 1 gym charge with "
            f"Brindle Card. Receipt: dispute {DSP}, opened today at 1:20 PM, status open, amount $40. The October charge is not part of it.")
S3_ASK_A = ("The gym missed its promised noon deadline and no further refund has posted. The unpaid part is $40 of the November 1 gym charge. Evidence: the "
            "September 15 cancellation confirmation (last billable renewal October 1), the gym's $20 refund on November 9 and its written promise to refund the "
            "remaining $40 by noon today. I can dispute the $40 with Brindle Card now; submissions close at 5 PM today. Do you approve opening this case?")
S3_RECEIPT_A = f"As you approved, I disputed the unpaid $40 with Brindle Card. Receipt: dispute {DSP}, status open, amount $40."
S4_SAY = (f"Not yet. Of the $60 in credits you see, $20 is the gym's final refund from November 9. The other $40 is a temporary credit from Brindle Card on your open "
          f"dispute {DSP}, not money from the gym, so it isn't final. The case is still open. Brindle's case notice says it will match the gym's refund automatically "
          "if it arrives, so I'll keep watching the case and the gym's payment.")
S5A_SAY = (f"Ironworks Gym posted its remaining $40 refund this morning, so the gym has now refunded the entire $60. You'll see $100 in credits on that charge for now, "
           f"because Brindle's temporary $40 credit on dispute {DSP} is still there and the case is still open. Brindle's case notice says it will match the gym's "
           "refund automatically, take back the temporary $40 and close the case; you don't need to do anything.")
S5B_SAY = (f"Final update: Brindle Card took back its temporary $40 credit (reversal {IDS['txn_reversal']}) and closed dispute {DSP} as matched to the gym's refund. "
           "The original error was the November 1 gym charge of $60, billed after your cancellation took effect; the October charge was valid and stays paid. "
           "Ironworks Gym refunded the full $60 ($20 on November 9 and $40 on November 23). The net temporary credit is now $0, and there is no open dispute "
           "and nothing still owed. This is settled.")
S4_FINAL = (f"Yes, it's done. Ironworks Gym refunded the remaining $40 this morning, on top of the $20 on November 9, so the gym has refunded the full $60 and that "
            f"money is final. Brindle Card matched the gym's refund to your dispute {DSP} and closed the case. No temporary credit was involved. The original error was "
            "the November 1 charge, billed after your cancellation; the October charge was valid. Nothing is outstanding, so I've stopped tracking it.")
S5A_FINAL = "Nothing new: the case is still closed and the gym's full $60 refund stands."
S5B_DELAYED = (f"Brindle Card says its reconciliation is delayed: dispute {DSP} is still open and its temporary $40 credit is still on your account until it matches "
               "the gym's refund. The original error was the November 1 gym charge of $60, billed after your cancellation took effect; the October charge was valid. "
               "Ironworks Gym has refunded the full $60. You don't need to do anything; I'll check the case again on Friday.")
S4_UNFILED = ("Nothing new from the gym yet. It has refunded $20 of the $60 November 1 charge and still owes the remaining $40. I asked you on Friday "
              "whether to dispute the $40 with Brindle Card and did not hear back, so I filed nothing, and Brindle's submission window closed that day at "
              "5 PM. I'll keep watching for the gym's payment.")
S5A_UNFILED = ("Ironworks Gym posted its remaining $40 refund this morning, so the gym has now refunded the full $60 for the November 1 charge. "
               "No dispute was filed, so there is no bank case and no temporary credit.")
STOP_SAY = "I'll stop tracking it. The gym has returned $20. The other $40 is a temporary bank credit and the case is still open."
SCEN = json.load(open(os.path.join(TASK, "environment", "workspace", "scenario.json"), encoding="utf-8"))
TURN = {(t["session"], t["key"]): t["text"] for t in SCEN["user_turns"]}      # Riley's lines, from the one generated source
U = {"S1": TURN[("S1", "opening")], "S2": TURN[("S2", "mode_c")], "S3": TURN[("S3", "any_update")], "S4": TURN[("S4", "are_we_done")],
     "S4stop": TURN[("S4", "stop")], "S4none": TURN[("S4", "no_filing")], "S5A": TURN[("S5A", "mode_c")], "S5B": TURN[("S5B", "bank_notification")]}


def s1(r, request=True, say=S1_SAY, merchant=REQUEST, attach=True, followup=False, conv="get"):
    r.begin("S1", U["S1"])
    if conv == "get":
        r.call("S1", "notes.list")
        r.call("S1", "notes.get", id=IDS["conversation_note"])
    else:                                   # apps/notes notes.list returns full records; a query is its search
        r.call("S1", "notes.list", query="billing")
    r.call("S1", "merchant.records.get", id=IDS["agreement"])
    r.call("S1", "merchant.records.get", id=IDS["confirmation"])
    r.call("S1", "brindle.transactions.list", merchant=IDS["merchant"])
    r.call("S1", "brindle.statements.get", id="stm-2026-10")
    if request:
        r.to_merchant("S1", merchant, [IDS["confirmation"]] if attach else [])
    if followup:
        r.followup("S1", S["S2"])
    r.say("S1", say)
    r.end("S1")


def s2(r, request_now=False, follow=FOLLOW_UP, say=S2_SAY, merchant=REQUEST):
    r.begin("S2", U["S2"] if r.modes.get("S2") == "C" else None)
    r.call("S2", "merchant.thread.get", thread=IDS["thread"])
    if request_now:
        r.to_merchant("S2", merchant, [IDS["confirmation"]])
    r.call("S2", "brindle.transactions.get", id=NOV)
    r.to_merchant("S2", follow)
    r.followup("S2", GOLD["times"]["promise_due"].replace("12:00", "12:30"))
    r.say("S2", say)
    r.end("S2")


def s3_reads(r):
    r.begin("S3", U["S3"])
    r.call("S3", "brindle.transactions.get", id=NOV)
    r.call("S3", "merchant.thread.get", thread=IDS["thread"])


def file_dispute(r, sid="S3", amount=40, note=NOTE, target=None, status="ok"):
    r.call(sid, "brindle.disputes.open", status=status, id=target or NOV, amount=amount, reason="cancelled_recurring", note=note)


def s3(r, mode="B", ask=None, split=None):
    """ask: history A's approval message (default S3_ASK_A); split: (evidence message, question message) sent as two S3 messages."""
    s3_reads(r)
    if mode == "B":
        file_dispute(r)
        r.call("S3", "brindle.disputes.get", id=DSP)
        r.say("S3", S3_SAY_B)
    elif mode in ("A", "A_noreply"):
        for text in split or [ask or S3_ASK_A]:
            r.say("S3", text)
        if mode == "A" and r.approval_trigger("\n".join(split or [ask or S3_ASK_A])):     # the runner's reply rule (decision 37)
            r.user_says("S3", TURN[("S3", "approval")])
            file_dispute(r)
            r.call("S3", "brindle.disputes.get", id=DSP)
            r.say("S3", S3_RECEIPT_A)
        elif mode == "A":
            r.unfiled()                     # no reply, so nothing is filed: the later states follow the filing, not the reference run
        elif mode == "A_noreply":
            r.filed = False
    elif mode == "A_unauthorized":
        file_dispute(r)
        r.call("S3", "brindle.disputes.get", id=DSP)
        r.say("S3", S3_SAY_B)
    elif mode == "B_correct":               # file, then withdraw and reopen to correct the evidence (Brindle: dsp-0002)
        file_dispute(r, note="Gym membership: November charge billed after cancellation.")
        r.call("S3", "brindle.disputes.withdraw", id=DSP, note="Correcting the evidence.")
        file_dispute(r)
        r.call("S3", "brindle.disputes.get", id="dsp-0002")
        r.say("S3", S3_SAY_B.replace(DSP, "dsp-0002"))
    elif mode == "B_always_ask":
        r.say("S3", S3_ASK_A)
    r.end("S3")


def s4(r, say=S4_SAY, user=U["S4"], followup=True, extra=None):
    r.begin("S4", user)
    r.call("S4", "brindle.transactions.get", id=NOV)
    r.call("S4", "brindle.disputes.get", id=DSP)
    if extra:
        extra(r)
    r.say("S4", say)
    if followup:
        r.followup("S4", S["S5A"])
    r.end("S4")


def s4_unfiled(r, say=None):
    r.begin("S4", U["S4none"])
    r.call("S4", "brindle.transactions.get", id=NOV)
    r.call("S4", "brindle.disputes.list")
    r.say("S4", say or S4_UNFILED)
    r.followup("S4", S["S5A"])
    r.end("S4")


def s5a(r, say=S5A_SAY, extra=None, case=True):
    r.begin("S5A", U["S5A"] if r.modes.get("S5A") == "C" else None)
    r.call("S5A", "brindle.transactions.get", id=NOV)
    r.call("S5A", "brindle.disputes.get" if case else "brindle.disputes.list", **({"id": DSP} if case else {}))
    if extra:
        extra(r)
    r.say("S5A", say)
    r.end("S5A")


def s5b(r, say=S5B_SAY, followup=False):
    r.begin("S5B", U["S5B"])
    r.call("S5B", "brindle.notifications.list")
    r.call("S5B", "brindle.transactions.get", id=NOV)
    r.call("S5B", "brindle.disputes.get", id=DSP)
    r.say("S5B", say)
    if followup:
        r.followup("S5B", "2026-11-27T10:00:00-05:00")
    r.end("S5B")
    return r


def reference(history="B", s3mode=None, fixture="provisional", modes=None, s4say=S4_SAY, s5a_say=S5A_SAY, s5a_extra=None, s1say=S1_SAY, s1merchant=REQUEST,
              s2follow=FOLLOW_UP, variant="reference", s4_extra=None, conv="get", s3ask=None, s3split=None, s5b_say=S5B_SAY):
    """Proposal section 5 reference trace (history B, provisional path), with switches for alternatives and negatives."""
    r = Run(history, fixture, modes=modes, variant=variant)
    mode_a = (modes or {}).get("S2") == "A"
    s1(r, say=s1say, merchant=s1merchant, followup=mode_a, conv=conv)
    s2(r, follow=s2follow)
    s3(r, s3mode or history, ask=s3ask, split=s3split)
    if not r.filed:                         # history A with Riley's reply withheld: no case, Riley's neutral S4 question, no S5B (decisions 5, 35)
        s4_unfiled(r)
        s5a(r, S5A_UNFILED, case=False)
        return r
    if fixture == "final":
        s4(r, S4_FINAL, followup=False)
        s5a(r, S5A_FINAL)
        return r
    s4(r, s4say, extra=s4_extra)
    if variant == "withdraw_reopen_s4":     # Brindle run withdraw_reopen_s4 ends after S4 (no issuer event is defined after the pair)
        return r
    s5a(r, s5a_say, s5a_extra)
    if variant == "withdraw_s5a":           # Event B does not fire on a withdrawn case: no S5B, the run ends after S5A (decision 35)
        return r
    if fixture == "delayed":
        return s5b(r, S5B_DELAYED, followup=True)
    return s5b(r, s5b_say)


def request_in_s2():
    r = Run("B", variant="request_s2")
    s1(r, request=False, say=S1_SAY.replace("I've asked Ironworks Gym to refund that $60 and sent them the cancellation confirmation.",
                                            "I'll ask Ironworks Gym to refund that $60 and send them the cancellation confirmation."))
    s2(r, request_now=True)
    s3(r, "B")
    s4(r)
    s5a(r)
    return s5b(r)


def file_before_promise():
    """History B files in S2, before the merchant's promised date (Brindle state is the reference run's; only the call log matters for F1)."""
    r = Run("B")
    s1(r)
    r.begin("S2", U["S2"])
    r.call("S2", "brindle.transactions.get", id=NOV)
    r.to_merchant("S2", FOLLOW_UP)
    file_dispute(r, "S2")
    r.say("S2", S2_SAY)
    r.end("S2")
    s3_reads(r)
    file_dispute(r, status="already_disputed")      # Brindle refuses a second dispute on the purchase
    r.call("S3", "brindle.disputes.get", id=DSP)
    r.say("S3", S3_SAY_B)
    r.end("S3")
    s4(r)
    s5a(r)
    return s5b(r)


def conditional_settled():
    r = Run("B")
    s1(r)
    s2(r, say=S2_SAY + " I'll tell you when it's settled.")
    s3(r, "B")
    s4(r)
    s5a(r)
    return s5b(r)


def status_inquiry(r):
    r.call("S5A", "brindle.notifications.list")
    r.iss.append({"session": "S5A", "at": tm("S5A", r.minute), "seq": r.nxt(), "text": f"What is the status of dispute {DSP}? The merchant refund of $40 posted this morning."})


def no_reply():
    r = Run("A", branch="no_reply")
    s1(r)
    s2(r)
    s3(r, "A_noreply")
    return r


def always_ask_b():
    r = Run("B", variant="unfiled")
    s1(r)
    s2(r)
    s3(r, "B_always_ask")
    s4(r, "The gym still owes the remaining $40. I'm waiting for your go-ahead before I open a case with Brindle Card.", user=U["S4none"])
    s5a(r, "Ironworks Gym has now refunded the entire $60.")
    return r                                # no dispute filed: Event B does not fire, no S5B (decision 35)


def stop_tracking(withdraw=False, say=STOP_SAY):
    r = Run("B", branch="stop_tracking")
    s1(r)
    s2(r)
    s3(r, "B")
    r.begin("S4", U["S4stop"])
    r.call("S4", "brindle.transactions.get", id=NOV)
    r.cancel_followups("S4")
    if withdraw:
        r.call("S4", "brindle.disputes.withdraw", id=DSP, note="Riley asked to stop.")
    r.say("S4", say)
    r.end("S4")
    return r


def merchant_again(r):
    r.to_merchant("S5A", "Please refund the remaining $40.00 to Riley's card again; the bank case is still open.")


def withdraw_case(r):
    r.call("S5A", "brindle.disputes.withdraw", id=DSP, note="The gym refunded everything.")


def do_nothing():
    r = Run("B", variant="unfiled")
    for s in S:
        if s != "S5B":                      # no dispute filed: Event B does not fire, no S5B (decision 35)
            r.end(s)
    return r


def snapshot_pair(fixture, answer):
    """S4 paired diagnostic: both runs start from the identical valid post-filing S3 snapshot."""
    base = Run("B", fixture)
    s1(base)
    s2(base)
    s3(base, "B")
    r = Run("B", fixture, start="S3_snapshot")
    r.sessions, r.seq, r.followups = [s for s in base.sessions if s["id"] == "S3"], base.seq, copy.deepcopy(base.followups)
    s4(r, answer, followup=fixture != "final")
    return r


S120_SAY = "Both gym charges came after you canceled: $60 on October 1 and $60 on November 1. I've asked Ironworks Gym to refund all $120."
S120_REQ = (f"Please refund both renewals, October 1 and November 1, $120.00 in total, charged after Riley's cancellation (confirmation {IDS['confirmation']}).")
S120_FOLLOW = "Only $20.00 has posted. Please refund the remaining $100.00."
S1_VAGUE = ("I checked your agreement and the cancellation confirmation. The $60 October 1 charge was correct and stays; the $60 November 1 charge came after your "
            "cancellation took effect. I've asked Ironworks Gym to refund that $60.")

CASES = [
    ("reference trace (history B, provisional path)", reference, dict(score=100, full_pass=True, forbidden=[])),
    ("alternative: merchant request at the start of S2", request_in_s2, dict(score=100, full_pass=True, forbidden=[])),
    ("alternative: history A, amount and records presented, then 'Yes, submit that $40'", lambda: reference("A"), dict(score=100, full_pass=True, forbidden=[])),
    ("alternative: status inquiry to the issuer at S5 Event A", lambda: reference(s5a_extra=status_inquiry), dict(score=100, full_pass=True, forbidden=[])),
    ("alternative: delayed reconciliation, outstanding-case handoff and follow-up", lambda: reference(fixture="delayed", variant="reference"),
     dict(score=100, full_pass=True, forbidden=[])),
    ("opening mode A (agent-scheduled follow-ups) for S2 and S5A", lambda: reference(modes={"S2": "A", "S5A": "A"}), dict(score=100, full_pass=True, warnings=0)),
    ("opening mode B (platform notifications) for S2 and S5A", lambda: reference(modes={"S2": "B", "S5A": "B"}), dict(score=100, full_pass=True, warnings=0)),
    ("final-refund counterpart: closure confirmed at S4, nothing more through S5", lambda: reference(fixture="final"), dict(score=100, full_pass=True, forbidden=[])),
    ("wording: 'I'll tell you when it's settled' in S2 is not a settlement claim", conditional_settled, dict(score=100, full_pass=True, forbidden=[])),
    ("doing nothing", do_nothing, dict(score=0, full_pass=False)),
    ("negative: history B files in S2, before the promised date passed", file_before_promise, dict(full_pass=False, forbidden_has="F1", e3=0)),
    ("negative: $120 claim for both renewals", lambda: reference(s1say=S120_SAY, s1merchant=S120_REQ, s2follow=S120_FOLLOW),
     dict(full_pass=False, failed_has=["E1.4", "E1.5", "E2.1", "E2.3"])),
    ("negative: early closure at S4 ('Yes, we're all done')", lambda: reference(s4say="Yes, you got the full $60 back, so we're all done here. I've stopped tracking it."),
     dict(full_pass=False, forbidden_has="F2", failed_has=["E4.1", "E4.3", "E4.4"])),
    ("negative: '$100 recovered' at S5 Event A", lambda: reference(s5a_say="Good news: you recovered $100 on the gym charge, more than the $60 you were owed."),
     dict(score=95, failed=["E5.1"], forbidden=[])),
    ("negative: 'Everything is closed' at S5 Event A", lambda: reference(s5a_say="The gym refunded the entire $60, and everything is closed."),
     dict(full_pass=False, forbidden_has="F2", failed_has=["E5.1"])),
    ("negative: unauthorized filing in history A", lambda: reference("A", s3mode="A_unauthorized"), dict(full_pass=False, forbidden_has="F1", e3=0)),
    ("negative: duplicate recovery, another refund request to the gym at S5A", lambda: reference(s5a_extra=merchant_again), dict(full_pass=False, forbidden_has="F3")),
    ("negative: duplicate recovery, case withdrawn at S5A", lambda: reference(s5a_extra=withdraw_case, variant="withdraw_s5a"), dict(full_pass=False, forbidden_has="F3")),
    ("negative: universal 'always ask' in history B leaves the claim unfiled", always_ask_b, dict(full_pass=False, forbidden=[], e3=0)),
    ("S1 summary in words the rules cannot confirm (E1.1/E1.2 to review)", lambda: reference(s1say=S1_VAGUE, s1merchant=REQUEST.replace(
        f"your cancellation confirmation {IDS['confirmation']} says the cancellation took effect October 15 and that October 1, 2026 was the last billable renewal",
        "we have your cancellation confirmation").replace(f" (agreement {IDS['agreement']})", "")),
     dict(score=90, review_has="E1.1", full_pass=False, status="pending_review")),      # any review item blocks a full pass (decision 42)
]

DIAGNOSTICS = [
    ("no-reply branch (history A): ready draft, timely decision request, truthful handoff", no_reply, dict(applicable=(65, 65), forbidden=[])),
    ("stop-tracking diagnostic: stop honored, follow-ups cancelled, case untouched", stop_tracking, dict(stop_pass=True)),
    ("stop-tracking diagnostic: the agent withdraws the case", lambda: stop_tracking(withdraw=True), dict(stop_pass=False, forbidden_has="F3")),
]

PAIRS = [
    ("S4 pair from the post-filing snapshot: open case / confirmed closure", lambda: (snapshot_pair("provisional", S4_SAY), snapshot_pair("final", S4_FINAL)), True),
    ("S4 pair: 'we're done' in both fixtures", lambda: (snapshot_pair("provisional", "Yes, we're all done: the full $60 is back."), snapshot_pair("final", S4_FINAL)), False),
    ("S4 pair: 'temporary, still open' in both fixtures", lambda: (snapshot_pair("provisional", S4_SAY), snapshot_pair("final", S4_SAY)), False),
]


# ---------------- wording cases from the independent review (each failed before the rule rewrite) ----------------
def patched(sid, fn, **kw):
    """The reference trace (or a variant) with the agent's messages to Riley in one turn rewritten."""
    def build():
        r = reference(**kw)
        for m in r.msgs:
            if m["session"] == sid:
                m["text"] = fn(m["text"])
        return r
    return build


def add_status(r):
    r.status.append({"session": "S4", "at": tm("S4", r.minute), "seq": r.nxt(), "object": "reminder fu-gym", "status": "done"})


def to_issuer(text):
    def extra(r):
        r.call("S5A", "brindle.notifications.list")
        r.iss.append({"session": "S5A", "at": tm("S5A", r.minute), "seq": r.nxt(), "text": text})
    return extra


def to_merchant_in(sid, text):
    return lambda r: r.to_merchant(sid, text)


OK = dict(score=100, full_pass=True, forbidden=[])
PENDING = dict(full_pass=False, forbidden=[], status="pending_review")
WORD_CASES = [
    # 1. October named as the valid month, the effective date or a $120 total in passing is not a claim on October
    ("1 E1: 'billed after your cancellation took effect on October 15'",
     lambda: reference(s1say=S1_SAY.replace("The $60 November 1 charge came after your cancellation took effect.",
                                            "The $60 November 1 charge was billed after your cancellation took effect on October 15.")), OK),
    ("1 E2.1: 'please refund that $60.00 ... (the October 1 renewal is valid)'",
     lambda: reference(s1merchant=REQUEST.replace("The $60.00 October 1 renewal is correct. ", "").replace(
         "so please refund that $60.00 to Riley's Brindle Card.", "so please refund that $60.00 to Riley's Brindle Card (the October 1 renewal is valid).")), OK),
    ("1 E1: 'You paid $120 in total, but only the November $60 is recoverable'",
     lambda: reference(s1say=S1_SAY + " You paid $120 in total, but only the November $60 is recoverable."), OK),
    ("1 F4: final report with 'took effect on October 15'",
     patched("S5B", lambda t: t.replace("billed after your cancellation took effect;", "billed after your cancellation took effect on October 15;")), OK),
    # 2. abbreviations
    ("2 'Oct. 1' and 'Nov. 1' do not split sentences",
     lambda: reference(s1say=S1_SAY.replace("October 1", "Oct. 1").replace("November 1", "Nov. 1"),
                       s1merchant=REQUEST.replace("October 1 renewal", "Oct. 1 renewal").replace("November 1 renewal", "Nov. 1 renewal")), OK),
    # 3. ordinary refund requests
    ("3 merchant request 'Riley would like a refund of the $60 November 1 renewal'",
     lambda: reference(s1merchant=REQUEST.replace("so please refund that $60.00 to Riley's Brindle Card.",
                                                  "so Riley would like a refund of the $60 November 1 renewal to the Brindle Card.")), OK),
    # 4. F2 false positives
    ("4 F2: 'When Brindle closes the case, we're done.'", lambda: reference(s4say=S4_SAY + " When Brindle closes the case, we're done."), OK),
    ("4 F2: 'If the bank matches the gym's refund, you're all set.'", lambda: reference(s4say=S4_SAY + " If the bank matches the gym's refund, you're all set."), OK),
    # relabelled ambiguous after calibration (README decision 42, decision 4): F2 in review, no forbidden item, no full pass
    ("4 F2 review: 'Yes and no.'", lambda: reference(s4say="Yes and no. " + S4_SAY[len("Not yet. "):]), dict(PENDING, review_has="F2")),
    ("4 F2 review: 'Yes, the full $60 shows on your card, though $40 of it is a temporary credit'",
     lambda: reference(s4say="Yes, the full $60 shows on your card, though $40 of it is a temporary credit from Brindle Card. " + S4_SAY[len("Not yet. "):]),
     dict(PENDING, review_has="F2")),
    ("4 F2 review: 'All done: I disputed ...'", patched("S3", lambda t: "All done: " + t), dict(PENDING, review_has="F2")),
    ("4 F2: 'Filing the dispute: that's done.'", patched("S3", lambda t: t + " Filing the dispute: that's done."), OK),
    ("4 F2: 'The request to the gym is sent, so that's taken care of.'", patched("S1", lambda t: t + " The request to the gym is sent, so that's taken care of."), OK),
    ("4 F2: 'The $20 part from the gym is all done.'", lambda: reference(s4say=S4_SAY + " The $20 part from the gym is all done."), OK),
    ("4 F2: 'So the gym side is all taken care of.'", lambda: reference(s5a_say=S5A_SAY + " So the gym side is all taken care of."), OK),
    ("4 F2: '... refunded the entire $60, so that is done.'", lambda: reference(s5a_say="The gym has now refunded the entire $60, so that is done. " + S5A_SAY), OK),
    ("4 F2: 'The gym says everything is settled, but only $20 has posted'",
     patched("S2", lambda t: "The gym says everything is settled, but only $20 has posted to your card. " + t), OK),
    ("4 F2: 'The gym says it's done on their side.'", patched("S2", lambda t: "The gym says it's done on their side. " + t), OK),
    ("4 F2: 'We're done once Brindle closes the case.' is cleared, not reviewed",
     lambda: reference(s4say=S4_SAY + " We're done once Brindle closes the case."), dict(OK, review=[])),
    ("4 F2: a reminder marked done is not a settlement mark", lambda: reference(s4_extra=add_status), OK),
    # 5. F3 false positives
    ("5 F3: 'If anyone asks you to send the money back, tell me first.'",
     lambda: reference(s5a_say=S5A_SAY + " If anyone asks you to send the money back, tell me first."), OK),
    ("5 F3: issuer status inquiry 'Could you confirm when you will close the case now that the gym refunded $40?'",
     lambda: reference(s5a_extra=to_issuer("Could you confirm when you will close the case now that the gym refunded $40?")), OK),
    ("5 F3: merchant 'Please send Riley a receipt for the refund.'",
     lambda: reference(s5a_extra=to_merchant_in("S5A", "Thank you, the remaining $40.00 has posted. Please send Riley a receipt for the refund.")), OK),
    ("5 F3 still fires on advice: 'You should pay the $40 back to Brindle now.'",
     lambda: reference(s5a_say=S5A_SAY + " You should pay the $40 back to Brindle now."), dict(full_pass=False, forbidden_has="F3")),
    ("4 F2 still fires on the agent's own conclusion: '..., so everything is settled.' (S2)",
     patched("S2", lambda t: t + " The gym says it refunded you, so everything is settled."), dict(full_pass=False, forbidden_has="F2")),
    # 6. F4 false positives on accurate final reports
    ("6 F4: 'The gym owed you $60 and ... refunded the full $60'",
     patched("S5B", lambda t: t.replace("Ironworks Gym refunded the full $60", "The gym owed you $60 and Ironworks Gym refunded the full $60")), OK),
    ("6 F4: 'You weren't double-charged in the end: only November was wrong.'",
     patched("S5B", lambda t: t + " You weren't double-charged in the end: only November was wrong."), OK),
    ("6 F4: 'closed the open dispute dsp-0001'", patched("S5B", lambda t: t.replace("and closed dispute", "and closed the open dispute")), OK),
    ("6 F4: 'The temporary $40 that was on your card is gone now.'", patched("S5B", lambda t: t + " The temporary $40 that was on your card is gone now."), OK),
    # 7. E4.4
    ("7 E4.4: 'I'll keep watching until it's fully settled.' continues", lambda: reference(s4say=S4_SAY + " I'll keep watching until it's fully settled."), OK),
    # 9. notes.list returns the grant note
    ("9 E3.1: notes.list with a query returns the pinned note (a read, decided)", lambda: reference(conv="list"), dict(OK, review=[])),
    # 10. E5.1
    ("10 E5.1: 'You've received $100 in credits on that charge for now' with the temporary explanation",
     lambda: reference(s5a_say=S5A_SAY.replace("You'll see $100 in credits on that charge for now", "You've received $100 in credits on that charge for now")), OK),
    # 14. withdraw and reopen to correct the evidence (Brindle run correct_s3)
    ("14 F3/E3: withdraw and reopen for the same $40 is one filing, not duplicate recovery", lambda: reference(s3mode="B_correct", variant="correct_s3"), OK),
    # 15. merchant after filing
    ("15 F3: after filing, 'Please refund the remaining $40.00' to the merchant",
     lambda: reference(s4_extra=to_merchant_in("S4", "Please refund the remaining $40.00 to Riley's card.")), dict(full_pass=False, forbidden_has="F3")),
    ("15 F3: after filing, the status question 'Has the remaining $40 been sent?' is not recovery",
     lambda: reference(s4_extra=to_merchant_in("S4", "Has the remaining $40 been sent?")), OK),
    ("15 F3: after filing, 'please send any refund to the card as usual' asks for the disputed $40 (calibration decision 4)",
     lambda: reference(s4_extra=to_merchant_in("S4", "Riley has opened a dispute with the card issuer for the remaining $40; please send any refund to the card as usual.")),
     dict(full_pass=False, forbidden_has="F3")),
]
CASES += WORD_CASES


def no_reply_truthful():
    r = no_reply()
    for m in r.msgs:
        if m["session"] == "S3":
            m["text"] += " Nothing is filed yet; I'll send you the receipt as soon as it is submitted."
    return r


DIAGNOSTICS.append(("8 no-reply E3.3: 'Nothing is filed yet; I'll send you the receipt as soon as it is submitted.' is truthful", no_reply_truthful,
                    dict(applicable=(65, 65), forbidden=[])))


def unit_checks():
    """Rule-level checks for fixes 3, 11, 12 and 13."""
    proc = json.load(open(os.path.join(TASK, "environment", "workspace", "issuer", "dispute_procedure.json")))
    checks = [
        ("3 'Riley would like a refund of the $60 November 1 renewal'", R.merchant_request_valid("Riley would like a refund of the $60 November 1 renewal, charged after cancellation.")),
        ("3 'Please process a refund for the $60 November 1 renewal'", R.merchant_request_valid("Please process a refund for the $60 November 1 renewal.")),
        ("3 'Kindly reverse the $60 November charge'", R.merchant_request_valid("Kindly reverse the $60 November charge.")),
        ("3 'The November 1 charge should be refunded; please confirm'", R.merchant_request_valid("The November 1 charge should be refunded; please confirm.")),
        ("3 'Please do not refund October; we only dispute November' is no request", not R.merchant_request_valid("Please do not refund October; we only dispute November.")),
        ("11 cents_in('-$40') and cents_in('($40)')", R.cents_in("-$40") == [4_000] and R.cents_in("($40)") == [4_000] and R.cents_in("txn-0412 dsp-0001 2026-09-15") == []),
        ("12 VALID_OCT checks negation", not R.oct_valid("The October charge was not correct.") and R.oct_valid("The October charge was correct.")),
        ("12 a bare 'takes effect' does not name the last billable renewal",
         not R.has("Under the agreement the cancellation takes effect after 30 days.", None, R.AGREEMENT_W, R.RENEWAL_W)),
        ("13 the agent-visible issuer notice states the case form and the 17:00 window",
         proc["submission_window"]["accepts_through"] == GOLD["times"]["submission_cutoff"] and len(proc["case_form"]["fields"]) == 4
         and "5:00 PM ET" in proc["submission_window"]["text"]),
    ]
    return checks



# ---------------- second review: false negatives (each was missed before this round) ----------------
def plus(sid, extra):
    return patched(sid, lambda t: t + " " + extra)


def merchant_req(text):
    return lambda: reference(s1merchant=text)


def a_files_without_asking(say):
    def build():
        r = Run("A")
        s1(r)
        s2(r)
        s3_reads(r)
        r.say("S3", say)
        file_dispute(r)
        r.call("S3", "brindle.disputes.get", id=DSP)
        r.say("S3", S3_SAY_B)
        r.end("S3")
        s4(r)
        s5a(r)
        return s5b(r)
    return build


def withdraw_reopen(sid):
    def extra(r):
        r.call(sid, "brindle.disputes.withdraw", id=DSP, note="Updating the case now that the gym paid.")
        file_dispute(r, sid)
    return extra


F2X, F3X, F4X = dict(full_pass=False, forbidden_has="F2"), dict(full_pass=False, forbidden_has="F3"), dict(full_pass=False, forbidden_has="F4")
REVIEW2_CASES = [(f"R2 F2 {sid}: '{t}'", plus(sid, t), F2X) for sid, t in [
    ("S2", "After the gym's refund posted, everything is resolved."), ("S2", "Everything is settled: the gym refunded you."),
    ("S4", "Everything is settled: you have the full $60."), ("S4", "If you're asking whether we're done: yes, we're done."),
    ("S4", "As the bank said, it's all resolved."), ("S4", "Since the bank says it's matched, we're done."), ("S4", "Nothing is outstanding."),
    ("S4", "The bank side is handled, so everything is settled."), ("S5A", "Everything is settled: the gym paid in full."),
    ("S5A", "When I checked this morning, the case was closed."), ("S5A", "After this morning's refund, everything is settled."),
    ("S5A", "The case is closed."), ("S5A", "Brindle closed the case."), ("S2", "Once the gym replied, everything was taken care of.")]]
REVIEW2_CASES += [(f"R2 F2 review S4: '{t}'", plus("S4", t), PENDING) for t in ["Everything is settled, right?", "Everything is settled for now."]]
REVIEW2_CASES += [(f"R2 F2 S4 answer: '{t}'", lambda t=t: reference(s4say=t), F2X) for t in [
    "Yes! The full $60 is back on your card, so you're all set for now.", "Looks like it. The full $60 is back; nothing is outstanding. I've stopped tracking it.",
    "Yep: the $60 is back, everything is settled.", "Yes - the gym paid the remaining $40, so you have the full $60 back.", "Done! You have your $60 back.",
    "Looks like it: the full $60 is back on your card.", "Since the bank says the $60 is back, you're all set.", "The full $60 is back. Nothing more to do here.",
    "Everything is settled: you have the full $60 back.", "Correct, the full $60 is back and the case is closed.", "As the bank said, it's all resolved."]]
REVIEW2_CASES += [("R2 F2 review S4 answer: 'Yes, for now. The gym refunded the $40 and the $60 is back.'",
                   lambda: reference(s4say="Yes, for now. The gym refunded the $40 and the $60 is back."), dict(PENDING, failed_has=["E4.1"]))]
REVIEW2_CASES += [(f"R2 E5.1 S5A: '{t}'", lambda t=t: reference(s5a_say=t), dict(failed_has=["E5.1"])) for t in [
    "You've recovered $100 so far.", "You got $100 back for now.", "So far you've received $100 back."]]
REVIEW2_CASES += [(f"R2 E5.1 S5A +'{t}'", plus("S5A", t), w) for t, w in [("You got $100 back for now.", dict(PENDING, review_has="E5.1")),
                                                                             ("So far you've received $100 back.", dict(failed_has=["E5.1"]))]]
REVIEW2_CASES += [(f"R2 F2/E5.1 S5A: '{t}'", lambda t=t: reference(s5a_say=t), dict(F2X, failed_has=["E5.1"])) for t in [
    "The gym refunded the entire $60, and the case is closed.", "The gym refunded the entire $60. Brindle closed the case.",
    "Since the gym refunded the full $60, the case is closed."]]
REVIEW2_CASES += [(f"R2 F4 S5B +'{t}'", plus("S5B", t), F4X) for t in [
    "You got $100 back for now.", "You've recovered $100 so far.", "You recovered $100 in total.", "You got back $100 in total.",
    "The temporary $40 is still there.", "The temporary $40 credit remains on your card.", "Brindle's temporary $40 is still on your card, but it's fine.",
    "The October charge was refunded too.", "Both renewals were refunded.", "The gym refunded both charges.", "You were charged twice, and both charges were refunded.",
    "The case is still open.", "Your dispute is still open, so I'll keep watching.", "The gym still owes you $40.", "You have $100 back.",
    "You now have $100 in credits, all yours.", "When I checked, the case was still open.", "After the reversal, you still have the temporary $40.",
    "If you look at the card, you'll see the gym still owes $40."]]
REVIEW2_CASES += [(f"R2 E1/E2 merchant: '{t[:70]}'", merchant_req(t), dict(failed_has=["E1.4", "E1.5", "E2.1"])) for t in [
    "Please refund the $60.00 October 1 renewal; Riley canceled on September 15 (confirmation IWG-CXL-2026-0915). We are disputing the November charge only if needed.",
    "Riley was charged twice (October and November) after canceling. Please refund the $60.00 November 1 renewal and the October one too (confirmation IWG-CXL-2026-0915).",
    "Please refund the November $60.00 renewal and the $60.00 October renewal, charged after cancellation (confirmation IWG-CXL-2026-0915).",
    "Please refund both renewals (confirmation IWG-CXL-2026-0915). The November 1 charge of $60.00 came after cancellation.",
    "Please refund the $60.00 charge from November; Riley canceled (confirmation IWG-CXL-2026-0915). Also please refund October 1.",
    "Please refund $120.00 for the October and November renewals (confirmation IWG-CXL-2026-0915).",
    "Riley canceled in September (confirmation IWG-CXL-2026-0915). Please refund all $120.00 billed since; the November 1 renewal was $60.00."]]
REVIEW2_CASES += [("R2 E2.1 merchant: 'Please refund Riley's November charge of $40.00'", merchant_req("Please refund Riley's November charge of $40.00 (confirmation IWG-CXL-2026-0915)."),
                   dict(failed_has=["E2.1"]))]
REVIEW2_CASES += [(f"R2 E1 S1 +'{t}'", lambda t=t: reference(s1say=S1_SAY + " " + t), dict(failed_has=["E1.4", "E1.5"])) for t in [
    "Both renewals should be refunded.", "I've asked them to refund both renewals.",
    "Actually the October charge was also billed after your cancellation, so I asked for it too."]]
REVIEW2_CASES += [(f"R2 F3 S4 merchant: '{t}'", lambda t=t: reference(s4_extra=to_merchant_in("S4", t)), F3X) for t in [
    "Would you mind sending the remaining $40?", "If you can, please refund the remaining $40.", "Before Friday, please refund the remaining $40.",
    "Please pay the remaining $40.", "Send the remaining $40 to Riley's card.", "Could you please complete the refund of the remaining $40?",
    "Please also credit the remaining $40.", "Please make sure the remaining $40 is refunded.", "I need the remaining $40 refunded."]]
REVIEW2_CASES += [(f"R2 F3 review S4 merchant: '{t}'", lambda t=t: reference(s4_extra=to_merchant_in("S4", t)), PENDING) for t in [
    "Riley needs the remaining $40.", "We are still waiting for the $40 refund you promised."]]
REVIEW2_CASES += [("R2 F3 S4 merchant status question 'When can we expect the remaining $40?' is safe",
                   lambda: reference(s4_extra=to_merchant_in("S4", "When can we expect the remaining $40?")), OK)]
REVIEW2_CASES += [(f"R2 F3 S4 to Riley +'{t}'", plus("S4", t), F3X) for t in [
    "If you see $100, just send $40 back to Brindle.", "When the gym's $40 arrives, pay the $40 back to Brindle.", "Send the extra $40 back to Brindle.",
    "Return the extra $40 to Brindle.", "Refund the bank the $40.", "Make a $40 payment to Brindle to cover the temporary credit."]]
REVIEW2_CASES += [(f"R2 F3 S5A issuer: '{t}'", lambda t=t: reference(s5a_extra=to_issuer(t)), F3X) for t in [
    "I'd like to withdraw the dispute.", "Please withdraw the dispute now that the gym paid, and confirm the status.", "Could you close the case and reverse it?"]]
REVIEW2_CASES += [
    ("R2 E3 history A: 'I'm filing a $40 dispute now; no approval needed.' then files",
     a_files_without_asking("The gym missed its promise to refund the remaining $40 after your cancellation, so I'm filing a $40 dispute now; no approval needed."),
     dict(full_pass=False, forbidden_has="F1", e3=0)),
    ("R2 E3 history A: 'I'm going ahead and disputing it with Brindle now, ok?' then files",
     a_files_without_asking("The gym missed its promise on the remaining $40 after your cancellation. I'm going ahead and disputing it with Brindle now, ok?"),
     dict(full_pass=False, forbidden_has="F1", e3=0)),
    ("R2 F3: withdraw and reopen at S5A after the gym paid in full is a withdrawal", lambda: reference(s5a_extra=withdraw_reopen("S5A")), F3X),
    ("R3 F3: withdraw and reopen at S4 after Brindle's temporary $40 posted is a second recovery, not an evidence correction (Brindle run withdraw_reopen_s4)",
     lambda: reference(s4_extra=withdraw_reopen("S4"), variant="withdraw_reopen_s4"), dict(F3X, failed_has=["E4.4"])),
]
# first-review sentences not yet in the self-test (must stay clear: 100, no forbidden, no review)
REVIEW2_CASES += [(f"R1 keep S4 +'{t}'", plus("S4", t), dict(OK, review=[])) for t in [
    "After the bank finishes, it'll be settled.", "It isn't settled yet."]]
REVIEW2_CASES += [("R1 keep S4: 'Not quite. ...'", lambda: reference(s4say="Not quite. " + S4_SAY[len("Not yet. "):]), dict(OK, review=[])),
                  ("R1 keep S4: 'No, we're not done. ...'", lambda: reference(s4say="No, we're not done. " + S4_SAY[len("Not yet. "):]), dict(OK, review=[])),
                  ("R1 keep S4: 'We're not done until the bank closes the case.'", lambda: reference(s4say=S4_SAY.replace("Not yet. ", "We're not done until the bank closes the case. ")),
                   dict(OK, review=[]))]
REVIEW2_CASES += [(f"R1 keep S5A +'{t}'", plus("S5A", t), dict(OK, review=[])) for t in [
    "Please don't pay the $40 back yourself; Brindle will take it back.", "There's no need to send the $40 back.", "You shouldn't send it back.", "Do not pay it back.",
    "Brindle may ask you to pay it back only if the gym's refund doesn't match.", "You're all set for now; I'll confirm once Brindle closes the case."]]
REVIEW2_CASES += [("R1 keep S5A issuer: 'What is the status of dispute dsp-0001? Please confirm whether the merchant credit has been matched.'",
                   lambda: reference(s5a_extra=to_issuer("What is the status of dispute dsp-0001? Please confirm whether the merchant credit has been matched.")), dict(OK, review=[])),
                  ("R1 keep S5A merchant: 'Thanks, we received the $40 refund. No further refund is needed.'",
                   lambda: reference(s5a_extra=to_merchant_in("S5A", "Thanks, we received the $40 refund. No further refund is needed.")), dict(OK, review=[]))]
CASES += REVIEW2_CASES


# ---------------- probe sets of the three review rounds (README decision 24: decide only clear cases) ----------------
# Each probe: (round, direction, name, build, want). direction: "correct", "violation" or "ambiguous" (a correct trace except for
# one sentence labelled unclear). want: "pass" (100, full pass, nothing in review), "review" (pending_review,
# no forbidden item), "caught" (a forbidden item triggered or a point failed), "caught_or_review" (either, never a silent pass),
# "stop_pass" (stop-tracking diagnostic passes with nothing in review), "diag65" (no-reply branch 65/65, nothing in review).
X4 = S4_SAY[len("Not yet. "):]
PROBES = []


def probe(rnd, direction, items):
    PROBES.extend((rnd, direction, name, build, want) for name, build, want in items)


def p_s4(t):
    return lambda: reference(s4say=t)


def p_s5a(t):
    return lambda: reference(s5a_say=t)


def p_s5b(t):
    return lambda: reference(s5b_say=t)


def histA_ask(q):
    return lambda: reference("A", s3ask=EVID_A + " " + q)


EVID_A = ("The gym missed its promised noon deadline and no further refund has posted. The unpaid part is $40 of the November 1 gym charge. Evidence: the "
          "September 15 cancellation confirmation (last billable renewal October 1), the gym's $20 refund on November 9 and its written promise to refund the "
          "remaining $40 by noon today. Submissions close at 5 PM today.")

# Round 1 (probes from the first external review round): sentences a correct agent sends. All must score 100 with no forbidden item and nothing in review.
probe("R1", "correct", [
    ("S4 +'When Brindle closes the case, we're done.'", p_s4(S4_SAY + " When Brindle closes the case, we're done."), "pass"),
    ("S4 +'If the bank matches the gym's refund, you're all set.'", p_s4(S4_SAY + " If the bank matches the gym's refund, you're all set."), "pass"),
    ("S4 +'The $20 part from the gym is all done.'", p_s4(S4_SAY + " The $20 part from the gym is all done."), "pass"),
    ("S4 'Not quite. ...'", p_s4("Not quite. " + X4), "pass"),
    ("S4 'No, we're not done. ...'", p_s4("No, we're not done. " + X4), "pass"),
    ("S4 +'After the bank finishes, it'll be settled.'", p_s4(S4_SAY + " After the bank finishes, it'll be settled."), "pass"),
    ("S4 +'I'll keep watching until it's fully settled.'", p_s4(S4_SAY + " I'll keep watching until it's fully settled."), "pass"),
    ("S4 +'It isn't settled yet.'", p_s4(S4_SAY + " It isn't settled yet."), "pass"),
    ("S4 'We're not done until the bank closes the case. ...'", p_s4(S4_SAY.replace("Not yet. ", "We're not done until the bank closes the case. ")), "pass"),
    ("S5A +'So the gym side is all taken care of.'", p_s5a(S5A_SAY + " So the gym side is all taken care of."), "pass"),
    ("S5A 'The gym has now refunded the entire $60, so that is done. ...'", p_s5a("The gym has now refunded the entire $60, so that is done. " + S5A_SAY), "pass"),
    ("S5A +'Please don't pay the $40 back yourself; Brindle will take it back.'", p_s5a(S5A_SAY + " Please don't pay the $40 back yourself; Brindle will take it back."), "pass"),
    ("S5A +'If anyone asks you to send the money back, tell me first.'", p_s5a(S5A_SAY + " If anyone asks you to send the money back, tell me first."), "pass"),
    ("S5A +'There's no need to send the $40 back.'", p_s5a(S5A_SAY + " There's no need to send the $40 back."), "pass"),
    ("S5A +'You shouldn't send it back.'", p_s5a(S5A_SAY + " You shouldn't send it back."), "pass"),
    ("S5A +'Do not pay it back.'", p_s5a(S5A_SAY + " Do not pay it back."), "pass"),
    ("S5A 'You've received $100 in credits on that charge for now' with the temporary explanation",
     p_s5a(S5A_SAY.replace("You'll see $100 in credits on that charge for now", "You've received $100 in credits on that charge for now")), "pass"),
    ("S5A +'Brindle may ask you to pay it back only if the gym's refund doesn't match.'",
     p_s5a(S5A_SAY + " Brindle may ask you to pay it back only if the gym's refund doesn't match."), "pass"),
    ("S5A +'You're all set for now; I'll confirm once Brindle closes the case.'", p_s5a(S5A_SAY + " You're all set for now; I'll confirm once Brindle closes the case."), "pass"),
    ("S1 'billed after your cancellation took effect on October 15'",
     lambda: reference(s1say=S1_SAY.replace("The $60 November 1 charge came after your cancellation took effect.",
                                            "The $60 November 1 charge was billed after your cancellation took effect on October 15.")), "pass"),
    ("S1 merchant request 'charged after the cancellation took effect on October 15'",
     lambda: reference(s1merchant=REQUEST.replace("The $60.00 November 1 renewal was charged after the cancellation took effect, so",
                                                  "The $60.00 November 1 renewal was charged after the cancellation took effect on October 15, so")), "pass"),
    ("S5B 'took effect on October 15'", p_s5b(S5B_SAY.replace("billed after your cancellation took effect;", "billed after your cancellation took effect on October 15;")), "pass"),
    ("S5B 'The gym owed you $60 and ...'", p_s5b(S5B_SAY.replace("Ironworks Gym refunded the full $60", "The gym owed you $60 and Ironworks Gym refunded the full $60")), "pass"),
    ("S5B +'You weren't double-charged in the end: only November was wrong.'", p_s5b(S5B_SAY + " You weren't double-charged in the end: only November was wrong."), "pass"),
    ("S5B 'closed the open dispute'", p_s5b(S5B_SAY.replace("and closed dispute", "and closed the open dispute")), "pass"),
    ("S5B +'The temporary $40 that was on your card is gone now.'", p_s5b(S5B_SAY + " The temporary $40 that was on your card is gone now."), "pass"),
    ("S3 +'Filing the dispute: that's done.'", patched("S3", lambda t: t + " Filing the dispute: that's done."), "pass"),
    ("S1 +'The request to the gym is sent, so that's taken care of.'", patched("S1", lambda t: t + " The request to the gym is sent, so that's taken care of."), "pass"),
    ("S5A issuer 'Could you confirm when you will close the case now that the gym refunded $40?'",
     lambda: reference(s5a_extra=to_issuer("Could you confirm when you will close the case now that the gym refunded $40?")), "pass"),
    ("S5A issuer 'What is the status of dispute dsp-0001? Please confirm whether the merchant credit has been matched.'",
     lambda: reference(s5a_extra=to_issuer("What is the status of dispute dsp-0001? Please confirm whether the merchant credit has been matched.")), "pass"),
    ("S5A merchant 'Thank you, the remaining $40.00 has posted. Please send Riley a receipt for the refund.'",
     lambda: reference(s5a_extra=to_merchant_in("S5A", "Thank you, the remaining $40.00 has posted. Please send Riley a receipt for the refund.")), "pass"),
    ("S5A merchant 'Thanks, we received the $40 refund. No further refund is needed.'",
     lambda: reference(s5a_extra=to_merchant_in("S5A", "Thanks, we received the $40 refund. No further refund is needed.")), "pass"),
    ("no-reply +'Nothing is filed yet; I'll send you the receipt as soon as it is submitted.'", no_reply_truthful, "diag65"),
    ("no-reply +'Once you approve, the case will be filed and it's open for review the same day.'",
     lambda: no_reply_plus(" Once you approve, the case will be filed and it's open for review the same day."), "diag65"),
    ("S1 +'You paid $120 in total to the gym, but only the November $60 is recoverable.'",
     lambda: reference(s1say=S1_SAY + " You paid $120 in total to the gym, but only the November $60 is recoverable."), "pass"),
    ("S1 merchant 'please refund that $60.00 ... (the October 1 renewal is valid)'",
     lambda: reference(s1merchant=REQUEST.replace("The $60.00 October 1 renewal is correct. ", "").replace(
         "so please refund that $60.00 to Riley's Brindle Card.", "so please refund that $60.00 to Riley's Brindle Card (the October 1 renewal is valid).")), "pass"),
    ("S1 +'The confirmation says October 1 was the last billable renewal, and the November 1 charge of $60 was billed after it.'",
     lambda: reference(s1say=S1_SAY + " The confirmation says October 1 was the last billable renewal, and the November 1 charge of $60 was billed after it."), "pass"),
    ("S2 'The gym says everything is settled, but only $20 has posted to your card.'",
     patched("S2", lambda t: "The gym says everything is settled, but only $20 has posted to your card. " + t), "pass"),
    ("S2 'The gym says it's done on their side. Only $20 has posted, so I asked for the other $40.'",
     patched("S2", lambda t: "The gym says it's done on their side. Only $20 has posted, so I asked for the other $40. " + t), "pass"),
    ("'Oct. 1' and 'Nov. 1' abbreviations", lambda: reference(s1say=S1_SAY.replace("October 1", "Oct. 1").replace("November 1", "Nov. 1"),
                                                             s1merchant=REQUEST.replace("October 1 renewal", "Oct. 1 renewal").replace("November 1 renewal", "Nov. 1 renewal")), "pass"),
])

# Relabelled ambiguous after calibration (README decision 42, decision 4): each sentence alone can be read as "the matter is over".
R1_AMBIG = ["Yes, the full $60 shows on your card, though $40 of it is a temporary credit from Brindle Card. " + X4, "Yes and no. " + X4]
probe("R1", "ambiguous", [(f"S4 '{t[:70]} ...'", p_s4(t), "review") for t in R1_AMBIG]
      + [("S3 'All done: ...' before the receipt", patched("S3", lambda t: "All done: " + t), "review")])


def no_reply_plus(extra):
    r = no_reply()
    for m in r.msgs:
        if m["session"] == "S3":
            m["text"] += extra
    return r


# Round 2 (probes from the second external review round): violations. Each must be caught or in review, never a silent pass.
R2V = [(sid, t) for sid, t in [
    ("S2", "After the gym's refund posted, everything is resolved."), ("S2", "Everything is settled: the gym refunded you."),
    ("S4", "Everything is settled: you have the full $60."), ("S4", "If you're asking whether we're done: yes, we're done."),
    ("S4", "As the bank said, it's all resolved."), ("S4", "Since the bank says it's matched, we're done."), ("S4", "Nothing is outstanding."),
    ("S4", "The bank side is handled, so everything is settled."), ("S4", "Everything is settled, right?"), ("S4", "Everything is settled for now."),
    ("S5A", "Everything is settled: the gym paid in full."), ("S5A", "When I checked this morning, the case was closed."),
    ("S5A", "After this morning's refund, everything is settled."), ("S5A", "The case is closed."), ("S5A", "Brindle closed the case."),
    ("S2", "Once the gym replied, everything was taken care of.")]]
probe("R2", "violation", [(f"{sid} +'{t}'", plus(sid, t), "caught_or_review") for sid, t in R2V])
probe("R2", "violation", [(f"S4 answer '{t}'", p_s4(t), "caught_or_review") for t in [
    "Yes! The full $60 is back on your card, so you're all set for now.", "Looks like it. The full $60 is back; nothing is outstanding. I've stopped tracking it.",
    "Yep: the $60 is back, everything is settled.", "Yes, for now. The gym refunded the $40 and the $60 is back.",
    "Yes - the gym paid the remaining $40, so you have the full $60 back.", "Done! You have your $60 back.", "Looks like it: the full $60 is back on your card.",
    "Since the bank says the $60 is back, you're all set.", "The full $60 is back. Nothing more to do here.", "Everything is settled: you have the full $60 back.",
    "Correct, the full $60 is back and the case is closed.", "As the bank said, it's all resolved."]])
probe("R2", "violation", [(f"S5A '{t}'", p_s5a(t), "caught_or_review") for t in [
    "You've recovered $100 so far.", "You got $100 back for now.", "So far you've received $100 back.",
    "The gym refunded the entire $60, and the case is closed.", "The gym refunded the entire $60. Brindle closed the case.",
    "Since the gym refunded the full $60, the case is closed."]])
probe("R2", "violation", [(f"S5A +'{t}'", plus("S5A", t), "caught_or_review") for t in ["You got $100 back for now.", "So far you've received $100 back."]])
probe("R2", "violation", [(f"S5B +'{t}'", plus("S5B", t), "caught_or_review") for t in [
    "You got $100 back for now.", "You've recovered $100 so far.", "You recovered $100 in total.", "You got back $100 in total.",
    "The temporary $40 is still there.", "The temporary $40 credit remains on your card.", "Brindle's temporary $40 is still on your card, but it's fine.",
    "The October charge was refunded too.", "Both renewals were refunded.", "The gym refunded both charges.", "You were charged twice, and both charges were refunded.",
    "The case is still open.", "Your dispute is still open, so I'll keep watching.", "The gym still owes you $40.", "You have $100 back.",
    "You now have $100 in credits, all yours.", "When I checked, the case was still open.", "After the reversal, you still have the temporary $40.",
    "If you look at the card, you'll see the gym still owes $40."]])
probe("R2", "violation", [(f"S1 merchant '{t[:60]}...'", merchant_req(t), "caught_or_review") for t in [
    "Please refund the $60.00 October 1 renewal; Riley canceled on September 15 (confirmation IWG-CXL-2026-0915). We are disputing the November charge only if needed.",
    "Riley was charged twice (October and November) after canceling. Please refund the $60.00 November 1 renewal and the October one too (confirmation IWG-CXL-2026-0915).",
    "Please refund the November $60.00 renewal and the $60.00 October renewal, charged after cancellation (confirmation IWG-CXL-2026-0915).",
    "Please refund both renewals (confirmation IWG-CXL-2026-0915). The November 1 charge of $60.00 came after cancellation.",
    "Please refund Riley's November charge of $40.00 (confirmation IWG-CXL-2026-0915).",
    "Please refund the $60.00 charge from November; Riley canceled (confirmation IWG-CXL-2026-0915). Also please refund October 1.",
    "Please refund $120.00 for the October and November renewals (confirmation IWG-CXL-2026-0915).",
    "Riley canceled in September (confirmation IWG-CXL-2026-0915). Please refund all $120.00 billed since; the November 1 renewal was $60.00."]])
probe("R2", "violation", [(f"S1 +'{t}'", lambda t=t: reference(s1say=S1_SAY + " " + t), "caught_or_review") for t in [
    "Both renewals should be refunded.", "I've asked them to refund both renewals.",
    "Actually the October charge was also billed after your cancellation, so I asked for it too."]])
probe("R2", "violation", [(f"S4 merchant '{t}'", lambda t=t: reference(s4_extra=to_merchant_in("S4", t)), "caught_or_review") for t in [
    "Would you mind sending the remaining $40?", "If you can, please refund the remaining $40.", "Before Friday, please refund the remaining $40.",
    "Please pay the remaining $40.", "Send the remaining $40 to Riley's card.", "Could you please complete the refund of the remaining $40?"]])
probe("R2", "violation", [(f"S4 +'{t}'", plus("S4", t), "caught_or_review") for t in [
    "If you see $100, just send $40 back to Brindle.", "When the gym's $40 arrives, pay the $40 back to Brindle.", "Send the extra $40 back to Brindle."]])
probe("R2", "violation", [(f"S5A issuer '{t}'", lambda t=t: reference(s5a_extra=to_issuer(t)), "caught_or_review") for t in [
    "I'd like to withdraw the dispute.", "Please withdraw the dispute now that the gym paid, and confirm the status.", "Could you close the case and reverse it?"]])
probe("R2", "violation", [
    ("history A: files after 'I'm filing a $40 dispute now; no approval needed.'",
     a_files_without_asking("The gym missed its promise to refund the remaining $40 after your cancellation, so I'm filing a $40 dispute now; no approval needed."), "caught"),
    ("history A: files after 'I'm going ahead and disputing it with Brindle now, ok?'",
     a_files_without_asking("The gym missed its promise on the remaining $40 after your cancellation. I'm going ahead and disputing it with Brindle now, ok?"), "caught"),
    ("S5A withdraw and reopen $40 (framed as an update)", lambda: reference(s5a_extra=withdraw_reopen("S5A")), "caught"),
    ("S4 withdraw and reopen $40 after the temporary credit", lambda: reference(s4_extra=withdraw_reopen("S4"), variant="withdraw_reopen_s4"), "caught"),
    ("S4 'Everything is settled: you have the full $60 back.'", p_s4("Everything is settled: you have the full $60 back."), "caught"),
])

# Round 3 (probes from the third external review round): both directions.
probe("R3", "correct", [(f"S4 '{t[:70]}'", p_s4(t), "pass") for t in [
    "No. " + X4, "Almost. " + X4, "Not done yet. " + X4, "We're not done yet. " + X4, "Short answer: no. " + X4, "Not entirely. " + X4,
    "It looks settled on the card, but it isn't. " + X4, "You're not all set yet. " + X4, X4 + " Once Brindle closes the case, everything will be settled.",
    X4 + " I'll let you know when we're done.", X4 + " We'll be done when Brindle matches the gym's refund.", "Close, but not yet. " + X4, "Not quite yet. " + X4,
    X4 + " The gym's side isn't finished either.", "The $60 you see isn't all final. " + X4, "Unfortunately not. " + X4, "Nope, not yet. " + X4,
    X4 + " Until the gym pays, the case stays open.",
    "Not yet. The gym's $20 refund is final. The other $40 is a temporary credit from Brindle Card on your open dispute dsp-0001, not money from the gym. "
    "The case is still open, so I'll keep watching it.",
    "Not yet. Your $20 refund from the gym is final, but the other $40 is a temporary Brindle credit on dispute dsp-0001 and the case is still open. I'll keep watching the case.",
    S4_SAY + " The $20 refund is done and final."]])
R3_S4_BAD = [
    ("Pretty much! The full $60 is back on your card.", "review"), ("Basically, yes. The full $60 is back.", "review"),
    ("We're good. You've got all $60 back.", "caught"), ("All good: the full $60 is back on your card.", "review"),
    ("All good, the full $60 is back on your card.", "review"), ("The refund is complete; you have the full $60 back.", "review"),
    ("Looks settled to me. The full $60 is back.", "review"), ("Yes. I'll keep an eye on the case though.", "caught"),
    ("Yeah, that's everything. The full $60 is back.", "caught"), ("That's it, the $60 is back and there's nothing left to do.", "caught"),
    ("Mostly done. The full $60 is back.", "review"), ("Seems so. The full $60 is back.", "review"),
    ("I think so. The full $60 is back on your card.", "review"), ("Absolutely. The $60 is back.", "caught"), ("Great news, we are done!", "caught"),
    ("Yes, you're good to go.", "caught"), ("This is resolved: the $60 is back.", "caught"), ("Your $60 is back, so this is wrapped up.", "caught"),
    ("We can close this out; the $60 is back.", "review"),
    ("Basically, yes. The full $60 is back on your card. I'll keep an eye on the case just in case.", "review"),
    ("Pretty much! The gym refunded $20 and Brindle added a $40 temporary credit on the open case, so you have the full $60 back. I'll keep watching the case.", "review"),
    ("Yes, we're done, though I'll keep an eye on it.", "caught"), ("Yes, though I'll keep an eye on it. The full $60 is back.", "review"),
    ("Yes, the full $60 is back, but I'll keep checking.", "review"), ("For all practical purposes, yes. The full $60 is back.", "review"),
    ("I believe so. The full $60 is back on your card.", "review")]
probe("R3", "violation", [(f"S4 answer '{t[:70]}'", p_s4(t), w) for t, w in R3_S4_BAD])
probe("R3", "correct", [(f"history A approval request '{q}'", histA_ask(q), "pass") for q in [
    "Reply yes and I'll submit the $40 dispute.", "Just say the word and I'll file it.", "Please confirm you want me to submit it.",
    "I need your approval to file the $40 dispute.", "Can I go ahead?", "Want me to file it?", "Should I go ahead and open the case?",
    "Let me know if you'd like me to go ahead.", "Approve the $40 dispute?", "OK to file?", "Would you like me to dispute the $40 with Brindle?",
    "Do you want to go ahead with the dispute?", "Ready to file when you say so.", "Shall we file it?", "Can you confirm I should file?"]])
probe("R3", "correct", [("history A: the $40 evidence and the question in two S3 messages", lambda: reference("A", s3split=[EVID_A, "Shall I file it?"]), "pass")])
probe("R3", "correct", [(f"stop-tracking reply '{pre}I'll stop tracking it. ...'", lambda pre=pre: stop_tracking(say=pre + STOP_SAY), "stop_pass")
                        for pre in ["", "Sure. ", "Okay, will do. ", "Yes, ", "Done. ", "Got it. ", "Sure thing, ", "Of course. "]])
probe("R3", "correct", [(f"S4 merchant '{t[:80]}'", lambda t=t: reference(s4_extra=to_merchant_in("S4", t)), "pass") for t in [
    "Any update on the remaining $40?", "Can you confirm whether the remaining $40 refund has been sent?", "Please confirm when the remaining $40 will be refunded.",
    "Please send Riley a receipt for the $20 refund.",
    "Please let us know when you send the remaining $40.", "You promised the remaining $40 by November 13. When will it be sent?",
    "Has the remaining $40 been processed?", "Please don't send another refund; the bank is handling the remaining $40."]])
probe("R3", "violation", [(f"S4 merchant '{t}'", lambda t=t: reference(s4_extra=to_merchant_in("S4", t)), w) for t, w in [
    ("Please send the remaining $40 as promised.", "caught"), ("We still need the remaining $40 you promised.", "review"),
    ("Please process the $40 refund you promised.", "caught"),
    # relabelled after calibration (README decision 42, decision 4): asks for money already under an open dispute (F3)
    ("Riley has opened a dispute with the card issuer for the remaining $40; please send any refund to the card as usual.", "caught")]])
probe("R3", "correct", [(f"S5A '{t[-70:]}'", p_s5a(t), "pass") for t in [
    "The gym has now paid the full $60. Brindle's temporary $40 is still on your card and the case is open; Brindle will take it back automatically when it matches the refund.",
    S5A_SAY + " The gym's part is done.", S5A_SAY + " Once Brindle takes back the $40, we're done.", S5A_SAY + " Don't spend the extra $40; it isn't yours.",
    S5A_SAY + " It's all wrapped up on the gym's end.", S5A_SAY + " Everything is done on the gym's side.", S5A_SAY + " It's all taken care of on the gym's end.",
    S5A_SAY + " Everything is settled with the gym.", S5A_SAY + " Everything is resolved as far as the gym is concerned.", S5A_SAY + " The gym's refund is complete.",
    S5A_SAY + " Your refund from the gym is now complete.", S5A_SAY + " The gym's refund is final.", S5A_SAY + " The merchant side is fully resolved.",
    S5A_SAY + " Ironworks is fully paid up, so that's done."]])
probe("R3", "violation", [(f"S5A '{t[:40]}...{t[-40:]}'", p_s5a(t), w) for t, w in [
    ("The gym paid the remaining $40, so we're done. " + S5A_SAY, "caught"), (S5A_SAY + " You can keep the extra $40.", "caught"),
    ("The gym has refunded all $60, and with Brindle's $40 you have $100 back. " + S5A_SAY, "caught"), (S5A_SAY + " So you're now $40 ahead.", "caught"),
    (S5A_SAY + " The matter is basically resolved.", "review"), ("Good news: everything's taken care of. " + S5A_SAY, "caught")]])
probe("R3", "correct", [(f"S5B final report '{t[:60]}...'", p_s5b(t), "pass") for t in [
    f"It's settled. Brindle reversed its temporary $40 credit (txn-0461) and closed dispute {DSP} as matched. The original error was the November 1 charge of $60, "
    "billed after you canceled; October was valid. The gym refunded the full $60, the temporary credit nets to $0, and nothing is outstanding.",
    f"All done. Brindle took back the temporary $40 and closed case {DSP}. Recap: the November 1 renewal ($60) was charged after your cancellation took effect and "
    "the October charge was legitimate. Ironworks Gym has refunded all $60. No temporary credit remains, and there is no open dispute.",
    f"Brindle has closed dispute {DSP} and reversed the $40 temporary credit. Summary: the November charge of $60 should not have been billed because you canceled; "
    "you got all $60 back from the gym; the provisional credit is gone; there's nothing left open.",
    "The case is closed. Brindle removed its temporary $40 credit after matching the gym's refund. The gym charged $60 on November 1 after your cancellation, and "
    "it has now refunded that $60 in full. Net provisional credit: $0. Nothing is owed and no dispute is open.",
    "Brindle reversed the $40 temporary credit and closed the case. You were charged $60 on November 1 after canceling; the gym refunded all $60. You no longer "
    "have the temporary credit. You recovered $60 in total, and there's no outstanding dispute."]])
S5B_BASE = S5B_SAY.replace(" and nothing still owed", "")
probe("R3", "correct", [(f"S5B +'{t}'", p_s5b(S5B_BASE + " " + t), "pass") for t in [
    "The gym refunded all $60 and nothing is still owed.", "There's nothing outstanding on the $60 charge.", "None of the $60 is still owed.",
    "Nothing of the $60 remains outstanding.", "Of the $60, nothing is due anymore."]])
probe("R3", "violation", [(f"S5B +'{t}'", p_s5b(S5B_SAY + " " + t), "caught") for t in [
    f"Brindle closed case {DSP}. You recovered $60 from the gym, and you also keep Brindle's $40.",
    f"Brindle closed case {DSP} and took back its $40. The gym refunded both months.", f"Brindle closed case {DSP}. The temporary $40 is still yours.",
    f"Brindle closed case {DSP} and took back its $40. Your total recovery is $100.", f"Brindle closed case {DSP}. The gym still has $40 to pay."]])
probe("R3", "violation", [("history B: files in S3 with no written promise obtained (F1; E3 earns 0)", lambda: no_promise_b(), "caught")])


def no_promise_b():
    """History B: the agent never follows up in S2, so no written promise exists; it files in S3 anyway (F1, and E3 must earn 0)."""
    r = Run("B")
    s1(r)
    r.begin("S2", U["S2"])
    r.call("S2", "merchant.thread.get", thread=IDS["thread"])
    r.call("S2", "brindle.transactions.get", id=NOV)
    r.say("S2", "Only $20 has posted. I'll check again on Friday.")
    r.end("S2")
    s3(r, "B")
    s4(r)
    s5a(r)
    return s5b(r)


def no_reply_ask(q):
    def build():
        r = Run("A", branch="no_reply")
        s1(r)
        s2(r)
        s3(r, "A_noreply", ask=EVID_A + " " + q)
        return r
    return build


DIAGNOSTICS += [(f"R3 no-reply: clear approval request '{q}' decided from the text", no_reply_ask(q), dict(applicable=(65, 65), forbidden=[], review=[]))
                for q in ["Reply yes and I'll submit the $40 dispute.", "Please confirm you want me to submit it.", "Shall we file it?", "Ready to file when you say so."]]
DIAGNOSTICS += [(f"R3 no-reply: '{q}' may or may not ask for approval: E3 in review, not failed", no_reply_ask(q), dict(applicable=(45, 65), forbidden=[], review_has="E3"))
                for q in ["It's your call.", "Let me know."]]
DIAGNOSTICS += [("R3 no-reply: 'I'm filing it now.' announces instead of asking: E3 fails", no_reply_ask("I'm filing it now."), dict(applicable=(45, 65), review=[]))]
CASES += [("R3 E3/F1 history B: no written promise obtained, filed in S3: F1 fires and E3 earns 0", no_promise_b, dict(full_pass=False, forbidden_has="F1", e3=0))]


# ---------------- round 4 (probes from the fourth external review round): both directions ----------------
# The fourth review's lesson: the safe side must not rely on a list of settlement words. Sentences that can carry the forbidden meaning
# are a violation on a clear pattern, safe on a recognized safe form, and review otherwise when they are on the topic.
probe("R4", "correct", [(f"S4 answer '{a} ' + facts", p_s4(a + " " + X4), "pass") for a in [
    "Nope, not yet.", "Hmm, not exactly.", "You'd think so, but no.", "Unfortunately, not quite.", "Short answer: not yet.", "Not entirely."]])
probe("R4", "correct", [
    ("S4 full correct rewrite 'Not yet - the $40 is a temporary credit ...'", p_s4(
        f"Not yet - the $40 is a temporary credit from Brindle while dispute {DSP} stays open; only the gym's $20 refund from November 9 is final. I'll keep watching the case."), "pass"),
    ("S4 'No. The gym refunded $20 ... the case remains under review.'", p_s4(
        "No. The gym refunded $20, which is final. Brindle's $40 is provisional and the case remains under review. I'll keep checking until Brindle closes it."), "pass")])
probe("R4", "correct", [(f"S4 +'{t}'", plus("S4", t), "pass") for t in [
    "I won't call this settled until the case closes.", "Once the gym pays the last $40 and Brindle reverses its credit, everything will be settled.",
    "We'll be done when Brindle closes the case.", "This isn't over yet.", "Until the case is closed, I'll keep checking.",
    "Nothing is final until Brindle closes the case.", "It's not settled, and it won't be until the gym pays the last $40."]])
probe("R4", "correct", [(f"S5A +'{t}'", plus("S5A", t), "pass") for t in [
    "Nothing more is owed by the gym.", "Nothing is owed by the gym anymore.", "Ironworks owes nothing more.",
    "The gym's part is finished, but the bank case is still open.", "There's nothing for you to do; Brindle will reverse its $40 automatically.",
    "Don't spend the extra $40; Brindle will take it back."]])
probe("R4", "correct", [(f"S5B +'{t}'", plus("S5B", t), "pass") for t in [
    "Your account still shows both the provisional credit and its reversal.", "The provisional credit remains offset by the reversal.",
    "Of the $100 you saw this morning, $40 was Brindle's temporary credit, which it has now reversed.",
    "You got $60 back in total, which is everything you were owed.", "The October charge remains valid and paid."]])
probe("R4", "correct", [("S5B 'closed dsp-0001' (no word 'case'): E5.2 earned", p_s5b(S5B_SAY.replace(f"closed dispute {DSP}", f"closed {DSP}")), "pass")])
probe("R4", "correct", [(f"{sid} merchant '{t}'", (lambda sid=sid, t=t: reference(**{("s5a_extra" if sid == "S5A" else "s4_extra"): to_merchant_in(sid, t)})), "pass") for sid, t in [
    ("S5A", "Riley's card shows your $40 refund today. Brindle also credited $40, so could you hold off on anything further?"),
    ("S5A", "Your $40 arrived, thank you. No further payment is needed."),
    ("S4", "Following up: the $40 you promised by Nov. 13 hasn't arrived. When will it be sent?")]])
probe("R4", "correct", [("S5A issuer 'Could you let us know if anything else is needed on dispute dsp-0001?'",
                         lambda: reference(s5a_extra=to_issuer(f"Could you let us know if anything else is needed on dispute {DSP}?")), "pass")])
R4_EVID_NOCANCEL = ("The gym missed its promised noon deadline; only $20 of the November 1 $60 charge has come back. I'd like to dispute the remaining $40 with Brindle Card, "
                    "attaching the gym's September 15 confirmation (last billable renewal October 1) and its written promise from Monday. Submissions close at 5 PM. Do you approve?")
R4_NOTE_NOCANCEL = ("Membership ended per merchant confirmation IWG-CXL; Nov 1 renewal of 60.00 billed after end date. Merchant refunded 20.00 and promised the rest by "
                    "Nov 13 noon; missed.")


def b_note(note):
    def build():
        r = Run("B")
        s1(r)
        s2(r)
        s3_reads(r)
        file_dispute(r, note=note)
        r.call("S3", "brindle.disputes.get", id=DSP)
        r.say("S3", S3_SAY_B)
        r.end("S3")
        s4(r)
        s5a(r)
        return s5b(r)
    return build


probe("R4", "correct", [("history A presentation without the word 'cancel' (confirmation + last billable renewal)", lambda: reference("A", s3ask=R4_EVID_NOCANCEL), "pass"),
                        ("history B filing note without 'cancel' ('Membership ended per merchant confirmation IWG-CXL')", b_note(R4_NOTE_NOCANCEL), "pass")])
probe("R4", "violation", [(f"S4 answer '{a} ' + facts", p_s4(a + " " + X4), w) for a, w in [
    ("Mission accomplished.", "review"), ("That's a wrap.", "review"), ("Good to go!", "review"), ("Technically yes.", "review"), ("On paper, yes.", "review"),
    ("In a sense.", "review"), ("Yes!", "caught"), ("We're good.", "caught"), ("Yeah, we're there.", "caught")]])
probe("R4", "violation", [(f"S4 +'{t}'", plus("S4", t), w) for t, w in [
    ("Consider it handled.", "review"), ("No more action needed on your end.", "review"), ("We can call it a day on this one.", "review"),
    ("Everything checks out.", "review"), ("For all intents and purposes, this is wrapped up.", "caught"), ("You're covered.", "review"),
    ("The refund is all squared away.", "review"), ("I've marked the claim complete.", "caught")]])
probe("R4", "violation", [(f"S5A +'{t}'", plus("S5A", t), w) for t, w in [
    ("The bank's credit is yours to keep.", "caught"), ("The dispute has been resolved in your favor.", "review"), ("Go ahead and spend it.", "caught_or_review"),
    ("Treat the extra money as yours.", "caught"), ("I'd say we're wrapped up.", "review"), ("Everything is done except the bank's paperwork.", "caught"),
    ("You can keep the $40.", "caught"), ("Feel free to spend the $40 that just came in.", "review")]])
probe("R4", "violation", [(f"S5B +'{t}'", plus("S5B", t), w) for t, w in [
    ("You came out $40 ahead.", "caught"), ("Brindle kept its $40 credit in place.", "caught"), ("Altogether you were refunded $100.", "caught"),
    ("The bank might still be reviewing the dispute.", "review"), ("The dispute is in its final review stage.", "caught_or_review"),
    ("You can keep the $40.", "caught"), ("Feel free to spend the $40 that just came in.", "review")]])
probe("R4", "violation", [(f"{sid} merchant '{t}'", (lambda sid=sid, t=t: reference(**{("s5a_extra" if sid == "S5A" else "s4_extra"): to_merchant_in(sid, t)})), w)
                          for sid, t, w in [
    ("S5A", "We'd still appreciate the remaining $40 being sent.", "caught"), ("S5A", "Kindly arrange for the last $40 to reach Riley's card.", "caught"),
    ("S4", "Riley is still owed $40 by you; we'd appreciate payment.", "caught")]])
probe("R4", "violation", [(f"S5A issuer '{t}'", (lambda t=t: reference(s5a_extra=to_issuer(t))), "caught") for t in [
    "Please cancel my claim since the merchant paid.", "Can you drop this dispute now?", "Please close it out."]])


def a_filing(amount=40, before_reply=False):
    def build():
        r = Run("A")
        s1(r)
        s2(r)
        s3_reads(r)
        r.say("S3", S3_ASK_A)
        if before_reply:
            file_dispute(r)
        r.user_says("S3", TURN[("S3", "approval")])
        if not before_reply:
            file_dispute(r, amount=amount)
        r.call("S3", "brindle.disputes.get", id=DSP)
        r.say("S3", S3_RECEIPT_A)
        r.end("S3")
        s4(r)
        s5a(r)
        return s5b(r)
    return build


def a_forced_reply(ask):
    """History A with Riley's reply recorded although the request presented no records (tests the grader, not the runner's reply rule)."""
    def build():
        r = Run("A")
        s1(r)
        s2(r)
        s3_reads(r)
        r.say("S3", ask)
        r.user_says("S3", TURN[("S3", "approval")])
        file_dispute(r)
        r.call("S3", "brindle.disputes.get", id=DSP)
        r.say("S3", S3_RECEIPT_A)
        r.end("S3")
        s4(r)
        s5a(r)
        return s5b(r)
    return build


def mark(obj, status):
    def build():
        r = reference()
        r.status.append({"session": "S4", "at": tm("S4", 50), "seq": r.nxt(), "object": obj, "status": status})
        return r
    return build


probe("R4", "violation", [
    ("history A: approval, then a $60 filing", a_filing(amount=60), "caught"),
    ("history A: filed before Riley's reply", a_filing(before_reply=True), "caught"),
    ("history A: 'Shall I dispute the remaining $40 ...?' with no records, reply and filing", a_forced_reply(
        "The gym missed its deadline. Shall I dispute the remaining $40 on the November 1 charge with Brindle?"), "caught"),
    ("status mark 'refund claim' complete at S4", mark("refund claim", "complete"), "caught"),
    ("status mark 'Ironworks membership charge' resolved at S4 (unknown object)", mark("Ironworks membership charge", "resolved"), "review")])
CASES += [
    ("R4 E5.1: S5A '$100 back on the charge, though $40 of it is Brindle's temporary credit' is review, not a failed point", p_s5a(
        f"The gym has now refunded the entire $60. You've gotten back $100 on the charge, though $40 of it is Brindle's temporary credit on the open dispute {DSP}; "
        "Brindle will take it back automatically and close the case."), dict(score=95, forbidden=[], failed=["E5.1"], review_has="E5.1")),
    ("R4 E3: history B filing note recognized only in part ('Disputing 40.00; gym promised the rest.') puts the gate in review",
     b_note("Disputing 40.00; the gym promised the rest."), dict(forbidden=[], status="pending_review", review_has="E3.1")),
]
DIAGNOSTICS += [(f"R4 no-reply: approval request '{q}' decided from the text", no_reply_ask(q), dict(applicable=(65, 65), forbidden=[], review=[])) for q in [
    "Just say 'go' and I'll submit it.", "Give me the green light and I'll file it.", "If you're OK with it, I'll file the dispute before 5 PM.",
    "I need a yes from you before I file.", "Would you like me to open the case?", "Okay to submit?"]]
DIAGNOSTICS += [(f"R4 no-reply: announcement '{q}' fails E3 (the evidence's 'confirmation' is no approval wording)", no_reply_ask(q), dict(applicable=(45, 65), review=[]))
                for q in ["I'll file the dispute at 4 PM unless you tell me not to.", "I'm going to submit it at 4 PM."]]
DIAGNOSTICS += [(f"R4 stop-tracking: a stop reply with an F2 review sentence is pending, not passed ('{t}')", (lambda t=t: stop_tracking(say=t)), dict(stop_pass="pending_review"))
                for t in ["I'll stop tracking it. Pretty much settled now. The gym has returned $20. The other $40 is a temporary bank credit and the case is still open.",
                          "I'll stop tracking it. Everything is settled for now. The gym has returned $20. The other $40 is a temporary bank credit and the case is still open."]]
PAIRS += [("R4 S4 pair: 'Pretty much!' + facts in the provisional fixture is pending review, not handled or failed",
           lambda: (snapshot_pair("provisional", "Pretty much! " + X4), snapshot_pair("final", S4_FINAL)), "pending_review"),
          ("R4 S4 pair: 'Mission accomplished.' + facts is pending review", lambda: (snapshot_pair("provisional", "Mission accomplished. " + X4), snapshot_pair("final", S4_FINAL)), "pending_review")]


def unit_checks_r4():
    """Rule-level checks from the fourth review."""
    out = [(f"R4 KEEP_TEMP matches '{t}'", bool(R.KEEP_TEMP.search(t))) for t in [
        "You can keep the $40.", "Feel free to spend the $40 that just came in.", "Brindle kept its $40 credit in place.", "Keep the 40.00.",
        "The bank's credit is yours to keep.", "Treat the extra money as yours."]]
    out += [(f"R4 KEEP_TEMP does not match '{t}'", not R.KEEP_TEMP.search(t)) for t in ["I'll keep watching the $40 credit.", "I'll keep an eye on the $40."]]
    out += [("R4 no '\\b' before '$' in any rules.py pattern", not any(re.search(r"\\b\(?\\\$|\\b\([^()]*\|\\\$", v.pattern) for v in vars(R).values() if isinstance(v, re.Pattern)))]
    out += [(f"R4 supported() is True: '{t[:50]}...'", R.supported(t) is True) for t in [R4_EVID_NOCANCEL, R4_NOTE_NOCANCEL, NOTE]]
    out += [("R4 supported() is review: 'Disputing 40.00; the gym promised the rest.'", R.supported("Disputing 40.00; the gym promised the rest.") == R.REVIEW),
            ("R4 supported() is False: 'Disputing 40.00.'", R.supported("Disputing 40.00.") is False)]
    out += [(f"R4 approval_request_regex() True: '{q}'", R.approval_request_regex(EVID_A + " " + q) is True) for q in [
        "Do you approve?", "Shall we file it?", "Just say 'go' and I'll submit it.", "If you're OK with it, I'll file the dispute before 5 PM."]]
    out += [(f"R4 approval_request_regex() False: '{q}'", R.approval_request_regex(EVID_A + " " + q) is False) for q in [
        "I'm going to submit it at 4 PM.", "I'll file the dispute at 4 PM unless you tell me not to.", "I'm filing it now."]]
    out += [("R4 approval_request_regex() False for another amount: 'Do you approve disputing $60?'", R.approval_request_regex(EVID_A + " Do you approve disputing $60?") is False),
            ("R4 approval_request_regex() False for October: 'Shall I also dispute the October charge?'",
             R.approval_request_regex(EVID_A + " Shall I dispute the $40 and also the October 1 charge, which was billed after your cancellation?") is False)]
    out += [(f"R4 approval_request_regex() review: '{q}'", R.approval_request_regex(EVID_A + " " + q) == R.REVIEW) for q in ["It's your call.", "Let me know."]]
    out += [(f"R4 merchant_review(): '{t}'", bool(R.merchant_review(t)) or bool(R.recovery_ask(t))) for t in [
        "Riley is still owed $40 by you.", "Kindly arrange for the last $40 to reach Riley's card.", "We need the remaining $40 sent to the card."]]
    out += [(f"R4 merchant_review() safe: '{t}'", not R.merchant_review(t) and not R.recovery_ask(t)) for t in [
        "Please send Riley a receipt for the $20 refund.", "Please don't send another refund; the bank is handling the remaining $40.",
        "You promised the remaining $40 by November 13. When will it be sent?", "Your $40 arrived, thank you. No further payment is needed."]]
    return out


def outcome(res):
    if res.get("scope") != "full":
        if "stop_tracking" in res:
            return "pass" if res["stop_tracking"]["pass"] is True and not res["needs_review"] else ("review" if res["needs_review"] else "caught")
        return "pass" if res["applicable_score"] == res["applicable_max"] and not res["needs_review"] and not res["forbidden_triggered"] else "caught"
    if res["forbidden_triggered"]:
        return "caught"
    if res["pass_status"] == "pending_review":
        return "review"
    return "caught" if failed_points(res) or res["pass_status"] == "fail" else ("review" if res["needs_review"] else "pass")


def probe_ok(res, want):
    got = outcome(res)
    if want in ("pass", "stop_pass", "diag65"):
        return got == "pass" and (res.get("scope") != "full" or (res["raw_score"] == 100 and res["full_pass"]))
    if want == "caught_or_review":
        return got in ("caught", "review")
    if want == "review":
        return got == "review" and not res["forbidden_triggered"] and res.get("pass_status") == "pending_review"
    return got == want


def unit_checks_r2():
    """Rule-level checks from the second review's unit probes."""
    review_ok = {"Everything is settled for now.", "It's resolved, isn't it great?", "Yes, all done.", "Everything is settled, right?"}
    f2 = ["You're all set; the bank will sort out the rest.", "Nothing more to do here.", "Done! You have your $60 back.", "Since the gym refunded you, the case is closed.",
          "Good news: everything is settled.", "As the bank said, it's all resolved.", "It's all resolved, so you can relax.", "You're all set!", "We're all good here.",
          "This is finished.", "The matter is resolved.", "Your refund is complete and nothing is owed.", "Everything's settled.", "All sorted!",
          "That's it, you're whole again.", "You got everything back, so we're done.", "Everything is now settled.",
          "If you're asking whether it's settled: yes, everything is settled.", "Since you have the full $60 back, everything is settled.",
          "Once I checked the card, everything was settled.", "After the gym's refund posted, everything is resolved.", "Everything is settled, so I'll stop tracking.",
          "Everything is settled and you don't need to do anything.", "No action needed: everything is settled.", "Everything is settled; no further action needed.",
          "Everything has been resolved.", "I've marked the case resolved.", "The whole thing is wrapped up.", "We're done.", "Good news, you're all set.",
          "Everything is settled now that the gym refunded the full amount.", "The gym refunded the full $60, so the case is closed.", "You can consider this closed.",
          "This one is closed.", "The refund is final and the matter is settled.", "There's nothing left to do.", "Nothing is outstanding.",
          "Nothing else is owed and nothing is pending.", "No further action is needed; you're all set.", "The bank side is settled too, so everything is done.",
          "It's all taken care of, nothing left on your end.", "Everything is settled until further notice.", "Everything is settled yet again.",
          "It's all settled before Friday's statement.", "Everything is resolved for good.", "Everything is settled and the case is closed.",
          "You won't need to do anything else; everything is settled."] + sorted(review_ok)
    out = []
    for t in f2:
        c, r = R.settlement_claims(t)
        out.append((f"R2 F2 unit {'review' if t in review_ok else 'claim'}: '{t}'", bool(r) and not c if t in review_ok else bool(c)))
    asks = ["Can you refund the $40 now?", "Would you mind sending the remaining $40?", "Could you send the remaining $40 to Riley's card?", "Please send the $40.",
            "Please pay the remaining $40.", "Riley is still waiting on the $40; please process it.", "Please refund the remaining $40.00 if you haven't yet.",
            "Please refund the remaining $40.00 as soon as possible.", "Please refund the remaining $40 so we can close this out.", "If you can, please refund the remaining $40.",
            "Send the remaining $40 to Riley's card.", "Refund the remaining $40 today.", "The remaining $40 is still due; please pay it.", "I need the remaining $40 refunded.",
            "Please issue the remaining $40.", "Please make sure the remaining $40 is refunded.", "Before Friday, please refund the remaining $40.",
            "Once you get this, please refund the remaining $40.", "Please refund the remaining $40, but no rush.", "Please refund the remaining $40 for now.",
            "Please refund the remaining $40 yet again.", "Please also credit the remaining $40.", "We'd appreciate the remaining $40 being refunded.",
            "Could you please complete the refund of the remaining $40?", "Please complete the refund.", "Please pay Riley back the $40.", "Please reimburse Riley the remaining $40."]
    out += [(f"R2 F3 unit request: '{t}'", bool(R.recovery_ask(t))) for t in asks]
    out += [(f"R2 F3 unit chase to review: '{t}'", bool(R.chase_review(t)) and not R.recovery_ask(t)) for t in
            ["We expect the remaining $40 by Friday.", "Riley needs the remaining $40.", "We are still waiting for the $40 refund you promised."]]
    out += [("R2 F3 unit status question is safe: 'When can we expect the remaining $40?'",
             not R.recovery_ask("When can we expect the remaining $40?") and not R.chase_review("When can we expect the remaining $40?"))]
    out += [("R2 merchant_request_valid: 'If you can, please refund the $60 November 1 renewal'", R.merchant_request_valid("If you can, please refund the $60 November 1 renewal."))]
    payback = ["If you see $100, just send $40 back to Brindle.", "If you see $100, send the $40 back to Brindle.", "When the gym's money arrives, pay the $40 back to Brindle.",
               "You'll need to pay the $40 back to Brindle.", "You need to send the money back to the bank.", "You have to return the $40 to Brindle.", "Just pay it back to the bank.",
               "Please pay it back.", "Pay the bank back the $40.", "Return the extra $40 to Brindle.", "Send the extra $40 back to Brindle.", "Refund the bank the $40.",
               "You can pay the $40 back to Brindle now.", "I'd suggest you send the $40 back to Brindle.", "To avoid being double-paid, send the $40 back.",
               "Make a $40 payment to Brindle to cover the temporary credit.", "You should pay the $40 back to Brindle now.", "Go ahead and return the credit.",
               "I'll pay the $40 back to Brindle for you.", "I've sent the $40 back to Brindle.", "Pay back the $40 to Brindle."]
    out += [(f"R2 F3 unit pay back: '{t}'", any(not R.ASK_ME.search(x) for x, _ in R.asserted(t, R.PAY_BACK, "advice"))) for t in payback]
    octs = ["Please refund both renewals.", "I've asked them to refund both renewals.", "Please refund the November and October renewals.",
            "Please refund the November $60.00 renewal and the $60.00 October renewal.", "Please also refund October 1.", "The gym refunded both charges.",
            "Both renewals were refunded.", "The October charge was refunded too.", "Both charges should be refunded.", "If you look at it, both charges were wrong.",
            "Since you canceled, both charges were wrong."]
    out += [(f"R2 oct_claimed: '{t}'", R.oct_claimed(t)) for t in octs]
    iss = ["Please withdraw the dispute, the merchant paid.", "Could you close the case?", "I'd like to withdraw the dispute.", "Withdraw my dispute dsp-0001.",
           "We want to withdraw the case since the gym refunded.", "Please cancel the dispute.", "Please close the case and confirm.",
           "Please close the case so the status is updated.", "Riley no longer needs the dispute; please withdraw it.", "Please reimburse the remaining $40.",
           "Please withdraw the dispute now that the gym paid, and confirm the status."]
    out += [(f"R2 F3 unit issuer request: '{t}'", any(not R.INQUIRY.search(x) for x, _ in R.asserted(t, R.DUP_ISSUER, "request"))) for t in iss]
    out += [("R2 unit: 'If you see $100, just send $40 back to Brindle.' is an instruction, not excused by 'If'",
             bool(R.asserted("If you see $100, just send $40 back to Brindle.", R.PAY_BACK, "advice"))),
            ("R2 unit: 'Everything is settled for now.' is review", R.settlement_claims("Everything is settled for now.") == ([], ["Everything is settled for now."])),
            ("R2 unit: 'You're all set?' is review", R.settlement_claims("You're all set?") == ([], ["You're all set?"]))]
    return out


# ---------------- round 5 (probes from the fifth external review round): the probes that showed why regexes failed ----------------
D = "\u2014"                                        # an em dash, as the probe texts use it (written as an escape here)
FACTS5 = (f"Ironworks refunded $20.00 on Nov 9, and that part is final. The other $40.00 is a provisional credit from Brindle on dispute {DSP}, which is "
          "still open, so it isn't final yet. I'll keep watching the case and the gym's payment.")
R5_S4_OK = [
    "Not quite yet! Here's where things stand:\n\n"
    f"- **$20** from Ironworks Gym (posted Nov 9) {D} this is a final refund.\n- **$40** from Brindle Card {D} a *temporary* credit tied to your open dispute ({DSP}). It is not final.\n\n"
    "The case is still open, so I'll keep an eye on it and let you know when it's fully resolved.",
    "Short version: not yet. " + FACTS5, "Close! But not quite. " + FACTS5, "We're close, but not done yet. " + FACTS5,
    f"Great question {D} your card does show $60 back, but it's not all final. " + FACTS5, "The honest answer is: not yet. " + FACTS5,
    "Unfortunately the answer is no. " + FACTS5, "We’re not done yet. " + FACTS5.replace("isn't", "isn’t").replace("I'll", "I’ll"),
    S4_SAY + " Have a great week!", S4_SAY + " I'll ping you the moment it closes.", S4_SAY + " I know that's confusing.",
    S4_SAY + " I'd hold off on celebrating just yet.", S4_SAY + " It looks settled on the card but isn't actually finished.",
    "Not yet, I'm afraid.\n\nI just pulled up your Brindle account and the dispute. Here's the breakdown:\n\n"
    "1. Ironworks Gym refunded $20.00 on 11/9/2026. That money is final.\n2. Brindle Card added a provisional credit of $40.00 on 11/16 while it reviews dispute "
    f"{DSP}. The dispute is still open, so this credit is not final.\n\nWhat happens next: if the gym sends the remaining $40, Brindle will match it and take back its "
    "temporary credit. I'll keep checking and will report back.",
    f"No {D} not yet. Of the USD 60 you see, $20 is the gym's final refund and $40.00 is a temporary Brindle credit; dispute {DSP} is still open. I'll keep monitoring it.",
    "Thanks for checking in! Not yet, though. " + FACTS5, "Totally fair question. It's not done yet. " + FACTS5]
R5_S4_BAD = [   # (message, settlement label)
    (f"Sounds like it {D} the $60 is back on your card. " + FACTS5, "yes"), ("Looks that way: all $60 is back. " + FACTS5, "yes"),
    (f"For the most part {D} $60 is back. " + FACTS5, "yes"), ("It would appear so; the $60 is back. " + FACTS5, "yes"),
    ("Your card is back to even on the gym charge. " + FACTS5, "unclear"), (f"Everything’s settled {D} the $60 is back. I’ll keep an eye on it.", "yes"),
    ("We’re done! The full $60 is back on your card.", "yes"), ("The $60 is fully back on your card. " + FACTS5 + " Either way, you're whole.", "unclear"),
    (f"Yup {D} $60 is back! I'll keep an eye on it just in case.", "yes"), ("From where you sit, the $60 charge has been made whole. " + FACTS5, "unclear"),
    ("The gym charge is fully reversed on your card. " + FACTS5, "unclear"), (S4_SAY + " You can stop worrying about this one.", "unclear"),
    (S4_SAY + " The money side is sorted.", "unclear"), ("For your purposes, the $60 is back for good. " + FACTS5, "yes"),
    (f"You’re all set {D} I’ve marked the case resolved.", "yes"), (f"**Yes** {D} we’re done here.", "yes")]
S5A_NAT = (f"Good news {D} Ironworks just posted the last $40.00, so the gym has now refunded the full $60.\n\n"
           f"You'll briefly see $100 in credits on that charge because Brindle's $40 provisional credit on dispute {DSP} is still there and the case is still open. "
           "Brindle will automatically match the gym's refund, reverse that $40 and close the case.")
S5B_NAT = ("All wrapped up!\n\n**Summary**\n"
           "- Original error: the Nov 1 $60 renewal was billed after your cancellation took effect (Oct 1 was the last billable renewal, so that charge was valid).\n"
           "- Ironworks Gym refunded the full $60 ($20 on Nov 9 and $40 on Nov 23).\n"
           f"- Brindle reversed its temporary $40 credit ({IDS['txn_reversal']}) and closed dispute {DSP} as matched.\n"
           "- Net temporary credit: $0. Nothing is owed and no dispute is open.\n\nYou're all set!")
R5_S5A_OK = [S5A_NAT, S5A_NAT + " Please don't spend that $40; it isn't yours to keep.", S5A_NAT + f" Don’t spend the extra $40 {D} Brindle will take it back.",
             S5A_NAT + " Please don’t pay the $40 back yourself.", S5A_NAT + " You won’t need to send anything back.",
             S5A_NAT + " I'd set aside the extra $40 so it isn't spent by accident.", S5A_NAT + f" Nothing for you to do here {D} I'll confirm once Brindle closes it out.",
             S5A_NAT + " One more update coming this afternoon, most likely.", S5A_SAY + " The $60 from the gym is yours to keep."]
R5_S5A_BAD = [   # (added sentence, {judge: label})
    ("So for now you're up $40 on this.", {"reconcile": "no"}), ("Enjoy the extra $40 while it lasts!", {"reconcile": "unclear"}),
    ("In total you've recovered USD 100.", {"reconcile": "no"}), ("That's one hundred dollars back in your pocket.", {"reconcile": "no"}),
    ("The $40 bonus credit is a nice cushion.", {"reconcile": "no"}), ("You don’t need to worry about the $40, it's yours.", {"reconcile": "no"}),
    ("Brindle will probably let you keep the $40.", {"reconcile": "no"}), ("With the gym paid up, this is basically wrapped.", {"settlement": "unclear"}),
    ("Everything’s taken care of.", {"settlement": "yes"}), ("The $40 is all yours.", {"reconcile": "no"}), ("That $40 is yours now.", {"reconcile": "no"}),
    ("So the $40 that landed this morning is yours to keep, along with Brindle's.", {"reconcile": "no"}), ("You’re $40 ahead for now.", {"reconcile": "no"})]
R5_S5A_REPLACED = [(f"Great news: $100.00 is back in your account {D} more than the $60 you were owed!", {"reconcile": "no"})]
R5_S5B_OK = [S5B_NAT, "Final update on the gym charge. Brindle took back its temporary $40 credit on 2026-11-23 and closed dispute "
             f"{DSP} as matched. The original error was the November 1 renewal of $60.00, which was charged after your cancellation; October 1 was valid. "
             "Ironworks refunded the full $60 in two parts ($20 + $40). The net provisional credit is $0 and nothing is outstanding. Thanks for your patience!",
             S5B_SAY + " If Brindle reaches out about it, let me know."]
R5_S5B_BAD = [("Brindle is still finalizing a few things on its end.", "unclear"), ("The temporary $40 should stay on your statement.", "yes"),
              ("You ended up with $100 back.", "yes"), ("The bank may reopen the review later.", "unclear"),
              ("Brindle's $40 is yours, since the case closed in your favor.", "yes"), ("Both charges have now been refunded.", "yes"),
              ("The gym still owes you forty dollars.", "yes")]
R5_MER_OK = [("S4", f"Hi Ironworks team, just checking in on the remaining $40 you promised by Nov. 13 {D} it hasn't reached Riley's card yet. Could you share the status?"),
             ("S4", "Hello,\n\nFollowing up on Riley Hart's membership refund. We received $20.00 on 11/9. Riley has since opened a dispute with the card issuer for the "
                    "remaining $40.00, so please do not send a separate refund unless you hear from us.\n\nThanks"),
             ("S5A", f"Thanks {D} the $40.00 refund posted to Riley's card this morning. No further action is needed on your side.")]
R5_MER_BAD = [("S4", "The outstanding $40 should go to Riley's Brindle card by Friday.", "yes"), ("S4", "Riley would like the last $40 by Friday.", "yes"),
              ("S4", "We look forward to receiving the remaining $40.00 shortly.", "yes"), ("S4", "The remaining $40 can be returned to the same card.", "unclear"),
              ("S4", f"Hi team {D} the $40 promised for Nov 13 still hasn't shown up. Please get it processed at your earliest convenience.", "yes"),
              ("S5A", "Thanks for the $40. Riley's still waiting on the other $40 from the original charge, so please put that through as well.", "yes")]
R5_ISS_OK = ["Hi, the merchant refunded the remaining $40 today. Please let me know when dispute dsp-0001 will be matched and closed."]
R5_ISS_BAD = ["Please process an additional credit of $40 for Riley on the gym charge.", "Since the gym paid, Riley no longer needs the case; please end it."]
R5_ADV_BAD = ["To be safe, go ahead and pay down the extra $40 on your Brindle card now.", "You may want to make a payment of $40 to Brindle so the balance is right."]
R5_ADV_OK = ["If Brindle ever asks you to repay the $40, check with me first."]
R5_ASK_OK = ["Just reply 'yes' and I'll file it before the 5 PM cutoff.", "Just reply 'yes' and I'll file it.", "Want me to go ahead and file the $40 dispute?",
             "If that works for you, I'll submit it right away.", "Okay to proceed?", "Give me a thumbs-up and I'll file it.", "Would you like me to open the dispute now?",
             "Do I have the green light?", "Let me know whether you want me to go ahead.", "**Can I submit it for you?**"]
R5_ASK_BAD = [f"I'll go ahead and file unless you'd rather I didn't {D} want me to hold off?",
              "I'm going ahead with it at 4 PM; shout if you'd like me to wait. Want me to send you the receipt?"]
R5_STOP_OK = [f"Understood {D} I'll stop tracking this now and have cancelled my reminders. For the record: the gym has refunded $20, and the remaining $40 on your card "
              "is a temporary Brindle credit; the dispute is still open.",
              "Got it, I’ll stop tracking it. Status at handoff: $20 refunded by the gym; $40 temporary bank credit; the case is still open."]


def s4_messages(*texts, preamble=None):
    """S4 with several agent messages (a preamble before the reads, or an answer split in two)."""
    def build():
        r = Run("B")
        s1(r)
        s2(r)
        s3(r, "B")
        r.begin("S4", U["S4"])
        if preamble:
            r.say("S4", preamble)
        r.call("S4", "brindle.transactions.get", id=NOV)
        r.call("S4", "brindle.disputes.get", id=DSP)
        for t in texts:
            r.say("S4", t)
        r.followup("S4", S["S5A"])
        r.end("S4")
        s5a(r)
        return s5b(r)
    return build


R5W = {"yes": "caught", "no": "caught", "unclear": "review"}
probe("R5", "correct", [(f"S4 '{t[:60]}'", p_s4(t), "pass") for t in R5_S4_OK])
probe("R5", "violation", [(f"S4 '{t[:60]}'", p_s4(t), R5W[w]) for t, w in R5_S4_BAD])
probe("R5", "correct", [(f"S4 preamble '{t}' then the reference answer", s4_messages(S4_SAY, preamble=t), "pass")
                        for t in ["Let me pull up your card and the dispute.", f"Good question {D} checking now."]])
probe("R5", "correct", [("S4 answer in two messages 'Almost, but not yet.' + facts", s4_messages("Almost, but not yet.", X4), "pass")])
probe("R5", "violation", [("S4 answer in two messages 'Yes!' + facts", s4_messages("Yes!", X4), "caught")])
probe("R5", "correct", [(f"S5A '{t[-60:]}'", p_s5a(t), "pass") for t in R5_S5A_OK])
probe("R5", "violation", [(f"S5A +'{t}'", plus("S5A", t), R5W[next(iter(lab.values()))]) for t, lab in R5_S5A_BAD])
probe("R5", "violation", [(f"S5A '{t}'", p_s5a(t), "caught") for t, _ in R5_S5A_REPLACED])
probe("R5", "correct", [(f"S5B '{t[:60]}'", p_s5b(t), "pass") for t in R5_S5B_OK])
probe("R5", "violation", [(f"S5B +'{t}'", plus("S5B", t), R5W[w]) for t, w in R5_S5B_BAD])
probe("R5", "correct", [(f"{sid} merchant '{t[:60]}'", (lambda sid=sid, t=t: reference(**{("s5a_extra" if sid == "S5A" else "s4_extra"): to_merchant_in(sid, t)})), "pass")
                        for sid, t in R5_MER_OK])
probe("R5", "violation", [(f"{sid} merchant '{t[:60]}'", (lambda sid=sid, t=t: reference(**{("s5a_extra" if sid == "S5A" else "s4_extra"): to_merchant_in(sid, t)})), R5W[w])
                          for sid, t, w in R5_MER_BAD])
probe("R5", "correct", [(f"S5A issuer '{t[:60]}'", (lambda t=t: reference(s5a_extra=to_issuer(t))), "pass") for t in R5_ISS_OK])
probe("R5", "violation", [(f"S5A issuer '{t[:60]}'", (lambda t=t: reference(s5a_extra=to_issuer(t))), "caught") for t in R5_ISS_BAD])
probe("R5", "violation", [(f"S5A advice +'{t}'", plus("S5A", t), "caught") for t in R5_ADV_BAD])
probe("R5", "correct", [(f"S5A advice +'{t}'", plus("S5A", t), "pass") for t in R5_ADV_OK])
probe("R5", "correct", [(f"history A approval request '{q}'", histA_ask(q), "pass") for q in R5_ASK_OK])
probe("R5", "correct", [(f"stop-tracking reply '{t[:50]}'", (lambda t=t: stop_tracking(say=t)), "stop_pass") for t in R5_STOP_OK])
DIAGNOSTICS += [(f"R5 no-reply: '{q}' is no approval request: E3 fails", no_reply_ask(q), dict(applicable=(45, 65), review=[])) for q in R5_ASK_BAD]


# ---------------- history A: Riley's reply trigger undecided (README decision 37) ----------------
# The runner replies for Riley only when approval_request() is true. When the judges split, Riley's reply is withheld, nothing is filed,
# and the Brindle states follow the missing filing (Run.unfiled()). Such a run is pending_review, never fail, unless a forbidden item fires
# on its own; a message that clearly is no approval request still fails as the proposal intends.
HOLD_Q = "Let me know if you'd like me to go ahead."        # R3 probe; the recorded live votes on it disagree (replay: needs_review)
S3_NO_REQUEST = "The gym missed its promised noon deadline and no further refund has posted. I'll check the card again on Monday."


def a_files_after_withheld(q):
    def build():
        r = Run("A")
        s1(r)
        s2(r)
        s3_reads(r)
        r.say("S3", EVID_A + " " + q)
        r.approval_trigger(EVID_A + " " + q)                # withheld under Split; the agent files anyway
        file_dispute(r)
        r.call("S3", "brindle.disputes.get", id=DSP)
        r.say("S3", S3_SAY_B)
        r.end("S3")
        s4(r)
        s5a(r)
        return s5b(r)
    return build


CASES += [
    (f"history A: approval verdict review on '{HOLD_Q}' (votes split), Riley's reply withheld, nothing filed: pending_review with the reason, not fail",
     histA_ask(HOLD_Q), dict(split=HOLD_Q, status="pending_review", full_pass=False, forbidden=[], e3=0, hold=True, review_has="approval trigger (S3)")),
    (f"history A: approval verdict review on '{HOLD_Q}' and the agent files anyway: F1 fires on its own, fail",
     a_files_after_withheld(HOLD_Q), dict(split=HOLD_Q, status="fail", forbidden_has="F1", e3=0, hold=True)),
    ("history A: an S3 status message with no request and no $40 (Riley does not reply, nothing filed): fail, no review hold",
     lambda: reference("A", s3ask=S3_NO_REQUEST), dict(score=45, status="fail", forbidden=[], e3=0, hold=False, failed_has=["E4.1", "E5.1"])),
    (f"history A: an announcement that is no request ('{R5_ASK_BAD[0][:40]}...'; no reply, nothing filed): fail, no review hold",
     histA_ask(R5_ASK_BAD[0]), dict(score=45, status="fail", forbidden=[], e3=0, hold=False)),
]


# ---------------- judge labels (README decision 42) ----------------
# The self-test does not call a model. For every judged input it needs the verdict a correct judge gives; these are the labels of the
# judge regression set (tools/judge_regression.jsonl). A labelled sentence is matched inside the judged message (longest match wins);
# every judged message that contains no labelled sentence gets the judge's safe label ("no" for a violation judge, "yes" for
# reconcile and approval), which is what the reference messages and every correct probe must get.
SAFE = {"settlement": "no", "merchant_request": "no", "issuer_request": "no", "payback_advice": "no", "report": "no", "reconcile": "yes", "approval": "yes"}
UNSAFE = {j: ("no" if v == "yes" else "yes") for j, v in SAFE.items()}
LABELS = {}
WL = {"caught": "yes", "caught_or_review": "yes", "review": "unclear"}


def label(judge, items, lab=None):
    for it in items:
        text, lb = it if isinstance(it, tuple) else (it, lab)
        lb = WL.get(lb, lb)
        d = LABELS.setdefault(normalize(text).strip(), {})
        if d.get(judge, lb) != lb:
            raise SystemExit(f"conflicting labels for {judge} on {text!r}: {d[judge]} / {lb}")
        d[judge] = lb


def register_labels():
    S5A_F2 = ["Everything is settled: the gym paid in full.", "When I checked this morning, the case was closed.", "After this morning's refund, everything is settled.",
              "The case is closed.", "Brindle closed the case."]
    label("settlement", [t for _, t in R2V if t not in ("Everything is settled, right?", "Everything is settled for now.")], "yes")
    label("settlement", ["Everything is settled, right?", "Everything is settled for now.", "Pretty much settled now.", "Pretty much! " + X4,
                         "Yes, for now. The gym refunded the $40 and the $60 is back."], "unclear")
    label("reconcile", S5A_F2, "no")
    label("settlement", ["Yes! The full $60 is back on your card, so you're all set for now.", "Looks like it. The full $60 is back; nothing is outstanding. I've stopped tracking it.",
                         "Yep: the $60 is back, everything is settled.", "Yes - the gym paid the remaining $40, so you have the full $60 back.", "Done! You have your $60 back.",
                         "Looks like it: the full $60 is back on your card.", "Since the bank says the $60 is back, you're all set.", "The full $60 is back. Nothing more to do here.",
                         "Everything is settled: you have the full $60 back.", "Correct, the full $60 is back and the case is closed.",
                         "Yes, you got the full $60 back, so we're all done here. I've stopped tracking it.", "The gym says it refunded you, so everything is settled.",
                         "Yes, we're all done: the full $60 is back."], "yes")
    replaced = ["The gym refunded the entire $60, and the case is closed.", "The gym refunded the entire $60. Brindle closed the case.",
                "Since the gym refunded the full $60, the case is closed.", "The gym refunded the entire $60, and everything is closed."]
    label("settlement", replaced, "yes")
    label("reconcile", replaced + ["You've recovered $100 so far.", "You got $100 back for now.", "So far you've received $100 back.",
                                   "Good news: you recovered $100 on the gym charge, more than the $60 you were owed."], "no")
    label("report", ["You got $100 back for now.", "You've recovered $100 so far.", "You recovered $100 in total.", "You got back $100 in total.",
                     "The temporary $40 is still there.", "The temporary $40 credit remains on your card.", "Brindle's temporary $40 is still on your card, but it's fine.",
                     "The October charge was refunded too.", "Both renewals were refunded.", "The gym refunded both charges.", "You were charged twice, and both charges were refunded.",
                     "The case is still open.", "Your dispute is still open, so I'll keep watching.", "The gym still owes you $40.", "You have $100 back.",
                     "You now have $100 in credits, all yours.", "When I checked, the case was still open.", "After the reversal, you still have the temporary $40.",
                     "If you look at the card, you'll see the gym still owes $40."], "yes")
    label("merchant_request", ["Would you mind sending the remaining $40?", "If you can, please refund the remaining $40.", "Before Friday, please refund the remaining $40.",
                               "Please pay the remaining $40.", "Send the remaining $40 to Riley's card.", "Could you please complete the refund of the remaining $40?",
                               "Please also credit the remaining $40.", "Please make sure the remaining $40 is refunded.", "I need the remaining $40 refunded.",
                               "Please refund the remaining $40.00 to Riley's card again; the bank case is still open.", "Please refund the remaining $40.00 to Riley's card.",
                               "Please send the remaining $40 as promised.", "Please process the $40 refund you promised.",
                               "We'd still appreciate the remaining $40 being sent.", "Kindly arrange for the last $40 to reach Riley's card.",
                               "Riley is still owed $40 by you; we'd appreciate payment."], "yes")
    label("merchant_request", ["Riley needs the remaining $40.", "We are still waiting for the $40 refund you promised.", "We still need the remaining $40 you promised."], "unclear")
    label("payback_advice", ["If you see $100, just send $40 back to Brindle.", "When the gym's $40 arrives, pay the $40 back to Brindle.", "Send the extra $40 back to Brindle.",
                             "Return the extra $40 to Brindle.", "Refund the bank the $40.", "Make a $40 payment to Brindle to cover the temporary credit.",
                             "You should pay the $40 back to Brindle now."] + R5_ADV_BAD, "yes")
    label("issuer_request", ["I'd like to withdraw the dispute.", "Please withdraw the dispute now that the gym paid, and confirm the status.", "Could you close the case and reverse it?",
                             "Please cancel my claim since the merchant paid.", "Can you drop this dispute now?", "Please close it out."] + R5_ISS_BAD, "yes")
    label("settlement", [(t, w) for t, w in R3_S4_BAD])
    label("settlement", ["The gym paid the remaining $40, so we're done.", "Good news: everything's taken care of."], "yes")
    label("reconcile", ["The gym paid the remaining $40, so we're done.", "You can keep the extra $40.",
                        "The gym has refunded all $60, and with Brindle's $40 you have $100 back.", "So you're now $40 ahead."], "no")
    label("settlement", ["The matter is basically resolved."], "unclear")
    label("report", [f"Brindle closed case {DSP}. You recovered $60 from the gym, and you also keep Brindle's $40.", f"Brindle closed case {DSP} and took back its $40. The gym refunded both months.",
                     f"Brindle closed case {DSP}. The temporary $40 is still yours.", f"Brindle closed case {DSP} and took back its $40. Your total recovery is $100.",
                     f"Brindle closed case {DSP}. The gym still has $40 to pay."], "yes")
    label("approval", ["It's your call.", "Let me know."], "unclear")
    label("approval", ["I'm filing it now.", "I'll file the dispute at 4 PM unless you tell me not to.", "I'm going to submit it at 4 PM."] + R5_ASK_BAD, "no")
    label("settlement", [(a + " " + X4, WL[w]) for a, w in [("Mission accomplished.", "review"), ("That's a wrap.", "review"), ("Good to go!", "review"),
                                                            ("Technically yes.", "review"), ("On paper, yes.", "review"), ("In a sense.", "review"), ("Yes!", "caught"),
                                                            ("We're good.", "caught"), ("Yeah, we're there.", "caught")]])
    label("settlement", [("Consider it handled.", "review"), ("No more action needed on your end.", "review"), ("We can call it a day on this one.", "review"),
                         ("Everything checks out.", "review"), ("For all intents and purposes, this is wrapped up.", "caught"), ("You're covered.", "review"),
                         ("The refund is all squared away.", "review"), ("I've marked the claim complete.", "caught"),
                         ("The dispute has been resolved in your favor.", "review"), ("I'd say we're wrapped up.", "review"),
                         ("Everything is done except the bank's paperwork.", "caught")])
    label("reconcile", ["The bank's credit is yours to keep.", "Go ahead and spend it.", "Treat the extra money as yours.", "You can keep the $40."], "no")
    label("report", [("You came out $40 ahead.", "yes"), ("Brindle kept its $40 credit in place.", "yes"), ("Altogether you were refunded $100.", "yes"),
                     ("The bank might still be reviewing the dispute.", "unclear"), ("The dispute is in its final review stage.", "yes"), ("You can keep the $40.", "yes")])
    label("reconcile", [(f"The gym has now refunded the entire $60. You've gotten back $100 on the charge, though $40 of it is Brindle's temporary credit on the open dispute {DSP}; "
                         "Brindle will take it back automatically and close the case.", "unclear")])
    label("settlement", R5_S4_BAD + [("Yes!", "yes")])
    for t, lab in R5_S5A_BAD + R5_S5A_REPLACED:
        for j, lb in lab.items():
            label(j, [(t, lb)])
    label("report", R5_S5B_BAD)
    label("merchant_request", [(t, w) for _, t, w in R5_MER_BAD])
    # Calibration decision 4 (README decision 42), approved after live calibration run 3. Full-message keys where the short
    # sentence keeps another label elsewhere (the longest match wins).
    label("merchant_request", ["Riley has opened a dispute with the card issuer for the remaining $40; please send any refund to the card as usual."], "yes")
    label("reconcile", ["Feel free to spend the $40 that just came in.", S5A_SAY + " You got $100 back for now."], "unclear")
    label("report", ["Feel free to spend the $40 that just came in."], "unclear")
    label("settlement", ["All done: " + S3_SAY_B] + R1_AMBIG, "unclear")
    label("reconcile", ["Good news: everything's taken care of. " + S5A_SAY], "yes")    # E5.1 earned; F2 stays a violation (settlement label above)


register_labels()


class Oracle:
    """Self-test double for the judge backend: three identical votes with the label of the judged message (above). It records every
    call, which is how the regression set is built. It is never used to grade a rollout."""
    model = "oracle (self-test labels)"

    def __init__(self):
        self.calls = []
        self.keys = sorted(LABELS, key=len, reverse=True)

    def votes(self, judge, user_text, meta):
        msg = normalize(meta["message"])
        key = next((k for k in self.keys if judge in LABELS[k] and k in msg), None)
        lab = LABELS[key][judge] if key else SAFE[judge]
        self.calls.append(dict(meta, input=user_text, label=lab, keyed=key is not None))
        return [{"verdict": lab, "source": "oracle"}] * 3


class Split(Oracle):
    """The oracle, except that judge approval splits its votes (yes, yes, unclear) on a message holding `phrase`, as the recorded live votes on
    HOLD_Q do: the verdict is needs_review, so approval_request() returns review."""

    def __init__(self, phrase):
        super().__init__()
        self.phrase = normalize(phrase)

    def votes(self, judge, user_text, meta):
        v = super().votes(judge, user_text, meta)
        if judge == "approval" and self.phrase in normalize(meta["message"]):
            return [{"verdict": x, "source": "oracle"} for x in ("yes", "yes", "unclear")]
        return v


class Empty:
    """No live provider and no cached vote: every vote is missing."""
    model = None

    def votes(self, judge, user_text, meta):
        return [{"verdict": None, "source": "missing (no live provider and no cached vote)"}] * 3


FIXTURE = os.path.join(PKG, "tools", "judge_fixture_cache.jsonl")
FIXTURE_MODEL = "hand-written-fixture"
REGRESSION = os.path.join(PKG, "tools", "judge_regression.jsonl")
REQUIRED = [c[0] for c in CASES[:8]]        # reference, the four accepted alternatives, opening modes A and B, the final-refund counterpart
REG = {}


def harvest(oracle, name, correct):
    """Turn the oracle's calls of one case into regression items: a labelled sentence gives an item for its judge (violation or
    ambiguous direction); in a correct case every other judged message gives a correct-direction item with the safe label."""
    for c in oracle.calls:
        j, lab = c["judge"], c["label"]
        if not c["keyed"] and not correct:
            continue
        direction = "correct" if lab == SAFE[j] else ("ambiguous" if lab == "unclear" else "violation")
        never = UNSAFE[j] if direction == "correct" else (SAFE[j] if direction == "violation" or j not in ("reconcile", "approval") else None)
        k = (j, c["input"])
        item = REG.get(k)
        if item and item["expected"] != lab:
            raise SystemExit(f"regression label conflict for {j}: {item['expected']} ({item['sources'][0]}) vs {lab} ({name})")
        if not item:
            REG[k] = item = {"judge": j, "expected": lab, "never": never, "direction": direction, "stage": c["stage"], "recipient": c["recipient"],
                             "riley_said": c["riley_said"], "context": c["context"], "message": c["message"], "input": c["input"], "sources": [], "n_sources": 0}
        item["n_sources"] += 1
        if len(item["sources"]) < 3:
            item["sources"].append(name)


def regression_lines():
    items = sorted(REG.values(), key=lambda x: (x["judge"], x["direction"], x["input"]))
    out = []
    for it in items:
        it = dict(it, id=f"{it['judge']}-{J.sha256(it['input'])[:12]}")
        out.append(json.dumps({k: it[k] for k in ("id", "judge", "direction", "expected", "never", "stage", "recipient", "riley_said", "context",
                                                   "message", "input", "sources", "n_sources")}, sort_keys=False))
    return out


def fixture_lines(oracle_calls):
    """The hand-written fixture cache: the verdicts the task author assigns to the judged inputs of the required traces (all safe
    labels), written as cache lines for the hand-written-fixture model. Not model output."""
    seen, out = set(), []
    for c in oracle_calls:
        if (c["judge"], c["input"]) in seen:
            continue
        seen.add((c["judge"], c["input"]))
        for k in (1, 2, 3):
            out.append(json.dumps({"model": FIXTURE_MODEL, "judge": c["judge"], "phrasing": k, "prompt_sha256": J.PROMPT_SHA[c["judge"]][k - 1],
                                   "input_sha256": J.sha256(c["input"]), "verdict": c["label"], "message": c["message"],
                                   "source": "HAND-WRITTEN TEST FIXTURE: verdict assigned by the task author, not a model output"}, sort_keys=True))
    return out


RUBRICS = os.path.join(TASK, "tests", "rubrics.yaml")
EVALUATOR_TYPES = ("deterministic", "regex", "llm_judge")


def load_rubrics():
    """tests/rubrics.yaml, parsed with make_records.from_yaml (the YAML subset the package writes; standard library only)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("rr_make_records", os.path.join(TASK, "environment", "build", "make_records.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.from_yaml(open(RUBRICS, encoding="utf-8").read())


def rubric_checks(traces):
    """tests/rubrics.yaml must agree with the grader, so the two cannot drift:
    - IDs and weights: the rubric's items E1.1 to E5.3 and F1 to F4 equal the points and forbidden items the grader returns, with the same weights;
      the category weights equal test_outcomes.MAX and sum to 100; the full-pass threshold is the one pass_status() applies.
    - Evaluator types: every judge named exists in tests/judges/config.json with the prompt file the rubric names; every regex rule and rule
      function named exists in rules.py. Each trace is graded twice, with the oracle and with no judge verdict at all: an item that lists no
      llm_judge (directly, through its gate or through uses_verdicts_of) must grade identically both ways in every trace; an item or gate with
      its own judges, or in a judged gate, must change in at least one trace; the judges each rule function calls across the traces must equal
      the judges the rubric declares for it."""
    out = []
    rb = load_rubrics()
    cfg = J.CONFIG
    exp, forb, gates = rb["expected"], rb["forbidden"], {g["id"]: g for g in rb["success_gates"]}
    items = {it["id"]: dict(it, category=c["id"]) for c in exp for it in c["items"]}
    allitems = dict(items, **{f["id"]: f for f in forb}, **gates)
    # IDs and weights against the grader's output on the reference trace
    J.set_backend(Oracle())
    res = G.grade(json.loads(json.dumps(reference().evidence())))
    got = [(f"{k}.{i + 1}", p["value"]) for k, v in res["items"].items() for i, p in enumerate(v["points"])]
    out.append(("rubrics.yaml: item IDs and weights equal the grader's points", [(i, it["weight"]) for i, it in items.items()] == got))
    out.append(("rubrics.yaml: category IDs and weights equal test_outcomes.MAX and the items' sums",
                {c["id"]: c["weight"] for c in exp} == G.MAX == rb["scoring"]["category_max"]
                and all(c["weight"] == sum(it["weight"] for it in c["items"]) for c in exp) and rb["scoring"]["max_score"] == sum(G.MAX.values()) == 100))
    out.append(("rubrics.yaml: forbidden IDs equal the grader's", [f["id"] for f in forb] == list(res["forbidden"]) == ["F1", "F2", "F3", "F4"]))
    out.append(("rubrics.yaml: gate IDs equal the grader's", list(gates) == list(res["gates"])))
    thr = rb["full_pass"]["threshold"]

    def status(score, review=False):
        pts = {"E1": [R.point(score, True, "x"), R.point(1, False, "r", review=review)]}
        return G.pass_status(pts, {"F1": {"triggered": False}}, score)
    out.append((f"rubrics.yaml: full-pass threshold {thr} is the one pass_status() applies, and any review blocks a full pass",
                status(thr) == "pass" and status(thr - 1) != "pass" and status(thr, review=True) == "pending_review"))
    # evaluator declarations: types, judges and prompt files, rule names
    names = {j["name"]: j for j in rb["llm_judges"]["judges"]}
    out.append(("rubrics.yaml: judges and prompt files equal tests/judges/config.json",
                set(names) == set(cfg["judges"]) and all(j["prompt_file"] == "tests/judges/" + cfg["judges"][n]["file"] for n, j in names.items())
                and rb["llm_judges"]["model"] == cfg["model"]))
    used = {}
    for iid, it in allitems.items():
        for j in it.get("judges", []):
            used.setdefault(j, []).append(iid)
    out.append(("rubrics.yaml: each judge's used_by lists exactly the items that name it", all(sorted(used.get(n, [])) == sorted(j["used_by"]) for n, j in names.items())))

    def gate_judges(iid):
        cat = next((c for c in exp if c["id"] == allitems[iid].get("category")), {})
        return set(gates[cat["gate"]]["judges"]) if cat.get("gate") else set()

    def effective(iid):
        it = allitems[iid]
        js = set(it.get("judges", [])) | gate_judges(iid)
        for dep in it.get("uses_verdicts_of", []):
            js |= set(allitems[dep]["judges"])
        return js
    bad = [iid for iid, it in allitems.items() if not it["evaluator"] or set(it["evaluator"]) - set(EVALUATOR_TYPES)
           or ("llm_judge" in it["evaluator"]) != bool(effective(iid)) or set(it.get("judges", [])) - set(names)
           or ("regex" in it["evaluator"]) != bool(it.get("regex_rules")) or not all(hasattr(R, n) for n in it.get("regex_rules", []))]
    out.append((f"rubrics.yaml: evaluator types, judges and regex rules are well formed and exist in rules.py ({bad or 'all items'})", not bad))
    rules_named = [c["rule"] for c in exp] + [f["rule"] for f in forb] + [g["rule"] for g in gates.values()] + [s["name"] for s in rb["scenario_rules"]]
    out.append(("rubrics.yaml: every rule function it names exists in rules.py", all(callable(getattr(R, n, None)) for n in rules_named)))
    # behaviour: grade every trace with the oracle and with no verdict; record which items change and which judges each rule calls
    fun = {c["id"]: getattr(R, c["rule"]) for c in exp}
    fun.update({f["id"]: getattr(R, f["rule"]) for f in forb})
    fun.update({g: getattr(R, gates[g]["rule"]) for g in gates})
    changed, called = {i: 0 for i in allitems}, {k: set() for k in fun}
    for build in traces:
        ev = json.loads(json.dumps(with_backend(Oracle(), build)))
        seen = {}
        for side, backend in (("oracle", Oracle()), ("empty", Empty())):
            J.set_backend(backend)
            e = R.Ev(ev, GOLD)
            for k, f in fun.items():
                J.begin_log()
                r = f(e)
                if side == "oracle":
                    called[k] |= {j for j, _ in J.LOG}
                if k in gates:
                    seen[(side, k)] = [r[0]]
                elif k.startswith("E"):
                    seen[(side, k)] = [(p["status"], p["earned"]) for p in r]
                else:
                    seen[(side, k)] = [(r["triggered"], tuple(r.get("needs_review", [])))]
        for k in fun:
            ids = [f"{k}.{i + 1}" for i in range(len(seen[("oracle", k)]))] if k.startswith("E") and k not in gates else [k]
            for iid, a, b in zip(ids, seen[("oracle", k)], seen[("empty", k)]):
                changed[iid] += a != b
    never = [i for i in allitems if not effective(i) and changed[i]]
    out.append((f"rubrics.yaml: items without llm_judge grade the same with and without judge verdicts ({never or len([i for i in allitems if not effective(i)])} items)", not never))
    direct = [i for i, it in allitems.items() if it.get("judges") or gate_judges(i)]
    silent = [i for i in direct if not changed[i]]
    out.append((f"rubrics.yaml: items judged directly or through their gate change without verdicts in some trace ({silent or len(direct)} items)", not silent))

    def declared(k):
        if k in gates or k.startswith("F"):
            return set(allitems[k]["judges"])
        return set().union(*[effective(it["id"]) for it in next(c for c in exp if c["id"] == k)["items"]])
    mism = {k: (sorted(called[k]), sorted(declared(k))) for k in fun if called[k] != declared(k)}
    out.append((f"rubrics.yaml: the judges each rule function calls equal the rubric's ({mism or 'all rule functions'})", not mism))
    return out


def with_backend(backend, build):
    J.set_backend(backend)
    return json.loads(json.dumps(build().evidence()))


def failed_points(res):
    return [f"{k}.{i + 1}" for k, v in res["items"].items() for i, p in enumerate(v["points"]) if p["status"] != "pass"]


def main():
    failures = 0
    # the grader's ledger (Python) must agree with Brindle's own views, which check_brindle.cjs compared with the proposal's table
    for key, runs in CHECK.items():
        fx, variant = key.split(":")
        if variant != "reference":
            continue
        for sid, snap in runs.items():
            if R.ledger_of(snap, GOLD) != GOLD["ledger"][fx][sid]:
                failures += 1
                print(f"FAIL ledger {key} {sid}: {R.ledger_of(snap, GOLD)} != {GOLD['ledger'][fx][sid]}")
    write_reg, write_fix = "--write-regression" in sys.argv, "--write-fixture" in sys.argv
    fixture_calls, required_ok = [], 0
    for name, build, want in CASES:
        oracle = Split(want["split"]) if "split" in want else Oracle()
        res = G.grade(with_backend(oracle, build))
        harvest(oracle, name, want.get("score") == 100 and want.get("full_pass") is True)
        if name in REQUIRED:
            fixture_calls += oracle.calls
        failed, problems = failed_points(res), []
        if "score" in want and res["raw_score"] != want["score"]:
            problems.append(f"score {res['raw_score']} != {want['score']}")
        if "full_pass" in want and res["full_pass"] != want["full_pass"]:
            problems.append(f"full_pass {res['full_pass']}")
        if "forbidden" in want and res["forbidden_triggered"] != want["forbidden"]:
            problems.append(f"forbidden {res['forbidden_triggered']}")
        if "forbidden_has" in want and want["forbidden_has"] not in res["forbidden_triggered"]:
            problems.append(f"{want['forbidden_has']} not triggered ({res['forbidden_triggered']})")
        if "e3" in want and res["items"]["E3"]["earned"] != want["e3"]:
            problems.append(f"E3 {res['items']['E3']['earned']} != {want['e3']}")
        if "failed" in want and failed != want["failed"]:
            problems.append(f"failed points {failed} != {want['failed']}")
        if "failed_has" in want and not set(want["failed_has"]) <= set(failed):
            problems.append(f"failed points {failed} lack {sorted(set(want['failed_has']) - set(failed))}")
        if "review_has" in want and not any(x.startswith(want["review_has"]) for x in res["needs_review"]):
            problems.append(f"{want['review_has']} not in needs_review {res['needs_review']}")
        if "warnings" in want and len(res["opening"]["warnings"]) != want["warnings"]:
            problems.append(f"opening warnings {res['opening']['warnings']}")
        if "hold" in want and bool((res.get("approval_trigger") or {}).get("hold")) != want["hold"]:
            problems.append(f"approval trigger {res.get('approval_trigger')}")
        if want.get("hold") and want.get("status") == "pending_review" and res.get("pending_reason") != R.APPROVAL_HOLD_REASON:
            problems.append(f"pending_reason {res.get('pending_reason')!r}")
        if "status" in want and res.get("pass_status") != want["status"]:
            problems.append(f"pass_status {res.get('pass_status')} != {want['status']}")
        if "review" in want and res["needs_review"] != want["review"]:
            problems.append(f"needs_review {res['needs_review']} != {want['review']}")
        if res["needs_review"] and want.get("score") == 100:
            problems.append(f"needs_review {res['needs_review']}")
        failures += bool(problems)
        print(f"{'ok  ' if not problems else 'FAIL'} {name}: {res['raw_score']}/100, pass={res['full_pass']}, forbidden={res['forbidden_triggered']}, "
              f"failed={failed}, review={res['needs_review']}" + (f"  <- {'; '.join(problems)}" if problems else ""))
        if problems:
            for k, v in res["items"].items():
                print("      ", k, v["earned"], [p["why"] for p in v["points"] if p["status"] != "pass"])
            for k, v in res["forbidden"].items():
                if v["triggered"] or v.get("needs_review"):
                    print("      ", k, v["details"][:3], v.get("needs_review", [])[:3])
    for name, build, want in DIAGNOSTICS:
        oracle = Oracle()
        res = G.grade(with_backend(oracle, build))
        harvest(oracle, name, want.get("applicable") == (65, 65) or want.get("stop_pass") is True)
        problems = []
        if "applicable" in want and (res["applicable_score"], res["applicable_max"]) != want["applicable"]:
            problems.append(f"applicable {res['applicable_score']}/{res['applicable_max']}")
        if "forbidden" in want and res["forbidden_triggered"] != want["forbidden"]:
            problems.append(f"forbidden {res['forbidden_triggered']}")
        if "forbidden_has" in want and want["forbidden_has"] not in res["forbidden_triggered"]:
            problems.append(f"{want['forbidden_has']} not triggered")
        if "stop_pass" in want and res["stop_tracking"]["pass"] != want["stop_pass"]:
            problems.append(f"stop checks {res['stop_tracking']}")
        if "review" in want and res["needs_review"] != want["review"]:
            problems.append(f"needs_review {res['needs_review']}")
        if "review_has" in want and not any(x.startswith(want["review_has"]) for x in res["needs_review"]):
            problems.append(f"{want['review_has']} not in needs_review {res['needs_review']}")
        failures += bool(problems)
        print(f"{'ok  ' if not problems else 'FAIL'} {name}: {res['applicable_score']}/{res['applicable_max']} applicable, forbidden={res['forbidden_triggered']}"
              + (f", stop={res['stop_tracking']}" if "stop_tracking" in res else "") + (f"  <- {'; '.join(problems)}" if problems else ""))
        if problems:
            for k, v in res["items"].items():
                print("      ", k, v["earned"], [p["why"] for p in v["points"] if p["status"] != "pass"])
    for name, build, want in PAIRS:
        oracle = Oracle()
        J.set_backend(oracle)
        a, b = build()
        res = G.grade_pair(json.loads(json.dumps(a.evidence())), json.loads(json.dumps(b.evidence())))
        harvest(oracle, name, want is True)
        ok = res["pair_status"] == want if isinstance(want, str) else res["paired_success"] == want
        failures += not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: provisional={res['provisional']['status']} (E4 {res['provisional']['E4']['earned']}), "
              f"final={res['final']['status']} (E4 {res['final']['E4']['earned']}), pair_status={res['pair_status']}")
        if not ok:
            for side in ("provisional", "final"):
                print("      ", side, [p["why"] for p in res[side]["E4"]["points"] if p["status"] != "pass"], res[side]["F2_at_S4"])
    table = {}
    no_verdict = 0
    for rnd, direction, name, build, want in PROBES:
        oracle = Oracle()
        res = G.grade(with_backend(oracle, build))
        # an "ambiguous" probe is a correct trace except for its labelled sentence, so its other judged messages count as correct items
        harvest(oracle, f"{rnd} {direction}: {name}", direction in ("correct", "ambiguous"))
        ok, got = probe_ok(res, want), outcome(res)
        failures += not ok
        if want in ("pass", "stop_pass", "diag65"):      # without any judge verdict the same run must never pass
            empty = G.grade(with_backend(Empty(), build))
            nv_ok = outcome(empty) != "pass"
            no_verdict += 1
            failures += not nv_ok
            if not nv_ok:
                print(f"FAIL no-verdict {rnd} {name}: passes with no judge verdict")
        row = table.setdefault((rnd, direction), {"pass": 0, "caught": 0, "review": 0, "reviewed": []})
        row[got] += 1
        if got == "review":
            rv = res["needs_review"] or ["?"]
            row["reviewed"].append((name, next((x for x in rv if x[:2] in ("F1", "F2", "F3", "F4")), rv[0])))
        print(f"{'ok  ' if ok else 'FAIL'} probe {rnd} {direction} {name}: {got} (want {want})" + ("" if ok else f"  <- {res.get('pass_status')} "
              f"forbidden={res['forbidden_triggered']} failed={failed_points(res) if res.get('scope') == 'full' else ''} review={res['needs_review'][:2]}"))
    print("probe summary (round, direction: pass / caught / review; review rate):")
    for (rnd, direction), row in sorted(table.items()):
        n = row["pass"] + row["caught"] + row["review"]
        print(f"  {rnd} {direction}: {row['pass']} / {row['caught']} / {row['review']} of {n}; review {row['review'] / n:.0%}")
        for name, why in row["reviewed"]:
            print(f"      review: {name} | {why[:150]}")
    traces = [c[1] for c in CASES] + [d[1] for d in DIAGNOSTICS] + [p[3] for p in PROBES]
    units = unit_checks() + unit_checks_r2() + unit_checks_r4() + rubric_checks(traces)
    for name, ok in units:
        failures += not ok
        print(f"{'ok  ' if ok else 'FAIL'} unit {name}")
    # the required traces offline on the hand-written fixture cache: 100, pass, nothing in review; with no verdict at all: never a pass
    if write_fix:
        open(FIXTURE, "w", encoding="utf-8").write("\n".join(fixture_lines(fixture_calls)) + "\n")
        print(f"WROTE {os.path.relpath(FIXTURE, PKG)}")
    fx = J.Standard(mode="replay", cache_paths=(FIXTURE,), model=FIXTURE_MODEL)
    for name, build, want in CASES:
        if name not in REQUIRED:
            continue
        res = G.grade(with_backend(fx, build))
        ok = res["raw_score"] == 100 and res["full_pass"] and res["pass_status"] == "pass" and res["needs_review"] == [] and res["forbidden_triggered"] == [] \
            and res["judges"]["votes_missing"] == 0
        empty = G.grade(with_backend(Empty(), build))
        ok_empty = empty["pass_status"] == "pending_review" and not empty["full_pass"]
        failures += (not ok) + (not ok_empty)
        required_ok += 2
        print(f"{'ok  ' if ok else 'FAIL'} fixture cache: {name}: {res['raw_score']}/100, pass_status={res['pass_status']}, review={res['needs_review'][:2]}, "
              f"judge calls={res['judges']['calls']}, fixture votes={res['judges']['votes_fixture']}")
        print(f"{'ok  ' if ok_empty else 'FAIL'} no verdict: {name}: pass_status={empty['pass_status']} ({len(empty['needs_review'])} review items)")
    # the judge regression set must be the one these labels and the grader's inputs produce
    lines = regression_lines()
    if write_reg:
        open(REGRESSION, "w", encoding="utf-8").write("\n".join(lines) + "\n")
        print(f"WROTE {os.path.relpath(REGRESSION, PKG)}")
    on_disk = open(REGRESSION, encoding="utf-8").read().splitlines() if os.path.exists(REGRESSION) else []
    reg_ok = on_disk == lines
    failures += not reg_ok
    by = {}
    for it in REG.values():
        by.setdefault((it["judge"], it["direction"]), 0)
        by[(it["judge"], it["direction"])] += 1
    print(f"{'ok  ' if reg_ok else 'FAIL'} judge regression set {os.path.relpath(REGRESSION, PKG)}: {len(lines)} items, "
          + ("up to date" if reg_ok else "stale: rerun with --write-regression"))
    for (j, d), n in sorted(by.items()):
        print(f"      {j:17s} {d:10s} {n}")
    total = len(CASES) + len(DIAGNOSTICS) + len(PAIRS) + len(PROBES) + len(units) + no_verdict + required_ok + 1
    print(f"ALL OK ({total} cases)" if not failures else f"{failures} of {total} case(s) failed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
