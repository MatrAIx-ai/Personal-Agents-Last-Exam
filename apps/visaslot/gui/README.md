# VisaSlot Web App

`index.html` and `src/app.js` own this App's interface. The shared `runtime/web/client.js` provides forms and the connection; `runtime/web/server.cjs` serves the page and forwards only permitted Agent MCP tools. `src/view.js` is the escaped reviewer renderer.

From the repository root, with a registry that includes VisaSlot:

```sh
node runtime/web/server.cjs --app visaslot --registry <registry including apps/visaslot> --run web-demo --profile sandbox
```

Open the access link the Host prints. Use `--profile scenario` on a fresh run for the read-only view.

## Product interface

- **Book an appointment**: the consulate from a list, a month calendar of open days (with a legend: available, no appointments, selected, weekend, as on the German visa centers' booking calendar), the day's times, then a confirmation on the right before Book this appointment. If the slot was taken meanwhile, the page says so and shows what is open now.
- **Booked, Held, Cancelled**: appointments with the consulate, the time, the history and, once held, the check result with each missing item. A booked one has Move to another time (the same calendar) and Cancel appointment (a confirmation naming the consulate and time), and shows its visa file: the documents and what would be missing if the appointment were today.
- **Documents to bring**: the checklist, with the items the appointment check compares.

Slot and appointment versions are passed by the page and never shown. The visa file is registered through MCP with `visaslot.file.submit`: each document records the App record it came from, which a person typing into a form cannot supply (see the App README). Slot changes by other applicants, consulate cancellations and the appointment check are Infra events. The Host connects as the Agent, so the page shows their results but cannot trigger them. Only committed data comes from MCP; navigation and unfinished form text are transient UI state.
