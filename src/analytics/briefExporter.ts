import type {
  BenchmarkToken,
  CohortId,
  SolanaEpochInfo,
  SolanaMintInspection,
} from '../types/ledger';
import type { DexHhiSummary } from './dexHhi';
import type { TokenCensusSummary } from './tokenCensus';
import type { PoolTurnoverMetric, TurnoverCohortSummary } from './turnoverAnomaly';
import {
  formatInt,
  formatPct,
  formatPrice,
  formatSignedSkew,
  formatTurnover,
  formatUsd,
  formatUtcTimestamp,
} from '../utils/format';

export interface EditorialBriefInput {
  generatedAtIso: string;
  epochInfo: SolanaEpochInfo | null;
  activeCohort: CohortId;
  trendingHhi: DexHhiSummary;
  newHhi: DexHhiSummary;
  trendingTurnover: TurnoverCohortSummary;
  newTurnover: TurnoverCohortSummary;
  census: TokenCensusSummary;
  benchmarks: BenchmarkToken[];
}

export interface XThreadPost {
  index: number;
  total: number;
  headline: string;
  body: string;
  charCount: number;
}

export function clampTweet(text: string, maxLen = 280): string {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (normalized.length <= maxLen) return normalized;

  const limit = maxLen - 1;
  const slice = normalized.slice(0, limit);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(limit * 0.65) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s,;:-]+$/, '')}…`;
}

export function buildMarkdownDispatch(input: EditorialBriefInput): string {
  const tsLabel = formatUtcTimestamp(input.generatedAtIso);
  const epochLabel = input.epochInfo
    ? `Epoch ${formatInt(input.epochInfo.epoch)} · Slot ${formatInt(input.epochInfo.absoluteSlot)} · Block ${formatInt(input.epochInfo.blockHeight)}`
    : 'Mainnet RPC telemetry pending';

  const tLeadDex = input.trendingHhi.dexShares[0];
  const nLeadDex = input.newHhi.dexShares[0];
  const topVolPool = [...input.trendingTurnover.pools].sort(
    (a, b) => b.volume24hUsd - a.volume24hUsd,
  )[0];
  const topChurnPool = [...input.trendingTurnover.pools, ...input.newTurnover.pools]
    .filter((p) => p.isChurnAnomaly)
    .sort((a, b) => b.turnoverRatio - a.turnoverRatio)[0];

  const solRef = input.benchmarks.find((b) => b.symbol === 'SOL');
  const solLine =
    solRef && solRef.priceUsd !== null
      ? `SOL reference spot: ${formatPrice(solRef.priceUsd)} (${formatPct(solRef.change24hPct)} 24h)`
      : 'SOL reference spot: CoinGecko benchmark ticker';

  const lines: string[] = [
    `# SolanaLedger Market-Structure Dispatch`,
    ``,
    `- **Published:** ${tsLabel}`,
    `- **Solana Mainnet Anchor:** ${epochLabel}`,
    `- **Reference Benchmark:** ${solLine}`,
    `- **Data Attribution:** Data provided by CoinGecko (` +
      `https://www.coingecko.com/en/api` +
      `); on-chain mint program/authority inspection via Solana Mainnet RPC.`,
    ``,
    `## 1. Executive Summary (SolanaLedger Analytics Model)`,
    ``,
    `Across **${input.trendingHhi.poolCount} Trending Pools** (${formatUsd(input.trendingHhi.totalVolume24hUsd)} 24h volume against ${formatUsd(input.trendingHhi.totalReserveUsd)} reserve liquidity), 24h volume DEX concentration registers an HHI of **${formatInt(input.trendingHhi.volumeHhi)}** (**${input.trendingHhi.volumeRegime}**), led by **${tLeadDex ? `${tLeadDex.dexLabel} (${tLeadDex.volumeSharePct.toFixed(1)}% vol share)` : 'N/A'}**.`,
    ``,
    `By contrast, **${input.newHhi.poolCount} Newly Launched Pools** (${formatUsd(input.newHhi.totalVolume24hUsd)} 24h volume against ${formatUsd(input.newHhi.totalReserveUsd)} reserve) show a volume HHI of **${formatInt(input.newHhi.volumeHhi)}** (**${input.newHhi.volumeRegime}**), led by **${nLeadDex ? `${nLeadDex.dexLabel} (${nLeadDex.volumeSharePct.toFixed(1)}% vol share)` : 'N/A'}**.`,
    ``,
    `## 2. Liquidity Turnover, Churn & Order-Flow Skew`,
    ``,
    `| Cohort | 24h Volume | Reserve USD | Volume HHI | Median Turnover | P90 Turnover | Churn Flags (>25×) | Breadth (+24h) |`,
    `| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |`,
    `| Trending Pools | ${formatUsd(input.trendingHhi.totalVolume24hUsd)} | ${formatUsd(input.trendingHhi.totalReserveUsd)} | ${formatInt(input.trendingHhi.volumeHhi)} | ${formatTurnover(input.trendingTurnover.medianTurnover)} | ${formatTurnover(input.trendingTurnover.p90Turnover)} | ${input.trendingTurnover.churnAnomalyCount} (${input.trendingTurnover.churnVolumeSharePct.toFixed(1)}% vol) | ${input.trendingTurnover.breadthPositivePct.toFixed(1)}% |`,
    `| New Launches | ${formatUsd(input.newHhi.totalVolume24hUsd)} | ${formatUsd(input.newHhi.totalReserveUsd)} | ${formatInt(input.newHhi.volumeHhi)} | ${formatTurnover(input.newTurnover.medianTurnover)} | ${formatTurnover(input.newTurnover.p90Turnover)} | ${input.newTurnover.churnAnomalyCount} (${input.newTurnover.churnVolumeSharePct.toFixed(1)}% vol) | ${input.newTurnover.breadthPositivePct.toFixed(1)}% |`,
    ``,
  ];

  if (topVolPool) {
    lines.push(
      `- **Highest-Volume Trending Pair:** \`${topVolPool.poolName}\` on **${topVolPool.dexLabel}** with ${formatUsd(topVolPool.volume24hUsd)} 24h volume, ${formatUsd(topVolPool.reserveUsd)} reserve (${formatTurnover(topVolPool.turnoverRatio)} turnover), and ${formatSignedSkew(topVolPool.orderFlowSkew)} order-flow skew.`,
    );
  }
  if (topChurnPool) {
    lines.push(
      `- **Peak Turnover Anomaly (>25×):** \`${topChurnPool.poolName}\` (${topChurnPool.dexLabel}) printed **${formatTurnover(topChurnPool.turnoverRatio)}** volume-to-reserve turnover (${formatUsd(topChurnPool.volume24hUsd)} vol / ${formatUsd(topChurnPool.reserveUsd)} reserve).`,
    );
  }

  lines.push(
    ``,
    `## 3. On-Chain Token Standard & Authority Census (Solana Mainnet RPC)`,
    ``,
    `Inspected **${input.census.rpcVerifiedCount}** unique base mints on-chain via \`getAccountInfo\` (\`jsonParsed\`):`,
    `- **Program Split:** ${input.census.splCount} Classic SPL vs ${input.census.token2022Count} Token-2022 (**${input.census.token2022SharePct.toFixed(1)}%** Token-2022 adoption)`,
    `- **Authority Revocation:** Mint Authority revoked on **${input.census.mintRevokedPct.toFixed(1)}%**, Freeze Authority revoked on **${input.census.freezeRevokedPct.toFixed(1)}%**, Dual-Revoked on **${input.census.dualRevokedPct.toFixed(1)}%**`,
    `- **Transfer-Fee Extensions:** ${input.census.transferFeeCount} sampled mint(s) carry active non-zero Token-2022 transfer fees (${input.census.transferFeePct.toFixed(1)}%)`,
    `- **SolanaLedger Mint Hygiene Grade:** **${input.census.avgHygieneScore}/100 (Grade ${input.census.hygieneGrade})**`,
    ``,
    `---`,
    `*Methodology: HHI, Turnover Anomaly (>25× volume/reserve with >=$1,000 reserve), Order-Flow Skew, and Mint Hygiene Score are computed by the SolanaLedger Analytics Model from CoinGecko DEX pool telemetry and live Solana Mainnet RPC state.*`,
  );

  return lines.join('\n');
}

export function buildXThread(input: EditorialBriefInput): XThreadPost[] {
  const epochTag = input.epochInfo
    ? `Epoch ${formatInt(input.epochInfo.epoch)} / Slot ${formatInt(input.epochInfo.absoluteSlot)}`
    : 'Solana Mainnet';
  const tLead = input.trendingHhi.dexShares[0];
  const nLead = input.newHhi.dexShares[0];
  const topPool = [...input.trendingTurnover.pools].sort(
    (a, b) => b.volume24hUsd - a.volume24hUsd,
  )[0];

  const rawPosts: Array<{ headline: string; body: string }> = [
    {
      headline: 'Lead Snapshot',
      body: `1/5 SolanaLedger Dispatch (${epochTag}): Trending DEX cohort logged ${formatUsd(input.trendingHhi.totalVolume24hUsd)} 24h vol across ${input.trendingHhi.poolCount} pools (${formatUsd(input.trendingHhi.totalReserveUsd)} TVL). New launches logged ${formatUsd(input.newHhi.totalVolume24hUsd)} across ${input.newHhi.poolCount} pools. Data: CoinGecko`,
    },
    {
      headline: 'DEX Concentration (HHI)',
      body: `2/5 DEX structure diverges sharply: Trending pools post a ${formatInt(input.trendingHhi.volumeHhi)} vol HHI (${input.trendingHhi.volumeRegime}), led by ${tLead ? `${tLead.dexLabel} at ${tLead.volumeSharePct.toFixed(1)}%` : 'N/A'}. New launches hit ${formatInt(input.newHhi.volumeHhi)} (${input.newHhi.volumeRegime}), led by ${nLead ? `${nLead.dexLabel} at ${nLead.volumeSharePct.toFixed(1)}%` : 'N/A'}.`,
    },
    {
      headline: 'Turnover & Churn Regimes',
      body: `3/5 Capital velocity check: Trending median turnover is ${formatTurnover(input.trendingTurnover.medianTurnover)} (p90 ${formatTurnover(input.trendingTurnover.p90Turnover)}) with ${input.trendingTurnover.churnAnomalyCount} high-churn pools >25x. New launches run at ${formatTurnover(input.newTurnover.medianTurnover)} median (${input.newTurnover.churnAnomalyCount} churn flags).`,
    },
    {
      headline: 'Order-Flow & Standout Pool',
      body: topPool
        ? `4/5 Flow breadth: ${input.trendingTurnover.breadthPositivePct.toFixed(0)}% of trending pools are green 24h (avg tx skew ${formatSignedSkew(input.trendingTurnover.avgOrderFlowSkew)}). Top tape: ${topPool.poolName} on ${topPool.dexLabel} with ${formatUsd(topPool.volume24hUsd)} vol & ${formatTurnover(topPool.turnoverRatio)} turnover.`
        : `4/5 Flow breadth: ${input.trendingTurnover.breadthPositivePct.toFixed(0)}% of trending pools are positive 24h with avg buy/sell skew ${formatSignedSkew(input.trendingTurnover.avgOrderFlowSkew)}.`,
    },
    {
      headline: 'On-Chain RPC Token Census',
      body: `5/5 Live Solana RPC census (${input.census.rpcVerifiedCount} mints): ${input.census.token2022SharePct.toFixed(0)}% Token-2022, ${input.census.mintRevokedPct.toFixed(0)}% mint-revoked, ${input.census.freezeRevokedPct.toFixed(0)}% freeze-revoked (Hygiene ${input.census.avgHygieneScore}/100, Grade ${input.census.hygieneGrade}). Open CSV/JSON & brief via SolanaLedger.`,
    },
  ];

  return rawPosts.map((item, idx) => {
    const body = clampTweet(item.body, 280);
    return {
      index: idx + 1,
      total: rawPosts.length,
      headline: item.headline,
      body,
      charCount: body.length,
    };
  });
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvDataset(
  pools: PoolTurnoverMetric[],
  inspectionsByMint: Record<string, SolanaMintInspection>,
): string {
  const headers = [
    'cohort',
    'pool_name',
    'pool_address',
    'dex_label',
    'base_symbol',
    'base_mint',
    'price_usd',
    'price_change_24h_pct',
    'reserve_usd',
    'volume_24h_usd',
    'turnover_ratio',
    'churn_anomaly',
    'buys_24h',
    'sells_24h',
    'order_flow_skew',
    'rpc_program',
    'mint_authority_revoked',
    'freeze_authority_revoked',
    'transfer_fee_bps',
    'hygiene_score',
  ];

  const rows = pools.map((pool) => {
    const mintInfo = inspectionsByMint[pool.mint];
    return [
      pool.cohort,
      pool.poolName,
      pool.poolAddress,
      pool.dexLabel,
      pool.symbol,
      pool.mint,
      pool.basePriceUsd,
      pool.priceChange24hPct ?? '',
      pool.reserveUsd.toFixed(2),
      pool.volume24hUsd.toFixed(2),
      pool.turnoverRatio.toFixed(4),
      pool.isChurnAnomaly,
      pool.buys24h,
      pool.sells24h,
      pool.orderFlowSkew.toFixed(4),
      mintInfo ? mintInfo.programLabel : 'NotSampled',
      mintInfo ? mintInfo.mintAuthorityRevoked : '',
      mintInfo ? mintInfo.freezeAuthorityRevoked : '',
      mintInfo ? mintInfo.transferFeeBps : '',
      mintInfo ? mintInfo.hygieneScore : '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function buildJsonDataset(
  input: EditorialBriefInput,
  inspectionsByMint: Record<string, SolanaMintInspection>,
): string {
  const payload = {
    schema: 'solanaledger.brief.v1',
    generatedAtIso: input.generatedAtIso,
    attribution: {
      marketData: 'Data provided by CoinGecko (https://www.coingecko.com/en/api)',
      chainState: 'Solana Mainnet-Beta JSON-RPC',
      analyticsModel: 'SolanaLedger Analytics Model (HHI, Turnover Anomaly, Skew, Hygiene)',
    },
    solanaEpochInfo: input.epochInfo,
    benchmarks: input.benchmarks,
    summary: {
      trendingHhi: input.trendingHhi,
      newHhi: input.newHhi,
      trendingTurnover: {
        medianTurnover: input.trendingTurnover.medianTurnover,
        p90Turnover: input.trendingTurnover.p90Turnover,
        churnAnomalyCount: input.trendingTurnover.churnAnomalyCount,
        churnVolumeSharePct: input.trendingTurnover.churnVolumeSharePct,
        breadthPositivePct: input.trendingTurnover.breadthPositivePct,
      },
      newTurnover: {
        medianTurnover: input.newTurnover.medianTurnover,
        p90Turnover: input.newTurnover.p90Turnover,
        churnAnomalyCount: input.newTurnover.churnAnomalyCount,
        churnVolumeSharePct: input.newTurnover.churnVolumeSharePct,
        breadthPositivePct: input.newTurnover.breadthPositivePct,
      },
      tokenCensus: input.census,
    },
    pools: {
      trending: input.trendingTurnover.pools,
      newLaunches: input.newTurnover.pools,
    },
    rpcInspectionsByMint: inspectionsByMint,
  };

  return JSON.stringify(payload, null, 2);
}
