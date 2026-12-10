import { cabinOptions, passengerError } from "./flight-search";
import { stayError } from "./hotels";

export type HotelStay = { checkIn: string; checkOut: string; guests: string; rooms: string };

export const actionLabels = {
  "book-flight": "Book flight",
  "book-hotel": "Book hotel",
  "review-stay": "Review stay",
  "write-post": "Write a post",
} as const;

export type AccountAction = keyof typeof actionLabels;

export function isAccountAction(action: string): action is AccountAction {
  return Object.hasOwn(actionLabels, action);
}

export function actionPath(action: AccountAction, id?: string, returnId?: string, flightOptions?: {
  party?: string;
  cabin?: string;
}, stay?: HotelStay) {
  const query = new URLSearchParams();
  if (id) query.set("id", id);
  if (action === "book-flight") {
    if (returnId) query.set("returnId", returnId);
    if (flightOptions?.party) query.set("party", flightOptions.party);
    if (flightOptions?.cabin) query.set("cabin", flightOptions.cabin);
  }
  if (action === "book-hotel" && stay) {
    query.set("checkIn", stay.checkIn);
    query.set("checkOut", stay.checkOut);
    query.set("guests", stay.guests);
    query.set("rooms", stay.rooms);
  }
  return `/continue/${action}${query.size ? `?${query}` : ""}`;
}

export function safeReturnPath(value: unknown) {
  if (typeof value !== "string" || value.length > 220) return undefined;
  if (/^\/(flight|hotel)-bookings\/[a-f\d]{24}$/i.test(value)) return value;
  if (/^\/(trips|explore)\/[a-f\d]{24}$/i.test(value) || value === "/trips") return value;
  if (/^\/(community\/posts|community\/edit|authors|hotels)\/[a-f\d]{24}$/i.test(value)) return value;
  if (value === "/community/new" || value === "/community/mine") return value;
  if (value === "/manage/airline" || value === "/manage/hotel" || /^\/manage\/airline\/flights\/[a-f\d]{24}$/i.test(value)) return value;
  if (value === "/notifications" || value === "/favourites" || /^\/admin(\?tab=(accounts|providers|bookings|reports|audit|analytics))?$/.test(value)) return value;
  if (/^\/bookings\/(flights|hotels)(\?group=(upcoming|past|cancelled)(&page=\d{1,4})?)?$/.test(value)) return value;
  if (!value.startsWith("/continue/")) return undefined;
  const url = new URL(value, "https://atlas.invalid");
  if (url.origin !== "https://atlas.invalid" || url.hash) return undefined;
  const action = url.pathname.slice("/continue/".length);
  if (!isAccountAction(action)) return undefined;
  const id = url.searchParams.get("id");
  if (action === "write-post") return id === null ? actionPath(action) : undefined;
  if (!id || !/^[a-f\d]{24}$/i.test(id)) return undefined;
  if (action === "book-hotel") {
    const stay = ["checkIn", "checkOut", "guests", "rooms"].map((key) => url.searchParams.get(key) ?? "");
    if ([...url.searchParams.keys()].some((key) => !["id", "checkIn", "checkOut", "guests", "rooms"].includes(key))) return undefined;
    if (stay.some(Boolean) && stayError(stay[0], stay[1], stay[2], stay[3])) return undefined;
    return actionPath(action, id, undefined, undefined, stay.some(Boolean)
      ? { checkIn: stay[0], checkOut: stay[1], guests: stay[2], rooms: stay[3] } : undefined);
  }
  const returnId = url.searchParams.get("returnId");
  if (returnId !== null && (action !== "book-flight" || !/^[a-f\d]{24}$/i.test(returnId) || returnId.toLowerCase() === id.toLowerCase())) return undefined;
  const party = url.searchParams.get("party");
  const cabin = url.searchParams.get("cabin");
  if (party !== null) {
    const parts = party.split(",");
    if (action !== "book-flight" || parts.length !== 3 || party.length > 50 || passengerError(parts[0], parts[1], parts[2])) return undefined;
  }
  if (cabin !== null && (action !== "book-flight" || !cabinOptions.some(([key]) => key === cabin))) return undefined;
  return actionPath(action, id, returnId ?? undefined, { party: party ?? undefined, cabin: cabin ?? undefined });
}

export function loginPath(returnTo?: string, expired = false) {
  const params = new URLSearchParams();
  if (returnTo) params.set("returnTo", returnTo);
  if (expired) params.set("reason", "expired");
  return params.size ? `/login?${params}` : "/login";
}

export function flightOptionsFromSearch(search: URLSearchParams) {
  const adults = search.get("adults") ?? "1";
  const children = search.get("children") ?? "0";
  const infants = search.get("infants") ?? "0";
  const cabin = search.get("cabinClass");
  return {
    party: passengerError(adults, children, infants) ? undefined : [adults, children, infants].map(Number).join(","),
    cabin: cabinOptions.find(([key]) => key === cabin)?.[0],
  };
}
