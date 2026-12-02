import type { DexHhiSummary, DexShareRow } from '../analytics/dexHhi';
import type { CohortId } from '../types/ledger';
import { formatInt, formatUsd } from '../utils/format';

interface DexShareStripProps {
  activeCohort: CohortId;
  trendingHhi: DexHhiSummary;
  newHhi: DexHhiSummary;
}

const PALETTE = ['#111827', '#C81E1E', '#0F766E', '#D97706', '#2563EB', '#6B7280'];

function buildSegments(shares: DexShareRow[]): Array<{ label: string; pct: number; color: string }> {
  const top = shares.slice(0, 5);
  const topSum = top.reduce((acc, s) => acc + s.volumeSharePct, 0);
  const segments = top.map((s, idx) => ({
    label: s.dexLabel,
    pct: s.volumeSharePct,
    color: PALETTE[idx % PALETTE.length],
  }));

  if (100 - topSum > 0.4) {
    segments.push({
      label: 'Other DEXs',
      pct: Math.max(0, 100 - topSum),
      color: PALETTE[5],
    });
  }
  return segments;
}

function CohortBarRow({
  title,
  summary,
  colorMap,
}: {
  title: string;
  summary: DexHhiSummary;
  colorMap: Map<string, string>;
}) {
  const segments = buildSegments(summary.dexShares);
  const width = 920;
  const height = 34;

  let cursor = 0;
  const rects = segments.map((seg) => {
    const segW = (seg.pct / 100) * width;
    const x = cursor;
    cursor += segW;
    return {
      ...seg,
      x,
      w: Math.max(segW, 1.5),
      fill: colorMap.get(seg.label) ?? seg.color,
    };
  });

  const regimeBadge =
    summary.volumeRegime === 'Dominant'
      ? 'badge-negative'
      : summary.volumeRegime === 'Moderate'
        ? 'badge-amber'
        : 'badge-positive';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-primary)' }}>
            {title}
          </span>
          <span className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            {formatUsd(summary.totalVolume24hUsd)} vol · {summary.poolCount} pools
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="mono" style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
            Vol HHI {formatInt(summary.volumeHhi)} · Reserve HHI {formatInt(summary.reserveHhi)}
          </span>
          <span className={`status-pill ${regimeBadge}`}>{summary.volumeRegime}</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }}
        role="img"
        aria-label={`${title} DEX volume share bar`}
      >
        <rect x={0} y={0} width={width} height={height} fill="#F3F4F6" rx={6} />
        {rects.map((rect) => (
          <g key={rect.label}>
            <rect x={rect.x} y={0} width={rect.w} height={height} fill={rect.fill} />
            {rect.w > 86 ? (
              <text
                x={rect.x + 10}
                y={21}
                fill="#FFFFFF"
                fontSize={12}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={500}
              >
                {rect.label} {rect.pct.toFixed(0)}%
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function DexShareStrip({
  activeCohort,
  trendingHhi,
  newHhi,
}: DexShareStripProps) {
  const colorMap = new Map<string, string>();
  const combinedLabels: string[] = [];
  for (const row of [...trendingHhi.dexShares, ...newHhi.dexShares]) {
    if (!combinedLabels.includes(row.dexLabel)) {
      combinedLabels.push(row.dexLabel);
    }
  }
  combinedLabels.slice(0, 5).forEach((label, idx) => {
    colorMap.set(label, PALETTE[idx % 5]);
  });
  colorMap.set('Other DEXs', PALETTE[5]);

  const showTrending = activeCohort === 'compare' || activeCohort === 'trending';
  const showNew = activeCohort === 'compare' || activeCohort === 'new_pools';
  const legendSource =
    activeCohort === 'new_pools' ? newHhi.dexShares : trendingHhi.dexShares;

  return (
    <section className="editorial-panel" style={{ padding: '20px 22px', marginBottom: 20 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h2
            className="serif"
            style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--ink-primary)' }}
          >
            DEX market share &amp; concentration (HHI)
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-secondary)' }}>
            Proportional 24h volume share across Solana venues · SolanaLedger Analytics Model (HHI &lt; 1,500 Competitive, 1,500–2,500 Moderate, &gt; 2,500 Dominant)
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {showTrending ? (
          <CohortBarRow title="Trending Pools" summary={trendingHhi} colorMap={colorMap} />
        ) : null}
        {showNew ? (
          <CohortBarRow title="New Launches" summary={newHhi} colorMap={colorMap} />
        ) : null}
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          marginTop: 16,
          paddingTop: 12,
          borderTop: '1px solid var(--border-hairline)',
        }}
      >
        {legendSource.slice(0, 6).map((item) => (
          <div
            key={item.dexLabel}
            style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: colorMap.get(item.dexLabel) ?? PALETTE[5],
                display: 'inline-block',
              }}
            />
            <span style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>{item.dexLabel}</span>
            <span className="mono" style={{ color: 'var(--ink-muted)' }}>
              {item.volumeSharePct.toFixed(1)}% vol · {item.reserveSharePct.toFixed(1)}% TVL
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
