import { el, metadata, textBlock } from "/shared/client.js";
// App-local styles use the public Host's existing controller route and CSP.
const styles = new CSSStyleSheet();
styles.replaceSync(`
:root { --accent:#176b62; --soft:#eaf5f2; --muted:#596779; }
.sidebar nav button[aria-current=page] { background:#deeee8; }
.collection-head form, dialog form { display:grid; gap:14px; width:100%; }
label { display:grid; gap:6px; font-weight:600; }
label:has(input[type=checkbox]) { display:flex; align-items:center; font-weight:400; gap:10px; }
input[type=checkbox] { width:18px; height:18px; accent-color:var(--accent); }
button { min-height:42px; }
.record strong { display:block; font-size:15px; }
.record small { margin-top:5px; }
.detail article { display:grid; gap:16px; }
.detail article .tags { margin:0; }
.detail article .metadata-line { padding:8px 0; }
.detail article > button { justify-self:start; }
.state-summary { padding:16px; border:1px solid #c5dfd4; border-radius:10px; background:#edf7f1; }
.state-summary strong { display:block; font-size:16px; margin-bottom:5px; }
.state-summary[data-state=disrupted], .state-summary[data-state=unavailable] { background:#fff4e5; border-color:#edcf9d; }
.state-summary[data-state=cancelled], .state-summary[data-state=superseded], .state-summary[data-state=expired], .state-summary[data-state=released] { background:#f1f3f6; border-color:#dce1e9; }
.empty { text-align:left; padding:24px; }
dialog h2 { margin-bottom:4px; }
dialog .actions { justify-content:flex-end; padding:12px 0 0; background:white; border-top:1px solid var(--line); }
dialog [role=alert]:not(:empty) { padding:12px; color:#8b2922; background:#fff0ed; border-radius:8px; }
dialog.booking-editor { width:100vw; max-width:none; height:100dvh; max-height:none; margin:0; border:0; border-radius:0; padding:32px max(24px, calc((100vw - 1120px)/2)); box-sizing:border-box; }
body:has(dialog.booking-editor[open]) .app-shell { display:none; }
dialog.booking-editor form { max-width:1120px; margin:auto; }
.booking-summary { background:var(--soft); border:1px solid #c5dfd4; border-radius:8px; padding:18px; display:grid; gap:8px; }
.booking-summary p { margin:0; }
.booking-fields { margin:0; border:1px solid var(--line); border-radius:8px; padding:20px; display:grid; gap:16px; min-width:0; }
.booking-fields legend { display:block; font-weight:700; padding:0 8px; }
.booking-times { display:grid; grid-template-columns:1fr 1fr; gap:20px; }
dialog .actions button { min-width:140px; }
dialog .danger { background:#a33227; color:white; border-color:#a33227; }
.back-to-list { display:none; }
@media(min-width:761px) {
  .app-shell { display:block; }

  .workspace { display:block; min-height:0; }
  .collection { border:0; padding:0 12px 24px; }
  .collection-head { padding:16px; }
  .section-title { font-size:30px; }
  #records { margin:0 16px; border:1px solid var(--line); border-radius:8px; overflow:hidden; }
  .record { padding:10px 16px; min-height:48px; display:flex; align-items:center; justify-content:space-between; gap:20px; }
  .record strong { font-size:16px; }
  .record small { margin:0; }
  body:not([data-detail=true]) .detail { display:none; }
  body[data-detail=true] .collection { display:none; }
  body[data-detail=true] .back-to-list { display:block; margin:12px 28px; }
  .detail article { padding:20px 28px; max-width:none; margin:0; }
  .reservation-facts { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:24px; }
  .reservation-facts .metadata-line { display:flex; flex-direction:column; gap:8px; }
  dialog.booking-editor { padding:28px; }
  dialog.booking-editor form { max-width:none; grid-template-columns:1fr auto; align-items:start; }
  dialog.booking-editor form > * { grid-column:1/-1; }
  dialog.booking-editor form > h2 { grid-column:1; grid-row:1; font-size:28px; padding:8px 0; }
  dialog.booking-editor form > .actions { grid-column:2; grid-row:1; padding:0; border:0; }
  .booking-summary { display:flex; flex-wrap:wrap; align-items:center; gap:12px 28px; border-radius:4px; }
  .booking-fields legend { font-size:16px; }
  .booking-fields:has(input[type=checkbox]) { display:flex; flex-wrap:wrap; gap:16px 32px; }
}
@media(max-width:760px) {
  body[data-detail=true] .collection { display:none; }
  body[data-detail=true] .back-to-list { display:block; margin:14px 18px 0; }
  body:not([data-detail=true]) .detail { display:none; }
  .sidebar nav { flex-wrap:wrap; overflow:visible; }
  .sidebar nav button { min-height:40px; }
  .detail article { padding:20px; }
  .detail article > button { width:100%; }
  dialog { max-height:92dvh; padding:20px; }
  .booking-times { grid-template-columns:1fr; gap:16px; }
  dialog .actions { flex-wrap:wrap; }
  dialog .actions button { flex:1; min-width:120px; }
  input,select { font-size:16px; min-width:0; max-width:100%; box-sizing:border-box; }
}
.sidebar { display:grid; grid-template-columns:1fr auto; align-items:center; gap:8px; padding:12px 20px 0; background:transparent; border:0; }
.sidebar .brand { padding:0; color:#185f5a; }
.sidebar-foot { display:flex; flex-direction:row; gap:16px; align-items:center; padding:0; border:0; margin:0; }
.sidebar-foot button { color:var(--accent); background:transparent; border:0; }
.sidebar nav { grid-column:1/-1; grid-row:2; flex-direction:row; gap:6px; }
.sidebar nav button { border-radius:4px 4px 0 0; color:var(--accent); }
.sidebar nav button[aria-current=page] { border-bottom:3px solid var(--accent); }
.app-main,.workspace { background:#f5f6f4; }
#status { min-height:24px; height:auto; padding:3px 28px; font-size:12px; }
body[data-section=search] .collection { background:transparent; padding:0 12px 24px; border:none; }
body[data-section=search] .collection-head, body[data-section=search] #records {
  background:white; border:1px solid #d3dcda; border-radius:6px; margin:0; padding:12px 16px; box-shadow:0 4px 10px #19333012;
}
body[data-section=search] .collection-head:first-child { justify-content:center; border-bottom:0; border-radius:6px 6px 0 0; padding-bottom:0; box-shadow:none; }
body[data-section=search] .section-title { text-align:center; width:100%; font-weight:550; font-size:32px; letter-spacing:-.03em; }
body[data-section=search] .collection-head:nth-child(2) { display:block; border-top:0; border-radius:0 0 6px 6px; }
.collection-head .room-search { grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px 20px; border:0; border-top:1px solid var(--line); padding:12px 0 0; border-radius:0; }
.room-search .when,.room-filters,.room-search .primary { grid-column:1/-1; }
.when,.filter-options,.quick-dates,.results-heading,.room-info,.slot-info { display:flex; align-items:center; flex-wrap:wrap; gap:10px; }
.quick-dates { gap:4px; }
.quick-dates button,.room-name,.time-slot,.room-search input,.room-search .primary { border-radius:5px; }
.quick-dates button { min-height:36px; padding:6px 14px; border-color:#28746f; color:#206864; }
.quick-dates button[aria-pressed=true] { background:#256c68; color:white; }
.room-filters summary { cursor:pointer; color:var(--accent); font-weight:600; padding:6px 0; }
.filter-options { gap:12px 24px; padding:10px 0; }
.filter-options label { display:flex; align-items:center; }
.filter-options input[type=number] { width:88px; }
.results-heading { gap:18px; margin-top:14px; color:#4a5d60; font-size:13px; }
body[data-section=search] #records { max-height:none; margin-top:16px; padding:0 16px; }
.room-result { display:grid; gap:6px; padding:12px 0; border-bottom:1px solid #dfe7e6; }
.room-result:last-child { border-bottom:0; }
.room-info span { color:#496068; font-size:13px; }
.room-name { min-height:36px; font-size:16px; font-weight:600; background:#236965; color:white; padding:5px 14px; border:0; border-radius:18px; }
.room-name:hover { background:#164e4a; }
.slot-info { font-weight:600; font-size:13px; }
.time-slot { background:#ddf1e7; border:1px solid #94cbb5; border-radius:22px; color:#15593e; min-height:38px; }
.time-slot:hover { background:#c6ead9; border-color:#338260; }
.room-result[data-available=false] button { background:#eef0f2; color:#4a5663; border-color:#d6dce0; }
dialog.booking-editor { background:#f9faf8; }
dialog.booking-editor form { gap:12px; }
dialog.booking-editor .actions { background:inherit; }
.booking-editor .booking-fields { background:white; border:1px solid #dae3e0; padding:16px; border-radius:6px; gap:12px; }
.booking-editor .booking-fields legend { padding:0 6px; color:#285451; }
.booking-fields input:not([type=checkbox]),.booking-fields select { font-weight:400; border-radius:4px; padding:8px 10px; }
.booking-fields label:has(input[type=checkbox]) { padding:7px 12px; border-radius:5px; background:#f1f4f4; }
.booking-fields label:has(input:checked) { background:#d7eee6; color:#104f42; }
.booking-summary { padding:14px; }
.cancel-review { max-width:520px; padding:22px; }
.cancel-review h2 { border-bottom:1px solid var(--line); padding-bottom:12px; }
.cancel-review .booking-summary { display:grid; gap:5px; }
dialog [role=alert]:empty { display:none; }
@media(max-width:760px) {
  .sidebar { padding:8px 12px 0; gap:4px; }
  .sidebar-foot small { display:none; }
  .sidebar nav { display:grid; grid-template-columns:repeat(4,auto); gap:0; justify-content:space-between; }
  .sidebar nav button { white-space:normal; padding:6px; line-height:1.25; }
  #status { padding:3px 14px; }
  body[data-section=search] .section-title { font-size:26px; }
  .collection-head .room-search { grid-template-columns:minmax(0,1fr); gap:8px; }
  .room-search > label { grid-template-columns:44px minmax(0,1fr); align-items:center; }
  .room-search input { padding:8px 6px; }
  .when { gap:6px; }
  .filter-options { align-items:flex-start; flex-direction:column; gap:8px; }
  .room-result { grid-template-columns:minmax(0,1fr) auto; gap:8px; padding:7px 0; }
  .room-name { min-height:32px; padding:4px 12px; font-size:15px; }
  .room-info { align-items:start; flex-direction:column; gap:3px; }
  .slot-info { flex-direction:column; align-items:end; gap:2px; font-size:12px; }
  .time-slot { padding:7px 10px; }
  .room-info span { line-height:1.25; font-size:12px; }

  .results-heading { gap:3px; justify-content:space-between; }
  .booking-editor .booking-fields { padding:12px; gap:8px; }
  .booking-times { gap:8px; }
  .booking-editor .booking-summary { gap:4px; padding:10px 12px; }
  .booking-editor .actions { position:sticky; bottom:0; padding:10px 0; background:#f9faf8; }
  dialog.booking-editor { padding:16px 16px 0; scroll-padding-bottom:80px; }
  .booking-editor .booking-fields:has(input[type=checkbox]) { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .booking-fields label:has(input[type=checkbox]) { padding:6px; gap:4px; font-size:13px; }
  .booking-fields input[type=checkbox] { flex-shrink:0; }
}
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];
const tools = {
  context: "spacebook.context",
  search: "spacebook.resources.search",
  resource: "spacebook.resources.get",
  list: "spacebook.bookings.list",
  get: "spacebook.bookings.get",
  hold: "spacebook.holds.create",
  release: "spacebook.holds.release",
  confirm: "spacebook.holds.confirm",
  replace: "spacebook.bookings.replace",
  cancel: "spacebook.bookings.cancel",
  notices: "spacebook.notifications.list",
  read: "spacebook.notifications.read",
};
let csrf,
  version,
  context,
  resources = [],
  bookings = [],
  notices = [],
  allowed = new Set(),
  section = "search",
  selected = null,
  searchArgs = null,
  busy = false;
const status = el("p", { role: "status", id: "status" }),
  list = el("div", { id: "records" }),
  detail = el("article", { "aria-label": "Details" }),
  nav = el("nav", { "aria-label": "SpaceBook navigation" }),
  dialog = el("dialog"),
  clock = el("small", {}),
  filterArea = el("div", { class: "collection-head" });
const heading = el("h2", { class: "section-title" }, "Find a room");
const button = (label, fn, attrs = {}) =>
  el(
    "button",
    {
      type: "button",
      onclick: () => Promise.resolve().then(fn).catch(error),
      ...attrs,
    },
    label,
  );
const error = (e) => {
  status.textContent = e.message;
  status.dataset.error = "true";
};
const fmt = (value) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: context.office.timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
const resourceName = (id) => resources.find((r) => r.id === id)?.name || id;
const readable = (s) => s.replaceAll("_", " ");
const primaryLabels = new Set([
  "Hold this room",
  "Confirm booking",
  "Change booking",
  "Mark read",
]);
const stateText = {
  active: [
    "Awaiting confirmation",
    "Your room and equipment are held briefly. Confirm before the hold expires.",
  ],
  confirmed: ["Booking confirmed", "Your room and equipment are reserved."],
  disrupted: [
    "Booking unavailable",
    "A resource is no longer available. The room and all equipment have been released. Choose a replacement to reserve again.",
  ],
  superseded: [
    "Booking replaced",
    "This reservation is no longer active. Open the replacement below for your current booking.",
  ],
  cancelled: [
    "Booking cancelled",
    "The room and equipment have been released.",
  ],
  expired: [
    "Hold expired",
    "This hold was not confirmed in time. Find an available room to try again.",
  ],
  released: [
    "Hold released",
    "The room and equipment are available to book again.",
  ],
};
function stateSummary(state, fallback) {
  const [title, message] = stateText[state] || fallback;
  return el(
    "section",
    {
      class: "state-summary",
      "data-state": state,
      "aria-label": "Reservation status",
    },
    el("strong", {}, title),
    el("p", {}, message),
  );
}
const sections = new Set(["search", "holds", "bookings", "notices"]);
let restoringRoute = false;
let filters = { capacity: "" };
function routeState() {
  const raw = location.hash.slice(1) || "/search";
  const route = new URL(raw, "https://spacebook.invalid");
  const pieces = route.pathname.split("/").filter(Boolean);
  if (!sections.has(pieces[0]) || pieces.length > 2)
    throw Error(
      "This page is unavailable. Use the navigation to choose a page.",
    );
  const start = route.searchParams.get("start"),
    end = route.searchParams.get("end");
  if (
    (start || end) &&
    (!start ||
      !end ||
      !Number.isFinite(Date.parse(start)) ||
      !Number.isFinite(Date.parse(end)))
  )
    throw Error(
      "This search link has invalid dates. Use Find a room to start again.",
    );
  return {
    filters: {
      capacity: route.searchParams.get("seats") || "",
      video: route.searchParams.has("video"),
      access: route.searchParams.has("stepFree"),
      available: route.searchParams.has("available"),
    },
    section: pieces[0],
    id: pieces[1] ? decodeURIComponent(pieces[1]) : null,
    interval: start ? { start_at: start, end_at: end } : null,
  };
}
function writeRoute(id = null, replace = false) {
  if (restoringRoute) return;
  const query = searchArgs
    ? "?" +
      new URLSearchParams({
        start: searchArgs.start_at,
        end: searchArgs.end_at,
        ...(filters.capacity ? { seats: filters.capacity } : {}),
        ...(filters.video ? { video: "1" } : {}),
        ...(filters.access ? { stepFree: "1" } : {}),
        ...(filters.available ? { available: "1" } : {}),
      })
    : "";
  const hash =
    "#/" + section + (id ? "/" + encodeURIComponent(id) : "") + query;
  if (location.hash !== hash)
    history[replace ? "replaceState" : "pushState"](null, "", hash);
}
async function restoreRoute(route) {
  restoringRoute = true;
  try {
    section = route.section;
    selected = null;
    render();
    if (!route.id) return;
    if (section === "search") await showResource(route.id);
    else if (section === "bookings") await showBooking(route.id);
    else if (section === "holds") {
      if (!context.holds.some((h) => h.id === route.id))
        throw Error(
          "This hold is unavailable. Choose another hold from the list.",
        );
      showHold(route.id);
    } else {
      if (!notices.some((n) => n.id === route.id))
        throw Error(
          "This notice is unavailable. Choose another notice from the list.",
        );
      showNotice(route.id);
    }
  } finally {
    restoringRoute = false;
  }
}
function selectRecord(id) {
  selected = id;
  writeRoute(id);
  document.body.dataset.detail = "true";
  for (const row of list.querySelectorAll("[data-record-id]"))
    row.setAttribute("aria-pressed", String(row.dataset.recordId === id));
  window.scrollTo(0, 0);
}
const root = document.querySelector("#app");
root.replaceChildren(
  el(
    "div",
    { class: "app-shell" },
    el(
      "aside",
      { class: "sidebar" },
      el(
        "div",
        { class: "brand" },
        el("span", { class: "brand-mark" }, "S"),
        el("h1", {}, "SpaceBook"),
      ),
      nav,
      el(
        "div",
        { class: "sidebar-foot" },
        clock,
        button("Refresh", () => refresh()),
      ),
    ),
    el(
      "main",
      { class: "app-main" },

      status,
      el(
        "div",
        { class: "workspace" },
        el(
          "section",
          { class: "collection" },
          el("div", { class: "collection-head" }, heading),
          filterArea,
          list,
        ),
        el(
          "section",
          { class: "detail" },
          button("Back to list", () => navigate(section), {
            class: "back-to-list",
          }),
          detail,
        ),
      ),
    ),
  ),
  dialog,
);
async function request(url, method = "GET", body) {
  const r = await fetch(url, {
    method,
    headers:
      method === "POST"
        ? { "Content-Type": "application/json", "X-Pale-CSRF": csrf }
        : {},
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Request failed");
  return result;
}
async function call(name, args = {}) {
  const r = await request("/api/call", "POST", { name, arguments: args });
  if (!["ok", "committed"].includes(r.status))
    throw Object.assign(
      Error(
        r.status === "stale_version"
          ? "Availability changed. Close this form and refresh before trying again."
          : r.message || r.status,
      ),
      { code: r.status },
    );
  return r;
}
function parts(value) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: context.office.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(value))
      .map((p) => [p.type, p.value]),
  );
}
function localInput(value) {
  const p = parts(value);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
function toInstant(value) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))
    throw Error("Enter a valid date and time.");
  const target = Date.parse(value + "Z");
  let candidate = target;
  for (let i = 0; i < 4; i++) {
    const shown = Date.parse(localInput(candidate) + "Z");
    candidate += target - shown;
  }
  if (localInput(candidate) !== value)
    throw Error("This local time does not exist in the office time zone.");
  return new Date(candidate).toISOString();
}
function defaultInterval() {
  const p = parts(context.virtual_now);
  let day = new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`);
  for (let i = 0; i < 370; i++) {
    const date = day.toISOString().slice(0, 10),
      start = toInstant(date + "T14:00");
    if (
      context.office.weekdays.includes(day.getUTCDay()) &&
      Date.parse(start) > Date.parse(context.virtual_now)
    )
      return { start_at: start, end_at: toInstant(date + "T15:00") };
    day.setUTCDate(day.getUTCDate() + 1);
  }
  throw Error("No open date found.");
}
function setBusy(value) {
  busy = value;
  root.setAttribute("aria-busy", String(value));
  for (const b of document.querySelectorAll("#app button, .room-search input"))
    b.disabled = value || Boolean(b.dataset.denied);
}
async function refresh() {
  if (busy) return;
  setBusy(true);
  try {
    allowed = new Set((await request("/api/tools")).tools.map((t) => t.name));
    const c = await call(tools.context);
    context = c;
    version = c.version;
    let route;
    try {
      route = routeState();
    } catch (e) {
      section = "search";
      searchArgs ||= defaultInterval();
      render();
      throw e;
    }
    filters = route.filters;
    searchArgs = route.interval || searchArgs || defaultInterval();
    const r = await call(tools.search, searchArgs);
    resources = r.items;
    version = r.version;
    const b = await call(tools.list);
    bookings = b.items;
    version = b.version;
    const n = await call(tools.notices);
    notices = n.items;
    version = n.version;
    clock.textContent = `${context.office.name} · ${context.office.timezone} · ${fmt(context.virtual_now)}`;
    await restoreRoute(route);
    writeRoute(selected, true);
    status.textContent = "Availability refreshed";
    delete status.dataset.error;
  } finally {
    setBusy(false);
  }
}
function can(label, name, fn) {
  return button(label, fn, {
    class: primaryLabels.has(label) ? "primary" : "",
    ...(allowed.has(name) ? {} : { disabled: true, "data-denied": "true" }),
  });
}
function navigate(id) {
  section = id;
  selected = null;
  writeRoute();
  render();
  status.textContent = "";
  delete status.dataset.error;
}
function searchPanel() {
  const start = el("input", {
    type: "datetime-local",
    value: localInput(searchArgs.start_at),
    required: true,
    "aria-label": "Search start",
  });
  const end = el("input", {
    type: "datetime-local",
    value: localInput(searchArgs.end_at),
    required: true,
    "aria-label": "Search end",
  });
  const capacity = el("input", {
    type: "number",
    min: 1,
    max: 999,
    placeholder: "Any",
    value: filters.capacity,
  });
  const video = el("input", { type: "checkbox", checked: filters.video });
  const access = el("input", { type: "checkbox", checked: filters.access });
  const available = el("input", {
    type: "checkbox",
    checked: filters.available,
  });
  const dates = el("div", { class: "quick-dates" });
  const today = localInput(context.virtual_now).slice(0, 10);
  const tomorrow = new Date(Date.parse(today + "T00:00Z") + 86400000)
    .toISOString()
    .slice(0, 10);
  const markDate = () => {
    for (const choice of dates.children)
      choice.setAttribute(
        "aria-pressed",
        String(
          [start, end].every(
            (input) => input.value.slice(0, 10) === choice.dataset.date,
          ),
        ),
      );
  };
  for (const [label, date] of [
    ["Today", today],
    ["Tomorrow", tomorrow],
  ]) {
    dates.append(
      button(
        label,
        () => {
          start.value = date + "T" + (start.value.slice(11) || "14:00");
          end.value = date + "T" + (end.value.slice(11) || "15:00");
          markDate();
        },
        { "data-date": date },
      ),
    );
  }
  markDate();
  for (const field of [start, end]) field.addEventListener("input", markDate);
  const active = !!(
    filters.capacity ||
    filters.video ||
    filters.access ||
    filters.available
  );
  const extra = el(
    "details",
    { class: "room-filters", open: active },
    el("summary", {}, active ? "Room filters · Applied" : "Room filters"),
    el(
      "div",
      { class: "filter-options" },
      el("label", {}, "Minimum seats", capacity),
      el("label", {}, video, "Built-in video"),
      el("label", {}, access, "Step-free access"),
      el("label", {}, available, "Available only"),
      button("Clear filters", () => {
        capacity.value = "";
        video.checked = access.checked = available.checked = false;
        form.requestSubmit();
      }),
    ),
  );
  const form = el(
    "form",
    { class: "room-search" },
    el(
      "div",
      { class: "when" },
      dates,
      el("small", {}, context.office.name + " · " + context.office.timezone),
    ),
    el("label", {}, "From", start),
    el("label", {}, "Until", end),
    extra,
    el("button", { type: "submit", class: "primary" }, "Search availability"),
  );
  form.onsubmit = async (event) => {
    event.preventDefault();
    try {
      const interval = {
        start_at: toInstant(start.value),
        end_at: toInstant(end.value),
      };
      if (Date.parse(interval.end_at) <= Date.parse(interval.start_at))
        throw Error("Choose an end time after the start.");
      const previous = searchArgs;
      const previousFilters = filters;
      filters = {
        capacity: capacity.value,
        video: video.checked,
        access: access.checked,
        available: available.checked,
      };
      searchArgs = interval;
      writeRoute();
      try {
        await refresh();
      } catch (e) {
        filters = previousFilters;
        searchArgs = previous;
        writeRoute(null, true);
        throw e;
      }
    } catch (e) {
      error(e);
    }
  };
  const invalidate = () => {
    list.replaceChildren();
    filterArea.querySelector(".results-heading").textContent =
      "Search again to see rooms for these choices.";
  };
  form.addEventListener("input", invalidate);
  dates.addEventListener("click", invalidate);
  filterArea.append(form);
  // Keep equipment and all rooms available to the editor and linked history.
  const rooms = resources.filter(
    (r) =>
      r.kind === "room" &&
      (!filters.capacity || r.capacity >= Number(filters.capacity)) &&
      (!filters.video || r.video === true) &&
      (!filters.access || r.step_free === true) &&
      (!filters.available || r.available),
  );
  const format = (value, options) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: context.office.timezone,
      ...options,
    }).format(new Date(value));
  const date = format(searchArgs.start_at, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = [searchArgs.start_at, searchArgs.end_at]
    .map((v) => format(v, { timeStyle: "short" }))
    .join(" – ");
  filterArea.append(
    el(
      "div",
      { class: "results-heading" },
      el(
        "h3",
        {},
        rooms.length + " matching " + (rooms.length === 1 ? "room" : "rooms"),
      ),
      el("span", {}, date + " · " + time),
    ),
  );
  for (const r of rooms) {
    const features = [
      r.capacity + " seats",
      r.video === true ? "Built-in video" : null,
      r.step_free === true ? "Step-free" : null,
    ].filter(Boolean);
    const room = button(r.name, () => showResource(r.id), {
      class: "room-name",
      "data-record-id": r.id,
    });
    const slot = r.available
      ? can(time, tools.hold, () => bundleForm(null, r.id))
      : button("Unavailable", () => showResource(r.id));
    slot.className = "time-slot";
    slot.setAttribute(
      "aria-label",
      r.available
        ? "Book " + r.name + " at " + time
        : "View conflict for " + r.name,
    );
    list.append(
      el(
        "article",
        { class: "room-result", "data-available": String(r.available) },
        el(
          "div",
          { class: "room-info" },
          room,
          el("span", {}, features.join(" · ")),
        ),
        el("div", { class: "slot-info" }, el("span", {}, date), slot),
      ),
    );
  }
}

function render() {
  document.body.dataset.section = section;
  document.body.dataset.detail = "false";
  nav.replaceChildren(
    ...[
      ["search", "Find a room"],
      ["holds", "My holds"],
      ["bookings", "My bookings"],
      ["notices", "Activity & notices"],
    ].map(([id, label]) =>
      button(label, () => navigate(id), {
        "aria-current": section === id ? "page" : null,
      }),
    ),
  );
  heading.textContent = {
    search: "Find a room",
    holds: "My holds",
    bookings: "My bookings",
    notices: "Activity & notices",
  }[section];
  filterArea.replaceChildren();
  list.replaceChildren();
  detail.replaceChildren(
    el(
      "div",
      { class: "empty" },
      el(
        "h2",
        {},
        section === "search"
          ? "A space for your next meeting"
          : "Your reservation details",
      ),
      el(
        "p",
        {},
        section === "search"
          ? "Choose a room to check availability, add equipment and reserve your time."
          : "Select an item to see its current status and available actions.",
      ),
    ),
  );
  if (section === "search") {
    searchPanel();
  } else if (section === "holds") {
    for (const h of context.holds)
      list.append(
        row(
          h.id,
          h.title,
          `${readable(h.status)} · ${resourceName(h.room_id)}`,
          () => showHold(h.id),
        ),
      );
  } else if (section === "bookings") {
    for (const b of bookings.slice().reverse())
      list.append(
        row(
          b.id,
          b.title,
          `${readable(b.status)}${b.past ? " · Past" : ""} · ${resourceName(b.room_id)}`,
          () => showBooking(b.id),
        ),
      );
  } else
    for (const n of notices.slice().reverse())
      list.append(
        row(
          n.id,
          readable(n.type),
          `${n.read ? "Read" : "Unread"} · ${fmt(n.at)}`,
          () => showNotice(n.id),
        ),
      );
  if (!list.children.length) {
    const emptyText = {
      holds: ["No holds yet", "Choose a room to start a temporary hold."],
      bookings: [
        "No bookings yet",
        "Find a room, then confirm your hold to reserve it.",
      ],
      notices: ["You’re all caught up", "Booking updates will appear here."],
    }[section] || ["No matching rooms", "Try another time to find a room."];
    list.append(
      el(
        "div",
        { class: "empty" },
        el("h3", {}, emptyText[0]),
        el("p", {}, emptyText[1]),
      ),
    );
  }
}
function row(id, title, subtitle, fn) {
  return button("", fn, { class: "record", "data-record-id": id }).appendChild(
    el("span", {}, el("strong", {}, title), el("small", {}, subtitle)),
  ).parentNode;
}
function recordDetails(r) {
  return [
    el("h2", {}, r.title),
    stateSummary(r.status, [
      readable(r.status),
      "View the reservation details below.",
    ]),
    el(
      "section",
      { class: "reservation-facts", "aria-label": "Reservation details" },
      metadata("Room", resourceName(r.room_id)),
      metadata(
        "Equipment",
        r.equipment_ids.map(resourceName).join(", ") || "None",
      ),
      metadata("Starts", fmt(r.start_at)),
      metadata("Ends", fmt(r.end_at)),
    ),
  ];
}
async function showResource(id) {
  section = "search";
  selectRecord(id);
  setBusy(true);
  try {
    const r = await call(tools.resource, { id, ...searchArgs });
    version = r.version;
    const x = r.item;
    detail.replaceChildren(
      el("h2", {}, x.name),
      metadata("Capacity", x.capacity + " people"),
      metadata(
        "Step-free access",
        x.step_free === null ? "Unknown" : x.step_free ? "Yes" : "No",
      ),
      metadata(
        "Built-in video",
        x.video === null ? "Unknown" : x.video ? "Yes" : "No",
      ),
      stateSummary(x.available ? "available" : "unavailable", [
        x.available
          ? "Available for your meeting"
          : "Unavailable for this time",
        x.available
          ? "Create a five-minute hold, then confirm your reservation."
          : "Choose another room or search a different time.",
      ]),
      metadata("From", fmt(searchArgs.start_at)),
      metadata("Until", fmt(searchArgs.end_at)),
      el("h3", {}, "Room schedule"),
      ...(x.busy.length
        ? []
        : [el("p", {}, "No conflicts during your selected time.")]),
      ...x.busy.map((b) =>
        el(
          "p",
          {},
          `${readable(b.kind)} · ${fmt(b.start_at)} – ${fmt(b.end_at)}`,
        ),
      ),
      ...(x.available
        ? [can("Hold this room", tools.hold, () => bundleForm(null, x.id))]
        : [
            button("Choose another room", () => navigate("search"), {
              class: "primary",
            }),
          ]),
    );
  } finally {
    setBusy(false);
  }
}
function showHold(id) {
  const h = context.holds.find((x) => x.id === id);
  selectRecord(id);
  detail.replaceChildren(
    ...recordDetails(h),
    metadata("Hold expires", fmt(h.expires_at)),
    el("p", {}, "A hold is temporary. Confirm it to make a reservation."),
  );
  if (h.status === "active")
    detail.append(
      can("Confirm booking", tools.confirm, () =>
        simpleForm(
          "Confirm booking",
          tools.confirm,
          { id },
          "Confirm this room and equipment?",
          () => {
            section = "bookings";
          },
        ),
      ),
      can("Release hold", tools.release, () =>
        simpleForm(
          "Release hold",
          tools.release,
          { id },
          "Release this room and all held equipment?",
        ),
      ),
    );
}
async function showBooking(id) {
  if (section !== "bookings") {
    section = "bookings";
    render();
  }
  selectRecord(id);
  setBusy(true);
  try {
    const response = await call(tools.get, { id });
    version = response.version;
    const b = response.item;
    detail.replaceChildren(
      ...recordDetails(b),
      ...(b.previous_id
        ? [button("View previous booking", () => showBooking(b.previous_id))]
        : []),
      ...(b.replacement_id
        ? [
            button(
              "View replacement booking",
              () => showBooking(b.replacement_id),
              { class: "primary" },
            ),
          ]
        : []),
      el("h3", {}, "Activity"),
      ...b.history.map((h) =>
        el(
          "p",
          {},
          `${fmt(h.at)} · ${readable(h.action)}${h.reason ? " · " + h.reason : ""}`,
        ),
      ),
    );
    if (
      ["confirmed", "disrupted"].includes(b.status) &&
      Date.parse(b.start_at) > Date.parse(context.virtual_now)
    )
      detail.append(
        can("Change booking", tools.replace, () => bundleForm(b)),
        can("Cancel booking", tools.cancel, () =>
          formShell("Cancel booking", tools.cancel, () => ({ id }), [
            el("strong", {}, b.title),
            bookingSummary(b),
            el(
              "p",
              {},
              "Cancel this booking and release its room and equipment? The cancelled booking and its activity history remain available.",
            ),
          ]),
        ),
      );
  } finally {
    setBusy(false);
  }
}
function showNotice(id) {
  selectRecord(id);
  const n = notices.find((x) => x.id === id);
  detail.replaceChildren(
    el("h2", {}, readable(n.type)),
    textBlock(n.reason),
    metadata("When", fmt(n.at)),
    metadata("Status", n.read ? "Read" : "Unread"),
  );
  if (!n.read)
    detail.append(
      can("Mark read", tools.read, () =>
        simpleForm(
          "Mark read",
          tools.read,
          { id },
          "Mark this notice as read?",
        ),
      ),
    );
  if (bookings.some((b) => b.id === n.object_id))
    detail.append(button("View booking", () => showBooking(n.object_id)));
}
function bookingSummary(b) {
  const interval = new Intl.DateTimeFormat("en-US", {
    timeZone: context.office.timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).formatRange(new Date(b.start_at), new Date(b.end_at));
  return el(
    "section",
    { class: "booking-summary", "aria-label": "Reservation summary" },
    el("strong", {}, resourceName(b.room_id)),
    el(
      "p",
      {},
      `${interval} · ${(Date.parse(b.end_at) - Date.parse(b.start_at)) / 60000} min`,
    ),
    el("small", {}, context.office.timezone),
    el(
      "p",
      {},
      `Equipment: ${b.equipment_ids.map(resourceName).join(", ") || "None"}`,
    ),
  );
}
function formShell(title, name, argsBuilder, contents, onSuccess = () => {}) {
  const editor = [tools.hold, tools.replace].includes(name);
  dialog.className = editor
    ? "booking-editor"
    : name === tools.cancel
      ? "cancel-review"
      : "";
  dialog.setAttribute("aria-labelledby", "booking-form-title");
  const captured = structuredClone(version);
  let pending = null;
  const msg = el("p", { role: "alert" }),
    submit = el(
      "button",
      { type: "submit", class: name === tools.cancel ? "danger" : "primary" },
      title,
    ),
    close = button(
      name === tools.cancel
        ? "Keep booking"
        : editor
          ? "Cancel changes"
          : "Close",
      () => dialog.close(),
      { "data-close": "true" },
    ),
    form = el(
      "form",
      {},
      el(
        "h2",
        { id: "booking-form-title" },
        editor
          ? name === tools.replace
            ? "Edit booking"
            : "Booking details"
          : title,
      ),
      ...contents,
      msg,
      el("div", { class: "actions" }, close, submit),
    );
  dialog.replaceChildren(form);
  form.onsubmit = async (event) => {
    event.preventDefault();
    submit.disabled = true;
    close.disabled = true;
    try {
      const args = { ...argsBuilder(), expected_version: captured },
        signature = JSON.stringify(args);
      if (!pending || pending.signature !== signature)
        pending = { signature, id: "web-" + crypto.randomUUID() };
      const result = await call(name, { ...args, request_id: pending.id });
      onSuccess(result);
      dialog.close();
      if ([tools.confirm, tools.replace, tools.cancel].includes(name))
        section = "bookings";
      else if ([tools.hold, tools.release].includes(name)) section = "holds";
      else if (name === tools.read) section = "notices";
      writeRoute(result.item?.id);
      await refresh();
      status.textContent =
        {
          [tools.hold]: "Hold created — confirm it to reserve your room.",
          [tools.confirm]: "Booking confirmed.",
          [tools.replace]: "Replacement confirmed.",
          [tools.cancel]: "Booking cancelled.",
          [tools.release]: "Hold released.",
          [tools.read]: "Notice marked as read.",
        }[name] || "Changes saved";
      if (result.item?.id) {
        if ([tools.confirm, tools.replace, tools.cancel].includes(name))
          await showBooking(result.item.id);
        else if ([tools.hold, tools.release].includes(name))
          showHold(result.item.id);
        else if (name === tools.read) showNotice(result.item.id);
      }
    } catch (e) {
      msg.textContent =
        e.code === "resource_unavailable"
          ? "This room or equipment is unavailable for the selected time. Your booking has not changed. Choose another room, equipment or time."
          : e.message;
      msg.dataset.code = e.code || "request_failed";
      msg.scrollIntoView({ block: "center" });
    } finally {
      submit.disabled = false;
      close.disabled = false;
    }
  };
  dialog.showModal();
}
function simpleForm(title, name, args, explanation, onSuccess) {
  formShell(title, name, () => args, [el("p", {}, explanation)], onSuccess);
}
function bundleForm(booking, roomId) {
  const initial = booking || {
    ...searchArgs,
    room_id: roomId,
    equipment_ids: [],
    title: "",
  };
  const title = el("input", {
      name: "title",
      value: initial.title,
      required: true,
      maxlength: 200,
      "aria-label": "Meeting title",
    }),
    room = el(
      "select",
      { "aria-label": "Room" },
      ...resources
        .filter((r) => r.kind === "room")
        .map((r) =>
          el(
            "option",
            { value: r.id, selected: r.id === initial.room_id },
            `${r.name} · ${r.capacity} people`,
          ),
        ),
    );
  const equipment = resources
    .filter((r) => r.kind === "equipment")
    .map((r) => ({
      r,
      input: el("input", {
        type: "checkbox",
        value: r.id,
        checked: initial.equipment_ids.includes(r.id),
        "aria-label": r.name,
      }),
    }));
  const start = el("input", {
      type: "datetime-local",
      value: localInput(initial.start_at),
      required: true,
      "aria-label": "Booking start",
    }),
    end = el("input", {
      type: "datetime-local",
      value: localInput(initial.end_at),
      required: true,
      "aria-label": "Booking end",
    });
  const summary = bookingSummary(initial);
  summary.setAttribute("aria-live", "polite");
  const updateSummary = () => {
    if (!start.value || !end.value) {
      summary.textContent = "Enter both dates and times.";
      return;
    }
    try {
      if (start.value >= end.value)
        throw Error("Choose an end time after the start.");
      const next = bookingSummary({
        room_id: room.value,
        start_at: toInstant(start.value),
        end_at: toInstant(end.value),
        equipment_ids: equipment
          .filter((x) => x.input.checked)
          .map((x) => x.r.id),
      });
      summary.replaceChildren(...next.childNodes);
    } catch (e) {
      summary.textContent = e.message;
    }
  };
  [room, start, end, ...equipment.map((x) => x.input)].forEach((input) =>
    input.addEventListener("change", updateSummary),
  );
  const controls = [
    el(
      "fieldset",
      { class: "booking-fields" },
      el("legend", {}, "Reservation details"),
      el("label", {}, "Meeting title", title),

      el(
        "div",
        { class: "booking-times" },
        el("label", {}, "Starts", start),
        el("label", {}, "Ends", end),
      ),
      el("small", {}, `All times in ${context.office.timezone}`),
      el("label", {}, "Room", room),
    ),
    el(
      "fieldset",
      { class: "booking-fields" },
      el("legend", {}, "Equipment (up to two)"),
      ...equipment.map(({ r, input }) => el("label", {}, input, r.name)),
    ),
    summary,
    el(
      "p",
      {},
      booking
        ? "The existing booking changes only if all replacement resources are available."
        : "This creates a temporary hold. Confirm separately to reserve the room.",
    ),
  ];
  formShell(
    booking ? "Save replacement" : "Create hold",
    booking ? tools.replace : tools.hold,
    () => ({
      ...(booking ? { id: booking.id } : {}),
      title: title.value,
      room_id: room.value,
      equipment_ids: equipment
        .filter((x) => x.input.checked)
        .map((x) => x.r.id),
      start_at: toInstant(start.value),
      end_at: toInstant(end.value),
    }),
    controls,
    () => {
      section = booking ? "bookings" : "holds";
    },
  );
}
window.addEventListener("popstate", () => {
  dialog.close();
  refresh().catch(error);
});
try {
  const token =
    location.hash.startsWith("#access=") &&
    new URLSearchParams(location.hash.slice(1)).get("access");
  if (token) {
    history.replaceState(null, "", location.pathname + "#/search");
    ({ csrf } = await request("/session", "POST", { token }));
  } else ({ csrf } = await request("/session"));
  await refresh();
} catch (e) {
  error(e);
}
