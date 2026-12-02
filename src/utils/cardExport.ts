import type { EditorialBriefInput } from '../analytics/briefExporter';
import { formatInt, formatTurnover, formatUsd, formatUtcTimestamp } from './format';

const DEX_PALETTE = ['#111827', '#C81E1E', '#0F766E', '#D97706', '#2563EB', '#6B7280'];

export function renderInfographicPngDataUrl(input: EditorialBriefInput): string | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Editorial newsprint background
  ctx.fillStyle = '#FAFAFA';
  ctx.fillRect(0, 0, 1200, 675);

  // Top 4px vermilion newsroom rule
  ctx.fillStyle = '#C81E1E';
  ctx.fillRect(0, 0, 1200, 5);

  // Masthead
  ctx.fillStyle = '#111827';
  ctx.font = '700 32px "Source Serif 4", Georgia, serif';
  ctx.fillText('SolanaLedger Market-Structure Dispatch', 48, 56);

  ctx.fillStyle = '#4B5563';
  ctx.font = '500 15px "Inter", system-ui, sans-serif';
  const epochStr = input.epochInfo
    ? `Solana Epoch ${formatInt(input.epochInfo.epoch)} · Slot ${formatInt(input.epochInfo.absoluteSlot)}`
    : 'Solana Mainnet Telemetry';
  ctx.fillText(`${formatUtcTimestamp(input.generatedAtIso)}  ·  ${epochStr}`, 48, 84);

  // Horizontal hairline
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 102);
  ctx.lineTo(1152, 102);
  ctx.stroke();

  // 4 KPI Cards
  const kpis = [
    {
      label: 'Trending 24h Vol',
      value: formatUsd(input.trendingHhi.totalVolume24hUsd),
      sub: `${input.trendingHhi.poolCount} pools · ${formatUsd(input.trendingHhi.totalReserveUsd)} TVL`,
    },
    {
      label: 'Trending Vol HHI',
      value: `${formatInt(input.trendingHhi.volumeHhi)}`,
      sub: `${input.trendingHhi.volumeRegime} · New HHI ${formatInt(input.newHhi.volumeHhi)}`,
    },
    {
      label: 'Median Turnover',
      value: formatTurnover(input.trendingTurnover.medianTurnover),
      sub: `${input.trendingTurnover.churnAnomalyCount} churn flags (>25x) · New ${formatTurnover(input.newTurnover.medianTurnover)}`,
    },
    {
      label: 'RPC Mint Hygiene',
      value: `${input.census.avgHygieneScore}/100`,
      sub: `Grade ${input.census.hygieneGrade} · ${input.census.token2022SharePct.toFixed(0)}% Token-2022`,
    },
  ];

  const cardW = 258;
  const cardGap = 24;
  kpis.forEach((kpi, idx) => {
    const x = 48 + idx * (cardW + cardGap);
    const y = 122;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, cardW, 114);
    ctx.strokeStyle = '#E5E7EB';
    ctx.strokeRect(x, y, cardW, 114);

    ctx.fillStyle = '#6B7280';
    ctx.font = '500 13px "Inter", system-ui, sans-serif';
    ctx.fillText(kpi.label, x + 18, y + 30);

    ctx.fillStyle = '#111827';
    ctx.font = '600 30px "JetBrains Mono", monospace';
    ctx.fillText(kpi.value, x + 18, y + 68);

    ctx.fillStyle = '#4B5563';
    ctx.font = '400 12px "Inter", system-ui, sans-serif';
    ctx.fillText(kpi.sub, x + 18, y + 94);
  });

  // DEX Concentration Strip Panel
  const panelY = 260;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(48, panelY, 1104, 178);
  ctx.strokeStyle = '#E5E7EB';
  ctx.strokeRect(48, panelY, 1104, 178);

  ctx.fillStyle = '#111827';
  ctx.font = '600 16px "Source Serif 4", Georgia, serif';
  ctx.fillText('DEX 24h Volume Share Comparison (SolanaLedger Analytics Model)', 68, panelY + 32);

  const drawStackedBar = (
    label: string,
    shares: Array<{ dexLabel: string; volumeSharePct: number }>,
    barY: number,
  ) => {
    ctx.fillStyle = '#374151';
    ctx.font = '500 13px "Inter", system-ui, sans-serif';
    ctx.fillText(label, 68, barY + 18);

    const barX = 210;
    const barW = 920;
    const barH = 26;
    let cursor = barX;

    const top5 = shares.slice(0, 5);
    const restPct = Math.max(
      0,
      100 - top5.reduce((sum, s) => sum + s.volumeSharePct, 0),
    );
    const segments = restPct > 0.5 ? [...top5, { dexLabel: 'Other', volumeSharePct: restPct }] : top5;

    segments.forEach((seg, idx) => {
      const segW = Math.max(2, (seg.volumeSharePct / 100) * barW);
      ctx.fillStyle = DEX_PALETTE[idx % DEX_PALETTE.length];
      ctx.fillRect(cursor, barY, segW, barH);
      if (segW > 75) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.fillText(`${seg.dexLabel} ${seg.volumeSharePct.toFixed(0)}%`, cursor + 8, barY + 17);
      }
      cursor += segW;
    });
  };

  drawStackedBar('Trending Pools', input.trendingHhi.dexShares, panelY + 56);
  drawStackedBar('New Launches', input.newHhi.dexShares, panelY + 104);

  // Legend row inside panel
  let legendX = 210;
  input.trendingHhi.dexShares.slice(0, 5).forEach((row, idx) => {
    ctx.fillStyle = DEX_PALETTE[idx % DEX_PALETTE.length];
    ctx.fillRect(legendX, panelY + 148, 10, 10);
    ctx.fillStyle = '#4B5563';
    ctx.font = '500 12px "Inter", system-ui, sans-serif';
    const txt = `${row.dexLabel} (${row.volumeSharePct.toFixed(1)}%)`;
    ctx.fillText(txt, legendX + 16, panelY + 157);
    legendX += Math.min(200, txt.length * 7 + 34);
  });

  // Token Census & Standout Strip
  const footPanelY = 458;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(48, footPanelY, 1104, 146);
  ctx.strokeStyle = '#E5E7EB';
  ctx.strokeRect(48, footPanelY, 1104, 146);

  ctx.fillStyle = '#111827';
  ctx.font = '600 16px "Source Serif 4", Georgia, serif';
  ctx.fillText('On-Chain Solana RPC Mint Authority Census', 68, footPanelY + 32);

  const censusItems = [
    `Sampled Mints: ${input.census.rpcVerifiedCount} RPC-verified`,
    `Token-2022 Share: ${input.census.token2022SharePct.toFixed(1)}% (${input.census.token2022Count}/${input.census.rpcVerifiedCount})`,
    `Mint Authority Revoked: ${input.census.mintRevokedPct.toFixed(1)}%`,
    `Freeze Authority Revoked: ${input.census.freezeRevokedPct.toFixed(1)}%`,
    `Active Transfer Fees: ${input.census.transferFeeCount} mint(s)`,
    `Trending Breadth (+24h): ${input.trendingTurnover.breadthPositivePct.toFixed(1)}%`,
  ];

  ctx.fillStyle = '#374151';
  ctx.font = '500 14px "JetBrains Mono", monospace';
  censusItems.forEach((line, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    ctx.fillText(`• ${line}`, 68 + col * 540, footPanelY + 68 + row * 28);
  });

  // Footer Attribution
  ctx.fillStyle = '#6B7280';
  ctx.font = '500 13px "Inter", system-ui, sans-serif';
  ctx.fillText(
    `Data provided by CoinGecko (coingecko.com/en/api) · Solana Mainnet RPC · SolanaLedger Analytics Model`,
    48,
    644,
  );

  return canvas.toDataURL('image/png');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadDataUrl(filename: string, dataUrl: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
