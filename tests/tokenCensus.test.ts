import { describe, expect, it } from 'vitest';
import {
  classifyHygieneGrade,
  computeMintHygieneScore,
  computeTokenCensus,
} from '../src/analytics/tokenCensus';
import type { SolanaMintInspection } from '../src/types/ledger';

function makeInspection(overrides: Partial<SolanaMintInspection>): SolanaMintInspection {
  return {
    mint: 'mint-1',
    symbolHint: 'TKN',
    programLabel: 'SPL Token',
    isToken2022: false,
    mintAuthority: null,
    freezeAuthority: null,
    mintAuthorityRevoked: true,
    freezeAuthorityRevoked: true,
    decimals: 6,
    supplyUi: 1_000_000,
    hasTransferFee: false,
    transferFeeBps: 0,
    hygieneScore: 100,
    rpcVerified: true,
    ...overrides,
  };
}

describe('tokenCensus', () => {
  it('scores an unverified mint as 0', () => {
    expect(
      computeMintHygieneScore({
        rpcVerified: false,
        mintAuthorityRevoked: true,
        freezeAuthorityRevoked: true,
        hasTransferFee: false,
        transferFeeBps: 0,
      }),
    ).toBe(0);
  });

  it('awards 100 points when mint & freeze are revoked and no transfer fee', () => {
    expect(
      computeMintHygieneScore({
        rpcVerified: true,
        mintAuthorityRevoked: true,
        freezeAuthorityRevoked: true,
        hasTransferFee: false,
        transferFeeBps: 0,
      }),
    ).toBe(100);
  });

  it('deducts points when mint/freeze authorities remain active or transfer fee > 100 bps', () => {
    expect(
      computeMintHygieneScore({
        rpcVerified: true,
        mintAuthorityRevoked: false,
        freezeAuthorityRevoked: true,
        hasTransferFee: true,
        transferFeeBps: 50, // <= 100 bps => +5
      }),
    ).toBe(45);

    expect(
      computeMintHygieneScore({
        rpcVerified: true,
        mintAuthorityRevoked: false,
        freezeAuthorityRevoked: false,
        hasTransferFee: true,
        transferFeeBps: 500, // > 100 bps => +0
      }),
    ).toBe(0);
  });

  it('classifies hygiene grades A through D correctly', () => {
    expect(classifyHygieneGrade(95)).toBe('A');
    expect(classifyHygieneGrade(85)).toBe('A');
    expect(classifyHygieneGrade(70)).toBe('B');
    expect(classifyHygieneGrade(50)).toBe('C');
    expect(classifyHygieneGrade(44)).toBe('D');
  });

  it('handles empty or unverified-only lists cleanly', () => {
    const empty = computeTokenCensus([]);
    expect(empty.rpcVerifiedCount).toBe(0);
    expect(empty.hygieneGrade).toBe('D');

    const unverified = computeTokenCensus([
      makeInspection({ rpcVerified: false, hygieneScore: 0 }),
    ]);
    expect(unverified.totalInspected).toBe(1);
    expect(unverified.rpcVerifiedCount).toBe(0);
  });

  it('computes Token-2022 share and authority revocation percentages', () => {
    const items = [
      makeInspection({
        mint: 'm1',
        isToken2022: true,
        programLabel: 'Token-2022',
        mintAuthorityRevoked: true,
        freezeAuthorityRevoked: true,
        hasTransferFee: true,
        transferFeeBps: 150,
        hygieneScore: 90,
      }),
      makeInspection({
        mint: 'm2',
        isToken2022: false,
        programLabel: 'SPL Token',
        mintAuthorityRevoked: false,
        freezeAuthorityRevoked: true,
        hasTransferFee: false,
        transferFeeBps: 0,
        hygieneScore: 50,
      }),
    ];

    const res = computeTokenCensus(items);
    expect(res.rpcVerifiedCount).toBe(2);
    expect(res.splCount).toBe(1);
    expect(res.token2022Count).toBe(1);
    expect(res.token2022SharePct).toBeCloseTo(50, 4);
    expect(res.mintRevokedPct).toBeCloseTo(50, 4);
    expect(res.freezeRevokedPct).toBeCloseTo(100, 4);
    expect(res.dualRevokedPct).toBeCloseTo(50, 4);
    expect(res.transferFeeCount).toBe(1);
    expect(res.transferFeePct).toBeCloseTo(50, 4);
    expect(res.avgHygieneScore).toBe(70);
    expect(res.hygieneGrade).toBe('B');
  });

  it('ignores non-verified entries in denominator while tracking totalInspected', () => {
    const items = [
      makeInspection({ mint: 'm1', rpcVerified: true, hygieneScore: 100 }),
      makeInspection({ mint: 'm2', rpcVerified: false, hygieneScore: 0 }),
    ];
    const res = computeTokenCensus(items);
    expect(res.totalInspected).toBe(2);
    expect(res.rpcVerifiedCount).toBe(1);
    expect(res.avgHygieneScore).toBe(100);
    expect(res.hygieneGrade).toBe('A');
  });

  it('does not count 0-bps transferFeeConfig as an active transfer fee', () => {
    const items = [
      makeInspection({
        mint: 'm1',
        isToken2022: true,
        hasTransferFee: true,
        transferFeeBps: 0,
        hygieneScore: 100,
      }),
    ];
    const res = computeTokenCensus(items);
    expect(res.transferFeeCount).toBe(0);
    expect(res.transferFeePct).toBe(0);
  });
});
