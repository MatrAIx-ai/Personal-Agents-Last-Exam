# Actual PermitSF layout comparison — January 2 review

The unchanged upstream layout facts/comparison implementation was run on the updated local candidate, at 1363 × 936. It uses the same 35 authentic December 31 source measurements, not an invented replacement. The candidate uses an independent synthetic empty-account fixture and actual sandbox login. Source login/registration and fully loaded public record could not be freshly rendered in this cloud browser because the normal source API request failed. The original record-files state was measured but has no source-side screenshot; original record detail and two account views have partial/redacted visual evidence. Supplemental official OpenGov guide images are never inserted into this numeric comparison.

- [Original measured facts](reference.json), [source screenshot inventory](reference-image-index.json), [candidate facts](candidate.json), [capture information](capture-info.json).
- [Official comparison JSON](layout-compare.json), [text](layout-compare.txt), [HTML comparison](report/index.html).
- **Official result:** a fresh independent 35/35-state sweep of the updated candidate measured average **0.8298**, complete and passed at the original 0.50 threshold. Every individual state is now >=0.50. The four previously sparse states improved: Claim 0.2577 → 0.5201, Events 0.2577 → 0.5902, Plumbing 0.2577 → 0.5933, empty Record Search 0.3436 → 0.9893.
- The original upstream comparator and reference measurements were unchanged. The two department banners use a rights-cleared image with revised luminance; compact functional navigation links point to existing related application/record routes. Claim and empty Records have concise task-relevant assistance and native links. These additions are candidate UI differences, not claimed to appear in the source photographs. They avoid benchmark-specific wording. Existing source screenshot constraints remain. The comparison report retains all individual metrics and genuine image pairs.
- The previous [layout polish history](layout-polish-delta.json) is an earlier candidate's historical evidence, not a current test result.

Use the [82-state review matrix](../round-jan2/STATE_MATRIX.md), [visual observations](../round-jan2/VISUAL_COMPARISON_NOTES.md) and [author review viewer](../round-jan2/review.html) for actual source-versus-candidate assessment beyond the layout detector. Numeric pass does not prove global visual realism, human author review, or maintainer acceptance.

Reproduce local capture and comparison (source reference frozen):

    python3 apps/permitsf/scripts/capture-layout-v2.py --reference apps/permitsf/evidence/layout/reference.json --out /tmp/permit-layout-round3 --chrome /path/to/chromium
    python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/permitsf/evidence/layout/reference.json /tmp/permit-layout-round3/candidate.json --report /tmp/permit-layout-round3/report
