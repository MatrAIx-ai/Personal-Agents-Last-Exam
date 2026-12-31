# Tool contract, by area

`tools/build-tools.cjs` writes `tools.json`, the seed, event and state schemas, the agent operations in
`contribution/contribution.json` and `fixtures/policies.json`. The shared part is in that file; each feature area adds its own:

| File | Area |
| :--- | :--- |
| `state.cjs` | every stored record of the areas below, and the settings object |
| `activity.cjs` | exercise, water, fasting |
| `body.cjs` | profile, weight goals, custom measures, macro scheduler, display and energy settings |
| `meals.cjs` | recipes, saved meals, repeating items, favourites, suggestions, nutrient search |
| `reports.cjs` | dashboard, reports, export |
| `sharing.cjs` | grants, preview, proposals, outgoing notices |
| `cycle.cjs` | the menstrual cycle |

An area file exports `({P, area, views, tool, event}) => ({events})`. `P` holds the schema primitives, `area` the records
of `state.cjs`, `views` the shapes tools return. `tool(name, readOnly, description, input, output, requiredInput)` declares a tool;
`event(operation, payload)` declares an incoming event.
