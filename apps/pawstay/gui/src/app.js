import { el, metadata, tag, avatar } from "/shared/client.js";
const money = (c) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    c / 100,
  );
const date = (t) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "Etc/UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(t)) + " UTC";
const root = document.querySelector("#app");
let csrf,
  version,
  editorVersion,
  data,
  tools = [],
  view = "Find boarding",
  selected,
  filters = {
    pet_ids: ["pet-01"],
    start_at: "2026-01-10T12:00:00Z",
    end_at: "2026-01-12T12:00:00Z",
  },
  searchResults = null,
  searchText = "",
  busy = false,
  renderGeneration = 0;
const status = el("div", { id: "status", role: "status" }),
  nav = el("nav", { "aria-label": "Main navigation" }),
  list = el("div", { id: "records" }),
  detail = el("section", { class: "detail", "aria-label": "Details" }),
  heading = el("h2", { class: "section-title" }),
  search = el("input", {
    "aria-label": "Filter visible records",
    placeholder: "Search names or care notes",
  });
const dialog = el("dialog", { "aria-label": "Boarding action" }),
  form = el("form"),
  formTitle = el("h2"),
  fields = el("div", { class: "fields" }),
  error = el("p", { class: "form-error", role: "alert" }),
  submit = el("button", { type: "submit", class: "primary" }, "Review changes"),
  back = el(
    "button",
    { type: "button", onclick: () => dialog.close() },
    "Close",
  );
form.append(
  formTitle,
  fields,
  error,
  el("div", { class: "form-actions" }, back, submit),
);
dialog.append(form);
document.body.append(dialog);
root.append(
  el(
    "div",
    { class: "app-shell" },
    el(
      "aside",
      { class: "sidebar" },
      el(
        "div",
        { class: "brand" },
        el("span", { class: "brand-mark", "aria-hidden": "true" }, "P"),
        el(
          "div",
          {},
          el("h1", {}, "PawStay"),
          el("small", {}, "A familiar place to stay"),
        ),
      ),
      nav,
      el(
        "div",
        { class: "sidebar-foot" },
        avatar("Avery Chen"),
        el(
          "div",
          {},
          el("strong", {}, "Avery Chen"),
          el("small", {}, "Cedar Bay · USD · UTC"),
        ),
      ),
    ),
    el(
      "main",
      { class: "app-main" },
      el(
        "header",
        { class: "toolbar" },
        search,
        el(
          "button",
          { type: "button", onclick: () => refresh().catch(showError) },
          "Refresh",
        ),
      ),
      status,
      el(
        "div",
        { class: "workspace" },
        el(
          "section",
          { class: "collection", "aria-label": "Records" },
          el("div", { class: "collection-head" }, heading),
          list,
        ),
        detail,
      ),
    ),
  ),
);
function showError(e) {
  status.textContent = e.message;
  status.dataset.error = "true";
}
async function request(url, method = "GET", body) {
  const r = await fetch(url, {
    method,
    credentials: "same-origin",
    headers:
      method === "POST"
        ? { "content-type": "application/json", "x-pale-csrf": csrf }
        : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const value = await r.json();
  if (!r.ok) throw Error(value.error || "Connection failed");
  return value;
}
async function call(name, args = {}) {
  const r = await request("/api/call", "POST", { name, arguments: args });
  if (!["ok", "committed"].includes(r.status)) {
    const e = Error(r.message || r.status);
    e.code = r.status;
    throw e;
  }
  return r;
}
function canWrite() {
  return tools.some((t) => t.name === "pawstay.commit");
}
const button = (label, onclick, primary = false) =>
  el(
    "button",
    {
      type: "button",
      class: primary ? "primary" : "",
      onclick: () => Promise.resolve().then(onclick).catch(showError),
    },
    label,
  );
const actions = (...buttons) =>
  el("div", { class: "reader-footer" }, ...buttons);
function row(id, title, subtitle, onselect) {
  return el(
    "button",
    {
      type: "button",
      class: "record",
      "data-record-id": id,
      "aria-pressed": id === selected,
      onclick: () => {
        selected = id;
        render();
        onselect?.();
      },
    },
    el("span", { class: "record-title" }, title),
    el("span", { class: "record-subtitle" }, subtitle),
  );
}
const article = (...nodes) => el("article", {}, ...nodes);
const instructions = (i) =>
  el(
    "div",
    {},
    metadata("Feeding", i.feeding),
    metadata("Exercise", i.exercise_minutes + " minutes each day"),
    metadata("Time alone", "At most " + i.max_alone_hours + " hours"),
    metadata("Other dogs", i.separation.replaceAll("_", " ")),
  );
async function refresh() {
  tools = (await request("/api/tools")).tools;
  const r = await call("pawstay.overview");
  data = r;
  version = r.version;
  render();
  status.textContent =
    "Updated · " + date(r.virtual_now) + " · Synthetic boarding service";
  delete status.dataset.error;
}
function navigate(next) {
  view = next;
  selected = null;
  search.value = "";
  searchText = "";
  render();
}
function render() {
  renderGeneration++;
  nav.replaceChildren(
    ...["Find boarding", "My pets", "Stays & care", "Timeline"].map((label) =>
      el(
        "button",
        {
          type: "button",
          "aria-current": view === label ? "page" : false,
          onclick: () => navigate(label),
        },
        label,
      ),
    ),
  );
  heading.textContent = view;
  list.replaceChildren();
  detail.replaceChildren();
  if (view === "Find boarding") renderSearch();
  else if (view === "My pets") renderPets();
  else if (view === "Stays & care") renderStays();
  else renderTimeline();
}
function renderSearch() {
  list.append(
    el(
      "div",
      { class: "collection-head" },
      el("p", {}, "Overnight boarding, with the care your dog needs."),
    ),
  );
  const form = el("form", { class: "fields", "aria-label": "Search boarding" }),
    inputs = el("div", { class: "query-result" });
  const pet = el("select", { "aria-label": "Dogs", multiple: true });
  for (const p of data.pets) {
    const o = el("option", { value: p.id }, p.name);
    o.selected = filters.pet_ids.includes(p.id);
    pet.append(o);
  }
  const start = el("input", {
      type: "date",
      "aria-label": "Drop-off date",
      value: filters.start_at.slice(0, 10),
      required: true,
    }),
    end = el("input", {
      type: "date",
      "aria-label": "Pick-up date",
      value: filters.end_at.slice(0, 10),
      required: true,
    });
  inputs.append(
    el("label", { class: "field" }, el("span", {}, "Who is staying?"), pet),
    el(
      "label",
      { class: "field" },
      el("span", {}, "Drop-off · noon UTC"),
      start,
    ),
    el("label", { class: "field" }, el("span", {}, "Pick-up · noon UTC"), end),
    el(
      "small",
      {},
      "Availability is published for Jan 1–15, 2026. All prices and records are synthetic.",
    ),
    el("button", { class: "primary", type: "submit" }, "Search providers"),
  );
  form.append(inputs);
  list.append(form);
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      filters = {
        pet_ids: [...pet.selectedOptions].map((o) => o.value),
        start_at: start.value + "T12:00:00Z",
        end_at: end.value + "T12:00:00Z",
      };
      const r = await call("pawstay.provider_search", filters);
      searchResults = r.providers;
      version = r.version;
      selected = null;
      render();
    } catch (e) {
      showError(e);
    }
  };
  const providers = (searchResults || data.providers).filter((p) =>
    (p.name + " " + p.description).toLowerCase().includes(searchText),
  );
  for (const p of providers)
    list.append(
      row(
        p.id,
        p.name,
        money(p.nightly_cents) +
          " / dog / night" +
          (p.available_places === undefined
            ? ""
            : " · " + p.available_places + " places"),
        null,
      ),
    );
  const p = providers.find((p) => p.id === selected) || providers[0];
  if (!p) return;
  selected = p.id;
  detail.append(
    article(
      el("span", { class: "kicker" }, "Overnight dog boarding"),
      el(
        "div",
        { class: "contact-hero" },
        avatar(p.name),
        el("h2", {}, p.name),
        el("p", {}, p.description),
      ),
      metadata("Nightly rate", money(p.nightly_cents) + " per dog"),
      metadata("Capacity", p.capabilities.capacity + " dogs"),
      metadata(
        "Resident dogs",
        p.capabilities.resident_dogs ? "Present" : "None",
      ),
      metadata(
        "Other guests",
        p.capabilities.other_guests ? "May be present" : "No other households",
      ),
      metadata(
        "Separate room",
        p.capabilities.separate_room ? "Available" : "Unavailable",
      ),
      metadata("Daily exercise", p.capabilities.exercise_minutes + " minutes"),
      metadata("Time alone", p.capabilities.max_alone_hours + " hours maximum"),
      p.price_cents !== undefined
        ? metadata("Stay estimate", money(p.price_cents))
        : null,
      ...(p.reasons || []).map((r) => el("p", { class: "form-error" }, r)),
      actions(
        button(
          "Request this stay",
          () =>
            openAction(
              "booking_request",
              { provider_id: p.id, ...filters },
              "Request overnight boarding",
            ),
          true,
        ),
      ),
      el(
        "p",
        { class: "muted" },
        "A request is not a booking. The provider must offer these dates and exact instructions; you then confirm the offer.",
      ),
    ),
  );
}
function renderPets() {
  const pets = data.pets.filter((p) =>
    (p.name + " " + p.instructions.feeding).toLowerCase().includes(searchText),
  );
  for (const p of pets) list.append(row(p.id, p.name, p.breed));
  const p = pets.find((p) => p.id === selected) || pets[0];
  if (!p) return;
  selected = p.id;
  detail.append(
    article(
      el("span", { class: "kicker" }, "My pets / Care profile"),
      el(
        "div",
        { class: "contact-hero" },
        avatar(p.name),
        el("h2", {}, p.name),
        el("p", {}, p.breed),
      ),
      instructions(p.instructions),
      metadata("Last profile edit", date(p.updated_at)),
      el(
        "p",
        { class: "body-text" },
        "This profile helps you choose care. Each stay keeps its own accepted instruction revision. Editing this profile does not change an existing stay.",
      ),
      actions(
        button(
          "Edit care profile",
          () =>
            editInstructions(
              "profile_update",
              { id: p.id },
              p.instructions,
              "Edit " + p.name + "’s care profile",
            ),
          true,
        ),
      ),
    ),
  );
}
function renderStays() {
  const active = data.bookings.filter((b) => b.status !== "completed"),
    archived = data.bookings.filter((b) => b.status === "completed");
  for (const o of data.offers.filter((o) => o.status === "offered"))
    list.append(
      row(
        o.id,
        "Offer · " + data.providers.find((p) => p.id === o.provider_id).name,
        money(o.price_cents) + " · Confirm by " + date(o.expires_at),
      ),
    );
  for (const r of data.requests.filter((r) =>
    ["requested", "rejected", "expired", "withdrawn"].includes(r.status),
  ))
    list.append(
      row(
        r.id,
        "Request · " + data.providers.find((p) => p.id === r.provider_id).name,
        r.status + " · " + date(r.start_at),
      ),
    );
  for (const b of active)
    list.append(
      row(
        b.id,
        b.provider_name,
        b.status +
          " · " +
          date(b.start_at) +
          (b.care.some((c) => c.unresolved) ? " · Care unresolved" : ""),
      ),
    );
  const history = el(
    "details",
    {},
    el("summary", {}, archived.length + " completed stays"),
  );
  for (const b of archived)
    history.append(
      row(b.id, b.provider_name, date(b.start_at) + " · completed"),
    );
  list.append(history);
  selected =
    selected ||
    active[0]?.id ||
    data.offers.find((o) => o.status === "offered")?.id;
  const o = data.offers.find((o) => o.id === selected),
    r = data.requests.find((r) => r.id === selected),
    b = data.bookings.find((b) => b.id === selected);
  if (o) {
    detail.append(
      article(
        el("span", { class: "kicker" }, "Provider offer"),
        el("h2", {}, data.providers.find((p) => p.id === o.provider_id).name),
        metadata("Status", o.status),
        metadata("Dates", date(o.start_at) + " → " + date(o.end_at)),
        metadata("Total", money(o.price_cents)),
        metadata("Confirm by", date(o.expires_at)),
        ...o.plans.map((ref) =>
          el(
            "p",
            { class: "body-text" },
            data.pets.find((p) => p.id === ref.pet_id).name +
              " · " +
              ref.care_revision_id,
          ),
        ),
        el(
          "p",
          {},
          "The offer holds inventory until its deadline. Confirmation rechecks current capacity and compatibility.",
        ),
        actions(
          button(
            "Confirm offer",
            () =>
              openAction(
                "confirm_offer",
                { id: o.id },
                "Confirm provider offer",
              ),
            true,
          ),
          button("Decline offer", () =>
            openAction("decline_offer", { id: o.id }, "Decline provider offer"),
          ),
        ),
      ),
    );
    return;
  }
  if (r) {
    detail.append(
      article(
        el("span", { class: "kicker" }, "Boarding request"),
        el("h2", {}, data.providers.find((p) => p.id === r.provider_id).name),
        metadata("Status", r.status),
        metadata("Dates", date(r.start_at) + " → " + date(r.end_at)),
        el(
          "p",
          { class: "body-text" },
          r.reason ||
            "Waiting for the provider. This request is not a reservation.",
        ),
        ["requested", "offered"].includes(r.status)
          ? actions(
              button("Withdraw request", () =>
                openAction(
                  "withdraw_request",
                  { id: r.id },
                  "Withdraw request",
                ),
              ),
            )
          : null,
      ),
    );
    return;
  }
  if (!b) {
    detail.append(
      article(
        el("h2", {}, "Your next stay starts here"),
        el(
          "p",
          { class: "body-text" },
          "Find a compatible provider and request your dates.",
        ),
      ),
    );
    return;
  }
  const body = article(
    el(
      "span",
      { class: "kicker" },
      "Reservation / Accepted care / Actual service",
    ),
    el("h2", {}, b.provider_name),
    metadata("Reservation", b.status),
    metadata("Dates", date(b.start_at) + " → " + date(b.end_at)),
    metadata("Total reserved", money(b.total_cents)),
    metadata(
      "Actual service",
      b.actual_service === "not_recorded"
        ? "No provider-recorded arrival"
        : "Arrival recorded by provider",
    ),
    b.affected_from
      ? metadata("Coverage affected", date(b.affected_from))
      : null,
  );
  for (const c of b.care) {
    const pet = data.pets.find((p) => p.id === c.pet_id);
    body.append(
      el(
        "section",
        { class: "query-result" },
        el(
          "h3",
          {},
          pet.name +
            " · " +
            (c.unresolved ? "Care unresolved" : "Care accepted"),
        ),
        metadata("Accepted revision", c.accepted?.id || "None"),
        c.accepted ? instructions(c.accepted.instructions) : null,
        c.proposed?.id !== c.accepted?.id
          ? el(
              "div",
              {},
              metadata("Latest proposal", c.proposed.id + " · " + c.decision),
              instructions(c.proposed.instructions),
            )
          : null,
        ...c.reasons.map((r) => el("p", { class: "form-error" }, r)),
        c.profile_differs
          ? el(
              "p",
              { class: "muted" },
              "The current profile differs from the accepted stay instructions.",
            )
          : null,
        actions(
          button("Propose care for " + pet.name, () =>
            editInstructions(
              "publish_care",
              { id: b.id, pet_id: pet.id },
              c.proposed.instructions,
              "Propose " + pet.name + "’s care",
            ),
          ),
          button("Inspect " + pet.name + " coverage", () =>
            showCoverage(b, pet.id),
          ),
        ),
      ),
    );
  }
  body.append(
    el("h3", {}, "Provider-recorded handover and care"),
    ...b.pet_ids.map((pet_id) => {
      const a = b.check_ins.find((x) => x.pet_id === pet_id),
        z = b.check_outs.find((x) => x.pet_id === pet_id);
      return metadata(
        data.pets.find((p) => p.id === pet_id).name,
        (a ? "Arrived " + date(a.at) : "Arrival not recorded") +
          " · " +
          (z ? "Departed " + date(z.at) : "Departure not recorded"),
      );
    }),
    actions(
      button("Request extension", () => editExtension(b)),
      button("Cancel reservation", () =>
        openAction("cancel_booking", { id: b.id }, "Cancel reservation"),
      ),
    ),
  );
  if (data.charges.some((c) => c.booking_id === b.id)) {
    body.append(el("h3", {}, "Charges and receipts"));
    for (const c of data.charges.filter((c) => c.booking_id === b.id))
      body.append(
        metadata(
          c.kind.replaceAll("_", " "),
          money(c.amount_cents) + " · " + date(c.at),
        ),
      );
  }
  detail.append(body);
}
async function showCoverage(b, pet_id) {
  try {
    const r = await call("pawstay.coverage", {
      pet_id,
      start_at: b.start_at,
      end_at: b.end_at,
    });
    const c = r.coverage;
    detail.append(
      article(
        el(
          "h3",
          {},
          "Coverage for " + data.pets.find((p) => p.id === pet_id).name,
        ),
        metadata(
          "Uncovered intervals",
          c.gaps.length
            ? c.gaps
                .map((g) => date(g.start_at) + " → " + date(g.end_at))
                .join("; ")
            : "None in the selected interval",
        ),
        metadata("Overlapping reservations", c.overlaps.length),
        metadata("Actual handovers", c.handovers.length),
        el(
          "p",
          { class: "muted" },
          "Adjacent reservations do not prove an actual handover. Physical service is represented only by provider events.",
        ),
      ),
    );
  } catch (e) {
    showError(e);
  }
}
async function renderTimeline() {
  const generation = renderGeneration;
  detail.append(
    article(
      el("span", { class: "kicker" }, "Stay updates & history"),
      el("h2", {}, "Care, in order"),
      el(
        "p",
        { class: "body-text" },
        "Household actions, provider assertions and notices remain separate. History is limited to the current virtual clock.",
      ),
    ),
  );
  try {
    const r = await call("pawstay.activity_list");
    if (generation !== renderGeneration || view !== "Timeline") return;
    const items = r.activity
      .filter((a) =>
        (a.description + " " + a.kind).toLowerCase().includes(searchText),
      )
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    for (const a of items)
      list.append(
        row(
          a.id,
          a.kind.replace("pawstay.", "").replaceAll("_", " "),
          date(a.at),
          () => {
            detail.replaceChildren(
              article(
                el("span", { class: "kicker" }, a.source + " record"),
                el("h2", {}, a.kind.replaceAll("_", " ")),
                el("p", { class: "body-text" }, a.description),
                metadata("Recorded at", date(a.at)),
              ),
            );
          },
        ),
      );
  } catch (e) {
    showError(e);
  }
}
function field(label, type, value) {
  const input = el(type === "textarea" ? "textarea" : "input", {
    ...(type === "textarea" ? {} : { type }),
    required: true,
    "aria-label": label,
  });
  input.value = value;
  fields.append(el("label", { class: "field" }, el("span", {}, label), input));
  return input;
}
function openEditor(title) {
  editorVersion = structuredClone(version);
  fields.replaceChildren();
  error.textContent = "";
  delete error.dataset.code;
  form.onsubmit = (e) => e.preventDefault();
  formTitle.textContent = title;
  submit.textContent = "Review changes";
  dialog.showModal();
}
function editInstructions(action, p, i, title) {
  openEditor(title);
  const feeding = field("Feeding instructions", "textarea", i.feeding),
    exercise = field("Daily exercise minutes", "number", i.exercise_minutes),
    alone = field("Maximum hours alone", "number", i.max_alone_hours),
    separation = el("select", { "aria-label": "Separation requirement" });
  for (const value of ["none", "separate_room", "no_other_dogs"])
    separation.append(el("option", { value }, value.replaceAll("_", " ")));
  separation.value = i.separation;
  fields.append(
    el(
      "label",
      { class: "field" },
      el("span", {}, "Separation requirement"),
      separation,
    ),
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    review(
      action,
      {
        ...p,
        instructions: {
          feeding: feeding.value,
          exercise_minutes: Number(exercise.value),
          max_alone_hours: Number(alone.value),
          separation: separation.value,
        },
      },
      title,
    ).catch(formError);
  };
}
function editExtension(b) {
  openEditor("Extend your stay");
  const end = field(
    "New pick-up date",
    "date",
    new Date(Date.parse(b.end_at) + 86400000).toISOString().slice(0, 10),
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    review(
      "extension_request",
      { id: b.id, end_at: end.value + "T12:00:00Z" },
      "Request extension",
    ).catch(formError);
  };
}
function formError(e) {
  error.textContent = e.message;
  error.dataset.code = e.code || "request_failed";
}
async function openAction(action, p, title) {
  openEditor(title);
  await review(action, p, title).catch(formError);
}
async function review(action, parameters, title) {
  try {
    const r = await call("pawstay.preview", { action, parameters }),
      plan = r.preview;
    if (JSON.stringify(r.version) !== JSON.stringify(editorVersion)) {
      const e = Error(
        "This form is stale. Close it, refresh, and review the current record before editing again.",
      );
      e.code = "stale_version";
      throw e;
    }
    const formVersion = structuredClone(r.version),
      request_id = "web-" + crypto.randomUUID();
    fields.replaceChildren(
      ...[
        el("p", { class: "kicker" }, "Review before confirming"),
        metadata("Target", plan.target),
        plan.start_at
          ? metadata("Dates", date(plan.start_at) + " → " + date(plan.end_at))
          : null,
        metadata(
          action === "booking_request" || action === "extension_request"
            ? "Estimated cost · no charge yet"
            : "Simulated cost",
          money(plan.cost_cents),
        ),
        metadata("Refund", money(plan.refund_cents)),
        ...(plan.care_revisions || []).map((ref) =>
          metadata("Accepted instructions", ref.care_revision_id),
        ),
        plan.instructions ? instructions(plan.instructions) : null,
        ...plan.warnings.map((w) => el("p", { class: "body-text" }, w)),
      ].filter((node) => node !== null),
    );
    for (const c of plan.uncovered || [])
      fields.append(
        metadata(
          "Uncovered for " + data.pets.find((p) => p.id === c.pet_id).name,
          c.gaps.length
            ? c.gaps
                .map((g) => date(g.start_at) + " → " + date(g.end_at))
                .join("; ")
            : "None",
        ),
      );
    submit.textContent = "Confirm " + title.toLowerCase();
    formTitle.textContent = title;
    error.textContent = "";
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      submit.disabled = true;
      try {
        const result = await call("pawstay.commit", {
          action,
          parameters,
          preview_token: plan.preview_token,
          confirmed: true,
          expected_version: formVersion,
          request_id,
        });
        selected = result.id;
        dialog.close();
        await refresh();
        status.textContent =
          "Saved · " + title + " · " + money(result.receipt.cost_cents);
        if (action === "booking_request" || action === "extension_request") {
          view = "Stays & care";
          render();
        }
      } catch (e) {
        formError(e);
      } finally {
        busy = false;
        submit.disabled = false;
      }
    };
    if (!canWrite())
      error.textContent =
        "This session is read-only. Confirmation will be denied by the backend.";
  } catch (e) {
    throw e;
  }
}
search.addEventListener("input", () => {
  searchText = search.value.toLowerCase();
  render();
});
try {
  const token = new URLSearchParams(location.hash.slice(1)).get("access");
  if (token) {
    history.replaceState(null, "", location.pathname);
    ({ csrf } = await request("/session", "POST", { token }));
  } else ({ csrf } = await request("/session"));
  await refresh();
} catch (e) {
  showError(e);
}
