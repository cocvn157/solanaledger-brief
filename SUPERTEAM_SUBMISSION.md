# Superteam Earn Submission Kit — `SolanaLedger` (Track 4: Analytics, Data & Media)

- **Listing URL:** https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data
- **Live Newsroom URL:** https://cocvn157.github.io/solanaledger-brief/
- **Deadline:** `2026-12-15 23:59:59 UTC` (`2026-12-16 06:59:59 UTC+7`)
- **Multi-Track Eligibility:** Independent newsroom & editorial brief generator focused on Solana market-structure journalism, HHI cohort comparisons, turnover anomalies, RPC authority census, and multi-format media export.

---

## Copy-Paste Form Answers (All 7 Superteam Earn Fields)

### 1. Public GitHub repository
`https://github.com/cocvn157/solanaledger-brief`

### 2. Demo video, up to 3 minutes (YouTube, Loom, or X)
- Local HD video ready to upload (`34.17s`, `1280×720`): `C:\Users\NITRO\.gemini\antigravity\scratch\solanaledger-brief\demo\solanaledger-demo.mp4`
- Direct CDN backup link (`HTTP 200`): https://cdn.jsdelivr.net/gh/cocvn157/solanaledger-brief@f33a16cfc782766ac510e7d672179eb016b24daf/solanaledger-demo.mp4
- Upload `solanaledger-demo.mp4` to Loom, YouTube Unlisted, or X, then paste that share URL into the submission form.

### 3. Project name and one-line pitch
`SolanaLedger — Live Solana market-structure newsroom & editorial brief generator pairing CoinGecko DEX cohorts with Solana RPC mint audits to publish Markdown dispatches, 5-post X threads, open CSV/JSON datasets, and 1200×675 PNG infographics.`

### 4. What role does Coingecko API play in your project?
```text
CoinGecko supplies all live Solana DEX market-structure and benchmark spot telemetry powering SolanaLedger's editorial engine:
1. GET /api/v2/networks/solana/trending_pools?page=1&include=base_token and GET /api/v2/networks/solana/new_pools?page=1&include=base_token stream two distinct Solana DEX pool cohorts (established trending liquidity vs. newly launched pools) so analysts can compare DEX Concentration HHI, volume-to-reserve turnover anomalies (>25x churn), 24h breadth, and buy/sell order-flow skew side by side.
2. GET /api/v2/networks/solana/tokens/{mint}?include=top_pools loads lazily on pool or scatter-dot selection to show multi-venue routing depth across Raydium, Meteora, Orca, and PumpSwap.
3. GET /api/v3/simple/price populates the SOL, JUP, BONK, RAY, and WIF benchmark ticker strip.
```

### 5. How does your project use Solana?
```text
SolanaLedger connects directly to Solana Mainnet-Beta JSON-RPC (solana-rpc.publicnode.com) to anchor market journalism to verifiable on-chain state:
1. Calls getEpochInfo (confirmed) to stamp every dispatch, X thread, JSON/CSV dataset, and 1200x675 PNG infographic with the live Solana epoch, slot, and block height.
2. Calls getAccountInfo (jsonParsed) on sampled cohort mints and on-click drilldown mints to run a live Token-2022 vs. SPL Token census, inspect mintAuthority and freezeAuthority revocation status, read Token-2022 transferFeeConfig basis points, and compute a 0-100 SolanaLedger Mint Hygiene Score.
```

### 6. Team members' X handles
`@cocvn157`

### 7. Any feedback on building with Coingecko API?
```text
GeckoTerminal's ?include=base_token response schema made it straightforward to join Trending Pools and New Launches with on-chain Solana RPC mint audits from $0 public endpoints. Adding CORS headers on HTTP 429 throttle responses and exposing a single combined cohort endpoint with pagination cursor metadata would simplify multi-cohort newsroom refreshes.
```
