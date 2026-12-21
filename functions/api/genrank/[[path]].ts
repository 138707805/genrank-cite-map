// GenRank.com API v2 프록시 (Cloudflare Pages Functions).
// - 키는 env.GENRANK_API_KEY에서만 읽고, 응답·로그·오류 메시지에 절대 넣지 않는다.
// - GET 전용, 경로·쿼리 파라미터 화이트리스트, language(ko|en) 검증, 에지 캐시 10분.

export interface Env {
  GENRANK_API_KEY?: string;
}

export const UPSTREAM_BASE = 'https://www.genrank.com/api/v2';
const UPSTREAM_TIMEOUT_MS = 10_000;
const EDGE_CACHE_SECONDS = 600;
const PREFIX = '/api/genrank/';

const FORWARD_HEADERS = [
  'ETag',
  'Retry-After',
  'X-RateLimit-Limit',
  'X-RateLimit-Remaining',
  'X-RateLimit-Reset',
  'X-Quota-Limit',
  'X-Quota-Remaining',
  'X-Quota-Month-Limit',
  'X-Quota-Month-Remaining',
  'X-GenRank-Stale',
];

const KEY = '[a-z0-9-]{1,80}';
const ID = '[A-Za-z0-9_-]{1,120}';
const SLUG = '[A-Za-z0-9가-힣_-]{1,160}';

type ParamCheck = (v: string) => boolean;
const int = (min: number, max: number): ParamCheck => (v) =>
  /^\d{1,6}$/.test(v) && Number(v) >= min && Number(v) <= max;

const PARAM_CHECKS: Record<string, ParamCheck> = {
  language: () => true, // 별도 검증(UNSUPPORTED_LANGUAGE)
  week: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v),
  limit: int(1, 200),
  offset: int(0, 100_000),
  q: (v) => v.trim().length > 0 && v.length <= 100,
  urls: int(0, 10),
  weeks: int(1, 52),
  top: int(1, 50),
  entity: (v) => new RegExp(`^${ID}$`).test(v),
  nodes: int(1, 200),
  min_answers: int(1, 1000),
  domains: int(1, 100),
  pin: (v) => /^[A-Za-z0-9_,-]{1,500}$/.test(v),
  region_id: (v) => /^[A-Za-z0-9_-]{1,60}$/.test(v),
  scope: (v) => v === 'national' || v === 'regional',
};

const ROUTES: { pattern: RegExp; params: string[] }[] = [
  { pattern: /^categories$/, params: ['language', 'q', 'limit', 'offset'] },
  { pattern: new RegExp(`^categories/${KEY}$`), params: ['language', 'week'] },
  { pattern: new RegExp(`^categories/${KEY}/rankings$`), params: ['language', 'week', 'limit', 'offset'] },
  { pattern: new RegExp(`^categories/${KEY}/history$`), params: ['language', 'weeks', 'top'] },
  { pattern: new RegExp(`^categories/${KEY}/matrix$`), params: ['language', 'limit', 'entity', 'pin'] },
  { pattern: new RegExp(`^categories/${KEY}/citations$`), params: ['language', 'week', 'limit', 'urls'] },
  { pattern: new RegExp(`^categories/${KEY}/graph$`), params: ['language', 'nodes', 'min_answers', 'domains', 'entity'] },
  { pattern: new RegExp(`^categories/${KEY}/questions$`), params: ['language', 'limit', 'offset'] },
  { pattern: /^models$/, params: ['language', 'scope'] },
  { pattern: /^runs$/, params: ['language', 'scope', 'weeks'] },
  { pattern: /^regions$/, params: ['language'] },
  { pattern: /^sources$/, params: ['language', 'week', 'limit', 'offset', 'q'] },
  { pattern: /^entities\/search$/, params: ['language', 'q', 'limit', 'offset'] },
  { pattern: new RegExp(`^entities/${ID}$`), params: ['language', 'week'] },
  { pattern: new RegExp(`^entities/${ID}/overview$`), params: ['language', 'week'] },
  { pattern: new RegExp(`^questions/${SLUG}/results$`), params: ['language', 'week', 'region_id'] },
];

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

const fail = (status: number, code: string, error: string) => json(status, { error, code });

/** 요청 경로를 디코드된 세그먼트로 검증하고 업스트림용(인코딩된) 경로를 돌려준다. */
export function resolvePath(pathname: string): { path: string; route: (typeof ROUTES)[number] } | null {
  if (!pathname.startsWith(PREFIX)) return null;
  const raw = pathname.slice(PREFIX.length).replace(/\/+$/, '');
  if (!raw) return null;
  const segments: string[] = [];
  for (const seg of raw.split('/')) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      return null;
    }
    if (!decoded || decoded === '.' || decoded.includes('..') || /[/\\?#]/.test(decoded)) return null;
    segments.push(decoded);
  }
  const plain = segments.join('/');
  const route = ROUTES.find((r) => r.pattern.test(plain));
  if (!route) return null;
  return { path: segments.map(encodeURIComponent).join('/'), route };
}

type EdgeCache = { match(req: Request): Promise<Response | undefined>; put(req: Request, res: Response): Promise<void> };

function defaultEdgeCache(): EdgeCache | undefined {
  return (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches?.default;
}

export interface ProxyDeps {
  fetch?: typeof fetch;
  cache?: EdgeCache;
  waitUntil?: (p: Promise<unknown>) => void;
}

export async function handleProxy(request: Request, env: Env, deps: ProxyDeps = {}): Promise<Response> {
  if (request.method !== 'GET') {
    return json(405, { error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET' });
  }

  const url = new URL(request.url);
  const resolved = resolvePath(url.pathname);
  if (!resolved) return fail(404, 'NOT_ALLOWED_PATH', 'This API path is not supported by the proxy');

  // 쿼리 파라미터 검증: 라우트별 화이트리스트, 중복 금지, 값 형식 검사
  const seen = new Set<string>();
  for (const [name, value] of url.searchParams) {
    if (seen.has(name)) return fail(400, 'INVALID_PARAM', `Duplicate parameter: ${name}`);
    seen.add(name);
    if (!resolved.route.params.includes(name)) return fail(400, 'INVALID_PARAM', `Parameter not allowed: ${name}`);
    if (name !== 'language' && !PARAM_CHECKS[name](value)) return fail(400, 'INVALID_PARAM', `Invalid value for ${name}`);
  }
  const language = url.searchParams.get('language');
  if (language !== 'ko' && language !== 'en') {
    return fail(400, 'UNSUPPORTED_LANGUAGE', 'language must be "ko" or "en"');
  }

  const apiKey = env.GENRANK_API_KEY?.trim();
  if (!apiKey) return fail(503, 'NO_API_KEY', 'GENRANK_API_KEY is not configured');

  // 캐시 키: 정렬된 쿼리의 프록시 URL (Authorization 미포함)
  const query = new URLSearchParams([...url.searchParams].sort(([a], [b]) => a.localeCompare(b))).toString();
  const cacheKey = new Request(`${url.origin}${PREFIX}${resolved.path}?${query}`, { method: 'GET' });
  const cache = deps.cache ?? defaultEdgeCache();
  const ifNoneMatch = request.headers.get('If-None-Match');

  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const etag = hit.headers.get('ETag');
      if (ifNoneMatch && etag && ifNoneMatch === etag) {
        return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'public, max-age=60', 'X-CiteMap-Cache': 'HIT' } });
      }
      return withClientHeaders(hit, 'HIT');
    }
  }

  const doFetch = deps.fetch ?? fetch;
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' };
  if (ifNoneMatch) headers['If-None-Match'] = ifNoneMatch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  let upstream: Response;
  try {
    upstream = await doFetch(`${UPSTREAM_BASE}/${resolved.path}?${query}`, { method: 'GET', headers, signal: controller.signal });
  } catch {
    return fail(503, 'UPSTREAM_TIMEOUT', 'GenRank.com API did not respond in time');
  } finally {
    clearTimeout(timer);
  }

  const out = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  for (const name of FORWARD_HEADERS) {
    const v = upstream.headers.get(name);
    if (v !== null) out.set(name, v);
  }

  if (upstream.status === 304) {
    out.delete('Content-Type');
    out.set('Cache-Control', 'public, max-age=60');
    return new Response(null, { status: 304, headers: out });
  }

  const body = await upstream.text();
  const isJson = (upstream.headers.get('Content-Type') ?? '').includes('json');
  if (!isJson) {
    return fail(upstream.ok ? 502 : upstream.status >= 500 ? 503 : upstream.status, 'UPSTREAM_ERROR', 'Unexpected response from GenRank.com API');
  }

  if (upstream.status !== 200) {
    out.set('Cache-Control', 'no-store');
    return new Response(body, { status: upstream.status, headers: out });
  }

  if (cache) {
    const stored = new Headers(out);
    stored.set('Cache-Control', `public, max-age=${EDGE_CACHE_SECONDS}`);
    const put = cache.put(cacheKey, new Response(body, { status: 200, headers: stored })).catch(() => undefined);
    if (deps.waitUntil) deps.waitUntil(put);
    else await put;
  }
  out.set('Cache-Control', 'public, max-age=60');
  out.set('X-CiteMap-Cache', 'MISS');
  return new Response(body, { status: 200, headers: out });
}

function withClientHeaders(res: Response, cacheState: string): Response {
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'public, max-age=60');
  headers.set('X-CiteMap-Cache', cacheState);
  return new Response(res.body, { status: res.status, headers });
}

interface PagesContext {
  request: Request;
  env: Env;
  waitUntil(p: Promise<unknown>): void;
}

export const onRequest = (ctx: PagesContext): Promise<Response> =>
  handleProxy(ctx.request, ctx.env, { waitUntil: (p) => ctx.waitUntil(p) });
