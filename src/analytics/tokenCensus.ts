import type { SolanaMintInspection } from '../types/ledger';

export type HygieneGrade = 'A' | 'B' | 'C' | 'D';

export interface TokenCensusSummary {
  totalInspected: number;
  rpcVerifiedCount: number;
  splCount: number;
  token2022Count: number;
  token2022SharePct: number;
  mintRevokedCount: number;
  mintRevokedPct: number;
  freezeRevokedCount: number;
  freezeRevokedPct: number;
  dualRevokedCount: number;
  dualRevokedPct: number;
  transferFeeCount: number;
  transferFeePct: number;
  avgHygieneScore: number;
  hygieneGrade: HygieneGrade;
}

export function computeMintHygieneScore(
  info: Pick<
    SolanaMintInspection,
    | 'mintAuthorityRevoked'
    | 'freezeAuthorityRevoked'
    | 'hasTransferFee'
    | 'transferFeeBps'
    | 'rpcVerified'
  >,
): number {
  if (!info.rpcVerified) return 0;

  let score = 0;
  if (info.mintAuthorityRevoked) score += 50;
  if (info.freezeAuthorityRevoked) score += 40;
  if (!info.hasTransferFee || info.transferFeeBps === 0) {
    score += 10;
  } else if (info.transferFeeBps <= 100) {
    score += 5;
  }
  return Math.max(0, Math.min(100, score));
}

export function classifyHygieneGrade(avgScore: number): HygieneGrade {
  if (avgScore >= 85) return 'A';
  if (avgScore >= 65) return 'B';
  if (avgScore >= 45) return 'C';
  return 'D';
}

export function computeTokenCensus(inspections: SolanaMintInspection[]): TokenCensusSummary {
  const totalInspected = inspections.length;
  const verified = inspections.filter((item) => item.rpcVerified);
  const denom = verified.length;

  if (denom === 0) {
    return {
      totalInspected,
      rpcVerifiedCount: 0,
      splCount: 0,
      token2022Count: 0,
      token2022SharePct: 0,
      mintRevokedCount: 0,
      mintRevokedPct: 0,
      freezeRevokedCount: 0,
      freezeRevokedPct: 0,
      dualRevokedCount: 0,
      dualRevokedPct: 0,
      transferFeeCount: 0,
      transferFeePct: 0,
      avgHygieneScore: 0,
      hygieneGrade: 'D',
    };
  }

  let splCount = 0;
  let token2022Count = 0;
  let mintRevokedCount = 0;
  let freezeRevokedCount = 0;
  let dualRevokedCount = 0;
  let transferFeeCount = 0;
  let hygieneSum = 0;

  for (const item of verified) {
    if (item.isToken2022) token2022Count += 1;
    else splCount += 1;

    if (item.mintAuthorityRevoked) mintRevokedCount += 1;
    if (item.freezeAuthorityRevoked) freezeRevokedCount += 1;
    if (item.mintAuthorityRevoked && item.freezeAuthorityRevoked) dualRevokedCount += 1;
    if (item.hasTransferFee && item.transferFeeBps > 0) transferFeeCount += 1;
    hygieneSum += item.hygieneScore;
  }

  const avgHygieneScore = Math.round(hygieneSum / denom);

  return {
    totalInspected,
    rpcVerifiedCount: denom,
    splCount,
    token2022Count,
    token2022SharePct: (token2022Count / denom) * 100,
    mintRevokedCount,
    mintRevokedPct: (mintRevokedCount / denom) * 100,
    freezeRevokedCount,
    freezeRevokedPct: (freezeRevokedCount / denom) * 100,
    dualRevokedCount,
    dualRevokedPct: (dualRevokedCount / denom) * 100,
    transferFeeCount,
    transferFeePct: (transferFeeCount / denom) * 100,
    avgHygieneScore,
    hygieneGrade: classifyHygieneGrade(avgHygieneScore),
  };
}
