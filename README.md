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
- Without an account, data stays in this browser (`localStorage`, key `fin_tracker_v1`).
- Optional Google sign-in saves the ledger to Supabase and syncs it between devices.

## Layout

| Folder | Contents |
| --- | --- |
| `src/lib` | Pure calculations |
| `src/storage` | `StorageAdapter` with browser and Supabase implementations |
| `src/auth` | Supabase client and Google sign-in |
| `src/state` | React provider over the adapter |
| `src/pages`, `src/components` | UI |
| `supabase` | Database script: table, access rules, account deletion |

## Cloud sync (optional)

1. Create a Supabase project and run `supabase/schema.sql` in its SQL Editor.
2. Enable the Google provider in Supabase and add the site address under Authentication, URL Configuration.
3. Add the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable key only).
   For local development, put the same two values in `.env.local`.

Without these variables the app runs as a browser-only tracker.

Each account is one row holding the whole ledger, protected by Row Level Security. A version number
stops two devices overwriting each other. This keeps every change atomic and reuses the same rules as
browser storage. It suits a personal ledger; a large business ledger would need one row per entry.

The data is not end-to-end encrypted: the project owner can technically read it (see `public/privacy.html`).

## Deploy

Pushes to `main` are linted, tested, built and published to GitHub Pages by `.github/workflows/deploy.yml`.
