import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import heroImg from "./assets/hero.jpg";

const FIELDS = actionFields<typeof Actions>();

type Airport = ApiResponse<typeof api, "getAirports">["airports"][number];
type FlightOffer = ApiResponse<typeof api, "searchFlights">["flights"][number];
type FareOffer = FlightOffer["fares"][number];
type Booking = ApiResponse<typeof api, "listTrips">["trips"][number];
type Segment = Booking["segments"][number];
type Account = ApiResponse<typeof api, "getAccount">;
type CancelPreview = NonNullable<
  ApiResponse<typeof api, "getCancelPreview">["preview"]
>;

export function money(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
export function milesFmt(n: number): string {
  return n.toLocaleString("en-US");
}
export function fmtTime(t: string): string {
  const [h = 0, m = 0] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${ampm}`;
}
export function fmtDate(d: string): string {
  const dt = new Date(`${d}T12:00:00`);
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

interface Selection {
  offer: FlightOffer;
  fare: FareOffer;
}

interface SubmittedSearch {
  from: string;
  to: string;
  departDate: string;
  returnDate: string;
  tripType: "roundtrip" | "oneway";
  adults: number;
  children: number;
  refundableOnly: boolean;
}

type View =
  | { name: "home" }
  | { name: "results" }
  | { name: "checkout" }
  | { name: "confirmation"; booking: Booking }
  | { name: "trips" }
  | { name: "tripDetail"; code: string }
  | { name: "status" }
  | { name: "skymiles" };

export function App() {
  const [view, setView] = useState<View>({ name: "home" });
  // --- search state (single source of truth; trip-type switch resets return) ---
  const [tripType, setTripType] = useState<"roundtrip" | "oneway">("oneway");
  const [from, setFrom] = useState("ATL");
  const [to, setTo] = useState("JFK");
  // Default to the snapshot's first day so the demo opens on real data
  // (ATL → JFK, Dec 9–16, 2026 is the range with snapshot data).
  const [departDate, setDepartDate] = useState("2026-12-09");
  const [returnDate, setReturnDate] = useState("2026-12-16");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [shopWithMiles, setShopWithMiles] = useState(false);
  const [refundableOnly, setRefundableOnly] = useState(false);
  const [paxOpen, setPaxOpen] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [submitted, setSubmitted] = useState<null | {
    from: string;
    to: string;
    departDate: string;
    returnDate: string;
    tripType: "roundtrip" | "oneway";
    adults: number;
    children: number;
    refundableOnly: boolean;
  }>(null);
  const [selectingLeg, setSelectingLeg] = useState<"outbound" | "return">("outbound");
  const [outboundSel, setOutboundSel] = useState<Selection | null>(null);
  const [returnSel, setReturnSel] = useState<Selection | null>(null);

  const airports = useQuery({ queryKey: ["airports"], queryFn: () => api.getAirports({}) });
  const account = useQuery({ queryKey: ["account"], queryFn: () => api.getAccount({}) });

  const outboundQuery = useQuery({
    queryKey: ["search", "outbound", submitted],
    enabled: submitted != null && view.name === "results",
    queryFn: () =>
      api.searchFlights({
        from: submitted!.from,
        to: submitted!.to,
        date: submitted!.departDate,
        adults: submitted!.adults,
        children: submitted!.children,
        refundableOnly: submitted!.refundableOnly,
      }),
  });
  const returnQuery = useQuery({
    queryKey: ["search", "return", submitted],
    enabled:
      submitted != null &&
      submitted.tripType === "roundtrip" &&
      view.name === "results" &&
      selectingLeg === "return",
    queryFn: () =>
      api.searchFlights({
        from: submitted!.to,
        to: submitted!.from,
        date: submitted!.returnDate,
        adults: submitted!.adults,
        children: submitted!.children,
        refundableOnly: submitted!.refundableOnly,
      }),
  });

  function onTripTypeChange(next: "roundtrip" | "oneway") {
    setTripType(next);
    // Switching trip type must not leave stale return state behind.
    setReturnSel(null);
    setSelectingLeg("outbound");
    if (next === "roundtrip" && returnDate <= departDate) {
      setReturnDate(todayPlus(14) > departDate ? todayPlus(14) : departDate);
    }
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setSearchError("");
    if (from === to) {
      setSearchError("Please select different origin and destination airports.");
      return;
    }
    if (!departDate) {
      setSearchError("Please select a departure date.");
      return;
    }
    if (tripType === "roundtrip") {
      if (!returnDate) {
        setSearchError("Please select a return date.");
        return;
      }
      if (returnDate < departDate) {
        setSearchError("Your return date can't be before your departure date.");
        return;
      }
    }
    setOutboundSel(null);
    setReturnSel(null);
    setSelectingLeg("outbound");
    setSubmitted({
      from,
      to,
      departDate,
      returnDate,
      tripType,
      adults,
      children,
      refundableOnly,
    });
    setView({ name: "results" });
  }

  function pickFare(offer: FlightOffer, fare: FareOffer) {
    if (!submitted) return;
    if (selectingLeg === "outbound") {
      setOutboundSel({ offer, fare });
      if (submitted.tripType === "roundtrip") {
        setSelectingLeg("return");
      } else {
        setView({ name: "checkout" });
      }
    } else {
      setReturnSel({ offer, fare });
      setView({ name: "checkout" });
    }
  }

  const airportList = airports.data?.airports ?? [];
  const airportName = (code: string) =>
    airportList.find((a) => a.code === code)?.city ?? code;

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)" }}>
      <Header
        account={account.data}
        onNav={(v) => setView(v)}
        current={view.name}
      />
      {view.name === "home" && (
        <HomeHero>
          <SearchWidget
            airports={airportList}
            tripType={tripType}
            onTripTypeChange={onTripTypeChange}
            from={from}
            to={to}
            setFrom={setFrom}
            setTo={setTo}
            departDate={departDate}
            setDepartDate={(d) => {
              setDepartDate(d);
              if (tripType === "roundtrip" && returnDate < d) setReturnDate(d);
            }}
            returnDate={returnDate}
            setReturnDate={setReturnDate}
            adults={adults}
            children={children}
            setAdults={setAdults}
            setChildren={setChildren}
            paxOpen={paxOpen}
            setPaxOpen={setPaxOpen}
            shopWithMiles={shopWithMiles}
            setShopWithMiles={setShopWithMiles}
            refundableOnly={refundableOnly}
            setRefundableOnly={setRefundableOnly}
            error={searchError}
            onSearch={onSearch}
          />
        </HomeHero>
      )}
      {view.name === "results" && submitted && (
        <main className="mx-auto w-full max-w-6xl px-3 pb-10 sm:px-4">
          <ResultsView
            submitted={submitted}
            selectingLeg={selectingLeg}
            outboundSel={outboundSel}
            flights={
              selectingLeg === "outbound"
                ? outboundQuery.data?.flights
                : returnQuery.data?.flights
            }
            loading={
              selectingLeg === "outbound" ? outboundQuery.isPending : returnQuery.isPending
            }
            error={
              selectingLeg === "outbound" ? outboundQuery.error : returnQuery.error
            }
            shopWithMiles={shopWithMiles}
            airportName={airportName}
            onPick={pickFare}
            onBackToSearch={() => setView({ name: "home" })}
            onBackToOutbound={() => {
              setReturnSel(null);
              setSelectingLeg("outbound");
            }}
          />
        </main>
      )}
      {view.name === "checkout" && submitted && outboundSel && (
        <CheckoutView
          submitted={submitted}
          outboundSel={outboundSel}
          returnSel={returnSel}
          shopWithMiles={shopWithMiles}
          account={account.data}
          airportName={airportName}
          onDone={(booking) => setView({ name: "confirmation", booking })}
          onBack={() => setView({ name: "results" })}
        />
      )}
      {view.name === "confirmation" && (
        <ConfirmationView
          booking={view.booking}
          airportName={airportName}
          onTrips={() => setView({ name: "tripDetail", code: view.booking.code })}
          onHome={() => setView({ name: "home" })}
        />
      )}
      {view.name === "trips" && (
        <TripsView
          airportName={airportName}
          onOpen={(code) => setView({ name: "tripDetail", code })}
        />
      )}
      {view.name === "tripDetail" && (
        <TripDetailView
          code={view.code}
          airportName={airportName}
          onBack={() => setView({ name: "trips" })}
        />
      )}
      {view.name === "status" && <StatusView airportName={airportName} />}
      {view.name === "skymiles" && <SkyMilesView account={account.data} />}
      <Footer />
    </div>
  );
}

// ------------------------------------------------------------------ header
function Header({
  account,
  onNav,
  current,
}: {
  account: Account | undefined;
  onNav: (v: View) => void;
  current: View["name"];
}) {
  const linkCls = (active: boolean) =>
    `px-3 py-2 text-sm font-semibold tracking-wide text-white/90 hover:text-white ${
      active ? "underline underline-offset-4" : ""
    }`;
  return (
    <header style={{ background: "var(--navy)" }} className="sticky top-0 z-40 shadow">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 px-3 pt-safe sm:px-4">
        <button
          type="button"
          aria-label="Delta home"
          onClick={() => onNav({ name: "home" })}
          className="flex items-center gap-2 py-3 pr-2"
        >
          <span aria-hidden className="text-xl leading-none" style={{ color: "#e01933" }}>
            ▲
          </span>
          <span className="text-xl font-extrabold italic tracking-widest text-white">
            DELTA<span style={{ color: "#e01933" }}>.</span>
          </span>
        </button>
        <nav aria-label="Main" className="flex flex-wrap items-center">
          <button type="button" className={linkCls(current === "home" || current === "results" || current === "checkout")} onClick={() => onNav({ name: "home" })}>
            Book
          </button>
          <button type="button" className={linkCls(current === "trips" || current === "tripDetail")} onClick={() => onNav({ name: "trips" })}>
            My Trips
          </button>
          <button type="button" className={linkCls(current === "status")} onClick={() => onNav({ name: "status" })}>
            Flight Status
          </button>
          <button type="button" className={linkCls(current === "skymiles")} onClick={() => onNav({ name: "skymiles" })}>
            SkyMiles
          </button>
        </nav>
        <div className="ml-auto flex items-center gap-3 py-2">
          {account && (
            <span className="text-xs font-medium text-white/85">
              SkyMiles: <strong className="text-white">{milesFmt(account.milesBalance)}</strong>
              {account.ecreditCents > 0 && (
                <>
                  {"  ·  "}eCredit: <strong className="text-white">{money(account.ecreditCents)}</strong>
                </>
              )}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}

function HomeHero({ children }: { children: ReactNode }) {
  return (
    <main className="pb-10">
      <div className="relative">
        <img
          src={heroImg}
          alt="Airplane wing above the clouds at sunset"
          className="h-56 w-full object-cover sm:h-72"
        />
        <div className="absolute inset-0" style={{ background: "rgba(12,35,64,0.25)" }} />
        <div className="absolute inset-x-0 top-0 mx-auto w-full max-w-6xl px-3 pt-6 sm:px-4">
          <h1 className="text-2xl font-light text-white drop-shadow sm:text-4xl">
            Where would you like to fly?
          </h1>
        </div>
      </div>
      <div className="mx-auto -mt-16 w-full max-w-6xl px-3 sm:-mt-20 sm:px-4">{children}</div>
    </main>
  );
}

// ------------------------------------------------------------------ search
interface SearchWidgetProps {
  airports: Airport[];
  tripType: "roundtrip" | "oneway";
  onTripTypeChange: (t: "roundtrip" | "oneway") => void;
  from: string;
  to: string;
  setFrom: (v: string) => void;
  setTo: (v: string) => void;
  departDate: string;
  setDepartDate: (v: string) => void;
  returnDate: string;
  setReturnDate: (v: string) => void;
  adults: number;
  children: number;
  setAdults: (v: number) => void;
  setChildren: (v: number) => void;
  paxOpen: boolean;
  setPaxOpen: (v: boolean) => void;
  shopWithMiles: boolean;
  setShopWithMiles: (v: boolean) => void;
  refundableOnly: boolean;
  setRefundableOnly: (v: boolean) => void;
  error: string;
  onSearch: (e: FormEvent) => void;
}

function SearchWidget(p: SearchWidgetProps) {
  const total = p.adults + p.children;
  const labelCls = "block text-xs font-semibold uppercase tracking-wide text-[#565d68]";
  const inputCls =
    "mt-1 w-full rounded border border-[#b9bfc7] bg-white px-2 py-2 text-base text-[#16181d]";
  return (
    <form
      onSubmit={p.onSearch}
      className="relative z-10 rounded shadow-lg"
      style={{ background: "var(--surface)" }}
      aria-label="Book a flight"
    >
      <div className="space-y-3 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="from-airport" className={labelCls}>From</label>
            <select id="from-airport" aria-label="From" className={inputCls} value={p.from} onChange={(e) => p.setFrom(e.target.value)}>
              {p.airports.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.city} ({a.code})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            aria-label="Swap origin and destination"
            className="rotate-90 self-center rounded-full border border-[#b9bfc7] px-3 py-2 text-[#0c2340] sm:mb-1 sm:rotate-0"
            onClick={() => {
              const a = p.from;
              p.setFrom(p.to);
              p.setTo(a);
            }}
          >
            ⇄
          </button>
          <div className="flex-1">
            <label htmlFor="to-airport" className={labelCls}>To</label>
            <select id="to-airport" aria-label="To" className={inputCls} value={p.to} onChange={(e) => p.setTo(e.target.value)}>
              {p.airports.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.city} ({a.code})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[0.7fr_auto_auto_auto] lg:items-end">
        <div>
          <label htmlFor="trip-type" className={labelCls}>Trip type</label>
          <select
            id="trip-type"
            aria-label="Trip type"
            className={inputCls}
            value={p.tripType}
            onChange={(e) => p.onTripTypeChange(e.target.value as "roundtrip" | "oneway")}
          >
            <option value="roundtrip">Round Trip</option>
            <option value="oneway">One Way</option>
          </select>
        </div>
        <div className="flex gap-2">
          <div>
            <label htmlFor="depart-date" className={labelCls}>Depart</label>
            <input id="depart-date" aria-label="Depart date" type="date" className={inputCls} value={p.departDate} min={todayStr()} onChange={(e) => p.setDepartDate(e.target.value)} required />
          </div>
          {p.tripType === "roundtrip" && (
            <div>
              <label htmlFor="return-date" className={labelCls}>Return</label>
              <input id="return-date" aria-label="Return date" type="date" className={inputCls} value={p.returnDate} min={p.departDate} onChange={(e) => p.setReturnDate(e.target.value)} required />
            </div>
          )}
        </div>
        <div className="relative">
          <span className={labelCls}>Passengers</span>
          <button
            type="button"
            aria-label="Passengers"
            aria-expanded={p.paxOpen}
            className={`${inputCls} text-left`}
            onClick={() => p.setPaxOpen(!p.paxOpen)}
          >
            {total} Passenger{total > 1 ? "s" : ""} ▾
          </button>
          {p.paxOpen && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 min-w-60 rounded border border-[#b9bfc7] bg-white p-3 shadow-lg sm:right-auto">
              <Stepper label="Adults" hint="12+ years" value={p.adults} min={1} max={9 - p.children} onChange={p.setAdults} />
              <Stepper label="Children" hint="2–11 years" value={p.children} min={0} max={9 - p.adults} onChange={p.setChildren} />
              <button
                type="button"
                className="mt-2 w-full rounded px-3 py-2 text-sm font-semibold text-white"
                style={{ background: "var(--navy)" }}
                onClick={() => p.setPaxOpen(false)}
              >
                Done
              </button>
            </div>
          )}
        </div>
        <button
          type="submit"
          className="rounded px-6 py-3 text-base font-bold tracking-wide text-white"
          style={{ background: "var(--accent)" }}
        >
          Find Flights
        </button>
      </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#e3e6ea] px-4 py-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={p.shopWithMiles} onChange={(e) => p.setShopWithMiles(e.target.checked)} />
          Shop with Miles
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={p.refundableOnly} onChange={(e) => p.setRefundableOnly(e.target.checked)} />
          Refundable Only
        </label>
        {p.error && (
          <p role="alert" className="w-full font-medium" style={{ color: "var(--accent)" }}>
            {p.error}
          </p>
        )}
      </div>
    </form>
  );
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-[#565d68]">{hint}</div>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={`Decrease ${label}`} className="h-9 w-9 rounded-full border border-[#b9bfc7] text-lg" disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <span aria-label={`${label} count`} className="w-6 text-center font-semibold">
          {value}
        </span>
        <button type="button" aria-label={`Increase ${label}`} className="h-9 w-9 rounded-full border border-[#b9bfc7] text-lg" disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ results
function ResultsView({
  submitted,
  selectingLeg,
  outboundSel,
  flights,
  loading,
  error,
  shopWithMiles,
  airportName,
  onPick,
  onBackToSearch,
  onBackToOutbound,
}: {
  submitted: SubmittedSearch;
  selectingLeg: "outbound" | "return";
  outboundSel: Selection | null;
  flights: FlightOffer[] | undefined;
  loading: boolean;
  error: Error | null;
  shopWithMiles: boolean;
  airportName: (code: string) => string;
  onPick: (offer: FlightOffer, fare: FareOffer) => void;
  onBackToSearch: () => void;
  onBackToOutbound: () => void;
}) {
  const isReturn = selectingLeg === "return";
  const fromCode = isReturn ? submitted.to : submitted.from;
  const toCode = isReturn ? submitted.from : submitted.to;
  const date = isReturn ? submitted.returnDate : submitted.departDate;
  const party = submitted.adults + submitted.children;
  return (
    <div className="pt-5">
      <button type="button" className="text-sm font-semibold text-[#0c2340] underline" onClick={onBackToSearch}>
        ← Modify search
      </button>
      {isReturn && outboundSel && (
        <div className="mt-3 rounded border border-[#d7dbe0] bg-white p-3 text-sm">
          <strong>Departing:</strong> {outboundSel.offer.flightNumber} · {airportName(outboundSel.offer.from)} → {airportName(outboundSel.offer.to)} · {fmtDate(outboundSel.offer.date)} · {fmtTime(outboundSel.offer.departLocal)} – {fmtTime(outboundSel.offer.arriveLocal)} · {outboundSel.fare.name} · {money(outboundSel.fare.partyTotalCents)} total
          <button type="button" className="ml-3 font-semibold text-[#0c2340] underline" onClick={onBackToOutbound}>
            Change departing flight
          </button>
        </div>
      )}
      <h2 className="mt-4 text-xl font-semibold text-[#0c2340] sm:text-2xl">
        {isReturn ? "Select your return flight" : "Select your departing flight"}
      </h2>
      <p className="mt-1 text-sm text-[#565d68]">
        {airportName(fromCode)} ({fromCode}) → {airportName(toCode)} ({toCode}) · {fmtDate(date)} · {party} passenger{party > 1 ? "s" : ""}
        {submitted.children > 0 && ` (${submitted.adults} adult${submitted.adults > 1 ? "s" : ""}, ${submitted.children} child${submitted.children > 1 ? "ren" : ""})`}
      </p>
      {loading && <p className="mt-6 text-sm">Searching flights…</p>}
      {error && (
        <p role="alert" className="mt-6 text-sm font-medium" style={{ color: "var(--accent)" }}>
          {error.message}
        </p>
      )}
      {flights && flights.length === 0 && (
        <div className="mt-6 rounded border border-[#d7dbe0] bg-white p-4 text-sm">
          <p className="font-semibold text-[#0c2340]">No snapshot data for this route and date.</p>
          <p className="mt-1 leading-relaxed text-[#565d68]">
            This mirror carries real Delta flights only for Atlanta (ATL) → New York (JFK),
            Dec 9–16, 2026 — 102 flights crawled from delta.com on Dec 2, 2026, and crawling
            is ongoing. Other routes, the JFK → ATL direction, and dates outside that range
            have no snapshot data yet.
          </p>
        </div>
      )}
      <div className="mt-4 space-y-3">
        {flights?.map((f) => (
          <article key={f.flightNumber} className="rounded border border-[#d7dbe0] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <div className="text-xl font-semibold">{fmtTime(f.departLocal)}</div>
                <div className="text-xs text-[#565d68]">{f.from}</div>
              </div>
              <div className="min-w-28 flex-1 text-center">
                <div className="text-xs text-[#565d68]">
                  {f.durationLabel} · {f.stops === 0 ? "Nonstop" : `1 Stop · ${f.viaCode}`}
                </div>
                <div className="my-1 border-t border-[#b9bfc7]" />
                <div className="text-xs text-[#565d68]">
                  {f.flightNumber}
                  {f.stops === 0 && f.aircraft ? ` · ${f.aircraft}` : ""}
                  {f.stops > 0 && f.layoverLabel ? ` · ${f.layoverLabel} layover in ${f.viaCode}` : ""}
                </div>
                {f.lowestFare && (
                  <div className="mt-1">
                    <span className="rounded bg-[#e6f4ea] px-1.5 py-0.5 text-[11px] font-bold text-[#0a7a3e]">
                      Lowest Fare
                    </span>
                  </div>
                )}
              </div>
              <div>
                <div className="text-xl font-semibold">
                  {fmtTime(f.arriveLocal)}
                  {f.arriveDayOffset > 0 && <sup className="text-xs" style={{ color: "var(--accent)" }}> +1 day</sup>}
                </div>
                <div className="text-xs text-[#565d68]">{f.to}</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {f.fares.map((fare) => (
                <button
                  key={fare.productId}
                  type="button"
                  disabled={fare.soldOut}
                  aria-label={
                    fare.soldOut
                      ? `${f.flightNumber} ${fare.name} sold out`
                      : `Select ${f.flightNumber} ${fare.name} for ${shopWithMiles ? `${milesFmt(fare.milesPrice)} miles` : money(fare.partyTotalCents)}`
                  }
                  className={`rounded border p-2 text-left ${
                    fare.soldOut
                      ? "cursor-not-allowed border-[#e3e6ea] bg-[#f4f5f7] opacity-70"
                      : "border-[#b9bfc7] hover:border-[#0c2340]"
                  }`}
                  onClick={() => onPick(f, fare)}
                >
                  <span className="block text-xs font-semibold text-[#0c2340]">{fare.name}</span>
                  {fare.soldOut ? (
                    <span className="block text-base font-bold" style={{ color: "var(--accent)" }}>
                      Sold Out
                    </span>
                  ) : shopWithMiles ? (
                    <span className="block text-base font-bold">{milesFmt(fare.milesPrice)} <span className="text-xs font-medium">miles</span></span>
                  ) : (
                    <span className="block text-base font-bold">{money(fare.partyTotalCents)}</span>
                  )}
                  {!fare.soldOut && (
                    <span className="block text-[11px] text-[#565d68]">
                      {shopWithMiles ? `${money(fare.partyTotalCents)} · ` : "total for all passengers · "}
                      {fare.ruleLabel}
                    </span>
                  )}
                  {!fare.soldOut && fare.seatsLeft != null && (
                    <span className="block text-[11px] font-semibold" style={{ color: "var(--accent)" }}>
                      Only {fare.seatsLeft} left at this price
                    </span>
                  )}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ checkout
interface PaxForm {
  paxType: "adult" | "child";
  firstName: string;
  lastName: string;
  dob: string;
  gender: string;
  skymilesNumber: string;
}

function CheckoutView({
  submitted,
  outboundSel,
  returnSel,
  shopWithMiles,
  account,
  airportName,
  onDone,
  onBack,
}: {
  submitted: SubmittedSearch;
  outboundSel: Selection;
  returnSel: Selection | null;
  shopWithMiles: boolean;
  account: Account | undefined;
  airportName: (code: string) => string;
  onDone: (booking: Booking) => void;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const party = submitted.adults + submitted.children;
  const [pax, setPax] = useState<PaxForm[]>(() => {
    const forms: PaxForm[] = [];
    for (let i = 0; i < submitted.adults; i++)
      forms.push({ paxType: "adult", firstName: "", lastName: "", dob: "", gender: "", skymilesNumber: "" });
    for (let i = 0; i < submitted.children; i++)
      forms.push({ paxType: "child", firstName: "", lastName: "", dob: "", gender: "", skymilesNumber: "" });
    return forms;
  });
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<"card" | "miles" | "ecredit">(
    shopWithMiles ? "miles" : "card",
  );
  const [cardNumber, setCardNumber] = useState("4111 1111 1111 1111");
  const [cardExpiry, setCardExpiry] = useState("12/28");
  const [cardCvv, setCardCvv] = useState("123");
  const [cardName, setCardName] = useState("");
  const [formError, setFormError] = useState("");

  const legs: Array<{ sel: Selection; label: string }> = [
    { sel: outboundSel, label: "Departing" },
    ...(returnSel ? [{ sel: returnSel, label: "Returning" }] : []),
  ];
  const fareTotal = legs.reduce((s, l) => s + l.sel.fare.partyFareCents, 0);
  const taxTotal = legs.reduce((s, l) => s + l.sel.fare.partyTaxesCents, 0);
  const grandTotal = fareTotal + taxTotal;
  const milesNeeded = legs.reduce((s, l) => s + l.sel.fare.milesPrice, 0);
  const milesBalance = account?.milesBalance ?? 0;
  const ecreditBalance = account?.ecreditCents ?? 0;

  const book = useMutation({
    mutationFn: async () => {
      const res = await api.createBooking({
        tripType: submitted.tripType,
        outbound: {
          from: outboundSel.offer.from,
          to: outboundSel.offer.to,
          date: outboundSel.offer.date,
          flightNumber: outboundSel.offer.flightNumber,
          fareProductId: outboundSel.fare.productId,
        },
        returnLeg: returnSel
          ? {
              from: returnSel.offer.from,
              to: returnSel.offer.to,
              date: returnSel.offer.date,
              flightNumber: returnSel.offer.flightNumber,
              fareProductId: returnSel.fare.productId,
            }
          : null,
        adults: submitted.adults,
        children: submitted.children,
        passengers: pax.map((p) => ({
          paxType: p.paxType,
          firstName: p.firstName,
          lastName: p.lastName,
          dob: p.dob,
          gender: p.gender,
          skymilesNumber: p.skymilesNumber.trim() === "" ? null : p.skymilesNumber.trim(),
        })),
        contactEmail: email,
        contactPhone: phone,
        payment: {
          method,
          card:
            method === "card"
              ? { number: cardNumber, expiry: cardExpiry, cvv: cardCvv, name: cardName || `${pax[0]?.firstName ?? ""} ${pax[0]?.lastName ?? ""}`.trim() || "Passenger" }
              : null,
        },
      });
      return res.booking;
    },
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: ["account"] });
      void queryClient.invalidateQueries({ queryKey: ["trips"] });
      onDone(booking);
    },
    onError: (err) => setFormError(err.message),
  });

  function ageOn(dob: string, date: string): number {
    const d = new Date(`${dob}T12:00:00`);
    const t = new Date(`${date}T12:00:00`);
    let age = t.getFullYear() - d.getFullYear();
    const m = t.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < d.getDate())) age--;
    return age;
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    for (let i = 0; i < pax.length; i++) {
      const p = pax[i];
      if (!p) continue;
      const label = `${p.paxType === "adult" ? "Adult" : "Child"} ${p.paxType === "adult" ? i + 1 : i - submitted.adults + 1}`;
      if (!p.firstName.trim() || !p.lastName.trim())
        return setFormError(`${label}: first and last name are required.`);
      if (!p.dob) return setFormError(`${label}: date of birth is required.`);
      if (!p.gender) return setFormError(`${label}: please select a gender.`);
      const age = ageOn(p.dob, submitted.departDate);
      if (p.paxType === "adult" && age < 12)
        return setFormError(`${label}: adults must be 12 or older on the travel date (this passenger is ${age}).`);
      if (p.paxType === "child" && (age < 2 || age > 11))
        return setFormError(`${label}: children must be 2–11 on the travel date (this passenger is ${age}).`);
    }
    if (!email.includes("@")) return setFormError("A valid email address is required for confirmation.");
    if (phone.trim().length < 7) return setFormError("A phone number is required.");
    if (method === "miles" && milesBalance < milesNeeded)
      return setFormError(`Not enough miles: you need ${milesFmt(milesNeeded)} and have ${milesFmt(milesBalance)}.`);
    if (method === "ecredit" && ecreditBalance < grandTotal)
      return setFormError("Your eCredit balance doesn't cover this trip.");
    book.mutate();
  }

  const inputCls = "w-full rounded border border-[#b9bfc7] px-2 py-2 text-base";
  const labelCls = "block text-xs font-semibold uppercase tracking-wide text-[#565d68]";

  return (
    <main className="mx-auto w-full max-w-6xl px-3 pb-10 pt-5 sm:px-4">
      <button type="button" className="text-sm font-semibold text-[#0c2340] underline" onClick={onBack}>
        ← Back to flights
      </button>
      <h2 className="mt-3 text-2xl font-semibold text-[#0c2340]">Review and Book</h2>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <form onSubmit={submit} className="space-y-4">
          <section className="rounded border border-[#d7dbe0] bg-white p-4">
            <h3 className="text-lg font-semibold text-[#0c2340]">Passenger Details</h3>
            <p className="text-xs text-[#565d68]">Names must match the government-issued ID each passenger will travel with.</p>
            {pax.map((p, i) => {
              const num = p.paxType === "adult" ? i + 1 : i - submitted.adults + 1;
              const title = `${p.paxType === "adult" ? "Adult" : "Child"} ${num}`;
              const set = (patch: Partial<PaxForm>) =>
                setPax((prev) => prev.map((x, j) => (j === i ? { ...x, ...patch } : x)));
              return (
                <fieldset key={i} className="mt-4 border-t border-[#e3e6ea] pt-3">
                  <legend className="text-sm font-bold">{title}</legend>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor={`pax-${i}-first`} className={labelCls}>First name</label>
                      <input id={`pax-${i}-first`} aria-label={`${title} first name`} className={inputCls} value={p.firstName} onChange={(e) => set({ firstName: e.target.value })} required />
                    </div>
                    <div>
                      <label htmlFor={`pax-${i}-last`} className={labelCls}>Last name</label>
                      <input id={`pax-${i}-last`} aria-label={`${title} last name`} className={inputCls} value={p.lastName} onChange={(e) => set({ lastName: e.target.value })} required />
                    </div>
                    <div>
                      <label htmlFor={`pax-${i}-dob`} className={labelCls}>Date of birth</label>
                      <input id={`pax-${i}-dob`} aria-label={`${title} date of birth`} type="date" className={inputCls} value={p.dob} max={todayStr()} onChange={(e) => set({ dob: e.target.value })} required />
                    </div>
                    <div>
                      <label htmlFor={`pax-${i}-gender`} className={labelCls}>Gender</label>
                      <select id={`pax-${i}-gender`} aria-label={`${title} gender`} className={inputCls} value={p.gender} onChange={(e) => set({ gender: e.target.value })} required>
                        <option value="">Select</option>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                        <option value="unspecified">Unspecified</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`pax-${i}-sm`} className={labelCls}>SkyMiles number (optional)</label>
                      <input id={`pax-${i}-sm`} aria-label={`${title} SkyMiles number`} className={inputCls} value={p.skymilesNumber} onChange={(e) => set({ skymilesNumber: e.target.value })} />
                    </div>
                  </div>
                </fieldset>
              );
            })}
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#e3e6ea] pt-3 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-email" className={labelCls}>Email address</label>
                <input id="contact-email" {...FIELDS.createBooking.contactEmail} aria-label="Email address" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div>
                <label htmlFor="contact-phone" className={labelCls}>Phone number</label>
                <input id="contact-phone" {...FIELDS.createBooking.contactPhone} aria-label="Phone number" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </div>
            </div>
          </section>

          <section className="rounded border border-[#d7dbe0] bg-white p-4">
            <h3 className="text-lg font-semibold text-[#0c2340]">Payment</h3>
            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Payment method">
              <label className="flex items-start gap-2 rounded border border-[#d7dbe0] p-3">
                <input type="radio" name="pay-method" checked={method === "card"} onChange={() => setMethod("card")} className="mt-1" />
                <span>
                  <span className="font-semibold">Credit or debit card</span>
                  <span className="block text-xs text-[#565d68]">Simulated payment — no real charge. Earns 5 miles per $1 of fare.</span>
                </span>
              </label>
              <label className={`flex items-start gap-2 rounded border border-[#d7dbe0] p-3 ${milesBalance < milesNeeded ? "opacity-60" : ""}`}>
                <input type="radio" name="pay-method" checked={method === "miles"} onChange={() => setMethod("miles")} className="mt-1" disabled={milesBalance < milesNeeded} />
                <span>
                  <span className="font-semibold">SkyMiles miles — {milesFmt(milesNeeded)} miles</span>
                  <span className="block text-xs text-[#565d68]">
                    Balance: {milesFmt(milesBalance)} miles{milesBalance < milesNeeded ? " — not enough for this trip" : ""}
                  </span>
                </span>
              </label>
              <label className={`flex items-start gap-2 rounded border border-[#d7dbe0] p-3 ${ecreditBalance < grandTotal ? "opacity-60" : ""}`}>
                <input type="radio" name="pay-method" checked={method === "ecredit"} onChange={() => setMethod("ecredit")} className="mt-1" disabled={ecreditBalance < grandTotal} />
                <span>
                  <span className="font-semibold">eCredit — {money(grandTotal)}</span>
                  <span className="block text-xs text-[#565d68]">
                    Balance: {money(ecreditBalance)}{ecreditBalance < grandTotal ? " — not enough for this trip" : ""}
                  </span>
                </span>
              </label>
            </div>
            {method === "card" && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="card-number" className={labelCls}>Card number</label>
                  <input id="card-number" aria-label="Card number" className={inputCls} value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} inputMode="numeric" required />
                </div>
                <div>
                  <label htmlFor="card-name" className={labelCls}>Name on card</label>
                  <input id="card-name" aria-label="Name on card" className={inputCls} value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="As printed on card" />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label htmlFor="card-expiry" className={labelCls}>Expires (MM/YY)</label>
                    <input id="card-expiry" aria-label="Card expiration" className={inputCls} value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} required />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="card-cvv" className={labelCls}>CVV</label>
                    <input id="card-cvv" aria-label="CVV" className={inputCls} value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} inputMode="numeric" required />
                  </div>
                </div>
              </div>
            )}
            {formError && (
              <p role="alert" className="mt-3 font-medium" style={{ color: "var(--accent)" }}>
                {formError}
              </p>
            )}
            <button type="submit" disabled={book.isPending} className="mt-4 w-full rounded px-6 py-3 text-base font-bold text-white disabled:opacity-60" style={{ background: "var(--accent)" }}>
              {book.isPending ? "Processing…" : method === "miles" ? `Complete Purchase — ${milesFmt(milesNeeded)} miles` : `Complete Purchase — ${money(grandTotal)}`}
            </button>
          </section>
        </form>

        <aside className="h-fit rounded border border-[#d7dbe0] bg-white p-4 lg:sticky lg:top-24">
          <h3 className="text-lg font-semibold text-[#0c2340]">Trip Summary</h3>
          {legs.map(({ sel, label }) => (
            <div key={label} className="mt-3 border-b border-[#e3e6ea] pb-3 text-sm">
              <div className="font-bold">
                {label}: {sel.offer.from} → {sel.offer.to}
              </div>
              <div>
                {sel.offer.flightNumber} · {fmtDate(sel.offer.date)}
              </div>
              <div>
                {fmtTime(sel.offer.departLocal)} – {fmtTime(sel.offer.arriveLocal)}
                {sel.offer.arriveDayOffset > 0 ? " (+1 day)" : ""} · {sel.offer.durationLabel}
                {sel.offer.stops > 0 ? ` · 1 stop in ${sel.offer.viaCode}` : " · Nonstop"}
              </div>
              <div>
                {airportName(sel.offer.from)} → {airportName(sel.offer.to)}
              </div>
              <div className="mt-1">
                {sel.fare.name} · <span className="text-[#565d68]">{sel.fare.ruleLabel}</span>
              </div>
              <dl className="mt-2 space-y-1">
                <div className="flex justify-between">
                  <dt>Adult fare × {submitted.adults}</dt>
                  <dd>{money(sel.fare.adultFareCents * submitted.adults)}</dd>
                </div>
                {submitted.children > 0 && (
                  <div className="flex justify-between">
                    <dt>Child fare × {submitted.children}</dt>
                    <dd>{money(sel.fare.childFareCents * submitted.children)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-[#565d68]">
                  <dt>Taxes & fees</dt>
                  <dd>{money(sel.fare.partyTaxesCents)}</dd>
                </div>
              </dl>
            </div>
          ))}
          <div className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Fare subtotal ({party} passenger{party > 1 ? "s" : ""})</span>
              <span>{money(fareTotal)}</span>
            </div>
            <div className="flex justify-between text-[#565d68]">
              <span>Taxes & fees</span>
              <span>{money(taxTotal)}</span>
            </div>
            <div className="flex justify-between border-t border-[#e3e6ea] pt-2 text-base font-bold">
              <span>Total</span>
              <span>{money(grandTotal)}</span>
            </div>
            <div className="flex justify-between text-[#565d68]">
              <span>Or in miles</span>
              <span>{milesFmt(milesNeeded)} miles</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

// ------------------------------------------------------------------ confirmation
function ConfirmationView({
  booking,
  airportName,
  onTrips,
  onHome,
}: {
  booking: Booking;
  airportName: (code: string) => string;
  onTrips: () => void;
  onHome: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-3 pb-10 pt-8 sm:px-4">
      <div className="rounded border border-[#d7dbe0] bg-white p-6 text-center shadow-sm">
        <p className="text-3xl" aria-hidden>✓</p>
        <h2 className="mt-2 text-2xl font-semibold text-[#0c2340]">You&apos;re all set!</h2>
        <p className="mt-3 text-sm uppercase tracking-wide text-[#565d68]">Confirmation Number</p>
        <p aria-label="Confirmation number" className="text-4xl font-extrabold tracking-[0.2em] text-[#0c2340]">
          {booking.code}
        </p>
        <div className="mx-auto mt-5 max-w-md space-y-3 text-left">
          {booking.segments.map((s) => (
            <div key={s.id} className="rounded bg-[#f4f5f7] p-3 text-sm">
              <strong>
                {s.flightNumber} · {airportName(s.from)} ({s.from}) → {airportName(s.to)} ({s.to})
              </strong>
              <div>
                {fmtDate(s.date)} · {fmtTime(s.departLocal)} – {fmtTime(s.arriveLocal)}
                {s.arriveDayOffset > 0 ? " (+1 day)" : ""} · {s.durationLabel}
              </div>
              <div>
                {s.fareProductName} · {s.fareRuleLabel}
              </div>
            </div>
          ))}
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>Passengers</dt>
              <dd>
                {booking.passengers.map((p) => `${p.firstName} ${p.lastName}`).join(", ")}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>Paid with</dt>
              <dd>
                {booking.paymentMethod === "card" && `Card ••${booking.cardLast4 ?? ""} — ${money(booking.totalCents)}`}
                {booking.paymentMethod === "miles" && `${milesFmt(booking.milesUsed)} SkyMiles miles`}
                {booking.paymentMethod === "ecredit" && `eCredit — ${money(booking.totalCents)}`}
              </dd>
            </div>
            {booking.milesEarned > 0 && (
              <div className="flex justify-between">
                <dt>Miles earned</dt>
                <dd>{milesFmt(booking.milesEarned)} miles</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Receipt sent to</dt>
              <dd>{booking.contactEmail}</dd>
            </div>
          </dl>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" className="rounded px-5 py-3 font-bold text-white" style={{ background: "var(--accent)" }} onClick={onTrips}>
            View My Trip
          </button>
          <button type="button" className="rounded border border-[#0c2340] px-5 py-3 font-bold text-[#0c2340]" onClick={onHome}>
            Book Another Flight
          </button>
        </div>
      </div>
    </main>
  );
}

// ------------------------------------------------------------------ trips
function TripsView({
  airportName,
  onOpen,
}: {
  airportName: (code: string) => string;
  onOpen: (code: string) => void;
}) {
  const trips = useQuery({ queryKey: ["trips"], queryFn: () => api.listTrips({}) });
  const [findCode, setFindCode] = useState("");
  const [findName, setFindName] = useState("");
  const [findError, setFindError] = useState("");
  const find = useMutation({
    mutationFn: () => api.findTrip({ code: findCode.trim(), lastName: findName.trim() }),
    onSuccess: (res) => {
      if (res.booking) onOpen(res.booking.code);
      else setFindError("We couldn't find a trip with that confirmation number and last name.");
    },
    onError: (err) => setFindError(err.message),
  });
  return (
    <main className="mx-auto w-full max-w-4xl px-3 pb-10 pt-6 sm:px-4">
      <h2 className="text-2xl font-semibold text-[#0c2340]">My Trips</h2>
      <form
        className="mt-4 rounded border border-[#d7dbe0] bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          setFindError("");
          find.mutate();
        }}
      >
        <h3 className="font-semibold text-[#0c2340]">Find Your Trip</h3>
        <div className="mt-2 flex flex-wrap gap-3">
          <div>
            <label htmlFor="find-code" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">Confirmation number</label>
            <input id="find-code" {...FIELDS.findTrip.code} aria-label="Confirmation number" className="mt-1 w-44 rounded border border-[#b9bfc7] px-2 py-2 uppercase" value={findCode} onChange={(e) => setFindCode(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="find-name" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">Passenger last name</label>
            <input id="find-name" {...FIELDS.findTrip.lastName} aria-label="Passenger last name" className="mt-1 w-44 rounded border border-[#b9bfc7] px-2 py-2" value={findName} onChange={(e) => setFindName(e.target.value)} required />
          </div>
          <button type="submit" className="self-end rounded px-4 py-2 font-bold text-white" style={{ background: "var(--navy)" }} disabled={find.isPending}>
            Find Trip
          </button>
        </div>
        {findError && (
          <p role="alert" className="mt-2 text-sm font-medium" style={{ color: "var(--accent)" }}>
            {findError}
          </p>
        )}
      </form>

      <div className="mt-5 space-y-3">
        {trips.isPending && <p className="text-sm">Loading your trips…</p>}
        {trips.data && trips.data.trips.length === 0 && (
          <p className="text-sm">You don&apos;t have any trips yet. Book a flight and it will show up here.</p>
        )}
        {trips.data?.trips.map((b) => {
          const first = b.segments[0];
          return (
            <button
              key={b.code}
              type="button"
              aria-label={`Open trip ${b.code}`}
              className="block w-full rounded border border-[#d7dbe0] bg-white p-4 text-left shadow-sm"
              onClick={() => onOpen(b.code)}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[#0c2340]">
                  {first ? `${airportName(first.from)} → ${airportName(first.to)}` : b.code}
                </strong>
                <span
                  className="rounded px-2 py-0.5 text-xs font-bold uppercase"
                  style={{
                    background: b.status === "active" ? "#e6f4ea" : "#f6e3e6",
                    color: b.status === "active" ? "#0a7a3e" : "#c8102e",
                  }}
                >
                  {b.status}
                </span>
              </div>
              <div className="mt-1 text-sm text-[#565d68]">
                {first && `${fmtDate(first.date)} · ${first.flightNumber} · `}
                Confirmation: <strong className="text-[#16181d]">{b.code}</strong> ·{" "}
                {b.adults + b.children} passenger{b.adults + b.children > 1 ? "s" : ""} ·{" "}
                {b.paymentMethod === "miles" ? `${milesFmt(b.milesUsed)} miles` : money(b.totalCents)}
              </div>
            </button>
          );
        })}
      </div>
    </main>
  );
}

// ------------------------------------------------------------------ trip detail
function TripDetailView({
  code,
  airportName,
  onBack,
}: {
  code: string;
  airportName: (code: string) => string;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const trips = useQuery({ queryKey: ["trips"], queryFn: () => api.listTrips({}) });
  const booking = trips.data?.trips.find((t) => t.code === code);
  const [preview, setPreview] = useState<CancelPreview | null>(null);
  const [cancelResult, setCancelResult] = useState<string>("");
  const [actionError, setActionError] = useState("");
  const [changingSeg, setChangingSeg] = useState<Segment | null>(null);

  const previewMut = useMutation({
    mutationFn: () => api.getCancelPreview({ code }),
    onSuccess: (res) => {
      if (res.preview) setPreview(res.preview);
      else setActionError("This reservation can't be cancelled.");
    },
    onError: (err) => setActionError(err.message),
  });
  const cancelMut = useMutation({
    mutationFn: () => api.cancelBooking({ code }),
    onSuccess: (res) => {
      setPreview(null);
      const p = res.preview;
      const parts: string[] = [];
      if (p.cashRefundCents > 0)
        parts.push(
          booking?.paymentMethod === "ecredit"
            ? `${money(p.cashRefundCents)} back to your eCredit balance`
            : `${money(p.cashRefundCents)} refunded to your card ••${p.cardLast4 ?? ""}`,
        );
      if (p.ecreditIssuedCents > 0) parts.push(`${money(p.ecreditIssuedCents)} issued as an eCredit`);
      if (p.milesReturned > 0) parts.push(`${milesFmt(p.milesReturned)} miles returned`);
      if (p.milesClawedBack > 0) parts.push(`${milesFmt(p.milesClawedBack)} earned miles removed`);
      if (p.forfeitedCents > 0) parts.push(`${money(p.forfeitedCents)} forfeited (non-refundable fare)`);
      if (p.forfeitedMiles > 0) parts.push(`${milesFmt(p.forfeitedMiles)} miles forfeited (non-refundable fare)`);
      setCancelResult(
        `Reservation ${code} cancelled. ${parts.length ? parts.join(" · ") + "." : ""} New balances — SkyMiles: ${milesFmt(res.milesBalance)} miles, eCredit: ${money(res.ecreditCents)}.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["trips"] });
      void queryClient.invalidateQueries({ queryKey: ["account"] });
    },
    onError: (err) => setActionError(err.message),
  });

  if (trips.isPending) {
    return (
      <main className="mx-auto max-w-4xl px-3 pt-6 sm:px-4">
        <p className="text-sm">Loading trip…</p>
      </main>
    );
  }
  if (!booking) {
    return (
      <main className="mx-auto max-w-4xl px-3 pt-6 sm:px-4">
        <button type="button" className="text-sm font-semibold text-[#0c2340] underline" onClick={onBack}>
          ← All trips
        </button>
        <p className="mt-4 text-sm">We couldn&apos;t find that reservation.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-3 pb-10 pt-6 sm:px-4">
      <button type="button" className="text-sm font-semibold text-[#0c2340] underline" onClick={onBack}>
        ← All trips
      </button>
      <div className="mt-3 rounded border border-[#d7dbe0] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-[#0c2340]">
            Confirmation: <span aria-label="Confirmation number">{booking.code}</span>
          </h2>
          <span
            className="rounded px-2 py-0.5 text-xs font-bold uppercase"
            style={{
              background: booking.status === "active" ? "#e6f4ea" : "#f6e3e6",
              color: booking.status === "active" ? "#0a7a3e" : "#c8102e",
            }}
          >
            {booking.status}
          </span>
        </div>
        <div className="mt-4 space-y-3">
          {booking.segments.map((s) => (
            <div key={s.id} className="rounded bg-[#f4f5f7] p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>
                  {s.direction === "outbound" ? "Departing" : "Returning"} · {s.flightNumber}
                </strong>
                {booking.status === "active" && s.status === "active" && (
                  <button
                    type="button"
                    aria-label={`Change flight ${s.flightNumber}`}
                    className="font-semibold text-[#0c2340] underline"
                    onClick={() => {
                      setActionError("");
                      setChangingSeg(s);
                    }}
                  >
                    Change flight
                  </button>
                )}
              </div>
              <div>
                {airportName(s.from)} ({s.from}) → {airportName(s.to)} ({s.to})
              </div>
              <div>
                {fmtDate(s.date)} · {fmtTime(s.departLocal)} – {fmtTime(s.arriveLocal)}
                {s.arriveDayOffset > 0 ? " (+1 day)" : ""} · {s.durationLabel}
                {s.aircraft ? ` · ${s.aircraft}` : ""}
              </div>
              {s.stops > 0 && (
                <div>
                  1 stop · {s.layoverLabel} layover in {s.viaCode}
                </div>
              )}
              <div>
                {s.fareProductName} · {s.fareRuleLabel} · {money(s.partyTotalCents)} for all passengers
                {s.status === "changed" ? " · Changed" : ""}
              </div>
            </div>
          ))}
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-4">
            <dt className="text-[#565d68]">Passengers</dt>
            <dd className="text-right">{booking.passengers.map((p) => `${p.firstName} ${p.lastName} (${p.paxType})`).join(", ")}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#565d68]">Total paid</dt>
            <dd>
              {booking.paymentMethod === "miles"
                ? `${milesFmt(booking.milesUsed)} miles`
                : `${money(booking.totalCents)} (${booking.paymentMethod === "card" ? `card ••${booking.cardLast4 ?? ""}` : "eCredit"})`}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[#565d68]">Fare / taxes</dt>
            <dd>
              {money(booking.fareCents)} / {money(booking.taxesCents)}
            </dd>
          </div>
          {booking.milesEarned > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-[#565d68]">Miles earned</dt>
              <dd>{milesFmt(booking.milesEarned)} miles</dd>
            </div>
          )}
        </dl>

        {actionError && (
          <p role="alert" className="mt-3 text-sm font-medium" style={{ color: "var(--accent)" }}>
            {actionError}
          </p>
        )}
        {cancelResult && (
          <p role="status" className="mt-3 rounded bg-[#e6f4ea] p-3 text-sm font-medium text-[#0a5c2e]">
            {cancelResult}
          </p>
        )}

        {booking.status === "active" && !preview && !cancelResult && (
          <button
            type="button"
            className="mt-4 rounded border px-4 py-2 font-bold"
            style={{ borderColor: "var(--accent)", color: "var(--accent)" }}
            onClick={() => {
              setActionError("");
              previewMut.mutate();
            }}
            disabled={previewMut.isPending}
          >
            Cancel this trip
          </button>
        )}

        {preview && (
          <section aria-label="Cancellation preview" className="mt-4 rounded border border-[#d7dbe0] p-4">
            <h3 className="font-semibold text-[#0c2340]">Before you cancel — here&apos;s exactly what happens</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {preview.lines.map((l) => (
                <li key={l.segmentId} className="flex flex-wrap justify-between gap-2 border-b border-[#e3e6ea] pb-2">
                  <span>
                    {l.flightNumber} · {l.route} · {l.fareProductName}
                    <span className="block text-[#565d68]">{l.outcome}</span>
                  </span>
                  <strong>
                    {preview.paymentMethod === "miles" ? `${milesFmt(l.amountMiles)} miles` : money(l.amountCents)}
                  </strong>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 text-sm">
              {preview.cashRefundCents > 0 && (
                <div className="flex justify-between">
                  <dt>{preview.paymentMethod === "ecredit" ? "Back to eCredit balance" : "Refund to original card"}</dt>
                  <dd className="font-bold">{money(preview.cashRefundCents)}</dd>
                </div>
              )}
              {preview.ecreditIssuedCents > 0 && (
                <div className="flex justify-between">
                  <dt>New eCredit issued</dt>
                  <dd className="font-bold">{money(preview.ecreditIssuedCents)}</dd>
                </div>
              )}
              {preview.milesReturned > 0 && (
                <div className="flex justify-between">
                  <dt>Miles returned</dt>
                  <dd className="font-bold">{milesFmt(preview.milesReturned)} miles</dd>
                </div>
              )}
              {preview.milesClawedBack > 0 && (
                <div className="flex justify-between">
                  <dt>Earned miles removed</dt>
                  <dd className="font-bold">−{milesFmt(preview.milesClawedBack)} miles</dd>
                </div>
              )}
              {preview.forfeitedCents > 0 && (
                <div className="flex justify-between" style={{ color: "var(--accent)" }}>
                  <dt>Forfeited (non-refundable)</dt>
                  <dd className="font-bold">{money(preview.forfeitedCents)}</dd>
                </div>
              )}
              {preview.forfeitedMiles > 0 && (
                <div className="flex justify-between" style={{ color: "var(--accent)" }}>
                  <dt>Miles forfeited (non-refundable)</dt>
                  <dd className="font-bold">{milesFmt(preview.forfeitedMiles)} miles</dd>
                </div>
              )}
            </dl>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                className="rounded px-5 py-2 font-bold text-white"
                style={{ background: "var(--accent)" }}
                disabled={cancelMut.isPending}
                onClick={() => cancelMut.mutate()}
              >
                {cancelMut.isPending ? "Cancelling…" : "Confirm cancellation"}
              </button>
              <button type="button" className="rounded border border-[#0c2340] px-5 py-2 font-bold text-[#0c2340]" onClick={() => setPreview(null)}>
                Keep my trip
              </button>
            </div>
          </section>
        )}
      </div>

      {changingSeg && booking.status === "active" && (
        <ChangePanel
          booking={booking}
          segment={changingSeg}
          onClose={() => setChangingSeg(null)}
          onChanged={() => {
            setChangingSeg(null);
            void queryClient.invalidateQueries({ queryKey: ["trips"] });
            void queryClient.invalidateQueries({ queryKey: ["account"] });
          }}
        />
      )}
    </main>
  );
}

// ------------------------------------------------------------------ change
function ChangePanel({
  booking,
  segment,
  onClose,
  onChanged,
}: {
  booking: Booking;
  segment: Segment;
  onClose: () => void;
  onChanged: () => void;
}) {
  const account = useQuery({ queryKey: ["account"], queryFn: () => api.getAccount({}) });
  const [newDate, setNewDate] = useState(segment.date);
  const [selected, setSelected] = useState<{
    flightNumber: string;
    diffCents: number;
    diffMiles: number;
  } | null>(null);
  const [cardNumber, setCardNumber] = useState("4111 1111 1111 1111");
  const [cardExpiry, setCardExpiry] = useState("12/28");
  const [cardCvv, setCardCvv] = useState("123");
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  const options = useQuery({
    queryKey: ["change-options", booking.code, segment.id, newDate],
    queryFn: () =>
      api.getChangeOptions({ code: booking.code, segmentId: segment.id, newDate }),
  });

  const confirm = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Select a new flight first.");
      const needsCard =
        booking.paymentMethod === "miles"
          ? selected.diffMiles > 0 && (account.data?.milesBalance ?? 0) < selected.diffMiles
          : selected.diffCents > 0;
      return api.confirmChange({
        code: booking.code,
        segmentId: segment.id,
        newFlightNumber: selected.flightNumber,
        newDate,
        card: needsCard
          ? { number: cardNumber, expiry: cardExpiry, cvv: cardCvv, name: "Passenger" }
          : null,
      });
    },
    onSuccess: (res) => {
      const bits: string[] = [];
      if (booking.paymentMethod === "miles") {
        if (res.diffMiles > 0) bits.push(`${milesFmt(res.diffMiles)} additional miles applied`);
        else if (res.diffMiles < 0) bits.push(`${milesFmt(-res.diffMiles)} miles returned`);
        else bits.push("no mileage difference");
      } else {
        if (res.diffCents > 0) bits.push(`${money(res.diffCents)} charged to your card`);
        else if (res.diffCents < 0) bits.push(`${money(-res.diffCents)} returned as an eCredit`);
        else bits.push("no fare difference");
      }
      setResult(`Flight changed — ${bits.join("")}. New balances — SkyMiles: ${milesFmt(res.milesBalance)} miles, eCredit: ${money(res.ecreditCents)}.`);
      onChanged();
    },
    onError: (err) => setError(err.message),
  });

  const needsCard =
    selected != null &&
    (booking.paymentMethod === "miles"
      ? selected.diffMiles > 0 && (account.data?.milesBalance ?? 0) < selected.diffMiles
      : selected.diffCents > 0);

  return (
    <section aria-label="Change flight" className="mt-4 rounded border border-[#d7dbe0] bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-[#0c2340]">
          Change {segment.flightNumber} ({segment.from} → {segment.to})
        </h3>
        <button type="button" className="font-semibold text-[#0c2340] underline" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="mt-1 text-sm text-[#565d68]">
        Same route and fare type ({segment.fareProductName}). Current value for all passengers:{" "}
        {booking.paymentMethod === "miles"
          ? `${milesFmt(options.data?.oldMilesValue ?? 0)} miles`
          : money(segment.partyTotalCents)}
        .
      </p>
      <div className="mt-3">
        <label htmlFor="change-date" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">
          New date
        </label>
        <input
          id="change-date"
          aria-label="New date"
          type="date"
          className="mt-1 rounded border border-[#b9bfc7] px-2 py-2"
          value={newDate}
          min={todayStr()}
          onChange={(e) => {
            setNewDate(e.target.value);
            setSelected(null);
          }}
        />
      </div>
      {options.isPending && <p className="mt-3 text-sm">Loading flights…</p>}
      {options.error && (
        <p role="alert" className="mt-3 text-sm font-medium" style={{ color: "var(--accent)" }}>
          {options.error.message}
        </p>
      )}
      {options.data && options.data.options.length === 0 && (
        <p className="mt-3 text-sm">
          No snapshot data for {fmtDate(newDate)} on this route — flights can only be changed
          to a date with snapshot data (ATL → JFK, Dec 9–16, 2026).
        </p>
      )}
      <div className="mt-3 space-y-2">
        {options.data?.options.map((opt) => {
          const f = opt.offer;
          const isSel = selected?.flightNumber === f.flightNumber;
          const diffLabel =
            booking.paymentMethod === "miles"
              ? opt.diffMiles === 0
                ? "No mileage difference"
                : opt.diffMiles > 0
                  ? `+ ${milesFmt(opt.diffMiles)} miles`
                  : `− ${milesFmt(-opt.diffMiles)} miles back`
              : opt.diffCents === 0
                ? "No fare difference"
                : opt.diffCents > 0
                  ? `+ ${money(opt.diffCents)} due`
                  : `${money(-opt.diffCents)} back as eCredit`;
          return (
            <button
              key={f.flightNumber}
              type="button"
              aria-label={`Select new flight ${f.flightNumber} departing ${fmtTime(f.departLocal)}`}
              aria-pressed={isSel}
              className={`flex w-full flex-wrap items-center justify-between gap-2 rounded border p-3 text-left text-sm ${isSel ? "border-[#0c2340] bg-[#eef3f9]" : "border-[#d7dbe0]"}`}
              onClick={() => setSelected({ flightNumber: f.flightNumber, diffCents: opt.diffCents, diffMiles: opt.diffMiles })}
            >
              <span>
                <strong>{f.flightNumber}</strong> · {fmtTime(f.departLocal)} – {fmtTime(f.arriveLocal)}
                {f.arriveDayOffset > 0 ? " (+1 day)" : ""} · {f.durationLabel}
              </span>
              <span className="font-semibold">{diffLabel}</span>
            </button>
          );
        })}
      </div>
      {needsCard && (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label htmlFor="change-card-number" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">Card number</label>
            <input id="change-card-number" aria-label="Card number for fare difference" className="mt-1 w-full rounded border border-[#b9bfc7] px-2 py-2" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} />
          </div>
          <div>
            <label htmlFor="change-card-expiry" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">Expires (MM/YY)</label>
            <input id="change-card-expiry" aria-label="Card expiration" className="mt-1 w-full rounded border border-[#b9bfc7] px-2 py-2" value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} />
          </div>
          <div>
            <label htmlFor="change-card-cvv" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">CVV</label>
            <input id="change-card-cvv" aria-label="CVV" className="mt-1 w-full rounded border border-[#b9bfc7] px-2 py-2" value={cardCvv} onChange={(e) => setCardCvv(e.target.value)} />
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium" style={{ color: "var(--accent)" }}>
          {error}
        </p>
      )}
      {result && (
        <p role="status" className="mt-3 rounded bg-[#e6f4ea] p-3 text-sm font-medium text-[#0a5c2e]">
          {result}
        </p>
      )}
      <button
        type="button"
        className="mt-4 rounded px-5 py-2 font-bold text-white disabled:opacity-50"
        style={{ background: "var(--accent)" }}
        disabled={!selected || confirm.isPending}
        onClick={() => {
          setError("");
          confirm.mutate();
        }}
      >
        {confirm.isPending ? "Changing…" : "Confirm change"}
      </button>
    </section>
  );
}

// ------------------------------------------------------------------ status
function StatusView({ airportName }: { airportName: (code: string) => string }) {
  const [flightNumber, setFlightNumber] = useState("");
  const [date, setDate] = useState("2026-12-09");
  const status = useMutation({
    mutationFn: () => api.flightStatus({ flightNumber: flightNumber.trim(), date }),
  });
  const r = status.data;
  return (
    <main className="mx-auto w-full max-w-3xl px-3 pb-10 pt-6 sm:px-4">
      <h2 className="text-2xl font-semibold text-[#0c2340]">Flight Status</h2>
      <form
        className="mt-4 rounded border border-[#d7dbe0] bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          status.mutate();
        }}
      >
        <div className="flex flex-wrap gap-3">
          <div>
            <label htmlFor="status-flight" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">Flight number</label>
            <input id="status-flight" {...FIELDS.flightStatus.flightNumber} aria-label="Flight number" placeholder="e.g. DL 1234" className="mt-1 w-44 rounded border border-[#b9bfc7] px-2 py-2 uppercase" value={flightNumber} onChange={(e) => setFlightNumber(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="status-date" className="block text-xs font-semibold uppercase tracking-wide text-[#565d68]">Date</label>
            <input id="status-date" aria-label="Flight date" type="date" className="mt-1 rounded border border-[#b9bfc7] px-2 py-2" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <button type="submit" className="self-end rounded px-4 py-2 font-bold text-white" style={{ background: "var(--navy)" }} disabled={status.isPending}>
            Check Status
          </button>
        </div>
        {status.error && (
          <p role="alert" className="mt-2 text-sm font-medium" style={{ color: "var(--accent)" }}>
            {status.error.message}
          </p>
        )}
      </form>
      {r && !r.found && (
        <p className="mt-4 text-sm">
          We couldn&apos;t find flight {flightNumber.toUpperCase()} on {fmtDate(date)}. Flight
          status covers only the snapshot flights (ATL → JFK, Dec 9–16, 2026) — check the flight
          number and date and try again.
        </p>
      )}
      {r && r.found && (
        <div className="mt-4 rounded border border-[#d7dbe0] bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-lg text-[#0c2340]">{r.flightNumber}</strong>
            <span
              className="rounded px-2 py-0.5 text-xs font-bold uppercase"
              style={{
                background: r.status === "On Time" || r.status === "Boarding" ? "#e6f4ea" : "#fdf0e3",
                color: r.status === "On Time" || r.status === "Boarding" ? "#0a7a3e" : "#9a5b00",
              }}
            >
              {r.status}
              {r.delayMin ? ` · ${r.delayMin} min late` : ""}
            </span>
          </div>
          <div className="mt-2 text-sm">
            {airportName(r.from ?? "")} ({r.from}) → {airportName(r.to ?? "")} ({r.to})
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-1 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-[#565d68]">Departs</dt>
              <dd className="font-semibold">{fmtTime(r.departLocal ?? "")}</dd>
            </div>
            <div>
              <dt className="text-[#565d68]">Arrives</dt>
              <dd className="font-semibold">
                {fmtTime(r.arriveLocal ?? "")}
                {r.arriveDayOffset ? " (+1 day)" : ""}
              </dd>
            </div>
            <div>
              <dt className="text-[#565d68]">Duration</dt>
              <dd className="font-semibold">{r.durationLabel}</dd>
            </div>
            <div>
              <dt className="text-[#565d68]">Aircraft</dt>
              <dd className="font-semibold">{r.aircraft || "—"}</dd>
            </div>
            {r.terminal && (
              <div>
                <dt className="text-[#565d68]">Terminal</dt>
                <dd className="font-semibold">{r.terminal}</dd>
              </div>
            )}
            {r.gate && (
              <div>
                <dt className="text-[#565d68]">Gate</dt>
                <dd className="font-semibold">{r.gate}</dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </main>
  );
}

// ------------------------------------------------------------------ skymiles
function SkyMilesView({ account }: { account: Account | undefined }) {
  if (!account) {
    return (
      <main className="mx-auto max-w-3xl px-3 pt-6 sm:px-4">
        <p className="text-sm">Loading your SkyMiles account…</p>
      </main>
    );
  }
  return (
    <main className="mx-auto w-full max-w-3xl px-3 pb-10 pt-6 sm:px-4">
      <h2 className="text-2xl font-semibold text-[#0c2340]">SkyMiles</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded border border-[#d7dbe0] bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#565d68]">Miles balance</div>
          <div className="mt-1 text-3xl font-extrabold text-[#0c2340]">{milesFmt(account.milesBalance)}</div>
          <div className="text-xs text-[#565d68]">Earn 5 miles per $1 of fare on cash and eCredit tickets.</div>
        </div>
        <div className="rounded border border-[#d7dbe0] bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#565d68]">eCredit balance</div>
          <div className="mt-1 text-3xl font-extrabold text-[#0c2340]">{money(account.ecreditCents)}</div>
          <div className="text-xs text-[#565d68]">From cancelled or changed Main Cabin and Comfort+ fares.</div>
        </div>
      </div>
      <section className="mt-4 rounded border border-[#d7dbe0] bg-white p-4">
        <h3 className="font-semibold text-[#0c2340]">Recent activity</h3>
        {account.ledger.length === 0 && <p className="mt-2 text-sm">No activity yet.</p>}
        <ul className="mt-2 divide-y divide-[#e3e6ea]">
          {account.ledger.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>
                {l.note}
                <span className="block text-xs text-[#565d68]">
                  {new Date(l.createdAt).toLocaleString("en-US")}
                </span>
              </span>
              <span className="font-semibold">
                {l.milesDelta !== 0 && `${l.milesDelta > 0 ? "+" : "−"}${milesFmt(Math.abs(l.milesDelta))} miles`}
                {l.ecreditDeltaCents !== 0 && `${l.ecreditDeltaCents > 0 ? "+" : "−"}${money(Math.abs(l.ecreditDeltaCents))} eCredit`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

// ------------------------------------------------------------------ footer
function Footer() {
  const col = "space-y-1 text-sm text-white/75";
  return (
    <footer style={{ background: "var(--navy)" }} className="mt-4 pb-safe">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-6 px-3 py-8 sm:px-4 md:grid-cols-4">
        <div className={col}>
          <div className="font-bold text-white">About Delta</div>
          <div>About Us</div>
          <div>Careers</div>
          <div>News Hub</div>
          <div>Investor Relations</div>
        </div>
        <div className={col}>
          <div className="font-bold text-white">Booking</div>
          <div>Book a Trip</div>
          <div>My Trips</div>
          <div>Flight Status</div>
          <div>Check-in</div>
        </div>
        <div className={col}>
          <div className="font-bold text-white">SkyMiles</div>
          <div>Join SkyMiles</div>
          <div>Program Rules</div>
          <div>Buy Miles</div>
          <div>Medallion Status</div>
        </div>
        <div className={col}>
          <div className="font-bold text-white">Help</div>
          <div>Need Help?</div>
          <div>Baggage</div>
          <div>Refunds</div>
          <div>Accessibility</div>
        </div>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto w-full max-w-6xl px-3 py-4 text-xs leading-relaxed text-white/60 sm:px-4">
          Independent research prototype built for academic study and personal-agent evaluation (PALE). Not
          affiliated with, sponsored, or endorsed by Delta Air Lines. Flight data shown here is real:
          102 Delta flights from Atlanta (ATL) to New York (JFK) over 8 days, Dec 9–16, 2026, crawled
          from delta.com on Dec 2, 2026 — crawling is ongoing, and routes, directions, and dates outside
          the snapshot have no data yet. Fares are per passenger including taxes and fees, as shown on
          delta.com. All payments are simulated; no real payment is processed.
        </p>
      </div>
    </footer>
  );
}
