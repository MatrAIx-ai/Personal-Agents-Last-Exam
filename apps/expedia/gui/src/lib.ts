import type { ApiResponse } from "./api";
import { api } from "./api";

import heroImg from "./assets/hero.jpg";
import willardImg from "./assets/willard.jpg";
import hayAdamsImg from "./assets/hay-adams.jpg";
import fourSeasonsImg from "./assets/four-seasons.jpg";
import ritzCarltonImg from "./assets/ritz-carlton.jpg";
import waldorfImg from "./assets/waldorf.jpg";
import watergateImg from "./assets/watergate.jpg";
import jeffersonImg from "./assets/jefferson.jpg";
import hotelWashingtonImg from "./assets/hotel-washington.jpg";
import hyattRegencyImg from "./assets/hyatt-regency.jpg";
import marriottMetroImg from "./assets/marriott-metro.jpg";
import darcyImg from "./assets/darcy.jpg";
import hiltonWharfImg from "./assets/hilton-wharf.jpg";
import kimptonBannekerImg from "./assets/kimpton-banneker.jpg";
import citizenmImg from "./assets/citizenm.jpg";
import hamptonNomaImg from "./assets/hampton-noma.jpg";
import holidayInnCapitolImg from "./assets/holiday-inn-capitol.jpg";

export const HERO_IMAGE = heroImg;

export const HOTEL_IMAGES: Record<string, string> = {
  willard: willardImg,
  "hay-adams": hayAdamsImg,
  "four-seasons": fourSeasonsImg,
  "ritz-carlton": ritzCarltonImg,
  waldorf: waldorfImg,
  watergate: watergateImg,
  jefferson: jeffersonImg,
  "hotel-washington": hotelWashingtonImg,
  "hyatt-regency": hyattRegencyImg,
  "marriott-metro": marriottMetroImg,
  darcy: darcyImg,
  "hilton-wharf": hiltonWharfImg,
  "kimpton-banneker": kimptonBannekerImg,
  citizenm: citizenmImg,
  "hampton-noma": hamptonNomaImg,
  "holiday-inn-capitol": holidayInnCapitolImg,
};

export type HomeData = ApiResponse<typeof api, "getHome">;
export type HotelCardData = HomeData["featured"][number];
export type HotelDetail = ApiResponse<typeof api, "getHotel">;
export type RoomDetail = HotelDetail["rooms"][number];
export type PlanDetail = RoomDetail["plans"][number];
export type Booking = ApiResponse<typeof api, "listTrips">["trips"][number];
export type CancelPreview = ApiResponse<typeof api, "previewCancellation">;
export type ChangePreview = ApiResponse<typeof api, "previewChange">;
export type Account = ApiResponse<typeof api, "getAccount">;

export interface SearchParams {
  destinationLabel: string;
  neighborhood: string | null;
  checkIn: string;
  checkOut: string;
  rooms: number;
  adults: number;
  children: number;
}

export function money(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
}

/** Expedia list prices are whole dollars: $389 rather than $389.00. */
export function moneyShort(cents: number): string {
  if (cents % 100 === 0) return `$${(cents / 100).toLocaleString("en-US")}`;
  return money(cents);
}

export function parseDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

export function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDate(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return toDateStr(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "Thu, Dec 3" */
export function fmtShort(dateStr: string): string {
  const d = parseDate(dateStr);
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Thursday, December 3, 2026" */
export function fmtLong(dateStr: string): string {
  const d = parseDate(dateStr);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `${days[d.getUTCDay()]}, ${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** "Dec 3 - Dec 9" or "Dec 30 - Jan 2" */
export function fmtRange(checkIn: string, checkOut: string): string {
  const a = parseDate(checkIn);
  const b = parseDate(checkOut);
  const left = `${MONTHS[a.getUTCMonth()]} ${a.getUTCDate()}`;
  const right =
    a.getUTCMonth() === b.getUTCMonth()
      ? `${b.getUTCDate()}`
      : `${MONTHS[b.getUTCMonth()]} ${b.getUTCDate()}`;
  return `${left} - ${right}`;
}

export function monthLabel(year: number, month: number): string {
  return `${MONTHS_LONG[month]} ${year}`;
}

export function ratingWord(rating: number): string {
  if (rating >= 9) return "Wonderful";
  if (rating >= 8.5) return "Excellent";
  if (rating >= 8) return "Very good";
  return "Good";
}

export function policyLabel(policy: Booking["policy"]): string {
  if (policy === "free") return "Free cancellation";
  if (policy === "partial") return "Partially refundable";
  return "Non-refundable";
}
