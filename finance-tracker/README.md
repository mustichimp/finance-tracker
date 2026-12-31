# Finance Tracker

Mobile-first, light-mode tracker for expenses, earnings and loans. React, TypeScript, Vite, Tailwind CSS.

![Home, monthly chart and expense log, shown with sample data](docs/screenshot.png)

Requires Node 22.22 or newer.

## Run

```bash
npm install
npm run dev              # add "-- --host" to open it from a phone on the same Wi-Fi
npm test                 # unit tests
npm run lint
npm run build            # static site in dist/
```

## How it works

- Money is stored as integer cents and shown with 2 decimals.
- A distributed expense is prorated by day. Each month's share counts from the start of that month.
- Home: expenses and earnings cover the current calendar year; loans show the all-time balance.
- Loans: **Credit** raises the balance, **Debit** lowers it.
- View Data: summaries, monthly bars, pies (top 5 + Other) and drill-down logs. Charts are plain SVG.
- Logs show the last 365 days by default. Removing older entries is opt-in under Backup and settings.
- Data stays in this browser (`localStorage`, key `fin_tracker_v1`). Clearing site data erases it.

## Layout

| Folder | Contents |
| --- | --- |
| `src/lib` | Pure calculations |
| `src/storage` | `StorageAdapter`, localStorage implementation, Supabase skeleton |
| `src/state` | React provider over the adapter |
| `src/pages`, `src/components` | UI |
| `supabase` | Postgres schema for a later backend |

## Status

Done: Home, Record Entry, View Data, backup/restore and retention.
Pushes to `main` are linted, tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.

Not done: the Supabase backend (`SupabaseAdapter` is a skeleton).
