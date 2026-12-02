# SolanaLedger

**Live Solana Market-Structure Newsroom & Editorial Brief Generator** built for **Superteam Long Tail Track 4: Analytics, Data & Media** (`https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data`).

- **Live Newsroom:** https://cocvn157.github.io/solanaledger-brief/
- **GitHub Repository:** https://github.com/cocvn157/solanaledger-brief
- **Demo Video (`1280×720` HD):** https://cdn.jsdelivr.net/gh/cocvn157/solanaledger-brief@f33a16cfc782766ac510e7d672179eb016b24daf/solanaledger-demo.mp4

SolanaLedger pairs live CoinGecko Solana DEX cohort feeds (Trending Pools vs. New Launches) with live Solana Mainnet-Beta JSON-RPC mint & epoch inspection to measure **DEX concentration (HHI)**, **volume-to-reserve turnover anomalies**, **buy/sell order-flow skew**, and **Token-2022 / authority-revocation hygiene** — then exports a publication-ready **Markdown Dispatch**, **5-Post X Thread (`<= 280` chars each)**, **Open Data (CSV/JSON)**, and a **1200×675 Editorial Infographic PNG**.

---

## Screenshots

- Newsroom Overview & Market-Structure Charts: `./screenshots/solanaledger-overview.png`
- Pool Ledger & Solana RPC Token Audit: `./screenshots/solanaledger-drilldown.png`
- Editorial Brief & Infographic Studio: `./screenshots/solanaledger-studio.png`

---

## How CoinGecko API is used

SolanaLedger consumes four `$0` public CoinGecko / GeckoTerminal endpoints directly in the client via a serialized pacing queue (`1150 ms` minimum spacing), `180 s` `sessionStorage` cache, and `[2600, 5200, 8500] ms` exponential backoff retry logic:

1. **`GET /api/v2/networks/solana/trending_pools?page=1&include=base_token`** — Streams the live Solana trending DEX pool cohort (price, 24h volume, reserve USD, 24h % change, buy/sell transaction counts, DEX venue, and base mint metadata).
2. **`GET /api/v2/networks/solana/new_pools?page=1&include=base_token`** — Streams newly launched Solana DEX pools so editors can compare concentration, turnover velocity, and churn anomalies side by side against established trending liquidity.
3. **`GET /api/v2/networks/solana/tokens/{mint}?include=top_pools`** — Loaded lazily when clicking any scatter dot or ledger row to inspect cross-venue pool routing for that mint.
4. **`GET /api/v3/simple/price`** — Powers the SOL, JUP, BONK, RAY, and WIF benchmark reference strip in the newsroom masthead.

All derived analytics (**DEX HHI**, **Turnover Anomaly >25×**, **Order-Flow Skew**, and **Mint Hygiene Score**) are explicitly attributed to the **SolanaLedger Analytics Model**, alongside visible **"Data provided by CoinGecko"** links (`https://www.coingecko.com/en/api`).

---

## How Solana is used

SolanaLedger connects directly to Solana Mainnet-Beta JSON-RPC (`https://solana-rpc.publicnode.com` by default, configurable via `VITE_SOLANA_RPC_URL`):

1. **`getEpochInfo` (`commitment: 'confirmed'`)** — Anchors every generated editorial dispatch, X thread, CSV/JSON export, and 1200×675 PNG infographic to the live Solana `epoch`, `absoluteSlot`, and `blockHeight`.
2. **`getAccountInfo` (`encoding: 'jsonParsed'`)** — Audits sampled cohort mints and on-click drilldown mints directly on-chain to verify:
   - Program ownership (`SPL Token` vs. `Token-2022` vs. `Wrapped SOL`)
   - `mintAuthority` revocation status (`null` vs. active pubkey)
   - `freezeAuthority` revocation status (`null` vs. active pubkey)
   - Token-2022 `transferFeeConfig` extension basis points (`transferFeeBasisPoints`)
   - Live decimals and on-chain supply

---

## Setup & Verification

```bash
npm install
npm run dev
```

Run TypeScript typecheck, Vitest unit tests, and production bundle:

```bash
npx tsc -b
npm test
npm run build
```

---

## License

MIT License — Copyright (c) 2026 Luu Quoc Trung (`@cocvn157`)
