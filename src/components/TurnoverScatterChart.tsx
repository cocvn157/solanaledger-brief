import { useMemo, useState } from 'react';
import type { PoolTurnoverMetric } from '../analytics/turnoverAnomaly';
import { formatTurnover, formatUsd } from '../utils/format';

interface TurnoverScatterChartProps {
  pools: PoolTurnoverMetric[];
  selectedPoolAddress: string | null;
  onSelectPool: (pool: PoolTurnoverMetric) => void;
}

const CHART_W = 740;
const CHART_H = 380;
const PAD = { top: 24, right: 24, bottom: 48, left: 66 };

function formatAxisCompact(val: number): string {
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(0)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(0)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
}

export function TurnoverScatterChart({
  pools,
  selectedPoolAddress,
  onSelectPool,
}: TurnoverScatterChartProps) {
  const [hoveredAddress, setHoveredAddress] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const valid = pools.filter((p) => p.reserveUsd > 0 && p.volume24hUsd > 0);
    if (valid.length === 0) {
      return {
        valid: [],
        minLogX: 3,
        maxLogX: 7,
        minLogY: 3,
        maxLogY: 8,
      };
    }

    const logXs = valid.map((p) => Math.log10(p.reserveUsd));
    const logYs = valid.map((p) => Math.log10(p.volume24hUsd));

    const minLogX = Math.floor(Math.min(...logXs));
    const maxLogX = Math.ceil(Math.max(...logXs));
    const minLogY = Math.floor(Math.min(...logYs));
    const maxLogY = Math.ceil(Math.max(...logYs));

    return {
      valid,
      minLogX,
      maxLogX: Math.max(minLogX + 2, maxLogX),
      minLogY,
      maxLogY: Math.max(minLogY + 2, maxLogY),
    };
  }, [pools]);

  const plotW = CHART_W - PAD.left - PAD.right;
  const plotH = CHART_H - PAD.top - PAD.bottom;

  const toX = (reserveUsd: number) => {
    const lx = Math.log10(Math.max(1, reserveUsd));
    return PAD.left + ((lx - chartData.minLogX) / (chartData.maxLogX - chartData.minLogX)) * plotW;
  };

  const toY = (volUsd: number) => {
    const ly = Math.log10(Math.max(1, volUsd));
    return (
      PAD.top +
      plotH -
      ((ly - chartData.minLogY) / (chartData.maxLogY - chartData.minLogY)) * plotH
    );
  };

  const xTicks: number[] = [];
  for (let e = chartData.minLogX; e <= chartData.maxLogX; e++) {
    xTicks.push(e);
  }
  const yTicks: number[] = [];
  for (let e = chartData.minLogY; e <= chartData.maxLogY; e++) {
    yTicks.push(e);
  }

  const isoLines = [
    { mult: 1, label: '1×', stroke: '#9CA3AF', dash: '4 4' },
    { mult: 10, label: '10×', stroke: '#6B7280', dash: '4 4' },
    { mult: 25, label: '25× churn', stroke: '#C81E1E', dash: '6 3' },
  ].map((line) => {
    const logM = Math.log10(line.mult);
    const xStartExp = Math.max(chartData.minLogX, chartData.minLogY - logM);
    const xEndExp = Math.min(chartData.maxLogX, chartData.maxLogY - logM);
    if (xEndExp <= xStartExp) return null;

    const x1 = toX(10 ** xStartExp);
    const y1 = toY(10 ** (xStartExp + logM));
    const x2 = toX(10 ** xEndExp);
    const y2 = toY(10 ** (xEndExp + logM));
    return { ...line, x1, y1, x2, y2 };
  });

  const hoveredPool =
    chartData.valid.find((p) => p.poolAddress === hoveredAddress) ?? null;

  return (
    <article className="editorial-panel" style={{ padding: '20px 22px', position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div>
          <h2
            className="serif"
            style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--ink-primary)' }}
          >
            Liquidity vs 24h volume (log-log turnover map)
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-secondary)' }}>
            Click any pool dot to load CoinGecko top pools &amp; Solana RPC mint audit · Red dashed guide marks 25× churn threshold
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                backgroundColor: '#111827',
                display: 'inline-block',
              }}
            />
            Trending
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                backgroundColor: '#0F766E',
                display: 'inline-block',
              }}
            />
            New launch
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                backgroundColor: '#C81E1E',
                display: 'inline-block',
              }}
            />
            Churn &gt;25×
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Log-log scatter plot of reserve liquidity versus 24h volume"
      >
        {/* Grid lines */}
        {xTicks.map((exp) => {
          const x = toX(10 ** exp);
          return (
            <g key={`x-${exp}`}>
              <line x1={x} y1={PAD.top} x2={x} y2={PAD.top + plotH} stroke="#F3F4F6" strokeWidth={1} />
              <text
                x={x}
                y={PAD.top + plotH + 18}
                textAnchor="middle"
                fill="#6B7280"
                fontSize={11}
                fontFamily="JetBrains Mono, monospace"
              >
                {formatAxisCompact(10 ** exp)}
              </text>
            </g>
          );
        })}

        {yTicks.map((exp) => {
          const y = toY(10 ** exp);
          return (
            <g key={`y-${exp}`}>
              <line x1={PAD.left} y1={y} x2={PAD.left + plotW} y2={y} stroke="#F3F4F6" strokeWidth={1} />
              <text
                x={PAD.left - 8}
                y={y + 4}
                textAnchor="end"
                fill="#6B7280"
                fontSize={11}
                fontFamily="JetBrains Mono, monospace"
              >
                {formatAxisCompact(10 ** exp)}
              </text>
            </g>
          );
        })}

        {/* Iso-turnover diagonal guides */}
        {isoLines.map((line) =>
          line ? (
            <g key={line.label}>
              <line
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke={line.stroke}
                strokeWidth={1.2}
                strokeDasharray={line.dash}
              />
              <text
                x={line.x2 - 4}
                y={Math.max(PAD.top + 12, line.y2 - 6)}
                textAnchor="end"
                fill={line.stroke}
                fontSize={10}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={600}
              >
                {line.label}
              </text>
            </g>
          ) : null,
        )}

        {/* Axes */}
        <line
          x1={PAD.left}
          y1={PAD.top + plotH}
          x2={PAD.left + plotW}
          y2={PAD.top + plotH}
          stroke="#D1D5DB"
        />
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + plotH} stroke="#D1D5DB" />

        <text
          x={PAD.left + plotW / 2}
          y={CHART_H - 8}
          textAnchor="middle"
          fill="#4B5563"
          fontSize={11}
          fontFamily="Inter, sans-serif"
        >
          Pool Reserve Liquidity (USD, log scale)
        </text>
        <text
          x={16}
          y={PAD.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 16 ${PAD.top + plotH / 2})`}
          fill="#4B5563"
          fontSize={11}
          fontFamily="Inter, sans-serif"
        >
          24h Volume (USD, log scale)
        </text>

        {/* Data dots */}
        {chartData.valid.map((pool) => {
          const cx = toX(pool.reserveUsd);
          const cy = toY(pool.volume24hUsd);
          const isSelected = pool.poolAddress === selectedPoolAddress;
          const isHovered = pool.poolAddress === hoveredAddress;
          const fill = pool.isChurnAnomaly
            ? '#C81E1E'
            : pool.cohort === 'new_pools'
              ? '#0F766E'
              : '#111827';
          const radius = isSelected ? 7.5 : isHovered ? 6.5 : 5;

          return (
            <g
              key={`${pool.cohort}-${pool.poolAddress}`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredAddress(pool.poolAddress)}
              onMouseLeave={() => setHoveredAddress(null)}
              onClick={() => onSelectPool(pool)}
            >
              {isSelected ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={11}
                  fill="none"
                  stroke="#C81E1E"
                  strokeWidth={1.6}
                />
              ) : null}
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill={fill}
                fillOpacity={0.85}
                stroke="#FFFFFF"
                strokeWidth={1.3}
              />
            </g>
          );
        })}
      </svg>

      {hoveredPool ? (
        <div
          className="editorial-card"
          style={{
            marginTop: 8,
            padding: '8px 12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: 12,
            backgroundColor: '#F9FAFB',
          }}
        >
          <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
            {hoveredPool.poolName} ({hoveredPool.dexLabel})
          </span>
          <span className="mono" style={{ color: 'var(--ink-secondary)' }}>
            Vol {formatUsd(hoveredPool.volume24hUsd)} · TVL {formatUsd(hoveredPool.reserveUsd)} · Turnover{' '}
            {formatTurnover(hoveredPool.turnoverRatio)}
          </span>
        </div>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--ink-muted)' }}>
          Hover any point for telemetry or click to inspect multi-pool pricing &amp; RPC mint authorities.
        </div>
      )}
    </article>
  );
}
