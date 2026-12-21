// 프록시(/api/genrank/*) 호출 클라이언트. sample 모드에서는 "예시 데이터"만 반환한다.
import { cacheKey, isFresh, readCache, ttlFor, writeCache } from './cache';
import type { DataMode } from './sampleMode';
import { getSampleResponse } from '../data/sample';

export type Params = Record<string, string | number | undefined>;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public retryAfter: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiResult<T> {
  data: T;
  /** 한도 초과·장애로 만료된 저장 응답을 대신 보여 줄 때의 원인 */
  staleBecause?: ApiError;
}

export interface GetOptions {
  signal?: AbortSignal;
  force?: boolean;
}

export interface Client {
  mode: DataMode;
  get<T>(path: string, params: Params, opts?: GetOptions): Promise<ApiResult<T>>;
}

export function buildQuery(params: Params): string {
  const qs = new URLSearchParams();
  for (const k of Object.keys(params).sort()) {
    const v = params[k];
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  return qs.toString();
}

function parseRetryAfter(v: string | null): number | null {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.ceil(n) : null;
}

export function createLiveClient(fetchImpl: typeof fetch = (...a) => fetch(...a)): Client {
  return {
    mode: 'live',
    async get<T>(path: string, params: Params, opts: GetOptions = {}): Promise<ApiResult<T>> {
      const query = buildQuery(params);
      const key = cacheKey(path, query);
      const cached = readCache<T>(key);
      if (cached && !opts.force && isFresh(cached, ttlFor(path))) return { data: cached.data };

      const headers: Record<string, string> = { Accept: 'application/json' };
      if (cached?.etag && !opts.force) headers['If-None-Match'] = cached.etag;

      let res: Response;
      try {
        res = await fetchImpl(`/api/genrank/${path}?${query}`, { headers, signal: opts.signal });
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') throw e;
        const err = new ApiError(0, 'NETWORK_ERROR', 'GenRank.com API에 연결하지 못했습니다.');
        if (cached) return { data: cached.data, staleBecause: err };
        throw err;
      }

      if (res.status === 304 && cached) {
        writeCache(key, { ...cached, savedAt: Date.now() });
        return { data: cached.data };
      }

      if (res.ok) {
        const data = (await res.json()) as T;
        if (res.headers.get('X-CiteMap-Stale') === '1') {
          // 서버(에지)가 업스트림 장애·한도로 저장본을 대신 줬다: 화면에 "잠시 전 데이터"로 알리고, 새 값처럼 저장하지 않는다
          return { data, staleBecause: new ApiError(200, 'SERVER_STALE', 'GenRank.com API 대신 서버에 저장된 응답') };
        }
        writeCache(key, { savedAt: Date.now(), etag: res.headers.get('ETag') ?? undefined, data });
        return { data };
      }

      let body: { error?: string; code?: string } = {};
      try {
        body = await res.json();
      } catch {
        /* 본문 없음 */
      }
      const err = new ApiError(res.status, body.code ?? `HTTP_${res.status}`, body.error ?? res.statusText, parseRetryAfter(res.headers.get('Retry-After')));
      // 한도 초과·일시 장애일 때만 저장된(만료) 응답을 대신 보여 준다. 샘플로 대체하지 않는다.
      if (cached && (res.status === 429 || res.status >= 500)) return { data: cached.data, staleBecause: err };
      throw err;
    },
  };
}

export function createSampleClient(): Client {
  return {
    mode: 'sample',
    async get<T>(path: string, params: Params): Promise<ApiResult<T>> {
      const data = getSampleResponse(path, params);
      if (data === undefined) throw new ApiError(404, 'NOT_FOUND', '예시 데이터에 없는 항목입니다.');
      return { data: structuredClone(data) as T };
    },
  };
}
