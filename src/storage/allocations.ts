import { allocate } from '../lib/allocation';
import type { Entry } from '../types/domain';
import type { StoredAllocation } from './StorageAdapter';

/** Rows derived from the parent, which stays the source of truth. */
export const allocationsFor = (entry: Entry): StoredAllocation[] =>
  entry.kind === 'expense.distributed'
    ? allocate(entry.amountCents, entry.startDate, entry.endDate)
      .map((a) => ({ parentId: entry.id, ...a }))
    : [];
