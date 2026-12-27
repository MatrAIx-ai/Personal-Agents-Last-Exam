import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import {
HOTEL_IMAGES,
fmtLong,
fmtRange,
fmtShort,
money,
policyLabel,
type Booking,
type SearchParams,
} from "./lib";
import { Calendar, PriceBreakdown, Stars, Stepper } from "./components";

const FIELDS = actionFields<typeof Actions>();

const inputCls =
  "w-full border border-hairline rounded-xl px-3.5 py-2.5 text-sm text-navy outline-none focus:border-navy focus:ring-1 focus:ring-navy bg-white";
const labelCls = "block text-sm font-semibold text-navy mb-1.5";

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export function CheckoutView({
  hotelId,
  roomId,
  planId,
  params,
  onBack,
  onConfirmed,
}: {
  hotelId: string;
  roomId: string;
  planId: string;
  params: SearchParams;
  onBack: () => void;
  onConfirmed: (booking: Booking) => void;
}) {
  const detail = useQuery({
    queryKey: ["hotel", hotelId, params],
    queryFn: () =>
      api.getHotel({
        hotelId,
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        rooms: params.rooms,
        adults: params.adults,
        children: params.children,
      }),
  });
  const room = detail.data?.rooms.find((r) => r.id === roomId);
  const plan = room?.plans.find((p) => p.id === planId);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const book = useMutation({
    mutationFn: async () =>
      await api.createBooking({
        hotelId,
        roomTypeId: roomId,
        ratePlanId: planId,
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        rooms: params.rooms,
        adults: params.adults,
        children: params.children,
        guestFirstName: firstName.trim(),
        guestLastName: lastName.trim(),
        guestEmail: email.trim(),
        guestPhone: phone.trim(),
        cardName: cardName.trim(),
        cardNumber,
        cardExpiry: expiry,
        cardCvc: cvc,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["trips"] });
      void queryClient.invalidateQueries({ queryKey: ["account"] });
      onConfirmed(res.booking);
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : "The booking didn't go through. Try again."),
  });

  function submit() {
    if (!firstName.trim() || !lastName.trim()) return setFormError("Enter the guest's first and last name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setFormError("Enter a valid email address for the confirmation.");
    if (phone.replace(/\D/g, "").length < 7) return setFormError("Enter a valid phone number.");
    if (!cardName.trim()) return setFormError("Enter the name on the card.");
    const digits = cardNumber.replace(/\D/g, "");
    if (digits.length < 15 || digits.length > 16) return setFormError("Enter the 15- or 16-digit card number.");
    if (!/^\d{2}\/\d{2}$/.test(expiry)) return setFormError("Enter the card expiry as MM/YY.");
    if (!/^\d{3,4}$/.test(cvc)) return setFormError("Enter the 3- or 4-digit security code.");
    setFormError(null);
    book.mutate();
  }

  function formatCard(v: string) {
    const digits = v.replace(/\D/g, "").slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
  }
  function formatExpiry(v: string) {
    const digits = v.replace(/\D/g, "").slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <button type="button" onClick={onBack} className="text-sm font-semibold text-brand-blue hover:underline">
        ← Back to {detail.data?.hotel.name ?? "property"}
      </button>
      <h1 className="text-2xl font-bold text-navy mt-3">Review and book</h1>
      {detail.isPending && <p className="text-dim text-sm py-10">Loading your stay…</p>}
      {detail.error && (
        <p role="alert" className="text-danger font-medium py-6">
          {detail.error instanceof Error ? detail.error.message : "Couldn't load this stay."}
        </p>
      )}
      {detail.data && (!room || !plan) && (
        <p className="text-body py-6">
          That room or rate is no longer available for these dates and travelers. Go back and pick another rate.
        </p>
      )}
      {detail.data && room && plan && (
        <div className="grid lg:grid-cols-[1fr_380px] gap-6 mt-4 items-start">
          <div className="space-y-5">
            <section className="border border-hairline rounded-3xl p-5 sm:p-6">
              <h2 className="text-lg font-bold text-navy">Who's checking in?</h2>
              <div className="grid sm:grid-cols-2 gap-4 mt-4">
                <div>
                  <label htmlFor="guest-first" className={labelCls}>First name</label>
                  <input {...FIELDS.createBooking.guestFirstName} id="guest-first" aria-label="First name" className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
                </div>
                <div>
                  <label htmlFor="guest-last" className={labelCls}>Last name</label>
                  <input {...FIELDS.createBooking.guestLastName} id="guest-last" aria-label="Last name" className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" />
                </div>
                <div>
                  <label htmlFor="guest-email" className={labelCls}>Email address</label>
                  <input {...FIELDS.createBooking.guestEmail} id="guest-email" aria-label="Email address" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="For the confirmation email" />
                </div>
                <div>
                  <label htmlFor="guest-phone" className={labelCls}>Phone number</label>
                  <input {...FIELDS.createBooking.guestPhone} id="guest-phone" aria-label="Phone number" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
                </div>
              </div>
              <p className="text-xs text-dim mt-3">
                {params.rooms} room{params.rooms === 1 ? "" : "s"} · {params.adults} adult{params.adults === 1 ? "" : "s"}
                {params.children > 0 ? ` · ${params.children} child${params.children === 1 ? "" : "ren"}` : ""}
              </p>
            </section>

            <section className="border border-hairline rounded-3xl p-5 sm:p-6">
              <h2 className="text-lg font-bold text-navy">Payment</h2>
              <p className="text-xs text-dim mt-1">Simulated payment — no real card is charged.</p>
              <div className="grid sm:grid-cols-2 gap-4 mt-4">
                <div className="sm:col-span-2">
                  <label htmlFor="card-name" className={labelCls}>Name on card</label>
                  <input {...FIELDS.createBooking.cardName} id="card-name" aria-label="Name on card" className={inputCls} value={cardName} onChange={(e) => setCardName(e.target.value)} autoComplete="cc-name" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="card-number" className={labelCls}>Card number</label>
                  <input {...FIELDS.createBooking.cardNumber} id="card-number" aria-label="Card number" className={inputCls} value={cardNumber} onChange={(e) => setCardNumber(formatCard(e.target.value))} inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" />
                </div>
                <div>
                  <label htmlFor="card-expiry" className={labelCls}>Expiry (MM/YY)</label>
                  <input {...FIELDS.createBooking.cardExpiry} id="card-expiry" aria-label="Expiry (MM/YY)" className={inputCls} value={expiry} onChange={(e) => setExpiry(formatExpiry(e.target.value))} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" />
                </div>
                <div>
                  <label htmlFor="card-cvc" className={labelCls}>Security code</label>
                  <input {...FIELDS.createBooking.cardCvc} id="card-cvc" aria-label="Security code" className={inputCls} value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="cc-csc" placeholder="CVC" />
                </div>
              </div>
            </section>

            <section className="border border-hairline rounded-3xl p-5 sm:p-6">
              <h2 className="text-lg font-bold text-navy">Cancellation policy</h2>
              <p className="text-sm font-semibold text-navy mt-2">{plan.name}</p>
              <p className="text-sm text-body mt-0.5">{plan.blurb}</p>
              {formError && (
                <p role="alert" className="mt-4 text-sm font-medium text-danger bg-danger-bg rounded-xl px-4 py-2.5">
                  {formError}
                </p>
              )}
              <button
                type="button"
                onClick={submit}
                disabled={book.isPending}
                className="mt-5 w-full sm:w-auto rounded-full bg-navy text-white text-[15px] font-semibold px-8 py-3 hover:bg-navy-hover disabled:opacity-50"
              >
                {book.isPending ? "Processing…" : `Complete booking · ${money(plan.quote.totalCents)}`}
              </button>
            </section>
          </div>

          <aside className="border border-hairline rounded-3xl overflow-hidden lg:sticky lg:top-24">
            {HOTEL_IMAGES[detail.data.hotel.imageKey] && (
              <img src={HOTEL_IMAGES[detail.data.hotel.imageKey]} alt={detail.data.hotel.name} className="w-full h-40 object-cover" />
            )}
            <div className="p-5">
              <div className="flex items-center gap-2">
                <Stars count={detail.data.hotel.stars} />
                <span className="text-xs text-dim">{detail.data.hotel.neighborhood}</span>
              </div>
              <h3 className="font-bold text-navy mt-1 leading-snug">{detail.data.hotel.name}</h3>
              <p className="text-sm text-body mt-2">
                {fmtLong(params.checkIn)} – {fmtLong(params.checkOut)}
              </p>
              <p className="text-sm text-body">{room.name} · {room.beds}</p>
              <p className="text-sm text-body">{plan.name}</p>
              <div className="border-t border-hairline mt-4 pt-4">
                <h4 className="text-sm font-bold text-navy mb-2">Price details</h4>
                <PriceBreakdown
                  nights={plan.quote.nights}
                  rooms={params.rooms}
                  subtotalCents={plan.quote.subtotalCents}
                  childFeeCents={plan.quote.childFeeCents}
                  children={params.children}
                  taxesCents={plan.quote.taxesCents}
                  totalCents={plan.quote.totalCents}
                />
              </div>
              <p className="text-sm mt-4 rounded-xl bg-badge-green-bg text-badge-green font-medium px-3.5 py-2.5">
                You'll earn {money(plan.quote.oneKeyEarnCents)} in OneKeyCash with this booking.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Confirmation
// ---------------------------------------------------------------------------

export function ConfirmationView({
  booking,
  balanceCents,
  onTrips,
  onHome,
}: {
  booking: Booking;
  balanceCents: number;
  onTrips: () => void;
  onHome: () => void;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10">
      <div className="text-center">
        <span className="inline-grid place-items-center w-16 h-16 rounded-full bg-badge-green">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 12.5l5 5L20 6.5" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <h1 className="text-3xl font-bold text-navy mt-4">You're all set, {booking.guestFirstName}!</h1>
        <p className="text-body mt-2">
          Your booking at <span className="font-semibold text-navy">{booking.hotelName}</span> is confirmed. A
          confirmation email is on its way to {booking.guestEmail}.
        </p>
        <p className="mt-4 inline-block rounded-full bg-cream px-4 py-2 text-sm">
          Itinerary # <span className="font-bold text-navy">{booking.itineraryNumber}</span>
        </p>
      </div>
      <div className="border border-hairline rounded-3xl p-5 sm:p-6 mt-8 text-sm space-y-2">
        <Row k="Hotel" v={booking.hotelName} />
        <Row k="Room" v={`${booking.roomTypeName} · ${booking.ratePlanName}`} />
        <Row k="Check-in" v={fmtLong(booking.checkIn)} />
        <Row k="Check-out" v={fmtLong(booking.checkOut)} />
        <Row k="Guests" v={`${booking.adults} adult${booking.adults === 1 ? "" : "s"}${booking.children > 0 ? `, ${booking.children} child${booking.children === 1 ? "" : "ren"}` : ""} · ${booking.rooms} room${booking.rooms === 1 ? "" : "s"}`} />
        <Row k="Guest" v={`${booking.guestFirstName} ${booking.guestLastName}`} />
        <Row k="Paid with" v={`Card ending in ${booking.cardLast4}`} />
        <Row k="Total paid" v={money(booking.totalCents)} bold />
        <Row k="OneKeyCash earned" v={`${money(booking.oneKeyEarnedCents)} (balance ${money(balanceCents)})`} />
      </div>
      <div className="flex flex-wrap gap-3 mt-6 justify-center">
        <button type="button" onClick={onTrips} className="rounded-full bg-navy text-white text-sm font-semibold px-6 py-3 hover:bg-navy-hover">
          See it in Trips
        </button>
        <button type="button" onClick={onHome} className="rounded-full border-2 border-navy text-navy text-sm font-semibold px-6 py-3 hover:bg-cream">
          Book another stay
        </button>
      </div>
    </div>
  );
}

function Row({ k, v, bold = false }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-6">
      <span className="text-dim">{k}</span>
      <span className={`text-right ${bold ? "font-bold text-navy" : "text-body"}`}>{v}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trips
// ---------------------------------------------------------------------------

export function TripsView({ onOpen, onHome }: { onOpen: (id: number) => void; onHome: () => void }) {
  const trips = useQuery({ queryKey: ["trips"], queryFn: () => api.listTrips({}) });
  if (trips.isPending) return <div className="mx-auto max-w-6xl px-4 py-16 text-dim text-sm">Loading your trips…</div>;
  if (trips.error || !trips.data)
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <p className="text-danger font-medium">Couldn't load your trips.</p>
        <button type="button" onClick={() => trips.refetch()} className="mt-3 rounded-full bg-navy text-white text-sm font-semibold px-6 py-2.5">Try again</button>
      </div>
    );
  const { trips: all, todayET } = trips.data;
  const upcoming = all.filter((b) => b.status === "confirmed" && b.checkIn >= todayET);
  const past = all.filter((b) => b.status === "confirmed" && b.checkIn < todayET);
  const cancelled = all.filter((b) => b.status === "cancelled");
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <h1 className="text-3xl font-bold text-navy">Trips</h1>
      {all.length === 0 && (
        <div className="text-center py-16">
          <p className="text-lg font-semibold text-navy">You have no trips yet</p>
          <p className="text-sm text-dim mt-1">When you book a stay, it will show up here.</p>
          <button type="button" onClick={onHome} className="mt-5 rounded-full bg-navy text-white text-sm font-semibold px-6 py-3 hover:bg-navy-hover">
            Start a search
          </button>
        </div>
      )}
      <TripGroup title="Upcoming trips" items={upcoming} onOpen={onOpen} />
      <TripGroup title="Past trips" items={past} onOpen={onOpen} />
      <TripGroup title="Cancelled" items={cancelled} onOpen={onOpen} />
    </div>
  );
}

function TripGroup({ title, items, onOpen }: { title: string; items: Booking[]; onOpen: (id: number) => void }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-navy mb-3">{title}</h2>
      <div className="space-y-3">
        {items.map((b) => {
          const hotelImg = HOTEL_IMAGES[b.hotelId];
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onOpen(b.id)}
              className="flex w-full text-left bg-white border border-hairline rounded-3xl overflow-hidden hover:shadow-[0_10px_36px_rgba(20,29,56,0.12)] transition-shadow"
            >
              {hotelImg && <img src={hotelImg} alt={b.hotelName} className="w-28 sm:w-44 shrink-0 object-cover" />}
              <span className="flex-1 p-4 min-w-0">
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-navy leading-snug">{b.hotelName}</span>
                  {b.status === "cancelled" ? (
                    <span className="rounded-full bg-danger-bg text-danger text-xs font-semibold px-2.5 py-0.5">Cancelled</span>
                  ) : (
                    <span className="rounded-full bg-badge-green-bg text-badge-green text-xs font-semibold px-2.5 py-0.5">Confirmed</span>
                  )}
                </span>
                <span className="block text-sm text-body mt-1">
                  {fmtRange(b.checkIn, b.checkOut)} · {b.roomTypeName}
                </span>
                <span className="block text-xs text-dim mt-0.5">
                  Itinerary # {b.itineraryNumber} · {b.rooms} room{b.rooms === 1 ? "" : "s"} · {b.adults + b.children} traveler{b.adults + b.children === 1 ? "" : "s"}
                </span>
              </span>
              <span className="p-4 text-right shrink-0">
                <span className="block font-bold text-navy">{money(b.totalCents)}</span>
                <span className="block text-xs text-dim">{policyLabel(b.policy)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Trip detail: cancel & change
// ---------------------------------------------------------------------------

export function TripDetailView({
  bookingId,
  onBack,
  onHome,
}: {
  bookingId: number;
  onBack: () => void;
  onHome: () => void;
}) {
  const trips = useQuery({ queryKey: ["trips"], queryFn: () => api.listTrips({}) });
  const booking = trips.data?.trips.find((b) => b.id === bookingId);
  const [panel, setPanel] = useState<"cancel" | "change" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (trips.isPending) return <div className="mx-auto max-w-4xl px-4 py-16 text-dim text-sm">Loading trip…</div>;
  if (!booking)
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <p className="text-body">That trip couldn't be found.</p>
        <button type="button" onClick={onBack} className="mt-3 text-sm font-semibold text-brand-blue hover:underline">← Back to Trips</button>
      </div>
    );

  const img = HOTEL_IMAGES[booking.hotelId];
  return (
    <div className="mx-auto max-w-4xl px-4 pt-4">
      <button type="button" onClick={onBack} className="text-sm font-semibold text-brand-blue hover:underline">
        ← All trips
      </button>
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <h1 className="text-2xl sm:text-3xl font-bold text-navy">{booking.hotelName}</h1>
        {booking.status === "cancelled" ? (
          <span className="rounded-full bg-danger-bg text-danger text-xs font-semibold px-3 py-1">Cancelled</span>
        ) : (
          <span className="rounded-full bg-badge-green-bg text-badge-green text-xs font-semibold px-3 py-1">Confirmed</span>
        )}
      </div>
      <p className="text-sm text-dim mt-1">
        Itinerary # {booking.itineraryNumber} · Booked for {booking.guestFirstName} {booking.guestLastName}
      </p>
      {img && <img src={img} alt={booking.hotelName} className="w-full h-56 sm:h-72 object-cover rounded-3xl mt-4" />}

      {notice && (
        <p role="status" className="mt-4 text-sm font-medium text-badge-green bg-badge-green-bg rounded-xl px-4 py-3">
          {notice}
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-4 mt-6">
        <section className="border border-hairline rounded-3xl p-5 text-sm space-y-2">
          <h2 className="font-bold text-navy text-base">Stay details</h2>
          <Row k="Check-in" v={fmtLong(booking.checkIn)} />
          <Row k="Check-out" v={fmtLong(booking.checkOut)} />
          <Row k="Room" v={booking.roomTypeName} />
          <Row k="Rate" v={`${booking.ratePlanName} (${policyLabel(booking.policy)})`} />
          <Row k="Rooms" v={String(booking.rooms)} />
          <Row k="Adults" v={String(booking.adults)} />
          <Row k="Children" v={String(booking.children)} />
          <Row k="Guest" v={`${booking.guestFirstName} ${booking.guestLastName}`} />
          <Row k="Email" v={booking.guestEmail} />
          <Row k="Phone" v={booking.guestPhone} />
          <Row k="Paid with" v={`Card ending in ${booking.cardLast4}`} />
        </section>
        <section className="border border-hairline rounded-3xl p-5">
          <h2 className="font-bold text-navy text-base mb-3">Price details</h2>
          <PriceBreakdown
            nights={booking.nights}
            rooms={booking.rooms}
            subtotalCents={booking.subtotalCents}
            childFeeCents={booking.childFeeCents}
            children={booking.children}
            taxesCents={booking.taxesCents}
            totalCents={booking.totalCents}
          />
          <p className="text-sm mt-4 text-body">
            OneKeyCash earned: <span className="font-semibold text-navy">{money(booking.oneKeyEarnedCents)}</span>
          </p>
          {booking.status === "cancelled" && booking.refundCents !== null && (
            <p className="text-sm mt-1 text-body">
              Refund applied: <span className="font-semibold text-navy">{money(booking.refundCents)}</span> to the card
              ending in {booking.cardLast4}
            </p>
          )}
        </section>
      </div>

      {booking.status === "confirmed" && (
        <div className="flex flex-wrap gap-3 mt-6">
          <button
            type="button"
            onClick={() => setPanel(panel === "change" ? null : "change")}
            aria-expanded={panel === "change"}
            className="rounded-full bg-navy text-white text-sm font-semibold px-6 py-3 hover:bg-navy-hover"
          >
            Change dates or room
          </button>
          <button
            type="button"
            onClick={() => setPanel(panel === "cancel" ? null : "cancel")}
            aria-expanded={panel === "cancel"}
            className="rounded-full border-2 border-danger text-danger text-sm font-semibold px-6 py-3 hover:bg-danger-bg"
          >
            Cancel booking
          </button>
        </div>
      )}

      {panel === "cancel" && booking.status === "confirmed" && (
        <CancelPanel
          booking={booking}
          onDone={(msg) => {
            setPanel(null);
            setNotice(msg);
          }}
        />
      )}
      {panel === "change" && booking.status === "confirmed" && trips.data && (
        <ChangePanel
          booking={booking}
          todayET={trips.data.todayET}
          onDone={(msg) => {
            setPanel(null);
            setNotice(msg);
          }}
          onHome={onHome}
        />
      )}
    </div>
  );
}

function CancelPanel({ booking, onDone }: { booking: Booking; onDone: (msg: string) => void }) {
  const preview = useQuery({
    queryKey: ["cancelPreview", booking.id],
    queryFn: () => api.previewCancellation({ bookingId: booking.id }),
  });
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const cancel = useMutation({
    mutationFn: async () => await api.cancelBooking({ bookingId: booking.id }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["trips"] });
      void queryClient.invalidateQueries({ queryKey: ["account"] });
      onDone(
        res.refundCents > 0
          ? `Booking cancelled. ${money(res.refundCents)} will be refunded to the card ending in ${booking.cardLast4}. OneKeyCash balance: ${money(res.oneKeyBalanceCents)}.`
          : `Booking cancelled. This rate is non-refundable, so no refund was issued. OneKeyCash balance: ${money(res.oneKeyBalanceCents)}.`,
      );
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Cancellation failed. Try again."),
  });
  return (
    <section className="border border-danger/40 rounded-3xl p-5 sm:p-6 mt-6" aria-label="Cancel booking">
      <h2 className="text-lg font-bold text-navy">Cancel this booking?</h2>
      {preview.isPending && <p className="text-sm text-dim mt-3">Calculating your refund…</p>}
      {preview.error && (
        <p role="alert" className="text-sm text-danger mt-3">
          {preview.error instanceof Error ? preview.error.message : "Couldn't calculate the refund."}
        </p>
      )}
      {preview.data && (
        <>
          <p className="text-sm font-medium text-navy mt-2">{preview.data.headline}</p>
          <div className="text-sm space-y-2 mt-4 max-w-md">
            <Row k="Total paid" v={money(preview.data.totalPaidCents)} />
            <Row k="Cancellation fee" v={preview.data.feeCents > 0 ? `-${money(preview.data.feeCents)}` : money(0)} />
            <Row k={`Refund to card ending in ${booking.cardLast4}`} v={money(preview.data.refundCents)} bold />
            {preview.data.oneKeyClawbackCents > 0 && (
              <Row k="OneKeyCash clawed back" v={`-${money(preview.data.oneKeyClawbackCents)}`} />
            )}
            {preview.data.deadlineDate && booking.policy !== "nonrefundable" && (
              <p className="text-xs text-dim pt-1">
                {booking.policy === "free"
                  ? `Free cancellation until the check-in date (${fmtShort(preview.data.deadlineDate)}).`
                  : `Full refund until ${fmtLong(preview.data.deadlineDate)}; after that the first night is charged.`}
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-danger bg-danger-bg rounded-xl px-4 py-2.5">{error}</p>
          )}
          <div className="flex flex-wrap gap-3 mt-5">
            <button
              type="button"
              onClick={() => cancel.mutate()}
              disabled={cancel.isPending}
              className="rounded-full bg-danger text-white text-sm font-semibold px-6 py-3 disabled:opacity-50"
            >
              {cancel.isPending ? "Cancelling…" : `Confirm cancellation · refund ${money(preview.data.refundCents)}`}
            </button>
          </div>
          <p className="text-xs text-dim mt-3">The refund shown here is exactly what confirming will apply.</p>
        </>
      )}
    </section>
  );
}

function ChangePanel({
  booking,
  todayET,
  onDone,
}: {
  booking: Booking;
  todayET: string;
  onDone: (msg: string) => void;
  onHome: () => void;
}) {
  const [checkIn, setCheckIn] = useState(booking.checkIn);
  const [checkOut, setCheckOut] = useState(booking.checkOut);
  const [roomId, setRoomId] = useState(booking.roomTypeId);
  const [planId, setPlanId] = useState(booking.ratePlanId);
  const [roomsCount, setRoomsCount] = useState(booking.rooms);
  const [calOpen, setCalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detail = useQuery({
    queryKey: ["hotel", booking.hotelId, { checkIn, checkOut, rooms: roomsCount, adults: booking.adults, children: booking.children }],
    queryFn: () =>
      api.getHotel({
        hotelId: booking.hotelId,
        checkIn,
        checkOut,
        rooms: roomsCount,
        adults: booking.adults,
        children: booking.children,
      }),
  });
  const roomOptions = detail.data?.rooms ?? [];
  const effectiveRoomId = roomOptions.some((r) => r.id === roomId) ? roomId : roomOptions[0]?.id;
  const planOptions = useMemo(
    () => roomOptions.find((r) => r.id === effectiveRoomId)?.plans ?? [],
    [roomOptions, effectiveRoomId],
  );
  const effectivePlanId = planOptions.some((p) => p.id === planId) ? planId : planOptions[0]?.id;

  const preview = useQuery({
    queryKey: ["changePreview", booking.id, effectiveRoomId, effectivePlanId, checkIn, checkOut, roomsCount],
    queryFn: () =>
      api.previewChange({
        bookingId: booking.id,
        roomTypeId: effectiveRoomId as string,
        ratePlanId: effectivePlanId as string,
        checkIn,
        checkOut,
        rooms: roomsCount,
      }),
    enabled: Boolean(effectiveRoomId && effectivePlanId),
  });

  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: async () =>
      await api.changeBooking({
        bookingId: booking.id,
        roomTypeId: effectiveRoomId as string,
        ratePlanId: effectivePlanId as string,
        checkIn,
        checkOut,
        rooms: roomsCount,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["trips"] });
      void queryClient.invalidateQueries({ queryKey: ["account"] });
      if (res.amountDueCents > 0)
        onDone(`Booking changed. ${money(res.amountDueCents)} was charged to the card ending in ${booking.cardLast4}. New total: ${money(res.booking.totalCents)}.`);
      else if (res.refundCents > 0)
        onDone(`Booking changed. ${money(res.refundCents)} will be refunded to the card ending in ${booking.cardLast4}. New total: ${money(res.booking.totalCents)}.`);
      else onDone(`Booking changed. New total: ${money(res.booking.totalCents)} — no charge or refund was needed.`);
    },
    onError: (e) => setError(e instanceof Error ? e.message : "The change didn't go through. Try again."),
  });

  const unchanged =
    checkIn === booking.checkIn &&
    checkOut === booking.checkOut &&
    effectiveRoomId === booking.roomTypeId &&
    effectivePlanId === booking.ratePlanId &&
    roomsCount === booking.rooms;

  return (
    <section className="border border-hairline rounded-3xl p-5 sm:p-6 mt-6" aria-label="Change booking">
      <h2 className="text-lg font-bold text-navy">Change dates or room</h2>
      <div className="grid sm:grid-cols-2 gap-4 mt-4 max-w-2xl">
        <div>
          <span className={labelCls}>Dates</span>
          <button
            type="button"
            aria-expanded={calOpen}
            onClick={() => setCalOpen((v) => !v)}
            className="w-full border border-hairline rounded-xl px-3.5 py-2.5 text-sm text-navy text-left bg-white"
          >
            {fmtShort(checkIn)} - {fmtShort(checkOut)}
          </button>
        </div>
        <div>
          <span className={labelCls}>Rooms</span>
          <div className="border border-hairline rounded-xl px-2">
            <Stepper label="Rooms" sub="" value={roomsCount} min={1} max={8} onChange={setRoomsCount} />
          </div>
        </div>
        <div>
          <label htmlFor="change-room" className={labelCls}>Room type</label>
          <select
            id="change-room" aria-label="Room type"
            className={inputCls}
            value={effectiveRoomId ?? ""}
            onChange={(e) => setRoomId(e.target.value)}
          >
            {roomOptions.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="change-plan" className={labelCls}>Rate plan</label>
          <select
            id="change-plan" aria-label="Rate plan"
            className={inputCls}
            value={effectivePlanId ?? ""}
            onChange={(e) => setPlanId(e.target.value)}
          >
            {planOptions.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>
      {calOpen && (
        <div className="mt-3 border border-hairline rounded-2xl p-4 max-w-2xl">
          <Calendar
            checkIn={checkIn}
            checkOut={checkOut}
            minDate={todayET}
            onDone={(ci, co) => {
              setCheckIn(ci);
              setCheckOut(co);
              setCalOpen(false);
            }}
          />
        </div>
      )}
      {detail.error && (
        <p role="alert" className="text-sm text-danger mt-3">
          {detail.error instanceof Error ? detail.error.message : "Couldn't price that change."}
        </p>
      )}
      {preview.data && !unchanged && (
        <div className="text-sm space-y-2 mt-5 max-w-md">
          <Row k="Current total" v={money(preview.data.oldTotalCents)} />
          <Row k="New total" v={money(preview.data.quote.totalCents)} />
          {preview.data.amountDueCents > 0 && (
            <Row k={`Due now (card ending in ${booking.cardLast4})`} v={money(preview.data.amountDueCents)} bold />
          )}
          {preview.data.differenceCents < 0 && (
            <Row k="Refund to your card" v={money(preview.data.refundCents)} bold />
          )}
          {preview.data.differenceCents < 0 && preview.data.refundCents === 0 && (
            <p className="text-xs text-dim">
              Under the original booking's {booking.ratePlanName} rate, a cheaper change doesn't refund the difference.
            </p>
          )}
        </div>
      )}
      {unchanged && <p className="text-sm text-dim mt-4">Pick new dates, a different room, or a different rate to see the price difference.</p>}
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-danger bg-danger-bg rounded-xl px-4 py-2.5">{error}</p>
      )}
      <button
        type="button"
        disabled={unchanged || !preview.data || change.isPending}
        onClick={() => change.mutate()}
        className="mt-5 rounded-full bg-navy text-white text-sm font-semibold px-6 py-3 hover:bg-navy-hover disabled:opacity-40"
      >
        {change.isPending ? "Applying change…" : "Confirm change"}
      </button>
    </section>
  );
}

// ---------------------------------------------------------------------------
// OneKeyCash account
// ---------------------------------------------------------------------------

export function AccountView() {
  const account = useQuery({ queryKey: ["account"], queryFn: () => api.getAccount({}) });
  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <h1 className="text-3xl font-bold text-navy">OneKeyCash</h1>
      {account.isPending && <p className="text-dim text-sm py-10">Loading your balance…</p>}
      {account.error && <p className="text-danger font-medium py-6">Couldn't load your OneKeyCash account.</p>}
      {account.data && (
        <>
          <div className="bg-navy text-white rounded-3xl p-6 mt-5">
            <p className="text-sm text-white/70">Available balance</p>
            <p className="text-4xl font-bold mt-1">{money(account.data.balanceCents)}</p>
            <p className="text-sm text-white/70 mt-2">Earn 2% in OneKeyCash on the room rate of every booking. Cancelling claws back the earnings tied to the refunded amount.</p>
          </div>
          <h2 className="text-lg font-bold text-navy mt-8 mb-3">Activity</h2>
          {account.data.entries.length === 0 && (
            <p className="text-sm text-dim">No activity yet. Book a stay to start earning.</p>
          )}
          <ul className="divide-y divide-hairline border border-hairline rounded-3xl overflow-hidden">
            {account.data.entries.map((e) => (
              <li key={e.id} className="flex items-center gap-4 px-5 py-3.5 bg-white">
                <span
                  className={`grid place-items-center w-9 h-9 rounded-full text-xs font-bold shrink-0 ${
                    e.amountCents >= 0 ? "bg-badge-green-bg text-badge-green" : "bg-danger-bg text-danger"
                  }`}
                >
                  {e.kind === "earn" ? "+2%" : e.kind === "clawback" ? "−" : "±"}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm text-body">{e.note}</span>
                  <span className="block text-xs text-dim">
                    {e.itineraryNumber ? `Itinerary # ${e.itineraryNumber} · ` : ""}
                    {new Date(e.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </span>
                <span className={`font-semibold ${e.amountCents >= 0 ? "text-badge-green" : "text-danger"}`}>
                  {e.amountCents >= 0 ? "+" : "−"}{money(Math.abs(e.amountCents))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
