import type { PoolCohortItem } from '../types/ledger';

export interface PoolTurnoverMetric extends PoolCohortItem {
  turnoverRatio: number;
  isChurnAnomaly: boolean;
  orderFlowSkew: number;
  totalTx24h: number;
  buySharePct: number;
}

export interface TurnoverCohortSummary {
  pools: PoolTurnoverMetric[];
  medianTurnover: number;
  p90Turnover: number;
  churnAnomalyCount: number;
  churnVolumeSharePct: number;
  breadthPositivePct: number;
  positiveCount: number;
  negativeCount: number;
  avgOrderFlowSkew: number;
  top10SkewPools: PoolTurnoverMetric[];
}

function quantile(sortedAsc: number[], q: number): number {
  if (sortedAsc.length === 0) return 0;
  if (sortedAsc.length === 1) return sortedAsc[0];
  const pos = (sortedAsc.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const lower = sortedAsc[base];
  const upper = sortedAsc[Math.min(base + 1, sortedAsc.length - 1)];
  return lower + rest * (upper - lower);
}

export function computeTurnoverAndSkew(
  pools: PoolCohortItem[],
  churnThreshold = 25,
  minReserveUsd = 1000,
): TurnoverCohortSummary {
  if (pools.length === 0) {
    return {
      pools: [],
      medianTurnover: 0,
      p90Turnover: 0,
      churnAnomalyCount: 0,
      churnVolumeSharePct: 0,
      breadthPositivePct: 0,
      positiveCount: 0,
      negativeCount: 0,
      avgOrderFlowSkew: 0,
      top10SkewPools: [],
    };
  }

  let totalVolume = 0;
  let churnVolume = 0;
  let churnAnomalyCount = 0;
  let positiveCount = 0;
  let negativeCount = 0;
  let priceBreadthEligible = 0;
  let skewSum = 0;

  const enriched: PoolTurnoverMetric[] = pools.map((pool) => {
    const reserve = Number.isFinite(pool.reserveUsd) && pool.reserveUsd > 0 ? pool.reserveUsd : 0;
    const volume =
      Number.isFinite(pool.volume24hUsd) && pool.volume24hUsd > 0 ? pool.volume24hUsd : 0;
    const buys = Number.isFinite(pool.buys24h) && pool.buys24h > 0 ? pool.buys24h : 0;
    const sells = Number.isFinite(pool.sells24h) && pool.sells24h > 0 ? pool.sells24h : 0;

    const turnoverRatio = reserve > 0 ? volume / reserve : 0;
    const isChurnAnomaly = reserve >= minReserveUsd && turnoverRatio > churnThreshold;
    const totalTx24h = buys + sells;
    const orderFlowSkew = totalTx24h > 0 ? (buys - sells) / totalTx24h : 0;
    const buySharePct = totalTx24h > 0 ? (buys / totalTx24h) * 100 : 50;

    totalVolume += volume;
    if (isChurnAnomaly) {
      churnAnomalyCount += 1;
      churnVolume += volume;
    }
    if (pool.priceChange24hPct !== null && Number.isFinite(pool.priceChange24hPct)) {
      priceBreadthEligible += 1;
      if (pool.priceChange24hPct > 0) positiveCount += 1;
      else if (pool.priceChange24hPct < 0) negativeCount += 1;
    }
    skewSum += orderFlowSkew;

    return {
      ...pool,
      turnoverRatio,
      isChurnAnomaly,
      orderFlowSkew,
      totalTx24h,
      buySharePct,
    };
  });

  const sortedTurnovers = enriched
    .map((p) => p.turnoverRatio)
    .sort((a, b) => a - b);

  const top10SkewPools = [...enriched]
    .sort((a, b) => {
      if (b.volume24hUsd !== a.volume24hUsd) return b.volume24hUsd - a.volume24hUsd;
      return Math.abs(b.orderFlowSkew) - Math.abs(a.orderFlowSkew);
    })
    .slice(0, 10);

  return {
    pools: enriched,
    medianTurnover: quantile(sortedTurnovers, 0.5),
    p90Turnover: quantile(sortedTurnovers, 0.9),
    churnAnomalyCount,
    churnVolumeSharePct: totalVolume > 0 ? (churnVolume / totalVolume) * 100 : 0,
    breadthPositivePct:
      priceBreadthEligible > 0 ? (positiveCount / priceBreadthEligible) * 100 : 0,
    positiveCount,
    negativeCount,
    avgOrderFlowSkew: skewSum / enriched.length,
    top10SkewPools,
  };
}
