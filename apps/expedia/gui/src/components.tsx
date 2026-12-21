import { useEffect, useMemo, useRef, useState } from "react";
import {
HOTEL_IMAGES,
addDays,
fmtRange,
fmtShort,
money,
moneyShort,
monthLabel,
parseDate,
ratingWord,
type HotelCardData,
type SearchParams,
} from "./lib";

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

export function Logo({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Expedia home"
      className="flex items-center gap-2 shrink-0"
    >
      {/* Modified mark: yellow circle with a navy arrow (the original is a rounded square). */}
      <span className="grid place-items-center w-8 h-8 rounded-full bg-brand-yellow">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 18L18 6M9 6h9v9"
            stroke="#141d38"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="text-[22px] font-bold tracking-tight text-navy">Expedia</span>
    </button>
  );
}

export function Stars({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-px" aria-label={`${count}-star property`}>
      {Array.from({ length: count }, (_, i) => (
        <svg key={i} width="11" height="11" viewBox="0 0 24 24" fill="#141d38" aria-hidden="true">
          <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" />
        </svg>
      ))}
    </span>
  );
}

export function RatingBadge({ rating, reviews }: { rating: number; reviews: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-sm text-body">
        {ratingWord(rating)}{" "}
        <span className="text-dim">({reviews.toLocaleString("en-US")} reviews)</span>
      </span>
      <span className="grid place-items-center min-w-9 h-7 px-1.5 rounded-md rounded-bl-none bg-badge-green text-white text-sm font-semibold">
        {rating.toFixed(1)}
      </span>
    </span>
  );
}

export function OneKeyChip({ balanceCents, onClick }: { balanceCents: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`OneKeyCash balance ${money(balanceCents)}`}
      className="flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-sm font-semibold text-navy hover:bg-[#efe9dd]"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="8" cy="15" r="4.5" stroke="#141d38" strokeWidth="2" />
        <path d="M11.2 11.8L20 3m-3.5 1.5L18.5 6.5M15 5l2 2" stroke="#141d38" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="hidden sm:inline">OneKeyCash</span>
      {money(balanceCents)}
    </button>
  );
}

export function Header({
  balanceCents,
  onHome,
  onTrips,
  onAccount,
}: {
  balanceCents: number;
  onHome: () => void;
  onTrips: () => void;
  onAccount: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 bg-white border-b border-hairline pt-safe">
      <div className="mx-auto max-w-6xl px-4 h-16 flex items-center gap-3">
        <Logo onClick={onHome} />
        <div className="relative hidden md:block">
          <button
            type="button"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-1 px-3 py-2 text-sm font-semibold text-navy rounded-full hover:bg-cream"
          >
            Shop travel
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 9l7 7 7-7" stroke="#141d38" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </button>
          {menuOpen && (
            <div className="absolute left-0 top-full mt-1 w-52 rounded-xl border border-hairline bg-white shadow-lg py-2 z-50">
              {[
                { label: "Stays", fn: onHome },
                { label: "Trips", fn: onTrips },
                { label: "OneKeyCash", fn: onAccount },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="block w-full text-left px-4 py-2 text-sm text-body hover:bg-cream"
                  onClick={() => {
                    setMenuOpen(false);
                    item.fn();
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex-1" />
        <span className="hidden lg:block text-sm font-semibold text-navy px-2">USD</span>
        <button
          type="button"
          onClick={onTrips}
          className="px-3 py-2 text-sm font-semibold text-navy rounded-full hover:bg-cream"
        >
          Trips
        </button>
        <OneKeyChip balanceCents={balanceCents} onClick={onAccount} />
      </div>
    </header>
  );
}

export function Footer({ onHome, onTrips, onAccount }: { onHome: () => void; onTrips: () => void; onAccount: () => void }) {
  return (
    <footer className="mt-16 border-t border-hairline bg-cream/60">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-wrap gap-x-10 gap-y-3 text-sm font-semibold text-navy">
          <button type="button" onClick={onHome} className="hover:underline">Stays</button>
          <button type="button" onClick={onTrips} className="hover:underline">Trips</button>
          <button type="button" onClick={onAccount} className="hover:underline">OneKeyCash</button>
        </div>
        <div className="mt-8 space-y-2 text-xs leading-relaxed text-dim max-w-3xl">
          <p>
            This is an Expedia-style hotel booking environment built for academic research
            (PALE benchmark). It is not affiliated with or endorsed by Expedia Group, and the
            logo mark has been modified.
          </p>
          <p>
            Hotel names, star ratings, and locations are real Washington, DC properties. Room
            types, rates, availability, and review scores are generated sample data; as with
            the Amtrak environment, live scraped rates will replace the generated data day by
            day. Bookings, payments, and OneKeyCash balances are simulated and stored only in
            this environment — no real payment is processed.
          </p>
          <p>
            Multi-night prices are currently the simple sum of the per-night rates;
            composition rules such as length-of-stay discounts are reserved via an interface
            but not yet implemented.
          </p>
        </div>
      </div>
    </footer>
  );
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

export function Calendar({
  checkIn,
  checkOut,
  minDate,
  onDone,
}: {
  checkIn: string;
  checkOut: string;
  minDate: string;
  onDone: (checkIn: string, checkOut: string) => void;
}) {
  const [start, setStart] = useState<string | null>(checkIn);
  const [end, setEnd] = useState<string | null>(checkOut);
  const initial = parseDate(checkIn);
  const [viewYear, setViewYear] = useState(initial.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getUTCMonth());

  const minD = parseDate(minDate);
  const canPrev = viewYear > minD.getUTCFullYear() || (viewYear === minD.getUTCFullYear() && viewMonth > minD.getUTCMonth());
  const maxD = parseDate(addDays(minDate, 365));
  const canNext = viewYear < maxD.getUTCFullYear() || (viewYear === maxD.getUTCFullYear() && viewMonth < maxD.getUTCMonth());

  function shift(delta: number) {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setViewMonth(m);
    setViewYear(y);
  }

  function pick(day: string) {
    if (day < minDate) return;
    if (!start || (start && end) || day < start) {
      setStart(day);
      setEnd(null);
    } else if (day > start) {
      setEnd(day);
    }
  }

  function monthGrid(year: number, month: number) {
    const first = new Date(Date.UTC(year, month, 1));
    const startOffset = first.getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return cells;
  }

  const monthsToShow = [0, 1].map((off) => {
    const m = viewMonth + off;
    return { year: viewYear + Math.floor(m / 12), month: ((m % 12) + 12) % 12 };
  });

  const nights = start && end ? Math.round((parseDate(end).getTime() - parseDate(start).getTime()) / 86400000) : 0;

  return (
    <div>
      <div className="flex items-center justify-between px-1 pb-2">
        <button
          type="button"
          aria-label="Previous month"
          disabled={!canPrev}
          onClick={() => shift(-1)}
          className="w-9 h-9 grid place-items-center rounded-full hover:bg-cream disabled:opacity-30"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="#141d38" strokeWidth="2.5" strokeLinecap="round" /></svg>
        </button>
        <p className="text-sm font-semibold text-navy">
          {start ? fmtShort(start) : "Check-in"} → {end ? fmtShort(end) : "Check-out"}
          {nights > 0 && <span className="text-dim font-normal"> · {nights} night{nights === 1 ? "" : "s"}</span>}
        </p>
        <button
          type="button"
          aria-label="Next month"
          disabled={!canNext}
          onClick={() => shift(1)}
          className="w-9 h-9 grid place-items-center rounded-full hover:bg-cream disabled:opacity-30"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 5l7 7-7 7" stroke="#141d38" strokeWidth="2.5" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className="grid sm:grid-cols-2 gap-6">
        {monthsToShow.map(({ year, month }) => (
          <div key={`${year}-${month}`}>
            <p className="text-center text-sm font-semibold text-navy pb-2">{monthLabel(year, month)}</p>
            <div className="grid grid-cols-7 text-center text-xs text-dim pb-1">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <span key={d} className="py-1">{d}</span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthGrid(year, month).map((day, i) => {
                if (!day) return <span key={`x${i}`} />;
                const disabled = day < minDate;
                const isStart = day === start;
                const isEnd = day === end;
                const inRange = start && end && day > start && day < end;
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={disabled}
                    aria-label={fmtShort(day)}
                    aria-pressed={isStart || isEnd}
                    onClick={() => pick(day)}
                    className={[
                      "h-10 text-sm grid place-items-center rounded-full",
                      disabled ? "text-hairline cursor-not-allowed" : "text-body hover:bg-cream",
                      inRange ? "bg-[#e8effa] rounded-none" : "",
                      isStart || isEnd ? "bg-navy text-white font-semibold hover:bg-navy" : "",
                    ].join(" ")}
                  >
                    {parseDate(day).getUTCDate()}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-end pt-3">
        <button
          type="button"
          disabled={!start || !end}
          onClick={() => start && end && onDone(start, end)}
          className="rounded-full bg-navy text-white text-sm font-semibold px-6 py-2.5 disabled:opacity-40 hover:bg-navy-hover"
        >
          Done
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Travelers picker
// ---------------------------------------------------------------------------

export function Stepper({
  label,
  sub,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  sub: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const btn =
    "w-9 h-9 grid place-items-center rounded-full border border-hairline text-navy text-lg leading-none disabled:opacity-30 hover:bg-cream";
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-semibold text-navy">{label}</p>
        <p className="text-xs text-dim">{sub}</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={btn}>−</button>
        <span className="w-5 text-center text-sm font-semibold" aria-label={`${label}: ${value}`}>{value}</span>
        <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={btn}>+</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Search widget
// ---------------------------------------------------------------------------

const TABS = ["Stays", "Flights", "Cars", "Packages", "Things to do", "Cruises"] as const;

export function SearchWidget({
  initial,
  todayET,
  destinations,
  onSearch,
  showTabs = true,
}: {
  initial: SearchParams;
  todayET: string;
  destinations: { label: string; neighborhood: string | null }[];
  onSearch: (p: SearchParams) => void;
  showTabs?: boolean;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Stays");
  const [label, setLabel] = useState(initial.destinationLabel);
  const [neighborhood, setNeighborhood] = useState<string | null>(initial.neighborhood);
  const [checkIn, setCheckIn] = useState(initial.checkIn < todayET ? todayET : initial.checkIn);
  const [checkOut, setCheckOut] = useState(
    initial.checkOut <= initial.checkIn ? addDays(initial.checkIn, 3) : initial.checkOut,
  );
  const [rooms, setRooms] = useState(initial.rooms);
  const [adults, setAdults] = useState(initial.adults);
  const [children, setChildren] = useState(initial.children);
  const [panel, setPanel] = useState<"dest" | "dates" | "travelers" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setPanel(null);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const suggestions = useMemo(() => {
    const q = label.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter((d) => d.label.toLowerCase().includes(q));
  }, [label, destinations]);

  function submit() {
    if (checkIn < todayET) {
      setError("Check-in date can't be in the past. Pick a date from today onward.");
      setPanel("dates");
      return;
    }
    if (checkOut <= checkIn) {
      setError("Check-out date must be after the check-in date.");
      setPanel("dates");
      return;
    }
    setError(null);
    setPanel(null);
    onSearch({ destinationLabel: label || "Washington, DC", neighborhood, checkIn, checkOut, rooms, adults, children });
  }

  const travelersLabel = `${adults + children} traveler${adults + children === 1 ? "" : "s"}, ${rooms} room${rooms === 1 ? "" : "s"}`;

  return (
    <div ref={rootRef} className="relative bg-white rounded-3xl shadow-[0_8px_30px_rgba(20,29,56,0.18)]">
      {showTabs && (
        <div className="flex items-end gap-1 sm:gap-2 px-3 sm:px-6 pt-3 border-b border-hairline overflow-x-auto" role="tablist" aria-label="Shop travel">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`px-3 py-3 text-sm whitespace-nowrap border-b-[3px] -mb-px ${
                tab === t ? "border-navy font-semibold text-navy" : "border-transparent text-body hover:text-navy"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {tab !== "Stays" ? (
        <div className="px-6 py-10 text-center">
          <p className="text-navy font-semibold">{tab} isn't part of this environment.</p>
          <p className="text-sm text-dim mt-1">This environment covers hotel stays in Washington, DC.</p>
          <button
            type="button"
            onClick={() => setTab("Stays")}
            className="mt-4 rounded-full bg-navy text-white text-sm font-semibold px-6 py-2.5 hover:bg-navy-hover"
          >
            Back to Stays
          </button>
        </div>
      ) : (
        <div className="p-3 sm:p-4">
          <div className="flex flex-col lg:flex-row lg:items-stretch gap-2">
            {/* Destination */}
            <div className="relative flex-[1.3]">
              <div
                className={`flex items-center gap-2 rounded-full border px-4 h-[52px] bg-white ${
                  panel === "dest" ? "border-navy ring-1 ring-navy" : "border-hairline"
                }`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <path d="M12 21s-7-5.5-7-11a7 7 0 1114 0c0 5.5-7 11-7 11z" stroke="#141d38" strokeWidth="2" />
                  <circle cx="12" cy="10" r="2.6" fill="#141d38" />
                </svg>
                <input
                  aria-label="Where to?"
                  value={label}
                  onFocus={() => setPanel("dest")}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    setNeighborhood(null);
                    setPanel("dest");
                  }}
                  placeholder="Where to?"
                  className="w-full outline-none text-sm text-navy placeholder:text-dim bg-transparent"
                />
              </div>
              {panel === "dest" && (
                <div className="absolute left-0 right-0 lg:right-auto lg:w-96 top-full mt-2 bg-white border border-hairline rounded-2xl shadow-xl z-30 py-2 max-h-80 overflow-auto">
                  {suggestions.length === 0 && (
                    <p className="px-4 py-3 text-sm text-dim">No matching destinations in this environment — it covers Washington, DC.</p>
                  )}
                  {suggestions.map((d) => (
                    <button
                      key={d.label}
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-cream"
                      onClick={() => {
                        setLabel(d.label);
                        setNeighborhood(d.neighborhood);
                        setPanel("dates");
                      }}
                    >
                      <span className="grid place-items-center w-9 h-9 rounded-lg bg-cream shrink-0">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M12 21s-7-5.5-7-11a7 7 0 1114 0c0 5.5-7 11-7 11z" stroke="#141d38" strokeWidth="2" />
                          <circle cx="12" cy="10" r="2.6" fill="#141d38" />
                        </svg>
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-navy">{d.label.split(",")[0]}</span>
                        <span className="block text-xs text-dim">{d.label}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Dates */}
            <div className="relative flex-1">
              <button
                type="button"
                aria-label={`Dates: ${fmtRange(checkIn, checkOut)}`}
                aria-expanded={panel === "dates"}
                onClick={() => setPanel(panel === "dates" ? null : "dates")}
                className={`flex w-full items-center gap-2 rounded-full border px-4 h-[52px] bg-white text-left ${
                  panel === "dates" ? "border-navy ring-1 ring-navy" : "border-hairline"
                }`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <rect x="3" y="5" width="18" height="16" rx="2" stroke="#141d38" strokeWidth="2" />
                  <path d="M3 10h18M8 3v4M16 3v4" stroke="#141d38" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="text-sm text-navy">
                  {fmtShort(checkIn)} - {fmtShort(checkOut)}
                </span>
              </button>
              {panel === "dates" && (
                <div className="absolute left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-0 top-full mt-2 w-[min(94vw,620px)] bg-white border border-hairline rounded-2xl shadow-xl z-30 p-4">
                  <Calendar
                    checkIn={checkIn}
                    checkOut={checkOut}
                    minDate={todayET}
                    onDone={(ci, co) => {
                      setCheckIn(ci);
                      setCheckOut(co);
                      setError(null);
                      setPanel("travelers");
                    }}
                  />
                </div>
              )}
            </div>

            {/* Travelers */}
            <div className="relative flex-1">
              <button
                type="button"
                aria-label={`Travelers: ${travelersLabel}`}
                aria-expanded={panel === "travelers"}
                onClick={() => setPanel(panel === "travelers" ? null : "travelers")}
                className={`flex w-full items-center gap-2 rounded-full border px-4 h-[52px] bg-white text-left ${
                  panel === "travelers" ? "border-navy ring-1 ring-navy" : "border-hairline"
                }`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
                  <circle cx="12" cy="8" r="4" stroke="#141d38" strokeWidth="2" />
                  <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" stroke="#141d38" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <span className="text-sm text-navy">{travelersLabel}</span>
              </button>
              {panel === "travelers" && (
                <div className="absolute left-0 right-0 lg:left-auto lg:w-80 top-full mt-2 bg-white border border-hairline rounded-2xl shadow-xl z-30 p-4">
                  <Stepper label="Rooms" sub="At least one adult per room" value={rooms} min={1} max={8}
                    onChange={(v) => { setRooms(v); if (adults < v) setAdults(v); }} />
                  <Stepper label="Adults" sub="Ages 18+" value={adults} min={1} max={16}
                    onChange={(v) => { setAdults(Math.max(v, rooms)); }} />
                  <Stepper label="Children" sub="Ages 0-17" value={children} min={0} max={10}
                    onChange={setChildren} />
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => setPanel(null)}
                      className="rounded-full bg-navy text-white text-sm font-semibold px-6 py-2.5 hover:bg-navy-hover"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={submit}
              className="rounded-full bg-navy text-white text-[15px] font-semibold px-8 h-[52px] hover:bg-navy-hover shrink-0"
            >
              Search
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger bg-danger-bg rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hotel cards & price details
// ---------------------------------------------------------------------------

export function HotelCard({
  hotel,
  nights,
  rooms,
  onSelect,
}: {
  hotel: HotelCardData;
  nights: number;
  rooms: number;
  onSelect: () => void;
}) {
  const img = HOTEL_IMAGES[hotel.imageKey];
  return (
    <article className="flex flex-col sm:flex-row bg-white border border-hairline rounded-3xl overflow-hidden hover:shadow-[0_10px_36px_rgba(20,29,56,0.14)] transition-shadow">
      <button
        type="button"
        onClick={onSelect}
        aria-label={`View ${hotel.name}`}
        className="sm:w-64 lg:w-72 shrink-0 text-left"
      >
        {img ? (
          <img src={img} alt={hotel.name} className="w-full h-44 sm:h-full object-cover" />
        ) : (
          <div className="w-full h-44 sm:h-full bg-cream grid place-items-center text-dim text-sm">No photo</div>
        )}
      </button>
      <div className="flex flex-1 flex-col sm:flex-row min-w-0">
        <div className="flex-1 p-4 sm:p-5 min-w-0">
          <div className="flex items-center gap-2">
            <Stars count={hotel.stars} />
            <span className="text-xs text-dim">{hotel.neighborhood}</span>
          </div>
          <button type="button" onClick={onSelect} className="text-left mt-1">
            <h3 className="text-lg font-bold text-navy leading-snug hover:underline">{hotel.name}</h3>
          </button>
          <p className="text-sm text-body mt-1 line-clamp-2">{hotel.blurb}</p>
          <div className="mt-3">
            <RatingBadge rating={hotel.rating} reviews={hotel.reviews} />
          </div>
        </div>
        <div className="sm:w-52 shrink-0 border-t sm:border-t-0 sm:border-l border-hairline p-4 sm:p-5 flex flex-col justify-end text-left sm:text-right">
          <p className="text-2xl font-bold text-navy">{moneyShort(hotel.fromNightlyCents)}</p>
          <p className="text-xs text-dim">per night</p>
          <p className="text-sm text-body mt-1">
            {money(hotel.fromTotalCents)} total
          </p>
          <p className="text-xs text-dim">
            for {nights} night{nights === 1 ? "" : "s"}{rooms > 1 ? `, ${rooms} rooms` : ""} · incl. {money(hotel.taxesCents)} taxes
          </p>
          <button
            type="button"
            onClick={onSelect}
            className="mt-3 rounded-full border-2 border-navy text-navy text-sm font-semibold px-5 py-2 hover:bg-cream sm:self-end"
          >
            View deal
          </button>
        </div>
      </div>
    </article>
  );
}

export function FeaturedCard({
  hotel,
  onSelect,
}: {
  hotel: HotelCardData;
  onSelect: () => void;
}) {
  const img = HOTEL_IMAGES[hotel.imageKey];
  return (
    <article className="bg-cream/70 rounded-3xl overflow-hidden flex flex-col">
      <button type="button" onClick={onSelect} aria-label={`View ${hotel.name}`} className="text-left">
        {img ? (
          <img src={img} alt={hotel.name} className="w-full h-44 object-cover" />
        ) : (
          <div className="w-full h-44 bg-cream grid place-items-center text-dim text-sm">No photo</div>
        )}
      </button>
      <div className="p-4 flex flex-col flex-1">
        <button type="button" onClick={onSelect} className="text-left">
          <h3 className="font-bold text-navy leading-snug hover:underline">{hotel.name}</h3>
        </button>
        <p className="text-sm text-dim">{hotel.neighborhood}, Washington</p>
        <div className="mt-2">
          <RatingBadge rating={hotel.rating} reviews={hotel.reviews} />
        </div>
        <div className="mt-auto pt-4">
          <p className="text-xl font-bold text-navy">
            {moneyShort(hotel.fromNightlyCents)} <span className="text-sm font-normal text-dim">per night</span>
          </p>
          <p className="text-xs text-dim">{money(hotel.fromTotalCents)} total for 3 nights · incl. taxes</p>
        </div>
      </div>
    </article>
  );
}

export function PriceBreakdown({
  nights,
  rooms,
  subtotalCents,
  taxesCents,
  totalCents,
  childFeeCents = 0,
  children = 0,
  compact = false,
}: {
  nights: { date: string; rateCents: number }[];
  rooms: number;
  subtotalCents: number;
  taxesCents: number;
  totalCents: number;
  childFeeCents?: number;
  children?: number;
  compact?: boolean;
}) {
  const showPerNight = !compact && nights.length <= 7;
  const childPerNight =
    children > 0 && nights.length > 0 ? Math.round(childFeeCents / children / nights.length) : 0;
  return (
    <div className="text-sm">
      {showPerNight ? (
        <ul className="space-y-1.5">
          {nights.map((n) => (
            <li key={n.date} className="flex justify-between gap-4">
              <span className="text-body">
                {fmtShort(n.date)} · {money(n.rateCents)}
                {rooms > 1 ? ` × ${rooms} rooms` : ""}
              </span>
              <span className="text-body">{money(n.rateCents * rooms)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex justify-between gap-4">
          <span className="text-body">
            {nights.length} night{nights.length === 1 ? "" : "s"}
            {rooms > 1 ? ` × ${rooms} rooms` : ""}
          </span>
          <span className="text-body">{money(subtotalCents)}</span>
        </div>
      )}
      {childFeeCents > 0 && (
        <div className="flex justify-between gap-4 mt-1.5">
          <span className="text-body">
            Children · {children} × {money(childPerNight)} × {nights.length} night{nights.length === 1 ? "" : "s"}
          </span>
          <span className="text-body">{money(childFeeCents)}</span>
        </div>
      )}
      <div className="flex justify-between gap-4 mt-1.5">
        <span className="text-body">Taxes and fees (15.95%)</span>
        <span className="text-body">{money(taxesCents)}</span>
      </div>
      <div className="border-t border-hairline mt-3 pt-3 flex justify-between gap-4">
        <span className="font-bold text-navy">Total</span>
        <span className="font-bold text-navy">{money(totalCents)}</span>
      </div>
    </div>
  );
}
