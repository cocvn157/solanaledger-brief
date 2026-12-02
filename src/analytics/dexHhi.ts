import type { PoolCohortItem } from '../types/ledger';

export type HhiRegime = 'Competitive' | 'Moderate' | 'Dominant';

export interface DexShareRow {
  dexLabel: string;
  poolCount: number;
  reserveUsd: number;
  reserveSharePct: number;
  volume24hUsd: number;
  volumeSharePct: number;
}

export interface DexHhiSummary {
  totalReserveUsd: number;
  totalVolume24hUsd: number;
  poolCount: number;
  reserveHhi: number;
  volumeHhi: number;
  reserveRegime: HhiRegime;
  volumeRegime: HhiRegime;
  top2ReserveSharePct: number;
  top2VolumeSharePct: number;
  dexShares: DexShareRow[];
}

export function classifyHhiRegime(hhi: number): HhiRegime {
  if (hhi < 1500) return 'Competitive';
  if (hhi <= 2500) return 'Moderate';
  return 'Dominant';
}

export function computeDexHhi(pools: PoolCohortItem[]): DexHhiSummary {
  if (pools.length === 0) {
    return {
      totalReserveUsd: 0,
      totalVolume24hUsd: 0,
      poolCount: 0,
      reserveHhi: 0,
      volumeHhi: 0,
      reserveRegime: 'Competitive',
      volumeRegime: 'Competitive',
      top2ReserveSharePct: 0,
      top2VolumeSharePct: 0,
      dexShares: [],
    };
  }

  const buckets = new Map<
    string,
    { poolCount: number; reserveUsd: number; volume24hUsd: number }
  >();

  let totalReserveUsd = 0;
  let totalVolume24hUsd = 0;

  for (const pool of pools) {
    const reserve = Number.isFinite(pool.reserveUsd) && pool.reserveUsd > 0 ? pool.reserveUsd : 0;
    const volume =
      Number.isFinite(pool.volume24hUsd) && pool.volume24hUsd > 0 ? pool.volume24hUsd : 0;
    const label = pool.dexLabel.trim() || 'Other DEX';

    totalReserveUsd += reserve;
    totalVolume24hUsd += volume;

    const current = buckets.get(label) ?? { poolCount: 0, reserveUsd: 0, volume24hUsd: 0 };
    current.poolCount += 1;
    current.reserveUsd += reserve;
    current.volume24hUsd += volume;
    buckets.set(label, current);
  }

  const dexShares: DexShareRow[] = Array.from(buckets.entries()).map(([dexLabel, agg]) => ({
    dexLabel,
    poolCount: agg.poolCount,
    reserveUsd: agg.reserveUsd,
    reserveSharePct: totalReserveUsd > 0 ? (agg.reserveUsd / totalReserveUsd) * 100 : 0,
    volume24hUsd: agg.volume24hUsd,
    volumeSharePct: totalVolume24hUsd > 0 ? (agg.volume24hUsd / totalVolume24hUsd) * 100 : 0,
  }));

  dexShares.sort((a, b) => {
    if (b.volume24hUsd !== a.volume24hUsd) return b.volume24hUsd - a.volume24hUsd;
    if (b.reserveUsd !== a.reserveUsd) return b.reserveUsd - a.reserveUsd;
    return a.dexLabel.localeCompare(b.dexLabel);
  });

  const reserveHhiRaw = dexShares.reduce(
    (sum, row) => sum + row.reserveSharePct * row.reserveSharePct,
    0,
  );
  const volumeHhiRaw = dexShares.reduce(
    (sum, row) => sum + row.volumeSharePct * row.volumeSharePct,
    0,
  );

  const byReserveDesc = [...dexShares].sort((a, b) => b.reserveSharePct - a.reserveSharePct);
  const byVolumeDesc = [...dexShares].sort((a, b) => b.volumeSharePct - a.volumeSharePct);

  const top2ReserveSharePct =
    (byReserveDesc[0]?.reserveSharePct ?? 0) + (byReserveDesc[1]?.reserveSharePct ?? 0);
  const top2VolumeSharePct =
    (byVolumeDesc[0]?.volumeSharePct ?? 0) + (byVolumeDesc[1]?.volumeSharePct ?? 0);

  const reserveHhi = Math.round(reserveHhiRaw);
  const volumeHhi = Math.round(volumeHhiRaw);

  return {
    totalReserveUsd,
    totalVolume24hUsd,
    poolCount: pools.length,
    reserveHhi,
    volumeHhi,
    reserveRegime: classifyHhiRegime(reserveHhi),
    volumeRegime: classifyHhiRegime(volumeHhi),
    top2ReserveSharePct,
    top2VolumeSharePct,
    dexShares,
  };
}
