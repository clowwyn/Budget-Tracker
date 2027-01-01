# Provider card art

Transparent-background PNG masters for the Bloom wallet cards. Every provider
uses its logo and a brand palette researched from the provider's own website,
app icon or brand guidelines (January 2027). Only the brand colour and logo
change between providers; card proportions, glass gradient, edge lighting and
logo placement stay identical so the set reads as one system.

- `*-card.png` — 1536 × 969 transparent PNG; the rounded card silhouette is the
  only opaque area (no canvas, background or outer shadow).
- The app imports smaller alpha WebP copies from `src/assets/cards/` and
  overlays the live wallet name, balance and last four digits at runtime, so
  every value stays crisp and editable.

## Brand sources

- E-wallets: GCash (#1972F9), Maya (#112432 / #75EEA5), GrabPay (#00B14F),
  ShopeePay (#EE4D2D), Coins.ph (#181820 with multicolour mark), PalawanPay
  (#007038 / #FFCC06).
- Traditional banks: BDO (#0B2972 / #FDB913, white-and-gold wordmark), BPI
  (#B11116 / #D5B527), Metrobank (#001A88), UnionBank (#FEA30B / #4B4948),
  Security Bank (#0068B0 / #18B8E8 / #A0D068), LandBank (#78C048), PNB
  (#103880 with multicolour shield), RCBC (#3783D9 / #C0AE7C), China Bank
  (#EE292B / #C08E40), EastWest (#B00070 / #582888).
- Digital banks: GoTyme (#00F5FA / #2D2D3A), CIMB (#EC1C24), MariBank (#E86000
  / #2870E0), UNO Digital Bank (black with Capri/French Violet/Steel Pink
  gradient mark), Tonik (#785AFF), UnionDigital (#52279E / #8052C1).
- Other wallets & cash: PayPal (#003087 / #0070BA / #009CDE), Wise (#9FE870 /
  #163300), Cash (custom banknote lockup on deep jade #17634A with a warm gold
  accent).

`Other` and legacy wallets keep the muted gradient presets in
`src/data/wallets.ts`.
