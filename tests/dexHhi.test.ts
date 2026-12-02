import { describe, expect, it } from 'vitest';
import { classifyHhiRegime, computeDexHhi } from '../src/analytics/dexHhi';
import type { PoolCohortItem } from '../src/types/ledger';

function makePool(overrides: Partial<PoolCohortItem>): PoolCohortItem {
  return {
    poolAddress: 'pool-1',
    poolName: 'SOL / USDC',
    mint: 'mint-1',
    symbol: 'SOL',
    name: 'Wrapped SOL',
    dexId: 'raydium',
    dexLabel: 'Raydium',
    basePriceUsd: 150,
    reserveUsd: 100_000,
    volume24hUsd: 200_000,
    priceChange24hPct: 4.5,
    buys24h: 100,
    sells24h: 80,
    poolCreatedAt: null,
    cohort: 'trending',
    ...overrides,
  };
}

describe('dexHhi', () => {
  it('classifies HHI regimes accurately around thresholds', () => {
    expect(classifyHhiRegime(0)).toBe('Competitive');
    expect(classifyHhiRegime(1499)).toBe('Competitive');
    expect(classifyHhiRegime(1500)).toBe('Moderate');
    expect(classifyHhiRegime(2500)).toBe('Moderate');
    expect(classifyHhiRegime(2501)).toBe('Dominant');
    expect(classifyHhiRegime(10000)).toBe('Dominant');
  });

  it('handles an empty cohort gracefully', () => {
    const res = computeDexHhi([]);
    expect(res.poolCount).toBe(0);
    expect(res.totalReserveUsd).toBe(0);
    expect(res.totalVolume24hUsd).toBe(0);
    expect(res.reserveHhi).toBe(0);
    expect(res.volumeHhi).toBe(0);
    expect(res.reserveRegime).toBe('Competitive');
    expect(res.dexShares).toEqual([]);
  });

  it('returns 10000 HHI and Dominant regime for a single-DEX monopoly', () => {
    const pools = [
      makePool({ poolAddress: 'p1', dexLabel: 'Raydium', reserveUsd: 500_000, volume24hUsd: 1_000_000 }),
      makePool({ poolAddress: 'p2', dexLabel: 'Raydium', reserveUsd: 300_000, volume24hUsd: 500_000 }),
    ];
    const res = computeDexHhi(pools);
    expect(res.reserveHhi).toBe(10000);
    expect(res.volumeHhi).toBe(10000);
    expect(res.reserveRegime).toBe('Dominant');
    expect(res.volumeRegime).toBe('Dominant');
    expect(res.top2ReserveSharePct).toBeCloseTo(100, 4);
  });

  it('computes equal 4-way split as HHI = 2500 (Moderate)', () => {
    const pools = [
      makePool({ poolAddress: 'p1', dexLabel: 'Raydium', reserveUsd: 100, volume24hUsd: 100 }),
      makePool({ poolAddress: 'p2', dexLabel: 'Meteora', reserveUsd: 100, volume24hUsd: 100 }),
      makePool({ poolAddress: 'p3', dexLabel: 'Orca', reserveUsd: 100, volume24hUsd: 100 }),
      makePool({ poolAddress: 'p4', dexLabel: 'PumpSwap', reserveUsd: 100, volume24hUsd: 100 }),
    ];
    const res = computeDexHhi(pools);
    expect(res.reserveHhi).toBe(2500);
    expect(res.volumeHhi).toBe(2500);
    expect(res.reserveRegime).toBe('Moderate');
    expect(res.top2ReserveSharePct).toBeCloseTo(50, 4);
  });

  it('computes competitive 10-way equal split as HHI = 1000', () => {
    const pools = Array.from({ length: 10 }, (_, idx) =>
      makePool({
        poolAddress: `p-${idx}`,
        dexLabel: `DEX-${idx}`,
        reserveUsd: 10_000,
        volume24hUsd: 50_000,
      }),
    );
    const res = computeDexHhi(pools);
    expect(res.reserveHhi).toBe(1000);
    expect(res.volumeHhi).toBe(1000);
    expect(res.reserveRegime).toBe('Competitive');
    expect(res.top2VolumeSharePct).toBeCloseTo(20, 4);
  });

  it('aggregates multiple pools on the same DEX and sorts descending by volume', () => {
    const pools = [
      makePool({ poolAddress: 'p1', dexLabel: 'Orca', reserveUsd: 400, volume24hUsd: 100 }),
      makePool({ poolAddress: 'p2', dexLabel: 'PumpSwap', reserveUsd: 50, volume24hUsd: 450 }),
      makePool({ poolAddress: 'p3', dexLabel: 'PumpSwap', reserveUsd: 50, volume24hUsd: 450 }),
    ];
    const res = computeDexHhi(pools);
    expect(res.dexShares[0].dexLabel).toBe('PumpSwap');
    expect(res.dexShares[0].poolCount).toBe(2);
    expect(res.dexShares[0].volumeSharePct).toBeCloseTo(90, 4);
    expect(res.dexShares[1].dexLabel).toBe('Orca');
    expect(res.dexShares[1].reserveSharePct).toBeCloseTo(80, 4);
    expect(res.volumeHhi).toBe(8200);
    expect(res.reserveHhi).toBe(6800);
  });

  it('ignores negative or NaN reserves and volumes safely', () => {
    const pools = [
      makePool({ poolAddress: 'p1', dexLabel: 'Raydium', reserveUsd: -500, volume24hUsd: Number.NaN }),
      makePool({ poolAddress: 'p2', dexLabel: 'Meteora', reserveUsd: 200, volume24hUsd: 1000 }),
    ];
    const res = computeDexHhi(pools);
    expect(res.totalReserveUsd).toBe(200);
    expect(res.totalVolume24hUsd).toBe(1000);
    expect(res.volumeHhi).toBe(10000);
  });

  it('tracks distinct reserve vs volume top-2 concentrations', () => {
    const pools = [
      makePool({ poolAddress: 'p1', dexLabel: 'Orca', reserveUsd: 700, volume24hUsd: 100 }),
      makePool({ poolAddress: 'p2', dexLabel: 'Raydium', reserveUsd: 200, volume24hUsd: 300 }),
      makePool({ poolAddress: 'p3', dexLabel: 'Meteora', reserveUsd: 100, volume24hUsd: 600 }),
    ];
    const res = computeDexHhi(pools);
    expect(res.top2ReserveSharePct).toBeCloseTo(90, 4);
    expect(res.top2VolumeSharePct).toBeCloseTo(90, 4);
    expect(res.dexShares[0].dexLabel).toBe('Meteora');
  });
});
