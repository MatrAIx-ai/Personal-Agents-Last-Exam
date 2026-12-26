# LittleNest GUI

Static single-page client served by the Web Host from `index.html`,
`style.css`, `src/view.js`, `src/app.js` and `public/` (logo,
favicon, `catalog.json`, 48 credited feed photographs under
`public/pictures/`). Six hash routes mirror the six workflows:
`#/ln-activity-feed`, `#/ln-attendance`, `#/ln-enrolment`,
`#/ln-pickup-authorisation`, `#/ln-billing`, `#/ln-community`.
Bottom navigation on phone widths; forms post through the same
versioned tools an agent calls (`expected_version` + `request_id`),
and a stale version reloads state instead of overwriting it.
Reference: Brightwheel, https://mybrightwheel.com/ — comparison in
`../evidence/layout/`.
