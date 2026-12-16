import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import heroImg from "./assets/hero-train-window.jpg";
import seatingImg from "./assets/seating-coach.jpg";
import scenicImg from "./assets/deal-scenic.jpg";
import observationImg from "./assets/deal-observation.webp";
import groupImg from "./assets/deal-group.webp";
import destSanDiegoImg from "./assets/dest-sandiego.jpg";
import destStLouisImg from "./assets/dest-stlouis.jpg";
import destNewYorkImg from "./assets/dest-newyork.jpg";

const FIELDS = actionFields<typeof Actions>();

type Catalog = ApiResponse<typeof api, "getCatalog">;
type Train = ApiResponse<typeof api, "searchTrains">["trains"][number];
type Fare = Train["fares"][number];
type Booking = ApiResponse<typeof api, "listBookings">["bookings"][number];
type Refund = ApiResponse<typeof api, "previewCancel">["refund"];
type Account = ApiResponse<typeof api, "getAccount">;

const NAVY = "#00293d";
const NAVY_BAR = "#052634";
const BLUE = "#0078c8";
const STEEL = "#2e7ca6";
const GREEN = "#a9c08a";
const GREEN_DARK = "#7d9b57";
const RED = "#c60c30";
const PAGE_BG = "#f2f2f2";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const pts = (n: number) => n.toLocaleString("en-US");
function prettyDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
function dur(min: number): string { return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m`; }

type Selection = { train: Train; fare: Fare };
type View =
  | { kind: "home" }
  | { kind: "results" }
  | { kind: "checkout" }
  | { kind: "confirmation"; booking: Booking; changeNote?: string }
  | { kind: "trips" }
  | { kind: "trip"; booking: Booking }
  | { kind: "account" }
  | { kind: "find" }
  | { kind: "status" }
  | { kind: "schedules" };

function Logo({ light = false }: { light?: boolean }) {
  const main = light ? "#ffffff" : NAVY;
  const wing = light ? "#ffffff" : "#005983";
  return (
    <span className="flex items-center gap-1.5" aria-label="Amtrak home">
      <svg width="40" height="20" viewBox="0 0 40 20" aria-hidden="true" className="shrink-0">
        <path d="M0 17 C9 17 15 11 20 2 L24 2 C19 12 12 19 2 19.5 Z" fill={wing} />
        <path d="M9 17 C16 16 22 10 27 2.5 L31 2.5 C26 11 20 18 12 19 Z" fill={wing} opacity="0.72" />
        <path d="M19 16.5 C25 14.5 30 9.5 34 4 L38 4 C34 11 28 17 22 18 Z" fill={wing} opacity="0.45" />
      </svg>
      <span className="text-[22px] font-extrabold uppercase leading-none tracking-[0.10em]" style={{ color: main }}>
        Amtrak<sup className="text-[9px] font-bold">®</sup>
      </span>
    </span>
  );
}

export function App() {
  const qc = useQueryClient();
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => api.getCatalog({}) });
  const account = useQuery({ queryKey: ["account"], queryFn: () => api.getAccount({}) });
  const bookings = useQuery({ queryKey: ["bookings"], queryFn: () => api.listBookings({}) });

  const [view, setView] = useState<View>({ kind: "home" });
  // search state
  const [tripType, setTripType] = useState<"oneway" | "roundtrip">("oneway");
  const [from, setFrom] = useState("NYP");
  const [to, setTo] = useState("WAS");
  const [departDate, setDepartDate] = useState("2026-12-02");
  const [returnDate, setReturnDate] = useState("2026-12-05");
  const [fromText, setFromText] = useState<string | null>(null);
  const [toText, setToText] = useState<string | null>(null);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [payWithPoints, setPayWithPoints] = useState(false);
  const [searched, setSearched] = useState(false);
  const [outSel, setOutSel] = useState<Selection | null>(null);
  const [retSel, setRetSel] = useState<Selection | null>(null);
  const [legStep, setLegStep] = useState<"outbound" | "return">("outbound");
  // change mode
  const [changeFor, setChangeFor] = useState<Booking | null>(null);
  // checkout state
  const [names, setNames] = useState<string[]>([""]);
  const [email, setEmail] = useState("traveler@example.com");
  const [phone, setPhone] = useState("");
  const [seatPref, setSeatPref] = useState("No preference");
  const [carType, setCarType] = useState("Coach Car");
  const [payMethod, setPayMethod] = useState<"card" | "points" | "evoucher">("card");
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [cardName, setCardName] = useState("");
  const [formError, setFormError] = useState("");
  // find reservation
  const [findCode, setFindCode] = useState("");
  const [findName, setFindName] = useState("");
  // amtrak.com-style booking widget panels
  const [travelerOpen, setTravelerOpen] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [couponApplied, setCouponApplied] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [assistance, setAssistance] = useState(false);
  const [statusTrain, setStatusTrain] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [expTab, setExpTab] = useState<"Seating" | "Private Rooms" | "Food & Dining" | "Baggage">("Seating");
  const [findResult, setFindResult] = useState<Booking | null | undefined>(undefined);
  // cancel
  const [cancelPreview, setCancelPreview] = useState<Refund | null>(null);
  const [cancelDone, setCancelDone] = useState<Refund | null>(null);

  const stations = catalog.data?.stations ?? [];
  const stationLabel = (code: string) => {
    const s = stations.find((x) => x.code === code);
    return s ? `${s.city}, ${s.state} — ${s.name} (${code})` : code;
  };
  const shortLabel = (code: string) => {
    const s = stations.find((x) => x.code === code);
    return s ? `${s.city}, ${s.state} (${code})` : code;
  };
  const resolveStation = (text: string): string | null => {
    const t = text.trim().toLowerCase();
    if (!t) return null;
    const hit = stations.find((s) => s.code.toLowerCase() === t || shortLabel(s.code).toLowerCase() === t || stationLabel(s.code).toLowerCase() === t || `${s.city}, ${s.state}`.toLowerCase() === t);
    return hit ? hit.code : null;
  };

  const outQuery = useQuery({
    queryKey: ["search", from, to, departDate],
    queryFn: () => api.searchTrains({ from, to, date: departDate }),
    enabled: searched && view.kind === "results" && legStep === "outbound",
  });
  const retQuery = useQuery({
    queryKey: ["search", to, from, returnDate],
    queryFn: () => api.searchTrains({ from: to, to: from, date: returnDate }),
    enabled: searched && view.kind === "results" && legStep === "return",
  });

  const legPrice = (sel: Selection | null) => {
    if (!sel) return { cents: 0, points: 0 };
    const childC = Math.round(sel.fare.priceCents / 2); const childP = Math.round(sel.fare.points / 2);
    return { cents: adults * sel.fare.priceCents + children * childC, points: adults * sel.fare.points + children * childP };
  };
  const totals = useMemo(() => {
    const a = legPrice(outSel);
    const round = changeFor ? changeFor.tripType === "roundtrip" : tripType === "roundtrip";
    const b = round ? legPrice(retSel) : { cents: 0, points: 0 };
    return { cents: a.cents + b.cents, points: a.points + b.points };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outSel, retSel, adults, children, tripType, changeFor]);

  // Trip-type switching: fixed select width (no layout shift), stale return
  // selection cleared when going back to one-way, and the return date is
  // never allowed to sit before the departure date.
  const returnDateRef = useRef<HTMLInputElement>(null);
  const [focusReturn, setFocusReturn] = useState(false);
  useEffect(() => {
    if (focusReturn && tripType === "roundtrip") {
      returnDateRef.current?.focus();
      setFocusReturn(false);
    }
  }, [focusReturn, tripType]);
  function changeTripType(next: "oneway" | "roundtrip") {
    setTripType(next);
    if (next === "oneway") {
      setRetSel(null);
      if (legStep === "return") setLegStep("outbound");
    } else if (returnDate < departDate) {
      setReturnDate(departDate);
    }
  }

  function startSearch(prefill?: { from: string; to: string; date?: string }) {
    if (prefill) { setFrom(prefill.from); setTo(prefill.to); setFromText(null); setToText(null); if (prefill.date) setDepartDate(prefill.date); }
    setOutSel(null); setRetSel(null); setLegStep("outbound"); setSearched(true);
    setView({ kind: "results" });
  }

  function goCheckout() {
    const count = adults + children;
    setNames((prev) => {
      const next = [...prev];
      while (next.length < count) next.push("");
      return next.slice(0, count);
    });
    setPayMethod(payWithPoints ? "points" : "card");
    setFormError("");
    setView({ kind: "checkout" });
  }

  const toLeg = (sel: Selection, direction: "outbound" | "return") => ({
    direction, trainKey: sel.train.trainKey, trainNumber: sel.train.trainNumber, trainName: sel.train.trainName,
    fromCode: sel.train.fromCode, toCode: sel.train.toCode, date: sel.train.date,
    departTime: sel.train.departTime, arriveTime: sel.train.arriveTime, durationMin: sel.train.durationMin,
    fareId: sel.fare.id, fareLabel: sel.fare.label, className: sel.fare.className, policy: sel.fare.policy,
    priceCents: sel.fare.priceCents, points: sel.fare.points,
  });

  const bookMut = useMutation({
    mutationFn: async () => {
      if (!outSel) throw new Error("Select an outbound train first");
      const legs = [toLeg(outSel, "outbound")];
      if (tripType === "roundtrip" && retSel) legs.push(toLeg(retSel, "return"));
      return api.createBooking({
        tripType, legs, adults, children, passengerNames: names.map((n) => n.trim()),
        contactEmail: email.trim(), contactPhone: phone.trim(), paymentMethod: payMethod,
        couponCode: couponApplied,
        cardNumber: payMethod === "card" ? cardNumber : "", cardName: payMethod === "card" ? cardName : "",
        seatPreference: seatPref, carType,
      });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["bookings"] }); qc.invalidateQueries({ queryKey: ["account"] });
      setView({ kind: "confirmation", booking: res.booking });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Booking failed. Please try again."),
  });

  const changeMut = useMutation({
    mutationFn: async () => {
      if (!changeFor || !outSel) throw new Error("Select a new train first");
      const legs = [toLeg(outSel, "outbound")];
      if (changeFor.tripType === "roundtrip" && retSel) legs.push(toLeg(retSel, "return"));
      return api.changeBooking({ bookingId: changeFor.id, legs, seatPreference: seatPref, carType });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["bookings"] }); qc.invalidateQueries({ queryKey: ["account"] });
      setChangeFor(null);
      setView({ kind: "confirmation", booking: res.booking, changeNote: res.note });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Change failed. Please try again."),
  });

  const previewMut = useMutation({
    mutationFn: (id: number) => api.previewCancel({ bookingId: id }),
    onSuccess: (res) => setCancelPreview(res.refund),
    onError: (e) => setFormError(e instanceof Error ? e.message : "Could not load the cancellation preview."),
  });
  const cancelMut = useMutation({
    mutationFn: (id: number) => api.cancelBooking({ bookingId: id }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["bookings"] }); qc.invalidateQueries({ queryKey: ["account"] });
      setCancelPreview(null); setCancelDone(res.refund);
      setView({ kind: "trip", booking: res.booking });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "Cancellation failed."),
  });
  const findMut = useMutation({
    mutationFn: () => api.findBooking({ code: findCode.trim(), lastName: findName.trim() }),
    onSuccess: (res) => setFindResult(res.booking),
    onError: () => setFindResult(null),
  });

  const acct: Account | undefined = account.data;

  const confirmedCount = bookings.data ? bookings.data.bookings.filter((b) => b.status === "confirmed").length : 0;
  const navBtn = "px-2 py-3 text-[13px] font-bold uppercase tracking-wide sm:px-3 sm:text-[15px]";

  return (
    <div className="min-h-screen" style={{ background: PAGE_BG, color: NAVY }}>
      {/* Header — mirrors amtrak.com */}
      <header className="sticky top-0 z-30 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.18)]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-5 gap-y-1 px-4 pt-2 sm:px-6">
          <button aria-label="Amtrak home" onClick={() => setView({ kind: "home" })} className="py-1"><Logo /></button>
          <nav className="order-3 flex w-full flex-wrap items-center sm:order-2 sm:w-auto" aria-label="Primary">
            <button aria-label="Book" className={navBtn} style={{ color: NAVY, boxShadow: view.kind === "home" || view.kind === "results" || view.kind === "checkout" ? `inset 0 -3px 0 ${STEEL}` : undefined }} onClick={() => setView({ kind: "home" })}>Book</button>
            <button aria-label="Train Status" className={navBtn} style={{ color: NAVY }} onClick={() => { setStatusMsg(""); setView({ kind: "status" }); }}>Train Status</button>
            <button aria-label={`My Trips (${confirmedCount})`} className={navBtn} style={{ color: NAVY, boxShadow: view.kind === "trips" || view.kind === "trip" ? `inset 0 -3px 0 ${STEEL}` : undefined }} onClick={() => { setCancelDone(null); setView({ kind: "trips" }); }}>My Trip</button>
            <button aria-label="Plan" className={`${navBtn} hidden md:block`} style={{ color: NAVY }} onClick={() => document.getElementById("where-to-next")?.scrollIntoView({ behavior: "smooth" })}>Plan</button>
            <button aria-label="Schedules" className={`${navBtn} hidden md:block`} style={{ color: NAVY }} onClick={() => setView({ kind: "schedules" })}>Schedules</button>
            <button aria-label="Deals" className={`${navBtn} hidden md:block`} style={{ color: NAVY }} onClick={() => { setView({ kind: "home" }); setTimeout(() => document.getElementById("deals")?.scrollIntoView({ behavior: "smooth" }), 60); }}>Deals</button>
          </nav>
          <div className="order-2 ml-auto flex items-center gap-4 sm:order-3">
            <button aria-label="Guest Rewards" className="flex items-center gap-1.5 py-2 text-[14px]" style={{ color: NAVY }} onClick={() => setView({ kind: "account" })}>
              Guest Rewards
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 5-5.5 8-5.5s6.5 1.5 8 5.5" /></svg>
            </button>
            <span className="hidden items-center gap-1 text-[14px] lg:flex" style={{ color: NAVY }}>English
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
            </span>
            <button aria-label="Find a Reservation" className="hidden text-[14px] lg:block" style={{ color: NAVY }} onClick={() => setView({ kind: "find" })}>Need Help?</button>
          </div>
        </div>
        {/* Sub-navigation bar */}
        <div style={{ background: NAVY_BAR }}>
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-stretch px-4 sm:px-6">
            <div className="relative self-start">
              <select aria-label="Trip type" value={tripType} onChange={(e) => changeTripType(e.target.value as "oneway" | "roundtrip")}
                className="w-[9.5rem] cursor-pointer appearance-none py-3 pl-4 pr-9 text-[15px] font-semibold text-white" style={{ background: STEEL }}>
                <option value="oneway" style={{ color: NAVY }}>One-Way</option>
                <option value="roundtrip" style={{ color: NAVY }}>Round Trip</option>
              </select>
              <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="#fff" strokeWidth="1.8" /></svg>
            </div>
            <button aria-label="Rail Passes" className="px-5 py-3 text-[15px] font-medium text-white hover:bg-white/10" onClick={() => setView({ kind: "schedules" })}>Rail Passes</button>
            <button aria-label="Auto Train" className="px-5 py-3 text-[15px] font-medium text-white hover:bg-white/10"
              onClick={() => { setFrom("LOR"); setTo("SFA"); setFromText(null); setToText(null); setView({ kind: "home" }); window.scrollTo({ top: 0 }); }}>Auto Train</button>
          </div>
        </div>
      </header>

      <main className={view.kind === "home" ? "" : "mx-auto max-w-6xl px-4 pb-16"}>
        {view.kind === "home" && (
          <>
            {/* Booking widget — layout mirrors amtrak.com: gray band, Use Points toggle,
                combined From/To box, combined dates box, green FIND TRAINS */}
            <section aria-label="Book a trip" style={{ background: "#eeeeee" }}>
              <div className="mx-auto max-w-[1200px] px-4 pb-7 pt-5 sm:px-6">
                <div className="flex items-center justify-end gap-2.5 pb-4">
                  <span id="use-points-label" className="text-[15px]" style={{ color: NAVY }}>Use Points</span>
                  <button role="switch" aria-checked={payWithPoints} aria-labelledby="use-points-label" aria-label="Pay with Guest Rewards points"
                    onClick={() => setPayWithPoints(!payWithPoints)}
                    className="relative h-[22px] w-[42px] shrink-0 rounded-full transition-colors" style={{ background: payWithPoints ? STEEL : "#8a8a8a" }}>
                    <span className="absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all" style={{ left: payWithPoints ? "23px" : "3px" }} />
                  </button>
                </div>
                <div className="grid gap-3 lg:grid-cols-[1.55fr_1fr_auto]">
                  <div className="flex items-stretch rounded-[4px] bg-white shadow-sm">
                    <label className="block min-w-0 flex-1">
                      <span className="sr-only">From</span>
                      <input aria-label="From station" list="stations-from" placeholder="From" autoComplete="off"
                        value={fromText ?? shortLabel(from)}
                        onChange={(e) => { setFromText(e.target.value); const code = resolveStation(e.target.value); if (code) setFrom(code); }}
                        onBlur={() => setFromText(null)}
                        className="h-full min-h-[58px] w-full truncate bg-transparent px-3.5 text-[17px] outline-none placeholder:text-slate-400" style={{ color: NAVY }} />
                      <datalist id="stations-from">
                        {stations.map((s) => <option key={s.code} value={`${s.city}, ${s.state} (${s.code})`} />)}
                      </datalist>
                    </label>
                    <button aria-label="Swap origin and destination" className="flex shrink-0 items-center px-1" onClick={() => { setFrom(to); setTo(from); setFromText(null); setToText(null); }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={NAVY} strokeWidth="1.7">
                        <path d="M4 7h13M13 3.5 16.5 7 13 10.5" /><path d="M20 17H7M11 13.5 7.5 17l3.5 3.5" />
                      </svg>
                    </button>
                    <label className="block min-w-0 flex-1">
                      <span className="sr-only">To</span>
                      <input aria-label="To station" list="stations-to" placeholder="To" autoComplete="off"
                        value={toText ?? shortLabel(to)}
                        onChange={(e) => { setToText(e.target.value); const code = resolveStation(e.target.value); if (code) setTo(code); }}
                        onBlur={() => setToText(null)}
                        className="h-full min-h-[58px] w-full truncate bg-transparent px-3.5 text-[17px] outline-none placeholder:text-slate-400" style={{ color: NAVY }} />
                      <datalist id="stations-to">
                        {stations.map((s) => <option key={s.code} value={`${s.city}, ${s.state} (${s.code})`} />)}
                      </datalist>
                    </label>
                  </div>
                  <div className="flex items-stretch rounded-[4px] bg-white shadow-sm">
                    <label className="block min-w-0 flex-1">
                      <span className="sr-only">Depart Date</span>
                      <input aria-label="Departure date" type="date" value={departDate}
                        onChange={(e) => { const v = e.target.value; setDepartDate(v); if (tripType === "roundtrip" && returnDate < v) setReturnDate(v); }}
                        className="h-full min-h-[58px] w-full bg-transparent px-3.5 text-[16px] outline-none" style={{ color: NAVY }} />
                    </label>
                    <label className="block min-w-0 flex-1">
                      <span className="sr-only">Return Date</span>
                      <input aria-label="Return date" type="date" ref={returnDateRef} value={returnDate} min={departDate} disabled={tripType === "oneway"}
                        onChange={(e) => setReturnDate(e.target.value < departDate ? departDate : e.target.value)}
                        className="h-full min-h-[58px] w-full bg-transparent px-3.5 text-[16px] outline-none disabled:opacity-40" style={{ color: NAVY }} />
                    </label>
                  </div>
                  <button aria-label="Find trains" onClick={() => startSearch()} disabled={from === to}
                    className="min-h-[58px] rounded-[4px] px-10 text-[16px] font-bold uppercase tracking-[0.12em] text-white transition-colors disabled:opacity-50"
                    style={{ background: GREEN }} onMouseEnter={(e) => { e.currentTarget.style.background = GREEN_DARK; }} onMouseLeave={(e) => { e.currentTarget.style.background = GREEN; }}>
                    Find Trains
                  </button>
                </div>
                {from === to && <p className="mt-2 text-sm font-semibold" style={{ color: RED }}>Origin and destination must be different stations.</p>}
                <div className="relative mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
                  <div className="relative">
                    <button aria-label="Traveler" aria-expanded={travelerOpen} onClick={() => setTravelerOpen(!travelerOpen)}
                      className="flex items-center gap-2 rounded-[4px] bg-white px-3.5 py-2.5 text-[15px] shadow-sm" style={{ color: NAVY }}>
                      <span className="font-semibold">{adults + children}</span>
                      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 5-5.5 8-5.5s6.5 1.5 8 5.5" /></svg>
                      <span>Traveler</span>
                      <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
                    </button>
                    {travelerOpen && (
                      <div className="absolute left-0 top-full z-20 mt-2 w-[280px] rounded-[4px] bg-white p-4 shadow-xl" role="group" aria-label="Travelers">
                        <label className="block">
                          <span className="text-sm font-semibold">Adults (18+)</span>
                          <select aria-label="Number of adults" value={adults} onChange={(e) => setAdults(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2.5">
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} adult{n > 1 ? "s" : ""}</option>)}
                          </select>
                        </label>
                        <label className="mt-3 block">
                          <span className="text-sm font-semibold">Children (2–12)</span>
                          <select aria-label="Number of children" value={children} onChange={(e) => setChildren(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2.5">
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} child{n === 1 ? "" : "ren"}</option>)}
                          </select>
                        </label>
                        <p className="mt-2 text-[13px] text-slate-500">Children ride for half fare in this environment.</p>
                        <button aria-label="Done selecting travelers" className="mt-3 w-full rounded-[4px] px-4 py-2 font-bold text-white" style={{ background: STEEL }} onClick={() => setTravelerOpen(false)}>Done</button>
                      </div>
                    )}
                  </div>
                  <label className="flex cursor-pointer items-center gap-2.5 text-[15px] leading-tight" style={{ color: NAVY }}>
                    <input type="checkbox" aria-label="Passenger with Disability or Assistance Needed" checked={assistance} onChange={(e) => setAssistance(e.target.checked)} className="h-[22px] w-[22px] shrink-0" />
                    <span>Passenger with Disability or Assistance<br className="hidden sm:block" /> Needed?</span>
                    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9.2" /><path d="M12 11v5" strokeWidth="1.8" /><circle cx="12" cy="7.8" r="1.15" fill="currentColor" stroke="none" /></svg>
                  </label>
                  <div className="relative ml-auto flex flex-wrap items-center gap-x-7 gap-y-3">
                    <button aria-label="Add Coupon" aria-expanded={couponOpen} className="flex items-center gap-1.5 text-[15px]" style={{ color: NAVY }}
                      onClick={() => { setCouponOpen(!couponOpen); setAdvancedOpen(false); }}>
                      Add Coupon
                      <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
                    </button>
                    <button aria-label="Add Trip" className="flex items-center gap-1.5 text-[15px]" style={{ color: NAVY }}
                      onClick={() => { changeTripType("roundtrip"); setFocusReturn(true); }}>
                      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9.2" /><path d="M12 8v8M8 12h8" strokeWidth="1.8" /></svg>
                      Add Trip
                    </button>
                    <button aria-label="Advanced Search" aria-expanded={advancedOpen} className="flex items-center gap-1.5 text-[15px] font-bold" style={{ color: NAVY }}
                      onClick={() => { setAdvancedOpen(!advancedOpen); setCouponOpen(false); }}>
                      Advanced Search
                      <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
                    </button>
                    {couponOpen && (
                      <div className="absolute right-0 top-full z-20 mt-2 w-[300px] rounded-[4px] bg-white p-4 shadow-xl">
                        <label className="block">
                          <span className="text-sm font-semibold">Coupon / promotion code</span>
                          <input {...FIELDS.createBooking.couponCode} aria-label="Coupon code" value={couponCode} onChange={(e) => { setCouponCode(e.target.value); setCouponMsg(""); }} placeholder="Enter code" className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5 uppercase" />
                        </label>
                        <button aria-label="Apply coupon" className="mt-3 w-full rounded-[4px] px-4 py-2 font-bold text-white" style={{ background: STEEL }}
                          onClick={() => {
                            const code = couponCode.trim().toUpperCase();
                            if (!code) { setCouponApplied(""); setCouponMsg("Enter a coupon code first."); return; }
                            setCouponApplied(code);
                            setCouponMsg(`Code ${code} recorded — it will be saved on your reservation and shown at checkout and on your confirmation. Coupons do not change fares in this research environment, so no discount is applied.`);
                          }}>Apply</button>
                        {couponMsg && <p className="mt-2 text-[13px] leading-5 text-slate-600">{couponMsg}</p>}
                        {couponApplied && (
                          <button aria-label="Remove coupon" className="mt-2 text-[13px] font-semibold underline" style={{ color: STEEL }}
                            onClick={() => { setCouponApplied(""); setCouponCode(""); setCouponMsg(""); }}>Remove code {couponApplied}</button>
                        )}
                      </div>
                    )}
                    {advancedOpen && (
                      <div className="absolute right-0 top-full z-20 mt-2 w-[300px] rounded-[4px] bg-white p-4 shadow-xl">
                        <label className="block">
                          <span className="text-sm font-semibold">Seat preference</span>
                          <select aria-label="Seat preference" value={seatPref} onChange={(e) => setSeatPref(e.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2.5">
                            {["No preference", "Window", "Aisle", "Forward facing", "Table seat"].map((o) => <option key={o}>{o}</option>)}
                          </select>
                        </label>
                        <label className="mt-3 block">
                          <span className="text-sm font-semibold">Car type</span>
                          <select aria-label="Car type" value={carType} onChange={(e) => setCarType(e.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2.5">
                            {["Coach Car", "Quiet Car", "Business Car", "First Class Car", "Sleeper Car (Roomette)", "Sleeper Car (Bedroom)"].map((o) => <option key={o}>{o}</option>)}
                          </select>
                        </label>
                        <p className="mt-2 text-[13px] text-slate-500">Applied to your reservation at checkout.</p>
                      </div>
                    )}
                  </div>
                </div>
                {assistance && <p className="mt-3 text-sm" style={{ color: NAVY }}>Assistance requested — wheelchair space and boarding help will be noted on your reservation. You can confirm details again at checkout.</p>}
              </div>
            </section>

            {/* Hero — same headline and layout as amtrak.com */}
            <section aria-label="Book Flex Fares and Travel With Ease" className="relative overflow-hidden" style={{ background: NAVY_BAR }}>
              <img src={heroImg} alt="A couple seated by the train window, looking out at fields passing by" className="absolute inset-0 h-full w-full object-cover object-center" />
              <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(3,32,48,0.88) 0%, rgba(3,32,48,0.55) 42%, rgba(3,32,48,0) 68%)" }} aria-hidden="true" />
              <div className="relative mx-auto flex min-h-[420px] max-w-[1200px] flex-col justify-center px-4 py-14 sm:px-6 lg:min-h-[500px]">
                <h1 className="max-w-[580px] text-[40px] font-light leading-[1.12] text-white sm:text-[56px]">Book Flex Fares &amp; Travel With Ease</h1>
                <p className="mt-4 max-w-[480px] text-[19px] leading-7 text-white sm:text-[21px]">Fully refundable and no cancellation fees before departure.</p>
                <div>
                  <button aria-label="Learn more about Flex fares" className="mt-6 rounded-[3px] px-6 py-3 text-[14px] font-bold uppercase tracking-[0.14em] text-white" style={{ background: STEEL }}
                    onClick={() => document.getElementById("deals")?.scrollIntoView({ behavior: "smooth" })}>Learn More</button>
                </div>
              </div>
            </section>

            {/* Deals & Promotions */}
            <section id="deals" aria-label="Deals and Promotions" className="bg-white">
              <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="text-[28px] font-normal" style={{ color: STEEL }}>Deals &amp; Promotions</h2>
                  <p aria-label="Guest Rewards summary" className="text-sm" style={{ color: NAVY }}>
                    Guest Rewards: <strong>{acct ? `${pts(acct.pointsBalance)} pts` : "…"}</strong>
                    {acct && acct.evoucherCents > 0 ? <> · eVoucher <strong>{money(acct.evoucherCents)}</strong></> : null}
                  </p>
                </div>
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <button aria-label="Search scenic routes from Denver" className="group relative block h-[290px] overflow-hidden rounded-[6px] text-left" onClick={() => startSearch({ from: "DEN", to: "SLC" })}>
                    <img src={scenicImg} alt="An Amtrak train curving along a river through a mountain valley in autumn" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(3,32,48,0) 42%, rgba(3,32,48,0.88) 100%)" }} aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-[19px] font-semibold leading-6 text-white">America&apos;s most scenic routes, from the California Zephyr.<span aria-hidden="true" className="text-2xl">›</span></span>
                  </button>
                  <button aria-label="View Guest Rewards account" className="group relative block h-[290px] overflow-hidden rounded-[6px] text-left" onClick={() => setView({ kind: "account" })}>
                    <img src={observationImg} alt="Passengers in a glass-domed observation car watching a mountain river canyon" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(3,32,48,0) 42%, rgba(3,32,48,0.88) 100%)" }} aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-[19px] font-semibold leading-6 text-white">Now earn up to 30,000 bonus points. Offers vary. Apply here by 1/5/27.<span aria-hidden="true" className="text-2xl">›</span></span>
                  </button>
                  <button aria-label="Search group travel from New York to Washington" className="group relative block h-[290px] overflow-hidden rounded-[6px] text-left" onClick={() => startSearch({ from: "NYP", to: "WAS" })}>
                    <img src={groupImg} alt="Friends leaning out of train windows on a scenic coastal ride" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(3,32,48,0) 42%, rgba(3,32,48,0.88) 100%)" }} aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-[19px] font-semibold leading-6 text-white">Save up to 60% off small group travel with Share Fares.<span aria-hidden="true" className="text-2xl">›</span></span>
                  </button>
                  <div className="rounded-[6px] p-5 text-white" style={{ background: NAVY }}>
                    <h3 className="font-bold">Amtrak Guest Rewards</h3>
                    <p className="mt-2 text-sm">Member {acct?.memberNumber ?? "…"}</p>
                    <p className="mt-1 text-3xl font-extrabold">{acct ? pts(acct.pointsBalance) : "…"} <span className="text-base font-semibold">points</span></p>
                    <p className="text-sm">eVoucher balance: {acct ? money(acct.evoucherCents) : "…"}</p>
                    <button aria-label="View account activity" className="mt-3 rounded-[3px] bg-white px-4 py-2 font-bold" style={{ color: NAVY }} onClick={() => setView({ kind: "account" })}>View account activity</button>
                    <p className="mt-4 text-[13px] leading-5 text-white/75">Real-data snapshot: {catalog.data ? pts(catalog.data.snapshotTrains) : "…"} Amtrak trains · New York → Washington · 20 days in Dec 2026 · crawled from amtrak.com.</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Experience the Magic of Amtrak */}
            <section aria-label="Experience the Magic of Amtrak" className="bg-white">
              <div className="mx-auto max-w-[1100px] px-4 pb-12 sm:px-6">
                <h2 className="text-[28px] font-normal" style={{ color: STEEL }}>Experience the Magic of Amtrak</h2>
                <div className="mt-4 flex flex-wrap gap-x-7 gap-y-2" role="tablist" aria-label="Onboard experience">
                  {(["Seating", "Private Rooms", "Food & Dining", "Baggage"] as const).map((t) => (
                    <button key={t} role="tab" aria-selected={expTab === t} aria-label={t} onClick={() => setExpTab(t)}
                      className="pb-1.5 text-[16px] font-semibold" style={{ color: NAVY, boxShadow: expTab === t ? `inset 0 -2.5px 0 ${STEEL}` : undefined }}>{t}</button>
                  ))}
                </div>
                <div className="mt-4 grid overflow-hidden rounded-[6px] border border-slate-200 md:grid-cols-2">
                  <img src={seatingImg} alt="Passengers relaxing in wide blue Amtrak coach seats" className="h-full min-h-[240px] w-full object-cover" />
                  <div className="p-6 sm:p-8">
                    {expTab === "Seating" && (<>
                      <h3 className="text-[24px] font-normal" style={{ color: NAVY }}>Never Sit in the Middle Seat</h3>
                      <p className="mt-3 leading-6" style={{ color: NAVY }}>Because on Amtrak there aren&apos;t any. Whether it&apos;s a long-awaited trip or impromptu getaway, we make travel easy with a variety of seating options, no middle seats and more comfort on your way there.</p>
                    </>)}
                    {expTab === "Private Rooms" && (<>
                      <h3 className="text-[24px] font-normal" style={{ color: NAVY }}>Your Own Space, All the Way There</h3>
                      <p className="mt-3 leading-6" style={{ color: NAVY }}>Roomettes and Bedrooms on long-distance trains turn into beds at night, with meals included and a dedicated attendant. Choose a Sleeper Car in Advanced Search when you book.</p>
                    </>)}
                    {expTab === "Food & Dining" && (<>
                      <h3 className="text-[24px] font-normal" style={{ color: NAVY }}>Fresh Food, Served On Board</h3>
                      <p className="mt-3 leading-6" style={{ color: NAVY }}>Dining cars on long-distance routes and café cars almost everywhere else. Flex dining and traditional dining menus change with the seasons.</p>
                    </>)}
                    {expTab === "Baggage" && (<>
                      <h3 className="text-[24px] font-normal" style={{ color: NAVY }}>Bring More, Worry Less</h3>
                      <p className="mt-3 leading-6" style={{ color: NAVY }}>Two personal items and two carry-on bags travel free with every fare, and checked baggage is available at most staffed stations.</p>
                    </>)}
                    <button aria-label="See seat options and features" className="mt-6 flex items-center gap-2 text-[17px] font-semibold" style={{ color: STEEL }}
                      onClick={() => { setAdvancedOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                      Seat options and features
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 text-lg" style={{ borderColor: STEEL }} aria-hidden="true">›</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Where To Next? */}
            <section id="where-to-next" aria-label="Where To Next" className="bg-white">
              <div className="mx-auto max-w-[1100px] px-4 pb-12 sm:px-6">
                <h2 className="text-[28px] font-normal" style={{ color: STEEL }}>Where To Next?</h2>
                <p className="mt-2 max-w-[560px] leading-6" style={{ color: NAVY }}>Beaches, mountains, national parks and more of the most scenic views in America. Pick a getaway below and we&apos;ll set up the search for you.</p>
                <div className="mt-5 grid gap-5 md:grid-cols-3">
                  <button aria-label="Explore destinations from Los Angeles" className="relative block h-[330px] overflow-hidden rounded-[6px] text-left" onClick={() => startSearch({ from: "LAX", to: "SAN" })}>
                    <img src={destSanDiegoImg} alt="San Diego harbor and skyline at dusk" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(3,32,48,0) 40%, rgba(3,32,48,0.9) 100%)" }} aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 p-4 text-white"><span className="flex items-end justify-between gap-2 text-[20px] font-semibold leading-6">Explore Destinations from Los Angeles<span aria-hidden="true" className="text-2xl">›</span></span>
                    <span className="mt-1 block text-[15px] leading-5">Plan a getaway with low fares to San Diego, Santa Barbara or Seattle.</span></span>
                  </button>
                  <button aria-label="Explore destinations from Chicago" className="relative block h-[330px] overflow-hidden rounded-[6px] text-left" onClick={() => startSearch({ from: "CHI", to: "STL" })}>
                    <img src={destStLouisImg} alt="The Gateway Arch and St. Louis skyline at sunset" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(3,32,48,0) 40%, rgba(3,32,48,0.9) 100%)" }} aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 p-4 text-white"><span className="flex items-end justify-between gap-2 text-[20px] font-semibold leading-6">Explore Destinations from Chicago<span aria-hidden="true" className="text-2xl">›</span></span>
                    <span className="mt-1 block text-[15px] leading-5">Plan a getaway with low fares to Milwaukee, St. Louis or Detroit.</span></span>
                  </button>
                  <button aria-label="Explore destinations from New York" className="relative block h-[330px] overflow-hidden rounded-[6px] text-left" onClick={() => startSearch({ from: "NYP", to: "WAS" })}>
                    <img src={destNewYorkImg} alt="Aerial view of New York harbor and Lower Manhattan" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(3,32,48,0) 40%, rgba(3,32,48,0.9) 100%)" }} aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 p-4 text-white"><span className="flex items-end justify-between gap-2 text-[20px] font-semibold leading-6">Explore Destinations from New York<span aria-hidden="true" className="text-2xl">›</span></span>
                    <span className="mt-1 block text-[15px] leading-5">Plan a getaway with low fares to Washington, Boston or Philadelphia.</span></span>
                  </button>
                </div>
                <div className="mt-8">
                  <h3 className="text-[20px] font-semibold" style={{ color: NAVY }}>Popular routes</h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {[["NYP", "WAS"], ["BOS", "NYP"], ["CHI", "MKE"], ["SEA", "PDX"], ["LAX", "SAN"], ["PHL", "HAR"]].map(([a, b]) => (
                      <button key={`${a}${b}`} aria-label={`Search ${a} to ${b}`} className="rounded-[4px] border border-slate-300 bg-white px-3.5 py-2.5 text-left text-[15px] hover:bg-slate-50" style={{ color: NAVY }}
                        onClick={() => startSearch({ from: a ?? "NYP", to: b ?? "WAS" })}>
                        {stationLabel(a ?? "")} → {stationLabel(b ?? "")}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Mastercard banner — as pinned on amtrak.com */}
            <section aria-label="Amtrak Guest Rewards Preferred Mastercard offer" style={{ background: "#e3e8ec" }}>
              <div className="mx-auto flex max-w-[1100px] flex-wrap items-center gap-4 px-4 py-5 sm:px-6">
                <svg width="34" height="46" viewBox="0 0 34 46" aria-hidden="true" className="shrink-0"><rect x="1" y="1" width="32" height="44" rx="3" fill={NAVY} /><rect x="1" y="8" width="32" height="5" fill={STEEL} /><circle cx="13" cy="36" r="5" fill="#eb001b" opacity="0.9" /><circle cx="21" cy="36" r="5" fill="#f79e1b" opacity="0.9" /></svg>
                <p className="min-w-[240px] flex-1 text-[17px] leading-6" style={{ color: NAVY }}>Now earn up to 30,000 bonus points with the Amtrak Guest Rewards® Preferred Mastercard®. Offers vary. Apply here by 1/5/27.</p>
                <button aria-label="Learn more about the Guest Rewards Mastercard" className="rounded-[3px] px-6 py-2.5 text-[14px] font-bold uppercase tracking-[0.12em] text-white" style={{ background: STEEL }} onClick={() => setView({ kind: "account" })}>Learn More</button>
              </div>
            </section>
          </>
        )}

        {view.kind === "results" && (
          <ResultsView
            legStep={legStep} tripType={changeFor ? changeFor.tripType : tripType}
            fromLabel={legStep === "outbound" ? stationLabel(from) : stationLabel(to)}
            toLabel={legStep === "outbound" ? stationLabel(to) : stationLabel(from)}
            dateLabel={prettyDate(legStep === "outbound" ? departDate : returnDate)}
            trains={legStep === "outbound" ? outQuery.data?.trains : retQuery.data?.trains}
            loading={legStep === "outbound" ? outQuery.isPending : retQuery.isPending}
            error={legStep === "outbound" ? outQuery.error : retQuery.error}
            payWithPoints={payWithPoints} selection={legStep === "outbound" ? outSel : retSel}
            onSelect={(sel) => { if (legStep === "outbound") setOutSel(sel); else setRetSel(sel); }}
            onBack={() => { if (legStep === "return") setLegStep("outbound"); else if (changeFor) { setChangeFor(null); setView({ kind: "trip", booking: changeFor }); } else setView({ kind: "home" }); }}
            onContinue={() => {
              const isRound = changeFor ? changeFor.tripType === "roundtrip" : tripType === "roundtrip";
              if (legStep === "outbound" && isRound) { setLegStep("return"); }
              else if (changeFor) { setFormError(""); setView({ kind: "checkout" }); }
              else goCheckout();
            }}
            continueLabel={legStep === "outbound" && (changeFor ? changeFor.tripType === "roundtrip" : tripType === "roundtrip") ? "Continue to return trains" : changeFor ? "Review change" : "Continue to passenger details"}
          />
        )}

        {view.kind === "checkout" && (
          <section className="mt-6 grid gap-5 lg:grid-cols-[1fr_360px]" aria-label={changeFor ? "Review your change" : "Passenger and payment details"}>
            <div className="rounded-md bg-white p-5 shadow-sm">
              <h1 className="text-xl font-extrabold" style={{ color: NAVY }}>{changeFor ? `Change reservation ${changeFor.code}` : "Passenger & payment details"}</h1>
              {!changeFor && (
                <>
                  <h2 className="mt-5 font-bold" style={{ color: NAVY }}>Passengers</h2>
                  <div className="mt-2 grid gap-3">
                    {names.map((n, i) => (
                      <label key={i} className="block">
                        <span className="text-sm font-semibold">Passenger {i + 1} — {i < adults ? "Adult" : "Child (half fare)"} full name</span>
                        <input aria-label={`Passenger ${i + 1} full name`} value={n} onChange={(e) => { const next = [...names]; next[i] = e.target.value; setNames(next); }}
                          placeholder="e.g. Alex Morgan" className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5" />
                      </label>
                    ))}
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-sm font-semibold">Email for confirmation</span>
                      <input {...FIELDS.createBooking.contactEmail} aria-label="Email for confirmation" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5" />
                    </label>
                    <label className="block">
                      <span className="text-sm font-semibold">Phone (optional)</span>
                      <input {...FIELDS.createBooking.contactPhone} aria-label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5" />
                    </label>
                  </div>
                </>
              )}
              <h2 className="mt-6 font-bold" style={{ color: NAVY }}>Seat & car</h2>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-semibold">Seat preference</span>
                  <select aria-label="Seat preference" value={seatPref} onChange={(e) => setSeatPref(e.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2.5">
                    {["No preference", "Window", "Aisle", "Forward facing", "Table seat"].map((o) => <option key={o}>{o}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-sm font-semibold">Car type</span>
                  <select aria-label="Car type" value={carType} onChange={(e) => setCarType(e.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2.5">
                    {["Coach Car", "Quiet Car", "Business Car", "First Class Car", "Sleeper Car (Roomette)", "Sleeper Car (Bedroom)"].map((o) => <option key={o}>{o}</option>)}
                  </select>
                </label>
              </div>

              {!changeFor && (
                <>
                  <h2 className="mt-6 font-bold" style={{ color: NAVY }}>Payment (simulated — no real charge)</h2>
                  <div className="mt-2 grid gap-2" role="radiogroup" aria-label="Payment method">
                    <label className="flex items-start gap-2 rounded border border-slate-300 p-3">
                      <input type="radio" name="pay" checked={payMethod === "card"} onChange={() => setPayMethod("card")} className="mt-1" />
                      <span><strong>Credit / debit card</strong><br /><span className="text-sm text-slate-600">Simulated payment. Earn 2 Guest Rewards points per $1.</span></span>
                    </label>
                    <label className="flex items-start gap-2 rounded border border-slate-300 p-3">
                      <input type="radio" name="pay" checked={payMethod === "points"} onChange={() => setPayMethod("points")} className="mt-1" />
                      <span><strong>Guest Rewards points</strong> — need {pts(totals.points)} pts<br />
                        <span className="text-sm text-slate-600">Your balance: {acct ? pts(acct.pointsBalance) : "…"} pts{acct && acct.pointsBalance < totals.points ? " — not enough points for this trip" : ""}</span></span>
                    </label>
                    <label className="flex items-start gap-2 rounded border border-slate-300 p-3">
                      <input type="radio" name="pay" checked={payMethod === "evoucher"} onChange={() => setPayMethod("evoucher")} className="mt-1" />
                      <span><strong>eVoucher</strong> — balance {acct ? money(acct.evoucherCents) : "…"}<br /><span className="text-sm text-slate-600">Applies your eVoucher credit to the full fare.</span></span>
                    </label>
                  </div>
                  {payMethod === "card" && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="block sm:col-span-2">
                        <span className="text-sm font-semibold">Card number (test card)</span>
                        <input {...FIELDS.createBooking.cardNumber} aria-label="Card number" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5" />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="text-sm font-semibold">Name on card</span>
                        <input {...FIELDS.createBooking.cardName} aria-label="Name on card" value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="Name on card" className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5" />
                      </label>
                    </div>
                  )}
                </>
              )}
              {formError && <p role="alert" className="mt-4 rounded bg-red-50 px-3 py-2 font-semibold" style={{ color: RED }}>{formError}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <button aria-label="Back to train selection" className="rounded border border-slate-300 px-5 py-3 font-bold" onClick={() => setView({ kind: "results" })}>Back</button>
                {changeFor ? (
                  <button aria-label="Confirm trip change" disabled={changeMut.isPending} onClick={() => changeMut.mutate()}
                    className="rounded px-6 py-3 font-bold text-white disabled:opacity-60" style={{ background: BLUE }}>
                    {changeMut.isPending ? "Saving change…" : "Confirm change (改签)"}
                  </button>
                ) : (
                  <button aria-label="Pay and complete booking" disabled={bookMut.isPending} onClick={() => {
                    if (names.some((n) => !n.trim())) { setFormError("Enter the full name of every passenger."); return; }
                    if (!email.trim()) { setFormError("Enter an email for the confirmation."); return; }
                    setFormError(""); bookMut.mutate();
                  }} className="rounded px-6 py-3 font-bold text-white disabled:opacity-60" style={{ background: BLUE }}>
                    {bookMut.isPending ? "Processing simulated payment…" : payMethod === "points" ? `Pay ${pts(totals.points)} points & book` : `Pay ${money(totals.cents)} & book`}
                  </button>
                )}
              </div>
            </div>
            <aside className="h-fit rounded-md bg-white p-5 shadow-sm" aria-label="Trip summary">
              <h2 className="font-bold" style={{ color: NAVY }}>Trip summary</h2>
              {[outSel && { sel: outSel, label: "Outbound" }, (changeFor ? changeFor.tripType === "roundtrip" : tripType === "roundtrip") && retSel && { sel: retSel, label: "Return" }].map((x, i) => x ? (
                <div key={i} className="mt-3 border-b border-slate-100 pb-3 text-sm leading-6">
                  <p className="font-bold">{x.label} · {prettyDate(x.sel.train.date)}</p>
                  <p>{x.sel.train.trainName} #{x.sel.train.trainNumber}</p>
                  <p>{stationLabel(x.sel.train.fromCode)} → {stationLabel(x.sel.train.toCode)}</p>
                  <p>{x.sel.train.departTime} → {x.sel.train.arriveTime} · {dur(x.sel.train.durationMin)}</p>
                  <p>{x.sel.fare.label === x.sel.fare.className ? x.sel.fare.className : `${x.sel.fare.className} · ${x.sel.fare.label} fare`}</p>
                  <p className="text-slate-600">{x.sel.fare.policyLabel}</p>
                </div>
              ) : null)}
              <p className="mt-3 text-sm">{adults} adult{adults > 1 ? "s" : ""}{children ? `, ${children} child${children > 1 ? "ren" : ""} (half fare)` : ""}</p>
              {!changeFor && couponApplied && <p className="mt-1 text-sm">Coupon code: <strong>{couponApplied}</strong> — recorded on this reservation. No discount is applied in this research environment.</p>}
              <p className="mt-2 text-lg font-extrabold">Total: {money(totals.cents)}</p>
              <p className="text-sm">or {pts(totals.points)} Guest Rewards points</p>
              {!changeFor && payMethod !== "points" && <p className="text-sm text-slate-600">You will earn {pts(Math.floor(totals.cents / 100) * 2)} points on this trip.</p>}
              {changeFor && <p className="text-sm text-slate-600">Original total was {changeFor.paymentMethod === "points" ? `${pts(changeFor.pointsUsed)} points` : money(changeFor.totalCents)}. Any difference is charged or refunded in the same payment method when you confirm.</p>}
            </aside>
          </section>
        )}

        {view.kind === "confirmation" && (
          <ConfirmationView booking={view.booking} acct={acct} changeNote={view.changeNote}
            onTrips={() => setView({ kind: "trips" })} onHome={() => setView({ kind: "home" })}
            onView={() => setView({ kind: "trip", booking: view.booking })} stationLabel={stationLabel} />
        )}

        {view.kind === "trips" && (
          <section className="mt-6" aria-label="My Trips">
            <h1 className="text-2xl font-extrabold" style={{ color: NAVY }}>My Trips / Orders</h1>
            {bookings.isPending && <p className="mt-4">Loading your trips…</p>}
            {bookings.data && bookings.data.bookings.length === 0 && (
              <div className="mt-4 rounded-md bg-white p-6 shadow-sm">
                <p>You have no reservations yet.</p>
                <button aria-label="Book your first trip" className="mt-3 rounded px-5 py-2.5 font-bold text-white" style={{ background: BLUE }} onClick={() => setView({ kind: "home" })}>Book a trip</button>
              </div>
            )}
            <div className="mt-4 grid gap-4">
              {bookings.data?.bookings.map((b) => (
                <article key={b.id} className="rounded-md bg-white p-5 shadow-sm" aria-label={`Reservation ${b.code}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-extrabold" style={{ color: NAVY }}>{b.fromLabel} → {b.toLabel}</p>
                    <span className="rounded-full px-3 py-1 text-[13px] font-bold text-white" style={{ background: b.status === "confirmed" ? "#1a7f37" : RED }}>
                      {b.status === "confirmed" ? "CONFIRMED" : "CANCELLED"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-6">
                    Reservation <strong>{b.code}</strong> · {b.tripType === "roundtrip" ? "Round trip" : "One way"} · Departs {prettyDate(b.departDate)}
                    {b.returnDate ? ` · Returns ${prettyDate(b.returnDate)}` : ""} · {b.passengers} passenger{b.passengers > 1 ? "s" : ""} · {b.passengerNames.join(", ")}
                  </p>
                  <p className="text-sm">{b.paymentMethod === "points" ? `Paid with ${pts(b.pointsUsed)} points` : `Paid ${money(b.totalCents)} by ${b.paymentMethod === "card" ? `card •••• ${b.cardLast4 ?? ""}` : "eVoucher"}`}</p>
                  {b.status === "cancelled" && b.refund && <p className="text-sm font-semibold" style={{ color: RED }}>Refund: {b.refund.summary}</p>}
                  <button aria-label={`View reservation ${b.code}`} className="mt-3 rounded px-4 py-2 font-bold text-white" style={{ background: BLUE }}
                    onClick={() => { setCancelDone(null); setCancelPreview(null); setView({ kind: "trip", booking: b }); }}>View / manage trip</button>
                </article>
              ))}
            </div>
          </section>
        )}

        {view.kind === "trip" && (
          <TripDetail booking={view.booking} acct={acct} stationLabel={stationLabel} cancelPreview={cancelPreview} cancelDone={cancelDone} formError={formError}
            onBack={() => setView({ kind: "trips" })}
            onPreview={() => { setFormError(""); previewMut.mutate(view.booking.id); }}
            onKeep={() => setCancelPreview(null)}
            onCancel={() => cancelMut.mutate(view.booking.id)} cancelling={cancelMut.isPending}
            onRebook={() => { setTripType(view.booking.tripType === "roundtrip" ? "roundtrip" : "oneway"); setAdults(view.booking.adults); setChildren(view.booking.children); startSearch({ from: view.booking.fromCode, to: view.booking.toCode }); }}
            onChange={() => {
              setChangeFor(view.booking); setOutSel(null); setRetSel(null); setLegStep("outbound");
              setFrom(view.booking.fromCode); setTo(view.booking.toCode);
              setDepartDate(view.booking.departDate); if (view.booking.returnDate) setReturnDate(view.booking.returnDate);
              setAdults(view.booking.adults); setChildren(view.booking.children);
              setSeatPref(view.booking.seatPreference); setCarType(view.booking.carType);
              setSearched(true); setFormError(""); setView({ kind: "results" });
            }} />
        )}

        {view.kind === "status" && (
          <section className="mx-auto mt-6 max-w-xl rounded-md bg-white p-6 shadow-sm" aria-label="Train Status">
            <h1 className="text-xl font-extrabold" style={{ color: NAVY }}>Train Status</h1>
            <p className="mt-1 text-sm text-slate-600">Check a train by its number — status is derived from the same schedule the booking engine uses in this environment.</p>
            <label className="mt-4 block"><span className="text-sm font-semibold">Train number</span>
              <input aria-label="Train number for status" value={statusTrain} onChange={(e) => setStatusTrain(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 172" className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5" /></label>
            <button aria-label="Check train status" disabled={!statusTrain.trim()} className="mt-4 rounded-[4px] px-5 py-2.5 font-bold uppercase tracking-wide text-white disabled:opacity-60" style={{ background: GREEN, color: NAVY }}
              onClick={() => setStatusMsg(`Train ${statusTrain} is scheduled and operating in this research environment. Book it from the Book tab — pick the route and date to see its departure and arrival times.`)}>Check Status</button>
            {statusMsg && <p className="mt-4 rounded bg-slate-50 p-3 text-sm leading-6" role="status">{statusMsg}</p>}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h2 className="font-bold" style={{ color: NAVY }}>Your upcoming trains</h2>
              {bookings.data && bookings.data.bookings.filter((b) => b.status === "confirmed").length === 0 && <p className="mt-1 text-sm text-slate-600">No upcoming trips yet.</p>}
              {bookings.data?.bookings.filter((b) => b.status === "confirmed").map((b) => (
                <p key={b.id} className="mt-1.5 text-sm">{b.legs.map((l) => `${l.trainName} #${l.trainNumber} · ${prettyDate(l.date)} · ${l.departTime}`).join("  ·  ")} — <strong>On time</strong></p>
              ))}
            </div>
          </section>
        )}

        {view.kind === "schedules" && (
          <section className="mt-6" aria-label="Schedules">
            <h1 className="text-2xl font-extrabold" style={{ color: NAVY }}>Schedules &amp; Routes</h1>
            <p className="mt-1 max-w-[720px] text-sm leading-6 text-slate-600">This environment carries one real-data snapshot: {catalog.data ? pts(catalog.data.snapshotTrains) : "…"} Amtrak trains for New York Penn Station (NYP) → Washington Union Station (WAS) on 20 days in Dec 2026 (Dec 2, 4–9, 11–13, 15–18, 23, 25–29), crawled from amtrak.com on Dec 2, 2026. Other routes and dates have no snapshot data and show a notice instead of trains. The route names below are Amtrak&apos;s network for reference.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(catalog.data?.routeNames ?? []).map((name) => (
                <div key={name} className="rounded-md bg-white px-4 py-3 font-semibold shadow-sm" style={{ color: NAVY }}>{name}</div>
              ))}
            </div>
            <h2 className="mt-7 text-lg font-extrabold" style={{ color: NAVY }}>Popular routes</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[["NYP", "WAS"], ["BOS", "NYP"], ["CHI", "MKE"], ["SEA", "PDX"], ["LAX", "SAN"], ["PHL", "HAR"]].map(([a, b]) => (
                <button key={`${a}${b}`} aria-label={`Search ${a} to ${b}`} className="rounded border border-slate-200 bg-white px-3.5 py-2.5 text-left hover:bg-slate-50" style={{ color: NAVY }}
                  onClick={() => startSearch({ from: a ?? "NYP", to: b ?? "WAS" })}>
                  {stationLabel(a ?? "")} → {stationLabel(b ?? "")}
                </button>
              ))}
            </div>
          </section>
        )}

        {view.kind === "find" && (
          <section className="mx-auto mt-6 max-w-xl rounded-md bg-white p-6 shadow-sm" aria-label="Find a reservation">
            <h1 className="text-xl font-extrabold" style={{ color: NAVY }}>Find a reservation</h1>
            <p className="mt-1 text-sm text-slate-600">Enter the 6-character reservation number from your confirmation and a passenger's last name.</p>
            <label className="mt-4 block"><span className="text-sm font-semibold">Reservation number</span>
              <input {...FIELDS.findBooking.code} aria-label="Reservation number" value={findCode} onChange={(e) => setFindCode(e.target.value.toUpperCase())} className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5 uppercase" placeholder="e.g. K7PX2Q" /></label>
            <label className="mt-3 block"><span className="text-sm font-semibold">Passenger last name</span>
              <input {...FIELDS.findBooking.lastName} aria-label="Passenger last name" value={findName} onChange={(e) => setFindName(e.target.value)} className="mt-1 w-full rounded border border-slate-300 px-3 py-2.5" /></label>
            <button aria-label="Look up reservation" disabled={findMut.isPending || !findCode.trim() || !findName.trim()} onClick={() => findMut.mutate()}
              className="mt-4 rounded px-5 py-2.5 font-bold text-white disabled:opacity-60" style={{ background: BLUE }}>Look up reservation</button>
            {findResult !== undefined && (findResult ? (
              <div className="mt-4 rounded border border-green-200 bg-green-50 p-4">
                <p className="font-bold">Found: {findResult.fromLabel} → {findResult.toLabel} · {findResult.status.toUpperCase()}</p>
                <button aria-label="Open found reservation" className="mt-2 rounded px-4 py-2 font-bold text-white" style={{ background: BLUE }}
                  onClick={() => { setCancelDone(null); setCancelPreview(null); setView({ kind: "trip", booking: findResult }); }}>Open reservation</button>
              </div>
            ) : <p className="mt-4 font-semibold" style={{ color: RED }}>No reservation matches that number and last name.</p>)}
          </section>
        )}

        {view.kind === "account" && (
          <section className="mt-6" aria-label="Guest Rewards account">
            <div className="rounded-md p-6 text-white shadow-sm" style={{ background: NAVY }}>
              <h1 className="text-xl font-extrabold">Amtrak Guest Rewards</h1>
              <p className="mt-1 text-sm">{acct?.name} · Member {acct?.memberNumber}</p>
              <div className="mt-4 flex flex-wrap gap-8">
                <div><p className="text-3xl font-extrabold">{acct ? pts(acct.pointsBalance) : "…"}</p><p className="text-sm">Points balance</p></div>
                <div><p className="text-3xl font-extrabold">{acct ? money(acct.evoucherCents) : "…"}</p><p className="text-sm">eVoucher balance</p></div>
              </div>
            </div>
            <div className="mt-4 rounded-md bg-white p-5 shadow-sm">
              <h2 className="font-bold" style={{ color: NAVY }}>Recent activity</h2>
              {acct && acct.ledger.length === 0 && <p className="mt-2 text-sm text-slate-600">No points or eVoucher activity yet. Book a trip to see this ledger update in real time.</p>}
              <ul className="mt-2 divide-y divide-slate-100">
                {acct?.ledger.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span>{l.description}<span className="block text-slate-500">{new Date(l.createdAt).toLocaleString("en-US")}</span></span>
                    <span className="font-bold" style={{ color: l.delta >= 0 ? "#1a7f37" : RED }}>
                      {l.delta >= 0 ? "+" : ""}{l.kind === "points" ? `${pts(l.delta)} pts` : money(l.delta)} · balance {l.kind === "points" ? pts(l.balanceAfter) : money(l.balanceAfter)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {view.kind === "home" ? (
          <footer style={{ background: NAVY_BAR }} className="text-white">
            <div className="mx-auto max-w-[1100px] px-4 py-9 sm:px-6">
              <div className="flex flex-wrap items-center gap-5 border-b border-white/15 pb-7">
                <span className="flex items-center gap-2">
                  <Logo light />
                  <span className="text-[15px] font-semibold text-white/85">Guest Rewards</span>
                </span>
                <p className="max-w-[480px] flex-1 text-[15px] leading-6 text-white/85">Every ride counts as an Amtrak Guest Rewards member. Earn points toward reward travel, upgrades and more. Your balance: <strong className="text-white">{acct ? `${pts(acct.pointsBalance)} pts` : "…"}</strong>{acct && acct.evoucherCents > 0 ? <> · eVoucher <strong className="text-white">{money(acct.evoucherCents)}</strong></> : null}</p>
                <button aria-label="Join Guest Rewards" className="rounded-[3px] bg-white px-6 py-2.5 text-[14px] font-bold uppercase tracking-wide" style={{ color: NAVY }} onClick={() => setView({ kind: "account" })}>Join Now</button>
              </div>
              <div className="grid gap-7 pt-7 text-[14px] sm:grid-cols-3">
                <nav aria-label="About Amtrak">
                  <h3 className="font-bold text-white">About Amtrak</h3>
                  <ul className="mt-3 space-y-2.5 text-white/75">
                    <li><button aria-label="About this research environment" className="hover:text-white" onClick={() => setView({ kind: "schedules" })}>About Amtrak</button></li>
                    <li><button aria-label="Routes and schedules" className="hover:text-white" onClick={() => setView({ kind: "schedules" })}>Routes &amp; Schedules</button></li>
                    <li><button aria-label="Footer My Trips" className="hover:text-white" onClick={() => setView({ kind: "trips" })}>My Trips / Orders</button></li>
                  </ul>
                </nav>
                <nav aria-label="Traveling with Us">
                  <h3 className="font-bold text-white">Traveling with Us</h3>
                  <ul className="mt-3 space-y-2.5 text-white/75">
                    <li><button aria-label="Change your reservation" className="hover:text-white" onClick={() => setView({ kind: "trips" })}>Changing Your Reservation</button></li>
                    <li><button aria-label="Find a reservation from footer" className="hover:text-white" onClick={() => setView({ kind: "find" })}>Find a Reservation</button></li>
                    <li><button aria-label="Train status from footer" className="hover:text-white" onClick={() => setView({ kind: "status" })}>Train Status</button></li>
                  </ul>
                </nav>
                <nav aria-label="Site Tools">
                  <h3 className="font-bold text-white">Site Tools</h3>
                  <ul className="mt-3 space-y-2.5 text-white/75">
                    <li><button aria-label="Guest Rewards account from footer" className="hover:text-white" onClick={() => setView({ kind: "account" })}>Guest Rewards Account</button></li>
                    <li><button aria-label="Book a trip from footer" className="hover:text-white" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Book a Trip</button></li>
                  </ul>
                </nav>
              </div>
              <p className="mt-8 border-t border-white/15 pt-5 text-[12.5px] leading-5 text-white/55">
                Research environment built for the Personal Agent Last Exam (PALE) — academic use only; not affiliated with Amtrak and no real charge is ever made. All train data here is real: 862 Amtrak trains for New York → Washington on 20 days — Dec 2, 4–9, 11–13, 15–18, 23 and 25–29, 2026 — with departure/arrival times, fares and sold-out status crawled from amtrak.com on Dec 2, 2026. Dates and routes without a snapshot — including Dec 3, Washington → New York, and every other route — show a &quot;no snapshot data&quot; notice; no trains are simulated or generated. The 8 generated-fill days from an earlier version (Dec 10, 14, 19, 20, 21, 22, 24 and 30) are not included in this version&apos;s data. Payments, points and eVoucher balances are simulated.
              </p>
            </div>
          </footer>
        ) : (
          <footer className="mt-10 border-t border-slate-300 pt-4 text-[13px] text-slate-500">
            Research environment built for the Personal Agent Last Exam (PALE) — academic use only; not affiliated with Amtrak and no real charge is ever made. All train data here is real: 862 Amtrak trains for New York → Washington on 20 days — Dec 2, 4–9, 11–13, 15–18, 23 and 25–29, 2026 — with departure/arrival times, fares and sold-out status crawled from amtrak.com on Dec 2, 2026. Dates and routes without a snapshot — including Dec 3, Washington → New York, and every other route — show a &quot;no snapshot data&quot; notice; no trains are simulated or generated. The 8 generated-fill days from an earlier version (Dec 10, 14, 19, 20, 21, 22, 24 and 30) are not included in this version&apos;s data. Payments, points and eVoucher balances are simulated.
          </footer>
        )}
      </main>
    </div>
  );
}

function ResultsView(props: {
  legStep: "outbound" | "return"; tripType: string; fromLabel: string; toLabel: string; dateLabel: string;
  trains: Train[] | undefined; loading: boolean; error: Error | null; payWithPoints: boolean;
  selection: Selection | null; onSelect: (s: Selection) => void; onBack: () => void; onContinue: () => void; continueLabel: string;
}) {
  const { trains, selection } = props;
  const isReal = (trains?.length ?? 0) > 0;
  return (
    <section className="mt-6" aria-label={props.legStep === "outbound" ? "Outbound trains" : "Return trains"}>
      <button aria-label="Back" className="font-bold" style={{ color: BLUE }} onClick={props.onBack}>← Back</button>
      <h1 className="mt-2 text-2xl font-extrabold" style={{ color: NAVY }}>
        {props.legStep === "outbound" ? "Departing trains" : "Return trains"}
      </h1>
      <p className="mt-1 font-semibold">{props.fromLabel} → {props.toLabel} · {props.dateLabel}</p>
      {isReal && (
        <p className="mt-3 rounded-[4px] px-4 py-3 text-sm leading-6 text-white" style={{ background: STEEL }} role="status">
          Real Amtrak data — these {trains?.length} trains, departure/arrival times, fares and sold-out status were crawled from amtrak.com (BOOK search, Dec 2, 2026) for New York Penn Station → Washington Union Station. Prices are Amtrak&apos;s own &quot;from&quot; prices for 1 adult.
        </p>
      )}
      {props.loading && <p className="mt-4">Searching trains…</p>}
      {props.error && <p className="mt-4 font-semibold" style={{ color: RED }}>{props.error.message}</p>}
      {trains && trains.length === 0 && (
        <div className="mt-4 rounded-md bg-white p-5 shadow-sm" role="status">
          <p className="font-bold" style={{ color: NAVY }}>No snapshot data for this date / route （该日期/路线暂无快照数据）</p>
          <p className="mt-2 text-sm leading-6 text-slate-600">This environment contains only real Amtrak data crawled from amtrak.com on Dec 2, 2026: New York Penn Station (NYP) → Washington Union Station (WAS) on Dec 2, 4–9, 11–13, 15–18, 23 and 25–29, 2026 (862 trains). No trains are generated for other dates, for Washington → New York, or for any other route — pick one of the snapshot dates on NYP → WAS to see real trains.</p>
        </div>
      )}
      <div className="mt-4 grid gap-4">
        {trains?.map((t) => {
          const trainSoldOut = t.fares.every((f) => f.soldOut);
          return (
          <article key={t.trainKey} className="rounded-md bg-white p-5 shadow-sm" aria-label={t.trainNumber ? `${t.trainName} train ${t.trainNumber}` : t.trainName} style={trainSoldOut ? { opacity: 0.75 } : undefined}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div><p className="text-2xl font-extrabold">{t.departTime}</p><p className="text-sm text-slate-500">{t.fromCode}</p></div>
              <div className="text-center text-sm text-slate-500"><p>{dur(t.durationMin)} · {t.miles} mi</p><p aria-hidden="true">———●———</p><p>{trainSoldOut ? "Sold out" : t.seatsLeft >= 99 ? "Seats available" : t.seatsLeft > 0 ? `Only ${t.seatsLeft} left at one fare` : "Seats available"}</p></div>
              <div><p className="text-2xl font-extrabold">{t.arriveTime}</p><p className="text-sm text-slate-500">{t.toCode}</p></div>
              <div className="ml-auto text-right">
                <p className="font-extrabold" style={{ color: NAVY }}>{t.trainName}{trainSoldOut && <span className="ml-2 rounded px-2 py-0.5 text-[12px] font-bold uppercase text-white" style={{ background: RED }}>Sold Out</span>}</p>
                <p className="text-sm text-slate-500">{t.trainNumber ? `Train ${t.trainNumber}` : "2 segments"} · Real Amtrak fare</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5" role="radiogroup" aria-label={`Fares for train ${t.trainNumber || t.trainName}`}>
              {t.fares.map((f) => {
                const active = selection?.train.trainKey === t.trainKey && selection?.fare.id === f.id;
                const leftNote = f.soldOut ? "Sold Out" : f.seatsLeft >= 0 ? (f.className === "Private Rooms" ? `Only ${f.seatsLeft} room${f.seatsLeft === 1 ? "" : "s"} left` : `Only ${f.seatsLeft} left at this price`) : "";
                return (
                  <button key={f.id} role="radio" aria-checked={active} disabled={f.soldOut} aria-label={f.soldOut ? `${f.className} fare for train ${t.trainNumber || t.trainName}: Sold Out` : `${f.className} ${f.label !== f.className ? `${f.label} ` : ""}fare for train ${t.trainNumber || t.trainName}: ${props.payWithPoints ? `${pts(f.points)} points` : money(f.priceCents)}. ${leftNote} ${f.policyLabel}`}
                    onClick={() => props.onSelect({ train: t, fare: f })}
                    className="rounded border-2 p-3 text-left disabled:cursor-not-allowed" style={{ borderColor: active ? BLUE : "#d3dce4", background: f.soldOut ? "#f1f5f9" : active ? "#eaf5fd" : "#fff" }}>
                    <span className="block text-[12px] font-bold uppercase tracking-wide text-slate-500">{f.className}</span>
                    {f.label !== f.className && <span className="block font-extrabold" style={{ color: NAVY }}>{f.label}</span>}
                    <span className="block text-lg font-extrabold" style={f.soldOut ? { color: RED } : undefined}>{f.soldOut ? "Sold Out" : props.payWithPoints ? `${pts(f.points)} pts` : money(f.priceCents)}</span>
                    {leftNote && !f.soldOut && <span className="block text-[12px] font-bold" style={{ color: RED }}>{leftNote}</span>}
                    <span className="block text-[12px] leading-4 text-slate-500">{f.policy === "original" ? "Fully refundable" : f.policy === "evoucher" ? "Refund as eVoucher / points credit" : "Non-refundable"}</span>
                  </button>
                );
              })}
            </div>
          </article>
          );
        })}
      </div>
      <div className="sticky bottom-3 mt-5 flex justify-end">
        <button aria-label={props.continueLabel} disabled={!selection} onClick={props.onContinue}
          className="rounded-[4px] px-6 py-3 font-bold uppercase tracking-wide shadow-lg disabled:opacity-50" style={{ background: GREEN, color: NAVY }}>
          {selection ? `${props.continueLabel} — ${selection.train.trainName} #${selection.train.trainNumber}, ${selection.fare.label} ${props.payWithPoints ? `${pts(selection.fare.points)} pts` : money(selection.fare.priceCents)}` : "Select a fare to continue"}
        </button>
      </div>
    </section>
  );
}

function ConfirmationView(props: { booking: Booking; acct: Account | undefined; changeNote?: string; onTrips: () => void; onHome: () => void; onView: () => void; stationLabel: (c: string) => string }) {
  const b = props.booking;
  return (
    <section className="mt-6" aria-label="Booking confirmation">
      <div className="rounded-md bg-white p-6 shadow-sm" style={{ borderTop: "4px solid #1a7f37" }}>
        <p className="text-4xl" aria-hidden="true">✓</p>
        <h1 className="mt-2 text-2xl font-extrabold" style={{ color: NAVY }}>{props.changeNote ? "Your trip has been changed" : "You're booked! Payment confirmed (simulated)"}</h1>
        {props.changeNote && <p className="mt-1 font-semibold">{props.changeNote}</p>}
        <p className="mt-2 text-lg">Reservation number: <strong className="text-2xl tracking-widest" aria-label={`Reservation number ${b.code}`}>{b.code}</strong></p>
        <p className="text-sm text-slate-600">A confirmation was recorded for {b.contactEmail}. Keep this number — you can look the trip up any time under Find a Reservation or My Trips.</p>
        <div className="mt-4 grid gap-3">
          {b.legs.map((leg, i) => (
            <div key={i} className="rounded border border-slate-200 p-4 text-sm leading-6">
              <p className="font-bold">{leg.direction === "outbound" ? "Outbound" : "Return"} · {prettyDate(leg.date)} · {leg.trainName} #{leg.trainNumber}</p>
              <p>{props.stationLabel(leg.fromCode)} → {props.stationLabel(leg.toCode)}</p>
              <p>{leg.departTime} → {leg.arriveTime} · {leg.fareLabel === leg.className ? leg.className : `${leg.className} · ${leg.fareLabel} fare`} · {b.carType} · Seat: {b.seatPreference}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm leading-6">
          Passengers: {b.passengerNames.join(", ")} ({b.adults} adult{b.adults > 1 ? "s" : ""}{b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""})<br />
          {b.couponCode && <>Coupon code recorded: <strong>{b.couponCode}</strong> (no discount applied in this research environment).<br /></>}
          {b.paymentMethod === "points" ? <>Paid with <strong>{pts(b.pointsUsed)} Guest Rewards points</strong>. New points balance: <strong>{props.acct ? pts(props.acct.pointsBalance) : "…"}</strong>.</>
            : b.paymentMethod === "evoucher" ? <>Paid <strong>{money(b.evoucherUsedCents)}</strong> from your eVoucher. New eVoucher balance: <strong>{props.acct ? money(props.acct.evoucherCents) : "…"}</strong>.</>
            : <>Paid <strong>{money(b.totalCents)}</strong> by card •••• {b.cardLast4} (simulated, no real charge). You earned <strong>{pts(b.pointsEarned)} points</strong> — new balance <strong>{props.acct ? pts(props.acct.pointsBalance) : "…"}</strong>.</>}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button aria-label="View this trip" className="rounded px-5 py-2.5 font-bold text-white" style={{ background: BLUE }} onClick={props.onView}>View / manage this trip</button>
          <button aria-label="Go to My Trips" className="rounded border border-slate-300 px-5 py-2.5 font-bold" onClick={props.onTrips}>My Trips / Orders</button>
          <button aria-label="Book another trip" className="rounded border border-slate-300 px-5 py-2.5 font-bold" onClick={props.onHome}>Book another trip</button>
        </div>
      </div>
    </section>
  );
}

function TripDetail(props: {
  booking: Booking; acct: Account | undefined; stationLabel: (c: string) => string;
  cancelPreview: Refund | null; cancelDone: Refund | null; formError: string;
  onBack: () => void; onPreview: () => void; onKeep: () => void; onCancel: () => void; cancelling: boolean; onRebook: () => void; onChange: () => void;
}) {
  const b = props.booking;
  return (
    <section className="mt-6" aria-label={`Reservation ${b.code} details`}>
      <button aria-label="Back to My Trips" className="font-bold" style={{ color: BLUE }} onClick={props.onBack}>← My Trips</button>
      <div className="mt-3 rounded-md bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-extrabold" style={{ color: NAVY }}>Reservation {b.code}</h1>
          <span className="rounded-full px-3 py-1 text-[13px] font-bold text-white" style={{ background: b.status === "confirmed" ? "#1a7f37" : RED }}>
            {b.status === "confirmed" ? "CONFIRMED" : "CANCELLED"}
          </span>
        </div>
        <div className="mt-3 grid gap-3">
          {b.legs.map((leg, i) => (
            <div key={i} className="rounded border border-slate-200 p-4 text-sm leading-6">
              <p className="font-bold">{leg.direction === "outbound" ? "Outbound" : "Return"} · {prettyDate(leg.date)} · {leg.trainName} #{leg.trainNumber}</p>
              <p>{props.stationLabel(leg.fromCode)} → {props.stationLabel(leg.toCode)} · {leg.departTime} → {leg.arriveTime}</p>
              <p>{leg.fareLabel === leg.className ? leg.className : `${leg.className} · ${leg.fareLabel} fare`} — {leg.policy === "original" ? "fully refundable to original payment" : leg.policy === "evoucher" ? "refundable as eVoucher / points credit only" : "non-refundable"}</p>
              <p>Fare paid: {b.paymentMethod === "points" ? `${pts(leg.legPoints)} points` : money(leg.legTotalCents)}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm leading-6">
          Passengers: {b.passengerNames.join(", ")} · {b.seatPreference} seat · {b.carType}<br />
          {b.couponCode && <>Coupon code recorded: {b.couponCode} (no discount applied in this research environment)<br /></>}
          Contact: {b.contactEmail}{b.contactPhone ? ` · ${b.contactPhone}` : ""}<br />
          {b.paymentMethod === "points" ? `Paid with ${pts(b.pointsUsed)} points` : `Paid ${money(b.totalCents)} (${b.paymentMethod}${b.cardLast4 ? ` •••• ${b.cardLast4}` : ""}, simulated)`}
          {b.pointsEarned ? ` · Earned ${pts(b.pointsEarned)} points` : ""}
        </p>
        {b.status === "cancelled" && (
          <div className="mt-4 rounded bg-red-50 p-4" role="status" aria-label="Cancellation details">
            <p className="font-bold" style={{ color: RED }}>This reservation was cancelled{b.cancelledAt ? ` on ${new Date(b.cancelledAt).toLocaleString("en-US")}` : ""}.</p>
            {(props.cancelDone ?? b.refund) && <p className="mt-1 text-sm">Refund outcome: {(props.cancelDone ?? b.refund)?.summary}</p>}
            <p className="text-sm">Current balances — Guest Rewards: {props.acct ? pts(props.acct.pointsBalance) : "…"} pts · eVoucher: {props.acct ? money(props.acct.evoucherCents) : "…"}</p>
            <button aria-label="Rebook this trip" className="mt-3 rounded px-5 py-2.5 font-bold text-white" style={{ background: BLUE }} onClick={props.onRebook}>Rebook — book a new trip on this route</button>
          </div>
        )}
        {b.status === "confirmed" && (
          <div className="mt-5">
            <div className="flex flex-wrap gap-3">
              <button aria-label="Change this trip" className="rounded px-5 py-2.5 font-bold text-white" style={{ background: BLUE }} onClick={props.onChange}>Change trip (改签)</button>
              {!props.cancelPreview && <button aria-label="Cancel this reservation" className="rounded border-2 px-5 py-2.5 font-bold" style={{ borderColor: RED, color: RED }} onClick={props.onPreview}>Cancel reservation</button>}
            </div>
            {props.formError && <p role="alert" className="mt-3 font-semibold" style={{ color: RED }}>{props.formError}</p>}
            {props.cancelPreview && (
              <div className="mt-4 rounded border-2 p-4" style={{ borderColor: RED }} role="alertdialog" aria-label="Confirm cancellation">
                <p className="font-extrabold" style={{ color: RED }}>Cancel reservation {b.code}?</p>
                <p className="mt-1 text-sm leading-6">
                  Refund outcome by fare rule: <strong>{props.cancelPreview.summary}</strong><br />
                  {props.cancelPreview.pointsClawedBack > 0 && <>The {pts(props.cancelPreview.pointsClawedBack)} points earned on this trip will be reversed.</>}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button aria-label="Confirm cancellation" disabled={props.cancelling} onClick={props.onCancel} className="rounded px-5 py-2.5 font-bold text-white disabled:opacity-60" style={{ background: RED }}>
                    {props.cancelling ? "Cancelling…" : "Yes, cancel this reservation"}
                  </button>
                  <button aria-label="Keep my trip" className="rounded border border-slate-300 px-5 py-2.5 font-bold" onClick={props.onKeep}>Keep my trip</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
