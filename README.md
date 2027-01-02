# Bloom Budget

A calm, cloud-backed personal budget tracker for **wallets, transactions and
monthly bill reminders** — now as a polished website + installable PWA and
Android app, alongside the original Expo phone app. Sign in with Google or
email; your data lives in Supabase and syncs across devices. PIN and biometric
locks stay on the device.

The web app uses the same stack and design language as **One Impostor** and
**One Night**: Vite 8 + React 19 + TypeScript, Tailwind CSS v4 with shadcn/ui
semantic tokens, ReUI-style components, Motion animations, self-hosted
**Geist / Geist Mono** fonts, a Workbox PWA and a Capacitor Android shell.

## What's in the repository

| Path | What it is |
| --- | --- |
| `src/`, `index.html`, `vite.config.ts` | The new Bloom Budget web app (this is the main project) |
| `android/`, `capacitor.config.ts` | Capacitor 9 Android shell for the web build |
| `releases/BloomBudget-android-debug.apk` | Ready-to-sideload debug APK (checksum in `releases/SHA256SUMS.txt`) |
| `public/downloads/` | Copy of the APK served by the website's download sheet |
| `mobile/` | Original Expo React Native phone app (kept, now with JSON backup export) |
| `stitch_pink_budget_tracker/`, `Login/`, `monthly_reminders/`, `settings/` | Original Stitch design references |
| `budget_tracker_agent_system/` | Original product/architecture notes |
| `DATA_AND_SYNC.md` | How storage works, phone↔web transfer, and the cloud-sync options |
| `HOW_TO_RUN_MOBILE_APP.md`, `MOBILE_APP_README.md`, `PROJECT_STATUS.md` | Legacy mobile documentation |

## Features

- **Dashboard** — total balance per currency (no bogus cross-currency sums),
  hide-balances button, monthly income / expenses with month-over-month change,
  6-month cash-flow chart, bills due in the next 7 days, wallet cards, recent
  transactions and a spending-by-category breakdown. Month stepper for every
  stat.
- **Wallets** — bank accounts, debit/credit cards, e-wallets and cash with
  a searchable two-level institution picker (**E-Wallets** and **Banks**, with
  popular e-wallets, traditional banks and digital banks plus an Other tab),
  branded liquid-glass card art matched to every listed e-wallet and bank,
  plus PayPal, Wise and Cash (25 designs with official or custom logos and
  researched brand palettes; transparent PNG masters in `releases/cards/`),
  12 muted gradient fallbacks for Other and legacy wallets, currency (PHP /
  47 popular currencies with per-currency decimals, a refined SVG
  champagne-metal chip and last-four digits. Edit or archive any wallet;
  balances stay in sync with transactions.
- **Transactions** — log expenses, income and transfers; category icon grid;
  wallet chips; transfers store both sides so deleting one restores both
  balances; search + type/wallet/category filters; monthly income / expense /
  net summary; friendly validation (no overspending a wallet unless it is a
  credit card) and delete confirmation.
- **Reminders** — recurring bills with due dates, categories, icons, paying
  wallet and auto-renew. A month calendar marks unpaid / overdue / paid days;
  tap a day to filter. Mark paid deducts the wallet, logs a Bills expense and
  schedules next month (clamping 31st → 28th/29th); snooze 3 days; wake;
  delete. Monthly commitments / paid / upcoming totals with a progress bar.
- **Sign in** — Google OAuth (Gmail/Google account) with email + password
  fallback, email confirmation (says “Email confirmed” and redirects), and
  forgot-password email.
- **Settings** — account email/provider and sign out, profile name, Light /
  Dark / System theme, primary currency picker, local browser notifications,
  4-digit PIN lock + optional biometric unlock (device-local), cloud data
  summary, **Export backup / Import backup** (imports into Supabase), reset
  cloud data, version & commit info.
- **Onboarding** — after sign-up: name + primary currency, then theme + optional
  PIN lock, all saved to `profiles` and `user_settings`.
- **PWA** — installable, offline after first load, auto-updating service
  worker, maskable icons, Apple touch icon.
- **Android app** — same web build bundled with Capacitor; works offline; web
  download button opens the *Install on your phone* sheet (hidden inside the
  native app).

## Run it

Requires Node 20.19+ (built on Node 24) and npm.

```bash
npm install
npm run dev           # Vite dev server with HMR
npm run build         # type-check + production build (dist/)
npm run preview       # serve the production build
npm run typecheck     # tsc --noEmit
npm test              # Vitest: 46 tests for ledger, selectors, backups, currencies & PIN
```

Optional Android rebuild (JDK 21+ and the Android SDK are required):

```bash
npm run cap:sync      # build web + copy into android/
npm run android:apk   # assemble android/app/build/outputs/apk/debug/app-debug.apk
npm run android:open  # open in Android Studio
```

After rebuilding the APK, copy it to the download locations and refresh the
checksum:

```powershell
Copy-Item android\app\build\outputs\apk\debug\app-debug.apk releases\BloomBudget-android-debug.apk -Force
Copy-Item android\app\build\outputs\apk\debug\app-debug.apk public\downloads\BloomBudget-android-debug.apk -Force
"$((Get-FileHash releases\BloomBudget-android-debug.apk -Algorithm SHA256).Hash.ToLower())  BloomBudget-android-debug.apk" | Set-Content releases\SHA256SUMS.txt -Encoding ASCII
```

> The Android shell is configured for **JDK 24** on this machine; Capacitor 9's
> Gradle 9.8.2 build also runs on JDK 21. Point `JAVA_HOME` at a compatible JDK
> and set `ANDROID_HOME` (`C:\Android` here) before running Gradle.

### Deploying on Vercel

Bloom Budget is live on Vercel at **https://budget-tracker-nu-topaz.vercel.app**
(project `budget-tracker`, connected to `clowwyn/Budget-Tracker`; every push to
`main` redeploys automatically). The frontend is a static Vite build:
`vercel.json` is already included, and `.vercelignore` keeps local Android/mobile
workspaces out of the upload.

1. Push the repo to GitHub (already done on `main`).
2. Vercel → **Add New… → Project** → import `clowwyn/Budget-Tracker`.
3. Framework preset: **Vite** (detected); Build command `npm run build`;
   Output directory `dist`; Node `>= 20.19` (from `engines`).
4. Deploy. `vercel.json` sets long-lived caching for hashed assets and no-cache
   for `sw.js` / `manifest.webmanifest`.

**Cloud backend:** the app requires Vercel env vars **`VITE_SUPABASE_URL`** and
**`VITE_SUPABASE_ANON_KEY`** (public publishable/anon key only). Supabase Auth
handles Google OAuth + email/password; all wallets, transactions, reminders and
settings live in Postgres with RLS. Set up the Google provider and redirect URLs
as documented in `supabase/README.md`. Never put the service-role key, bank
aggregator keys or token encryption key in Vite variables. See `DATA_AND_SYNC.md`
for the data model and backup flow.

The same `dist/` folder also works on any other static host — Netlify,
Cloudflare Pages, GitHub Pages, Render Static Site, nginx — since `base` is
relative (`./`). `public/downloads/BloomBudget-android-debug.apk` ships with the
build so the install sheet works in production as well.

## Design system

Built with the same primitives as the other two apps: `Button`, `Card`,
`Badge`, `Input`/`Field`/`Select`, `Switch`, `SegmentedControl`, `Dialog`
(bottom sheet on phones, centred dialog on desktop), `ConfirmDialog`, `Alert`,
`Progress`, `EmptyState`, `Toast`, `Sparkline` and `CashflowBars` in
`src/components/ui`, built on `class-variance-authority`, `clsx`,
`tailwind-merge`, Lucide icons and Motion.

**Fonts:** self-hosted **Geist** (UI) and **Geist Mono** (amounts, labels,
card numbers), copied from the One Impostor asset set.

**Themes** (semantic tokens in `src/styles/theme.css`, mapped through Tailwind
v4 `@theme inline`):

- **Bloom Rose (light)** — `#fcf8ff`-like surfaces, white cards and a deep,
  muted crimson-rose primary (`oklch(0.47 0.17 5)`). Matches the Stitch mockups
  and the original mobile brand without the neon.
- **Midnight Bloom (dark)** — the neutral graphite/near-black dashboard palette
  from the reference screenshot (background `oklch(0.145 0.004 285)`, cards
  `oklch(0.185 0.005 285)`, fine white borders). Primary actions use a deep
  raspberry fill (`oklch(0.56 0.135 358)`), while text, icons and active
  navigation use a separate soft dusty-rose ink (`oklch(0.79 0.065 358)`) so
  nothing reads as bright pink; violet (`oklch(0.64 0.115 295)`) is a quiet
  secondary accent and a muted crimson handles destructive actions. Status
  colours stay restrained: teal-green success, amber warning, soft red danger.
- **Calm card gradients** — fallback wallet cards use deeper, lower-chroma
  presets (Dusty Rose, Burgundy, Plum, Deep Teal, Slate, Midnight Navy,
  Forest, Antique Bronze, Espresso, Steel Blue, Mauve…) with a soft scrim
  instead of saturated pink/cyan/gold gradients. Every provider in the
  institution picker has its own branded glass card art, with the live wallet
  name, balance and last-four overlaid so text stays crisp.

**Layout & sidebar:** the desktop view mirrors the reference dashboard and the
FaceTrack capstone sidebar — a fixed sidebar with a collapse toggle on its edge
(icon rail) and `Ctrl/Cmd + B` shortcut, section labels (`Workspace`,
`Preferences`), active-item indicator bar, profile/storage footer card, and a
slim sticky top bar with breadcrumb, date, theme toggle, download, lock, a
**New** quick-add button and a profile dropdown. On phones and tablets the
sidebar gives way to a fixed five-tab bottom navigation bar (Overview, Wallets,
Transactions, Reminders, Settings) with safe-area padding, and dialogs slide
up as bottom sheets; every screen stays within the viewport width. Settings
uses a sticky section rail on desktop and a visible two-column section grid on
phones, so no option is hidden off-screen.

## Data & sync (the short version)

- **Supabase is the source of truth.** Wallets, transactions, reminders,
  profile and settings are stored in Supabase Postgres and loaded through the
  authenticated browser client. `BudgetProvider` talks to `src/data/cloud.ts`;
  there is no IndexedDB/localStorage ledger anymore.
- **Auth:** Google OAuth is primary; email/password with email confirmation is
  the fallback. Supabase Auth stores only its session token in browser storage.
  PIN hashes and biometric flags stay device-local (`bloom-device-pin:<userId>`).
  Signing out clears the app state and returns to the auth screen.
- **Backups:** Settings can still export a portable JSON backup and import one
  into Supabase (import replaces cloud wallets/transactions/reminders and uses
  `affects_balance = false` for historical rows so balances do not double-count).
- **Phone app:** the Expo phone app still uses its own local AsyncStorage; use
  Export Data Backup there and Import backup on the web to move data over.
- **Offline:** the PWA service worker still precaches the app shell, but data
  screens need a network connection to reach Supabase. Full trade-offs are in
  [`DATA_AND_SYNC.md`](./DATA_AND_SYNC.md).

## Project structure (web app)

```
index.html                 Document shell + no-flash theme boot script
vite.config.ts             Vite + React + Tailwind v4 + PWA (Workbox)
vitest.config.ts           Node-environment unit tests
vercel.json                Vercel static deploy config (build, output, cache headers)
capacitor.config.ts        Android shell (com.bloom.budget, Bloom Budget)
public/                    PWA + app icons, bloom-mark, downloads/ APK
src/main.tsx               Entry: registers the service worker in production
src/App.tsx                Providers + boot/setup/lock/shell routing
src/styles/                fonts.css, theme.css (tokens), base.css, components.css
src/components/ui/         shadcn/ReUI-style primitives (see Design system)
src/components/layout/     AppShell, SetupFlow, LockScreen, BootSplash, DownloadSheet
src/features/dashboard/    Dashboard
src/features/wallets/      WalletCard, WalletDialog, WalletsPage
src/features/transactions/ TransactionDialog, TransactionsPage
src/features/reminders/    ReminderDialog, RemindersPage (with calendar)
src/features/settings/     SettingsPage (+ PIN dialog, import/export)
src/features/shared/       PageHeader, MonthNav, CategoryTile, WalletTile…
src/domain/                types, pure ledger, selectors, backup (+ 3 test files)
src/auth/                  AuthProvider (Google, email, confirmation) + AuthScreen
src/data/cloud.ts          Supabase queries, row mappers, wallet archive, RPCs
src/store/BudgetProvider.tsx  React context: Supabase state, async actions, local PIN
src/theme/ThemeProvider.tsx   light/dark/system theme (settings synced to Supabase)
src/data/                  categories, wallet gradients/institutions, icons
src/lib/                   format, currency registry, supabase client, date, PIN, notifications
```

### Domain rules worth knowing

- Money is rounded to cents on every mutation (`roundMoney`); multi-currency
  wallets show per-currency totals instead of adding ₱ + $ + ¥.
- Expenses and transfers cannot exceed a non-credit wallet's balance; credit
  cards may go negative. Transfers move both wallets atomically and store
  `toAccountId` (an improvement over the phone app, which did not store the
  destination and could not reverse it on delete).
- Marking a reminder paid deducts the paying wallet, creates a `Bills` expense,
  marks the reminder paid and — when auto-renew is on — schedules the next
  month, advancing past any past-due dates until it lands in the future.
- Deleting a reminder leaves past transactions alone. Deleting a wallet leaves
  its transactions/reminders (they show "Deleted wallet").
- The base web app has no floating point money storage beyond two-decimal
  numbers; it is designed around PHP / USD / JPY like the original app.

## Legacy Expo phone app (`mobile/`)

The original React Native + Expo app still lives in `mobile/` and works on its
own (AsyncStorage, local notifications, PIN/biometrics, same design). It now
also has **Settings → Export Data Backup**, which shares a JSON backup the web
app can import.

```bash
cd mobile
npm install
npm start        # Expo dev server
npm run android  # Expo Go / emulator
npm run ios
```

See `MOBILE_APP_README.md`, `HOW_TO_RUN_MOBILE_APP.md` and `RUN_MOBILE_APP.md`
for the original mobile notes (older docs may refer to `mobile-app/`; the
folder is `mobile/`).

## Install on a phone

- **Android:** download `BloomBudget-android-debug.apk` from the website's
  download button (`/downloads/BloomBudget-android-debug.apk`) or from
  `releases/`, open it and allow *Install unknown apps*. It is debug-signed, so
  Play Protect may ask you to confirm.
- **iPhone / iPad:** open the site in Safari → Share → **Add to Home Screen**.
- **Desktop:** use the install icon in Chrome/Edge's address bar.
