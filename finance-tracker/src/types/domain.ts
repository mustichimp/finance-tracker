/** Integer minor units. 50.00 is stored as 5000. */
export type Cents = number & { readonly __brand: 'Cents' };
/** Local calendar date 'YYYY-MM-DD' (never a timestamp, so no timezone drift). */
export type ISODate = string & { readonly __brand: 'ISODate' };
export type ISODateTime = string;
export type SubcategoryId = string;
export type EntryId = string;

export const CATEGORIES = ['expense', 'earning', 'loan'] as const;
export type Category = (typeof CATEGORIES)[number];
export type FlowCategory = Exclude<Category, 'loan'>;

export interface Subcategory {
  id: SubcategoryId;
  category: Category;
  name: string;
  createdAt: ISODateTime;
}

interface EntryBase {
  id: EntryId;
  subcategoryId: SubcategoryId;
  title: string;
  amountCents: Cents; // always > 0; direction comes from `kind`
  createdAt: ISODateTime;
  archivedAt: ISODateTime | null; // hidden from logs, still counted
}

export interface DatedEntry extends EntryBase {
  kind: 'expense.quick' | 'earning' | 'loan.debit' | 'loan.credit';
  date: ISODate;
}

export interface DistributedExpense extends EntryBase {
  kind: 'expense.distributed';
  startDate: ISODate;
  endDate: ISODate;
}

export type Entry = DatedEntry | DistributedExpense;
export type EntryKind = Entry['kind'];

/** 'off' keeps everything (default). 'delete' is destructive and must be opted into. */
export type RetentionMode = 'off' | 'archive' | 'delete';

export interface Settings {
  retentionMode: RetentionMode;
}

export interface AppData {
  subcategories: Subcategory[];
  entries: Entry[];
  /** Signed net of purged loan entries, so purging never changes what is owed. */
  loanCarryForward: Record<SubcategoryId, Cents>;
  settings: Settings;
}

/** One month's share of a distributed expense. Derived from the parent, never stored. */
export interface Allocation {
  date: ISODate; // first covered day in that month
  days: number;
  amountCents: Cents;
}

/** One dated amount. A distributed expense expands into several; totals are never stored. */
export interface Posting {
  entryId: EntryId;
  subcategoryId: SubcategoryId;
  category: Category;
  kind: EntryKind;
  date: ISODate;
  amountCents: Cents;
}

export interface Period {
  year: number;
  month?: number; // 1-12; omit for the whole year
}

export interface LedgerFilter {
  period?: Period;
  subcategoryIds?: readonly SubcategoryId[];
}

export interface LogRow {
  entry: Entry;
  date: ISODate; // sort key: `date` or `startDate`
  scopedCents: Cents; // share inside the filtered period, else the full amount
  allocations: Allocation[]; // all months of a distributed parent; [] otherwise
}

export interface PieSlice {
  key: string;
  label: string;
  valueCents: Cents;
  subcategoryIds: SubcategoryId[]; // drill-down target
}

export interface BackupFile {
  app: 'finance-tracker';
  schemaVersion: 1;
  exportedAt: ISODateTime;
  data: AppData;
}

export const EMPTY_DATA: AppData = {
  subcategories: [],
  entries: [],
  loanCarryForward: {},
  settings: { retentionMode: 'off' },
};
