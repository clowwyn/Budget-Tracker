# Data, NoSQL & moving between phone and web

This note answers the questions that come up when the Expo phone app meets the
new website: where data lives, whether the two can see each other, and whether
a database needs to be deployed.

## Short answers

| Question | Answer |
| --- | --- |
| Can the website read the phone app's saved data automatically? | **No.** The phone app stores everything in its own `AsyncStorage` sandbox on the device. The website runs in a browser and stores its data in that browser's `IndexedDB`. No server or account links them. |
| Does this app use NoSQL? | **Yes, in practice.** The phone keeps JSON documents in a key–value store; the web app keeps four JSON documents in an IndexedDB object store (`bloom-budget` → `documents`): `wallets`, `transactions`, `reminders`, `settings`. A `localStorage` fallback covers browsers without IndexedDB. |
| Should we deploy a database? | **Cloud schema is ready; frontend is still local-first.** The static PWA keeps working offline, while `supabase/migrations/` now defines the Postgres/Supabase schema for auth, cloud sync and bank aggregator connections (applied to the `bloom` project). The API/sync layer still needs to be wired to it. |
| How do I move my data from the phone app to the website? | Export a backup: phone **Settings → Export Data Backup** (shares a JSON file), then website **Settings → Data & storage → Import backup**. Or export from the site and import a web backup later. |
| How long does it take to open? | It is a static PWA: after the first visit the service worker precaches the whole app (~1.5 MB) and later opens are instant and offline. First load is one ~160 KB gzip JS bundle + ~16 KB gzip CSS + fonts/icons — typically under a second on a normal connection, with no API or database round-trip. |

## Where the data lives

### Phone app (`mobile/`, Expo + React Native)

`AsyncStorage` keys (all local to the app on that device):

- `@bloom_budget_accounts` — JSON array of wallets/accounts
- `@bloom_budget_transactions` — JSON array of transactions
- `@bloom_budget_reminders` — JSON array of bill reminders
- `@bloom_user_name`, `@bloom_pin`, `@bloom_budget_onboarding_complete`,
  `biometricEnabled`, `primaryCurrency`

`@bloom_pin` is stored in plain text on the device by the original app. It is
deliberately **never exported** and the website never imports it.

### Website (this repository root)

IndexedDB database `bloom-budget`, object store `documents`:

| Document key | Contents |
| --- | --- |
| `wallets` | Array of wallets (name, type, institution, balance, currency, gradient, last four…) |
| `transactions` | Array of income / expense / transfer records (transfers now store `toAccountId`) |
| `reminders` | Array of recurring bill reminders (due date, category, wallet, auto-renew, paid/snooze state) |
| `settings` | Profile name, theme, primary currency, notifications flag, optional salted PIN hash |

If IndexedDB is unavailable (some private browsing modes) the same documents
are written to `localStorage` under `bloom-doc:*`. The current backend is shown
in Settings and in the sidebar.

The web PIN is stored as a salted SHA-256 hash via Web Crypto (with a small
fallback digest where SubtleCrypto is missing). It is a local convenience lock
for a shared device — it is not server-side authentication, because there is no
server.

## Backups and import formats

The web Settings page can export and import JSON backups. A backup contains
wallets, transactions, reminders and the profile/currency fields, but never the
PIN or any device secret.

`parseBackup()` in `src/domain/backup.ts` accepts:

1. **Bloom web backup** — `{ app: 'bloom-budget', kind: 'bloom-backup', version: 1, data: {...} }`.
2. **Bloom mobile backup** — produced by the phone app's *Export Data Backup*
   row (`Share`): top-level `@bloom_user_name`, `primaryCurrency`,
   `@bloom_budget_accounts`, `@bloom_budget_transactions`,
   `@bloom_budget_reminders` (arrays or JSON strings).
3. **Raw AsyncStorage dump** — the same keys, e.g. copied from a debug backup.
4. **Plain objects** — `{ wallets | accounts, transactions, reminders, settings }`.

Importing replaces the wallets, transactions and reminders on the device and
adopts the backup's name and primary currency. The local PIN, theme and
notification preference stay as they are. Corrupt entries are skipped, missing
fields defaulted, duplicate ids fixed, and anything that is not a recognisable
backup is rejected with a friendly message.

Backups are yours to keep: save the file to cloud storage or send it to another
device. **Clearing browser site data or app storage deletes local data**, so a
recent export is the safety net.

## Deploying on Vercel

Vercel only serves the static `dist/` output — **it does not need a cloud
database**. The repository includes a `vercel.json` (framework `vite`, build
`npm run build`, output `dist`, plus cache headers for hashed assets, `sw.js`
and the manifest), so importing the repo and clicking **Deploy** is enough. No
environment variables or add-ons are required.

What that means in practice:

- Visitor data lives in **their browser's IndexedDB** (NoSQL documents) and works
  offline; nothing is uploaded to Vercel or anywhere else.
- **Each browser/device has its own ledger.** Website and phone app do not sync
  automatically — use Export/Import backup to move data between them.
- Clearing site data, using private windows, or switching devices starts from an
  empty ledger, so remind people to keep a backup if the data matters.
- You can add an optional cloud-sync service (Supabase, Firestore, PocketBase)
  later for automatic cross-device sync; see the options below.

## If you later want automatic multi-device sync

The app is structured so sync can be added without touching screens:

- every mutation goes through `BudgetProvider` / `src/domain/ledger.ts` and is
  persisted by `src/storage/db.ts`;
- add a `SyncAdapter` beside `db.ts` that pushes document snapshots (or change
  logs) to a backend and pulls/merges them when online.

Options, from least to most control:

1. **Supabase** (hosted Postgres + Auth + Row-Level Security + Realtime) — fastest
   managed route. Create an `accounts`, `transactions`, `reminders` table per user
   (or store one JSON document per user), sign in with email/Apple/Google, and
   merge on change. Roughly 1–2 focused days for a simple last-write-wins sync,
   plus hosting cost (free tier is usually enough; paid starts around $25/mo).
2. **Firebase Firestore** — document NoSQL, good offline SDK, but vendor lock-in
   and security rules to get right.
3. **PocketBase / small Node + SQLite on Render** — self-hosted single binary
   or a tiny API; cheapest to reason about, more ops work (backups, TLS, auth).
4. **Keep it local** — export/import only. Many people only use one device, and
   financial data never leaving the browser is a feature.

If sync is added, remember: real security needs server-side auth and TLS (the
local PIN stays a local UI lock), resolve conflicts (last-write-wins with
`updatedAt` + tombstones for deletes is the simplest sane default), and update
the privacy wording in Settings so people know where their data goes.
