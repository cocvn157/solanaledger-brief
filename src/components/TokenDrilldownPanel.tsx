import { ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { TokenDrilldown } from '../types/ledger';
import {
  formatInt,
  formatPct,
  formatPrice,
  formatTurnover,
  formatUsd,
  shortenAddress,
} from '../utils/format';

interface TokenDrilldownPanelProps {
  drilldown: TokenDrilldown | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}

export function TokenDrilldownPanel({
  drilldown,
  loading,
  error,
  onClose,
}: TokenDrilldownPanelProps) {
  if (!drilldown && !loading && !error) return null;

  return (
    <section
      className="editorial-panel"
      style={{
        padding: '20px 22px',
        marginBottom: 20,
        borderLeft: '3px solid var(--accent-vermilion)',
      }}
      aria-label="Token drilldown and RPC authority audit"
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <h2
            className="serif"
            style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--ink-primary)' }}
          >
            {loading
              ? 'Loading token routing & RPC authority audit'
              : drilldown
                ? `${drilldown.symbol} (${drilldown.name}) — Multi-pool & Solana RPC Audit`
                : 'Token audit'}
          </h2>
          {drilldown ? (
            <div className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 4 }}>
              Mint: {drilldown.mint} · CoinGecko Ref Price: {formatPrice(drilldown.gtPriceUsd)}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className="btn-base"
          onClick={onClose}
          aria-label="Close token audit panel"
        >
          <X size={15} strokeWidth={1.6} />
          <span>Close</span>
        </button>
      </div>

      {error ? (
        <div
          className="status-pill badge-negative"
          style={{ padding: '8px 12px', fontSize: 13 }}
        >
          {error}
        </div>
      ) : null}

      {loading && !drilldown ? (
        <div style={{ fontSize: 13, color: 'var(--ink-secondary)', padding: '12px 0' }}>
          Querying CoinGecko `/tokens/{'{mint}'}?include=top_pools` and Solana Mainnet `getAccountInfo`…
        </div>
      ) : null}

      {drilldown ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.5fr)',
            gap: 20,
          }}
        >
          {/* Left: Live Solana RPC Mint Authority Card */}
          <div className="editorial-card" style={{ padding: 16, backgroundColor: '#F9FAFB' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-primary)' }}>
                Solana RPC Mint State
              </span>
              <span
                className={`status-pill ${
                  drilldown.mintInspection.hygieneScore >= 85
                    ? 'badge-positive'
                    : drilldown.mintInspection.hygieneScore >= 50
                      ? 'badge-amber'
                      : 'badge-negative'
                }`}
              >
                {drilldown.mintInspection.hygieneScore >= 85 ? (
                  <ShieldCheck size={14} strokeWidth={1.7} />
                ) : (
                  <ShieldAlert size={14} strokeWidth={1.7} />
                )}
                Hygiene {drilldown.mintInspection.hygieneScore}/100
              </span>
            </div>

            <dl
              style={{
                margin: 0,
                display: 'grid',
                gridTemplateColumns: '140px 1fr',
                rowGap: 8,
                columnGap: 10,
                fontSize: 12.5,
              }}
            >
              <dt style={{ color: 'var(--ink-muted)' }}>Program</dt>
              <dd className="mono" style={{ margin: 0, fontWeight: 500 }}>
                {drilldown.mintInspection.programLabel}
              </dd>

              <dt style={{ color: 'var(--ink-muted)' }}>Mint Authority</dt>
              <dd
                className="mono"
                style={{
                  margin: 0,
                  color: drilldown.mintInspection.mintAuthorityRevoked
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)',
                }}
              >
                {drilldown.mintInspection.mintAuthorityRevoked
                  ? 'Revoked (null)'
                  : shortenAddress(drilldown.mintInspection.mintAuthority ?? 'Active', 6, 4)}
              </dd>

              <dt style={{ color: 'var(--ink-muted)' }}>Freeze Authority</dt>
              <dd
                className="mono"
                style={{
                  margin: 0,
                  color: drilldown.mintInspection.freezeAuthorityRevoked
                    ? 'var(--semantic-positive)'
                    : 'var(--semantic-negative)',
                }}
              >
                {drilldown.mintInspection.freezeAuthorityRevoked
                  ? 'Revoked (null)'
                  : shortenAddress(drilldown.mintInspection.freezeAuthority ?? 'Active', 6, 4)}
              </dd>

              <dt style={{ color: 'var(--ink-muted)' }}>Transfer Fee Ext</dt>
              <dd className="mono" style={{ margin: 0 }}>
                {drilldown.mintInspection.hasTransferFee
                  ? `${drilldown.mintInspection.transferFeeBps} bps (${(drilldown.mintInspection.transferFeeBps / 100).toFixed(2)}%)`
                  : 'None (0 bps)'}
              </dd>

              <dt style={{ color: 'var(--ink-muted)' }}>Decimals / Supply</dt>
              <dd className="mono" style={{ margin: 0 }}>
                {drilldown.mintInspection.decimals} dec ·{' '}
                {drilldown.mintInspection.supplyUi !== null
                  ? formatInt(drilldown.mintInspection.supplyUi)
                  : '—'}
              </dd>
            </dl>
          </div>

          {/* Right: CoinGecko Top Pools across venues */}
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Pool</th>
                  <th>DEX</th>
                  <th className="num">Price</th>
                  <th className="num">24h %</th>
                  <th className="num">Reserve</th>
                  <th className="num">24h Vol</th>
                  <th className="num">Turnover</th>
                </tr>
              </thead>
              <tbody>
                {drilldown.pools.slice(0, 6).map((p) => (
                  <tr key={p.poolAddress}>
                    <td style={{ fontWeight: 500 }}>{p.poolName}</td>
                    <td>{p.dexLabel}</td>
                    <td className="num mono">{formatPrice(p.basePriceUsd)}</td>
                    <td
                      className="num mono"
                      style={{
                        color:
                          (p.priceChange24hPct ?? 0) >= 0
                            ? 'var(--semantic-positive)'
                            : 'var(--semantic-negative)',
                      }}
                    >
                      {formatPct(p.priceChange24hPct)}
                    </td>
                    <td className="num mono">{formatUsd(p.reserveUsd)}</td>
                    <td className="num mono">{formatUsd(p.volume24hUsd)}</td>
                    <td className="num mono">
                      {formatTurnover(p.reserveUsd > 0 ? p.volume24hUsd / p.reserveUsd : 0)}
                    </td>
                  </tr>
                ))}
                {drilldown.pools.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ color: 'var(--ink-muted)', textAlign: 'center' }}>
                      No active pools returned for this mint.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
