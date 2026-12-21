// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { renderEntity } from '../../functions/e/[slug]';
import { renderCategory } from '../../functions/c/[key]';
import { renderQuestion } from '../../functions/c/[key]/q/[slug]';
import snapshot from '../../data/categories-snapshot.json';
import { esc, type Snapshot } from '../lib/seo';

const TEMPLATE = '<html><head><!-- seo:head --><title>home</title><!-- /seo:head --></head><body><div id="root"><!-- seo:body --><!-- /seo:body --></div></body></html>';
const snap = snapshot as Snapshot;
const CAT = snap.categories.find((c) => c.leaders.length)!;

type Route = (path: string, url: URL) => Response | undefined;

function memoryCache() {
  const store = new Map<string, Response>();
  return { match: async (r: Request) => store.get(r.url)?.clone(), put: async (r: Request, res: Response) => void store.set(r.url, res) };
}

/** upstream: 경로(쿼리 제외) → 응답. 없으면 404 JSON */
function ctx(url: string, route: Route = () => undefined) {
  const fetch = vi.fn(async (input: string | URL | Request) => {
    const u = new URL(String(input));
    const path = u.pathname.replace('/api/v2/', '');
    return route(path, u) ?? Response.json({ code: 'NOT_FOUND' }, { status: 404 });
  });
  const next = vi.fn(async () => new Response('static page', { status: 200 }));
  return {
    request: new Request(url),
    env: { GENRANK_API_KEY: 'test-key-not-real', ASSETS: { fetch: async () => new Response(TEMPLATE, { headers: { 'Content-Type': 'text/html' } }) } },
    fetch: fetch as unknown as typeof globalThis.fetch,
    cache: memoryCache(),
    next,
    calls: fetch,
  };
}

const canonical = (html: string) => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];

describe('/c/{key} 함수', () => {
  it('스냅샷에 있는 업종은 사전 렌더 정적 파일로 넘기고 API를 부르지 않는다', async () => {
    const c = ctx(`https://h/c/${CAT.key}`);
    const res = await renderCategory(c, CAT.key);
    expect(await res.text()).toBe('static page');
    expect(c.next).toHaveBeenCalled();
    expect(c.calls).not.toHaveBeenCalled();
  });

  it('없는 업종은 실제 404 + noindex (홈 200 아님)', async () => {
    const c = ctx('https://h/c/zzz-none', (p) => (p === 'categories' ? Response.json({ meta: {}, total: 0, categories: [] }) : undefined));
    const res = await renderCategory(c, 'zzz-none');
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('<title>home</title>');
    expect(canonical(html)).toBeUndefined();
  });

  it('업종 목록을 확인할 수 없으면(429) 404로 단정하지 않고 503', async () => {
    const c = ctx('https://h/c/zzz-none', () => Response.json({ code: 'RATE_LIMITED' }, { status: 429 }));
    const res = await renderCategory(c, 'zzz-none');
    expect(res.status).toBe(503);
    expect(res.headers.get('Retry-After')).toBe('120');
  });
});

describe('/c/{key}/q/{slug} 함수', () => {
  const questions = {
    meta: { week_start: '2026-12-27' },
    questions: [
      { slug: 'best-dentist', text: '가장 좋은 치과는 어디인가요?' },
      { slug: 'cheap-implant', text: '임플란트 싸게 하는 곳' },
    ],
  };
  const ok: Route = (p) => (p === `categories/${CAT.key}/questions` ? Response.json(questions) : undefined);

  it('첫 HTML에 질문 제목·설명·자기 주소 canonical·og·요약이 들어간다', async () => {
    const c = ctx(`https://h/c/${CAT.key}/q/best-dentist`, ok);
    const res = await renderQuestion(c, CAT.key, 'best-dentist');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<title>가장 좋은 치과는 어디인가요? — ${esc(CAT.name_ko)} AI 답변·추천 브랜드 · Cite-Map</title>`);
    expect(canonical(html)).toBe(`https://genrank-cite-map.pages.dev/c/${CAT.key}/q/best-dentist`);
    expect(html).toContain('property="og:url" content="https://genrank-cite-map.pages.dev/c/');
    expect(html).toContain('<h1 class="mt-2 font-serif text-3xl font-bold">가장 좋은 치과는 어디인가요?</h1>');
    expect(html).toContain('https://www.genrank.com/ko-kr/q/best-dentist');
    expect(html).toContain('측정 주 2026-53주 (2026-12-27 기준)');
    expect(html).toContain(`/c/${CAT.key}/q/cheap-implant`);
    expect(c.calls.mock.calls.map(([u]) => String(u))).toEqual([`https://www.genrank.com/api/v2/categories/${CAT.key}/questions?language=ko`]);
  });

  it('없는 질문·없는 업종은 404', async () => {
    expect((await renderQuestion(ctx('https://h/x', ok), CAT.key, 'no-such-q')).status).toBe(404);
    const none = ctx('https://h/x', (p) => (p === 'categories' ? Response.json({ meta: {}, total: 0, categories: [] }) : undefined));
    expect((await renderQuestion(none, 'zzz-none', 'q')).status).toBe(404);
  });

  it('질문 목록이 503이면 업종 메타를 넣은 앱 화면을 503으로(404 아님)', async () => {
    const c = ctx('https://h/x', () => Response.json({ code: 'UNAVAILABLE' }, { status: 503 }));
    const res = await renderQuestion(c, CAT.key, 'best-dentist');
    expect(res.status).toBe(503);
    expect(canonical(await res.text())).toBe(`https://genrank-cite-map.pages.dev/c/${CAT.key}`);
  });
});

describe('/e/{slug} 함수', () => {
  const found = {
    meta: {},
    entities: [
      { id: 'x1', slug: '가람치과-수원', name: '가람치과 수원', categories: [{ key: CAT.key, name_ko: CAT.name_ko, name_en: '' }], match: { kind: 'exact', score: 1 } },
      { id: 'x2', slug: '가람', name: '가람', categories: [] },
    ],
  };
  const overview = {
    meta: { week_start: '2026-12-20' },
    entity: { id: 'x1', slug: '가람치과-수원', name: '가람치과 수원', description: '수원 치과' },
    categories: [{ key: CAT.key, name_ko: CAT.name_ko, name_en: '', rank: 37, total: 216, score: 1 }],
    questions: [],
    co_mentions: [],
    sources: [],
    partial: [],
  };

  it('스냅샷 상위 3은 API 없이 메타를 넣는다', async () => {
    const l = CAT.leaders[0];
    const c = ctx('https://h/e/x');
    const html = await (await renderEntity(c, encodeURIComponent(l.slug))).text();
    expect(html).toContain(`<title>${esc(l.name)} AI 추천 순위·인용 출처 — Cite-Map</title>`);
    expect(canonical(html)).toBe(`https://genrank-cite-map.pages.dev/e/${encodeURIComponent(l.slug)}`);
    expect(c.calls).not.toHaveBeenCalled();
  });

  it('상위 3 밖 브랜드는 검색(정확 일치)+overview로 첫 HTML을 만든다', async () => {
    const c = ctx('https://h/e/x', (p, u) => {
      if (p === 'entities/search') {
        expect(u.searchParams.get('q')).toBe('가람치과 수원');
        return Response.json(found);
      }
      if (p === 'entities/x1/overview') return Response.json(overview);
    });
    const res = await renderEntity(c, encodeURIComponent('가람치과-수원'));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>가람치과 수원 AI 추천 순위·인용 출처 — Cite-Map</title>');
    expect(canonical(html)).toBe(`https://genrank-cite-map.pages.dev/e/${encodeURIComponent('가람치과-수원')}`);
    expect(html).toContain(`${esc(CAT.name_ko)} 37위/216`);
    expect(html).toContain('측정 주 2026-52주');
  });

  it('검색 결과에 같은 slug가 없으면 404, 검색이 429면 503', async () => {
    const miss = ctx('https://h/e/x', (p) => (p === 'entities/search' ? Response.json({ meta: {}, entities: [found.entities[1]] }) : undefined));
    expect((await renderEntity(miss, encodeURIComponent('가람치과'))).status).toBe(404);
    const busy = ctx('https://h/e/x', () => Response.json({ code: 'RATE_LIMITED' }, { status: 429 }));
    const res = await renderEntity(busy, encodeURIComponent('가람치과'));
    expect(res.status).toBe(503);
    expect(await res.text()).toContain('<title>home</title>');
  });
});
