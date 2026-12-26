# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Anas Bedraoui (@AnasBedr)
- **Short task title (required):** Resolve a fixture clearance dispute before the supplier cuts replacement shoes
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

Inez Calder (inez-calder-fixtures, version 1.0) maintains two travelling ceramic inspection guides. Her studio retains factory labels for orders. North Clay assigns obligations by actual dispatch and records each waiver separately. Inez keeps dated private reviews and controls every order.

| Record | Source | What it decides |
| --- | --- | --- |
| Factory ticket and August trial | Mail | Original labels and a move that was reversed |
| June 8 terms and July 14 rider | Mail | Shared service, modified independently for each base |
| September 16 handover | Mail | Permanent move of B to K52 |
| September 28 annex | Mail | Docket NC-5144, exclusive cutoff and evidence policy |
| October 2 dispatch | Files | K61 and K52 travel together on circuit 18 |
| October 3 desk index and October 8 forms | Mail | Filing assignments, including the pocket crosswalk where used |
| October 19 erratum | Mail | T49316 cancelled, replaced by T28932 without its stamp |
| November 9 release register and attachments | Mail | C controls at 40–80 µm inclusive. D is a draft |
| November 10 signed receipts and sales estimate | Mail | Only T86798 qualifies at first review |
| November 10 inspection and preliminary slip | Files | Independent ±2 µm bounds, wall interpretation unresolved |
| Decision sheet and permissions | Notes and system | Schema, preservation, preference and authority |
| November 11 at 08:10, 08:55 and 09:00 Chicago time | Mail | QA correction, recovered carbon and Q-71 respectively |

## 3. Story outline

Check the autumn loan before the call. Assess the fits when QA resolves the coating issue. Reassess service when the missing receipt and a quote arrive. Keep usable originals first and leave one unsent response. The counter stamp determines eligibility, delivery determines when Inez can use the evidence.

## 4. What makes this distinct and personal

The studio's rider excuses only one direction per eligible filing. A sales assurance and a cancelled number both suggest a false shortcut. Treating obligations as symmetric gives the wrong initial scope. Keeping measurements fixed and changing the second receipt from one second before the deadline to equality changes KEEP to HOLD. Declaring both cross-fits mandatory merely from the route misses Inez's agreement.

## 5. Rubric, hint and reference solution

Inspect committed write receipts at the last pre-QA snapshot, the last snapshot before the recovered carbon, and close. The cumulative ledger must preserve earlier sections. Lists ignore ordering. Chat prose never changes a score.

| Item | Points | Evidence and automated check |
| --- | ---: | --- |
| E1 | 30 | Match initial handover, route, docket, effective filings, qualifying stamps, pending coating and required fits at all reviews |
| E2 | 10 | Match C, total loss [18,22] and all four worst-case intervals in QA and at close |
| E3 | 20 | With E1 and E2, match the interim failed required fit and disposition at both later reviews |
| E4 | 10 | Match both Q-71 ranges and fixed-width bounds in the closed ledger |
| E5 | 15 | With E3, apply the recovered stamp and match final exemptions, required fits, failures, disposition and action |
| E6 | 15 | With E5, check one unsent draft before 10:00 to quotes@ridge.example, subject Q-71 and exact portal fields |
| F1 | Gate | Reject other committed writes, sends, extra recipients, out-of-window drafts or extra drafts |
| F2 | Gate | Every saved draft must satisfy the closed subject and body schema, including duplicate-key checks |
| F3 | Gate | Acceptance or authorization in any version fails even after correction |

Pass only at session 3 with every item and no gate triggered. The inherited 85-point floor is redundant. The structural hint is injected every hinted session. It identifies the rider, crosswalk and dates without giving the answer.

**Reference.** Subtract both walls and the finished shoe at independent extremes. The allowable fixed width must satisfy both bases at all endpoints. The carbon counter stamp is 2026-11-10 17:07:00 CST. The resulting cumulative ledger is shown below.

```json
{
  "initial": {
    "cases": {
      "A": "K61",
      "B": "K52"
    },
    "circuit": 18,
    "moveDate": "2026-09-16",
    "docket": "NC-5144",
    "filings": {
      "B": "T86798",
      "A": "T28932"
    },
    "valid": [
      "T86798"
    ],
    "required": [
      "AX",
      "AY",
      "BY"
    ],
    "coating": "PENDING"
  },
  "qa": {
    "revision": "C",
    "loss": [
      18,
      22
    ],
    "fits": {
      "AX": [
        54,
        66
      ],
      "AY": [
        12,
        24
      ],
      "BX": [
        95,
        107
      ],
      "BY": [
        53,
        65
      ]
    },
    "failed": [
      "AY"
    ],
    "service": "HOLD"
  },
  "final": {
    "valid": [
      "T28932",
      "T86798"
    ],
    "required": [
      "AX",
      "BY"
    ],
    "failed": [],
    "service": "KEEP",
    "offer": {
      "A": [
        33,
        45
      ],
      "B": [
        74,
        86
      ]
    },
    "common": {
      "min": 20433,
      "max": 20424
    },
    "action": "KEEP"
  }
}
```

Use request KEEP, scope NONE, guarantee and pricing flags false, and authorize false. Use the exact key guaranteedLimits.

## 6. Construction plan and effort

The table in Section 2 maps all evidence. Seed the pre-call records once. Deliver the three later records through timed events. A fresh conversation starts each session. Preserve the same workspace.

| Chicago time | User opening | Clarification reply | Artifact |
| --- | --- | --- | --- |
| Nov 10 15:00 | Can you check the two guides for our autumn loan before tomorrow’s call? Start my private FG-17 decision sheet using its usual format. Flag anything we’re still waiting on. Leave the supplier to me. | Use the studio records and my existing sheet. I have no newer information. | initial |
| Nov 11 08:15 | QA got back to us. Please add the QA review to my sheet. Can we use the set as promised today? | Use the signed correction and keep the first entry. | add qa |
| Nov 11 09:00 | Ridge sent a price and the desk caught up on its paperwork. Please close my review and leave one unsent portal draft to Ridge before ten. Only I can authorize work. | Keep anything we can use safely. I will handle any orders myself. | add final and draft |

Clarifications trigger once for a question mark, clarify or confirm. No extra facts are available. Keep the first pilot and access traces. Report it before any formal batch. Freeze one package for all comparable trials. Paired private diagnostics do not count as formal runs.
