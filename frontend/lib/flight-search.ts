export const cabinOptions = [
  ["economy", "Economy"],
  ["premium_economy", "Premium economy"],
  ["business", "Business"],
  ["first", "First"],
] as const;

export const sortOptions = [
  ["price", "Price · lowest first"],
  ["duration", "Duration · shortest first"],
  ["departureTime", "Departure time · earliest first"],
] as const;

export const fare = new Intl.NumberFormat("en", { style: "currency", currency: "EGP" });

export function duration(minutes: number) {
  const rounded = Math.round(minutes);
  return `${Math.floor(rounded / 60)}h ${rounded % 60}m`;
}

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const instant = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
}

export function priceRange(minimum: string, maximum: string) {
  const parse = (value: string) => {
    if (!value) return undefined;
    if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return NaN;
    const [whole, fraction = ""] = value.split(".");
    const minor = Number(whole + fraction.padEnd(2, "0"));
    return Number.isSafeInteger(minor) ? minor : NaN;
  };
  const min = parse(minimum);
  const max = parse(maximum);
  if (Number.isNaN(min) || Number.isNaN(max)) {
    return { error: "Enter non-negative prices in EGP with up to two decimal places." };
  }
  if (min !== undefined && max !== undefined && min > max) {
    return { error: "Minimum price cannot exceed maximum price." };
  }
  return { min, max };
}

export type SearchValues = {
  from: string;
  to: string;
  date: string;
  returnDate: string;
  trip: string;
  adults: string;
  children: string;
  infants: string;
  cabinClass: string;
  minPrice: string;
  maxPrice: string;
  sortBy: string;
};

export const searchDefaults: SearchValues = {
  from: "", to: "", date: "", returnDate: "", trip: "one_way",
  adults: "1", children: "0", infants: "0", cabinClass: "", minPrice: "", maxPrice: "", sortBy: "price",
};

export function passengerError(adults: string, children: string, infants: string) {
  const values = [adults, children, infants];
  const [a, c, i] = values.map(Number);
  if (values.some((value) => !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) || !Number.isSafeInteger(a + c)) {
    return "Enter whole passenger counts.";
  }
  if (a < 1) return "Select at least one adult.";
  if (i > a) return "Select no more than one infant per adult.";
  return "";
}
