import type { AppData, Cents, Entry, ISODate, SubcategoryId } from '../types/domain';
import { toCents } from './money';

export const LOAN_HELPER_NOTE =
  'Credit increases the loan balance. Debit decreases it (for example, a repayment). ' +
  'A lender statement may use these words the other way round.';

export const loanDelta = (entry: Entry): number =>
  entry.kind === 'loan.credit' ? entry.amountCents
  : entry.kind === 'loan.debit' ? -entry.amountCents
  : 0;

/** Outstanding balance, optionally as of a date. Includes archived and purged history. */
export function loanBalance(
  data: AppData,
  options: { upTo?: ISODate; subcategoryIds?: readonly SubcategoryId[] } = {},
): Cents {
  const { upTo, subcategoryIds } = options;
  const wanted = (id: SubcategoryId): boolean => !subcategoryIds || subcategoryIds.includes(id);

  let balance = 0;
  for (const [id, cents] of Object.entries(data.loanCarryForward)) {
    if (wanted(id)) balance += cents;
  }
  for (const entry of data.entries) {
    if (entry.kind === 'expense.distributed' || !wanted(entry.subcategoryId)) continue;
    if (!upTo || entry.date <= upTo) balance += loanDelta(entry);
  }
  return toCents(balance);
}
