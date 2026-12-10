const formats = new Map<string, Intl.NumberFormat>();

/** Formats backend minor units (EGP piastres) for display. */
export function money(minorUnits: number, currency = "EGP") {
  let format = formats.get(currency);
  if (!format) {
    format = new Intl.NumberFormat("en", { style: "currency", currency });
    formats.set(currency, format);
  }
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(minorUnits / 10 ** digits);
}
