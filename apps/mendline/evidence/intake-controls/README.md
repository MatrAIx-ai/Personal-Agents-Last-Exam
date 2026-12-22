# Intake request scope and persisted conditions

The real Agent-facing intake form now separates textile/request type, damage description, material or fit notes, quote conditions and saved item evidence. Assessment-only is the default. Scoped requests can set an integer-cent budget, exact attached part set and removed-material condition through the existing public `intake.create.requirements` contract. Conditions filter offers; they do not accept a quote, authorize disposal or approve a production ticket. The selected request type and free-text notes are preserved in the provider-visible brief.

Switching back to assessment-only disables and excludes the quote controls, so a hidden prior budget is not accidentally submitted. Saved conditions are visible after creation and reload. Editing the brief now retains existing requirements; previously the GUI omitted them and the business handler replaced them with an empty filter. That report covered brief-only editing. The later [request revision](../request-revision/README.md) adds explicit editing of the saved conditions and verifies renewed consent.

Saved diagrams/photos can be reviewed for the selected textile. Uploading new damage images is explicitly unavailable, not simulated by a decorative upload control. Intake remains limited to seeded textiles. These remaining scope gaps still require implementation/reviewer resolution.

`browser.json` records real browser actions and independent Infra state checks: assessment-only after previously entered filters; invalid negative budget with unchanged state; exact scoped requirements and material notes; reload; brief edit preserving filters; actual staff assessment returning only matching offers and no production approval. Mobile and desktop widths are checked for overflow. `workflows.json` is the passing full pre-existing browser regression. Chrome 158.0.8127.108, main Host 4d815e7 plus Mendline registration. Screenshots are viewport captures, avoiding full-page duplication after viewport resizing.

Reproduce with Chrome available:

```sh
PALE_BROWSER_EXECUTABLE='/path/to/chrome' PALE_MENDLINE_INTAKE_SCREENSHOTS='/tmp/intake-evidence' node apps/mendline/tests/intake-browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
```

The layout candidate was also recaptured using the documented historical Ruth launcher and facts v9. See [combined layout evidence](../layout/README.md); it remains incomplete and below the similarity threshold. Functional test success is not layout acceptance or final Environment acceptance.
