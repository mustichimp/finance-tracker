import type { Cents } from '../types/domain';

export function toCents(value: number): Cents {
  if (!Number.isSafeInteger(value)) throw new RangeError(`Not integer cents: ${value}`);
  return value as Cents;
}

const AMOUNT = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/;

/** "50" -> 5000, "50.5" -> 5050. Null if invalid or not positive. No float parsing of decimals. */
export function parseAmount(input: string): Cents | null {
  const text = input.trim();
  if (!AMOUNT.test(text)) return null;
  const [whole = '', fraction = ''] = text.replaceAll(',', '').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents > 0 ? toCents(cents) : null;
}

const formatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatCents = (cents: number): string => formatter.format(cents / 100);

export const sumCents = (values: readonly number[]): Cents =>
  toCents(values.reduce((sum, value) => sum + value, 0));
