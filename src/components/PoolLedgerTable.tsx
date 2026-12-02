import { ArrowDownUp, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { PoolTurnoverMetric } from '../analytics/turnoverAnomaly';
import type { SolanaMintInspection } from '../types/ledger';
import {
  formatPct,
  formatPrice,
  formatSignedSkew,
  formatTurnover,
  formatUsd,
  shortenAddress,
} from '../utils/format';

export type SortField = 'volume' | 'reserve' | 'turnover' | 'change' | 'skew';

interface PoolLedgerTableProps {
  pools: PoolTurnoverMetric[];
  inspectionsByMint: Record<string, SolanaMintInspection>;
  selectedPoolAddress: string | null;
  onSelectPool: (pool: PoolTurnoverMetric) => void;
}

export function PoolLedgerTable({
  pools,
  inspectionsByMint,
  selectedPoolAddress,
  onSelectPool,
}: PoolLedgerTableProps) {
  const [query, setQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('volume');
  const [sortAsc, setSortAsc] = useState(false);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? pools.filter(
          (p) =>
            p.poolName.toLowerCase().includes(q) ||
            p.symbol.toLowerCase().includes(q) ||
            p.dexLabel.toLowerCase().includes(q) ||
            p.mint.toLowerCase().includes(q),
        )
      : pools;

    const dir = sortAsc ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'reserve':
          return (a.reserveUsd - b.reserveUsd) * dir;
        case 'turnover':
          return (a.turnoverRatio - b.turnoverRatio) * dir;
        case 'change':
          return ((a.priceChange24hPct ?? 0) - (b.priceChange24hPct ?? 0)) * dir;
        case 'skew':
          return (a.orderFlowSkew - b.orderFlowSkew) * dir;
        case 'volume':
        default:
          return (a.volume24hUsd - b.volume24hUsd) * dir;
      }
    });
  }, [pools, query, sortField, sortAsc]);

  const sortBtn = (field: SortField, label: string) => {
    const active = sortField === field;
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        style={{
          background: 'transparent',
          border: 'none',
          padding: 0,
          fontFamily: 'inherit',
          fontSize: 'inherit',
          fontWeight: active ? 600 : 500,
          color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <span>{label}</span>
        <ArrowDownUp size={12} strokeWidth={1.6} />
      </button>
    );
  };

  return (
    <section className="editorial-panel" style={{ padding: '20px 22px', marginBottom: 20 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <h2
            className="serif"
            style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--ink-primary)' }}
          >
            Market-structure pool ledger
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-secondary)' }}>
            Select any pool row to load CoinGecko multi-venue routing &amp; live Solana Mainnet RPC authority audit
          </p>
        </div>

        <div style={{ position: 'relative', width: 260 }}>
          <Search
            size={15}
            strokeWidth={1.6}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-muted)',
            }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter pair, DEX, or mint"
            aria-label="Filter pool ledger"
            style={{
              width: '100%',
              height: 34,
              padding: '0 10px 0 32px',
              borderRadius: 6,
              border: '1px solid var(--border-hairline)',
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--ink-primary)',
              fontSize: 13,
              fontFamily: 'var(--font-sans)',
            }}
          />
        </div>
      </div>

      <div className="ledger-table-wrap">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Pair &amp; Cohort</th>
              <th>DEX</th>
              <th className="num">Price</th>
              <th className="num">{sortBtn('change', '24h %')}</th>
              <th className="num">{sortBtn('reserve', 'Reserve')}</th>
              <th className="num">{sortBtn('volume', '24h Vol')}</th>
              <th className="num">{sortBtn('turnover', 'Turnover')}</th>
              <th className="num">{sortBtn('skew', 'Flow Skew')}</th>
              <th>RPC Mint Hygiene</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((pool) => {
              const isSelected = pool.poolAddress === selectedPoolAddress;
              const mintInfo = inspectionsByMint[pool.mint];
              const pctPos = (pool.priceChange24hPct ?? 0) >= 0;
              const skewPos = pool.orderFlowSkew >= 0;

              return (
                <tr
                  key={`${pool.cohort}-${pool.poolAddress}`}
                  className={isSelected ? 'is-active-row' : ''}
                  onClick={() => onSelectPool(pool)}
                >
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600 }}>{pool.poolName}</span>
                        <span
                          className={`status-pill ${
                            pool.cohort === 'trending' ? 'badge-neutral' : 'badge-positive'
                          }`}
                          style={{ padding: '1px 6px', fontSize: 11 }}
                        >
                          {pool.cohort === 'trending' ? 'Trending' : 'New'}
                        </span>
                      </div>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {shortenAddress(pool.mint, 5, 5)}
                      </span>
                    </div>
                  </td>

                  <td>{pool.dexLabel}</td>

                  <td className="num mono">{formatPrice(pool.basePriceUsd)}</td>

                  <td
                    className="num mono"
                    style={{
                      color:
                        pool.priceChange24hPct === null
                          ? 'var(--ink-muted)'
                          : pctPos
                            ? 'var(--semantic-positive)'
                            : 'var(--semantic-negative)',
                    }}
                  >
                    {formatPct(pool.priceChange24hPct)}
                  </td>

                  <td className="num mono">{formatUsd(pool.reserveUsd)}</td>
                  <td className="num mono">{formatUsd(pool.volume24hUsd)}</td>

                  <td className="num">
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span className="mono">{formatTurnover(pool.turnoverRatio)}</span>
                      {pool.isChurnAnomaly ? (
                        <span
                          className="status-pill badge-negative"
                          style={{ padding: '1px 6px', fontSize: 11 }}
                        >
                          Churn
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td
                    className="num mono"
                    style={{
                      color: skewPos ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
                    }}
                  >
                    {formatSignedSkew(pool.orderFlowSkew)}
                  </td>

                  <td>
                    {mintInfo && mintInfo.rpcVerified ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          className={`status-pill ${
                            mintInfo.hygieneScore >= 85
                              ? 'badge-positive'
                              : mintInfo.hygieneScore >= 50
                                ? 'badge-amber'
                                : 'badge-negative'
                          }`}
                          style={{ padding: '2px 7px', fontSize: 11 }}
                        >
                          {mintInfo.programLabel} · {mintInfo.hygieneScore}/100
                        </span>
                      </div>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        Click to audit
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: 24, color: 'var(--ink-muted)' }}>
                  No pools match the current filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
