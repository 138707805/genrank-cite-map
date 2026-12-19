// localStorage TTL 캐시 (+ ETag). 키: citamap:v1:<path>?<query>

export interface CacheEntry<T = unknown> {
  savedAt: number;
  etag?: string;
  data: T;
}

const PREFIX = 'citamap:v1:';
const HOUR = 3_600_000;

export function cacheKey(path: string, query: string): string {
  return `${PREFIX}${path}?${query}`;
}

/** 경로별 TTL: 카테고리 목록·models 24h, runs 60s, 카테고리 데이터 6h */
export function ttlFor(path: string): number {
  if (path === 'categories' || path === 'models') return 24 * HOUR;
  if (path === 'runs') return 60_000;
  return 6 * HOUR;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readCache<T>(key: string): CacheEntry<T> | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(key);
    return raw ? (JSON.parse(raw) as CacheEntry<T>) : null;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, entry: CacheEntry<T>): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(key, JSON.stringify(entry));
  } catch {
    // 저장 공간 초과 등: 오래된 항목을 비우고 한 번만 재시도
    clearCache();
    try {
      s.setItem(key, JSON.stringify(entry));
    } catch {
      /* 캐시 없이 계속 */
    }
  }
}

export function isFresh(entry: CacheEntry, ttl: number, now = Date.now()): boolean {
  return now - entry.savedAt < ttl;
}

/** contains가 있으면 그 문자열이 들어간 항목만 지운다(예: "categories/<key>/"). */
export function clearCache(contains = ''): void {
  const s = storage();
  if (!s) return;
  for (let i = s.length - 1; i >= 0; i--) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX) && k.includes(contains)) s.removeItem(k);
  }
}
