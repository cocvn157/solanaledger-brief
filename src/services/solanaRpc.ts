import { computeMintHygieneScore } from '../analytics/tokenCensus';
import type {
  SolanaEpochInfo,
  SolanaMintInspection,
  TokenProgramLabel,
} from '../types/ledger';

export const DEFAULT_SOLANA_RPC_URL = 'https://solana-rpc.publicnode.com';
export const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';
export const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

function getRpcUrl(): string {
  const configured =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_SOLANA_RPC_URL === 'string' &&
    import.meta.env.VITE_SOLANA_RPC_URL.trim()
      ? import.meta.env.VITE_SOLANA_RPC_URL.trim()
      : DEFAULT_SOLANA_RPC_URL;
  return configured;
}

async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(getRpcUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params,
    }),
  });

  if (!response.ok) {
    throw new Error(`Solana RPC HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    result?: T;
    error?: { code?: number; message?: string };
  };

  if (payload.error) {
    throw new Error(payload.error.message ?? 'Solana RPC error');
  }

  if (payload.result === undefined) {
    throw new Error('Empty Solana RPC result');
  }

  return payload.result;
}

interface RpcEpochInfoResult {
  epoch?: number;
  absoluteSlot?: number;
  blockHeight?: number;
  slotIndex?: number;
  slotsInEpoch?: number;
  transactionCount?: number | null;
}

export async function fetchEpochInfo(): Promise<SolanaEpochInfo | null> {
  try {
    const res = await rpcCall<RpcEpochInfoResult>('getEpochInfo', [
      { commitment: 'confirmed' },
    ]);
    if (
      typeof res.epoch !== 'number' ||
      typeof res.absoluteSlot !== 'number' ||
      typeof res.blockHeight !== 'number'
    ) {
      return null;
    }
    return {
      epoch: res.epoch,
      absoluteSlot: res.absoluteSlot,
      blockHeight: res.blockHeight,
      slotIndex: typeof res.slotIndex === 'number' ? res.slotIndex : 0,
      slotsInEpoch: typeof res.slotsInEpoch === 'number' ? res.slotsInEpoch : 432_000,
      transactionCount:
        typeof res.transactionCount === 'number' && Number.isFinite(res.transactionCount)
          ? res.transactionCount
          : null,
    };
  } catch {
    return null;
  }
}

interface ParsedAccountInfoResult {
  value: {
    owner?: string;
    data?: {
      program?: string;
      parsed?: {
        type?: string;
        info?: {
          mintAuthority?: string | null;
          freezeAuthority?: string | null;
          decimals?: number;
          supply?: string;
          extensions?: Array<{
            extension?: string;
            state?: {
              newerTransferFee?: { transferFeeBasisPoints?: number };
              olderTransferFee?: { transferFeeBasisPoints?: number };
            };
          }>;
        };
      };
    };
  } | null;
}

export async function inspectMintAccount(
  mint: string,
  symbolHint = 'TOKEN',
): Promise<SolanaMintInspection> {
  const isWrappedSol = mint === WRAPPED_SOL_MINT;

  try {
    const info = await rpcCall<ParsedAccountInfoResult>('getAccountInfo', [
      mint,
      { encoding: 'jsonParsed', commitment: 'confirmed' },
    ]);

    const val = info.value;
    const parsedInfo = val?.data?.parsed?.info;
    if (!val || !parsedInfo) {
      return {
        mint,
        symbolHint,
        programLabel: isWrappedSol ? 'Wrapped SOL' : 'Unknown',
        isToken2022: false,
        mintAuthority: null,
        freezeAuthority: null,
        mintAuthorityRevoked: false,
        freezeAuthorityRevoked: false,
        decimals: isWrappedSol ? 9 : 6,
        supplyUi: null,
        hasTransferFee: false,
        transferFeeBps: 0,
        hygieneScore: 0,
        rpcVerified: false,
      };
    }

    const owner = val.owner ?? '';
    const programName = val.data?.program ?? '';
    const isToken2022 =
      owner === TOKEN_2022_PROGRAM_ID || programName === 'spl-token-2022';

    let programLabel: TokenProgramLabel = 'Unknown';
    if (isWrappedSol) {
      programLabel = 'Wrapped SOL';
    } else if (isToken2022) {
      programLabel = 'Token-2022';
    } else if (owner === SPL_TOKEN_PROGRAM_ID || programName === 'spl-token') {
      programLabel = 'SPL Token';
    }

    const mintAuthority =
      typeof parsedInfo.mintAuthority === 'string' && parsedInfo.mintAuthority.length > 0
        ? parsedInfo.mintAuthority
        : null;
    const freezeAuthority =
      typeof parsedInfo.freezeAuthority === 'string' && parsedInfo.freezeAuthority.length > 0
        ? parsedInfo.freezeAuthority
        : null;

    const mintAuthorityRevoked = mintAuthority === null;
    const freezeAuthorityRevoked = freezeAuthority === null;

    const decimals =
      typeof parsedInfo.decimals === 'number' && Number.isFinite(parsedInfo.decimals)
        ? parsedInfo.decimals
        : isWrappedSol
          ? 9
          : 6;

    let supplyUi: number | null = null;
    if (typeof parsedInfo.supply === 'string') {
      const raw = Number(parsedInfo.supply);
      if (Number.isFinite(raw)) {
        supplyUi = raw / 10 ** decimals;
      }
    }

    let hasTransferFee = false;
    let transferFeeBps = 0;
    if (Array.isArray(parsedInfo.extensions)) {
      const feeExt = parsedInfo.extensions.find(
        (ext) => ext.extension === 'transferFeeConfig',
      );
      if (feeExt) {
        hasTransferFee = true;
        const newerBps = feeExt.state?.newerTransferFee?.transferFeeBasisPoints;
        const olderBps = feeExt.state?.olderTransferFee?.transferFeeBasisPoints;
        const picked = typeof newerBps === 'number' ? newerBps : olderBps;
        if (typeof picked === 'number' && Number.isFinite(picked) && picked >= 0) {
          transferFeeBps = picked;
        }
      }
    }

    const hygieneScore = computeMintHygieneScore({
      rpcVerified: true,
      mintAuthorityRevoked,
      freezeAuthorityRevoked,
      hasTransferFee,
      transferFeeBps,
    });

    return {
      mint,
      symbolHint,
      programLabel,
      isToken2022,
      mintAuthority,
      freezeAuthority,
      mintAuthorityRevoked,
      freezeAuthorityRevoked,
      decimals,
      supplyUi,
      hasTransferFee,
      transferFeeBps,
      hygieneScore,
      rpcVerified: true,
    };
  } catch {
    return {
      mint,
      symbolHint,
      programLabel: isWrappedSol ? 'Wrapped SOL' : 'Unknown',
      isToken2022: false,
      mintAuthority: null,
      freezeAuthority: null,
      mintAuthorityRevoked: false,
      freezeAuthorityRevoked: false,
      decimals: isWrappedSol ? 9 : 6,
      supplyUi: null,
      hasTransferFee: false,
      transferFeeBps: 0,
      hygieneScore: 0,
      rpcVerified: false,
    };
  }
}

export async function inspectMintBatch(
  targets: Array<{ mint: string; symbolHint: string }>,
  maxCount = 6,
): Promise<Record<string, SolanaMintInspection>> {
  const unique: Array<{ mint: string; symbolHint: string }> = [];
  const seen = new Set<string>();
  for (const t of targets) {
    if (!t.mint || seen.has(t.mint)) continue;
    seen.add(t.mint);
    unique.push(t);
    if (unique.length >= maxCount) break;
  }

  const settled = await Promise.allSettled(
    unique.map((t) => inspectMintAccount(t.mint, t.symbolHint)),
  );

  const map: Record<string, SolanaMintInspection> = {};
  settled.forEach((outcome, index) => {
    const target = unique[index];
    if (outcome.status === 'fulfilled') {
      map[target.mint] = outcome.value;
    }
  });
  return map;
}
