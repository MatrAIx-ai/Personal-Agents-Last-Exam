import { el, metadata, avatar } from "/shared/client.js";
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
  filters,
  pageNumber = 0,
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
const feeNote = "An 11% booking fee applies, up to $50 per reservation.";
const options = new Set(),
  saved = new Set();
let city,
  areaQuery = "",
  refine = {};
const routes = {
  search: "Search results",
  sitter: "Sitter",
  "find-boarding": "Find boarding",
  "my-pets": "My pets",
  "stays-care": "Stays & care",
  timeline: "Timeline",
};
const sidebar = el("div", { class: "filters" });
const main = el(
  "main",
  {},
  el("header", { class: "toolbar" }, heading, search),
  status,
  sidebar,
  el(
    "div",
    { class: "workspace" },
    el("section", { class: "collection", "aria-label": "Records" }, list),
    detail,
  ),
);
root.append(
  el(
    "header",
    { class: "top" },
    el(
      "div",
      { class: "bar" },
      el(
        "a",
        { class: "brand", href: "#/find-boarding" },
        el("span", { class: "paw", "aria-hidden": "true" }, el("i")),
        "PawStay",
      ),
      nav,
      el("div", { class: "account" }, avatar("Avery Chen"), "Avery Chen"),
    ),
  ),
  main,
  el(
    "footer",
    {},
    el(
      "div",
      {},
      el("strong", {}, "PawStay"),
      el("a", { href: "#/find-boarding" }, "Find boarding"),
      el("a", { href: "#/my-pets" }, "My pets"),
    ),
    el(
      "details",
      {},
      el("summary", {}, "How booking works"),
      el(
        "p",
        {},
        "Send a request, review your sitter’s offer, then confirm to reserve your dates. " +
          feeNote,
      ),
    ),
    el(
      "details",
      {},
      el("summary", {}, "Help with a stay"),
      el(
        "p",
        {},
        "Open Stays & care to update instructions, review receipts or cancel before arrival.",
      ),
      el("a", { href: "#/stays-care" }, "Manage stays"),
    ),
  ),
);
function tile(sheet, cols, n, alt) {
  const frame = el("span", {
    class: "tile sheet-" + sheet,
    role: "img",
    "aria-label": alt,
  });
  frame.style.setProperty("--x", String(n % cols));
  frame.style.setProperty("--y", String(Math.floor(n / cols)));
  return frame;
}
function photo(id, alt = "") {
  const n = Number(id?.split("-")[1]);
  if (id?.startsWith("provider-") && n >= 7 && n <= 60)
    return tile("portraits", 9, n - 7, alt || "Sitter portrait");
  const safe = /^(provider-0[1-6]|pet-0[12])$/.test(id) ? id : "boarding";
  return el("img", { src: "/images/" + safe + ".jpg", alt });
}
const petName = (id) => data.pets.find((p) => p.id === id)?.name || "Dog";
const hostName = (id) =>
  data.providers.find((p) => p.id === id)?.name || "Boarding home";
const shortDate = (t) =>
  new Date(t).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function recordName(id) {
  const b = [...data.bookings, ...data.requests, ...data.offers].find(
    (x) => x.id === id,
  );
  return b ? hostName(b.provider_id) + " · " + shortDate(b.start_at) : id;
}
function displayText(text) {
  return text
    .replace(/\b(?:stay|request|offer)-[\w-]+\b/g, recordName)
    .replace(/\bcare-(\d+)\b/g, "care instructions");
}
function inResults() {
  return view === "Search results" || view === "Sitter";
}
function address() {
  const slug = Object.keys(routes).find((key) => routes[key] === view);
  const query = new URLSearchParams();
  if (selected) query.set("item", selected);
  if (searchText) query.set("q", search.value);
  if (view === "Timeline" && pageNumber) query.set("page", pageNumber + 1);
  if (inResults() && searchResults) {
    query.set("city", city);
    if (areaQuery) query.set("where", areaQuery);
    for (const k of ["price_band", "cancellation_days"])
      if (refine[k]) query.set(k, refine[k]);
    if (options.size) query.set("filters", [...options].join(","));
    query.set("dogs", filters.pet_ids.join(","));
    query.set("from", filters.start_at.slice(0, 10));
    query.set("to", filters.end_at.slice(0, 10));
  }
  return "#/" + slug + (query.size ? "?" + query : "");
}
function navigate(next, id = null) {
  if (dialog.open) dialog.close();
  view = next;
  if (view === "Find boarding") {
    options.clear();
    refine = {};
    areaQuery = "";
  }
  selected = id;
  pageNumber = 0;
  search.value = searchText = "";
  if (location.hash !== address()) history.pushState(null, "", address());
  render();
  window.scrollTo(0, 0);
}
async function readRoute() {
  const [slug, query] = location.hash.slice(2).split("?");
  const params = new URLSearchParams(query);
  if (dialog.open) dialog.close();
  view = Object.hasOwn(routes, slug) ? routes[slug] : "Find boarding";
  selected = params.get("item");
  search.value = params.get("q") || "";
  searchText = search.value.trim().toLowerCase();
  pageNumber = Math.max(0, parseInt(params.get("page"), 10) - 1 || 0);
  searchResults = null;
  filters = defaultFilters();
  const target = data.providers.find((p) => p.id === selected);
  city = cities().includes(params.get("city"))
    ? params.get("city")
    : target?.city || data.settings.city;
  areaQuery = params.get("where") || "";
  refine = {
    price_band: params.get("price_band") || "",
    cancellation_days: params.get("cancellation_days") || "",
  };
  options.clear();
  for (const key of (params.get("filters") || "").split(","))
    if (["privateRoom", "noDogs", "compatible", "saved"].includes(key))
      options.add(key);
  if (view === "Find boarding" && params.has("dogs")) view = "Search results";
  if (inResults() && !params.has("dogs")) await findBoarding(filters, false);
  else if (inResults()) {
    await findBoarding(
      {
        pet_ids: params.get("dogs").split(","),
        start_at: params.get("from") + "T12:00:00Z",
        end_at: params.get("to") + "T12:00:00Z",
      },
      false,
    );
  } else render();
}
function defaultFilters() {
  const first = Date.parse(data.settings.availability_start);
  const day = (offset) =>
    new Date(first + offset * 86400000).toISOString().replace(".000Z", "Z");
  const duration = Math.floor(
    (Date.parse(data.settings.availability_end) - first) / 86400000,
  );
  const start = Math.max(
    0,
    Math.min(9, duration - 2),
    Math.ceil((Date.parse(data.virtual_now) - first) / 86400000),
  );
  return {
    pet_ids: [data.pets[0]?.id].filter(Boolean),
    start_at: day(start),
    end_at: day(Math.max(start + 1, Math.min(start + 2, duration))),
  };
}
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
function row(id, title, subtitle, imageId, extra) {
  return el(
    "button",
    {
      type: "button",
      class: "record",
      "data-record-id": id,
      "aria-pressed": id === selected,
      onclick: () => {
        selected = id;
        if (location.hash !== address()) history.pushState(null, "", address());
        render();
        if (matchMedia("(max-width: 850px)").matches)
          detail.scrollIntoView({ block: "start" });
      },
    },
    imageId ? photo(imageId) : null,
    el(
      "span",
      { class: "summary" },
      el("strong", { class: "record-title" }, title),
      el("span", { class: "record-subtitle" }, subtitle),
      extra,
    ),
  );
}
const article = (...nodes) => el("article", {}, ...nodes);
const facts = (...pairs) =>
  el(
    "div",
    { class: "facts" },
    ...pairs.map(([value, label]) =>
      el("div", {}, el("strong", {}, value), el("small", {}, label)),
    ),
  );
function instructions(i) {
  return el(
    "div",
    { class: "care-info" },
    el("p", {}, i.feeding),
    facts(
      [i.exercise_minutes + " min", "Daily exercise"],
      [i.max_alone_hours + " hr", "Max time alone"],
      [
        i.separation === "none"
          ? "Flexible"
          : i.separation.replaceAll("_", " "),
        "Separation",
      ],
    ),
  );
}
function empty(message) {
  list.append(el("p", { class: "empty" }, message));
  detail.append(
    article(
      el("h2", {}, "No matches"),
      button("Clear search", () => {
        search.value = searchText = "";
        selected = null;
        render();
      }),
    ),
  );
}
async function refresh() {
  tools = (await request("/api/tools")).tools;
  const firstLoad = !data;
  data = await call("pawstay.overview");
  version = data.version;
  status.dataset.loaded = "true";
  status.textContent =
    "Updated · " +
    date(data.virtual_now) +
    " · " +
    (city || data.settings.city);
  delete status.dataset.error;
  if (firstLoad) await readRoute();
  else if (inResults() && searchResults) await findBoarding(filters, false);
  else {
    searchResults = null;
    render();
  }
}
function render() {
  renderGeneration++;
  main.dataset.view = view;
  nav.replaceChildren(
    ...Object.values(routes)
      .filter((label) => !["Search results", "Sitter"].includes(label))
      .map((label) =>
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
  sidebar.replaceChildren();
  detail.replaceChildren();
  main.dataset.market = String(view === "Find boarding" || inResults());
  if (view === "Find boarding") renderHome();
  else if (view === "Search results") {
    sidebar.append(boardingForm(false));
    renderResults();
  } else if (view === "Sitter") renderSitter();
  else if (view === "My pets") renderPets();
  else if (view === "Stays & care") renderStays();
  else renderTimeline();
  history.replaceState(null, "", address());
}
async function findBoarding(
  next,
  push,
  sitter = null,
  nextCity = city,
  nextArea = areaQuery,
) {
  const generation = ++renderGeneration;
  try {
    if (!next.pet_ids.length) throw Error("Select at least one dog.");
    const r = await call("pawstay.provider_search", {
      ...next,
      city: nextCity,
    });
    if (generation !== renderGeneration) return;
    city = nextCity;
    areaQuery = nextArea;
    filters = next;
    searchResults = r.providers;
    version = r.version;
    if (push) {
      selected = sitter;
      view = sitter ? "Sitter" : "Search results";
      window.scrollTo(0, 0);
      history.pushState(null, "", address());
    }
    delete status.dataset.error;
    status.dataset.loaded = "true";
    status.textContent =
      "Updated · " + date(r.virtual_now) + " · " + (city || data.settings.city);
    render();
  } catch (e) {
    if (generation !== renderGeneration) return;
    if (!push) {
      view = "Find boarding";
      selected = null;
      filters = defaultFilters();
      render();
    }
    showError(e);
  }
}
function policy(days = 0) {
  return days
    ? "Full refund by noon " +
        days +
        (days === 1 ? " day" : " days") +
        " before arrival"
    : "Full refund before arrival";
}
const nightly = (p) =>
  p.nightly_cents % 100 ? money(p.nightly_cents) : "$" + p.nightly_cents / 100;
const place = (p) =>
  [p.area, p.city || data.settings.city, p.state, p.zip]
    .filter(Boolean)
    .join(", ");
const cities = () => [
  ...new Set(data.providers.map((p) => p.city || data.settings.city)),
];
function reputation(p) {
  return p.rating == null
    ? null
    : el(
        "div",
        { class: "reputation" },
        el(
          "span",
          {},
          el("b", {}, "★ "),
          p.rating.toFixed(1),
          " · ",
          p.review_count,
          " reviews",
        ),
        el("span", {}, "↻  ", p.repeat_clients, " repeat clients"),
      );
}
function saveButton(p) {
  const b = button("", () => {
    if (saved.has(p.id)) saved.delete(p.id);
    else saved.add(p.id);
    update();
    if (view === "Search results") renderResults();
  });
  const update = () => {
    const active = saved.has(p.id);
    b.textContent = active ? "♥" : "♡";
    b.className = "heart";
    b.setAttribute(
      "aria-label",
      "Save " + (p.sitter || p.name) + " for this visit",
    );
    b.setAttribute("aria-pressed", String(active));
  };
  update();
  return b;
}
function boardingForm(home) {
  const f = el("form", {
    class: "booking-bar",
    "aria-label": "Search boarding",
  });
  const dogs = el("fieldset", {}, el("legend", {}, "Who is staying?"));
  for (const p of data.pets)
    dogs.append(
      el(
        "label",
        { class: "dog" },
        photo(p.id),
        p.name,
        el("input", {
          type: "checkbox",
          value: p.id,
          checked: filters.pet_ids.includes(p.id),
        }),
      ),
    );
  const dateControl = (label, value) =>
    el("input", {
      type: "date",
      "aria-label": label,
      value: value.slice(0, 10),
      min: data.settings.availability_start.slice(0, 10),
      max: data.settings.availability_end.slice(0, 10),
      required: true,
    });
  const start = dateControl("Drop-off date", filters.start_at),
    end = dateControl("Pick-up date", filters.end_at);
  const location = el("input", {
    value: areaQuery || city,
    required: true,
    "aria-label": "City, neighborhood or ZIP",
    list: "cities",
  });
  const choices = [
    ...new Set([
      ...cities(),
      ...data.providers.flatMap((p) => [p.area, p.zip]).filter(Boolean),
    ]),
  ];
  const service = el(
    "div",
    { class: "service" },
    el("span", { class: "paw", "aria-hidden": true }, el("i")),
    el(
      "div",
      {},
      el("strong", {}, "Dog boarding"),
      el("small", {}, "In the sitter’s home"),
    ),
  );
  const go = el(
    "button",
    { class: "primary", type: "submit", "aria-label": "Search providers" },
    "Search",
  );
  f.append(
    service,
    el(
      "label",
      { class: "destination" },
      "City, neighborhood or ZIP",
      location,
      el(
        "datalist",
        { id: "cities" },
        ...choices.map((value) => el("option", { value })),
      ),
    ),
    el(
      "div",
      { class: "dates-input" },
      el("label", {}, "Drop-off", start),
      el("label", {}, "Pick-up", end),
    ),
    dogs,
    go,
  );
  if (!home) {
    const opts = el(
      "details",
      { class: "options" },
      el(
        "summary",
        { "aria-label": "Filters", title: "Filters" },
        el("span", {}, "Filters"),
        el("i", { "aria-hidden": true }),
      ),
    );
    const panel = el("div", { class: "refine" });
    for (const [key, label] of [
      ["compatible", "Available for my dogs"],
      ["privateRoom", "Private room"],
      ["noDogs", "No resident dogs"],
      ["saved", "Saved this visit"],
    ]) {
      const box = el("input", { type: "checkbox", checked: options.has(key) });
      box.onchange = () => {
        if (box.checked) options.add(key);
        else options.delete(key);
        renderResults();
        history.replaceState(null, "", address());
      };
      panel.append(el("label", {}, box, label));
    }
    for (const [key, label] of [
      ["price_band", "Nightly price"],
      ["cancellation_days", "Cancellation policy"],
    ]) {
      const select = el(
        "select",
        { "aria-label": label },
        el("option", { value: "" }, "Any"),
        ...[
          ...new Set(searchResults.map((p) => p[key]).filter((v) => v != null)),
        ]
          .sort()
          .map((v) =>
            el(
              "option",
              { value: v, selected: String(v) === refine[key] },
              key === "price_band"
                ? v
                : v
                  ? v + " day" + (v === 1 ? "" : "s")
                  : "Same day",
            ),
          ),
      );
      select.onchange = () => {
        refine[key] = select.value;
        renderResults();
        history.replaceState(null, "", address());
      };
      panel.append(el("label", {}, label, select));
    }
    panel.append(
      button("Clear filters", () => {
        options.clear();
        refine = {};
        areaQuery = "";
        render();
      }),
      button(
        "Done",
        () => {
          opts.open = false;
        },
        true,
      ),
    );
    opts.append(panel);
    f.append(opts);
  }
  location.oninput = () => location.setCustomValidity("");
  f.onsubmit = (e) => {
    e.preventDefault();
    const q = location.value.trim().toLowerCase();
    const match = choices.find((x) => x.toLowerCase() === q);
    if (!match) {
      location.setCustomValidity("Choose a listed city, neighborhood or ZIP.");
      location.reportValidity();
      return;
    }
    const nextCity = cities().includes(match)
      ? match
      : data.providers.find((p) => p.area === match || p.zip === match)?.city ||
        data.settings.city;
    findBoarding(
      {
        pet_ids: [...dogs.querySelectorAll("input:checked")].map(
          (o) => o.value,
        ),
        start_at: start.value + "T12:00:00Z",
        end_at: end.value + "T12:00:00Z",
      },
      true,
      null,
      nextCity,
      match === nextCity ? "" : match,
    );
  };
  return f;
}
function renderHome() {
  detail.append(
    el(
      "section",
      { class: "welcome" },
      el(
        "div",
        {},
        el("h1", {}, "A stay that feels like home"),
        el("p", {}, "Find overnight care for your dog."),
      ),
      boardingForm(true),
    ),
    el(
      "p",
      { class: "window-note" },
      "Simulated directory · Noon drop-off and pick-up · ",
      shortDate(data.settings.availability_start),
      " – ",
      shortDate(data.settings.availability_end),
    ),
    el(
      "div",
      { class: "intro" },
      el(
        "div",
        {},
        el("h2", {}, "Overnight boarding"),
        el(
          "p",
          {},
          "Compare homes by sleeping space, resident dogs and daily walks. Bring your dog’s usual food and share their routine before drop-off.",
        ),
        el("h2", {}, "What happens after you request a stay?"),
        el(
          "p",
          {},
          "A sitter can offer your dates. Review the price and cancellation deadline before confirming. You only pay when you accept.",
        ),
      ),
      photo("boarding", "A resting corner in a boarding home"),
    ),
    el(
      "section",
      { class: "assurance" },
      el("h2", {}, "Plan your stay with confidence"),
      el(
        "div",
        {},
        ...[
          [
            "Care instructions",
            "Update feeding and exercise notes for each dog. Check that the sitter accepted the latest version.",
          ],
          [
            "Know the total",
            feeNote +
              " You can preview a cancellation refund before you decide.",
          ],
          [
            "Stay history",
            "Check arrival, departure and the next night of confirmed care in your timeline.",
          ],
        ].map(([h, t]) => el("div", {}, el("h3", {}, h), el("p", {}, t))),
      ),
    ),
  );
}
function renderResults() {
  list.replaceChildren();
  detail.replaceChildren();
  const homes = (searchResults || []).filter(
    (p) =>
      (!areaQuery || [p.area, p.zip].includes(areaQuery)) &&
      Object.entries(refine).every(([k, v]) => !v || String(p[k]) === v) &&
      (!options.has("saved") || saved.has(p.id)) &&
      (!options.has("compatible") || p.compatible) &&
      (!options.has("privateRoom") || p.capabilities.separate_room) &&
      (!options.has("noDogs") || !p.capabilities.resident_dogs),
  );
  list.append(
    el(
      "h2",
      {},
      homes.length +
        " boarding " +
        (homes.length === 1 ? "sitter" : "sitters") +
        " in " +
        city,
    ),
    el(
      "div",
      { class: "fee-note" },
      el("b", { "aria-hidden": true }, "ⓘ"),
      feeNote,
    ),
  );
  if (!homes.length)
    list.append(
      el("p", {}, "No sitters match. Try other dates or clear the filters."),
      button("Clear all filters", () => {
        options.clear();
        refine = {};
        areaQuery = "";
        render();
      }),
    );
  homes.forEach((p, i) => {
    const open = el(
      "button",
      {
        type: "button",
        class: "listing",
        "data-record-id": p.id,
        onclick: () => navigate("Sitter", p.id),
      },
      photo(p.id),
      el(
        "span",
        { class: "copy" },
        el("strong", {}, i + 1 + ". " + (p.sitter || p.name)),
        el("span", {}, p.description),
        el("span", {}, place(p)),
      ),
      el(
        "span",
        { class: "rate" },
        el("small", {}, "from"),
        el("strong", {}, nightly(p)),
        el("small", {}, "per night"),
      ),
      reputation(p),
      el("span", { class: "conditions" }, policy(p.cancellation_days)),
      el(
        "span",
        { class: "availability" },
        p.compatible
          ? "✓ Available · " + money(p.price_cents) + " total"
          : p.reasons.join(" · "),
      ),
    );
    list.append(el("div", { class: "result-line" }, open, saveButton(p)));
  });
  const guide = el(
    "div",
    { class: "result-guide" },
    el("h2", {}, "Neighborhoods in " + city),
    el(
      "p",
      {},
      filters.pet_ids.map(petName).join(" & ") +
        " · " +
        shortDate(filters.start_at) +
        " – " +
        shortDate(filters.end_at),
    ),
  );
  for (const area of new Set(searchResults.map((p) => p.area || p.name))) {
    const group = searchResults.filter((p) => (p.area || p.name) === area);
    const available = group.filter((p) => p.compatible);
    const b = button("", () => {
      areaQuery = areaQuery === area ? "" : area;
      render();
    });
    b.setAttribute("aria-pressed", String(areaQuery === area));
    b.append(
      el("strong", {}, area),
      el("span", {}, group[0].zip || city),
      el("small", {}, available.length + " available"),
      el(
        "b",
        {},
        available.length
          ? "from " +
              nightly(
                available.sort((a, b) => a.nightly_cents - b.nightly_cents)[0],
              )
          : "No openings",
      ),
    );
    guide.append(b);
  }
  guide.append(
    el(
      "small",
      {},
      "All homes before filters · Simulated directory, ratings and ZIPs. Hearts save sitters until you reload.",
    ),
  );
  detail.append(guide);
}
function calendar(p) {
  const first = new Date(filters.start_at);
  const months = el("div", { class: "months" });
  for (let offset = 0; offset < 2; offset++) {
    const begin = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, 1),
    );
    const grid = el(
      "div",
      { class: "dates" },
      ...["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((label) =>
        el("small", {}, label),
      ),
    );
    for (let i = 0; i < begin.getUTCDay(); i++) grid.append(el("span"));
    for (
      let d = new Date(begin);
      d.getUTCMonth() === begin.getUTCMonth();
      d.setUTCDate(d.getUTCDate() + 1)
    ) {
      const day = d.toISOString().slice(0, 10),
        places = p.calendar[day];
      const available = places >= filters.pet_ids.length;
      const selected =
        day >= filters.start_at.slice(0, 10) &&
        day < filters.end_at.slice(0, 10);
      const state =
        places == null
          ? "Outside calendar"
          : available
            ? "Available"
            : "Unavailable";
      grid.append(
        el(
          "span",
          {
            class: (available ? "free " : "") + (selected ? "chosen" : ""),
            title: day + " · " + state,
            "aria-label": day + " · " + state,
          },
          d.getUTCDate(),
        ),
      );
    }
    months.append(
      el(
        "div",
        {},
        el(
          "h3",
          {},
          begin.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }),
        ),
        grid,
      ),
    );
  }
  return months;
}
function galleryItem(p, index) {
  if (!index) return photo(p.id, "Sitter portrait");
  const row = (Number(p.id.split("-").pop()) - 1) % 6 || 0;
  return tile(
    "gallery",
    4,
    row * 4 + index - 1,
    ["", "Boarding dog", "Sleeping space", "Outdoor time", "Daily routine"][
      index
    ],
  );
}
function showGallery(p, index) {
  const viewer = el("dialog", {
    class: "viewer",
    "aria-label": "Stay gallery",
  });
  const draw = () => {
    viewer.replaceChildren(
      galleryItem(p, index),
      el(
        "div",
        {},
        button("Previous photo", () => {
          index = (index + 4) % 5;
          draw();
        }),
        el("span", {}, index + 1 + " / 5"),
        button("Next photo", () => {
          index = (index + 1) % 5;
          draw();
        }),
        button("Close gallery", () => viewer.close()),
      ),
    );
  };
  viewer.onclose = () => viewer.remove();
  document.body.append(viewer);
  draw();
  viewer.showModal();
}
function renderSitter() {
  const p = searchResults?.find((p) => p.id === selected);
  const back = button("See more sitters", () => navigate("Search results"));
  if (!p) {
    detail.append(back, el("h2", {}, "Sitter unavailable"));
    return;
  }
  const c = p.capabilities;
  const contact = () =>
    openAction(
      "booking_request",
      { provider_id: p.id, ...filters },
      "Request overnight boarding",
    );
  const requestStay = button("Request this stay", contact, true);
  const connect = button("Contact", contact, true);
  connect.disabled = requestStay.disabled = !p.compatible;
  const gallery = el("div", { class: "gallery" });
  for (let i = 0; i < 5; i++)
    gallery.append(
      el(
        "button",
        {
          type: "button",
          "aria-label": "View photo " + (i + 1),
          onclick: () => showGallery(p, i),
        },
        galleryItem(p, i),
        i === 4 ? el("b", {}, "View all 5") : null,
      ),
    );
  gallery.append(
    el(
      "div",
      { class: "locale" },
      el("strong", {}, p.area || city),
      el("span", {}, [city, p.state, p.zip].filter(Boolean).join(", ")),
    ),
    el(
      "div",
      { class: "scores" },
      el(
        "strong",
        {},
        p.rating == null ? "Boarding" : p.rating.toFixed(1) + " ★",
      ),
      el(
        "span",
        {},
        p.review_count == null
          ? nightly(p) + " per night"
          : p.review_count + " reviews",
      ),
      p.repeat_clients != null
        ? el("span", {}, p.repeat_clients + " repeat clients")
        : null,
    ),
  );
  sidebar.append(
    el(
      "div",
      { class: "profile-heading" },
      photo(p.id),
      el("h1", {}, p.sitter || p.name),
      reputation(p),
      el("div", { class: "profile-actions" }, back, saveButton(p), connect),
    ),
    gallery,
  );
  const size =
    (Date.parse(filters.end_at) - Date.parse(filters.start_at)) / 86400000;
  list.append(
    el(
      "section",
      { class: "sitter-section" },
      el("h2", {}, "Highlights"),
      el("p", {}, p.description),
      el(
        "div",
        { class: "highlights" },
        el(
          "strong",
          {},
          c.separate_room ? "Private sleeping space" : "Shared sleeping space",
        ),
        el("strong", {}, c.resident_dogs ? "Resident dog" : "No resident dogs"),
      ),
      el(
        "small",
        {},
        "Simulated sitter and reputation · Illustrative photographs",
      ),
    ),
    el(
      "section",
      { class: "sitter-section" },
      el("h2", {}, "Where your pet will stay"),
      el("p", {}, place(p)),
      el(
        "ul",
        { class: "traits" },
        ...[
          c.other_guests ? "Other guests welcome" : "One household at a time",
          c.capacity + " dog capacity",
          c.exercise_minutes + " minutes of walks daily",
          c.max_alone_hours +
            (c.max_alone_hours === 1 ? " hour" : " hours") +
            " alone at most",
        ].map((t) => el("li", {}, t)),
      ),
      el(
        "p",
        {},
        c.separate_room
          ? "Your dog can sleep separately from other pets. Bring a familiar bed or blanket."
          : "Dogs rest in a shared space. Check that your dog is comfortable around others before booking.",
      ),
    ),
    el(
      "section",
      { class: "sitter-section" },
      el("h2", {}, "Care experience"),
      el(
        "p",
        {},
        p.experience_years
          ? (p.sitter || p.name) +
              " has " +
              p.experience_years +
              " years of experience caring for dogs. " +
              (c.other_guests
                ? "Dogs from different households may share the home."
                : "Only one household stays at a time.")
          : "Ask about experience when requesting a stay.",
      ),
      el("h3", {}, "Qualifications"),
      el(
        "p",
        {},
        "Overnight dog care. No professional certifications are listed.",
      ),
    ),
    el(
      "section",
      { class: "sitter-section" },
      el("h3", {}, "Schedule"),
      el(
        "p",
        {},
        "Drop-off and pick-up are at noon UTC. Walks total " +
          c.exercise_minutes +
          " minutes a day. Check the calendar for openings.",
      ),
      el(
        "details",
        {},
        el("summary", {}, "Pets this sitter can host"),
        el(
          "p",
          {},
          "Up to " +
            c.capacity +
            (c.capacity === 1 ? " dog" : " dogs") +
            ". " +
            (p.compatible
              ? "Your selected dogs match this stay."
              : p.reasons.join(" · ")),
        ),
      ),
      el(
        "details",
        {},
        el("summary", {}, "All services (1)"),
        el(
          "p",
          {},
          "Dog boarding · " + nightly(p) + " per dog per night. " + feeNote,
        ),
      ),
    ),
    el("h2", {}, "Availability"),
    el(
      "small",
      {},
      "Green dates have space. Outlined dates are your selected nights. Gray dates are unavailable or unpublished.",
    ),
    calendar(p),
    el(
      "p",
      { class: "window-note" },
      "Simulated sitter, neighborhood, experience and reputation. Gallery scenes are illustrative.",
    ),
  );
  detail.append(
    article(
      el("span", { class: "kicker" }, "Overnight boarding"),
      el("h2", {}, nightly(p) + " per night"),
      el("p", {}, filters.pet_ids.map(petName).join(" & ")),
      el(
        "p",
        {},
        shortDate(filters.start_at) + " – " + shortDate(filters.end_at),
      ),
      metadata(
        size +
          (size === 1 ? " night" : " nights") +
          " × " +
          filters.pet_ids.length +
          " dog" +
          (filters.pet_ids.length === 1 ? "" : "s"),
        money(p.subtotal_cents),
      ),
      metadata("Booking fee", money(p.booking_fee_cents)),
      metadata("Stay estimate", money(p.price_cents)),
      el("small", {}, feeNote),
      requestStay,
      button("Change dates or pets", () => navigate("Search results")),
      ...p.reasons.map((r) => el("p", { class: "form-error" }, r)),
      el("h3", {}, "Cancellation policy"),
      el("p", {}, policy(p.cancellation_days) + " (UTC)."),
      p.cancellation_days
        ? el(
            "small",
            {},
            "Later cancellations retain the booking fee and half of the first seven nights or fewer.",
          )
        : null,
    ),
  );
}
function renderPets() {
  const pets = data.pets.filter((p) =>
    (p.name + " " + p.instructions.feeding).toLowerCase().includes(searchText),
  );
  const p = pets.find((p) => p.id === selected) || pets[0];
  if (!p) return empty("Try another pet name or feeding note.");
  selected = p.id;
  for (const pet of pets) list.append(row(pet.id, pet.name, pet.breed, pet.id));
  detail.append(
    article(
      el("span", { class: "kicker" }, "My pets / Care profile"),
      el(
        "div",
        { class: "contact-hero" },
        photo(p.id, p.name),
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
function recordHeading(imageId, eyebrow, title, subtitle) {
  return el(
    "div",
    { class: "stay-heading" },
    photo(imageId),
    el(
      "div",
      {},
      el("span", { class: "kicker" }, eyebrow),
      el("h2", {}, title),
      el("p", {}, subtitle),
    ),
  );
}
function renderStays() {
  const matches = (item) => {
    const dogs = item.pet_ids || item.plans.map((ref) => ref.pet_id);
    const notes = (item.care || []).flatMap((c) => [
      c.accepted?.instructions.feeding,
      c.proposed?.instructions.feeding,
      c.unresolved ? "Care unresolved" : "Care accepted",
    ]);
    return [
      hostName(item.provider_id),
      ...dogs.map(petName),
      item.status,
      item.reason,
      shortDate(item.start_at),
      shortDate(item.end_at),
      item.start_at.slice(0, 10),
      item.end_at.slice(0, 10),
      ...notes,
    ]
      .join(" ")
      .toLowerCase()
      .includes(searchText);
  };
  const active = data.bookings.filter(
    (b) => b.status !== "completed" && matches(b),
  );
  const archived = data.bookings
    .filter((b) => b.status === "completed" && matches(b))
    .sort((a, b) => Date.parse(b.start_at) - Date.parse(a.start_at));
  const offers = data.offers.filter(
    (o) => o.status === "offered" && matches(o),
  );
  const requests = data.requests.filter(
    (r) =>
      ["requested", "rejected", "expired", "withdrawn"].includes(r.status) &&
      matches(r),
  );
  const visible = [...active, ...offers, ...requests, ...archived];
  if (!visible.some((item) => item.id === selected)) selected = visible[0]?.id;
  if (!visible.length && searchText)
    return empty("No stays match those names, dates or care notes.");
  for (const o of offers)
    list.append(
      row(
        o.id,
        "Offer · " + hostName(o.provider_id),
        o.plans.map((ref) => petName(ref.pet_id)).join(", ") +
          " · " +
          money(o.price_cents) +
          " · Confirm by " +
          date(o.expires_at),
        o.provider_id,
      ),
    );
  for (const r of requests)
    list.append(
      row(
        r.id,
        "Request · " + hostName(r.provider_id),
        r.pet_ids.map(petName).join(", ") +
          " · " +
          r.status +
          " · " +
          shortDate(r.start_at),
        r.provider_id,
      ),
    );
  const stayRow = (b) =>
    row(
      b.id,
      b.provider_name,
      b.pet_ids.map(petName).join(", ") +
        " · " +
        b.status +
        " · " +
        shortDate(b.start_at) +
        (b.care.some((c) => c.unresolved) ? " · Care unresolved" : ""),
      b.provider_id,
    );
  for (const b of active) list.append(stayRow(b));
  if (archived.length) {
    const history = el(
      "details",
      { open: Boolean(searchText) || archived.some((b) => b.id === selected) },
      el("summary", {}, archived.length + " completed stays"),
      ...archived.map(stayRow),
    );
    list.append(history);
  }
  const o = offers.find((o) => o.id === selected);
  const r = requests.find((r) => r.id === selected);
  const b = [...active, ...archived].find((b) => b.id === selected);
  if (o) {
    detail.append(
      article(
        recordHeading(
          o.provider_id,
          "Provider offer",
          hostName(o.provider_id),
          o.plans.map((ref) => petName(ref.pet_id)).join(", "),
        ),
        facts(
          [shortDate(o.start_at), "Drop-off · noon"],
          [shortDate(o.end_at), "Pick-up · noon"],
          [money(o.price_cents), "Offer total"],
        ),
        metadata("Booking fee included", money(o.booking_fee_cents ?? 0)),
        el("small", {}, policy(o.cancellation_days) + " (UTC)"),
        metadata("Confirm by", date(o.expires_at)),
        ...o.plans.map((ref) =>
          el(
            "p",
            { class: "body-text" },
            data.pets.find((p) => p.id === ref.pet_id).name +
              " · " +
              "instructions for " +
              shortDate(o.start_at),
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
        recordHeading(
          r.provider_id,
          "Boarding request",
          hostName(r.provider_id),
          r.pet_ids.map(petName).join(", "),
        ),
        facts(
          [shortDate(r.start_at), "Drop-off · noon"],
          [shortDate(r.end_at), "Pick-up · noon"],
          [r.status, "Request status"],
        ),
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
    recordHeading(
      b.provider_id,
      b.status.replaceAll("_", " "),
      b.provider_name,
      b.pet_ids.map(petName).join(", "),
    ),
    facts(
      [shortDate(b.start_at), "Drop-off · noon"],
      [shortDate(b.end_at), "Pick-up · noon"],
      [money(b.total_cents), "Total reserved"],
    ),
    el(
      "p",
      {},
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
        el(
          "small",
          { "data-accepted-revision": c.accepted?.id },
          c.accepted
            ? "Accepted plan " +
                c.accepted.number +
                " · " +
                shortDate(c.accepted.created_at)
            : "Awaiting care approval",
        ),
        c.accepted ? instructions(c.accepted.instructions) : null,
        c.proposed?.id !== c.accepted?.id
          ? el(
              "div",
              {},
              el(
                "strong",
                {},
                "Plan " + c.proposed.number + " · " + c.decision,
              ),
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
    b.status === "confirmed"
      ? actions(
          button("Request extension", () => editExtension(b)),
          button("Cancel reservation", () =>
            openAction("cancel_booking", { id: b.id }, "Cancel reservation"),
          ),
        )
      : "",
  );
  if (data.charges.some((c) => c.booking_id === b.id)) {
    body.append(
      el("h3", {}, "Charges and receipts"),
      metadata("Boarding", money(b.subtotal_cents ?? b.total_cents)),
      metadata(
        "Booking fee included",
        money(b.total_cents - (b.subtotal_cents ?? b.total_cents)),
      ),
      el("small", {}, policy(b.cancellation_days) + " (UTC)"),
    );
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
  try {
    const r = await call("pawstay.activity_list");
    if (generation !== renderGeneration || view !== "Timeline") return;
    const items = r.activity
      .filter((a) =>
        [
          displayText(a.description),
          a.kind.replaceAll("_", " "),
          a.source,
          shortDate(a.at),
        ]
          .join(" ")
          .toLowerCase()
          .includes(searchText),
      )
      .sort(
        (a, b) =>
          Date.parse(b.at) - Date.parse(a.at) || b.sequence - a.sequence,
      );
    if (!items.length) return empty("No activity matches your search.");
    const size = 12;
    const pages = Math.ceil(items.length / size);
    pageNumber = Math.min(pageNumber, pages - 1);
    const group = items.slice(pageNumber * size, (pageNumber + 1) * size);
    const current = group.find((a) => a.id === selected) || group[0];
    selected = current.id;
    const move = (delta) => {
      pageNumber += delta;
      selected = null;
      history.pushState(null, "", address());
      render();
    };
    const prev = button("Newer", () => move(-1)),
      next = button("Older", () => move(1));
    prev.disabled = pageNumber === 0;
    next.disabled = pageNumber === pages - 1;
    list.append(
      el(
        "div",
        { class: "pager" },
        prev,
        el("span", {}, pageNumber + 1 + " / " + pages),
        next,
      ),
    );
    const label = (a) => a.kind.replace("pawstay.", "").replaceAll("_", " ");
    for (const a of group)
      list.append(
        row(
          a.id,
          label(a),
          date(a.at),
          null,
          el("span", { class: "excerpt" }, displayText(a.description)),
        ),
      );
    const booking = data.bookings.find((b) => b.id === current.entity_id);
    detail.append(
      article(
        recordHeading(
          booking?.provider_id || current.entity_id,
          current.source + " update",
          label(current),
          date(current.at),
        ),
        el("p", {}, displayText(current.description)),
        booking
          ? button("View stay at " + booking.provider_name, () =>
              navigate("Stays & care", booking.id),
            )
          : null,
      ),
    );
    history.replaceState(null, "", address());
    if (
      matchMedia("(max-width: 850px)").matches &&
      document.activeElement === document.body
    )
      detail.scrollIntoView({ block: "nearest" });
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
        metadata("Target", recordName(plan.target)),
        plan.start_at
          ? metadata("Dates", date(plan.start_at) + " → " + date(plan.end_at))
          : null,
        metadata(
          action === "booking_request" || action === "extension_request"
            ? "Estimated cost · no charge yet"
            : action === "cancel_booking"
              ? "Total retained"
              : "Simulated cost",
          money(plan.cost_cents),
        ),
        ...(plan.subtotal_cents === undefined
          ? []
          : [
              metadata("Boarding", money(plan.subtotal_cents)),
              metadata("Booking fee", money(plan.booking_fee_cents)),
              el("small", {}, policy(plan.cancellation_days) + " (UTC)"),
            ]),
        plan.cancellation_deadline
          ? metadata("Refund cutoff", date(plan.cancellation_deadline))
          : null,
        plan.late
          ? metadata("Late cancellation penalty", money(plan.penalty_cents))
          : null,
        metadata("Refund", money(plan.refund_cents)),
        ...(plan.care_revisions || []).map((ref) =>
          metadata(
            "Accepted instructions",
            petName(ref.pet_id) + " · " + shortDate(plan.start_at),
          ),
        ),
        plan.instructions ? instructions(plan.instructions) : null,
        ...plan.warnings.map((w) =>
          el("p", { class: "body-text" }, displayText(w)),
        ),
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
        dialog.close();
        const previous = selected;
        await refresh();
        const newStay =
          action === "booking_request" ||
          action === "extension_request" ||
          action === "confirm_offer";
        if (newStay) navigate("Stays & care", result.id);
        else {
          selected = previous;
          render();
        }
        delete status.dataset.loaded;
        status.textContent =
          "Saved · " + title + " · " + money(result.receipt.cost_cents);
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
  searchText = search.value.trim().toLowerCase();
  pageNumber = 0;
  selected = null;
  render();
});
try {
  const token = new URLSearchParams(location.hash.slice(1)).get("access");
  if (token) {
    history.replaceState(null, "", location.pathname);
    ({ csrf } = await request("/session", "POST", { token }));
  } else ({ csrf } = await request("/session"));
  await refresh();
  window.addEventListener("hashchange", () => readRoute().catch(showError));
} catch (e) {
  showError(e);
}
