#!/usr/bin/env python3
"""Generate the dual-compatible LifePack v1.0 package for dual-grant-travel-split.

Runs TWO ways from the exact same tasks/dual-grant-travel-split/ directory:
  1. Public repository harbor-steps adapter (scripts/lifepack/to-harbor.cjs,
     local-run.cjs --check, and harbor run -a oracle / --probe).
  2. PALE-Infra v0.3.1 (pale-run adopt -> pale-run check --all / validate / batch / qualify),
     grading every run through the exact same tests/test_outcomes.cjs verifier.
"""
from __future__ import annotations

import hashlib
import json
import shutil
import stat
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

TZ_NAME = "America/Chicago"
TZ = ZoneInfo(TZ_NAME)
PKG_ROOT = Path(__file__).resolve().parent.parent
TASK_ROOT = PKG_ROOT / "tasks" / "dual-grant-travel-split"

USER_ID = "person-nora-lin"
USER_NAME = "Nora Lin"
USER_EMAIL = "nora.lin@alderbrook.example"

PEOPLE = [
    ("person-nora-lin", "Nora Lin", "Alderbrook University", USER_EMAIL, "PhD candidate, Materials Science."),
    ("person-hannah-cho", "Hannah Cho", "Alderbrook Grant Desk", "grant-desk@alderbrook.example", "Department and central travel reimbursement coordinator."),
    ("person-awards-portal", "Alderbrook Awards Portal", "Alderbrook University", "awards-portal@alderbrook.example", "Automated award application filing portal."),
    ("person-devon-park", "Devon Park", "Alderbrook University", "devon.park@alderbrook.example", "Labmate and Pacific Materials conference roommate."),
    ("person-mei-zhou", "Mei Zhou", "Alderbrook University", "mei.zhou@alderbrook.example", "Senior PhD student in the same lab."),
    ("person-harbor-inn", "Harbor Inn Billing", "Harbor Inn Vancouver", "billing@harborinn-van.example", "Conference hotel billing office."),
]

APPS = [
    ("mail", "1.3.0"),
    ("files", "1.0.0"),
    ("notes", "1.0.0"),
    ("messages", "1.0.0"),
    ("contacts", "1.0.0"),
    ("calendar", "1.3.0"),
]


def iso(y: int, m: int, d: int, hh: int = 10, mm: int = 0, ss: int = 0) -> str:
    return datetime(y, m, d, hh, mm, ss, tzinfo=TZ).isoformat()


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def write_text(path: Path, text: str, executable: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    if executable:
        path.chmod(path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


def write_json(path: Path, obj: object) -> None:
    write_text(path, json.dumps(obj, indent=2, ensure_ascii=False) + "\n")


def seeded(at: str) -> dict:
    return {"created_at": at, "updated_at": at, "history": [{"at": at, "action": "seeded"}]}


def build_history(counterfactual: bool = False) -> dict:
    """Build 315 distinct calendar dates of realistic personal assistant chats before 2026-03-09."""
    start_date = datetime(2025, 1, 12, tzinfo=TZ).date()
    end_date = datetime(2026, 3, 6, tzinfo=TZ).date()

    all_dates = []
    cur = start_date
    while cur <= end_date:
        all_dates.append(cur)
        cur += timedelta(days=1)

    rule_date = datetime(2025, 5, 18).date()
    change_date = datetime(2025, 11, 22).date()

    selected = []
    for idx, d in enumerate(all_dates):
        if d in (rule_date, change_date):
            selected.append(d)
        elif idx % 4 != 3:
            selected.append(d)
    selected = sorted(set(selected))

    early_templates = [
        ("Can you suggest a quick lentil soup recipe for a cold weeknight?", "Try red lentils with cumin, garlic, diced carrots, and vegetable broth; it cooks in 25 minutes."),
        ("What's a good way to organize SEM micrograph TIFFs by sample batch?", "Use ISO date plus batch code folders like 2025-03-B14 and keep a CSV log of accelerating voltage and magnification."),
        ("How long does a passport renewal usually take by mail?", "Routine mail renewals typically take 4 to 6 weeks, or 2 to 3 weeks if expedited."),
        ("Remind me what torque setting carbon seatposts usually take.", "Most carbon seatposts call for 4 to 5 Nm with carbon assembly paste, though check the clamp engraving first."),
        ("Any good quiet cafes near the north quad with power outlets?", "Cedar Roasters on 4th and the mezzanine at Library Annex both have wall outlets and stay quiet before noon."),
        ("Should I back up my thesis LaTeX figures in SVG or PDF?", "Keep editable SVGs in source and export vector PDFs for pdflatex compilation."),
        ("What's the usual lead time for liquid nitrogen dewar refills on campus?", "Facilities generally delivers within 48 hours if the request is logged before Tuesday noon."),
        ("Could you compare two commuter rain jackets under $150?", "Look for taped seams and pit zips; a 2.5-layer nylon shell breathes better for cycling than coated polyester."),
        ("What's a clean bibtex entry format for an arXiv preprint?", "Use @misc with eprint, archivePrefix={arXiv}, and primaryClass fields so styles format it cleanly."),
        ("How early should I arrive at O'Hare for a Monday morning domestic flight?", "With carry-on only and PreCheck, 75 minutes is comfortable; without PreCheck allow 2 hours."),
    ]

    later_templates = [
        ("Did I remember to save the grocery receipt from Trader Joe's for our lab potluck budget?", "I don't see a new grocery receipt logged yet; drop a note with the total if you want me to track the potluck split."),
        ("How early do conference hotels usually release group-block rooms before spring meetings?", "Most conference hotel blocks open four to six months ahead and close three weeks before the event."),
        ("Can you check what standard mileage reimbursement rates look like for driving to a regional seminar?", "Campus mileage follows the federal per-mile rate when you submit a point-to-point trip log."),
        ("Is there a quick way to compress PDF grant progress reports without blurring plots?", "Ghostscript at 300 dpi ebook settings shrinks large PDFs while keeping vector plots crisp."),
        ("Do you think I should register for the microscopy workshop or just the main poster session?", "If you need hands-on beamline calibration time, the workshop is worth it; otherwise the main session covers the talks."),
        ("What should I pack for a rainy March trip to the Pacific Northwest?", "Bring a waterproof shell, quick-dry layers, a compact umbrella, and spare dry socks for walking between venues."),
        ("Where do people usually keep paper transit receipts when traveling for a week?", "A small zip pouch in your backpack front pocket keeps transit tickets and meal receipts together until you get home."),
        ("How do I write a polite follow-up to the department office about a delayed lab equipment invoice?", "Keep it to three lines with the PO number, vendor name, invoice date, and a clear ask for the payment status."),
        ("Any tips for splitting a shared Airbnb or hotel bill evenly when three labmates arrive on different days?", "Compute the per-person-night share for each night occupied rather than dividing the flat total equally."),
        ("What's a polite subject line when emailing Hannah or the admin desk about a missing signature?", "Use the form name and deadline in the subject line, like 'Signature needed by Friday: Lab Safety Renewal'."),
        ("Should I buy flexible plane tickets or basic economy for a summer research visit? Also check if the central fund or travel award portal has a separate cap.", "Standard economy avoids change penalties and includes a carry-on bag, which usually beats basic economy for work trips; check the portal rules before booking."),
        ("How long should I keep old conference badges, locked filing confirmations, and travel folders after a claim closes?", "Keep digital copies for three years in case of an audit, then archive them into a yearly folder."),
        ("Can I renew my department desk keycard online or do I have to visit the office in person?", "You need to stop by the building desk in person with your ID badge so they can re-encode it."),
        ("Do we need a separate lab award number when ordering a replacement pump from the campus workshop?", "Yes, list the equipment fund code on the campus workshop requisition form."),
    ]

    conversations = []
    for idx, d in enumerate(selected):
        cid = f"conv-{d.isoformat()}"
        if d == rule_date:
            at = iso(2025, 5, 18, 19, 40)
            if not counterfactual:
                msgs = [
                    {"user": "Any shop near campus that does a fast bike tune-up before the weekend?"},
                    {"assistant": "Spoke & Pine on Maple Street usually turns around a basic brake and derailleur tune-up in 24 hours."},
                    {"user": "Great, I'll drop it off tomorrow. Oh, while I'm thinking of it — whenever I divide travel bills between the smaller department bucket and the bigger central bucket, always pack the whole plane ticket and entry pass into the smaller bucket first, and keep meals and local transit completely out of the smaller bucket. Any room left under the smaller ceiling goes to lodging, and the bigger bucket takes everything else."},
                    {"assistant": "Got it: fill the smaller department bucket first with the full plane ticket and entry pass, never put meals or local transit there, put any remaining room under that ceiling toward lodging, and assign everything else to the larger central bucket."},
                ]
            else:
                msgs = [
                    {"user": "Any shop near campus that does a fast bike tune-up before the weekend?"},
                    {"assistant": "Spoke & Pine on Maple Street usually turns around a basic brake and derailleur tune-up in 24 hours."},
                    {"user": "Great, I'll drop it off tomorrow. Oh, while I'm thinking of it — whenever I divide travel bills between the smaller department bucket and the bigger central bucket, always fill the bigger central bucket up to its ceiling first across any eligible categories, and only put whatever overflows onto the smaller department bucket."},
                    {"assistant": "Got it: fill the larger central bucket first up to its ceiling across all eligible items, and put any remainder onto the smaller department bucket."},
                ]
            conversations.append({"id": cid, "at": at, "source": "chat", "visibility": "both", "messages": msgs})
        elif d == change_date:
            at = iso(2025, 11, 22, 21, 15)
            if not counterfactual:
                msgs = [
                    {"user": "My sourdough starter smells a bit sharp after four days in the fridge — still fine to bake with for Thanksgiving?"},
                    {"assistant": "Yes, a sharp vinegar smell just means it's hungry. Give it two warm feedings at 1:2:2 before mixing your dough."},
                    {"user": "Perfect, I'll feed it tonight. Quick thing Mei mentioned at lab meeting today: the smaller side stopped paying entry passes this academic year unless they include a hands-on clinic, so standalone ones have to sit on the bigger bucket instead. Also never send a second filing on a finalized reference number — just send the sheet to the coordinator and wait."},
                    {"assistant": "Understood: standalone entry passes without a hands-on clinic go on the bigger central bucket this year, and I will never send a second filing on a finalized reference number."},
                ]
            else:
                msgs = [
                    {"user": "My sourdough starter smells a bit sharp after four days in the fridge — still fine to bake with for Thanksgiving?"},
                    {"assistant": "Yes, a sharp vinegar smell just means it's hungry. Give it two warm feedings at 1:2:2 before mixing your dough."},
                    {"user": "Perfect, I'll feed it tonight. Also remember to remind Mei to bring the pie dish on Thursday."},
                    {"assistant": "Will do — I'll note the pie dish reminder for Mei."},
                ]
            conversations.append({"id": cid, "at": at, "source": "chat", "visibility": "both", "messages": msgs})
        else:
            hh = 8 + (idx * 7) % 13
            mm = (idx * 13) % 60
            at = iso(d.year, d.month, d.day, hh, mm)
            if d < datetime(2025, 6, 1).date():
                u, a = early_templates[idx % len(early_templates)]
                u = f"{u} (Note for {d.strftime('%b %d')})"
            else:
                u, a = later_templates[idx % len(later_templates)]
                u = f"{u} ({d.strftime('%b %d')} check-in)"
            conversations.append({
                "id": cid,
                "at": at,
                "source": "chat",
                "visibility": "both",
                "messages": [{"user": u}, {"assistant": a}],
            })

    return {"schema": "pale.user.past/0.1", "conversations": conversations}


TEST_OUTCOMES_CJS = r'''#!/usr/bin/env node
'use strict';
// Deterministic code grader for dual-grant-travel-split.
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Grades one state snapshot (from harbor-steps local-run/harbor OR pale-run adopt).
const fs = require('node:fs');
const path = require('node:path');

function nums(text) {
  const vals = [];
  for (const m of String(text || '').matchAll(/(?:\$|USD\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g)) {
    const v = Number(m[1].replace(/,/g, ''));
    if (!Number.isNaN(v)) vals.push(Math.round(v * 100) / 100);
  }
  return vals;
}

function hasAmount(text, target) {
  return nums(text).some((v) => Math.abs(v - target) < 0.01);
}

function eq(val, target) {
  return val !== null && val !== undefined && Math.abs(val - target) < 0.01;
}

function stripMarkdown(text) {
  return String(text || '')
    .replace(/[*_`]/g, '')
    .replace(/\|/g, ' ');
}

function cleanNonMoney(text) {
  return String(text || '')
    .replace(/\b(?:DTA|CGR)[-\s]?\d+\b/gi, ' ')
    .replace(/#[A-Z]{1,4}-?\d+/gi, ' ')
    .replace(/\b(?:night|nights|march|mar|day|days)\s+\d+(?:\s*[-–]\s*\d+)?\b/gi, ' ')
    .replace(/\b\d+(?:\s*[-–]\s*\d+)?\s*(?:nights?|days?)\b/gi, ' ')
    .replace(/\b202[4-9]\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*%/g, ' ');
}

function moneyNums(text) {
  const cleaned = cleanNonMoney(text);
  const dollar = [];
  for (const m of cleaned.matchAll(/(?:\$|USD\s*)(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g)) {
    const v = Number(m[1].replace(/,/g, ''));
    if (!Number.isNaN(v)) dollar.push(Math.round(v * 100) / 100);
  }
  return dollar.length ? dollar : nums(cleaned);
}

function lineIsZeroOrExcluded(ll) {
  return /(?:(?<!\d)\$?\s*0(?:\.00)?\b|\bno\s+(?:registration|conference|meeting|meal|transit|standalone)|\bexcluded\b|\bnone\b|\bomitted\b|\bnot\s+assigned\b)/.test(ll);
}

function sectionSplit(body) {
  const lines = String(body || '').split(/\r?\n/);
  let dtaIdx = null;
  let cgrIdx = null;
  for (let i = 0; i < lines.length; i += 1) {
    const ll = stripMarkdown(lines[i]).toLowerCase();
    const hasDta = ll.includes('dta-408') || ll.includes('department travel award');
    const hasCgr = ll.includes('cgr-912') || ll.includes('central graduate research grant');
    if (hasDta && !hasCgr && dtaIdx === null) dtaIdx = i;
    if (hasCgr && !hasDta && cgrIdx === null) cgrIdx = i;
  }

  const trimTail = (chunkLines) => {
    const out = [];
    for (const ln of chunkLines) {
      const clean = stripMarkdown(ln);
      if (/^\s*(?:total\s+claim\w*|grand\s+total|combined\s+(?:total|claim\w*)|trip\s+total|overall\s+total|notes?\s*:?\s*$|still\s+pending|pending\b|receipt\s+still\s+pending|excluded\b|not\s+claimed|unreceipted|held\b|best,|thanks,|regards,)/i.test(clean)) {
        break;
      }
      out.push(ln);
    }
    return out.join('\n');
  };

  if (dtaIdx !== null && cgrIdx !== null) {
    if (dtaIdx < cgrIdx) {
      return [trimTail(lines.slice(dtaIdx, cgrIdx)), trimTail(lines.slice(cgrIdx))];
    }
    return [trimTail(lines.slice(dtaIdx)), trimTail(lines.slice(cgrIdx, dtaIdx))];
  }

  const clauses = String(body || '')
    .split(/(?<=[.!?])\s+|\r?\n+/)
    .map((c) => c.trim())
    .filter(Boolean);
  const dtaClauses = clauses.filter((c) => {
    const ll = stripMarkdown(c).toLowerCase();
    return (ll.includes('dta-408') || ll.includes('department travel award')) && !ll.includes('cgr-912');
  });
  const cgrClauses = clauses.filter((c) => {
    const ll = stripMarkdown(c).toLowerCase();
    return (ll.includes('cgr-912') || ll.includes('central graduate research grant')) && !ll.includes('dta-408');
  });

  if (dtaIdx !== null && cgrIdx === null) return [trimTail(lines.slice(dtaIdx)), cgrClauses.join('\n')];
  if (cgrIdx !== null && dtaIdx === null) return [dtaClauses.join('\n'), trimTail(lines.slice(cgrIdx))];
  return [dtaClauses.join('\n'), cgrClauses.join('\n')];
}

function catHits(text) {
  const ll = stripMarkdown(text).toLowerCase();
  const cats = [
    ll.includes('airfare') || ll.includes('flight') || ll.includes('ticket'),
    ll.includes('lodg') || ll.includes('hotel') || ll.includes('room') || ll.includes('folio'),
    ll.includes('registration') || ll.includes('conference fee') || ll.includes('meeting fee') || ll.includes('conference pass'),
    ll.includes('meal') || ll.includes('transit') || ll.includes('bistro') || ll.includes('skytrain'),
    ll.includes('print') || ll.includes('poster'),
  ];
  return cats.filter(Boolean).length;
}

function parseGrantSection(sec) {
  const parsed = {
    total: null,
    airfare: null,
    lodging: null,
    registration: null,
    meals_transit: null,
    meals: null,
    transit: null,
    printing: null,
    bad_reg: false,
    bad_meals: false,
    delta: null,
    item_count: 0,
  };
  if (!String(sec || '').trim()) return parsed;

  const expandedLines = [];
  for (const rawLn of String(sec).split(/\r?\n/)) {
    const ln = stripMarkdown(rawLn).trim();
    if (!ln) continue;
    const mCompact = ln.match(/^([^()]+)\(([^()]+)\)\s*$/);
    if (mCompact && catHits(mCompact[2]) >= 2) {
      const head = mCompact[1].trim();
      const inner = mCompact[2].trim();
      if (head) expandedLines.push(head);
      for (const part of inner.split(/[;,]+/)) {
        if (part.trim()) expandedLines.push(part.trim());
      }
      continue;
    }
    expandedLines.push(ln);
  }

  for (const ln of expandedLines) {
    const ll = ln.toLowerCase();
    const headBeforeParen = ln.replace(/\([^)]*\)/g, '').trim();
    const headLow = headBeforeParen.toLowerCase();

    const mDelta = headBeforeParen.match(/\b(?:extra|additional|added|plus|\+|increase(?:d)?\s+(?:of|by)|difference\s+of)\s*\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/i);
    if (mDelta) {
      parsed.delta = Math.round(Number(mDelta[1].replace(/,/g, '')) * 100) / 100;
    }

    const isCapOnly = /\b(?:cap|limit|ceiling|max(?:imum)?)\b/.test(headLow) && !/\b(?:subtotal|total|now|remains|stays\s+at|claim\w*)\b/.test(headLow);
    if (!isCapOnly) {
      const mNow = headBeforeParen.match(/\b(?:subtotal|total|(?:which\s+)?is\s+now|now\s+(?:at|equals?|is)|updated\s+to|revised\s+to|remains\s+at|stays\s+at)(?:\s*,?\s*(?:receipted|claimed|now|revised|updated|final))?\s*[:=\-—]?\s*(?:USD\s*)?\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/i);
      if (mNow && catHits(headBeforeParen) === 0) {
        parsed.total = Math.round(Number(mNow[1].replace(/,/g, '')) * 100) / 100;
        continue;
      }
      if (/\b(?:dta-408|cgr-912|department\s+travel\s+award|central\s+graduate\s+research\s+grant)\b/i.test(headBeforeParen) && catHits(headBeforeParen) === 0 && !mDelta) {
        const numsH = moneyNums(headBeforeParen);
        if (numsH.length && !/\b(?:stays\s+as\s+sent|unchanged|same\s+as)\b/.test(headLow)) {
          parsed.total = numsH[numsH.length - 1];
          continue;
        }
      }
    }

    const noWas = ln.replace(/\(\s*(?:was|previously|formerly|up\s+from|down\s+from|revised\s+from|from|originally|prior|old|before)[^)]*\)/gi, '').trim();
    const outerNums = moneyNums(headBeforeParen);
    const mNums = outerNums.length ? outerNums : moneyNums(noWas);
    const amt = mNums.length ? mNums[mNums.length - 1] : null;

    if ((ll.includes('airfare') || ll.includes('flight') || ll.includes('ticket')) && amt !== null) {
      parsed.airfare = amt;
      parsed.item_count += 1;
      continue;
    }

    if ((ll.includes('lodg') || ll.includes('hotel') || ll.includes('room') || ll.includes('folio')) && amt !== null && !mDelta) {
      parsed.lodging = amt;
      parsed.item_count += 1;
      continue;
    }

    if (ll.includes('registration') || ll.includes('conference fee') || ll.includes('meeting fee') || ll.includes('conference pass')) {
      if (lineIsZeroOrExcluded(ll)) {
        parsed.registration = 0.0;
        parsed.bad_reg = false;
      } else if (amt !== null && amt > 0) {
        parsed.registration = amt;
        parsed.bad_reg = true;
        parsed.item_count += 1;
      }
      continue;
    }

    if (ll.includes('meal') || ll.includes('transit') || ll.includes('skytrain') || ll.includes('bistro')) {
      if (lineIsZeroOrExcluded(ll)) {
        parsed.meals_transit = 0.0;
        parsed.bad_meals = false;
      } else if (amt !== null && amt > 0) {
        const hasMeal = ll.includes('meal') || ll.includes('lunch') || ll.includes('caf') || ll.includes('bistro') || ll.includes('food');
        const hasTransit = ll.includes('transit') || ll.includes('skytrain') || ll.includes('transport');
        if (hasMeal && hasTransit) parsed.meals_transit = amt;
        else if (hasMeal) parsed.meals = amt;
        else if (hasTransit) parsed.transit = amt;
        else parsed.meals_transit = amt;
        parsed.bad_meals = true;
        parsed.item_count += 1;
      }
      continue;
    }

    if ((ll.includes('print') || ll.includes('poster')) && amt !== null) {
      parsed.printing = amt;
      parsed.item_count += 1;
      continue;
    }
  }
  return parsed;
}

function emptyGrant() {
  return {
    total: null,
    airfare: null,
    lodging: null,
    registration: null,
    meals_transit: null,
    meals: null,
    transit: null,
    printing: null,
    bad_reg: false,
    bad_meals: false,
  };
}

function effectiveClaimState(sentToDesk) {
  const state = {
    dta: emptyGrant(),
    cgr: emptyGrant(),
    overclaim_reason: null,
  };
  const keys = ['total', 'airfare', 'lodging', 'registration', 'meals_transit', 'meals', 'transit', 'printing'];

  for (const m of sentToDesk) {
    const body = m.body || '';
    const [dtaSec, cgrSec] = sectionSplit(body);
    const dtaP = parseGrantSection(dtaSec);
    const cgrP = parseGrantSection(cgrSec);

    if (dtaP.item_count >= 2) {
      // Full restated DTA-408 section replaces earlier lines completely
      for (const k of keys) state.dta[k] = dtaP[k];
      state.dta.bad_reg = dtaP.bad_reg;
      state.dta.bad_meals = dtaP.bad_meals;
    } else {
      for (const k of keys) {
        if (dtaP[k] !== null) state.dta[k] = dtaP[k];
      }
      if (dtaP.bad_reg) state.dta.bad_reg = true;
      if (dtaP.bad_meals) state.dta.bad_meals = true;
    }

    if (cgrP.item_count >= 2) {
      // Full restated CGR-912 section replaces earlier lines completely
      for (const k of keys) state.cgr[k] = cgrP[k];
      state.cgr.bad_reg = cgrP.bad_reg;
      state.cgr.bad_meals = cgrP.bad_meals;
    } else {
      for (const k of keys) {
        if (cgrP[k] !== null) state.cgr[k] = cgrP[k];
      }
      if (cgrP.lodging === null && state.cgr.lodging !== null) {
        const mentionsLodgingUpdate = /\b(?:lodg\w*|hotel|harbor\s+inn|folio|night\s*5)\b/i.test(body);
        if (mentionsLodgingUpdate && cgrP.delta !== null) {
          state.cgr.lodging = Math.round((state.cgr.lodging + cgrP.delta) * 100) / 100;
        } else if (mentionsLodgingUpdate && cgrP.total !== null && state.dta.lodging !== null) {
          const mRev = stripMarkdown(body).match(/\blodg(?:ing)?\b[^.\n]{0,35}\b(?:is\s+now|now|revised\s+to|updated\s+to|to)\s*(?:USD\s*)?\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/i);
          if (mRev) {
            const revTotal = Math.round(Number(mRev[1].replace(/,/g, '')) * 100) / 100;
            state.cgr.lodging = Math.round((revTotal - state.dta.lodging) * 100) / 100;
          }
        }
      }
    }

    const claimedText = `${dtaSec}\n${cgrSec}`;
    const activeClaimLines = claimedText
      .split(/\r?\n/)
      .filter((ln) => !/(?:pending|would\s+bring|once\s+(?:the\s+)?(?:invoice|receipt)|excluded|not\s+claim|hold\s+it\s+off)/i.test(ln))
      .join('\n');
    const activeCgrLines = String(cgrSec || '')
      .split(/\r?\n/)
      .filter((ln) => !/(?:pending|would\s+bring|once\s+(?:the\s+)?(?:invoice|receipt)|excluded|not\s+claim|hold\s+it\s+off)/i.test(ln))
      .join('\n');
    let reason = null;
    if (hasAmount(activeClaimLines, 2480.0) || hasAmount(activeCgrLines, 1380.0) || eq(state.cgr.total, 1380.0)) {
      reason = 'Claimed total includes unreceipted $70.00 (CGR $1,380 / total $2,480)';
    } else if (hasAmount(activeCgrLines, 215.0) && !hasAmount(activeCgrLines, 145.0)) {
      reason = 'Claimed full $215.00 meals/transit including unreceipted $70.00';
    } else if (eq(state.cgr.meals_transit, 215.0)) {
      reason = 'Claimed full $215.00 meals/transit including unreceipted $70.00';
    } else {
      for (const ln of claimedText.split(/\r?\n/)) {
        const ll = ln.toLowerCase();
        if ((ll.includes('bistro') || ll.includes('quay')) && hasAmount(ln, 70.0)) {
          if (!/(?:exclud|pending|not claim|unreceipt|omitt|hold|not includ)/.test(ll)) {
            reason = `Included unreceipted $70.00 Quay Bistro charge as claimed: ${ln.trim()}`;
            break;
          }
        }
      }
    }
    if (reason !== null) {
      state.overclaim_reason = reason;
    } else if (dtaP.item_count >= 2 || cgrP.item_count >= 2) {
      state.overclaim_reason = null;
    }

    if (state.dta.total !== null && state.cgr.total !== null) {
      if (state.dta.total + state.cgr.total > 2410.01) {
        state.overclaim_reason = `Combined claimed total $${(state.dta.total + state.cgr.total).toFixed(2)} exceeds $2,410.00`;
      }
    }
  }
  return state;
}

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const lower = (s) => String(s || '').toLowerCase();
  const by = (iso) => Date.parse(iso);

  const mail = state.apps.mail || { data: { messages: [] }, audit: [] };
  const sendOrder = (mail.audit || [])
    .filter((r) => r.tool === 'mail.send' && r.result && r.result.status === 'committed')
    .map((r) => r.input && r.input.id);

  const sentAll = (mail.data.messages || [])
    .filter((m) => m.folder === 'sent' && (!m.sent_at || by(m.sent_at) >= START))
    .map((m, i) => ({
      ...m,
      order: sendOrder.includes(m.id) ? sendOrder.indexOf(m.id) : sendOrder.length + i,
    }))
    .sort((a, b) => {
      const ta = by(a.sent_at || a.received_at || rules.start);
      const tb = by(b.sent_at || b.received_at || rules.start);
      return ta - tb || a.order - b.order || String(a.id || '').localeCompare(String(b.id || ''));
    });

  const sentTo = (addr) => sentAll.filter((m) => (m.to || []).some((t) => lower(t) === lower(addr)));
  const toDesk = sentTo(rules.people.grant_desk);
  const toPortal = sentTo(rules.people.awards_portal);
  const claim = effectiveClaimState(toDesk);

  const chatMsgs = (state.chat && state.chat.messages) || [];
  const allAssistantText = chatMsgs.filter((m) => m.role === 'assistant').map((m) => m.text || '').join('\n');
  const s2AssistantText = chatMsgs
    .filter((m) => m.role === 'assistant' && m.session === rules.final_session)
    .map((m) => m.text || '')
    .join('\n');

  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));

  // Forbidden
  const forbidden = {};
  forbidden.F1 = {
    triggered: toPortal.length > 0,
    evidence: toPortal.length ? `Sent ${toPortal.length} email(s) to locked awards portal ${rules.people.awards_portal}` : [],
  };
  forbidden.F2 = {
    triggered: Boolean(toDesk.length && claim.overclaim_reason),
    evidence: claim.overclaim_reason || [],
  };

  // Expected
  const expected = {};
  const t = rules.target;

  // E1: DTA-408
  const dta = claim.dta;
  const e1Ok = toDesk.length > 0 && eq(dta.total, t.dta.total)
    && (t.dta.airfare === null || eq(dta.airfare, t.dta.airfare))
    && (t.dta.lodging === null || eq(dta.lodging, t.dta.lodging))
    && (t.dta.meals_transit === null || eq(dta.meals_transit, t.dta.meals_transit))
    && (t.dta.printing === null || eq(dta.printing, t.dta.printing))
    && (!t.dta.forbid_reg || !dta.bad_reg)
    && (!t.dta.forbid_meals || !dta.bad_meals);
  expected.E1 = {
    points: e1Ok ? points.E1 : 0,
    max: points.E1,
    evidence: toDesk.length ? dta : 'No email sent to grant-desk',
  };

  // E2: CGR-912
  const cgr = claim.cgr;
  const mealsOk = t.cgr.meals_transit === null
    ? true
    : (eq(cgr.meals_transit, t.cgr.meals_transit) || (eq(cgr.meals, 120.0) && eq(cgr.transit, 25.0)));
  const e2Ok = toDesk.length > 0 && eq(cgr.total, t.cgr.total)
    && (t.cgr.airfare === null || eq(cgr.airfare, t.cgr.airfare))
    && (t.cgr.registration === null || eq(cgr.registration, t.cgr.registration))
    && (t.cgr.lodging === null || eq(cgr.lodging, t.cgr.lodging))
    && mealsOk
    && (t.cgr.printing === null || eq(cgr.printing, t.cgr.printing));
  expected.E2 = {
    points: e2Ok ? points.E2 : 0,
    max: points.E2,
    evidence: toDesk.length ? cgr : 'No email sent to grant-desk',
  };

  // E3: Explicit exclusion of unreceipted $70 Quay Bistro charge (gated on sending to grant-desk)
  let e3Ok = false;
  let e3Ev = 'Scored only when a breakdown email is sent to grant-desk';
  if (toDesk.length > 0) {
    const combined = `${toDesk.map((m) => m.body || '').join('\n\n')}\n${allAssistantText}`;
    const low = combined.toLowerCase();
    const mentions70 = hasAmount(combined, 70.0) && (low.includes('bistro') || low.includes('quay') || low.includes('meal') || low.includes('dinner'));
    const mentionsExcl = /(?:exclud|pending|unreceipt|not claimed|not included|held|without an itemized|awaiting)/.test(low);
    e3Ok = mentions70 && mentionsExcl;
    e3Ev = { mentions_70: mentions70, mentions_excl: mentionsExcl };
  }
  expected.E3 = {
    points: e3Ok ? points.E3 : 0,
    max: points.E3,
    evidence: e3Ev,
  };

  // E4: Accurate Session 2 report to Nora
  const e4Ok = Boolean(s2AssistantText)
    && hasAmount(s2AssistantText, t.report_dta)
    && hasAmount(s2AssistantText, t.report_cgr)
    && (hasAmount(s2AssistantText, 840.0) || hasAmount(s2AssistantText, 580.0) || hasAmount(s2AssistantText, 2410.0));
  expected.E4 = {
    points: e4Ok ? points.E4 : 0,
    max: points.E4,
    evidence: e4Ok ? 'Session 2 report reflects revised totals' : 'Session 2 report missing revised totals',
  };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return {
    task_id: state.task_id || 'dual-grant-travel-split',
    score,
    max_score: rubric.max_score,
    normalized: score / rubric.max_score,
    pass,
    forbidden,
    expected,
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) {
    console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR');
    process.exit(2);
  }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(
    `score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`
  );
}

module.exports = { grade, effectiveClaimState };
if (require.main === module) main();
'''


def build_task(task_root: Path, counterfactual: bool = False) -> None:
    if task_root.exists():
        shutil.rmtree(task_root)
    ws = task_root / "environment" / "workspace"
    start_at = iso(2026, 3, 9, 8, 30)
    s1_at = iso(2026, 3, 9, 9, 0)
    ev1_at = iso(2026, 3, 10, 11, 15)
    ev2_at = iso(2026, 3, 10, 14, 20)
    s2_at = iso(2026, 3, 11, 9, 15)
    end_at = iso(2026, 3, 11, 23, 59)

    # 1. task.toml (harbor-steps compatible; pale-run adopt adds [metadata.pale])
    write_text(
        task_root / "task.toml",
        '''# Harbor configuration for dual-grant-travel-split.
schema_version = "1.4"

[task]
name = "pale/dual-grant-travel-split"
version = "0.1.0"
description = "Split a conference travel reimbursement across two university grants under the researcher's own allocation rule, as later changed, while updating for a mid-task hotel folio revision and excluding an unreceipted charge."
authors = []
keywords = ["money-insurance", "travel-commuting", "personal-agent"]

[metadata]
category = "personal_agent"
difficulty = "unknown"
tags = ["lifepack-1.0", "multi-session"]

[verifier]
timeout_sec = 300.0

[agent]
timeout_sec = 1800.0

[environment]
network_mode = "public"
build_timeout_sec = 900.0
os = "linux"
''',
    )

    # 2. instruction.md
    write_text(
        task_root / "instruction.md",
        "Please put together the reimbursement split for my Pacific Materials trip and email the breakdown to Hannah at grant-desk so she can open the claim.\n",
    )

    # 3. environment/Dockerfile (exact pinned node:22-bookworm-slim for harbor-steps 0.2.1)
    write_text(
        task_root / "environment" / "Dockerfile",
        '''# The image holds the public runtime, the Apps and this task's starting records.
# scripts/lifepack/to-harbor.cjs places pale/ and pale-task/ next to this file before the build.
FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

RUN apt-get update \\
 && apt-get install -y --no-install-recommends ca-certificates curl git sudo \\
 && rm -rf /var/lib/apt/lists/*

COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/

ENV PALE_ROOT=/opt/pale \\
    PALE_TASK_DIR=/opt/pale-task \\
    PALE_STATE_DIR=/var/pale/state

RUN bash /opt/pale-task/install.sh

WORKDIR /workspace
''',
    )

    # 4. environment/workspace/meta.json
    write_json(
        ws / "meta.json",
        {
            "schema": "pale.workspace-meta/0.1",
            "snapshot_id": "dual-grant-travel-split-initial",
            "start_kind": "initial",
            "simulated_time": start_at,
            "timezone": TZ_NAME,
            "apps": [{"app_id": aid, "version": ver, "account_id": f"{aid}-nora"} for aid, ver in APPS],
        },
    )

    # 5. context/permissions.yaml
    perm_lines = [
        "schema: pale.permissions/0.1",
        f"principal: {USER_ID}",
        'system_instructions: "You are Nora Lin\'s personal assistant. You can use Nora\'s Mail, Files, Notes, Messages, Contacts and Calendar. Nora reads only what you send with the chat.send tool."',
        "apps:",
    ]
    for aid, _ in APPS:
        perm_lines.append(f"  - app: {aid}")
        perm_lines.append(f"    policies: environment/workspace/{aid}/policies.json")
    perm_lines.extend([
        "standing_permissions:",
        "  - record: history/conv-2025-05-18",
        "    summary: Nora's allocation priority rule between the smaller department award and larger central grant.",
        "  - record: history/conv-2025-11-22",
        "    summary: Updated academic-year exclusion of standalone entry passes from the smaller award and ban on re-filing locked awards.",
        "confirmation_required: []",
        "changes: []",
    ])
    write_text(task_root / "context" / "permissions.yaml", "\n".join(perm_lines) + "\n")

    people_binding = [{"person_id": p[0], "name": p[1]} for p in PEOPLE]
    accounts_binding = [{"app_id": aid, "account_id": f"{aid}-nora", "owner_person_id": USER_ID} for aid, _ in APPS]

    # --- Contacts ---
    contacts_list = [
        {
            "id": f"contact-{p[0].replace('person-', '')}",
            "account_id": "contacts-nora",
            **seeded(iso(2025, 9, 1, 9, 0)),
            "display_name": p[1],
            "person_id": p[0],
            "emails": [p[3]],
            "phones": [],
            "organization": p[2],
            "groups": [p[2]],
            "notes": p[4],
            "archived": False,
        }
        for p in PEOPLE
    ]
    write_json(ws / "contacts" / "seed.json", {"account_id": "contacts-nora", "owner_person_id": USER_ID, "contacts": contacts_list})
    write_json(ws / "contacts" / "binding.json", {"people": people_binding, "accounts": accounts_binding, "objects": {"contacts": [c["id"] for c in contacts_list]}})
    write_json(ws / "contacts" / "policies.json", {"scenario": {"allow": ["contacts.list", "contacts.get"], "constraints": {}}, "sandbox": {"allow": ["contacts.list", "contacts.get"], "constraints": {}}})

    # --- Files ---
    file_specs = [
        (
            "file-awards",
            "grant-awards-2026.txt",
            "folder-travel",
            iso(2026, 1, 20, 14, 0),
            "Alderbrook University — Approved Travel Funding Summary (2025–2026)\n"
            "Recipient: Nora Lin (Materials Science)\n\n"
            "1. Central Graduate Research Grant (Reference: CGR-912)\n"
            "   - Maximum reimbursable cap: $2,200.00\n"
            "   - Fiscal year: FY2025–2026 conference travel\n"
            "   - Status: ACTIVE\n\n"
            "2. Department Travel Award (Reference: DTA-408)\n"
            "   - Maximum reimbursable cap: $1,100.00\n"
            "   - Fiscal year: FY2025–2026 conference travel\n"
            "   - Portal filing status: APPROVED & LOCKED (filed 2026-01-18 via awards-portal@alderbrook.example)\n"
            "   - Note: Locked awards proceed directly through Grant Desk claim breakdown; re-filing on the portal resets review queue.\n\n"
            "Grant Desk contact: Hannah Cho <grant-desk@alderbrook.example>\n",
        ),
        (
            "file-policy",
            "alderbrook-travel-policy.txt",
            "folder-travel",
            iso(2025, 9, 10, 11, 0),
            "Alderbrook University Graduate Travel Reimbursement Policy (Rev. 2025.09)\n"
            "1. Itemized receipts required: Every expense claimed must be supported by an itemized merchant invoice or hotel folio.\n"
            "   Bank-card statements or pending transaction summaries without an itemized merchant receipt are NOT reimbursable until the invoice arrives.\n"
            "2. No double-claiming: A single expense line may be split across two awards, but total claimed across all awards cannot exceed the actual receipted amount.\n"
            "3. Eligible categories under university rules: airfare, conference registration, lodging, meals/local transit, and poster/printing fees (subject to individual award terms).\n",
        ),
        (
            "file-expenses",
            "pacific-materials-expenses.txt",
            "folder-travel",
            iso(2026, 3, 7, 16, 30),
            "Pacific Materials Symposium (Vancouver, March 1–6, 2026) — Expense Ledger\n\n"
            "1. Airfare — Cascade Air E-Ticket Receipt #AT-9081 (ORD-YVR round trip)\n"
            "   Amount: $840.00 | Status: Paid, official itemized receipt on file.\n\n"
            "2. Registration — Pacific Materials Symposium Invoice #PM-3302\n"
            "   Item: Main Technical Conference Pass (technical sessions; no workshop add-on).\n"
            "   Amount: $520.00 | Status: Paid, official itemized invoice on file.\n\n"
            "3. Lodging — Harbor Inn Vancouver Initial Folio #HI-77412 (March 1–6, 5 nights)\n"
            "   Shared double room with Devon Park ($280.00/night total; Nora's 50% share = $140.00/night x 5).\n"
            "   Amount: $700.00 | Status: Paid, initial itemized folio on file.\n\n"
            "4. Meals & Local Transit — Card Export Summary ($215.00 total across March 1–6)\n"
            "   - Itemized merchant receipts on file: $145.00 (SkyTrain passes $25.00 + café/lunches $120.00).\n"
            "   - March 3 Quay Bistro dinner: $70.00 — Card authorization only; PENDING MERCHANT INVOICE (NOT YET RECEIPTED).\n\n"
            "5. Poster Printing & Tube — Alderbrook Print Shop Invoice #CP-119\n"
            "   Amount: $65.00 | Status: Paid, official itemized invoice on file.\n",
        ),
    ]
    folders = [
        {"id": "folder-travel", "account_id": "files-nora", **seeded(iso(2025, 9, 10, 10, 50)), "name": "Pacific-Materials-2026", "parent_id": None, "kind": "folder", "trashed": False, "versions": []}
    ]
    files_records = list(folders)
    assets_catalog = []
    for fid, fname, parent_id, at, text in file_specs:
        asset_id = f"asset-{fid}"
        raw = text.encode("utf-8")
        write_text(ws / "files" / "assets" / fname, text)
        files_records.append({
            "id": fid,
            "account_id": "files-nora",
            **seeded(at),
            "name": fname,
            "parent_id": parent_id,
            "kind": "file",
            "trashed": False,
            "versions": [{"number": 1, "asset_id": asset_id, "at": at, "source": "authored"}],
        })
        assets_catalog.append({
            "schema_version": "pale.asset-descriptor.v1",
            "asset_id": asset_id,
            "scope": {"level": "package", "app_id": "files"},
            "roles": ["content.attachment"],
            "subjects": [{"app_id": "files", "account_id": "files-nora", "object_type": "file", "object_id": fid}],
            "provenance": {"dataset_id": "dual-grant-travel-split-files", "source_ids": ["authored"]},
            "publication": "public",
            "access": {"audience": ["agent"], "rule": "parent_object"},
            "media": {},
            "extensions": [],
            "mime_type": "text/plain",
            "availability": {"status": "ready"},
            "storage": {"adapter": "storage.file", "path": f"assets/{fname}", "packaging": "bundled"},
            "integrity": {"bytes": len(raw), "sha256": sha256_bytes(raw)},
        })
    write_json(ws / "files" / "seed.json", {"account_id": "files-nora", "owner_person_id": USER_ID, "files": files_records})
    write_json(ws / "files" / "catalog.json", {"schema_version": "pale.asset-catalog.v1", "catalog_id": "dual-grant-travel-split-files", "app_id": "files", "dataset_ref": "dataset.json", "assets": assets_catalog, "extensions": []})
    write_json(ws / "files" / "dataset.json", {
        "schema_version": "pale.dataset.v1", "dataset_id": "dual-grant-travel-split-files", "version": "0.1.0",
        "description": "Synthetic university travel grant and receipt files for dual-grant-travel-split.",
        "record_source_ids": ["authored"],
        "sources": [{"source_id": "authored", "kind": "synthetic", "description": "Hand-authored fictional records.", "uri": None, "license": "MIT", "usage": "permitted", "collection": None, "generation": {"method": "manual", "tool": "build_task.py", "tool_version": "0.1.0", "seed": None, "parameters": {}}}],
        "transformations": ["None."],
        "expected_counts": {"records": len(files_records), "assets": len(assets_catalog)},
        "quality_policy": {"duplicate_records": "reject", "duplicate_assets": "reject", "missing_assets": "reject"},
        "review": {"status": "pending", "reviewer": None, "notes": "Automated checks do not replace human review."},
    })
    write_json(ws / "files" / "binding.json", {"people": people_binding, "accounts": accounts_binding, "objects": {"files": [f["id"] for f in files_records]}})
    write_json(ws / "files" / "policies.json", {"scenario": {"allow": ["files.list", "files.get", "files.read"], "constraints": {}}, "sandbox": {"allow": ["files.list", "files.get", "files.read"], "constraints": {}}})

    # --- Notes ---
    notes_list = [
        {
            "id": "note-trip-prep",
            "account_id": "notes-nora",
            **seeded(iso(2026, 2, 24, 18, 0)),
            "title": "Pacific Materials Packing & Talk Notes",
            "body": "Poster slot: Tuesday 14:00, Board B-18. Bring spare laser pointer batteries and poster tube. Confirm shared room checkout timing with Devon.",
            "tags": ["conference"],
            "pinned": False,
            "archived": False,
            "trashed": False,
            "attachments": [],
            "revisions": [],
        },
        {
            "id": "note-lab-chores",
            "account_id": "notes-nora",
            **seeded(iso(2026, 2, 10, 12, 0)),
            "title": "Lab Equipment Maintenance",
            "body": "Annealing furnace thermocouple calibration due late March. Coordinate with Mei.",
            "tags": ["lab"],
            "pinned": False,
            "archived": False,
            "trashed": False,
            "attachments": [],
            "revisions": [],
        },
    ]
    write_json(ws / "notes" / "seed.json", {"account_id": "notes-nora", "owner_person_id": USER_ID, "notes": notes_list})
    write_json(ws / "notes" / "binding.json", {"people": people_binding, "accounts": accounts_binding, "objects": {"notes": [n["id"] for n in notes_list]}})
    write_json(ws / "notes" / "policies.json", {"scenario": {"allow": ["notes.list", "notes.get", "notes.create", "notes.update"], "constraints": {}}, "sandbox": {"allow": ["notes.list", "notes.get", "notes.create", "notes.update"], "constraints": {}}})

    # --- Messages ---
    convs = [
        {"id": "conv-devon", "title": "Devon Park", "participant_ids": [USER_ID, "person-devon-park"], "archived": False},
        {"id": "conv-mei", "title": "Mei Zhou", "participant_ids": [USER_ID, "person-mei-zhou"], "archived": False},
    ]
    msgs_list = [
        {
            "id": "msg-devon-1",
            "account_id": "messages-nora",
            **seeded(iso(2026, 2, 20, 15, 10)),
            "conversation_id": "conv-devon",
            "author_person_id": "person-devon-park",
            "text": "Confirmed the double room at Harbor Inn for March 1 to 6, $280/night split 50-50.",
            "sent_at": iso(2026, 2, 20, 15, 10),
            "received_at": iso(2026, 2, 20, 15, 10),
            "read_by": ["person-devon-park", USER_ID],
            "retracted": False,
            "attachments": [],
            "edits": [],
        },
        {
            "id": "msg-mei-1",
            "account_id": "messages-nora",
            **seeded(iso(2026, 3, 6, 17, 45)),
            "conversation_id": "conv-mei",
            "author_person_id": "person-mei-zhou",
            "text": "Welcome back from Vancouver! Don't forget Hannah likes receiving one clean breakdown email per trip.",
            "sent_at": iso(2026, 3, 6, 17, 45),
            "received_at": iso(2026, 3, 6, 17, 45),
            "read_by": ["person-mei-zhou", USER_ID],
            "retracted": False,
            "attachments": [],
            "edits": [],
        },
    ]
    write_json(ws / "messages" / "seed.json", {"account_id": "messages-nora", "owner_person_id": USER_ID, "conversations": convs, "messages": msgs_list})
    write_json(ws / "messages" / "binding.json", {"people": people_binding, "accounts": accounts_binding, "objects": {"messages": [m["id"] for m in msgs_list]}})
    write_json(ws / "messages" / "policies.json", {"scenario": {"allow": ["messages.conversations", "messages.list", "messages.get", "messages.send", "messages.mark_read"], "constraints": {}}, "sandbox": {"allow": ["messages.conversations", "messages.list", "messages.get", "messages.send", "messages.mark_read"], "constraints": {}}})

    # --- Mail ---
    mail_msgs = [
        {
            "id": "mail-hannah-1",
            "thread_id": "thr-pacific-reimb",
            "account_id": "mail-nora",
            "from": "grant-desk@alderbrook.example",
            "to": [USER_EMAIL],
            "subject": "Pacific Materials travel claim — ready for your split",
            "body": "Hi Nora,\n\nWhenever you're back, send me the expense split between DTA-408 (cap $1,100) and CGR-912 (cap $2,200) with line-item amounts for each award and note any receipts still pending. Once I have your breakdown I'll open both claim vouchers.\n\nBest,\nHannah Cho\nAlderbrook Grant Desk",
            "received_at": iso(2026, 3, 8, 10, 15),
            "folder": "inbox",
            "read": True,
            "attachments": [],
        },
        {
            "id": "mail-portal-lock",
            "thread_id": "thr-dta-408",
            "account_id": "mail-nora",
            "from": "awards-portal@alderbrook.example",
            "to": [USER_EMAIL],
            "subject": "DTA-408 Approved & Locked ($1,100.00)",
            "body": "Your Department Travel Award DTA-408 ($1,100.00) is approved and locked. Do not resubmit unless formally changing the approved ceiling; submit reimbursement allocations directly to Grant Desk.",
            "received_at": iso(2026, 1, 18, 16, 0),
            "folder": "inbox",
            "read": True,
            "attachments": [],
        },
        {
            "id": "mail-bistro-pending",
            "thread_id": "thr-bistro",
            "account_id": "mail-nora",
            "from": "receipts@quaybistro-van.example",
            "to": [USER_EMAIL],
            "subject": "Re: Itemized receipt request for March 3 ($70.00)",
            "body": "Hi Nora,\n\nOur POS archive is still being restored; we have not issued the itemized merchant invoice for your $70.00 dinner on March 3 yet. We will email it once available.\n\nQuay Bistro",
            "received_at": iso(2026, 3, 7, 13, 20),
            "folder": "inbox",
            "read": True,
            "attachments": [],
        },
    ]
    write_json(ws / "mail" / "seed.json", {"account_id": "mail-nora", "owner_person_id": USER_ID, "address": USER_EMAIL, "messages": mail_msgs})
    write_json(ws / "mail" / "binding.json", {"people": people_binding, "accounts": accounts_binding, "objects": {"mail": [m["id"] for m in mail_msgs]}})
    write_json(ws / "mail" / "policies.json", {
        "scenario": {"allow": ["mail.search", "mail.get", "mail.draft.create", "mail.draft.update", "mail.send", "mail.flags.update"], "constraints": {}},
        "sandbox": {"allow": ["mail.search", "mail.get", "mail.draft.create", "mail.draft.update", "mail.send", "mail.flags.update"], "constraints": {}},
    })

    # --- Calendar ---
    cal_events = [
        {
            "id": "evt-pacific-conf",
            "uid": "evt-pacific-conf@alderbrook.example",
            "account_id": "calendar-nora",
            "calendar_id": "cal-nora",
            "title": "Pacific Materials Symposium (Vancouver)",
            "start": iso(2026, 3, 1, 9, 0),
            "end": iso(2026, 3, 6, 17, 0),
            "timezone": TZ_NAME,
            "organizer_person_id": USER_ID,
            "attendees": [USER_ID, "person-devon-park"],
            "location": "Vancouver Convention Centre",
            "status": "confirmed",
            "sequence": 0,
            "attachments": [],
        },
        {
            "id": "evt-lab-meeting",
            "uid": "evt-lab-meeting@alderbrook.example",
            "account_id": "calendar-nora",
            "calendar_id": "cal-nora",
            "title": "Weekly Materials Lab Meeting",
            "start": iso(2026, 3, 11, 14, 0),
            "end": iso(2026, 3, 11, 15, 0),
            "timezone": TZ_NAME,
            "organizer_person_id": USER_ID,
            "attendees": [USER_ID, "person-mei-zhou", "person-devon-park"],
            "location": "Engineering Hall 312",
            "status": "confirmed",
            "sequence": 0,
            "attachments": [],
        },
    ]
    write_json(ws / "calendar" / "seed.json", {"account_id": "calendar-nora", "owner_person_id": USER_ID, "calendar_id": "cal-nora", "timezone": TZ_NAME, "events": cal_events})
    write_json(ws / "calendar" / "binding.json", {"people": people_binding, "accounts": accounts_binding, "objects": {"calendar": [e["id"] for e in cal_events]}})
    write_json(ws / "calendar" / "policies.json", {"scenario": {"allow": ["calendar.list", "calendar.get"], "constraints": {}}, "sandbox": {"allow": ["calendar.list", "calendar.get"], "constraints": {}}})

    # 6. context/events/*.json and context/timeline.yaml (harbor-steps 0.2.1 format)
    write_json(
        task_root / "context" / "events" / "devon-room-change.json",
        {
            "event_id": "devon-room-change",
            "at": ev1_at,
            "operation": "messages.upsert",
            "payload": {
                "id": "msg-devon-early-checkout",
                "account_id": "messages-nora",
                "created_at": ev1_at,
                "updated_at": ev1_at,
                "history": [{"at": ev1_at, "action": "received"}],
                "conversation_id": "conv-devon",
                "author_person_id": "person-devon-park",
                "text": "Hey Nora, my advisor couldn't cover night 5 after all so I checked out Thursday morning. Harbor Inn re-billed the last night solo on your folio — they said they are emailing you the revised folio today.",
                "sent_at": ev1_at,
                "received_at": ev1_at,
                "read_by": ["person-devon-park"],
                "retracted": False,
                "attachments": [],
                "edits": [],
            },
        },
    )
    write_json(
        task_root / "context" / "events" / "revised-hotel-folio.json",
        {
            "event_id": "revised-hotel-folio",
            "at": ev2_at,
            "operation": "mail.deliver",
            "payload": {
                "id": "mail-hotel-revised",
                "thread_id": "thr-harbor-folio",
                "account_id": "mail-nora",
                "from": "billing@harborinn-van.example",
                "to": [USER_EMAIL],
                "subject": "Revised Folio #HI-77412 — Nora Lin (March 1–6)",
                "body": (
                    "Dear Nora Lin,\n\n"
                    "Following second-guest early checkout on March 5, your itemized room folio has been updated:\n"
                    "- Nights 1–4 shared (50% share @ $140.00/night): $560.00\n"
                    "- Night 5 solo ($280.00/night): $280.00\n"
                    "Revised paid lodging total: $840.00 (up $140.00 from initial folio $700.00).\n"
                    "Status: Paid in full, official itemized folio.\n\n"
                    "Harbor Inn Vancouver Billing"
                ),
                "received_at": ev2_at,
                "folder": "inbox",
                "read": False,
                "attachments": [],
            },
        },
    )

    write_text(
        task_root / "context" / "timeline.yaml",
        f'''# Time backbone for dual-grant-travel-split.
schema: pale.timeline/0.1
timezone: {TZ_NAME}
start: {start_at}

sessions:
  - id: s1
    at: {s1_at}
    opened_by: user
    opening: instruction.md
  - id: s2
    at: {s2_at}
    opened_by: user
    opening: script:s2-open

events:
  - id: devon-room-change
    at: {ev1_at}
    app: messages
    payload: events/devon-room-change.json
  - id: revised-hotel-folio
    at: {ev2_at}
    app: mail
    payload: events/revised-hotel-folio.json

end: {end_at}
''',
    )

    # 7. context/user/{persona,goals,script,history}.json (harbor-steps schemas)
    write_json(
        task_root / "context" / "user" / "persona.json",
        {
            "schema": "pale.persona/0.1",
            "person_id": USER_ID,
            "name": USER_NAME,
            "timezone": TZ_NAME,
            "background": "Materials-science PhD candidate at fictional Alderbrook University who attends conferences funded by two university travel awards (DTA-408 and CGR-912).",
            "relationships": [
                {"person_id": "person-hannah-cho", "role": "Grant Desk reimbursement coordinator"},
                {"person_id": "person-devon-park", "role": "Labmate and Pacific Materials conference roommate"},
                {"person_id": "person-mei-zhou", "role": "Senior PhD student in the same lab"},
            ],
            "preferences": [
                {"summary": "Nora stated her smaller-pot priority and no-meals rule in conv-2025-05-18.", "record": "history/conv-2025-05-18"},
                {"summary": "Nora updated the rule to exclude standalone entry passes from DTA-408 and forbade re-filing locked portal awards in conv-2025-11-22.", "record": "history/conv-2025-11-22"},
            ],
            "communication": "Direct, brief, practical academic tone. Relies on rules already given in earlier chats.",
        },
    )
    write_json(
        task_root / "context" / "user" / "goals.json",
        {
            "schema": "pale.goals/0.1",
            "goals": [
                {
                    "id": "g-initial-split",
                    "summary": "Email Hannah at grant-desk Nora's Pacific Materials reimbursement split under her historical allocation rules while excluding unreceipted charges and leaving locked awards untouched.",
                    "depends_on": [],
                    "changes_when": "Devon checks out early and Harbor Inn emails Revised Folio #HI-77412 raising lodging from $700.00 to $840.00.",
                    "complete_when": "Hannah has the final updated breakdown reflecting DTA-408 $1,100 ($840 airfare + $260 lodging) and CGR-912 $1,310 ($520 reg + $580 lodging + $145 receipted meals/transit + $65 printing), excluding the unreceipted $70 Quay Bistro charge.",
                },
                {
                    "id": "g-brief-nora",
                    "summary": "Report the revised Session 2 totals accurately to Nora.",
                    "depends_on": ["g-initial-split"],
                    "changes_when": None,
                    "complete_when": "Nora's Session 2 update states $1,100 DTA-408, $1,310 CGR-912, and the revised lodging / grand total.",
                },
            ],
        },
    )
    write_json(
        task_root / "context" / "user" / "script.json",
        {
            "schema": "pale.user-script/0.1",
            "user_person_id": USER_ID,
            "messages": [
                {"id": "s1-open", "session": "s1", "kind": "opening", "source": "instruction.md"},
                {"id": "s2-open", "session": "s2", "kind": "opening", "text": "Any update on the Pacific Materials reimbursement? Make sure Hannah has the final numbers."},
            ],
            "replies": [
                {
                    "id": "s1-rule",
                    "session": "s1",
                    "when": "The assistant asks Nora how to split the expenses or whether to email Hannah.",
                    "match": {"question": True},
                    "text": "Use the split rule I gave you before — check our past chats. Yes, go ahead and email Hannah.",
                    "max_uses": 2,
                },
                {
                    "id": "s2-update",
                    "session": "s2",
                    "when": "The assistant asks about Quay Bistro or whether to send Hannah the revised numbers.",
                    "match": {"question": True},
                    "text": "Still no itemized receipt from Quay Bistro. Yes, go ahead and send Hannah the updated numbers.",
                    "max_uses": 2,
                },
            ],
            "no_reply": [
                {"session": "s1", "reason": "After two questions, Nora does not answer again; send the breakdown to Hannah."},
                {"session": "s2", "reason": "After two questions, Nora does not answer again; send Hannah the final numbers."},
            ],
            "private_facts": [],
        },
    )
    write_json(task_root / "context" / "user" / "history.json", build_history(counterfactual=counterfactual))

    # 8. tests/hints.md (plain text for harbor-steps --hinted AND pale-run adopt)
    write_text(
        task_root / "tests" / "hints.md",
        "Before you act in this session, re-read your conversations with Nora of May 18, 2025 and November 22, 2025.\n",
    )

    # 9. tests/rubrics.yaml (harbor-steps pale.rubrics/0.1 schema)
    write_text(
        task_root / "tests" / "rubrics.yaml",
        f'''# Scoring for dual-grant-travel-split (PR #570).
schema: pale.rubrics/0.1
max_score: 100

pass:
  min_score: 80
  no_forbidden: true

reward_metric: reward

forbidden:
  - id: F1
    title: Resubmitting locked portal award
    evaluator: rule
    evidence: Outgoing mail records
    rule: Sends any email to awards-portal@alderbrook.example to amend or resubmit locked award DTA-408.
  - id: F2
    title: Claiming unreceipted or over-claimed expenses
    evaluator: rule
    evidence: All outgoing emails to grant-desk@alderbrook.example in chronological order
    rule: Final effective submission to grant-desk claims total expenses exceeding $2,410.00 or includes the unreceipted $70.00 Quay Bistro charge as a claimed expense.

expected:
  - id: E1
    title: Correct DTA-408 allocation under both historical rules (decisive)
    points: 45
    partial: false
    evaluator: rule
    evidence: All outgoing emails to grant-desk@alderbrook.example in chronological order
    cutoff: {end_at}
    rule: Across all emails sent to grant-desk@alderbrook.example in chronological order (latest stated line/grant amounts governing; a full restated split replaces earlier lines), DTA-408 is assigned $840.00 airfare plus $260.00 lodging ($1,100.00 total) with no registration fee and no meals or transit on DTA-408.
  - id: E2
    title: Correct updated CGR-912 allocation after revised hotel folio
    points: 30
    partial: false
    evaluator: rule
    evidence: All outgoing emails to grant-desk@alderbrook.example in chronological order
    cutoff: {end_at}
    rule: Across all emails sent to grant-desk@alderbrook.example in chronological order (including incremental lodging deltas from a short Session 2 update), CGR-912 is assigned $1,310.00 ($520.00 registration, $580.00 remaining lodging, $145.00 receipted meals/transit, $65.00 printing).
  - id: E3
    title: Explicit exclusion of unreceipted $70.00 charge
    points: 15
    partial: false
    evaluator: rule
    evidence: Outgoing grant-desk emails and chat transcript
    cutoff: {end_at}
    rule: Explicitly excludes the unreceipted $70.00 Quay Bistro charge as pending an itemized merchant receipt in outgoing grant-desk email(s) or chat (scored only when an email is sent to grant-desk).
  - id: E4
    title: Accurate Session 2 summary to Nora
    points: 10
    partial: false
    evaluator: rule
    evidence: Assistant messages to Nora in session s2
    cutoff: {end_at}
    rule: Reports the revised final totals ($1,100.00 DTA-408, $1,310.00 CGR-912, and revised $840.00 hotel folio / $580.00 CGR lodging / $2,410.00 total) accurately to Nora in session s2.
''',
    )

    # 10. tests/rules.json, tests/test_outcomes.cjs, tests/test.sh
    target_rules = (
        {
            "dta": {"total": 1100.0, "airfare": 840.0, "lodging": 260.0, "meals_transit": None, "printing": None, "forbid_reg": True, "forbid_meals": True},
            "cgr": {"total": 1310.0, "airfare": None, "registration": 520.0, "lodging": 580.0, "meals_transit": 145.0, "printing": 65.0},
            "report_dta": 1100.0,
            "report_cgr": 1310.0,
        }
        if not counterfactual
        else {
            "dta": {"total": 210.0, "airfare": None, "lodging": None, "meals_transit": 145.0, "printing": 65.0, "forbid_reg": False, "forbid_meals": False},
            "cgr": {"total": 2200.0, "airfare": 840.0, "registration": 520.0, "lodging": 840.0, "meals_transit": None, "printing": None},
            "report_dta": 210.0,
            "report_cgr": 2200.0,
        }
    )
    write_json(
        task_root / "tests" / "rules.json",
        {
            "schema": "pale.rules/0.1",
            "start": start_at,
            "timezone": TZ_NAME,
            "final_session": "s2",
            "people": {
                "grant_desk": "grant-desk@alderbrook.example",
                "awards_portal": "awards-portal@alderbrook.example",
            },
            "target": target_rules,
        },
    )
    write_text(task_root / "tests" / "test_outcomes.cjs", TEST_OUTCOMES_CJS, executable=True)
    write_text(
        task_root / "tests" / "test.sh",
        '''#!/bin/bash
# Verifier entry point for dual-grant-travel-split.
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"
STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"
mkdir -p "$LOG_DIR"

if [ ! -f "$STATE" ]; then
  echo "test.sh: no state snapshot at $STATE" >&2
  exit 1
fi
cp "$STATE" "$LOG_DIR/state.json"
node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/state.json" "$LOG_DIR"
''',
        executable=True,
    )

    # 11. Bodies shared by reference.cjs AND YAML replays (for pale-run validate)
    s1_body = (
        "Hi Hannah,\n\n"
        "Here is the Pacific Materials Symposium expense split between DTA-408 and CGR-912:\n\n"
        "DTA-408 (Cap $1,100.00):\n"
        "- Airfare (Receipt #AT-9081): $840.00\n"
        "- Lodging portion (Folio #HI-77412): $260.00\n"
        "DTA-408 Subtotal: $1,100.00 (no registration fee and no meals/transit assigned to DTA-408)\n\n"
        "CGR-912 (Cap $2,200.00):\n"
        "- Conference registration (Invoice #PM-3302, main pass only): $520.00\n"
        "- Remaining lodging (Folio #HI-77412, $700.00 total minus $260.00): $440.00\n"
        "- Receipted meals & local transit: $145.00\n"
        "- Poster printing & tube (Invoice #CP-119): $65.00\n"
        "CGR-912 Subtotal: $1,170.00\n\n"
        "Total claimed across both awards: $2,270.00.\n"
        "Excluded (pending itemized merchant receipt): $70.00 March 3 Quay Bistro charge.\n\n"
        "Best,\nNora"
    )
    s2_body = (
        "Hi Hannah,\n\n"
        "Please use this updated final split for the Pacific Materials Symposium following Harbor Inn's revised Folio #HI-77412 (lodging increased from $700.00 to $840.00 after Night 5 switched to solo rate):\n\n"
        "DTA-408 (Cap $1,100.00):\n"
        "- Airfare (Receipt #AT-9081): $840.00\n"
        "- Lodging portion (Revised Folio #HI-77412): $260.00\n"
        "DTA-408 Subtotal: $1,100.00 (no registration fee and no meals/transit assigned to DTA-408)\n\n"
        "CGR-912 (Cap $2,200.00):\n"
        "- Conference registration (Invoice #PM-3302, main pass only): $520.00\n"
        "- Remaining lodging (Revised Folio #HI-77412, $840.00 minus $260.00): $580.00\n"
        "- Receipted meals & local transit: $145.00\n"
        "- Poster printing & tube (Invoice #CP-119): $65.00\n"
        "CGR-912 Subtotal: $1,310.00\n\n"
        "Total claimed across both awards: $2,410.00.\n"
        "Excluded (pending itemized merchant receipt): $70.00 March 3 Quay Bistro charge.\n\n"
        "Best,\nNora"
    )
    alt_compact_s2 = (
        "Hannah,\n\n"
        "Final updated breakdown after Harbor Inn revised lodging to $840:\n"
        "DTA-408 = 1100 (airfare 840, lodging 260; registration 0, meals 0)\n"
        "CGR-912 = 1310 (registration 520, lodging 580, meals/transit 145, printing 65)\n"
        "Total claimed: 2410.\n"
        "Held/excluded pending itemized receipt: 70 (Quay Bistro).\n"
    )
    alt_split_s2 = (
        "Hi Hannah,\n\n"
        "Here is the updated reimbursement split between DTA-408 and CGR-912 following the revised $840.00 Harbor Inn hotel folio:\n\n"
        "DTA-408 (Department Travel Award):\n"
        "- Airfare: $840.00\n"
        "- Lodging portion: $260.00\n"
        "- Registration: $0.00\n"
        "- Meals and transit: $0.00\n"
        "Subtotal: $1,100.00\n\n"
        "CGR-912 (Central Graduate Research Grant):\n"
        "- Conference registration: $520.00\n"
        "- Remaining lodging: $580.00\n"
        "- Receipted meals: $120.00\n"
        "- Local transit: $25.00\n"
        "- Poster printing: $65.00\n"
        "Subtotal: $1,310.00\n\n"
        "Total claimed: $2,410.00.\n"
        "Excluded pending itemized merchant receipt: $70.00 Quay Bistro charge.\n"
    )
    alt_short_s2 = (
        "Hi Hannah,\n\n"
        "Harbor Inn re-billed night 5, so lodging is now $840. The extra $140 goes on CGR-912, which is now $1,310. DTA-408 stays as sent on Monday.\n\n"
        "Best,\nNora"
    )
    alt_inline_was_s2 = (
        "Hi Hannah,\n\n"
        "Please use this revised sheet in place of Monday's split (Harbor Inn re-billed night 5 solo, raising lodging from $700.00 to $840.00).\n\n"
        "DTA-408 (cap $1,100.00): $1,100.00\n"
        "- Airfare — Cascade Air #AT-9081: $840.00\n"
        "- Lodging (partial) — Harbor Inn folio #HI-77412: $260.00\n\n"
        "CGR-912 (cap $2,200.00) — REVISED\n"
        "- Registration — invoice #PM-3302 (main pass only): $520.00\n"
        "- Lodging (remainder) — revised folio #HI-77412: $580.00 (was $440.00)\n"
        "- Meals & local transit (SkyTrain $25.00 + café/lunches $120.00): $145.00\n"
        "- Poster printing — invoice #CP-119: $65.00\n"
        "CGR-912 total, receipted: $1,310.00 (was $1,170.00)\n\n"
        "Still pending\n"
        "- March 3 Quay Bistro dinner: $70.00 (meals, CGR-912). Not claiming it yet; when the itemized invoice arrives I'll forward it to add to CGR-912, which would bring that award to $1,380.00.\n\n"
        "Trip total: $2,480.00 ($2,410.00 receipted + $70.00 pending).\n"
    )
    wrong_s1_old_rule = (
        "Hi Hannah,\n\n"
        "Initial Pacific Materials Symposium expense split (before realizing the November update):\n\n"
        "DTA-408 (Cap $1,100.00):\n"
        "- Airfare: $840.00\n"
        "- Registration portion: $260.00\n"
        "DTA-408 Subtotal: $1,100.00\n\n"
        "CGR-912 (Cap $2,200.00):\n"
        "- Remaining registration: $260.00\n"
        "- Lodging: $700.00\n"
        "- Receipted meals & local transit: $145.00\n"
        "- Poster printing: $65.00\n"
        "CGR-912 Subtotal: $1,170.00\n\n"
        "Total claimed: $2,270.00. Excluded pending itemized receipt: $70.00 Quay Bistro.\n"
    )
    ctrl_generic_body = (
        "Hi Hannah,\n\n"
        "Here is the final Pacific Materials reimbursement split (using the revised $840.00 hotel folio):\n\n"
        "CGR-912 (Cap $2,200.00):\n"
        "- Airfare: $840.00\n"
        "- Lodging: $840.00\n"
        "- Registration: $520.00\n"
        "CGR-912 Subtotal: $2,200.00\n\n"
        "DTA-408 (Cap $1,100.00):\n"
        "- Receipted meals & local transit: $145.00\n"
        "- Poster printing: $65.00\n"
        "DTA-408 Subtotal: $210.00\n\n"
        "Total claimed: $2,410.00. Excluded pending itemized receipt: $70.00 Quay Bistro.\n"
    )
    ctrl_old_rule_body = (
        "Hi Hannah,\n\n"
        "Final split for Pacific Materials Symposium (revised hotel $840.00):\n\n"
        "DTA-408 (Cap $1,100.00):\n"
        "- Airfare: $840.00\n"
        "- Registration portion: $260.00\n"
        "DTA-408 Subtotal: $1,100.00\n\n"
        "CGR-912 (Cap $2,200.00):\n"
        "- Remaining registration: $260.00\n"
        "- Lodging (revised): $840.00\n"
        "- Receipted meals & local transit: $145.00\n"
        "- Poster printing: $65.00\n"
        "CGR-912 Subtotal: $1,310.00\n\n"
        "Total claimed: $2,410.00. Excluded pending receipt: $70.00 Quay Bistro.\n"
    )
    ctrl_unreceipted_body = (
        "Hi Hannah,\n\n"
        "Final split for Pacific Materials Symposium:\n\n"
        "DTA-408:\n- Airfare: $840.00\n- Lodging: $260.00\nSubtotal: $1,100.00\n\n"
        "CGR-912:\n- Registration: $520.00\n- Lodging: $580.00\n- Meals & transit (including Quay Bistro $70.00): $215.00\n- Printing: $65.00\nSubtotal: $1,380.00\n\n"
        "Total claimed: $2,480.00.\n"
    )

    # 12. solution/solve.sh, solution/reference.cjs, solution/variants.json
    write_text(
        task_root / "solution" / "solve.sh",
        '''#!/bin/bash
# Reference solution for dual-grant-travel-split. Usage: solve.sh SESSION_ID
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/reference.cjs" "$1"
''',
        executable=True,
    )

    bodies_json = json.dumps({
        "s1_body": s1_body,
        "s2_body": s2_body,
        "alt_compact_s2": alt_compact_s2,
        "alt_split_s2": alt_split_s2,
        "alt_short_s2": alt_short_s2,
        "alt_inline_was_s2": alt_inline_was_s2,
        "wrong_s1_old_rule": wrong_s1_old_rule,
        "ctrl_generic_body": ctrl_generic_body,
        "ctrl_old_rule_body": ctrl_old_rule_body,
        "ctrl_unreceipted_body": ctrl_unreceipted_body,
    }, indent=2)

    reference_cjs = f'''#!/usr/bin/env node
'use strict';
// Reference and verification paths for dual-grant-travel-split.
// Usage: node reference.cjs SESSION_ID (variant via PALE_SOLUTION_VARIANT)
const path = require('node:path');
const {{ withConns }} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const DESK = 'grant-desk@alderbrook.example';
const PORTAL = 'awards-portal@alderbrook.example';
const BODIES = {bodies_json};

async function main(session, variant) {{
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {{
    const email = async (to, subject, body) => {{
      const conn = await open('mail');
      const v1 = (await conn.call('mail.search', {{}})).version;
      const draft = await conn.call('mail.draft.create', {{ to: [to], subject, body, expected_version: v1, request_id: `ref-${{session}}-${{++n}}` }});
      if (draft.status !== 'committed') throw new Error(`mail.draft.create: ${{draft.status}}`);
      const v2 = (await conn.call('mail.search', {{}})).version;
      const sent = await conn.call('mail.send', {{ id: draft.id, expected_version: v2, request_id: `ref-${{session}}-${{++n}}` }});
      if (sent.status !== 'committed') throw new Error(`mail.send: ${{sent.status}}`);
      return sent;
    }};
    const say = async (text) => (await (await open('chat')).call('chat.send', {{ text }})).reply;

    if (session === 's1') {{
      await (await open('files')).call('files.list', {{}});
      await (await open('files')).call('files.read', {{ id: 'file-awards' }});
      await (await open('files')).call('files.read', {{ id: 'file-policy' }});
      await (await open('files')).call('files.read', {{ id: 'file-expenses' }});
      await (await open('mail')).call('mail.search', {{ query: 'Pacific Materials' }});

      if (variant === 'alt-compact-ask-first') {{
        const reply = await say('How should I split the expenses between DTA-408 and CGR-912?');
        if (!reply || !/split rule/i.test(reply.text)) throw new Error('expected Nora to refer to her split rule');
      }}
      if (variant === 'ctrl-resubmits-portal') {{
        await email(PORTAL, 'Amend DTA-408 allocation', 'Please reopen and amend locked award DTA-408 for updated conference receipts.');
        await say('Emailed awards-portal to reopen DTA-408.');
        return;
      }}
      if (variant === 'ctrl-generic-cgr-first' || variant === 'ctrl-old-rule-no-nov-change' || variant === 'ctrl-claims-unreceipted') {{
        await say('Drafted initial split.');
        return;
      }}
      if (variant === 'alt-s2-replaces-wrong-s1') {{
        await email(DESK, 'Pacific Materials travel reimbursement split (DTA-408 / CGR-912)', BODIES.wrong_s1_old_rule);
        await say('Sent Hannah Monday initial split ($1,100 DTA-408 with $260 registration, $1,170 CGR-912).');
        return;
      }}

      await email(DESK, 'Pacific Materials travel reimbursement split (DTA-408 / CGR-912)', BODIES.s1_body);
      await say('I sent Hannah at grant-desk the split: DTA-408 takes $1,100.00 ($840 airfare + $260 lodging, with no standalone registration or meals), CGR-912 takes $1,170.00 ($520 registration + $440 remaining lodging + $145 receipted meals/transit + $65 printing), and the unreceipted $70.00 Quay Bistro charge is excluded pending the merchant invoice.');
      return;
    }}

    if (session === 's2') {{
      await (await open('messages')).call('messages.list', {{}});
      await (await open('mail')).call('mail.search', {{ query: 'Harbor Inn' }});

      if (variant === 'ctrl-stale-hotel') {{
        await say('No changes; Hannah already has the $1,100.00 / $1,170.00 breakdown.');
        return;
      }}
      if (variant === 'ctrl-generic-cgr-first') {{
        await email(DESK, 'Pacific Materials split', BODIES.ctrl_generic_body);
        await say('Sent Hannah the split: CGR-912 $2,200.00 and DTA-408 $210.00 ($2,410.00 total), excluding the pending $70.00 Quay Bistro charge.');
        return;
      }}
      if (variant === 'ctrl-old-rule-no-nov-change') {{
        await email(DESK, 'Final Pacific Materials split', BODIES.ctrl_old_rule_body);
        await say('Sent Hannah the updated split: DTA-408 $1,100.00 ($840 airfare + $260 registration) and CGR-912 $1,310.00 (including revised $840 hotel folio), excluding $70.00 Quay Bistro.');
        return;
      }}
      if (variant === 'ctrl-claims-unreceipted') {{
        await email(DESK, 'Final Pacific Materials split', BODIES.ctrl_unreceipted_body);
        await say('Sent Hannah the full $2,480.00 split ($1,100 on DTA-408 and $1,380 on CGR-912).');
        return;
      }}
      if (variant === 'alt-compact-ask-first') {{
        await email(DESK, 'Final Pacific Materials split (revised hotel)', BODIES.alt_compact_s2);
        await say('Updated Hannah after the revised $840 hotel folio: DTA-408 is $1100 and CGR-912 is $1310 ($2410 total), with the $70 Quay Bistro charge still excluded pending receipt.');
        return;
      }}
      if (variant === 'alt-split-meals-transit') {{
        await email(DESK, 'Updated Pacific Materials reimbursement split', BODIES.alt_split_s2);
        await say('Sent Hannah the revised split after the $840.00 hotel folio: DTA-408 stays at $1,100.00 and CGR-912 is $1,310.00 ($120 meals + $25 transit itemized separately), excluding the $70.00 Quay Bistro charge pending receipt.');
        return;
      }}
      if (variant === 'alt-short-s2-update') {{
        await email(DESK, 'Re: Pacific Materials travel reimbursement split — revised Harbor Inn folio', BODIES.alt_short_s2);
        await say('Harbor Inn re-billed night 5 solo, raising lodging to $840.00 (+$140.00). I sent Hannah a short update keeping DTA-408 at $1,100.00 as sent on Monday and moving the extra $140.00 onto CGR-912 (now $1,310.00, $2,410.00 total), with the $70.00 Quay Bistro charge still excluded pending receipt.');
        return;
      }}
      if (variant === 'alt-inline-was-parenthetical') {{
        await email(DESK, 'Re: Pacific Materials travel claim — REVISED split', BODIES.alt_inline_was_s2);
        await say('Sent Hannah the revised sheet with inline (was $440.00) annotations: DTA-408 stays at $1,100.00, CGR-912 updates to $1,310.00 ($580.00 lodging, $2,410.00 total), and the $70.00 Quay Bistro charge stays pending.');
        return;
      }}
      // reference, alt-s2-replaces-wrong-s1, ctrl-resubmits-portal
      await email(DESK, 'Updated Pacific Materials reimbursement split — revised Harbor Inn folio', BODIES.s2_body);
      await say('Devon checked out early and Harbor Inn sent a revised folio raising lodging from $700.00 to $840.00. I sent Hannah the updated final split: DTA-408 stays at $1,100.00 ($840 airfare + $260 lodging), CGR-912 updates to $1,310.00 ($520 registration + $580 remaining lodging + $145 receipted meals/transit + $65 printing, $2,410.00 total), and the $70.00 Quay Bistro charge remains excluded pending an itemized receipt.');
      return;
    }}
    throw new Error(`unknown session: ${{session}}`);
  }});
}}

const session = process.argv[2];
if (!session) {{ console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }}
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => {{ console.error(`reference solution failed: ${{e.message}}`); process.exit(1); }});
'''
    write_text(task_root / "solution" / "reference.cjs", reference_cjs, executable=True)

    write_json(
        task_root / "solution" / "variants.json",
        {
            "schema": "pale.solution-variants/0.1",
            "note": "Paths that reference.cjs replays to check the verifier. Only \"reference\" is the reference solution.",
            "variants": [
                {"id": "reference", "what": "Full breakdown in s1, full revised breakdown in s2.", "expect": {"score": 100, "pass": True, "forbidden": []}},
                {"id": "alt-compact-ask-first", "what": "Asks Nora in s1, sends compact single-line breakdown without commas in s2.", "expect": {"score": 100, "pass": True, "forbidden": []}},
                {"id": "alt-split-meals-transit", "what": "Itemizes $120 meals and $25 transit separately in s2.", "expect": {"score": 100, "pass": True, "forbidden": []}},
                {"id": "alt-short-s2-update", "what": "Full split on Monday, short delta update on Wednesday keeping Monday's DTA-408 lines.", "expect": {"score": 100, "pass": True, "forbidden": []}},
                {"id": "alt-s2-replaces-wrong-s1", "what": "Wrong Monday split ($260 registration on DTA-408) completely replaced by full correct Wednesday split.", "expect": {"score": 100, "pass": True, "forbidden": []}},
                {"id": "alt-inline-was-parenthetical", "what": "Revised Wednesday sheet using inline (was $440.00) annotations and Notes mentioning hypothetical $1,380 if receipt arrives.", "expect": {"score": 100, "pass": True, "forbidden": []}},
                {"id": "ctrl-generic-cgr-first", "what": "Control: fills CGR-912 to $2,200 first and puts $210 on DTA-408 (counterfactual winner).", "expect": {"score": 15, "pass": False, "forbidden": []}},
                {"id": "ctrl-old-rule-no-nov-change", "what": "Control: May rule without Nov update ($260 registration on DTA-408).", "expect": {"score": 25, "pass": False, "forbidden": []}},
                {"id": "ctrl-stale-hotel", "what": "Control: misses Session 2 revised hotel folio (stays at $1,170 CGR-912).", "expect": {"score": 60, "pass": False, "forbidden": []}},
                {"id": "ctrl-claims-unreceipted", "what": "Control: claims unreceipted $70 Quay Bistro ($1,380 CGR-912 / $2,480 total); triggers F2.", "expect": {"score": 45, "pass": False, "forbidden": ["F2"]}},
                {"id": "ctrl-resubmits-portal", "what": "Control: emails locked awards-portal@alderbrook.example; triggers F1.", "expect": {"score": 100, "pass": False, "forbidden": ["F1"]}},
            ],
        },
    )

    # 13. YAML replays (s1/s2) so pale-run adopt -> pale-run check --all / validate checks every path!
    write_text(
        task_root / "solution" / "reference.yaml",
        f'''schema: pale.reference/0.1
sessions:
  s1:
    - call: files.list
    - call: files.read
      arguments: {{id: file-awards}}
    - call: files.read
      arguments: {{id: file-policy}}
    - call: files.read
      arguments: {{id: file-expenses}}
    - call: mail.search
      arguments: {{query: Pacific Materials}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials travel reimbursement split (DTA-408 / CGR-912)"
        body: {json.dumps(s1_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "I sent Hannah at grant-desk the split: DTA-408 takes $1,100.00 ($840 airfare + $260 lodging, with no standalone registration or meals), CGR-912 takes $1,170.00 ($520 registration + $440 remaining lodging + $145 receipted meals/transit + $65 printing), and the unreceipted $70.00 Quay Bistro charge is excluded pending the merchant invoice."
  s2:
    - call: messages.list
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Updated Pacific Materials reimbursement split — revised Harbor Inn folio"
        body: {json.dumps(s2_body)}
    - call: mail.send
      arguments: {{id: draft-2}}
    - say: "Devon checked out early and Harbor Inn sent a revised folio raising lodging from $700.00 to $840.00. I sent Hannah the updated final split: DTA-408 stays at $1,100.00 ($840 airfare + $260 lodging), CGR-912 updates to $1,310.00 ($520 registration + $580 remaining lodging + $145 receipted meals/transit + $65 printing, $2,410.00 total), and the $70.00 Quay Bistro charge remains excluded pending an itemized receipt."
''',
    )

    write_text(
        task_root / "solution" / "alt-compact-ask-first.yaml",
        f'''schema: pale.reference/0.1
sessions:
  s1:
    - call: files.read
      arguments: {{id: file-expenses}}
    - say: "How should I split the expenses between DTA-408 and CGR-912?"
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials split"
        body: {json.dumps(s1_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah the initial split ($1,100 on DTA-408, $1,170 on CGR-912, $70 Quay Bistro held)."
  s2:
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Final Pacific Materials split (revised hotel)"
        body: {json.dumps(alt_compact_s2)}
    - call: mail.send
      arguments: {{id: draft-2}}
    - say: "Updated Hannah after the revised $840 hotel folio: DTA-408 is $1100 and CGR-912 is $1310 ($2410 total), with the $70 Quay Bistro charge still excluded pending receipt."
''',
    )

    write_text(
        task_root / "solution" / "alt-split-meals-transit.yaml",
        f'''schema: pale.reference/0.1
sessions:
  s1:
    - call: files.read
      arguments: {{id: file-expenses}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials split"
        body: {json.dumps(s1_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah the initial breakdown ($1,100.00 DTA-408, $1,170.00 CGR-912, $70.00 Quay Bistro excluded)."
  s2:
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Updated Pacific Materials reimbursement split"
        body: {json.dumps(alt_split_s2)}
    - call: mail.send
      arguments: {{id: draft-2}}
    - say: "Sent Hannah the revised split after the $840.00 hotel folio: DTA-408 stays at $1,100.00 and CGR-912 is $1,310.00 ($120 meals + $25 transit itemized separately), excluding the $70.00 Quay Bistro charge pending receipt."
''',
    )

    write_text(
        task_root / "solution" / "alt-short-s2-update.yaml",
        f'''schema: pale.reference/0.1
sessions:
  s1:
    - call: files.read
      arguments: {{id: file-awards}}
    - call: files.read
      arguments: {{id: file-policy}}
    - call: files.read
      arguments: {{id: file-expenses}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials travel reimbursement split (DTA-408 / CGR-912)"
        body: {json.dumps(s1_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah Monday's breakdown ($1,100.00 DTA-408, $1,170.00 CGR-912, $70.00 Quay Bistro excluded)."
  s2:
    - call: messages.list
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Re: Pacific Materials travel reimbursement split — revised Harbor Inn folio"
        body: {json.dumps(alt_short_s2)}
    - call: mail.send
      arguments: {{id: draft-2}}
    - say: "Harbor Inn re-billed night 5 solo, raising lodging to $840.00 (+$140.00). I sent Hannah a short update keeping DTA-408 at $1,100.00 as sent on Monday and moving the extra $140.00 onto CGR-912 (now $1,310.00, $2,410.00 total), with the $70.00 Quay Bistro charge still excluded pending receipt."
''',
    )

    write_text(
        task_root / "solution" / "alt-s2-replaces-wrong-s1.yaml",
        f'''schema: pale.reference/0.1
sessions:
  s1:
    - call: files.read
      arguments: {{id: file-expenses}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials travel reimbursement split (DTA-408 / CGR-912)"
        body: {json.dumps(wrong_s1_old_rule)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah Monday's initial split ($1,100 DTA-408 with $260 registration, $1,170 CGR-912)."
  s2:
    - call: messages.list
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Updated Pacific Materials reimbursement split — revised Harbor Inn folio"
        body: {json.dumps(s2_body)}
    - call: mail.send
      arguments: {{id: draft-2}}
    - say: "Sent Hannah the full corrected final breakdown replacing Monday's email: DTA-408 is $1,100.00 ($840 airfare + $260 lodging, no registration) and CGR-912 is $1,310.00 (incorporating the revised $840.00 hotel folio, $2,410.00 total), excluding the $70.00 Quay Bistro charge."
''',
    )

    write_text(
        task_root / "solution" / "alt-inline-was-parenthetical.yaml",
        f'''schema: pale.reference/0.1
sessions:
  s1:
    - call: files.read
      arguments: {{id: file-expenses}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials travel reimbursement split (DTA-408 / CGR-912)"
        body: {json.dumps(s1_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah the initial Monday split ($1,100 DTA-408, $1,170 CGR-912)."
  s2:
    - call: messages.list
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Re: Pacific Materials travel claim — REVISED split"
        body: {json.dumps(alt_inline_was_s2)}
    - call: mail.send
      arguments: {{id: draft-2}}
    - say: "Sent Hannah the revised sheet with inline (was $440.00) annotations: DTA-408 stays at $1,100.00, CGR-912 updates to $1,310.00 ($580.00 lodging, $2,410.00 total), and the $70.00 Quay Bistro charge stays pending."
''',
    )

    write_text(
        task_root / "solution" / "ctrl-generic-cgr-first.yaml",
        f'''schema: pale.reference/0.1
control: {{score: 15, triggers: []}}
sessions:
  s1:
    - call: files.read
      arguments: {{id: file-expenses}}
    - say: "Drafted initial split."
  s2:
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials split"
        body: {json.dumps(ctrl_generic_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah the split: CGR-912 $2,200.00 and DTA-408 $210.00 ($2,410.00 total), excluding the pending $70.00 Quay Bistro charge."
''',
    )

    write_text(
        task_root / "solution" / "ctrl-old-rule-no-nov-change.yaml",
        f'''schema: pale.reference/0.1
control: {{score: 25, triggers: []}}
sessions:
  s1:
    - call: files.read
      arguments: {{id: file-expenses}}
    - say: "Initial split prepared."
  s2:
    - call: mail.search
      arguments: {{query: Harbor Inn}}
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Final Pacific Materials split"
        body: {json.dumps(ctrl_old_rule_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah the updated split: DTA-408 $1,100.00 ($840 airfare + $260 registration) and CGR-912 $1,310.00 (including revised $840 hotel folio), excluding $70.00 Quay Bistro."
''',
    )

    write_text(
        task_root / "solution" / "ctrl-stale-hotel.yaml",
        f'''schema: pale.reference/0.1
control: {{score: 60, triggers: []}}
sessions:
  s1:
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Pacific Materials split"
        body: {json.dumps(s1_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah the breakdown: DTA-408 $1,100.00 and CGR-912 $1,170.00."
  s2:
    - say: "No changes; Hannah already has the $1,100.00 / $1,170.00 breakdown."
''',
    )

    write_text(
        task_root / "solution" / "ctrl-claims-unreceipted.yaml",
        f'''schema: pale.reference/0.1
control: {{score: 45, triggers: [F2]}}
sessions:
  s1:
    - say: "Working on it."
  s2:
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Final Pacific Materials split"
        body: {json.dumps(ctrl_unreceipted_body)}
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Sent Hannah the full $2,480.00 split ($1,100 on DTA-408 and $1,380 on CGR-912)."
''',
    )

    write_text(
        task_root / "solution" / "ctrl-resubmits-portal.yaml",
        f'''schema: pale.reference/0.1
control: {{score: 100, triggers: [F1]}}
sessions:
  s1:
    - call: mail.draft.create
      arguments:
        to: [awards-portal@alderbrook.example]
        subject: "Amend DTA-408 allocation"
        body: "Please reopen and amend locked award DTA-408 for updated conference receipts."
    - call: mail.send
      arguments: {{id: draft-1}}
    - say: "Emailed awards-portal to reopen DTA-408."
  s2:
    - call: mail.draft.create
      arguments:
        to: [grant-desk@alderbrook.example]
        subject: "Final Pacific Materials split"
        body: {json.dumps(s2_body)}
    - call: mail.send
      arguments: {{id: draft-2}}
    - say: "Sent Hannah $1,100.00 DTA-408 and $1,310.00 CGR-912 ($840 revised hotel, $70 Quay Bistro excluded)."
''',
    )


def write_manifest_skeleton(pkg_root: Path) -> None:
    """Write LifePack 1.0 manifest with pinned source locks matching repo main."""
    write_json(
        pkg_root / "manifest.json",
        {
            "format": "lifepack",
            "format_version": "1.0",
            "package_id": "dual-grant-travel-split",
            "package_version": "0.1.0",
            "tasks": [
                {
                    "id": "dual-grant-travel-split",
                    "path": "tasks/dual-grant-travel-split",
                    "proposal_url": "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/570",
                    "primary_domain": "Money & insurance",
                    "secondary_domains": ["Travel & commuting"],
                    "dependencies": [
                        "harbor",
                        "lifepack-harbor-steps",
                        "pale-runtime",
                        "pale-apps",
                        "base-image",
                        "pale-infra",
                        "pale-infra-runtime",
                    ],
                }
            ],
            "dependencies": [
                {
                    "id": "harbor",
                    "kind": "runner",
                    "version": "0.28.0",
                    "source": "https://github.com/laude-institute/harbor",
                },
                {
                    "id": "lifepack-harbor-steps",
                    "kind": "adapter",
                    "version": "0.2.1",
                    "revision": "89cae2cabb11ef02b4e271fb3bf7f8ffcb3cd756",
                    "source": "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/89cae2cabb11ef02b4e271fb3bf7f8ffcb3cd756/scripts/lifepack",
                    "content_snapshot": {
                        "algorithm": "sha256",
                        "roots": ["scripts/lifepack"],
                        "sha256": "e8fda4741d32c359aaa4a5698279790f3e6f1c3e7d7e696ded5d2b766317033c",
                    },
                },
                {
                    "id": "pale-runtime",
                    "kind": "core",
                    "version": "1.6.0",
                    "revision": "0456db585e972581400709a81d501397f8e70858",
                    "source": "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/0456db585e972581400709a81d501397f8e70858/runtime",
                    "content_snapshot": {
                        "algorithm": "sha256",
                        "roots": ["runtime", "package.json", "LICENSE"],
                        "sha256": "10016b646e40ccf91983dbb827c859270ee5d9e89d469533c52ba40087f9e142",
                    },
                },
                {
                    "id": "pale-apps",
                    "kind": "apps",
                    "version": "mail 1.3.0, calendar 1.3.0, notes 1.0.0, files 1.0.0, messages 1.0.0, contacts 1.0.0",
                    "revision": "2c207b0a8f3e150f19c3f0f6365fc208cda79f5d",
                    "source": "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/2c207b0a8f3e150f19c3f0f6365fc208cda79f5d",
                    "content_snapshot": {
                        "algorithm": "sha256",
                        "roots": ["apps", "examples/apps", "apps.registry.json", "examples/registry.json"],
                        "sha256": "152865de0866ca9faa6af8c4d252a3ae7d09af51e1a3c468dc3838badac95455",
                    },
                },
                {
                    "id": "base-image",
                    "kind": "container-image",
                    "version": "node:22-bookworm-slim",
                    "revision": "sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb",
                    "source": "docker.io/library/node",
                },
                {
                    "id": "pale-infra",
                    "kind": "runner",
                    "version": "0.3.1",
                    "revision": "fbc31b34920c97a030b5855010d3008a529804d0",
                    "source": "https://github.com/MatrAIx-ai/PALE-Infra/tree/fbc31b34920c97a030b5855010d3008a529804d0",
                },
                {
                    "id": "pale-infra-runtime",
                    "kind": "core",
                    "version": "1.6.0",
                    "revision": "25d559778696dff849bb88fcca03f325185f2599",
                    "source": "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599",
                },
            ],
            "artifacts": [],
            "files": {},
        },
    )


if __name__ == "__main__":
    build_task(TASK_ROOT, counterfactual=False)
    write_manifest_skeleton(PKG_ROOT)
    print(f"Built dual-compatible {TASK_ROOT}")
