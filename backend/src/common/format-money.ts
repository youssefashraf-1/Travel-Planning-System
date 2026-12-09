import { minorUnitDigits } from '../exchange-rates/exchange-rates.service';

/** Formats minor units with the currency's own number of decimals, e.g. "14000.00 EGP". */
export function formatMoney(minorUnits: number, currency: string): string {
  const digits = minorUnitDigits(currency);
  return `${(minorUnits / 10 ** digits).toFixed(digits)} ${currency}`;
}
