// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { freshSeconds, handleProxy, UPSTREAM_BASE } from '../../functions/api/genrank/[[path]]';
import { handleHealth } from '../../functions/api/health';

const KEY = 'test-key-not-real';
const env = { GENRANK_API_KEY: KEY };
const req = (path: string, init?: RequestInit) => new Request(`https://cite.example/api/genrank/${path}`, init);

function upstream(status: number, body: unknown, headers: Record<string, string> = {}) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers: body === null ? headers : { 'Content-Type': 'application/json', ...headers } }),
  );
}

function memoryCache() {
  const store = new Map<string, Response>();
  return {
    store,
    match: async (r: Request) => store.get(r.url)?.clone(),
    put: async (r: Request, res: Response) => void store.set(r.url, res),
  };
}

describe('GenRank 프록시', () => {
  it('허용 경로·파라미터만 업스트림으로 보내고 Authorization을 주입한다', async () => {
    const fetch = upstream(200, { ok: 1 }, { ETag: '"v1"', 'X-RateLimit-Remaining': '9', 'Set-Cookie': 'x=1' });
    const res = await handleProxy(req('categories/services-health-dental/rankings?limit=10&language=ko'), env, { fetch, cache: memoryCache() });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: 1 });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(`${UPSTREAM_BASE}/categories/services-health-dental/rankings?language=ko&limit=10`);
    expect((init!.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    expect(res.headers.get('ETag')).toBe('"v1"');
    expect(res.headers.get('X-RateLimit-Remaining')).toBe('9');
    expect(res.headers.get('Set-Cookie')).toBeNull();
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=60');
    expect([...res.headers.values()].join(' ')).not.toContain(KEY);
  });

  it('에지 캐시 히트 시 업스트림을 다시 부르지 않는다', async () => {
    const fetch = upstream(200, { n: 1 });
    const cache = memoryCache();
    await handleProxy(req('models?language=ko'), env, { fetch, cache });
    const again = await handleProxy(req('models?language=ko'), env, { fetch, cache });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(again.headers.get('X-CiteMap-Cache')).toBe('HIT');
    expect(await again.json()).toEqual({ n: 1 });
  });

  it.each([
    ['admin/keys?language=ko', 404],
    ['categories/../secret?language=ko', 404],
    ['categories/a%2Fb/rankings?language=ko', 404],
    ['categories/UPPER/rankings?language=ko', 404],
  ])('비허용 경로 %s → %i', async (path, status) => {
    const fetch = upstream(200, {});
    const res = await handleProxy(req(path), env, { fetch });
    expect(res.status).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('카테고리 질문 목록(questions)과 브랜드 overview(UUID) 경로를 허용한다', async () => {
    const fetch = upstream(200, { questions: [] });
    const q = await handleProxy(req('categories/services-health-dental/questions?language=ko&limit=50'), env, { fetch, cache: memoryCache() });
    expect(q.status).toBe(200);
    expect(fetch.mock.calls[0][0]).toBe(`${UPSTREAM_BASE}/categories/services-health-dental/questions?language=ko&limit=50`);
    const id = '42b4fe17-bb5f-47cf-b74a-ddcb6737f80f';
    const o = await handleProxy(req(`entities/${id}/overview?language=ko`), env, { fetch, cache: memoryCache() });
    expect(o.status).toBe(200);
    expect(fetch.mock.calls[1][0]).toBe(`${UPSTREAM_BASE}/entities/${id}/overview?language=ko`);
    const bad = await handleProxy(req('categories/services-health-dental/questions?language=ko&week=2026-12-20'), env, { fetch, cache: memoryCache() });
    expect(bad.status).toBe(400);
    // 동네 호명부: 지역 질문 목록은 region_id를 허용한다
    const rg = await handleProxy(req('categories/services-health-dental/questions?language=ko&limit=20&region_id=9b5a96de-72dc-48b7-973c-52fe26c27ecb'), env, { fetch, cache: memoryCache() });
    expect(rg.status).toBe(200);
    expect(fetch.mock.calls[2][0]).toBe(`${UPSTREAM_BASE}/categories/services-health-dental/questions?language=ko&limit=20&region_id=9b5a96de-72dc-48b7-973c-52fe26c27ecb`);
    const badRegion = await handleProxy(req('categories/services-health-dental/questions?language=ko&region_id=../x'), env, { fetch, cache: memoryCache() });
    expect(badRegion.status).toBe(400);
    // 지역 질문 결과(/questions/{slug}/results)도 허용
    const rs = await handleProxy(req('questions/services-health-dental--gg-anyang/results?language=ko&region_id=9b5a96de-72dc-48b7-973c-52fe26c27ecb'), env, { fetch, cache: memoryCache() });
    expect(rs.status).toBe(200);
    expect(fetch.mock.calls[3][0]).toBe(`${UPSTREAM_BASE}/questions/services-health-dental--gg-anyang/results?language=ko&region_id=9b5a96de-72dc-48b7-973c-52fe26c27ecb`);
  });
  it('비허용·잘못된 파라미터는 400 INVALID_PARAM', async () => {
    const fetch = upstream(200, {});
    for (const q of ['language=ko&debug=1', 'language=ko&limit=9999', 'language=ko&week=2026/12/13', 'language=ko&limit=1&limit=2']) {
      const res = await handleProxy(req(`categories/x/rankings?${q}`), env, { fetch });
      expect(res.status).toBe(400);
      expect((await res.json()).code).toBe('INVALID_PARAM');
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('language가 없거나 ko/en이 아니면 400 UNSUPPORTED_LANGUAGE', async () => {
    const fetch = upstream(200, {});
    for (const q of ['', '?language=ja']) {
      const res = await handleProxy(req(`categories${q}`), env, { fetch });
      expect(res.status).toBe(400);
      expect((await res.json()).code).toBe('UNSUPPORTED_LANGUAGE');
    }
  });

  it('GET 외 메서드는 405', async () => {
    const res = await handleProxy(req('categories?language=ko', { method: 'POST' }), env, { fetch: upstream(200, {}) });
    expect(res.status).toBe(405);
  });

  it('GENRANK_API_KEY가 없으면 503 NO_API_KEY, fetch 미호출', async () => {
    const fetch = upstream(200, {});
    const res = await handleProxy(req('categories?language=ko'), {}, { fetch });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'GENRANK_API_KEY is not configured', code: 'NO_API_KEY' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('업스트림 429의 상태·Retry-After·본문을 그대로 전달하고 캐시하지 않는다', async () => {
    const cache = memoryCache();
    const res = await handleProxy(req('categories?language=ko'), env, {
      fetch: upstream(429, { error: 'Too many', code: 'RATE_LIMITED' }, { 'Retry-After': '30' }),
      cache,
    });
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('30');
    expect(await res.json()).toEqual({ error: 'Too many', code: 'RATE_LIMITED' });
    expect(cache.store.size).toBe(0);
  });

  it('If-None-Match를 전달하고 304와 ETag를 돌려준다', async () => {
    const fetch = upstream(304, null, { ETag: '"v2"' });
    const res = await handleProxy(req('categories?language=en', { headers: { 'If-None-Match': '"v2"' } }), env, { fetch, cache: memoryCache() });
    expect(res.status).toBe(304);
    expect(res.headers.get('ETag')).toBe('"v2"');
    expect((fetch.mock.calls[0][1]!.headers as Record<string, string>)['If-None-Match']).toBe('"v2"');
  });

  it('네트워크 실패·타임아웃은 503 UPSTREAM_TIMEOUT (키 비노출)', async () => {
    const res = await handleProxy(req('categories?language=ko'), env, { fetch: vi.fn().mockRejectedValue(new Error(`boom ${KEY}`)) });
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(JSON.parse(text).code).toBe('UPSTREAM_TIMEOUT');
    expect(text).not.toContain(KEY);
  });
});

describe('프록시 에지 캐시 — 신선 기간과 STALE', () => {
  const T0 = 1_800_000_000_000;
  const H = 3_600_000;

  it('업종 목록은 24시간, 업종 데이터는 6시간 동안 HIT', async () => {
    const cache = memoryCache();
    const fetch = upstream(200, { n: 1 });
    await handleProxy(req('categories?language=ko'), env, { fetch, cache, now: () => T0 });
    await handleProxy(req('categories/x/rankings?language=ko'), env, { fetch, cache, now: () => T0 });
    const list = await handleProxy(req('categories?language=ko'), env, { fetch, cache, now: () => T0 + 23 * H });
    const data = await handleProxy(req('categories/x/rankings?language=ko'), env, { fetch, cache, now: () => T0 + 5 * H });
    expect([list.headers.get('X-CiteMap-Cache'), data.headers.get('X-CiteMap-Cache')]).toEqual(['HIT', 'HIT']);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(freshSeconds('categories')).toBe(86_400);
    expect(freshSeconds('categories/x/rankings')).toBe(21_600);
  });

  it.each([
    ['429', () => upstream(429, { error: 'Too many', code: 'RATE_LIMITED' }, { 'Retry-After': '30' })],
    ['503', () => upstream(503, { error: 'down', code: 'UNAVAILABLE' })],
    ['502 HTML', () => vi.fn(async () => new Response('<html>bad gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }))],
    ['네트워크 오류', () => vi.fn().mockRejectedValue(new Error('reset'))],
  ])('만료된 저장본이 있으면 업스트림 %s 때 STALE로 돌려준다', async (_n, failing) => {
    const cache = memoryCache();
    await handleProxy(req('categories/x/rankings?language=ko'), env, { fetch: upstream(200, { v: 'old' }, { ETag: '"o"' }), cache, now: () => T0 });
    const fetch = failing();
    const res = await handleProxy(req('categories/x/rankings?language=ko'), env, { fetch, cache, now: () => T0 + 7 * H });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ v: 'old' });
    expect(res.headers.get('X-CiteMap-Stale')).toBe('1');
    expect(res.headers.get('X-CiteMap-Cache')).toBe('STALE');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-CiteMap-Stored-At')).toBeNull();
  });

  it('저장본이 없으면 429는 그대로 전달, 만료 후 성공하면 새 값으로 MISS', async () => {
    const cache = memoryCache();
    const r429 = await handleProxy(req('categories/x/matrix?language=ko'), env, { fetch: upstream(429, { code: 'RATE_LIMITED' }), cache, now: () => T0 });
    expect(r429.status).toBe(429);
    expect(r429.headers.get('X-CiteMap-Stale')).toBeNull();
    await handleProxy(req('categories/x/matrix?language=ko'), env, { fetch: upstream(200, { v: 1 }), cache, now: () => T0 });
    const fresh = await handleProxy(req('categories/x/matrix?language=ko'), env, { fetch: upstream(200, { v: 2 }), cache, now: () => T0 + 7 * H });
    expect(fresh.headers.get('X-CiteMap-Cache')).toBe('MISS');
    expect(await fresh.json()).toEqual({ v: 2 });
  });

  it('만료 후 저장본 ETag로 다시 묻고, 304면 저장본을 HIT로 돌려주며 신선 기간을 다시 시작한다', async () => {
    const cache = memoryCache();
    await handleProxy(req('categories/x/graph?language=ko'), env, { fetch: upstream(200, { v: 1 }, { ETag: '"g1"' }), cache, now: () => T0 });
    const revalidate = upstream(304, null, { ETag: '"g1"' });
    const res = await handleProxy(req('categories/x/graph?language=ko'), env, { fetch: revalidate, cache, now: () => T0 + 7 * H });
    expect((revalidate.mock.calls[0][1]!.headers as Record<string, string>)['If-None-Match']).toBe('"g1"');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ v: 1 });
    const none = upstream(200, {});
    const again = await handleProxy(req('categories/x/graph?language=ko'), env, { fetch: none, cache, now: () => T0 + 12 * H });
    expect(again.headers.get('X-CiteMap-Cache')).toBe('HIT');
    expect(none).not.toHaveBeenCalled();
  });
});

describe('/api/health', () => {
  it('hasKey만 노출한다', async () => {
    const yes = await handleHealth(env).json();
    expect(yes).toEqual({ ok: true, hasKey: true });
    expect(JSON.stringify(yes)).not.toContain(KEY);
    expect(await handleHealth({}).json()).toEqual({ ok: true, hasKey: false });
    expect(await handleHealth({ GENRANK_API_KEY: '  ' }).json()).toEqual({ ok: true, hasKey: false });
  });
});
