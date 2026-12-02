import { useCallback, useEffect, useMemo, useState } from 'react';
import { type EditorialBriefInput } from './analytics/briefExporter';
import { computeDexHhi } from './analytics/dexHhi';
import { computeTokenCensus } from './analytics/tokenCensus';
import { computeTurnoverAndSkew, type PoolTurnoverMetric } from './analytics/turnoverAnomaly';
import { AttributionFooter } from './components/AttributionFooter';
import { DexShareStrip } from './components/DexShareStrip';
import { KpiStrip } from './components/KpiStrip';
import { Masthead } from './components/Masthead';
import { NewsroomStudio } from './components/NewsroomStudio';
import { OrderFlowChart } from './components/OrderFlowChart';
import { PoolLedgerTable } from './components/PoolLedgerTable';
import { TokenDrilldownPanel } from './components/TokenDrilldownPanel';
import { TurnoverScatterChart } from './components/TurnoverScatterChart';
import {
  BENCHMARK_MINTS,
  clearCoinGeckoCache,
  fetchBenchmarks,
  fetchNewPools,
  fetchTokenTopPools,
  fetchTrendingPools,
} from './services/coingecko';
import {
  fetchEpochInfo,
  inspectMintAccount,
  inspectMintBatch,
} from './services/solanaRpc';
import type {
  BenchmarkToken,
  CohortId,
  PoolCohortItem,
  SolanaEpochInfo,
  SolanaMintInspection,
  TokenDrilldown,
} from './types/ledger';

const INITIAL_BENCHMARKS: BenchmarkToken[] = BENCHMARK_MINTS.map((b) => ({
  ...b,
  priceUsd: null,
  change24hPct: null,
}));

export function App() {
  const [activeCohort, setActiveCohort] = useState<CohortId>('compare');
  const [trendingPools, setTrendingPools] = useState<PoolCohortItem[]>([]);
  const [newPools, setNewPools] = useState<PoolCohortItem[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkToken[]>(INITIAL_BENCHMARKS);
  const [epochInfo, setEpochInfo] = useState<SolanaEpochInfo | null>(null);
  const [inspectionsByMint, setInspectionsByMint] = useState<
    Record<string, SolanaMintInspection>
  >({});

  const [loading, setLoading] = useState<boolean>(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastUpdatedIso, setLastUpdatedIso] = useState<string | null>(null);

  const [selectedPoolAddress, setSelectedPoolAddress] = useState<string | null>(null);
  const [drilldown, setDrilldown] = useState<TokenDrilldown | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState<boolean>(false);
  const [drilldownError, setDrilldownError] = useState<string | null>(null);

  const loadMarketSnapshot = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setErrorBanner(null);

    if (forceRefresh) {
      clearCoinGeckoCache();
    }

    const [epochRes, benchRes, trendingRes, newRes] = await Promise.allSettled([
      fetchEpochInfo(),
      fetchBenchmarks(),
      fetchTrendingPools(),
      fetchNewPools(),
    ]);

    if (epochRes.status === 'fulfilled' && epochRes.value) {
      setEpochInfo(epochRes.value);
    }

    if (benchRes.status === 'fulfilled') {
      setBenchmarks(benchRes.value);
    }

    const nextTrending = trendingRes.status === 'fulfilled' ? trendingRes.value : [];
    const nextNew = newRes.status === 'fulfilled' ? newRes.value : [];

    if (trendingRes.status === 'fulfilled') {
      setTrendingPools(nextTrending);
    }
    if (newRes.status === 'fulfilled') {
      setNewPools(nextNew);
    }

    const errors: string[] = [];
    if (trendingRes.status === 'rejected') {
      errors.push('Trending pools feed temporarily throttled by CoinGecko');
    }
    if (newRes.status === 'rejected') {
      errors.push('New launches feed temporarily throttled by CoinGecko');
    }
    if (errors.length > 0) {
      setErrorBanner(errors.join(' · '));
    }

    setLastUpdatedIso(new Date().toISOString());
    setLoading(false);

    // Polite batch RPC inspection on up to 6 unique cohort mints (3 trending + 3 new launches)
    const sampleTargets: Array<{ mint: string; symbolHint: string }> = [];
    for (const p of nextTrending.slice(0, 3)) {
      sampleTargets.push({ mint: p.mint, symbolHint: p.symbol });
    }
    for (const p of nextNew.slice(0, 3)) {
      sampleTargets.push({ mint: p.mint, symbolHint: p.symbol });
    }
    for (const p of [...nextTrending.slice(3), ...nextNew.slice(3)]) {
      if (sampleTargets.length >= 10) break;
      sampleTargets.push({ mint: p.mint, symbolHint: p.symbol });
    }

    if (sampleTargets.length > 0) {
      const batch = await inspectMintBatch(sampleTargets, 6);
      setInspectionsByMint((prev) => ({ ...prev, ...batch }));
    }
  }, []);

  useEffect(() => {
    void loadMarketSnapshot(false);
  }, [loadMarketSnapshot]);

  const handleSelectPool = useCallback(
    async (pool: PoolTurnoverMetric) => {
      setSelectedPoolAddress(pool.poolAddress);
      setDrilldownLoading(true);
      setDrilldownError(null);

      try {
        const cachedMint = inspectionsByMint[pool.mint];
        const [topPoolsRes, mintRes] = await Promise.all([
          fetchTokenTopPools(pool.mint),
          cachedMint && cachedMint.rpcVerified
            ? Promise.resolve(cachedMint)
            : inspectMintAccount(pool.mint, pool.symbol),
        ]);

        setInspectionsByMint((prev) => ({ ...prev, [pool.mint]: mintRes }));
        setDrilldown({
          mint: pool.mint,
          symbol: topPoolsRes.symbol || pool.symbol,
          name: topPoolsRes.name || pool.name,
          gtPriceUsd: topPoolsRes.gtPriceUsd || pool.basePriceUsd,
          pools: topPoolsRes.pools,
          mintInspection: mintRes,
        });
      } catch (err) {
        setDrilldownError(
          err instanceof Error
            ? `Could not load CoinGecko token pools (${err.message}).`
            : 'Could not load CoinGecko token pools.',
        );
      } finally {
        setDrilldownLoading(false);
      }
    },
    [inspectionsByMint],
  );

  const trendingHhi = useMemo(() => computeDexHhi(trendingPools), [trendingPools]);
  const newHhi = useMemo(() => computeDexHhi(newPools), [newPools]);

  const trendingTurnover = useMemo(
    () => computeTurnoverAndSkew(trendingPools),
    [trendingPools],
  );
  const newTurnover = useMemo(() => computeTurnoverAndSkew(newPools), [newPools]);

  const census = useMemo(
    () => computeTokenCensus(Object.values(inspectionsByMint)),
    [inspectionsByMint],
  );

  const visiblePools = useMemo(() => {
    if (activeCohort === 'trending') return trendingTurnover.pools;
    if (activeCohort === 'new_pools') return newTurnover.pools;
    return [...trendingTurnover.pools, ...newTurnover.pools];
  }, [activeCohort, trendingTurnover.pools, newTurnover.pools]);

  const top10SkewPools = useMemo(() => {
    if (activeCohort === 'new_pools') return newTurnover.top10SkewPools;
    if (activeCohort === 'trending') return trendingTurnover.top10SkewPools;
    return [...trendingTurnover.pools, ...newTurnover.pools]
      .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
      .slice(0, 10);
  }, [activeCohort, trendingTurnover, newTurnover]);

  const briefInput: EditorialBriefInput = useMemo(
    () => ({
      generatedAtIso: lastUpdatedIso ?? new Date().toISOString(),
      epochInfo,
      activeCohort,
      trendingHhi,
      newHhi,
      trendingTurnover,
      newTurnover,
      census,
      benchmarks,
    }),
    [
      lastUpdatedIso,
      epochInfo,
      activeCohort,
      trendingHhi,
      newHhi,
      trendingTurnover,
      newTurnover,
      census,
      benchmarks,
    ],
  );

  return (
    <div>
      <div className="newsroom-top-rule" />
      <main className="newsroom-container">
        <Masthead
          epochInfo={epochInfo}
          activeCohort={activeCohort}
          onCohortChange={setActiveCohort}
          onRefresh={() => void loadMarketSnapshot(true)}
          loading={loading}
          lastUpdatedIso={lastUpdatedIso}
          benchmarks={benchmarks}
        />

        {errorBanner ? (
          <div
            className="editorial-card"
            style={{
              padding: '10px 14px',
              marginBottom: 16,
              borderColor: '#FECACA',
              backgroundColor: '#FEF2F2',
              color: 'var(--semantic-negative)',
              fontSize: 13,
            }}
          >
            {errorBanner}
          </div>
        ) : null}

        <KpiStrip
          activeCohort={activeCohort}
          trendingHhi={trendingHhi}
          newHhi={newHhi}
          trendingTurnover={trendingTurnover}
          newTurnover={newTurnover}
          census={census}
        />

        <DexShareStrip
          activeCohort={activeCohort}
          trendingHhi={trendingHhi}
          newHhi={newHhi}
        />

        <section className="charts-split-grid" style={{ marginBottom: 20 }}>
          <TurnoverScatterChart
            pools={visiblePools}
            selectedPoolAddress={selectedPoolAddress}
            onSelectPool={(p) => void handleSelectPool(p)}
          />
          <OrderFlowChart
            pools={top10SkewPools}
            selectedPoolAddress={selectedPoolAddress}
            onSelectPool={(p) => void handleSelectPool(p)}
          />
        </section>

        <TokenDrilldownPanel
          drilldown={drilldown}
          loading={drilldownLoading}
          error={drilldownError}
          onClose={() => {
            setDrilldown(null);
            setDrilldownError(null);
            setSelectedPoolAddress(null);
          }}
        />

        <PoolLedgerTable
          pools={visiblePools}
          inspectionsByMint={inspectionsByMint}
          selectedPoolAddress={selectedPoolAddress}
          onSelectPool={(p) => void handleSelectPool(p)}
        />

        <NewsroomStudio
          briefInput={briefInput}
          inspectionsByMint={inspectionsByMint}
        />

        <AttributionFooter />
      </main>
    </div>
  );
}

export default App;
