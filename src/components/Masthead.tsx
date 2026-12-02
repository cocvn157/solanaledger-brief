import { RefreshCw } from 'lucide-react';
import type { BenchmarkToken, CohortId, SolanaEpochInfo } from '../types/ledger';
import { formatInt, formatPct, formatPrice, formatUtcTimestamp } from '../utils/format';

interface MastheadProps {
  epochInfo: SolanaEpochInfo | null;
  activeCohort: CohortId;
  onCohortChange: (cohort: CohortId) => void;
  onRefresh: () => void;
  loading: boolean;
  lastUpdatedIso: string | null;
  benchmarks: BenchmarkToken[];
}

export function Masthead({
  epochInfo,
  activeCohort,
  onCohortChange,
  onRefresh,
  loading,
  lastUpdatedIso,
  benchmarks,
}: MastheadProps) {
  return (
    <header style={{ marginBottom: 20 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 16,
          paddingBottom: 16,
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1
              className="serif"
              style={{
                margin: 0,
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: 'var(--ink-primary)',
                lineHeight: 1.15,
              }}
            >
              SolanaLedger
            </h1>
            <span
              style={{
                display: 'inline-block',
                width: 1,
                height: 18,
                backgroundColor: 'var(--border-strong)',
              }}
            />
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink-secondary)' }}>
              Market-structure newsroom &amp; editorial brief desk
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginTop: 10,
            }}
          >
            <span className="status-pill mono">
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  backgroundColor: epochInfo ? 'var(--semantic-positive)' : 'var(--ink-muted)',
                }}
              />
              {epochInfo
                ? `Epoch ${formatInt(epochInfo.epoch)} · Slot ${formatInt(epochInfo.absoluteSlot)} · Block ${formatInt(epochInfo.blockHeight)}`
                : 'Solana RPC connecting'}
            </span>

            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="status-pill"
              style={{ textDecoration: 'none', color: 'var(--ink-primary)' }}
            >
              <img
                src="./coingecko-mark.svg"
                alt="CoinGecko"
                width={15}
                height={15}
                style={{ display: 'block' }}
              />
              <span>Data provided by CoinGecko</span>
            </a>

            {lastUpdatedIso ? (
              <span className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Updated {formatUtcTimestamp(lastUpdatedIso)}
              </span>
            ) : null}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segment-group" role="tablist" aria-label="Pool cohort mode">
            <button
              type="button"
              role="tab"
              aria-selected={activeCohort === 'compare'}
              className={`segment-btn ${activeCohort === 'compare' ? 'is-selected' : ''}`}
              onClick={() => onCohortChange('compare')}
            >
              Side-by-Side Compare
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeCohort === 'trending'}
              className={`segment-btn ${activeCohort === 'trending' ? 'is-selected' : ''}`}
              onClick={() => onCohortChange('trending')}
            >
              Trending Pools
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeCohort === 'new_pools'}
              className={`segment-btn ${activeCohort === 'new_pools' ? 'is-selected' : ''}`}
              onClick={() => onCohortChange('new_pools')}
            >
              New Launches
            </button>
          </div>

          <button
            type="button"
            className="btn-base"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw size={15} strokeWidth={1.6} />
            <span>{loading ? 'Refreshing' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Benchmark Ticker Strip */}
      <div
        className="editorial-panel"
        style={{
          marginTop: 14,
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-muted)' }}>
          Solana benchmarks (CoinGecko spot)
        </span>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 20 }}>
          {benchmarks.map((token) => {
            const pos = (token.change24hPct ?? 0) >= 0;
            return (
              <div
                key={token.mint}
                style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}
              >
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-primary)' }}>
                  {token.symbol}
                </span>
                <span className="mono" style={{ fontSize: 13, color: 'var(--ink-primary)' }}>
                  {formatPrice(token.priceUsd)}
                </span>
                {token.change24hPct !== null ? (
                  <span
                    className="mono"
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: pos ? 'var(--semantic-positive)' : 'var(--semantic-negative)',
                    }}
                  >
                    {formatPct(token.change24hPct)}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </header>
  );
}
