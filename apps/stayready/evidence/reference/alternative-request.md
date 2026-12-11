# Requested review of private booking states

The [December 5 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44#issuecomment-7428376586) asks for real workflow pairs. Please review the [current layout evidence](../layout/README.md), including the original Premier Inn pages, supplemental guest portals and manual reply pairs. No alternative has been approved yet.

The public Premier Inn booking flow exposes hotel information, the gallery, location and breakfast options. Opening a real guest’s management or message history requires a booking. We did not create or look up a real reservation. The [earlier guide and video captures](README.md) show context only. A FAQ, login page or calendar cannot stand in for a submitted request or a hotel reply.

Please decide whether the following evidence is sufficient where the original private states cannot be reached.

* For the guest overview, request inbox, selection, preview and receipt, the layout report compares public guest interfaces. The products are named on each pair. The receipt is evidence of a pending request only.
* For correspondence, the Upstay guest demo supplies a guest request, a front desk acknowledgment and a separate publisher-provided restaurant confirmation. The last example illustrates how a response specifies terms. It does not establish that Premier Inn confirms late check-in this way.
* For exact change, cancellation, withdrawal, access outage and partial breakfast states, the [browser sequence](../browser.md) shows the submitted details, the subsequent response and the state observed via [MCP](../runs/mcp-flow.json). See the [request](../runs/browser/08-request-sent.png), [partial reply](../runs/browser/25-breakfast-partial-reply.png) and [remaining obligation](../runs/browser/28-clear-need-result.png). The layout index records which original comparisons remain unavailable. Local tests cannot supply an original-product similarity score.

Please identify any missing original product and state if a substitution is insufficient. This request concerns only the comparison source for those states. Functional and data acceptance remain separate.
