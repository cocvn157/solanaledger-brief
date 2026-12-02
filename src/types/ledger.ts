export type CohortId = 'trending' | 'new_pools' | 'compare';

export type PoolCohortTag = 'trending' | 'new_pools';

export interface PoolCohortItem {
  poolAddress: string;
  poolName: string;
  mint: string;
  symbol: string;
  name: string;
  dexId: string;
  dexLabel: string;
  basePriceUsd: number;
  reserveUsd: number;
  volume24hUsd: number;
  priceChange24hPct: number | null;
  buys24h: number;
  sells24h: number;
  poolCreatedAt: string | null;
  cohort: PoolCohortTag;
}

export interface BenchmarkToken {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number | null;
  change24hPct: number | null;
}

export interface SolanaEpochInfo {
  epoch: number;
  absoluteSlot: number;
  blockHeight: number;
  slotIndex: number;
  slotsInEpoch: number;
  transactionCount: number | null;
}

export type TokenProgramLabel = 'SPL Token' | 'Token-2022' | 'Wrapped SOL' | 'Unknown';

export interface SolanaMintInspection {
  mint: string;
  symbolHint: string;
  programLabel: TokenProgramLabel;
  isToken2022: boolean;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  mintAuthorityRevoked: boolean;
  freezeAuthorityRevoked: boolean;
  decimals: number;
  supplyUi: number | null;
  hasTransferFee: boolean;
  transferFeeBps: number;
  hygieneScore: number;
  rpcVerified: boolean;
}

export interface TokenTopPool {
  poolAddress: string;
  poolName: string;
  dexId: string;
  dexLabel: string;
  basePriceUsd: number;
  reserveUsd: number;
  volume24hUsd: number;
  buys24h: number;
  sells24h: number;
  priceChange24hPct: number | null;
  poolCreatedAt: string | null;
}

export interface TokenDrilldown {
  mint: string;
  symbol: string;
  name: string;
  gtPriceUsd: number;
  pools: TokenTopPool[];
  mintInspection: SolanaMintInspection;
}
