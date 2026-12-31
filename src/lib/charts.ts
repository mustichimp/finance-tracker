import type {
  Cents, FlowCategory, Period, PieSlice, Posting, Subcategory, SubcategoryId,
} from '../types/domain';
import { categoryTotal } from './ledger';
import { sumCents } from './money';

export const OTHER_KEY = '__other__';

/** Top N subcategories by amount; the rest merge into "Other". Stable tie-break by name, id. */
export function topWithOther(
  totals: ReadonlyMap<SubcategoryId, Cents>,
  subcategories: readonly Subcategory[],
  limit = 5,
): PieSlice[] {
  const names = new Map(subcategories.map((s) => [s.id, s.name]));
  const ranked: PieSlice[] = [...totals]
    .filter(([, value]) => value > 0)
    .map(([id, valueCents]) => ({
      key: id,
      label: names.get(id) ?? 'Unknown',
      valueCents,
      subcategoryIds: [id],
    }))
    .sort((a, b) =>
      b.valueCents - a.valueCents || a.label.localeCompare(b.label) || a.key.localeCompare(b.key),
    );

  const rest = ranked.slice(limit);
  if (rest.length === 0) return ranked;
  return [
    ...ranked.slice(0, limit),
    {
      key: OTHER_KEY,
      label: 'Other',
      valueCents: sumCents(rest.map((s) => s.valueCents)),
      subcategoryIds: rest.flatMap((s) => s.subcategoryIds),
    },
  ];
}

export interface ComparisonSlice {
  key: FlowCategory;
  label: 'Expenses' | 'Earnings';
  valueCents: Cents;
}

export const comparisonSlices = (
  postings: readonly Posting[],
  period: Period,
): ComparisonSlice[] => [
  { key: 'expense', label: 'Expenses', valueCents: categoryTotal(postings, 'expense', { period }) },
  { key: 'earning', label: 'Earnings', valueCents: categoryTotal(postings, 'earning', { period }) },
];
