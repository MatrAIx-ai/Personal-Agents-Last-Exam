import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import {
HERO_IMAGE,
HOTEL_IMAGES,
diffDays,
fmtLong,
money,
moneyShort,
ratingWord,
type Booking,
type HotelCardData,
type SearchParams,
} from "./lib";
import {
FeaturedCard,
Footer,
Header,
HotelCard,
RatingBadge,
SearchWidget,
Stars,
} from "./components";
import { AccountView, CheckoutView, ConfirmationView, TripDetailView, TripsView } from "./flows";

export type View =
  | { name: "home" }
  | { name: "results"; params: SearchParams; sort: SortKey }
  | { name: "hotel"; hotelId: string; params: SearchParams }
  | { name: "checkout"; hotelId: string; roomId: string; planId: string; params: SearchParams }
  | { name: "confirmation"; booking: Booking }
  | { name: "trips" }
  | { name: "trip"; bookingId: number }
  | { name: "account" };

export type SortKey = "recommended" | "priceAsc" | "priceDesc" | "rating";

export function App() {
  const [view, setView] = useState<View>({ name: "home" });
  const tripsQuery = useQuery({ queryKey: ["trips"], queryFn: () => api.listTrips({}) });
  const balance = tripsQuery.data?.oneKeyBalanceCents ?? 0;

  const goHome = () => setView({ name: "home" });
  const goTrips = () => setView({ name: "trips" });
  const goAccount = () => setView({ name: "account" });
  const search = (params: SearchParams) => setView({ name: "results", params, sort: "recommended" });
  const openHotel = (hotelId: string, params: SearchParams) => setView({ name: "hotel", hotelId, params });

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Header balanceCents={balance} onHome={goHome} onTrips={goTrips} onAccount={goAccount} />
      <main className="flex-1 w-full">
        {view.name === "home" && <HomeView onSearch={search} onHotel={openHotel} />}
        {view.name === "results" && (
          <ResultsView
            params={view.params}
            sort={view.sort}
            onSort={(sort) => setView({ name: "results", params: view.params, sort })}
            onSearch={search}
            onHotel={openHotel}
          />
        )}
        {view.name === "hotel" && (
          <HotelView
            hotelId={view.hotelId}
            params={view.params}
            onSearch={(p) => setView({ name: "hotel", hotelId: view.hotelId, params: p })}
            onBack={() => setView({ name: "results", params: view.params, sort: "recommended" })}
            onReserve={(roomId, planId) =>
              setView({ name: "checkout", hotelId: view.hotelId, roomId, planId, params: view.params })
            }
          />
        )}
        {view.name === "checkout" && (
          <CheckoutView
            hotelId={view.hotelId}
            roomId={view.roomId}
            planId={view.planId}
            params={view.params}
            onBack={() => setView({ name: "hotel", hotelId: view.hotelId, params: view.params })}
            onConfirmed={(booking) => setView({ name: "confirmation", booking })}
          />
        )}
        {view.name === "confirmation" && (
          <ConfirmationView
            booking={view.booking}
            balanceCents={balance}
            onTrips={goTrips}
            onHome={goHome}
          />
        )}
        {view.name === "trips" && (
          <TripsView onOpen={(bookingId) => setView({ name: "trip", bookingId })} onHome={goHome} />
        )}
        {view.name === "trip" && (
          <TripDetailView bookingId={view.bookingId} onBack={goTrips} onHome={goHome} />
        )}
        {view.name === "account" && <AccountView />}
      </main>
      <Footer onHome={goHome} onTrips={goTrips} onAccount={goAccount} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

function HomeView({
  onSearch,
  onHotel,
}: {
  onSearch: (p: SearchParams) => void;
  onHotel: (hotelId: string, p: SearchParams) => void;
}) {
  const home = useQuery({ queryKey: ["home"], queryFn: () => api.getHome({}) });
  if (home.isPending) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-dim text-sm">Loading…</div>;
  }
  if (home.error || !home.data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <p className="text-danger font-medium">Something went wrong loading the page.</p>
        <button
          type="button"
          onClick={() => home.refetch()}
          className="mt-3 rounded-full bg-navy text-white text-sm font-semibold px-6 py-2.5"
        >
          Try again
        </button>
      </div>
    );
  }
  const { todayET, destinations, defaultSearch, featured } = home.data;
  const defaultParams: SearchParams = {
    destinationLabel: "Washington, DC, United States of America",
    neighborhood: null,
    ...defaultSearch,
  };
  const promos = [
    { title: "Save 25% or more on select stays", sub: "Member prices on Washington, DC hotels", cta: "See deals" },
    { title: "Stay near the National Mall", sub: "Capitol Hill and Downtown favorites", cta: "See deals" },
    { title: "Earn OneKeyCash on every booking", sub: "2% back on the room rate, every stay", cta: "See deals" },
  ];
  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <div className="relative">
          <img
            src={HERO_IMAGE}
            alt="Aerial view of the Washington Monument and the National Mall in Washington, DC"
            className="w-full h-56 sm:h-72 object-cover rounded-3xl"
          />
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-t from-navy/50 via-transparent to-transparent" />
          <h1 className="absolute left-5 bottom-16 sm:bottom-20 text-white text-2xl sm:text-4xl font-bold drop-shadow">
            Washington, DC stays, sorted
          </h1>
        </div>
        <div className="relative -mt-12 sm:-mt-14 px-0 sm:px-6">
          <SearchWidget initial={defaultParams} todayET={todayET} destinations={destinations} onSearch={onSearch} />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 mt-12">
        <h2 className="text-xl font-bold text-navy">Shop the sale</h2>
        <div className="grid sm:grid-cols-3 gap-4 mt-4">
          {promos.map((p) => (
            <div key={p.title} className="bg-cream rounded-3xl p-6 flex flex-col">
              <h3 className="text-lg font-bold text-navy leading-snug">{p.title}</h3>
              <p className="text-sm text-body mt-1">{p.sub}</p>
              <button
                type="button"
                onClick={() => onSearch(defaultParams)}
                className="mt-4 self-start rounded-full bg-navy text-white text-sm font-semibold px-5 py-2 hover:bg-navy-hover"
              >
                {p.cta}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 mt-12">
        <h2 className="text-xl font-bold text-navy">Top-rated stays in Washington, DC</h2>
        <p className="text-sm text-dim mt-1">
          Showing deals for: {defaultSearch.checkIn} – {defaultSearch.checkOut} · 3 nights
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {featured.map((h) => (
            <FeaturedCard key={h.id} hotel={h} onSelect={() => onHotel(h.id, defaultParams)} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Search results
// ---------------------------------------------------------------------------

function ResultsView({
  params,
  sort,
  onSort,
  onSearch,
  onHotel,
}: {
  params: SearchParams;
  sort: SortKey;
  onSort: (s: SortKey) => void;
  onSearch: (p: SearchParams) => void;
  onHotel: (hotelId: string, p: SearchParams) => void;
}) {
  const home = useQuery({ queryKey: ["home"], queryFn: () => api.getHome({}) });
  const results = useQuery({
    queryKey: ["search", params, sort],
    queryFn: () =>
      api.searchHotels({
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        rooms: params.rooms,
        adults: params.adults,
        children: params.children,
        neighborhood: params.neighborhood,
        sort,
      }),
  });
  const nights = diffDays(params.checkIn, params.checkOut);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      {home.data && (
        <SearchWidget
          initial={params}
          todayET={home.data.todayET}
          destinations={home.data.destinations}
          onSearch={onSearch}
          showTabs={false}
        />
      )}
      <div className="flex flex-wrap items-end justify-between gap-3 mt-8 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">
            {params.neighborhood ? `${params.neighborhood}, Washington` : "Washington, DC"}
          </h1>
          <p className="text-sm text-dim mt-0.5">
            {results.data ? `${results.data.hotels.length} properties` : "Searching…"} · {fmtLong(params.checkIn)} –{" "}
            {fmtLong(params.checkOut)} · {params.adults + params.children} traveler
            {params.adults + params.children === 1 ? "" : "s"}, {params.rooms} room{params.rooms === 1 ? "" : "s"}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-body">
          Sort by
          <select
            aria-label="Sort results"
            value={sort}
            onChange={(e) => onSort(e.target.value as SortKey)}
            className="border border-hairline rounded-full px-3 py-2 text-sm text-navy bg-white"
          >
            <option value="recommended">Recommended</option>
            <option value="priceAsc">Price: low to high</option>
            <option value="priceDesc">Price: high to low</option>
            <option value="rating">Guest rating</option>
          </select>
        </label>
      </div>
      {results.isPending && <p className="text-dim text-sm py-10">Loading properties…</p>}
      {results.error && (
        <p role="alert" className="text-danger font-medium py-6">
          {results.error instanceof Error ? results.error.message : "Search failed. Try again."}
        </p>
      )}
      {results.data && results.data.hotels.length === 0 && (
        <p className="text-body py-10">No properties match that search. Try different dates or a wider area.</p>
      )}
      <div className="space-y-4">
        {results.data?.hotels.map((h: HotelCardData) => (
          <HotelCard key={h.id} hotel={h} nights={nights} rooms={params.rooms} onSelect={() => onHotel(h.id, params)} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hotel detail
// ---------------------------------------------------------------------------

function policyBadge(policy: "free" | "partial" | "nonrefundable") {
  if (policy === "free")
    return <span className="inline-block rounded-full bg-badge-green-bg text-badge-green text-xs font-semibold px-2.5 py-1">Free cancellation</span>;
  if (policy === "partial")
    return <span className="inline-block rounded-full bg-[#fdf3d7] text-[#7a5b00] text-xs font-semibold px-2.5 py-1">Partially refundable</span>;
  return <span className="inline-block rounded-full bg-[#f1f2f6] text-body text-xs font-semibold px-2.5 py-1">Non-refundable</span>;
}

function HotelView({
  hotelId,
  params,
  onSearch,
  onBack,
  onReserve,
}: {
  hotelId: string;
  params: SearchParams;
  onSearch: (p: SearchParams) => void;
  onBack: () => void;
  onReserve: (roomId: string, planId: string) => void;
}) {
  const home = useQuery({ queryKey: ["home"], queryFn: () => api.getHome({}) });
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
  const nights = diffDays(params.checkIn, params.checkOut);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <button type="button" onClick={onBack} className="text-sm font-semibold text-brand-blue hover:underline">
        ← See all properties
      </button>
      {home.data && (
        <div className="mt-3">
          <SearchWidget
            initial={params}
            todayET={home.data.todayET}
            destinations={home.data.destinations}
            onSearch={onSearch}
            showTabs={false}
          />
        </div>
      )}
      {detail.isPending && <p className="text-dim text-sm py-10">Loading property…</p>}
      {detail.error && (
        <p role="alert" className="text-danger font-medium py-6">
          {detail.error instanceof Error ? detail.error.message : "Couldn't load this property."}
        </p>
      )}
      {detail.data && (
        <>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Stars count={detail.data.hotel.stars} />
                <span className="text-xs text-dim">{detail.data.hotel.neighborhood}</span>
              </div>
              <h1 className="text-3xl font-bold text-navy mt-1">{detail.data.hotel.name}</h1>
              <p className="text-sm text-dim mt-1">{detail.data.hotel.address}</p>
            </div>
            <RatingBadge rating={detail.data.hotel.rating} reviews={detail.data.hotel.reviews} />
          </div>
          {HOTEL_IMAGES[detail.data.hotel.imageKey] && (
            <img
              src={HOTEL_IMAGES[detail.data.hotel.imageKey]}
              alt={detail.data.hotel.name}
              className="w-full h-64 sm:h-96 object-cover rounded-3xl mt-4"
            />
          )}
          <p className="text-body mt-4 max-w-3xl">{detail.data.hotel.blurb}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            {detail.data.hotel.amenities.map((a) => (
              <span key={a} className="rounded-full border border-hairline px-3 py-1 text-xs text-body">{a}</span>
            ))}
          </div>

          <h2 className="text-xl font-bold text-navy mt-10 mb-1">Choose your room</h2>
          <p className="text-sm text-dim">
            {nights} night{nights === 1 ? "" : "s"} · {params.rooms} room{params.rooms === 1 ? "" : "s"} ·{" "}
            {params.adults} adult{params.adults === 1 ? "" : "s"}
            {params.children > 0 ? `, ${params.children} child${params.children === 1 ? "" : "ren"}` : ""} · Prices include taxes in the total
            {params.children > 0 ? " · Children are charged $25.00 per child per night" : ""}
          </p>
          <div className="space-y-5 mt-4">
            {detail.data.rooms.map((room) => (
              <article key={room.id} className="border border-hairline rounded-3xl overflow-hidden">
                <div className="p-5 pb-3">
                  <h3 className="text-lg font-bold text-navy">{room.name}</h3>
                  <p className="text-sm text-body mt-0.5">
                    {room.beds} · {room.sizeSqFt} sq ft · Sleeps {room.maxGuests}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                    {room.amenities.map((a) => (
                      <span key={a} className="text-xs text-dim flex items-center gap-1">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M4 12.5l5 5L20 6.5" stroke="#1e7a46" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-hairline border-t border-hairline">
                  {room.plans.map((plan) => (
                    <div key={plan.id} className="flex flex-col md:flex-row md:items-center gap-3 p-5">
                      <div className="flex-1 min-w-0">
                        {policyBadge(plan.policy)}
                        <p className="text-sm font-semibold text-navy mt-2">{plan.name}</p>
                        <p className="text-sm text-body mt-0.5 max-w-xl">{plan.blurb}</p>
                        <p className="text-xs text-dim mt-1">
                          Earn {money(plan.quote.oneKeyEarnCents)} in OneKeyCash with this rate
                        </p>
                      </div>
                      <div className="md:text-right shrink-0">
                        <p className="text-2xl font-bold text-navy">{moneyShort(plan.nightlyAvgCents)}</p>
                        <p className="text-xs text-dim">per night</p>
                        <p className="text-sm text-body">{money(plan.quote.totalCents)} total</p>
                        <p className="text-xs text-dim">incl. {money(plan.quote.taxesCents)} taxes</p>
                        <button
                          type="button"
                          onClick={() => onReserve(room.id, plan.id)}
                          aria-label={`Reserve ${room.name} at the ${plan.name} rate`}
                          className="mt-2 rounded-full bg-navy text-white text-sm font-semibold px-6 py-2.5 hover:bg-navy-hover"
                        >
                          Reserve
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
          {detail.data.rooms.length === 0 && (
            <p className="text-body py-6">
              No room at this property sleeps {params.adults + params.children} travelers in {params.rooms} room
              {params.rooms === 1 ? "" : "s"}. Add a room or split the party.
            </p>
          )}
          <p className="text-xs text-dim mt-6">
            {ratingWord(detail.data.hotel.rating)} · {detail.data.hotel.rating.toFixed(1)}/10 from{" "}
            {detail.data.hotel.reviews.toLocaleString("en-US")} reviews
          </p>
        </>
      )}
    </div>
  );
}
