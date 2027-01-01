# Bloom Budget

A calm, local-first personal budget tracker for **wallets, transactions and
monthly bill reminders** — now as a polished website + installable PWA and
Android app, alongside the original Expo phone app. Your data stays on your
device: no account, no bank login, no server.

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
  institution, live gradient card preview, 12 card gradients, currency (PHP /
  USD / JPY) and last-four digits. Edit or delete any wallet; balances stay in
  sync with transactions.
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
- **Settings** — profile name, Light / Dark / System theme, primary currency,
  local browser notifications for bills due within 2 days, 4-digit PIN lock
  (set/change/lock now), data & storage summary, **Export backup / Import
  backup** (accepts web backups and the mobile app's export), load sample data,
  reset app, version & commit info.
- **First-run** — a two-step welcome (name + primary currency, then theme +
  optional PIN lock) with a feature tour on the side.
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
npm test              # Vitest: 41 tests for ledger, selectors, backups, formatting & PIN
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

### Deploying

`npm run build` outputs a fully static site in `dist/` (relative `base: './'`,
so it works at a domain root or in a sub-folder). Upload `dist/` to any static
host — Vercel, Netlify, Cloudflare Pages, GitHub Pages, Render Static Site, or
your own nginx. There is **no backend, database or environment variable** to
configure. `public/downloads/BloomBudget-android-debug.apk` ships with the build
so the install sheet works in production as well.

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

- **Bloom Rose (light)** — `#fcf8ff`-like surfaces, white cards, deep rose
  primary (`oklch(0.50 0.21 5)`), soft pink accents, green success. Matches the
  Stitch mockups and the original mobile brand.
- **Midnight Bloom (dark)** — the neutral graphite/near-black dashboard palette
  from the reference screenshot (background `oklch(0.145 0.004 285)`, cards
  `oklch(0.185 0.005 285)`, fine white borders) lifted with a bright Bloom pink
  primary (`oklch(0.76 0.175 358)`) and a violet secondary accent
  (`oklch(0.72 0.16 292)` — the One Impostor hue), with the One Night crimson
  reserved for destructive actions. Status colours follow the reference
  dashboard: teal-green success, amber warning, red danger.

**Layout:** the desktop view mirrors the reference dashboard — fixed left
sidebar (brand, quick action, workspace nav with counts, local-first badge,
profile card), slim sticky top bar with breadcrumb and utility icons, and a
card grid. On phones the sidebar becomes a compact top bar + bottom tab bar
(Overview · Wallets · Activity · Bills · Settings), dialogs slide up as bottom
sheets and all screens stay within the viewport width.

## Data & sync (the short version)

- The web app stores four JSON documents in **IndexedDB** (`bloom-budget` →
  `documents`): `wallets`, `transactions`, `reminders`, `settings`, with a
  `localStorage` fallback. The phone app stores its own JSON documents in
  **AsyncStorage**. Both are local "NoSQL" stores — nothing leaves the device.
- **The website cannot read the phone's data automatically** (separate device
  and storage sandbox). Use **Export Data Backup** in the mobile settings and
  **Settings → Data & storage → Import backup** on the web. The web import also
  accepts a raw AsyncStorage dump; PINs are never exported or imported.
- **No database is deployed for this version.** The app is static, private and
  offline-ready. If cross-device sync is wanted later, the recommended path is
  a managed service such as Supabase (or Firestore) behind the existing
  `BudgetProvider` / `src/storage/db.ts` layer. Full trade-offs, formats and a
  rough effort estimate are in [`DATA_AND_SYNC.md`](./DATA_AND_SYNC.md).
- **Speed:** the production build is one ~527 KB JS bundle (~161 KB gzip) and
  ~100 KB CSS (~16 KB gzip); the service worker precaches the app (~1.5 MB
  including icons/fonts) so repeat opens are instant and offline, with no API
  latency.

## Project structure (web app)

```
index.html                 Document shell + no-flash theme boot script
vite.config.ts             Vite + React + Tailwind v4 + PWA (Workbox)
vitest.config.ts           Node-environment unit tests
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
src/storage/db.ts          IndexedDB document store with localStorage fallback
src/store/BudgetProvider.tsx  React context: state, actions, persistence
src/theme/ThemeProvider.tsx   light/dark/system theme (localStorage + class)
src/data/                  categories, wallet gradients/institutions, icons
src/lib/                   format, date, PIN hashing, motion, notifications, utils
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
