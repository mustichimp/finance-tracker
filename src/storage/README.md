# Storage layer

```ts
const db = createStorage();                      // the only backend-specific line
const notice = await db.getRecoveryNotice();     // on startup; warn the user if non-null
await db.runRetention();                         // no-op unless opted in

const sub = await db.createSubcategory({ category: 'expense', name: 'Housing' });
await db.createDistributedExpense({
  subcategoryId: sub.id, title: 'Rent', amountCents: parseAmount('600')!,
  startDate: '2027-01-25' as ISODate, endDate: '2027-03-25' as ISODate,
});
const data = await db.snapshot();                // feed logRows, categoryTotal, loanBalance

const json = await file.text();                  // restore
const preview = await db.previewImport(json, 'replace'); // show counts, then confirm
await db.importJson(json, 'replace');
```

- All failures throw `StorageError` with a `code`.
- Unreadable data is copied to `fin_tracker_v1_corrupt_<time>` before the app starts empty. Data from a newer schema is never touched.
- Allocation rows are regenerated from the parent on every write, so they cannot drift.
- Merge: the local copy wins; entries deleted after the backup come back; it is refused if purged loan history could be counted twice.
- Import keeps this device's retention setting, so a file cannot switch on deletion.
- Supabase: copy `.env.example` to `.env.local`. Writes that touch several tables need RPCs (transactions).
