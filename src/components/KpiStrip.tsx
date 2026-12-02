import type { DexHhiSummary } from '../analytics/dexHhi';
import type { TokenCensusSummary } from '../analytics/tokenCensus';
import type { TurnoverCohortSummary } from '../analytics/turnoverAnomaly';
import type { CohortId } from '../types/ledger';
import { formatInt, formatTurnover, formatUsd } from '../utils/format';

interface KpiStripProps {
  activeCohort: CohortId;
  trendingHhi: DexHhiSummary;
  newHhi: DexHhiSummary;
  trendingTurnover: TurnoverCohortSummary;
  newTurnover: TurnoverCohortSummary;
  census: TokenCensusSummary;
}

export function KpiStrip({
  activeCohort,
  trendingHhi,
  newHhi,
  trendingTurnover,
  newTurnover,
  census,
}: KpiStripProps) {
  const focusHhi = activeCohort === 'new_pools' ? newHhi : trendingHhi;
  const focusTurnover = activeCohort === 'new_pools' ? newTurnover : trendingTurnover;
  const cohortTitle = activeCohort === 'new_pools' ? 'New Launches' : 'Trending Pools';

  const compareVolumeDelta =
    activeCohort === 'compare'
      ? `New Launches ${formatUsd(newHhi.totalVolume24hUsd)} across ${newHhi.poolCount} pools`
      : `${focusHhi.poolCount} pools · ${formatUsd(focusHhi.totalReserveUsd)} reserve TVL`;

  const cards = [
    {
      label: `${cohortTitle} 24h Volume`,
      value: formatUsd(focusHhi.totalVolume24hUsd),
      sub: compareVolumeDelta,
      note: 'CoinGecko DEX pools',
    },
    {
      label: 'DEX Volume HHI',
      value: formatInt(focusHhi.volumeHhi),
      sub:
        activeCohort === 'compare'
          ? `${focusHhi.volumeRegime} · New Launches ${formatInt(newHhi.volumeHhi)} (${newHhi.volumeRegime})`
          : `${focusHhi.volumeRegime} · Top-2 DEX ${focusHhi.top2VolumeSharePct.toFixed(1)}%`,
      note: 'SolanaLedger Analytics Model',
    },
    {
      label: 'Median Turnover & Churn',
      value: formatTurnover(focusTurnover.medianTurnover),
      sub: `${focusTurnover.churnAnomalyCount} churn alerts (>25×) · p90 ${formatTurnover(focusTurnover.p90Turnover)}`,
      note: 'SolanaLedger Analytics Model',
    },
    {
      label: 'RPC Authority Hygiene',
      value: census.rpcVerifiedCount > 0 ? `${census.avgHygieneScore}/100` : '—',
      sub:
        census.rpcVerifiedCount > 0
          ? `Grade ${census.hygieneGrade} · ${census.mintRevokedPct.toFixed(0)}% mint revoked · ${census.token2022SharePct.toFixed(0)}% Token-2022`
          : 'Inspecting top cohort mints',
      note: 'Solana Mainnet RPC + Model',
    },
  ];

  return (
    <section className="kpi-grid" style={{ marginBottom: 20 }} aria-label="Headline metrics">
      {cards.map((card) => (
        <article
          key={card.label}
          className="editorial-card"
          style={{
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-secondary)' }}>
              {card.label}
            </span>
          </div>

          <div
            className="mono"
            style={{
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: 'var(--ink-primary)',
              lineHeight: 1.1,
            }}
          >
            {card.value}
          </div>

          <div style={{ fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.4 }}>
            {card.sub}
          </div>

          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{card.note}</div>
        </article>
      ))}
    </section>
  );
}
