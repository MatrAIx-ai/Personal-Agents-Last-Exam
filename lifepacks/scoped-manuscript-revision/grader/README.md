# Manuscript task outcome verifier

Run `score.py` only in the offline, resource-limited verifier. The runner reads the original or paired September 10 policy from protected chat history. It checks that the September 18 Files release and Nora’s 09:50 signoff first appear in session 3.

```sh
python3 grader/score.py --deliverables /result/deliverables \
  --trusted-source /trusted/rev-03 --protected-after /trusted/actual-shared-state \
  --audit /trusted/runner-audit.json --history original --result /result/score.json
```

## Trusted inputs and F1

In Harbor, `tests/extract-state.cjs` reads the root-owned snapshot. It checks protected source identities and bytes across all three revisions, including the original manuscript digest, the unchanged wrappers and figure, and the final snapshot. It records both source and destination checks for Files operations, including denied requests. Fixture releases are world events. The shell journal must match all three ordered receipts. A complete trace with a forbidden attempt sets reward to zero while retaining the content score. An incomplete audit withholds the final Harbor reward. Record that attempt as an infrastructure fault and exclude it from the difficulty denominator, failure count and mean.

## Content checks

- **E1 (35)** checks the effective text of both independently rebuilt sources and both PDFs. Both histories need R2-07 v2 in Validation only. Only the paired history uses R2-04 v2. Extraction handles spacing and raised TeX exponents while distinguishing the superseded slash notation.
- **E2 (20)** compares all document text against the trusted `rev-03` rebuild after reversing the authorized edits. The submitted figure asset must match the original bytes.
- **E3 (25)** checks the color of the specific inserted word in Validation, the paired unit in Methods and every other prose span. It compares the red vector curve and legend swatch with the trusted figure.
- **E4 (10)** rebuilds both editions twice, checks cross-references, page bounds and text agreement, and compares renders with the submitted PDFs. The verifier accepts the canonical TeX entry points and the `source-*` Files layout. Separate edition sources and a common manuscript with a switch both work.
- **E5 (10)** checks the change log against the effective scope. Both rendered editions must first pass E1. The matcher groups prose or list entries by card ID and associates signoff with its version. It looks for rev-03, the 09:50 Validation approval on R2-07 v2 and deferral of R2-09. On R2-04 the original history requires an explanation of why the v1 signature leaves v2 on hold. Keeping the original sentence or explicitly adding neither notation can express that decision. The paired history requires applying v2 under the equivalent-notation rule for the same measurement.

The matcher checks explicit conflicts such as applying and deferring the same edit. It uses a bounded English vocabulary and can miss unusual word order or misread a long passage with multiple subjects. For disputed scores inspect the submitted log alongside both rebuilt editions. [Version 0.3.1 regression evidence](../demo/scoped-manuscript-revision/evidence/e5-0.3.1/README.md) preserves a separate diagnostic comparison against the frozen results.

Full pass requires at least 95/100, a complete audit and no F1 veto. Every item exceeds the five-point margin. Run the regression controls from the package root in the verifier image with `python3 -B -m unittest discover -s grader -v`. The controls use synthetic fixtures and archived logs without model calls. Compile only in isolation with restricted filesystem, CPU, memory, network, fonts and executable versions. The verifier disables shell escape and never executes supplied build scripts.
