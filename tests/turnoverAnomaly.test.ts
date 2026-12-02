import { describe, expect, it } from 'vitest';
import { computeTurnoverAndSkew } from '../src/analytics/turnoverAnomaly';
import type { PoolCohortItem } from '../src/types/ledger';

function makePool(overrides: Partial<PoolCohortItem>): PoolCohortItem {
  return {
    poolAddress: 'pool-1',
    poolName: 'TOKEN / SOL',
    mint: 'mint-1',
    symbol: 'TKN',
    name: 'Token',
    dexId: 'meteora',
    dexLabel: 'Meteora',
    basePriceUsd: 0.5,
    reserveUsd: 10_000,
    volume24hUsd: 20_000,
    priceChange24hPct: 10,
    buys24h: 60,
    sells24h: 40,
    poolCreatedAt: null,
    cohort: 'trending',
    ...overrides,
  };
}

describe('turnoverAnomaly', () => {
  it('handles empty input cleanly', () => {
    const res = computeTurnoverAndSkew([]);
    expect(res.pools).toEqual([]);
    expect(res.medianTurnover).toBe(0);
    expect(res.p90Turnover).toBe(0);
    expect(res.churnAnomalyCount).toBe(0);
    expect(res.breadthPositivePct).toBe(0);
  });

  it('computes turnoverRatio and orderFlowSkew for a single pool', () => {
    const res = computeTurnoverAndSkew([
      makePool({ reserveUsd: 50_000, volume24hUsd: 150_000, buys24h: 75, sells24h: 25 }),
    ]);
    expect(res.pools[0].turnoverRatio).toBeCloseTo(3, 4);
    expect(res.pools[0].orderFlowSkew).toBeCloseTo(0.5, 4);
    expect(res.pools[0].buySharePct).toBeCloseTo(75, 4);
    expect(res.pools[0].totalTx24h).toBe(100);
    expect(res.medianTurnover).toBeCloseTo(3, 4);
  });

  it('flags churn anomaly only when turnover > 25x AND reserve >= $1,000', () => {
    const res = computeTurnoverAndSkew([
      makePool({ poolAddress: 'high-churn', reserveUsd: 5_000, volume24hUsd: 200_000 }), // 40x, >= 1000
      makePool({ poolAddress: 'micro-dust', reserveUsd: 500, volume24hUsd: 20_000 }), // 40x, < 1000 -> NOT flagged
      makePool({ poolAddress: 'boundary', reserveUsd: 2_000, volume24hUsd: 50_000 }), // exact 25x -> NOT > 25
    ]);
    expect(res.churnAnomalyCount).toBe(1);
    expect(res.pools.find((p) => p.poolAddress === 'high-churn')?.isChurnAnomaly).toBe(true);
    expect(res.pools.find((p) => p.poolAddress === 'micro-dust')?.isChurnAnomaly).toBe(false);
    expect(res.pools.find((p) => p.poolAddress === 'boundary')?.isChurnAnomaly).toBe(false);
  });

  it('computes churnVolumeSharePct accurately', () => {
    const res = computeTurnoverAndSkew([
      makePool({ poolAddress: 'a', reserveUsd: 2_000, volume24hUsd: 75_000 }), // 37.5x churn
      makePool({ poolAddress: 'b', reserveUsd: 50_000, volume24hUsd: 25_000 }), // 0.5x normal
    ]);
    expect(res.churnVolumeSharePct).toBeCloseTo(75, 4);
  });

  it('computes median and p90 turnover quantiles accurately', () => {
    const ratios = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const pools = ratios.map((r, i) =>
      makePool({
        poolAddress: `p-${i}`,
        reserveUsd: 10_000,
        volume24hUsd: 10_000 * r,
      }),
    );
    const res = computeTurnoverAndSkew(pools);
    expect(res.medianTurnover).toBeCloseTo(5.5, 4);
    expect(res.p90Turnover).toBeCloseTo(9.1, 4);
  });

  it('computes 24h breadth positive percentage excluding null price changes', () => {
    const res = computeTurnoverAndSkew([
      makePool({ poolAddress: 'p1', priceChange24hPct: 12 }),
      makePool({ poolAddress: 'p2', priceChange24hPct: -4 }),
      makePool({ poolAddress: 'p3', priceChange24hPct: 0.1 }),
      makePool({ poolAddress: 'p4', priceChange24hPct: null }),
    ]);
    expect(res.positiveCount).toBe(2);
    expect(res.negativeCount).toBe(1);
    expect(res.breadthPositivePct).toBeCloseTo((2 / 3) * 100, 4);
  });

  it('handles zero-transaction pools with neutral 0 skew and 50% buyShare', () => {
    const res = computeTurnoverAndSkew([
      makePool({ buys24h: 0, sells24h: 0 }),
    ]);
    expect(res.pools[0].orderFlowSkew).toBe(0);
    expect(res.pools[0].buySharePct).toBe(50);
  });

  it('computes negative order-flow skew when sells dominate', () => {
    const res = computeTurnoverAndSkew([
      makePool({ buys24h: 20, sells24h: 80 }),
    ]);
    expect(res.pools[0].orderFlowSkew).toBeCloseTo(-0.6, 4);
    expect(res.avgOrderFlowSkew).toBeCloseTo(-0.6, 4);
  });

  it('caps top10SkewPools at 10 items sorted by volume descending', () => {
    const pools = Array.from({ length: 14 }, (_, i) =>
      makePool({
        poolAddress: `p-${i}`,
        volume24hUsd: (i + 1) * 1_000,
      }),
    );
    const res = computeTurnoverAndSkew(pools);
    expect(res.top10SkewPools).toHaveLength(10);
    expect(res.top10SkewPools[0].volume24hUsd).toBe(14_000);
    expect(res.top10SkewPools[9].volume24hUsd).toBe(5_000);
  });
});
