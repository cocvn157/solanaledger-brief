import type { PoolTurnoverMetric } from '../analytics/turnoverAnomaly';
import { formatSignedSkew, formatUsd } from '../utils/format';

interface OrderFlowChartProps {
  pools: PoolTurnoverMetric[];
  selectedPoolAddress: string | null;
  onSelectPool: (pool: PoolTurnoverMetric) => void;
}

const SVG_W = 540;
const ROW_H = 32;
const PAD_TOP = 24;
const PAD_BOTTOM = 28;
const LABEL_W = 148;
const VALUE_W = 72;

export function OrderFlowChart({
  pools,
  selectedPoolAddress,
  onSelectPool,
}: OrderFlowChartProps) {
  const rows = pools.slice(0, 10);
  const svgH = PAD_TOP + Math.max(1, rows.length) * ROW_H + PAD_BOTTOM;
  const barAreaW = SVG_W - LABEL_W - VALUE_W - 16;
  const centerX = LABEL_W + barAreaW / 2;
  const halfW = barAreaW / 2 - 6;

  return (
    <article className="editorial-panel" style={{ padding: '20px 22px' }}>
      <div style={{ marginBottom: 12 }}>
        <h2
          className="serif"
          style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--ink-primary)' }}
        >
          Top-10 order-flow buy/sell skew
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-secondary)' }}>
          24h transaction imbalance (buys − sells) / total · SolanaLedger Analytics Model
        </p>
      </div>

      <svg
        viewBox={`0 0 ${SVG_W} ${svgH}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Diverging bar chart of buy versus sell transaction skew"
      >
        {/* Center zero axis */}
        <line
          x1={centerX}
          y1={PAD_TOP - 8}
          x2={centerX}
          y2={svgH - PAD_BOTTOM + 4}
          stroke="#9CA3AF"
          strokeWidth={1}
        />

        {/* Guide ticks */}
        <text
          x={centerX - halfW}
          y={14}
          textAnchor="start"
          fill="#B91C1C"
          fontSize={10}
          fontFamily="JetBrains Mono, monospace"
        >
          -100% sell
        </text>
        <text
          x={centerX}
          y={14}
          textAnchor="middle"
          fill="#6B7280"
          fontSize={10}
          fontFamily="JetBrains Mono, monospace"
        >
          0%
        </text>
        <text
          x={centerX + halfW}
          y={14}
          textAnchor="end"
          fill="#047857"
          fontSize={10}
          fontFamily="JetBrains Mono, monospace"
        >
          +100% buy
        </text>

        {rows.map((pool, idx) => {
          const y = PAD_TOP + idx * ROW_H;
          const isPositive = pool.orderFlowSkew >= 0;
          const mag = Math.min(1, Math.abs(pool.orderFlowSkew));
          const barW = Math.max(2, mag * halfW);
          const barX = isPositive ? centerX : centerX - barW;
          const fill = isPositive ? '#047857' : '#B91C1C';
          const isSelected = pool.poolAddress === selectedPoolAddress;
          const shortName =
            pool.poolName.length > 18 ? `${pool.poolName.slice(0, 17)}…` : pool.poolName;

          return (
            <g
              key={`${pool.cohort}-${pool.poolAddress}`}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectPool(pool)}
            >
              <rect
                x={0}
                y={y}
                width={SVG_W}
                height={ROW_H - 2}
                rx={4}
                fill={isSelected ? '#FEF2F2' : idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB'}
              />

              <text
                x={8}
                y={y + 19}
                fill="#111827"
                fontSize={11.5}
                fontFamily="Inter, sans-serif"
                fontWeight={isSelected ? 600 : 500}
              >
                {shortName}
              </text>

              {/* Background track */}
              <rect
                x={centerX - halfW}
                y={y + 10}
                width={halfW * 2}
                height={10}
                rx={2}
                fill="#F3F4F6"
              />

              {/* Skew bar */}
              <rect x={barX} y={y + 10} width={barW} height={10} rx={2} fill={fill} />

              <text
                x={SVG_W - 8}
                y={y + 19}
                textAnchor="end"
                fill={fill}
                fontSize={11.5}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={500}
              >
                {formatSignedSkew(pool.orderFlowSkew)}
              </text>
            </g>
          );
        })}

        {rows.length > 0 ? (
          <text
            x={8}
            y={svgH - 6}
            fill="#6B7280"
            fontSize={11}
            fontFamily="Inter, sans-serif"
          >
            Ranked by 24h volume (top: {formatUsd(rows[0].volume24hUsd)})
          </text>
        ) : null}
      </svg>
    </article>
  );
}
