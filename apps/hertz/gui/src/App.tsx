import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

import heroImg from "./assets/hero.jpg";
import economyImg from "./assets/economy.jpg";
import compactImg from "./assets/compact.jpg";
import midsizeImg from "./assets/midsize.jpg";
import standardImg from "./assets/standard.jpg";
import fullsizeImg from "./assets/fullsize.jpg";
import premiumImg from "./assets/premium.jpg";
import luxuryImg from "./assets/luxury.jpg";
import suvCompactImg from "./assets/suv-compact.jpg";
import suvMidsizeImg from "./assets/suv-midsize.jpg";
import suvStandardImg from "./assets/suv-standard.jpg";
import suvLargeImg from "./assets/suv-large.jpg";
import minivanImg from "./assets/minivan.jpg";
import electricImg from "./assets/electric.jpg";
import sportsImg from "./assets/sports.jpg";

type Catalog = ApiResponse<typeof api, "getCatalog">;
type LocationInfo = Catalog["locations"][number];
type CarClassInfo = Catalog["classes"][number];
type ExtraInfo = Catalog["extras"][number];
type Reservation = ApiResponse<typeof api, "listReservations">["reservations"][number];
type Breakdown = Reservation["breakdown"];

const CLASS_IMAGES: Record<string, string> = {
  ECAR: economyImg,
  CCAR: compactImg,
  ICAR: midsizeImg,
  SCAR: standardImg,
  FCAR: fullsizeImg,
  PCAR: premiumImg,
  LCAR: luxuryImg,
  CSUV: suvCompactImg,
  MSUV: suvMidsizeImg,
  SSUV: suvStandardImg,
  LSUV: suvLargeImg,
  MVAR: minivanImg,
  ELAR: electricImg,
  SPOR: sportsImg,
};

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
function money(cents: number): string {
  return usd.format(cents / 100);
}

function fmtDateTime(s: string): string {
  const [datePart = "", timePart = ""] = s.split("T");
  const d = new Date(`${datePart}T00:00:00`);
  const dateStr = Number.isNaN(d.getTime())
    ? datePart
    : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const [hStr = "0", mStr = "00"] = timePart.split(":");
  const h = Number(hStr);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${dateStr} · ${h12}:${mStr} ${ampm}`;
}

function fmtDateShort(s: string): string {
  const [datePart = ""] = s.split("T");
  const d = new Date(`${datePart}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? datePart
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function datePlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const TIME_OPTIONS: { value: string; label: string }[] = [];
for (let h = 0; h < 24; h++) {
  for (const m of [0, 30]) {
    const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    TIME_OPTIONS.push({ value, label: `${h12}:${String(m).padStart(2, "0")} ${ampm}` });
  }
}

interface SearchState {
  pickupLocationCode: string;
  dropoffLocationCode: string;
  sameLocation: boolean;
  pickupDate: string;
  pickupTime: string;
  returnDate: string;
  returnTime: string;
  driverAge: number;
}

function defaultSearch(): SearchState {
  return {
    pickupLocationCode: "WASX10",
    dropoffLocationCode: "WASX10",
    sameLocation: true,
    pickupDate: datePlus(7),
    pickupTime: "10:00",
    returnDate: datePlus(10),
    returnTime: "10:00",
    driverAge: 25,
  };
}

function pickupAtOf(s: SearchState): string {
  return `${s.pickupDate}T${s.pickupTime}`;
}
function returnAtOf(s: SearchState): string {
  return `${s.returnDate}T${s.returnTime}`;
}

function Wordmark() {
  return (
    <span className="inline-flex flex-col leading-none" aria-label="Hertz">
      <span className="text-[28px] font-black italic tracking-tight text-black">Hertz</span>
      <span className="mt-[2px] h-[5px] w-full -skew-x-[24deg] bg-[var(--accent)]" />
    </span>
  );
}

function BreakdownLines({ b, showPoints = true }: { b: Breakdown; showPoints?: boolean }) {
  const rows: { label: string; value: string; bold?: boolean; negative?: boolean }[] = [
    {
      label: `Rental (${b.days} day${b.days === 1 ? "" : "s"} × ${money(b.dailyRateCents)}/day)`,
      value: money(b.baseRateCents),
    },
  ];
  if (b.payNowDiscountCents > 0) {
    rows.push({ label: "Pay Now discount (12% off base rate)", value: `−${money(b.payNowDiscountCents)}`, negative: true });
  }
  for (const e of b.extras) {
    rows.push({
      label: `${e.name} × ${e.qty} (${money(e.perDayCents)}/day)`,
      value: money(e.totalCents),
    });
  }
  if (b.youngDriverFeeCents > 0) {
    rows.push({ label: "Young Driver Fee (driver under 25)", value: money(b.youngDriverFeeCents) });
  }
  if (b.oneWayFeeCents > 0) {
    rows.push({ label: "One-Way Fee (different drop-off location)", value: money(b.oneWayFeeCents) });
  }
  rows.push({ label: "Subtotal", value: money(b.subtotalCents) });
  if (b.airportConcessionCents > 0) {
    rows.push({ label: "Airport Concession Fee Recovery", value: money(b.airportConcessionCents) });
  }
  if (b.customerFacilityCents > 0) {
    rows.push({ label: "Customer Facility Charge", value: money(b.customerFacilityCents) });
  }
  rows.push({ label: "Vehicle Licensing Cost Recovery", value: money(b.vehicleLicensingCents) });
  rows.push({ label: `Taxes (${(b.taxRate * 100).toFixed(2)}%)`, value: money(b.taxCents) });
  rows.push({ label: "Total", value: money(b.totalCents), bold: true });
  return (
    <div>
      <dl className="divide-y divide-[var(--border)]">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-4 py-1.5">
            <dt className={`text-sm ${r.bold ? "font-bold text-black" : "text-[var(--body)]"}`}>{r.label}</dt>
            <dd className={`text-sm whitespace-nowrap ${r.bold ? "text-base font-bold text-black" : ""} ${r.negative ? "text-green-700" : ""}`}>
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-sm">
        {b.prepaidCents > 0 ? (
          <>
            <p className="flex justify-between"><span>Paid today (Pay Now)</span><span className="font-semibold text-black">{money(b.prepaidCents)}</span></p>
            <p className="flex justify-between"><span>Due at counter</span><span className="font-semibold text-black">{money(b.dueAtCounterCents)}</span></p>
          </>
        ) : (
          <p className="flex justify-between"><span>Due at counter (Pay Later)</span><span className="font-semibold text-black">{money(b.dueAtCounterCents)}</span></p>
        )}
        {showPoints && (
          <p className="flex justify-between"><span>Gold Plus Rewards points earned</span><span className="font-semibold text-black">{b.pointsEarned} pts</span></p>
        )}
        <p className="pt-1 text-xs text-[var(--dim)]">
          A refundable authorization hold of {money(b.depositCents)} will be placed on your card at pickup.
          This is a hold only — it is not a charge and is released after the car is returned.
        </p>
      </div>
    </div>
  );
}

type View =
  | { name: "home" }
  | { name: "results" }
  | { name: "extras"; classCode: string }
  | { name: "checkout"; classCode: string }
  | { name: "confirmation"; reservation: Reservation }
  | { name: "trips" }
  | { name: "manage" }
  | { name: "detail"; reservation: Reservation }
  | { name: "account" };

export function App() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>({ name: "home" });
  const [search, setSearch] = useState<SearchState>(defaultSearch);
  const [rateType, setRateType] = useState<"paynow" | "paylater">("paylater");
  const [extrasSel, setExtrasSel] = useState<Record<string, number>>({});

  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => api.getCatalog({}) });
  const locations = useMemo(() => catalog.data?.locations ?? [], [catalog.data]);
  const classes = useMemo(() => catalog.data?.classes ?? [], [catalog.data]);
  const extrasCatalog = useMemo(() => catalog.data?.extras ?? [], [catalog.data]);

  const locName = (code: string) => locations.find((l) => l.code === code)?.name ?? code;
  const classInfo = (code: string) => classes.find((c) => c.code === code);

  const goHome = () => {
    setView({ name: "home" });
    window.scrollTo({ top: 0 });
  };

  const runSearch = () => setView({ name: "results" });

  const pickClass = (classCode: string, rt: "paynow" | "paylater") => {
    setRateType(rt);
    setExtrasSel({});
    setView({ name: "extras", classCode });
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      {/* Header — mirrors hertz.com */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-white pt-safe">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <button type="button" onClick={goHome} aria-label="Hertz home" className="shrink-0">
            <Wordmark />
          </button>
          <nav className="ml-4 hidden items-center gap-5 text-[15px] font-medium text-black md:flex" aria-label="Main">
            <button type="button" onClick={goHome} className="hover:underline">Book a car</button>
            <button type="button" onClick={() => setView({ name: "manage" })} className="hover:underline">Manage</button>
            <button type="button" onClick={() => setView({ name: "trips" })} className="hover:underline">My Trips</button>
            <button type="button" onClick={() => setView({ name: "account" })} className="hover:underline">Gold+ Rewards</button>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {catalog.data && (
              <button
                type="button"
                onClick={() => setView({ name: "account" })}
                className="hidden text-sm font-medium text-black sm:block"
                aria-label="Gold Plus Rewards points balance"
              >
                Gold+ · {catalog.data.account.pointsBalance} pts
              </button>
            )}
            <button
              type="button"
              onClick={() => setView({ name: "account" })}
              className="rounded-full border-2 border-black px-4 py-1 text-sm font-semibold text-black"
            >
              👤 Login
            </button>
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto px-4 pb-2 text-sm font-medium text-black md:hidden" aria-label="Main mobile">
          <button type="button" onClick={goHome}>Book a car</button>
          <button type="button" onClick={() => setView({ name: "manage" })}>Manage</button>
          <button type="button" onClick={() => setView({ name: "trips" })}>My Trips</button>
          <button type="button" onClick={() => setView({ name: "account" })}>Gold+</button>
        </nav>
      </header>
      <div className="bg-black px-4 py-2 text-center text-sm text-[var(--accent)]">
        Unlock members-only pricing &amp; skip the line.{" "}
        <button type="button" className="font-semibold text-white underline" onClick={() => setView({ name: "account" })}>
          Join Gold+ for free
        </button>
      </div>

      <main>
        {view.name === "home" && (
          <HomeView
            search={search}
            setSearch={setSearch}
            locations={locations}
            classes={classes}
            onSearch={runSearch}
            onTrips={() => setView({ name: "trips" })}
          />
        )}
        {view.name === "results" && (
          <ResultsView
            search={search}
            setSearch={setSearch}
            locations={locations}
            classes={classes}
            onPick={pickClass}
            onEditSearch={runSearch}
          />
        )}
        {(view.name === "extras" || view.name === "checkout") && (
          <BookingFlowView
            step={view.name}
            classCode={view.classCode}
            search={search}
            rateType={rateType}
            setRateType={setRateType}
            extrasSel={extrasSel}
            setExtrasSel={setExtrasSel}
            locations={locations}
            classes={classes}
            extrasCatalog={extrasCatalog}
            onBack={() => setView({ name: "results" })}
            onToCheckout={() => setView({ name: "checkout", classCode: view.classCode })}
            onConfirmed={(reservation) => {
              void queryClient.invalidateQueries({ queryKey: ["catalog"] });
              setView({ name: "confirmation", reservation });
              window.scrollTo({ top: 0 });
            }}
          />
        )}
        {view.name === "confirmation" && (
          <ConfirmationView
            reservation={view.reservation}
            locName={locName}
            classInfo={classInfo}
            onTrips={() => setView({ name: "trips" })}
            onHome={goHome}
          />
        )}
        {view.name === "trips" && (
          <TripsView
            locName={locName}
            classInfo={classInfo}
            onOpen={(reservation) => setView({ name: "detail", reservation })}
            onBook={goHome}
          />
        )}
        {view.name === "manage" && (
          <ManageView onFound={(reservation) => setView({ name: "detail", reservation })} />
        )}
        {view.name === "detail" && (
          <DetailView
            key={view.reservation.code + view.reservation.pickupAt + view.reservation.returnAt + view.reservation.status}
            reservation={view.reservation}
            locations={locations}
            classes={classes}
            locName={locName}
            classInfo={classInfo}
            onChanged={(reservation) => setView({ name: "detail", reservation })}
            onBack={() => setView({ name: "trips" })}
          />
        )}
        {view.name === "account" && <AccountView />}
      </main>

      <Footer onHome={goHome} />
    </div>
  );
}

/* ---------------- Booking widget ---------------- */

function BookingWidget({
  search,
  setSearch,
  locations,
  onSearch,
  compact = false,
}: {
  search: SearchState;
  setSearch: (s: SearchState) => void;
  locations: LocationInfo[];
  onSearch: () => void;
  compact?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<SearchState>) => {
    const next = { ...search, ...patch };
    if (patch.pickupLocationCode && next.sameLocation) next.dropoffLocationCode = patch.pickupLocationCode;
    if (patch.sameLocation === true) next.dropoffLocationCode = next.pickupLocationCode;
    setSearch(next);
  };
  const submit = () => {
    if (!search.pickupDate || !search.returnDate) {
      setError("Please choose pickup and drop-off dates.");
      return;
    }
    if (`${search.returnDate}T${search.returnTime}` <= `${search.pickupDate}T${search.pickupTime}`) {
      setError("Drop-off must be after pickup. Please choose a later drop-off date or time.");
      return;
    }
    const todayStr = (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    })();
    if (search.pickupDate < todayStr) {
      setError("Pickup date is in the past. Please choose a future date.");
      return;
    }
    setError(null);
    onSearch();
  };
  const inputCls =
    "w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-[15px] text-black focus:border-black focus:outline-none";
  const labelCls = "mb-1 block text-[13px] font-medium text-[var(--dim)]";
  return (
    <div>
      <div className="grid gap-3">
        <div>
          <label htmlFor="pickup-location" className={labelCls}>📍 Pickup &amp; Drop-Off Location</label>
          <select
            id="pickup-location"
            className={inputCls}
            value={search.pickupLocationCode}
            onChange={(e) => set({ pickupLocationCode: e.target.value })}
          >
            {locations.map((l) => (
              <option key={l.code} value={l.code}>{l.name} — {l.address}</option>
            ))}
          </select>
        </div>
        <label className="flex min-h-9 items-center gap-2 text-[15px] text-black">
          <input
            type="checkbox"
            className="h-5 w-5 accent-black"
            checked={search.sameLocation}
            onChange={(e) => set({ sameLocation: e.target.checked })}
            aria-label="Same Drop-Off Location"
          />
          Same Drop-Off Location
        </label>
        {!search.sameLocation && (
          <div>
            <label htmlFor="dropoff-location" className={labelCls}>📍 Drop-Off Location</label>
            <select
              id="dropoff-location"
              className={inputCls}
              value={search.dropoffLocationCode}
              onChange={(e) => set({ dropoffLocationCode: e.target.value })}
            >
              {locations.map((l) => (
                <option key={l.code} value={l.code}>{l.name} — {l.address}</option>
              ))}
            </select>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pickup-date" className={labelCls}>Pickup Date</label>
            <input id="pickup-date" type="date" className={inputCls} value={search.pickupDate}
              onChange={(e) => set({ pickupDate: e.target.value })} />
          </div>
          <div>
            <label htmlFor="pickup-time" className={labelCls}>Pickup Time</label>
            <select id="pickup-time" className={inputCls} value={search.pickupTime}
              onChange={(e) => set({ pickupTime: e.target.value })}>
              {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="return-date" className={labelCls}>Drop-Off Date</label>
            <input id="return-date" type="date" className={inputCls} value={search.returnDate}
              onChange={(e) => set({ returnDate: e.target.value })} />
          </div>
          <div>
            <label htmlFor="return-time" className={labelCls}>Drop-Off Time</label>
            <select id="return-time" className={inputCls} value={search.returnTime}
              onChange={(e) => set({ returnTime: e.target.value })}>
              {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={submit}
          className="w-full rounded-full bg-[var(--accent)] py-3 text-base font-bold text-black hover:brightness-95"
        >
          View vehicles
        </button>
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
        {!compact && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--dim)]">Discount: <span className="font-medium text-[var(--link)]">+ Add</span></span>
            <span className="text-[var(--dim)]">
              Driver&apos;s age:{" "}
              <select
                aria-label="Driver's age"
                className="ml-1 rounded border border-[var(--border)] px-1 py-0.5 font-medium text-[var(--link)]"
                value={search.driverAge}
                onChange={(e) => set({ driverAge: Number(e.target.value) })}
              >
                <option value={25}>25+</option>
                {[24, 23, 22, 21, 20, 19, 18].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </span>
          </div>
        )}
        {compact && (
          <div className="text-sm">
            <span className="text-[var(--dim)]">
              Driver&apos;s age:{" "}
              <select
                aria-label="Driver's age"
                className="ml-1 rounded border border-[var(--border)] px-1 py-0.5 font-medium text-[var(--link)]"
                value={search.driverAge}
                onChange={(e) => set({ driverAge: Number(e.target.value) })}
              >
                <option value={25}>25+</option>
                {[24, 23, 22, 21, 20, 19, 18].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Home ---------------- */

function HomeView({
  search, setSearch, locations, classes, onSearch, onTrips,
}: {
  search: SearchState;
  setSearch: (s: SearchState) => void;
  locations: LocationInfo[];
  classes: CarClassInfo[];
  onSearch: () => void;
  onTrips: () => void;
}) {
  const [tab, setTab] = useState<"book" | "rentals">("book");
  return (
    <div>
      <section className="relative">
        <img src={heroImg} alt="A white SUV driving on a highway at sunset" className="h-[560px] w-full object-cover md:h-[520px]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-transparent to-transparent" />
        <div className="absolute inset-0 mx-auto flex max-w-6xl flex-col px-4 py-6 md:flex-row md:items-start md:gap-10">
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
            <div className="mb-4 grid grid-cols-2 overflow-hidden rounded-t-lg border-b border-[var(--border)] text-center text-[15px] font-medium">
              <button
                type="button"
                onClick={() => setTab("book")}
                className={`py-2.5 ${tab === "book" ? "bg-white font-bold text-black" : "bg-[#e8e8e8] text-[var(--body)]"}`}
                aria-pressed={tab === "book"}
              >
                Book a car
              </button>
              <button
                type="button"
                onClick={() => setTab("rentals")}
                className={`py-2.5 ${tab === "rentals" ? "bg-white font-bold text-black" : "bg-[#e8e8e8] text-[var(--body)]"}`}
                aria-pressed={tab === "rentals"}
              >
                My Rentals
              </button>
            </div>
            {tab === "book" ? (
              <>
                <h1 className="mb-3 text-[26px] font-bold leading-tight text-black">Book your Hertz car rental</h1>
                <BookingWidget search={search} setSearch={setSearch} locations={locations} onSearch={onSearch} />
              </>
            ) : (
              <div>
                <h1 className="mb-3 text-[26px] font-bold leading-tight text-black">Your rentals</h1>
                <p className="mb-4 text-[15px]">View, modify or cancel an upcoming rental.</p>
                <button
                  type="button"
                  onClick={onTrips}
                  className="w-full rounded-full bg-[var(--accent)] py-3 text-base font-bold text-black"
                >
                  Go to My Trips
                </button>
              </div>
            )}
          </div>
          <div className="mt-6 hidden max-w-xl text-white md:block">
            <p className="text-[40px] font-bold leading-tight">The best of Hertz starts right here</p>
            <p className="mt-2 text-xl">Unlock members-only pricing when you book direct.*</p>
            <div className="mt-6 flex gap-8 text-sm">
              <div><p className="font-bold">🏆 2026 Most Trusted Brand</p><p className="text-white/85">Voted by customers via USA Today°</p></div>
              <div><p className="font-bold">🚶 Skip the line</p><p className="text-white/85">No hassle, just drive</p></div>
              <div><p className="font-bold">🌐 #1 Loyalty Program</p><p className="text-white/85">Voted by customers via Newsweek^</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-2xl font-bold text-black">Explore our fleet</h2>
        <p className="mt-1 text-[15px]">From easy-on-gas economy cars to three-row SUVs — pick the class that fits your trip.</p>
        <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {classes.slice(0, 8).map((c) => (
            <div key={c.code} className="overflow-hidden rounded-lg border border-[var(--border)] bg-white">
              <img src={CLASS_IMAGES[c.code] ?? ""} alt={`${c.example}`} className="h-32 w-full object-cover" />
              <div className="p-3">
                <p className="font-bold text-black">{c.name}</p>
                <p className="text-sm text-[var(--dim)]">{c.example}</p>
                <p className="mt-1 text-sm">from <span className="font-bold text-black">{money(c.dailyRateCents)}</span>/day</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-black py-10 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-2xl font-bold">Gold Plus Rewards — get on the road faster</h2>
          <p className="mt-2 max-w-2xl text-[15px] text-white/85">
            Skip the counter, go straight to your car, and earn 1 point for every $1 spent on the base rate
            toward free rental days. Gold members also pay no additional driver fee for a spouse or domestic partner.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-white/10 p-4"><p className="font-bold text-[var(--accent)]">Gold</p><p className="mt-1 text-sm text-white/85">Always free · Earn 1 point for every $1</p></div>
            <div className="rounded-lg bg-white/10 p-4"><p className="font-bold text-[var(--accent)]">Five Star</p><p className="mt-1 text-sm text-white/85">10 rentals or $2,000 · Earn 1.25 points for every $1</p></div>
            <div className="rounded-lg bg-white/10 p-4"><p className="font-bold text-[var(--accent)]">President&apos;s Circle</p><p className="mt-1 text-sm text-white/85">15 rentals or $3,000 · Earn 1.5 points for every $1</p></div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-2xl font-bold text-black">Washington DC rental locations</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {locations.map((l) => (
            <div key={l.code} className="rounded-lg border border-[var(--border)] p-4">
              <p className="font-bold text-black">{l.name}</p>
              <p className="text-sm text-[var(--dim)]">{l.address}</p>
              <p className="text-sm text-[var(--dim)]">{l.phone}{l.airport ? " · Airport location" : " · Downtown location"}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------------- Results ---------------- */

function ResultsView({
  search, setSearch, locations, classes, onPick, onEditSearch,
}: {
  search: SearchState;
  setSearch: (s: SearchState) => void;
  locations: LocationInfo[];
  classes: CarClassInfo[];
  onPick: (classCode: string, rt: "paynow" | "paylater") => void;
  onEditSearch: () => void;
}) {
  const [sort, setSort] = useState<"price" | "seats">("price");
  const [editing, setEditing] = useState(false);
  const results = useQuery({
    queryKey: ["search", search],
    queryFn: () =>
      api.searchCars({
        pickupLocationCode: search.pickupLocationCode,
        dropoffLocationCode: search.sameLocation ? search.pickupLocationCode : search.dropoffLocationCode,
        pickupAt: pickupAtOf(search),
        returnAt: returnAtOf(search),
        driverAge: search.driverAge,
      }),
  });
  const pickupName = locations.find((l) => l.code === search.pickupLocationCode)?.name ?? search.pickupLocationCode;
  const dropoffName = locations.find(
    (l) => l.code === (search.sameLocation ? search.pickupLocationCode : search.dropoffLocationCode),
  )?.name;
  const sorted = useMemo(() => {
    const rows = [...(results.data?.results ?? [])];
    if (sort === "price") rows.sort((a, b) => a.payLaterTotalCents - b.payLaterTotalCents);
    else rows.sort((a, b) => (classes.find((c) => c.code === b.classCode)?.seats ?? 0) - (classes.find((c) => c.code === a.classCode)?.seats ?? 0));
    return rows;
  }, [results.data, sort, classes]);

  return (
    <div className="bg-[var(--surface-alt)] pb-12">
      <div className="border-b border-[var(--border)] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[15px] text-black">
            <span><span className="text-[var(--dim)]">Pickup:</span> <strong>{pickupName}</strong></span>
            <span>{fmtDateTime(pickupAtOf(search))}</span>
            <span><span className="text-[var(--dim)]">Drop-off:</span> <strong>{dropoffName}</strong></span>
            <span>{fmtDateTime(returnAtOf(search))}</span>
            {results.data && <span className="text-[var(--dim)]">{results.data.days} rental day{results.data.days === 1 ? "" : "s"}</span>}
            <button type="button" className="ml-auto font-medium text-[var(--link)] underline" onClick={() => setEditing(!editing)}>
              {editing ? "Hide search" : "Modify search"}
            </button>
          </div>
          {editing && (
            <div className="mt-4 max-w-md rounded-lg border border-[var(--border)] p-4">
              <BookingWidget search={search} setSearch={setSearch} locations={locations} onSearch={() => { setEditing(false); onEditSearch(); }} compact />
            </div>
          )}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-black">Choose your car</h1>
          <label className="text-sm">
            Sort by:{" "}
            <select aria-label="Sort results" className="ml-1 rounded border border-[var(--border)] bg-white px-2 py-1" value={sort} onChange={(e) => setSort(e.target.value as "price" | "seats")}>
              <option value="price">Price (low to high)</option>
              <option value="seats">Seats (most first)</option>
            </select>
          </label>
        </div>
        {results.isPending && <p className="mt-6 text-[15px]">Searching vehicles…</p>}
        {results.error && (
          <p role="alert" className="mt-6 rounded border border-red-300 bg-red-50 p-3 text-[15px] text-red-800">
            {results.error instanceof Error ? results.error.message : "Search failed. Please try again."}
          </p>
        )}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {sorted.map((r) => {
            const c = classes.find((x) => x.code === r.classCode);
            if (!c) return null;
            const soldOut = r.available <= 0;
            const ageBlocked = search.driverAge < c.minAge;
            return (
              <article key={r.classCode} className={`overflow-hidden rounded-lg border border-[var(--border)] bg-white ${soldOut ? "opacity-70" : ""}`}>
                <div className="flex gap-4 p-4">
                  <img src={CLASS_IMAGES[c.code] ?? ""} alt={c.example} className="h-28 w-40 shrink-0 rounded object-cover" />
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-black">{c.name}</h2>
                    <p className="text-sm text-[var(--dim)]">{c.example}</p>
                    <p className="mt-1 text-sm">👤 {c.seats} seats · 🧳 {c.bags} bags · {c.transmission}</p>
                    <p className="mt-1 text-sm text-[var(--dim)]">{c.blurb}</p>
                    {soldOut ? (
                      <p className="mt-2 font-bold text-red-700">{ageBlocked ? `Drivers must be ${c.minAge}+ for this class` : "Sold out for these dates"}</p>
                    ) : (
                      <p className="mt-2 text-sm text-green-700">✓ Available{r.available <= 2 ? ` — only ${r.available} left` : ""}</p>
                    )}
                  </div>
                </div>
                {!soldOut && (
                  <div className="grid grid-cols-2 divide-x divide-[var(--border)] border-t border-[var(--border)]">
                    <div className="p-3">
                      <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--dim)]">Pay Later</p>
                      <p className="text-xl font-bold text-black">{money(r.payLaterTotalCents)} <span className="text-sm font-normal text-[var(--dim)]">total</span></p>
                      <p className="text-[13px] text-[var(--dim)]">{money(r.dailyRateCents)}/day · free cancellation</p>
                      <button type="button" onClick={() => onPick(c.code, "paylater")} className="mt-2 w-full rounded-full border-2 border-black py-1.5 font-bold text-black hover:bg-black hover:text-white" aria-label={`Select ${c.name} with Pay Later`}>
                        Select Pay Later
                      </button>
                    </div>
                    <div className="bg-[#fffbe6] p-3">
                      <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--dim)]">Pay Now · Save 12%</p>
                      <p className="text-xl font-bold text-black">{money(r.payNowTotalCents)} <span className="text-sm font-normal text-[var(--dim)]">total</span></p>
                      <p className="text-[13px] text-[var(--dim)]">Prepay today · cancellation fees apply</p>
                      <button type="button" onClick={() => onPick(c.code, "paynow")} className="mt-2 w-full rounded-full bg-[var(--accent)] py-1.5 font-bold text-black hover:brightness-95" aria-label={`Select ${c.name} with Pay Now`}>
                        Select Pay Now
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Extras + Checkout flow ---------------- */

function BookingFlowView({
  step, classCode, search, rateType, setRateType, extrasSel, setExtrasSel,
  locations, classes, extrasCatalog, onBack, onToCheckout, onConfirmed,
}: {
  step: "extras" | "checkout";
  classCode: string;
  search: SearchState;
  rateType: "paynow" | "paylater";
  setRateType: (r: "paynow" | "paylater") => void;
  extrasSel: Record<string, number>;
  setExtrasSel: (s: Record<string, number>) => void;
  locations: LocationInfo[];
  classes: CarClassInfo[];
  extrasCatalog: ExtraInfo[];
  onBack: () => void;
  onToCheckout: () => void;
  onConfirmed: (r: Reservation) => void;
}) {
  const carClass = classes.find((c) => c.code === classCode);
  const extrasArray = useMemo(
    () => Object.entries(extrasSel).filter(([, q]) => q > 0).map(([code, qty]) => ({ code, qty })),
    [extrasSel],
  );
  const dropoffCode = search.sameLocation ? search.pickupLocationCode : search.dropoffLocationCode;
  const quote = useQuery({
    queryKey: ["quote", classCode, rateType, extrasArray, search],
    queryFn: () =>
      api.getQuote({
        pickupLocationCode: search.pickupLocationCode,
        dropoffLocationCode: dropoffCode,
        pickupAt: pickupAtOf(search),
        returnAt: returnAtOf(search),
        driverAge: search.driverAge,
        carClassCode: classCode,
        rateType,
        extras: extrasArray,
      }),
  });
  const pickupName = locations.find((l) => l.code === search.pickupLocationCode)?.name ?? "";
  const dropoffName = locations.find((l) => l.code === dropoffCode)?.name ?? "";

  const setQty = (code: string, qty: number, max: number) => {
    setExtrasSel({ ...extrasSel, [code]: Math.max(0, Math.min(max, qty)) });
  };

  return (
    <div className="bg-[var(--surface-alt)] pb-12">
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--link)] underline">← Back to vehicles</button>
        <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div>
            {step === "extras" ? (
              <>
                <h1 className="text-2xl font-bold text-black">Extras &amp; protection</h1>
                <p className="mt-1 text-[15px]">Add coverage and equipment to your {carClass?.name} rental. Everything is priced per day and itemized before you pay.</p>
                <div className="mt-4 overflow-hidden rounded-lg border border-[var(--border)] bg-white">
                  <div className="flex items-center justify-between border-b border-[var(--border)] p-4">
                    <div>
                      <p className="font-bold text-black">Rate type</p>
                      <p className="text-sm text-[var(--dim)]">Pay Now saves 12% on the base rate; Pay Later keeps free cancellation.</p>
                    </div>
                    <div className="flex overflow-hidden rounded-full border-2 border-black text-sm font-bold" role="group" aria-label="Rate type">
                      <button type="button" onClick={() => setRateType("paylater")} className={`px-3 py-1.5 ${rateType === "paylater" ? "bg-black text-white" : "bg-white text-black"}`} aria-pressed={rateType === "paylater"}>Pay Later</button>
                      <button type="button" onClick={() => setRateType("paynow")} className={`px-3 py-1.5 ${rateType === "paynow" ? "bg-[var(--accent)] text-black" : "bg-white text-black"}`} aria-pressed={rateType === "paynow"}>Pay Now</button>
                    </div>
                  </div>
                  {extrasCatalog.map((e) => {
                    const qty = extrasSel[e.code] ?? 0;
                    return (
                      <div key={e.code} className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] p-4 last:border-b-0">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-black">{e.name}</p>
                          <p className="text-sm text-[var(--dim)]">{e.description}</p>
                          <p className="mt-0.5 text-sm font-medium text-black">{money(e.perDayCents)}/day</p>
                        </div>
                        {e.maxQty === 1 ? (
                          <button
                            type="button"
                            onClick={() => setQty(e.code, qty > 0 ? 0 : 1, 1)}
                            className={`rounded-full px-4 py-1.5 font-bold ${qty > 0 ? "bg-black text-white" : "border-2 border-black text-black"}`}
                            aria-label={`${qty > 0 ? "Remove" : "Add"} ${e.name}`}
                            aria-pressed={qty > 0}
                          >
                            {qty > 0 ? "✓ Added" : "Add"}
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button type="button" aria-label={`Remove one ${e.name}`} onClick={() => setQty(e.code, qty - 1, e.maxQty)} className="h-9 w-9 rounded-full border-2 border-black text-lg font-bold text-black">−</button>
                            <span className="w-6 text-center font-bold text-black" aria-label={`${e.name} quantity`}>{qty}</span>
                            <button type="button" aria-label={`Add one ${e.name}`} onClick={() => setQty(e.code, qty + 1, e.maxQty)} className="h-9 w-9 rounded-full border-2 border-black text-lg font-bold text-black">+</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <button type="button" onClick={onToCheckout} className="mt-5 w-full rounded-full bg-[var(--accent)] py-3 text-base font-bold text-black sm:w-auto sm:px-10">
                  Continue to review &amp; pay
                </button>
              </>
            ) : (
              <CheckoutForm
                search={search}
                classCode={classCode}
                rateType={rateType}
                extrasArray={extrasArray}
                dropoffCode={dropoffCode}
                onConfirmed={onConfirmed}
              />
            )}
          </div>
          <aside className="h-fit rounded-lg border border-[var(--border)] bg-white p-4 lg:sticky lg:top-32">
            <div className="flex gap-3">
              <img src={CLASS_IMAGES[classCode] ?? ""} alt={carClass?.example ?? ""} className="h-20 w-28 rounded object-cover" />
              <div>
                <p className="font-bold text-black">{carClass?.name}</p>
                <p className="text-sm text-[var(--dim)]">{carClass?.example}</p>
                <p className="text-sm">👤 {carClass?.seats} · 🧳 {carClass?.bags} bags</p>
              </div>
            </div>
            <div className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-sm">
              <p><span className="text-[var(--dim)]">Pickup:</span> {pickupName}</p>
              <p className="pl-2 text-[var(--dim)]">{fmtDateTime(pickupAtOf(search))}</p>
              <p><span className="text-[var(--dim)]">Drop-off:</span> {dropoffName}</p>
              <p className="pl-2 text-[var(--dim)]">{fmtDateTime(returnAtOf(search))}</p>
              <p><span className="text-[var(--dim)]">Driver age:</span> {search.driverAge >= 25 ? "25+" : search.driverAge}</p>
              <p><span className="text-[var(--dim)]">Rate:</span> {rateType === "paynow" ? "Pay Now (prepaid)" : "Pay Later (pay at counter)"}</p>
            </div>
            <div className="mt-2 border-t border-[var(--border)] pt-2">
              {quote.isPending && <p className="text-sm">Calculating price…</p>}
              {quote.error && <p role="alert" className="text-sm text-red-700">{quote.error instanceof Error ? quote.error.message : "Could not price this rental."}</p>}
              {quote.data && <BreakdownLines b={quote.data.breakdown} />}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function CheckoutForm({
  search, classCode, rateType, extrasArray, dropoffCode, onConfirmed,
}: {
  search: SearchState;
  classCode: string;
  rateType: "paynow" | "paylater";
  extrasArray: { code: string; qty: number }[];
  dropoffCode: string;
  onConfirmed: (r: Reservation) => void;
}) {
  const [driver, setDriver] = useState({ firstName: "", lastName: "", email: "", phone: "", licenseNumber: "" });
  const [card, setCard] = useState({ number: "", expiry: "", cvc: "", name: "", zip: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: async () =>
      await api.createReservation({
        pickupLocationCode: search.pickupLocationCode,
        dropoffLocationCode: dropoffCode,
        pickupAt: pickupAtOf(search),
        returnAt: returnAtOf(search),
        driverAge: search.driverAge,
        carClassCode: classCode,
        rateType,
        extras: extrasArray,
        driver,
        cardNumber: card.number,
      }),
    onSuccess: (data) => onConfirmed(data.reservation),
    onError: (e) => setFormError(e instanceof Error ? e.message : "Reservation failed. Please check your details and try again."),
  });
  const inputCls = "w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-[15px] text-black focus:border-black focus:outline-none";
  const labelCls = "mb-1 block text-[13px] font-medium text-[var(--dim)]";
  const submit = () => {
    if (!driver.firstName.trim() || !driver.lastName.trim()) { setFormError("Please enter the driver's first and last name."); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(driver.email)) { setFormError("Please enter a valid email address."); return; }
    if (driver.phone.replace(/\D/g, "").length < 7) { setFormError("Please enter a valid phone number."); return; }
    if (driver.licenseNumber.trim().length < 4) { setFormError("Please enter the driver's license number."); return; }
    if (card.number.replace(/\D/g, "").length < 12) { setFormError("Please enter a valid card number."); return; }
    if (!/^\d{2}\/\d{2}$/.test(card.expiry)) { setFormError("Card expiry must be in MM/YY format."); return; }
    if (card.cvc.replace(/\D/g, "").length < 3) { setFormError("Please enter the card security code."); return; }
    setFormError(null);
    create.mutate();
  };
  return (
    <div>
      <h1 className="text-2xl font-bold text-black">Review &amp; {rateType === "paynow" ? "pay" : "reserve"}</h1>
      <p className="mt-1 text-[15px]">
        {rateType === "paynow"
          ? "Your card is charged today for the full prepaid amount. Cancellation fees apply after the first 24 hours."
          : "No charge today — you pay at the counter at pickup. Free cancellation any time before pickup."}
      </p>
      <div className="mt-4 rounded-lg border border-[var(--border)] bg-white p-4">
        <h2 className="text-lg font-bold text-black">Driver information</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="drv-first" className={labelCls}>First name</label><input id="drv-first" {...FIELDS.createReservation.driver.firstName} className={inputCls} value={driver.firstName} onChange={(e) => setDriver({ ...driver, firstName: e.target.value })} autoComplete="given-name" /></div>
          <div><label htmlFor="drv-last" className={labelCls}>Last name</label><input id="drv-last" {...FIELDS.createReservation.driver.lastName} className={inputCls} value={driver.lastName} onChange={(e) => setDriver({ ...driver, lastName: e.target.value })} autoComplete="family-name" /></div>
          <div><label htmlFor="drv-email" className={labelCls}>Email</label><input id="drv-email" {...FIELDS.createReservation.driver.email} type="email" className={inputCls} value={driver.email} onChange={(e) => setDriver({ ...driver, email: e.target.value })} autoComplete="email" /></div>
          <div><label htmlFor="drv-phone" className={labelCls}>Phone</label><input id="drv-phone" {...FIELDS.createReservation.driver.phone} type="tel" className={inputCls} value={driver.phone} onChange={(e) => setDriver({ ...driver, phone: e.target.value })} autoComplete="tel" /></div>
          <div className="sm:col-span-2"><label htmlFor="drv-license" className={labelCls}>Driver&apos;s license number</label><input id="drv-license" {...FIELDS.createReservation.driver.licenseNumber} className={inputCls} value={driver.licenseNumber} onChange={(e) => setDriver({ ...driver, licenseNumber: e.target.value })} /></div>
        </div>
      </div>
      <div className="mt-4 rounded-lg border border-[var(--border)] bg-white p-4">
        <h2 className="text-lg font-bold text-black">{rateType === "paynow" ? "Payment" : "Card for guarantee"}</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Simulated payment — no real card is charged in this environment.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label htmlFor="card-number" className={labelCls}>Card number</label><input id="card-number" {...FIELDS.createReservation.cardNumber} inputMode="numeric" className={inputCls} placeholder="4242 4242 4242 4242" value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} autoComplete="cc-number" /></div>
          <div><label htmlFor="card-name" className={labelCls}>Name on card</label><input id="card-name" className={inputCls} value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} autoComplete="cc-name" /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label htmlFor="card-expiry" className={labelCls}>Expiry</label><input id="card-expiry" className={inputCls} placeholder="MM/YY" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: e.target.value })} autoComplete="cc-exp" /></div>
            <div><label htmlFor="card-cvc" className={labelCls}>CVC</label><input id="card-cvc" inputMode="numeric" className={inputCls} value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} autoComplete="cc-csc" /></div>
            <div><label htmlFor="card-zip" className={labelCls}>ZIP</label><input id="card-zip" className={inputCls} value={card.zip} onChange={(e) => setCard({ ...card, zip: e.target.value })} autoComplete="postal-code" /></div>
          </div>
        </div>
      </div>
      {formError && <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-[15px] text-red-800">{formError}</p>}
      <button
        type="button"
        onClick={submit}
        disabled={create.isPending}
        className="mt-5 w-full rounded-full bg-[var(--accent)] py-3 text-base font-bold text-black disabled:opacity-60 sm:w-auto sm:px-10"
      >
        {create.isPending ? "Processing…" : rateType === "paynow" ? "Pay now & reserve" : "Reserve — pay at counter"}
      </button>
    </div>
  );
}

/* ---------------- Confirmation ---------------- */

function ConfirmationView({
  reservation, locName, classInfo, onTrips, onHome,
}: {
  reservation: Reservation;
  locName: (code: string) => string;
  classInfo: (code: string) => CarClassInfo | undefined;
  onTrips: () => void;
  onHome: () => void;
}) {
  const c = classInfo(reservation.carClassCode);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-5xl" aria-hidden>✅</p>
      <h1 className="mt-2 text-3xl font-bold text-black">You&apos;re ready to go, {reservation.driver.firstName}.</h1>
      <p className="mt-2 text-[15px]">Your reservation is confirmed. A confirmation email was sent to {reservation.driver.email}.</p>
      <div className="mt-5 rounded-lg border-2 border-black bg-[#fffbe6] p-4 text-center">
        <p className="text-sm font-medium text-[var(--dim)]">Confirmation number</p>
        <p className="text-3xl font-black tracking-wide text-black">{reservation.code}</p>
        <p className="mt-1 text-sm">Gold Plus Rewards #612845073 · {reservation.pointsEarned} points earned on this rental</p>
      </div>
      <div className="mt-5 grid gap-6 rounded-lg border border-[var(--border)] p-4 md:grid-cols-2">
        <div className="text-[15px]">
          <div className="flex gap-3">
            <img src={CLASS_IMAGES[reservation.carClassCode] ?? ""} alt={c?.example ?? ""} className="h-20 w-28 rounded object-cover" />
            <div>
              <p className="font-bold text-black">{c?.name}</p>
              <p className="text-sm text-[var(--dim)]">{c?.example}</p>
              <p className="text-sm">{reservation.rateType === "paynow" ? "Pay Now (prepaid)" : "Pay Later (pay at counter)"}</p>
            </div>
          </div>
          <p className="mt-3"><span className="text-[var(--dim)]">Pickup:</span> {locName(reservation.pickupLocationCode)}</p>
          <p className="pl-2 text-[var(--dim)]">{fmtDateTime(reservation.pickupAt)}</p>
          <p className="mt-1"><span className="text-[var(--dim)]">Drop-off:</span> {locName(reservation.dropoffLocationCode)}</p>
          <p className="pl-2 text-[var(--dim)]">{fmtDateTime(reservation.returnAt)}</p>
          <p className="mt-1"><span className="text-[var(--dim)]">Driver:</span> {reservation.driver.firstName} {reservation.driver.lastName} · License {reservation.driver.licenseNumber}</p>
          <p><span className="text-[var(--dim)]">Card:</span> •••• {reservation.cardLast4}</p>
        </div>
        <BreakdownLines b={reservation.breakdown} />
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={onTrips} className="rounded-full bg-[var(--accent)] px-8 py-3 font-bold text-black">View in My Trips</button>
        <button type="button" onClick={onHome} className="rounded-full border-2 border-black px-8 py-3 font-bold text-black">Book another car</button>
      </div>
    </div>
  );
}

/* ---------------- My Trips ---------------- */

function TripsView({
  locName, classInfo, onOpen, onBook,
}: {
  locName: (code: string) => string;
  classInfo: (code: string) => CarClassInfo | undefined;
  onOpen: (r: Reservation) => void;
  onBook: () => void;
}) {
  const trips = useQuery({ queryKey: ["reservations"], queryFn: () => api.listReservations({}) });
  const sorted = useMemo(() => {
    const rows = [...(trips.data?.reservations ?? [])];
    const rank = (r: Reservation) => (r.status === "confirmed" ? 0 : 1);
    rows.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? a.pickupAt.localeCompare(b.pickupAt) : b.createdAt.localeCompare(a.createdAt)));
    return rows;
  }, [trips.data]);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-3xl font-bold text-black">My Trips</h1>
      {trips.isPending && <p className="mt-4">Loading your rentals…</p>}
      {trips.error && <p role="alert" className="mt-4 text-red-700">Could not load your rentals. Please try again.</p>}
      {trips.data && sorted.length === 0 && (
        <div className="mt-6 rounded-lg border border-[var(--border)] p-6 text-center">
          <p className="text-lg font-bold text-black">No rentals yet</p>
          <p className="mt-1 text-[15px]">When you book a car, it will show up here.</p>
          <button type="button" onClick={onBook} className="mt-4 rounded-full bg-[var(--accent)] px-8 py-2.5 font-bold text-black">Book a car</button>
        </div>
      )}
      <div className="mt-5 space-y-4">
        {sorted.map((r) => {
          const c = classInfo(r.carClassCode);
          return (
            <button
              key={r.code}
              type="button"
              onClick={() => onOpen(r)}
              className="flex w-full gap-4 rounded-lg border border-[var(--border)] bg-white p-4 text-left hover:border-black"
              aria-label={`Open reservation ${r.code}`}
            >
              <img src={CLASS_IMAGES[r.carClassCode] ?? ""} alt={c?.example ?? ""} className="hidden h-24 w-36 rounded object-cover sm:block" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-black">{c?.name} — {c?.example}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.status === "confirmed" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                    {r.status === "confirmed" ? "Confirmed" : "Cancelled"}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-[var(--dim)]">Confirmation {r.code} · {r.rateType === "paynow" ? "Pay Now" : "Pay Later"}</p>
                <p className="text-sm">{locName(r.pickupLocationCode)} → {locName(r.dropoffLocationCode)}</p>
                <p className="text-sm text-[var(--dim)]">{fmtDateTime(r.pickupAt)} → {fmtDateTime(r.returnAt)}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-black">{money(r.totalCents)}</p>
                <p className="text-sm text-[var(--dim)]">total</p>
                <p className="mt-1 text-sm font-medium text-[var(--link)]">View / Modify / Cancel →</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Manage lookup ---------------- */

function ManageView({ onFound }: { onFound: (r: Reservation) => void }) {
  const [code, setCode] = useState("");
  const [lastName, setLastName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const find = useMutation({
    mutationFn: async () => await api.findReservation({ code: code.trim(), lastName: lastName.trim() }),
    onSuccess: (data) => {
      if (data.reservation) onFound(data.reservation);
      else setMessage("We couldn't find a reservation with that confirmation number and last name. Please check and try again.");
    },
    onError: (e) => setMessage(e instanceof Error ? e.message : "Lookup failed. Please try again."),
  });
  const inputCls = "w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-[15px] text-black focus:border-black focus:outline-none";
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-3xl font-bold text-black">Manage your rental</h1>
      <p className="mt-2 text-[15px]">Enter your confirmation number and the driver&apos;s last name to view, modify or cancel your reservation.</p>
      <div className="mt-5 space-y-3">
        <div>
          <label htmlFor="mgmt-code" className="mb-1 block text-[13px] font-medium text-[var(--dim)]">Confirmation number</label>
          <input id="mgmt-code" {...FIELDS.findReservation.code} className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. H483920175" />
        </div>
        <div>
          <label htmlFor="mgmt-last" className="mb-1 block text-[13px] font-medium text-[var(--dim)]">Driver&apos;s last name</label>
          <input id="mgmt-last" {...FIELDS.findReservation.lastName} className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        {message && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{message}</p>}
        <button
          type="button"
          disabled={find.isPending}
          onClick={() => { setMessage(null); find.mutate(); }}
          className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-black disabled:opacity-60"
        >
          {find.isPending ? "Looking up…" : "Find my rental"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- Detail: modify + cancel ---------------- */

function DetailView({
  reservation, locations, classes, locName, classInfo, onChanged, onBack,
}: {
  reservation: Reservation;
  locations: LocationInfo[];
  classes: CarClassInfo[];
  locName: (code: string) => string;
  classInfo: (code: string) => CarClassInfo | undefined;
  onChanged: (r: Reservation) => void;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"none" | "modify" | "cancel">("none");
  const c = classInfo(reservation.carClassCode);
  const refresh = (r: Reservation) => {
    void queryClient.invalidateQueries({ queryKey: ["reservations"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["account"] });
    onChanged(r);
  };
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <button type="button" onClick={onBack} className="text-sm font-medium text-[var(--link)] underline">← Back to My Trips</button>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-black">Reservation {reservation.code}</h1>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${reservation.status === "confirmed" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
          {reservation.status === "confirmed" ? "Confirmed" : "Cancelled"}
        </span>
      </div>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-[var(--border)] p-4 text-[15px]">
          <div className="flex gap-3">
            <img src={CLASS_IMAGES[reservation.carClassCode] ?? ""} alt={c?.example ?? ""} className="h-20 w-28 rounded object-cover" />
            <div>
              <p className="font-bold text-black">{c?.name}</p>
              <p className="text-sm text-[var(--dim)]">{c?.example}</p>
              <p className="text-sm">{reservation.rateType === "paynow" ? "Pay Now (prepaid)" : "Pay Later (pay at counter)"}</p>
            </div>
          </div>
          <p className="mt-3"><span className="text-[var(--dim)]">Pickup:</span> {locName(reservation.pickupLocationCode)}</p>
          <p className="pl-2 text-[var(--dim)]">{fmtDateTime(reservation.pickupAt)}</p>
          <p className="mt-1"><span className="text-[var(--dim)]">Drop-off:</span> {locName(reservation.dropoffLocationCode)}</p>
          <p className="pl-2 text-[var(--dim)]">{fmtDateTime(reservation.returnAt)}</p>
          <p className="mt-2"><span className="text-[var(--dim)]">Driver:</span> {reservation.driver.firstName} {reservation.driver.lastName} (age {reservation.driverAge >= 25 ? "25+" : reservation.driverAge})</p>
          <p><span className="text-[var(--dim)]">Email:</span> {reservation.driver.email}</p>
          <p><span className="text-[var(--dim)]">License:</span> {reservation.driver.licenseNumber}</p>
          <p><span className="text-[var(--dim)]">Card:</span> •••• {reservation.cardLast4}</p>
          <p><span className="text-[var(--dim)]">Booked:</span> {fmtDateShort(reservation.createdAt)}</p>
          {reservation.refund && (
            <div className="mt-3 rounded bg-red-50 p-3 text-sm">
              <p className="font-bold text-red-800">Cancellation settled</p>
              <p>Cancellation fee: {money(reservation.refund.feeCents)}</p>
              <p>Refunded to card •••• {reservation.cardLast4}: {money(reservation.refund.refundCents)}</p>
              <p>Points clawed back: {reservation.refund.pointsClawedBack} pts</p>
            </div>
          )}
        </div>
        <div className="rounded-lg border border-[var(--border)] p-4">
          <h2 className="mb-2 font-bold text-black">Price details</h2>
          <BreakdownLines b={reservation.breakdown} />
        </div>
      </div>

      {reservation.status === "confirmed" && mode === "none" && (
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => setMode("modify")} className="rounded-full border-2 border-black px-8 py-3 font-bold text-black">Modify reservation</button>
          <button type="button" onClick={() => setMode("cancel")} className="rounded-full border-2 border-red-700 px-8 py-3 font-bold text-red-700">Cancel reservation</button>
        </div>
      )}
      {mode === "modify" && (
        <ModifySection
          reservation={reservation}
          locations={locations}
          classes={classes}
          onDone={(r) => { setMode("none"); refresh(r); }}
          onClose={() => setMode("none")}
        />
      )}
      {mode === "cancel" && (
        <CancelSection
          reservation={reservation}
          onDone={(r) => { setMode("none"); refresh(r); }}
          onClose={() => setMode("none")}
        />
      )}
    </div>
  );
}

function ModifySection({
  reservation, locations, classes, onDone, onClose,
}: {
  reservation: Reservation;
  locations: LocationInfo[];
  classes: CarClassInfo[];
  onDone: (r: Reservation) => void;
  onClose: () => void;
}) {
  const [pickupDate, setPickupDate] = useState(reservation.pickupAt.slice(0, 10));
  const [pickupTime, setPickupTime] = useState(reservation.pickupAt.slice(11, 16));
  const [returnDate, setReturnDate] = useState(reservation.returnAt.slice(0, 10));
  const [returnTime, setReturnTime] = useState(reservation.returnAt.slice(11, 16));
  const [dropoff, setDropoff] = useState(reservation.dropoffLocationCode);
  const [classCode, setClassCode] = useState(reservation.carClassCode);
  const [error, setError] = useState<string | null>(null);
  const args = {
    code: reservation.code,
    pickupAt: `${pickupDate}T${pickupTime}`,
    returnAt: `${returnDate}T${returnTime}`,
    dropoffLocationCode: dropoff,
    carClassCode: classCode,
  };
  const preview = useMutation({
    mutationFn: async () => await api.previewModification(args),
    onError: (e) => setError(e instanceof Error ? e.message : "Could not preview this change."),
  });
  const apply = useMutation({
    mutationFn: async () => await api.modifyReservation(args),
    onSuccess: (data) => onDone(data.reservation),
    onError: (e) => setError(e instanceof Error ? e.message : "Modification failed."),
  });
  const inputCls = "w-full rounded border border-[var(--border)] bg-white px-3 py-2 text-[15px] text-black focus:border-black focus:outline-none";
  const labelCls = "mb-1 block text-[13px] font-medium text-[var(--dim)]";
  const p = preview.data;
  return (
    <section className="mt-6 rounded-lg border-2 border-black p-4" aria-label="Modify reservation">
      <h2 className="text-xl font-bold text-black">Modify reservation</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">Change the dates, drop-off location, or car class. The pickup location stays the same. Prices are recalculated with the same rules as booking.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div><label htmlFor="mod-pickup-date" className={labelCls}>New pickup date</label><input id="mod-pickup-date" type="date" className={inputCls} value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} /></div>
        <div><label htmlFor="mod-pickup-time" className={labelCls}>New pickup time</label><select id="mod-pickup-time" className={inputCls} value={pickupTime} onChange={(e) => setPickupTime(e.target.value)}>{TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
        <div><label htmlFor="mod-class" className={labelCls}>Car class</label><select id="mod-class" className={inputCls} value={classCode} onChange={(e) => setClassCode(e.target.value)}>{classes.map((cl) => <option key={cl.code} value={cl.code}>{cl.name} — {cl.example}</option>)}</select></div>
        <div><label htmlFor="mod-return-date" className={labelCls}>New drop-off date</label><input id="mod-return-date" type="date" className={inputCls} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></div>
        <div><label htmlFor="mod-return-time" className={labelCls}>New drop-off time</label><select id="mod-return-time" className={inputCls} value={returnTime} onChange={(e) => setReturnTime(e.target.value)}>{TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
        <div><label htmlFor="mod-dropoff" className={labelCls}>Drop-off location</label><select id="mod-dropoff" className={inputCls} value={dropoff} onChange={(e) => setDropoff(e.target.value)}>{locations.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select></div>
      </div>
      {error && <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!p && (
        <div className="mt-4 flex gap-3">
          <button type="button" disabled={preview.isPending} onClick={() => { setError(null); preview.mutate(); }} className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-black disabled:opacity-60">
            {preview.isPending ? "Calculating…" : "Preview changes"}
          </button>
          <button type="button" onClick={onClose} className="rounded-full border-2 border-black px-6 py-2.5 font-bold text-black">Keep as is</button>
        </div>
      )}
      {p && (
        <div className="mt-4 rounded bg-[var(--surface-alt)] p-4 text-[15px]">
          <p>Current total: <strong className="text-black">{money(p.oldTotalCents)}</strong> → New total: <strong className="text-black">{money(p.breakdown.totalCents)}</strong> ({p.breakdown.days} day{p.breakdown.days === 1 ? "" : "s"})</p>
          {reservation.rateType === "paynow" && p.additionalChargeCents > 0 && <p className="mt-1">Additional charge to card •••• {reservation.cardLast4}: <strong className="text-black">{money(p.additionalChargeCents)}</strong></p>}
          {reservation.rateType === "paynow" && p.refundCents > 0 && <p className="mt-1">Refund to card •••• {reservation.cardLast4}: <strong className="text-black">{money(p.refundCents)}</strong></p>}
          {reservation.rateType === "paylater" && <p className="mt-1">New amount due at the counter: <strong className="text-black">{money(p.breakdown.dueAtCounterCents)}</strong></p>}
          <p className="mt-1">Points adjustment: <strong className="text-black">{p.pointsDelta > 0 ? `+${p.pointsDelta}` : p.pointsDelta} pts</strong></p>
          <div className="mt-3 flex gap-3">
            <button type="button" disabled={apply.isPending} onClick={() => apply.mutate()} className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-bold text-black disabled:opacity-60">
              {apply.isPending ? "Saving…" : "Confirm changes"}
            </button>
            <button type="button" onClick={onClose} className="rounded-full border-2 border-black px-6 py-2.5 font-bold text-black">Discard</button>
          </div>
        </div>
      )}
    </section>
  );
}

function CancelSection({
  reservation, onDone, onClose,
}: {
  reservation: Reservation;
  onDone: (r: Reservation) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const preview = useQuery({
    queryKey: ["cancel-preview", reservation.code],
    queryFn: () => api.previewCancellation({ code: reservation.code }),
  });
  const cancel = useMutation({
    mutationFn: async () => await api.cancelReservation({ code: reservation.code }),
    onSuccess: (data) => onDone(data.reservation),
    onError: (e) => setError(e instanceof Error ? e.message : "Cancellation failed."),
  });
  const p = preview.data;
  return (
    <section className="mt-6 rounded-lg border-2 border-red-700 p-4" aria-label="Cancel reservation">
      <h2 className="text-xl font-bold text-black">Cancel this reservation?</h2>
      {preview.isPending && <p className="mt-2 text-[15px]">Calculating your refund…</p>}
      {preview.error && <p role="alert" className="mt-2 text-[15px] text-red-700">{preview.error instanceof Error ? preview.error.message : "Could not calculate the refund."}</p>}
      {p && (
        <div className="mt-2 text-[15px]">
          {p.rateType === "paynow" ? (
            <>
              <p>You prepaid <strong className="text-black">{money(p.prepaidCents)}</strong> on card •••• {reservation.cardLast4}.</p>
              <dl className="mt-2 max-w-sm space-y-1">
                <div className="flex justify-between"><dt>Cancellation fee</dt><dd className="font-semibold text-black">{money(p.feeCents)}</dd></div>
                <div className="flex justify-between"><dt>Refund to your card</dt><dd className="font-semibold text-black">{money(p.refundCents)}</dd></div>
                <div className="flex justify-between"><dt>Points clawed back</dt><dd className="font-semibold text-black">{p.pointsClawedBack} pts</dd></div>
              </dl>
              <p className="mt-2 text-sm text-[var(--dim)]">
                Pay Now fees: free within 24 hours of booking, $100 more than 24 hours before pickup, $200 within 24 hours of pickup — never more than the prepaid amount. Refunds take 5–7 business days.
              </p>
            </>
          ) : (
            <>
              <p>This is a <strong className="text-black">Pay Later</strong> reservation — nothing has been charged, and cancelling before pickup is free.</p>
              <dl className="mt-2 max-w-sm space-y-1">
                <div className="flex justify-between"><dt>Cancellation fee</dt><dd className="font-semibold text-black">{money(0)}</dd></div>
                <div className="flex justify-between"><dt>Amount due at counter (removed)</dt><dd className="font-semibold text-black">{money(p.dueAtCounterCents)}</dd></div>
                <div className="flex justify-between"><dt>Points clawed back</dt><dd className="font-semibold text-black">{p.pointsClawedBack} pts</dd></div>
              </dl>
            </>
          )}
          {error && <p role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <div className="mt-4 flex gap-3">
            <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate()} className="rounded-full bg-red-700 px-6 py-2.5 font-bold text-white disabled:opacity-60">
              {cancel.isPending ? "Cancelling…" : "Yes, cancel reservation"}
            </button>
            <button type="button" onClick={onClose} className="rounded-full border-2 border-black px-6 py-2.5 font-bold text-black">Keep my rental</button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- Account / points ---------------- */

function AccountView() {
  const account = useQuery({ queryKey: ["account"], queryFn: () => api.getAccount({}) });
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold text-black">Gold Plus Rewards</h1>
      {account.isPending && <p className="mt-4">Loading your account…</p>}
      {account.error && <p role="alert" className="mt-4 text-red-700">Could not load your account.</p>}
      {account.data && (
        <>
          <div className="mt-5 rounded-lg bg-black p-5 text-white">
            <p className="text-sm text-[var(--accent)]">Hertz Gold Plus Rewards · {account.data.account.tier}</p>
            <p className="mt-1 text-xl font-bold">{account.data.account.name}</p>
            <p className="text-sm text-white/80">Member #{account.data.account.memberNumber}</p>
            <p className="mt-4 text-4xl font-black">{account.data.account.pointsBalance} <span className="text-base font-medium text-white/80">points</span></p>
            <p className="mt-1 text-sm text-white/80">Gold members earn 1 point for every $1 spent on the base rental rate. Taxes, fees and extras don&apos;t earn points.</p>
          </div>
          <h2 className="mt-8 text-xl font-bold text-black">Points activity</h2>
          {account.data.ledger.length === 0 ? (
            <p className="mt-2 text-[15px]">No points activity yet. Points from your rentals will appear here, and cancellations reverse them so the balance always matches.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
              {account.data.ledger.map((l) => (
                <li key={l.id} className="flex items-baseline justify-between gap-4 p-3">
                  <div>
                    <p className="text-[15px] text-black">{l.description}</p>
                    <p className="text-sm text-[var(--dim)]">{new Date(l.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} · Balance after: {l.balanceAfter} pts</p>
                  </div>
                  <span className={`font-bold ${l.delta >= 0 ? "text-green-700" : "text-red-700"}`}>{l.delta >= 0 ? `+${l.delta}` : l.delta} pts</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/* ---------------- Footer ---------------- */

function Footer({ onHome }: { onHome: () => void }) {
  const col = "space-y-1.5 text-sm text-white/75";
  return (
    <footer className="bg-black text-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <button type="button" onClick={onHome} aria-label="Back to top" className="inline-flex flex-col leading-none">
          <span className="text-[26px] font-black italic tracking-tight text-white">Hertz</span>
          <span className="mt-[2px] h-[5px] w-full -skew-x-[24deg] bg-[var(--accent)]" />
        </button>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="mb-2 font-bold">Rent a Car</p>
            <div className={col}><p>Book a car</p><p>View / Modify / Cancel</p><p>Car rental locations</p><p>Vehicle guide</p><p>Last minute deals</p></div>
          </div>
          <div>
            <p className="mb-2 font-bold">Gold Plus Rewards</p>
            <div className={col}><p>Join Gold+</p><p>Earn points</p><p>Redeem points</p><p>Five Star</p><p>President&apos;s Circle</p></div>
          </div>
          <div>
            <p className="mb-2 font-bold">Support</p>
            <div className={col}><p>Help &amp; FAQs</p><p>Rental qualifications</p><p>Age requirements</p><p>Roadside assistance</p><p>Contact us</p></div>
          </div>
          <div>
            <p className="mb-2 font-bold">Company</p>
            <div className={col}><p>About Hertz</p><p>Careers</p><p>Investor relations</p><p>Privacy policy</p><p>Terms of use</p></div>
          </div>
        </div>
        <div className="mt-8 space-y-2 border-t border-white/20 pt-5 text-xs text-white/60">
          <p>
            This is an academic research environment built for the PALE (Personal Agent Evaluation) project.
            It replicates the hertz.com booking experience for agent evaluation purposes only and is not
            affiliated with or endorsed by Hertz. No real rentals are made and no real payment is processed.
          </p>
          <p>
            Locations, vehicle classes and rental policies reflect the real Hertz program. Prices shown are
            generated data for evaluation; real scraped rates will be substituted day by day, as with the
            companion Amtrak and Delta environments. Multi-day prices are currently composed from the daily
            rate; weekly, monthly and other combined-rate rules are reserved through a pricing interface
            and are not yet implemented.
          </p>
          <p>© 2026 PALE Research Environment. Hertz, Gold Plus Rewards, Five Star, President&apos;s Circle and NeverLost are trademarks of The Hertz Corporation, used here for research identification only.</p>
        </div>
      </div>
    </footer>
  );
}
