import type {
  BenchmarkToken,
  PoolCohortItem,
  PoolCohortTag,
  TokenTopPool,
} from '../types/ledger';

export const GT_MIN_SPACING_MS = 1150;
export const GT_BACKOFF_SCHEDULE_MS = [2600, 5200, 8500] as const;
export const CACHE_TTL_MS = 180_000;

const GT_BASE = 'https://api.geckoterminal.com/api/v2/networks/solana';
const CG_SIMPLE_URL = 'https://api.coingecko.com/api/v3/simple/price';
const CACHE_PREFIX = 'sl_cg_';

export const BENCHMARK_MINTS: Array<{
  id: string;
  mint: string;
  symbol: string;
  name: string;
}> = [
  {
    id: 'solana',
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'SOL',
    name: 'Solana',
  },
  {
    id: 'jupiter-exchange-solana',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
  },
  {
    id: 'bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
  },
  {
    id: 'raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    symbol: 'RAY',
    name: 'Raydium',
  },
  {
    id: 'dogwifcoin',
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    symbol: 'WIF',
    name: 'dogwifhat',
  },
];

interface CacheEnvelope<T> {
  ts: number;
  data: T;
}

const memoryCache = new Map<string, CacheEnvelope<unknown>>();

function readCache<T>(key: string): T | null {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && now - mem.ts < CACHE_TTL_MS) {
    return mem.data as T;
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(`${CACHE_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEnvelope<T>;
        if (parsed && typeof parsed.ts === 'number' && now - parsed.ts < CACHE_TTL_MS) {
          memoryCache.set(key, parsed);
          return parsed.data;
        }
      }
    }
  } catch {
    // Ignore storage errors
  }

  return null;
}

function writeCache<T>(key: string, data: T): void {
  const envelope: CacheEnvelope<T> = { ts: Date.now(), data };
  memoryCache.set(key, envelope);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(envelope));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCoinGeckoCache(): void {
  memoryCache.clear();
  try {
    if (typeof sessionStorage !== 'undefined') {
      const keysToDelete: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(CACHE_PREFIX)) {
          keysToDelete.push(key);
        }
      }
      for (const k of keysToDelete) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Serialized pacing queue for GeckoTerminal endpoints (1150ms minimum spacing)
let gtQueueTail: Promise<void> = Promise.resolve();
let lastGtRequestAt = 0;

function enqueueGeckoTerminal<T>(task: () => Promise<T>): Promise<T> {
  const run = gtQueueTail.then(async () => {
    const elapsed = Date.now() - lastGtRequestAt;
    if (lastGtRequestAt > 0 && elapsed < GT_MIN_SPACING_MS) {
      await sleep(GT_MIN_SPACING_MS - elapsed);
    }
    lastGtRequestAt = Date.now();
    return task();
  });

  gtQueueTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function fetchJsonWithRetry(url: string, isGt: boolean): Promise<unknown> {
  const execute = async (): Promise<unknown> => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= GT_BACKOFF_SCHEDULE_MS.length; attempt++) {
      let res: Response;
      try {
        res = await fetch(url, {
          headers: { Accept: 'application/json' },
        });
      } catch (err) {
        // Browsers surface CORS-masked 429 rate-limits as TypeError: Failed to fetch
        lastError = err;
        if (attempt === GT_BACKOFF_SCHEDULE_MS.length) {
          throw err;
        }
        await sleep(GT_BACKOFF_SCHEDULE_MS[attempt]);
        continue;
      }

      if (res.ok) {
        return await res.json();
      }

      const retryable = res.status === 429 || res.status >= 500;
      lastError = new Error(`HTTP ${res.status}`);
      if (!retryable || attempt === GT_BACKOFF_SCHEDULE_MS.length) {
        throw lastError;
      }
      await sleep(GT_BACKOFF_SCHEDULE_MS[attempt]);
    }
    throw lastError instanceof Error ? lastError : new Error('Request failed');
  };

  return isGt ? enqueueGeckoTerminal(execute) : execute();
}

export function formatDexLabel(dexId: string): string {
  const normalized = dexId.toLowerCase();
  if (normalized.includes('meteora') && normalized.includes('dlmm')) return 'Meteora DLMM';
  if (normalized.includes('meteora')) return 'Meteora';
  if (normalized.includes('whirlpool') || normalized.includes('orca')) return 'Orca';
  if (normalized.includes('raydium') && normalized.includes('clmm')) return 'Raydium CLMM';
  if (normalized.includes('raydium') && normalized.includes('cpmm')) return 'Raydium CPMM';
  if (normalized.includes('raydium')) return 'Raydium';
  if (normalized.includes('pumpswap') || normalized.includes('pump-swap')) return 'PumpSwap';
  if (normalized.includes('pump')) return 'Pump.fun';
  if (normalized.includes('zerofi')) return 'ZeroFi';
  if (normalized.includes('phoenix')) return 'Phoenix';
  if (normalized.includes('lifinity')) return 'Lifinity';
  if (normalized.includes('stabble')) return 'Stabble';
  if (normalized.includes('saros')) return 'Saros';

  return dexId
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

interface GtRawPool {
  id?: string;
  type?: string;
  attributes?: {
    address?: string;
    name?: string;
    base_token_price_usd?: string;
    reserve_in_usd?: string;
    volume_usd?: { h24?: string };
    price_change_percentage?: { h24?: string };
    pool_created_at?: string | null;
    transactions?: {
      h24?: {
        buys?: number;
        sells?: number;
      };
    };
  };
  relationships?: {
    dex?: { data?: { id?: string } };
    base_token?: { data?: { id?: string } };
  };
}

interface GtRawToken {
  id?: string;
  type?: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    price_usd?: string;
  };
}

function parseCohortPayload(
  json: { data?: GtRawPool[]; included?: GtRawToken[] },
  cohort: PoolCohortTag,
): PoolCohortItem[] {
  const tokenById = new Map<string, { address: string; symbol: string; name: string }>();
  for (const item of json.included ?? []) {
    if (item.type === 'token' && item.id && item.attributes) {
      tokenById.set(item.id, {
        address: item.attributes.address ?? item.id.replace(/^solana_/, ''),
        symbol: (item.attributes.symbol ?? 'TOKEN').trim(),
        name: (item.attributes.name ?? 'Token').trim(),
      });
    }
  }

  const results: PoolCohortItem[] = [];
  const seenPools = new Set<string>();

  for (const pool of json.data ?? []) {
    if (!pool.attributes) continue;
    const poolAddress = pool.attributes.address ?? pool.id?.replace(/^solana_/, '') ?? '';
    const baseId = pool.relationships?.base_token?.data?.id ?? '';
    const tokenInfo = tokenById.get(baseId);
    const mint = tokenInfo?.address ?? baseId.replace(/^solana_/, '');
    if (!poolAddress || !mint || seenPools.has(poolAddress)) continue;

    const basePriceUsd = toFiniteNumber(pool.attributes.base_token_price_usd, 0);
    const reserveUsd = toFiniteNumber(pool.attributes.reserve_in_usd, 0);
    if (basePriceUsd <= 0 || reserveUsd <= 0) continue;

    seenPools.add(poolAddress);
    const dexId = pool.relationships?.dex?.data?.id ?? 'solana-dex';
    const poolName = pool.attributes.name ?? 'PAIR';
    const symbolFallback = poolName.split('/')[0]?.trim() || 'TOKEN';
    const rawPct = pool.attributes.price_change_percentage?.h24;

    results.push({
      poolAddress,
      poolName,
      mint,
      symbol: tokenInfo?.symbol || symbolFallback,
      name: tokenInfo?.name || symbolFallback,
      dexId,
      dexLabel: formatDexLabel(dexId),
      basePriceUsd,
      reserveUsd,
      volume24hUsd: toFiniteNumber(pool.attributes.volume_usd?.h24, 0),
      priceChange24hPct: rawPct !== undefined && rawPct !== null ? toFiniteNumber(rawPct, 0) : null,
      buys24h: toFiniteNumber(pool.attributes.transactions?.h24?.buys, 0),
      sells24h: toFiniteNumber(pool.attributes.transactions?.h24?.sells, 0),
      poolCreatedAt: pool.attributes.pool_created_at ?? null,
      cohort,
    });

    if (results.length >= 20) break;
  }

  return results;
}

export async function fetchTrendingPools(): Promise<PoolCohortItem[]> {
  const cacheKey = 'trending_pools_v1';
  const cached = readCache<PoolCohortItem[]>(cacheKey);
  if (cached) return cached;

  const url = `${GT_BASE}/trending_pools?page=1&include=base_token`;
  const json = (await fetchJsonWithRetry(url, true)) as {
    data?: GtRawPool[];
    included?: GtRawToken[];
  };
  const parsed = parseCohortPayload(json, 'trending');
  writeCache(cacheKey, parsed);
  return parsed;
}

export async function fetchNewPools(): Promise<PoolCohortItem[]> {
  const cacheKey = 'new_pools_v1';
  const cached = readCache<PoolCohortItem[]>(cacheKey);
  if (cached) return cached;

  const url = `${GT_BASE}/new_pools?page=1&include=base_token`;
  const json = (await fetchJsonWithRetry(url, true)) as {
    data?: GtRawPool[];
    included?: GtRawToken[];
  };
  const parsed = parseCohortPayload(json, 'new_pools');
  writeCache(cacheKey, parsed);
  return parsed;
}

export interface TokenTopPoolsResponse {
  mint: string;
  symbol: string;
  name: string;
  gtPriceUsd: number;
  pools: TokenTopPool[];
}

export async function fetchTokenTopPools(mint: string): Promise<TokenTopPoolsResponse> {
  const cacheKey = `token_top_pools_${mint}`;
  const cached = readCache<TokenTopPoolsResponse>(cacheKey);
  if (cached) return cached;

  const url = `${GT_BASE}/tokens/${encodeURIComponent(mint)}?include=top_pools`;
  const json = (await fetchJsonWithRetry(url, true)) as {
    data?: {
      attributes?: {
        symbol?: string;
        name?: string;
        price_usd?: string;
      };
    };
    included?: GtRawPool[];
  };

  const attrs = json.data?.attributes ?? {};
  const symbol = (attrs.symbol ?? 'TOKEN').trim() || 'TOKEN';
  const name = (attrs.name ?? symbol).trim() || symbol;
  const gtPriceUsd = toFiniteNumber(attrs.price_usd, 0);

  const pools: TokenTopPool[] = [];
  for (const item of json.included ?? []) {
    if (item.type !== 'pool' || !item.attributes) continue;
    const poolAddress = item.attributes.address ?? item.id?.replace(/^solana_/, '') ?? '';
    if (!poolAddress) continue;

    const dexId = item.relationships?.dex?.data?.id ?? 'solana-dex';
    const basePriceUsd = toFiniteNumber(item.attributes.base_token_price_usd, 0);
    const reserveUsd = toFiniteNumber(item.attributes.reserve_in_usd, 0);
    if (basePriceUsd <= 0 || reserveUsd <= 0) continue;

    const rawPct = item.attributes.price_change_percentage?.h24;

    pools.push({
      poolAddress,
      poolName: item.attributes.name ?? `${symbol} Pool`,
      dexId,
      dexLabel: formatDexLabel(dexId),
      basePriceUsd,
      reserveUsd,
      volume24hUsd: toFiniteNumber(item.attributes.volume_usd?.h24, 0),
      buys24h: toFiniteNumber(item.attributes.transactions?.h24?.buys, 0),
      sells24h: toFiniteNumber(item.attributes.transactions?.h24?.sells, 0),
      priceChange24hPct: rawPct !== undefined && rawPct !== null ? toFiniteNumber(rawPct, 0) : null,
      poolCreatedAt: item.attributes.pool_created_at ?? null,
    });
  }

  pools.sort((a, b) => b.reserveUsd - a.reserveUsd);

  const result: TokenTopPoolsResponse = {
    mint,
    symbol,
    name,
    gtPriceUsd: gtPriceUsd > 0 ? gtPriceUsd : pools[0]?.basePriceUsd ?? 0,
    pools,
  };

  writeCache(cacheKey, result);
  return result;
}

export async function fetchBenchmarks(): Promise<BenchmarkToken[]> {
  const cacheKey = 'cg_benchmarks_v1';
  const cached = readCache<BenchmarkToken[]>(cacheKey);
  if (cached) return cached;

  const ids = BENCHMARK_MINTS.map((b) => b.id).join(',');
  try {
    const url = `${CG_SIMPLE_URL}?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`;
    const json = (await fetchJsonWithRetry(url, false)) as Record<
      string,
      { usd?: number; usd_24h_change?: number }
    >;

    const result: BenchmarkToken[] = BENCHMARK_MINTS.map((item) => {
      const entry = json[item.id];
      return {
        mint: item.mint,
        symbol: item.symbol,
        name: item.name,
        priceUsd:
          typeof entry?.usd === 'number' && Number.isFinite(entry.usd) ? entry.usd : null,
        change24hPct:
          typeof entry?.usd_24h_change === 'number' && Number.isFinite(entry.usd_24h_change)
            ? entry.usd_24h_change
            : null,
      };
    });

    writeCache(cacheKey, result);
    return result;
  } catch {
    return BENCHMARK_MINTS.map((item) => ({
      mint: item.mint,
      symbol: item.symbol,
      name: item.name,
      priceUsd: null,
      change24hPct: null,
    }));
  }
}
