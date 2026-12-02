import { describe, expect, it } from 'vitest';
import {
  buildCsvDataset,
  buildJsonDataset,
  buildMarkdownDispatch,
  buildXThread,
  clampTweet,
  type EditorialBriefInput,
} from '../src/analytics/briefExporter';
import { computeDexHhi } from '../src/analytics/dexHhi';
import { computeTokenCensus } from '../src/analytics/tokenCensus';
import { computeTurnoverAndSkew } from '../src/analytics/turnoverAnomaly';
import type { PoolCohortItem, SolanaMintInspection } from '../src/types/ledger';

function samplePools(cohort: 'trending' | 'new_pools'): PoolCohortItem[] {
  return [
    {
      poolAddress: `${cohort}-p1`,
      poolName: cohort === 'trending' ? 'JUP / USDC' : 'NEWAI / SOL',
      mint: `${cohort}-mint-1`,
      symbol: cohort === 'trending' ? 'JUP' : 'NEWAI',
      name: cohort === 'trending' ? 'Jupiter' : 'New AI',
      dexId: cohort === 'trending' ? 'meteora' : 'pumpswap',
      dexLabel: cohort === 'trending' ? 'Meteora' : 'PumpSwap',
      basePriceUsd: cohort === 'trending' ? 0.92 : 0.004,
      reserveUsd: cohort === 'trending' ? 2_400_000 : 12_000,
      volume24hUsd: cohort === 'trending' ? 8_500_000 : 420_000,
      priceChange24hPct: cohort === 'trending' ? 7.4 : 42.5,
      buys24h: 1250,
      sells24h: 820,
      poolCreatedAt: '2026-12-01T12:00:00Z',
      cohort,
    },
    {
      poolAddress: `${cohort}-p2`,
      poolName: cohort === 'trending' ? 'BONK / SOL' : 'MEME, "X" / SOL',
      mint: `${cohort}-mint-2`,
      symbol: cohort === 'trending' ? 'BONK' : 'MEMEX',
      name: cohort === 'trending' ? 'Bonk' : 'Meme X',
      dexId: 'raydium',
      dexLabel: 'Raydium',
      basePriceUsd: 0.000025,
      reserveUsd: 900_000,
      volume24hUsd: 1_200_000,
      priceChange24hPct: -3.2,
      buys24h: 400,
      sells24h: 600,
      poolCreatedAt: '2026-12-01T10:00:00Z',
      cohort,
    },
  ];
}

function buildSampleInput(): {
  input: EditorialBriefInput;
  inspections: Record<string, SolanaMintInspection>;
} {
  const trending = samplePools('trending');
  const newly = samplePools('new_pools');
  const inspectionsList: SolanaMintInspection[] = [
    {
      mint: 'trending-mint-1',
      symbolHint: 'JUP',
      programLabel: 'SPL Token',
      isToken2022: false,
      mintAuthority: null,
      freezeAuthority: null,
      mintAuthorityRevoked: true,
      freezeAuthorityRevoked: true,
      decimals: 6,
      supplyUi: 10_000_000_000,
      hasTransferFee: false,
      transferFeeBps: 0,
      hygieneScore: 100,
      rpcVerified: true,
    },
    {
      mint: 'new_pools-mint-1',
      symbolHint: 'NEWAI',
      programLabel: 'Token-2022',
      isToken2022: true,
      mintAuthority: 'Auth111',
      freezeAuthority: null,
      mintAuthorityRevoked: false,
      freezeAuthorityRevoked: true,
      decimals: 9,
      supplyUi: 1_000_000_000,
      hasTransferFee: true,
      transferFeeBps: 50,
      hygieneScore: 45,
      rpcVerified: true,
    },
  ];
  const inspections: Record<string, SolanaMintInspection> = {};
  for (const item of inspectionsList) inspections[item.mint] = item;

  return {
    input: {
      generatedAtIso: '2026-12-02T12:00:00Z',
      epochInfo: {
        epoch: 710,
        absoluteSlot: 306_420_910,
        blockHeight: 284_910_112,
        slotIndex: 120_000,
        slotsInEpoch: 432_000,
        transactionCount: 350_000_000_000,
      },
      activeCohort: 'compare',
      trendingHhi: computeDexHhi(trending),
      newHhi: computeDexHhi(newly),
      trendingTurnover: computeTurnoverAndSkew(trending),
      newTurnover: computeTurnoverAndSkew(newly),
      census: computeTokenCensus(inspectionsList),
      benchmarks: [
        {
          mint: 'So11111111111111111111111111111111111111112',
          symbol: 'SOL',
          name: 'Solana',
          priceUsd: 224.5,
          change24hPct: 3.1,
        },
      ],
    },
    inspections,
  };
}

describe('briefExporter', () => {
  it('clamps long text cleanly at <= 280 characters with ellipsis', () => {
    const longText = 'Solana DEX market structure '.repeat(20);
    const clamped = clampTweet(longText, 280);
    expect(clamped.length).toBeLessThanOrEqual(280);
    expect(clamped.endsWith('…')).toBe(true);
  });

  it('leaves short text untouched in clampTweet', () => {
    const short = 'Short editorial note';
    expect(clampTweet(short, 280)).toBe(short);
  });

  it('builds a 5-post X thread with every post strictly <= 280 chars', () => {
    const { input } = buildSampleInput();
    const thread = buildXThread(input);
    expect(thread).toHaveLength(5);
    for (const post of thread) {
      expect(post.body.length).toBeLessThanOrEqual(280);
      expect(post.charCount).toBe(post.body.length);
      expect(post.body.startsWith(`${post.index}/5`)).toBe(true);
    }
  });

  it('includes CoinGecko attribution and Epoch anchor in X thread', () => {
    const { input } = buildSampleInput();
    const thread = buildXThread(input);
    expect(thread[0].body).toContain('CoinGecko');
    expect(thread[0].body).toContain('Epoch 710');
  });

  it('builds Markdown Dispatch with required sections, tables, and attribution', () => {
    const { input } = buildSampleInput();
    const md = buildMarkdownDispatch(input);
    expect(md).toContain('# SolanaLedger Market-Structure Dispatch');
    expect(md).toContain('Epoch 710');
    expect(md).toContain('Data provided by CoinGecko');
    expect(md).toContain('SolanaLedger Analytics Model');
    expect(md).toContain('Peak Turnover Anomaly (>25×)');
    expect(md).toContain('NEWAI / SOL');
  });

  it('handles missing epochInfo in Markdown Dispatch without throwing', () => {
    const { input } = buildSampleInput();
    input.epochInfo = null;
    const md = buildMarkdownDispatch(input);
    expect(md).toContain('Mainnet RPC telemetry pending');
  });

  it('builds RFC-4180 escaped CSV dataset with all expected columns', () => {
    const { input, inspections } = buildSampleInput();
    const allPools = [...input.trendingTurnover.pools, ...input.newTurnover.pools];
    const csv = buildCsvDataset(allPools, inspections);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(5); // header + 4 pools
    expect(lines[0]).toContain('turnover_ratio,churn_anomaly');
    expect(csv).toContain('"MEME, ""X"" / SOL"');
    expect(csv).toContain('Token-2022');
  });

  it('builds parseable JSON dataset with schema and attribution metadata', () => {
    const { input, inspections } = buildSampleInput();
    const raw = buildJsonDataset(input, inspections);
    const parsed = JSON.parse(raw) as {
      schema: string;
      solanaEpochInfo: { epoch: number };
      pools: { trending: unknown[]; newLaunches: unknown[] };
      rpcInspectionsByMint: Record<string, unknown>;
    };
    expect(parsed.schema).toBe('solanaledger.brief.v1');
    expect(parsed.solanaEpochInfo.epoch).toBe(710);
    expect(parsed.pools.trending).toHaveLength(2);
    expect(parsed.pools.newLaunches).toHaveLength(2);
    expect(parsed.rpcInspectionsByMint['new_pools-mint-1']).toBeDefined();
  });

  it('clamps ultra-long pool names inside X thread post 4', () => {
    const { input } = buildSampleInput();
    input.trendingTurnover.pools[0].poolName = 'SUPER_ULTRA_LONG_TOKEN_SYMBOL_NAME_2026 / USDC_WRAPPED';
    input.trendingTurnover.pools[0].dexLabel = 'Meteora DLMM Concentrated Liquidity';
    const thread = buildXThread(input);
    expect(thread[3].body.length).toBeLessThanOrEqual(280);
  });
});
